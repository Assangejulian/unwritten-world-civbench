"""Light foot troops. Fitted skins, rawhide equipment, featherwork and textiles."""
from trail import *

def paint(key,x,y,z,rough,metal,color,height,k):
    # Woven stepped diamonds and dyed yarns use physical dimensions in the UV bake.
    for kind in ([13] if key==INCA else [12,14,15] if key==ZULU else []):
        m=k==kind
        if not np.any(m):continue
        a,b,h=x[m],y[m],z[m]
        theta=np.arctan2(a,-b-.028)
        if kind==13:
            col=color[m]
            s=theta/tau*20
            v=(h-.684)/.084
            f=np.floor(8*(s%1))/7
            g=np.floor(8*(v%1))/7
            check=np.abs(f-.5)+np.abs(g-.5)
            hue=np.where((np.floor(v)+np.floor(s))%2<1,.94,1.13)
            border=((h<.79)|(h>1.29)) & (h<1.44)
            motifs=(check<.55)&border
            col*=hue[:,None]
            col[motifs]=rgb('e39246')
            col[(check<.34)&border]=rgb('572820')
            col[(check<.17)&border]=rgb('fff0b0')
            center=(abs(theta)<.335)&(h<1.014)
            steps=np.floor(5*(h*17%1))/4.
            col[center&(np.abs(theta-.07*np.sign(theta))<.052+steps*.15)]=rgb('c47135')
            col[center&(np.abs(theta)<.03+steps*.15)]=rgb('651e19')
            col[(np.abs(h-.797)<.009)|(np.abs(h-.688)<.006)]=rgb('f1c37d')
            thread=np.cos(903*h+.4*np.sin(530*a))*np.sin(496*a+358*b)
            color[m]=col*(1+.102*thread[:,None])
            height[m]+=.08*thread+.085*motifs
            rough[m]=.84+.063*thread
        elif kind==12:
            # Irregular broken rosettes distributed on the cylindrical wrap.
            u=theta/tau*25+.081*np.sin(85*h)
            v=h*18.75+.116*np.sin(12*theta)
            cells=np.floor(u)+47*np.floor(v)
            phase=np.sin(cells*137.71)*5.88
            dx=u%1-.5+.142*np.cos(phase)
            dy=v%1-.5+.131*np.sin(phase)
            phi=np.arctan2(dy,dx)
            radius=np.hypot(dx,dy)*(1+.115*np.sin(3*phi+.8*phase)+.115*np.cos(5*phi-.6*phase))
            d=radius-.235-.082*np.cos(phase)
            spots=np.clip((.113-np.abs(d))/.052,0,1)*np.clip(1.4-1.42*np.cos(phi*2+phase),.17,1)
            spots=np.maximum(spots,np.clip((.128-radius)/.06,0,1)*(phase>2.7))
            base=color[m]*(.89+.087*np.sin(11*theta)+.15*np.sin(3*theta+6*h))[:,None]
            base*=np.where(d<0,.78,1.)[:,None]
            color[m]=base*(1-spots[:,None])+rgb('331f14')*spots[:,None]
            height[m]+=.078*np.sin(478*a+388*b+2*np.sin(h*91))
            rough[m]=.86
        elif kind==14:
            hair=np.sin(789*a+436*b+9*np.sin(a*20-b*18+h*9))*np.sin(316*a+249*b+h*19)
            color[m]*=(.91+.22*hair)[:,None]
            height[m]+=.15*hair
            rough[m]=.86
        else:
            hide=np.sin(681*b+514*a+7*np.sin(h*13))*np.cos(305*a+h*28)
            color[m]*=(.92+.135*hide)[:,None]
            height[m]+=.085*hide
            rough[m]=.68
    if key==ZULU:
        m=(k==3)&(z>1.049)&(z<1.43)&(np.abs(x)<.183)&(y<-.084)
        xx,zz=np.abs(x[m]),z[m]
        sternum=np.exp(-(xx/.011)**2)
        under=np.exp(-((zz-1.264-.73*xx**2)/.009)**2)
        ab=np.exp(-((zz-1.149)/.11)**2)*np.cos((zz-1.151)*103)*np.exp(-(xx/.105)**4)
        color[m]*=(1-.165*sternum-.17*under+.103*ab)[:,None]
        height[m]+=.13*ab-.156*sternum-.115*under

class Foot(Fit):
    def skin(self):
        t=self.t
        x,y,z=t.fit.T
        face=z>1.446
        if self.key==ZULU:
            limbs=((z>=1.019)&~face)|(z<.717)|t.arm
        else:
            limbs=(z<.72)|t.arm
            face=(z>1.42)&(abs(x)<.086)|(z>1.47)
            if self.key==INCA:limbs&=(z<1.318)|(abs(x)>.296)|t.hand
            else:limbs|=(z>1.26)&(z<1.47)&(abs(x)>.102)
        # Ease the concealed section of the thighs inside the fitted hem.
        body=t.xyz.copy()
        level=self.bottom
        for i in np.flatnonzero((z>level-.165)&(z<.842)&~t.arm):
            vx,vy,vz=body[i]
            rx,ry,cy=self.shape(vz)
            radius=sqrt((vx/rx)**2+((vy-cy)/ry)**2)
            f=1-smooth(vz,level-.154,level-.03)*max(0,1-.785/max(.01,radius))
            body[i,0]*=f
            body[i,1]=cy+(vy-cy)*f
        if self.key==SLING:
            # The shoulder yoke must continue under the sleeveless linen.
            factor=(1-np.clip((np.abs(x)-.134)/.052,0,1))*np.clip((z-1.252)/.034,0,1)
            body[:,1]+=(body[:,1]+.027)*(-.345*factor*(~face))
        if self.key in (ZULU,SLING,INCA):
            # Preserve deltoid and forearm volume in the bent bind pose.
            for side,h in SIDES:
                for name,other,gain in [('upper_arm','forearm',.009),('forearm','hand',.006)]:
                    start=np.array(self.c.p('DEF-'+name+'.'+side))
                    vector=np.array(self.c.p('DEF-'+other+'.'+side))-start
                    ix=np.flatnonzero((h*x>0)&limbs&np.array([name in item for item in t.major]))
                    delta=body[ix]-start
                    f=np.clip((delta@vector)/(vector@vector),0,1)
                    direction=delta-f[:,None]*vector
                    body[ix]+=direction/np.maximum(.001,np.linalg.norm(direction,axis=1,keepdims=True))*(gain*np.sin(pi*f)**2)[:,None]
        t.xyz=body
        t.skin(limbs,face)

    def headband(self):
        c,key=self.c,self.key
        z=c.p('DEF-eye.L').z+.033
        cy,rx,ry={SLING:(-.056,.105,.124),INCA:(-.047,.098,.125),ZULU:(-.051,.094,.116)}[key]
        h1,h2,h3={SLING:('4c2617','905636','bd8551'),INCA:('59181a','b22d20','f1c05f'),
                  ZULU:('2f211b','a36932','dfb764')}[key]
        p=Part(c,'Headband | plaited edge',HEAD)
        mid=V((0,cy,z))
        profile=[(-.007,.98,h1),(-.004,1.02,h3),(.002,1.02,h3),(.005,1.01,h2),(.022,1,h2),(.028,1,h3),(.031,.954,h1)]
        p.lathe(mid,Z,[(a,rx*k,ry*k,h)for a,k,h in profile],p.n(34,16),cap=False)
        if key!=SLING:
            for j in range(-4 if not c.low else -2,5 if not c.low else 3):
                a=j*(.245 if not c.low else .36)
                f=V((sin(a),-cos(a),0))
                q=mid+V((rx*sin(a),-ry*cos(a),.012))
                p.rod(q,q+f*.008,.0076,h3,p.n(7,5))
        if key==INCA:
            for h in [-1,1]:
                plug=mid+V((h*.088,-.018,-.085))
                p.rod(plug,plug+X*(h*.025),.021,BRASS,p.n(14,7))
                p.rod(plug+X*(h*.024),plug+X*(h*.029),.012,'8a401f',p.n(12,6))
            p.box(mid-Y*ry+Z*.012,X*.016,Y*.009,Z*.018,BRASS)
            for i in range(-2,3):
                p.rod(mid-Y*ry+X*(i*.005),mid-Y*(ry+.005)+X*(i*.006)-Z*.025,.003,'c64127',4)
        shell(p,'tailoring')
        if key!=ZULU:return
        # Curved blades droop over the rear of the head, following the turnaround.
        p=Part(c,'Crane crest and quills',HEAD)
        for i in range(-3,4):
            base=mid+V((.006*i,.046,.029))
            length=.223-abs(i)*.022
            def shaft(u):
                return base+V((-.058*u+.033*i*u,.145*u**1.7+.027*sin(i*4)*u,length*(1.45*u-.57*u*u)))
            ring=[]
            for j in range(5 if c.low else 10):
                u=j/(4 if c.low else 9)
                w=.002+.025*sin(u*pi)**.61
                across=norm(V((1.,.15*i,.03*i)))
                ring.append([shaft(u)+w*across*t-Y*.006*(1-abs(t))-Z*abs(t)*.008 for t in [-1,0,1]])
            p.grid(ring,['472f25','573625','281e19','463326','9e6938','251b18','382519'][i+3])
            p.rod(shaft(0),shaft(.55),.0024,'c89d57',4)
        shell(p,'mane',surface='pelt')

    def wrap(self):
        c=self.c
        p=Patch(c)
        def hide(u,t):
            a=t*tau
            z=.662+.411*u+.024*(1-u)*sin(a*3-.6)
            return self.point(z,a,.005)
        p.grid(7,self.n,hide,'edb064',fabric_bend,True)
        tint_mesh(p.flush('Wildcat skin underlap','skirt'),'leopard')
        count=13 if self.low else 23
        for i in range(count):
            angle=i*tau/count
            length=.355+.033*cos(35*i+.91)+.039*cos(angle*2)-.017*sin(angle)
            width=(.91+.074*cos(i*39))*tau/count
            def apron(u,t):
                z=1.043-length*(1-u)+.017*abs(t-.5)**1.3
                a=angle+(t-.5)*width*(.892+.104*u)+.052*(1-u)*sin(43*i)
                return self.point(z,a,.011+.004*cos(t*pi)+.008*(1-u)**2)
            p.grid(4 if c.low else 8,2 if c.low else 4,apron,['d09c59','e7b163','b48250','e7bc81'][i%4],fabric_bend)
        tint_mesh(p.flush('Overlapping hide strips','skirt'),'leopard')
        self.belt()
        self.band('Woven top line',1.058,.009,'e2b166',.016)

    def pelts(self):
        c=self.c
        for side,h in SIDES:
            for leg in (True,False):
                name=('DEF-shin.' if leg else 'DEF-upper_arm.')+side
                a=c.p(name)
                b=c.p(('DEF-foot.' if leg else 'DEF-forearm.')+side)
                axis=norm(b-a)
                ex=norm(axis.cross(Y))
                ey=axis.cross(ex)
                center=a.lerp(b,.317 if leg else .386)
                r=.074 if leg else .079
                w=.147 if leg else .091
                piece=Part(c,('Calf fur.' if leg else 'Arm fringe.')+side,name,rough=.86)
                piece.lathe(center,axis,[(-.018,r*.88,r*.88,'916139'),(-.008,r*1.05,r*1.05,'dcb779'),
                    (.014,r*1.18,r*1.18,'f7e0b1'),(w*.66,r*1.23,r*1.23,'dcb77d'),
                    (w*.83,r*.98,r*.98,'ac814d')],piece.n(16,9),cap=False)
                count=piece.n(22,10)
                for i in range(count):
                    t=i*tau/count
                    radial=ex*cos(t)+ey*sin(t)
                    tangent=axis.cross(radial)
                    start=center+radial*r*1.065
                    reach=w*(.81+.29*abs(sin(13*i+2))+.17*cos(i*9))
                    rings=[]
                    for u in ([0,.49,1] if c.low else [0,.31,.64,.89,1]):
                        curl=.19*u*u*cos(i*31)
                        off=start+axis*(u*reach)+radial*r*(.322*sin(u*pi*.78)+.095*u+curl)+tangent*.014*sin(143*i)*u
                        half=(.006+r*pi/count)*(1-.94*u**2)
                        rings.append([off+half*tangent*s+radial*(.007*(1-abs(s))) for s in (-1,0,1)])
                    piece.grid(rings,['e7bf84','f4dbab','cfa568','ebc694','dfb77b'][i%5])
                shell(piece,'mane',surface='pelt')

    def spear(self):
        c=self.c
        g,d,r=fitted_grip(c,'R',.013)
        if c.low:r*=.63
        p=Part(c,'Iklwa | haft',R)
        p.lathe(g,d,[(s,w,w,k) for s,w,k in [(-.448,.014,DARK),(-.421,.017,'99592b'),(-.114,.014,'855027'),
              (-.068,r,'503323'),(.073,r,'48291b'),(.1,.013,'b47a43'),(.431,.015,'945530'),
              (.46,.016,'331e19'),(.50,.013,'472b22')]],p.n(13,8))
        shell(p,'gear',True,'wood')
        p=Part(c,'Iklwa | hammered leaf',R,.72,.36)
        h=norm(d.cross(Y))
        v=d.cross(h)
        profile=[(.475,.011,.009),(.505,.028,.008),(.542,.038,.007),(.654,.024,.005),(.696,.001,.001)]
        p.grid([[g+d*t+h*a*w+v*b*bump for a,b in [(-1,0),(0,-1),(1,0),(0,1)]] for t,w,bump in profile],
               'a2a098',True,True,smooth=False)
        for j in range(3):
            q=g+d*(.42+.018*j)
            p.rod(q,q+d*.011,.014,'c4904d')
        shell(p,'gear',True)
        c.aim('tip_R',g+d*profile[-1][0])

    def shield(self):
        c=self.c
        g,d,r=fitted_grip(c,'L',.014)
        if c.low:r*=.69
        upper=d
        cross=norm(V((.817,.576,-.048)))
        front=norm(cross.cross(upper))
        cross=norm(upper.cross(front))
        origin=g+front*.136+Z*.012
        # The continuously curved cowhide is lashed onto a separate wooden spine.
        def surface(u,v,depth=0):
            w=.009+.190*(1-abs(v)**1.58)**.88
            return origin+cross*(u*w)+upper*(.579*v)+front*(depth-.065*u*u*(1-v*v))
        p=Part(c,'Isihlangu | black oxhide',L,.04,.70)
        rows=p.n(33,15);cols=p.n(15,7)
        grid=[[surface(2*j/(cols-1)-1,2*i/(rows-1)-1) for j in range(cols)] for i in range(rows)]
        p.grid(grid,'231e1b')
        p.grid([[v-front*.009 for v in row] for row in grid],'986d42',flip=True)
        for h in (0,-1):
            p.grid([[row[h],row[h]-front*.009] for row in grid],'795532',flip=h==0)
        shell(p,'gear',surface='rawhide')
        p=Patch(c)
        for h in (-1,1):
            def white(u,t):
                z=-.933+1.87*u
                q=.468+.198*cos(13*z+h)+.086*sin(38*z+h*.6)+.05*sin(77*z)
                return surface(h*(q+t*(.983-q)),z,.005)
            p.grid(13 if c.low else 41,3,white,'dfcda4' if h==-1 else 'cdba94',L,False,h<0)
            # Irregular dark along the hide edge, with independent pale lacing.
            for i in range(13):
                z=(i-6)*.108
                u=.55+.19*sin(17*i+4*h)
                def spot(s,t):
                    uu=u+.162*(t-.5)+.04*sin(6*s+i)
                    return surface(h*uu,z+(s-.5)*(.052+.027*cos(i*8)),.008)
                p.grid(2,2,spot,'35251b' if i%3 else '5d4128',L,False,h<0)
            for j in range(-8,9):
                z=j*.084
                p.grid(1,2,lambda a,b:surface(h*(.047+.195*b),z+.015*(a-.5)+.008*h*b,.013+.004*sin(pi*b)),
                       'f8e4b7',L,False,h<0)
        tint_mesh(p.flush('Isihlangu | piebald panels and lacing','pattern'),'rawhide')
        p=Part(c,'Isihlangu | handgrip',L)
        p.rod(g-upper*.087,g+upper*.085,r,'5f371d')
        for h in (-1,1):
            end=g+upper*h*.084
            p.rod(end,end+front*.133,.011,'96643b')
        p.rod(origin-front*.015-upper*.636,origin-front*.015+upper*.644,.016,'70431f')
        p.rod(origin+front*.005-upper*.58,origin+front*.005+upper*.58,.009,'3b251b')
        finial=origin-front*.015+upper*.602
        p.lathe(finial,upper,[(-.01,.018,.018,BRONZE),(.026,.029,.029,'e1b771'),
               (.067,.036,.036,'f9d59d'),(.091,.012,.012,'ae7e42')],p.n(14,8))
        shell(p,'gear',True,'wood')
        c.aim('tip_L',finial+upper*.091)

    def sandals(self):
        c=self.c
        me=next(o.data for o in c.items if o['r5_group']=='skin')
        legs=BVHTree.FromPolygons([v.co for v in me.vertices],[f.vertices[:] for f in me.polygons])
        for side,h in SIDES:
            shin='DEF-shin.'+side; foot='DEF-foot.'+side
            a=c.p(foot);toe=c.tip('DEF-toe.'+side);knee=c.p(shin)
            front=norm(V((toe.x-a.x,toe.y-a.y,0)))
            right=Z.cross(front)
            origin=V((a.x,a.y,0))
            def hit(mid,radial,distance,fallback=.052):
                hit=legs.ray_cast(mid+radial*.115,-radial,.121)[0]
                if hit is None:hit=mid+radial*fallback
                return hit+radial*distance
            p=Part(c,'Rawhide sandal.'+side,foot)
            rings=[]
            for z,scale in [(0,.968),(.009,1),(.014,.99)]:
                ring=[]
                for t in angles(p.n(20,11)):
                    q=.074-.144*sin(t)*scale
                    x=.057*(1-.136*sin(t))*cos(t)*scale
                    ring.append(origin+right*x+front*q+Z*(z+.004*smooth(q,.17,.223)))
                rings.append(ring)
            p.grid(rings,['3a2117','a36b39','704324'],True,True)
            shell(p,'boots',True)
            patch=Patch(c)
            for j in range(3):
                def strap(u,t):
                    m=(t-.5)*pi
                    radial=right*sin(m)+Z*cos(m)
                    d=(.151,.105,.062)[j]+(u-.5)*.019
                    if j>0:d+=(1 if j==1 else -1)*.046*(t-.5)
                    mid=origin+front*d+Z*.022
                    return hit(mid,radial,.004+.001*j,.047)
                patch.grid(1,7 if c.low else 14,strap,'794425' if j!=1 else 'ab7341',foot)
            for n in (-1,1):
                patch.rod(origin+right*(n*.044)+Z*.008,origin+right*(n*.039)+Z*.093,.008,'804525',foot)
            patch.flush('Crossed leather straps.'+side,'boots')
            def point(z,t,d):
                mid=a.lerp(knee,clamp((z-a.z)/(knee.z-a.z)))
                mid.z=z
                return hit(mid,V((sin(t),-cos(t),0)),d,.052)
            if self.key==INCA:
                # A continuous woven ankle guard. Bands are part of its profile.
                rows=[(.096,'6f331c'),(.111,'f5d697'),(.138,'ad4524'),(.15,'f1c177'),
                      (.167,'f8e2ac'),(.19,'e0bd82'),(.202,'902f21'),(.218,'f1c98a'),
                      (.251,'f5dfa7'),(.269,'984728'),(.28,'e4c07c'),(.312,'e9d0a4'),(.326,'9d3421'),
                      (.338,'5e3426'),(.352,'f9cd87')]
                p=Part(c,'Andean bindings.'+side,shin)
                grid=[[point(z,t,(.022 if c.low else .011)+.002*sin(i*7)) for t in angles(p.n(18,10))] for i,(z,col) in enumerate(rows)]
                p.grid(grid,[row[1] for row in rows],True)
                shell(p,'puttee',True)
                for j in range(3):
                    for i in range(-3,4):
                        t=i*.447;z=.134+.061*j
                        patch.badge(point(z,t,.026 if c.low else .016),.0057,'692719',shin,V((sin(t),-cos(t),0)),5)
            else:
                for j in range(2):
                    patch.grid(1,14,lambda u,t:point(.089+.014*u+.141*j,t*tau,.004),'714124',shin,True)
                for sign in (-1,1):
                    patch.grid(18 if c.low else 33,1,lambda u,t:point(.085+.152*u,sign*(u*2.59*tau+.26*t),.005),
                               '9d5e2b' if sign>0 else '673419',shin,flip=sign<0)
            patch.flush('Leg lacing.'+side,'boots')

    def sling(self):
        c=self.c
        q,d,r=fitted_grip(c,'L',.0043 if c.low else .0065)
        p=Part(c,'Sling | finger loop',L)
        p.rod(q-d*.062,q+d*.066,r,'713818',p.n(9,6))
        shell(p,'gear',True,'hide')
        p=Part(c,'Sling | braided cords',L)
        cradle=q+V((.067,-.054,-.392 if self.key==SLING else -.358))
        transverse=norm(V((.742,-.67,.0)))
        def path(h,t):
            start=q+d*(.062*h)
            end=cradle+transverse*(h*.069)
            sag=4*t*(1.-t)
            return start.lerp(end,t)+V((.014+.008*h,.014*h,-.021-.006*h))*sag
        for h in [-1,1]:
            for j in range(6):
                p.rod(path(h,j/6),path(h,(j+1)/6),.0042,'855029' if j%2 else 'ac7542',p.n(6,4),cap=False)
        shell(p,'gear',True,'hide')
        p=Part(c,'Sling | leather cradle',L)
        normal=norm(Z.cross(transverse))
        grid=[]
        for i in range(9):
            t=(i-4)/4
            grid.append([cradle+transverse*(t*.071)+normal*(v*.043*(1-t*t*.74))-Z*(.052*(1-t*t)*(1-v*v*.55))
                         for v in [-1,-.45,0,.45,1]])
        p.grid(grid,'73351a')
        p.lathe(cradle-Z*.021,Z,[(-.021,.015,.019,'4f4433'),(-.008,.035,.028,'7e7563'),
                 (.011,.034,.026,'a29b85'),(.023,.016,.014,'c2b396')],p.n(12,7))
        shell(p,'gear',True,'hide')
        c.aim('tip_L',cradle-Z*.043)

def build(c):
    f=Foot(c)
    f.skin()
    f.headband()
    if c.key==ZULU:
        f.wrap()
        f.pelts()
        f.spear()
        f.shield()
    else:
        f.top()
        f.belt()
        f.sandals()
        f.sling()

def final_grips(c):
    """Seat whole props on the reduced hand mesh, before joining and UV packing."""
    me=next(o.data for o in c.items if o['r5_group']=='skin')
    palm=BVHTree.FromPolygons([v.co for v in me.vertices],[p.vertices[:] for p in me.polygons])
    for side,record in c.notes['grips'].items():
        stem=('Iklwa |' if side=='R' else 'Isihlangu |') if c.key==ZULU else 'Sling |'
        parts=[o for o in c.items if o.name.startswith(stem)]
        center=V(record['position'])
        d=norm(V(record['axis']))
        u=norm(d.cross(X if abs(d.x)<.91 else Y))
        v=d.cross(u)
        pts=[];tris=[]
        for part in parts:
            mesh=part.data
            tris.extend([[a+len(pts) for a in poly.vertices] for poly in mesh.polygons])
            pts.extend([vert.co.copy() for vert in mesh.vertices])
        def count(move):return len(palm.overlap(BVHTree.FromPolygons([p+move for p in pts],tris)))
        before=count(V())
        if not before:continue
        scores=[]
        for i in range(-6,7):
            for j in range(-6,7):
                off=(u*i+v*j)*.00145
                distance=min(palm.find_nearest(center+off+d*(.003*l))[3] for l in range(-21,22))
                scores.append((distance-.082*off.length,off))
        hits,move=before,V()
        for value,adj in sorted(scores,key=lambda row:-row[0])[:16]:
            n=count(adj)
            if n<hits:hits,move=n,adj
            if not n:break
        if move.length:
            for obj in parts:obj.data.transform(M.Translation(move))
            activate(c.rig)
            bpy.ops.object.mode_set(mode='EDIT')
            for bone in ('socket_'+side,'tip_'+side):
                eb=c.rig.data.edit_bones[bone]
                eb.head+=move
                eb.tail+=move
                c.b[bone]=[p+move for p in c.b[bone]]
            bpy.ops.object.mode_set(mode='OBJECT')
        record.update(translationMm=tuple(move*1000),pairsBefore=before,pairsAfter=hits)
