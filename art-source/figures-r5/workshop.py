"""Construction helpers for Blender-native pilot assets. All dimensions in metres."""
from pathlib import Path
from functools import lru_cache
from math import atan2, radians, pi, tau, cos, sin, sqrt
from collections import defaultdict
import bpy
import bmesh
import numpy as np
from mathutils import Vector as V, Matrix as M

BASE=Path(__file__).resolve().parents[2]
OUT=BASE/'output/figures-r52'
PILOTS=('infantry','hatamoto_samurai','roman_legion')
BATCH1=('journalist_operator','journalist','visitor_scientist_modern','rockband','archaeologist','naturalist','fieldmedic','ranger','specops','rifleman')
BATCH2=('builder','settler','militaryengineer','scout','slinger','warakaq','zulu_impi','envoy')
BATCH3=('manatarms','praetorian_guard','wuju_guard','warrior','spearman','swordsman','pikeman','pikeandshot','skirmisher','persian_immortal')
BATCH4=('qin_crossbow','janissary','warriormonk','musket','archer','crossbow')
BATCH5=('missionary','apostle','inquisitor','guru','great_person','surgeon')
BATCH6=('visitor_general','visitor_writer','visitor_artist','visitor_musician','visitor_engineer','visitor_merchant','visitor_scientist','visitor_scientist_renaissance')
LATE=BATCH3+BATCH4+BATCH5+BATCH6
GROUPS=(PILOTS,BATCH1,BATCH2,BATCH3,BATCH4,BATCH5,BATCH6)
TASSELS=('manatarms','praetorian_guard','wuju_guard','warrior','spearman','pikeman','qin_crossbow','visitor_general')

def outfitter(key):
    import importlib
    return importlib.import_module('legion3' if key in BATCH3 else 'ranged' if key in BATCH4 else 'ceremony')

LEFT_TOOLS=('settler','militaryengineer','slinger','warakaq','zulu_impi')
RIFLES=('infantry','ranger','specops','rifleman')
COATS=('journalist','visitor_scientist_modern','naturalist','scout','slinger','warakaq','zulu_impi','envoy')

LEFT_TOOLS+=tuple(k for k in BATCH3+BATCH5+BATCH6 if k not in (
    'pikeman','pikeandshot','surgeon','visitor_general','visitor_scientist_renaissance','visitor_musician'))+('janissary','warriormonk','archer')
COATS+=('persian_immortal','janissary','warriormonk','archer','crossbow')+BATCH5+BATCH6[1:3]+BATCH6[4:]

def destination(key):
    if key in LATE:return OUT/('batch'+str(next(i for i,group in enumerate(GROUPS) if key in group)))
    if key in BATCH2:return OUT/'batch2'
    return OUT/'batch1' if key in BATCH1 else OUT

TIERS=('gallery','field')
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
HEAD='DEF-spine.006'
BACK='DEF-spine.003'
PELVIS='DEF-spine'
SIDES=[('R',-1),('L',1)]
CLOTH_BONES=('front','back','left','right')
POSE_SCALE=10/1.75

def clamp(v):
    return max(0,min(1,v))

def smooth(x,a,b):
    s=clamp((x-a)/(b-a))
    return s*s*(3-2*s)

def point(v):
    return V(tuple(float(x) for x in v))

def norm(v):
    return v.normalized()

def activate(ob):
    if bpy.context.object and bpy.context.object.mode!='OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    ob.hide_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active=ob

def cleaned(d,n=4):
    d=sorted(((k,v) for k,v in d.items() if v>1e-5),key=lambda a:-a[1])[:n]
    s=sum(v for k,v in d)
    return {k:v/s for k,v in d} if s else {PELVIS:1}

def weights(ob):
    names={g.index:g.name for g in ob.vertex_groups}
    return [cleaned({names[g.group]:g.weight for g in v.groups if g.group in names and
                     names[g.group].startswith(('DEF-','socket_','tasset_','robe_','tip_','root'))}) for v in ob.data.vertices]

def attr(data,prop,n):
    a=np.empty((len(data),n),dtype='f')
    data.foreach_get(prop,a.ravel())
    return a

def attrib(mesh,name,rgba):
    c=mesh.color_attributes.get(name) or mesh.color_attributes.new(name=name,type='FLOAT_COLOR',domain='POINT')
    c.data.foreach_set('color',np.ascontiguousarray(rgba,dtype='f').ravel())

@lru_cache(None)
def rgb(hexcode):
    a=int(hexcode.lstrip('#'),16)
    return np.array([((a>>s)&255)/255 for s in (16,8,0)])**2.2

def ink(what):
    if isinstance(what,str):return rgb(what)
    return np.array(what,dtype=float)[:3]

def matrix(p,to,rot):
    return M.Translation(to)@rot.to_4x4()@M.Translation(-p)

def frame(a,b):
    v=a.normalized()
    z=v.cross(b).normalized()
    return M((v,z.cross(v),z)).transposed()

def wrist_plane(a,b,c):
    return (b-a).cross(c-b).normalized()

def solve_arm(shoulder,goal,bend,a,b):
    # Two-link intersection, preserving the measured MPFB humerus and ulna.
    dn=goal-shoulder
    n=dn.normalized()
    d=max(abs(a-b)+.002,min(dn.length,a+b-.001))
    along=(d*d+a*a-b*b)/(2*d)
    bend=(bend-n*bend.dot(n)).normalized()
    return shoulder+n*along+bend*sqrt(max(0,a*a-along**2)),shoulder+n*d

def second_grip(key):
    if key in ('builder','militaryengineer'):
        import trades
        return trades.guide(key)
    rest=V((0,-1,.13))
    return {
        'settler':((-.291,-.107,.856),(.333,-.244,1.084),rest,(.043,-.077,1),'R'),
        'scout':((-.272,-.168,.89),(.272,-.149,.925),(-.22,-.66,-.74),rest,'L'),
        'slinger':((-.283,-.074,.866),(.303,-.156,.892),rest,(.02,-.93,.37),'R'),
        'warakaq':((-.270,-.183,.913),(.304,-.107,.876),rest,(0,-.95,.29),'R'),
        'zulu_impi':((-.282,-.257,.895),(.325,-.211,1.059),(.895,-.30,-.345),(.181,0,1),''),
        'envoy':((-.086,-.269,1.148),(.283,-.131,.904),(.89,.09,.46),rest,'L')
    }[key]

def guide(key):
    # Prop registration points on the authoring stand, never motion samples.
    if key in RIFLES:
        right,left=V((-.166,-.212,.960)),V((.166,-.255,.823))
        axes=[left-right,right-left]
    elif key in LATE:
        r,l,a,b,_=outfitter(key).guide(key)
        right,left,axes=V(r),V(l),[V(a),V(b)]
    elif key in BATCH2:
        r,l,a,b,_=second_grip(key)
        right,left,axes=V(r),V(l),[V(a),V(b)]
    elif key in BATCH1:
        rest=V((0,-1,.11))
        locations={
            'journalist_operator':((-.316,-.241,1.366),(-.141,-.302,1.360),V((.11,-.30,1)),X),
            'journalist':((-.286,-.135,.880),(.129,-.287,1.238),rest,V((-.27,.1,1))),
            'visitor_scientist_modern':((-.077,-.269,1.097),(.282,-.095,.858),V((-.97,0,-.241)),rest),
            'rockband':((-.060,-.369,1.008),(.388,-.224,1.202),V((.34,-.32,1)),V((.91,.07,.41))),
            'archaeologist':((-.291,-.145,.876),(.165,-.259,1.071),V((-.22,-.873,.45)),V((.21,-.2,.97))),
            'naturalist':((-.079,-.342,1.179),(.149,-.303,1.059),V((-.66,-.12,.82)),V((.94,.14,.20))),
            'fieldmedic':((-.311,-.100,.849),(.298,-.069,.854),rest,rest)}
        r,l,a,b=locations[key]
        right,left,axes=V(r),V(l),[a,b]
    elif key=='hatamoto_samurai':
        right,left=V((-.060,-.347,1.028)),V((.060,-.319,1.074))
        axes=[left-right,left-right]
    else:
        right,left=V((-.315,-.075,.821)),V((.318,-.324,1.033))
        axes=[V((-.15,-.987,-.16)),Z]
    return {k:(o,d.normalized()) for (k,_),o,d in zip(SIDES,[right,left],axes)}

def apply_pose(ctx):
    rig=ctx.full
    db=rig.data.bones
    ctx.b={b.name:[rig.matrix_world@b.head_local,rig.matrix_world@b.tail_local] for b in db if b.name.startswith('DEF-')}
    from copy import deepcopy
    ctx.rest=deepcopy(ctx.b)
    game=ctx.b
    rig.data.pose_position='REST'
    transforms={}
    def transform(n,m):
        if n not in ctx.rest:return
        transforms[n]=m
        game[n]=[m@p for p in ctx.rest[n]]
    ctx.dims={'crown':1.75,'chin':1.493,'eye':ctx.p('DEF-eye.L'),'ear':ctx.p('DEF-ear.L').lerp(ctx.tip('DEF-ear.L'),.5)+V((.013,.021,0))}
    if ctx.key=='journalist_operator':
        pivot=ctx.p(HEAD)
        tilt=matrix(pivot,pivot+V((-.006,-.014,0)),M.Rotation(radians(-6),3,'Y')@M.Rotation(radians(3),3,'X'))
        for name in list(ctx.rest):
            if name==HEAD or (ctx.rest[name][0].z>1.49 and not name.startswith(('DEF-spine','DEF-shoulder'))):
                transform(name,tilt)
        for key in ('eye','ear'):ctx.dims[key]=tilt@ctx.dims[key]
    ctx.handles=guide(ctx.key)
    for side,h in SIDES:
        g,axis=ctx.handles[side]
        def key(n,tw=False):
            return 'DEF-'+n+'.'+side+('.001' if tw else '')
        def bh(n):return ctx.rest[key(n)][0]
        def bt(n):return ctx.rest[key(n)][1]
        def split(n,a,b):
            p=bh(n);q=ctx.rest[key(n,True)][1]
            rot=(q-p).rotation_difference(b-a)
            mat=matrix(p,a,rot.to_matrix())
            transform(key(n),mat)
            transform(key(n,True),mat)
            return rot
        # Align both toe axes with the stance. Keep the metatarsals on the ground.
        ankle=bh('foot')
        toe=bt('toe')
        yaw=h*radians(8.5)-atan2(toe.x-ankle.x,ankle.y-toe.y)
        m=matrix(ankle,ankle,M.Rotation(yaw,3,'Z'))
        for n in ('foot','toe'):transform(key(n),m)
        # A narrower resting stance, with the feet turning out from the knee.
        if ctx.key in BATCH1[:6]+BATCH2+LATE:
            step={'journalist_operator':.137,'journalist':.081,'visitor_scientist_modern':.107,
                  'archaeologist':.127,'rockband':.175,'naturalist':.129,'builder':.148,
                  'militaryengineer':.126,'settler':.144,'scout':.154,'slinger':.148,
                  'warakaq':.144,'envoy':.121,'zulu_impi':.166,
                  'visitor_general':.150,'visitor_musician':.124,'visitor_artist':.091,'surgeon':.123,
                  'warriormonk':.156,'archer':.142,'janissary':.137}.get(ctx.key,
                     .153 if ctx.key in BATCH3[:3] else .143 if ctx.key in BATCH3+BATCH4 else .109)
            hip=bh('thigh')
            closing=h*step-ankle.x
            leg=M.Identity(4)
            leg[0][2]=closing/(ankle.z-hip.z)
            leg[0][3]=-hip.z*leg[0][2]
            for n in ('thigh','shin'):
                for tw in (False,True):transform(key(n,tw),leg)
            for n in ('foot','toe'):transform(key(n),M.Translation(X*closing)@m)
        if ctx.key in ('warakaq','slinger','praetorian_guard','warrior','spearman','guru','visitor_general'):
            # The leather sole consumes 11 mm. Shift the ankle and toes together.
            lift=M.Translation(Z*.011)
            for n in ('toe','foot'):transform(key(n),lift@transforms[key(n)])
            end=key('shin',True)
            game[end][1]+=Z*.011
        sh,el,wr=bh('upper_arm'),bh('forearm'),bh('hand')
        pole=V((h*.83,.76,-.94))
        if ctx.key=='rockband':pole=V((-.86,-1.27,-.22)) if side=='R' else V((.78,-.1,-1.36))
        if ctx.key=='visitor_scientist_modern' and side=='R':pole=V((-.68,-.62,-.89))
        if ctx.key=='roman_legion':pole=V((h*.37,1,-.30))
        if ctx.key=='journalist_operator':pole=V((h*.60,.02,-1)) if h<0 else V((.62,-.38,-1))
        open_hand=(ctx.key=='fieldmedic'
                   or (ctx.key=='visitor_scientist_modern' and side=='L'))
        if ctx.key in LATE:
            module=outfitter(ctx.key)
            open_hand=module.guide(ctx.key)[4]==side
            if hasattr(module,'pole'):pole=module.pole(ctx.key,side) or pole
        if ctx.key in BATCH2:
            open_hand=second_grip(ctx.key)[4]==side
            if ctx.key in ('builder','militaryengineer'):
                import trades
                if hasattr(trades,'pole'):pole=trades.pole(ctx.key,side) or pole
            elif ctx.key=='envoy' and h<0:pole=V((-.92,-.48,-.8))
            elif ctx.key in ('settler','zulu_impi') and h>0:pole=V((.77,.39,-1.))
        # Fit a gripping palm normal to the shaft. Keep elbow clearance off the belt.
        palm=bh('f_middle.01')
        wlen=(palm-wr).length
        target=g-V((h*-.35,-.48,-.70)).normalized()*.08
        for repeat in range(6):
            e,wrist=solve_arm(sh,target,pole,(el-sh).length,(wr-el).length)
            reach=g-e
            tangent=(reach-axis*reach.dot(axis)).normalized()
            # A real grip crosses the palm obliquely. Modalities with an extended
            # arm need more ulnar accommodation than a forward support palm.
            slant={'hatamoto_samurai':(.08,.53),'roman_legion':(.52,.45),
                   'journalist_operator':(.41,.27)}.get(ctx.key,(.51,.09) if ctx.key in RIFLES else (.39,.36))[side=='L']
            tangent=tangent.lerp(reach.normalized(),slant).normalized()
            out=tangent.cross(axis).normalized()*(-h)
            if ctx.key in RIFLES and side=='L' and out.z>0:
                axis=-axis
                out=-out
            palm_dst=g+tangent*.012+out*.031
            target=palm_dst-tangent*wlen
        e,wrist=solve_arm(sh,target,pole,(el-sh).length,(wr-el).length)
        split('upper_arm',sh,e)
        rot=split('forearm',e,wrist)
        across=bh('f_index.01')-bh('f_pinky.01')
        q=frame(tangent,axis)@frame(palm-wr,across).transposed()
        handmat=matrix(wr,wrist,q)
        # Distribute wrist rotation over the two forearm twist bones.
        aim=(wrist-e).normalized()
        a=rot@across
        b=q@across
        roll=atan2(aim.dot(a.cross(b)),a.dot(b)-a.dot(aim)*b.dot(aim))
        for tw,frac in [(False,.18),(True,.69)]:
            transform(key('forearm',tw),matrix(el,e,M.Rotation(roll*frac,3,aim)@rot.to_matrix()))
        for n in list(ctx.rest):
            if n.startswith(('DEF-hand.','DEF-palm.','DEF-thumb.','DEF-f_')) and n.endswith('.'+side):
                transform(n,handmat)
        # Each phalanx bends around the physical grip, with progressive curl.
        for finger in ['f_index','f_middle','f_ring','f_pinky','thumb']:
            first=key(finger+'.01')
            tip=game[first][0]
            for idx in range(3):
                n=key(finger+'.0'+str(idx+1))
                f,t=ctx.rest[n]
                if open_hand:
                    aim=tip+handmat.to_3x3()@(t-f)-out*(.006*(1+idx))
                elif finger=='thumb':
                    aim=g+axis*(.039-.012*idx)+out*.003+tangent*(.025*idx-.022)
                    if ctx.key in BATCH1[:6]+BATCH2+LATE:
                        aim=g+axis*(.046-.009*idx)-out*(.018+.005*idx)+tangent*(.018*idx-.034)
                else:
                    ring=(tip-g).dot(axis)
                    arc=[(.034,.009),(.022,-.024),(-.003,-.031)][idx]
                    aim=g+axis*ring+tangent*arc[0]+out*arc[1]
                qf=(handmat.to_3x3()@(t-f)).rotation_difference(aim-tip)
                transform(n,matrix(f,tip,qf.to_matrix()@handmat.to_3x3()))
                tip=game[n][1]
        game['socket_'+side]=[g,g+axis*.056]
    if ctx.key in LEFT_TOOLS:game['tip_L']=[game['socket_L'][0],game['socket_L'][0]+.033*Z]
    game['tip_R']=[game['socket_R'][0],game['socket_R'][0]+.03*Z]
    game['root']=[V((0,0,0)),Z*.075]
    for name,offset in zip(CLOTH_BONES,[-Y*.16,Y*.12,X*.17,-X*.17]):
        p=offset+Z*1.002
        game['tasset_'+name]=[p,p-Z*.17]
        game['robe_'+name]=[p,p-Z*.444]
    b=ctx.original
    # Helper bones are controlled by constraints on the authoring rig. Redistribute
    # their weights before fitting so elbows and knees retain volume in both LODs.
    ctx.orig_weights=[]
    for links in weights(b):
        merged=defaultdict(float)
        for joint,amt in links.items():
            h=joint[-1]
            mapping={
                'DEF-elbow-helper':('DEF-upper_arm.'+h+'.001','DEF-forearm.'+h,.50),
                'DEF-knee-helper':('DEF-thigh.'+h+'.001','DEF-shin.'+h,.52),
                'DEF-shoulder-helper':('DEF-upper_arm.'+h,'DEF-shoulder.'+h,.53),
                'DEF-pelvis-helper':('DEF-thigh.'+h,PELVIS,.33)}
            label=joint.rsplit('.',1)[0]
            if label in mapping:
                a,bone,w=mapping[label]
                merged[a]+=amt*w;merged[bone]+=amt*(1-w)
            else:merged[joint]+=amt
        ctx.orig_weights.append(cleaned(merged))
    orig=attr(b.data.vertices,'co',3)
    ctx.restbody=orig.copy()
    pts=np.zeros_like(orig)
    # Transform weighted vertices in source space. A rest form is recorded with
    # the new skeleton, so all subsequent channels can remain local rotations.
    bybone=defaultdict(list)
    for i,links in enumerate(ctx.orig_weights):
        for n,amt in links.items():bybone[n].append((i,amt))
    for n,values in bybone.items():
        inds,s=zip(*values)
        ix=np.array(inds)
        xyz=orig[ix]
        if n in transforms:
            m=np.array(transforms[n])
            xyz=xyz@m[:3,:3].T+m[:3,3]
        pts[ix]+=xyz*np.asarray(s)[:,None]
    ctx.points=pts
    ctx.pose=transforms
    fitted=b.copy()
    fitted.data=b.data.copy()
    fitted.parent=None
    fitted.matrix_world=M.Identity(4)
    fitted.modifiers.clear()
    fitted.name='R5 garment form'
    fitted.data.vertices.foreach_set('co',pts.ravel())
    fitted.data.update()
    ctx.archive.objects.link(fitted)
    ctx.body=fitted
    fitted.hide_render=True
    fitted.hide_set(True)

def armature(ctx):
    # Only the deform skeleton goes to glTF. Keep finger flexion in the gallery.
    choice={'root':None}
    spine=['DEF-spine']+['DEF-spine.%03d'%i for i in ([1,3,5,6] if ctx.low else [1,2,3,4,5,6])]
    for index,b in enumerate(spine):choice[b]=spine[index-1] if index else 'root'
    for side,h in SIDES:
        def chain(p,names):
            for name in names:
                key='DEF-'+name+'.'+side
                choice[key]=p
                p=key
                if not ctx.low and name in ('thigh','shin','upper_arm','forearm'):
                    choice[key+'.001']=p
                    p=key+'.001'
        chain(PELVIS,['thigh','shin','foot','toe'])
        chain(BACK,['shoulder','upper_arm','forearm','hand'])
        if not ctx.low:
            for finger in ('thumb','f_index','f_middle','f_ring','f_pinky'):
                chain('DEF-hand.'+side,[finger+'.01',finger+'.02'])
        choice['socket_'+side]='DEF-hand.'+side
    choice['tip_R']='socket_R'
    if ctx.key in LEFT_TOOLS:choice['tip_L']='socket_L'
    if ctx.key in COATS:
        for label in CLOTH_BONES:choice['robe_'+label]=PELVIS
    elif ctx.key in ('hatamoto_samurai','roman_legion')+TASSELS:
        for label in CLOTH_BONES:choice['tasset_'+label]=PELVIS
    assert len(choice)<=(30 if ctx.low else 65)
    ctx.choice=choice
    data=bpy.data.armatures.new('R5.Hierarchy')
    r=bpy.data.objects.new('R5.'+ctx.key,data)
    ctx.collection.objects.link(r)
    r['schemaVersion']=5
    r['role']=ctx.key
    r['authoringHeight']=1.75
    r['pose']='fitted'
    r['events']={}
    r['motionSource']='pending'
    activate(r)
    bpy.ops.object.mode_set(mode='EDIT')
    for name,parent in choice.items():
        a,b=ctx.b[name]
        if ctx.low and name+'.001' in ctx.b and name.startswith(('DEF-thigh.','DEF-shin.','DEF-upper_arm','DEF-forearm')):
            b=ctx.tip(name+'.001')
        if name.startswith(('DEF-f_','DEF-thumb')) and '.02.' in name:b=ctx.tip(name.replace('.02.','.03.'))
        eb=data.edit_bones.new(name)
        eb.head=a
        eb.tail=b if (b-a).length>.0001 else a+Z*.025
        if parent:eb.parent=data.edit_bones[parent]
        eb.use_connect=False
        eb.use_deform=True
        if name in ctx.full.data.bones:
            old=ctx.full.data.bones[name]
            ez=ctx.pose.get(name,M.Identity(4)).to_3x3()@old.z_axis
            if abs(ez.dot((eb.tail-eb.head).normalized()))<.999:eb.align_roll(ez)
    bpy.ops.object.mode_set(mode='OBJECT')
    ctx.rig=r
    return r

# Local changes of the ribcage, waist and pelvis. Units are fractions of the
# original widths. Keep the approved silhouettes, face, grip and foot anchors.
FIT={
 'journalist_operator':(.037,-.007,.003),'journalist':(-.015,-.012,0),
 'visitor_scientist_modern':(-.026,-.013,-.006),'naturalist':(.012,.023,.018),
 'archaeologist':(.015,-.017,.002),'rockband':(-.032,-.019,-.01),
 'fieldmedic':(.019,.017,.011),'specops':(.061,.019,.01),
 'ranger':(-.021,-.021,-.013),'rifleman':(.024,-.008,0),
 'builder':(.072,.036,.031),'settler':(.029,.041,.024),
 'scout':(-.043,-.024,-.019),'slinger':(-.052,-.021,-.022),
 'zulu_impi':(.063,.012,.009),'envoy':(-.014,.011,.008),
 'praetorian_guard':(.046,.012,.01),'warrior':(.081,.025,.021),
 'spearman':(-.041,-.029,-.016),'pikeman':(.011,-.009,0),
 'pikeandshot':(.029,-.018,-.005),'skirmisher':(-.061,-.039,-.019),
 'persian_immortal':(.053,.002,.009),
 'qin_crossbow':(.035,.007,.01),'janissary':(.056,.033,.02),
 'warriormonk':(.042,-.024,-.011),'musket':(.021,.018,.009),
 'archer':(-.049,-.028,-.026),'crossbow':(-.012,.011,.005),
 'missionary':(.017,-.012,-.005),'apostle':(-.034,-.014,-.008),
 'inquisitor':(-.058,-.035,-.028),'guru':(.032,.036,.026),
 'great_person':(-.045,-.024,-.021),'surgeon':(.058,.038,.022),
 'visitor_general':(.068,.026,.017),'visitor_writer':(-.034,-.017,-.014),
 'visitor_musician':(-.021,-.024,-.011),'visitor_engineer':(.046,.008,.004),
 'visitor_merchant':(.018,.037,.029),'visitor_scientist':(-.053,-.027,-.022),
 'visitor_scientist_renaissance':(.011,.013,.007)}

def proportion(key,surface,body=False):
    if key not in FIT:return (0,0,0)
    if body and surface.get('r52_proportions'):return FIT[key]
    me=surface.data if body else surface
    co=attr(me.vertices,'co',3)
    x,y,z=co.T
    chest,waist,pelvis=FIT[key]
    radius=np.interp(z,[.697,.9,.94,1.058,1.16,1.30,1.396,1.494],
                       [0,pelvis,pelvis,waist,.42*chest+.58*waist,chest,.91*chest,0])
    # Warp all layers in the same metric. Ease out across the deltoids and away from the spine.
    fade=np.clip((.365-abs(x))/.148,0,1)*np.clip((.287-abs(y+.027))/.097,0,1)
    delta=radius*(fade*fade*(3-2*fade))
    x*=1+delta
    y+=(y+.027)*.48*delta
    me.vertices.foreach_set('co',co.ravel())
    me.update()
    if body:surface['r52_proportions']=FIT[key]
    return FIT[key]

class Context:
    def __init__(self,key,low):
        self.key=key
        self.out=destination(key)
        self.low=low
        self.collection=bpy.data.collections.new('R5 | Bound pieces')
        self.archive=bpy.data.collections.new('R5 | Fitting forms')
        for collection in (self.collection,self.archive):
            bpy.context.scene.collection.children.link(collection)
        self.full=bpy.data.objects['Rig']
        self.original=bpy.data.objects['MPFB.Body']
        self.items=[]
        self.notes={}
        import head
        self.notes['portrait']=head.refine(key,self.original,self.full)
        self.notes['shape']=proportion(key,self.original,True)
        apply_pose(self)
        armature(self)
        self.preview=bpy.data.materials.new('R5 | Atelier pigments')
        self.preview.use_nodes=True
        nt=self.preview.node_tree
        src=nt.nodes.new('ShaderNodeVertexColor')
        src.layer_name='Pigment'
        nt.links.new(src.outputs['Color'],nt.nodes.get('Principled BSDF').inputs['Base Color'])

    def p(self,key):return self.b[key][0].copy()
    def tip(self,key):return self.b[key][1].copy()

    def aim(self,name,point):
        assert name in self.choice
        self.b[name]=[V(point),V(point)+Z*.029]
        activate(self.rig)
        bpy.ops.object.mode_set(mode='EDIT')
        eb=self.rig.data.edit_bones[name]
        eb.head,eb.tail=self.b[name]
        bpy.ops.object.mode_set(mode='OBJECT')

    def collapse(self,n):
        if n in self.choice:return n
        if n.endswith('.001') and n[:-4] in self.choice:return n[:-4]
        if n.startswith('DEF-spine.'):return 'DEF-spine.003' if n.endswith('.004') else 'DEF-spine.001'
        if n.startswith(('DEF-f_','DEF-thumb','DEF-palm')):
            if n.replace('.03.','.02.') in self.choice:return n.replace('.03.','.02.')
            return 'DEF-hand.'+n[-1]
        if 'pelvis' in n:return PELVIS
        if 'shoulder' in n or 'breast' in n:return BACK
        return HEAD

    def bindings(self,links):
        if isinstance(links,str):return {self.collapse(links):1.0}
        merged=defaultdict(float)
        for n,w in links.items():merged[self.collapse(n)]+=w
        return cleaned(merged)

    def add(self,name,vertices,faces,color,bind,*,metal=0.,rough=.7,group='gear',smooth=True):
        if not len(faces):raise ValueError('Empty '+name)
        me=bpy.data.meshes.new(name)
        me.from_pydata(vertices,[],faces)
        if group not in ('head','skin','detail','glasses','hair','gear','boots','greaves','puttee'):
            proportion(self.key,me)
        me.update()
        ob=bpy.data.objects.new(name,me)
        self.collection.objects.link(ob)
        ob['r5_group']=group
        ob['r5_metal']=float(metal)
        ob['r5_rough']=float(rough)
        ob.parent=self.rig
        me.materials.append(self.preview)
        if smooth:me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
        rgba=np.ones((len(vertices),4),'f')
        if isinstance(color,str):rgba[:,:3]=rgb(color)
        elif len(color)==len(vertices):rgba[:,:3]=[ink(c) for c in color]
        else:rgba[:,:3]=ink(color)
        attrib(me,'Pigment',rgba)
        groups={}
        if isinstance(bind,(str,dict)):
            for n,w in self.bindings(bind).items():
                g=ob.vertex_groups.new(name=n)
                g.add(list(range(len(vertices))),float(w),'REPLACE')
        else:
            assert len(bind)==len(vertices),(name,len(bind),len(vertices))
            for i,links in enumerate(bind):
                for n,w in self.bindings(links).items():
                    if n not in groups:groups[n]=ob.vertex_groups.new(name=n)
                    groups[n].add([i],float(w),'REPLACE')
        ob.modifiers.new('R5 deform','ARMATURE').object=self.rig
        self.items.append(ob)
        return ob
