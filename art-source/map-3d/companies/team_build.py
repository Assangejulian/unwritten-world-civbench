"""Export the five classical teams with the common Blender company pipeline."""
from pathlib import Path
import os, runpy, sys, json
dest=Path(os.environ['COMPANY_OUTPUT']).resolve()
keys=sys.argv[sys.argv.index('--')+1:]
valid={'heavychariot','maryannu_chariot','scythed_chariot','dharma_elephant','maurya_war_elephant'}
assert keys and set(keys)<=valid
group='-'.join(keys)
folder=dest/('source-'+group)
os.environ['COMPANY_OUTPUT']=str(folder)
runpy.run_path(str(Path(__file__).with_name('build.py')),run_name='__main__')
for tier in ['gallery','field']:
    target=dest/tier
    target.mkdir(exist_ok=True)
    for key in keys:
        file=key+'.glb'
        (folder/('field' if tier=='field' else '')/file).replace(target/file)
roster={}
for key in sorted(valid):
    builds=sorted(dest.glob('source-*/roster.json'),key=lambda p:p.stat().st_mtime)
    for build in builds:
        row=json.loads(build.read_text()).get(key)
        if row:roster[key]=row
(dest/'roster.json').write_text(json.dumps(roster,indent=2))
