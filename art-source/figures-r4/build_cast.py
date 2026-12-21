"""Rebuild the private R4 cast on top of the frozen Work R2 and CivBench R3 sources.

Use --studio to regenerate the MPFB fitting form and the four Blender projects.
With no switches, only prepare the files under output/figures-r4.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(HERE.parent/'figures-r3'))
from build_figures import check_mesh
from balance import press

OUT=ROOT/'output/figures-r4'
R3=ROOT/'output/figures-r3'
STUDIO=('journalist','great_person','inquisitor','skirmisher')
MELEE=('builder','hatamoto_samurai','swordsman','manatarms','wuju_guard','roman_legion','praetorian_guard')
TIERS=('gallery','field')


def run(*args):
    subprocess.run(args,check=True,cwd=ROOT,env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1',
                   OMP_NUM_THREADS='1',OPENBLAS_NUM_THREADS='1'))


def copy(source,dest,rel,digest=None):
    blob=(source/rel).read_bytes()
    sha=hashlib.sha256(blob).hexdigest()
    if digest and digest!=sha:
        raise ValueError('Wrong source for '+str(rel))
    dst=dest/rel
    if dst.is_file() and hashlib.sha256(dst.read_bytes()).hexdigest()==sha:
        return
    dst.parent.mkdir(exist_ok=True,parents=True)
    tmp=dst.with_suffix('.pending')
    tmp.write_bytes(blob)
    tmp.replace(dst)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--blender',default='blender')
    p.add_argument('--studio',action='store_true')
    p.add_argument('--install',action='store_true')
    p.add_argument('--reuse',action='store_true',help='Assemble from existing identity, movement and Impi passes.')
    args=p.parse_args()
    if args.reuse and args.studio:p.error('Choose a full or cached run')
    inventory=json.loads((R3/'inventory.json').read_bytes())
    if len(inventory)!=50:raise ValueError('Incomplete starting cast')
    if args.studio:
        for script in ('fit.py','studio.py'):
            run(args.blender,'-b','--factory-startup','--disable-autoexec','-t','3','--python-exit-code','1','-P',HERE/script)
    if not args.reuse:
        run(sys.executable,HERE.parent/'figures-r3/faces.py',OUT/'studio',OUT/'look',*STUDIO)
        for k,row in inventory.items():
            for tier in TIERS:
                if k in STUDIO:continue
                copy(R3/'final',OUT/'look',Path(tier)/(k+'.glb'),row[tier]['sha256'])
        run(sys.executable,HERE/'identity.py',OUT/'look',OUT/'portraits','--report',OUT/'portraits.json')
        run(sys.executable,HERE/'impi.py',OUT/'portraits',OUT/'warrior')
        run('node',HERE/'motion.mjs',OUT/'portraits',OUT/'combat')
    press(OUT/'portraits',OUT/'tailored')
    report={}
    final=OUT/'final'
    for key,row in inventory.items():
        src='combat' if key in MELEE else 'warrior' if key=='zulu_impi' else 'tailored' if key=='journalist' else 'portraits'
        rec=report[key]={'input':src,'wardrobe':key in STUDIO}
        for tier in TIERS:
            rel=Path(tier)/(key+'.glb')
            copy(OUT/src,final,rel)
            rec[tier]=check_mesh(final/rel)
            if rec[tier]['sha256']==row[tier]['sha256']:
                raise ValueError('No changes to '+str(rel))
    (OUT/'inventory.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    if args.install:
        active=ROOT/'web/assets/figures'
        for key,row in report.items():
            for tier in TIERS:
                rel=Path(tier)/(key+'.glb')
                copy(final,active,rel,row[tier]['sha256'])
                if hashlib.sha256((active/rel).read_bytes()).hexdigest()!=row[tier]['sha256']:
                    raise ValueError('Install failed for '+str(rel))
    for tier in TIERS:
        print(tier,{k:sum(r[tier][k] for r in report.values()) for k in ('bytes','vertices','triangles','normalsRepaired')})
    print('Installed and verified' if args.install else 'Staged',len(report)*2,'assets')


if __name__=='__main__':
    main()
