"""Audit static contacts on fitted clothing and on each exported skinned mesh."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from workshop import *
from mathutils.bvhtree import BVHTree
import json


def check_packed(uid,tier):
    """Repeat clearance checks on the reduced Blender surface used in the GLB."""
    bpy.ops.wm.open_mainfile(filepath=str(OUT/'baked'/tier/(uid+'.blend')),load_ui=False,use_scripts=False)
    rig=bpy.data.objects['R5.'+uid]
    me=bpy.data.objects['Skin.'+uid].data
    index=json.loads(bpy.data.texts['PatternIndex.json'].as_string())
    tags=me.attributes['PatternID'].data
    points=[v.co.copy() for v in me.vertices]
    groups=defaultdict(list)
    names=defaultdict(list)
    for f in me.polygons:
        obj=index[str(tags[f.index].value)]
        group,name=obj['group'],obj['name']
        names[name].append(tuple(f.vertices))
        groups[group].append(tuple(f.vertices))
    def tree(parts,keys):
        faces=[f for group in keys for f in parts[group]]
        return BVHTree.FromPolygons(points,faces) if faces else None
    def bygroup(*keys):return tree(groups,keys)
    def match(*prefix):return tree(names,[k for k in names if k.startswith(prefix)])
    def overlap(a,b):return len(a.overlap(b)) if a and b else None
    weapon=match('Gladius.','Uchigatana.','Rifle.Action','Rifle.Walnut')
    head=bygroup('head','detail')
    cloth=bygroup('shirt','trousers','metal','seams','belt','skirt','tasset','boots','puttee','greaves')
    shield=match('Scutum.')
    pairs={'weaponVsClothing':overlap(weapon,cloth),'weaponVsHead':overlap(weapon,head),
           'shieldVsClothing':overlap(shield,cloth),'weaponVsShield':overlap(weapon,shield),
           'gunSlingVsClothing':overlap(match('Rifle.Sling'),cloth)}
    pockets=match('Box pleat breast pocket')
    harness=match('Kit.Suspenders')
    accessories={'suspendersVsBellows':overlap(harness,pockets),
                 'forearmSplintsVsSheath':overlap(match('Kote sleeves'),match('Saya')),
                 'wrapVsBoot':overlap(bygroup('puttee'),bygroup('boots'))}
    result={'equipmentPairs':accessories,'trianglePairs':pairs,'triangles':sum(len(f.vertices)-2 for f in me.polygons),
            'patterns':len(names),'lowestM':round(min(pt.z for pt in points),6)}
    if uid!='roman_legion':
        shins=bygroup('puttee','greaves')
        legs=bygroup('trousers')
        if not legs or not shins:raise ValueError('Missing shin or trouser surface')
        pairs['trousersVsWrap']=overlap(legs,shins)
        rays={}
        # Probe the two layers from the leg axis. The complete triangle check
        # above also covers inclined hems outside this common-height band.
        levels=np.arange(.361,.457,.001) if uid=='hatamoto_samurai' else np.arange(.224,.349,.001)
        vectors=[V((cos(a),sin(a),0)) for a in np.arange(180)*tau/180]
        for h,_ in SIDES:
            foot=rig.data.bones['DEF-foot.'+h].head_local
            knee=rig.data.bones['DEF-shin.'+h].head_local
            missed=0;clearances=[]
            for z in levels:
                centre=foot.lerp(knee,float((z-foot.z)/(knee.z-foot.z)))
                for v in vectors:
                    d=legs.ray_cast(centre,v,.132)[3]
                    if d is None:continue
                    e=shins.ray_cast(centre,v,.132)[3]
                    if e is None:missed+=1
                    else:clearances.append(e-d)
            rays[h]=dict(withTrousers=len(clearances),uncovered=missed,nonpositive=sum(d<=0 for d in clearances),
                         minimumMm=round(min(clearances)*1000,3) if clearances else None)
        # A second independent test casts from outside in. This catches gaps in
        # the wrapping even where the trouser mesh stops above that level.
        samples=np.linspace(.122,.360,46) if uid=='infantry' else np.linspace(.143,.446,56)
        dirs=[V((cos(a),sin(a),0)) for a in np.arange(360)*tau/360]
        coverage={}
        for h,_ in SIDES:
            ankle=rig.data.bones['DEF-foot.'+h].head_local
            knee=rig.data.bones['DEF-shin.'+h].head_local
            hits=protrude=0
            for z in samples:
                centre=ankle.lerp(knee,float((z-ankle.z)/(knee.z-ankle.z)))
                for axis in dirs:
                    start=centre+axis*.15
                    wrap=shins.ray_cast(start,-axis,.15)[3]
                    trouser=legs.ray_cast(start,-axis,.15)[3]
                    hits+=int(wrap is not None)
                    protrude+=int(trouser is not None and (wrap is None or trouser<wrap))
            coverage[h]={'rays':len(samples)*len(dirs),'hits':hits,'clothOutside':protrude}
        result['outerRays']=coverage
        result['shin']={'incrementDegrees':2,'heightRangeMetres':[round(float(z),3) for z in (levels[0],levels[-1])],
                        'testedRays':len(levels)*len(vectors)*2,'legs':rays}
    print('PACKED_CONTACT',uid,tier,result,flush=True)
    return result


def check(uid,tier):
    bpy.ops.wm.open_mainfile(filepath=str(OUT/'blend'/tier/(uid+'.blend')),load_ui=False,use_scripts=False)
    rig=bpy.data.objects['R5.'+uid]
    bones=rig.data.bones
    items=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.parent==rig]
    def surface(group):
        v,f=[],[]
        for ob in group:
            offset=len(v)
            v.extend(a.co[:] for a in ob.data.vertices)
            f.extend([i+offset for i in p.vertices] for p in ob.data.polygons)
        return BVHTree.FromPolygons(v,f) if f else None
    def cross(x,y):
        return len(x.overlap(y)) if x and y else None
    blade=surface([ob for ob in items if ob.name.startswith(('Rifle.Walnut','Rifle.Action','Gladius.','Uchigatana.'))])
    body=surface([ob for ob in items if ob.get('r5_group') in ('shirt','trousers','metal','seams','belt','skirt','tasset','boots')])
    shield=surface([ob for ob in items if ob.name.startswith('Scutum.')])
    head=surface([ob for ob in items if ob.get('r5_group') in ('head','detail')])
    accessories=surface([ob for ob in items if ob.name.startswith(('Kit.Cartridges','Kit.Haversack','Kit.Suspenders'))])
    sling=surface([ob for ob in items if ob.name.startswith('Rifle.Sling')])
    wrist,grips={},{}
    hand=next((ob for ob in items if ob.get('r5_group')=='skin'),None)
    for h,s in SIDES:
        def joint(label):return bones['DEF-'+label+'.'+h].head_local
        w=joint('hand')
        palm=joint('f_middle.01') if not tier=='field' else bones['DEF-hand.'+h].tail_local
        wrist[h]=round((w-joint('forearm')).angle(palm-w)*180/pi,2)
        if hand:
            centre=bones['socket_'+h].head_local
            grips[h]=round(min((v.co-centre).length for v in hand.data.vertices),6)
    b={'weaponVsClothing':cross(blade,body),'weaponVsShield':cross(blade,shield),'weaponVsHead':cross(blade,head),
       'shieldVsClothing':cross(shield,body),'gunVsKit':cross(blade,accessories),'slingVsClothing':cross(sling,body)}
    print('CONTACT',uid,tier,b,wrist,flush=True)
    return {'trianglePairs':b,'wristAngleDeg':wrist,'nearestSkinToGripMetres':grips}


if __name__=='__main__':
    keys=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    assert set(keys)<=set(PILOTS)
    proof={}
    for uid in (keys or PILOTS):
        proof[uid]={}
        for tier in TIERS:
            sample=check(uid,tier)
            sample['packed']=check_packed(uid,tier)
            proof[uid][tier]=sample
    name='contact-sample.json' if keys else 'contact.json'
    (OUT/name).write_text(json.dumps(proof,indent=2),encoding='utf8')
