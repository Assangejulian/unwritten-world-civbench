"""Verify the four staged batches and local review evidence, independently of the game."""
import hashlib, json, re, sys
from pathlib import Path
from PIL import Image
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/figures-r5'
DEST=OUT/'review36'
def read(path):
    return json.loads(path.read_text('utf-8-sig'))

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def review_notes(results):
    notes=[
        '# CivBench R5.1 | Batches 3–6 after the Antigravity review',
        '',
        'The [original 51-person review](ANTIGRAVITY_R52.md) records the first pass. '
        'Its severity ratings predate the changes below. R4 is still the production set.',
        '',
        '* [Janissary](../batch4/compare/janissary-three.jpg) now wears red sleeves and darker boots.',
        '* [Warrior monk](../batch4/compare/warriormonk-three.jpg) has a longer robe, leaner cuffs and a lower staff grip.',
        '* [Guru](../batch5/compare/guru-three.jpg) wears a folded shoulder cloth instead of square hanging tabs.',
        '* The [missionary](../batch5/compare/missionary-reverse.jpg), [surgeon](../batch5/compare/surgeon-reverse.jpg), '
        '[guru](../batch5/compare/guru-reverse.jpg) and [artist](../batch6/compare/visitor_artist-reverse.jpg) '
        'have a new back cut. Both tiers now test the entire gathered cape against the tunic.',
        '',
        '## Checks and open questions',
        '',
        f'All {len(results["checks"])} commands exited with zero. The {results["identicalMasters"]} packed masters '
        f'reproduced their exports byte for byte. Across the new batches, {results["contacts"]} applicable surface pairs '
        f'and {results["eyeRays"]} eye rays had no hits in the fitted poses. '
        'See the [verification record](verified.json) for hashes, logs, limits and skipped cases.',
        '',
        'No captured takes were present. Attack previews were skipped for the ten Batch 3 and six Batch 4 roles. '
        'Recheck weapons, sleeves, hair and garment panels under motion. Cloth layers can still overlap at seams.',
        '',
        '## Model measurements',
        '',
        'Widths are garment sections in cm. W/H is the ratio of waist width to hip width. '
        'AO shows mean and minimum of the decoded occlusion channel. Click any ID for the same-camera comparison.',
    ]
    open_issues={
        3:'The Praetorian neck guard and cape overlap inside the collar. Short beards still make several soldiers look related.',
        4:'The monk’s scalp and ears still need silhouette work. The Janissary’s front insert is broad and his trim is sparse.',
        5:'The sleeves remain bulky. Overlapping shoulder cloth and subtle fabric normals need a closer pass.',
        6:'The general’s armour relief, the artist’s head covering and the musician’s hand on the lute need further work.'
    }
    for batch in results['batches']:
        report=read(OUT/f'batch{batch}'/'report.json')
        link=f'../batch{batch}'
        notes.extend(['',f'### [Batch {batch}]({link}/index.html) · [JSON]({link}/report.json) · [Faces]({link}/compare/portraits.jpg)',
            '',open_issues[batch],'',
            '| ID | Tier | Triangles | Bones | Bytes | AO mean / min | W/H | Chest / hip | Source |',
            '|---|---|---:|---:|---:|---:|---:|---:|---|'])
        for key,role in report['figures'].items():
            for tier in ('gallery','field'):
                obj=role[tier]
                ao=obj['occlusionTexture']
                assert ao['present'] and 0<=ao['min']<=ao['mean']<1
                dims=obj['dimensions']['R5']
                name=f'[{key}]({link}/compare/{key}-three.jpg)' if tier=='gallery' else ''
                notes.append(f'| {name} | {tier} | {obj["triangles"]:,} | {obj["bones"]} | {obj["bytes"]:,} | '
                             f'{ao["mean"]:.3f} / {ao["min"]:.3f} | {dims["waistHip"]:.3f} | '
                             f'{100*dims["chest"]:.1f} / {100*dims["hip"]:.1f} | {role["source"]} |')
    (DEST/'POST_REVIEW.md').write_text('\n'.join(notes)+'\n',encoding='utf8')

def check():
    if not __debug__:
        raise RuntimeError('Run without -O')
    results=dict(roles=[],batches={},checks={},contacts=0,eyeRays=0,triangles=dict(gallery=0,field=0),
                 bytes=dict(gallery=0,field=0),oldBytes=0,identicalMasters=0,scenes=0,captures=0,comparisons=0,
                 limits=['Static fitted poses. No actual FBX takes.', 'Only listed surface pairs are tested.',
                         'Collar seams, hair, shoulder layers and small props still require art review.'])
    for b,count in [(3,10),(4,6),(5,6),(6,8)]:
        d=OUT/f'batch{b}'
        info=read(d/'report.json')
        assert not info['failures'] and len(info['figures'])==count
        assert all(int((d/(key+'.exit')).read_text('utf-8-sig'))==0 for key in ('report','boards','render'))
        assert (d/'index.html').stat().st_size>1024
        results['batches'][b]=dict(count=count,totals=info['totals'],reportSha256=sha(d/'report.json'))
        for name,test in info['tests'].items():
            log=OUT/test['log']
            assert int(log.with_suffix('.exit').read_text('utf-8-sig'))==test['exit']==0
            results['checks'][name]=test
        for file in (d/'compare').glob('*.jpg'):
            with Image.open(file) as im:im.verify()
        for key,person in info['figures'].items():
            assert key not in results['roles']
            results['roles'].append(key)
            assert (d/'forms'/(key+'.blend')).is_file()
            assert read(d/'forms'/(key+'.json'))['face_triangles']
            results['scenes']+=1
            for tier in ('gallery','field'):
                obj=person[tier]
                assert all(obj['staticChecks'].values())
                assert sha(d/tier/(key+'.glb'))==obj['sha256']==sha(d/'roundtrip'/tier/(key+'.glb'))
                assert obj['packedMasterReexportIdentical']
                assert all((d/folder/tier/(key+'.blend')).is_file() for folder in ('blend','baked'))
                results['identicalMasters']+=1
                results['scenes']+=2
                results['triangles'][tier]+=obj['triangles']
                results['bytes'][tier]+=obj['bytes']
                results['oldBytes']+=(ROOT/'web/assets/figures'/tier/(key+'.glb')).stat().st_size
                contacts=obj['contacts']
                if key in ('missionary','surgeon','guru','visitor_artist'):
                    assert contacts['staticTrianglePairs']['capeVsTunic']==0
                assert not any(contacts['staticTrianglePairs'].values())
                results['contacts']+=sum(v is not None for v in contacts['staticTrianglePairs'].values())
                assert len(contacts['blockedEyes'])==5 and not any(contacts['blockedEyes'].values())
                results['eyeRays']+=2*len(contacts['blockedEyes'])
            for view in ('front','side','back','three','face','chest','reverse','grip','legs','heels','ankle','field','lowrear','map','mapfield'):
                assert (d/'compare'/f'{key}-{view}.jpg').is_file()
                results['comparisons']+=1
                for gen in ('r4','r5'):
                    capture=d/'review'/f'{key}-{gen}-{view}.jpg'
                    with Image.open(capture) as im:im.verify()
                    results['captures']+=1
    for name in ('protected','previous'):
        baseline=read(DEST/(name+'.json'))
        for key,digest in baseline.items():
            assert sha(ROOT/key)==digest,key
        results[name]=len(baseline)
    results['books']={}
    for suffix in ('','-light'):
        file=DEST/('CivBench_R51_Batch3-6'+suffix+'.pdf')
        pdf=PdfReader(file)
        assert len(pdf.pages)==31
        assert len(pdf.pages[0]['/Annots'])==30
        for page,key in zip(pdf.pages[1:],results['roles']):
            assert key in page.extract_text()
        results['books'][file.name]=dict(bytes=file.stat().st_size,sha256=sha(file))
    for d in (3,4,5,6):
        assert (OUT/f'batch{d}'/'compare'/'portraits.jpg').exists()
    review_notes(results)
    (DEST/'verified.json').write_text(json.dumps(results,indent=2),encoding='utf8')
    print(len(results['checks']),'distinct test commands')
    print({k:v for k,v in results.items() if k not in ('books','checks','batches','roles','limits')})

if __name__=='__main__':
    check()
