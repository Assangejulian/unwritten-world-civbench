"""Rolled edges and tapered sections for the mechanical and enamel pieces."""
from atelier import *
from mathutils import Euler

def signed(v,power):
    return math.copysign(abs(v)**power,v)

def frame(direction):
    axis=V(direction).normalized()
    u=V((1,0,0)) if abs(axis.x)<.91 else V((0,0,1))
    u=(u-axis.dot(u)*axis).normalized()
    return u,axis,u.cross(axis)

def shell(s,p,size,color,rot=(0,0,0),cut=.18,taper=1,curve=.51,steps=20,skew=0):
    """A pressed panel with a rolled edge and a flatter central field."""
    if s.low and sorted(size)[1]<.194:return
    w,h,d=[v*.5 for v in size]
    origin=V(p)
    basis=Euler(rot).to_matrix()
    if s.low:
        levels=[(-1,.89),(.23,1),(1,.826)]
    else:
        edge=min(w,h,d)*cut
        a=edge/h;b=edge/max(.001,min(w,d))
        levels=[(-1,1-b),(-1+.37*a,1-.273*b),(-1+a,1),(1-a,1),(1-.311*a,1-.243*b),(1,1-b)]
    def warp(x,y,z,q,j):
        y,r=levels[j]
        u=signed(cos(q),curve);v=signed(sin(q),curve)
        return origin+basis@V((w*r*u*(1+(taper-1)*(y+1)*.5),y*h+u*skew,d*r*v))
    start=len(s.xyz)
    s.loft([(t,r,r) for t,r in levels],color,steps,warp=warp)
    if not s.low:
        for i in range(steps):
            for ring in (1,4):
                s.edge[start+ring*steps+i]=213

def spindle(s,a,b,r,c,end=None,shape=1,n=16,roll=.13,keep=False):
    """Turn a section along a local axis. Keep a highlight around each rim."""
    if s.low and not keep and r<.14 and (V(b)-V(a)).length<.429:return
    a,b=V(a),V(b)
    u,axis,z=frame(b-a)
    d=(b-a).length
    if end is None:end=r
    lip=min(d*.331,r*roll,end*roll)
    rows=[(0,r-lip,r-lip),(lip*.43,r-lip*.15,r),(lip,r,r),
          (d-lip,end,end),(d-lip*.43,end-lip*.15,end),(d,end-lip,end-lip)]
    if s.low:rows=[(0,r,r),(d,end,end)]
    start=len(s.xyz)
    def warp(x,y,t,q,j):
        w=rows[j][1]
        return a+axis*y+u*w*signed(cos(q),shape)+z*w*signed(sin(q),shape)
    s.loft(rows,c,n,warp=warp)
    if not s.low:
        for i in range(n):
            s.edge[start+n+i]=172
            s.edge[start+4*n+i]=177

def jewel(s,p,normal,r,shade,center,studs=0):
    axis=V(normal).normalized();o=V(p)
    u,_,v=frame(normal)
    if r<.18:
        if not s.low:
            spindle(s,o-axis*r*.21,o+axis*.098*r,r,shade,n=10)
            spindle(s,o+axis*.058*r,o+axis*.296*r,r*.636,center,n=8)
        return
    for off,w,hue in [(-.084,1,'171719'),(.064,.874,shade),(.127,.644,'28292b'),(.191,.497,center)]:
        spindle(s,o+axis*r*off,o+axis*r*(off+.131),r*w,hue,n=22)
    if studs and not s.low:
        for i in range(studs):
            q=tau*i/studs
            loc=o+axis*r*.205+(u*cos(q)+v*sin(q))*.732*r
            spindle(s,loc,loc+axis*.066*r,.071*r,'928979',n=6)

def plate(s,center,outline,depth,hue,rot=(0,0,0),bow=.09,rim=.055):
    """Crowned armour with a dark rebate along the outside of the cut."""
    basis=Euler(rot).to_matrix()
    base=V(center)
    if sum(p[0]*q[1]-p[1]*q[0] for p,q in zip(outline,outline[1:]+outline[:1]))<0:
        outline=outline[::-1]
    n=len(outline)
    rings=[(-depth,.971,.27),(-depth*.42,1,.36),(0,1,.527),(rim,1-rim,1.19),
           (rim*1.3,1-1.66*rim,.912),(bow+rim,.43,1.064)]
    if s.low:rings=[(-depth,1,.365),(.019,.96,.94)]
    for j,(dz,k,br) in enumerate(rings):
        for x,y in outline:
            if j==3:s.edge[len(s.xyz)]=222
            s.point(base+basis@V((k*x,k*y,dz)),hue,br)
        a=len(s.xyz)-2*n
        if j:
            for i in range(n):
                h=a+i;t=a+(i+1)%n
                s.faces.append((h,t,t+n,h+n))
    a=len(s.xyz)-n*len(rings);b=len(s.xyz)
    s.faces.append(tuple(reversed(range(a,a+n))))
    s.faces.append(tuple(range(b-n,b)))

def relief(s,side,p,normal,w,h,kind,hue,depth=.22,cap=.08,angle=0):
    """A pair of handed flanges with an asymmetric outline."""
    x,y,z=p
    corners=[
        [(-.89,.85),(-.55,1),(.682,.822),(.997,.427),(.977,-.359),(.396,-1),(-.607,-.916),(-1,-.238)],
        [(-1,.741),(-.635,1),(.822,.937),(.99,.813),(.951,-.39),(.14,-1),(-.792,-.708)],
        [(-.931,.717),(.147,1),(.811,.612),(1,.311),(.896,-.764),(.105,-.947),(-.921,-.849),(-1,.174)],
        [(-.846,.974),(.859,.976),(1,.795),(.786,-.819),(.438,-1),(-.778,-.878),(-.984,.71)]
    ][kind]
    panel=[(side*a*w,b*h) for a,b in corners]
    plate(s,(x*side,y,z),panel,depth,hue,(normal[0],normal[1]*side,angle*side),cap)
