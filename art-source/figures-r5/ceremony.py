"""Period dress, vestments and equipment on the fitted Batch 5 and 6 MPFB forms."""
from workshop import *
from math import asin, exp
from uniform import Tailor, Patch, trunk_bind
from gear import Part, tint, angles, R, L
from civilian import fabric_bend, curve, shell
from trail import fitted_grip
from mathutils.bvhtree import BVHTree

MI,AP,IN,GU,PR,SU='missionary','apostle','inquisitor','guru','great_person','surgeon'
GE,WR,AR,MU,EN,ME,SC,RE=['visitor_'+n for n in (
    'general','writer','artist','musician','engineer','merchant','scientist','scientist_renaissance')]
GOLD='c99540'
FLAX='ecd8ac'
IVORY='f2e8ce'
WALNUT='674026'
BRONZE='a26a2e'
BROWN='4c2d22'
# Outer cloth, lining, shoulder wrap, border, belt, sleeve, hem and wrap lengths.
CLOTH={
 MI: ('e4d4ba','f9e9cc','762929','9b5c34','734328','e3d5bd',.155,.625),
 AP: ('fcf1d2','fffaec','e7c480','c29439','a47531','f3e3b8',.114,.201),
 IN: ('202d49','cbb48e','263657','a17941','623822','303d57',.116,.872),
 GU: ('efddbd','ffefca','de8125','b17637','bc6123','f4deb6',.136,.581),
 PR: ('563c58','ebd6ad','5c3859','c59656','945532','ddc89d',.169,.365),
 SU: ('796350','562922','324441','663c2a','4c3025','836f5e',.422,1.005),
 GE: ('85221d','eca861','ac231c','c68c38','663118','8e2920',.758,.494),
 WR: ('233756','d7c4a0','344865','947145','44332e','283956',.154,.58),
 AR: ('8f291c','edb353','c4965e','dc9d44','954124','f0d6a4',.046,.533),
 MU: ('345238','ead7ac','314930','bd8949','5b4028','395539',.775,.593),
 EN: ('bf7830','f4ddb7','cf8b37','754220','733f24','efd6ae',.516,.611),
 ME: ('8a262a','c27838','8e242a','dc9b40','723d22','902528',.284,.417),
 SC: ('1c4e55','ecdac0','194951','b58f48','765335','d8c5a6',.17,.215),
 RE: ('592e24','42281e','652c2d','aa7942','482822','66372f',.399,.59)}

# Grip positions are in metres. The forward direction is negative Y.
def guide(k):
    free=(0,-1,.1)
    defaults=((-.315,-.15,.862),(.327,-.128,.866))
    post=(.032,-.022,1)
    cane=(.337,-.24,1.163)
    palm=(-.216,-.282,1.002)
    ink=(.776,-.018,.646)
    cases={
      MI:(palm,cane,(-.22,.078,1),post,''),
      AP:((-.197,-.288,1.074),(.356,-.26,1.208),(-.25,.065,1),post,''),
      IN:((-.345,-.223,.915),(.179,-.307,1.127),(.91,-.32,.29),(.39,.04,1),''),
      GU:((-.151,-.343,1.019),(.348,-.232,1.095),(.4,-.16,1),post,''),
      PR:((-.139,-.33,1.145),(.336,-.228,1.173),ink,post,''),
      SU:((-.362,-.112,.832),defaults[1],(.15,-1,.012),free,'L'),
      GE:((-.311,-.151,.859),defaults[1],(.22,-.816,.467),free,'L'),
      WR:((-.13,-.335,1.203),(.167,-.343,1.005),(-.352,.062,.938),(.924,.047,.383),''),
      AR:((-.164,-.366,1.14),(.197,-.337,1.096),(.535,.102,.851),(.212,-.966,.131),''),
      MU:((-.057,-.428,1.181),(.324,-.34,1.327),(.278,-.076,.959),(.774,.058,.634),'R'),
      EN:((-.173,-.336,1.105),(.253,-.342,1.131),(.263,.191,.944),(.16,-.165,.968),''),
      ME:((-.204,-.301,1.085),(.334,-.168,.923),(-.32,.065,1),(.1,-1,.05),''),
      SC:((-.183,-.298,1.123),(.349,-.25,1.326),(-.34,.075,1),(.22,-.14,1),''),
      RE:((-.096,-.321,1.144),(.296,-.09,.866),(.928,.063,.378),free,'L')}
    r,l,a,b,e=cases[k]
    return r,l,V(a),V(b),e

def pole(k,side):
    if k==MU and side=='R':return V((-.89,-1.13,.498))
    if (k in (MI,AP,ME,SC) and side=='R') or (k==IN and side=='L'):
        return V((.51 if side=='L' else -.51,.15,-1))
    r,l,*_=guide(k)
    s=1 if side=='L' else -1
    pos=l if s==1 else r
    return V((s*.75,-.3,-1)) if pos[1]<-.286 else V((s*.76,.54,-.87))

def cuirass(x,z,bell=exp):
    """Shared relief in metres for the forged front and its baked highlights."""
    u=abs(x)
    pectoral=bell(-((u-.089)/.079)**4-((z-1.314-.14*u)/.055)**4)
    line=bell(-(x/.009)**2-((z-1.25)/.143)**4)
    relief=.032*pectoral-.007*line
    for i in range(3):
        centre=1.238-.054*i-.15*u
        relief+=.019*bell(-((u-.047)/.041)**2-((z-centre)/.024)**2)
        relief+=.009*bell(-((u-.116)/.029)**2-((z-centre-.68*(u-.12))/.024)**2)
    return relief

def paint(k,x,y,z,rough,metal,color,height,codes):
    # Narrow jacquard motifs woven on borders. Keep plain linen free of gold.
    a=np.arctan2(x,-y-.021)
    stripe=(codes==24)
    body=(codes==25)
    drape=(codes==26)
    buckle=(codes==27)
    if k==GE:
        front=body&(y<-.06)&(z>1.04)
        relief=cuirass(x[front],z[front],np.exp)
        metal[body]=.68
        rough[body]=.455
        color[body]*=np.array([.87,.81,.78],'f')
        color[front]*=(.9+10*relief[:,None])
        height[front]+=13*relief
        rough[front]-=2.4*relief
    cloth=drape if k==GE else body|drape
    u=x[cloth]+.68*y[cloth]
    v=z[cloth]
    if k in (MI,IN,GU,SU,SC,GE,EN):
        # A coarse slub runs underneath the finer all-over weave.
        rib=np.sin(287*v+2.7*np.sin(35*u))*np.cos(221*u-82*v)
        slub=np.sin(513*u+7*np.sin(11*v))
        height[cloth]+=.047*rib+.022*slub
        color[cloth]*=1+.061*rib[:,None]+.039*slub[:,None]
        rough[cloth]+=.03*slub
    else:
        weave=.5+.5*np.sin(118*v+6*np.sin(42*x[cloth]))*np.sin(78*u)
        field=weave**4
        height[cloth]+=field*.057
        color[cloth]*=1+.2*field[:,None]
    if k in (AR,ME,MU):
        # Gold quatrefoils concentrate at the skirt, lapels and neckline.
        hem=CLOTH[k][6]
        panel=(body&((z<hem+.283)|((z>1.09)&(y<-.088))))|(drape&(z<CLOTH[k][7]+.162))
        s,t=a[panel]*10/np.pi,(z[panel]-hem)*11
        s,t=(s+.5*(np.floor(t)%2))%1-.5,t%1-.5
        petal=np.hypot(s,t)-.26-.105*np.cos(4*np.arctan2(t,s))
        thread=np.exp(-(petal/.061)**2)+np.exp(-110*(s*s+t*t))
        color[panel]+=(np.array([.92,.54,.176],'f')-color[panel])*(.73*thread[:,None])
        height[panel]+=.082*thread
        metal[panel]+=.27*thread
    pattern=np.abs(np.cos(26*a)+np.cos(z*93))
    braid=((np.abs(pattern-.93)<.21)|(pattern>1.81))&stripe
    height+=.063*braid+.027*stripe*np.cos(68*a+385*z)
    color[braid]=color[braid]*.39+np.array([.96,.653,.236])*.61
    metal[braid]=.47
    rough[braid]=.46
    metal[buckle]=.78
    rough[buckle]=.39

def finish(ob,n):
    ob['r51_surface']='silk'+str(n)
    return ob

class Robes:
    def __init__(self,c):
        self.c=c
        self.key=k=c.key
        self.low=c.low
        self.n=26 if self.low else 60
        self.t=Tailor(c)
        self.cloth,self.lining,self.wrap,self.edge,self.sash,self.cuff,self.bottom,self.end=CLOTH[k]
        self.bind=fabric_bend if k in COATS else trunk_bind
        self.full=k in (MI,AP,IN,PR,GU,AR,SC,WR)
        self.open=k in (IN,PR,WR,AR,EN,ME,RE,SU,SC,MU)
        size={GE:(.222,.188,.197),ME:(.223,.197,.211),AR:(.177,.142,.196),
              WR:(.19,.166,.182),MU:(.194,.165,.182)}.get(k,(.203,.173,.192))
        top,belt,seat=size
        depth=.124 if k==AR else .15 if k in (GE,ME) else .136
        flare=.331 if k==AR else .246 if self.full else .237 if k==ME else seat+.022
        self.rows=[(self.bottom,flare,.247 if k==AR else .186 if self.full else .158,-.035),
          ((self.bottom+.869)*.5,flare*.62+seat*.38,.179 if self.full else .149,-.024),
          (.881,seat+.004,.139,-.024),(.933,seat,.133,-.021),
          (1.036,belt,.125 if k!=AR else .095,-.029),(1.10,belt+.003,.128,-.03),
          (1.189,top-.013,depth,-.032),(1.278,top,depth+.011,-.04),
          (1.348,top+.006,depth,-.029),(1.405,top+.011,.113,-.023),
          (1.433,top-.033,.101,-.023),(1.469,.077,.08,-.037)]
    def point(self,z,a,d=0):
        w,l,cy=[np.interp(z,[r[0] for r in self.rows],[r[j] for r in self.rows]) for j in (1,2,3)]
        f=smooth(z,1.03,self.bottom)
        folds=12 if self.key==AR else 10
        wavy=.003*sin(9*a-z*7)+.007*sin(folds*a+z*5+.34*sin(14*z))+.005*cos(2*folds*a+.41*sin(18*z))
        ease=.0032*sin(7*a+z*40)*smooth(z,1.41,1.07)
        waist=.0048*cos(119*z+1.8*sin(3*a))*exp(-((z-1.053)/.092)**2)
        train=.007*sin(13*a+1.6*sin(5*z))*smooth(z,1.069,.828)
        if self.key==GU:
            # Ease the longitudinal folds over the thighs before the cloth falls free.
            thigh=exp(-((z-.78)/.14)**2)*max(0,cos(a))**2
            train*=1-.8*thigh
            ease*=1-.8*thigh
        v=wavy*f+ease+d+(waist+train if self.key!=GE else 0)
        pt=V(((w+v)*sin(a),cy-(l+v)*cos(a),z))
        if self.key==GE and cos(a)>0 and z>1.02:
            pt.y-=cuirass(pt.x,z)
        return pt
    def front(self,z,x,d=.004):
        width=np.interp(z,[r[0] for r in self.rows],[r[1] for r in self.rows])
        return self.point(z,asin(clamp(abs(x)/width))*(-1 if x<0 else 1),d)
    def band(self,z,w,col,r=.006,metal=False):
        p=Patch(self.c)
        p.grid(3,self.n,lambda u,t:self.point(z+u*w,t*tau,r+.002*sin(pi*u)),col,self.bind,True)
        finish(p.flush('Embroidered border %.3f'%z,'belt' if z>.925 else 'seams'),3 if metal else 0)
    def dress(self):
        k,c=self.key,self.c
        p=Patch(c)
        def cloth(u,t):
            z=curve(self.rows,u)[0]
            a=t*tau
            q=self.point(z,a)
            q.z+=.008*sin(7*a)*((1-u)**5)
            if k==AR:q.z-=.111*min(1,max(0,cos(a))**5*3.02)*smooth(z,1.24,1.47)
            q.z-=smooth(z,1.36,1.469)*max(0,cos(a))**3*(.042 if k!=AR else .031)
            return q
        def dye(u,t):
            a=t*tau
            val=.94+.09*cos(12*a+2*u)+.09*cos(29*a-3*u)*(1-u)+u*.08
            return rgb('b27e40' if k==GE else self.cloth)*val
        p.grid(16 if self.low else 48 if k==GE else 38,self.n,cloth,dye,self.bind,True)
        if k not in (WR,EN,ME):
            # Cull only the fully enclosed central back below the gathered yoke.
            def covered(i):
                x,y,z=p.v[i]
                return 1.211<z<1.401 and abs(x)<.083 and y>.025
            p.f=[face for face in p.f if not all(covered(i) for i in face)]
        finish(p.flush('Woven body | '+k,'metal' if k==GE else 'shirt',metal=.65 if k==GE else 0),1)
        if k!=GE:
            self.band(self.bottom+.009,.067 if k in (AP,AR,ME) else .034,self.edge,.014)
            if k in (AP,AR,ME,MI,PR):self.band(self.bottom+.094,.012,self.edge,.011)
        if k==SC:
            # One continuous linen panel with woven selvages. The belt sits over both layers.
            count=10 if self.low else 16
            def vest(u,t):
                z=self.bottom+.003+(1.435-self.bottom-.003)*u
                width=.554+.122*smooth(z,.992,self.bottom)+.23*smooth(z,1.13,1.43)
                return self.point(z,(t*2-1)*width,.024+.006*smooth(z,1.063,1.31))
            def lining(u,t):
                return self.edge if min(t,1-t)<.073 else self.lining
            p.grid(21 if self.low else 33,count,vest,lining,self.bind)
            finish(p.flush('Folded fronts','tailoring'),1)['r51_keep']=True
        elif self.open or k in (MI,AP):
            for h in (-1,1):
                def inset(u,t):
                    upper=1.311 if k==AR else 1.435
                    z=self.bottom+.003+(upper-self.bottom)*u
                    if k==SU:z+=.069*(1-u)
                    width={SU:.91,SC:.554,ME:.391,MU:.377,IN:.338,WR:.235,RE:.235}.get(k,.36)
                    if k==SU:width-=.556*smooth(z,1.057,1.36)
                    if k==AR:width*=.392+.507*smooth(z,1.054,.25)
                    a=width+.122*smooth(z,.992,self.bottom)+.23*smooth(z,1.13,1.43)
                    if k in (WR,AR,EN):return self.point(z,h*a*t,.009+.027*smooth(z,1.021,.805))
                    return self.point(z,h*a*t,.009+.012*smooth(z,1.02,.775))
                def edge(u,t):
                    pt=inset(u,.91+t*.295)
                    pt.y-=.009
                    return pt
                if k not in (MI,AP):
                    p.grid(21 if k in (WR,AR,EN) else 15,5 if k in (WR,AR,EN) else 4,inset,
                           '2f4262' if k==WR else self.lining,self.bind,False,h<0)
                if k!=WR:p.grid(20,2,edge,self.edge,self.bind,False,h<0)
            finish(p.flush('Folded fronts','tailoring'),0 if k in (AR,ME,AP) else 1)
        if k in (MI,AP):
            for h in (-1,1):
                def stole(u,t):
                    z=self.bottom+.054+u*(1.389-self.bottom)
                    return self.point(z,h*(.117+.411*t),.018)
                p.grid(15,5,stole,self.wrap,self.bind,False,h<0)
                for s in (0,.919):
                    p.grid(15,1,lambda u,t:stole(u,s+.08*t)-Y*.003,GOLD,self.bind,False,h<0)
            finish(p.flush('Woven stole','tailoring'),0)
        if k==WR:
            def inset(u,t):
                z=1.309+.135*u
                return self.front(z,(t-.5)*(.014+.161*u),.017)
            p.grid(9,5,inset,'e8dac0',BACK)
            for h in (-1,1):
                def collar(u,t):
                    z=1.447-(.152 if h<0 else .345)*u
                    x=(-.099+.093*u) if h<0 else (.099-.246*u)
                    depth=(.022 if h<0 else .035)+.006*sin(pi*t)
                    return self.front(z,x+h*.064*(t-.5),depth)
                p.grid(14,5,collar,'3a537c',BACK,False,h>0)
                p.grid(14,1,lambda u,t:collar(u,.057+t*.13)-Y*.004,'d2b58c',BACK)
                p.grid(14,2,lambda u,t:collar(u,.0)+Y*.014*t,'142538',BACK)
            finish(p.flush('Crossed silk collar','seams'),1)
        if k==AR:
            p.grid(3,12,lambda u,t:self.front(1.297+.042*u,(t-.5)*.234,.042),'b9691f',BACK)
            for h in (-1,1):
                p.grid(12,4,lambda u,t:self.front(1.301+.128*u,h*(.08+.058*t+.02*u),.033),self.cloth,BACK)
            for j in range(9):
                p.badge(self.front(1.318,(j-4)*.023,.049),.006,'eac58a',BACK)
            finish(p.flush('Square neck | embroidered binding','tailoring'),0)
        wide=.087 if k in (ME,EN,WR,IN) else .06
        if k not in (GU,AP):self.band(1.06-wide*.5,wide,self.sash,.047 if k==SC else .023)
        if k in (WR,EN,MI,SU,PR,GE,RE,ME,AR,MU):
            anchor=self.front(1.056,.005,.032)
            p.box(anchor,X*.034,Y*.008,Z*.022,GOLD,BACK)
            p.box(anchor-Y*.008,X*.022,Y*.003,Z*.015,self.sash,BACK)
            p.badge(anchor-Y*.013,.012,'64987a' if k==WR else GOLD,BACK)
            if k in (ME,WR,EN,PR,AR):
                for h in (-1,1):
                    def tassel(u,t):
                        z=1.048-u*(.171+.04*h)
                        return self.point(z,h*(.154+.221*u+.12*(t-.5)),.036 if k==WR else .027)
                    p.grid(8,1,tassel,self.sash,PELVIS)
                    p.badge(tassel(1,.5)-Y*.006,.016,'91bd97' if k==WR else GOLD,PELVIS)
                    if k==WR:
                        for j in range(-3,4):
                            q=tassel(1,.5)-Y*.008
                            p.rod(q,q+V((j*.005,-.003,-.095+.007*abs(j))),.0029,
                                  '763124' if j%2 else 'a94130',PELVIS,4)
            finish(p.flush('Clasp and hung ribbon','trim'),0)

    def foundation(self):
        t,k,c=self.t,self.key,self.c
        x,y,z=t.fit.T
        head=((z>1.443)&(abs(x)<.102))|(z>1.487)
        if k==AR:
            head|=((z>1.31)&(abs(x)<.108))|((z>1.401)&(abs(x)<.137))
            t.xyz=t.xyz.copy()
            for i in np.flatnonzero(head&(z<1.43)):
                t.xyz[i,1]+=.041*max(smooth(abs(x[i]),.065,.105),1-smooth(z[i],1.301,1.355))
        hands=t.hand|(t.arm&(abs(x)>.485))
        if k==EN:hands|=t.arm&(abs(x)>.395)
        if k==GE:hands|=t.arm&(abs(x)>.265)
        if k in (GE,GU):
            hands|=(z<(.824 if k==GE else .192))
            t.xyz=t.xyz.copy()
            # Keep the upper thighs inside the overlapping tabs.
            mask=(z>.621)&(z<.853)
            t.xyz[mask,0]*=1-.205*np.clip((z[mask]-.621)/.115,0,1)
            t.xyz[mask,1]+=(t.xyz[mask,1]+.025)*(-.344*np.clip((z[mask]-.621)/.125,0,1))
        t.skin(hands,head)
        if k in (GE,GU):
            from hidework import Foot
            Foot.sandals(self)
            return
        for side,h in SIDES:
            foot='DEF-foot.'+side
            ankle=c.p(foot)
            toe=c.tip('DEF-toe.'+side)
            knee=c.p('DEF-shin.'+side)
            forward=norm(V((toe.x-ankle.x,toe.y-ankle.y,0)))
            across=Z.cross(forward)
            boot=k in (SU,EN,RE,MU)
            raw='49291e' if boot else '54321e' if k in (MI,AP,SC) else '332320'
            p=Part(c,'Hand sewn shoes.'+side,foot)
            origin=V((ankle.x,ankle.y,0))
            rings=[]
            for z,w,l,mid in [(0,.046,.128,.065),(.014,.053,.131,.065),(.023,.053,.13,.064),
                              (.049,.05,.125,.06),(.064,.048,.10,.046),(.085,.046,.069,.025),(.106,.044,.056,.009)]:
                rings.append([origin+across*(w*cos(a)*(1+.09*sin(a)))+
                    forward*(mid-l*sin(a))+Z*(z+.006*max(0,-sin(a))**7) for a in angles(p.n(18,10))])
            p.grid(rings,['261913','3d2419','95623d',raw,tint(raw,1.12),raw,raw],True,True)
            if k in (MU,RE,AR,WR):
                q=origin+forward*.086+Z*.073
                p.box(q,across*.016,forward*.009,Z*.003,GOLD)
            shell(p,'boots',False,'hide')
            def axis(z):
                if z<knee.z:
                    q=ankle.lerp(knee,clamp((z-ankle.z)/(knee.z-ankle.z)))
                else:
                    a=c.p('DEF-thigh.'+side)
                    q=knee.lerp(a,clamp((z-knee.z)/(a.z-knee.z)))
                q.z=z
                return q
            if self.bottom<.083:continue
            length=self.bottom+.094
            rows=[(.074,.044),(.117,.045),(.144,.044),(.194,.049),(.291,.058),
                  (.367,.061),(.43,.055),(.49,.056),(.559,.067),(.645,.071),(.744,.081),(.906,.076)]
            rows=[(z,r) for z,r in rows if z<length]+[(length,.06)]
            if boot:rows=[(.304,.064),(.343,.061),(.386,.071),(.447,.062),(.486,.061),(.57,.073),(.641,.082)]
            if k==MU:rows=[(.304,.062),(.434,.056),(.514,.058),(.532,.069),(.551,.07),(.589,.083),
                           (.676,.092),(.716,.094),(.778,.084),(.844,.073)]
            p=Patch(c)
            def tights(u,t):
                z,r=curve(rows,u)
                q=axis(z)
                a=t*tau
                f=smooth(z,self.bottom-.122,self.bottom)
                q.x*=1-.151*f
                q.y+=(q.y+.032)*(-.62*f)
                r*=1-.265*f
                if k==MU:r+=.006*sin(9*a+4*z)*smooth(z,.532,.61)*(1-f)
                elif k==RE:r+=.004*sin(6*a+z*83)*(1-f)
                return q+V((sin(a)*r,-cos(a)*r*1.23,0))
            def bind(q):
                f=smooth(q.z,knee.z-.073,knee.z+.063)
                return {'DEF-shin.'+side:1-f,'DEF-thigh.'+side:f}
            def stocking(u,t):
                if k!=MU:return rgb('482d24')
                z=curve(rows,u)[0]
                if .518<z<.555:return rgb('bd8542')
                return rgb('4b482c')*(1+.26*cos(9*t*tau+4*z))
            p.grid(12 if self.low else 22,10 if self.low else 21,tights,stocking,bind,True)
            p.flush('Stockings.'+side,'trousers')
            if boot:
                p=Part(c,'Hide upper.'+side,'DEF-shin.'+side)
                rows=[(.075,.047),(.09,.053),(.118,.051),(.137,.056),(.149,.051),
                      (.203,.06),(.243,.063),(.321,.077),(.337,.08),(.349,.075)]
                p.grid([[axis(z)+V((sin(a)*r,-cos(a)*r*1.134,0)) for a in angles(p.n(16,9))] for z,r in rows],
                       [tint(raw,f) for f in [1,.8,1.1,1.32,.71,1,1.14,1,.79,1.23]],True)
                shell(p,'boots',False,'hide')
                if k in (RE,MU):
                    p=Part(c,'Folded boot tops.'+side,'DEF-shin.'+side)
                    for z,r in [(.137,.059),(.31,.081)]:
                        p.lathe(axis(z),Z,[(0,r,r*1.15,'382419'),(.009,r+.004,r*1.17,'724532'),
                             (.024,r+.006,r*1.19,'855332'),(.028,r+.006,r*1.19,'ae7548')],p.n(14,9),cap=False)
                        p.box(axis(z)+X*h*(r+.005)+Z*.014,X*.004,Y*.014,Z*.01,'bd8b4f')
                    shell(p,'boots',False,'hide')

    def sleeves(self):
        c,k=self.c,self.key
        for side,h in SIDES:
            sh,el,wr=[c.p('DEF-'+name+'.'+side) for name in ('upper_arm','forearm','hand')]
            uaxis=norm(el-sh)
            laxis=norm(wr-el)
            # Cross-sections blend across the elbow and rotate around the bend plane.
            transverse=norm(uaxis.cross(laxis))
            wide=k in (WR,AP,MI,PR,IN,SC,GU)
            p=Patch(c)
            def ring(u,t,offset=0):
                a=t*tau
                axis=norm(uaxis.lerp(laxis,smooth(u,.365,.625)))
                normal=norm(axis.cross(transverse))
                pt=sh.lerp(el,u*2) if u<.5 else el.lerp(wr,(u-.5)*2)
                pt+=X*h*(-.052*(max(0,1-u/.14))**2)
                pt+=Z*.011*max(0,1-u/.095)**2
                radial=transverse*cos(a)+normal*sin(a)
                radius=np.interp(u,[0,.08,.14,.25,.387,.5,.61,.78,.9,1],
                                       [.064,.073,.075,.071,.064,.058,.062,.054,.049,.041])
                # Compressed folds on the elbow, soft ease along the hanging seam.
                ruffle=.0042*sin(78*u+2.5*sin(a))*exp(-((u-.51)/.121)**2)
                ruffle+=.0028*sin(7*a+5*u)+.002*sin(37*u+3*sin(a))
                hem=smooth(u,.22,.87)
                drop=(.116 if k==WR else .059 if wide else .018)*hem
                lower=clamp((1-radial.z)*.5)
                if wide:
                    radius+=.003+(.022 if k==WR else .009)*hem
                elif k==AR:
                    radius+=.009*sin(pi*smooth(u,.256,.93))
                pt+=radial*(radius+ruffle+offset)-Z*drop*lower**1.45
                return pt
            def bind_at(u):
                elbow=smooth(u,.38,.598)
                return {'DEF-upper_arm.'+side:1-elbow,'DEF-forearm.'+side:elbow}
            def piece(a,b,col,offset,rows,name,trim=False):
                first=len(p.w)
                around=12 if self.low else 24
                n=max(1,rows//2) if self.low else rows
                p.grid(n,around,lambda u,t:ring(a+(b-a)*u,t,offset),
                       lambda u,t:rgb(col)*(.97+.084*cos(13*pi*t+u)),BACK,True)
                for j in range(n+1):
                    w=bind_at(a+(b-a)*j/n)
                    for i in range(around):p.w[first+j*around+i]=w
                ob=p.flush(name+'.'+side,'seams' if trim else 'shirt')
                if trim:finish(ob,0)
            stop=.301 if k==GE else .611 if k==EN else .942 if wide else .961
            piece(0,stop,self.cuff,0,22,'Sleeve')
            if wide:
                # Shaded turned-back lining at the wrist opening.
                def lining(u,t):
                    radial=transverse*cos(t*tau)+laxis.cross(transverse)*sin(t*tau)
                    return ring(stop,t,.003).lerp(wr+radial*.032,u)
                p.grid(3,12 if self.low else 24,lining,tint(self.cuff,.58),'DEF-forearm.'+side,True)
                p.flush('Wrist lining.'+side,'tailoring')
            bridge=Part(c,'Bias inset.'+side,'DEF-upper_arm.'+side)
            shoulder=sh-X*h*.019
            colour=self.cloth if k in (AR,MU,WR,EN,ME) else self.wrap
            bridge.lathe(shoulder,Z,[(z,w,w,colour) for z,w in [(-.094,.061),(-.04,.084),(.013,.078),(.039,.064),(.059,.038),(.063,.009)]],bridge.n(16,9))
            shell(bridge,'shirt')
            piece(stop-.063,stop+.009,self.edge if k!=RE else IVORY,.005,3,'Turned cuff',True)
            piece(stop-.079,stop-.067,self.sash,.005,1,'Cuff seam',True)
            if k in (AR,MU):
                def puff(u,t):
                    a=t*tau
                    q=ring(.31*u,t,.005+.012*sin(pi*u)+.004*sin(a*10)*sin(pi*u))
                    if k==AR:q+=Z*.009*sin(pi*u)
                    return q
                p.grid(7 if self.low else 14,16 if self.low else 39,puff,
                       lambda u,t:rgb(self.cloth)*(.9+.21*sin(t*20*pi)), 'DEF-upper_arm.'+side,True)
                finish(p.flush('Slashed oversleeve.'+side,'tailoring'),1)
                piece(.286,.325,self.edge,.011,2,'Gold piping',True)
            if k==GE:
                # Pteruges follow the upper arm with short overlapping leather tongues.
                for j in range(10):
                    def tab(u,t):
                        tip=.345-.035*abs(2*t-1)**2
                        return ring(.046+(tip-.046)*u,(j+.96*t)/10,.012+.009*u)
                    p.grid(5,4,tab,'592819' if j%2 else '713723','DEF-upper_arm.'+side)
                    p.grid(1,4,lambda u,t:tab(.889+.062*u,t)+norm(tab(.91,t)-sh.lerp(el,.604))*.003,
                           'c18d47','DEF-upper_arm.'+side)
                shell_tabs=p.flush('Leather shoulder tabs.'+side,'shirt')
                shell_tabs['r51_surface']='hide'
                p=Part(c,'Gilded wristguard.'+side,'DEF-forearm.'+side,.62,.47)
                p.lathe(el,laxis,[(s,w,w*1.03,col) for s,w,col in [
                    (.083,.061,GOLD),(.104,.061,BROWN),(.124,.058,'74371b'),(.211,.049,'663d23'),
                    (.216,.048,GOLD),(.23,.047,'bb7937')]],p.n(16,8),cap=False)
                shell(p,'metal')

    def mantle(self):
        c,k=self.c,self.key
        if k in (WR,EN,ME):return
        p=Patch(c)
        # Back cut, weighted below the belt with the same four-panel field as the robe.
        if k in (GE,AP,SC,MU,PR,AR,GU,IN,SU,MI,RE):
            start=1.411
            def cape(u,t):
                s=2*t-1
                f=(1-u)**2
                extra=.021*sin(17*s+u*4)+.01*sin(s*37-u*5)
                w=(.303 if k in (GE,AP,MU) else .247)+f*.031-.107*u**6
                x=s*w
                y=.189+.076*f+.049*sin(pi*u)-.099*s*s+extra-.108*u**7
                if k==AR:y+=.111*f
                z=self.end+(start-self.end)*u+abs(s)**2*(.143*f+.04*u)+.011*sin(12*s+u)
                # A pleat valley must stay outside the tunic even after LOD collapse.
                z+=smooth(u,.77,1)*(.043-.048*s*s-.008*sin(12*s+u))
                neck=smooth(z,1.349,1.465)
                valley=.137-.023*s*s-.053*neck+.003*sin(15*s+3*u)
                if k==GE:valley+=.014
                if k==AR:valley-=.005
                y=max(y,valley)
                return V((x,y,z))
            p.grid(10 if self.low else 23,21 if self.low else 56,cape,
              lambda u,t:rgb(self.wrap)*(.91+.14*cos(t*67+4*u)+.083*sin(u*32+t*15)),self.bind,False,True)
            finish(p.flush('Gathered mantle','tailoring'),2)
            p.grid(2,36,lambda u,t:cape(.051*u,t)+Y*.005,self.edge,self.bind,False,True)
            finish(p.flush('Mantle hem','seams'),0)
        if k==AR:return
        # A narrow bias-cut yoke rests on the clavicles and rolls down at the nape.
        # The front may part, but its two ends remain sewn onto the upper sleeves.
        aperture={AP:.68,GE:.84,GU:.8,RE:.96,MU:.79,SC:.62}.get(k,0.)
        depth={IN:.159,AP:.195,GU:.173,MI:.121,PR:.19,SC:.18,GE:.109,SU:.152,RE:.15,MU:.19}[k]
        def mantle(u,t):
            a=aperture+(tau-2*aperture)*t
            f=max(0,cos(a))
            rear=max(0,-cos(a))
            shoulder=sin(a)**2
            reach=1-(1-u)**2
            fold=sin(4.5*pi*u+1.8*sin(a*3))*sin(pi*u)
            z=1.478-.014*f-.026*shoulder*reach
            z-=u**1.55*(depth*f+.116*rear+.077*shoulder)
            z-=.01*sin(2*a+.6)*u+.006*fold
            w=.088+.178*reach+.004*fold
            length=.101+(.111+.014*rear)*reach+.007*fold
            return V((w*sin(a),-.026-length*cos(a),z))
        wrap=not aperture
        p.grid(10 if self.low else 19,self.n,mantle,
               lambda u,t:rgb(self.wrap)*(.934+.094*cos(14*u+1.8*sin(t*18))),BACK,wrap,True)
        finish(p.flush('Fitted shoulder mantle','tailoring'),2)
        def hem(u,t):
            a=aperture+(tau-2*aperture)*t
            return mantle(.932+.068*u,t)+V((.004*sin(a),-.004*cos(a),.001))
        p.grid(2,self.n,hem,self.edge if k not in (SU,MI,GU) else tint(self.wrap,1.21),BACK,wrap,True)
        if aperture:
            for h in (0,1):
                p.grid(12,1,lambda u,t:mantle(u,h+(.5-h)*.029*t)-Y*.004,self.edge,BACK)
        finish(p.flush('Stole piping','tailoring'),0)
        if k in (GE,AP,PR,SC,RE,MU):
            q=mantle(.64,.995 if aperture else .886)-Y*.006
            p.badge(q,.024,BRONZE,BACK)
            p.badge(q-Y*.004,.018,GOLD,BACK)
            p.badge(q-Y*.008,.009,'a02e1c',BACK)
            finish(p.flush('Cloak clasp','trim'),3)
        if k in (PR,GU):self.cascade()
        if k==GU:self.mala()

    def mala(self):
        # String the necklace along the chest, dropping to a single large guru bead.
        p=Part(self.c,'Sandalwood mala',BACK)
        n=p.n(43,29)
        def path(t):
            return self.front(1.105+.323*abs(t)**1.45,.106*t,.017-.006*abs(t))
        for j in range(n):
            t=(2*j+1)/n-1
            q=path(t)
            axis=norm(path(t+.01)-path(t-.01))
            r=.016 if j==n//2 else .011
            col='3e2117' if j%7 else '76391c'
            p.lathe(q,axis,[(-r,.005,.005,col),(0,r,r,col),(r,.005,.005,col)],p.n(7,5),cap=False)
            if j:p.rod(prev,q,.003,'402014',4,False)
            prev=q
        p.lathe(path(0),-Z,[(.008,.005,.005,GOLD),(.02,.009,.009,'732119'),(.062,.014,.012,'9f331f')],p.n(8,5))
        shell(p,'trim',False,'wood')

    def cascade(self):
        c,k=self.c,self.key
        p=Patch(c)
        if k in (PR,GU):
            # Diagonal cascade leaves the wrists free.
            for h in ((1,-1) if k==PR else (-1,)):
                def fall(u,t):
                    z=.482+.88*u+.084*t
                    d=.026+.016*sin(4*pi*t-.93*u)+.025*(1-u)**3
                    a=.62+.93*t+.39*cos(u*pi/2)-.17*sin(2*pi*u)
                    return self.point(z,h*a,d)
                p.grid(16,12,fall,self.wrap,self.bind,False,h<0)
                p.grid(16,1,lambda u,t:fall(u,t*.047)-Y*.003,self.edge,self.bind,False,h<0)
            finish(p.flush('Cascade folds','tailoring'),2)

    def headgear(self):
        c,k=self.c,self.key
        if k in (MI,SC,SU,WR):return
        eye=c.dims['eye']
        center=V((0,-.042,eye.z))
        p=Patch(c)
        if k in (GU,ME,EN):
            saffron={GU:'e28923',ME:'932327',EN:'e4d2ad'}[k]
            # Oblique wrapping cloth, with the topmost end tucked behind the ear.
            base=Part(c,'Folded crown foundation',HEAD)
            base.lathe(center,Z,[(z,w,d,saffron) for z,w,d in [
                (.042,.095,.117),(.068,.11,.129),(.115,.114,.124),(.151 if k==EN else .147,.086,.101),(.166 if k==EN else .159,.041,.051)]],base.n(24,13))
            shell(base,'tailoring')
            for j in range(5):
                axis=(-1)**j
                def pleat(u,t):
                    a=t*tau
                    z=.038+j*.016+u*.053+axis*.031*sin(a+.12*j)+.01*cos(2*a+.8*j)
                    if k==EN:z-=.81*max(0,z-.134)
                    w=.112+.008*sin(pi*u)-.009*max(0,j-3)*u+.002*j
                    d=.135+.008*sin(pi*u)+.001*j
                    return center+V((w*sin(a),-d*cos(a),z))
                p.grid(4,16 if self.low else 41,pleat,tint(saffron,[1.09,.91,.99,.84,1.02][j]),HEAD,True)
                if not self.low:
                    p.grid(1,32,lambda u,t:pleat(.079*u,t)+V((.002*sin(t*tau),-.002*cos(t*tau),0)),
                        tint(saffron,1.23),HEAD,True)
            p.flush('Bias folded turban','tailoring')
        elif k in (IN,PR,AR):
            col={IN:'343044',PR:'ead9bb',AR:'e4cda5'}[k]
            if k==AR:
                # Lace net lies over the bun, leaving the temples free.
                def net(u,t):
                    a=(t-.5)*3.747
                    z=1.499+.252*u
                    r=sqrt(max(.02,1-((z-1.619)/.147)**2))
                    return V((.115*r*sin(a),-.033+.153*r*cos(a)+.066*(1-u)**3,z))
                p.grid(8,17,net,col,HEAD)
                for j in range(2 if self.low else 5):
                    p.grid(8,1,lambda u,t:net(u,j*.21+.021*t)+Y*.003,GOLD,HEAD)
                p.flush('Lace veil','tailoring')
                return
            def hood(u,t):
                # Horseshoe-shaped opening sewn into the face of a gathered cowl.
                a=t*pi
                profile=[(1.411,.178,.145,-.089,.171),
                         (1.45,.151,.131,-.082,.172),(1.479,.133,.127,-.084,.201),
                         (1.527,.126,.138,-.118,.223),(1.607,.116,.132,-.133,.208),
                         (1.68,.114,.142,-.162,.143),(1.724,.103,.143,-.17,.089),
                         (1.756,.082,.112,-.166,.029),(1.772,.054,.079,-.133,.011),
                         (1.778,.026,.038,-.089,.004),(1.779,.004,.006,-.057,.001)]
                z,w,d,front,gap=curve(profile,u)
                a=(pi-gap*pi)+(t*2-1)*(pi-gap*pi)+gap*pi
                fold=(.007*sin(9*a+.53*cos(7*u))+.003*sin(17*a+2*u))*(1-u**3)
                y=(front+.009+.019*(1-u)) + (1-cos(a))*d
                return V(((w+fold)*sin(a)+.009*u**3,y+fold*cos(a),z+.006*sin(6*a)*(1-u**3)))
            # Side panels under tension leave extra room for the ears.
            p.grid(13 if self.low else 30,20 if self.low else 48,hood,
                   lambda u,t:rgb(col)*(.95+.126*sin(t*47+u)),HEAD)
            for h in (1,-1):
                p.grid(15,2,lambda u,t:hood(u,(1-t*.029) if h>0 else t*.029)-Y*.003,
                       GOLD if k==IN else 'dac69b',HEAD)
                p.grid(15,3,lambda u,t:hood(u,1 if h>0 else 0)+V((-h*.007*t,.019*t,-.004*t)),
                       tint(col,.71),HEAD,False,h<0)
            finish(p.flush('Unstructured hood','tailoring'),2)
        elif k in (RE,MU):
            cloth='7d242a' if k==RE else '34482e'
            p=Part(c,'Soft velvet cap',HEAD)
            axis=norm(V((.185,.086,1)))
            p.lathe(center,axis,[(z,w,d,col) for z,w,d,col in [
                (.041,.099,.112,BROWN),(.049,.104,.12,GOLD),(.072,.111,.123,cloth),
                (.078,.143,.16,tint(cloth,.84)),(.107,.148,.169,cloth),(.139,.109,.125,tint(cloth,1.254)),
                (.145,.057,.077,cloth)]],p.n(27,13))
            shell(p,'tailoring')
            if k==MU:
                p=Patch(c)
                root=center+V((.093,.04,.072))
                def feather(u,t):
                    return root+V((.211*u,.139*u,.099*sin(pi*u)-.017*u)) + Z*(.089*sin(pi*u)**.7*(t-.5))
                p.grid(17,4,feather,lambda u,t:rgb(FLAX)*(.87+.19*cos(108*u-abs(t-.5)*5)),HEAD)
                p.grid(14,1,lambda u,t:feather(u,.439+t*.082)-Y*.003,'a67a41',HEAD)
                p.flush('Ostrich feather','trim')

        elif k==GE:
            helm=Part(c,'Bronze galea',HEAD,.74,.362)
            helm.lathe(center,Z,[(z,r,d,col) for z,r,d,col in [
                (.022,.104,.128,'73452a'),(.034,.111,.146,GOLD),(.042,.109,.139,BRONZE),
                (.075,.106,.133,'db9e45'),(.117,.086,.103,'b97830'),(.137,.05,.058,'d59439'),
                (.145,.015,.023,'deb765')]],helm.n(24,13))
            for h in (-1,1):
                q=center+V((.084*h,-.082,-.03))
                helm.box(q,V((.015*h,-.023,0)),V((.011*h,.007,0)),V((.015*h,.024,.076)),BRONZE)
                helm.rod(q-Y*.018,q-Y*.034,.014,GOLD)
            shell(helm,'metal')
            p=Patch(c)
            def crest(u,t):
                a=-1.074+2.72*t
                r=.139+u*(.106+.007*sin(51*t)+.004*sin(126*t))
                return center+V((0,r*sin(a),r*cos(a)))
            for h in (-1,1):
                p.grid(4,16 if self.low else 45,lambda u,t:crest(u,t)+X*h*(.011+u*.012),
                      lambda u,t:rgb('a9271c')*(.84+.25*cos(t*113)+u*.256),HEAD,False,h>0)
                # Staggered horsehair tips break up the radial silhouette.
                n=18 if self.low else 42
                for j in range(n):
                    def tuft(u,t):
                        a=(j+.48+.57*u+(t-.5)*(1-.78*u))/n
                        end=1.083+.133*(.5+.5*sin(13.3*j+h))
                        return crest(.54+u*(end-.54),a)+X*h*(.017+.014*u+.007*sin(5*j)*u)
                    p.grid(3,1,tuft,('922018','dc4932','b02a19')[j%3],HEAD,False,h>0)
            p.grid(2,33,lambda u,t:crest(1,t)+X*.046*(u-.5),'b73921',HEAD)
            p.flush('Horsehair crest','tailoring')
    def armour(self):
        c=self.c
        # Paired muscle lobes and flanged lower border on the cuirass.
        self.band(1.091,.033,GOLD,.011,True)
        for side,h in SIDES:
            p=Patch(c)
            def raised(u,t):
                z=1.161+.265*u
                return self.point(z,h*(.618+.24*t),.018)
            p.grid(7,3,raised,GOLD,BACK)
            p.badge(raised(.731,.46)-Y*.006,.026,'b88740',BACK)
            finish(p.flush('Shoulder fastening.'+side,'metal',metal=.77),3)
            foot=c.p('DEF-foot.'+side)
            knee=c.p('DEF-shin.'+side)
            def leg(u,t):
                a=t*tau
                pt=foot.lerp(knee,u)
                knee_cap=exp(-((u-.928)/.108)**2)
                r=.056+.029*sin(pi*u*.897)+.009*knee_cap+.006*sin(4*pi*u)
                pt+=V((sin(a)*r,-cos(a)*r*1.13,.051+.058*u))
                pt.z+=max(0,cos(a))*.053*u**3
                pt.y-=(.019*sin(pi*u)+.026*knee_cap)*max(0,cos(a))**15
                return pt
            p.grid(15,14 if self.low else 28,leg,BRONZE,'DEF-shin.'+side,True)
            p.grid(12,2,lambda u,t:leg(.074+.856*u,(t-.5)*.043)-Y*.005,'d2a352','DEF-shin.'+side)
            for off in (0,.902):
                p.grid(2,19,lambda u,t:leg(off+.09*u,t)+V((.005*sin(t*tau),-.005*cos(t*tau),0)),GOLD,
                       'DEF-shin.'+side,True)
            for s in [-1,1]:
                p.grid(9,1,lambda u,t:leg(.05+.912*u,s*(.113+.01*t))-Y*.008,'dfb850','DEF-shin.'+side)
            p.badge(leg(.832,.0)-Y*.012,.027,'eab455','DEF-shin.'+side)
            finish(p.flush('Repousse greave.'+side,'metal',metal=.62),3)
        p=Patch(c)
        for j in range(17):
            mid=tau*j/17
            bone='tasset_'+('left' if sin(mid)>0 else 'right') if abs(sin(mid))>abs(cos(mid)) else 'tasset_'+('front' if cos(mid)>0 else 'back')
            def flap(u,t):
                a=mid+.351*(t-.5)
                return V(((.249-.054*u)*sin(a),-.029-(.192-.042*u)*cos(a),
                          .734+.278*u+.031*abs(t-.5)*(1-u)+.016*abs(sin(a))))
            p.grid(5,3,flap,'763922' if j%2 else '873821',bone)
            dot=flap(.114,.5)
            outward=norm(V((sin(mid),-cos(mid),0)))
            p.badge(dot+outward*.005,.012,GOLD,bone,outward)
            p.grid(1,3,lambda u,t:flap(.069*u,t)+outward*.004,'d29d49',bone)
        p.flush('Hinged leather pteruges','tasset')
        self.gladius()

    def gladius(self):
        # Baldric loops lie on the right hip. The blade stays sheathed in this pose.
        p=Part(self.c,'Gladius and scabbard',PELVIS)
        origin=V((-.26,-.035,1.026))
        axis=norm(V((.072,-.227,1)))
        p.lathe(origin,axis,[(z,w,d,col) for z,w,d,col in [
            (-.467,.005,.009,'d0a05b'),(-.439,.015,.03,GOLD),(-.418,.014,.036,BRONZE),
            (-.412,.013,.032,'602419'),(-.173,.014,.034,'713423'),(-.166,.016,.036,GOLD),
            (-.155,.016,.036,GOLD),(-.15,.014,.033,'602419'),(-.033,.014,.036,'752518'),
            (-.029,.018,.04,GOLD),(-.009,.019,.04,BRONZE),(0,.018,.038,GOLD),
            (.006,.026,.057,'79391c'),(.019,.026,.054,GOLD),(.035,.016,.026,WALNUT),
            (.041,.014,.016,FLAX),(.11,.013,.016,'daae73'),(.119,.024,.026,BRONZE),
            (.142,.031,.031,GOLD),(.164,.017,.018,'95733e')]],p.n(12,7))
        for j in range(4):
            pt=origin+axis*(.052+.014*j)
            p.rod(pt,pt+axis*.004,.016,'7a411e',p.n(10,6))
        for h in (-1,1):
            p.ribbon([origin+Y*.028*h-axis*.039,origin+Y*.028*h+axis*.033,
                      origin+Y*.028*h+axis*.043+X*.048],Y*.009,.004,WALNUT,BRONZE)
        shell(p,'belt',False,'hide')

class Props:
    def __init__(self,c):
        self.c=c
        self.k=c.key
        self.lo=c.low

    def open(self,side,title,nom=.009,axis=None):
        self.side=side
        self.h=1 if side=='L' else -1
        self.p=p=Part(self.c,'Prop.'+side+'.'+title,'socket_'+side)
        self.origin,self.d,r=fitted_grip(self.c,side,nom,.058)
        return p,self.origin,self.d,r

    def done(self,end,surface='hide'):
        shell(self.p,'gear',False,surface)
        self.c.aim('tip_'+self.side,end)

    def staff(self):
        p,q,d,r=self.open('L','Walking staff',.013)
        head={AP:1.695,MI:1.625,PR:1.541,GU:1.484}[self.k]
        stop=(head-q.z)/d.z
        base=(.012-q.z)/d.z
        if self.lo and self.k==GU:r*=.70
        color='a9752c' if self.k==AP else '75401c'
        profile=[(base,.011,'6b4424'),(base+.028,.014,GOLD),(-.279,.014,color),
                 (-.075,r,color),(.077,r,'683524'),(.109,.016,GOLD),(.117,.014,'6a3115'),
                 (stop-.051,.016,color),(stop-.031,.019,GOLD),(stop-.016,.024,BRONZE),(stop,.019,GOLD)]
        p.lathe(q,d,[(z,w,w,col) for z,w,col in profile],p.n(13,8))
        end=q+d*stop
        if self.k==AP:
            center=end+d*.123
            for i,a in enumerate(angles(p.n(16,10))):
                v=X*cos(a)+d*sin(a)
                p.lathe(center,v,[(.057,.013,.013,GOLD),(.087,.015,.01,'e1af49'),
                     (.125 if i%2==0 else .103,.002,.003,GOLD)],p.n(6,4))
            for rad,z,col in [(.081,0,BRONZE),(.065,-.014,GOLD),(.038,-.023,'9d3a22'),(.023,-.027,'f4d276')]:
                p.rod(center+Y*(z+.01),center+Y*(z-.004),rad,col,p.n(18,11))
            end=center+X*.125
        else:
            p.lathe(end,d,[(z,w,w,col) for z,w,col in [(0,.018,GOLD),(.015,.032,BRONZE),
                 (.037,.036,GOLD),(.057,.029,'f2bf63'),(.068,.01,BRONZE)]],p.n(13,8))
            end+=d*.068
        self.done(end,'wood')

    def book(self,side):
        p,q,d,r=self.open(side,'Bound codex')
        # The forearm supports a tilted volume against the ribs. A short leather
        # grip passes through the curled fingers and rejoins the spine at both ends.
        edge=norm(d.cross(Y)*self.h+Y*(.127 if self.k in (AP,SC) else .018))
        edge=norm(edge-d*d.dot(edge))
        normal=norm(d.cross(edge))*self.h
        center=q+edge*.142+d*.041
        p.rod(q-d*.072,q+d*.072,r,'583221',p.n(9,5))
        for h in (-1,1):
            a=q+d*(.072*h)
            p.rod(a,a+edge*.068,.008,'875429',6)
        cover={AP:'722121',ME:'623523',SC:'552f1b'}.get(self.k,'56331f')
        p.box(center,edge*.082,d*.113,normal*.021,'d4bd88')
        p.box(center-edge*.078,edge*.011,d*.122,normal*.031,cover)
        for h in (-1,1):
            face=center+normal*h*.028
            p.box(face,edge*.088,d*.12,normal*.007,cover)
            face+=normal*h*.008
            for sign in (-1,1):
                p.box(face+edge*sign*.079,edge*.003,d*.112,normal*.002,GOLD)
                p.box(face+d*sign*.111,edge*.08,d*.003,normal*.002,GOLD)
                for a in (-1,1):
                    p.box(face+d*sign*.105+edge*.074*a,edge*.014,d*.014,normal*.003,'ba8747')
            if self.k in (MI,AP,IN):
                p.box(face,edge*.009,d*.063,normal*.004,GOLD)
                p.box(face+d*.021,edge*.043,d*.009,normal*.004,GOLD)
            else:
                p.box(face,edge*.048,d*.019,normal*.004,GOLD)
        self.done(center+d*.119+edge*.087-normal*.034)

    def roll(self,side):
        p,q,d,r=self.open(side,'Ivory scroll',.015)
        span=.176 if self.k not in (WR,PR) else .205
        p.lathe(q,d,[(v,w,w,col) for v,w,col in [
            (-span,.013,'ae813f'),(-span+.01,.032,'dac49b'),(-.106,.032,'e1cca3'),
            (-.087,.033,'8c4224'),(-.079,.024,GOLD),(-.061,r,'d8be84'),(.065,r,'decb98'),
            (.088,.029,'c4aa74'),(.101,.03,GOLD),(.114,.032,'efdfb7'),(span-.012,.034,'f4d598'),
            (span,.019,'8f5932')]],p.n(14,8))
        self.done(q+d*span,'wood')

    def brush(self):
        p,q,d,r=self.open('R','Sable brush',.006)
        p.lathe(q,d,[(v,w,w,col) for v,w,col in [
            (-.139,.001,'141316'),(-.133,.009,'231f18'),(-.106,.012,BROWN),(-.088,.009,GOLD),
            (-.078,.007,'ae792f'),(-.063,r,BROWN),(.061,r,'973325'),(.144,.005,WALNUT),
            (.17,.005,GOLD),(.174,.002,'80542d')]],p.n(11,7))
        self.done(q+d*.173,'wood')

    def palette(self):
        p,q,d,r=self.open('L','Pearwood palette',.009)
        up=norm(Z-.825*Y+X*.201)
        right=norm(up.cross(Y))*-1
        top=norm(up.cross(right))
        center=q+right*.092+top*(-.164)+up*.045
        p.rod(q-d*.065,q+d*.155,r,WALNUT)
        def pos(a,e):
            notch=.039*max(0,-cos(a))**4
            return center+(right*(.167*cos(a)+notch)+top*.121*sin(a))*e
        p.grid([[pos(a,1)+up*h*.009 for a in angles(p.n(32,16))] for h in (-1,1)],
               ['875127','bb803d'],True,True)
        for i,col in enumerate(('f34520','ffd422','e67a32','fff9e0','356ae7','36ae69','2c1947')):
            at=pos(-2.65+.695*i,.74)+up*.009
            p.lathe(at,up,[(0,.021,.024,col),(.009,.017,.016,col),(.015,.004,.004,col)],p.n(9,6))
        self.done(pos(0,1)+up*.009,'wood')

    def incense(self):
        p,q,d,r=self.open('R','Hanging censer')
        p.rod(q-d*.073,q+d*.068,r,WALNUT)
        knot=q-d*.073
        bowl=knot-Z*.336
        for a in angles(3):
            v=X*cos(a)+Y*sin(a)
            p.rod(knot,bowl+v*.064+Z*.017,.0029,GOLD,5)
        p.lathe(bowl,Z,[(z,w,w,col) for z,w,col in [
              (-.079,.018,BRONZE),(-.067,.03,GOLD),(-.034,.062,'a56730'),
              (-.003,.068,'cb862d'),(.011,.071,GOLD),(.02,.058,BRONZE),(.043,.032,GOLD),
              (.05,.011,BRONZE),(.069,.014,GOLD)]],p.n(16,10))
        for a in angles(p.n(9,6)):
            v=X*cos(a)+Y*sin(a)
            p.rod(bowl+v*.06-Z*.018,bowl+v*.071-Z*.018,.006,'421c0d',6)
        self.done(bowl-Z*.078,'plate')

    def beads(self):
        p,q,d,r=self.open('R','Sandalwood beads',.005)
        p.rod(q-d*.085,q+d*.085,r,WALNUT)
        def loop(u):
            return q+.085*d*cos(pi*u)+V((.019*sin(2*pi*u),-.132*sin(pi*u),-.241*sin(pi*u)))
        n=p.n(32,18)
        for i in range(n):
            v=loop(i/n)
            w=loop((i+1)/n)
            delta=w-v
            r=.0105 if i not in (n//2,n//2-1) else .014
            col=WALNUT if i%4 else GOLD
            p.lathe(v,delta,[(0,.004,.004,col),(.51*delta.length,r,r,col),
                    (delta.length,.004,.004,col)],p.n(7,4),cap=False)
        self.done(loop(.5))

    def medical(self):
        p,q,d,r=self.open('R','Physician case',.011)
        p.rod(q-d*.081,q+d*.081,r,BROWN)
        for h in (-1,1):
            a=q+d*h*.081
            p.rod(a,a-Z*.081,.011,BROWN)
            p.box(a-Z*.081,X*.018,Y*.014,Z*.011,GOLD)
        ctr=q-Z*.201-X*.017
        # The gussets bow between raised seams, leaving the bandages visible.
        rows=[(-.106,.075,.126,'3e231a'),(-.09,.097,.157,'57311f'),
              (-.042,.1,.165,'714129'),(.047,.097,.162,'724529'),
              (.081,.088,.158,'56301f'),(.095,.09,.16,'906045'),(.102,.08,.144,'4e2a19')]
        def gusset(a,z,w,d):
            return ctr+V((w*cos(a)*(1+.21*sin(a)**2),d*sin(a)*(1+.32*cos(a)**2),z))
        p.grid([[gusset(a,z,w,d) for a in angles(p.n(24,14))] for z,w,d,col in rows],
               [col for z,w,d,col in rows],True,True)
        for h in (-1,1):
            for g in (-1,1):
                path=[gusset(h*.52+(pi if g<0 else 0),z,w*1.04,d*1.04) for z,w,d,col in rows]
                p.ribbon(path,Y*.012,.004,'432618','ab7649')
                p.box(path[3],X*.008,Y*.019,Z*.014,'c79559')
            p.lathe(ctr+Y*h*.141,Z,[(-.079,.032,.018,'542f23'),(-.046,.069,.034,'67442e'),
                     (.034,.067,.035,'805236'),(.049,.059,.027,'42271a')],p.n(13,8))
            p.rod(ctr+Y*h*.178+Z*.025,ctr+Y*h*.183+Z*.025,.011,'ce9c56',p.n(9,6))
            for j in range(2):
                pt=ctr+Y*h*(.074+.046*j)+Z*.085-X*.041
                axis=norm(Y*.22*h-X*.35+Z)
                p.lathe(pt,axis,[(0,.021,.021,'af9d83'),(.031,.025,.025,'e2d9bb'),
                                 (.066-j*.015,.024,.024,'f6e9cf'),(.068-j*.015,.008,.008,'9f896b')],
                        p.n(11,7))
        self.done(ctr-X*.082-Y*.148-Z*.096)

    def purse(self):
        p,q,d,r=self.open('L','Silk coin purse')
        p.rod(q-d*.092,q+d*.093,r*.74,BROWN)
        center=q+X*.028-Y*.059-Z*.201
        for h in (-1,1):p.rod(q+d*h*.093,center+Z*.091,.005,'caa45d')
        profile=[(-.088,.034,'512711'),(-.076,.064,'6f341a'),(-.055,.086,'824524'),
                 (-.014,.092,'9c5931'),(.035,.076,'8e4726'),(.069,.043,'6c341d'),
                 (.081,.032,'522919'),(.103,.052,'914823'),(.115,.057,'aa6039')]
        def hide(z,w,a):
            t=smooth(z,-.066,.091)
            w+=.011*t*sin(a*8+z*6)+.006*sin(a*3)
            return center+V((w*cos(a)-.012*t,.84*w*sin(a),z+.009*t*sin(3*a+.7)))
        p.grid([[hide(z,w,a) for a in angles(p.n(28,15))] for z,w,col in profile],
               [col for z,w,col in profile],True,True)
        p.lathe(center-X*.013,Z,[(.073,.043,.034,'ca914d'),(.08,.042,.035,GOLD),
                                 (.085,.044,.036,'efb863')],p.n(14,9),cap=False)
        for h in (-1,1):
            a=center+V((-.009,-.034,.079))
            b=a+V((h*.028,-.047,-.065))
            p.rod(a,b,.004,'d6984f')
            p.rod(b,b-Z*.012,.007,GOLD)
        self.done(center-Z*.086+X*.032)

    def plans(self):
        p,q,d,r=self.open('R','Surveyor plans',.01)
        p.rod(q-d*.073,q+d*.085,r,'a16632')
        right=norm(Y.cross(d))
        normal=norm(d.cross(right))
        # Turn both long edges back on themselves around the scroll cores.
        def roll(u,t):
            a=2*t-1
            lip=abs(a)**7
            across=.104+.177*a-.044*a*lip
            bend=.112-.026*cos(3.9*t+u)+.011*sin(7*u)+.05*lip
            return q+right*across+(u-.37)*d*.342-normal*bend
        cols=p.n(32,19)
        p.grid([[roll(i/12,j/cols) for j in range(cols+1)] for i in range(13)],'ead09c')
        def rule(s,t,u,v):
            path=[roll(s+(u-s)*i/6,t+(v-t)*i/6)-normal*.003 for i in range(7)]
            p.strip(path,(d if u==s else right)*.0019,'865932',-normal)
        for j in range(2,7):rule(j/8,.117,j/8,.39)
        for j in range(3):
            v=.48+.132*j
            rule(.326,v,.75,v)
        rule(.34,.46,.34,.792)
        rule(.674,.46,.674,.792)
        for t in (0,1):
            p.rod(roll(0,t),roll(1,t),.011,'bf9055')
        p.rod(q+d*.077,roll(.605,.209),.006,'bda372')
        self.done(roll(1,1),'woven')
        p,q,d,r=self.open('L','Dividers',.008)
        p.rod(q-d*.112,q+d*.067,r,GOLD)
        tip=q+d*.067
        p.rod(q-d*.10,q-d*.248-X*.034,.005,GOLD)
        p.rod(q-d*.10,q-d*.256+X*.106,.006,'b27a37')
        p.rod(tip-Y*.012,tip+Y*.012,.019,GOLD)
        self.done(q-d*.256+X*.106,'plate')

    def astrolabe(self):
        p,q,d,r=self.open('L','Brass astrolabe',.01)
        normal=norm(-Y-.23*X+.094*Z)
        radial=norm(Z.cross(normal))
        up=normal.cross(radial)
        hub=q+d*.225
        p.rod(q-d*.114,q+d*.129,r,'a46b34')
        p.lathe(q,d,[(.074,.014,.014,GOLD),(.088,.025,.025,BRONZE),(.106,.029,.029,GOLD)],p.n(12,7))
        p.lathe(hub,normal,[(-.012,.125,.125,BRONZE),(.001,.127,.127,GOLD),
                            (.006,.114,.114,'edc577'),(.005,.108,.108,'55311f')],p.n(38,19))
        def ray(a):
            return radial*cos(a)+up*sin(a)
        def rim(center,radius,thickness):
            p.grid([[center+ray(a)*(radius+h*thickness)+normal*.008 for a in angles(p.n(32,16))]
                    for h in (-1,1)],GOLD,True)
        rim(hub,.098,.004)
        rim(hub+up*.041,.056,.004)
        rim(hub,.043,.003)
        rim(hub+up*.149,.026,.005)
        for j,a in enumerate(angles(p.n(24,12))):
            pt=hub+normal*.009
            if j%3==0:
                p.rod(pt+ray(a)*.005,pt+ray(a)*.096,.0027,BRONZE,4,False)
            p.rod(pt+ray(a)*.103,pt+ray(a)*.122,.0024,'8d451b',4,False)
        axis=ray(.738)
        p.rod(pt+normal*.006-axis*.114,pt+normal*.006+axis*.114,.006,'f6c668')
        p.rod(hub,hub+normal*.025,.013,GOLD)
        self.done(hub+up*.175,'plate')

    def lute(self):
        c=self.c
        a,d,r=fitted_grip(c,'L',.013)
        # The neck saddles the left hand while the right floats above the rosette.
        p=self.p=Part(c,'Prop.R.Lute',R)
        self.side='R'
        body=a-d*.477+V((-.006,.007,.013))
        up=norm(d.cross(-Y))*-1
        normal=norm(d.cross(up))
        bridge=body-.034*d
        def outline(a):
            return body+.215*d*cos(a)+.168*up*sin(a)*(1-.354*cos(a))
        p.grid([[body.lerp(outline(t),w)+normal*depth for t in angles(p.n(27,15))]
                for depth,w in [(-.044,.24),(-.031,.72),(-.018,.964),(-.014,1.),(.003,1.),(.009,.942)]],
                ['542e19','854927','6a381d','4e251c','7d411d','d9a460'],True,True)
        q=body+d*.079+normal*.01
        p.rod(q,q+normal*.008,.049,'75401d',p.n(14,9))
        p.rod(q+normal*.009,q+normal*.012,.036,'31170d',p.n(14,9))
        p.grid([[a+d*x+up*w*i+normal*w*.481*j for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
                for x,w in [(-.33,.038),(-.109,.019),(-.065,r*.889),(.067,r*.889),(.129,.021)]],
                '633a28',True,True)
        p.box(bridge+normal*.024,up*.05,normal*.012,d*.014,'764025')
        head=a+d*.133-normal*.059
        p.rod(a+d*.121,head,.024,WALNUT)
        for i in range(4):
            at=a+d*(.108+.01*i)-normal*.011*i
            p.rod(at-up*.044,at+up*.044,.005,BROWN)
        for h in range(-2,3):
            src=bridge+up*.011*h+normal*.034
            mid=a-d*.122+up*.004*h+normal*.014
            p.rod(src,mid,.0016,FLAX,4,False)
            p.rod(mid,a-d*.062+up*.002*h,.0015,FLAX,4,False)
        self.done(head+up*.021,'wood')

    def assemble(self):
        k=self.k
        if k in (MI,AP,GU,PR):self.staff()
        if k in (MI,AP,IN,ME,SC):self.book('L' if k==IN else 'R')
        if k in (AR,WR):self.brush()
        if k in (PR,GE,RE,WR):self.roll('L' if k==WR else 'R')
        if k==IN:self.incense()
        if k==GU:self.beads()
        if k==SU:self.medical()
        if k==MU:self.lute()
        if k==AR:self.palette()
        if k==EN:self.plans()
        if k==ME:self.purse()
        if k==SC:self.astrolabe()

def build(c):
    cut=Robes(c)
    cut.foundation()
    cut.dress()
    cut.sleeves()
    cut.mantle()
    cut.headgear()
    if c.key==GE:cut.armour()
    Props(c).assemble()

def final_grips(c):
    """Refit each complete prop to the reduced hand. Keep sockets and tips aligned."""
    me=next(ob.data for ob in c.items if ob['r5_group']=='skin')
    me.calc_loop_triangles()
    skin=BVHTree.FromPolygons([v.co for v in me.vertices],[t.vertices[:] for t in me.loop_triangles],
                              all_triangles=True)
    for part in c.items:
        if not part.name.startswith('Prop.'):continue
        side=part.name[5]
        grip='L' if c.key==MU else side
        record=c.notes['grips'][grip]
        ctr=V(record['position'])
        d=norm(V(record['axis']))
        x=norm(d.cross(X if abs(d.x)<.91 else Y))
        y=d.cross(x)
        part.data.calc_loop_triangles()
        points=[v.co.copy() for v in part.data.vertices]
        faces=[t.vertices[:] for t in part.data.loop_triangles]
        def score(delta):
            return len(skin.overlap(BVHTree.FromPolygons([v+delta for v in points],faces,
                                                          all_triangles=True)))
        hits=before=score(V())
        move=V()
        if hits:
            # Evaluate likely free axes first, then small axial adjustments.
            choices=[]
            for i in range(-6,7):
                for j in range(-6,7):
                    delta=(x*i+y*j)*.00165
                    nearest=min(skin.find_nearest(ctr+delta+d*(k*.004))[3] for k in range(-14,15))
                    choices.append((nearest-.101*delta.length,delta))
            for _,candidate in sorted(choices,key=lambda pair:-pair[0])[:12]:
                n=score(candidate)
                if n<hits:hits,move=n,candidate
                if not hits:break
            if hits:
                for j in (-1,1,-2,2,-3,3):
                    for _,candidate in sorted(choices,key=lambda pair:-pair[0])[:3]:
                        delta=candidate+d*.0025*j
                        n=score(delta)
                        if n<hits:hits,move=n,delta
                        if not hits:break
                    if not hits:break
        delta=ctr+move-c.p('socket_'+grip)
        if move.length:part.data.transform(M.Translation(move))
        activate(c.rig)
        bpy.ops.object.mode_set(mode='EDIT')
        for name,v in (('socket_'+grip,delta),('tip_'+side,move)):
            eb=c.rig.data.edit_bones[name]
            eb.head+=v
            eb.tail+=v
            c.b[name]=[p+v for p in c.b[name]]
        bpy.ops.object.mode_set(mode='OBJECT')
        record.update(translationMm=list(1000*move),pairsBefore=before,pairsAfter=hits)
        print('MOUNT',c.key,part.name,before,hits,round(1000*move.length,3),flush=True)
