"""Build the isolated R5.3 cavalry set. Run with Blender in background mode."""
from pathlib import Path
import os,sys
here=Path(__file__).resolve().parent
sys.path[:0]=[str(here),str(here.parent)]
sys.dont_write_bytecode=True
from roster import *
import portrait,faces,mounts,coursers,detail
import boats,hangar,naval,vehicles,workshop
root=here.parents[3]
source=root/'output/figures-r53'
out=Path(os.environ.get('RIDER_OUTPUT',source/'stage14/riders'))
keys=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
keys=keys or list(faces.FACES)
for tier in ('gallery','field','blend'):
    (out/tier).mkdir(parents=True,exist_ok=True)
portrait.carve=faces.fit
detail.install()
common=dict(MATERIALS)
coats=dict(coursers.COATS)
def project(s):
    mesh=bpy.data.objects[s.key]
    data=bpy.data.armatures.new(s.key+' rig')
    ob=bpy.data.objects.new(data.name,data)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob
    bpy.ops.object.mode_set(mode='EDIT')
    for name,(parent,p,k) in s.bones.items():
        b=data.edit_bones.new(name)
        b.head=blender(p)
        b.tail=b.head+V((0,0,.44))
        if parent:b.parent=data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    mesh.modifiers.new('Pose','ARMATURE').object=ob
    mesh.parent=ob
    data.display_type='STICK'
    ob.hide_render=True
    mesh['MPFB fitted face']=faces.FACES[s.role][0]
    mesh['Reference sheet']=json.loads((here.parent/'paintings.json').read_text())[s.role][0]
    bpy.context.view_layer.objects.active=mesh
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'blend'/(s.key+'.blend')),compress=True)

records={}
for role in keys:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat=bpy.data.materials.new('Cavalry | Pelt, textiles and metal')
    mat.use_nodes=True
    tree=mat.node_tree
    for name,target in [('Pigment','Base Color'),('Alloy','Metallic')]:
        node=tree.nodes.new('ShaderNodeAttribute');node.attribute_name=name
        tree.links.new(node.outputs['Color' if name=='Pigment' else 'Fac'],tree.nodes.get('Principled BSDF').inputs[target])
    for low in (True,False):
        MATERIALS.clear()
        MATERIALS.update(common)
        coursers.COATS.update(coats)
        key='hetairoi' if role=='horseman' else role
        a=cards[key].copy()
        if role=='horseman':
            a.update(main='19504e',trim='c4974f')
            coursers.COATS[key]='9e5229'
        s=Sculpt(key,low)
        s.role=role
        s.native=faces.extract(source,role,low)
        a["attire"]=detail.fittings
        mounts.train(s,a)
        s.key=role
        detail.finish(s,a)
        data=s.bake(out/('field' if low else 'gallery'),mat)
        if low:field=data['triangles']
        else:
            project(s)
            records[role]=dict(family='ride',style=a['hat'],prop=a['prop'],field=field,**data)
            print('Built',role,records[role],flush=True)
    roster=out/'roster.json'
    prev=json.loads(roster.read_text()) if roster.exists() else {}
    roster.write_text(json.dumps({**prev,**records},indent=2)+'\n')
