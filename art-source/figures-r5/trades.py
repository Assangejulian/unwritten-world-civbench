"""Two labourers tailored on the posed MPFB mesh. Distances are metres."""
from math import atan2, cos, exp, pi, sin, sqrt, tau

import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

import infantry
from gear import Part, angles, tint
from service import emit, pocket
from uniform import Tailor, Patch, trunk_bind
from workshop import BACK, HEAD, PELVIS, SIDES, X, Y, Z, rgb, smooth


def guide(key):
    """Palm centres, shaft axes and the open side of the rest pose."""
    relaxed=V((0,-1,.1))
    if key=='builder':
        return ((-.342,-.132,.811),(.309,-.084,.810),
                V((.058,-.44,.90)),relaxed,'L')
    if key=='militaryengineer':
        return ((-.339,-.122,.861),(.316,-.292,1.128),
                relaxed,V((-.021,.056,1)),'R')
    raise KeyError(key)


def pole(key,side):
    if key=='militaryengineer' and side=='L':
        return V((.85,.41,-1.15))
    return V((-.64 if side=='R' else .64,.87,-.76))


def surface(*objects):
    points,faces=[],[]
    for ob in objects:
        offset=len(points)
        points.extend(v.co.copy() for v in ob.data.vertices)
        faces.extend(tuple(i+offset for i in p.vertices) for p in ob.data.polygons)
    return BVHTree.FromPolygons(points,faces)


def unit(a):
    return V((sin(a),-cos(a),0))


def fitted_shirt(ctx,pat,builder):
    """Cut on the local arm axis. The turn-under is wider than the cut boundary."""
    x,y,z=pat.fit.T
    mask=pat.hand.copy()
    original=pat.hand.copy()
    bare=original.copy()
    fore=np.char.startswith(pat.major,'DEF-forearm.')
    upper=np.char.startswith(pat.major,'DEF-upper_arm.')
    for side,h in SIDES:
        shoulder,elbow,hand=[ctx.p('DEF-'+s+'.'+side) for s in ('upper_arm','forearm','hand')]
        axis=(elbow-shoulder).normalized()
        dist=(pat.xyz-np.asarray(shoulder))@np.asarray(axis)
        arm=(x*h>0)&upper
        if builder:
            mask|=fore|(arm&(dist>.193))
            bare|=fore|(arm&(dist>.133))
        else:
            forward=(hand-elbow).normalized()
            length=(pat.xyz-np.asarray(elbow))@np.asarray(forward)
            mask|=(fore&(x*h>0)&(length>.006))
            bare|=fore
    if builder:
        bare|=(~pat.arm)&(z>.23)&(z<.682)
    face=(z>1.425)&((abs(x)<.112)|(z>1.491))&~pat.arm
    pat.skin(exposed=bare,head_mask=face)
    # Keep the neck under the turned edge of the linen.
    for v in infantry.piece(ctx,'Portrait and neck').data.vertices:
        p=v.co
        scale=1.-.18*(1.-smooth(p.z,1.442,1.495))
        p.x*=scale
        p.y=(p.y+.038)*scale-.038
    # Leave the finger backs in place while the pads conform to the oval handle.
    # The offset decays toward the knuckles instead of radially inflating each hand.
    limb=infantry.piece(ctx,'Exposed extremities')
    socket='socket_R' if builder else 'socket_L'
    palm=ctx.p(socket)
    axis=(ctx.tip(socket)-palm).normalized()
    contact=(.019 if builder else .020) if ctx.low else .0164
    for vertex in limb.data.vertices:
        radius=vertex.co-palm
        height=radius.dot(axis)
        if abs(height)>.092:continue
        radial=radius-axis*height
        distance=radial.length
        if not .0001<distance<.049:continue
        target=(distance**3+contact**3)**(1./3.)
        fade=(1-smooth(abs(height),.060,.092))*(1-smooth(distance,.032,.049))
        vertex.co+=radial.normalized()*((target-distance)*fade)
    limb.data.update()
    # Keep the actual high shoulder saddle contiguous with the upper sleeves.
    body=(~pat.arm)&(z>1.002)&((z<1.445)|((abs(x)>.076)&(z<1.515)))
    arm=pat.arm&~mask
    cloth=pat.xyz.copy()
    for i in np.flatnonzero(body):
        a=atan2(x[i],-y[i]-.02)
        r=.019+.010*exp(-((z[i]-1.063)/.083)**2)
        anchor=pat.at(z[i],a,r)
        base=V(pat.xyz[i])+V((.009*np.sign(x[i]),.011*np.sign(y[i]+.02),.007))
        cloth[i]=anchor.lerp(base,smooth(z[i],1.319,1.418))
        if abs(x[i])<.145 and z[i]>1.432:
            # Tuck the neckline seam beneath its narrow folded facing.
            cloth[i,2]=min(cloth[i,2],1.461+.011*(1.-smooth(abs(x[i]),.071,.145)))
    for side,h in SIDES:
        for bone,target in [('upper_arm','forearm'),('forearm','hand')]:
            s=arm&(h*x>0)&np.char.startswith(pat.major,'DEF-'+bone+'.')
            root=np.array(ctx.p('DEF-'+bone+'.'+side))
            d=np.array(ctx.p('DEF-'+target+'.'+side))-root
            p=cloth[s]
            fraction=np.clip((p-root)@d/(d@d),0.,1.)
            direction=p-root-fraction[:,None]*d
            direction/=np.maximum(np.linalg.norm(direction,axis=1,keepdims=True),.0001)
            cloth[s]+=direction*(.012+.005*fraction[:,None])
    ob=pat.cut('Linen work shirt','shirt',arm|body,cloth,pat.cloth,rim=.0025)
    # Interrupt the silk-like highlights across the shoulders with sewn darts.
    c=ob.data.color_attributes['Pigment'].data
    for v in ob.data.vertices:
        p=v.co
        if p.z>1.315:
            c[v.index].color=(*tuple(rgb(pat.cloth)*(.96+.065*sin(89*p.x+7*p.z))),1)
    if not builder:
        for side,h in SIDES:
            el=ctx.p('DEF-forearm.'+side)
            sh=ctx.p('DEF-upper_arm.'+side)
            wr=ctx.p('DEF-hand.'+side)
            fore=(wr-el).normalized()
            up=(el-sh).normalized()
            line=(fore+up).normalized()
            across=fore.cross(up).normalized()
            inside=line.cross(across)
            cuff=Part(ctx,'Linen. Rolled work sleeve.'+side,'DEF-forearm.'+side,rough=.84)
            levels=[(-.092,.066,'906f45'),(-.072,.078,'d2aa74'),(-.049,.080,'e5bc89'),
                    (-.036,.074,'9a774e'),(-.028,.080,'d5b37e'),(-.012,.083,'e8c289'),
                    (.001,.076,'bc9161'),(.011,.075,'a07651'),(.018,.081,'e0b682'),
                    (.031,.083,'ebcda4'),(.044,.074,'c39a61'),(.046,.052,'7e5334')]
            if ctx.low:levels=[levels[i] for i in (0,2,4,6,9,10,11)]
            def edge(z,r,a):
                c=el+line*z+inside*(.22*abs(z))
                fold=.004*sin(3*a+28*z)+.002*cos(6*a-z*27)
                return c+line*.007*cos(2*a)+(across*cos(a)+inside*(1.083*sin(a)))*(r+fold)
            samples=angles(cuff.n(16,9))
            cuff.grid([[edge(z,r,a) for a in samples] for z,r,col in levels],
                      [c for z,r,c in levels],True)
            emit(cuff,'tailoring',surface='woven',keep=True)
    else:
        for side,h in SIDES:
            joint='DEF-upper_arm.'+side
            sh=ctx.p(joint)
            axial=(ctx.p('DEF-forearm.'+side)-sh).normalized()
            u=axial.cross(Y).normalized()
            v=axial.cross(u)
            cuff=Part(ctx,'Linen. Short sleeve facing.'+side,joint,rough=.84)
            levels=[(.115,.071,'b88d5d'),(.151,.086,'e5c794'),(.178,.085,'ecd1a6'),
                    (.202,.083,'d6b582'),(.206,.086,'f1d7ac'),(.213,.085,'e6c593'),
                    (.216,.058,'825f3e')]
            if ctx.low:
                levels=[levels[j] for j in (0,1,3,5,6)]
            def point(r,d,a):
                fold=.003*sin(5*a+11*d)+.001*cos(7*a)
                return sh+axial*(d+.005*cos(3*a))+(u*cos(a)+v*sin(a))*(r+fold)
            samples=angles(cuff.n(19,10))
            cuff.grid([[point(r,d,a) for a in samples] for d,r,col in levels],
                      [[tint(col,1.+.085*sin(5*a+11*d)) for a in samples] for d,r,col in levels],True)
            emit(cuff,'tailoring',surface='woven',keep=True)
    # One-piece linen yoke, open at the front. The hem faces in toward the neck.
    collar=Patch(ctx)
    def neck(u,t):
        a=t*tau
        shoulder=abs(sin(a))
        front=max(0.,cos(a))
        radius=1/sqrt((sin(a)/.228)**2+(cos(a)/.157)**2)
        r=radius*(1-u)+(.075+.010*front)*u
        z=(1.361+.066*shoulder**3+.017*max(0.,-cos(a)))*(1-u)
        z+=(1.477-.069*front**5)*u+.016*sin(pi*u)
        return V((r*sin(a),-.026-r*cos(a),z))
    n=18 if ctx.low else 36
    collar.grid(4,n,neck,lambda u,t:rgb(pat.cloth)*(.96+.06*sin(11*t*tau+u)),BACK,True)
    collar.grid(1,n,lambda u,t:neck(.88+.12*u,t)+Z*.004+unit(t*tau)*.004,
                lambda u,t:'9d7449' if u else 'f4d29a',BACK,True)
    collar.flush('Linen. Collar and shoulder seams','seams')
    facing=Part(ctx,'Linen. Folded neck facing',BACK,rough=.87)
    sample=angles(facing.n(40,21))
    def face_edge(a,t):
        front=max(0.,cos(a))
        radius=.126-.072*t
        height=1.455+.047*t+.004*sin(t*pi)-(.064+.014*t)*front**4
        return V((radius*sin(a),-.031-(radius+.013)*cos(a),height))
    facing.grid([[face_edge(a,u) for a in sample] for u in (0,.18,.79,.85,1.)],
                ['b89461',pat.cloth,pat.cloth,'f0ca92','a47845'],True)
    emit(facing,'seams',surface='woven',keep=True)
    return ob


def garment_bind(p):
    if p.z>1.012:
        return trunk_bind(p)
    f=.51*(1.-smooth(p.z,.58,.93))
    left=smooth(p.x,-.096,.096)
    return {PELVIS:1.-f,'DEF-thigh.L':left*f,'DEF-thigh.R':(1-left)*f}


def draw_tunic(ctx,pat,builder):
    """Straight linen panels from the belt to the lower thigh, with side vents."""
    seam=Patch(ctx)
    n=24 if ctx.low else 48
    levels=[(.581,.224,.144,.125),(.595,.223,.145,.125),(.651,.221,.145,.124),
            (.744,.216,.144,.123),(.832,.206,.144,.122),(.91,.192,.148,.123),
            (.97,.186,.161,.114),(1.018,.174,.168,.104),(1.041,.171,.168,.101)]
    if not builder:
        levels=[(z-.011*(1-smooth(z,.59,.85)),w+.001,d,b) for z,w,d,b in levels]
    if ctx.low:
        levels=[levels[i] for i in (0,1,3,5,7,8)]
    def panel(u,t):
        z,w,d,b=levels[round(u*(len(levels)-1))]
        a=t*tau
        q=1.-smooth(z,.63,1.04)
        wave=.006*sin(9*a+1.8*z)+.0025*cos(14*a-1.2*z)
        vent=.025*abs(sin(a))**26*(1.-smooth(z,.58,.72))
        ease=wave*(.37+.63*q)
        # A squarer front leaves clearance for the two separated knees.
        m=.80+.18*(1-q)
        sx,cy=sin(a),cos(a)
        return V(((w+ease)*np.sign(sx)*abs(sx)**m,
                  -.006-(d if cy>0 else b)*np.sign(cy)*abs(cy)**m-ease*cy,
                  z+vent+q*.005*sin(5*a)))
    def shade(u,t):
        return rgb(pat.cloth)*(.95+.08*sin(9*t*tau+1.15+u*.75)+.055*cos(14*t*tau))
    seam.grid(len(levels)-1,n,panel,shade,garment_bind,True)
    seam.grid(1,n,lambda u,t:panel(0,t)+Z*.002*u-unit(t*tau)*.005*u,
              '886439',garment_bind,True,True)
    seam.grid(1,n,lambda u,t:panel(0,t)+Z*(.009+.005*u)+unit(t*tau)*.002,
              'ceaa79',garment_bind,True)
    ob=seam.flush('Linen. Vented thigh-length panels','shirt',rough=.88)
    ob['r51_keep']=True
    return ob


def gaiters(ctx,leg,builder):
    infantry.boot(ctx,leg)
    upper=Part(ctx,'Boot. Waxed leather shaft.'+leg.side,leg.shin,rough=.69)
    top=.331 if builder else .358
    profile=[(.110,.006,'352016'),(.124,.013,'825033'),(.138,.010,'68452e'),
             (.149,.016,'926046'),(.161,.011,'4e2e1d'),(.177,.015,'794a2b'),
             (.200,.009,'714326'),(.224,.014,'865233'),(.244,.014,'60351e'),
             (top-.046,.015,'814e2c'),(top-.027,.013,'754427'),(top-.023,.021,'ab7143'),
             (top-.007,.020,'89522d'),(top,.019,'a2663d'),(top+.001,-.004,'392017')]
    if ctx.low:
        profile=[profile[i] for i in (0,1,4,5,8,10,11,13,14)]
    def boot(z,a,r):
        variation=.005*cos(3*a+36*z)+.002*sin(5*a)
        return leg.at(z+variation,a,r+.002*sin(3*a-19*z))
    samples=angles(upper.n(17,10))
    upper.grid([[boot(z,a,r) for a in samples] for z,r,c in profile],
               [c for z,r,c in profile],True)
    emit(upper,'boots',keep=True)
    straps=Part(ctx,'Boot. Cross straps.'+leg.side,leg.shin,rough=.64)
    samples=angles(straps.n(17,10))
    for i in range(3 if builder else 2):
        z=(.168+.064*i) if builder else (.165+.085*i)
        def path(a,k):
            return leg.at(z+.025*cos(a+.72*i)*(-1 if i==1 else 1)+k,a,(.030 if ctx.low else .024)+.001*sin(a*4))
        straps.grid([[path(a,k) for a in samples] for k in (-.011,.011)],
                    ['623a21','bb8650'],True)
        if not ctx.low:
            at=path(leg.sign*1.03,0)
            straps.box(at,unit(leg.sign*1.03)*.006,V((.53,.86*leg.sign,0))*.014,
                       Z*.010,'c49957')
    emit(straps,'trim',surface='hide')


def legwear(ctx,pat,legs):
    """Keep the engineering trousers wide at the knee but tucked inside the boot."""
    x,y,z=pat.fit.T
    sel=(~pat.arm)&(z>.316)&(z<.677)
    points=pat.xyz.copy()
    colors=np.tile(rgb('574232'),(len(points),1))
    for i in np.flatnonzero(sel):
        p=points[i]
        leg=legs[p[0]>0]
        k=p[2]
        c=leg.origin(k)[2]
        a=atan2(p[0]-c[0],c[1]-p[1])
        fold=(.0042*sin(104*k+2*cos(a))+.0038*cos(69*k-1.6*sin(2*a)))
        pad=(.024+fold+.004*cos(a*4))*smooth(k,.348,.380)*(1.-smooth(k,.559,.644))
        pad-=.017*(1.-smooth(k,.341,.378))
        points[i]=leg.at(k,a,pad)
        colors[i]*=.97+fold*19
    return pat.cut('Canvas. Full knee breeches','trousers',sel,points,colors,minimum=.40)


def gloves(ctx):
    """Colour original MPFB fingers as gloves, then tailor the gauntlet flap."""
    skin=infantry.piece(ctx,'Exposed extremities')
    data=skin.data.color_attributes['Pigment'].data
    for side,h in SIDES:
        wr=ctx.p('DEF-hand.'+side)
        el=ctx.p('DEF-forearm.'+side)
        f=(wr-el).normalized()
        for v in skin.data.vertices:
            if v.co.x*h<=0 or (v.co-wr).dot(f)<-.057:
                continue
            t=(v.co-wr).dot(f)
            data[v.index].color=(*tuple(rgb('754728')*(1+.12*sin(125*t))),1)
        cuff=Part(ctx,'Glove. Turnback.'+side,'DEF-forearm.'+side+'.001',rough=.62)
        profile=[(-.096,.047,'543017'),(-.093,.056,'9d6738'),(-.084,.055,'8b522b'),
                 (-.076,.050,'73411f'),(-.049,.048,'83502d'),(-.023,.042,'5a321b'),
                 (-.014,.045,'945a32'),(.012,.043,'7a4725'),(.026,.033,'533022')]
        if ctx.low:
            profile=[profile[j] for j in (0,1,4,6,8)]
        cuff.lathe(wr,f,[(d,r,r*.89,c) for d,r,c in profile],cuff.n(14,8),cap=False)
        emit(cuff,'tailoring',surface='glove')


def apron(ctx,builder):
    """Fit a continuous bent leather apron to the chest and short shirt panels."""
    textile=surface(*(o for o in ctx.items if o['r5_group'] in ('shirt','seams')))
    def y_at(x,z,sign):
        hit=textile.ray_cast(V((x,.315*sign,z)),-Y*sign,.30)[0]
        if hit:return hit.y
        return .113 if sign==1 else -.155
    a=Patch(ctx)
    base='a86b39' if builder else '92552b'
    hem=.692 if builder else .590
    width=.156 if builder else .181
    levels=[(hem,width-.016),(hem+.010,width-.004),(hem+.033,width),
            (.807,width),(.912,width-.002),(.991,.142),(1.050,.141),
            (1.101,.147),(1.174,.139),(1.258,.125),(1.329,.119),(1.337,.118)]
    if ctx.low:
        levels=[levels[i] for i in (0,2,4,5,6,8,10,11)]
    def point(u,t):
        j=round(u*(len(levels)-1))
        z,w=levels[j]
        f=t*2-1
        z+=(1.-smooth(z,hem+.012,hem+.064))*.017*f**8
        z+=.018*f**4*smooth(z,1.18,1.322)
        x=w*f
        wave=.0035*cos(7*f+z*21)+.002*sin(12*f-2.5*z)
        ease=.0205+.006*f**4+(.003 if ctx.low else .0)
        return V((x,y_at(x,z,-1)-ease-wave,z))
    m=8 if ctx.low else 16
    def color(u,t):
        v=rgb(base)*(.94+.105*cos(13*t+u*14.)+.089*cos(23*t)+.08*sin(t*14+u*29))
        return rgb('c08449') if u in (0,1) or t in (0,1) else v
    a.grid(len(levels)-1,m,point,color,garment_bind)
    for h in (0,1):
        a.grid(len(levels)-1,1,lambda u,t:point(u,h)+Y*.008*t,
               '52301a',garment_bind,flip=(h==0))
        if not ctx.low:
            a.grid(len(levels)-1,1,lambda u,t:point(u,h)+(X*(.006+.0019*t))*(1-2*h)-Y*.002,
                   'bc8346',garment_bind,flip=(h==1))
    a.grid(1,m,lambda u,t:point(0,t)+Y*(1-u)*.007,'502d18',garment_bind)
    a.grid(1,m,lambda u,t:point(1,t)+Y*u*.007,'c79052',garment_bind)
    bib=a.flush('Apron. Cut leather bib and work panel','tailoring',rough=.66)
    bib['r51_keep']=True
    if builder:
        edge=Part(ctx,'Leather. Apron top binding',BACK,rough=.63)
        ts=np.linspace(0.,1.,m+1)
        edge.grid([[point(1,t)-Y*d-Z*z for t in ts] for z,d in
                   ((.025,.002),(.022,.004),(.006,.004),(.003,.002))],
                  ['55321d','bc7d45','74421e','d99f5d'])
        if not ctx.low:
            for t1,t2 in zip(ts[2:-2],ts[3:-1]):
                p=point(1,t1)-Y*.006-Z*.017
                q=point(1,t2)-Y*.006-Z*.017
                edge.rod(p.lerp(q,.14),p.lerp(q,.74),.00125,'e6bf80',4,False)
        emit(edge,'tailoring',surface='hide',keep=True)
    web=Part(ctx,'Leather. Apron shoulder straps',BACK,rough=.65)
    for h in (-1,1):
        rows=[]
        half=.0185 if builder else .021
        align=h if not builder else -h
        for z in (1.026,1.13,1.235,1.32,1.384,1.416):
            v=(z-1.026)/.390
            x=align*.13*(1-v)+h*.126*v
            rows.append([V((x+k,y_at(x+k,z,1)+.013+(.007 if h==1 else 0)-.009*(1.-smooth(z,1.03,1.12)),z)) for k in (-half,half)])
        for y in (.079,.058,.031,.009,-.018,-.042,-.070,-.093,-.111):
            row=[]
            for k in (-half,half):
                x=h*.126+k
                hit=textile.ray_cast(V((x,y,1.534)),-Z,.23)[0]
                row.append(V((x,y,hit.z+.008 if hit else 1.453)))
            rows.append(row)
        for z in (1.405,1.371,1.339,1.310):
            x=h*(.097+.020*smooth(z,1.31,1.405))
            d=.018+.019*(1.-smooth(z,1.337,1.405))
            rows.append([V((x+k,y_at(x+k,z,-1)-d,z)) for k in (-half,half)])
        web.grid(rows,[['6d3e23','985d35']]*len(rows),flip=True)
        end=(rows[-1][0]+rows[-1][1])*.5
        stud=end+Z*.014-Y*.004
        web.lathe(stud,-Y,[(0,.011,.011,'59351f'),(.004,.010,.010,'bb8246'),(.007,.006,.006,'f2ce7f')],web.n(10,5))
        if not ctx.low:
            for k in (0,1):
                web.grid([[pair[k],pair[k]+(pair[1-k]-pair[k])*.096+Z*.001] for pair in rows],
                         'bb8449',flip=(k==0))
    emit(web,'tailoring',surface='hide',keep=True)
    # Link the two bars below the collar with a small lace and brass fastener.
    cord=Part(ctx,'Leather. Shirt ties',BACK,rough=.71)
    for h in (-1,1):
        path=[V((h*x,y_at(h*x,z,-1)-.011,z))
              for x,z in [(.049,1.410),(.025,1.389),(.0,1.368),(.012,1.350)]]
        for p,q in zip(path,path[1:]):
            cord.rod(p,q,.0033,'744521',4,False)
    cord.rod(path[-2]+Y*.002,path[-2]-Y*.005,.009,'bf9558',7)
    emit(cord,'trim')
    # The waist belt follows the dressed torso, including the leather bib.
    waist=surface(*(o for o in ctx.items if o['r5_group'] in ('shirt','seams') or o==bib))
    belt=Part(ctx,'Leather. Work belt',PELVIS,rough=.61)
    def anchor(z,t):
        d=unit(t)
        start=V((0,-.019,z))
        p=waist.ray_cast(start+d*.295,-d,.285)[0]
        radius=max(.145 if t>pi*.5 and t<pi*1.5 else .165,(p-start).length if p else .177)
        return start+d*(radius+.013+.006*max(0.,-cos(t)))
    samples=angles(belt.n(44,22))
    levels=[(1.003,'392012'),(1.009,'7d4928'),(1.053,'77401f'),(1.059,'b77d46')]
    if ctx.low: levels=[levels[0],levels[-1]]
    belt.grid([[anchor(z,t) for t in samples] for z,c in levels],[c for z,c in levels],True)
    p=anchor(1.031,0)-Y*.008
    belt.box(p,X*.047,Y*.009,Z*.027,'492818')
    for h in (-1,1):
        belt.box(p+X*.036*h-Y*.010,X*.004,Y*.003,Z*.023,'bd9253')
        belt.box(p+Z*.020*h-Y*.010,X*.035,Y*.004,Z*.003,'be904f')
    belt.box(p-Y*.014+X*.014,X*.022,Y*.004,Z*.003,'d0a665')
    emit(belt,'belt',surface='hide',keep=True)
    return anchor


def belt_kit(ctx,anchor,builder):
    """Flapped pouch, two socketed chisels, and a cross pein for the engineer."""
    bag=Part(ctx,'Pouch. Tool leather',PELVIS,rough=.73)
    steel=Part(ctx,'Pouch. Forged bits',PELVIS,metal=.64,rough=.57)
    b=-1.32 if builder else -1.21
    n=unit(b)
    centre=anchor(1.025,b)+n*.051-Z*.092
    pouch_at=pocket(bag,centre,n,.053,.032,.084,'673819','945631')
    if builder:
        tab=Part(ctx,'Pouch. Buttoned leather tab',PELVIS,rough=.59)
        tab.grid([[pouch_at(j,d,z) for j in (-w,w)] for z,w,d in
                  ((-.060,.008,.032),(-.043,.016,.036),(.003,.016,.037),(.025,.013,.037))],
                 ['59311c','a36832','925026','814220'])
        tab.rod(pouch_at(0,.036,-.031),pouch_at(0,.043,-.031),.007,'e0aa5c',tab.n(9,5))
        for h in (-1,1):
            p=pouch_at(h*.034,.036,.039)
            tab.rod(p,p+n*.006,.006,'d79b52',tab.n(7,4))
            if not ctx.low:
                for j in range(5):
                    p=pouch_at(h*.033,.032,-.051+.013*j)
                    tab.rod(p,p+Z*.008,.0015,'d2a96a',4,False)
        emit(tab,'tailoring',surface='hide',keep=True)
    for a in (b-.215,b+.215):
        bag.rod(anchor(1.048,a),anchor(1.019,a)-Z*.099+unit(a)*.047,.014,'875130',5)
    for i in range(2 if builder else 1):
        t=(-.925+.196*i) if builder else -1.01
        n=unit(t)
        u=Z.cross(n)
        mid=anchor(1.024,t)+n*(.035+.006*i)-Z*(.087-.011*i)
        axis=(Z-u*.086).normalized()
        bag.lathe(mid,axis,[(-.075,.014,.014,'412719'),(-.052,.020,.020,'7a4524'),(.030,.020,.020,'774021'),
                           (.044,.023,.023,'b27a41')],bag.n(9,5))
        bag.lathe(mid,axis,[(.044,.011,.011,'492918'),(.098,.012,.012,'a67038'),
                           (.116,.014,.014,'d09b5c')],bag.n(8,5))
        if builder:
            bag.rod(mid+axis*.021,mid+axis*.030,.022,'c18740',bag.n(9,5),False)
            bag.rod(mid+axis*.022+n*.021,mid+axis*.022+n*.028,.005,'d0a25c',bag.n(7,4))
        steel.rod(mid+axis*.114,mid+axis*.123,.015,'82786a',steel.n(9,5))
        if not builder or i==0:
            p=mid+axis*.115
            steel.box(p,u*.058,n*.016,Z*.017,'7a7167')
            steel.box(p+u*.055,u*.012,n*.021,Z*.021,'b4a38a')
    emit(bag,'gear',surface='hide')
    emit(steel,'trim',surface='plate')


def hand_tool(ctx,builder):
    """A forged pick and a socketed field spade. Neither prop follows the pelvis."""
    side='R' if builder else 'L'
    bone='socket_'+side
    grip=ctx.p(bone)
    axis=(ctx.tip(bone)-grip).normalized()
    ash=Part(ctx,'Tool. Ash handle',bone,rough=.61)
    iron=Part(ctx,'Tool. Forged head',bone,metal=.71,rough=.52)
    if builder:
        root=grip-axis*.361
        profile=[(-.413,.016,'614024'),(-.404,.020,'b57b40'),(-.333,.022,'81512a'),
                 (-.252,.019,'ac733b'),(-.125,.0154,'bc8147'),(.062,.0154,'936039'),
                 (.088,.021,'c08a55'),(.096,.017,'70482a')]
        ash.lathe(grip,axis,[(z,r,.88*r,c) for z,r,c in profile],ash.n(12,7))
        # Offset the pointed end outboard, clear of the stance on the inside.
        outward=V((-.87,-.53,.0))
        out=(outward-axis*outward.dot(axis)).normalized()
        across=axis.cross(out).normalized()
        iron.lathe(root,axis,[(-.042,.040,.031,'312923'),(-.036,.043,.033,'898071'),
                              (.030,.043,.034,'655a4a'),(.041,.037,.028,'a09581')],
                   iron.n(12,7),across=out)
        section=[(-.122,-.038,.042,.006),(-.111,-.034,.039,.011),
                 (-.077,-.015,.028,.016),(-.031,.000,.027,.022),
                 (.030,.000,.028,.023),(.079,-.013,.022,.018),(.131,-.043,.014,.012),
                 (.186,-.095,.0018,.002)]
        if ctx.low:section=[section[i] for i in (0,2,3,4,6,7)]
        rows=[]
        swatch=['423b33','8a7f6e','b1a38b','ddd1b6','827668','403932']
        for d,z,w,h in section:
            p=root+out*d+axis*z
            rows.append([p+across*(w*i*1.10)+axis*(h*j*1.15)
                         for i,j in [(-1,-.36),(-1,.48),(0,1),(1,.48),(1,-.36),(0,-1)]])
        iron.grid(rows,[swatch]*len(rows),True,True,True,False)
        tip=p
    else:
        # The slightly raked blade stands just above the common shoe plane.
        root=grip-axis*.844
        profile=[(-.860,.019,'654025'),(-.761,.021,'986235'),(-.63,.019,'bc8342'),
                 (-.101,.0154,'af733a'),(.061,.0154,'84502a'),(.079,.021,'bd8852'),
                 (.092,.018,'82522b')]
        ash.lathe(grip,axis,[(z,r,r,c) for z,r,c in profile],ash.n(12,7))
        iron.lathe(root,axis,[(-.081,.024,.021,'6e6559'),(-.008,.023,.022,'938675'),
                              (.084,.025,.024,'615746'),(.096,.026,.025,'b7a48c')],iron.n(11,7))
        u=V((.945,.31,0))
        u=(u-axis*axis.dot(u)).normalized()
        face=u.cross(axis)
        zmin=(.023-root.z)/axis.z
        profile=[(zmin,.005),(zmin+.020,.033),(zmin+.056,.061),(-.148,.084),(-.043,.089),(.010,.084)]
        cols=iron.n(10,6)
        def blade(j,k):
            z,w=profile[j]
            u0=k/cols*2-1
            return root+axis*z+u*(u0*w)+face*(.029*u0*u0*w/.089-.013*z/.26+.010)
        rows=[[blade(j,k) for k in range(cols+1)] for j in range(len(profile))]
        colors=[['d2bea3' if j<2 or k in (0,cols) else
                 ('aa9b88' if k==cols//2 else '7e7568') for k in range(cols+1)]
                for j in range(len(profile))]
        iron.grid(rows,colors)
        iron.grid([[p-face*.006 for p in row] for row in rows],'726550',flip=True)
        for j in (0,-1):
            iron.grid([rows[j],[p-face*.006 for p in rows[j]]],'a59782',flip=j==0)
        for k in (0,-1):
            iron.grid([[r[k],r[k]-face*.006] for r in rows],'b5a995',flip=k==0)
        for h in (-1,1):
            iron.rod(blade(-1,cols//2+h),blade(-1,0 if h<0 else cols),.008,'a39683',6)
        iron.rod(root+face*.013+axis*.006,root+face*.023-axis*.133,.012,'736857',7)
        tip=rows[0][cols//2]
    emit(ash,'gear',surface='wood',keep=True)
    emit(iron,'gear',surface='plate',keep=True)
    ctx.aim('tip_'+side,tip)
    ctx.notes['tool']=dict(side=side,kind='pick' if builder else 'spade',
                           grip=list(grip),workEnd=list(tip),axis=list(axis),space='Blender bind, metres')


def sallet(ctx):
    """Shallow steel helmet with rolled eaves, shallow crown ribs and liner band."""
    eye,ear=ctx.dims['eye'],ctx.dims['ear']
    base=V((0,(eye.y+ear.y+.078)*.5,eye.z+.025))
    bowl=Part(ctx,'Helmet. Flared engineer steel',HEAD,metal=.67,rough=.60)
    n=bowl.n(32,16)
    height=ctx.dims['crown']-base.z+.019
    # The rear lip rolls lower over the nape. The front sits clear of the brows.
    profile=[(.136,.157,-.013,1.,'2f2822'),(.141,.166,-.011,1.,'695e4d'),
             (.144,.169,-.007,1.,'bf9d66'),(.142,.168,-.003,1.,'7e705a'),
             (.137,.165,-.004,.93,'4f493e'),(.116,.143,.008,.74,'716653'),
             (.112,.138,.013,.69,'302f2b'),(.110,.136,.018,.64,'897a60'),
             (.108,.134,.026,.59,'635c50'),(.104,.126,.043,.47,'494840'),
             (.094,.114,.061,.33,'666158'),(.074,.091,height*.785,.16,'736c61'),
             (.048,.058,height*.914,.03,'6a6255'),(.017,.024,height,0.,'847d70')]
    if ctx.low:profile=[profile[i] for i in (0,2,5,7,9,11,13)]
    def pos(row,a):
        w,d,h,k,_=row
        rim=.046*(1-max(0.,cos(a))**2)+.019*max(0.,-cos(a))
        ease=.008 if ctx.low else .003
        return base+V(((w+ease)*sin(a),-(d+ease)*cos(a),h-k*rim))
    sample=angles(n)
    bowl.grid([[pos(q,a) for a in sample] for q in profile],
              [[tint(q[-1],.94+.05*sin(5*a)+.07*cos(9*a)) for a in sample] for q in profile],True)
    bowl.cap(list(range(len(bowl.verts)-n,len(bowl.verts))),False)
    emit(bowl,'gear',surface='plate',keep=True)
    flange=Part(ctx,'Helmet. Rolled ribs and rivets',HEAD,metal=.66,rough=.49)
    for a in (0,pi,pi*.5,-pi*.5):
        points=[q for q in profile if q[2]>.014]
        if not ctx.low:
            flange.grid([[pos(q,a+s)+unit(a)*(.004 if s==0 else .001)+Z*(q[2]*.033)
                          for s in (-.051,0,.051)] for q in points],
                        [['4d493e','908472','605948']]*len(points))
    for a in angles(6 if ctx.low else 10):
        row=min(profile,key=lambda q:abs(q[2]-.026))
        p=pos(row,a)+unit(a)*.0005
        flange.rod(p,p+unit(a)*.0056,.0057,'cc974e',flange.n(7,4))
    emit(flange,'trim',surface='plate')


def guards(ctx,legs,breeches):
    """Dished knee cups stand off the actual gathered trousers."""
    cloth=surface(breeches)
    for leg in legs:
        def seat(z,a,gap):
            c=leg.origin(z)[2]
            p=V((c[0],c[1],z))
            hit=cloth.ray_cast(p,unit(a),.143)[0]
            return hit+unit(a)*gap if hit else leg.at(z,a,gap+.028)
        strap=Part(ctx,'Knee. Hide strap.'+leg.side,leg.shin,rough=.63)
        cup=Part(ctx,'Knee. Forged shell.'+leg.side,leg.shin,metal=.62,rough=.61)
        yaw=.12*leg.sign
        for z in (.46,.538):
            angle=angles(strap.n(18,12))
            strap.grid([[seat(z+k,a,(.015 if ctx.low else .010)+.009*max(0.,-cos(a))) for a in angle] for k in (-.012,.012)],
                       ['432719','89502b'],True)
        sections=[(.432,.46,.014,'4a3a2d'),(.441,.72,.020,'ab8b65'),(.465,.91,.022,'51493d'),
                  (.499,.96,.034,'706b60'),(.536,.87,.026,'6b6457'),(.550,.66,.023,'bba276'),
                  (.554,.42,.018,'574834')]
        if ctx.low:sections=[sections[i] for i in (0,2,3,4,6)]
        samples=np.linspace(-1.,1.,cup.n(11,7))
        def shell(row,s):
            z,w,gap,col=row
            return seat(z,yaw+s*w,.015+gap*(.50-.39*s*s))
        cup.grid([[shell(row,s) for s in samples] for row in sections],
                 [[tint(row[3],.89+.10*cos(s*pi)) for s in samples] for row in sections])
        if not ctx.low:
            for i in (-1,1):
                for row in (sections[2],sections[-3]):
                    p=shell(row,i*.73)
                    cup.rod(p,p+unit(yaw+i*.56)*.005,.0056,'d4aa69',6)
        emit(strap,'trim',surface='hide',keep=True)
        emit(cup,'gear',surface='plate',keep=True)


def pack(ctx):
    """Stitched knapsack, wool bedding, and a reeved bundle of fibre rope."""
    bag=Part(ctx,'Pack. Weathered canvas',BACK,rough=.87)
    hardware=Part(ctx,'Pack. Leather lashings',BACK,rough=.67)
    root=V((0,.187,1.235))
    shape=[(-.80,-1),(.80,-1),(1,-.64),(1,.59),(.85,1),
           (.0,1.04),(-.85,1),(-1,.59),(-1,-.64)]
    rows=[(-.209,.149,.077,'63432b'),(-.192,.171,.092,'89643d'),
          (-.096,.181,.100,'9d7a4b'),(.044,.184,.101,'9f7a4a'),
          (.116,.173,.089,'795538'),(.146,.143,.083,'785233')]
    if ctx.low:rows=[rows[i] for i in (0,1,3,5)]
    bag.grid([[root+V((w*x*1.024,d*y+.006*(1-x*x)*max(0.,y),z)) for x,y in shape] for z,w,d,c in rows],
             [r[-1] for r in rows],True,True)
    for h in (-1,1):
        pocket(bag,root+V((h*.181,.010,-.051)),X*h,.057,.031,.073,'815936','ad8250')
    def flap(x,t):
        return root+V((x,.109-.026*(x/.181)**4-.040*t**5,.001+.124*t+.018*abs(x/.18)**3))
    sample=np.linspace(-.176,.176,bag.n(12,7))
    bag.grid([[flap(x,t) for x in sample] for t in (0,.048,.53,.91,1.)],
             ['523821','c09761','ac7e4d','9a734b','6e4b2b'],flip=True)
    wool=Part(ctx,'Pack. Blanket roll',BACK,rough=.79)
    roll=V((0,.191,1.415))
    profile=[(-.190,.068,.066,'694524'),(-.182,.078,.080,'c1965d'),(-.123,.080,.081,'b18555'),
             (-.100,.074,.074,'8f6c44'),(0,.082,.084,'c69d6a'),(.099,.074,.074,'906d46'),
             (.145,.080,.081,'ad804e'),(.184,.079,.080,'ba905d'),(.192,.068,.068,'765637')]
    if ctx.low:profile=[profile[i] for i in (0,1,4,7,8)]
    wool.lathe(roll,X,profile,wool.n(16,9))
    for h in (-1,1):
        if not ctx.low:
            # Spiral of the visible blanket seam on each end.
            edge=roll+X*(h*.194)
            def spiral(a,d):
                return edge+(Y*cos(a)+Z*sin(a))*(.007+.0046*a+d)
            wool.grid([[spiral(a,d) for d in (-.005,.005)] for a in np.linspace(0,tau*2,36)],
                      'bf9157',flip=h>0)
        c=roll+X*(h*.107)
        hardware.lathe(c,X,[(-.018,.082,.082,'5b361e'),(.018,.082,.082,'744324')],
                       hardware.n(15,9),cap=False)
        p=X*h*.109
        path=[V((0,.275,1.414)),V((0,.271,1.357)),V((0,.292,1.318)),
              V((0,.302,1.260)),V((0,.294,1.143)),V((0,.284,1.060)),
              V((0,.256,1.024)),V((0,.188,1.017))]
        hardware.ribbon([q+p for q in path],X*.017,.004,'6d4022','92582d')
        for z,depth in ((1.29,.307),(1.405,.283)):
            hardware.box(p+Y*depth+Z*z,X*.021,Y*.004,Z*.014,'c29550')
            hardware.box(p+Y*(depth+.003)+Z*z,X*.014,Y*.004,Z*.009,'563824')
    emit(bag,'gear',surface='woven')
    emit(wool,'gear',surface='woven')
    emit(hardware,'gear',surface='hide')
    rope=Part(ctx,'Pack. Hemp coil',BACK,rough=.85)
    turns=4 if not ctx.low else 3
    for i in range(turns):
        p=V((-.184-.009*i,.197+.008*i,1.258))
        sample=angles(rope.n(23,13))
        rows=[]
        colors=[]
        for a in sample+[tau]:
            pivot=p+V((.022*cos(a),(.090-.012*i)*sin(a),(.158-.012*i)*cos(a)))
            normal=V((.012,sin(a),cos(a))).normalized()
            ring=angles(rope.n(6,4))
            rows.append([pivot+(.0108+.0007*sin(a*12+b))*(X*cos(b)+normal*sin(b)) for b in ring])
            colors.append([tint('b98e53',1.+.16*sin(17*a+b)) for b in ring])
        rope.grid(rows,colors,True,flip=True)
    for z in (1.239,1.259):
        rope.rod(V((-.229,.279,z)),V((-.17,.300,z)),.009,'805333',5)
    emit(rope,'gear',surface='woven')
    sling=Part(ctx,'Leather. Engineer diagonal strap',BACK,rough=.66)
    bib=surface(*(o for o in ctx.items if o['r5_group'] in ('shirt','seams','belt')
                  or o.name.startswith(('Apron.','Leather. Apron'))))
    path=[]
    up=V((.76,0,-.65))
    for t in np.linspace(0,1,10):
        x=-.105+.223*t
        z=1.034+.367*t
        front=bib.ray_cast(V((x,-.35,z)),Y,.35)[0]
        if front:
            path.append(front-Y*.024)
    rows=[[p-up*.021,p+up*.021] for p in path]
    for y in (-.114,-.086,-.056,-.022,.011,.042,.065,.092):
        row=[]
        for x in (.109,.151):
            mark=bib.ray_cast(V((x,y,1.548)),-Z,.195)[0]
            row.append(V((x,y,mark.z+.006 if mark else 1.428)))
        rows.append(row)
    rows.append([V((x,.154,1.349)) for x in (.101,.144)])
    sling.grid(rows,[['a46937','733f21']]*len(rows))
    p=path[5]-Y*.007
    sling.box(p,up*.026,Y*.005,V((.65,0,.76))*.017,'bc914e')
    sling.box(p-Y*.004,up*.019,Y*.004,V((.65,0,.76))*.010,'59371c')
    emit(sling,'tailoring',surface='hide')


def build(ctx):
    builder=ctx.key=='builder'
    pat=Tailor(ctx)
    pat.cloth='e1bd87' if builder else 'caa478'
    pat.edge='efcf99'
    pat.dark='947046'
    pat.hide='64381e'
    pat.gold='b58953'
    fitted_shirt(ctx,pat,builder)
    draw_tunic(ctx,pat,builder)
    legs=[infantry.Leg(ctx,s,h) for s,h in SIDES]
    for leg in legs:
        gaiters(ctx,leg,builder)
    if not builder:
        breeches=legwear(ctx,pat,legs)
        gloves(ctx)
    anchor=apron(ctx,builder)
    belt_kit(ctx,anchor,builder)
    hand_tool(ctx,builder)
    if not builder:
        sallet(ctx)
        guards(ctx,legs,breeches)
        pack(ctx)

def seat_fingers(ctx):
    """Correct small handle incursions introduced by the reduced finger topology."""
    mesh=next(ob.data for ob in ctx.items if ob.name.startswith('Exposed extremities'))
    haft=next(ob.data for ob in ctx.items if ob.name.startswith('Tool. Ash handle'))
    socket='socket_R' if ctx.key=='builder' else 'socket_L'
    center=ctx.p(socket)
    axis=(ctx.tip(socket)-center).normalized()
    handle=BVHTree.FromPolygons([v.co for v in haft.vertices],[p.vertices[:] for p in haft.polygons])
    mesh.calc_loop_triangles()
    tri=[t.vertices[:] for t in mesh.loop_triangles]
    initial=[v.co.copy() for v in mesh.vertices]
    coords=[v.copy() for v in initial]
    for iteration in range(13):
        struck=BVHTree.FromPolygons(coords,tri,all_triangles=True).overlap(handle)
        if not iteration:before=len(struck)
        if not struck or iteration==12:break
        for i in {k for a,b in struck for k in tri[a]}:
            v=initial[i]-center
            if abs(v.dot(axis))>.098:continue
            radial=v-axis*v.dot(axis)
            # Only raise the contact pads within 4.2 mm of their fitted pose.
            if radial.length>.031:continue
            nudge=min(.0042,(coords[i]-initial[i]).length+.00035)
            coords[i]=initial[i]+radial.normalized()*nudge
    for v,point in zip(mesh.vertices,coords):v.co=point
    mesh.update()
    if struck and ctx.key=='builder' and ctx.low:
        # A broad field finger triangle can span the oval handle even when
        # each fingertip clears it. Plane only the central handhold to fit.
        original=[v.co.copy() for v in haft.vertices]
        palm=BVHTree.FromPolygons(coords,tri,all_triangles=True)
        for step in range(1,8):
            for p,v in zip(original,haft.vertices):
                local=p-center
                along=local.dot(axis)
                if -.130<along<.065:
                    v.co=p-(local-axis*along)*(.025*step)
            haft.update()
            handle=BVHTree.FromPolygons([v.co for v in haft.vertices],[p.vertices[:] for p in haft.polygons])
            struck=palm.overlap(handle)
            if not struck:break
    ctx.notes['workerGrip']={'before':before,'after':len(struck),
        'maxNudgeMm':round(1000*max((a-b).length for a,b in zip(coords,initial)),3)}
    print('CONTACT_PADS',ctx.key,ctx.notes['workerGrip'],flush=True)
