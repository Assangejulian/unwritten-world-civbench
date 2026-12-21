"""Check the saved LOD surfaces in metres. Run with Blender after assembly."""
import json
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from workshop import *
from mathutils.bvhtree import BVHTree

FOLDER=OUT/'batch2'

def audit(key,tier,fit=False):
    if fit:
        import assemble,packing
        bpy.ops.wm.open_mainfile(filepath=str(FOLDER/'forms'/(key+'.blend')),load_ui=False,use_scripts=False)
        c=Context(key,tier=='field')
        import importlib
        mod=importlib.import_module('trades' if key in ('builder','militaryengineer') else 'hidework' if key in ('slinger','warakaq','zulu_impi') else 'trail')
        mod.build(c)
        for obj in bpy.context.scene.objects:
            if obj not in c.items and obj!=c.rig and obj.name in bpy.context.view_layer.objects:obj.hide_set(True)
        bpy.context.view_layer.update()
        from sections import dimensions
        dimensions(c)
        packing.prepare(c)
        c.rig.scale=(POSE_SCALE,)*3
    else:bpy.ops.wm.open_mainfile(filepath=str(FOLDER/'baked'/tier/(key+'.blend')),load_ui=False,use_scripts=False)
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
    def grip_gap(pattern,target):
        # Long shafts can cross a hand with no vertex near the handle centre.
        # Sample each triangle near the grip as well as the finger vertices.
        if not pattern or not palms:return None
        best=gap(fingers,target)/1000.
        for face in pattern:
            a,b,c=(points[i] for i in face)
            edge=max((b-a).length,(c-a).length,(b-c).length)
            if palms.find_nearest((a+b+c)/3,edge+best)[0] is None:continue
            steps=min(96,1+int(edge/.004))
            for i in range(steps+1):
                pt=a+(b-a)*(i/steps)
                for j in range(steps+1-i):
                    distance=palms.find_nearest(pt+(c-a)*(j/steps),best)[3]
                    if distance is not None:best=min(best,distance)
        return round(best*1000.,4)
    def span(pts):
        return max(p.z for p in pts)-min(p.z for p in pts)
    heights=rig.scale.x/POSE_SCALE
    head=tree(pieces(group=('head','detail','hair')))
    cloth=tree(pieces(group=('shirt','trousers','boots','skirt','puttee','seams','belt','tailoring')))
    links=weights(skin)
    def surface(terms,limit=.25,source=('skin',)):
        val=[sum(w for name,w in row.items() if name.startswith(terms)) for row in links]
        return [tri for tri in pieces(group=source) if sum(val[i] for i in tri)>limit*len(tri)]
    fingers=surface(('DEF-f_','DEF-thumb','DEF-hand','DEF-palm'))
    palms=tree(fingers)
    exposed=tree(surface(('DEF-thigh','DEF-shin','DEF-foot','DEF-toe','DEF-spine','DEF-upper_arm','DEF-forearm'),.61))
    legs=tree(surface(('DEF-thigh','DEF-shin','DEF-foot','DEF-toe'),.48))
    hands=tree(pieces('Leather glove','Work glove'))
    tools=pieces('Tool.','Staff.','Knife.','Sling |','Iklwa |','Scroll.')
    shield=pieces('Isihlangu |')
    below=pieces(group=('trousers',))
    coat=tree(pieces('Woven body','Overlapping hide','Wildcat skin'))
    held,off=tree(tools),tree(shield)
    contacts={
       'heldVsHead':pairs(held,head),'heldVsClothing':pairs(held,cloth),
       'heldVsFingersOrPalm':pairs(held,palms),'heldVsGloves':pairs(held,hands),
       'heldVsLimbsOrTorso':pairs(held,exposed),'heldVsShield':pairs(held,off),
       'shieldVsHead':pairs(off,head),'shieldVsClothing':pairs(off,cloth),
       'shieldVsFingersOrPalm':pairs(off,palms),'shieldVsLimbsOrTorso':pairs(off,exposed),
       'coatVsTrousers':pairs(coat,tree(below)),'skirtVsLegs':pairs(coat,legs),
       'gaiterVsLegs':pairs(tree(pieces('Andean bindings')),legs),
       'pouchVsHand':pairs(tree(pieces('Leather pouch','Dispatch bag')),palms),
       'pouchVsTool':pairs(tree(pieces('Leather pouch','Dispatch bag')),held)}
    result={'staticTrianglePairs':contacts,
            'toolVertexClearanceMm':gap(tools,palms),
            'handVertexToToolMm':gap(fingers,held),
            'handVertexToShieldMm':gap(fingers,off),
            'sampledToolGapMm':grip_gap(tools,held),
            'sampledShieldGapMm':grip_gap(shield,off),
            'heightM':round(heights*span(points),6),
            'floorM':round(heights*min(pt.z for pt in points),6),
            'minBoneLength':round(min(b.length for b in bones),7),
            'minBindDeterminant':round(min(b.matrix_local.to_3x3().determinant() for b in bones),6),
            'triangles':len(me.polygons),'patterns':len(faces),'propFaces':len(tools),
            'eyePosition':[]}
    if key in COATS:
        result['weightedPanels']={b.name:sum(row.get(b.name,0)>.00001 for row in links) for b in bones if b.name.startswith('robe_')}
    if key in LEFT_TOOLS:
        result['leftPropTip']=bones['tip_L'].parent.name
    eyes=samples([f for name,group in faces.items() if 'face.eyes' in name.lower() for f in group])
    if eyes:
        blockers=tree(tools+shield)
        targets=[sum((v for v in eyes if (v.x<0)==right),V())/sum((v.x<0)==right for v in eyes) for right in (True,False)]
        result['eyePosition']=[list(v) for v in targets]
        result['blockedEyes']={str(deg):sum(blockers.ray_cast(pt,norm(V((sin(radians(deg)),-cos(radians(deg)),.042))),1.)[0] is not None for pt in targets)
            for deg in (0,37,45,-37,-45)} if blockers else {}
    print('CHECK',key,tier,len(me.polygons),{k:n for k,n in contacts.items() if n},result.get('blockedEyes'),result['floorM'],flush=True)
    return result

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    fitting='--fit' in args
    keys=[k for k in args if k in BATCH2] or BATCH2
    output=FOLDER/('studies/fit.json' if fitting else 'contacts.json')
    records=json.loads(output.read_text('utf8')) if len(keys)<8 and output.exists() else {}
    for key in keys:
        records[key]={tier:audit(key,tier,fitting) for tier in TIERS}
    output.write_text(json.dumps(records,indent=2),encoding='utf8')
