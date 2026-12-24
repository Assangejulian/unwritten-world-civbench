"""Bake both game rigs from the MPFB Herbalist-MPFB-Rigify.blend.

Open the authored project in Blender 4.5, then run this script with
-- <destination> <field or gallery>. Use one clean process per LOD.
"""
from pathlib import Path
from types import SimpleNamespace
import sys

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import packing
import surface
from workshop import activate

out, tier = sys.argv[sys.argv.index('--')+1:]
assert tier in ('field', 'gallery')
low = tier == 'field'
folder = Path(out).resolve()/tier
folder.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
scene.frame_set(1)
source = bpy.data.objects['Rig']
anchor = bpy.data.objects['Herb.Anchor'].matrix_world.copy()
# Use the actual first-frame grip as bind pose. The palm carries the
# curled fingers, keeping the full finger rig in the inspection model.
parents = {'DEF-spine':None, 'DEF-spine.003':'DEF-spine',
           'DEF-spine.004':'DEF-spine.003','DEF-spine.006':'DEF-spine.004'}
for side in 'LR':
    for chain in (['spine','thigh','thigh.001','shin','shin.001','foot'],
                  ['spine.003','upper_arm','upper_arm.001','forearm','forearm.001','hand']):
        parent = 'DEF-'+chain[0]
        for part in chain[1:]:
            name = 'DEF-'+part.split('.')[0]+'.'+side+('.001' if '.' in part else '')
            parents[name] = parent
            parent = name
    parents['socket_'+side] = 'DEF-hand.'+side
parents['tip_R'] = 'socket_R'
bind = {key:source.pose.bones[key].matrix.copy() for key in parents if key.startswith('DEF-')}
bind['socket_L'] = bind['DEF-hand.L']
bind['socket_R'] = anchor
bind['tip_R'] = anchor @ Matrix.Translation((0,0,.243))


def joint(name):
    if name in parents:
        return name
    side = '.R' if '.R' in name else '.L'
    if name.startswith(('DEF-f_', 'DEF-thumb','DEF-palm')):
        return 'DEF-hand'+side
    if name.startswith('DEF-toe'):
        return 'DEF-foot'+side
    if name.startswith(('DEF-pelvis','DEF-spine.001')):
        return 'DEF-spine'
    if name.startswith(('DEF-shoulder','DEF-breast','DEF-spine.002')):
        return 'DEF-spine.003'
    return 'DEF-spine.006'


# Independent decimation prevents the scissor-like fingers, the leaf stems
# and the face from collapsing into each other. Counts are per original part.
budget = {
    'MPFB.Body':(1660,7000,surface.SKIN), 'Eye':(66,330,surface.DETAIL),
    'Eyebrow':(27,134,surface.HAIR),'Catchlight':(8,28,surface.DETAIL),
    'Crown':(175,650,surface.HAIR), 'Wavy':(644,3130,surface.HAIR),
    'Trimmed':(230,1160,surface.HAIR),'Moustache':(96,394,surface.HAIR),
    'Gathered':(502,1860,surface.CLOTH),'Undertunic':(120,410,surface.CLOTH),
    'Rolled':(142,535,surface.CLOTH),'Olive':(369,1390,surface.CLOTH),
    'Fold':(59,218,surface.CLOTH),'Tail':(69,260,surface.CLOTH),
    'Double':(76,318,surface.LEATHER),'Flowering':(405,1570,surface.DETAIL),
    'Apothecary':(219,876,surface.LEATHER),'Leather':(129,610,surface.BOOT),
}
pieces = []
deps = bpy.context.evaluated_depsgraph_get()
for obj in list(scene.objects):
    key = obj.name.split(' ')[0]
    if obj.type!='MESH' or key not in budget or obj.hide_render:
        continue
    field, gallery, code = budget[key]
    base = obj.evaluated_get(deps)
    data = bpy.data.meshes.new_from_object(base, preserve_all_data_layers=True, depsgraph=deps)
    part = bpy.data.objects.new('Baked.'+obj.name, data)
    scene.collection.objects.link(part)
    data.transform(base.matrix_world)
    for g in obj.vertex_groups:
        part.vertex_groups.new(name=g.name)
    # The master has hundreds of individual brow hairs, stitches and
    # highlight filaments. Keep the largest continuous forms before fitting
    # the triangle budget so disconnected micro-meshes cannot consume it.
    keep = {'Eyebrow':1,'Wavy':96 if low else 240,'Trimmed':30 if low else 78,
            'Moustache':12 if low else 30,'Apothecary':12 if low else 30}.get(key)
    if keep:
        clusters = bmesh.new()
        clusters.from_mesh(data)
        islands = []
        for v in clusters.verts:
            if v.tag:
                continue
            v.tag=True
            island=[v]
            for a in island:
                for e in a.link_edges:
                    other=e.other_vert(a)
                    if not other.tag:
                        other.tag=True
                        island.append(other)
            area=sum(f.calc_area() for a in island for f in a.link_faces)
            islands.append((area,island))
        islands.sort(key=lambda pair:-pair[0])
        bmesh.ops.delete(clusters,geom=[v for _,group in islands[keep:] for v in group],context='VERTS')
        clusters.to_mesh(data)
        clusters.free()
    data.calc_loop_triangles()
    limit = field if low else gallery
    activate(part)
    if len(data.loop_triangles)>limit:
        dec = part.modifiers.new('Silhouette','DECIMATE')
        dec.ratio = limit/len(data.loop_triangles)
        if key=='MPFB.Body':
            features = part.vertex_groups.new(name='Features')
            features.add([v.index for v in data.vertices if v.co.z>1.51 or
                          (v.co.y<-.26 and v.co.z>1.07)],.74,'REPLACE')
            dec.vertex_group = features.name
            dec.invert_vertex_group=True
            dec.vertex_group_factor = 2.1
        bpy.ops.object.modifier_apply(modifier=dec.name)
    data = part.data
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.000001)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_area()<1.e-11],context='FACES_ONLY')
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    data.update()
    if not len(data.polygons):
        bpy.data.objects.remove(part,do_unlink=True)
        continue
    groups = {g.index:joint(g.name) for g in part.vertex_groups if g.name.startswith('DEF-')}
    weights = []
    for v in data.vertices:
        w = {}
        for g in v.groups:
            if g.group in groups and g.weight>.0001:
                name = groups[g.group]
                w[name] = w.get(name,0.)+g.weight
        if key=='Flowering':
            w = {'socket_R':1}
        weights.append(sorted(w.items(),key=lambda p:-p[1])[:4] or [('DEF-spine.006',1.)])
    part.vertex_groups.clear()
    lut = {}
    for i,pairs in enumerate(weights):
        total = sum(w for name,w in pairs)
        for name,w in pairs:
            if name not in lut:
                lut[name]=part.vertex_groups.new(name=name)
            lut[name].add([i],w/total,'REPLACE')
    n = len(data.vertices)
    colors = np.ones((n,4),'f')
    pigment = next((c for c in data.color_attributes if c.domain=='POINT' and
                    c.name in ('Color','Warmth','Pigment')),None)
    if pigment:
        pigment.data.foreach_get('color',colors.ravel())
    else:
        colors[:] = data.materials[0].diffuse_color[:]
    for c in list(data.color_attributes):
        data.color_attributes.remove(c)
    colors[:,3] = 1
    prop = np.tile(np.array([code/32,.64,0,1],dtype='f'),(n,1))
    if key=='Eye':
        prop[:,1]=.32
    for name,values in [('Pigment',colors),('Surface',prop)]:
        data.color_attributes.new(name=name,type='FLOAT_COLOR',domain='POINT').data.foreach_set('color',values.ravel())
    data.materials.clear()
    for p in data.polygons:
        p.use_smooth=True
        p.material_index=0
    for edge in data.edges:
        edge.use_edge_sharp=False
    if data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for uv in list(data.uv_layers):
        data.uv_layers.remove(uv)
    pieces.append(part)
    print(key,len(data.polygons),flush=True)

activate(pieces[0])
for part in pieces:
    part.select_set(True)
bpy.ops.object.join()
skin=bpy.context.object
skin.name='Herbalist'
skin['role']='herbalist'
skin['schemaVersion']=5
skin['motionSource']='MPFB 2.0.18 / Rigify'
for o in scene.objects:
    if o.type=='MESH' and o!=skin:
        o.hide_render=True
        o.hide_viewport=True
arm=bpy.data.armatures.new('Deform')
actor=bpy.data.objects.new('Medic',arm)
scene.collection.objects.link(actor)
activate(actor)
bpy.ops.object.mode_set(mode='EDIT')
for name,parent in parents.items():
    bone=arm.edit_bones.new(name)
    bone.head=bind[name].translation
    bone.tail=bone.head+Vector((0,.04,0))
    if parent:
        bone.parent=arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
skin.parent=actor
skin.modifiers.new('Rig','ARMATURE').object=actor
activate(skin)
skin.data.validate(verbose=True, clean_customdata=False)
surface.unwrap(skin,low)
print('Triangles',len(skin.data.loop_triangles),flush=True)
surface.WEBP_QUALITY=76 if low else 82
packing.finish(skin,SimpleNamespace(key='herbalist',low=low,notes={}))

# Convert the evaluated control rig to parent-local keys. Root travel stays
# on the game board. Keep sole contact through the fall and walk cycle.
clips={'idle':(1,145,6),'move':(157,189,2),'work':(201,249,4),'attack':(261,309,4),
       'hurt':(321,345,3),'death':(357,405,3),'turn':(417,441,3)}
rest={name:b.matrix_local.copy() for name,b in arm.bones.items()}
for label,(begin,end,step) in clips.items():
    actor.animation_data_create()
    actor.animation_data.action=bpy.data.actions.new(label)
    for f in range(begin,end+1,step):
        scene.frame_set(f)
        transforms={name:source.pose.bones[name].matrix @ bind[name].inverted()
                    for name in bind if name.startswith('DEF-')}
        world={name:t @ rest[name] for name,t in transforms.items()}
        for name,mat in world.items():
            b=actor.pose.bones[name]
            parent=parents[name]
            local=rest[name].inverted()
            if parent:
                local=local @ rest[parent] @ world[parent].inverted()
            b.location,q,_=(local @ mat).decompose()
            if b.rotation_quaternion.dot(q)<0:
                q.negate()
            b.rotation_quaternion=q
            for p in ('rotation_quaternion','location'):
                b.keyframe_insert(data_path=p,frame=f-begin+1,group=name)
    for fc in actor.animation_data.action.fcurves:
        for k in fc.keyframe_points:
            k.interpolation='LINEAR'
    track=actor.animation_data.nla_tracks.new()
    track.name=label
    track.strips.new(label,1,actor.animation_data.action)
    track.mute=True
    actor.animation_data.action=None
for old in list(bpy.data.actions):
    if old.name not in clips:
        bpy.data.actions.remove(old)
actor.scale=(packing.POSE_SCALE,)*3
activate(actor)
skin.select_set(True)
scene.frame_set(1)
bpy.context.view_layer.update()
packing.export_selected(folder/'herbalist.glb',True)


# glTF allows four normalized bytes per vertex. Preserve an exact unit sum
# and all original indices; keep normals and tangent frames at full precision.
def pack_weights(path):
    import json
    import struct
    raw=path.read_bytes()
    size=struct.unpack_from('<I',raw,12)[0]
    data=json.loads(raw[20:20+size])
    binary=raw[28+size:]
    attrs=data['meshes'][0]['primitives'][0]['attributes']
    acc=data['accessors'][attrs['WEIGHTS_0']]
    view=data['bufferViews'][acc['bufferView']]
    assert acc['componentType']==5126 and not acc.get('byteOffset')
    assert 'byteStride' not in view and view['byteLength']==16*acc['count']
    start=view.get('byteOffset',0)
    stop=start+view['byteLength']
    weights=np.frombuffer(binary,dtype='<f4',offset=start,count=acc['count']*4).reshape(-1,4)
    assert np.allclose(weights.sum(axis=1),1,atol=.0001)
    scaled=np.rint(weights*255).astype(int)
    scaled[np.arange(len(weights)),weights.argmax(axis=1)]+=255-scaled.sum(axis=1)
    assert scaled.min()>=0 and scaled.max()<=255
    packed=scaled.astype('u1').tobytes()
    binary=binary[:start]+packed+binary[stop:]
    for item in data['bufferViews']:
        if item.get('byteOffset',0)>=stop:
            item['byteOffset']-=stop-start-len(packed)
    view['byteLength']=len(packed)
    acc.update(componentType=5121,normalized=True)
    data['buffers'][0]['byteLength']=len(binary)
    header=json.dumps(data,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(binary),len(header),b'JSON')
                     +header+struct.pack('<I4s',len(binary),b'BIN\0')+binary)


pack_weights(folder/'herbalist.glb')
