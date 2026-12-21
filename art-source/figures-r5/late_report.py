"""Independent late-batch checks. Read the actual glTF, Blender measurements and test receipts."""
import sys
sys.dont_write_bytecode=True
import json
import re
from pathlib import Path
from report import ROOT, OUT, TIERS, TESTS, sha, inspect, roster

BATCH=int(next(x[-1] for x in sys.argv if re.fullmatch('--batch[3-6]',x)))
DEST=OUT/f'batch{BATCH}'
SHARED=OUT/'review36'
MANIFEST=Path(__file__).with_name('MOCAP_LIST.md').read_text('utf8')
KEYS=re.findall(rf'^\| {BATCH} \| `(\w+)`',MANIFEST,re.M)
PANELLED={'manatarms','praetorian_guard','wuju_guard','warrior','spearman','pikeman',
           'persian_immortal','qin_crossbow','janissary','warriormonk','archer','crossbow',
           'missionary','apostle','inquisitor','guru','great_person','surgeon',
           'visitor_general','visitor_writer','visitor_artist','visitor_engineer','visitor_merchant',
           'visitor_scientist','visitor_scientist_renaissance'}
LEFT={'manatarms','praetorian_guard','wuju_guard','warrior','spearman','swordsman','skirmisher','persian_immortal',
      'janissary','warriormonk','archer','missionary','apostle','inquisitor','guru','great_person','visitor_writer',
      'visitor_artist','visitor_engineer','visitor_merchant','visitor_scientist'}
CHECKS=TESTS+[f'figure-{name}-check-batch{n}' for n in (1,2,BATCH) for name in ('motion','map')]

def read(key):
    return json.loads((DEST/(key+'.json')).read_text('utf8'))

def baseline(name,folders):
    before=json.loads((SHARED/(name+'.json')).read_text('utf8'))
    modified=[p for p,val in before.items() if not (ROOT/p).is_file() or sha(ROOT/p)!=val]
    added=[]
    for folder in folders:
        for f in (ROOT/folder).rglob('*'):
            if not f.is_file() or SHARED in f.parents or any(OUT/f'batch{n}' in f.parents for n in range(3,7)):continue
            rel=f.relative_to(ROOT).as_posix()
            if rel not in before:added.append(rel)
    return {'total':len(before),'modifiedOrMissing':modified,'added':added}

def report():
    assert len(KEYS)==len(set(KEYS))=={3:10,4:6,5:6,6:8}[BATCH]
    contacts=read('contacts')
    cameras=read('camera')
    data={'schemaVersion':5,'phase':1,'revision':'5.1','batch':BATCH,'capturePlan':roster(),
          'scope':f'Batch {BATCH}, {len(KEYS)} staged characters. R4 remains the standard roster.',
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
              'chestAndHip':torso if key!='visitor_artist' else dims['waist']<dims['hip'] and dims['waist']<dims['chest'],'belowBelt':dims['peakExcess']<.01,
              'portrait':bool(form.get('face_triangles')) and len(con['eyePosition'])==2,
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
            if key in LEFT:
                gate['leftTool']=con.get('leftPropTip')=='socket_L' and out['parentByBone'].get('tip_L')=='socket_L'
            out['staticChecks']=gate
            if not all(gate.values()):failures.append([key,t,[n for n,test in gate.items() if not test]])
            item[t]=out
            print(key,t,out['triangles'],out['bones'],out['bytes'],round(dims['waistHip'],4),flush=True)
    for t in TIERS:
        rows=[f[t] for f in data['figures'].values()]
        data['totals'][t]={n:sum(r[n] for r in rows) for n in ['bytes','triangles']}
    for name in CHECKS:
        path=(DEST if name.endswith(f'-batch{BATCH}') else SHARED)/'regression'/(name+'.exit')
        log=path.with_suffix('.log')
        if path.is_file() and log.is_file():
            data['tests'][name]={'exit':int(path.read_text('utf8').strip()),'log':log.relative_to(OUT).as_posix(),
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
      'The fitted poses are static. Test moving joints and equipment again after importing captured motion.',
      'The contact audit covers named surfaces. It does not detect every self-intersection. Nested straps, scabbards, sleeve linings or armour may overlap.',
      'The field mesh simplifies crests, facial hair, tiny straps and finger detail. Directional vertex gaps do not measure exact surface contact.']
    if 'visitor_artist' in KEYS:
        data['limitations'].append('The artist uses a fitted waist and a draped dress with a separate waist check.')
    (DEST/'report.json').write_text(json.dumps(data,indent=2),encoding='utf8')
    print('TOTALS',data['totals'],'FAILURES',failures,flush=True)
    if failures:raise SystemExit(1)

if __name__=='__main__':report()
