"""Rebuild the two R3 LODs from the Work R2 source projects and checked animation bakes.

Run with Python 3 and NumPy. Inputs are the local Work R2 archives or their
extracted equivalents. The published R2 clip layout stays authoritative.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import sys
import zipfile

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
TIERS = ('gallery', 'field')
CLIPS = {'idle', 'move', 'work', 'hurt', 'turn', 'attack', 'death'}


def unpack(archive, target, pattern):
    with zipfile.ZipFile(archive) as f:
        members = dict(line.split('  ', 1)[::-1] for line in f.read('SHA256SUMS.txt').decode().splitlines() if line)
        for entry, digest in members.items():
            if not re.fullmatch(pattern, entry):
                continue
            data = f.read(entry)
            if hashlib.sha256(data).hexdigest() != digest:
                raise ValueError('Digest mismatch for '+entry)
            dest = target/entry
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)


def check_mesh(file):
    data = bytearray(file.read_bytes())
    magic, version, total, size, kind = struct.unpack_from('<4sIII4s',data)
    if magic != b'glTF' or version != 2 or total != len(data) or kind != b'JSON':
        raise ValueError('Damaged GLB: '+str(file))
    doc = json.loads(data[20:20+size])
    if {a['name'] for a in doc['animations']} != CLIPS:
        raise ValueError('Missing clip in '+str(file))
    def view(index):
        ac = doc['accessors'][index]
        b = doc['bufferViews'][ac['bufferView']]
        dtype = {5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[ac['componentType']]
        dim = {'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[ac['type']]
        offset = 28+size+b.get('byteOffset',0)+ac.get('byteOffset',0)
        a = np.frombuffer(data, dtype, count=ac['count']*dim,offset=offset).reshape(-1,dim)
        if not np.isfinite(a).all():
            raise ValueError('Non-finite buffer in '+str(file))
        return a
    mesh = doc['meshes'][0]['primitives'][0]
    attr = {k:view(i) for k,i in mesh['attributes'].items()}
    tri = view(mesh['indices']).reshape(-1,3)
    pos, norm = attr['POSITION'],attr['NORMAL']
    bones = len(doc['skins'][0]['joints'])
    if (max(tri.max(),0) >= len(pos) or min(len(a) for a in attr.values()) != len(pos)
        or attr['JOINTS_0'].max() >= bones or len(attr['_ALLOY']) != len(pos)
        or (attr['WEIGHTS_0'].sum(1)!=255).any()):
        raise ValueError('Invalid mesh or skin in '+str(file))
    # Collapsed rim vertices can have no incident area. Reuse an area-
    # weighted normal, then one from a valid neighbour, before a unit fallback.
    bad = np.linalg.norm(norm,axis=1)<1e-6
    repairs = int(bad.sum())
    if repairs:
        accum = np.zeros_like(norm)
        incident = tri[bad[tri].any(axis=1)]
        points = pos[incident]
        areas = np.cross(points[:,1]-points[:,0],points[:,2]-points[:,0])
        for inds in incident.T:
            np.add.at(accum,inds,areas)
        used = bad & (np.linalg.norm(accum,axis=1)>1e-9)
        norm[used]=accum[used]
        mag=np.linalg.norm(norm,axis=1)
        norm[used]/=mag[used,None]
        gaps=mag<1e-6
        for a,b,c in incident[gaps[incident].any(axis=1)]:
            for i,j,k in ((a,b,c),(b,c,a),(c,a,b)):
                if gaps[i] and (not gaps[j] or not gaps[k]):
                    norm[i]=norm[k if gaps[j] else j]
                    gaps[i]=False
        norm[gaps]=(0,1,0)
    for clip in doc['animations']:
        for channel in clip['channels']:
            sampler=clip['samplers'][channel['sampler']]
            values=view(sampler['output'])
            if channel['target']['path']=='rotation':
                length=np.linalg.norm(values,axis=1)
                if np.any(np.abs(length-1)>.002):
                    raise ValueError('Invalid quaternion in '+str(file))
                if np.any(np.abs(length-1)>.00001):
                    values[:]/=length[:,None]
    file.write_bytes(data)
    return dict(triangles=len(tri),joints=bones,vertices=len(pos),bytes=len(data),normalsRepaired=repairs,
                sha256=hashlib.sha256(data).hexdigest())


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--work',type=Path,default=ROOT/'output/figures-r3')
    parser.add_argument('--source',type=Path,default=ROOT/'output/work-r2-review-20261217')
    parser.add_argument('--projects',type=Path,help='Work R2 editable project ZIP')
    parser.add_argument('--gallery',type=Path,help='Work R2 gallery and field ZIP')
    parser.add_argument('--blender',default='blender')
    parser.add_argument('--reuse',action='store_true',help='Use previously generated tailoring and equipment')
    parser.add_argument('--install',action='store_true',help='Copy validated bakes to the private runtime')
    args=parser.parse_args()
    work=args.work.resolve()
    src=args.source.resolve()
    if args.projects:unpack(args.projects,work,r'blend/[a-z_]+\.blend')
    if args.gallery:unpack(args.gallery,src,r'(?:(?:gallery|field)/[a-z_]+\.glb|roster\.json|names\.json)')
    names=json.loads((src/'roster.json').read_text('utf-8'))
    if len(names)!=50 or not all(re.fullmatch('[a-z_]+',k) for k in names):
        raise ValueError('Expected the 50 Work R2 roles')
    if not args.reuse:
        env=dict(os.environ,CIV_WORK_R2=str(work),CIV_WORK_GLB=str(src),OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1')
        subprocess.run([args.blender,'-b','--factory-startup','--disable-autoexec','-t','3','--python-exit-code','1',
                        '-P',HERE/'wardrobe.py'],env=env,cwd=ROOT,check=True)
        subprocess.run([sys.executable,HERE/'military.py',src,work/'military'],cwd=ROOT,check=True)
    # Combine edits before adjusting the facial landmarks of each rig.
    chosen={}
    for name in names:
        dirs=[d for d in (work/'wardrobe',work/'military') if (d/'gallery'/(name+'.glb')).exists()]
        if len(dirs)>1:
            raise ValueError('Conflicting costume exports for '+name)
        folder=dirs[0] if dirs else src
        chosen[name]=folder.name
        for tier in TIERS:
            rel=Path(tier)/(name+'.glb')
            path=work/'assembled'/rel
            path.parent.mkdir(exist_ok=True,parents=True)
            shutil.copyfile(folder/rel,path)
    if list(chosen.values()).count('wardrobe')!=19 or list(chosen.values()).count('military')!=8:
        raise ValueError('Incomplete costume exports')
    subprocess.run([sys.executable,HERE/'faces.py',work/'assembled',work/'final',
                    '--report',work/'faces-live.json'],check=True,cwd=ROOT)
    report={}
    for key in names:
        report[key]={'input':chosen[key]}
        for tier in TIERS:
            rel=Path(tier)/(key+'.glb')
            report[key][tier]=check_mesh(work/'final'/rel)
    (work/'inventory.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    if args.install:
        dest=ROOT/'web/assets/figures'
        for key in names:
            for tier in TIERS:
                rel=Path(tier)/(key+'.glb')
                path=dest/rel
                path.parent.mkdir(exist_ok=True,parents=True)
                if path.exists() and hashlib.sha256(path.read_bytes()).hexdigest()==report[key][tier]['sha256']:
                    continue
                tmp=path.with_suffix('.pending')
                shutil.copyfile(work/'final'/rel,tmp)
                tmp.replace(path)
    for tier in TIERS:
        print(tier, {k:sum(row[tier][k] for row in report.values()) for k in ('bytes','triangles','normalsRepaired')})


if __name__=='__main__':
    main()
