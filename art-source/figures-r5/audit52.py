"""Audit staged R5.2 assets and produce the review receipts. Run with CPython."""
import sys,json,re,struct,statistics
from pathlib import Path
from PIL import Image
from io import BytesIO
import numpy as np
sys.dont_write_bytecode=True
from report import ROOT,OUT as SOURCE,TIERS,TESTS,sha,inspect,roster
OUT=ROOT/'output/figures-r52'
REG=OUT/'regression'
MANIFEST=Path(__file__).with_name('MOCAP_LIST.md').read_text('utf8')
GROUPS=[re.findall(rf'^\| {i} \| `(\w+)`',MANIFEST,re.M) for i in range(7)]
PLAN=roster()
VIEWS='three face back grip legs map front side chest reverse heels ankle field lowrear mapfield'.split()
WOMEN={'visitor_artist','journalist','archaeologist'}
def read(path):return json.loads(path.read_text('utf-8-sig'))
def save(path,obj):path.write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf8')

def normals(path):
    data=path.read_bytes()
    length=struct.unpack_from('<I',data,12)[0]
    doc=json.loads(data[20:20+length])
    assert 'EXT_texture_webp' in doc['extensionsUsed']
    tex=doc['materials'][0]['normalTexture']['index']
    idx=doc['textures'][tex]['extensions']['EXT_texture_webp']['source']
    view=doc['bufferViews'][doc['images'][idx]['bufferView']]
    offset=28+length+view.get('byteOffset',0)
    count=view['byteLength']
    with Image.open(BytesIO(data[offset:offset+count])) as image:
        xy=np.asarray(image.convert('RGB'),np.float32)[:,:,:2]/127.5-1
        length2=np.sum(xy*xy,axis=2)
        return dict(bytes=count,rmsXY=round(float(np.sqrt(np.mean(length2))),5),
                    p95XY=round(float(np.sqrt(np.percentile(length2,95))),5))

def check_test(name):
    log=REG/(name+'.log')
    lines=log.read_text('utf-8-sig',errors='replace').splitlines()
    return dict(exit=int((REG/(name+'.exit')).read_text('utf-8-sig')),log=log.relative_to(OUT).as_posix(),
                skips=[s for s in lines if s.startswith('SKIP')],tail=[s[:240] for s in lines if s.startswith('PASS')][-1:])

def scan(batch):
    keys=GROUPS[batch]
    d=OUT/f'batch{batch}' if batch else OUT
    old=SOURCE/f'batch{batch}' if batch else SOURCE
    con=read(d/('contacts.json' if batch else 'contact.json'))
    cameras=read(d/'camera.json')
    results=dict(batch=batch,revision='5.2',schemaVersion=5,figures={},totals={},failures=[],
                 method='Metres in fitted rest. Garment widths measured before simplification. Contact checks on named reduced meshes. Normal RMS measures decoded X and Y over the whole atlas including padding.',
                 limitations=['Static fit only. No captured takes. Untested layers, concealed seams and motion remain unverified.'])
    if batch==6:results['limitations'].append('The artist wears a flared dress with a fitted waist.')
    if batch==1:results['limitations'].append('The cameraman uses the original shared press sprite. Only the journalist has a dedicated turnaround. Their map captures show the deployed pair.')
    if not set(con)==set(keys):raise AssertionError((batch,set(keys)-set(con)))
    for t in TIERS:
        assert {p.stem for p in (d/t).glob('*.glb')}==set(keys)
    for k in keys:
        form=read(d/'forms'/(k+'.json'))
        assert form['revision']=='5.2' and form['face_triangles']
        item=results['figures'][k]=dict(body=form['measurements'],referenceSprite=form['sprite'],source='MPFB 2 + Rigify',expression=form['expression'])
        for t in TIERS:
            low=t=='field'
            path=d/t/(k+'.glb')
            src=old/t/path.name
            obj=item[t]=inspect(path)
            meta=read(d/'metrics'/t/(k+'.json'))
            dims=meta.pop('widths')
            checks=con[k][t]
            if not batch:
                packed=checks['packed']
                checks['staticTrianglePairs']={**packed['trianglePairs'],**packed['equipmentPairs']}
                checks['floorM']=packed['lowestM']
            pairs=checks['staticTrianglePairs']
            ao=obj['occlusionTexture']
            obj.update(source=meta['origin'],metadata=meta,dimensions={'R5':dims},contacts=checks,
                       normal=normals(path),previous=dict(bytes=src.stat().st_size,normal=normals(src)),
                       packedMasterReexportIdentical=sha(d/'roundtrip'/t/path.name)==obj['sha256'])
            panel=checks.get('weightedPanels')
            if k in ('roman_legion','hatamoto_samurai'):
                shape=max(dims['hip'],dims['hem'],dims['maxUnderBelt'])<=dims['shoulder']
            elif k in WOMEN:shape=dims['waist']<min(dims['hip'],dims['chest'])
            else:shape=.85<=dims['waistHip']<=.98 and dims['hip']<=dims['chest']
            checks_out=obj['staticChecks']=dict(
                triangles=3000<=obj['triangles']<=6000 if low else 10000<=obj['triangles']<=25000,
                bones=obj['bones']<=(30 if low else 65),maxBytes=low or obj['bytes']<=2.5*1024**2,
                hierarchy=bool(obj['hierarchy'] and obj['sockets']) and checks.get('minBoneLength',1)>0,
                determinant=obj['axisTransformDeterminant']==1 and checks.get('minBindDeterminant',1)>0,
                mesh=not any(obj[q] for q in ('normalZero','invalidNormals','unbound','zeroArea')),
                textures=obj['uvSets']>0 and obj['textureCount']==3 and all(im['format']=='WEBP' and im['size']==([512,512] if low else [1024,1024]) for im in obj['textures']),
                normal=obj['normal']['rmsXY']>0 and obj['normal']['p95XY']<.91,
                ao=ao['present'] and 0<=ao['min']<ao['mean']<1 and ao['std']>.02 and ao['strength']>0 and ao['triangleCentroids']['mean']<.997 and meta['bake']['device']=='Cycles CPU',
                body=shape and dims['peakExcess']<.01,head=k in WOMEN or 6.8<=item['body']['head_count']<=7.2,
                ground=abs(checks['floorM'])<.002,panels=not panel or (len(panel)==4 and min(panel.values())>0),
                contacts=not any(pairs.values()) and not any(checks.get('fingerTrianglePairs',{}).values()),
                eyes=not any(checks.get('blockedEyes',{}).values()),
                saved=all((d/f/t/(k+'.blend')).is_file() for f in ('blend','baked')) and (d/'forms'/(k+'.blend')).is_file(),
                master=obj['packedMasterReexportIdentical'],
                rest=not obj['clips'] and meta['motion']['status']=='pending' and meta['motion']['archetype']==PLAN['familyById'][k],
                locked=all(cameras['r51'][k+'-'+v]==cameras['r52'][k+'-'+v] for v in ('map','mapfield')))
            if k=='journalist_operator':
                camera=checks['camera']
                checks_out['camera']=not any(camera[q] for q in ('headPairs','forearmAndHandPairs','padShoulderPairs')) and not any(camera['faceLandmarksBlockedByCamera'].values())
            if k=='praetorian_guard':checks_out['neck']=pairs['neckPlateVsCloak']==0
            additional={
                'janissary':['liningVsTunic','trimVsTunic','liningVsGirdle','trimVsGirdle'],
                'visitor_scientist':['vestVsTunic','vestVsBelt'],
                'warriormonk':['sleeveVsForearm.R','sleeveVsForearm.L']}
            if k in additional:checks_out['layers']=all(pairs[name]==0 for name in additional[k])
            if batch>=5 and k not in ('visitor_writer','visitor_engineer','visitor_merchant'):
                checks_out['back']=pairs['capeVsTunic']==0
            failed=[q for q,ok in checks_out.items() if not ok]
            if failed:results['failures'].append([k,t,failed])
    for t in TIERS:
        group=[item[t] for item in results['figures'].values()]
        summary=results['totals'][t]={q:sum(r[q] for r in group) for q in ('triangles','bytes')}
        summary['bytes51']=sum(o['previous']['bytes'] for o in group)
        for name,rows in [('normal51',[o['previous']['normal'] for o in group]),('normal52',[o['normal'] for o in group])]:
            summary[name]=dict(mean=round(statistics.mean(r['bytes'] for r in rows)),min=min(r['bytes'] for r in rows),meanRms=round(statistics.mean(r['rmsXY'] for r in rows),4))
    results['reproduction']=dict(pairs=2*len(keys),sameBytes=sum(r[t]['packedMasterReexportIdentical'] for r in results['figures'].values() for t in TIERS))
    print('BATCH',batch,results['failures'],'normal',summary['normal52'],flush=True)
    if batch:save(d/'report.json',results)
    else:save(d/'pilots.json',results)
    return results

def protect(path,folders):
    old=read(path)
    current={p.relative_to(ROOT).as_posix() for folder in folders for p in (ROOT/folder).rglob('*') if p.is_file()}
    drift=[key for key,digest in old.items() if not (ROOT/key).is_file() or sha(ROOT/key)!=digest]
    extra=sorted(current-set(old))
    if drift or extra:raise ValueError(('Baseline changed',drift[:10],extra[:10]))
    return len(old)

def verify():
    if not __debug__:raise RuntimeError('Checks require assertions')
    info=dict(revision='5.2',batches={},figures={},tests={},failures=[],totals={},assessment='Staged only. Production remains on R4. Motion pending.')
    results=[]
    for b in range(7):
        d=OUT/f'batch{b}' if b else OUT
        data=scan(b)
        results.append(data)
        assert not data['failures'],data['failures']
        assert (d/'index.html').stat().st_size>1000
        for k in GROUPS[b]:
            for angle in VIEWS:
                for tag in ('r51','r52'):
                    with Image.open(d/'review'/f'{k}-{tag}-{angle}.jpg') as im:im.verify()
                with Image.open(d/'compare'/f'{k}-{angle}.jpg') as im:im.verify()
        names=[f'figure-{kind}-check-'+(f'batch{b}' if b else 'pilot') for kind in ('motion','map')]
        names+=['late_review-batch'+str(b),'late_boards-batch'+str(b)]
        data['tests']={name:check_test(name) for name in names}
        info['tests'].update(data['tests'])
        save(d/('report.json' if b else 'pilots.json'),data)
        info['batches'][b]=dict(count=len(GROUPS[b]),totals=data['totals'])
        info['figures'].update(data['figures'])
    for name in TESTS:
        if name not in info['tests']:info['tests'][name]=check_test(name)
    assert len(info['tests'])==34 and all(t['exit']==0 for t in info['tests'].values())
    assert len(info['figures'])==51
    info['protected']=protect(SOURCE/'review36/protected.json',['saves','src','web/assets/figures','web/assets/companies','output/figures-r3/blend','output/figures-r3/refs'])
    info['originals']=protect(OUT/'baseline51.json',['output/figures-r5'])
    info['reproduction']=sum(b['reproduction']['sameBytes'] for b in results)
    assert info['reproduction']==102 and info['protected']==1860
    allmodels=[r[t] for r in info['figures'].values() for t in TIERS]
    info['contacts']=sum(sum(v is not None for v in x['contacts']['staticTrianglePairs'].values()) for x in allmodels)
    info['cameraChecks']=sum(len(x['contacts'].get('blockedEyes',{}))*2+len(x['contacts'].get('camera',{}).get('faceLandmarksBlockedByCamera',{}))*5 for x in allmodels)
    info['skippedAttacks']=sum(sum('SKIP attack' in s for s in t['skips']) for t in info['tests'].values())
    info['comparisonCount']=len(VIEWS)*len(info['figures'])
    for tier in TIERS:
        info['totals'][tier]={k:sum(b['totals'][tier][k] for b in results) for k in ['bytes','bytes51','triangles']}
        for k in ('bones','bytes','triangles'):
            values=[x[tier][k] for x in info['figures'].values()]
            info['totals'][tier][k+'Range']=[min(values),max(values)]
    save(OUT/'report.json',info)
    save(OUT/'verified.json',{k:v for k,v in info.items() if k!='figures'})
    make_summary(info)
    print('Verified',info['totals'],info['contacts'],info['cameraChecks'],info['skippedAttacks'])

def make_summary(data):
    roles=data['figures']
    old=(SOURCE/'review36/ANTIGRAVITY_R52.md').read_text('utf8')
    scope=old.split('## 4.')[1].split('## 5.')[0]
    rank={k:'P'+p[0] for p in re.split('### P',scope)[1:] for k in re.findall(r'^\| `(\w+)`',p,re.M)}
    assert set(rank)==set(roles)
    lines=['# CivBench R5.2 | 51 characters','',
        '[Offline viewer](index.html) · [Full measurements](report.json) · [Validation](verified.json) · [First review](../figures-r5/review36/ANTIGRAVITY_R52.md)','',
        'The pilot set and six batches are staged locally. R4 remains installed. Each viewer has 15 matching camera angles or detail crops per role, including the original sprite and turnaround. The photographer shares the press sprite and has no independent turnaround.',
        '', '## Inspection results','',
        f'* {data["reproduction"]} of 102 GLBs matched the Blender re-exports byte for byte. All {data["protected"]:,} protected and {data["originals"]:,} R5.1 files retained their hashes.',
        f'* {data["contacts"]} applicable named static surface tests and {data["cameraChecks"]} prop sight-line tests passed. The tests cover selected surfaces in a fitted pose. Hidden joints and animation still need inspection.',
        f'* All 20 game checks and 14 render and viewer checks exited with zero. {data["skippedAttacks"]} attacks were skipped because no motion takes are present. No synthetic motion was added.',
        '* 43 characters have revised expressions, including the monk’s rounded scalp. Eight reference faces retain their existing shapes. The operator, reporter and scholar use distinct collars. The artist retains her dress outline.',
        '* The field cuffs now turn in farther from the skin. The naturalist’s net uses real holes in woven strips. The waistcoat front is protected from field simplification spikes. The guitar neck, reporter’s notebook, camera pad, pick handle, eleven cape linings and Praetorian neck guard were rechecked.',
        '', '## Batch measurements','',
        'Normal sizes are the exported WebP buffer length in KiB, shown as average / minimum. RMS measures the two signed tangent components across the decoded atlas. GLB sizes include textures.','',
        '| Group | Tier | Normal R5.1 | Normal R5.2 | RMS R5.1 → R5.2 | GLB MiB R5.1 → R5.2 |',
        '|---|---|---:|---:|---:|---:|']
    for b,v in data['batches'].items():
        path=f'batch{b}/' if b else ''
        for t in TIERS:
            o=v['totals'][t]
            left,right=o['normal51'],o['normal52']
            lines.append(f'| [B{b}]({path}index.html) | {t} | {left["mean"]/1024:.1f} / {left["min"]/1024:.1f} | {right["mean"]/1024:.1f} / {right["min"]/1024:.1f} | {left["meanRms"]:.3f} → {right["meanRms"]:.3f} | {o["bytes51"]/2**20:.2f} → {o["bytes"]/2**20:.2f} |')
    lines+=['','## Role-by-role comparison','',
            'Priorities come from the initial Antigravity review. Each link opens a fresh R5.1 and R5.2 comparison. The reviewer should reassess the priorities.','',
            '| Prior | Role | Detail | Expression | Chest / hip cm | W/H | Gallery / field triangles | Gallery / field bones |',
            '|---|---|---|---|---:|---:|---:|---:|']
    for k in sorted(rank,key=lambda x:(rank[x],x)):
        b=next(b for b,g in enumerate(GROUPS) if k in g)
        prefix=(f'batch{b}/' if b else '')+'compare/'+k+'-'
        r=roles[k]
        a,c=r['gallery'],r['field']
        dims=a['dimensions']['R5']
        views=' · '.join(f'[{v}]({prefix}{v}.jpg)' for v in ('face','chest','back','grip','legs','map'))
        lines.append(f'| {rank[k]} | [{k}]({prefix}three.jpg) | {views} | {r["expression"]} | {dims["chest"]*100:.1f} / {dims["hip"]*100:.1f} | {dims["waistHip"]:.3f} | {a["triangles"]} / {c["triangles"]} | {a["bones"]} / {c["bones"]} |')
    if (OUT/'ANTIGRAVITY_R52_REVIEW.md').is_file() and (OUT/'R52_FIT.jpg').is_file():
        lines[3:3]=['','[Independent review of the first R5.2 pass](ANTIGRAVITY_R52_REVIEW.md) · [Original issues and corrected renders](R52_FIT.jpg)','',
            'The second Antigravity report refers to the pre-correction report and selected frames archived in log/reviewed. After that review we restored a full skin ring under the monk’s cuff, cut a single continuous front for the scientist, and separated the Janissary’s revers from his lining and belt. Sixteen more LOD surface comparisons cover these exact layers. Leg compression no longer drives the long robe and cape patterns in B5–6, the modern scientist’s coat, the Praetorian cloak, the monk’s tunic or the Janissary’s caftan. The operator’s shoulder test is recorded under camera.padShoulderPairs in each tier of batch1/contacts.json.']
    lines+=['','## Remaining review','',
        '* Check small pupils, facial hair intersections, headwear and the similarity of short-bearded soldiers in the actual gallery and on the field.',
        '* Check the light and dark pattern on pale robes under direct map lighting, the flat folds around the general’s cuirass and the scientist’s grip on the astrolabe.',
        '* Inspect all moving grips, kneeling poses, bowstrings, long blades and cloth under real captured takes. Keep the installation step separate from art review.']
    missing=[p for line in lines for p in re.findall(r'\]\(([^)]+)\)',line) if not (OUT/p).is_file()]
    assert not missing,missing
    # Keep the dated, image-specific review only while the reviewed sheet is unchanged.
    if (OUT/'R52_FIT.jpg').is_file() and sha(OUT/'R52_FIT.jpg')=='a22d4a5bda1a2f53c3dda6a40f5874412f5741519a33eb056bfd9e05cd6bd61e':
        lines.extend(['','Antigravity reviewed the final four comparisons in the original conversation on 2026-12-18 at 02:03 CST. All four passed for the pictured views. A slight step remains at the Janissary’s shoulder seams. That follow-up was limited to the four pictured issues.'])
    (OUT/'R52_SUMMARY.md').write_text('\n'.join(lines)+'\n',encoding='utf8')

if __name__=='__main__':verify()
