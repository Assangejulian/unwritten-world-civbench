"""R4 cloth blocks fitted to MPFB bodies with blended Rigify garment weights."""
import os
import sys
import json
from math import sin, cos, pi, tau, exp, sqrt, atan2
from pathlib import Path

import numpy as np
import bpy
from mathutils import Vector as V

PROJ=Path(__file__).resolve().parents[2]
ROOT=PROJ/'output/figures-r4'
R3=PROJ/'output/figures-r3'
target=ROOT/'studio'
sys.path.insert(0,str(PROJ/'art-source/figures-r3'))
import wardrobe as tailoring
from wardrobe import Piece,Trim,rgb,head,chest,hip,X,Y,Z,coat_weight
from wardrobe_bake import bake

hoods={
    'inquisitor':('37384e','262335','b3965c','343449'),
    'great_person':('e5c996','b09066','98683a','613a52'),
    'skirmisher':('656436','3f4723','a98a47','54572e')
}
roles=[*hoods,'journalist']
def smooth(t):
    v=max(0,min(1,t))
    return v*v*(3-2*v)

def cubic(row,t):
    n=len(row)-1
    i=min(n-1,max(0,int(n*t)))
    a,b,c,d=[row[max(0,min(n,j))] for j in (i-1,i,i+1,i+2)]
    r=t*n-i
    return b+.5*r*(c-a+r*(2*a-5*b+4*c-d+r*(3*(b-c)+d-a)))

def vecs(items):
    return [V(a) for a in items]

def tether(p):
    f=smooth((p.z-1.356)/.167)
    return {head:f,chest:1-f}

def garment_patch():
    # Replace the rigid crown, straight sides, rolled collar and hanging cape.
    hero=role=='great_person'
    hunt=role=='skirmisher'
    main,shadow,braid,shawl=map(rgb,hoods[role])
    dz=db['DEF-eye.L'].head_local.z/tailoring.K-1.623
    for name in ['Headwear','Wavy chestnut locks','Crown • undercoat']:
        if name in objs:
            objs[name].hide_render=True
            objs[name].hide_set(True)
    fac=Piece('Facings and embroidery')
    start=next(g[0] for g in fac.parts() if len(g)==2128)
    for group in fac.parts():
        p=fac.v[group].copy()
        if len(group)==468 or len(group)==198:
            f=tailoring.ease((p[:,2]-.736)/.24)
            fac.v[group,1]-=.015*f
        if len(group)==60 and p[:,2].min()>1.30:
            fac.remove[group]=True
    if start==0:
        fac.obj.hide_render=True
        fac.obj.hide_set(True)
    else:
        fac.remove[start:]=True
        fac.apply()
    eq=Piece('Belt and travelling equipment')
    cape=next(g[0] for g in eq.parts() if len(g)==1431)
    eq.remove[cape:]=True
    startmask=eq.v[:936,2]
    eq.v[:936,:2]*=(1+.062*tailoring.ease((1.052-startmask)/.035))[:,None]
    eq.apply()
    arm=Piece('Sleeves and trousers')
    for group in arm.parts():
        z=arm.v[group,2]
        if z.min()>1.22 and len(group) in (312,168):
            arm.remove[group]=True
        elif z.max()>1.36:
            p=arm.v[group].copy()
            side='L' if p[:,0].mean()>0 else 'R'
            a,b=[np.asarray(db['DEF-'+j+'.'+side].head_local)/tailoring.K for j in ['upper_arm','forearm']]
            axis=b-a
            d=a+np.clip(((p-a)@axis)/(axis@axis),0,1)[:,None]*axis
            depth=np.clip(((p-a)@axis)/(axis@axis),0,1)
            shoulder=tailoring.ease((.77-depth)/.39)
            scale=1-.42*shoulder
            arm.v[group]=d+(p-d)*scale[:,None]
            blend=tailoring.ease((.56-depth)/.15)
            arm.c[group,:3]=arm.c[group,:3]*(1-blend[:,None])+shawl*blend[:,None]*.84
    arm.apply()
    coat=Piece('Tailored coat')
    for group in coat.parts():
        z=coat.v[group,2]
        if len(group)==2376:
            coat.v[group,:2]*=(1-.2*tailoring.ease((1.011-z)/.058))[:,None]
        if len(group)==2880:
            x,y=coat.v[group,:2].copy().T
            a=np.arctan2(x,-y-.022)
            t=tailoring.ease((1.045-z)/.13)*tailoring.ease((z-.194)/.091)
            f=1-.032*tailoring.ease((z-.924)/.11)
            f+=t*(.023*np.cos(18*a+z*2)+.014*np.sin(35*a-z*2))*tailoring.ease((abs(a)-.41)/.17)
            coat.v[group,:2]*=f[:,None]
            coat.c[group,:3]*=(1+.082*t*np.cos(18*a+z*2))[:,None]
    coat.apply()
    # Sections across a continuous cut from one end of the opening to the
    # other. Each row spans the arch above the temples to a shoulder pleat.
    mouth=vecs([(0,-.192,1.771),(.046,-.19,1.755),(.080,-.185,1.726),(.096,-.179,1.681),
                (.105,-.165,1.628),(.104,-.132,1.568),(.103,-.128,1.515),(.082,-.161,1.467),(.037,-.216,1.398)])
    temple=vecs([(0,-.128,1.785),(.055,-.129,1.768),(.099,-.116,1.724),(.122,-.105,1.665),
                (.131,-.103,1.604),(.130,-.099,1.55),(.149,-.096,1.501),(.154,-.126,1.449),(.121,-.170,1.383)])
    mid=vecs([(0,-.033,1.784),(.065,-.035,1.767),(.11,-.025,1.723),(.127,-.025,1.656),
              (.136,-.03,1.58),(.143,-.025,1.522),(.168,-.024,1.478),(.183,-.032,1.447),(.215,-.070,1.366)])
    aft=vecs([(0,.053,1.751),(.061,.047,1.739),(.102,.044,1.687),(.115,.053,1.63),
              (.122,.074,1.569),(.129,.073,1.521),(.142,.093,1.465),(.178,.103,1.407),(.207,.109,1.318)])
    back=vecs([(0,.097,1.673),(.025,.099,1.648),(.046,.102,1.613),(.057,.112,1.571),
               (.082,.118,1.529),(.087,.143,1.486),(.100,.135,1.44),(.111,.172,1.356),(.115,.194,1.249)])
    spine=vecs([(0,.113,1.608),(0,.117,1.578),(0,.123,1.548),(0,.123,1.513),
                (0,.141,1.473),(0,.16,1.413),(0,.179,1.358),(0,.191,1.282),(0,.199,1.207)])
    sections=[mouth,temple,mid,aft,back,spine]
    def arch(u,t):
        s=2*u-1
        l=abs(s)
        p=cubic([cubic(row,l) for row in sections],t)
        side=1 if s>=0 else -1
        p.x*=side
        p.z+=dz*smooth((p.z-1.39)/.18)
        p.y+=(-.009 if hunt else .002)
        if role=='inquisitor':
            p.z-=.009*smooth(1-l*2)*smooth(1-t*2)
            p.x*=.99
        start=smooth(l*4)
        sag=smooth((l-.31)/.66)
        corrugation=.006*sin(t*27+s*3+.8*sin(l*5))+.0033*cos(44*t-s*4)
        ridge=.009*sin(32*l+t*7+sin(t*9)*1.25)+.006*sin(16*l+6*t)
        p.x+=side*start*(1-smooth((t-.69)/.31))*(corrugation*(.48+.65*sag)+sag*ridge)
        p.y+=smooth((t-.5)/.5)*(.012*sin(l*34+abs(s)*1.35)*sag+.006*cos(l*16+1))
        p.z+=.0035*cos(29*t+l*6+s*4)+.013*sag*sin(12*t+3*s)
        p.x+=.005*cos(6*t)*smooth(1-l)
        p.z-=.013*sag*sin(12*t+3*s)*smooth((t-.84)/.16)
        p.z-=.0035*cos(29*t+l*6+s*4)*smooth((t-.84)/.16)
        # A slightly turned edge and two shadowed gathers break the profile.
        p.y-=.005*smooth((.056-t)/.056)
        p.z+=.007*exp(-((t-.035)/.047)**2)*(1-l)
        if hero:
            p.y-=.006*smooth(1-t)
            inset=smooth((l-.696)/.265)
            p.y*=1-.276*inset
            p.x*=1-.188*inset
            p.z+=.012*inset
        return p
    def dye(u,t):
        s=abs(u*2-1)
        ridge=(.5+.5*cos(t*27+(u*2-1)*3+.8*sin(s*5)))
        k=.12+.13*ridge+.17*smooth((s-.64)/.31)
        return (main*(1-k)+shadow*k)*(1+.041*sin(78*t+23*s)+.026*cos(139*t-65*u))
    trim.grid(74,56,arch,dye,tether,False,True)
    # Weld both sides of the center-back seam on the common arch grid.
    seam={57*(74-i)+56:57*i+56 for i in range(37)}
    keep=[i for i in range(len(trim.pos)) if i not in seam]
    idx={i:j for j,i in enumerate(keep)}
    trim.faces=[tuple(idx[seam.get(v,v)] for v in f) for f in trim.faces]
    for attr in ('pos','col','weights'):
        original=getattr(trim,attr)
        setattr(trim,attr,[original[v] for v in keep])
    def fold(u,t):
        p=arch(u,t*.1)
        s=2*u-1
        p.z-=.010*(1-abs(s))
        p.x-=.008*s
        return p
    trim.grid(66,6,fold,lambda u,t:shadow*.55,tether,False)
    for t,r,col in [(0,.0068,main*.91),(.017,.0027,braid*.81),(.036,.0016,braid*.86)]:
        trim.cord([arch(j/108,t)-.0014*Y for j in range(109)],r,lambda u,v:col*(.9+.1*cos(144*u)),tether,7)

    # The shoulder cape hangs in uneven, nested folds. Its inside edge rides
    # with the neck, the hem follows the upper arm only near the deltoid.
    def mantle(u,t):
        a=t*tau
        x=sin(a);c=cos(a)
        f=(.5+.5*c)
        fold=sin(19*u+abs(x)*2.7+sin(6*a)*.24+2*c)
        r=(.132+.206*u+.022*sin(2.9*u)+.011*fold+.011*u*u*cos(12*a+u*3))
        y=.124+u*.092+.021*sin(3*u)+.009*fold+.018*abs(x)**4
        z=1.514-.234*u+.066*sin(3.1*u)
        z-=abs(c)**3*(.079+.045*u+.053*u*max(-c,0))
        z+=.016*sin(a*3+u*2)*u+.008*fold
        z+=.011*cos(a*8)*u*u+.018*abs(x)**6*(1-u)
        if hero:z-=.034*u**2
        if hunt:z+=.028*u
        return V((x*r,-.026-c*y,z))
    def capeweight(p):
        v=smooth((abs(p.x)-.12)/.154)*.835*smooth((1.526-p.z)/.17)
        side='L' if p.x>0 else 'R'
        return {chest:1-v,'DEF-upper_arm.'+side:v}
    def fabric(u,t):
        d=.5+.5*cos(tau*t*11-2*u)
        return shawl*(.84+.10*d+.07*cos(19*u+abs(sin(t*tau))*2.7+2*cos(t*tau))+.031*cos(159*t+9*u))
    trim.grid(27,104,mantle,fabric,capeweight)
    for s,col,w in [(1,shawl*.65,.0068),(.972,braid,.0035),(.923,braid*.88,.0016)]:
        trim.cord([mantle(s,i/140) for i in range(141)],w,lambda u,v:col,capeweight,6)
    # A woven throat fold bridges the ends of the hood while framing the chin.
    def throat(u,t):
        x=(t*2-1)
        return V((x*.135,-.138-.091*(1-x*x)+.009*sin(u*11+x*3),1.362+.108*u+.047*x*x+.012*sin(5*x+u*4)))
    trim.grid(13,38,throat,lambda u,t:(shawl if hero else main)*(.7+.18*cos(u*11+4*t)),chest,False)
    trim.cord([throat(1,i/52) for i in range(53)],.004,lambda u,v:shawl if hero else main,chest)
    if not hunt:
        for j in [-1,1]:
            trim.oval((.026*j,-.241,1.345),(.016,.007,.016),'b89452',chest)
        trim.cord([(.026*(2*i/14-1),-.245,1.345-.009*sin(pi*i/14)) for i in range(15)],.003,'a07b40',chest)

def press_fit():
    # Fit an adult MPFB form inside the existing action rig. Preserve the
    # imported wrist, face and finger registrations used by the props.
    sample=ROOT/'fitting'
    fit=np.load(sample/'fit.npy')
    ref=json.loads((sample/'bones.json').read_text())
    fit/=ref['DEF-upper_arm.L'][2]/1.387
    form=Piece('MPFB.Body')
    assert len(fit)==len(form.v) and np.percentile(np.linalg.norm(fit-form.v,axis=1),98)<.03
    x,y,z=form.v.copy().T
    mask=tailoring.ease((1.53-z)/.123)*tailoring.ease((.436-abs(x))/.12)
    form.v+=(fit-form.v)*mask[:,None]*.92
    form.apply()
    for n in ('Tailored coat','Atelier details'):
        objs[n].hide_render=True
        objs[n].hide_set(True)

    # Draft the jacket and skirt against the reference at the shoulder,
    # natural waist, high hip, seat and knee. Use the same cross sections
    # to place the seams, lapels, belt and buttons above the fabric.
    coat=rgb('aa815b')
    fold=rgb('795235')
    collar=rgb('bc9468')
    leather=rgb('64402b')
    rows=[(.527,.258,.200,-.025),(.56,.252,.196,-.025),(.657,.231,.186,-.027),
          (.81,.216,.17,-.029),(.897,.207,.158,-.028),(.945,.196,.154,-.03),
          (1.008,.159,.135,-.047),(1.045,.146,.127,-.045),(1.09,.15,.118,-.044),
          (1.18,.164,.117,-.042),(1.265,.189,.132,-.04),(1.32,.19,.139,-.036),
          (1.37,.196,.125,-.025),(1.401,.203,.114,-.018),(1.43,.186,.094,-.02),
          (1.45,.142,.082,-.020),(1.468,.085,.070,-.022)]
    def dims(z):
        j=1
        while j<len(rows)-1 and rows[j][0]<z:j+=1
        f=(z-rows[j-1][0])/(rows[j][0]-rows[j-1][0])
        return [rows[j-1][m]*(1-f)+rows[j][m]*f for m in [1,2,3]]
    def shell(z,a,d=0):
        w,h,c=dims(z)
        r=smooth((1.046-z)/.477)
        f=cos(a);q=sin(a)
        p=r*(.0055*cos(12*a+.48*sin(z*7))+.0023*cos(21*a+z*2))+.0017*sin(19*a+17*z)
        p+=.003*exp(-((z-1.106-.022*sin(4*a))/.026)**2)
        p+=.003*exp(-((z-.969-.019*sin(2*a))/.018)**2)
        p+=d
        return V(((w+p)*q,c-(h+p)*f,z+.004*r*r*sin(5*a)))
    def twill(u,t):
        return coat*(.986+.053*cos(13*t*tau+u*2)+.021*cos(21*t*tau+u*22)+.017*sin(155*tau*t+17*u))
    def hem(p):
        if p.z>.978:return coat_weight(p)
        x=p.x; k=smooth((.977-p.z)/.418)
        frac=smooth((x+.12)/.24)
        a=k*(.58+.31*min(1,abs(x)/.223))
        return {hip:1-a,'DEF-thigh.L':a*frac,'DEF-thigh.R':a*(1-frac)}
    def opening(z):return .122*smooth((.837-z)/.309)
    def skirt(u,t,d=0):
        z=.53+u*.49
        a=t*tau+.142+(1-2*t)*opening(z)
        return shell(z,a,d)
    trim.grid(37,92,skirt,twill,hem,False)
    trim.grid(4,92,lambda u,t:skirt(.022*u,t,.0015),lambda u,t:coat*.87,hem,False)
    trim.grid(3,92,lambda u,t:skirt(0,t,-.008*u),lambda u,t:fold,hem,False)
    for t in (0,1):
        trim.cord([skirt(i/40,t,.0013) for i in range(41)],.0026,'775537',hem,7)
    def under(u,t):
        a=t*tau
        h=.444+u*.235
        r=.241-.058*u+.004*sin(27*a+u)
        return V((r*sin(a),-.028-(r*.788+.004*sin(26*a))*cos(a),h+.0029*cos(a*7)))
    trim.grid(26,92,under,lambda u,t:rgb('624733')*(.95+.105*sin(27*t*tau)),hem)
    trim.cord([under(.025,i/106) for i in range(107)],.003,'765942',hem,7)
    trim.grid(48,92,lambda u,t:shell(.995+.473*u,tau*t),twill,coat_weight)
    for a in [-1.36,1.36,-2.36,2.36,pi]:
        trim.cord([shell(.535+i*.88/54,a,.0015) for i in range(55)],.0016,'8c694b',hem,5)
    # Folded collar, ivory blouse and overlapping double-breasted front.
    def lapel(p,index):
        x,z,d=p
        w,h,c=dims(z)
        q=min(.99,abs(x)/w)
        return V((x*index,c-h*sqrt(1-q*q)-d,z))
    def panel(lines,col,sign,edge=None,base=.08):
        a=[lapel(l,sign) for l,r in lines]
        b=[lapel(r,sign) for l,r in lines]
        def patch(u,t):
            v=cubic(a,u).lerp(cubic(b,u),t)
            v.y-=base*t*(1-t)
            return v
        trim.grid(24,9,patch,lambda u,t:col*(.95+.063*sin(t*pi)+.023*cos(u*17)),coat_weight,False,sign<0)
        if edge is not None:
            for side in [0,1]:
                trim.cord([patch(i/40,side) for i in range(41)],.0025,lambda u,t:edge,coat_weight,6)
            trim.cord([patch(1,i/10) for i in range(11)],.003,lambda u,t:edge,coat_weight)
    panel([((-.001,1.262,.010),(.001,1.262,.010)),((-.046,1.372,.018),(.046,1.372,.018)),
           ((-.057,1.433,.017),(.057,1.433,.017)),((-.043,1.459,.006),(.043,1.459,.006))],rgb('eee0c5'),1,None,.002)
    for sign in (-1,1):
        panel([((.00,1.192,.016),(.014,1.199,.015)),((.024,1.27,.023),(.089,1.293,.032)),
               ((.041,1.371,.026),(.145,1.354,.022)),((.06,1.438,.016),(.108,1.386,.02))],
              collar,sign,rgb('926842'),.049)
        panel([((.049,1.368,.038),(.14,1.394,.024)),((.059,1.428,.018),(.112,1.435,.014)),
               ((.049,1.467,.009),(.089,1.451,.009))],collar*1.07,sign,fold*.99,.04)
        # Inset welt pockets on the outer hip.
        def welts(u,t):return shell(.792+.121*t+.016*u,sign*(.91+.32*t),.007+.002*u)
        trim.grid(3,16,welts,lambda u,t:coat*.83,hem,False)
        trim.cord([welts(0,i/22) for i in range(23)],.0035,'755134',hem,6)
        for z in (1.275,1.137,.926,.818):
            a=sign*(.393 if z>1 else .337)
            c=shell(z,a,.008)
            w=coat_weight if z>1 else hem
            trim.oval(c,(.015,.006,.015),'513526',w,12)
            trim.oval(c-Y*.0052,(.0105,.002,.0105),'69442a',w,10)
            for q in [-1,1]:
                trim.oval(c-Y*.008+q*X*.0038,(.0016,.0016,.0016),'36271c',w,6)
    for sign in [-1,1]:
        # Give the coat a rolled collar and short shoulder straps.
        def collarleaf(u,t):
            a=sign*(.09+t*1.73)
            return V(((.078+u*.02)*sin(a),-.022-(.08+u*.032)*cos(a),1.483-.032*u-.037*max(0,cos(a))**6))
        trim.grid(12,28,collarleaf,lambda u,t:collar*(1-.22*u+.018*cos(t*18)),coat_weight,False,sign>0)
        trim.cord([collarleaf(1,i/33) for i in range(34)],.0025,'845632',coat_weight)
        trim.oval((.177*sign,-.054,1.451),(.011,.011,.005),'5a3925',chest)
    # Overlap, back vent and shoulder yoke.
    trim.cord([shell(1.014+.222*i/32,-.11+.16*i/32,.0034) for i in range(33)],.0025,'8a6644',coat_weight,6)
    def rain(u,t):
        a=pi+(t-.5)*3.2
        z=1.269+.168*u+.03*cos(a*2.0)*u
        return shell(z,a,.014-.009*u)
    trim.grid(14,50,rain,lambda u,t:coat*(1.01+.03*cos(t*29)),coat_weight,False)
    trim.cord([rain(0,i/61) for i in range(62)],.003,'785237',coat_weight)
    # Repurpose the old bag and strap, fitting leather to the new waist.
    eq=Piece('Belt and travelling equipment')
    for part in eq.parts():
        p=eq.v[part].copy()
        if part[0]<1745:
            eq.remove[part]=True
        else:
            p=(p-np.array([-.198,-.132,.915]))*[1.09,1.05,1.18]+np.array([-.217,-.128,.774])
            eq.v[part]=p
            if len(part)==32:eq.dye(part,'744c30' if part[0]!=1777 else '8e603f',.90)
    eq.apply()
    def belt(u,t):return shell(1.007+.055*u,t*tau,.01)
    trim.grid(8,72,belt,lambda u,t:leather*(1.25+.12*cos(2*tau*t)),coat_weight)
    for s in [.073,.927]:
        trim.cord([belt(s,i/80) for i in range(81)],.0024,'ae8258',coat_weight,6)
    def buckle(x,z):return V((x,-.194,z))
    trim.cord([buckle(x,z) for x,z in [(-.04,1.01),(.04,1.01),(.04,1.058),(-.04,1.058),(-.04,1.01)]],.005,'af8250',coat_weight,8)
    trim.cord([(.04,-.195,1.034),(-.013,-.199,1.034)],.004,'d4aa6e',coat_weight)
    for path in [
        [(-.185,-.144,.831),(-.144,-.146,.929),(-.096,-.157,1.058),(-.026,-.174,1.19),(.063,-.201,1.302),(.111,-.148,1.395),(.143,-.079,1.441),(.15,-.02,1.456)],
        [(-.223,-.106,.837),(-.219,-.024,.882),(-.177,.033,.961),(-.102,.059,1.051),(-.032,.078,1.146),(.065,.103,1.291),(.124,.076,1.37),(.144,.04,1.437),(.15,-.02,1.456)]]:
        isfront=path[2][1]<0
        q=vecs(path)
        def sling(u,t):
            pos=cubic(q,u)
            n=V((.78,0,-.62)).lerp(X,smooth((u-.6)/.28)).normalized()
            return pos+n*((t-.5)*.034)
        trim.grid(56,5,sling,lambda u,t:leather*1.09,hem,False,not isfront)
        for side in [0,1]:
            trim.cord([sling(i/58,side) for i in range(59)],.0022,'996946',hem,6)
    legs=Piece('Sleeves and trousers')
    for g in legs.parts():
        p=legs.v[g].copy()
        x,y,z=p.T
        side='L' if x.mean()>0 else 'R'
        if z.min()>1:
            # Preserve the forearm silhouette and taper the oversized cuffs.
            a,b,c=[np.asarray(db['DEF-'+joint+'.'+side].head_local)/tailoring.K for joint in ['upper_arm','forearm','hand']]
            def closest(a,b):
                v=b-a
                return a+np.clip(((p-a)@v)/(v@v),0,1)[:,None]*v
            d,e=closest(a,b),closest(b,c)
            d=np.where((np.linalg.norm(d-p,axis=1)<np.linalg.norm(e-p,axis=1))[:,None],d,e)
            r=.925+.05*tailoring.ease((z-1.25)/.172)
            if len(g)==168:r+=.036
            legs.v[g]=d+(p-d)*r[:,None]
            legs.dye(g,'866142' if len(g)==168 else 'ad855f',.98,.54)
        else:legs.remove[g]=True
    legs.apply()
    for sign,side in [(-1,'R'),(1,'L')]:
        # Sculpt calf, ankle, instep and tapered pump in continuous sections.
        def bind(p):
            fac=smooth((p.z-.45)/.094)
            sh='DEF-shin.'+side
            q=smooth((.28-p.z)/.08)
            return {sh:(1-fac)*(1-q),sh+'.001':q,'DEF-thigh.'+side:fac}
        def calf(u,t):
            z=.055+u*.696
            c=cubic(vecs([(.186,-.027,.033),(.183,-.022,.032),(.177,-.020,.034),(.174,-.013,.042),
                          (.17,-.012,.054),(.166,-.014,.059),(.162,-.025,.057),(.155,-.047,.051),
                          (.152,-.054,.053),(.145,-.054,.060),(.140,-.050,.072),(.128,-.044,.080),(.123,-.036,.084)]),u)
            a=t*tau
            return V((sign*c.x+c.z*.876*sin(a),c.y-c.z*(1.013+.04*cos(a))*cos(a),z))
        trim.grid(44,32,calf,lambda u,t:rgb('bb8f6b')*(.91+.05*cos(t*tau)+.03*u),bind)
        foot='DEF-foot.'+side
        xa=sign*.186
        def shoe(u,t):
            y,r,z=cubic(vecs([(-.213,.003,.007),(-.206,.032,.018),(-.182,.042,.025),(-.14,.044,.031),(-.105,.040,.037),
                           (-.072,.037,.038),(-.042,.035,.037),(-.006,.036,.036),(.021,.031,.034),(.035,.004,.014)]),u)
            h=.003+.037*smooth((y+.144)/.125)
            return V((xa+sign*.007*smooth((-y-.097)/.087)+r*cos(t*tau),y,h+z*(1+sin(t*tau))))
        trim.grid(38,28,shoe,'563826',foot,True,True)
        trim.oval((xa+sign*.004,-.155,.003),(.044,.059,.009),'30201b',foot,16)
        def heel(u,t):return V((xa+(.016+.012*u*u)*cos(t*tau),.006+(.016+.013*u*u)*sin(t*tau),-.012+.072*u))
        trim.grid(9,18,heel,'39261c',foot)
        # Exposed instep blends into the ankle above the shoe.
        trim.oval((xa,-.054,.080),(.031,.060,.028),'b58a67',foot,20)
    book=Piece('Held book R')
    c=np.array([-.448,-.252,1.086])
    book.v=c+(book.v-c)*.825
    for g in book.parts():
        if g[0]>95:book.remove[g]=True
        elif g[0]>0:book.dye(g,'815032',.83)
        else:book.dye(g,'f5dfb0',.9)
    book.dye(np.arange(32,96),'79452c',.75)
    book.apply()
    mic=Piece('Held mic L')
    m=mic.v[60:].mean(axis=0)
    mic.v[60:]=m+(mic.v[60:]-m)*1.233
    mic.dye(np.arange(60,240),'3f3831',.76)
    mic.apply()

def build(key):
    global db,objs,trim,role
    role=key
    src=R3/'wardrobe'/'blend'/(key+'.blend')
    if not src.is_file():src=R3/'blend'/(key+'.blend')
    bpy.ops.wm.open_mainfile(filepath=str(src),load_ui=False,use_scripts=False)
    scene=bpy.context.scene
    objs=tailoring.objects=scene.objects
    rig=tailoring.rig=objs['Rig']
    db=tailoring.db=rig.data.bones
    K=tailoring.K=db['DEF-upper_arm.L'].head_local.z/1.387
    rig.data.pose_position='REST'
    scene.frame_set(1)
    trim=tailoring.trim=Trim()
    if role in hoods:garment_patch()
    if role=='journalist':press_fit()
    trim.finish()
    rig.data.pose_position='POSE'
    scene.frame_set(1)
    scene['costume_pass']='R4'
    bpy.context.preferences.filepaths.save_version=0
    (target/'blend').mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(target/'blend'/(role+'.blend')),compress=True)
    for tier in ['gallery','field']:
        bake(PROJ/'output/work-r2-review-20261217',target,key,tier,10/(1.75*K))

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for key in args or roles:build(key)
