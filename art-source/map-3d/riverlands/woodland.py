"""Near trees. The same pigments must read without the atlas on the map."""
from math import cos, sin, tau

from atelier import tint


def fringe(k,start):
    """Only complete, independent sprays can be omitted at normal map zoom."""
    k.fringe.update(range(start,len(k.points)))


def foliage(k,x,y,z,c,level=0):
    # The atlas band is only 34 texels high. Fit one wash to each bough,
    # rather than stretching a vertical strip from the trunk to the leader.
    v=.48+.125*level
    return k.point((x,y,z),c,x*.017+y*.007,max(0,min(1,v)),'leaf')


def fir(k):
    k.beam((0,0,-1.45),(0,0,18.81),.96,'ac7040',.16,6)
    roots=len(k.points)
    for i in range(4):
        a=i*2.4
        k.beam((1.53*cos(a),1.53*sin(a),-1.33),(0,0,2.45),.37,'935f3d',.29,3)
    fringe(k,roots)
    rng=k.rng
    # Each bough bows under its own weight, then lifts at the growing tip.
    # The second whorl fills the lowest gaps only at close range.
    for j,(z,r,n) in enumerate([(3.32,6.54,6),(4.98,6.24,5),(6.43,5.86,5),
                                (9.11,5.05,4),(11.62,4.02,4),(14.08,2.84,3)]):
        whorl=len(k.points)
        for i in range(n):
            a=tau*i/n+2.37*j+rng.uniform(-.18,.18)
            length=r*rng.uniform(.84,1.12)
            width=r*(.43+.042*j)*rng.uniform(.91,1.09)
            lift=z+rng.uniform(-.68,.73)
            rise=3.22+length*.25
            bend=rng.uniform(-.34,.34)
            tone=.89+.035*j+rng.uniform(-.07,.09)
            def p(u,v,h,c):
                v+=bend*u*u
                return k.point((length*u*cos(a)-width*v*sin(a),length*u*sin(a)+width*v*cos(a),
                                lift+rise*h),tint(c,tone),a+.052*v,.13+u*.78,'leaf')
            stem=p(0,0,1,'254c42')
            spine=p(.41,0,.49,'507d50')
            elbow=p(.71,0,.21,'74a05a')
            tip=p(1,0,rng.uniform(.11,.23)+j*.018,'afc965')
            # Two staggered lateral shoots per side, with a recessed,
            # shadowed notch between them instead of a straight skirt.
            for s in (-1,1):
                heel=p(rng.uniform(.49,.64),s*rng.uniform(.88,1.14),rng.uniform(.09,.26),'649456')
                fork=p(.48,s*.36,.29,'315e46')
                shoot=p(rng.uniform(.82,.94),s*rng.uniform(.51,.79),rng.uniform(-.06,.13),'8eb65c')
                notch=p(.73,s*.21,.12,'46744a')
                for face in [(stem,heel,spine),(spine,heel,fork),(spine,fork,shoot),
                             (spine,shoot,notch),(spine,notch,elbow),(elbow,notch,tip)]:
                    k.faces.append(face if s<0 else face[::-1])
        if j==1:
            fringe(k,whorl)
    # A short upright leader above an irregular, windswept collar.
    rim,neck=[],[]
    for i in range(6):
        a=tau*i/6+.24
        r=rng.uniform(1.64,2.21) if i%2 else .86
        rim.append(foliage(k,r*cos(a),r*sin(a),16.75-(i%2)*rng.uniform(1.1,1.93),
                           '91b764' if i%2 else '396c47',-2))
        neck.append(foliage(k,.19+.62*cos(a),-.14+.62*sin(a),18.04+.32*sin(3*a),'90b761',1))
    tip=foliage(k,.31,-.24,19.91,'c3d975',3)
    for i in range(6):
        k.faces.extend([(rim[i-1],rim[i],neck[i],neck[i-1]),(neck[i-1],neck[i],tip)])


def frond(k,origin,a,length,rise,color,droop=.51,split=False):
    x,y,z=origin
    def p(t,w,h,shade):
        return k.point((x+length*(t*cos(a)-w*sin(a)),y+length*(t*sin(a)+w*cos(a)),
                        z+h*rise),tint(color,shade),a+w*.114,.15+t*.7,'leaf')
    root=p(0,0,0,.51)
    spine=p(.44,0,1,1.14)
    tip=p(1,.055,droop,.96)
    left=p(.42,-.16,.78,.74)
    right=p(.53,.14,.79,.92)
    if split:
        # Two slim notches either side of a pale midrib. Bend the leaf
        # before the tip so it reads as an arch rather than a folded kite.
        elbow=p(.76,.022,.69+droop*.29,1.06)
        for s,side in [(-1,left),(1,right)]:
            edge=[side,p(.69,s*.167,.63,.87),p(.62,s*.055,.84,.79),
                  p(.85,s*.111,.47+.35*droop,1),tip]
            for face in [(root,side,spine),(spine,side,edge[1]),(spine,edge[1],edge[2]),
                         (spine,edge[2],elbow),(elbow,edge[2],edge[3]),(elbow,edge[3],tip)]:
                k.faces.append(face if s<0 else face[::-1])
        return
    k.faces.extend([(root,left,spine),(spine,left,tip),(root,spine,right),(spine,tip,right)])


def parasol(k,x,y,z,r,h,color,n=6):
    # Tuck the dark understorey in towards the trunk. Staggered rings with
    # a broad, nearly level top give each lobe a soft roll into the light.
    low=foliage(k,x*.86,y*.86,z-h*.84,'214d40',-3.6)
    tip=foliage(k,x-.13*r,y+.08*r,z+h,tint(color,1.12),3.6)
    bottom,top=[],[]
    for i in range(n):
        a=tau*i/n+z
        b=a+tau/(2*n)
        l=r*k.rng.uniform(.89,1.1)
        bottom.append(foliage(k,x+l*cos(a),y+l*sin(a),z+h*k.rng.uniform(-.28,.11),
                              tint(color,k.rng.uniform(.53,.72)),-1.76+sin(a)))
        top.append(foliage(k,x+.68*l*cos(b),y+.68*l*sin(b),z+h*k.rng.uniform(.55,.82),
                           tint(color,k.rng.uniform(.86,1.04)),1.13+sin(b)))
    for i in range(n):
        k.faces.extend([(bottom[i],bottom[i-1],low),(bottom[i-1],bottom[i],top[i-1]),
                        (top[i-1],bottom[i],top[i]),(top[i-1],top[i],tip)])


def banyan(k):
    k.beam((0,0,-1.5),(.4,.14,14.84),.99,'936140',.57,6)
    for i in range(5):
        a=i*2.4
        x,y=cos(a),sin(a)
        root=len(k.points)
        k.beam((x*2.47,y*2.47,-1.76),(.29*x,.29*y,3.36),.51,'89613a',.41,3)
        fringe(k,root)
        k.beam((.2,0,4.79+i*.55),(x*4.76,y*4.76,9.64+i*1.04),.52,'966a41',.19,4)
    # Follow each fork out to a cloud of foliage, not a single solid
    # umbrella. Smaller satellite lobes spill beyond the main silhouette.
    for i,(r,z,width,h,c) in enumerate([
            (4.91,9.66,4.12,2.66,'508e60'),(5.18,10.83,4.59,2.43,'719d4f'),
            (5.63,11.55,3.74,2.91,'498969'),(5.21,12.95,4.36,2.59,'80a348'),
            (4.68,13.92,4.68,2.85,'689653'),(2.93,15.18,4.22,2.66,'89ac56'),
            (1.18,16.16,5.08,3.42644,'9bb654')]):
        a=i*2.4
        x,y=r*cos(a),r*sin(a)
        parasol(k,x,y,z,width,h,c)
        if i<6:
            b=a+(.87 if i%2 else -.99)
            parasol(k,x+width*.79*cos(b),y+width*.79*sin(b),z+.83*sin(i*2.1),
                    width*.66,1.83+.34*cos(i),tint(c,1.08),5)
        if i in (0,2,5):
            # Epiphytes arc out from the shoulders rather than sprouting
            # from every lobe or forming a radial star at the very top.
            b=a+(.43 if i!=5 else -.53)
            origin=(x+.48*width*cos(b),y+.48*width*sin(b),z+h*.68)
            for j in range(3):
                frond(k,origin,b-.68+j*.76,k.rng.uniform(3.44,4.62),
                      k.rng.uniform(1.32,1.93),tint(c,1.25),-.49+.23*j,True)
        if i in (1,3,6):
            tuft=len(k.points)
            b=a-1.07
            parasol(k,x+.85*width*cos(b),y+.85*width*sin(b),z+.89,
                    .49*width,1.57,tint(c,1.12))
            fringe(k,tuft)
    undergrowth=len(k.points)
    for a in (0,4.8):
        # A triangular section keeps the hanging vines visible from both sides.
        with k.local(angle=a):
            prev=None
            for i in range(7):
                u=i/6
                pt=(4.68+1.05*sin(u*3.14),4.54*u-2.27,(9.44 if not a else 11.53)-5.68*sin(u*3.14))
                row=[foliage(k,pt[0]+dx,pt[1],pt[2]+dz,c)
                     for dx,dz,c in [(-.11,-.14,'617c39'),(.1,-.02,'86a34f'),(-.06,.15,'729346')]]
                if prev:
                    for j in range(3):
                        k.faces.append((prev[j-1],row[j-1],row[j],prev[j]))
                prev=row
                if i in (2,4):
                    frond(k,pt,i-3,1.16,.45,'98ad45')
    for i in range(7):
        frond(k,(.83,-.72,-.49),i*2.4,k.rng.uniform(2.45,4.69),k.rng.uniform(2.1,4.9),
              '80ae42' if i%2 else '659d44',.38,i%2==0)
    fringe(k,undergrowth)


def crown(k,jungle):
    k.fringe=set()
    if jungle:
        banyan(k)
        reach=(10.04269,10.50622,10.83281,9.54767)
    else:
        fir(k)
        reach=(6.88083,7.21286,6.47093,6.70859)
    # Match the original clearance envelope on each side of the root.
    # Scale about the trunk, never the bounding-box centre (Blender Y = -GLB Z).
    xs,ys,_=zip(*k.points)
    factors=[target/span for target,span in zip(reach,(-min(xs),max(xs),-min(ys),max(ys)))]
    for i,(x,y,z) in enumerate(k.points):
        k.points[i]=(x*factors[int(x>0)],y*factors[2+int(y>0)],z)
