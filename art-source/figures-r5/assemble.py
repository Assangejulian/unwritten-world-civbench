"""Assemble the editable R5 pilots. Run inside the project's Blender 4.5."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from workshop import *
import uniform
import gear
import json
import argparse


def study(ctx):
    scene=bpy.context.scene
    scene.render.engine='BLENDER_WORKBENCH'
    render=scene.render
    render.resolution_x,render.resolution_y=420,554
    render.resolution_percentage=100
    render.image_settings.file_format='JPEG'
    render.image_settings.quality=92
    scene.display.shading.light='STUDIO'
    scene.display.shading.color_type='VERTEX'
    scene.display.shading.show_cavity=True
    scene.display.shading.cavity_type='BOTH'
    scene.display.render_aa='FXAA'
    scene.view_settings.view_transform='Standard'
    scene.display.shading.show_backface_culling=False
    out=ctx.out/'review'
    data=bpy.data.cameras.new('Stage')
    data.type='ORTHO';data.ortho_scale=2.14 if ctx.key in ('hatamoto_samurai','zulu_impi') else 2.0
    cam=bpy.data.objects.new('Stage',data);scene.collection.objects.link(cam)
    scene.camera=cam
    for label,az in [('front',0.),('three',.686),('back',2.85)]:
        dest=Z*(.96 if ctx.key in ('hatamoto_samurai','zulu_impi') else .887)
        cam.location=dest+V((sin(az)*4,-cos(az)*4,.38))
        cam.rotation_euler=(dest-cam.location).to_track_quat('-Z','Y').to_euler()
        render.filepath=str(out/(ctx.key+'-'+label+'.jpg'))
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam,do_unlink=True)


def build(key,low,check):
    if key not in PILOTS+BATCH1+BATCH2+LATE:raise ValueError('Unknown R5 authoring key')
    bpy.ops.wm.open_mainfile(filepath=str(destination(key)/'forms'/(key+'.blend')),load_ui=False,use_scripts=False)
    bpy.context.preferences.filepaths.save_version=0
    scene=bpy.context.scene
    scene.render.fps=30
    scene.frame_set(1)
    ctx=Context(key,low)
    if key in BATCH1:
        ctx.archetype=('rifle' if key in RIFLES else 'worker' if key in ('archaeologist','naturalist','fieldmedic') else 'civilian')
    if key in BATCH2:
        ctx.archetype=('worker' if key in ('builder','militaryengineer') else 'sling' if key in ('slinger','warakaq')
                       else 'polearm' if key=='zulu_impi' else 'civilian')
    if key in LATE:
        roles=Path(__file__).with_name('MOCAP_LIST.md').read_text('utf8').splitlines()
        ctx.archetype=next(row.split('`')[3] for row in roles if row.startswith('| ') and ('| `'+key+'` |') in row)
    extra=Path(__file__).with_name('external_meshes')/(key+'.glb')
    if extra.exists():
        import external
        external.build(ctx,extra)
    elif key in BATCH1:
        if key in BATCH1[6:]:
            import service
            service.build(ctx)
        else:
            import civilian
            civilian.build(ctx)
    elif key in BATCH2:
        if key in ('builder','militaryengineer'):
            import trades
            trades.build(ctx)
        elif key in ('slinger','warakaq','zulu_impi'):
            import hidework
            hidework.build(ctx)
        else:
            import trail
            trail.build(ctx)
    elif key in LATE:outfitter(key).build(ctx)
    else:uniform.build(ctx)
    if key in PILOTS:gear.build(ctx)
    ctx.notes['origin']='external' if extra.exists() else 'MPFB 2 + Rigify'
    ctx.notes['revision']='5.2'
    if key in PILOTS and not extra.exists():uniform.final_fitting(ctx)
    for obj in scene.objects:
        if obj not in ctx.items and obj!=ctx.rig:
            obj.hide_render=True
            if obj.name in bpy.context.view_layer.objects:obj.hide_set(True)
    bpy.context.view_layer.update()
    groups={}
    for obj in ctx.items:
        me=obj.data;me.calc_loop_triangles()
        k=obj['r5_group']
        groups[k]=groups.get(k,0)+len(me.loop_triangles)
    print('BUDGET',key,'field' if low else 'gallery',sum(groups.values()),groups,flush=True)
    bpy.ops.object.select_all(action='DESELECT')
    activate(ctx.rig)
    if check:
        from sections import dimensions
        dimensions(ctx)
        study(ctx)
        return
    from packing import publish
    publish(ctx)

if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('keys',nargs='*')
    batch=a.add_mutually_exclusive_group()
    batch.add_argument('--batch1',action='store_true')
    batch.add_argument('--batch2',action='store_true')
    for n in range(3,7):batch.add_argument('--batch'+str(n),action='store_const',const=n,dest='later')
    a.add_argument('--study',action='store_true')
    a.add_argument('--from-baked',action='store_true',help='Export the edited, packed Blender files without rebuilding the source forms')
    a.add_argument('--verify-masters',action='store_true',help='Compare a fresh Blender export with the staged GLB')
    a.add_argument('--tier',choices=TIERS)
    argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    opt=a.parse_args(argv)
    for uid in opt.keys or (GROUPS[opt.later] if opt.later else BATCH2 if opt.batch2 else BATCH1 if opt.batch1 else PILOTS):
        for tier in ([opt.tier] if opt.tier else (['gallery'] if opt.study else TIERS)):
            if opt.verify_masters:
                from packing import from_baked
                folder=destination(uid)/'roundtrip'
                from_baked(uid,tier,folder)
                rel=Path(tier)/(uid+'.glb')
                match=(folder/rel).read_bytes()==(destination(uid)/rel).read_bytes()
                print('REPRODUCIBLE',uid,tier,match,flush=True)
                if not match:raise ValueError('Re-export differs for '+str(rel))
            elif opt.from_baked:
                from packing import from_baked
                from_baked(uid,tier)
            else:build(uid,tier=='field',opt.study)
