"""Fit local R5.3 MPFB heads to the mounted figures' helms, necks and gaze."""
import bmesh
from atelier import *

# Form, width, height, depth, eye seat, chin taper, cheek, bridge
FACES={
    'knight':('manatarms',6.71,6.43,6.32,.478,.92,.009,.01),
    'courser':('builder',7.18,6.65,6.88,.572,.98,.011,.017),
    'cuirassier':('infantry',6.87,6.64,6.93,.578,.91,.029,.042),
    'cavalry':('rifleman',7.08,6.81,6.77,.552,1.03,.005,.032),
    'camelrider':('janissary',6.81,6.69,6.61,.549,.98,.018,.024),
    'han_cavalry':('qin_crossbow',7.17,6.86,6.71,.564,.96,.03,-.012),
    'xuanjia_knight':('wuju_guard',7.21,6.84,6.96,.561,1.02,.014,.016),
    'hetairoi':('roman_legion',6.83,6.97,6.91,.595,1.03,.023,.036),
    'mamluk_knight':('persian_immortal',7.16,6.95,6.95,.581,1.02,.027,.036),
    'keshig':('hatamoto_samurai',7.25,6.84,6.94,.561,1.04,.044,.003),
    'mandekalu_cavalry':('zulu_impi',7.32,6.79,6.64,.535,1.02,.019,.007),
    'cossack':('visitor_general',7.01,6.66,6.81,.559,.98,.029,.027),
    'horseman':('spearman',6.79,6.71,6.91,.577,.96,.026,.03),
}
def extract(root,role,low):
    return extract_form(root,FACES[role][0],low)

def extract_form(root,name,low,landmarks=None,field_ratio=.116):
    fn=next((f for f in (root/'forms'/f'{name}.blend',*root.glob('batch[1-6]/forms/'+name+'.blend')) if f.exists()),None)
    if not fn:
        raise FileNotFoundError(f'Missing {name}.blend in {root}. Set HCX_FORM_ROOT to the R5.3 source directory.')
    with bpy.data.libraries.load(str(fn)) as (src,dst):
        dst.objects=[n for n in src.objects if n=='MPFB.Body' or n.startswith('Face.')]
        if landmarks is not None:dst.armatures=['Rig']
    pieces={o.name.split('.0')[0]:o for o in dst.objects}
    eyes=pieces['Face.Eyes'].data
    center=(eyes.vertices[0].co+eyes.vertices[len(eyes.vertices)//2].co)/2
    if landmarks is not None:
        rig=dst.armatures[0]
        for key in ('DEF-chin','DEF-lip.T.L','DEF-lip.B.L','DEF-jaw','DEF-eye.L','DEF-eye.R','DEF-ear.L'):
            landmarks[key]=vec(rig.bones[key].head_local-center)
        bpy.data.armatures.remove(rig)
    result={}
    for piece,ob in pieces.items():
        m=ob.data
        if piece=='MPFB.Body':
            # Split only below the jaw. Preserve the original face vertices,
            # colours and ocular sockets. The open edge nests inside the nape.
            mesh=bmesh.new()
            mesh.from_mesh(m)
            bmesh.ops.delete(mesh,geom=[v for v in mesh.verts if v.co.z<center.z-.137 or abs(v.co.x)>.117],context='VERTS')
            mesh.to_mesh(m)
            mesh.free()
            if low:
                bpy.context.collection.objects.link(ob)
                ob.modifiers.clear()
                mod=ob.modifiers.new('Field face','DECIMATE')
                mod.ratio=field_ratio if landmarks is not None else .274
                mod.use_symmetry=True
                bpy.context.view_layer.update()
                m=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        cols=m.color_attributes[0].data
        coords=[vec(v.co-center) for v in m.vertices]
        result[piece]=(coords,[tuple(c.color)[:3] for c in cols],[tuple(f.vertices) for f in m.polygons])
    for ob in pieces.values():
        data=ob.data
        bpy.data.objects.remove(ob,do_unlink=True)
        if not data.users:bpy.data.meshes.remove(data)
    return result

def fit(s,hat,skin,hair,*,profile=None,locks=True):
    role=s.role if profile is None else s.key
    _,w,h,d,eye,taper,cheek,bridge=profile or FACES[role]
    level=8.888 if role in ('keshig','mamluk_knight','courser','cossack') else 8.897
    rig=getattr(s,'face_rig',None)
    s.use('head')
    if not s.low:
        hinge=(0,8.744,.066)
        if rig:
            _,y,z=rig['DEF-ear.L']
            hinge=(0,level+y*h,eye+z*d+.18)
        s.joint('jaw','head',hinge)
        for side,f in [('L',-1),('R',1)]:
            x,y,z=(f*.234,level,eye-.051)
            if rig:
                a,b,c=rig['DEF-eye.'+side]
                x,y,z=-a*w,level+b*h,eye+c*d
            s.joint('brow'+side,'head',(x if rig else f*.237,level+.103,eye))
            s.joint('lid'+side,'head',(x,level,eye))
            s.joint('pupil'+side,'lid'+side,(x,y,z))
    for name,(coords,cols,faces) in s.native.items():
        body=name=='MPFB.Body'
        eyes=name=='Face.Eyes'
        brow=name=='Face.Brows'
        base=len(s.xyz)
        for (a,b,c),col in zip(coords,cols):
            x=a*w;y=b*h;z=c*d+eye
            jaw=min(1,max(0,(-y-.21)/.45))
            x*=1+jaw*(taper-1)
            z+=cheek*math.exp(-((abs(x)-.32)/.158)**2-((y+.179)/.106)**2)
            z+=bridge*math.exp(-(x/.111)**2-((y+.144)/.195)**2)
            # Keep the nape and cranium inside the helmet lining.
            skull=min(1,max(0,(y-.14)/.394))
            z=(z+.022)*(1-.092*skull)-.022
            x*=1-.081*skull
            low=max(0,min(1,(-y-.669)/.09))
            if body:
                x*=1-low*.31
                z-=low*.15
                if rig and z<-.14:
                    tuck=min(1,(-z-.14)*5)*min(1,max(0,(-y-.413)*3))
                    z+=tuck*(-.256-z)
                    x*=1-.25*tuck
            side='L' if x<0 else 'R'
            s.use('head' if s.low else 'pupil'+side if eyes else 'brow'+side if brow else 'head')
            s.point((x,level+y,z),skin)
            if not s.low and not eyes and not brow:
                start=rig['DEF-lip.T.L'][1]*h if rig else -.478
                weight=round(195*min(1,max(0,(start-y)/.122))*min(1,max(0,z/.329)))
                if weight:
                    s.joints[-1]=(s.bones['head'][2],s.bones['jaw'][2],0,0)
                    s.weights[-1]=(255-weight,weight,0,0)
            s.surface[-1]=38 if body else 95 if eyes else 119
            k=1.31 if eyes else 1.128 if body else .928
            s.colors[-1]=tuple(round(65535*min(1,max(0,k*v))) for v in col)
        s.faces.extend(tuple(base+v for v in f) for f in faces)
    s.use('head')
    # A soft undercut shades the nape below the rolled helmet edge.
    if role in ('keshig','horseman'):
        # Comb the whiskers along the painted cheek contour. Straight guards
        # on the chin continue past the mouth and meet in a short point.
        tone='30201b' if role=='keshig' else '3d281e'
        rows=11 if s.low else 24
        for k in range(rows+1):
            a=2*k/rows-1
            x=.458*a
            z=.664-.388*abs(a)**2.38
            chin=8.019+.182*abs(a)**1.77+.027*sin(5*k)
            top=8.295+.241*abs(a)**1.642
            p=.057 if s.low else .041
            s.contour([(x,top+.041,z-.081,p*.39),(x*1.04,top,z-.038,p),
                (x*.956,top-.073,z+.012,p*1.36),(x*.891,chin+.132,z+.047,p*1.18),
                (x*.743,chin,z+.028,p*.28)],tint(tone,.914+.191*cos(2.744*k)),8)
        for f in (-1,1):
            s.contour([(.017*f,8.53,.697,.026),(.097*f,8.526,.709,.043),
                       (.177*f,8.49,.673,.046),(.244*f,8.42,.611,.028),
                       (.294*f,8.351,.561,.011)],tone,10)
    if locks and role not in ('knight','camelrider','mandekalu_cavalry','mamluk_knight'):
        for f in [-1,1]:
            for i in range(6 if s.low else 13):
                q=.17+1.39*i/(5 if s.low else 12)
                xx=.532*f*cos(q);zz=-.678*sin(q)-.077
                end=8.646-.338*sin(q)+.066*sin(i*2.174)
                s.contour([(xx*.91,9.28,zz*.91,.097),(xx,8.949,zz,.133),
                           (xx*1.013,8.741,zz*.988,.106),(xx*.961,end+.052,zz*.913,.094),
                           (xx*.916,end-.137,zz*.861,.009)],tint(hair,.884+.193*cos(i*1.48)),7)
    s.use('head')
