"""Independent Batch 2 checks. Read the actual glTF, Blender measurements and test receipts."""
import sys
sys.dont_write_bytecode=True
import json
import re
from pathlib import Path
from report import ROOT, OUT, TIERS, TESTS, sha, inspect, roster

DEST=OUT/'batch2'
MANIFEST=Path(__file__).with_name('MOCAP_LIST.md').read_text('utf8')
KEYS=re.findall(r'^\| 2 \| `(\w+)`',MANIFEST,re.M)
PANELLED=('scout','envoy','slinger','warakaq','zulu_impi')
CHECKS=TESTS+[f'figure-{name}-check-batch{n}' for n in (1,2) for name in ('motion','map')]

def read(key):
    return json.loads((DEST/(key+'.json')).read_text('utf8'))

def baseline(name,folders):
    before=read(name)
    modified=[p for p,val in before.items() if not (ROOT/p).is_file() or sha(ROOT/p)!=val]
    added=[]
    for folder in folders:
        for f in (ROOT/folder).rglob('*'):
            if not f.is_file() or DEST in f.parents:continue
            rel=f.relative_to(ROOT).as_posix()
            if rel not in before:added.append(rel)
    return {'total':len(before),'modifiedOrMissing':modified,'added':added}

def report():
    assert len(KEYS)==len(set(KEYS))==8
    contacts=read('contacts')
    cameras=read('camera')
    data={'schemaVersion':5,'phase':1,'revision':'5.1','batch':2,'capturePlan':roster(),
          'scope':'Eight Blender characters, eight logical units. R4 remains the standard roster.',
          'method':{
            'geometry':'Decoded staged glTF accessors and inverse bind matrices for each target LOD.',
            'dimensions':'Horizontal garment sections at 1.31, 1.06 and 0.91 m on a 1.75 m stand before LOD reduction. Full spans exclude arms, belts and equipment. Body ratios are measured on the source form.',
            'height':'Full packed height including headgear and props. Body height and head count use the crown and chin of the MPFB form.',
            'occlusion':'Red channel of the decoded WebP ORM texture, also sampled at UV triangle centroids. AO baked on the actual reduced geometry using Cycles CPU.',
            'contacts':'BVH intersections on the final reduced mesh using named pattern surfaces and bone influences. Counts include concealed contacts. An absent surface is null. Eye rays test equipment at five angles. No animated frames are inferred.',
            'review':'The original sprite and turnaround are shown alongside R4 and R5.1 from the same orthographic camera. The map projection, time, zoom and weather are locked.',
            'motion':'No takes supplied. No animation or synthetic travel cycle is embedded.'},
          'figures':{},'tests':{},'totals':{},'failures':[]}
    failures=data['failures']
    for tier in TIERS:
        assert {f.stem for f in (DEST/tier).glob('*.glb')}==set(KEYS)
    for key in KEYS:
        form=read('forms/'+key)
        body=form['measurements']
        item=data['figures'][key]={'body':body,'referenceSprite':form['sprite'],'source':'MPFB 2 + Rigify'}
        for t in TIERS:
            low=t=='field'
            out=inspect(DEST/t/(key+'.glb'))
            facts=read('metrics/'+t+'/'+key)
            dims=facts.pop('widths')
            item['source']=facts['origin']
            con=contacts[key][t]
            out.update(source=facts['origin'],metadata=facts,dimensions={'R5':dims},contacts=con)
            ao=out['occlusionTexture']
            repeat=DEST/'roundtrip'/t/(key+'.glb')
            out['packedMasterReexportIdentical']=repeat.exists() and out['sha256']==sha(repeat)
            masters={label:str(Path(label)/t/(key+'.blend')) for label in ['blend','baked']}
            out['blenderMasters']=masters
            torso=(.85<=dims['waistHip']<=.98 and dims['hip']<=dims['chest'])
            panels=con.get('weightedPanels',{})
            uniform=con['staticTrianglePairs']
            gate={
              'triangles':(3000<=out['triangles']<=6000 if low else 10000<=out['triangles']<=25000),
              'maxBytes':low or out['bytes']<=2500000,
              'bones':out['bones']<=(30 if low else 65),
              'tree':out['hierarchy'] and out['sockets'] and con['minBoneLength']>0,
              'handedness':out['axisTransformDeterminant']==1 and con['minBindDeterminant']>0,
              'mesh':all(out[k]==0 for k in ('normalZero','invalidNormals','unbound','zeroArea')),
              'webp':all(im['format']=='WEBP' for im in out['textures']) and 84<=facts['bake']['quality']<=88,
              'pbr':out['uvSets']>0 and out['textureCount']==3 and all(a['size']==([512,512] if low else [1024,1024]) for a in out['textures']),
              'occlusion':ao['present'] and ao['mean']<1 and ao['min']<1 and ao['std']>.02 and
                  ao['triangleCentroids']['mean']<.997 and ao['strength']>0 and .12<=facts['bake']['distance']<=.22,
              'clothBones':(4<=len(panels)<=6 and min(panels.values())>0) if key in PANELLED else not panels,
              'heads':6.8<=body['head_count']<=7.2,
              'chestAndHip':torso,'belowBelt':dims['peakExcess']<.01,
              'ground':abs(con['floorM'])<.002,
              'masters':all((DEST/name).exists() for name in masters.values()),
              'reexport':out['packedMasterReexportIdentical'],
              'restPose':facts['motion']['status']=='pending' and not out['clips'],
              'archetype':facts['motion']['archetype']==data['capturePlan']['familyById'][key],
              'toolPresent':con['propFaces']>0,
              'bodyClearance':not any(uniform[n] for n in ('heldVsHead','heldVsClothing','heldVsShield',
                         'shieldVsHead','shieldVsClothing','skirtVsLegs','gaiterVsLegs','coatVsTrousers','pouchVsTool')),
              'handsClear':not any(uniform[n] for n in ('heldVsFingersOrPalm','heldVsGloves',
                   'heldVsLimbsOrTorso','shieldVsFingersOrPalm','shieldVsLimbsOrTorso','pouchVsHand')),
              'eyesClear':bool(con.get('blockedEyes')) and not any(con['blockedEyes'].values()),
              'topology':con['triangles']==out['triangles'],
              'cameraLocked':all(cameras['r4'][key+'-'+name][v]==cameras['r5'][key+'-'+name][v]
                 for name in ('map','mapfield') for v in ('zoom','view','projection','time','weather','daylight'))}
            if key in ('settler','slinger','warakaq','militaryengineer','zulu_impi'):
                gate['leftTool']=con.get('leftPropTip')=='socket_L' and out['parentByBone'].get('tip_L')=='socket_L'
            out['staticChecks']=gate
            if not all(gate.values()):failures.append([key,t,[n for n,test in gate.items() if not test]])
            item[t]=out
            print(key,t,out['triangles'],out['bones'],out['bytes'],round(dims['waistHip'],4),flush=True)
    for t in TIERS:
        rows=[f[t] for f in data['figures'].values()]
        data['totals'][t]={n:sum(r[n] for r in rows) for n in ['bytes','triangles']}
    for name in CHECKS:
        path=DEST/'regression'/(name+'.exit')
        log=path.with_suffix('.log')
        if path.is_file() and log.is_file():
            data['tests'][name]={'exit':int(path.read_text('utf8').strip()),'log':log.relative_to(DEST).as_posix(),
                                'skips':[l for l in log.read_text('utf8',errors='replace').splitlines() if l.startswith('SKIP')]}
        if data['tests'].get(name,{}).get('exit')!=0:failures.append(['test',name])
    data['reproduction']={'sameBytes':sum(row[t]['packedMasterReexportIdentical'] for row in data['figures'].values() for t in TIERS),
                          'pairs':len(data['figures'])*len(TIERS)}
    data['protected']=baseline('protected',['saves','src','web/assets/figures','web/assets/companies',
                                           'output/figures-r3/blend','output/figures-r3/refs'])
    data['priorWork']=baseline('previous',['output/figures-r5','output/figures-r5-pilot'])
    for label in ['protected','priorWork']:
        if data[label]['modifiedOrMissing'] or data[label]['added']:failures.append([label,'unexpected changes'])
    data['limitations']=[
      'The fitted poses are static. Digging, staff plants, sling rotation and thrusts need new contact tests after actual takes arrive.',
      'Cloak and pack fittings, overlapping hide flaps and wrist or ankle wraps have intentional assembly contacts. The contact checks only cover the listed pairs.',
      'The map mesh simplifies facial hair, feather edges, braided cords and fingers. The shield obscures part of the left arm and chest at oblique angles.',
      'The bare torso measurement for zulu_impi includes the underlying body envelope. The animal-hide apron is measured with all its strips.']
    (DEST/'report.json').write_text(json.dumps(data,indent=2),encoding='utf8')
    print('TOTALS',data['totals'],'FAILURES',failures,flush=True)
    if failures:raise SystemExit(1)

if __name__=='__main__':report()
