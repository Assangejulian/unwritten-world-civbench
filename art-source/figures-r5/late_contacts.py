"""Check the saved LOD surfaces in metres. Run with Blender after assembly."""
import json
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from workshop import *
from mathutils.bvhtree import BVHTree



def audit(key,tier,fit=False):
    FOLDER=destination(key)
    if fit:
        import assemble,packing
        bpy.ops.wm.open_mainfile(filepath=str(FOLDER/'forms'/(key+'.blend')),load_ui=False,use_scripts=False)
        c=Context(key,tier=='field')
        outfitter(key).build(c)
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
    armour=('shirt','trousers','boots','skirt','puttee','seams','belt','tailoring','metal','tasset','robe','greaves')
    links=weights(skin)
    def surface(terms,limit=.25,source=('skin',)):
        val=[sum(w for name,w in row.items() if name.startswith(terms)) for row in links]
        return [tri for tri in pieces(group=source) if sum(val[i] for i in tri)>limit*len(tri)]
    fingers=surface(('DEF-f_','DEF-thumb','DEF-hand','DEF-palm'))
    palms=tree(fingers)
    exposed=tree(surface(('DEF-thigh','DEF-shin','DEF-foot','DEF-toe','DEF-spine','DEF-upper_arm','DEF-forearm'),.61))
    legs=tree(surface(('DEF-thigh','DEF-shin','DEF-foot','DEF-toe'),.48))
    hands=tree(pieces('Leather glove','Work glove'))
    # Determine held pieces by attachment, including equipment with custom pattern names.
    def mounted(name):
        f=faces[name][0]
        return any(links[i].get('socket_R',0)+links[i].get('socket_L',0)>.8 for i in f)
    grip=[name for name in faces if mounted(name)]
    guards=[n for n in grip if n.lower().startswith('shield')]
    tools=[f for n in grip if n not in guards for f in faces[n]]
    shield=[f for n in guards for f in faces[n]]
    clothes={n:faces[n] for n in faces if n not in grip and defs[n] in armour}
    cloth=tree([tri for ts in clothes.values() for tri in ts])
    below=pieces(group=('trousers',))
    coat=tree([tri for n,ts in clothes.items() if defs[n] in ('shirt','skirt','robe','tasset') for tri in ts if min(points[i].z for i in tri)<.998])
    held,off=tree(tools),tree(shield)
    contacts={
       'heldVsHead':pairs(held,head),'heldVsClothing':pairs(held,cloth),
       'heldVsFingersOrPalm':pairs(held,palms),'heldVsGloves':pairs(held,hands),
       'heldVsLimbsOrTorso':pairs(held,exposed),'heldVsShield':pairs(held,off),
       'shieldVsHead':pairs(off,head),'shieldVsClothing':pairs(off,cloth),
       'shieldVsFingersOrPalm':pairs(off,palms),'shieldVsLimbsOrTorso':pairs(off,exposed),
       'coatVsTrousers':pairs(coat,tree(below)),'skirtVsLegs':pairs(coat,legs),
       'gaiterVsLegs':pairs(tree(pieces('Calf wrap','Bindings','Greave','Gaiter')),legs),
       'pouchVsHand':pairs(tree(pieces('Pouch','Quiver','Belt pouch')),palms),
       'pouchVsTool':pairs(tree(pieces('Pouch','Quiver','Belt pouch')),held)}
    if key in BATCH5+BATCH6 and key not in ('visitor_writer','visitor_engineer','visitor_merchant'):
        cape=pieces('Gathered mantle')
        tunic=pieces('Woven body |')
        assert cape and tunic, (key,tier,'Missing back pattern')
        crossing=tree(cape).overlap(tree(tunic))
        contacts['capeVsTunic']=len(crossing)
        if crossing:
            zone=samples([cape[a] for a,b in crossing])
            print('YOKE',key,tier,[(round(min(v[i] for v in zone),3),round(max(v[i] for v in zone),3)) for i in range(3)])
    if key=='visitor_scientist':
        contacts['vestVsTunic']=pairs(tree(pieces('Folded fronts')),tree(pieces('Woven body |')))
        contacts['vestVsBelt']=pairs(tree(pieces('Folded fronts')),tree(pieces('Embroidered border 1.030')))
        assert contacts['vestVsTunic'] is not None and contacts['vestVsBelt'] is not None
    if key=='janissary':
        trunk=tree(pieces('Tunic. Fitted trunk'))
        for name,part in [('lining','Caftan. Velvet inset'),('trim','Caftan. Gold facings')]:
            contacts[name+'VsTunic']=pairs(tree(pieces(part)),trunk)
            contacts[name+'VsGirdle']=pairs(tree(pieces(part)),tree(pieces('Girdle and knot')))
            assert contacts[name+'VsTunic'] is not None and contacts[name+'VsGirdle'] is not None
    if key=='warriormonk':
        for side,_ in SIDES:
            sleeves=tree(pieces('Fitted sleeve.'+side, 'Cuff.'+side))
            contacts['sleeveVsForearm.'+side]=pairs(sleeves,tree(pieces(group=('skin',))))
            assert contacts['sleeveVsForearm.'+side] is not None
            if contacts['sleeveVsForearm.'+side]:
                arm=pieces(group=('skin',))
                joint=bones['DEF-forearm.'+side].head_local
                line=(bones['DEF-hand.'+side].head_local-joint).normalized()
                for label in ('Fitted sleeve.', 'Cuff.'):
                    hits=tree(pieces(label+side)).overlap(tree(arm))
                    if hits:
                        dots=[(pt-joint).dot(line) for pt in samples([arm[i] for _,i in hits])]
                        print('CONTACT_ZONE',side,label,len(hits),min(dots),max(dots))
                        pts=samples([arm[i] for _,i in hits])
                        print('ARM_ZONE',joint, line, max((pt-joint).cross(line).length for pt in pts))
    if key=='praetorian_guard':
        lames=pieces('Helmet. Neck defence')
        mantle=pieces('Cloak. Pleated train','Cloak. Shoulder folds')
        assert lames and mantle, (key,tier,'Missing neck or cloak patterns')
        contacts['neckPlateVsCloak']=pairs(tree(lames),tree(mantle))
    detail={}
    if contacts['heldVsClothing'] or contacts['shieldVsClothing']:
        for name,ts in clothes.items():
            for side,ob in [('held',held),('shield',off)]:
                if ob and (n:=pairs(tree(ts),ob)):detail[side+' / '+name]=n
    result={'staticTrianglePairs':contacts,'clothingDetail':detail,'mountedPieces':grip,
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
    if key in COATS+TASSELS:
        result['weightedPanels']={b.name:sum(row.get(b.name,0)>.00001 for row in links) for b in bones if b.name.startswith(('robe_','tasset_'))}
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
    keys=[k for k in args if k in LATE]
    if not keys:keys=GROUPS[next(i for i in range(3,7) if '--batch'+str(i) in args)]
    FOLDER=destination(keys[0])
    assert all(destination(k)==FOLDER for k in keys)
    (FOLDER/'studies').mkdir(parents=True,exist_ok=True)
    output=FOLDER/('studies/fit.json' if fitting else 'contacts.json')
    records=json.loads(output.read_text('utf8')) if output.exists() else {}
    for key in keys:
        records[key]={tier:audit(key,tier,fitting) for tier in TIERS}
    output.write_text(json.dumps(records,indent=2),encoding='utf8')
