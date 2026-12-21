"""Blender batch entry. Never writes directly to the installed assets."""
from pathlib import Path
import sys,os,json
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
sys.dont_write_bytecode=True
from gunners import *
from roster import cards
out=Path(os.environ.get("BATTERY_OUTPUT",here.parents[2]/'output/figures-r53/stage14/guns')).resolve()
for folder in ['gallery','field']:(out/folder).mkdir(exist_ok=True,parents=True)
opts=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
mat=bpy.data.materials.new('Patina, wood and burnished steel')
mat.use_nodes=True
tree=mat.node_tree
for name,target in [('Pigment','Base Color'),('Alloy','Metallic')]:
    attr=tree.nodes.new('ShaderNodeAttribute');attr.attribute_name=name
    tree.links.new(attr.outputs['Color' if name=='Pigment' else 'Fac'],tree.nodes.get('Principled BSDF').inputs[target])
def rig(s,i):
    mesh=bpy.data.objects[s.key]
    data=bpy.data.armatures.new(s.key+' rig');ob=bpy.data.objects.new(data.name,data)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob
    bpy.ops.object.mode_set(mode='EDIT')
    for name,(parent,p,k) in s.bones.items():
        b=data.edit_bones.new(name);b.head=blender(p);b.tail=b.head+V((0,0,.44))
        if parent:b.parent=data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    mesh.modifiers.new('Pose','ARMATURE').object=ob;mesh.parent=ob
    ob.location=((i%3)*16,(i//3)*17,0)
    data.display_type='STICK';ob.hide_render=True
base=dict(MATERIALS)
stats={}
for i,key in enumerate(opts or KEYS):
    assert key in KEYS
    for low in (True,False):
        MATERIALS.clear();MATERIALS.update(base)
        s=Sculpt(key,low)
        battery(s)
        detail='field' if low else 'gallery'
        meta=s.bake(out/detail,mat)
        print('Battery',key,detail,meta,flush=True)
        if low:field=meta['triangles']
        else:
            rig(s,i)
            card=cards[key]
            stats[key]=dict(family=card['family'],style=card['hat'],prop=card['prop'],field=field,**meta)
name='partial' if opts else 'gunners'
(out/(name+'.json')).write_text(json.dumps(stats,indent=2)+'\n')
if not opts:(out/'roster.json').write_text(json.dumps(stats,indent=2)+'\n')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/(name+'.blend')),compress=True)
