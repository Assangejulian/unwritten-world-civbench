"""Reusable elevations. Local fronts face -Y; the roof spring is at z+h."""
from math import cos, pi, sin, tau

from atelier import BRASS, GLASS, JADE, MARBLE, SLATE, STONE, tint
from civic_halls import bay
from skyline import grove, pane

CHALK='fff1d2'
MINT='64b0a1'
BLUE='34526c'
GILT='ffcb67'
LAVA='ab4429'
AZURE='2da5ad'
LEAD='455467'
CLAY='c97c4f'
MILK='fffaea'


def elevation(k,x,y,z,w,d,h,c=MARBLE,roof=SLATE,rows=2,bays=5,arched=True):
    """Set the corner pilasters, glazing and projecting eaves on one datum."""
    k.block(x,y,z-.16,w,d,h+.16,c)
    for i in range(rows+1):
        k.block(x,y,z+h*i/rows-.13,w+.45,d+.45,.28,CHALK if i else STONE)
    for s in [-1,1]:
        k.block(x+s*(w*.5-.32),y,z,.62,d+.4,h,CHALK)
    for angle,length,depth,count in [(0,w,d,bays),(pi/2,d,w,max(1,int(d*bays/w)))]:
        with k.local(x,y,z,angle):
            for i in range(rows):
                dy=h/rows
                for j in range(count):
                    px=(j-(count-1)*.5)*(length-1)/count
                    bay(k,px,-depth*.5-.06,dy*(i+.16),min(1.52,(length-1)*.6/count),dy*.65,
                        (j*5+i)%7==1,arched and not i)
    k.block(x,y,z+h,w+.71,d+.71,.42,CHALK)
    if roof:k.roof(x,y,z+h+.42,w+1.09,d+1.09,min(d*.49,3.4),roof,.74)


def gallery(k,x,y,z,width,h,count,c=STONE,cover=JADE):
    pitch=width/count
    for i in range(count):
        k.arch(x-width*.5+(i+.5)*pitch,y,z,pitch,h,1.31,c)
    k.block(x,y,z+h-.13,width+.54,1.85,.41,CHALK)
    if cover:k.roof(x,y,z+h+.28,width+1,2.72,1.26,cover,.91)


def lantern(k,x,y,z,r,h,c=JADE):
    k.drum(x,y,z,r,h,CHALK,n=12)
    k.drum(x,y,z+.22,r*1.07,.21,BRASS)
    for i in range(8):
        with k.local(x,y,z,i*pi/4):
            k.block(0,-r,.6,r*.48,.17,h-.83,BLUE)
    k.turn((x,y,z+h),[(1.22*r,0,CHALK),(1.17*r,.46,c),(.31*r,r*1.9,c),(.12,r*2.4,GILT)],12)
    k.oval(x,y,z+h+r*2.46,.23*r,.23*r,.23*r,GILT)


def vaulted(k,x,y,z,w,d,rise,c=GLASS):
    """Barrel glazing with seams perpendicular to the longitudinal ribs."""
    def p(j,v):
        a=pi*j/12
        return (x+w*.5*cos(a),y+v*d,z+rise*sin(a))
    for j in range(12):
        pane(k,[p(j,-.5),p(j,.5),p(j+1,.5),p(j+1,-.5)],c)
        for v in (-.5,.5):
            k.face([p(j,v),p(j+1,v),(x,y+v*d,z)],BLUE,'canvas')
        for v in (-.5,-.25,0,.25,.5):
            k.beam(p(j,v),p(j+1,v),.115,CHALK,n=4)
        k.beam(p(j,-.5),p(j,.5),.068,LEAD,n=4)
        if j%2==0:k.beam(p(j,-.51),(x,y-d*.51,z),.092,BRASS,n=4)


def parterre(k,x,y,z,w,d):
    k.block(x,y,z,w,d,.37,CHALK)
    k.block(x,y,z+.36,w-.43,d-.46,.15,AZURE,tex='canvas')
    for s in (-1,1):
        k.block(x+s*(w/2+.91),y,z,1.23,d,.97,'6a9235')
        for j in (-.4,0,.4):k.cypress(x+s*(w/2+1.04),y+d*j,z+.63,3.93)


def forecourt(k,w=14):
    for s in (-1,1):
        grove(k,w*s,-4,.36,5.5)
        for j in range(3):
            x,y=s*(4.3+j*3.41),-11.2+j*.44
            k.drum(x,y,.34,.65,.59,STONE)
            k.drum(x,y,.93,.22,2.45,LEAD,.14,6)
            with k.local(light=1.52):k.oval(x,y,3.62,.48,.48,.71,'ffd176')
            k.drum(x,y,4.2,.56,.45,BRASS,.09,8)


def crown(k,x,y,z,r,color,twist=0):
    """Onion silhouette with inlaid, spiralling gores."""
    rings=[(.62,0),(.93,.24),(1,.61),(.92,.92),(.61,1.21),(.26,1.48),(.05,1.85)]
    def point(i,j):
        f,t=rings[j]
        a=i*tau/32+t*twist
        return (x+r*f*cos(a),y+r*f*sin(a),z+t*r)
    for i in range(32):
        for j in range(len(rings)-1):
            tone=tint(color,.81+.05*j) if not twist or i%4 else CHALK
            k.face([point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],tone,'canvas')
            if i%4==0:k.beam(point(i,j),point(i,j+1),.032*r,BRASS,n=4)
    k.drum(x,y,z+1.78*r,.095*r,.61*r,GILT,.022*r,n=8)
    k.oval(x,y,z+1.96*r,.15*r,.15*r,.14*r,GILT)
