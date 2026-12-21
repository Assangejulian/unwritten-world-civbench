"""Independent Batch 1 checks. Read the actual glTF, Blender measurements and test receipts."""
import sys
sys.dont_write_bytecode=True
import json
import re
from pathlib import Path
from report import ROOT, OUT, TIERS, TESTS, sha, inspect, roster

DEST=OUT/'batch1'
MANIFEST=Path(__file__).with_name('MOCAP_LIST.md').read_text('utf8')
KEYS=re.findall(r'^\| 1 \| `(\w+)`',MANIFEST,re.M)
OP='journalist_operator'
PRESS='journalist'
LAB='visitor_scientist_modern'
FEMALE=(PRESS,'archaeologist')
CHECKS=TESTS+['figure-motion-check-batch1','figure-map-check-batch1']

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
    assert len(KEYS)==len(set(KEYS))==10
    contacts=read('contacts')
    cameras=read('camera')
    data={'schemaVersion':5,'phase':1,'revision':'5.1','batch':1,'capturePlan':roster(),
          'scope':'Ten Blender characters, nine logical units. R4 remains the standard roster.',
          'method':{
            'geometry':'Decoded staged glTF accessors and inverse bind matrices for each target LOD.',
            'dimensions':'Horizontal garment sections at 1.31, 1.06 and 0.91 m on a 1.75 m stand before LOD reduction. Full spans exclude arms, belts and equipment. Body ratios are measured on the source form.',
            'height':'Packed standing height in metres after the uniform authoring scale. Camera height includes both controls. The anatomy scale factor is measured separately from hats and hair.',
            'occlusion':'Red channel of the decoded WebP ORM texture, also sampled at UV triangle centroids. AO baked on the actual reduced geometry using Cycles CPU.',
            'contacts':'Named Blender triangles after reduction. Counts include contacts at seams, inside garments and on instruments. Null means an absent pair. The eye, nose, mouth and chin rays test camera occlusion only. An overlap test cannot certify arbitrary movement.',
            'review':'R4 and R5.1 use a fixed orthographic camera per pose and matched map projection. The operator has no individual turnaround. The reporter and photographer share the original two-person sprite and one logical map unit.',
            'motion':'No takes supplied. No animation or synthetic travel cycle is embedded.'},
          'figures':{},'tests':{},'interview':{},'totals':{},'failures':[]}
    failures=data['failures']
    for tier in TIERS:
        assert {f.stem for f in (DEST/tier).glob('*.glb')}==set(KEYS)
    for key in KEYS:
        form=read('forms/'+key)
        body=form['measurements']
        item=data['figures'][key]={'body':body,'referenceSprite':form['sprite'],'source':'MPFB 2 + Rigify'}
        if key==OP:item['referenceLimitation']='Use only the man on the left of journalist. The turnaround depicts the woman.'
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
            torso=key in FEMALE or (.85<=dims['waistHip']<=.98 and dims['hip']<=dims['chest'])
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
              'clothBones':(4<=len(panels)<=6 and min(panels.values())>0) if key in (PRESS,LAB) else not panels,
              'heads':key in FEMALE or 6.8<=body['head_count']<=7.2,
              'chestAndHip':torso,'belowBelt':dims['peakExcess']<.01,
              'ground':abs(con['floorM'])<.002,
              'masters':all((DEST/name).exists() for name in masters.values()),
              'reexport':out['packedMasterReexportIdentical'],
              'restPose':facts['motion']['status']=='pending' and not out['clips'],
              'archetype':facts['motion']['archetype']==data['capturePlan']['familyById'][key],
              'noWeaponHeadContact':not uniform['gunVsHead'],
              'noWrapOverlap':not uniform['trousersVsWrap'],
              'cameraLocked':all(cameras['r4'][key+'-'+name][v]==cameras['r5'][key+'-'+name][v]
                 for name in ('map','mapfield') for v in ('zoom','view','projection','time','weather','daylight'))}
            if key==LAB:
                gate['coatClearance']=uniform['outerCoatVsLowerGarment']==0
                gate['monograph']=uniform['bookVsCoat']==uniform['bookVsSleeves']==uniform['Bound blue monograph vs forearms and hands']==0
            if key==OP:
                fit=con['camera']
                ratio=con['heightM']/contacts[PRESS][t]['heightM']
                data['interview'][t]={'standingHeightRatio':round(ratio,6),'camera':fit,'authoringHeightRatio':facts['support']['heightFactor']}
                gate.update(heights=1.05<=ratio<=1.08 and 1.05<=facts['support']['heightFactor']<=1.08,
                      cameraScale=.18<=fit['fractionOfStandingHeight']<=.22,
                      cameraClear=fit['headPairs']==fit['forearmAndHandPairs']==0 and all(n==0 for n in fit['grips'].values()),
                      faceVisible=not any(fit['faceLandmarksBlockedByCamera'].values()),
                      shoulderRest=bool(fit['padShoulderPairs']) or fit['padVertexGapMm']<3.)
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
      'Static fitted poses only. Walking, focus pulls, treatment, strumming and firing require source motion and new contact checks.',
      'There are four hand/fretboard triangle pairs per LOD. The guitar body clears the hands. Shoulder straps meet forearm skin beneath the cuffs of the photographer and naturalist. Low LOD simplifies hands, hair, glasses and the net.',
      'The shoulder camera is on the anatomical right. As the view approaches right profile it can hide a portion of the face. The paired map view uses one party badge.',
      'The male operator has only a small original sprite. Suit details and the side and rear silhouette were interpreted from period dress.',
      'The eye line is above the camera body, with a deliberate gap to the finder. The shoulder pad is seated into the cloth. No lens-to-eye seal was attempted.']
    (DEST/'report.json').write_text(json.dumps(data,indent=2),encoding='utf8')
    print('TOTALS',data['totals'],'FAILURES',failures,flush=True)
    if failures:raise SystemExit(1)

if __name__=='__main__':report()
