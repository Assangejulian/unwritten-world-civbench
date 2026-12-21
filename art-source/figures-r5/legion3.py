"""Articulated armour, fitted shields and serviceable grips for the third company.

Modelled in the posed MPFB frame. All dimensions, including cloth allowances,
are in metres. Weapons sit on the corresponding hand socket in the bind pose.
"""
from math import atan2, cos, exp, pi, sin, sqrt, tau

import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

from workshop import X, Y, Z, BACK, HEAD, PELVIS, SIDES, norm, smooth, rgb
from uniform import Tailor, Patch, trunk_bind
from gear import Part, R, L, angles, tint
from service import emit, pocket
from trades import unit, surface
import infantry
import hidework

MAN, PRAET, WU, HERO, SPEAR, MAIL, PIKE, SHOT, SKIRM, IRAN = (
    'manatarms','praetorian_guard','wuju_guard','warrior','spearman',
    'swordsman','pikeman','pikeandshot','skirmisher','persian_immortal')
BARE=(PRAET,HERO,SPEAR)
NO_SHIELD=(PIKE,SHOT)
BLADES=(MAN,PRAET,WU,HERO,MAIL)
GOLD='dda850'
RIM='d4bd88'
LEATHER='703e20'
BRONZE='bc8841'
DARK='3d2b21'
STEEL='88827b'
SILVER='c9c4b9'
WINE='792027'
INDIGO='24273b'
LINEN='e4c692'
CHAIN='legion0'
MESH='legion1'
LACQUER='legion2'
SCALE='legion3'
QUILT='legion4'
SILK='legion5'
WICKER='legion6'
BOARD='legion7'


def guide(key):
    if key in BLADES:
        r=(-.338,-.139,.843)
        # A dropped sword with a slight forward cant. The longer tang keeps
        # the little finger off the pommel.
        a=V((-.073,-.550,-.832))
    else:
        r=(-.345,-.275,1.135 if key!=SHOT else 1.160)
        a=V((-.036,.052,1.))
    if key in NO_SHIELD:
        return r,(.312,-.087,.833),a,V((0,-1,.12)),'L'
    return r,(.321,-.252,1.006),a,V((.074,.034,1.)),''


def pole(key,side):
    if (side=='R' and key in BLADES) or (side=='L' and key in NO_SHIELD):
        return V((-.53 if side=='R' else .58,.78,-.74))
    return V((-.84 if side=='R' else .76,.36,-1.18))


def finish(ob,kind=None,keep=False):
    if kind:ob['r51_surface']=kind
    if keep:ob['r51_keep']=True
    return ob


def band(p,center,d,n,span,r,col):
    p.lathe(center,d,[(-span,r,r,col),(span,r,r,col)],n,cap=False)


def shrink(profile,low,idx):
    return [profile[i] for i in idx] if low else profile


class Soldier:
    # Base garment, hem accent, limb material, shoulder accent, hem height.
    designs={
        MAN:('8f3525','b59153','50483f','863225',.575),
        PRAET:('681d53','d5974e','63224f','d4974b',.626),
        WU:('23293e','b6884b','252841','322826',.366),
        HERO:('b37b37','d9a052','613822','7f4c26',.646),
        SPEAR:('c1a071','852b20','ab815a','6e4120',.633),
        MAIL:('862c21','bc7043','742a1d','675c50',.587),
        PIKE:('722622','a6472e','722a20','86382a',.690),
        SHOT:('be813b','875027','b98545','cb9a55',.715),
        SKIRM:('d3ab75','875328','c89b62','526031',.687),
        IRAN:('92201d','ca8840','ad3027','ba8932',.545)}

    def __init__(self,c):
        self.c=c
        self.key=k=c.key
        self.low=c.low
        self.t=Tailor(c)
        self.n=24 if c.low else 52
        self.main,self.trim,self.sleeve,self.accent,self.hem=self.designs[k]
        self.sandal=k in BARE
        self.metal=k in (MAN,PIKE)
        self.legs=[infantry.Leg(c,s,h) for s,h in SIDES]
        # Horizontal cuts through the breast, the waist and the seat.
        self.rings=np.asarray([(.35,.220,.160,-.024),(.56,.219,.150,-.024),
              (.686,.213,.145,-.024),(.820,.203,.142,-.020),(.91,.194,.136,-.023),
              (1.006,.189,.130,-.030),(1.06,.188,.130,-.036),(1.146,.189,.141,-.037),
              (1.226,.204,.155,-.038),(1.310,.218,.157,-.036),(1.369,.222,.144,-.033),
              (1.415,.206,.118,-.020),(1.450,.153,.096,-.026),(1.477,.082,.085,-.037)])

    def n2(self,hi,low):
        return low if self.low else hi

    def skin(self):
        t=self.t
        x,y,z=t.fit.T
        bare=t.hand.copy()
        if self.sandal:
            bare|=(~t.arm)&(z<.745)
            bare|=t.arm
            if self.key in (HERO,SPEAR):
                bare|=(abs(x)>.150)&(z>1.24)&(z<1.481)
        else:
            # Keep the wrist beneath the glove or sleeve facing.
            for side,h in SIDES:
                a=self.c.p('DEF-forearm.'+side)
                b=self.c.p('DEF-hand.'+side)
                bare|=(t.arm&(h*x>0)&(((t.xyz-np.asarray(b))@np.asarray(norm(b-a)))>-.084)
                       &np.char.startswith(t.major,'DEF-forearm.'))
        face=(z>1.414)&((abs(x)<.110)|(z>1.495))&~t.arm
        t.skin(exposed=bare,head_mask=face)
        skin=infantry.piece(self.c,'Exposed extremities')
        gloves=self.key in (MAN,PIKE,MAIL)
        if gloves:
            skin.name='Leather gloves and wrists'
            skin['r51_surface']='glove'
        colors=skin.data.color_attributes['Pigment'].data
        for v in skin.data.vertices:
            p=v.co
            side='L' if p.x>0 else 'R'
            if self.key==HERO and abs(p.x)>.174 and p.z>1.07:
                shoulder=self.c.p('DEF-upper_arm.'+side)
                arm=self.c.p('DEF-forearm.'+side)-shoulder
                u=(p-shoulder).dot(arm)/arm.length_squared
                delta=p-shoulder-arm*u
                if -.09<u<.94 and .026<delta.length<.106:
                    swell=.008*exp(-((u-.44)/.29)**2)+.004*exp(-((u-.12)/.16)**2)
                    p+=norm(delta)*swell
            if self.sandal and self.low and self.hem-.050<p.z<.785:
                # The folded lining covers the upper thigh, including the
                # coarser silhouette left by the field hand-and-limb budget.
                t=smooth(p.z,self.hem-.045,self.hem)
                p.x*=1-.124*t
                p.y=(p.y+.025)*(1-.108*t)-.025
            if gloves:colors[v.index].color=(*rgb('64391f')*(.98+.10*cos(p.z*85)),1.)
            if side=='L' and self.key in NO_SHIELD:continue
            g,f=self.c.handles[side]
            q=p-g
            h=q.dot(f)
            if abs(h)>.087:continue
            out=q-f*h
            r=out.length
            if not .0001<r<.055:continue
            # Cylindrical clearance inside the palm with falloff over the knuckles.
            contact=.021 if self.low else .0163
            target=(r**3+contact**3)**(1/3)
            p+=norm(out)*((target-r)*(1.-smooth(r,.033,.055))*(1.-smooth(abs(h),.063,.087)))
        skin.data.update()
        self.hand=surface(skin)

    def at(self,z,a,d=0.,fold=0.):
        w,deep,y=[float(np.interp(z,self.rings[:,0],col)) for col in self.rings.T[1:]]
        f=fold*(.0045*cos(a*16+.52*z)+.0023*sin(a*9-.5*z))
        exponent=1.-.19*(1.-smooth(z,.69,.94))
        s,b=sin(a),cos(a)
        return V(((w+d+f)*np.sign(s)*abs(s)**exponent,
                  y-(deep+d+f)*np.sign(b)*abs(b)**exponent,z))

    def front(self,z,x,d=.006):
        a=float(np.arcsin(np.clip(x/max(.05,self.at(z,pi*.5).x),-.98,.98)))
        return self.at(z,a,d)

    def bind(self,p):
        if p.z>1.008:return trunk_bind(p)
        x,y=p.x,p.y+.021
        t=smooth(1.024-p.z,0,.238)
        prefix='tasset_' if 'tasset_front' in self.c.choice else ('robe_' if 'robe_front' in self.c.choice else '')
        if prefix:
            amount=abs(x)**3/(abs(x)**3+abs(y)**3+1e-9)
            return {PELVIS:1-t,prefix+('left' if x>0 else 'right'):t*amount,
                    prefix+('front' if y<0 else 'back'):t*(1-amount)}
        f=smooth(x,-.12,.12)
        return {PELVIS:1.-.56*t,'DEF-thigh.L':.56*t*f,'DEF-thigh.R':.56*t*(1.-f)}

    def hem_panel(self,z0,z1,col,material='woven',offset=0.,fold=1.,name='Tunic',accent=None):
        p=Patch(self.c)
        zlist=[z0,z0+.014,z0+.031,z0+.046]+[float(z) for z in self.rings[:,0] if z0+.062<z<z1-.02]+[z1]
        if self.low:zlist=zlist[:2]+zlist[4:]
        def position(u,t):
            a=t*tau
            z=zlist[round(u*(len(zlist)-1))]
            v=self.at(z,a,offset,fold*(1-.64*u))
            v.z+=.005*cos(a*5+.62)*(1-u)**3
            return v
        def shade(u,t):
            base=accent if accent and u<=1/(len(zlist)-1) else col
            return rgb(base)*(.91+.15*fold*cos(t*tau*16+.45)+.045*sin(t*tau*6))
        n=self.n2(64,24)
        p.grid(len(zlist)-1,n,position,shade,self.bind,True)
        p.grid(1,n,lambda u,t:position(0,t)-unit(t*tau)*(.008*(1-u)),tint(col,.65),self.bind,True)
        return finish(p.flush(name,'skirt',rough=.74),material,True)

    def skirt(self):
        k=self.key
        self.hem_panel(self.hem,1.044,self.main,SILK if k==IRAN else 'woven',fold=.75,
                       name='Quilted undercoat and lower welt',accent=self.trim)
        if k==MAIL:
            self.hem_panel(.686,1.048,'77736b',CHAIN,.013,.48,'Mail hauberk lower rows','423f39')
        if k in (MAN,WU,PRAET,HERO,PIKE):
            n={MAN:8,WU:8,PRAET:18,HERO:14,PIKE:12}[k]
            bottom={MAN:.662,WU:.592,PRAET:.788,HERO:.736,PIKE:.705}[k]
            leather={MAN:'993b2c',WU:'493229',PRAET:'a97339',HERO:'a06a34',PIKE:'882e25'}[k]
            trim={MAN:'c79850',WU:'a97234',PRAET:'daab59',HERO:'dbad64',PIKE:'642620'}[k]
            p=Patch(self.c)
            rivets=Patch(self.c)
            width=self.n2(7,3) if n<=12 else self.n2(4,2)
            for j in range(n):
                a0=(j+(.5 if k in (WU,MAN,PIKE) else 0))*tau/n
                def flap(u,t,off=0.):
                    a=a0+tau/n*(t-.5)*(.925+.058*u)
                    z=bottom+(1.026-bottom)*u+.016*abs(t*2-1)**5*(1-u)**4
                    return self.at(z,a,.014+.003*cos(a*4)+off,.25)
                def shade(u,t):
                    root=trim if u==0 or t in (0,1) else leather
                    return rgb(root)*(.9+.1*cos(t*tau)+.04*(-1)**j)
                p.grid(self.n2(4,2),width,flap,shade,self.bind)
                if not self.low:
                    for t0 in (0.,1.):
                        p.grid(2,1,lambda u,t:flap(u,t0,-.008*t),tint(leather,.59),self.bind,flip=t0==0)
                    if k!=PIKE:
                        p.grid(1,width,lambda u,t:flap(.065+.018*u,t,.003),
                               trim,self.bind)
                        rivets.badge(flap(.14,.5,.005),.0065,GOLD,self.bind,unit(a0),6)
            mat=LACQUER if k==WU else ('hide' if k in (HERO,PRAET) else 'woven')
            finish(p.flush('Articulated split panels','tasset',rough=.61),mat,True)
            if rivets.f:rivets.flush('Panel studs','trim',metal=.55)

    def torso(self):
        c,k=self.c,self.key
        base,mat={
          MAN:('968d82','plate'),PIKE:('958e81','plate'),PRAET:('606979',SCALE),
          WU:('49332b',LACQUER),HERO:('794226','hide'),SPEAR:('c4a573',QUILT),
          MAIL:('76726c',CHAIN),SKIRM:('c7a16b','woven'),IRAN:('c38832',SCALE),
          SHOT:('bf843d','woven')}[k]
        p=Patch(c)
        def shape(u,t,d=0.):
            a=t*tau
            z=1.008+.461*u
            relief=.004*(abs(cos(a))**6)*sin(u*pi) if self.metal else 0.
            if k==HERO:
                x=.216*abs(sin(a))
                chest=.021*exp(-((x-.090)/.074)**2-((z-1.305)/.073)**2)
                abs_plate=sum(.011*exp(-((x-.049)/.043)**2-((z-h)/.030)**2)
                              for h in (1.095,1.157,1.218))
                relief+=.006+max(0.,cos(a))*(chest+abs_plate)
            v=self.at(z,a,d+relief)
            v.z-=(.033 if k!=SHOT else .061)*max(0.,cos(a))**5*smooth(z,1.32,1.47)
            return v
        n=self.n
        p.grid(self.n2(27 if k==HERO else 18,10),n,shape,lambda u,t:rgb(base)*(.91+.09*sin(pi*u)+.048*cos(t*tau*2)),
               trunk_bind,True)
        armor=mat in ('plate',SCALE,CHAIN,LACQUER)
        finish(p.flush('Anatomical breastplate' if armor else 'Fitted jerkin',
               'metal' if armor else 'shirt',metal=.64 if armor else .0,rough=.41 if self.metal else .67),mat)
        p.grid(2,n,lambda u,t:shape(.948+.052*u,t,.006),self.trim if k not in (MAN,PIKE) else SILVER,
               BACK,True)
        if self.metal:
            p.grid(10,2,lambda u,t:shape(.07+.88*u,(t-.5)*.017,.002+.005*sin(pi*t)),
                   lambda u,t:'d2c6b2' if t==.5 else '7a6f5f',trunk_bind)
        if k==HERO:
            p.grid(2,n,lambda u,t:shape(.115+.032*u,t,.005),lambda u,t:['77411e','b4783c','5b301e'][round(u*2)],trunk_bind,True)
            for h in (-1,1):
                p.grid(2,12,lambda u,t:shape(.502+.054*t*t+.021*u,h*t*.137,.004),
                       lambda u,t:'512519' if u==0 else 'ad7143',BACK,flip=h<0)
        if k==WU:
            for z in (1.14,1.245,1.35):
                p.grid(1,6,lambda u,t:self.at(z+.019*u,(t-.5)*.54,.009),'965325',trunk_bind)
                p.box(self.at(z+.009,0,.014),X*.023,Y*.004,Z*.011,GOLD,BACK)
        finish(p.flush('Raised collar and centre edging','seams',metal=.46 if armor else 0.),'plate' if armor else 'woven')
        self.skirt()
        strap=Part(c,'Belt. Waist harness',PELVIS,rough=.63)
        samples=angles(self.n2(42,20))
        rows=[(.994,.023,'482816'),(1.002,.026,'96613a'),(1.025,.025,'6c3920'),(1.063,.023,'7b4825'),
              (1.069,.024,'bd8443')]
        rows=shrink(rows,self.low,(0,2,4))
        strap.grid([[self.at(z,a,d) for a in samples] for z,d,col in rows],[r[2] for r in rows],True)
        at=self.at(1.035,.0,.029)
        strap.box(at,X*.048,Y*.007,Z*.030,GOLD if k not in (MAN,PIKE) else RIM)
        strap.box(at-Y*.007,X*.039,Y*.006,Z*.022,'522e16')
        strap.box(at-Y*.014+X*.015,X*.022,Y*.003,Z*.003,'e2b866')
        if k in (PRAET,IRAN,WU):
            for a in ([0.] if k==WU else np.linspace(-1.45,1.45,self.n2(9,5))):
                mid=self.at(1.034,a,.036)
                strap.lathe(mid,unit(a),[(0,.034,.034,'845324'),(.007,.029,.029,GOLD),(.013,.018,.018,'c28c43')],
                            self.n2(10,6),across=Z)
        if k in (MAN,PIKE,SKIRM,SHOT):
            d=unit(-1.05)
            pocket(strap,self.at(.962,-1.05,.057),d,.062,.029,.068,'64391f','9d6232')
        emit(strap,'belt',surface='hide')

    def limbs(self):
        c,k=self.c,self.key
        for side,h in SIDES:
            arm='DEF-upper_arm.'+side
            fore='DEF-forearm.'+side
            sh,el,wr=c.p(arm),c.p(fore),c.p('DEF-hand.'+side)
            f=norm(el-sh)
            a=norm(wr-el)
            uf=norm(f.cross(Y))
            full=k not in BARE
            cuff=Part(c,'Sleeve. Upper '+side,arm,rough=.77)
            if k not in (HERO,SPEAR):
                col=self.sleeve
                size=(el-sh).length
                rings=[(-.077,.026),(-.049,.072),(-.008,.086),(.035,.089),(.082,.084),
                       (.127,.078),(.154,.078),(.175,.077),(.185,.077),(.189,.055)]
                if full:rings=rings[:6]+[(.167,.074),(.193,.076),(.222,.067),(.249,.072),(size+.022,.061)]
                if k in (PIKE,SHOT,WU,IRAN,SKIRM):
                    rings=[(d,r+(.005 if i%2 else 0.)) for i,(d,r) in enumerate(rings)]
                if self.low:rings=rings[::2]+([rings[-1]] if len(rings)%2==0 else [])
                samples=angles(self.n2(18,10))
                def raised(z,r,t):
                    wave=.003*sin(5*t+z*29)+.002*sin(t*8)
                    return sh+f*(z+.005*cos(3*t))+(uf*cos(t)+f.cross(uf)*sin(t))*(r+wave)
                cuff.grid([[raised(z,r,t) for t in samples] for z,r in rings],
                          [tint(col,.91+.09*sin(z*89)) for z,r in rings],True)
                emit(cuff,'shirt',surface=SILK if k==IRAN else MESH if k==MAN else 'woven')
                facing=Part(c,'Sleeve. Embroidered piping '+side,arm)
                for t in ([.164,.183] if k==PRAET else [.17]):
                    band(facing,sh+f*t,f,self.n2(16,9),.006,.082 if k!=PIKE else .088,self.trim)
                emit(facing,'tailoring',surface='woven')
            if k in (MAN,WU,PRAET,MAIL):
                shoulder=Part(c,'Articulated shoulder.'+side,arm,metal=.58,rough=.51)
                main={MAN:'9c9187',PRAET:'6e7886',WU:'463127',MAIL:'79716a'}[k]
                edge=SILVER if k in (MAN,MAIL) else GOLD
                layers=[(-.084,.032,main),(-.078,.060,main),(-.036,.091,main),(.018,.100,main),
                        (.05,.099,edge),(.056,.098,'443830'),(.059,.091,main),(.100,.092,main),
                        (.105,.093,edge),(.108,.081,tint(main,.68))]
                if k==MAIL:layers=[(-.079,.030,main),(-.049,.082,main),(.006,.096,main),
                                    (.076,.095,main),(.113,.096,main),(.130,.088,'423e37')]
                if self.low and k!=MAIL:layers=[layers[i] for i in (0,2,3,4,6,8,9)]
                shoulder.lathe(sh,f,[(z,r,r*.98,co) for z,r,co in layers],self.n2(20,10),across=Y)
                emit(shoulder,'metal',surface={WU:LACQUER,PRAET:SCALE,MAIL:MESH}.get(k,'plate'))
                if k!=MAIL:
                    rivet=Part(c,'Shoulder. Domed bosses '+side,arm,metal=.59)
                    for t in np.linspace(.27,2.88,3 if self.low else 6):
                        d=norm(f.cross(Y))*h*sin(t)+Y*cos(t)
                        p=sh+f*.041+d*.098
                        rivet.rod(p,p+d*.006,.005,GOLD if k!=MAN else RIM,5)
                    emit(rivet,'trim',surface='plate')
            if full:
                sleeve=Part(c,'Sleeve. Forearm '+side,fore,rough=.78)
                material=SILK if k==IRAN else MESH if k==MAN else 'woven'
                profile=[(-.058,.029),(-.032,.063),(-.002,.073),(.025,.075),(.045,.070),(.071,.075),
                         (.100,.065),(.132,.061),(.155,.054),(.170,.059),(.196,.053),
                         (.223,.050),(.233,.045),(.248,.036)]
                profile=shrink(profile,self.low,[0,2,4,6,9,10,12,13])
                sleeve.lathe(el,a,[(z,r,r,tint(self.sleeve,.89+.13*sin(89*z))) for z,r in profile],
                             self.n2(15,8),cap=False)
                emit(sleeve,'shirt',surface=material)
            if k in (MAN,WU,PRAET,HERO,PIKE,MAIL,SKIRM):
                metal=k in (PRAET,WU,PIKE)
                guard=Part(c,'Bracer. Tapered cuff '+side,fore+'.001',metal=.55 if metal else .07,rough=.54)
                hide='7a4826' if not metal else {PIKE:STEEL,PRAET:'ad7634',WU:'423132'}[k]
                edge=GOLD if metal else 'a16c3c'
                pad=.0 if self.sandal else .009
                sequence=[(-.174,.068,'44321d'),(-.167,.072,edge),(-.158,.069,hide),
                          (-.115,.061,hide),(-.086,.055,tint(hide,.80)),(-.034,.050,hide),
                          (-.026,.054,edge),(-.020,.053,hide),(-.017,.033,tint(hide,.69))]
                sequence=shrink(sequence,self.low,[0,1,3,5,6,8])
                guard.lathe(wr,a,[(z,r+pad,r*.94+pad,col) for z,r,col in sequence],self.n2(16,9),cap=False)
                emit(guard,'tailoring',surface='plate' if metal else 'hide')
            elif k==SPEAR:
                trim=Part(c,'Leather armband '+side,arm)
                band(trim,sh+f*.118,f,self.n2(16,9),.014,.073,LEATHER)
                emit(trim,'trim',surface='hide')

    def legs_and_feet(self):
        c,k=self.c,self.key
        if self.sandal:
            hidework.Foot.sandals(self)
        for leg in self.legs:
            h=leg.sign
            if self.sandal:
                if k in (PRAET,HERO,SPEAR):
                    leather=k==SPEAR
                    g=Part(c,('Greave. Tooled leather ' if leather else 'Greave. Repousse ')+leg.side,
                           leg.shin,metal=.02 if leather else .63,rough=.69 if leather else .51)
                    rows=[(.107,.82,.012,'593616'),(.130,1.32,.015,'c99d60'),(.159,1.52,.017,'a57230'),
                          (.221,1.67,.012,'a67b41'),(.315,1.64,.014,'bf9356'),(.391,1.61,.019,'a3783f'),
                          (.439,1.44,.022,'c19855'),(.471,1.12,.023,'9e7234'),(.476,.83,.020,'e6bf72')]
                    if leather:
                        dyes=['492711','b07a3d','6b3b1e','80451f','744122','794221','ad6931','8c4a1e','482711']
                        rows=[(z*.89+.012,a*1.07,d+.003,col) for (z,a,d,_),col in zip(rows,dyes)]
                    rows=shrink(rows,self.low,(0,1,3,5,6,8))
                    samples=np.linspace(-1.,1.,self.n2(18,10))
                    g.grid([[leg.at(z-.020*t*t,a*t+.14*h,d+(.013 if self.low else 0.)+.009*(1.-abs(t))**5)
                            for t in samples] for z,a,d,color in rows],
                           [[tint(color,1.16 if abs(t)>.87 else .97) for t in samples] for z,a,d,color in rows])
                    emit(g,'greaves',surface='hide' if leather else 'plate')
                    tie=Part(c,'Greave. Calf fastening '+leg.side,leg.shin)
                    for z in (.162,.351):
                        tie.grid([[leg.at(z+s,t,(.021 if self.low else .011)+(.022 if leather else 0.)) for t in angles(self.n2(18,9))] for s in (-.013,.013)],
                                 ['59371b','865427'],True)
                    emit(tie,'boots',surface='hide')
                continue
            infantry.boot(c,leg)
            boot=Part(c,'Boot. Riding shaft '+leg.side,leg.shin,rough=.64)
            cloth=k in (MAIL,SKIRM,SHOT)
            top=.384 if k not in (IRAN,SHOT,SKIRM) else .325 if k!=SHOT else .454
            base={MAIL:'ad8a5e',SKIRM:'80572e',SHOT:'e7d5ae',WU:'302624',IRAN:'8f5732'}.get(k,'654025')
            layers=[(.105,.010),(.117,.015),(.151,.015),(.169,.009),(.186,.013),(.210,.017),
                    (top-.075,.011),(top-.038,.016),(top-.029,.025),(top-.01,.022),(top,.023),(top+.002,.0)]
            layers=shrink(layers,self.low,[0,2,4,6,8,10,11])
            circle=angles(self.n2(16,9))
            def at(z,t,p):
                return leg.at(z+.004*sin(t*3+z*15),t,p+.002*cos(4*t+z*28))
            boot.grid([[at(z,t,p) for t in circle] for z,p in layers],
                      [tint(base,.95+.15*sin(104*z)) for z,p in layers],True)
            emit(boot,'boots',surface='woven' if cloth else 'boot')
            if k in (MAIL,SKIRM):
                wraps=Part(c,'Gaiter. Spiral leg wraps '+leg.side,leg.shin,rough=.79)
                n=self.n2(60,28)
                wraps.grid([[leg.at(.135+(top-.18)*i/n+dy,tau*4*i/n,.026)
                             for dy in (0,.014)] for i in range(n+1)],
                           [['68482c',tint(base,1.21)]]*(n+1),flip=True)
                emit(wraps,'trim',surface='puttee')
            trouser=Patch(c)
            end=self.hem+.088
            if k==WU:continue
            color={PIKE:'522b25',MAIL:'b48a5b',SKIRM:'674734',IRAN:'a5271e',SHOT:'93251f'}.get(k,'4b3930')
            if k==SHOT:
                rows=[(.408,-.011),(.445,-.006),(.461,.027),(.477,.049),(.499,.037),(.523,.055),
                      (.553,.058),(.586,.066),(.633,.059),(.707,.044),(.749,.005),(.771,-.005)]
            else:
                rows=[(top-.046,-.013),(top-.005,-.008),(top+.009,.016),(top+.027,.028),
                      (top+.045,.020),(.449,.025),(.495,.018),(.527,.024),(.572,.021),
                      (self.hem+.022,.012),(end,-.014)]
            if self.low:rows=rows[:4]+rows[5:-2:2]+rows[-2:]
            joint='DEF-thigh.'+leg.side
            def leg_bind(p):
                u=smooth(p.z,.45,.551)
                return {joint:u,leg.shin:1-u}
            def section(u,t):
                z,r=rows[round(u*(len(rows)-1))]
                a=t*tau
                ease=.005*cos(6*a+z*13)+.003*cos(3*a+z*43)+.0025*sin(89*z+a)
                p=leg.at(z,a,r+ease)
                p.z=z+.005*sin(a*3+z*13)
                if k in (SHOT,PIKE):
                    t=smooth(z,self.hem-.080,self.hem-.012)
                    metric=((abs(p.x)/.198)**2.2+(abs(p.y+.024)/.129)**2.2)**(1./2.2)
                    f=1.-t*(1.-1./max(1.,metric))
                    p.x*=f
                    p.y=(p.y+.024)*f-.024
                return p
            trouser.grid(len(rows)-1,self.n2(19,11),section,
                           lambda u,t:rgb(color)*(.90+.08*sin(t*tau*6+u*3)+.057*sin(27*u)),leg_bind,True)
            finish(trouser.flush('Breeches. Gathered '+leg.side,'trousers',rough=.79),SILK if k==IRAN else 'woven')
            if k==PIKE:
                cap=Part(c,'Poleyn. Riveted '+leg.side,leg.shin,metal=.7,rough=.47)
                p=self.c.p(leg.shin)-Y*.098
                cap.lathe(p,-Y,[(-.036,.069,.082,'41332b'),(-.020,.079,.087,'958f88'),
                                (.003,.069,.079,'c0b8aa'),(.020,.059,.066,'716b62'),
                                (.041,.029,.034,'bbb3a7')],self.n2(18,10))
                emit(cap,'metal',surface='plate')

    def blade_or_pole(self):
        c,k=self.c,self.key
        g,f=c.handles['R']
        x=norm(X-f*f.x)
        y=f.cross(x)
        metal=Part(c,'Weapon. Forged edge',R,metal=.78,rough=.36)
        grip=Part(c,'Weapon. Wrapped hilt' if k in BLADES else 'Weapon. Ash haft',R,rough=.58)
        shaft=.0145
        def turn(piece,rows,count=None):
            piece.lathe(g,f,[(d,r,r,col) for d,r,col in rows],count or self.n2(12,7),across=x)
        def bevel(profile,col1,col2,curve=0.):
            seq=[]
            for dist,r,deep in profile:
                offset=curve*max(0.,dist/profile[-1][0])**3.8
                seq.append([g+f*dist+x*(w*r+offset)+y*(z*deep)
                            for w,z in ((-1,0),(-.7,-.78),(0,-1),(.7,-.78),(1,0),(.63,.68),(0,1),(-.63,.68))])
            metal.grid(seq,[[col2,col1,'655c50',col1,col2,col1,'e7e2d8',col1]]*len(seq),True,True,smooth=False)
            return g+f*profile[-1][0]+x*curve
        if k in BLADES:
            pommel=BRONZE if k in (WU,PRAET,HERO) else '93877b'
            turn(grip,[(-.089,.016,'38231a'),(-.065,.015,'5b351e'),(-.056,shaft,'865433'),
                       (.060,shaft,'73401c'),(.077,.017,'352017')])
            turn(metal,[(-.137,.009,pommel),(-.127,.021,pommel),(-.110,.026,RIM),
                        (-.093,.021,pommel),(-.089,.013,DARK),(-.082,.018,GOLD)])
            if k==WU:
                turn(metal,[(.076,.022,BRONZE),(.081,.051,GOLD),(.091,.050,'885024'),(.096,.029,BRONZE)])
            elif k==PRAET:
                metal.lathe(g+f*.086,f,[(-.021,.037,.022,'91552c'),(.0,.060,.034,BRONZE),
                                           (.012,.058,.034,GOLD),(.016,.034,.019,DARK)],self.n2(12,7),across=x)
            else:
                length=.095 if k==MAN else .078 if k==MAIL else .061
                for h in (-1,1):
                    p=g+f*.083
                    end=p+x*(h*length)+f*.014
                    metal.rod(p,end,.0095,pommel,self.n2(9,5))
                    metal.box(end,x*.010,y*.012,f*.013,RIM)
                turn(metal,[(.073,.026,'574634'),(.081,.032,RIM),(.095,.028,pommel)])
            length={MAN:.862,PRAET:.547,WU:.739,HERO:.577,MAIL:.793}[k]
            width={MAN:.032,PRAET:.036,WU:.024,HERO:.032,MAIL:.032}[k]
            tip=bevel([(.094,width,.007),(.130,width,.008),(.251,width*.96,.007),
                        (length*.66,width*(.98 if k==PRAET else .87),.006),
                        (length*.835,width*(1.0 if k==HERO else .72),.005),
                        (length-.033,.009,.003),(length,.001,.001)],
                       'aaa694' if k!=HERO else 'b08e60','f2e9d8',.080 if k==WU else .0)
            if not self.low:
                # A single continuous fuller recessed in the central planes.
                metal.grid([[g+f*dist+x*(s*.005+(.080*(dist/length)**3.8 if k==WU else .0))+y*dep
                             for s in (-1,1)] for dist,dep in ((.118,.0084),(.226,.0076),
                                    (.57*length,.0069),(.72*length,.0059))],'837c6c')
        else:
            lower=(g.z-.026)/f.z
            length={SPEAR:1.045,PIKE:1.398,SHOT:1.259,SKIRM:.877,IRAN:1.049}[k]
            shaft_end=length-(.172 if k==SKIRM else .227)
            turn(grip,[(-lower,.020,'694122'),(-lower+.092,.019,'a37142'),(-.087,.016,'916234'),
                       (-.060,shaft,'734626'),(.064,shaft,'804f29'),(.086,.017,'b38345'),
                       (shaft_end-.093,.016,'945929'),(shaft_end,.015,'c7904a')],self.n2(13,8))
            turn(metal,[(-lower,.014,'57483a'),(-lower+.013,.022,'73685d'),(-lower+.096,.020,'423734')])
            ferrule=BRONZE if k in (SPEAR,IRAN) else STEEL
            turn(metal,[(shaft_end-.097,.019,'4b3a27'),(shaft_end-.087,.022,RIM),
                        (shaft_end-.055,.018,ferrule),(shaft_end+.007,.019,ferrule)])
            width={SPEAR:.043,PIKE:.030,SHOT:.037,SKIRM:.039,IRAN:.031}[k]
            tip=bevel([(shaft_end,.017,.012),(shaft_end+.041,width,.012),(length-.064,width*.52,.009),
                        (length,.0012,.0009)],'aa8345' if k==SPEAR else 'a8a09a',RIM if k==SPEAR else 'e6e1d5')
        emit(grip,'gear',surface='hide' if k in BLADES else 'wood',keep=True)
        emit(metal,'gear',surface='plate',keep=True)
        c.aim('tip_R',tip)
        c.notes.setdefault('grips',{})['R']=dict(position=tuple(g),axis=tuple(f),shaftRadiusMm=1000*shaft)
        c.notes['weapon']=dict(side='R',type='sword' if k in BLADES else 'spear',workEnd=tuple(tip))

    def shield(self):
        c,k=self.c,self.key
        if k in NO_SHIELD:return
        g,axis=c.handles['L']
        slant={MAN:.51,PRAET:.51,IRAN:.50,WU:.47,SPEAR:.77,SKIRM:.65}.get(k,.74)
        horizontal=norm(V((cos(slant),sin(slant),0)))
        normal=norm(horizontal.cross(axis))
        hor=norm(axis.cross(normal))
        # Clamp the dish to the hand rather than increasing the elbow span.
        origin=g+normal*.163-Z*{MAN:.186,PRAET:.146,WU:.094,IRAN:.116}.get(k,.04)
        w,h={MAN:(.265,.492),PRAET:(.295,.538),WU:(.215,.460),IRAN:(.270,.504),
             SPEAR:(.303,.303),SKIRM:(.306,.306),MAIL:(.355,.355),HERO:(.336,.336)}[k]
        def relief(s,t):
            return .042*(1.-s*s-.51*t*t) if k in (MAN,WU,IRAN) else .060*(1.-s*s-t*t)
        def field(s,t,off=.0):
            return origin+hor*s*w+axis*t*h+normal*(relief(s,t)+off)
        if k==MAN:
            # The kite breaks at the shoulders and runs down to a single point.
            border=[(.00,-1.),(.26,-.81),(.57,-.50),(.82,-.14),(.95,.24),
                    (1.,.61),(.978,.82),(.72,.88),(.39,.936),(.0,1.)]
            border+= [(-a,b) for a,b in reversed(border[1:-1])]
        elif k==WU:
            border=[(0,-1),(.78,-1),(.94,-.975),(1.,-.93),(1.,0.),(1.,.90),
                    (.96,.96),(.83,1.),(0,1.)]
            border+= [(-a,b) for a,b in reversed(border[1:-1])]
        else:
            border=[(cos(t),sin(t)) for t in angles(self.n2(40,22))]
        wooden=Part(c,'Shield. Staved body',L,rough=.75)
        metal=Part(c,'Shield. Rim and boss',L,metal=.59,rough=.48)
        base={MAN:'d4b47f',PRAET:'632154',WU:'302326',IRAN:'af7839',HERO:'734123',
              MAIL:'9c6436',SKIRM:'986637',SPEAR:'805230'}[k]
        def ring(r,d):
            return [field(s*r,t*r,d) for s,t in border]
        # Both faces are convex; neither face has a flat polygon spanning the sides.
        seq=[(.12,-.030),(.57,-.030),(1.,-.030),(1.,0.),(.74,0.),(.43,0.),(.12,0.)]
        seq=shrink(seq,self.low,(0,2,3,4,6))
        wooden.grid([ring(r,d) for r,d in seq],
                    ['572d17' if d<0 else base for r,d in seq],True,True)
        mat=WICKER if k==IRAN else BOARD if k in (HERO,SPEAR,SKIRM,MAIL) else 'shield'
        emit(wooden,'shield',surface=mat,keep=True)
        edge=GOLD if k in (PRAET,WU,IRAN) else '986630' if k in (HERO,SPEAR,SKIRM) else 'a69882'
        rows=[(.969,-.034),(1.012,-.026),(1.012,.001),(.995,.011),(.937,.012),(.922,.001)]
        if self.low:rows=[rows[i] for i in (0,1,3,4)]
        metal.grid([ring(r,d) for r,d in rows],[tint(edge,.91+.12*cos(i*2)) for i in range(len(rows))],True)
        boss=field(0,0,.006)
        if k not in (MAN,WU):
            # A broad rim, then the rolled shoulder of the hammered umbo.
            v=.86 if k in (SKIRM,SPEAR) else 1.
            rings=[(-.011,.096,'36261c'),(.0,.100,edge),(.010,.096,tint(edge,1.18)),(.014,.079,'5d4729'),
                   (.022,.077,edge),(.045,.067,edge),(.071,.042,tint(edge,1.11)),(.078,.017,edge)]
            rings=shrink(rings,self.low,(0,2,4,6,7))
            metal.lathe(boss,normal,[(z,r*v,r*v,col) for z,r,col in rings],self.n2(22,11),across=hor)
        else:
            if k==WU:
                for sign in (-1,1):
                    for t in (-.78,-.40,0,.4,.78):
                        p=field(sign*.79,t,.003)
                        metal.rod(p,p+normal*.007,.008,GOLD,6)
        if not self.low:
            for s,t in border[::2]:
                p=field(.964*s,.964*t,.012)
                metal.rod(p,p+normal*.005,.0059,'f0d198' if k!=SKIRM else 'c19456',6)
        emit(metal,'shield',surface='hide' if k in (IRAN,SKIRM) else 'plate')
        # The two arms of the enarme penetrate the rear board by a few millimetres.
        handle=Part(c,'Shield. Leather grip',L,rough=.67)
        handle.lathe(g,axis,[(z,.014,.014,'674127') for z in (-.091,-.065,.065,.091)],self.n2(11,7))
        for f in (-1,1):
            p=g+axis*(f*.084)
            q=field(0,((p-origin).dot(axis))/h,-.022)
            handle.rod(p,q,.015,'4c3521',self.n2(8,5))
        emit(handle,'gear',surface='hide',keep=True)
        ornament=Part(c,'Shield. Heraldry',L,rough=.66)
        def ribbon(path,col,offset=.011):
            ornament.grid([[field(x1,t,offset),field(x2,t,offset)] for t,x1,x2 in path],col)
        if k==MAN:
            # Counterchanged field with a hand-drawn three-petalled fleur-de-lis.
            clip=border[:10]
            for i in range(len(clip)-1):
                x1,y1=clip[i]
                x2,y2=clip[i+1]
                if min(x1,x2)<.001:
                    x1,x2=max(x1,.0005),max(x2,.0005)
                ornament.grid([[field(x*j/7*.930,y*.928,.008) for j in range(8)]
                               for x,y in ((x1,y1),(x2,y2))],'962f21')
            for sign,col in [(-1,'922b1e'),(1,'f2d89a')]:
                ribbon([(z,0,sign*span) for z,span in
                        [(-.394,.009),(-.18,.108),(-.083,.052),(.037,.065),(.263,.205),
                         (.380,.157),(.539,.009)]],col,.020)
                ribbon([(z,sign*x1,sign*x2) for z,x1,x2 in
                        [(-.064,.124,.202),(.041,.087,.34),(.183,.247,.56),
                         (.255,.349,.567),(.29,.452,.494)]],col,.022)
                ribbon([(z,sign*x1,sign*x2) for z,x1,x2 in
                        [(-.046,.485,.524),(.108,.434,.626),(.212,.388,.592),(.281,.420,.503)]],col,.022)
                ribbon([(-.094,.0,.248*sign),(-.024,.0,.248*sign)],col,.025)
        elif k==PRAET:
            for sign in (-1,1):
                for hsign in (-1,1):
                    path=[(.08,.16,.30),(.31,.037,.212),(.286,.107,.255),(.69,-.036,.118),(.845,.023,.044)]
                    for i in (0,2):
                        ribbon([(t*hsign,x1*sign,x2*sign) for t,x1,x2 in path[i:i+3]],'efbb49',.013)
                    for i in range(3 if self.low else 6):
                        s=.30+.068*i
                        ribbon([(t*hsign,x1*sign,x2*sign) for t,x1,x2 in
                                  [(.018,s,s+.086),(.14,s+.08,s+.154),
                                   (.51-.050*i,s+.21,s+.232)]],'d69835',.012)
        elif k==WU:
            for sign in (-1,1):
                for t in (-.73,.73):
                    pts=[field(x*sign,t+y,.007) for x,y in
                         [(.08,.0),(.46,0),(.46,.10),(.69,.10),(.69,-.11),(.25,-.11),(.25,-.05),(.35,-.05)]]
                    for a,b in zip(pts,pts[1:]):ornament.rod(a,b,.003,'846032',4,False)
        if ornament.faces:emit(ornament,'shield',surface='shield',keep=True)
        c.aim('tip_L',field(0,0,.081 if k not in (MAN,WU) else .020))
        c.notes.setdefault('grips',{})['L']=dict(position=tuple(g),axis=tuple(axis),shaftRadiusMm=14.)

    def headgear(self):
        k,c=self.key,self.c
        if k==SKIRM:return self.hood()
        eye,ear=c.dims['eye'],c.dims['ear']
        origin=V((0.,.50*(eye.y+ear.y+.079),eye.z+.023))
        base=origin.z
        height=c.dims['crown']-base+.017
        n=self.n2(32,17)
        sample=angles(n)
        main={MAN:'89837c',PRAET:'a37340',HERO:'bb8341',WU:'382d29',SPEAR:'bb894d',MAIL:'817b71',
              PIKE:'79716b',SHOT:'78736e',IRAN:'902d20'}[k]
        edge=SILVER if k in (MAN,MAIL,PIKE,SHOT) else GOLD
        shell=Part(c,'Helmet. Formed crown',HEAD,metal=.71 if k!=IRAN else 0.,rough=.47 if k!=IRAN else .83)
        trim=Part(c,'Helmet. Eyebrow and ribs',HEAD,metal=.61,rough=.49)
        if k==IRAN:
            # Textile tiara: short, stiff sideband and an almost flat red crown.
            profile=[(-.004,.107,.132,'714027'),(.002,.111,.136,'d4a357'),(.012,.112,.136,'fde095'),
                     (.023,.113,.136,'7d241e'),(.046,.113,.135,main),(.076,.111,.134,'bb5630'),
                     (.081,.112,.134,'dfb960'),(.093,.110,.134,'992620'),(.100,.106,.131,'cc8b48'),
                     (.103,.095,.116,'982820'),(.109,.051,.069,'ac3323'),(.111,.012,.017,'8b271d')]
            shell.lathe(origin,Z,[(h+.012,w+.004,d+.009,col) for h,w,d,col in profile],n,cap=False)
            shell.cap(list(range(len(shell.verts)-n,len(shell.verts))),False)
            emit(shell,'gear',surface=SILK,keep=True)
            for a in angles(self.n2(16,10)):
                d=unit(a)
                p=origin+V((.118*sin(a),-.146*cos(a),.060))
                u=Z.cross(d)
                trim.grid([[p-u*.017,p-Z*.022],[p+Z*.022,p+u*.017]],'f5c35e')
                trim.rod(p,p+d*.004,.008,'35655a',self.n2(7,4))
            emit(trim,'trim',surface='plate')
            return
        pointed=k in (MAN,SPEAR,WU)
        kettle=k in (PIKE,SHOT)
        top=height+(.036 if pointed else .011 if kettle else .0)
        if kettle:
            lower=[(.156,.187,-.010,1.,'3d3830'),(.165,.194,-.007,1.,edge),
                   (.161,.190,-.002,1.,main),(.109,.135,.018,.57,'383633')]
        else:
            lower=[(.105,.129,-.005,1.,'392b20'),(.114,.138,-.001,1.,edge),
                   (.115,.139,.008,1.,edge),(.108,.134,.014,.94,'50402c')]
        profile=lower+[(.109,.135,.024,.75,main),(.104,.128,.046,.51,tint(main,1.12)),
                       (.093,.117,.065,.30,main),(.076,.097,top*(.617 if pointed else .79),.15,main),
                       (.049,.066,top*(.781 if pointed else .92),.03,main),
                       (.026,.037,top*.937,.0,tint(main,1.22)),(.009,.013,top,0.,main)]
        if self.low:profile=[profile[i] for i in (0,1,3,4,6,7,8,10)]
        def pt(row,a):
            w,d,h,q,col=row
            rear=max(0.,-cos(a))
            turn=.034*sin(a)**2+.057*rear**2
            if k==SHOT:turn=.047*sin(a)**2-.016*cos(a)**2
            if k==PIKE:turn=.028+.043*rear**2-.013*max(0.,cos(a))**3
            if k in (PRAET,HERO):turn+=.020*rear**2
            ease=.005 if self.low else .001
            return origin+V(((w+ease)*sin(a),-(d+ease)*cos(a),h-q*turn))
        shell.grid([[pt(row,a) for a in sample] for row in profile],[row[-1] for row in profile],True)
        shell.cap(list(range(len(shell.verts)-n,len(shell.verts))),False)
        emit(shell,'gear',surface='plate',keep=True)
        for a in angles(self.n2(16,9)):
            p=pt(profile[1] if not kettle else profile[3],a)
            trim.rod(p,p+unit(a)*.0045,.0048,'d7b77a' if k!=WU else GOLD,self.n2(6,4))
        if not self.low:
            for a in angles(4 if k!=WU else 8):
                trim.grid([[pt(q,a+t)+unit(a)*(.0032 if t==0. else .0005) for t in (-.047,0.,.047)]
                           for q in profile[3:]],[[tint(main,.79),edge,main]]*(len(profile)-3))
        tip=origin+Z*top
        if pointed:
            crown=[(-.008,.020,.023,'746049'),(.001,.019,.021,edge),(.006,.014,.015,edge)]
            if k in (WU,SPEAR):
                crown+=[(.016,.021,.021,'b88335'),(.027,.014,.014,'dfb765'),(.038,.004,.004,'8f5a26')]
            trim.lathe(tip,Z,crown,self.n2(12,7))
        if k==MAIL:
            nose=origin-Y*.141
            trim.grid([[nose+X*(w*s)-Y*(d-.006*s*s)+Z*h for s in (-1,0,1)]
                       for w,h,d in ((.010,-.083,.043),(.008,-.070,.040),(.010,-.016,.024),(.021,.019,.002))],
                      ['544c45','a9a095','8f8675',SILVER])
        if k in (SHOT,PRAET,HERO):
            for i in range(1 if k!=SHOT else 2):
                pts=[]
                for a in np.linspace(-1.32,1.43,self.n2(23,12)):
                    mid=origin+V((0,.136*sin(a),.017+height*cos(a)))
                    vec=V((0,.8*sin(a),cos(a)))
                    pts.append([mid+X*dx+vec*dy for dx,dy in
                                [(-.009,0),(-.005,.026),(.005,.026),(.009,0)]])
                trim.grid(pts,edge,True,True)
                if k==SHOT:break
        emit(trim,'trim',surface='plate')
        if k in (PRAET,HERO):
            crest=Part(c,'Helmet. Horsehair crest',HEAD,rough=.79)
            pigment='73134d' if k==PRAET else '962719'
            rows=[]
            for j,a in enumerate(np.linspace(-.86,1.95,self.n2(36,17))):
                d=V((0.,sin(a),cos(a)))
                top=origin+V((0.,.141*sin(a),.025+height*cos(a)))
                extent=(.082 if k==PRAET else .097)+.005*cos(j*1.6)+.006*sin(j*.88)
                rows.append([top+X*x+d*(y*extent) for x,y in
                             [(-.012,-.19),(-.025,.60),(-.014,.92),(.014,.92),(.025,.60),(.012,-.19)]])
                # Separate locks flare at the comb and trail behind the crown.
                tangent=V((0.,cos(a),-sin(a)))
                for side in (-1,1):
                    tuft=[]
                    for u,w in ((.19,.009),(.72,.012),(1.06+.09*sin(j*4+side),.001)):
                        x=side*(.017+.018*u+.005*sin(1.6*j+side)*u)
                        p=top+d*(extent*u)+X*x+tangent*(.014*u*u)
                        tuft.append([p-tangent*w,p+tangent*w])
                    crest.grid(tuft,[tint(pigment,v*(1+.17*cos(j*2.3+side))) for v in (.56,1.04,1.31)],flip=side<0)
            crest.grid(rows,[[tint(pigment,r*(.92+.11*cos(i*2.4))) for r in (.48,.99,1.38,1.3,.98,.63)]
                             for i in range(len(rows))],True,True)
            emit(crest,'gear',surface='woven',keep=True)
        if k in (MAN,WU,MAIL,SPEAR,PRAET,HERO):
            protector=Part(c,'Helmet. Neck defence',HEAD,metal=.53,rough=.60)
            guard=CHAIN if k==MAN else LACQUER if k==WU else 'plate'
            side_color={MAN:'69605b',WU:'48322a',SPEAR:'5b4934'}.get(k,main)
            length={MAN:.158,WU:.158,MAIL:.093,SPEAR:.104,PRAET:.105,HERO:.095}[k]
            samples=np.linspace(.776 if k in (MAN,WU) else 1.025,tau-(.776 if k in (MAN,WU) else 1.025),self.n2(35,18))
            def curtain(t,a):
                front=cos(a)
                w=(.116 if k==WU else .106)+.009*t+(.037*t**3 if k in (MAN,WU) else .008*t*t)
                d=.134+.022*t+(.004 if k==WU else 0.)
                z=-.015-(.017 if k==WU else .034)*max(0.,-front)-length*t
                return origin+V((w*sin(a),-d*front,z))
            protector.grid([[curtain(t,a) for a in samples] for t in (1.,.966,.67,.34,.03)],
                           [edge if k!=MAN else '4c4740',side_color,side_color,side_color,main])
            emit(protector,'gear',surface=guard)
            if k==WU:
                ties=Part(c,'Helmet. Lamellar braiding',HEAD)
                for t in (.32,.61,.91):
                    ties.grid([[curtain(t+u,a)+unit(a)*.004 for a in samples] for u in (.015,-.018)],
                              ['663e24','bd8947'])
                emit(ties,'trim',surface='hide')
        if k in (MAN,PIKE):
            neck=Part(c,'Mail. Aventail' if k==MAN else 'Gorget. Turned lip',BACK,metal=.56,rough=.58)
            if k==MAN:
                rows=[(1.373,.208,.171),(1.389,.214,.169),(1.418,.200,.160),(1.446,.166,.135),
                      (1.481,.121,.113),(1.526,.095,.108),(1.548,.093,.103)]
            else:
                rows=[(1.390,.155,.143),(1.402,.151,.139),(1.438,.105,.112),(1.469,.095,.099),
                      (1.484,.098,.100),(1.496,.095,.096)]
            neck.grid([[V((w*sin(a),-.035-d*cos(a),z+abs(sin(a))*.041*(1.-smooth(z,1.385,1.462))))
                        for a in sample] for z,w,d in rows],
                      [edge if j==0 else '65615d' if k==MAN else '8a857c' for j in range(len(rows))],True)
            emit(neck,'metal',surface=CHAIN if k==MAN else 'plate')

    def hood(self):
        c=self.c
        # Cloth runs from the raised brow over the scalp to the nape.
        hood=Part(c,'Hood. Draped linen',HEAD,rough=.86)
        center=V((0,-.045,1.627))
        samples=angles(self.n2(42,20))
        def at(t,a):
            brow=max(0.,cos(a))**2
            cx=sin(a)
            low=max(0.,-cos(a))**2
            x=.115*cx*(1.+.18*low)
            z=.151*cos(a)-.019-.070*low-.063*brow*(1.-t)**6
            s=sqrt(max(.002,1.-t*t))
            wave=.004*cos(a*7+t*4)+.004*cos(5*a-t*9)
            return center+V((x*s*1.19+cx*wave*s,-.135-.036*brow+.264*t+.026*low,
                              z*s+.042*t+.096*t*(1-t)+wave*s))
        rows=[.0,.032,.066,.129,.208,.321,.448,.612,.759,.88,.954,.99]
        if self.low:rows=rows[::2]+[.99]
        hood.grid([[at(t,a) for a in samples] for t in rows],
                  [[tint('515a32',(.95+.12*cos(a*7+t*4)+.06*sin(t*13))*(.64 if t==0 else 1.))
                    for a in samples] for t in rows],True)
        hood.cap(list(range(len(hood.verts)-len(samples),len(hood.verts))),False)
        hood.grid([[at(0,a)+Y*d+V((sin(a),0,cos(a)))*r for a in samples]
                   for d,r in ((.018,-.006),(.003,-.005),(-.002,-.002),(0,0))],
                  ['2a2e19','444627','786736','575c33'],True)
        emit(hood,'gear',surface='woven',keep=True)

    def cloak(self):
        k,c=self.key,self.c
        if k not in (SKIRM,PRAET):return
        cape=Part(c,'Cloak. Pleated train',BACK,rough=.85)
        green=k==SKIRM
        base='414a28' if green else '612055'
        edge='897643' if green else GOLD
        def fabric(u,t):
            v=t*2-1
            bottom=.734 if green else .441
            wave=cos(13*v+3*u+.26*sin(7*v))+.42*sin(21*v-4*u)
            return V((v*(.232+.055*u+.012*wave)-(.061*u if green else 0),
                      .159+.038*u-.049*v*v+.029*wave+.022*sin(4*u),
                      1.447-(1.447-bottom)*u-.036*(1-v*v)*cos(7*u)+.028*u*cos(7*v)))
        sample=np.linspace(0.,1.,self.n2(32,17))
        rows=np.linspace(0.,1.,self.n2(14,7))
        cape.grid([[fabric(u,t) for t in sample] for u in rows],
                  [[tint(base,.92+.11*cos(26*t+3*u)) for t in sample] for u in rows])
        cape.grid([[fabric(u,t)+Y*.004 for t in sample] for u in (.966,.997)],[edge,tint(edge,.8)])
        emit(cape,'tailoring',surface='woven')
        mantle=Part(c,'Cloak. Shoulder folds',BACK,rough=.81)
        samples=angles(self.n2(48,25))
        def mantle_at(u,a):
            front=max(0.,cos(a))
            w=.278-.179*u
            dep=.210-.094*u
            pleat=.014*sin(5*pi*u-2*a)+.007*cos(a*8+u*2.1)
            # The gauged neck edge rests below the lower rim of the helmet.
            drop=0. if green else (.016+.016*sin(a+2*u))*u**2
            return V(((w+pleat)*sin(a),-.028-(dep+pleat)*cos(a),
                      1.373+(.154 if green else .133)*u-.114*front**4*(1-u)+.059*abs(sin(a))*(1-u)
                      -.024*(1-u)*cos(3*a)+.021*sin(a+2*u)-drop))
        rows=np.linspace(0.,1.,self.n2(17,9))
        mantle.grid([[mantle_at(t,a) for a in samples] for t in rows],
                     [[tint(base,1.+.19*sin(5*pi*t-2*a)) for a in samples] for t in rows],True)
        emit(mantle,'tailoring',surface='woven')
        if green:
            toggle=Part(c,'Cloak. Horn toggle',BACK,rough=.55)
            p=mantle_at(.443,-.39)-Y*.015
            axis=norm(X-Z*.31-Y*.32)
            toggle.lathe(p,axis,[(-.044,.008,.008,'61452c'),(-.036,.012,.012,'ca9d5d'),
                                 (.019,.010,.010,'b0793f'),(.043,.006,.006,'633b20')],self.n2(9,6))
            for h in (-1,1):
                q=p+axis*h*.010
                toggle.rod(q-Y*.009-Z*.009,q-Y*.009+Z*.009,.004,'482c18',5)
            emit(toggle,'trim',surface='wood')
            return
        clasp=Part(c,'Cloak. Sun brooch',BACK,metal=.58,rough=.44)
        p=mantle_at(.416,-.687)-Y*.011
        clasp.lathe(p,-Y,[(0,.034,.034,'78552d'),(.006,.032,.032,GOLD),(.010,.024,.024,'926030'),
                          (.016,.019,.019,'eabf6d'),(.022,.010,.010,'8f4933')],self.n2(16,8))
        emit(clasp,'trim',surface='plate')

    def belts(self):
        k,c=self.key,self.c
        if k in (MAN,WU,PIKE):return
        harness=Part(c,'Leather. Cross harness',BACK,rough=.68)
        sign=1 if k in (MAIL,SPEAR,SKIRM,SHOT) else -1
        def at(u,s,back=False):
            z=1.015+.405*u
            x=s*(.148*u-.138*(1-u))
            angle=float(np.arcsin(np.clip(x/self.at(z,pi/2).x,-.91,.91)))
            ease=.014 if k==HERO and not back else 0.
            return self.at(z,pi-angle if back else angle,.020+ease+.019*(1-smooth(z,1.04,1.106)))
        seq=np.linspace(0.,1.,self.n2(12,7))
        for j,s in enumerate((sign,-sign) if k in (SKIRM,SHOT) else (sign,)):
            across=V((.815,0,-.58*s))*(.042 if k==HERO else .032 if k==SHOT else .024)
            front=[at(u,s)-Y*(j*.014) for u in seq]
            back=[at(u,s,True) for u in reversed(seq)]
            shoulder=[V((.138*s,-.08,1.461)),V((.142*s,-.025,1.482)),V((.144*s,.034,1.464))]
            harness.ribbon(front+shoulder+back,across,.007 if k==HERO else .004,'582d18','95562e')
            p=at(.53,s)-Y*(.013+j*.014)
            along=V((.58*s,0,.815))
            if j==0:
                for h in (-1,1):
                    harness.box(p+h*across*1.14,across*.114,Y*.006,along*.032,RIM if k==SHOT else GOLD)
                    harness.box(p+h*along*.029,across*1.17,Y*.006,along*.0034,GOLD)
        if k in (HERO,SPEAR):
            for h in (-1,1):
                path=[self.front(1.31+hgt,.132*h,.017) for hgt in (0.,.052,.106)]
                path+= [V((h*.123,-.047,1.466)),V((h*.123,.062,1.451)),V((h*.136,.095,1.345))]
                harness.ribbon(path,X*.026,.004,'784620','a17240')
                p=path[0]-Y*.005+Z*.011
                harness.rod(p,p-Y*.013,.014,GOLD,self.n2(9,6))
        emit(harness,'tailoring',surface='hide',keep=self.low and k in (PRAET,SKIRM))
        if k==SHOT:
            collar=Part(c,'Linen. Turned white collar',BACK,rough=.80)
            for h in (-1,1):
                v=V((h*.023,-.175,1.396))
                q=V((h*.092,-.155,1.369))
                rows=[]
                for u in np.linspace(0.,1.,5):
                    b=V((h*.056,-.121,1.478))
                    d=V((h*.116,-.086,1.437))
                    rows.append([v.lerp(q,t).lerp(b.lerp(d,t),u)+V((0,-.014*sin(pi*u)-.009*sin(pi*t),.006*sin(pi*t)))
                                 for t in np.linspace(0.,1.,7)])
                collar.grid(rows,'f9e6bc',flip=h<0)
                for seam in (rows[0],[r[-1] for r in rows]):
                    collar.grid([seam,[p+Y*.009 for p in seam]],['cab797','88785e'],flip=h>0)
            collar.lathe(V((0,-.035,1.462)),Z,[(0,.089,.097,'d0bb99'),(.023,.102,.104,'ffedc9')],
                         self.n2(18,10),cap=False)
            for z in np.linspace(.75,1.16,7):
                p=self.at(z,0,.045 if 1.0<z<1.08 else .011)
                collar.rod(p,p-Y*.007,.007,GOLD,self.n2(7,4))
            emit(collar,'tailoring',surface='woven')
            bottles=Part(c,'Bandolier. Powder flasks',PELVIS,rough=.62)
            for j,a in enumerate((-.91,-.68,-.45,.49,.72,.95)):
                p=self.at(1.07+.006*(j%2),a,.049)
                f=norm(V((sin(a)*.20,-.116,-1)))
                profile=[(.0,.011,LEATHER),(.022,.012,RIM),(.031,.022,'554635'),(.045,.026,'c3a16c'),
                         (.053,.025,'644633'),(.117,.022,'7b573d'),(.124,.025,'caa059'),(.132,.020,DARK)]
                profile=shrink(profile,self.low,(0,2,3,5,7))
                bottles.lathe(p,f,[(z,r,r,co) for z,r,co in profile],self.n2(9,5))
            emit(bottles,'gear',surface='wood')
        if k==IRAN:
            quiver=Part(c,'Quiver. Bow case and arrows',BACK,rough=.60)
            p=V((.186,.171,.822))
            d=norm(V((-.302,.126,.946)))
            profile=[(-.035,.053,'4b2c18'),(-.014,.062,'b68743'),(.032,.052,'8f4727'),
                     (.323,.065,'683615'),(.365,.068,'b58846'),(.394,.071,'59321b')]
            quiver.lathe(p,d,[(t,r,r,col) for t,r,col in profile],self.n2(15,9))
            for i in range(self.n2(8,4)):
                a=tau*i/8
                b=p+X*(.043*cos(a))+Y*(.043*sin(a))
                f=norm(d+X*.106*sin(a))
                end=b+f*(.59+.036*cos(a))
                quiver.rod(b+f*.30,end,.004,'ad7539',5)
                quiver.rod(end-f*.079,end-f*.009,.009,'e8c177',4)
            bow=Part(c,'Bow. Recurved stave',BACK,rough=.51)
            start=V((.277,.156,.724))
            reach=V((-.506,.024,.833))
            points=[start+reach*t+Y*(.139*sin(pi*t)-.045*sin(t*tau*1.45)) for t in np.linspace(0.,1.,self.n2(18,10))]
            for a,b in zip(points,points[1:]):bow.rod(a,b,.013,'9e6135',self.n2(8,5),False)
            bow.rod(points[0],points[-1],.0025,'dcb88b',4,False)
            emit(quiver,'gear',surface='hide')
            emit(bow,'gear',surface='wood')

def final_grips(ctx):
    """Seat the handle between the actual reduced thumb, index and fingertips."""
    skin=next(o for o in ctx.items if o['r5_group']=='skin')
    me=skin.data
    if ctx.key in (PRAET,SPEAR,HERO):
        # A cast greave has to clear the reduced ankle as well as the original.
        body=surface(skin)
        for guard in ctx.items:
            if not guard.name.startswith('Greave.'):continue
            side=guard.name[-1]
            ankle=ctx.p('DEF-foot.'+side)
            knee=ctx.p('DEF-shin.'+side)
            for iteration in range(5):
                overlapping=surface(guard).overlap(body)
                if not overlapping:break
                for idx in {v for i,_ in overlapping for v in guard.data.polygons[i].vertices}:
                    p=guard.data.vertices[idx].co
                    center=ankle.lerp(knee,(p.z-ankle.z)/(knee.z-ankle.z))
                    p+=norm(p-center)*.003
                guard.data.update()
    for side,record in ctx.notes['grips'].items():
        g=V(record['position'])
        d=V(record['axis'])
        prefix='Weapon.' if side=='R' else 'Shield.'
        parts=[ob for ob in ctx.items if ob.name.startswith(prefix)]
        handle=next(ob for ob in parts if any(q in ob.name for q in ('Ash haft','Wrapped hilt','Leather grip')))
        grip=handle.data
        palm=surface(skin)
        def contacts():
            return palm.overlap(surface(*parts))
        before=contacts()
        nominal=record['shaftRadiusMm']*.001
        if ctx.low and ctx.key in BARE and before:
            # The two hands share the low-detail skin quota with both legs.
            # Seat the pad triangles as planes when a broad triangle spans
            # the entire shaft. The surrounding fingers retain their curl.
            for step in range(9):
                moves={}
                for i in range(-21,22):
                    middle=g+d*(i*.003)
                    nearest,normal,idx,dist=palm.find_nearest(middle)
                    if dist>.0125:continue
                    push=norm(nearest-middle)*min(.002,.0128-dist)
                    for j in me.polygons[idx].vertices:
                        if j not in moves or moves[j].length<push.length:moves[j]=push
                if not moves:break
                for j,push in moves.items():me.vertices[j].co+=push
                me.update()
                palm=surface(skin)
        # Probe a small envelope around the palm centre, then ease the padded
        # portion of the grip. Hand guard, shield boss and ends remain rigid.
        best=(nominal,0.)
        for i in range(60):
            t=(i-30)*.002
            r=palm.find_nearest(g+d*t)[3]
            if r<best[0]:best=(r,t)
        if before:
            factor=max(.63,min(1.,(best[0]-.00035)/nominal))
            for v in grip.vertices:
                q=v.co-g
                h=q.dot(d)
                radial=q-d*h
                if abs(h)<.071 and radial.length<.018:
                    v.co-=radial*(1.-factor)
            grip.update()
        after=contacts()
        # The field hand has far fewer phalangeal loops. Restore the pad
        # volume at contacts while leaving the outside of the hand untouched.
        for step in range(6):
            if not after:break
            changed=False
            ids={i for p,_ in after for i in me.polygons[p].vertices}
            for idx in ids:
                v=me.vertices[idx]
                q=v.co-g
                h=q.dot(d)
                radial=q-h*d
                if abs(h)>.084 or radial.length>.034 or radial.length<.001:continue
                v.co+=norm(radial)*(.0012 if ctx.low else .0007)
                changed=True
            if not changed:break
            me.update()
            palm=surface(skin)
            after=contacts()
        gap=min(palm.find_nearest(g+d*(.002*i))[3] for i in range(-29,30))
        grip_radius=min(((v.co-g).cross(d)).length for v in grip.vertices if abs((v.co-g).dot(d))<.066)
        record.update(pairsBefore=len(before),pairsAfter=len(after),shaftRadiusMm=1000*grip_radius,
                      axisClearanceMm=1000*gap)


def paint(key,x,y,z,rough,metal,color,height,k):
    """Bake in metres across the whole garment, including separated charts."""
    for material in range(16,24):
        m=k==material
        if not np.any(m):continue
        a,b,h=x[m],y[m],z[m]
        theta=np.arctan2(a,-b-.032)
        def frac(q):return q-np.floor(q)
        def line(q,w):return np.exp(-np.square(q/w))
        if material in (16,17):
            u=theta*(64/tau) if material==16 else (a+.58*b)*51.
            v=h*69.
            even=np.floor(v)%2
            dx=frac(u+.5*even)-.5
            dz=frac(v)-.5
            left=np.hypot(1.16*dx,dz*.88+dx*.26*(1.-2.*even))
            ring=line(left-.379,.112)
            crossing=line(abs(dz)-.447,.118)*line(dx,.21)
            light=.49+.48*ring+.50*crossing+.43*ring*(.5+dz)+.09*np.sin(342*h)
            color[m]*=light[:,None]
            metal[m]=.74
            rough[m]=.52-.14*ring
            height[m]+=.55*ring+.22*crossing
        elif material==18:
            u=theta*(30/tau)
            v=h*19.
            dx,vv=frac(u),frac(v)
            cut=line(np.minimum(dx,1-dx),.052)+line(np.minimum(vv,1-vv),.054)
            braid=line(abs(dx-.5)-.255,.051)*line(vv-.75,.109)
            rivet=line(dx-.5,.082)*line(vv-.153,.059)
            color[m]*=(1.16-.36*vv-.54*cut)[:,None].clip(.21,1.31)
            color[m]+=braid[:,None]*np.array([.46,.105,.047])+rivet[:,None]*np.array([.77,.42,.14])
            height[m]+=-.23*cut+.27*braid+.37*rivet
            rough[m]=.52-.18*rivet
        elif material==19:
            v=h*29.
            dx=2*frac(theta*(35/tau)+.5*(np.floor(v)%2))-1.
            arc=frac(v)-.41*dx*dx
            seam=line(np.minimum(abs(arc),abs(1.-arc)),.065)
            glint=line(arc-.107,.089)
            light=1.07-.21*dx-.16*frac(v)-.68*seam+.59*glint
            color[m]*=light[:,None]
            rough[m]=.48-.18*glint
            height[m]+=.26*glint-.34*seam+.057*dx*dx
        elif material==20:
            u=theta*(22/tau)
            v=h*20.
            p=abs(frac(u+v)-.5)
            q=abs(frac(u-v)-.5)
            seams=line(p,.053)+line(q,.053)
            bloom=np.sin(p*pi)*np.sin(q*pi)
            color[m]*=(.88+.23*bloom-.38*seams)[:,None]
            height[m]+=.215*bloom-.203*seams
        elif material==21:
            t=theta*(19/tau)
            v=h*16.
            dx=frac(t+.5*(np.floor(v)%2))-.5
            dz=frac(v)-.5
            r=np.hypot(dx,dz)
            star=np.cos(np.arctan2(dz,dx)*8)
            petal=line(r-.194-.041*star,.055)
            stem=line(r,.07)
            gold=np.clip(.9*petal+stem,0,1)
            color[m]=color[m]*(1.-.67*gold[:,None])+np.array([.64,.361,.066])*gold[:,None]
            height[m]+=.123*gold+.04*np.sin(589*h)
        elif material==22:
            u=(.86*a+.49*b)*49.
            v=h*91.
            over=(np.floor(u)+np.floor(v))%2
            warp=np.cos((frac(u)-.5)*tau)
            weft=np.cos((frac(v)-.5)*tau)
            braid=.72*np.where(over>.5,warp,weft)+.28*weft
            color[m]*=(.90+.36*braid)[:,None]
            rough[m]=.78
            height[m]+=.247*braid
        else:
            p=.755*a+.655*b
            join=line(frac(11.*p)-.5,.023)
            grain=np.sin(325*p+.85*np.sin(h*22)+.91*np.sin(37*p+h*7))
            light=1.-.57*join+.13*grain+.064*np.cos(32*p)
            color[m]*=light[:,None]
            height[m]+=.06*grain-.147*join


def build(ctx):
    soldier=Soldier(ctx)
    for method in ('skin','torso','limbs','legs_and_feet','blade_or_pole','shield','headgear','belts','cloak'):
        getattr(soldier,method)()
