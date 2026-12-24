"""Export portraits for the client-built pack train and galley."""
import os
from pathlib import Path
import sys
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from atelier import Sculpt,V,bpy
from crew_faces import deck_head, fit_crew

out=Path(os.environ.get('COMPANY_OUTPUT',here.parents[2]/'web/assets/figures/guide'))
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
mat=bpy.data.materials.new('Guide')
for field in (True,False):
    s=Sculpt('trader',field)
    s.joint('head','root',(0,0,0))
    if not fit_crew(s,'turban','b07349','261916'):raise RuntimeError('Missing guide')
    # The party skin uses eye height 0.502 relative to the head pivot.
    shift=V((0,.502-8.897,0))
    s.xyz=[(x,y,z+shift.y) for x,y,z in s.xyz]
    for name,(parent,p,index) in s.bones.items():
        if name not in ('root','head'):p+=shift
    s.key='field' if field else 'gallery'
    print(s.key,s.bake(out,mat))

# The client recolors the shared face to match each sailor's arms.
s=Sculpt('sailor',False)
deck_head(s,'ffffff',0)
print(s.key,s.bake(out,mat))
