"""Build a project-local female fitting rig with Work's pinned MPFB and Rigify."""
import sys
from pathlib import Path
import addon_utils
import bpy
import numpy as np
import json

project=Path(__file__).resolve().parents[2]
out=project/'output/figures-r4'
addons=out/'tools/addons'
sample=out/'fitting'
sample.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
assert addon_utils.enable('rigify',default_set=True)
bpy.context.preferences.extensions.repos.new(name='CivBench local',module='civbench',custom_directory=str(addons))
mpfb=addon_utils.enable('bl_ext.civbench.mpfb',default_set=True)
assert mpfb and mpfb.VERSION==(2,0,18)
from bl_ext.civbench.mpfb.services import HumanService, RigService, TargetService
macro=TargetService.get_default_macro_info_dict()
macro.update(gender=.01,age=.435,weight=.465,muscle=.445,height=.513,
             proportions=.742,race={'asian':.165,'caucasian':.775,'african':.06})
b=HumanService.create_human(mask_helpers=True,detailed_helpers=True,extra_vertex_groups=True,
                           feet_on_ground=True,scale=.1,macro_detail_dict=macro)
b.name='Press fitting form'
bpy.context.view_layer.objects.active=b
b.select_set(True)
bpy.context.view_layer.update()
meta=HumanService.add_builtin_rig(b,'rigify.human',import_weights=True)
rig=RigService.generate_rigify_rig(meta,name='PressFit',meta_rig_action='hide')
assert rig
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=b
b.select_set(True)
bpy.ops.object.shape_key_remove(all=True,apply_mix=True)
for m in list(b.modifiers):
    if m.type=='MASK':
        bpy.ops.object.modifier_apply(modifier=m.name)
bpy.context.view_layer.update()
print('FIT',mpfb.VERSION,len(rig.pose.bones),list(b.dimensions),len(b.data.vertices))
db=rig.data.bones
bones={j.name:list(j.head_local) for j in db if j.name.startswith('DEF-')}
(sample/'bones.json').write_text(json.dumps(bones,indent=1))
points=np.array([b.matrix_world@v.co for v in b.data.vertices])
np.save(sample/'fit.npy',points)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(sample/'PressFit.blend'),compress=True)
