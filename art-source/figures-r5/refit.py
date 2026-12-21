"""Refresh MPFB reference forms from the frozen R5.1 source before assembly."""
import sys,json
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from workshop import *
import head,body

def refit(uid):
    folder=destination(uid)/'forms'
    src=BASE/'output/figures-r5'/folder.relative_to(OUT)
    bpy.ops.wm.open_mainfile(filepath=str(src/(uid+'.blend')),load_ui=False,use_scripts=False)
    bpy.context.preferences.filepaths.save_version=0
    original=bpy.data.objects['MPFB.Body']
    rig=bpy.data.objects['Rig']
    info=json.loads((src/(uid+'.json')).read_text('utf8'))
    info['revision']='5.2'
    info['expression']=head.refine(uid,original,rig)
    info['shape']=proportion(uid,original,True)
    xyz=attr(original.data.vertices,'co',3)
    info['measurements']=body.measurements(original,xyz,uid)
    info['face_triangles']={o.name:len(o.data.loop_triangles) for o in bpy.context.scene.objects
                            if o.type=='MESH' and o.get('r5_face') and o.parent==rig}
    assert info['face_triangles'],uid
    stamp=bpy.data.texts.get('MPFB.settings.json') or bpy.data.texts.new('MPFB.settings.json')
    text=json.dumps(info,indent=2,ensure_ascii=False)
    stamp.clear()
    stamp.write(text)
    folder.mkdir(exist_ok=True,parents=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/(uid+'.blend')),compress=True,check_existing=False)
    (folder/(uid+'.json')).write_text(text,encoding='utf8')
    print('REFIT',uid,info['expression'],info['measurements']['head_count'],flush=True)

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for item in args or ['--batch'+str(b) for b in range(len(GROUPS))]:
        for key in (GROUPS[int(item[7:])] if item.startswith('--batch') else [item]):
            assert any(key in g for g in GROUPS)
            refit(key)
