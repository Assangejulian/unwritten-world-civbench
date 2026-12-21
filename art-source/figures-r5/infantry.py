"""Blender-native field jacket, webbing and puttees for the R5 infantryman.

The pattern runs in bind space after uniform.build and gear.build. The cropped
trouser ends, spiral wrap, ankle and boot all share the fitted MPFB leg section.
The rifle, its sling and its two registered grips stay on their original rig.
"""
from math import atan2, cos, exp, pi, sin, tau

import bpy
import bmesh
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from uniform import Patch, Tailor, trunk_bind
from workshop import BACK, HEAD, PELVIS, SIDES, X, Y, Z, attr, rgb, smooth


def piece(ctx, name):
    return next(ob for ob in ctx.items if ob.name == name)


def remove(ctx, names):
    for ob in tuple(ctx.items):
        if ob.name in names:
            ctx.items.remove(ob)
            bpy.data.objects.remove(ob, do_unlink=True)


def surface(ob):
    return BVHTree.FromPolygons([v.co for v in ob.data.vertices],
                                [p.vertices[:] for p in ob.data.polygons])


class Leg:
    """Horizontal convex sections of one calf in its actual planted stance."""
    def __init__(self, ctx, side, sign):
        self.side, self.sign = side, sign
        self.shin = 'DEF-shin.'+side
        self.boot = 'DEF-foot.'+side
        self.ankle = ctx.p(self.boot)
        self.front = ctx.tip('DEF-toe.'+side)-self.ankle
        self.front.z = 0
        self.front.normalize()
        self.right = Z.cross(self.front)
        body = ctx.body.data
        body.calc_loop_triangles()
        ids = np.empty((len(body.loop_triangles),3), dtype=np.int32)
        body.loop_triangles.foreach_get('vertices', ids.ravel())
        points = attr(body.vertices, 'co', 3)
        tri = points[ids]
        tri = tri[(tri[:,:,0]*sign > 0).all(axis=1) & (tri[:,:,2].min(1)<.71)]
        phi = np.arange(48)*tau/48
        rays = np.stack((np.sin(phi),-np.cos(phi)),axis=1)
        self.centres, self.radius = [], []
        for z in np.linspace(.105,.705,61):
            q = tri[(tri[:,:,2].min(1)<=z)&(tri[:,:,2].max(1)>z)]
            r = np.roll(q,1,axis=1)
            hit = (q[:,:,2]<=z)!=(r[:,:,2]<=z)
            a = q[hit]
            d = r[hit]-a
            xy = a[:,:2]+d[:,:2]*((z-a[:,2])/d[:,2])[:,None]
            center = .5*(xy.min(0)+xy.max(0))
            support = ((xy-center)@rays.T).max(0)
            dist = (support[None,:]/np.maximum(.001,rays@rays.T)).min(1)
            self.centres.append(center)
            self.radius.append(dist)
        self.centres = np.array(self.centres)
        self.radius = np.array(self.radius)

    def origin(self,z):
        t = max(0.,min(59.999,(z-.105)*100))
        i = int(t)
        return i, t-i, self.centres[i]*(1-t+i)+self.centres[i+1]*(t-i)

    def at(self,z,a,extra=0.):
        i,k,c = self.origin(z)
        t = a*48/tau
        j = int(t//1)
        col = self.radius[i]*(1-k)+self.radius[i+1]*k
        r = col[j%48]*(1-(t-j))+col[(j+1)%48]*(t-j)+extra
        return V((c[0]+r*sin(a),c[1]-r*cos(a),z))


BASE = .119
LIP = .363


def puttee(ctx, leg):
    """One continuous spiral. Advance one ply across the back seam every turn."""
    n, turns = (8,4) if ctx.low else (14,5)
    profile = [(-.001,.005,'655137'),(.003,.011,'ad9364')]
    if not ctx.low:
        profile = [(-.002,.006,'705a3a'),(.000,.004,'564126'),
                   (.002,.012,'b69a6c'),(.008,.010,'a38758')]
    pitch = (LIP-BASE-.036)/turns
    verts, colors, faces = [], [], []
    for i in range(n):
        t = i/n
        angle = tau*t+pi
        rings = [(BASE,.003,'674e30'),(BASE+.006,.011,'927047')]
        for k in range(turns):
            z = BASE+.016+(k+t)*pitch
            for offset,r,c in profile:
                rings.append((z+offset,r,c))
        rings.extend([(LIP-.009,.009,'a48a5b'),(LIP-.003,.013,'b99b66'),
                      (LIP,.011,'9c8054'),(LIP,-.007,'60482d')])
        if ctx.low:
            rings = rings[:1]+rings[2:-4]+rings[-3:]
        for z,pad,col in rings:
            verts.append(leg.at(z,angle,pad+.011*(1-smooth(z,BASE,LIP-.025))))
            stain = .76+.22*smooth(z,BASE,LIP)+.045*cos(3*angle+z*16)
            colors.append(rgb(col)*stain)
    m, step = len(rings),len(profile)
    for i in range(n-1):
        for j in range(m-1):
            a = i*m+j
            faces.append((a,a+m,a+m+1,a+1))
    # Sew the two ends of the helical strip without overlapping loose rings.
    a = (n-1)*m
    for j in range(step):
        faces.append((a,j,j+1))
    for j in range(m-step-1):
        faces.append((a+j,j+step,j+step+1,a+j+1))
    for j in range(m-step-1,m-1):
        faces.append((a+j,m-1,a+j+1))
    obj = ctx.add('Spiral puttee.'+leg.side,verts,faces,colors,leg.shin,
                  group='puttee',rough=.84)
    obj['r51_keep'] = True


def trousers(ctx, legs):
    """Retain MPFB's fork. Draw the cuffs inside the binding, above the ankle."""
    ob = piece(ctx,'Twill trousers with knee gathers')
    # Horizontal pattern cuts split edges only; no indexed section or
    # disconnected substitute is spliced onto the trouser mesh.
    profile = [(.330,-.020,.53),(.364,-.018,.56),(.372,.015,.75),
               (.383,.027,1.03),(.390,.030,1.17),(.404,.020,.90),
               (.412,.017,.67),(.424,.029,1.06),(.436,.024,.81),
               (.454,.025,.99)]
    if ctx.low:
        profile = [profile[i] for i in (0,1,2,4,6,7,9)]
    heights,pads,shades = zip(*profile)
    mesh = bmesh.new()
    mesh.from_mesh(ob.data)
    for z in heights:
        bmesh.ops.bisect_plane(mesh,geom=[*mesh.verts,*mesh.edges,*mesh.faces],
                               plane_co=(0,0,z),plane_no=(0,0,1),dist=.00002,
                               clear_inner=(z==heights[0]))
    bmesh.ops.remove_doubles(mesh,verts=list(mesh.verts),dist=.00032)
    mesh.to_mesh(ob.data)
    mesh.free()
    colors = ob.data.color_attributes['Pigment'].data
    for v in ob.data.vertices:
        p,z = v.co,v.co.z
        leg = legs[p.x>0]
        if z>.949:
            continue
        c = leg.origin(z)[2]
        a = atan2(p.x-c[0],c[1]-p.y)
        if z < .454:
            scale = smooth(z,LIP+.001,LIP+.020)*(1-smooth(z,.423,.454))
            ripple = scale*(.0038*sin(4*a+z*24)+.0026*sin(7*a-.44)+.002*sin(9*a))
            pad = np.interp(z,heights,pads)+ripple
            z1 = z+scale*(.004*sin(a*3)+.003*cos(a))
            v.co = leg.at(z1,a,pad)
            shade = np.interp(z,heights,shades)+18*ripple
        else:
            knee = exp(-((z-.500)/.084)**2)
            fold = (.006*cos(107*z+2.1*cos(a))+.004*sin(68*z+1.9*sin(2*a)))*knee
            ease = (.009+.008*abs(sin(3*a+.57*sin(z*17)))+.003*cos(5*a+z*17)+fold)
            # Extra room in seat and thighs, not on the centre seam.
            ease *= smooth(z,.427,.457)*(1-smooth(z,.761,.906))
            p.x += ease*sin(a)*smooth(abs(p.x),.010,.085)
            p.y -= ease*cos(a)
            if z < .691:
                room = .027+.004*cos(3*a+z*15)+.0045*sin(6*a+.4*cos(z*37))
                room += (.0026*cos(101*z+2*cos(a))+.0029*sin(67*z+sin(a)))*knee
                p = leg.at(z,a,room).lerp(p,smooth(z,.516,.691))
                v.co = p
            p.y += .010*smooth(p.y,.018,.093)*smooth(z,.68,.80)*(1-smooth(z,.85,.945))
            shade = .95+fold*17+.085*sin(6*a+1.7*cos(z*19))
        colors[v.index].color = (*tuple(rgb('6c603f')*shade),1.)
    ob.data.update()


def boot(ctx,leg):
    """Build a heel, welt, eased toe box and laced boot upper on the foot axis."""
    ahead,side = leg.front,leg.right
    rear = V((leg.ankle.x,leg.ankle.y,0))
    n = 10 if ctx.low else 18
    toe_angle = atan2(ahead.x,-ahead.y)
    levels = [(.007,.088,.151,.063,'241b16'),(.020,.088,.151,.064,'2a1d17'),
              (.024,.088,.152,.065,'836047'),(.029,.088,.150,.063,'503423'),
              (.048,.086,.149,.062,'543728'),(.063,.080,.130,.059,'77503a'),
              (.070,.056,.110,.057,'68422d'),(.078,.025,.083,.055,'4a3325'),
              (.093,.009,.061,.053,'603e2e'),(.117,.002,.050,.046,'473025'),
              (.130,0.,.047,.043,'39271f')]
    if ctx.low:
        levels = [levels[i] for i in (0,2,3,5,7,8,10)]

    def at(level,t):
        z,c,d,w,_ = level
        if z > .106:
            return leg.at(z,t+toe_angle,.002 if z<BASE else -.003)
        front = max(0,cos(t))
        toe = .005*front**5*(1-smooth(z,.020,.060))
        return rear+ahead*(c+d*cos(t))+side*((w+.003*cos(t))*sin(t))+Z*(z+toe)
    v,c,f = [],[],[]
    for i,level in enumerate(levels):
        for j in range(n):
            t = tau*j/n
            v.append(at(level,t))
            c.append(rgb(level[-1])*(1-.13*abs(sin(t))))
            if i:
                a,b = (i-1)*n+j,(i-1)*n+(j+1)%n
                f.append((a,b,b+n,a+n))
    f.append(tuple(reversed(range(n))))
    ctx.add('Service boot.'+leg.side,v,f,c,leg.boot,group='boots',rough=.56)
    trim = Patch(ctx)
    # Following the instep in profile keeps the crossed laces seated against
    # the tongue. The toe seam arcs around the upper to both sides.
    tongue = [(d,z) for d,z in [(.142,.074),(.104,.083),(.073,.099),(.054,.119)]]
    def tongue_point(u,t):
        a,b = int(min(2,u*3)),u*3
        y,z = (1-b+a)*np.array(tongue[a])+(b-a)*np.array(tongue[a+1])
        return rear+ahead*y+side*((t-.5)*.057)+Z*(z-.005*(2*t-1)**2)
    trim.grid(3,2,tongue_point,'785039',leg.boot,False,True)
    if not ctx.low:
        def toe(u,t):
            a = (t-.5)*2.48
            return rear+ahead*(.163+.0028*u)+side*(.054*sin(a))+Z*(.035+.037*cos(a))
        trim.grid(1,8,toe,'b78e5a',leg.boot)
        for h in range(4):
            t = h/5
            for j in (0,1):
                a = tongue_point(t,j)+Z*.004
                b = tongue_point(t+.225,1-j)+Z*.004
                trim.rod(a,b,.0026,'c19768',leg.boot,4)
    else:
        for h in (.2,.59):
            trim.rod(tongue_point(h,0)+Z*.003,tongue_point(h+.16,1)+Z*.003,.0036,'c99c69',leg.boot,3)
    trim.box(rear-ahead*.015+Z*.004,side*.039,-ahead*.035,Z*.003,'2c1d15',leg.boot)
    for i in range(2 if ctx.low else 5):
        y = .076+i*(.096 if ctx.low else .029)
        trim.box(rear+ahead*y+Z*.004,side*(.048-.009*abs(i-2)/2),
                 -ahead*(.023 if ctx.low else .009),Z*.003,'261c16',leg.boot)
    trim.flush('Boot trim.'+leg.side,'boots',rough=.64)


def jacket(ctx,pattern):
    """Sew a yoke, split hem, folded lapels, placket and bellows pockets."""
    near = not ctx.low
    core = Patch(ctx)
    cloth, dark, edge = '776b48','51462b','93835b'
    def lower(u,t):
        a = t*tau
        z = .897+.144*u
        extra = .019+.006*u+.0025*sin(12*a+.3)*sin(pi*u)
        q = pattern.at(z,a,extra)
        q.z += (.005*cos(4*a)+.002*sin(9*a))*(1-u)
        return q
    n = 38 if near else 16
    core.grid(4 if near else 2,n,lower,
              lambda u,t:rgb(cloth)*(.95+.12*cos(7*t*tau+u)-.17*u),PELVIS,True)
    core.grid(1,n,lambda u,t:lower(.042*u,t)+V((sin(t*tau),-cos(t*tau),0))*.002,
              edge,PELVIS,True)

    def yoke(u,t):
        a = t*tau
        x,y = sin(a),-cos(a)
        z0 = 1.365+.061*abs(x)**3+.030*max(0.,y)
        z1 = 1.488-.122*max(0.,-y)**7
        radius = (1-u)/((x/.229)**2+(y/.164)**2)**.5+u/((x/.078)**2+(y/.093)**2)**.5
        return V((radius*x,-.032+radius*y,z0*(1-u)+z1*u+.017*sin(u*pi)))
    core.grid(4 if near else 3,n,yoke,lambda u,t:rgb(cloth)*(.90+.11*sin(11*t*tau)),BACK,True)
    yoke_ob = core.flush('Jacket yoke and split hem','seams',rough=.86)
    jacket_hit = surface(piece(ctx,'Field jacket'))
    yoke_hit = surface(yoke_ob)

    def front(x,z,pad):
        ys = [-.116]
        for target in (jacket_hit,yoke_hit):
            hit = target.ray_cast(V((x,-.37,z)),Y,.36)[0]
            if hit:
                ys.append(hit.y)
        y = min(ys)
        # Blend towards the open inner collar above the final chest section.
        # Empty rays between neck and neckline must not create a folded ledge.
        if z>1.35:
            collar = -.183+.054*smooth(z,1.348,1.477)+.018*(x/.105)**2
            y = min(y,collar)
        return V((x,y-pad,z))
    # A dark underlayer terminates in a true V and the placket stands off the
    # coat. Rolled collar leaves overlap the lower lapels, rather than floating.
    trim = Patch(ctx)
    facings = Patch(ctx)
    def opening(u,t):
        x = (.002+.060*u)*(2*t-1)
        return front(x,1.304+.146*u+.013*(2*t-1)**2,.009)
    trim.grid(4 if near else 2,6 if near else 3,opening,
              lambda u,t:rgb('625533')*(.80+.27*sin(pi*t)),BACK)
    def placket(u,t):
        z = 1.076+.25*u
        x = (t-.5)*.035
        return front(x,z,.008+.005*sin(t*pi))
    trim.grid(8 if near else 4,4 if near else 2,placket,
              lambda u,t:rgb('75643e')*(.78+.46*sin(pi*t)),trunk_bind)
    for z in (1.110,1.167,1.225,1.279,1.319):
        p = front(0,z,.015)
        trim.badge(p,.008,'3a301e',trunk_bind,n=7 if near else 4)
        if near:
            trim.badge(p-Y*.003,.005,'9a8352',trunk_bind,n=6)

    for s in (-1,1):
        def leaf(a,b,c,d,pad,shade):
            def at(u,t):
                x,z = (1-u)*((1-t)*np.array(a)+t*np.array(b))+u*((1-t)*np.array(c)+t*np.array(d))
                return front(s*x,z,pad+.005*sin(t*pi))
            trim.grid(3 if near else 2,3 if near else 2,at,
                      lambda u,t:rgb(shade)*(.81+.29*t+.15*sin(t*pi)),BACK,False,s<0)
            # The edge of the turned lapel returns to the shirt. This also
            # closes its silhouette when viewed from the side.
            if pad> .017:
                for outer in (0.,1.):
                    facings.grid(3 if near else 2,1,
                                 lambda u,t:at(u,outer)+Y*t*(pad+.012),
                                 '67583b',BACK,False,(s<0)==bool(outer))
                facings.grid(1,3 if near else 2,lambda u,t:at(1,t)+Y*u*(pad+.012),
                             '83714c',BACK,False,s<0)
            if near:
                trim.grid(1,3,lambda u,t:at(.038*u,t)-.001*Y,'ac9767',BACK,False,s<0)
        leaf((.004,1.309),(.010,1.310),(.038,1.441),(.100,1.389),.019,'897750')
        leaf((.070,1.369),(.077,1.373),(.038,1.463),(.089,1.464),.024,'9c8857')
        leaf((.003,1.404),(.009,1.405),(.035,1.460),(.050,1.453),.017,'a68b56')
        def collar(u,t):
            a = s*(.53+(pi-.53)*t)
            g = yoke(.71+.29*u,a/tau)
            return g+V((.006*sin(a),-.009*cos(a),.018*u+.006))
        trim.grid(2,14 if near else 6,collar,
                  lambda u,t:rgb('796845')*(.72+.22*u+.13*sin(t*9)),BACK,False,s<0)

        def pocket(u,t,stand):
            x = s*(.025+.081*t)
            z = 1.175+.124*u+.003*sin(t*pi)
            return front(x,z,stand)
        # Bellows body and top flap remain inside the suspenders. The crease
        # and lower darts wrap around the sides onto the coat itself.
        cover = Patch(ctx)
        profile = [(0,.005),(.045,.024),(.10,.031),(.70,.029),(.91,.032),(1.,.007)]
        if ctx.low:
            profile = [profile[i] for i in (0,1,4,5)]
        def bag(u,t):
            v,d = profile[round(u*(len(profile)-1))]
            extra = .004*(1-abs(2*t-1))-.006*cos(4*t*pi)
            return pocket(v,t,.006+(.10+.90*smooth(t,0,.20)*smooth(1-t,0,.20))*(d+extra))
        cover.grid(len(profile)-1,8 if near else 4,bag,
                   lambda u,t:rgb('847248')*(.74+.28*sin(t*pi)-.12*cos(t*4*pi)),BACK,False,s<0)
        def lid(u,t):
            return pocket(.737+.285*u-.084*sin(t*pi),
                          t,.011+.036*(1-u*u)+.003*sin(pi*t))
        cover.grid(2 if near else 1,6 if near else 3,lid,
                   lambda u,t:rgb('9f8a59')*(.97-.22*u),BACK,False,s<0)
        if near:
            cover.grid(1,6,lambda u,t:lid(.065*u,t)-Y*.0015,dark,BACK,False,s<0)
        cover.badge(lid(.37,.50)-Y*.002,.008,'5e472b',BACK,n=7 if near else 4)
        cover.flush('Box pleat breast pocket.'+str(s),'tailoring',rough=.8)['r51_keep']=True
    facings.flush('Turned lapel facings','seams',rough=.75)
    trim.flush('Standing collar, lapels and placket','tailoring',rough=.71)['r51_keep']=True

    # Refit the shoulder webbing and buckles to the new cloth thickness.
    covers = [surface(o) for o in ctx.items if o['r5_group']=='tailoring']
    braces = piece(ctx,'Kit.Suspenders')
    for v in braces.data.vertices:
        p = v.co
        if p.y>-.05 or p.z<1.101:
            continue
        old = front(p.x,p.z,.002).y
        out = old
        for hit in covers:
            for dx in (-.005,0.,.005):
                for dz in (-.016,0.,.016):
                    loc = hit.ray_cast(V((p.x+dx,-.40,p.z+dz)),Y,.34)[0]
                    if loc:
                        out = min(out,loc.y+.13*abs(dz))
        # Preserve the buckle relief while settling the two webbing edges.
        margin=.0025 if ctx.low else .0018
        if 1.115<=p.z<=1.36 and abs(p.x)<.165:
            p.y=out-margin+max(-.015,min(0.,p.y-old))*.40
        else:
            p.y=min(p.y,out-margin)
    braces.data.update()
    # The diagonal strap also needs mid-edge clearance over the flap corners.
    # Relax only offending front-facing spans in the authoring mesh.
    for _ in range(10):
        tree = surface(braces)
        ids = {i for cover in covers for a,b in tree.overlap(cover)
               for i in braces.data.polygons[a].vertices}
        if not ids:
            break
        for i in ids:
            v = braces.data.vertices[i]
            if v.co.y<-.05:
                v.co.y -= .0025
        braces.data.update()
    braces['r51_keep'] = True

    detail = Patch(ctx)
    for side,s in SIDES:
        def tab(u,t):
            x = s*(.138+.096*u)
            y = -.050+.057*t-.011*u
            candidates = []
            for shell in (jacket_hit,yoke_hit):
                loc = shell.ray_cast(V((x,y,1.64)),-Z,.28)[0]
                if loc:
                    candidates.append(loc.z)
            z = max(candidates,default=1.442)+.009+.003*sin(t*pi)
            return V((x,y,z))
        detail.grid(5 if near else 3,3 if near else 1,tab,
                    lambda u,t:rgb(edge)*(.84+.21*sin(t*pi)),BACK,False,s>0)
        detail.badge(tab(.30,.5)+Z*.002,.009,'a28b5c',BACK,Z,n=7 if near else 4)
        # Radius changes through the turned-back cuff instead of repeating rings.
        elbow = ctx.p('DEF-forearm.'+side)
        axis = ctx.p('DEF-hand.'+side)-elbow
        length = axis.length
        axis.normalize()
        across = axis.cross(X*s).normalized()
        normal = axis.cross(across)
        rows = [(.679,.035),(.677,.056),(.71,.065),(.735,.068),(.827,.061),(.885,.055),(.903,.046),(.903,.033)]
        if ctx.low:
            rows = [rows[k] for k in (0,2,3,5,7)]
        def cuff(u,t):
            a = t*tau
            dist,r = rows[round(u*(len(rows)-1))]
            return elbow+axis*(dist*length)+(across*cos(a)+normal*sin(a))*(r+.002*sin(a*4))
        detail.grid(len(rows)-1,12 if near else 7,cuff,
                    lambda u,t:rgb('776440')*(.92+.23*sin(u*4.9)-.10*cos(t*tau*3)),
                    'DEF-forearm.'+side,True)
        grip = elbow+axis*.801*length
        up = (-Y-axis*(-Y).dot(axis)).normalized()
        tangent = axis.cross(up)
        detail.box(grip+.064*up,axis*.019,up*.004,tangent*.024,'8b7952','DEF-forearm.'+side)
        detail.badge(grip+up*.069,.008,'52412e','DEF-forearm.'+side,up,n=6 if near else 4)
    detail.flush('Shoulder tabs and button cuffs','trim',rough=.74)


def kit(ctx,pattern):
    """A fitted belt, four side/rear boxes, canteen and a strapped bedroll."""
    near = not ctx.low
    belt, extra = Patch(ctx),Patch(ctx)
    n = 32 if near else 14
    def strap(u,t):
        z = 1.007+.062*u
        return pattern.at(z,t*tau,.035+.004*sin(pi*u))
    belt.grid(3 if near else 1,n,strap,
              lambda u,t:rgb('835837')*(.71+.37*sin(pi*u)),PELVIS,True)
    mid = strap(.5,0)
    belt.box(mid-Y*.007,X*.042,Y*.008,Z*.024,'bb925b',PELVIS)
    belt.box(mid-Y*.015,X*.035,Y*.002,Z*.015,'5b3f2b',PELVIS)
    if near:
        belt.rod(mid+X*.043-Y*.019,mid-X*.010-Y*.019,.003,'c39c60',PELVIS)
    for s in (-1,1):
        for ang in (1.77,2.36):
            a = ang*s
            out = V((sin(a),-cos(a),0))
            width = V((cos(a),sin(a),0))
            centre = pattern.at(1.016,a,.057)
            def box(u,t):
                rows = [(-.056,.034,.020),(-.050,.044,.026),
                        (.036,.043,.027),(.050,.038,.021)]
                if not near:
                    rows = [rows[j] for j in (0,3)]
                z,w,d = rows[round(u*(len(rows)-1))]
                theta = t*tau
                def flat(k):
                    return np.sign(k)*abs(k)**.53
                return centre+Z*z+width*(w*flat(sin(theta)))+out*(d*flat(cos(theta)))
            belt.grid(3 if near else 1,8 if near else 6,box,
                      lambda u,t:rgb('89663d')*(.71+.27*sin(u*pi)),PELVIS,True,False)
            def flap(u,t):
                h = .054-.041*u-.008*sin(pi*t)
                d = -.018+.052*smooth(u,0.,.51)
                return centre+out*d+Z*h+width*((t-.5)*.086)
            belt.grid(3 if near else 1,3 if near else 1,flap,'a57a4b',PELVIS)
            if near:
                belt.badge(flap(.83,.5),.007,'4b3729',PELVIS,out,6)
    belt.flush('Ammunition belt and utility cases','belt',rough=.73)

    center = V((.046,.169,.974))
    def flask(u,t):
        sections = [(-.079,.027),(-.067,.053),(.021,.060),(.054,.041),(.061,.018)]
        if not near:
            sections = [sections[i] for i in (0,2,4)]
        z,w = sections[round(u*(len(sections)-1))]
        return center+Z*z+X*(w*sin(tau*t))-Y*(w*.63*cos(tau*t))
    extra.grid(4 if near else 2,10 if near else 6,flask,
               lambda u,t:rgb('807655')*(.71+.35*sin(pi*u)),PELVIS,True)
    extra.rod(center+Z*.057,center+Z*.076,.015,'4b3a29',PELVIS,8 if near else 5)
    if near:
        extra.grid(2,10,lambda u,t:flask(.25+.50*u,t)+V((.003*sin(t*tau),-.003*cos(t*tau),0)),
                   '6f4a31',PELVIS,True)
        extra.rod(center+X*.008+Y*.042-Z*.061,center+X*.008+Y*.042+Z*.060,.007,'58452e',PELVIS)
    if near:
        for side in [-1,1]:
            p = center+X*side*.046
            extra.rod(p-Y*.046+Z*.070,p+Z*.023,.008,'56391e',PELVIS,5)
    extra.flush('Canteen in canvas carrier','tailoring',rough=.68)

    # Align the blanket with the real pack so the securing straps always meet
    # its lid. The concentric side folds continue into a spiral stitched rim.
    sack = piece(ctx,'Kit.Haversack')
    pts = attr(sack.data.vertices,'co',3)
    center = V((0.,np.median(pts[:,1])+.014,pts[:,2].max()+.024))
    roll = Patch(ctx)
    def blanket(u,t,pad=0.):
        a = t*tau
        radius = .061+.002*cos(a*6+u*2)+.002*cos(u*18)
        radius -= .004*exp(-((abs(u-.5)-.27)/.045)**2)
        radius += pad
        return center+X*((u-.5)*.347)+(Y*cos(a)+Z*sin(a))*radius
    nx,nt = (11,12) if near else (3,6)
    roll.grid(nx,nt,blanket,
              lambda u,t:rgb('82734f')*(.94+.13*cos(6*t*tau+u*2)+.09*cos(u*18)),BACK,True)
    for j,s in [(0,-1),(1,1)]:
        hub = center+X*s*.175
        def end(u,t):
            return blanket(j,t).lerp(hub,u*.956)
        roll.grid(1,nt,end,'736242',BACK,True,j==0)
        if near:
            def stitch(u,t):
                a = t*tau*2.4
                return hub+X*s*.002+(Y*cos(a)+Z*sin(a))*(.051-.043*t+.0035*u)
            roll.grid(1,26,stitch,'463a2b',BACK,False,s>0)
        pos = .5+s*.255
        roll.grid(1,nt,lambda u,t:blanket(pos+(u-.5)*.082,t,.0035),
                  '805534',BACK,True)
        if near:
            buckle = blanket(pos,.002,.005)
            roll.box(buckle,X*.018,Y*.003,Z*.013,'b08f52',BACK)
            roll.box(buckle+Y*.004,X*.011,Y*.002,Z*.007,'5c4027',BACK)
    roll.flush('Canvas blanket and compression straps','tailoring',rough=.86)


def stubble(ctx):
    """Trace the ears and nape on the fitted head. Only a thin crop is exposed."""
    skin = surface(ctx.body)
    ear, eye = ctx.dims['ear'],ctx.dims['eye']
    crop = Patch(ctx)
    def scalp(u,t):
        a = 1.061+(tau-2.122)*t
        ray = V((sin(a),-cos(a),0.))
        # A higher arch over the ear avoids covering the pinna.
        arc = min(a,tau-a)
        low = ear.z-.018-.051*smooth(arc,1.80,2.58)+.061*exp(-((arc-1.45)/.33)**2)
        low += .002*cos(17*a)
        high = eye.z+.023
        z = low*(1-u)+high*u
        origin = V((0.,ear.y+.010,z))
        hit = skin.ray_cast(origin+ray*.180,-ray,.18)[0]
        if not hit:
            hit = origin+ray*.082
        return hit+ray*(.002+.0013*u)
    crop.grid(2 if ctx.low else 5,10 if ctx.low else 29,scalp,
              lambda u,t:rgb('392921')*(2.84-2.07*u+.28*cos(t*94)),HEAD)
    crop.flush('Cropped hair at nape and temples','tailoring',rough=.84)


def preserve_field_hem(ob, legs):
    """Simplify the trousers before sewing the final hidden return.

    Generic collapse can move the tucked edge through a wrap. Recut the last
    millimetre in Blender after simplification, then turn that edge inward and
    down. Its complete upper boundary sits above the puttee and its lower
    boundary is inside the sampled calf. No exported data is touched.
    """
    old = ob.data
    old.calc_loop_triangles()
    mod = ob.modifiers.new('Simplify upper trouser pattern','DECIMATE')
    mod.ratio = min(1.,670/len(old.loop_triangles))
    mod.use_collapse_triangulate = True
    dep = bpy.context.evaluated_depsgraph_get()
    dep.update()
    fitted = bpy.data.meshes.new_from_object(ob.evaluated_get(dep),
                                             preserve_all_data_layers=True,depsgraph=dep)
    for m in tuple(ob.modifiers):
        if m.type != 'ARMATURE':
            ob.modifiers.remove(m)
    bm = bmesh.new()
    bm.from_mesh(fitted)
    z = LIP+.001
    bmesh.ops.bisect_plane(bm,geom=[*bm.verts,*bm.edges,*bm.faces],
                           plane_co=(0.,0.,z),plane_no=(0.,0.,1.),
                           dist=.00002,clear_inner=True)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.0004)
    rim = [e for e in bm.edges if e.is_boundary and all(abs(v.co.z-z)<.0006 for v in e.verts)]
    for v in {j for e in rim for j in e.verts}:
        leg = legs[v.co.x>0]
        c = leg.origin(z)[2]
        angle = atan2(v.co.x-c[0],c[1]-v.co.y)
        v.co = leg.at(z,angle,-.016)
    extension = bmesh.ops.extrude_edge_only(bm,edges=rim)['geom']
    for v in extension:
        if isinstance(v,bmesh.types.BMVert):
            leg = legs[v.co.x>0]
            c = leg.origin(z)[2]
            angle = atan2(v.co.x-c[0],c[1]-v.co.y)
            v.co = leg.at(z-.025,angle,-.020)
    bm.normal_update()
    bm.to_mesh(fitted)
    bm.free()
    fitted.update()
    ob.data = fitted
    ob['r51_keep'] = True


def refine(ctx):
    """Replace only the infantry pilot's Blender pattern pieces."""
    if ctx.key != 'infantry':
        raise ValueError('The infantry pattern requires the infantry body')
    remove(ctx, {'Fitted boots and gaiters','Turned sleeve cuffs','Collar, jacket vent and hem','Shaped equipment belt'})
    pattern = Tailor(ctx)
    jacket(ctx,pattern)
    kit(ctx,pattern)
    stubble(ctx)
    legs = [Leg(ctx,s,h) for s,h in SIDES]
    trousers(ctx,legs)
    if ctx.low:
        preserve_field_hem(piece(ctx,'Twill trousers with knee gathers'),legs)
    for leg in legs:
        puttee(ctx,leg)
        boot(ctx,leg)
