"""Fitted civilian separates and period props, in metres on the MPFB stand."""
from workshop import *
from uniform import Tailor, Patch, trunk_bind
from gear import Part, tint, R, L, angles, satchel

OP, PRESS, LAB, BAND, DIG, FIELD = BATCH1[:6]
SHOE='392524'
BRASS='cd9a50'
PALETTE={
 OP:('795340','986949','4c3a32','e7dac0','56311d'),
 PRESS:('c39764','dfb47f','73472d','f0dfbe','743f23'),
 LAB:('dee2dd','fdfbf4','535863','b5d5e1','352b27'),
 BAND:('621d2e','8c3543','541629','e7a34f','54241b'),
 DIG:('d8b078','f1ce93','bc9257','efcf9e','79431f'),
 FIELD:('45482a','72683d','855739','cab486','5b3520')}
# Shoulder sewing lines, breast, waist and seat. Half-width and half-depth.
SIZES={
 OP:(.219,.204,.174,.187,.139,.122,.135),
 PRESS:(.19,.184,.157,.211,.131,.116,.141),
 LAB:(.197,.191,.168,.181,.132,.118,.132),
 BAND:(.210,.199,.164,.181,.134,.114,.130),
 DIG:(.186,.182,.150,.202,.125,.113,.142),
 FIELD:(.216,.212,.181,.202,.140,.132,.148)}

def corduroy(x,y,z,rough,color,height,k):
    # Keep the fine wales on the wine-dyed cloth, clear of the shirt and skin.
    r,g,b=color.transpose(2,0,1)
    mask=(k==0)&(rough>.48)&(r>g*2.)&(b>g*1.3)&(z>.08)
    angle=tau*(x[mask]+.56*y[mask]+.004*np.sin(20*z[mask]))/.012
    pile=(.5+.5*np.cos(angle))**1.6
    color[mask]*=(.87+.23*pile)[:,None]
    height[mask]+=.026*(pile-.5)

def shell(part,category='gear',keep=False,surface=None):
    if not part.faces:return
    part.emit()
    ob=part.ctx.items[-1]
    ob['r5_group']=category
    if keep:ob['r51_keep']=True
    if surface:ob['r51_surface']=surface
    return ob

def fabric_bend(p):
    # Adjacent panels share a hinge at the belt. No rigid skirt parenting.
    x,y,z=p
    if z>=1.01:return trunk_bind(p)
    alpha=smooth(z,1.01,.725)*.92
    y+=.025
    side=abs(x)/(abs(x)+abs(y)+.00001)
    return {PELVIS:1-alpha,('robe_left' if x>0 else 'robe_right'):alpha*side,
            ('robe_back' if y>0 else 'robe_front'):alpha*(1-side)}

def curve(rows,t):
    seg=min(len(rows)-2,int(t*(len(rows)-1)))
    return [a+(b-a)*(t*(len(rows)-1)-seg) for a,b in zip(rows[seg],rows[seg+1])]

class Outfit:
    def __init__(self,c):
        self.c=c
        key=self.key=c.key
        self.low=c.low
        self.cut=Tailor(c)
        self.cloth,self.edge,self.pants,self.shirt,self.hide=PALETTE[key]
        self.hems={OP:.850,PRESS:.554,LAB:.618,DIG:1.006,BAND:.835,FIELD:.648}
        self.hem=self.hems[key]
        shoulder,chest,waist,hip,bust,mid,seat=SIZES[key]
        self.bind=fabric_bend if key in COATS else trunk_bind
        self.sections=[(self.hem,hip+(.017 if key==PRESS else .008 if key==LAB else 0),seat+.004,-.027),
                      (.91,hip,seat,-.025),(.99,(hip+waist)*.5,(seat+mid)/2,-.032),
                      (1.06,waist,mid,-.039),(1.132,waist+.004,mid,-.040),
                      (1.25,chest-.006,bust,-.039),(1.31,chest,bust,-.037),
                      (1.382,shoulder,.117,-.024),(1.414,shoulder-.018,.103,-.022),
                      (1.454,.112,.088,-.025),(1.472,.078,.079,-.037)]
        self.sections.sort()
        if key==FIELD:
            self.sections[0:1]=[(self.hem,.229,.173,-.024),(.776,.212,.157,-.025)]
        self.sections=[r for r in self.sections if r[0]>=self.hem]
        if key==DIG:self.sections[0]=(self.hem,.158,.12,-.026)
        self.tab=np.asarray(self.sections)
        self.panel=Patch(c)

    def shape(self,z):
        return [float(np.interp(z,self.tab[:,0],v)) for v in self.tab.T[1:]]

    def radius(self,z,a,extra=0):
        x,y,cy=self.shape(z)
        # Low-amplitude compression folds and longer hanging flutes below the hip.
        gather=.006*smooth(z,.975,.54) if self.key in COATS else 0
        relax=.0038*max(0,1-abs(z-1.14)*7)
        pleat=gather*cos(15*a+4*z)+relax*sin(53*z+5*cos(a*2))+.0019*sin(8*a+8*z)
        return V(((x+pleat+extra)*sin(a),cy-(y+pleat+extra)*cos(a),z))

    def front(self,x,z,extra=.005):
        return self.radius(z,np.arcsin(np.clip(x/self.shape(z)[0],-.998,.998)),extra)

    def sleeves(self):
        # Keep the original MPFB shoulder, elbow and forearm cross sections.
        t=self.cut
        key=self.key
        x,y,z=t.fit.T
        p=t.xyz.copy()
        arm=t.arm&~t.hand
        sel=arm&(abs(x)<(.326 if key==DIG else .491))
        colors=np.tile(rgb(self.cloth),(len(p),1))
        for side,h in SIDES:
            src=sel&(h*x>0)
            for lo in (False,True):
                active=src&np.array([('forearm' if lo else 'upper_arm') in k for k in t.major])
                if not active.any():continue
                start,end=[np.array(self.c.p('DEF-'+n+'.'+side)) for n in
                    (['forearm','hand'] if lo else ['upper_arm','forearm'])]
                d=end-start
                u=np.clip((p[active]-start)@d/(d@d),0,1)
                delta=p[active]-(start+u[:,None]*d)
                normal=delta/np.maximum(np.linalg.norm(delta,axis=1,keepdims=True),1e-6)
                fold=np.cos(u*22+3*normal[:,0]+1.4*normal[:,1])*np.exp(-((u-(.13 if lo else .90))/.31)**2)
                margin=.010 if key in (BAND,DIG,PRESS) else .014
                pad=margin+.004*fold+.007*np.sin(u*pi)**3
                p[active]+=normal*pad[:,None]
                colors[active]*=(.972+.118*fold)[:,None]
            origin=self.c.p('DEF-forearm.'+side)
            target=self.c.p('DEF-hand.'+side)
            direction=norm(target-origin)
            anchor=origin.lerp(target,.10 if key==DIG else .945)
            cuff=Part(self.c,'Turned cuff.'+side,'DEF-forearm.'+side+'.001' if key!=DIG else 'DEF-forearm.'+side)
            large=key==DIG
            radius=.061 if large else .043 if key in (PRESS,BAND) else .048
            cuff.lathe(anchor,direction,[(f,radius*k,radius*k,col) for f,k,col in
                [(-.056,1.03,self.cloth),(-.024,1.09,self.edge),(.009,1,self.cloth),
                 (.014,.85,self.shirt),(.019,.72,self.shirt)]],cuff.n(16,8))
            shell(cuff,'tailoring')
        # Continue the MPFB topology across the acromion into the jacket.
        yoke=(~arm)&(z>1.29)&(z<1.453)
        for i in np.flatnonzero(yoke):
            alpha=smooth(z[i],1.311,1.398)
            a=atan2(x[i],-y[i]-.02)
            inset=np.array(self.radius(z[i],a,-.020))
            ready=p[i]+np.array([.01*np.sign(x[i]),.007*np.sign(y[i]+.02),.012])
            p[i]=inset*(1-alpha)+ready*alpha
        t.cut('Set-in sleeves','shirt',sel|yoke,p,colors,rim=.002)

    def jacket(self):
        c,key,p=self.c,self.key,self.panel
        free=key in (LAB,BAND)
        def opening(z):
            if key==LAB:return .043+.049*smooth(z,.97,.62)+.044*smooth(z,1.19,1.445)
            if key==BAND:return .045+.051*smooth(z,1.04,.84)+.049*smooth(z,1.15,1.445)
            return .001+.064*smooth(z,1.167 if key!=DIG else 1.28,1.405)
        def seam(u,t):
            z=curve(self.sections,u)[0]
            a=np.arcsin(min(.985,opening(z)/self.shape(z)[0]))
            theta=a+(tau-2*a)*t
            v=self.radius(z,theta)
            v.z-=.014*max(0,cos(theta))**2*smooth(z,1.35,1.49)
            v.z+=.006*(1-u)**8*sin(theta*6)
            return v
        n=len(self.sections)-1
        p.grid(n if self.low else n*3,24 if self.low else 56,seam,
               lambda u,v:rgb(self.cloth)*(.975+.054*cos(24*pi*v)-.07*(1-u)),self.bind)
        for h in (0,1):
            p.grid(n,1,lambda u,v:seam(u,h)+V((.003*(2*h-1)*v,.009*v,0)),self.edge,self.bind,flip=not h)
        if key==FIELD and c.low:
            # Keep the small planar overlap out of the coat's quadric reduction.
            # Its long coplanar edges otherwise collapse to a point below the feet.
            p.flush('Vented coat with jointed panels','shirt')
        if key in (PRESS,FIELD,OP):
            # Overlapping placket covers the old gap at the bottom of the fly.
            end=1.159
            lap=.050 if key==PRESS else .018
            def placket(u,t):
                z=self.hem+.004+u*(end-self.hem-.004)
                return self.front(lap*t-.007,z,.004+.003*t)
            p.grid(10,3,placket,lambda u,t:rgb(self.cloth)*(.84+.27*t),self.bind)
            p.grid(10,1,lambda u,t:placket(u,1)+Y*(.008*t),tint(self.cloth,.65),self.bind)
        if key==FIELD and c.low:
            p.flush('Vented coat placket','shirt')['r51_keep']=True
        else:
            p.flush('Vented coat with jointed panels' if key in COATS else 'Shaped jacket and yoke','shirt')
        # Bias-cut collar wraps from the two lapel points to the nape.
        def neckline(u,t):
            a=.46+(tau-.92)*t
            front=max(0,cos(a))
            return V(((.142-.059*u)*sin(a),-.028-(.106-.017*u)*cos(a),
                      1.427+.07*u-.043*front**4))
        p.grid(4,22,neckline,lambda u,t:rgb(self.edge if key!=LAB else self.shirt)*(.83+.16*u),BACK)
        p.grid(1,22,lambda u,t:neckline(1,t)+V((-.017*sin(.46+(tau-.92)*t),.015*cos(.46+(tau-.92)*t),-.006))*u,
               self.shirt,BACK)
        # Shirt front, continued down to the trouser fly on the open suits.
        bottom=.937 if free else 1.061
        def bib(u,t):
            z=bottom+(1.467-bottom)*u
            return self.front((t-.5)*min(.25,self.shape(z)[0]*1.8),z,-.009)
        p.grid(11,8,bib,self.shirt,trunk_bind)
        if key in (BAND,FIELD,DIG,PRESS):
            def neck(u,t):
                z=(1.337 if key==BAND else 1.385)
                return self.front((t-.5)*(.012+.108*u),z+(1.477-z)*u,.003)
            p.grid(4,5,neck,'c48762' if key in (BAND,FIELD) else 'e6ad85',BACK)
        if key==PRESS:
            p.badge(self.front(.079,1.324,.025),.013,'f1dfaf',BACK)
        if key==BAND:
            for h in (-1,1):p.rod(self.front(.054*h,1.407,.022),self.front(0,1.316,.011),.003,BRASS,BACK)
            p.badge(self.front(0,1.307,.017),.012,'ecc277',BACK)
        if free:
            p.grid(4,9,lambda u,t:self.front((t-.5)*.263,.86+.137*u,-.006),self.pants,PELVIS)
            p.grid(2,10,lambda u,t:self.front((t-.5)*(.103 if key==LAB else .245),.968+.039*u,-.003),self.hide,PELVIS)
            p.box(self.front(0,.987,.005),X*.032,Y*.005,Z*.017,BRASS,PELVIS)
        tie='81382a' if key==OP else '303f53'
        if key in (OP,LAB):
            p.grid(8,3,lambda u,t:self.front((t-.5)*(.052-.021*u),(1.029+.376*u if key==LAB else 1.146+.259*u)+.022*abs(t-.5),.001),tie,trunk_bind)
            p.grid(2,2,lambda u,t:self.front((t-.5)*(.026+.021*u),1.38+.037*u,.007),tint(tie,1.22),BACK)
        # A rolled edge and a darker return under each notch catch the side light.
        for h in (-1,1):
            for pattern,color,off in [
              ([(.013,1.415,.044,1.376),(.028,1.45,.066,1.427),(.046,1.468,.074,1.446)],self.shirt,.012),
              ([(.004 if not free else .043,1.143,.022 if not free else .062,1.17),
                (.014 if not free else .042,1.256,.079 if not free else .100,1.285),
                (.049 if not free else .073,1.371,.137,1.352),(.064 if not free else .081,1.397,.104,1.403)],
               tint(self.edge,.88),.010),
              ([(.063,1.385,.131,1.387),(.072,1.432,.119,1.43),(.068,1.46,.083,1.458)],self.edge,.017)]:
                def crease(u,t):
                    a,b,d,e=curve(pattern,u)
                    return self.front(h*(a*(1-t)+d*t),b*(1-t)+e*t,off+.012*sin(pi*t**.74))
                count=(len(pattern)-1)*(1 if c.low else 2)
                p.grid(count,4,crease,lambda u,t:rgb(color)*(.67+.35*sin(pi*t**.55)+.13*t),BACK,False,h<0)
                for edge in (0,1):
                    p.grid(count,1,lambda u,t:crease(u,edge)+Y*(t*.009),
                           tint(color,.61),BACK,False,(h<0)==edge)
                p.grid(1,4,lambda u,t:crease(0,t)+Y*(.009*(1-u)),tint(color,.71),BACK,False,h<0)
        p.flush('Notched lapels and turned shirt collar','tailoring')
        for h in (-1,1):
            if h==1 or key in (FIELD,DIG):
                self.pocket(h,.121,1.289,.075,key in (FIELD,DIG))
            if key in (OP,PRESS,FIELD,LAB):self.pocket(h,.116,.971 if key!=LAB else .925,.092,key in (LAB,FIELD))
        for h in ([-1,1] if key==PRESS else [1]):
            for z in ([.754,.884,1.003,1.147,1.215] if key==PRESS else [.971,1.048,1.131,1.208]):
                x=h*(.048 if key==PRESS else .065 if free else .006)
                p.badge(self.front(x,z,.009),.010 if key==PRESS else .007,'643f25' if key!=LAB else 'bcc6c1',self.bind(self.front(x,z)))
        if key in (PRESS,DIG,FIELD):
            z=1.047 if key!=DIG else 1.032
            belt=self.cloth if key==PRESS else self.hide
            p.grid(3,28,lambda u,t:self.radius(z+.051*u,t*tau,.008),belt,PELVIS,True)
            p.box(self.front(0,z+.025,.015),X*.037,Y*.005,Z*.029,BRASS,PELVIS)
            p.box(self.front(0,z+.025,.022),X*.027,Y*.004,Z*.019,belt,PELVIS)
            for a in [.57,-.57,2.54,-2.54]:
                p.grid(2,1,lambda u,t:self.radius(z-.006+.063*u,a+.084*t,.012),self.edge,PELVIS)
        p.flush('Horn buttons and waist belt','belt',smooth=False)

    def pocket(self,h,x,z,w,bellow):
        p=self.panel
        if bellow:
            p.grid(4,5,lambda u,t:self.front(h*x+w*(t-.5),z-.093+.096*u,.012+.004*cos(2*pi*t)),self.cloth,trunk_bind)
        p.grid(2,5,lambda u,t:self.front(h*x+w*(t-.5),z-.012+.024*u+.013*abs(t-.5),.021 if bellow else .010),
               self.edge,trunk_bind)
        if bellow:p.badge(self.front(h*x,z,.025),.005,BRASS,trunk_bind(V((0,0,z))))
        p.flush('Bellow pocket' if bellow else 'Welt pocket','tailoring')

    def legs(self):
        c,key,p=self.c,self.key,self.panel
        hose=key==PRESS
        if not hose:
            # One seat covering a fork, narrowing into two independent creased legs.
            rx=SIZES[key][3]-(.030 if key==LAB else .007)
            def seat(u,t):
                a=t*tau
                # Ease the fork into both legs behind the coat instead of
                # exposing the lip of a separate circular seat.
                if key in (OP,FIELD):
                    return V(((.154+.006*u)*sin(a),-.028-(.083+.013*u)*cos(a),.895+.150*u))
                return V(((rx-.016*u+.003*sin(5*u))*sin(a),-.031-(.113-.020*u)*cos(a),
                          .797+.255*u+.072*(1-u)*sin(a)**2))
            p.grid(6,24,seat,self.pants,PELVIS,True)
            p.flush('Trouser seat','trousers')
        else:
            p.grid(8,36 if c.low else 104,lambda u,t:V(((.213-.032*u)*sin(t*tau),-.026-(.136-.037*u)*cos(t*tau),
                  .474+.229*u+.004*sin(12*t*tau)))+V((sin(t*tau),-cos(t*tau),0))*.006*cos(17*t*tau),
                   lambda u,t:rgb(self.pants)*(.88+.18*sin(17*t*tau)),fabric_bend,True)
            p.flush('Knife-pleated underskirt','skirt')
        for side,h in SIDES:
            foot,knee,thigh=[c.p('DEF-'+j+'.'+side) for j in ('foot','shin','thigh')]
            def bind(v):
                f=smooth(v.z,knee.z-.117,knee.z+.117)
                blend=smooth(v.z,.845,.946)
                return {'DEF-shin.'+side:(1-f)*(1-blend),'DEF-thigh.'+side:f*(1-blend),PELVIS:blend}
            if hose:
                rows=[(.067,.028,.037),(.124,.032,.041),(.226,.042,.049),(.319,.054,.061),
                    (.414,.046,.051),(.48,.055,.06),(.638,.073,.085)]
            else:
                cuff=.084 if key==BAND else .069
                rows=[(.074,cuff,.088),(.089,cuff+.001,.09),(.119,cuff-.003,.081),(.155,cuff-.004,.077),
                      (.249,.067,.072),(.372,.062 if key==BAND else .069,.077),(.462,.065,.070),(.522,.073,.079),
                      (.626,.078,.089),(.770,.086,.103),(.84,.089,.111),(.907,.083,.108),(.957,.074,.103)]
                if key==DIG:
                    rows=[(.234,.051,.06),(.266,.062,.068),(.309,.071,.078),(.337,.078,.082),
                          (.388,.073,.078),(.468,.069,.075)]+rows[7:]
            def leg(u,t):
                z,xr,yr=curve(rows,u)
                mid=foot.lerp(knee,clamp((z-foot.z)/(knee.z-foot.z))) if z<knee.z else knee.lerp(thigh,clamp((z-knee.z)/(thigh.z-knee.z)))
                if not hose:mid.x=mid.x*(1-smooth(z,.699,.898))+h*.084*smooth(z,.699,.898)
                a=t*tau
                fold=0 if hose else (.004*sin(71*z+2*sin(a))+.003*sin(122*z-3*cos(a)))*(.22+.78*max(0,1-abs(z-.475)/.13))
                if not hose:
                    mid.y=mid.y*(1-smooth(z,.725,.845))-.027*smooth(z,.725,.845)
                    yr-=.016*smooth(z,.712,.834)
                mid.z=z
                mid.x+=(xr+fold)*sin(a)
                mid.y-=(yr+fold)*cos(a)
                if not hose:mid.y-=.003*abs(cos(a))**11
                if key in (LAB,FIELD):
                    # Reserve space inside the straight coat, including the outside
                    # of each knee and the upper seat where the coat hangs free.
                    width,depth,center=self.shape(z)
                    radius=sqrt((mid.x/width)**2+((mid.y-center)/depth)**2)
                    factor=1-smooth(z,.455,.602)*max(0,1-.855/max(.001,radius))
                    mid.x*=factor
                    mid.y=center+(mid.y-center)*factor
                return mid
            p.grid((len(rows)-1)*(1 if c.low else 3),12 if c.low else 24,leg,
                   'bd8764' if hose else lambda u,t:rgb(self.pants)*(.98+.065*cos(t*tau*6)+.035*sin(u*31)),
                   bind,True)
            p.flush(('Sheer stockings.' if hose else 'Pressed legs.')+side,'trousers')
            if key==DIG:
                anchor=leg(.705,.22*h)
                p.box(anchor,X*.022,Y*.063,Z*.065,self.pants,'DEF-thigh.'+side)
                p.box(anchor+Z*.046,X*.027,Y*.066,Z*.021,self.edge,'DEF-thigh.'+side)
                p.flush('Cargo pockets','trim',smooth=False)
            self.shoe(side,foot)

    def shoe(self,side,foot):
        c,key=self.c,self.key
        toe=c.tip('DEF-toe.'+side)
        fwd=norm(V((toe.x-foot.x,toe.y-foot.y,0)))
        right=Z.cross(fwd)
        loc=V((foot.x,foot.y,0))
        high=key==PRESS
        boot=key==DIG
        base='462821' if key!=LAB else '30262b'
        p=Part(c,'Oxfords.'+side if not high else 'Court shoes.'+side,'DEF-foot.'+side,rough=.51)
        rings=[]
        for z,rx,ry,o in [(0,.047,.126,.065),(.014,.049,.128,.065),(.027,.048,.123,.065),(.043,.045,.112,.063),
                          (.061,.044,.089,.033),(.088,.042,.063,.010),(.109,.045,.056,.004)]:
            rings.append([loc+right*(rx*cos(a)*(1-.14*sin(a))*(.89 if high else 1))+
              fwd*(o-ry*sin(a))+Z*(z+(.054*clamp((.125-o+ry*sin(a))/.133)*max(0,1-z/.119) if high else 0))
              for a in angles(p.n(18,10))])
        p.grid(rings,['231b18','34201a',base,tint(base,1.28),base,base,base],True,True)
        if high:
            p.lathe(loc-fwd*.018,Z,[(0,.014,.016,'261714'),(.020,.015,.015,'301e1a'),(.066,.037,.036,base)],9)
            p.rod(loc+Z*.056+fwd*.104-right*.033,loc+Z*.056+fwd*.104+right*.033,.007,'844d32')
        if boot:
            p.lathe(loc,Z,[(z,r,r*1.14,k) for z,r,k in [(.061,.046,base),(.116,.049,'674126'),
                (.20,.051,'69452c'),(.257,.062,'805338'),(.284,.067,'5d3624'),(.301,.067,'97673c')]],p.n(16,9))
        if not high and not c.low:
            for j in range(9 if boot else 4):
                z=.071+.010*j if j<4 else .123+.026*(j-4)
                l=.092-.010*j if j<4 else .059+.003*(j-4)
                ctr=loc+Z*z+fwd*l
                for h in (-1,1):
                    p.rod(ctr+right*(h*.024),ctr-right*(h*.024)+Z*.007,.0021,tint(base,1.95),5)
        shell(p,'boots',surface='boot')

    def hat(self):
        c,k=self.c,self.key
        if k not in (OP,DIG,FIELD):return
        hat,band,lip={OP:('674532','291d1c','8f6845'),DIG:('ddb47a','a96732','fae1a0'),
                      FIELD:('77603d','4a3022','a47f48')}[k]
        rx={OP:.145,DIG:.195,FIELD:.18}[k]
        cy=-.048 if k==OP else -.046 if k==FIELD else -.036
        z=1.674 if k==OP else 1.663
        p=Part(c,'Felt and grosgrain',HEAD)
        rows=[]
        profile=[(rx-.003,-.006,hat),(rx,0,lip),(rx-.006,.003,hat),(.101,.005,hat),(.098,.009,band),
                 (.096,.036,band),(.094,.04,hat),(.09,.093,hat),(.083,.106,hat),(.067,.109,hat),(.045,.093,tint(hat,.87))]
        for j,(rad,d,col) in enumerate(profile):
            ring=[]
            for a in angles(p.n(36,16)):
                bend=(.016*cos(2*a)+.007*sin(a)) if k==OP else (.013*cos(2*a+.55)-.013*cos(a))
                dent=.013*smooth(d,.044,.092)*max(0,-sin(a*2))**2 if k==OP else 0
                ease=.009 if k==FIELD and j>=3 else 0
                pt=V(((rad+ease-dent)*cos(a),cy+(rad+.022+ease-dent)*sin(a),
                      z+d+ease+(bend if j<3 else .003*cos(3*a))))
                ring.append(c.pose.get(HEAD,M.Identity(4))@pt)
            rows.append(ring)
        p.grid(rows,[r[2] for r in profile],True)
        p.cap(list(range(len(p.verts)-len(rows[-1]),len(p.verts))),False)
        p.grid([rows[0],rows[3]],tint(hat,.73),True,flip=True)
        shell(p,'tailoring',keep=k==FIELD)

    def bag(self,pack=False):
        c,k=self.c,self.key
        p=Part(c,'Backpack' if pack else 'Leather dispatch bag',BACK if pack else PELVIS,rough=.56)
        if pack:
            ctr=V((0,.189,1.19));ax=X*.164;ay=Y*.094;az=Z*.19
            front=Y
        else:
            ctr=V((-.213,.058,.913));ax=Y*.127;ay=-X*.050;az=Z*.112
            if k==DIG:ctr=V((-.176,-.115,.940));ax=V((.045,-.049,0));ay=V((-.033,-.031,0));az=Z*.069
            front=norm(ay)
        hue='8b5b32' if pack else self.hide
        across=norm(ax)
        def mount(x,y,z):
            return ctr+across*x+front*y+Z*(z+.011*(x/ax.length)**2)
        satchel(p,mount,ax.length,ay.length,az.length,.29,(-.56,.56),hue,tint(hue,1.23),True)
        if pack:
            p.lathe(ctr+az*1.11,X,[(-.181,.057,.057,'a48050'),(-.171,.065,.065,'d2a166'),
                   (.171,.065,.065,'c19a69'),(.181,.057,.057,'8c653e')],p.n(13,8))
            for h in (-1,1):
                satchel(p,lambda x,y,z:mount(h*(.157+y),-h*x,z-.044),
                        .065,.038,.099,.29,[0],tint(hue,.89),tint(hue,1.18))
                wrap=ctr+az*1.11+X*h*.112
                p.rod(wrap-X*.009,wrap+X*.009,.068,self.hide)
        shell(p,'gear',surface='hide')
        if k==DIG and not pack:return
        p=Part(c,'Shoulder straps',BACK)
        for sign in ([1,-1] if pack else [1]):
            path=[]
            for z in [1.0,1.073,1.143,1.226,1.316,1.378,1.418]:
                if pack:
                    path.append(self.radius(z,sign*(1.48-.67*smooth(z,1.,1.249)),.011 if k==FIELD else .018))
                else:
                    a=-1.524+2.19*((z-1.)/.418)**.64
                    path.append(self.radius(z,a,.013 if k==OP else .027))
            path.extend([V((sign*.127,-.073,1.455)),V((sign*.122,-.016,1.47)),V((sign*.121,.063,1.427))])
            if pack:path.append(V((sign*.124,.152,1.326)))
            else:
                for z in [1.375,1.30,1.22,1.153,1.091,1.0]:
                    a=pi+.965-1.65*((z-1.)/.375)
                    path.append(self.radius(z,a,.012))
            p.ribbon(path,X*.017,.0035,self.hide,tint(self.hide,1.29))
        shell(p,'belt',surface='hide')

    def camera(self):
        c=self.c
        black,grey,light='22262b','49484a','91806a'
        base=V((-.277,-.095,1.53))
        p=Part(c,'Camera.Movement',R,.55,.38)
        p.box(base,X*.063,Y*.137,Z*.059,black)
        p.box(base-Z*.046,X*.065,Y*.143,Z*.011,grey)
        p.box(base+Z*.057,X*.061,Y*.134,Z*.006,grey)
        p.box(base-X*.062,X*.007,Y*.101,Z*.042,'333032')
        for sign in (-1,1):
            axle=base+Y*(.069*sign-.004)+Z*.108
            p.lathe(axle,X,[(d,r,r,col) for d,r,col in
                [(-.052,.059,grey),(-.048,.066,light),(-.043,.066,black),(.042,.066,black),
                (.047,.066,light),(.051,.062,grey)]],p.n(24,12))
            for s in (-1,1):
                lid=axle+X*(s*.052)
                p.rod(lid,lid+X*s*.005,.048,'28282a',p.n(17,8))
                p.rod(lid,lid+X*s*.011,.012,BRASS,p.n(12,6))
                if not c.low:
                    for a in angles(5):
                        o=lid+(Y*sin(a)+Z*cos(a))*.033
                        p.rod(o+X*s*.004,o+X*s*.006,.010,'14161b',9)
        # Short rack and an offset ocular, both clear of the eye line.
        p.lathe(base+X*.070+Z*.039,-Y,[(-.073,.018,.018,black),(-.060,.019,.019,light),
            (.08,.018,.018,black),(.097,.021,.021,grey)],p.n(14,8))
        p.box(base+X*.067+Y*.069,X*.011,Y*.015,Z*.034,grey)
        p.rod(base+X*.069-Y*.026+Z*.041,base+X*.116-Y*.026+Z*.057,.015,grey)
        p.rod(base+X*.116-Y*.061+Z*.057,base+X*.116+Z*.057,.018,black)
        optic=base-Y*.136-Z*.004
        p.lathe(optic,-Y,[(d,r,r,col) for d,r,col in [(0,.043,grey),(.012,.043,light),(.018,.035,black),
             (.045,.035,black),(.048,.038,BRASS),(.055,.038,grey),(.058,.036,black),(.075,.048,grey),
             (.090,.049,black),(.094,.047,light),(.094,.041,black),(.088,.038,'112330')]],p.n(26,13))
        p.rod(optic-Y*.087,optic-Y*.089,.033,'314e5c',p.n(18,9))
        p.rod(optic-Y*.089+Z*.008+X*.015,optic-Y*.090+Z*.008+X*.015,.008,'b1d2cb')
        c.aim('tip_R',optic-Y*.094)
        for s in (-1,1):
            o=base+X*s*.070+Y*.041
            p.rod(o-X*s*.006,o+X*s*.004,.026,light,p.n(15,7))
            p.rod(o+X*s*.004,o+X*s*.008,.019,black,p.n(12,7))
        shell(p,'gear')
        # A sloped cork rest sits along the lateral clavicle.
        p=Part(c,'Camera.Shoulder rest',R,.04,.72)
        p.box(V((-.238,-.028,1.469)),X*.077,Y*.073,Z*.006,'462819')
        p.box(V((-.280,-.031,1.455)),X*.022,Y*.064,Z*.010,'39291e')
        shell(p,'belt',True,'hide')
        p=Part(c,'Camera.Yoke',R,.57,.45)
        g,a=c.handles['R']
        g+=V((.004,0,0))
        q=g+a*.085
        p.rod(q,q+Z*.039,.012,grey)
        p.rod(q+Z*.022,base-Y*.115-Z*.044,.013,grey)
        g2,b=c.handles['L']
        g2+=V((0,.008,-.004))
        foot=g2-X*.070
        p.rod(foot,foot+Z*.114,.012,grey)
        p.rod(foot+Z*.114,base-Y*.104-Z*.047,.012,black)
        p.rod(foot-X*.012,foot+X*.009,.018,light)
        shell(p,'gear',True)
        for hand,start,axis,offsets in [('R',g,a,(-.047,.089)),('L',g2,b,(-.069,.051))]:
            handle=Part(c,'Camera.Grip.'+hand,R,.15,.45)
            handle.rod(start+axis*offsets[0],start+axis*offsets[1],.0078,'714127',handle.n(12,7))
            shell(handle,'gear',True,'hide')
        c.notes['support']={'pose':'Right shoulder, right vertical grip, left horizontal crank',
             'parent':R,'heightFactor':1.056,'headTiltDegrees':6}

    def microphone(self):
        c=self.c
        p=Part(c,'Ribbon microphone',L,.61,.31)
        g,a=c.handles['L']
        p.lathe(g,a,[(t,r,r,k) for t,r,k in [(-.075,.010,'544239'),(-.062,.007,'aa864f'),(.068,.007,'37333a'),
           (.093,.013,'d8b36e'),(.105,.028,'6a5144'),(.115,.033,'bdb09a'),(.161,.033,'776854'),(.176,.019,'dbbe95')]],p.n(18,9))
        for j in range(0,7,2 if c.low else 1):
            t=.113+j*.007
            p.rod(g+a*t,g+a*(t+.003),.034,'473d36',p.n(16,8))
        shell(p)
        # A narrow bound edge sits in the curled hand, the pages fall along
        # the outside of the coat. The leather boards hinge directly on it.
        anchor,axis=c.handles['R']
        down=norm(-Z+X*.22+axis*axis.z)
        outward=norm(down.cross(axis))
        p=Part(c,'Press notebook',R)
        p.rod(anchor-axis*.075,anchor+axis*.075,.0054,'783f20',p.n(12,7))
        for h in (-1,1):
            p.box(anchor+axis*(h*.067)+down*.022,axis*.011,outward*.006,down*.024,'924822')
        mid=anchor+down*.120
        p.box(mid,axis*.074,outward*.009,down*.076,'efd3a0')
        for h in (-1,1):
            p.box(mid+outward*h*.010,axis*.078,outward*.002,down*.080,'914727')
        p.box(mid-down*.079,axis*.078,outward*.013,down*.005,'62301a')
        p.box(mid+outward*.013-down*.025,axis*.044,outward*.001,down*.016,'d9b363')
        shell(p,keep=True)

    def book(self):
        color='244576'
        p=Part(self.c,'Bound blue monograph',R)
        pos,axis=self.c.handles['R']
        axis=-axis
        height=norm(Y.cross(-axis)+Y*.25)*.107
        width=axis*.080
        mid=pos+height+Y*.006-X*.018
        side=norm(width.cross(height))
        p.box(mid-height,width*1.05,side*.021,height*.061,'163660')
        p.box(mid,width,side*.015,height,'decba2')
        for sign in (-1,1):p.box(mid+side*sign*.017,width*1.045,side*.003,height*1.034,color)
        p.box(mid-width,width*.048,side*.019,height*1.03,tint(color,.76))
        p.box(mid+side*.021,width*.42,side*.001,height*.115,'d9b363')
        p.box(mid+side*.023,width*.36,side*.001,height*.081,tint(color,1.26))
        if self.key==LAB:
            # Seat the entire book on the fingers along the gravity vector.
            from mathutils.bvhtree import BVHTree
            hand=next(obj for obj in self.c.items if obj['r5_group']=='skin').data
            fingers=BVHTree.FromPolygons([v.co for v in hand.vertices],[f.vertices[:] for f in hand.polygons])
            def blocked(dz):
                return fingers.overlap(BVHTree.FromPolygons([v+Z*dz for v in p.verts],p.faces))
            bottom,top=0.,.105
            for _ in range(10):
                step=(bottom+top)*.5
                if blocked(step):bottom=step
                else:top=step
            if blocked(top):raise ValueError('Unable to place the book on the palm')
            p.verts=[v+Z*(top+.0018) for v in p.verts]
        shell(p,keep=self.key==LAB)

    def guitar(self):
        c=self.c
        hand,x=c.handles['L']
        hand=hand+V((-.002,.0005,.004))
        x=norm(x-Y*.057)
        v=norm(x.cross(Y))
        face=norm(x.cross(v))
        mid=hand-x*.570-face*.006
        def at(d,h,f):return mid+x*d+v*h+face*f
        body=Part(c,'Electric guitar | bound double cutaway',R,.16,.32)
        def cutout(outline,color,f,rim):
            contour=[]
            for i,b in enumerate(outline):
                a,b,d,e=[V(outline[(i+off)%len(outline)]) for off in (-1,0,1,2)]
                for j in range(1 if c.low else 4):
                    t=j/4
                    contour.append((2*b+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*b-a-3*d+e)*t**3)*.5)
            # Blender tessellates the concave perimeter instead of a fan across the horns.
            rows=[[at(a*k,b*k,f+z) for a,b in contour] for k,z in [(1,-rim),(1,0),(.965,.004)]]
            body.grid(rows,[tint(color,.6),'e6bb73',color],True)
            n=len(contour);stop=len(body.verts)
            body.face(tuple(range(stop-n,stop)))
            body.face(tuple(reversed(range(stop-3*n,stop-2*n))))
        cutout([(-.211,.012),(-.202,-.082),(-.133,-.145),(-.052,-.153),(.044,-.101),
                (.115,-.118),(.2,-.087),(.137,-.055),(.154,-.022),(.164,.028),
                (.183,.067),(.251,.097),(.212,.137),(.132,.137),(.056,.096),
                (-.038,.14),(-.136,.148),(-.207,.094)],'b02823',.019,.047)
        cutout([(-.079,-.055),(-.009,-.086),(.091,-.081),(.119,-.049),(.122,.042),(.081,.045),
                (.035,.029),(-.045,.034)],'f4d598',.026,.005)
        shell(body,'gear')
        p=Part(c,'Rosewood fretboard and bridge',R,.12,.42)
        p.box(at(.381,0,0),x*.251,v*.008,face*.0038,'5b3324')
        p.box(at(.383,0,.0045),x*.253,v*.008,face*.0016,'231b1b')
        p.box(at(.690,0,.002),x*.061,v*.030,face*.011,'a44329')
        for d in (-.112,-.047,.059,.110):
            p.box(at(d,0,.034),x*.011,v*.045,face*.004,'f1c678' if d<-.10 else '292024')
        for j in range(3):
            for h in [-1,1]:
                pin=at(.652+j*.033,h*.035,.004)
                p.rod(pin-v*.009,pin+v*.009,.007,'efbe70')
            center=at(-.112+.042*j,-.097,.03)
            p.rod(center,center+face*.009,.012,BRASS)
        for i in range(0,21,3 if c.low else 1):
            d=.629-.685*(1-2**(-i/12))
            p.box(at(d,0,.0064),x*.0017,v*.008,face*.0007,'d9c6a4')
        for j in range(0,6,3 if c.low else 1):
            p.rod(at(-.118,(j-2.5)*.010,.039),at(.63,(j-2.5)*.0034,.007),.00094,'ead8ba',4)
        shell(p,'gear')
        strap=Part(c,'Guitar strap',BACK)
        strap.ribbon([at(-.174,.072,-.025),V((-.195,.066,1.080)),V((.135,.098,1.331)),
           V((.132,.02,1.445)),V((.122,-.079,1.452)),V((.086,-.166,1.332)),
           at(.218,.11,-.010)],X*.024,.003,'3f201d','bc7440')
        shell(strap,'belt',surface='hide')
        c.aim('tip_R',at(.751,0,.005))

    def scroll(self):
        c=self.c
        p=Part(c,'Rolled field plan',R)
        g,a=c.handles['R']
        g+=V((.002,.002,.004))
        p.lathe(g,a,[(l,r,r,col) for l,r,col in [(-.188,.024,'ba8647'),(-.182,.026,'efd8a1'),
             (-.111,.026,'dfb968'),(-.085,.012,'87533a'),(-.041,.006,'7a492f'),(.067,.006,'824d25'),
             (.079,.021,'b07b4a'),(.086,.023,'edd19b'),(.19,.023,'f7d99c')]],p.n(17,9))
        for r,col in [(.017,'b58148'),(.013,'f4d9a6'),(.009,'633a19')]:
            end=g+a*(.194-r*.2)
            p.rod(end-a*.005,end,r,col,p.n(14,7))
        shell(p)
        c.aim('tip_R',g+a*.194)
        p=Part(c,'Brush and brass ferrule',L,.18)
        g,a=c.handles['L']
        g+=V((0,.006,.002))
        p.lathe(g,a,[(d,r,r,k) for d,r,k in [(-.092,.005,'774421'),(.1,.005,'a56133'),(.115,.013,'e7b661'),
           (.136,.014,'b68338'),(.137,.015,'684635'),(.177,.022,'f5d9ab')]],p.n(14,8))
        shell(p)

    def net(self):
        c=self.c
        p=Part(c,'Butterfly net | ash handle and bent cane',BACK)
        center=V((-.339,.186,1.532))
        p.rod(V((-.07,.231,.94)),center-Z*.102,.011,'704220')
        def at(t,k):
            a=t*tau+.27*k
            r=(1-k**1.62)*.153+.006
            return center+Y*(k*.226)-Z*(.129*k*k)+(X*cos(a)+Z*sin(a))*r
        def ring(level,rad,col,n):
            for i in range(n):p.rod(at(i/n,level),at((i+1)/n,level),rad,col,5,cap=False)
        ring(0,.008,'b9874b',p.n(32,16))
        shell(p)
        # Crossed cotton tapes leave real holes in the net; the atlas stays opaque.
        p=Part(c,'Butterfly net | open cotton mesh',BACK,rough=.86)
        strands=10 if c.low else 22
        steps=4 if c.low else 9
        for j in range(strands):
            for sign in (-1,1):
                rows=[]
                for k in np.linspace(0,1,steps+1):
                    t=j/strands+sign*.233*k
                    spread=(.121+.072*k)/strands
                    rows.append([at(t+s*spread,k) for s in (-1,1)])
                p.grid(rows,'f6eacb' if sign>0 else 'e8d6b3')
        p.lathe(at(0,1)-X*.006,Y,[(-.012,.015,.015,'d3bf94'),(.012,.005,.005,'f8e1b1')],7)
        shell(p,'trim',keep=True,surface='woven')
        p=Part(c,'Field notes and spine',L)
        g,a=c.handles['L']
        across=norm(a.cross(V((0,-.7,1))))
        up=norm(across.cross(a))
        mid=g+up*.079-across*.024-a*.008+Z*.009
        for sign in [-1,1]:
            b=mid+a*.075*sign
            p.box(b,a*.073,across*.088,up*.013,'846040')
            p.box(b+up*.014,a*.069,across*.084,up*.005,'f6da98')
            if not c.low:
                for i in range(6):p.box(b+up*.020+across*(i-3)*.019,a*.049,across*.001,up*.001,'926f4e')
        shell(p)
        g,a=c.handles['R']
        g+=V((-.001,.008,.001))
        p=Part(c,'Cedar pencil',R)
        p.lathe(g,a,[(d,r,r,k) for d,r,k in [(-.122,.001,'212329'),(-.111,.005,'f1d9a5'),
            (-.097,.005,'da9d2a'),(.084,.005,'dba34f'),(.091,.005,'902f1f')]],7)
        shell(p)
        c.aim('tip_R',g-a*.122)

def final_grips(ctx):
    """Seat rigid props on the actual decimated hand and shoulder surfaces."""
    from trades import surface
    from mathutils.bvhtree import BVHTree
    palm=surface(*(o for o in ctx.items if o['r5_group']=='skin'))
    if ctx.key==OP:
        shoulder=surface(*(o for o in ctx.items if o.name.startswith(('Set-in sleeves','Shaped jacket'))))
        pad=next(o for o in ctx.items if o.name.startswith('Camera.Shoulder'))
        for step in range(12):
            delta=.001 if surface(pad).overlap(shoulder) else -.001
            for v in pad.data.vertices:v.co.z+=delta
            if delta<0 and surface(pad).overlap(shoulder):
                for v in pad.data.vertices:v.co.z+=.0016
                break
        pad.data.update()
    if ctx.key in (OP,FIELD):
        strap=next(o for o in ctx.items if o.name.startswith('Shoulder straps'))
        for _ in range(8):
            pairs=surface(strap).overlap(palm)
            if not pairs:break
            for i in {j for f,_ in pairs for j in strap.data.polygons[f].vertices}:
                strap.data.vertices[i].co.y+=.0015
        strap.data.update()
        return
    parts=[o for o in ctx.items if o.name.startswith(('Press notebook','Rosewood','Electric guitar'))]
    if not surface(*parts).overlap(palm):return
    vertices=[v for o in parts for v in o.data.vertices]
    faces=[]
    offset=0
    for ob in parts:
        faces.extend([offset+i for i in f.vertices] for f in ob.data.polygons)
        offset+=len(ob.data.vertices)
    for mm in range(1,9):
        for axis in (-Y,Y,X,-X,Z,-Z):
            delta=axis*(.001*mm)
            if palm.overlap(BVHTree.FromPolygons([v.co+delta for v in vertices],faces)):continue
            for v in vertices:v.co+=delta
            for ob in parts:ob.data.update()
            return

def build(c):
    o=Outfit(c)
    o.cut.skin()
    o.sleeves()
    o.legs()
    o.jacket()
    o.hat()
    if c.key in (OP,PRESS,DIG):o.bag()
    if c.key in (DIG,FIELD):o.bag(True)
    if c.key==OP:o.camera()
    if c.key==PRESS:o.microphone()
    if c.key==LAB:o.book()
    if c.key==BAND:o.guitar()
    if c.key==DIG:o.scroll()
    if c.key==FIELD:o.net()
