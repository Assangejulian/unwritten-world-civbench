"""Tailor the legionary to the native Rigify form before UV packing.

All measurements are in metres in the editable Blender scene. The segmented
cuirass, shoulder lames, short tunic and hinged leather strips are separate
pieces. Nothing in this pass depends on exported triangle or vertex order.
"""
from math import sin, cos, pi, tau, atan2
import numpy as np
import bpy
from mathutils.bvhtree import BVHTree

from workshop import X,Y,Z,V,PELVIS,BACK,SIDES,rgb,smooth,clamp
from uniform import Tailor,Patch,trunk_bind

RED='ad2720'
LINING='611d19'
IRON='9b9a94'
HIDE='693a20'
BORDER='38241c'
BRASS='ce964a'
GILT='e0ad61'


def preserve(ob):
    # Low-poly turned hems and fastening points already have a fixed budget.
    ob['r51_keep']=True
    return ob


def heading(a):
    return V((sin(a),-cos(a),0))


def disk(patch,point,normal,r,color,bind,count=6):
    """A slightly crowned metal stud with a visible rim at map scale."""
    v=normal.normalized()
    u=v.orthogonal().normalized()
    w=v.cross(u)
    start=len(patch.v)
    for i in range(count):
        angle=i*tau/count
        patch.v.append(point+r*(u*cos(angle)+w*sin(angle)))
        patch.c.append(rgb(color)*(.71+.18*cos(angle)))
        patch.w.append(bind(point) if callable(bind) else bind)
        patch.f.append((start+i,start+(i+1)%count,start+count))
    patch.v.append(point+v*.0032)
    patch.c.append(rgb(color)*1.23)
    patch.w.append(bind(point) if callable(bind) else bind)


class Legion:
    def __init__(self,ctx):
        self.t=Tailor(ctx)
        self.c=ctx
        self.low=ctx.low
        self.patch=Patch(ctx)
        self.bind='DEF-spine.004'
        self.arms={}
        for side,h in SIDES:
            a=ctx.p('DEF-upper_arm.'+side)
            b=ctx.p('DEF-forearm.'+side)
            self.arms[side]=(a,b)

    def collar_edge(self,a):
        return V((.098*sin(a),-.023-.101*cos(a),1.477-.046*max(0.,cos(a))**4))

    def cuirass(self):
        """Overlap stepped girdle plates, then arch the yoke to the focale."""
        p=self.patch
        n=16 if self.low else 32
        for i in range(6):
            z=1.048+.049*i
            def girdle(u,t):
                a=tau*t
                depth=np.interp(u,[0,.5,1],[.041,.046,.033])
                return self.t.at(z+np.interp(u,[0,.5,1],[0,.006,.059]),a,depth)
            p.grid(2,n,girdle,lambda u,t:rgb(IRON)*np.interp(u,[0,.5,1],[.27,1.13,.77]),trunk_bind,True)
        def yoke(u,t):
            a=tau*t
            centre=self.t.at(1.341,a,.045)
            q=centre.lerp(self.collar_edge(a),u)
            q+=heading(a)*(.032*sin(pi*u))
            q.z+=.017*sin(pi*u)
            return q
        p.grid(3 if self.low else 5,n,yoke,lambda u,t:rgb(IRON)*(.82+.23*u),BACK,True)
        p.grid(1,n,lambda u,t:yoke(.034*u,t)+heading(t*tau)*.0016,'55514b',BACK,True)
        preserve(p.flush('Lorica | stepped steel girdle and clavicle yoke','metal',metal=.67,rough=.395))
        def scarf(u,t):
            a=t*tau
            rim=self.collar_edge(a)
            upper=V((.076*sin(a),-.031-.088*cos(a),1.508-.032*max(0.,cos(a))**4))
            q=rim.lerp(upper,u)
            d=np.interp(u,[0,.25,.5,.75,1],[.004,.007,.001,.003,-.009])
            q+=heading(a)*(d+.002*sin(7*a-2*u))
            q.z+=.004*sin(4*a+u)+.003*cos(a*7-u)
            q.z-=.009*(1-u)
            return q
        m=4 if self.low else 6
        p.grid(m,14 if self.low else 32,scarf,lambda u,t:rgb(RED)*np.interp(
            u,[0,.20,.46,.66,.86,1],[.46,1.06,.54,1.09,.61,.88]),self.bind,True)
        preserve(p.flush('Focale | folded wool at the throat','shirt',rough=.84))
        # Keep both central closures clear of the belt and the shoulder hinges.
        for back in (0,1):
            f=1-2*back
            normal=-f*Y
            a=pi*back
            def path(z):
                if z>1.341:
                    end=self.collar_edge(a).z
                    return yoke(clamp((z-1.341)/(end-1.341)),.5*back)+normal*.008
                return self.t.at(z,a,.049)
            rows=[path(z) for z in np.linspace(1.068,1.343,7)]
            rows.extend(yoke(t,.5*back)+normal*.0045 for t in (.21,.40,.60,.80,.983))
            p.strip(rows,X*.011,'342921',trunk_bind)
            if not self.low:
                for h in (-1,1):
                    p.strip([q+X*(h*.007) for q in rows],X*.003,'bfafa0',trunk_bind)
            for i in ([1,3,5] if self.low else [0,1,2,3,4,5,6]):
                z=1.074+i*.049
                q=path(z)
                if self.low:
                    p.strip([q+normal*.006-X*.027,q+normal*.006+X*.027],Z*.012,BRASS,trunk_bind)
                    continue
                for h in (-1,1):
                    disk(p,q+normal*.002+X*(.028*h),normal,.0054,GILT,trunk_bind,5)
                if i%2==0:
                    for h in (-1,1):
                        p.box(q+normal*.004+X*(h*.016),X*.015,Y*.003,Z*.008,BRASS,trunk_bind(q))
                    p.rod(q+normal*.007-Z*.01,q+normal*.007+Z*.01,.0041,GILT,trunk_bind,5)
        preserve(p.flush('Lorica | centre seams and paired hinges','trim',metal=.54,rough=.39,smooth=False))

    def sleeves(self):
        """Fit shaped sleeves along each local shoulder axis, with an inside return."""
        p=self.patch
        for side,h in SIDES:
            a,b=self.arms[side]
            axis=(b-a).normalized()
            l=axis.cross(Y).normalized()
            front=axis.cross(l).normalized()
            shoulder='DEF-upper_arm.'+side
            def bind(v):
                t=(v-a).dot(axis)/(b-a).length
                f=.79*smooth(t,.27,.66)
                return {shoulder:1-f,shoulder+'.001':f}
            # Sample deltoid, upper arm and biceps independently of their smooth
            # cuff plane. Leave clearance for a raised elbow in the shield arm.
            sel=(self.t.arm&(~self.t.hand)&(h*self.t.fit[:,0]>.14))
            delta=self.t.xyz[sel]-np.asarray(a)
            z=(delta@np.asarray(axis))/(b-a).length
            r=(delta@np.asarray(l))**2+(delta@np.asarray(front))**2
            heights=(.068,.27,.47,.605)
            rings=[min(ceiling,float(np.sqrt(np.percentile(r[abs(z-pos)<.089],96)))+.013)
                   for pos,ceiling in zip(heights,(.059,.076,.085,.082))]
            def sleeve(t,v):
                ag=tau*v
                out=l*cos(ag)+front*sin(ag)
                crease=(.0024*cos(7*ag+2.4*t)+.0018*sin(5*ag-t))
                radius=float(np.interp(t,heights,rings))+crease
                rim=.005*smooth(t,.46,.575)
                return a.lerp(b,t)+out*(radius+rim)
            n=10 if self.low else 20
            p.grid(3 if self.low else 5,n,lambda u,v:sleeve(.049+.526*u,v),
                   lambda u,v:rgb(RED)*(.71+.23*u+.103*cos(7*tau*v+1.5*u)),bind,True)
            # The turned fabric follows a single complete cycle. A shared ring
            # profile gives the visible sleeve a clean circular silhouette.
            sections=[(.566,.001,.49),(.581,.005,1.03),(.617,.003,.82),(.617,-.011,.34)]
            if self.low:
                sections=sections[::2]+[sections[-1]]
            def hem(u,v):
                t,extra,_=sections[round(u*(len(sections)-1))]
                return sleeve(t,v)+(l*cos(v*tau)+front*sin(v*tau))*extra
            p.grid(len(sections)-1,n,hem,lambda u,v:rgb(RED)*sections[round(u*(len(sections)-1))][2],bind,True)
        preserve(p.flush('Fitted tunic | turned sleeve returns','shirt',rough=.86))

    def pauldrons(self):
        p=self.patch
        hardware=Patch(self.c)
        for side,h in SIDES:
            a,b=self.arms[side]
            joint='DEF-upper_arm.'+side
            def anchor(f,v):
                phi=(v-.5)*2.97
                crest=.087+(.245 if h<0 else .267)*f+.026*sin(pi*f)
                height=1.486+.017*sin(f*pi)-.157*(f**1.89)
                centre=a.lerp(b,.415*f)
                span=.153-.046*f
                drop=.123-.067*f
                x=crest+.009*cos(phi)-.034*(sin(phi)**2)*f
                return V((h*x,centre.y+span*sin(phi),height-drop*(1-cos(phi))))
            for j in range(4):
                def plate(u,v):
                    f=(j+u*1.065)/4.08
                    q=anchor(f,v)
                    phi=(v-.5)*2.97
                    q+=V((h*f*cos(phi),sin(phi),(.97-.57*f)*cos(phi)))*(.007+.009*u)
                    return q
                def bind(q):
                    share=smooth(abs(q.x),.13,.29)
                    return {BACK:1-share,joint:share}
                n=7 if self.low else 12
                def row(u,t):
                    v=float(np.interp(u,[0,.5,1],[0,.89,1]))
                    return plate(v,t)
                p.grid(2,n,row,lambda u,t:rgb(IRON)*np.interp(u,[0,.5,1],[.71,1.13,.49]),bind,False,h>0)
                if not self.low:
                    for phi in (.085,.90):
                        front=V((h*.27,-1 if phi<.5 else 1,.41)).normalized()
                        disk(hardware,plate(.54,phi)+front*.002,front,.0059,GILT,bind,6)
        preserve(p.flush('Articulated shoulder | four arched lames','metal',metal=.69,rough=.402))
        if hardware.f:
            hardware.flush('Lorica | shoulder studs','tailoring',metal=.64,rough=.39)

    def sword_belt(self):
        p=self.patch
        # Probe both overlapping armour layers and wrap the strap over the
        # exposed surface. This avoids a floating sling behind the scapula.
        surface=[]
        triangles=[]
        for ob in self.c.items:
            if ob['r5_group'] not in ('metal','trim'):
                continue
            off=len(surface)
            surface.extend([v.co[:] for v in ob.data.vertices])
            triangles.extend([tuple(off+i for i in face.vertices) for face in ob.data.polygons])
        plates=BVHTree.FromPolygons(surface,triangles)
        for back in (False,True):
            sign=1 if back else -1
            def centre(z):
                lam=clamp((z-1.028)/.353)
                ang=-.862+1.602*lam
                if back:
                    ang=pi-ang
                return self.t.at(z,ang,.0615)
            points=[centre(z) for z in np.linspace(1.024,1.354,14 if not self.low else 9)]
            points.append(V((.145,.137 if back else -.162,1.388)))
            for q in points:
                hit=plates.ray_cast(V((q.x,.28*sign,q.z)),-sign*Y,.30)[0]
                if hit is not None:
                    q.y=hit.y+sign*(.018 if self.low else .014)
            # The tangent near the shoulder crest becomes horizontal. Probe
            # radially on the upper arc instead of cutting a chord through it.
            base=len(points)
            count=4 if self.low else 7
            def crown(j,delta=0):
                angle=(j+1)*.5*pi/count
                normal=Y*(sign*cos(angle))+Z*sin(angle)
                pivot=V((.145+.009*sin(angle)+delta,self.arms['L'][0].y,1.381))
                hit=plates.ray_cast(pivot+normal*.30,-normal,.30)[0]
                if hit is None:
                    hit=pivot+normal*(.143-.024*sin(angle))
                return hit+normal*(.016 if self.low else .011),normal
            points.extend(crown(j)[0] for j in range(count))
            widths=[]
            for i,q in enumerate(points):
                tangent=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
                width=V((tangent.z,0,-tangent.x))
                if i>=base-1:
                    width=X.copy()
                widths.append(width.normalized())
            def face(u,v):
                i=round(u*(len(points)-1))
                if i>=base:
                    return crown(i-base,(v-.5)*.041)[0]
                q=points[i]+widths[i]*(v-.5)*.041
                hit=plates.ray_cast(V((q.x,.31*sign,q.z)),-sign*Y,.345)[0]
                if hit:
                    q.y=sign*max(q.y*sign,hit.y*sign+(.014 if self.low else .010))
                return q
            p.grid(len(points)-1,1 if self.low else 3,face,
                   lambda u,v:rgb(HIDE)*(.85 if v<.1 or v>.9 else 1.18),trunk_bind,False,back)
            if not self.low:
                for i in range(1,len(points)-1):
                    outward=V((0,sign,.14 if i<8 else .6)).normalized()
                    if i>=base:
                        if (i-base)%2:
                            continue
                        outward=crown(i-base)[1]
                    disk(p,points[i]+outward*.003,outward,.0051,GILT,trunk_bind,5)
        preserve(p.flush('Balteus | over-shoulder sword sling','seams',rough=.53))

    @staticmethod
    def suspend(v):
        ang=atan2(v.x,-.019-v.y)
        dx,dy=sin(ang),cos(ang)
        label=('left' if dx>0 else 'right') if abs(dx)>abs(dy) else ('front' if dy>0 else 'back')
        lift=smooth(v.z,1.011,.728)
        weight=.17*abs(dx)*lift
        return {PELVIS:.84*(1-lift),'tasset_'+label:1-.84*(1-lift)-weight,
                'DEF-thigh.'+('L' if dx>=0 else 'R'):weight}

    def tunic(self):
        p=self.patch
        # The cloth opens just enough to clear the two real thigh sections.
        # Keep this envelope monotone through the belt-to-groin transition.
        # Intersect the convex support planes of both posed thigh sections.
        leg=self.t.xyz[(self.t.xyz[:,2]>.68)&(self.t.xyz[:,2]<.860)&~self.t.arm,:2]
        angles=np.arange(96)*tau/96.
        rays=np.stack([np.sin(angles),-np.cos(angles)],axis=1)
        support=(rays@(leg-[0.,-.019]).T).max(axis=1)
        def under(a,z):
            fraction=clamp((1.02-z)/.31)
            r0=self.t.radius(.96,a)
            bounds=np.min(support/np.maximum(.0001,rays@np.array([sin(a),-cos(a)])))
            end=max(bounds+.0085,r0+.018)
            blend=smooth(z,1.025,.805)
            return r0+(end-r0)*blend+.009+.006*fraction
        def textile(u,v):
            a=v*tau
            fold=cos(16*a+.295*u)
            crease=.5*(cos(32*a+.59*u)-1)
            z=1.021-.313*u+u*u*(.006*fold+.005*cos(3*a))
            r=under(a,z)+(.006*fold+.003*crease)*(.36+.64*u)
            return V((r*sin(a),-.019-r*cos(a),z))
        def color(u,v):
            return rgb(RED)*(.77+.166*cos(16*tau*v+.295*u)+.065*cos(32*tau*v+.59*u)+.09*u)
        n=32 if self.low else 64
        p.grid(2 if self.low else 3,n,textile,color,self.suspend,True,True)
        p.grid(1,n,lambda u,v:textile(.966+.034*u,v)+.0019*heading(v*tau),
               lambda u,v:color(1,v)*(.74+.37*u),self.suspend,True,True)
        preserve(p.flush('Tunic | weighty vertical pleats and welt','skirt',rough=.82))
        # Each tab has front leather, bevels, a return and a closed lower end.
        n=16
        for j in range(n):
            a=j*tau/n
            out=heading(a)
            length=.234+.007*cos(a*2)+.004*cos(5*a)
            def leather(u,w,d=0):
                ang=a+.166*w*(.911+.089*u)
                z=1.026-length*u+.010*abs(w)*smooth(u,.85,1.)
                rad=under(ang,z)+.012+.002*abs(w)+.003*u+d
                return heading(ang)*rad+V((0,-.019,z))
            co='744228' if j%2==0 else '603823'
            profile=[(-1,-.007,.48),(-1,0,.81),(-.71,.004,1.38),(.71,.004,.94),(1,0,.65),(1,-.007,.48)]
            if self.low:
                profile=[(-1,-.007,.5),(-1,0,1.14),(1,0,.83),(1,-.007,.49)]
            first=len(p.v)
            m=len(profile)
            levels=1 if self.low else 2
            p.grid(levels,m,lambda u,t:leather(u,*profile[round(t*m)][:2]),
                   lambda u,t:rgb(co)*profile[round(t*m)][2],self.suspend,True,True)
            p.f.append(tuple(first+m*levels+i for i in range(m)))
            if not self.low:
                p.grid(1,2,lambda u,t:leather(.872+.088*u,2*t-1,.007),BRASS,self.suspend,False,True)
                disk(p,leather(.145,0,.005),out,.0068,GILT,self.suspend,6)
            disk(p,leather(.789,0,.006),out,.0081,GILT,self.suspend,4 if self.low else 6)
        preserve(p.flush('Pteruges | bevelled leather and brass finials','tasset',rough=.57))
        if not self.low:
            for j in range(16):
                a=(j+.5)*tau/16
                if min(j,15-j)<1:
                    continue
                q=self.t.at(1.036,a,.0365)
                disk(p,q,heading(a),.0178,BRASS,PELVIS,8)
                disk(p,q+heading(a)*.004,heading(a),.0089,GILT,PELVIS,6)
            p.flush('Cingulum | embossed belt discs','tailoring',metal=.57,rough=.47)['r51_surface']='plate'

    def shield(self):
        """Bind wooden battens to the same socket and curvature as the scutum."""
        p=self.patch
        bone='socket_L'
        grip=self.c.p(bone)
        front=V((.23,-1,0)).normalized()
        cross=Z.cross(front)
        def shell(x,z,r):
            return grip+cross*x+Z*z+front*(.098-.076*(x/.235)**2-.023-r)
        def beam(x0,x1,z0,z1,width):
            tangent=V((x1-x0,z1-z0)).normalized()
            normal=V((-tangent.y,tangent.x))
            profile=[(-1,-.003,.44),(-1,.01,.64),(-.83,.015,1.28),(.77,.015,1.03),(1,.011,.78),(1,-.003,.44)]
            if self.low:
                profile=[(-1,-.003,.5),(-1,.015,1.09),(1,.015,.82),(1,-.003,.39)]
            def xy(u,off):
                return V((x0+(x1-x0)*u,z0+(z1-z0)*u))+normal*width*off
            m=len(profile)
            def wood(u,v):
                off,r,_=profile[round(v*(m-1))]
                return shell(*xy(u,off),r)
            p.grid(4 if self.low else 8,m-1,wood,
                   lambda u,v:rgb('a66e43')*profile[round(v*(m-1))][2]*(.94+.11*cos(8*u)),
                   bone,False,True)
            if not self.low:
                for t in (.08,.92):
                    disk(p,shell(*xy(t,0),.016),-front,.009,GILT,bone,6)
        for s in (-1,1):
            beam(-.215,.215,.315*s,.315*s,.021)
            beam(-.192,.102,.294*s,.131*s,.014)
        p.flush('Scutum | rear curved ash rails and diagonal braces','tailoring',rough=.69)['r51_surface']='wood'

    def caligae(self):
        # Reserve sole thickness under both native feet, without moving the
        # ankle joints or changing the authoring form.
        p=self.patch
        limbs=next(ob for ob in self.c.items if ob.name=='Exposed extremities')
        for v in limbs.data.vertices:
            if v.co.z<.097:
                v.co.z+=.015*(1-smooth(v.co.z,.013,.097))
        limbs.data.update()
        points=np.array([v.co[:] for v in limbs.data.vertices])
        edges=np.empty((len(limbs.data.edges),2),dtype=np.int32)
        limbs.data.edges.foreach_get('vertices',edges.ravel())
        # Intersect first, then fit the convex cross-section. A vertical ray
        # through the gap between toes must not produce a spike in the strap.
        angles=np.arange(48)*tau/48
        units=np.stack([np.cos(angles),np.sin(angles)],axis=1)
        def hull(contour,direction):
            distances=(units@contour.T).max(axis=1)
            return np.min(distances/np.maximum(1.e-6,units@direction))
        def slice_at(query,axis):
            dist=(points-np.asarray(query))@np.asarray(axis)
            a,b=edges.T
            active=(dist[a]>0)!=(dist[b]>0)
            a,b=a[active],b[active]
            t=(dist[a]/(dist[a]-dist[b]))[:,None]
            q=points[a]+(points[b]-points[a])*t
            return q[(h*q[:,0]>0)&(q[:,2]<.32)]
        for side,h in SIDES:
            foot='DEF-foot.'+side
            shin='DEF-shin.'+side
            ankle=self.c.p(foot)
            knee=self.c.p(shin)
            f=self.c.tip('DEF-toe.'+side)-ankle
            f.z=0
            f.normalize()
            l=Z.cross(f)
            rear=V((ankle.x,ankle.y,0))
            def sole(v):
                a=v*tau
                d=.073-.148*cos(a)
                w=.053+.005*sin(a)**2
                return rear+f*d+l*(h*.003+w*sin(a))
            n=12 if self.low else 22
            first=len(p.v)
            rings=1 if self.low else 2
            p.grid(rings,n,lambda u,t:sole(t)+Z*(.0002+.019*u),
                   lambda u,t:rgb('503020')*(.47+.73*u),foot,True)
            p.f.append(tuple(first+j for j in range(n)))
            p.f.append(tuple(first+n*rings+j for j in range(n-1,-1,-1)))
            def shoe(d,t):
                # Trace each individual instep band onto the posed skin, with
                # a continuous return into the upper edge of the leather sole.
                q=rear+f*d
                pts=slice_at(q,f)
                pts=pts[pts[:,2]<.148-.37*d]
                xc=(pts-q)@l
                mid=.5*(xc.min()+xc.max())
                w=.5*np.ptp(xc)
                pad=.007 if self.low else .004
                x=mid+(w+pad)*cos(pi*t)
                if t<.001 or t>.999:
                    return q+l*x+Z*.017
                # The longitudinal arch can rise above the sandal sole.
                # Project onto its upper convex envelope, even between toes.
                plane=np.stack([xc,pts[:,2]],axis=1)
                up=units[units[:,1]>.08]
                dx=mid+w*cos(pi*t)
                peak=np.min(((up@plane.T).max(axis=1)-up[:,0]*dx)/up[:,1])
                return q+l*x+Z*(peak+pad)
            for i,d in enumerate((.039,.062,.085,.108,.131,.154)):
                def arch(u,t):
                    return shoe(d+.019*u+.012*(t-.5)*(-1 if i%2 else 1),t)
                p.grid(1,6 if self.low else 10,arch,
                       lambda u,t:rgb('74402a')*(.77+.42*u),foot)
            p.grid(5 if self.low else 9,1,lambda u,t:shoe(.044+.127*u,.50)+l*(.018*t-.009)+Z*.002,
                   '603821',foot)
            def section(height,angle,extra=0):
                # Measure the actual sloping ankle and calf at each strap.
                ctr=ankle.lerp(knee,(height-ankle.z)/(knee.z-ankle.z))
                ray=l*sin(angle)+f*cos(angle)
                pts=slice_at(V((ctr.x,ctr.y,max(.034,ctr.z))),Z)
                if height<.09:
                    pts=pts[(pts-ctr)@f<.068]
                plane=np.stack([(pts-ctr)@l,(pts-ctr)@f],axis=1)
                r=np.clip(hull(plane,np.array([sin(angle),cos(angle)])),.025,.073)
                return ctr+ray*(r+(.007 if self.low else .002)+extra)
            def anchor(q):
                amt=smooth(q.z,.066,.148)
                return {foot:1-amt,shin:amt}
            def tab(u,t):
                a=(.261+.478*t)*tau
                return section(.014+.075*u,a,.0045-.008*(1-u)**5)
            p.grid(2 if self.low else 4,8 if self.low else 16,tab,
                   lambda u,t:rgb(HIDE)*(.72+.46*u-.36*abs(t-.5)),anchor)
            # Broad ankle guard with interleaved rising and falling straps.
            p.grid(3 if self.low else 6,2 if self.low else 4,
                   lambda u,t:section(.082+u*.15,(t-.5)*1.71,.0015),
                   lambda u,t:rgb('5c301b')*(.76+.31*t),anchor)
            for z in (.083,.146,.210):
                p.grid(1,10 if self.low else 16,
                       lambda u,t:section(z+.021*u,t*tau,.0023),
                       lambda u,t:rgb('663720')*(.73+.40*u),anchor,True)
            for sign in (-1,1):
                def lace(u,t):
                    return section(.096+.130*u+.014*t,
                                   sign*(u*1.29-.105)*tau,.0072+.0017*sign)
                p.grid(16 if self.low else 26,1,lace,
                       lambda u,t:rgb('965937')*(.72+.45*t),anchor)
            if not self.low:
                for a in (-.58,.58):
                    disk(p,section(.22,a,.006),l*sin(a)+f*cos(a),.0053,BRASS,anchor,5)
        preserve(p.flush('Caligae | closed soles, crossed quarters and six instep bands','boots',rough=.63))

    def finish(self):
        self.cuirass()
        self.sleeves()
        self.pauldrons()
        self.sword_belt()
        self.tunic()
        self.caligae()
        self.shield()


def refine(ctx):
    """Replace the generic patterns only on the generated legionary."""
    if ctx.key!='roman_legion' or 'external' in ctx.notes:
        return
    replace={
        'Seamless undertunic','Collar, jacket vent and hem','Turned sleeve cuffs',
        'Iron lorica bands','Lacing, balteus and clasps','Articulated shoulder armour',
        'Woven split tunic','Leather pteruges','Caligae and straps',
    }
    for ob in list(ctx.items):
        if ob.name in replace:
            ctx.items.remove(ob)
            bpy.data.objects.remove(ob,do_unlink=True)
    Legion(ctx).finish()
