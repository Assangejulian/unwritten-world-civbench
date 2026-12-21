"""Build editable MPFB 2.0.18 / Rigify forms.

Run in fresh Blender with -- <pilot_id> for each form, or -- <batch_id> for a migrated subject. The isolated
--preview mode omits the eye assembly and the final vertex painting.
The original helper mesh and morph sliders live in the MPFB.Source data
block. Link that object to a collection to edit it without affecting the
fitted MPFB.Body surface or its deformation groups.
"""
from pathlib import Path
import json
import sys
import addon_utils
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(HERE))
OUT=ROOT/'output/figures-r5/forms'
import faces_batch as batch
import faces2
import faces3
ADDONS=ROOT/'output/figures-r4/tools/addons'
REFS=ROOT/'output/figures-r3/refs'
PILOTS=('infantry','hatamoto_samurai','roman_legion')
HEIGHT=1.75
# Age, weight, muscle, height, proportions, ancestry mix.
MACROS={
    'infantry':(.455,.507,.817,.531,.681,[.089,.865,.046]),
    'hatamoto_samurai':(.593,.561,.843,.462,.581,[.935,.047,.018]),
    'roman_legion':(.522,.547,.978,.499,.671,[.047,.81,.143]),
}


def targets(uid):
    if uid in faces3.PROFILES:
        return faces3.targets(uid)
    if uid in faces2.PROFILES:
        return faces2.targets(uid)
    if uid in batch.PROFILES:
        return batch.targets(uid)
    i=PILOTS.index(uid)
    def at(*vals):
        return vals[i]
    d={
        'measure-shoulder-dist-incr':at(.159,.151,.189),
        'torso-muscle-dorsi-incr':at(.32,.34,.47),
        'torso-muscle-pectoral-incr':at(.308,.277,.438),
        'torso-scale-horiz-incr':at(.163,.171,.182),
        'torso-scale-depth-incr':at(.073,.086,.103),
        'neck-scale-horiz-incr':at(.132,.149,.218),
        'neck-scale-depth-incr':at(.099,.116,.163),
        'hip-scale-horiz-decr':at(.311,.271,.322),
        'stomach-tone-incr':at(.21,.18,.31),
        'measure-waist-circ-incr':at(.510,.325,.303),
        'head-scale-horiz-incr':at(.498,.260,.616),
        'head-scale-vert-incr':at(.514,.232,.653),
        'head-scale-depth-incr':at(.474,.217,.603),
    }
    paired={
        'upperarm-shoulder-muscle-incr':at(.234,.253,.487),
        'upperarm-muscle-incr':at(.265,.275,.558),
        'lowerarm-muscle-incr':at(.265,.288,.531),
        'upperleg-muscle-incr':at(.171,.237,.429),
        'lowerleg-muscle-incr':at(.229,.282,.526),
        'hand-scale-incr':at(.218,.22,.25),
        'hand-fingers-diameter-incr':at(.213,.211,.243),
        'foot-scale-incr':at(.084,.108,.092),
    }
    if uid=='roman_legion':
        paired.update({'upperarm-scale-depth-incr':.112,'upperarm-scale-horiz-incr':.117,
                       'lowerarm-scale-depth-incr':.078,'lowerarm-scale-horiz-incr':.087,
                       'upperleg-scale-depth-incr':.074,'upperleg-scale-horiz-incr':.062,
                       'lowerleg-scale-depth-incr':.092,'lowerleg-scale-horiz-incr':.093})
    facial,paired_face=[
        ({'head-rectangular':.404,'head-fat-decr':.194,'chin-width-incr':.188,
          'chin-prominent-incr':.284,'chin-cleft-incr':.226,'eyebrows-angle-down':.147,
          'nose-scale-horiz-decr':.253,'nose-point-up':.123,'nose-scale-depth-incr':.155,
          'mouth-scale-horiz-incr':.192,'mouth-upperlip-volume-decr':.177,'mouth-angles-down':.074},
         {'eye-scale-incr':.096,'eye-trans-out':.082,'cheek-bones-incr':.179,'cheek-volume-decr':.131}),
        ({'head-diamond':.296,'head-square':.087,'chin-width-incr':.153,
          'chin-height-decr':.131,'chin-prominent-incr':.091,'eyebrows-angle-down':.283,
          'nose-scale-horiz-incr':.073,'nose-scale-depth-decr':.135,
          'mouth-scale-horiz-decr':.103,'mouth-lowerlip-height-incr':.031,'mouth-angles-down':.185},
         {'eye-eyefold-down':.281,'eye-corner2-up':.198,'eye-height2-decr':.107,
          'eye-trans-out':.207,'eye-bag-incr':.242,'cheek-bones-incr':.242}),
        ({'head-square':.476,'head-fat-decr':.088,'chin-width-incr':.329,
          'chin-prominent-incr':.199,'chin-cleft-incr':.219,'eyebrows-angle-down':.253,
          'nose-greek-incr':.331,'nose-hump-incr':.186,'nose-scale-depth-incr':.261,
          'nose-point-down':.171,'mouth-scale-horiz-decr':.071,'mouth-angles-down':.184},
         {'eye-height2-decr':.089,'eye-bag-incr':.191,'eye-trans-in':.089,'cheek-bones-incr':.19}),
    ][i]
    d.update(facial)
    # Shape the palpebral fissure around the iris at the actual gallery distance.
    paired_face.update({'eye-height1-decr':at(.253,.14,.355),
                        'eye-height2-decr':at(.574,.322,.711),
                        'eye-height3-decr':at(.286,.19,.306)})
    for side in ['l-','r-']:
        d.update({side+k:v for k,v in {**paired,**paired_face}.items()})
    return d


def activate(obj):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.context.view_layer.update()




def sun_and_muscle(body,rig,xyz):
    """Paint muscle planes in bind space, using the actual long bones as axes."""
    layer=body.data.color_attributes['Color']
    colors=np.empty((len(xyz),4),dtype=np.float32)
    layer.data.foreach_get('color',colors.ravel())
    original=colors.copy()
    names=[group.name for group in body.vertex_groups]
    labels=[max(((g.weight,names[g.group]) for g in v.groups
                if names[g.group].startswith('DEF-')),default=(0,''))[1] for v in body.data.vertices]
    def bump(x,c,w):
        return np.exp(-.5*((x-c)/w)**2)
    def smooth(x,a,b):
        t=np.clip((x-a)/(b-a),0,1)
        return t*t*(3-2*t)
    for side,h in (('L',1),('R',-1)):
        def point(name):
            return np.array(rig.data.bones['DEF-'+name+'.'+side].head_local)
        arm=np.array([h*x>.13 and n.startswith(('DEF-upper_arm','DEF-forearm','DEF-elbow','DEF-hand',
                         'DEF-palm','DEF-f_','DEF-thumb')) for x,n in zip(xyz[:,0],labels)])
        leg=np.array([h*x>0 and n.startswith(('DEF-thigh','DEF-shin','DEF-knee','DEF-foot','DEF-toe'))
                      for x,n in zip(xyz[:,0],labels)])
        for segment,end,gate in [('upper_arm','forearm',arm),('forearm','hand',arm),
                                 ('thigh','shin',leg),('shin','foot',leg)]:
            indices=np.flatnonzero(gate)
            source=point(segment)
            shaft=point(end)-source
            length=np.linalg.norm(shaft)
            axis=shaft/length
            flank=np.array([float(h),0,0])
            flank-=axis*(axis@flank)
            flank/=np.linalg.norm(flank)
            face=np.cross(axis,flank)*h
            if face[1]>0:
                face=-face
            relative=xyz[indices]-source
            t=relative@axis/length
            radius=relative-t[:,None]*shaft
            radius/=np.maximum(1.e-7,np.linalg.norm(radius,axis=1,keepdims=True))
            lateral=radius@flank
            front=radius@face
            active=smooth(t,-.05,.04)*smooth(t,1.06,.96)
            if segment=='upper_arm':
                # Deltoid termination and the lateral bicipital groove.
                bulge=.23*bump(t,.23,.16)*bump(lateral,.74,.48)
                bulge+=.24*bump(t,.62,.21)*bump(front,.91,.33)
                groove=.20*bump(t,.60,.26)*bump(front-.28*lateral,.10,.23)
                groove+=.15*bump(t,.40+.098*front,.062)
                tan=.19*smooth(t,.33,.43)
                flush=.17*bump(t,.98,.12)
            elif segment=='forearm':
                # Pronator, brachioradialis and the flexor mass converge at the wrist.
                bulge=.24*bump(t,.31,.18)*bump(lateral,.66,.31)
                bulge+=.11*bump(front,.85,.36)*bump(t,.51,.26)
                groove=.21*bump(lateral,.31-.40*t,.126)*bump(t,.51,.34)
                groove+=.12*bump(t,.11,.07)*smooth(front,.2,1)
                tan=.186-.04*smooth(t,.82,1.)
                flush=.24*bump(t,.06,.13)
            elif segment=='thigh':
                # Distinct lateral, central and medial heads of the quadriceps.
                bulge=.18*bump(t,.56,.20)*bump(lateral,.51,.38)
                bulge+=.193*bump(t,.80,.13)*bump(lateral,-.48,.29)
                groove=.19*bump(t,.74,.15)*bump(abs(lateral),.255,.129)*smooth(front,.1,.7)
                groove+=.126*bump(t,.926,.045)
                tan=.155*smooth(t,.37,.52)
                flush=.19*bump(t,1.,.12)
            else:
                # Patella and the two calf heads flanking the tibial crest.
                bulge=.18*bump(front,.92,.22)*bump(t,.087,.094)
                bulge+=.214*bump(t,.32-.09*lateral,.14)*bump(abs(lateral),.727,.31)
                bulge+=.099*bump(lateral,.02,.14)*smooth(front,.24,.85)
                groove=.162*bump(t,.12,.066)*bump(abs(lateral),.47,.19)
                groove+=.20*bump(lateral,.316-.22*t,.13)*bump(t,.425,.24)
                groove+=.17*bump(t,.56-.16*lateral,.073)*smooth(front,.32,-.42)
                tan=.164-.068*smooth(t,.56,.70)
                flush=.25*bump(t,.034,.11)
            light=(bulge-groove-.048*(1.-front))*active
            tint=1.-np.broadcast_to(tan,t.shape)[:,None]*[.63,1.02,1.33]
            shade=1.-flush[:,None]*[.04,.53,.73]
            colors[indices,:3]*=(1+light[:,None])*(1+active[:,None]*(tint*shade-1))
        fingers=np.flatnonzero(arm)
        stain=np.zeros(len(fingers))
        for finger in ('f_index','f_middle','f_ring','f_pinky','thumb'):
            for joint in ('01','02'):
                at=point(finger+'.'+joint)
                stain=np.maximum(stain,bump(np.linalg.norm(xyz[fingers]-at,axis=1),0,.016))
        colors[fingers,:3]*=1+stain[:,None]*[.101,-.072,-.148]
    if not np.isfinite(colors).all():
        raise ValueError('Invalid anatomy pigment')
    layer.data.foreach_set('color',np.clip(colors,0,1).ravel())
    body.data.update()
    return int(np.any(np.abs(colors-original)>1.e-5,axis=1).sum())


def measurements(obj,xyz,uid=None):
    # In armature rest space, mask out arms by their actual DEF influences.
    # These are form dimensions. Garment dimensions come from the dressed mesh.
    x,y,z=xyz.T
    side=np.abs(x)
    arm=('DEF-hand','DEF-upper_arm','DEF-forearm','DEF-f_','DEF-palm','DEF-thumb')
    labels=[g.name for g in obj.vertex_groups]
    torso=np.ones(len(x),dtype=bool)
    for i,v in enumerate(obj.data.vertices):
        groups=[(labels[g.group],g.weight) for g in v.groups if g.weight>1.e-5]
        if not any(n.startswith('DEF-') for n,w in groups):
            raise ValueError('An MPFB point is missing skinning weights')
        torso[i]=not any(n.startswith(arm) and w>.15 for n,w in groups)
    # Submental point on the visible chin, excluding the neck.
    chin=float(z[(z>1.46)&(y<-.134)&(side<.031)].min())
    stature=float(np.ptp(z))
    if abs(stature-HEIGHT)>1.e-5 or abs(z.min())>1.e-5:
        raise ValueError('Check normalization and foot contact')
    levels={'chest':1.31,'waist':1.06,'hip':.91,'upper_thigh':.86}
    widths={k:float(np.ptp(x[torso&(abs(z-h)<.023)&(side<.29)])) for k,h in levels.items()}
    props=dict(height=stature,head_count=stature/(float(z.max())-chin),
               chin_z=chin,slice_z=levels,slice_halfheight=.023,width=widths,
               waist_hip=widths['waist']/widths['hip'],weighted_points=len(x))
    print("REST FORM",json.dumps(props),flush=True)
    if uid not in batch.WOMEN+faces3.WOMEN and not 6.8<=props['head_count']<=7.2:
        raise ValueError('Head proportion is outside the pilot range')
    if uid not in batch.WOMEN+faces3.WOMEN and widths['hip']>widths['chest']:
        raise ValueError('Hip width exceeds chest width')
    return props


def add_references(uid):
    ref='journalist' if uid=='journalist_operator' else uid
    guide=bpy.data.images.load(str(REFS/(ref+'.png')))
    guide.pack()
    guide.name='Turnaround.'+uid
    guide.use_fake_user=True
    index=ROOT/'art-source/map-3d/companies/paintings.json'
    atlas,*crop=json.loads(index.read_bytes())[ref]
    sprite=bpy.data.images.load(str(ROOT/atlas))
    sprite.pack()
    sprite.name='Sprite.'+uid
    sprite.use_fake_user=True
    record=dict(file=atlas,crop=crop)
    if uid=='journalist_operator':
        record.update(reference=ref,crop=[38,16,101,245],
                      provenance='Left subject in the original press sprite. The shared turnaround depicts the female correspondent only.')
    elif uid=='journalist':
        record.update(reference=ref,crop=[122,16,105,245])
    return record


def build(uid,preview):
    directory,roster=OUT,MACROS
    if uid in batch.PROFILES:
        directory,roster=OUT.parent/'batch1'/'forms',batch.PROFILES
    elif uid in faces2.PROFILES:
        directory,roster=OUT.parent/'batch2'/'forms',faces2.PROFILES
    elif uid in faces3.PROFILES:
        directory,roster=OUT.parent/('batch'+str(faces3.BATCH[uid]))/'forms',faces3.PROFILES
    directory.mkdir(parents=True,exist_ok=True)
    age,weight,muscle,height,proportions,race=roster[uid]
    macro=TargetService.get_default_macro_info_dict()
    macro.update(gender=1.,age=age,weight=weight,muscle=muscle,height=height,proportions=proportions,
                 race=dict(zip(('asian','caucasian','african'),race)))
    if uid in batch.WOMEN+faces3.WOMEN:
        macro.update(gender=0.,cupsize=.42,firmness=.54)
    params=targets(uid)
    names={p.name[:-10] for p in (ADDONS/'mpfb/data/targets').rglob('*.target.gz')}
    if set(params)-names:
        raise ValueError('Missing MPFB targets '+str(set(params)-names))
    b=HumanService.create_human(mask_helpers=True,detailed_helpers=True,extra_vertex_groups=True,
            feet_on_ground=True,scale=.1,macro_detail_dict=macro)
    b.name='MPFB.Body'
    TargetService.bulk_load_targets(b,[dict(target=k,value=v) for k,v in params.items()])
    activate(b)
    evaluated=b.evaluated_get(bpy.context.evaluated_depsgraph_get())
    pts=np.array([v.co[:] for v in evaluated.data.vertices])
    z0=pts[:,2].min()
    scale=HEIGHT/np.ptp(pts[:,2])
    b.data.transform(Matrix.Scale(float(scale),4)@Matrix.Translation((0.,0.,-float(z0))),shape_keys=True)
    b.data.update()
    activate(b)
    print('FORM',uid,list(b.dimensions),len(pts),flush=True)
    meta=HumanService.add_builtin_rig(b,'rigify.human',import_weights=True)
    rig=RigService.generate_rigify_rig(meta,name='Rig',meta_rig_action='hide')
    if not rig:
        raise RuntimeError('Rigify generation failed')
    rig.name='Rig'
    meta.name='Rigify.Meta'
    activate(b)
    # Preserve all original shape keys, helpers and vertex groups for editing.
    # Keep the source in the file as an unlinked object, outside the export.
    editable=b.copy()
    editable.data=b.data.copy()
    editable.name='MPFB.Source'
    editable.use_fake_user=True
    editable.parent=None
    editable.modifiers.clear()
    bpy.ops.object.shape_key_remove(all=True,apply_mix=True)
    for mod in list(b.modifiers):
        if mod.type=='MASK':
            bpy.ops.object.modifier_apply(modifier=mod.name)
    for poly in b.data.polygons:
        poly.use_smooth=True
    activate(b)
    xyz=np.array([v.co[:] for v in b.data.vertices])
    bones={j.name:[list(j.head_local),list(j.tail_local)] for j in rig.data.bones if j.name.startswith('DEF-')}
    print('BODY',uid,len(xyz),len(bones),xyz[:,2].min(),xyz[:,2].max(),flush=True)
    info=dict(id=uid,macro=macro,targets=params,scale=float(scale),ground=float(z0),
              height=float(np.ptp(xyz[:,2])),lowest=float(xyz[:,2].min()),bones=bones)
    info['measurements']=measurements(b,xyz,uid)
    info['sprite']=add_references(uid)
    if not preview:
        import head
        info['face_triangles']=head.finish(uid,b,rig,xyz)
        if uid=='roman_legion' or uid in faces2.EXPOSED+faces3.EXPOSED:
            info['muscle_pigment_points']=sun_and_muscle(b,rig,xyz)
        if uid in faces2.EXPOSED+faces3.EXPOSED:
            info['anatomy_paint']=faces2.anatomy(uid,b,rig,xyz)
    (directory/(uid+'.json')).write_text(json.dumps(info,indent=2),encoding='utf8')
    bpy.data.texts.new('MPFB.settings.json').write(json.dumps(info,indent=2))
    activate(b)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(directory/(uid+'.blend')),compress=True)
    print('SAVED',uid,flush=True)


if __name__=='__main__':
    argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    uid=argv[0] if argv else PILOTS[0]
    if uid not in PILOTS and uid not in batch.PROFILES and uid not in faces2.PROFILES and uid not in faces3.PROFILES:
        raise ValueError('Subject is outside the admitted roster')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    assert addon_utils.enable('rigify',default_set=True)
    bpy.context.preferences.extensions.repos.new(name='CivBench Local',module='civbench',custom_directory=str(ADDONS))
    mpfb=addon_utils.enable('bl_ext.civbench.mpfb',default_set=True)
    assert mpfb and mpfb.VERSION==(2,0,18)
    from bl_ext.civbench.mpfb.services import HumanService, RigService, TargetService
    build(uid,'--preview' in argv)
