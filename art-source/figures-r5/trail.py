"""Fitted linen, travelling clothes and prop registration on the Batch 2 forms."""
from workshop import *
from uniform import Tailor, Patch, trunk_bind
from gear import Part, R, L, angles, tint, satchel
from civilian import shell, fabric_bend, curve
from mathutils.bvhtree import BVHTree

BRASS='d0a258'
BRONZE='9b622e'
BONE='ead6a7'
DARK='35231c'
SET, SCOUT, POST='settler','scout','envoy'
SLING, INCA, ZULU='slinger','warakaq','zulu_impi'

def fitted_grip(c,side,nominal,span=.059):
    """Find an inscribed grip on the inside of the opposed thumb and fingertips."""
    me=next(ob.data for ob in c.items if ob['r5_group']=='skin')
    palm=BVHTree.FromPolygons([v.co for v in me.vertices],[p.vertices[:] for p in me.polygons])
    anchor,d=c.handles[side]
    u=norm(d.cross(X if abs(d.x)<.91 else Y))
    v=d.cross(u)
    best=-1
    for i in range(-4,5):
        for j in range(-4,5):
            p=anchor+(u*i+v*j)*.003
            radius=min(palm.find_nearest(p+d*((k-16)*span/16))[3] for k in range(33))
            score=min(nominal+.0018,radius)-.00019*(i*i+j*j)**.5
            if score>best:best=score;gap=radius;center=p
    radius=min(nominal,max(.003,gap-.0014))
    c.notes.setdefault('grips',{})[side]=dict(position=tuple(center),axis=tuple(d),
          shaftRadiusMm=round(1000*radius,2),axisClearanceMm=round(1000*gap,2))
    return center,d,radius

def trace(p,fn,n,width,col,joint,steps=5):
    line=[fn(j/n) for j in range(n+1)]
    for a,b in zip(line,line[1:]):p.rod(a,b,width,col,joint,steps)

def tint_mesh(ob,name):
    ob['r51_surface']=name
    return ob

class Fit:
    def __init__(self,c):
        self.c=c
        self.key=c.key
        self.t=Tailor(c)
        self.low=c.low
        self.n=22 if c.low else 52
        self.main,self.accent,self.leather,self.pants={
          SET:('c59a61','f0cf91','724125','755537'),
          SCOUT:('67412b','90603b','532e1d','534736'),
          POST:('213e52','b89254','63381e','55453a'),
          SLING:('dabe86','f3dbab','794428','a47c53'),
          INCA:('91251c','f5d5a2','794027','9a5531'),
          ZULU:('c78b42','eac589','45291b','9b6539')}[self.key]
        # Measured half-spans at the seat, waist and chest. Each hem falls
        # separately from the waist so the fitted trousers can move below it.
        hip,waist,bust,depth={
          SET:(.191,.177,.207,.142),SCOUT:(.181,.167,.196,.133),
          POST:(.192,.172,.205,.137),SLING:(.186,.171,.204,.135),
          INCA:(.189,.173,.206,.137),ZULU:(.166,.153,.207,.130)}[self.key]
        self.bottom={SET:.875,SCOUT:.886,POST:.609,SLING:.689,INCA:.672,ZULU:.676}[self.key]
        # A short shirt follows the trouser seat. Only the long coats flare at the hem.
        short=self.key in (SCOUT,SET)
        widths=hip-.004 if short else hip+.012
        self.stations=np.array([(self.bottom,widths,.145,-.03),(.91,hip-.002 if short else hip,.128,-.023),
           *([(.963,hip-.002,.126,-.028)] if short else []),
           (1.002,waist+.006,.119,-.034),(1.06,waist,.122,-.040),(1.122,waist+.006,.128,-.039),
           (1.208,bust-.011,depth-.005,-.035),(1.303,bust,depth,-.035),(1.363,bust+.006,.124,-.03),
           (1.414,bust-.001,.109,-.021),(1.451,.124,.084,-.025),(1.468,.079,.077,-.036)])
        self.bend=fabric_bend if self.key in COATS else trunk_bind

    def shape(self,z):
        return [float(np.interp(z,self.stations[:,0],v)) for v in self.stations.T[1:]]

    def point(self,z,a,d=0):
        x,y,cy=self.shape(z)
        lower=smooth(z,1.023,self.bottom)
        seam=.0048*cos(13*a+.55*sin(7*z))*lower+.002*cos(7*a+4*z)
        gather=.0036*max(0,1-abs(z-1.122)*9)*sin(a*6+sin(a*5)-52*z)
        return V(((x+seam+gather+d)*sin(a),cy-(y+seam+gather+d)*cos(a),z))

    def front(self,z,x,d=.006):
        return self.point(z,float(np.arcsin(np.clip(x/self.shape(z)[0],-.993,.993))),d)

    def band(self,label,z,w,col,offset=.007,group='belt',material='hide',bind=None):
        p=Patch(self.c)
        p.grid(3,self.n,lambda u,t:self.point(z+w*u,t*tau,offset+.002*sin(pi*u)),col,bind or self.bend,True)
        return tint_mesh(p.flush(label,group),material)

    def top(self):
        key,c=self.key,self.c
        p=Patch(c)
        # A woven body with shaped armscyes and a scooped neckline.
        def body(u,t):
            z=curve(self.stations,u)[0]
            a=t*tau
            pt=self.point(z,a)
            if key==SLING:
                arm=smooth(z,1.23,1.405)*(1-smooth(z,1.428,1.471))
                pt.x*=1-.104*arm*abs(sin(a))**4
            pt.z-=.079*max(0,cos(a))**6*smooth(z,1.288,1.468)
            pt.z+=.006*sin(7*a+.5)*(1-u)**5
            return pt
        def color(u,t):
            m=t*tau
            return rgb(self.main)*(.954+.079*cos(13*m-.32)+.043*sin(6*m+8*u)+.048*u)
        p.grid((len(self.stations)-1)*(1 if self.low else 3),self.n,body,color,self.bend,True)
        ob=p.flush('Woven body and straight hem','shirt')
        if key==INCA:tint_mesh(ob,'andean')
        if key==SCOUT:tint_mesh(ob,'hide')
        for edge,start,finish,col in [('hem',0,.025,self.accent),('collar',.946,1.,self.accent)]:
            def follow(u,t):
                m=t*tau
                pt=body(start+(finish-start)*u,t)
                return pt+V((sin(m)*.0029,-cos(m)*.0029,.0015))
            p.grid(2,self.n,follow,col,self.bend,True)
        p.flush('Trim at neck and turned hem','tailoring')
        # Short strings close the neck slit over the inset linen.
        if key in (SET,SCOUT,SLING):
            def gusset(u,t):
                z=1.256+.143*u
                return self.front(z,(t-.5)*(.016+.079*u),.006)
            p.grid(6,4,gusset,tint(self.main,.73),BACK)
            for j in range(3):
                for h in (-1,1):
                    p.rod(gusset(.18+j*.21,.5+h*.38)-Y*.003,gusset(.40+j*.21,.5-h*.38)-Y*.003,
                          .0034,'bc8649' if key!=SCOUT else 'c39862',BACK,5)
            p.flush('Laced slit','tailoring')
        if key in (SCOUT,INCA,POST):self.facings()
        if key in (SET,SCOUT,POST,INCA):self.sleeves()
        if key in (POST,INCA):
            # Continuous cloth from the chest to the top of the folded sleeve.
            for side,h in SIDES:
                sh=c.p('DEF-upper_arm.'+side)
                def yoke(u,t):
                    a=(.52+2.14*t)*h
                    near=self.point(1.436,a,.002)
                    far=V((h*(abs(sh.x)+.038)*sin(abs(a)),-.023-.11*cos(a),sh.z+.003-.084*abs(cos(a))))
                    q=near.lerp(far,u)
                    q.z+=.037*sin(pi*u)*abs(sin(a))
                    return q
                p.grid(5,13,yoke,self.main,BACK,False,h>0)
            p.flush('Shoulder yoke','tailoring')
        if key==POST:
            p.grid(5,16,lambda u,t:self.front(1.315+.118*u,(.014+.146*u)*(t-.5),.022),
                   'f2dfb6',BACK)
            for h in (-1,1):
                p.grid(6,2,lambda u,t:self.front(1.313+.127*u,h*(.012+.054*u+.009*t),.026),
                       'bb924e',BACK,False,h<0)
            p.flush('High linen collar','tailoring')
        if key==SLING:
            for side,h in SIDES:
                for layer in (0,1):
                    def binding(u,t):
                        a=(.94+.18*t)*h
                        pt=self.point(1.257+.16*u,a,.009)
                        pt.x*=1-.065*u
                        pt.z+=.014*layer
                        return pt
                    p.grid(6,1,binding,self.accent,BACK,flip=h<0)
            p.flush('Bound sleeveless armholes','tailoring')

    def facings(self):
        c,key=self.c,self.key
        p=Patch(c)
        for h in [-1,1]:
            if key==INCA:
                # A short undyed wool vest opens onto the red patterned shirt.
                def wool(u,t,back=False):
                    z=1.064+.374*u
                    inner=.132+.39*u**2
                    a=inner+(pi-inner)*t
                    # Cut away the wool below the sleeve instead of crossing it.
                    rise=smooth(z,1.221,1.424)
                    side=abs(sin(a))
                    q=self.point(z,a*h,.015)
                    q.x*=1-.269*side**3*rise
                    q.y-=.012*rise*cos(a)
                    q.z-=.11*side**9*rise
                    return q
                p.grid(9,14 if self.low else 31,wool,
                       lambda u,t:rgb('e1c797')*(.96+.062*cos(t*48)-.08*(1-u)),BACK,False,h<0)
                p.grid(8,2,lambda u,t:wool(u,.041*t)+V((0,-.003,0)),'c29b68',BACK,False,h<0)
                p.grid(1,16,lambda u,t:wool(.046*u,t)+V((.003*h,-.002,0)),'996435',BACK,False,h<0)
            elif key==POST:
                def panel(u,t):
                    z=.618+.823*u
                    x=(.050-.024*smooth(z,.76,.99)+.05*smooth(z,1.13,1.42))*h
                    return self.front(z,x*(.86+t*.30),.006)
                p.grid(14,2,panel,self.accent,self.bend,False,h<0)
            else:
                p.grid(5,3,lambda u,t:self.front(1.077+.241*u,h*(.011+.079*u+.017*t),.012),'8b5d3a',BACK,False,h<0)
                for i in range(3):
                    z=1.128+.054*i
                    p.badge(self.front(z,h*(.040+.015*i),.019),.0068,BRASS,BACK)
        if key==INCA:
            # A finished strip of wool spanning each shoulder and the back seam.
            for h in (-1,1):
                def band(u,t):
                    a=u*pi
                    return V((h*(.078+.069*t+.017*sin(a)), -.036-(.13+.003*t)*cos(a),
                              1.349+(.111-.017*t)*sin(a)+.01*u))
                p.grid(13,4,band,'e1c797',BACK,False,h<0)
                p.grid(13,1,lambda u,t:band(u,.886+.114*t)+V((h*.002,-.002*cos(pi*u),.002)),'b8874e',BACK,False,h<0)
            p.grid(5,14,lambda u,t:V(((2*t-1)*.126, .103-.025*u-.031*(2*t-1)**2,1.312+.136*u)),
                   'e1c797',BACK,False,True)
        if key==POST:
            p.grid(10,5,lambda u,t:self.front(1.122+.326*u,(.046+.123*u)*(t-.5),.006),'ead9b3',BACK)
            p.grid(11,6,lambda u,t:self.front(.613+.449*u,(.103-.053*u)*(t-.5),.005),'ba7635',fabric_bend)
        p.flush('Facings and vest','tailoring')

    def sleeves(self):
        t=self.t
        x,y,z=t.fit.T
        arm=t.arm&~t.hand
        key=self.key
        short=key==INCA
        color={SET:self.main,POST:'eee0bf',SCOUT:'786342',INCA:'a73323'}[key]
        p=t.xyz.copy()
        use=np.zeros(len(p),dtype=bool)
        full=key==POST
        dye=np.tile(rgb(color),(len(p),1)) if full else color
        if full:dye[z>1.294]=rgb(self.main)
        for side,h in SIDES:
            sh,el,wr=[self.c.p('DEF-'+b+'.'+side) for b in ('upper_arm','forearm','hand')]
            for low,(a,b) in enumerate([(sh,el),(el,wr)]):
                if short and low:continue
                ix=np.flatnonzero(arm&(x*h>0)&np.array([('forearm' if low else 'upper_arm') in n for n in t.major]))
                d=np.array(b-a)
                v=p[ix]-np.array(a)
                f=(v@d)/(d@d)
                cut=.65 if short else (.84 if full else .315) if low else 1.12
                normal=v-np.clip(f,0,1)[:,None]*d
                normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),.00001)
                gathering=.005*np.cos(f*26+2*normal[:,1])
                allowance=.014+.004*np.sin(np.maximum(0,np.minimum(f,1))*pi)+gathering
                if low and full:allowance+=.013*f
                if full and not low:
                    # The elbow emerges from a loose navy outer sleeve.
                    dye[ix[f<.641]]=rgb(self.main)
                    dye[ix[f>=.641]]=rgb(color)
                    allowance+=.01*(1-np.clip((f-.56)/.1,0,1))
                p[ix]+=normal*allowance[:,None]
                use[ix]=f<cut
            if full:
                center=sh.lerp(el,.64)
                piece=Part(self.c,'Blue overcoat sleeve.'+side,'DEF-upper_arm.'+side+'.001')
                rim=[(-.105,.092,self.main),(-.064,.094,'344f6b'),(-.03,.097,'253d56'),
                     (-.022,.099,'b28953'),(-.004,.10,'cca465'),(.002,.097,self.main),(.008,.073,'2e4257')]
                piece.lathe(center,norm(el-sh),[(depth,r,r*.98,col) for depth,r,col in rim],piece.n(19,10),cap=False)
                shell(piece,'tailoring')
            start,end=(sh,el) if short else (el,wr)
            center=start.lerp(end,.60 if short else (.83 if full else .29))
            forward=norm(end-start)
            radius=.077 if short else .059 if full else .061
            bind=('DEF-upper_arm.' if short else 'DEF-forearm.')+side
            if full or short:bind+='.001'
            piece=Part(self.c,'Turned cloth cuff.'+side,bind)
            cols=(self.accent,self.main) if short else ('f0dcaf','b69a6c')
            profile=[(-.048,1,color),(-.026,1.09,cols[0]),(-.016,1.045,color),
                     (-.009,1.074,cols[0]),(.014,1.03,cols[1]),(.018,.84,color)]
            piece.lathe(center,forward,[(a,radius*r,radius*r,col)for a,r,col in profile],piece.n(16,8),cap=False)
            shell(piece,'tailoring')
        # Preserve continuity across the deltoid by using the original shoulder topology.
        yoke=(~arm)&(z>1.30)&(z<1.437)
        for i in np.flatnonzero(yoke):
            inset=np.array(self.point(z[i],atan2(x[i],-y[i]-.02),-.021))
            f=smooth(z[i],1.327,1.401)
            p[i]=inset*(1-f)+(p[i]+[.009*np.sign(x[i]),.008*np.sign(y[i]+.018),.012])*f
        t.cut('Rolled linen sleeves','shirt',use|yoke,p,dye,rim=.002)

    def belt(self):
        c,key=self.c,self.key
        color='d78c36' if key==POST else '6b351d' if key!=ZULU else '4a2613'
        self.band('Cinch',1.014,.074 if key==POST else .061,color,.019 if key==INCA else .012,
                  material='woven' if key==POST else 'hide')
        if key==POST:
            self.band('Folded sash',1.034,.018,'f9b54c',.018,material='woven')
            p=Patch(c)
            p.grid(8,2,lambda u,t:self.front(.822+.25*u,.076-.042*u+.038*t,.016+.009*sin(u*pi)),'ce8034',PELVIS)
            p.flush('Tucked sash tail','belt')
            return
        p=Part(c,'Cast belt buckle',PELVIS,.61,.38)
        o=self.front(1.044,0,.023)
        p.box(o,X*.034,Y*.005,Z*.027,BRASS)
        p.box(o-Y*.005,X*.026,Y*.003,Z*.018,color)
        p.rod(o-X*.028-Y*.009,o+X*.006-Y*.009,.0035,BRASS)
        shell(p,'belt')
        if key==ZULU:return
        for h in ([-1,1] if key==SCOUT else [-1]):
            a=h*(1.186 if key not in (INCA,SLING) else 1.08)
            ax=V((cos(a),sin(a),0))
            out=V((sin(a),-cos(a),0))
            ctr=self.point(.969,a,.036)
            p=Part(c,'Leather pouch.'+str(h),PELVIS,rough=.61)
            wide=.061 if key==SCOUT else .067
            p.box(ctr,ax*wide,out*.025,Z*.061,tint(self.leather,.96))
            p.box(ctr+out*.023+Z*.03,ax*(wide+.002),out*.008,Z*.033,tint(self.leather,1.32))
            p.box(ctr+out*.032-Z*.002,ax*.012,out*.004,Z*.042,self.leather)
            p.rod(ctr+out*.032-Z*.016,ctr+out*.041-Z*.016,.008,BRASS)
            shell(p,'gear',surface='hide')


class Traveller(Fit):
    def skin(self):
        t=self.t
        x,y,z=t.fit.T
        face=(z>1.42)&(abs(x)<.087)|(z>1.468)
        mask=t.hand.copy()
        for side,h in SIDES:
            a=np.array(self.c.p('DEF-forearm.'+side))
            b=np.array(self.c.p('DEF-hand.'+side))
            d=b-a
            u=(t.xyz-a)@d/(d@d)
            mask|=t.arm&(x*h>0)&(u>(.68 if self.key==POST else .20))&np.array(['forearm' in n for n in t.major])
        t.skin(mask,face)

    def trousers(self):
        c,key=self.c,self.key
        p=Patch(c)
        def seat(u,t):
            a=t*tau
            return V(((.161-.014*u)*sin(a),-.028-(.103-.004*u)*cos(a),
                      .806+.148*u+.072*(1-u)*sin(a)**2))
        p.grid(5,self.n,seat,self.pants,PELVIS,True)
        p.flush('Joined breeches','trousers')
        for side,h in SIDES:
            foot,knee,hip=[c.p('DEF-'+b+'.'+side) for b in ('foot','shin','thigh')]
            def axis(z):
                mid=foot.lerp(knee,clamp((z-foot.z)/(knee.z-foot.z))) if z<knee.z else knee.lerp(hip,clamp((z-knee.z)/(hip.z-knee.z)))
                mid.z=z
                return mid
            def bind(v):
                f=smooth(v.z,knee.z-.103,knee.z+.098)
                a=smooth(v.z,.822,.907)
                return {'DEF-shin.'+side:(1-f)*(1-a),'DEF-thigh.'+side:f*(1-a),PELVIS:a}
            top=.336 if key==SET else .381
            rows=[(top-.048,.046,.052),(top-.011,.054,.061),(top+.009,.061,.068),
                  (top+.027,.074,.081),(top+.046,.071,.073),(.451,.065,.07),(.479,.066,.073),
                  (.511,.078,.084),(.578,.081,.086),(.67,.087,.099),(.763,.098,.109),(.842,.09,.108),(.93,.078,.098)]
            def trouser(u,t):
                z,rx,ry=curve(rows,u)
                mid=axis(z)
                a=t*tau
                f=smooth(z,.60,.849)
                mid.x=mid.x*(1-f)+h*.080*f
                mid.y=mid.y*(1-f)-.026*f
                gather=(.0054*sin(76*z+3*sin(a))+.0032*cos(131*z+4*sin(a)))*max(.36,1-abs(z-.442)*3)
                mid+=V(((rx+gather)*sin(a),-(ry+gather)*cos(a),0))
                width,depth,center=self.shape(z)
                r=sqrt((mid.x/width)**2+((mid.y-center)/depth)**2)
                fade=smooth(z,self.bottom-.143,self.bottom-.012)
                factor=1-fade*max(0,1-.853/max(.001,r))
                mid.x*=factor
                mid.y=center+(mid.y-center)*factor
                return mid
            p.grid((len(rows)-1)*(1 if c.low else 3),12 if c.low else 24,trouser,
                   lambda u,t:rgb(self.pants)*(.965+.067*sin(56*u+cos(t*2*pi)*3)+.035*cos(19*t)),bind,True)
            p.flush('Loose twill.'+side,'trousers')
            self.boot(side,h,top,axis)

    def boot(self,side,h,top,axis):
        c,key=self.c,self.key
        foot='DEF-foot.'+side
        shin='DEF-shin.'+side
        toe=c.tip('DEF-toe.'+side);ankle=c.p(foot)
        front=norm(V((toe.x-ankle.x,toe.y-ankle.y,0)))
        horizontal=Z.cross(front)
        origin=V((ankle.x,ankle.y,0))
        color={SCOUT:'543624',SET:'734329',POST:'563021'}[key]
        p=Part(c,'Reinforced boot.'+side,foot,rough=.57)
        rows=[]
        for z,w,l,offset in [(0,.052,.133,.070),(.017,.057,.136,.070),(.023,.056,.131,.070),(.045,.054,.119,.066),
                (.065,.05,.103,.046),(.099,.048,.069,.019),(.125,.048,.060,.009)]:
            rows.append([origin+horizontal*w*(1-.13*sin(a))*cos(a)+front*(offset-l*sin(a))+Z*(z+.004*smooth(-sin(a),.65,1))
                        for a in angles(p.n(18,10))])
        p.grid(rows,['281b18','3d271c','aa7042',color,tint(color,1.17),color,color],True,True)
        shell(p,'boots')
        p=Part(c,'Calf leather.'+side,shin,rough=.57)
        profile=[(.063,.053,color),(.10,.054,tint(color,1.18)),(.123,.055,color),(.14,.051,tint(color,.77)),
              (.182,.056,color),(.230,.062,color),(top-.068,.067,tint(color,1.16)),
              (top-.057,.071,tint(color,.83)),(top-.042,.072,color),(top-.013,.075,tint(color,1.12)),(top,.069,color)]
        def loop(z,r,a):
            return axis(z)+horizontal*r*sin(a)+front*(r*1.074*cos(a))
        p.grid([[loop(z,r,a) for a in angles(p.n(18,10))] for z,r,_ in profile],[row[2] for row in profile],True)
        if key==SET:
            for j in range(7 if not c.low else 4):
                z=.135+.023*j
                r=.06+.017*j/7
                for sign in [-1,1]:
                    p.rod(loop(z,r,.407*sign),loop(z+.018,r+.001,-.41*sign),.0032,'d2a361',5)
        else:
            for z,r in [(.139,.055),(top-.046,.076)]:
                p.lathe(axis(z),Z,[(-.011,r,r*1.08,'422116'),(.011,r,r*1.08,'67361f')],p.n(14,9))
                pin=loop(z,r+.003,h*1.04)
                p.box(pin,horizontal*.009,front*.014,Z*.012,BRASS)
        shell(p,'boots')

    def mantle(self):
        c,key=self.c,self.key
        color='505937' if key==SET else '414e34'
        accent='a78d58' if key==SET else '657054'
        p=Patch(c)
        # The shawl starts on the shoulder seam and falls onto the chest
        # in asymmetrical folds, leaving the throat free.
        def shawl(u,t):
            a=t*tau
            side=abs(sin(a))
            front=max(0,cos(a))
            z0=1.493-.059*front**2
            z1=1.265+.087*side**2-.041*sin(2*a-.385)-.013*cos(3*a)
            z=z0*(1-u)+z1*u+.083*sin(pi*u)*side
            fold=sin(5*pi*u+.67*sin(a*3)-.31)
            depth=(.010*fold+.006*sin(8*pi*u+sin(a*5))+.008*sin(11*a+u*3))*sin(pi*u)
            x=(.089+.203*u**.66+depth)*sin(a)
            y=-.028-(.097+.098*u**.8+depth)*cos(a)
            return V((x,y,z))
        p.grid(8 if self.low else 18,self.n,shawl,
              lambda u,t:rgb(color)*(.93+.23*sin(5*pi*u+.67*sin(t*tau*3)-.31)+.054*cos(37*t)),BACK,True,True)
        for stripe in (.035,.895):
            def piping(u,t):
                a=t*tau
                return shawl(stripe+.018*u,t)+V((.003*sin(a),-.003*cos(a),.002))
            p.grid(1,self.n,piping,tint(accent,.83),BACK,True,True)
        p.grid(1,self.n,lambda u,t:shawl(.95+.05*u,t)+V((.003*sin(t*tau),-.003*cos(t*tau),0)),accent,BACK,True,True)
        p.flush('Gathered travel mantle','tailoring')
        pin=shawl(.82,.89)-Y*.009
        if key==SET:
            p.box(pin,X*.023+Z*.013,Y*.004,Z*.017-X*.010,BRONZE,BACK)
            p.box(pin-Y*.005,X*.018+Z*.010,Y*.003,Z*.013-X*.008,BRASS,BACK)
            p.rod(pin-Y*.009-X*.026,pin-Y*.009+X*.023,.003,'673916',BACK)
        else:
            p.badge(pin,.024,BRONZE,BACK)
            p.badge(pin-Y*.004,.016,BRASS,BACK)
            p.badge(pin-Y*.007,.009,'374e41',BACK)
        p.flush('Mantle brooch','trim',metal=.4)
        if key!=SCOUT:return
        # A small bronze catch, belt loops and a cross-body strap on the jerkin.
        p=Part(c,'Utility baldric',BACK)
        path=[self.point(1.028+.283*t,-.92+1.54*t,.022) for t in [j/13 for j in range(14)]]
        p.ribbon(path,X*.022+Z*(-.013),.003,'704831','b3834f')
        pin=path[7]-Y*.005
        p.box(pin,X*.023+Z*.018,Y*.005,-X*.012+Z*.016,BRASS)
        p.box(pin-Y*.005,X*.017+Z*.013,Y*.003,-X*.008+Z*.01,DARK)
        shell(p,'belt',surface='hide')
        p=Patch(c)
        def mantle(u,t):
            span=(t-.5)*2
            rag=.018*cos(21*span+.6)+.045*abs(sin(15*span+.73))+.024*sin(5*span)+.044*span
            z=(.532+rag)*(1-u)+1.391*u
            x=span*(.242+.037*(1-u)-.048*u**5)
            y=.176+.099*(1-u)**2-.051*span**2-.080*u**6+.019*sin(11*span+3*u)
            return V((x,y,z))
        p.grid(10 if c.low else 23,26 if c.low else 64,mantle,
            lambda u,t:rgb(color)*(.76+.145*cos(t*21+3*u)+.20*u),fabric_bend,False,True)
        ob=p.flush('Ragged green cloak','tailoring')
        ob['r51_surface']='banner'
        p.grid(6,16,lambda u,t:V(((t-.5)*(.29-.081*u),.139+.059*sin(u*pi)+.014*cos(5*t),
              1.21+.23*u+.066*abs(2*t-1))),tint(color,1.18),BACK,False,True)
        p.flush('Folded hood','tailoring')

    def pack(self):
        c=self.c
        p=Part(c,'Travel pack and bindings',BACK,rough=.76)
        center=V((0,.224,1.158))
        def mount(x,y,z):
            return center+V((x,y+.016*(1-(x/.2)**2),z+.008*(x/.18)**2))
        satchel(p,mount,.180,.108,.189,.19,(-.51,.51),'946136','b58146',True)
        satchel(p,lambda x,y,z:mount(x,.098+y,z-.084),.122,.037,.067,.17,[0],'704321','8e5e34')
        roll=V((0,.241,1.414))
        p.lathe(roll,X,[(d,r,r,k) for d,r,k in [(-.218,.061,'ac7744'),(-.212,.078,'dcb777'),(-.19,.084,'f5d196'),
                 (0,.08,'cba063'),(.19,.084,'edd59c'),(.211,.077,'e4c080'),(.218,.064,'b1824f')]],p.n(22,12))
        for h in (-1,1):
            for j in range(3):
                q=roll+X*(h*(.218+j*.002))
                p.rod(q,q+X*h*.003,.051-.015*j,['7e4d2c','e4bf82','b08a5b'][j],p.n(16,8))
            q=roll+X*(h*.117)
            p.rod(q-X*.014,q+X*.014,.087,'562f1d',p.n(16,9),cap=False)
            satchel(p,lambda x,y,z:mount(h*(.174+y),-h*x,z-.020),
                    .063,.036,.099,.29,[0],'724421','a16c32')
            p.ribbon([roll+X*h*.117+Y*.083,mount(h*.108,.118,.146),
                      mount(h*.094,.126,.087),mount(h*.092,.124,.036)],
                     X*.013,.004,'55331c','96643d')
            path=[V((h*.119,.185,1.369)),V((h*.135,.079,1.417)),V((h*.161,-.011,1.463)),
                  V((h*.146,-.097,1.427)),V((h*.132,-.148,1.29)),V((h*.141,-.132,1.156)),V((h*.173,-.045,1.044))]
            p.ribbon(path,X*.017,.003,'684024','ab7c4b')
        shell(p,'gear')

    def staff(self):
        c=self.c
        g,d,r=fitted_grip(c,'L',.014)
        p=Part(c,'Staff. Hazel stave',L)
        base=(.00123-g.z)/d.z
        def pos(s):
            m=smooth(abs(s),.079,.343)
            return g+d*s+V((.015*m*sin(s*13),.008*m*sin(s*22),0))
        rows=[(base,.014,'5d371b'),(base+.042,.018,'7c5a30'),(-.78,.017,'765034'),(-.604,.015,'7e5032'),
             (-.409,.016,'976036'),(-.223,.018,'8d512a'),(-.089,.013,'a4734d'),(-.070,r,'684326'),(.069,r,'724326'),
             (.088,.018,'906232'),(.194,.017,'925e35'),(.276,.023,'805736'),(.308,.024,'ab7841'),(.32,.014,'d69956')]
        vx=norm(d.cross(Y));vy=d.cross(vx)
        p.grid([[pos(s)+(vx*cos(a)+vy*sin(a))*rad for a in angles(p.n(11,7))] for s,rad,col in rows],
               [k for _,_,k in rows],True,True)
        shell(p,'gear',True,'wood')
        c.aim('tip_L',pos(base))

    def dagger(self):
        c=self.c
        g,d,r=fitted_grip(c,'R',.012)
        p=Part(c,'Knife. Leather grip',R)
        p.rod(g-d*.083,g+d*.078,r,'57351f',p.n(11,7))
        p.rod(g-d*.094,g-d*.079,.019,BRASS)
        shell(p,'gear',True,'hide')
        u=norm(d.cross(X));v=d.cross(u)
        p=Part(c,'Knife. Guard and steel',R,.68,.28)
        p.box(g+d*.083,u*.061,v*.012,d*.008,BRASS)
        p.grid([[g+d*t+u*width*h+v*b*.005 for h,b in ((-1,0),(0,-1),(1,0),(0,1))]
                for t,width in [(.091,.023),(.125,.026),(.270,.016),(.335,.0008)]],'c4c7bd',True,True,smooth=False)
        shell(p,'gear',True)
        c.aim('tip_R',g+d*.335)
        for side,h in SIDES:
            p=Part(c,'Bracer.'+side,'DEF-forearm.'+side+'.001')
            el=c.p('DEF-forearm.'+side);wr=c.p('DEF-hand.'+side)
            p.lathe(wr,norm(wr-el),[(-.127,.058,.058,'462a1b'),(-.113,.058,.058,'ab7445'),
                (-.102,.056,.056,'684024'),(-.042,.048,.048,'523120'),(-.021,.048,.048,'986336'),(-.016,.046,.046,'48301f')],p.n(16,8),cap=False)
            shell(p,'tailoring',surface='hide')

    def document(self):
        c=self.c
        g,d,r=fitted_grip(c,'R',.012)
        p=Part(c,'Scroll. Sealed letter',R)
        p.lathe(g,d,[(s,w,w,col) for s,w,col in [(-.193,.026,'c4a46a'),(-.185,.028,'e7cf97'),(-.098,.019,'f2da9f'),
            (-.069,r,'8a3022'),(.066,r,'ae3c2b'),(.079,.019,'e4ce98'),(.164,.027,'edd8a4'),(.182,.028,'f6ebbb')]],p.n(14,8))
        for i in range(3):
            end=g+d*(.182+.0017*i)
            p.rod(end,end+d*.002,.019-i*.005,['99612c','e7cd9a','674225'][i])
        p.rod(g-d*.090,g-d*.078,.022,'912419')
        o=g-d*.083-Y*.018
        p.rod(o,o-Y*.01,.017,'b13b21')
        shell(p,'gear',True)
        c.aim('tip_R',g+d*.188)
        p=Part(c,'Dispatch bag',PELVIS)
        center=V((-.220,-.024,.891))
        right=norm(V((.445,-.903,0)))
        out=norm(V((-.903,-.445,0)))
        satchel(p,lambda x,y,z:center-right*x+out*y+Z*z,.104,.047,.099,.18,[0],'5b301d','8a4a27',True)
        shell(p,'gear',surface='hide')
        strap=Part(c,'Satchel sling',BACK)
        path=[center+Z*.068]
        for i in range(10):
            t=i/9
            path.append(self.point(1.002+t*.40,-1.19+1.92*t,.019))
        path+=[V((.109,-.080,1.451)),V((.14,.021,1.448)),V((.138,.076,1.379))]
        for i in range(9):
            t=i/8
            path.append(self.point(1.35-.35*t,2.402+1.914*t,.018))
        path.append(center+Z*.078)
        strap.ribbon(path,X*.017,.004,'694228','9c6339')
        shell(strap,'belt',surface='hide')

def build(c):
    f=Traveller(c)
    f.skin()
    f.trousers()
    f.top()
    f.belt()
    if c.key in (SET,SCOUT):f.mantle()
    if c.key==SET:
        f.pack()
        f.staff()
    elif c.key==SCOUT:f.dagger()
    else:f.document()
