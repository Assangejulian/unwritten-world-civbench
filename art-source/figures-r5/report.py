"""Read-only inspection of Blender exports, source dimensions and local test receipts."""
from pathlib import Path
import numpy as np
import json,struct,hashlib,re
from io import BytesIO
from PIL import Image

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/figures-r5'
KEYS=['infantry','hatamoto_samurai','roman_legion']
TIERS=['gallery','field']
CLIPS=['idle','move','attack','work','hurt','death','turn']
TESTS=['figure-motion-check','figure-map-check','unit-gallery-check','renderer-mode-check',
       'miniature-combat-check','figure-motion-check-pilot','figure-map-check-pilot','figure-rig-check']

def read(file):
    return json.loads((OUT/file).read_text(encoding='utf-8-sig'))

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def inspect(file):
    data=file.read_bytes()
    sig,version,n,size=struct.unpack_from('<4sIII',data)
    assert (sig,version,n)==(b'glTF',2,len(data))
    doc=json.loads(data[20:20+size])
    binary=memoryview(data)[28+size:]
    def view(index):
        item=doc['bufferViews'][index]
        offset=item.get('byteOffset',0)
        return binary[offset:offset+item['byteLength']]
    def get(index):
        accessor=doc['accessors'][index]
        dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[accessor['componentType']]
        dim={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[accessor['type']]
        src=view(accessor['bufferView'])
        return np.frombuffer(src,dtype=dtype,offset=accessor.get('byteOffset',0),count=accessor['count']*dim).reshape(-1,dim)
    nodes=doc['nodes']
    parents={child:idx for idx,node in enumerate(nodes) for child in node.get('children',[])}
    joints=doc['skins'][0]['joints']
    def parentname(i):
        return nodes[parents[i]]['name'] if i in parents else None
    byname={nodes[i]['name']:i for i in joints}
    parentsByName={name:parentname(i) for name,i in byname.items()}
    def depth(i):
        seen=set()
        while i in joints:
            assert i not in seen
            seen.add(i)
            i=parents.get(i)
        return len(seen)
    depths=[depth(i) for i in joints]
    sockets=all(parentsByName.get('socket_'+h)=='DEF-hand.'+h for h in ['L','R'])
    assert parentsByName.get('tip_R')=='socket_R'
    scaleSigns=[np.sign(np.prod(node.get('scale',[1,1,1]))) for node in nodes]
    inv=get(doc['skins'][0]['inverseBindMatrices']).reshape(-1,4,4)
    posDet=bool(min(scaleSigns)>0 and np.all(np.linalg.det(inv)>0))
    imgs=[]
    ao={}
    for item in doc['images']:
        with Image.open(BytesIO(view(item['bufferView']))) as im:
            imgs.append({'name':item.get('name'),'format':im.format,'size':list(im.size),'bytes':len(view(item['bufferView']))})
    attributes=set()
    verts=tris=zero=bad=degenerate=unbound=0
    for mesh in doc['meshes']:
        for part in mesh['primitives']:
            a=part['attributes']
            attributes.update(a.keys())
            mat=doc['materials'][part['material']]
            assert 'normalTexture' in mat
            assert all(k in mat['pbrMetallicRoughness'] for k in ('baseColorTexture','metallicRoughnessTexture'))
            # Decode the actual bytes referenced by the exported material.
            oi=mat['occlusionTexture']['index']
            assert oi==mat['pbrMetallicRoughness']['metallicRoughnessTexture']['index']
            src=doc['textures'][oi]['extensions']['EXT_texture_webp']['source']
            with Image.open(BytesIO(view(doc['images'][src]['bufferView']))) as raw:
                red=np.asarray(raw.convert('RGB'),dtype='f')[:,:,0]/255.
            ao=dict(present=True,channel='R',textureIndex=oi,imageIndex=src,sharedWithMetalRoughness=True,
                    strength=mat['occlusionTexture'].get('strength',1),min=round(float(red.min()),6),
                    mean=round(float(red.mean()),6),std=round(float(red.std()),6))
            idx=get(part['indices']).reshape(-1,3)
            uv=get(a['TEXCOORD_0'])[idx].mean(1)
            samples=red[(uv[:,1]*red.shape[0]).astype(int)%red.shape[0],(uv[:,0]*red.shape[1]).astype(int)%red.shape[1]]
            ao['triangleCentroids']={'min':round(float(samples.min()),6),'mean':round(float(samples.mean()),6)}
            pos=get(a['POSITION'])
            norm=get(a['NORMAL'])
            assert np.isfinite(pos).all()
            assert np.isfinite(get(a['TEXCOORD_0'])).all()
            assert get(a['JOINTS_0']).max()<len(joints)
            unbound+=int(np.sum(get(a['WEIGHTS_0']).sum(1)<.999))
            length=np.linalg.norm(norm,axis=1)
            zero+=int(np.sum(length<1.e-6))
            bad+=int(np.sum(~np.isfinite(length)|(abs(length-1)>.002)))
            x,y,z=pos[idx].transpose(1,0,2)
            degenerate+=int(np.sum(np.linalg.norm(np.cross(y-x,z-x),axis=1)<1e-11))
            verts+=len(pos)
            tris+=len(idx)
    anim={}
    for clip in doc.get('animations',[]):
        times=np.unique(np.concatenate([get(sm['input']).ravel() for sm in clip['samplers']]))
        for c in clip['channels']:
            t=c['target']
            assert t['path']=='rotation' or (t['path']=='translation' and nodes[t['node']]['name'] in ['DEF-spine','root'])
        anim[clip['name']]=dict(durationSeconds=round(float(np.ptp(times)),5),frames=len(times))
    extras=next(node['extras'] for node in nodes if 'motionSource' in node.get('extras',{}))
    assert extras['schemaVersion']==5
    return dict(file=file.relative_to(ROOT).as_posix(),sha256=sha(file),bytes=len(data),vertices=verts,
        triangles=tris,bones=len(joints),maxDepth=max(depths),hierarchy=max(depths)>6 and depths.count(1)==1,
        sockets=sockets,parentByBone=parentsByName,axisTransformDeterminant=1 if posDet else -1,
        normalZero=zero,invalidNormals=bad,unbound=unbound,zeroArea=degenerate,attributes=sorted(attributes),
        uvSets=sum(a.startswith('TEXCOORD_') for a in attributes),textureCount=len(imgs),textures=imgs,occlusionTexture=ao,
        clips=anim,clipStatus={key:anim.get(key,{'durationSeconds':None,'frames':0,'status':'pending'}) for key in CLIPS},
        schemaVersion=extras['schemaVersion'],events=extras.get('events',{}))


def protected():
    # A separate pre-flight manifest records protected files before any editing.
    if not (OUT/'protected.json').exists():return {'status':'no preflight manifest'}
    manifest=read('protected.json')
    bad=[p for p,digest in manifest.items() if not (ROOT/p).is_file() or sha(ROOT/p)!=digest]
    extra=[]
    for branch in ['saves','src','web/assets/figures','web/assets/companies','output/figures-r3/blend','output/figures-r3/refs']:
        for f in (ROOT/branch).rglob('*'):
            if f.is_file() and f.relative_to(ROOT).as_posix() not in manifest:extra.append(f.relative_to(ROOT).as_posix())
    return dict(total=len(manifest),modifiedOrMissing=bad,added=extra)


def roster():
    doc=(Path(__file__).parent/'MOCAP_LIST.md').read_text('utf8')
    entries=re.findall(r'^\| (\d) \| `(\w+)` \| `(\w+)` \|',doc,re.M)
    takes=re.findall(r'`mocap/(\w+)/(\w+)\.fbx`',doc)
    names={p.stem for p in (ROOT/'web/assets/figures/gallery').glob('*.glb')}|{'journalist_operator'}
    families={'rifle','two_hand_blade','sword_shield','polearm','bow','sling','worker','civilian'}
    assert len(entries)==len(names)==51 and {i[1] for i in entries}==names
    assert {i[2] for i in entries}==families
    assert len(takes)==56 and set(takes)=={(f,c) for f in families for c in CLIPS}
    assert [sum(int(i[0])==j for i in entries) for j in range(7)]==[3,10,8,10,6,6,8]
    assert {i[1] for i in entries if i[0]=='0'}==set(KEYS)
    return dict(unitCount=len(entries),families=sorted(families),slots=len(takes),familyById={i[1]:i[2] for i in entries})


def report():
    legacy=read('legacy.json')
    contacts=read('contact.json')
    previous=OUT.parent/'figures-r5-pilot'
    assert all({f.stem for f in (OUT/t).glob('*.glb')}==set(KEYS) for t in TIERS)
    before=json.loads((previous/'report.json').read_text(encoding='utf8'))['figures']
    data={'schemaVersion':5,'revision':'5.1','phase':1,'stage':0,'capturePlan':roster(),
          'scope':'Three staged pilots. Live assets remain R4.',
          'lengthUnit':'metre','referenceHeight':1.75,
          'method':{'widths':'Bind-pose horizontal intersections at chest 1.31, waist 1.06 and hip 0.91 m. Full widths, not circumferences. Belts, arms and equipment are excluded. R5 uses named Blender patterns before per-piece simplification. R4 uses node influences and contiguous sections of the released GLBs. Asymmetric layers and paired attachments introduce uncertainty.',
          'hem':'Largest clothing span below 0.80 m in the measured region. Local peak excess compares the 10 to 20 cm band below the belt with 2 cm bands on either side. The metal or leather lip can add a few millimetres.',
          'shoulder':'Outer deltoid span at 1.358 to 1.439 m on the fitted figure, before armour.',
          'contacts':'Blender BVH overlaps of named surfaces in static bind pose, both before and after simplification. Outside-in rays every degree sample the wrap. Inside-out rays every two degrees measure the overlap region. Null means absent pair. Includes no claim about hand contact, concealed layers, interior containment, self-intersection or animated frames.',
          'wrist':'Forearm axis to palm axis in degrees. Field uses the abbreviated hand bone.',
          'occlusion':'Decoded WebP red channel over the complete ORM image. A second set of statistics samples the UV triangle centroids. Cycles measurements in metadata refer to covered texels before compression.',
          'frames':'Pending sources have no duration and zero samples. All GLB counts come from file contents.'},
          'figures':{},'tests':{}}
    failures=[]
    for k in KEYS:
        forms=read('forms/'+k+'.json')
        unit=data['figures'][k]={'body':forms['measurements']}
        for t in TIERS:
            low=t=='field'
            out=inspect(OUT/t/(k+'.glb'))
            repeat=OUT/'roundtrip'/t/(k+'.glb')
            if repeat.exists():
                out['packedMasterReexportIdentical']=out['sha256']==sha(repeat)
            facts=read('metrics/'+t+'/'+k+'.json')
            dims=facts.pop('widths')
            out.update(source=facts['origin'],metadata=facts,previousBytes=before[k][t]['bytes'],
                       dimensions={'R4':legacy[k][t],'R5.0':before[k][t]['dimensions']['R5'],'R5':dims},
                       contacts=contacts[k][t])
            ao=out['occlusionTexture']
            complete=out['contacts']['packed']
            fitOK=not any(complete['trianglePairs'].values()) and not any(complete['equipmentPairs'].values())
            if k!='roman_legion':
                fitOK &= all(row['rays']==row['hits'] and row['clothOutside']==0 for row in complete['outerRays'].values())
                fitOK &= all(row['withTrousers']>0 and row['uncovered']==0 and row['nonpositive']==0 for row in complete['shin']['legs'].values())
            gate={'triangles':3000<=out['triangles']<=6000 if low else 10000<=out['triangles']<=25000,
                  'maxBytes':low or out['bytes']<=2500000,
                  'webp':all(im['format']=='WEBP' for im in out['textures']) and 84<=facts['bake']['quality']<=88,
                  'occlusion':ao['present'] and ao['mean']<1 and ao['min']<1 and ao['std']>.02 and ao['triangleCentroids']['mean']<.997 and ao['strength']>0,
                  'clothBones':k=='infantry' or 4<=sum(b.startswith('tasset_') for b in out['parentByBone'])<=8,
                  'reexport':out.get('packedMasterReexportIdentical',False),
                  'bones':out['bones']<=(30 if low else 65),'tree':out['hierarchy'] and out['sockets'],
                  'handedness':out['axisTransformDeterminant']==1,
                  'pbr':out['uvSets']>0 and out['textureCount']==3 and all(a['size']==([512,512] if low else [1024,1024]) for a in out['textures']),
                  'mesh':out['invalidNormals']==out['normalZero']==out['unbound']==out['zeroArea']==0,
                  'heads':6.8<=unit['body']['head_count']<=7.2,'stance':all(5<=v<=12 for v in dims['toeOut'].values()),
                  'fit':.85<=dims['waistHip']<=.98 and dims['hip']<=dims['chest'] if k=='infantry' else
                   max(dims['hip'],dims['hem'],dims['maxUnderBelt'])<=dims['shoulder'] and dims['peakExcess']<.005,
                  'packedContactPairs':fitOK and complete['triangles']==out['triangles'] and complete['lowestM']>=-.001,
                  'namedContactPairs':not any(out['contacts']['trianglePairs'].values())}
            out['staticChecks']=gate
            if not all(gate.values()):failures.append([k,t,[name for name,b in gate.items() if not b]])
            unit[t]=out
            print(k,t,out['triangles'],out['bones'],out['bytes'],out['normalZero'],dims['waistHip'],list(out['clips']))
    for check in TESTS:
        path=OUT/'regression'/(check+'.exit')
        log=path.with_suffix('.log')
        if path.exists() and log.exists():
            text=log.read_text('utf8',errors='replace').splitlines()
            data['tests'][check]={'exit':int(path.read_text().strip()),'log':log.relative_to(OUT).as_posix(),
                       'skips':[s for s in text if s.startswith('SKIP')],'last':text[-1][:240] if text else ''}
    data['protected']=protected()
    frozen=read('r5-snapshot.json')
    data['previousPilot']={'count':len(frozen),'changes':[file for file,h in frozen.items() if not (ROOT/file).is_file() or sha(ROOT/file)!=h]}
    data['summary']=[dict(id=k,tier=t,triangles=x['triangles'],bones=x['bones'],bytes=x['bytes'],source=x['source'],
                     occlusionTexture=x['occlusionTexture'],chest=x['dimensions']['R5']['chest'],hip=x['dimensions']['R5']['hip'],
                     waist=x['dimensions']['R5']['waist'],waistHip=x['dimensions']['R5']['waistHip'])
                     for k,u in data['figures'].items() for t in TIERS for x in (u[t],)]
    data['totalBytes']=sum(i['bytes'] for i in data['summary'])
    data['previousTotalBytes']=sum(before[k][t]['bytes'] for k in KEYS for t in TIERS)
    data['failedStaticChecks']=failures
    data['missingChecks']=[k for k in TESTS if k not in data['tests']]
    data['failedChecks']=[k for k,v in data['tests'].items() if v['exit']!=0]
    data['cameraEvidence']='camera.json'
    data['limitations']=[
       'The R5 rest pose is a static fit. Verify captured clips, contact, sliding and dynamic collision separately. A missing clip has zero frames and no duration.',
       'The rifle is carried low. The stock needs a firing-pose shoulder check. Hands near the stocks, armour lacing, nested cuffs, layered garments and grip penetration need close review.',
       'Map LOD reduces finger and face definition. The shield occludes the left hand in front view. Small variations between R4 and R5 silhouettes include the R4 idle pose.',
       'The scutum hides part of the sword belt in front view. In profile the webbing bridges the raised pockets. The fold and harness checks target visible intersections, not all intentional contacts between layers.',
       'All three pilots use the MPFB source path. No external mesh or new camera operator entered this stage.']
    (OUT/'report.json').write_text(json.dumps(data,indent=2),encoding='utf8')
    print('FAILED',failures,'PROTECTED',str(data['protected'])[:180],'TESTS',len(data['tests']))
    assert not failures and not data['failedChecks'] and not data['missingChecks']
    assert not data['previousPilot']['changes']
    assert not data['protected'].get('modifiedOrMissing') and not data['protected'].get('added')

if __name__=='__main__':report()
