"""Check the saved LOD surfaces in metres. Run with Blender after assembly."""
import json
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from workshop import *
from mathutils.bvhtree import BVHTree

FOLDER=OUT/'batch1'

def audit(key,tier):
    bpy.ops.wm.open_mainfile(filepath=str(FOLDER/'baked'/tier/(key+'.blend')),load_ui=False,use_scripts=False)
    rig=bpy.data.objects['R5.'+key]
    skin=bpy.data.objects['Skin.'+key]
    me=skin.data
    bones=rig.data.bones
    index=json.loads(bpy.data.texts['PatternIndex.json'].as_string())
    tags=me.attributes['PatternID'].data
    points=[v.co.copy() for v in me.vertices]
    faces=defaultdict(list)
    defs={}
    for f in me.polygons:
        origin=index[str(tags[f.index].value)]
        label=origin['name']
        faces[label].append(tuple(f.vertices))
        defs[label]=origin['group']

    def samples(pattern):
        return [points[i] for i in {j for tri in pattern for j in tri}]
    def pieces(*prefixes,group=()):
        return [f for name,piece in faces.items() if name.startswith(prefixes) or defs[name] in group for f in piece]
    def tree(tri):
        if tri:return BVHTree.FromPolygons(points,tri)
    def pairs(x,y):
        return len(x.overlap(y)) if x and y else None
    def gap(tri,surface):
        if tri and surface:
            return round(min(surface.find_nearest(p)[3] for p in samples(tri))*1000,4)
    def span(pts):
        return max(p.z for p in pts)-min(p.z for p in pts)
    heights=rig.scale.x/POSE_SCALE
    hand=tree(pieces(group=('skin',)))
    head=tree(pieces(group=('head','hair','detail','glasses')))
    garment=tree(pieces(group=('shirt','trousers','boots','seams','tasset','puttee','skirt')))
    gun=tree(pieces('Rifle.Action','Rifle.Walnut','Scope.','Rifle.Percussion'))
    layer=tree(pieces(group=('puttee',)))
    below=tree(pieces(group=('trousers',)))
    contacts={'gunVsHead':pairs(gun,head),'gunVsUniform':pairs(gun,garment),
              'slingVsHands':pairs(tree(pieces('Rifle.Sling')),hand),
              'trousersVsWrap':pairs(layer,below)}
    checks=['Bound blue','Press notebook','Ribbon micro','Rolled field','Brush and','Electric guitar','Rosewood',
            'Field notes','Cedar pencil','Camera.','Shoulder straps']
    for label,tri in faces.items():
        if label.startswith(tuple(checks)):
            contacts[label+' vs forearms and hands']=pairs(tree(tri),hand)
    result={'staticTrianglePairs':contacts,'heightM':round(heights*span(points),6),
            'floorM':round(heights*min(pt.z for pt in points),6),
            'minBoneLength':round(min(b.length for b in bones),7),
            'minBindDeterminant':round(min(b.matrix_local.to_3x3().determinant() for b in bones),6),
            'patterns':len(faces)}
    if key in COATS:
        names=[g.name for g in skin.vertex_groups]
        result['weightedPanels']={b.name:sum(any(names[g.group]==b.name and g.weight>.00001 for g in v.groups)
                   for v in me.vertices) for b in bones if b.name.startswith('robe_')}
        coat=tree(pieces('Vented coat'))
        contacts['outerCoatVsLowerGarment']=pairs(coat,below)
        if key=='visitor_scientist_modern':
            book=tree(pieces('Bound blue monograph'))
            contacts['bookVsCoat']=pairs(book,coat)
            contacts['bookVsSleeves']=pairs(book,tree(pieces('Set-in sleeves')))
            result['bookVsHandVertexGapMm']=gap(pieces('Exposed extremities'),book)
    # Distinguish hidden wrist and sleeve overlaps from actual finger contacts.
    if tier=='gallery':
        links=weights(skin)
        finger=[sum(w for joint,w in row.items() if joint.startswith(('DEF-f_','DEF-thumb.'))) for row in links]
        digits=tree([f for f in pieces(group=('skin',)) if max(finger[i] for i in f)>.2])
        result['fingerTrianglePairs']={name:pairs(tree(tri),digits) for name,tri in faces.items()
                       if name.startswith(tuple(checks))}
    if key=='journalist_operator':
        device=pieces('Camera.')
        camera=tree(device)
        eyes=samples([f for name,group in faces.items() if 'face.eyes' in name.lower() for f in group])
        if not eyes:raise RuntimeError('No eye targets')
        # Test both eyes, nose, mouth and the midline of the chin. Start directly
        # on the face and sample toward the matching orthographic cameras.
        targets=[sum((v for v in eyes if (v.x<-.011)==right),V())/sum((v.x<-.011)==right for v in eyes)
                 for right in (True,False)]
        eye=(targets[0]+targets[1])*.5
        for z in (.033,.066,.095):
            start=eye-V((0,.24,z))
            hit=head.ray_cast(start,Y,.55)[0]
            if hit is None:raise RuntimeError('Cannot locate central face surface')
            targets.append(hit)
        rays={}
        for degrees in (0,17,37.24,45,-37.24,-45):
            d=radians(degrees)
            v=V((sin(d),-cos(d),2.75/65)).normalized()
            rays[str(degrees)]=[name for pt,name in zip(targets,['eye.R','eye.L','nose','mouth','chin'])
                                 if camera.ray_cast(pt,v,1.)[0] is not None]
        pad=pieces('Camera.Shoulder rest')
        shirt=tree(pieces('Set-in sleeves','Shaped jacket','Sleeve head'))
        def radialGap(side):
            tri=pieces('Camera.Grip.'+side)
            ends=samples(tri)
            axis=norm(bones['socket_'+side].tail_local-bones['socket_'+side].head_local)
            center=sum(ends,V())/len(ends)
            divide=lambda v:(v-center).dot(axis)
            lo=[v for v in ends if divide(v)<0]
            hi=[v for v in ends if divide(v)>=0]
            # Sample along the actual reduced barrel edges, including the midpoint.
            distances=[]
            for a in lo:
                b=min(hi,key=lambda pt:(pt-a).cross(axis).length)
                for i in range(65):distances.append(hand.find_nearest(a.lerp(b,i/64))[3])
            return round(min(distances)*1000,4)
        result['camera']={
          'heightM':round(span(samples(device))*heights,5),
          'fractionOfStandingHeight':round(span(samples(device))/span(points),6),
          'forearmAndHandPairs':pairs(camera,hand),'headPairs':pairs(camera,head),
          'padShoulderPairs':pairs(tree(pad),shirt),'padVertexGapMm':gap(pad,shirt),
          'grips':{s:pairs(tree(pieces('Camera.Grip.'+s)),hand) for s,h in SIDES},
          'sampledGripClearanceMm':{s:radialGap(s) for s,h in SIDES},
          'faceLandmarksBlockedByCamera':rays,
          'targets':[[round(x,5) for x in pt] for pt in targets]}
    print('CHECK',key,tier,json.dumps(result),flush=True)
    return result

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    output=FOLDER/'contacts.json'
    records=json.loads(output.read_text('utf8')) if args and output.exists() else {}
    for key in args or BATCH1:
        records[key]={tier:audit(key,tier) for tier in TIERS}
    output.write_text(json.dumps(records,indent=2),encoding='utf8')
