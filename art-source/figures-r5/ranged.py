"""Tailored ranged infantry, matchlocks, crossbow prods, archery and pilgrim cloth."""
from workshop import *
from uniform import Patch,Tailor,trunk_bind
from civilian import shell,curve,fabric_bend
from gear import Part,R,L,tint,angles
from trail import fitted_grip
from mathutils.bvhtree import BVHTree

QIN,JAN,MONK,GUN,BOW,XB=BATCH4
WOOD='763e20'
IRON='474545'
GOLD='c7904b'
BONE='e8d4b2'
INK='211d1e'
HIDE='58331e'
RED='9c2619'
COLOURS={
 QIN:('292932','7d241b','372e2a','3a2316','a9321f'),
 JAN:('a22921','d6aa52','f0e5cf','62211b','a22921'),
 MONK:('c57927','e6a64d','6c462b','332728','d78d36'),
 GUN:('714027','ac7c48','383331','533626','72432a'),
 BOW:('af9369','af8544','454c2e','492e1f','655139'),
 XB:('344c6c','6e8291','80614a','583420','344969')}

def guide(k):
    if k in (JAN,BOW):return (-.315,-.147,.843),(.343,-.252,1.066),-Y,V((.019,-.044,1)), 'R'
    if k==MONK:return (-.292,-.166,.898),(.295,-.301,1.108),-Y,V((.072,-.035,1)),'R'
    a=V((-.163,-.291,1.030))
    b=V((.229,-.333,.934))
    if k==GUN:a.z+=.073;b.z+=.083
    return a,b,b-a,b-a,None

def pole(k,side):
    if k==MONK:return V((-.46 if side=='R' else .36,.35,-1.36))
    return V((-.86 if side=='R' else .86,.44,-.89))

def paint(key,x,y,z,rough,metal,col,height,k):
    # Plate edges, peened rivets, diamond quilting and silk jacquard.
    for m in {QIN:(30,),JAN:(28,),MONK:(31,),XB:(29,)}.get(key,()):
        mask=k==m
        if not mask.any():continue
        u=np.arctan2(x[mask],-y[mask]-.03)*.171
        w=z[mask]
        if m==30:
            a=((u/.059+.5)%1)-.5;b=((w/.049+.5)%1)-.5
            line=(abs(a)>.444)|(abs(b)>.423)
            nail=(abs(a)-.308)**2+(b-.213)**2<.006
            col[mask]*=(.89+.15*np.cos(w*126)-.52*line)[:,None]
            col[mask]=np.where(nail[:,None],[.72,.41,.16],col[mask])
            height[mask]+=.21*nail-.19*line;metal[mask]=.58;rough[mask]=.48
        elif m==29:
            stitch=np.maximum(np.cos((u+w)*84),np.cos((u-w)*84))
            groove=np.maximum(stitch,0)**8
            col[mask]*=(1.05-.42*groove)[:,None]
            height[mask]+=.19-.21*groove
        else:
            pattern=np.cos(u*211+np.sin(w*83))*np.cos(w*165)
            col[mask]*=(1+(.14 if m==28 else .045)*pattern)[:,None]
            height[mask]+=.042*pattern
            if m==28:
                # Gold palmettes along the hem and both edges of the caftan.
                center=.024+.118*np.clip((w-1.09)/.367,0,1)**1.74
                edge=np.minimum(abs(abs(u)-center),abs(w-.634))
                phase=np.where(w<.69,u,w)*93
                braid=(abs(edge-.021-.009*np.cos(phase))<.0029)|(edge<.003)
                leaves=((edge-.032)**2/.000146+np.sin(phase)**2/.19<1)
                embroidery=(braid|leaves)&((w<.694)|(w>1.073))
                col[mask]=np.where(embroidery[:,None],[.81,.47,.108],col[mask])
                height[mask]+=.136*embroidery
                rough[mask]-=.13*embroidery

class Archer:
    def __init__(self,c):
        self.c=c;self.k=k=c.key;self.low=c.low
        self.main,self.trim,self.pants,self.boot,self.sleeve=COLOURS[k]
        self.n=26 if c.low else 58
        self.hem={QIN:.704,JAN:.59,MONK:.527,GUN:.796,BOW:.742,XB:.735}[k]
        self.bind=fabric_bend if k in COATS else trunk_bind
        self.stations=np.array([(self.hem,.203,.157,-.027),(.91,.189,.142,-.027),
            (.972,.187,.133,-.03),(1.056,.174,.123,-.035),(1.129,.182,.131,-.038),
            (1.285,.205,.148,-.036),(1.36,.214,.134,-.031),(1.417,.203,.111,-.027),
            (1.462,.128,.092,-.028),(1.478,.079,.079,-.035)])
        if k==GUN:self.stations[0,1]=.189

    def pos(self,z,a,extra=0):
        rx,ry,cy=[float(np.interp(z,self.stations[:,0],v)) for v in self.stations.T[1:]]
        loose=smooth(z,1.061,self.hem)
        f=.002*cos(a*7+4*z)+.0052*loose*sin(14*a+.36*sin(z*13))+.0026*sin(5*a+48*z)*smooth(z,1.345,1.06)
        return V(((rx+extra+f)*sin(a),cy-(ry+extra+f)*cos(a),z))

    def strip(self,p,z1,z2,a1,a2,w,col,offset=.012,bone=None):
        p.grid(17 if not self.low else 9,3,lambda u,t:self.pos(z1+(z2-z1)*u,a1+(a2-a1)*u+(t-.5)*w,offset),col,bone or self.bind)

    def bodice(self):
        k,c=self.k,self.c
        p=Patch(c)
        def cloth(u,t):
            z=curve(self.stations,u)[0]
            a=t*tau
            q=self.pos(z,a)
            q.z-=.020*max(0,cos(a))**5*smooth(z,1.269,1.478)
            q.z+=.007*sin(a*7)*(1-u)**4
            return q
        p.grid(15 if c.low else 32,self.n,cloth,lambda u,t:rgb(self.main)*(.976+.064*sin(73*t+u*5)),self.bind,True)
        # Close the neckline under the collar, from the turned edge into the neck.
        def neck(u,t):
            a=t*tau
            return cloth(1.,t).lerp(V((.045*sin(a),-.034-.058*cos(a),1.467)),u)
        p.grid(2,self.n,neck,self.main,BACK,True)
        ob=p.flush('Tunic. Fitted trunk','shirt')
        if k in (QIN,JAN,MONK,XB):ob['r51_surface']={QIN:'scales',JAN:'brocade',XB:'quilt',MONK:'cotton'}[k]
        # Turned front, overlapping hems and a sash following the actual chest.
        if k==MONK:
            for sign in (1,-1):
                self.strip(p,1.173,1.448,sign*-.32,sign*.45,.21,'925220',.011 if sign>0 else .019)
            def kashaya(u,t):
                a=-.91+1.889*u+(t-.5)*(.862-.32*u)
                z=1.01+.454*u+.023*sin(2*pi*t)*u-.028*sin(pi*u)
                return self.pos(z,a,.036+.012*cos(5*pi*t+.9*sin(u*7))+.009*sin(pi*u))
            p.grid(14 if self.low else 26,10 if self.low else 24,kashaya,
                lambda u,t:rgb('733915')*(.9+.2*cos(5*pi*t+.9*sin(u*7))),self.bind)
            for edge in (0,.94):
                p.grid(17,2,lambda u,t:kashaya(u,edge+.06*t)-Y*.004,'ad7130',self.bind)
            self.strip(p,1.04,1.454,3.95,2.321,.624,'673815',.018)
        if k==JAN:
            # The dark under-coat is visible inside the turned revers.
            def opening(z):
                return .093+.602*smooth(z,1.088,1.458)**1.36+.298*smooth(z,1.004,self.hem)
            # Ease the two cloth layers away from the chest at the sternum.
            def lining(u,t):
                z=self.hem+u*.864
                return self.pos(z,(2*t-1)*opening(z),.021+.006*smooth(z,1.1,1.25))
            p.grid(32,12,lining,'631d17',self.bind)
            p.flush('Caftan. Velvet inset','tailoring')
            for h in (-1,1):
                def facing(u,t):
                    z=self.hem+u*.867
                    return self.pos(z,h*(opening(z)*.957+.178*t),.036+.009*sin(pi*t)+.007*u**3)
                p.grid(13 if self.low else 23,4,facing,'8e1d17',self.bind,False,h<0)
                p.grid(24,2,lambda u,t:facing(u,t*.196)-Y*.009,self.trim,self.bind,False,h<0)
            for z in (1.131,1.188,1.245,1.302):
                for h in (-1,1):
                    p.badge(self.pos(z,h*(opening(z)+.096),.064),.011,self.trim,BACK)
            p.flush('Caftan. Gold facings','tailoring')['r51_keep']=True
        for h in (-1,1):
            if k!=JAN:self.strip(p,self.hem,1.045,h*.081,h*.042,.049,self.trim,.013)
        if k in (MONK,JAN):
            for z,w in ((.009,.023),(.039,.006)):
                p.grid(2,self.n,lambda u,t:self.pos(self.hem+z+w*u,t*tau,.008),self.trim,self.bind,True)
        if k==BOW:
            for h in (-1,1):
                p.grid(14,11,lambda u,t:self.pos(.906+u*.536,h*(.18+.245*u+1.89*t),.013),'545635',self.bind)
        p.flush('Coat revers','tailoring')
        folds=[(.982,.118,'47201a',.032),(.988,.011,GOLD,.037),(1.08,.012,GOLD,.037),(1.025,.026,'8d4b25',.038)]
        for z,w,col,d in (folds if k==JAN else [(1.004,.078,HIDE if k!=MONK else '674126',.026),(1.013,.009,self.trim,.028),(1.063,.009,self.trim,.029)]):
            p.grid(1 if k==JAN and self.low else 3,self.n,lambda u,t:self.pos(z+w*u,t*tau,d+(.034 if k==JAN else 0)),col,self.bind,True)
        if k!=MONK:
            p.box(self.pos(1.04,0,.075 if k==JAN else .034),X*.046,Y*.008,Z*.033,GOLD,PELVIS)
            p.box(self.pos(1.04,0,.083 if k==JAN else .042),X*.036,Y*.005,Z*.024,HIDE,PELVIS)
        else:
            for j in range(2):self.strip(p,.742,1.066,-.03+j*.47,.28,.25,'5a3923',.036)
            p.box(self.pos(1.041,.23,.03),X*.035,Y*.019,Z*.028,'764825',PELVIS)
        belt=p.flush('Girdle and knot','belt')
        if k==JAN:belt['r51_keep']=True

    def limbs(self):
        c,k=self.c,self.k
        t=Tailor(c)
        exposed=t.hand|(t.arm&(abs(t.fit[:,0])>.449))
        if k==MONK:
            # A plane perpendicular to the rest forearm keeps a complete skin ring under each sleeve.
            exposed=t.hand.copy()
            t.xyz=t.xyz.copy()
            for side,h in SIDES:
                joint='DEF-forearm.'+side
                wrist='DEF-hand.'+side
                start=c.rest[joint][0]
                rest=c.rest[wrist][0]-start
                axis=c.p(wrist)-c.p(joint)
                factor=(t.fit-np.array(start))@np.array(rest)/rest.length_squared
                keep=t.arm&(t.fit[:,0]*h>.21)&(factor>(.503 if side=='L' else .03))
                exposed|=keep
                chosen=keep&(factor<.86)&~t.hand
                u=factor[chosen,None]
                offset=t.fit[chosen]-np.array(start)-u*np.array(rest)
                radius=np.linalg.norm(offset,axis=1,keepdims=True)
                shape=np.interp(u,[0,.19,.35,.63,.86],[.033,.039,.041,.036,.031])
                offset*=np.minimum(1,shape/np.maximum(radius,.0001))
                target=np.array(c.p(joint))+u*np.array(axis)+offset@np.array(rest.rotation_difference(axis).to_matrix()).T
                blend=np.clip((.86-u)/.37,0,1)
                t.xyz[chosen]+=(target-t.xyz[chosen])*blend**2*(3-2*blend)
        t.skin(exposed)
        for side,h in SIDES:
            a,b,w=[c.p('DEF-'+n+'.'+side) for n in ('upper_arm','forearm','hand')]
            upper='DEF-upper_arm.'+side
            fore='DEF-forearm.'+side
            n=12 if c.low else 25
            def ring(u,t):
                dist,rad=curve(rows,u)
                if dist<0:
                    center=a+Z*(-dist)-X*(h*abs(dist)*.61)
                else:center=a.lerp(b,dist) if dist<=1 else b.lerp(w,dist-1)
                dr=norm((b-a).normalized().lerp((w-b).normalized(),smooth(dist,.76,1.19)))
                across=norm((b-a).cross(w-b)) if k==MONK else norm(dr.cross(Y))
                along=dr.cross(across)
                ang=t*tau
                direction=across*cos(ang)+along*sin(ang)
                if k in (GUN,MONK,JAN):
                    sag=smooth(dist,.06,.84)*(1-smooth(dist,cuff-.19,cuff))
                    rad=rad*(.925-.093*sag)+sag*(.016*max(0,-direction.z)+.003*sin(ang*6+dist*13))
                    center-=Z*(.012*sag)
                return center+direction*(rad+.0032*sin(5*ang+dist*2)+.0019*sin(11*ang-dist))
            cuff=1.23 if k in (MONK,BOW,QIN) else 1.81
            if k==MONK and side=='L':cuff=1.645
            end=.074 if k==MONK else .055 if k==JAN else .052
            rows=[(-.076,.024),(-.056,.069),(.013,.094),(.21,.098),(.51,.088),(.72,.084),(.92,.078),
                  (1.025,.082),(1.103,.076),(cuff-.065,end+.01),(cuff,end),(cuff+.028,end-.018)]
            if k==MONK:
                rows[-1]=(cuff+.012,end-.005)
            p=Patch(c)
            def bind(v):
                f=smooth((v-b).dot(norm(w-a)),-.045,.053)
                return {upper:1-f,fore:f}
            p.grid(14 if c.low else 27,n,ring,self.sleeve,bind,True)
            sleeve=p.flush('Fitted sleeve.'+side,'shirt')
            if k==XB:sleeve['r51_surface']='quilt'
            fin=Part(c,'Cuff.'+side,fore)
            color='a87333' if k==JAN else BONE if k==GUN else self.trim
            fin.lathe(b.lerp(w,cuff-1),w-b,[(f,end*r,end*r,col)for f,r,col in [
                (-.062,1.15,color),(-.042,1.14,tint(color,.85)),(-.037,1.15,color),(.007,1.06,color),(.01,.72,color)]],n,cap=False)
            shell(fin,'tailoring')
            if k in (MONK,JAN):
                # Turn the shoulder seam towards the neck to cover the top of the sleeve.
                patch=Patch(c)
                def panel(u,t):
                    theta=pi*t
                    curve=.11+.005*sin(pi*u)
                    x=(.083+.151*u)*h
                    return V((x,-.033-curve*cos(theta),1.355+(.12-.025*u**2)*sin(theta)))
                patch.grid(7,13,panel,self.main,BACK,False,h<0)
                patch.flush('Shoulder cloth.'+side,'tailoring')
            if k==QIN:
                arm=Part(c,'Laced shoulder.'+side,upper,.32)
                for j in range(3):
                    r=.114-.006*j
                    arm.lathe(a.lerp(b,.16+.156*j),b-a,[(-.06,r*.97,r*.97,INK),(-.047,r,r,'393638'),(-.005,r,r,'343337'),(0,r,r,RED)],n,cap=False)
                shell(arm,'metal',surface='scales')
            if k in (QIN,BOW):
                arm=Part(c,'Bracer.'+side,fore)
                arm.lathe(b.lerp(w,.62),w-b,[(-.062,.066,.066,'45241b'),(-.048,.063,.063,'795132'),(.033,.051,.051,HIDE),(.047,.053,.053,GOLD)],n,cap=False)
                shell(arm,'tailoring',surface='hide')
            self.leg(side,h)

    def leg(self,side,h):
        c,k=self.c,self.k
        foot,shin,thigh=['DEF-'+n+'.'+side for n in ('foot','shin','thigh')]
        ankle,knee,hip=[c.p(nm) for nm in (foot,shin,thigh)]
        fw=c.tip('DEF-toe.'+side)-ankle;fw.z=0;fw.normalize()
        lat=Z.cross(fw)
        root=V((ankle.x,ankle.y,0))
        p=Part(c,'Welted shoe.'+side,foot)
        n=p.n(22,10)
        def centre(z):
            q=ankle.lerp(knee,clamp((z-ankle.z)/(knee.z-ankle.z))) if z<=knee.z else knee.lerp(hip,clamp((z-knee.z)/(hip.z-knee.z)))
            f=smooth(z,.537,.852)
            return V((q.x*(1-f)+h*.079*f,q.y*(1-f)-.028*f,z))
        def at(z,r,a,d=1.08):return centre(z)+lat*sin(a)*r+fw*cos(a)*r*d
        b=self.boot
        rows=[(0,.052,.131,.069,'251a18'),(.017,.057,.135,.068,'352019'),(.024,.056,.134,.068,'92633f'),
          (.045,.055,.117,.065,b),(.069,.051,.1,.043,tint(b,1.13)),(.102,.048,.071,.019,b),(.126,.048,.058,.008,b)]
        p.grid([[root+lat*cos(a)*r+fw*(off-sin(a)*l)+Z*(z+.006*smooth(-sin(a),.69,1)) for a in angles(n)] for z,r,l,off,_ in rows],[row[-1] for row in rows],True,True)
        shell(p,'boots')
        top=.347 if k in (QIN,XB,BOW) else .318 if k==JAN else .391
        col=BONE if k in (GUN,MONK) else b
        p=Part(c,'Calf wrap.'+side,shin)
        rows=[(.063,.051,b),(.11,.057,b),(.122,.056,tint(b,.76)),(.129,.054,col),
              (.176,.054,col),(top-.067,.071,col),(top-.031,.073,tint(col,.81)),(top-.023,.075,col),(top,.073,col),(top+.003,.054,col)]
        p.grid([[at(z,r,a) for a in angles(n)] for z,r,_ in rows],[row[-1] for row in rows],True)
        if k in (MONK,QIN):
            steps=24 if c.low else 54
            for sign in [-1,1]:
                def braid(i):
                    u=i/steps
                    return at(.132+(top-.147)*u,.056+.019*smooth(u,.15,.79),u*sign*3.11*tau)
                p.ribbon([braid(j) for j in range(steps+1)],Z*.006,.0015,'fff2d8' if k==MONK else '772217','b69c7a')
        shell(p,'boots')
        puff=k in (JAN,GUN,MONK)
        rows=[(top-.058,.049,.05),(top-.003,.058,.062),(top+.017,.065,.067),
             (top+.048,.098 if puff else .078,.112 if puff else .089),
             (top+.081,.103 if puff else .079,.114 if puff else .092),(.524,.089,.093),
             (.571,.092,.099),(.66,.088,.105),(.755,.09,.11),(.85,.085,.109),(.958,.073,.091)]
        def breech(u,t):
            z,rx,ry=curve(rows,u)
            a=t*tau;r=.004*cos(a*8+z*23)+.005*sin(a*4-z*61)*smooth(z,.755,.47)
            mid=centre(z)
            point=mid+V(((rx+r)*sin(a),-(ry+r)*cos(a),.005*cos(a*4+z*61)))
            # The upper breeches close under the overlapped front panels.
            f=smooth(z,self.hem-.1,self.hem-.012)
            dist=((point.x/.181)**2+((point.y+.03)/.121)**2)**.5
            shrink=1-f*max(0.,1-1/max(.1,dist))
            point.x*=shrink
            point.y=(point.y+.03)*shrink-.03
            return point
        def binding(v):
            f=smooth(v.z,knee.z-.06,knee.z+.06)
            e=smooth(v.z,.819,.92)
            return {thigh:f*(1-e),shin:(1-f)*(1-e),PELVIS:e}
        mesh=Patch(c)
        mesh.grid(14 if c.low else 33,15 if c.low else 31,breech,self.pants,binding,True)
        mesh.flush('Gathered breeches.'+side,'trousers')

    def fittings(self):
        k,c=self.k,self.c
        p=Patch(c)
        if k==QIN:
            for j in range(12):
                a0=(j+.5)*tau/12
                def skirt(u,t):
                    a=a0+(t-.5)*.506
                    return self.pos(.738+u*.286,a,.010+.0015*sin(a*6))
                def bind(q):
                    return {(bone.replace('robe_','tasset_')):w for bone,w in fabric_bend(q).items()}
                p.grid(7,5,skirt,'333236',bind)
                p.grid(1,5,lambda u,t:skirt(u*.038,t)+V((sin(a0),-cos(a0),0))*.003,'862418',bind)
            p.flush('Qin articulated lames','tasset',metal=.51)['r51_surface']='scales'
        if k in (QIN,GUN,BOW):
            self.strip(p,1.022,1.44,-1.22,.878,.225,HIDE,.035)
            self.strip(p,1.022,1.44,-1.13,.968,.024,'b98241',.038)
            p.flush('Buff shoulder strap','belt')
        if k in (GUN,JAN):
            q=Part(c,'Bandolier. Powder tubes',PELVIS)
            for i in range(6):
                a=(i-2.5)*.24
                pt=self.pos(1.02,a,.083 if k==JAN else .049)
                ax=norm(Z+V((-.1*sin(i),.156*cos(a),0)))
                q.lathe(pt,ax,[(-.104,.013,.013,HIDE),(-.098,.017,.017,GOLD),(-.085,.018,.018,WOOD),(-.019,.014,.014,'a67c49'),(-.015,.017,.017,GOLD),(0,.016,.016,HIDE)],q.n(9,5))
            shell(q,'belt')
        if k in (XB,BOW):
            q=Part(c,'Quiver and fletching',BACK)
            d=norm(V((-.39,.097,1)))
            center=V((-.134,.192,1.256))
            q.lathe(center,d,[(-.27,.052,.052,HIDE),(-.245,.058,.058,GOLD),(.227,.068,.068,WOOD),(.246,.072,.072,'ad7341')],q.n(18,9))
            for i in range(6):
                pos=center+d*(.396+.03*cos(5*i))+V((.042*sin(i*1.73),.04*cos(i*1.73),0))
                q.rod(pos-d*.206,pos,.004,'ba8958',5)
                q.rod(pos-d*.084,pos-d*.015,.009,'98704b' if i%2 else 'dbc6a0',4)
            shell(q,'gear',surface='hide')

    def headdress(self):
        c,k=self.c,self.k
        if k==MONK:return
        center=V((0,-.04,1.644))
        n=19 if c.low else 38
        if k in (GUN,QIN,XB):
            iron=k!=GUN
            p=Part(c,'Headgear. Crown',HEAD,.53 if iron else .0)
            col={QIN:'303036',XB:'717174',GUN:'31241c'}[k]
            brim=.162 if k==XB else .116 if k==QIN else .236
            rows=[(.021,brim,.016+brim,col),(.028,brim,.016+brim,GOLD if k==QIN else col),
                  (.048,.105,.123,col),(.059,.105,.122,HIDE),(.065,.103,.122,GOLD if k==QIN else INK),
                  (.099,.094,.108,col),(.128,.067,.083,col),(.145,.019,.023,col),(.149,.008,.009,col)]
            if k==GUN:rows[5:]=[(.099,.099,.115,col),(.149,.094,.109,col),(.163,.086,.103,col)]
            if k==GUN:
                # Turn the left brim up against a tilted velvet crown.
                def felt(a,r,d,z):
                    bias=max(0,-sin(a))**3
                    rise=smooth(r,.11,.236)*(.098*bias+.019*cos(2*a+.45)+.006*sin(5*a))
                    return center+V((r*sin(a)+.157*z,-d*cos(a),z+rise+.097*r*sin(a)))
                rows[2:4]=[(.034,.159,.175,col),(.048,.111,.131,HIDE)]
                rows.extend([(.166,.061,.079,col),(.166,.001,.001,col)])
                p.grid([[felt(a,r,d,z) for a in angles(n)] for z,r,d,_ in rows],[row[3] for row in rows],True)
            elif k==XB:
                # Forged kettle brim with a rolled lip and a raised central comb.
                rows[:2]=[(.003,.17,.194,'524c44'),(.011,.175,.196,'a6a4a2'),(.023,.147,.162,col)]
                p.grid([[center+V((r*sin(a),-d*cos(a),z+.024*sin(a)**2*smooth(r,.1,.17))) for a in angles(n)] for z,r,d,_ in rows],
                       [row[3] for row in rows],True)
                for i in range(14):
                    def ridge(v):return center+V((0,-.125*cos(v),.051+.103*sin(v)))
                    p.rod(ridge(pi*i/14),ridge(pi*(i+1)/14),.006,'999998',5)
            else:p.lathe(center,Z,rows,n,cap=False)
            if k==QIN:
                for j in range(6):
                    a=(j+.4)*tau/6
                    p.rod(center+V((.101*sin(a),-.122*cos(a),.046)),center+Z*.146,.0038,'765734',5)
                p.lathe(center,Z,[(.142,.018,.018,GOLD),(.16,.017,.017,'a28348'),(.17,.008,.008,GOLD)],10)
                for j in range(4):
                    v=[]
                    for t in (0.,1.):
                        v.append([center+V((.111*sin(a),-.13*cos(a),.036-.038*(j+t))) for a in np.linspace(1.071,tau-1.071,n)])
                    p.grid(v,['702220','2d2c2e'])
                # Horsehair tied to a socket at the crown.
                for j in range(4 if c.low else 9):
                    h=(j/(3 if c.low else 8)-.5)
                    def tuft(u,t):
                        return center+V((h*.089*u+.021*(t-.5)*(1-.91*u),
                            .203*u+.043*sin(pi*u)+h*.018, .163+.12*sin(pi*u)-(.166+.056*h)*u*u))
                    p.grid([[tuft(i/12,t) for t in (0,1)] for i in range(13)],['661916' if j%2 else 'b52c20']*13)
            if k==GUN:
                # A softly swept plume with split barbs, emerging from the hatband.
                def feather(u,t):
                    vane=sin(pi*u)**.66*(.035+.016*u)
                    split=(1-.31*(.5+.5*cos(72*u+3*t))**4)
                    h=(2*t-1)*vane*split
                    return center+V((-.068-.248*u-.68*h,.035+.092*u-.008*h,
                                      .064+.114*sin(2.81*u)+.98*h-.043*u*u))
                steps=22 if c.low else 45
                p.grid([[feather(.004+.992*i/steps,t) for t in (0,.5,1)] for i in range(steps+1)],
                       ['dec399' if i%4 else 'ae946c' for i in range(steps+1)])
                for i in range(12):
                    p.rod(feather(i/12,.5)-Y*.003,feather((i+1)/12,.5)-Y*.003,.0026,'8a6742',4)
                for i in range(12 if c.low else 24):
                    u=.097+.78*i/(12 if c.low else 24)
                    for h in (0,1):
                        p.rod(feather(u,.5)-Y*.002,feather(u+.057,h)-Y*.003,.0016,'efdfbe',3)
            shell(p,'metal' if iron else 'tailoring')
        if k==JAN:
            p=Patch(c)
            def fabric(u,t):
                a=t*tau
                wrinkle=.008*sin(13*a+u*3)
                w=.094+.016*sin(u*pi)+wrinkle*smooth(u,.09,.29)
                return center+V((w*sin(a),-(w+.016)*cos(a)+.078*u**2,.019+.254*u-.049*u*cos(a)**2))
            p.grid(11,n,fabric,'e8dabe',HEAD,True)
            p.grid(5,n,lambda u,t:fabric(1,t).lerp(center+V((0,.083,.268)),.99*u),'f1e3ce',HEAD,True)
            def train(u,t):
                v=t*2-1
                return V(((.099+.134*u)*v,.051+.124*u+.068*sin(pi*u)-.048*v*v+.021*sin(15*v+u*3)*(.3+u),
                    1.882-.632*u-.047*v*v*(1-u)+.091*abs(v)*u+.009*sin(9*v)))
            p.grid(16,n,train,'ecdec1',BACK)
            p.flush('Bork. Falling linen folds','tailoring')
            p=Part(c,'Bork. Gilt fitting',HEAD,.41)
            p.lathe(center,Z,[(.007,.116,.135,'956726'),(.016,.12,.139,'deb167'),(.053,.121,.139,GOLD),(.067,.122,.139,'714420')],n,cap=False)
            p.box(center+V((0,-.13,.123)),X*.029,Y*.006,Z*.102,GOLD)
            p.box(center+V((0,-.138,.119)),X*.014,Y*.004,Z*.084,'a87330')
            shell(p,'metal')
        if k in (BOW,XB,GUN):
            p=Patch(c)
            hood=k==BOW
            cloth='475032' if hood else '434042' if k==XB else BONE
            def stole(u,t):
                a=t*tau
                front=max(0,cos(a))
                y=.132+.101*u+.012*sin(13*u+sin(a*3))*sin(pi*u)
                return V(((.11+.177*u)*sin(a),-.031-y*cos(a),1.503-.044*front-.157*u+.086*abs(sin(a))**2*sin(pi*u)-.028*cos(a*3)*u))
            if k==GUN:
                for h in [-1,1]:
                    def collar(u,t):
                        a=h*(.49-.23*u+(t-.5)*(.117+.77*u))
                        z=1.317+.139*u+.021*cos(pi*t)*u
                        return self.pos(z,a,.016+.025*sin(pi*t)+.006*u)
                    p.grid(12,7,collar,lambda u,t:rgb('ddc9a0')*(.65+.41*sin(pi*t)),BACK,False,h<0)
                    p.grid(12,2,lambda u,t:collar(u,0)+Y*.014*t,'8b6946',BACK,False,h>0)
            else:
                p.grid(14,n,stole,cloth,BACK,True)
            if hood:
                rows=[(1.397,.191,.14,.019,1.),(1.491,.129,.127,-.026,.71),(1.601,.113,.145,-.041,.615),
                      (1.682,.122,.166,-.036,.484),(1.733,.111,.149,-.025,.245),(1.766,.082,.121,.003,.041),(1.776,.028,.055,.043,.007)]
                def cowl(u,t):
                    z,w,d,y,lim=curve(rows,u)
                    lim+=.069*sin(u*pi)+.039*sin(u*pi*3)
                    a=lim+(tau-2*lim)*t
                    edge=1-abs(2*t-1)
                    return V(((w+.005*cos(8*a+u*7))*sin(a),y-d*cos(a),z+.005*cos(a*7+u*8)*edge-.014*sin(a)*u))
                p.grid(21,n,cowl,cloth,HEAD)
                p.grid(3,n,lambda u,t:cowl(.999,t).lerp(V((0,.047,1.779)),u*.98),cloth,HEAD)
                for h in (0,1):
                    p.grid(20,1,lambda u,t:cowl(u,abs(h-.022*t))-.004*Y,'6e744b',HEAD)
                def cloak(u,t):
                    v=2*t-1
                    return V((v*(.284-.092*u),.222-.123*u+.032*cos(15*v+u)-.051*v*v,
                        .493+u*.951+.05*v*v+.026*sin(v*6)))
                p.grid(18,n,cloak,cloth,fabric_bend)
            p.flush('Folded mantle and hood','tailoring')

    def weapon(self):
        k,c=self.k,self.c
        if k in (MONK,JAN,BOW):
            m,d,r=fitted_grip(c,'L',.015)
            p=Part(c,'Weapon. Primary grip',L)
            p.rod(m-d*.075,m+d*.075,r,WOOD,p.n(13,8))
            if k==BOW:
                delta=norm(d.cross(Y))
                for sign in (-1,1):
                    def limb(u):
                        return m+d*(sign*(.07+.616*u))+delta*(.119*sin(u*3.6)-.019*u)
                    for j in range(11):
                        p.rod(limb(j/11),limb((j+1)/11),.014-j*.0007,WOOD if j<9 else GOLD,p.n(8,5),False)
                    p.rod(limb(1),m-delta*.083,.0019,'dcc397',4)
                c.aim('tip_L',limb(1))
            elif k==MONK:
                base=m-d*((m.z-.01)/d.z)
                p.rod(base,m-d*.068,.019,WOOD)
                p.rod(m+d*.068,m+d*.678,.02,'8a5928')
                for f in (-.09,.092,.643):
                    p.rod(m+d*f,m+d*(f+.016),.021,GOLD)
                c.aim('tip_L',m+d*.678)
            else:
                end=m+d*.46
                p.rod(m+d*.065,end,.014,IRON,11)
                p.rod(m+d*.422,end,.017,'7a7159',10)
                p.lathe(m,d,[(-1.033,.041,.052,HIDE),(-1.003,.043,.054,'88613a'),(-.872,.035,.041,WOOD),(-.744,.025,.028,WOOD),
                         (-.58,.021,.024,GOLD),(-.475,.021,.023,WOOD),(-.08,.017,.019,WOOD),(-.068,r,r,WOOD)],p.n(14,9))
                p.rod(m-d*.49,m-d*.075,.013,IRON)
                for f in (-.751,-.511,-.342,-.241):p.rod(m+d*f,m+d*(f+.016),.027,GOLD)
                p.box(m-d*.418-X*.024,X*.008,Y*.018,Z*.071,IRON)
                c.aim('tip_L',end)
            shell(p,'gear',True,'wood')
            return
        g,d,r=fitted_grip(c,'R',.012)
        l,_,s=fitted_grip(c,'L',.012)
        d=norm(l-g);dist=(l-g).length
        w=norm(Z.cross(d));u=d.cross(w)
        p=Part(c,'Weapon. Shaped walnut stock',R)
        def point(a,b=0,z=0):return g+d*a+w*b+u*z
        p.lathe(g,d,[(t,v,v*f,col) for t,v,f,col in [(-.236,.026,1.55,HIDE),(-.211,.027,1.54,WOOD),(-.118,.021,1.37,WOOD),
                (-.068,r,1.,HIDE),(.069,r,1.,HIDE),(.083,.017,1.33,WOOD),(.126,.018,1.24,GOLD),
                (dist-.078,.015,1.3,WOOD),(dist-.068,s,1.,HIDE),(dist+.073,s,1.,HIDE),(dist+.088,.017,1.1,WOOD),
                (dist+.175,.017,1.2,WOOD)]],p.n(12,8),across=w)
        p.box(point(.117,0,-.037),d*.009,w*.008,u*.022,IRON)
        p.box(point(.159,0,.027),d*.021,w*.017,u*.01,GOLD)
        shell(p,'gear',True,'wood')
        p=Part(c,'Weapon. Forged fittings',R,.56)
        if k==GUN:
            tip=point(1.096,0,.008)
            p.rod(point(dist+.113,0,.008),tip,.015,IRON,p.n(12,8))
            for f in (.612,.746,.825,1.074):p.rod(point(f,0,.008),point(f+.02,0,.008),.0175,GOLD)
            p.rod(point(dist+.111,0,-.014),point(1.065,0,-.014),.006,'605242')
            p.rod(point(.172,-.021),point(.138,-.022,.064),.007,IRON)
        else:
            a=dist+.153
            span=.37 if k==QIN else .322
            transverse=norm(w*.57+u*.821)
            for sign in (-1,1):
                def limb(f):
                    return point(a-.138*f*f)+transverse*(span*f*sign)
                for i in range(8):
                    p.rod(limb(i/8),limb((i+1)/8),.016-.001*i,'a06938' if k==QIN else '635449',p.n(7,5),False)
                p.rod(limb(1),point(.18,-.005,.045),.0026,'dfc48f',5)
            p.rod(point(.15,0,.041),point(a+.12,0,.041),.0043,'a9916b',6)
            tip=point(a+.122,0,.041)
            p.rod(tip-d*.028,tip,.009,'9d9281')
            if k==XB:
                for sign in (-1,1):
                    p.rod(point(a),point(a+.14,0,.07*sign),.007,IRON)
                p.rod(point(a+.14,0,-.07),point(a+.14,0,.07),.008,IRON)
        c.aim('tip_R',tip)
        shell(p,'gear',True,'plate')

def build(c):
    f=Archer(c)
    f.limbs()
    f.bodice()
    f.fittings()
    f.headdress()
    f.weapon()
