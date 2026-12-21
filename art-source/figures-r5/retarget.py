"""Retarget real FBX / GLB motion onto a fitted R5 Blender skeleton.

Run inside Blender 4.5. The caller builds ctx.rig, its sockets and the
weapon tip first, then calls apply(ctx) before UV baking. No clip, proxy
pose or key is created for a missing file. Lengths here are metres.
"""
from collections import defaultdict
from contextlib import contextmanager
from math import floor, isfinite, degrees
from pathlib import Path
import re
from statistics import median

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

MOCAP = Path(__file__).resolve().parent / 'mocap'
ARCHETYPES = ('civilian', 'sword_shield', 'two_hand_blade', 'polearm',
              'bow', 'rifle', 'sling', 'worker')
PILOT = {'infantry': 'rifle', 'hatamoto_samurai': 'two_hand_blade',
         'roman_legion': 'sword_shield'}
CLIPS = ('idle', 'move', 'turn', 'attack', 'work', 'hurt', 'death')
SIDES = ('R', 'L')
PELVIS, CHEST, HEAD = 'DEF-spine', 'DEF-spine.003', 'DEF-spine.006'
Z = Vector((0, 0, 1))
EPS = 1e-7


def discover(family, root=MOCAP):
    """Use explicit names and refuse ambiguous duplicate takes."""
    if family not in ARCHETYPES:
        raise ValueError('Unknown motion archetype '+str(family))
    folder = Path(root) / family
    result = {}
    if folder.is_dir():
        for path in sorted(folder.iterdir()):
            key = path.stem.casefold()
            if path.is_file() and key in CLIPS and path.suffix.casefold() in ('.fbx', '.glb'):
                if key in result:
                    raise ValueError('Keep one source take for '+family+'/'+key)
                result[key] = path
    return result


def limb(part, side):
    return 'DEF-'+part+'.'+side


def norm(name):
    n = re.sub(r'[^a-z0-9]', '', name.casefold().split(':')[-1])
    return re.sub('^mixamorig[0-9]*', '', n)


def bone_map(armature, target):
    aliases = {PELVIS: 'Hips', 'DEF-spine.001': 'Spine',
               'DEF-spine.002': 'Spine1', CHEST: 'Spine2',
               'DEF-spine.005': 'Neck', HEAD: 'Head'}
    for side, word in [('R', 'Right'), ('L', 'Left')]:
        for part, mixamo in [('shoulder', 'Shoulder'), ('upper_arm', 'Arm'),
                             ('forearm', 'ForeArm'), ('hand', 'Hand'),
                             ('thigh', 'UpLeg'), ('shin', 'Leg'), ('foot', 'Foot'),
                             ('toe', 'ToeBase')]:
            aliases[limb(part, side)] = word+mixamo
    names = {norm(b.name): b.name for b in armature.data.bones}
    result = {}
    for name in target:
        if name.startswith(('socket_', 'tip_', 'tasset_')) or name == 'root':
            continue
        # Preserve the fitted fingers around an actual prop. Wrists and
        # grasp transforms come from the take and the authored sockets.
        if name.startswith(('DEF-f_', 'DEF-thumb')):
            continue
        found = names.get(norm(name)) or names.get(norm(aliases.get(name, '')))
        if found:
            result[name] = found
    essential = {PELVIS, HEAD, CHEST}
    for side in SIDES:
        essential.update(limb(k, side) for k in ('upper_arm', 'forearm', 'hand', 'thigh', 'shin', 'foot'))
    missing = sorted(essential - result.keys())
    if missing:
        raise ValueError('Missing capture bones: '+', '.join(missing))
    return result


@contextmanager
def imported(path):
    """Only release data created by this single temporary capture import."""
    scene = bpy.context.scene
    render = scene.render
    selection = list(bpy.context.selected_objects)
    active = bpy.context.view_layer.objects.active
    clock = (scene.frame_start, scene.frame_end, scene.frame_current, scene.frame_subframe,
             render.fps, render.fps_base)
    groups = [bpy.data.objects, bpy.data.actions, bpy.data.meshes, bpy.data.armatures,
              bpy.data.collections, bpy.data.cameras, bpy.data.lights, bpy.data.materials,
              bpy.data.images, bpy.data.curves, bpy.data.node_groups]
    before = [set(g) for g in groups]
    try:
        if path.suffix.casefold() == '.fbx':
            status = bpy.ops.import_scene.fbx(filepath=str(path), use_anim=True,
                use_image_search=False, ignore_leaf_bones=False, automatic_bone_orientation=False)
        else:
            status = bpy.ops.import_scene.gltf(filepath=str(path), bone_heuristic='BLENDER',
                disable_bone_shape=True, import_pack_images=False)
        if 'FINISHED' not in status:
            raise ValueError('Could not import '+path.name)
        arms = [o for o in bpy.data.objects if o not in before[0] and o.type == 'ARMATURE']
        if len(arms) != 1:
            raise ValueError(path.name+' must contain exactly one captured armature')
        yield arms[0]
    finally:
        created = [item for group, old in zip(groups, before) for item in group if item not in old]
        if created:
            bpy.data.batch_remove(ids=created)
        scene.frame_start, scene.frame_end, fr, sub, render.fps, render.fps_base = clock
        scene.frame_set(fr, subframe=sub)
        for ob in bpy.context.selected_objects:
            ob.select_set(False)
        for ob in selection:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = active


def select_take(arm, key):
    ad = arm.animation_data
    if not ad:
        raise ValueError('Capture has no armature action: '+key)
    actions = {}
    for track in ad.nla_tracks:
        for strip in track.strips:
            if strip.action:
                actions[strip.action] = getattr(strip, 'action_slot', None)
        track.mute = True
    if ad.action:
        actions[ad.action] = ad.action_slot
    matches = [a for a in actions if key in re.split(r'[^a-z0-9]+', a.name.casefold())]
    if len(matches) != 1:
        if len(actions) != 1:
            raise ValueError('Expected one unambiguous take for '+key)
        matches = list(actions)
    action = matches[0]
    ad.action = action
    if actions[action]:
        ad.action_slot = actions[action]
    start, end = action.curve_frame_range
    if not end > start:
        raise ValueError('No motion interval in '+action.name)
    return action, start, end


def read_take(path, target, rate):
    with imported(path) as src:
        scene = bpy.context.scene
        key = path.stem.casefold()
        action, start, end = select_take(src, key)
        mapping = bone_map(src, target)
        fps = scene.render.fps/scene.render.fps_base
        duration = (end-start)/fps
        if not .1 <= duration <= 60:
            raise ValueError('Unexpected take duration in '+path.name)
        # Whole-frame output with no skipped frames. Restrict attack
        # retiming to the presentation budget, not a guessed strike time.
        steps = max(1, round(duration*rate))
        if key == 'attack':
            steps = max(round(.70*rate), min(floor(1.05*rate), steps))
        markers = {}
        for mark in action.pose_markers:
            if mark.name.casefold() in ('release', 'impact') and start <= mark.frame <= end:
                markers[mark.name.casefold()+'Phase'] = (mark.frame-start)/(end-start)
        for obj in (src, action):
            events = obj.get('events', {})
            if hasattr(events, 'get'):
                events = events.get(key, events)
                for attr in ('releasePhase', 'impactPhase'):
                    if hasattr(events, 'get') and events.get(attr) is not None:
                        phase = float(events[attr])
                        if not 0 <= phase <= 1:
                            raise ValueError('Invalid event marker '+attr)
                        markers[attr] = phase
        samples = []
        for i in range(steps+1):
            t = start+(end-start)*i/steps
            scene.frame_set(floor(t), subframe=t-floor(t))
            if i == 0:
                rest = {name: src.matrix_world @ src.data.bones[j].matrix_local
                        for name, j in mapping.items()}
            samples.append({name: src.matrix_world @ src.pose.bones[j].matrix
                            for name, j in mapping.items()})
        if not any((f[name].translation-samples[0][name].translation).length > EPS or
                   abs(f[name].to_quaternion().dot(samples[0][name].to_quaternion())) < .999999
                   for name in mapping for f in samples[1:]):
            raise ValueError('No changing motion on mapped joints in '+path.name)
        return rest, samples, markers, duration


def basis(table):
    """Anatomical axes remove FBX unit and up/forward conventions."""
    x = table[limb('upper_arm', 'L')].translation-table[limb('upper_arm', 'R')].translation
    z = table[HEAD].translation-table[PELVIS].translation
    y = z.cross(x).normalized()
    if y.length < EPS:
        raise ValueError('Invalid shoulder or spine axis')
    x.normalize()
    return Matrix((x, y, x.cross(y))).transposed().to_quaternion()


def leg_length(table, side):
    p = [table[limb(k, side)].translation for k in ('thigh', 'shin', 'foot')]
    return (p[1]-p[0]).length + (p[2]-p[1]).length


def rigid(p, q):
    m = q.to_matrix().to_4x4()
    m.translation = p
    return m


def qrot(m):
    return m.to_quaternion().normalized()


def between(v, a, b):
    d = b-a
    return a+d*max(0., min(1., (v-a).dot(d)/max(EPS, d.length_squared)))


def distance(a, b, c, d):
    """Minimum distance between two finite segments."""
    from mathutils.geometry import intersect_line_line
    near = intersect_line_line(a, b, c, d)
    candidates = [(a, between(a,c,d)), (b, between(b,c,d)),
                  (between(c,a,b), c), (between(d,a,b), d)]
    if near and (between(near[0],a,b)-near[0]).length<EPS and (between(near[1],c,d)-near[1]).length<EPS:
        candidates.append(near)
    return min((u-v).length for u,v in candidates)

class Rig:
    def __init__(self, obj):
        self.object = obj
        self.parents = {}
        self.children = {}
        self.rest = {}
        self.local = {}
        self.lengths = {}
        def visit(b):
            n = b.name
            self.parents[n] = b.parent.name if b.parent else None
            self.children[n] = [n]+[c.name for c in b.children_recursive]
            self.rest[n] = b.matrix_local.copy()
            self.local[n] = self.rest[n].copy()
            self.lengths[n] = b.length
            if b.parent:
                self.local[n] = self.rest[b.parent.name].inverted() @ self.rest[n]
            for child in b.children:
                visit(child)
        for b in obj.data.bones:
            if not b.parent:
                visit(b)
        for name in ('root', PELVIS, CHEST, HEAD, 'socket_R', 'socket_L', 'tip_R'):
            if name not in self.rest:
                raise ValueError('Missing fitted joint '+name)

    def calibrate(self, source):
        self.source = source
        self.align = basis(self.rest) @ basis(source).inverted()
        self.scale = median(leg_length(self.rest, s)/leg_length(source, s) for s in SIDES)
        self.bind = {name: qrot(mat) for name, mat in self.rest.items()}
        # Account for a Mixamo T rest versus a fitted pre-bent elbow and
        # gripping wrist. Orient by joint centres, not FBX bone roll.
        for side in SIDES:
            for segment, end in [('shoulder','upper_arm'), ('upper_arm','forearm'),
                                 ('forearm','hand'), ('hand',None), ('thigh','shin'),
                                 ('shin','foot'), ('foot','toe')]:
                start = limb(segment, side)
                child = limb(end, side) if end else None
                if start not in source:
                    continue
                if child in source:
                    old = self.rest[child].translation-self.rest[start].translation
                    new = source[child].translation-source[start].translation
                else:
                    old = self.bind[start] @ Vector((0,1,0))
                    new = qrot(source[start]) @ Vector((0,1,0))
                if old.length<EPS or new.length<EPS:
                    raise ValueError('Collapsed joint segment '+start)
                offset = old.rotation_difference(self.align @ new)
                self.bind[start] = offset @ self.bind[start]
                if start+'.001' in source:
                    self.bind[start+'.001'] = offset @ self.bind[start+'.001']

    def transfer(self, captured, offset):
        pose = {}
        for n, parent in self.parents.items():
            m = pose[parent] @ self.local[n] if parent else self.local[n].copy()
            if n in captured:
                delta = qrot(captured[n]) @ qrot(self.source[n]).inverted()
                q = self.align @ delta @ self.align.inverted() @ self.bind[n]
                m = rigid(m.translation, q)
            if n == PELVIS:
                m.translation += offset
            pose[n] = m
        return pose

    def rotate(self, pose, name, change):
        origin = pose[name].translation
        transform = rigid(origin-change @ origin,change)
        for n in self.children[name]:
            pose[n] = transform @ pose[n]

    def translate(self, pose, delta):
        for n in self.children[PELVIS]:
            pose[n].translation += delta

    def set_orientation(self, pose, name, q):
        self.rotate(pose, name, q @ qrot(pose[name]).inverted())

    def solve(self, pose, chain, goal, orientation):
        """Two-link IK with the captured bend plane and actual twist lengths."""
        first, second, last = chain
        a,b,c = (pose[k].translation for k in chain)
        u,v = (b-a).length,(c-b).length
        axis = goal-a
        if min(axis.length,u,v)<EPS:
            raise ValueError('Degenerate IK target '+last)
        length = max(abs(u-v)+EPS,min(axis.length,u+v-EPS))
        axis.normalize()
        # Transport the source elbow or knee plane onto the new reach axis.
        bend = (c-a).rotation_difference(axis) @ (b-a)
        bend -= axis*bend.dot(axis)
        if bend.length < 1e-5:
            bend = self.rest[second].translation-self.rest[first].translation
            bend -= axis*bend.dot(axis)
        if bend.length < EPS:
            bend = axis.orthogonal()
        along = (length*length+u*u-v*v)/(2*length)
        hinge = a+axis*along+bend.normalized()*max(0.,u*u-along*along)**.5
        self.rotate(pose,first,(b-a).rotation_difference(hinge-a))
        end = a+axis*length
        self.rotate(pose,second,(pose[last].translation-hinge).rotation_difference(end-hinge))
        self.set_orientation(pose,last,orientation)
        return (pose[last].translation-goal).length

    def support_hand(self, pose):
        """Project both wrists onto one rigid grip, retaining measured roll."""
        sides = {}
        for s in SIDES:
            chain = [limb(k,s) for k in ('upper_arm','forearm','hand')]
            a,b,c = (pose[n].translation for n in chain)
            radius = (b-a).length + (c-b).length - .0005
            sides[s] = chain,a,radius
        primary = limb('hand','R')
        pivot = pose[primary].translation.copy()
        binding = self.rest[primary].inverted()
        grip = pose[primary] @ binding
        vector = self.rest['socket_L'].translation-self.rest['socket_R'].translation
        current = qrot(grip) @ vector
        measured = pose['socket_L'].translation-pose['socket_R'].translation
        # Registered hand contact points set only the separation. The
        # capture supplies the moving tool direction and lead-hand roll.
        if min(measured.length,current.length)<EPS:
            raise ValueError('Missing two-hand grip span')
        delta = current.rotation_difference(measured) @ qrot(grip)
        wrist_offsets = {s:delta @ (self.rest[limb('hand',s)].translation-
                                    self.rest[primary].translation) for s in SIDES}
        for _ in range(12):
            for s in ('L','R'):
                _, shoulder, radius = sides[s]
                arm = pivot+wrist_offsets[s]-shoulder
                if arm.length>radius:
                    pivot += arm.normalized()*(radius-arm.length)
        for s in SIDES:
            chain = sides[s][0]
            self.solve(pose,chain,pivot+wrist_offsets[s],delta @ qrot(self.rest[chain[2]]))
        wrist = pose[primary] @ binding
        aim = wrist @ self.rest['socket_L'].translation
        return (pose['socket_L'].translation-aim).length

    def twists(self, pose):
        # A Mixamo take does not carry Rigify's distal twist bones.
        # Transfer the longitudinal component of the captured end joint
        # to the intermediate bone, retaining the exact end orientation.
        for side in SIDES:
            for start,end in [('upper_arm','forearm'),('forearm','hand'),
                              ('thigh','shin'),('shin','foot')]:
                twist = limb(start,side)+'.001'
                if twist not in pose or twist in self.source:
                    continue
                child = limb(end,side)
                keep = qrot(pose[child])
                axis = (pose[child].translation-pose[twist].translation).normalized()
                change = keep @ qrot(self.rest[child]).inverted()
                relative = change @ qrot(self.rest[twist]) @ qrot(pose[twist]).inverted()
                parallel = axis.dot(Vector((relative.x,relative.y,relative.z)))
                if relative.w*relative.w+parallel*parallel<EPS:
                    continue
                roll = Quaternion((relative.w,*(axis*parallel))).normalized()
                self.rotate(pose,twist,Quaternion().slerp(roll,.5))
                self.set_orientation(pose,child,keep)

    def skirts(self, pose):
        # Transfer knee clearance in the pelvis frame to independent panels.
        # Do not copy a world rotation into a child of the moving waist.
        pelvis = qrot(pose[PELVIS]) @ qrot(self.rest[PELVIS]).inverted()
        legs = {}
        for side in SIDES:
            thigh = limb('thigh',side)
            relative = pelvis.inverted() @ qrot(pose[thigh]) @ qrot(self.rest[thigh]).inverted()
            legs[side] = relative @ (-Z)
        for label,axis in [('front',Vector((0,-1,0))),('back',Vector((0,1,0))),
                           ('left',Vector((1,0,0))),('right',Vector((-1,0,0)))]:
            panel = 'tasset_'+label
            if panel not in pose:
                continue
            leg = max(legs.values(),key=lambda v:v.dot(axis))
            lift = max(0.,leg.dot(axis))
            if lift>0:
                direction = axis*lift-Z*max(.08,-leg.z)
                bend = (-Z).rotation_difference(direction)
                self.set_orientation(pose,panel,pelvis @ bend @ qrot(self.rest[panel]))

    def channels(self, pose):
        """Extract basis rotations relative to parent pose and local rest."""
        rotations = {}
        for name, parent in self.parents.items():
            parentless = pose[parent].inverted() @ pose[name] if parent else pose[name]
            basis = self.local[name].inverted() @ parentless
            if name==PELVIS:
                shift = basis.translation.copy()
            elif basis.translation.length>.0001:
                raise ValueError('Unexpected non-root translation on '+name)
            rotations[name] = qrot(basis)
        return rotations, shift


def on_floor(rest_point):
    return Vector((rest_point.x,rest_point.y,0.))


def sole_points(rig, side):
    foot,toe = limb('foot',side),limb('toe',side)
    ankle = rig.rest[foot].translation
    base = rig.rest[toe].translation
    end = rig.rest[toe] @ Vector((0,rig.lengths[toe],0))
    return [(joint,rig.rest[joint].inverted() @ on_floor(p))
            for joint,p in ((foot,ankle),(foot,base),(toe,end))]


def foot_ik(rig, frames, travel, clip):
    """Lock detected sole contacts while preserving heel-to-toe rotation."""
    probes = {s:sole_points(rig,s) for s in SIDES}
    def contact(pose, side):
        return [pose[n] @ local for n,local in probes[side]]
    samples = [{s:contact(p,s) for s in SIDES} for p in frames]
    def height(i,s):
        return min(v.z for v in samples[i][s])
    floor_z = min(height(i,s) for i in range(len(frames)) for s in SIDES)
    contacts = [{s:height(i,s)-floor_z<.024 for s in SIDES} for i in range(len(frames))]
    # Estimate virtual travel for a treadmill-style in-place capture.
    # A planted foot slides backwards in clip space as the map moves.
    if clip=='move' and travel[-1].length<.04:
        deltas = []
        for i in range(1,len(samples)):
            for s in SIDES:
                if contacts[i-1][s] and contacts[i][s]:
                    deltas.append(on_floor(samples[i-1][s][1]-samples[i][s][1]))
        if deltas:
            velocity = Vector((median(v.x for v in deltas),median(v.y for v in deltas),0))
            travel[:] = [velocity*i for i in range(len(samples))]
    peak = below = 0.
    planted = 0
    anchors = {}
    for i,pose in enumerate(frames):
        rig.translate(pose,-Z*floor_z)
        targets = {}
        for s in SIDES:
            if not contacts[i][s]:
                anchors.pop(s,None)
                continue
            points = contact(pose,s)
            low = min(range(3),key=lambda j:points[j].z)
            if s in anchors:
                previous,at = anchors[s]
                if points[previous].z-points[low].z<.003:
                    low = previous
                elif previous!=low:
                    at += on_floor(points[low]-points[previous])
            else:
                at = on_floor(points[low]+travel[i])
            anchors[s] = low,at
            shift = at-travel[i]-points[low]
            chain = [limb(n,s) for n in ('thigh','shin','foot')]
            goal = pose[chain[-1]].translation+shift
            targets[s] = chain,goal,qrot(pose[chain[-1]])
        # Lower the pelvis only as far as needed for an extended stance.
        lower = 0.
        for chain,goal,_ in targets.values():
            a,b,c = (pose[n].translation for n in chain)
            radius = (b-a).length+(c-b).length
            reach = a-goal
            lower = max(lower,reach.z-max(0.,radius**2-reach.x**2-reach.y**2)**.5)
        if lower>0:
            rig.translate(pose,-Z*min(.06,lower))
        for s,(chain,goal,q) in targets.items():
            rig.solve(pose,chain,goal,q)
            index,at = anchors[s]
            err = contact(pose,s)[index]+travel[i]-at
            peak = max(peak,on_floor(err).length)
            planted += 1
        below=max(below,-min(p.z for s in SIDES for p in contact(pose,s)))
    return dict(contacts=planted, footSlideMm=round(peak*1000,3),
                footPenetrationMm=round(below*1000,3), strideMeters=round(travel[-1].length,5))

def ground_skin(ctx,rig,frames):
    """Measure actual weighted skin, clothing and prop height in metres."""
    groups = defaultdict(list)
    count = 0
    for obj in ctx.items:
        if obj.type!='MESH':
            continue
        names = [group.name for group in obj.vertex_groups]
        for vertex in obj.data.vertices:
            links = [(names[g.group],g.weight) for g in vertex.groups if names[g.group] in rig.rest and g.weight>0]
            if not links:
                continue
            point = obj.matrix_local @ vertex.co
            total = sum(weight for _,weight in links)
            for n,weight in links:
                q = weight/total
                groups[n].append((count,q*point.x,q*point.y,q*point.z,q))
            count += 1
    if not groups:
        return 0.
    batches = []
    for n,rows in groups.items():
        data = np.asarray(rows)
        batches.append((n,rig.rest[n].inverted(),data[:,0].astype(np.intp),data[:,1:]))
    correction = 0.
    for pose in frames:
        z = np.zeros(count)
        for n,inv,ids,points in batches:
            z[ids] += points @ np.asarray((pose[n] @ inv)[2])
        lift = max(0.,-float(z.min()))
        if lift>EPS:
            rig.translate(pose,Z*lift)
        correction = max(correction,lift)
    return round(correction*1000,3)


def shield_tree(ctx):
    """A rigid shield can be checked in its bind frame for every take."""
    verts, polygons = [], []
    for obj in ctx.items:
        if obj.type!='MESH' or 'socket_L' not in obj.vertex_groups:
            continue
        index = obj.vertex_groups['socket_L'].index
        owned = {v.index for v in obj.data.vertices if any(g.group==index and g.weight>.99 for g in v.groups)}
        if not owned:
            continue
        base = len(verts)
        verts.extend(obj.matrix_local @ v.co for v in obj.data.vertices)
        polygons.extend(tuple(base+i for i in p.vertices) for p in obj.data.polygons
                        if all(i in owned for i in p.vertices))
    return BVHTree.FromPolygons(verts,polygons) if polygons else None


def event_cues(frames, family, markers, rate):
    """Use capture markers first. Never assign a constant impact frame."""
    tip = [p['tip_R'].translation for p in frames]
    grip = [p['socket_R'].translation for p in frames]
    events = dict(markers)
    source = 'capture marker'
    if not events:
        interior = range(1,len(frames)-1)
        if family=='rifle':
            # Recoil accelerates the stock back along the barrel. A clip
            # without a measurable kick needs a source marker for release.
            recoil = [-(grip[i+1]-2*grip[i]+grip[i-1]).dot((tip[i]-grip[i]).normalized())*rate**2
                      for i in interior]
            if not recoil or max(recoil)<.25:
                raise ValueError('No recoil signal. Mark release in the source take.')
            index = 1+max(range(len(recoil)),key=recoil.__getitem__)
            events['releasePhase'] = index/(len(frames)-1)
            source = 'captured stock recoil'
        elif family in ('sword_shield','two_hand_blade','polearm','worker'):
            # Prefer the fastest forward cut near maximum extension. A
            # preparatory backswing is excluded by its velocity direction.
            reach = [(pose[CHEST].translation-p).y for pose,p in zip(frames,tip)]
            span = max(reach)-min(reach)
            if span<.015:
                raise ValueError('No measurable attack reach. Mark impact in the source take.')
            def score(i):
                d = tip[i+1]-tip[i-1]
                if d.y>0 and reach[i]<max(reach)-span*.15:
                    return 0.
                return d.length*((reach[i]-min(reach))/span)**2
            index = max(interior,key=score)
            if score(index)<EPS:
                raise ValueError('No moving attack tip. Mark impact in the source take.')
            events['impactPhase'] = index/(len(frames)-1)
            source = 'captured tip speed and reach'
        else:
            raise ValueError('A release or impact marker is required for '+family)
    events['weaponTipBone'] = 'tip_R'
    return events,source


def inspect_motion(rig, poses, key, metrics, shield):
    warnings = []
    angular = 0.
    wrist = 0.
    clipping = defaultdict(list)
    last = {}
    for frame,pose in enumerate(poses,1):
        for side in SIDES:
            arm = pose[limb('forearm',side)]
            hand = pose[limb('hand',side)]
            line = hand.translation-arm.translation
            axis = qrot(hand) @ Vector((0,1,0))
            wrist = max(wrist,degrees(line.angle(axis,0.)))
            for joint in ('forearm','hand'):
                n = limb(joint,side)
                q = qrot(pose[n])
                if n in last:
                    q.make_compatible(last[n])
                    angular = max(angular,degrees(last[n].rotation_difference(q).angle))
                last[n] = q
        h = pose[HEAD]
        head_end = h @ Vector((0,rig.lengths[HEAD],0))
        grip, tip = (pose[n].translation for n in ('socket_R','tip_R'))
        if (tip-grip).length<EPS:
            raise ValueError('Weapon tip is not registered')
        if distance(grip,tip,h.translation,head_end)<.098:
            clipping['head'].append(frame)
        if distance(grip,tip,pose[PELVIS].translation,pose[CHEST].translation)<.115:
            clipping['torso'].append(frame)
        if shield:
            inv = rig.rest['socket_L'] @ pose['socket_L'].inverted()
            a = inv @ grip
            d = (inv @ tip)-a
            if shield.ray_cast(a,d.normalized(),d.length)[0] is not None:
                clipping['shield'].append(frame)
    metrics.update(maxWristBendDeg=round(wrist,2),maxJointStepDeg=round(angular,2),
                   possibleIntersections=dict(clipping))
    if wrist>102 or angular>70:
        warnings.append('Review wrist bend or elbow continuity')
    if metrics['footPenetrationMm']>4 or metrics['footSlideMm']>8:
        warnings.append('Review planted foot contacts')
    if metrics.get('skinLiftMm',0)>15:
        warnings.append('Review floor correction on the lowest piece of the fitted model')
    if metrics['gripDriftMm']>3:
        warnings.append('Review support wrist reach')
    if clipping:
        warnings.append('Review weapon clearance at flagged frames')
    if key=='death' and poses[-1][HEAD].translation.z>.42:
        warnings.append('Death take ends above ground')
    if key in ('idle','move'):
        metrics['loopErrorMm'] = round(max((poses[0][n].translation-poses[-1][n].translation).length
                                           for n in rig.rest)*1000,3)
        if metrics['loopErrorMm']>12:
            warnings.append('Review capture loop seam')
    return warnings


def loop_seam(rig, poses):
    """Close small endpoint differences using the recorded end transforms."""
    first,last = poses[0],poses[-1]
    error = max((first[n].translation-last[n].translation).length for n in rig.rest)
    if error>.085:
        raise ValueError('Unmatched cycle endpoints. Trim the take to a complete loop.')
    count = min(len(poses)-1, max(2, round((len(poses)-1)*.12)))
    for i in range(1, count+1):
        pose = poses[-count-1+i]
        w = i/count
        w = w*w*(3-2*w)
        for n,parent in rig.parents.items():
            if n=='root':
                continue
            q = qrot(pose[n]).slerp(qrot(first[n]),w)
            p = pose[n].translation.lerp(first[n].translation,w) if n==PELVIS else (pose[parent] @ rig.local[n]).translation
            pose[n] = rigid(p,q)


def process(ctx, family, key, path, rate):
    rig = Rig(ctx.rig)
    source,samples,markers,captured_seconds = read_take(path,rig.rest,rate)
    rig.calibrate(source)
    full = [rig.align @ (p[PELVIS].translation-source[PELVIS].translation)*rig.scale for p in samples]
    delta = on_floor(full[-1]-full[0])
    if key in ('idle','move','turn'):
        removed = delta
    else:
        # Preserve a short captured lunge without replaying a map advance.
        stride = min(1., .32/max(delta.length,EPS))
        removed = delta*(1.-stride)
    travel = [removed*(i/(len(samples)-1)) for i in range(len(samples))]
    frames = [rig.transfer(src,offset-on_floor(full[0])-drift)
              for src,offset,drift in zip(samples,full,travel)]
    if key in ('idle','move'):
        loop_seam(rig,frames)
    metrics = foot_ik(rig,frames,travel,key)
    if key in ('idle','move'):
        loop_seam(rig,frames)
    grip_drift = 0.
    for pose in frames:
        if family in ('rifle','two_hand_blade'):
            grip_drift = max(grip_drift,rig.support_hand(pose))
        rig.twists(pose)
        rig.skirts(pose)
    metrics['gripDriftMm'] = round(grip_drift*1000,4)
    metrics['skinLiftMm'] = ground_skin(ctx,rig,frames)
    shield = shield_tree(ctx) if family=='sword_shield' else None
    warnings = inspect_motion(rig,frames,key,metrics,shield)
    details = dict(source=path.name,sourceSeconds=round(captured_seconds,5),
                   frames=len(frames),fps=rate,duration=(len(frames)-1)/rate,
                   unitScale=round(rig.scale,6),checks=metrics,warnings=warnings)
    if key=='attack':
        details['events'],details['eventSource'] = event_cues(frames,family,markers,rate)
    return [rig.channels(pose) for pose in frames],details


def write_action(arm,key,samples):
    """One Blender 4.5 layered action, one slot, one key per output frame."""
    if bpy.data.actions.get(key):
        raise ValueError('Refusing to overwrite an existing action '+key)
    action = bpy.data.actions.new(key)
    action.use_fake_user = True
    slot = action.slots.new(id_type='OBJECT',name=arm.name)
    strip = action.layers.new('Captured motion').strips.new(type='KEYFRAME')
    curves = strip.channelbag(slot,ensure=True).fcurves

    def channels(bone,attr,values):
        for column in range(len(values[0])):
            rows = [(i+1,float(v[column])) for i,v in enumerate(values)]
            if not all(isfinite(v) for _,v in rows):
                raise ValueError('Non-finite animation channel '+bone.name)
            curve = curves.new(data_path=bone.path_from_id(attr),index=column)
            curve.keyframe_points.add(len(rows))
            curve.keyframe_points.foreach_set('co',[x for row in rows for x in row])
            for p in curve.keyframe_points:
                p.interpolation = 'LINEAR'
            curve.update()

    for name in samples[0][0]:
        quats = [p[0][name].copy() for p in samples]
        if all(abs(q.w)>1.-1e-8 for q in quats):
            continue
        for prev,q in zip(quats,quats[1:]):
            q.make_compatible(prev)
        bone = arm.pose.bones[name]
        bone.rotation_mode = 'QUATERNION'
        channels(bone,'rotation_quaternion',quats)
    channels(arm.pose.bones[PELVIS],'location',[s[1] for s in samples])
    return action,slot


def apply(ctx):
    """Bake only supplied captures. A missing capture produces no action."""
    family = getattr(ctx,'archetype',None) or PILOT.get(ctx.key)
    files = discover(family)
    scene = bpy.context.scene
    rate = round(scene.render.fps/scene.render.fps_base)
    if rate not in (24,30):
        raise ValueError('Use 24 or 30 fps for motion export')
    result = dict(status='pending',archetype=family,clips={},
                  missing=[n for n in CLIPS if n not in files])
    arm = ctx.rig
    arm['events'] = {}
    arm['motionSource'] = 'pending'
    try:
        if not files:
            return result
        # Validate all inputs before adding any action to the fitted rig.
        prepared = {}
        for name in CLIPS:
            if name not in files:
                continue
            samples,info = process(ctx,family,name,files[name],rate)
            prepared[name] = samples
            result['clips'][name] = info
        actions = {key:write_action(arm,key,frames) for key,frames in prepared.items()}
        animation = arm.animation_data_create()
        animation.action,animation.action_slot = actions.get('idle',next(iter(actions.values())))
        arm['events'] = {key:info['events'] for key,info in result['clips'].items() if 'events' in info}
        arm['motionSource'] = family
        if 'move' in result['clips']:
            stride = result['clips']['move']['checks']['strideMeters']
            if stride>EPS:
                arm['strideMeters'] = stride
        result['status'] = 'partial' if result['missing'] else 'captured'
        if any(t['warnings'] for t in result['clips'].values()):
            result['status'] = 'needs_review'
        return result
    finally:
        scene.frame_set(1)
