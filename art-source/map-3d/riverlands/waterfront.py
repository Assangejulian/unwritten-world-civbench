"""Four cumulative seafront park silhouettes in the riverlands atlas."""
from math import sin, cos, pi, tau

PARKS = {
    285: ('waterpark', '水上乐园'),
    286: ('ferriswheel', '摩天轮'),
    287: ('aquarium', '水族馆'),
    288: ('aquaticscenter', '水上运动中心')
}
IVORY, TILE, TEAL, GOLD, GLASS = 'fff1ce', 'e64930', '158e94', 'ffbd38', '227994'


def deck(k, x, y, w, d):
    k.block(x,y,.01,w,d,.7,'745432')
    k.block(x,y,.68,w+.28,d+.28,.32,'dfb078')
    for i in range(1,int(d)):
        k.block(x,y-d/2+i,1,w,.052,.018,'ac7b52')
    for j in (-1,1):
        for end in (-1,1):
            k.drum(x+j*(w/2-.29),y+end*(d/2-.25),-.05,.38,1.55,'855531',n=7)
            k.drum(x+j*(w/2-.29),y+end*(d/2-.25),1.32,.39,.22,IVORY,n=7)


def pool(k,x,y,w,d):
    k.block(x,y,1.02,w,d,.48,IVORY)
    k.block(x,y,1.5,w-.76,d-.76,.08,'2cd5db')
    for i in range(13):
        u=x+k.rng.uniform(-.37,.37)*w
        v=y+k.rng.uniform(-.37,.37)*d
        k.oval(u,v,1.6,.34,.085,.035,'a8faf2',5)


def parasol(k,x,y,color):
    k.drum(x,y,1,.11,2.86,'975632',n=5)
    for i in range(10):
        a,b=i*tau/10,(i+1)*tau/10
        def p(t):
            return x+1.62*cos(t),y+1.62*sin(t),3.23
        k.face([p(a),p(b),(x,y,4)],IVORY if i%2 else color,'canvas')
    k.drum(x,y,3.95,.12,.23,GOLD,n=6)


def slides(k):
    pool(k,-1,-4,11.9,8.2)
    # Dual flumes with flared exits over the splash pool.
    for i,x in enumerate((-4,-.48)):
        h=9.1-i*1.7
        k.block(x,1.1,1.05,2.5,2.4,h-1,TEAL if i else TILE)
        k.block(x,1.1,h,2.9,2.9,.41,IVORY)
        k.roof(x,1.1,h+2.2,3.35,3.1,1.32,TILE if i else GOLD)
        for side in (-1,1):
            k.beam((x+side,1,h),(x+side,1,h+2.35),.14,IVORY)
        for j in range(11):
            def row(t,s):
                return (x+1.8*t*t+s, .3-6.8*t, h-.05-(h-2)*(t*t*(3-2*t)))
            a,b=j/11,(j+1)/11
            k.face([row(a,-1),row(b,-1),row(b,1),row(a,1)],'ffd639' if i else 'ec4e33')
            for side in (-1,1):
                k.beam(row(a,side),row(b,side),.17,IVORY,n=5)
    for x,y in [(3,-4),(-5,-6),(1,-7)]:
        k.ring(x,y,1.58,.69,.28,.22,TILE,n=12)


def wheel(k):
    # Motion tags use the renderer's common fairground hub and gondola radius.
    y=6
    for sign in (-1,1):
        for dy in (-1.16,1.16):
            k.beam((sign*3.96,y+dy,1),(0,y+dy*.7,9.26),.35,TEAL,n=6)
    for j in range(12):
        a,b=j*tau/12,(j+1)*tau/12
        x,z=7.66*cos(a),9.26+7.66*sin(a)
        with k.local(motion=14):
            k.beam((0,y,9.26),(x,y,z),.13,IVORY,n=4)
            for dy in (-.43,.43):
                k.beam((x,y+dy,z),(7.66*cos(b),y+dy,9.26+7.66*sin(b)),.24,TILE,n=6)
            with k.local(light=1.25):
                k.oval(x,y-.42,z,.29,.25,.29,IVORY)
        with k.local(motion=30+j):
            k.beam((x,y,z),(x,y,z-.82),.115,'473f3a',n=5)
            k.drum(x,y,z-.96,.73,.75,[GOLD,TEAL,TILE][j%3],.94,8)
            k.drum(x,y,z-.27,.91,.18,IVORY,n=8)
    k.beam((0,y-1.33,9.26),(0,y+1.24,9.26),1.16,GOLD,n=16)


def aquarium(k):
    x,y=9,.5
    deck(k,x,y,9.7,13.2)
    k.drum(x,y,1.01,4.62,1,IVORY,n=20)
    k.drum(x,y,2,4.35,4.25,GLASS,n=24)
    for j in range(16):
        a=j*tau/16
        k.drum(x+4.32*cos(a),y+4.32*sin(a),2,.14,4.52,IVORY,n=5)
    k.drum(x,y,6.24,4.63,.48,GOLD,n=24)
    k.dome(x,y,6.6,4.43,'26c6cd')
    k.oval(x,y-4.3,5.25,1.6,.49,.69,IVORY)
    k.face([(x+1.1,y-4.47,5.25),(x+2.4,y-4.47,4.3),(x+2.4,y-4.47,6.13)],GOLD)


def stadium(k):
    deck(k,-11,-.52,9.8,16.7)
    pool(k,-10.5,-.7,6.45,14.36)
    for x in [-11.86,-10.5,-9.14]:
        for j in range(14):
            k.block(x,-6.8+j*.94,1.59,.18,.84,.11,TILE if j<3 or j>=11 else IVORY)
    for j in range(4):
        k.block(-13.95-j*.56,-.8,1.07,.59,13.9,1.4+j*.72,TEAL if j%2 else IVORY)
    for y in [-7.65,-1.44,6]:
        k.beam((-15.25,y,1),(-15.25,y,7.5),.21,IVORY,n=6)
        k.beam((-15.25,y,7.35),(-12.7,y,6),.17,IVORY,n=5)
    for j in range(7):
        y=-7.7+j*2
        k.face([(-16.5,y,7.75),(-12.7,y,6),(-12.7,y+2,6),(-16.5,y+2,7.75)],IVORY if j%2 else '6edbdb','canvas')


def waterfront(k,number):
    deck(k,0,0,16.5,17.4)
    slides(k)
    for x,y,color in [(5,-7,TILE),(-7,-4,TEAL),(3.3,1,TILE),(7,6,GOLD)]:
        if number>=287 and x>4 and y>0:
            continue
        parasol(k,x,y,color)
    if number>=286:
        wheel(k)
    else:
        k.house(0,5.75,9,3.8,3.3,TEAL,IVORY,1)
        k.flag(-5,5.85,1,7,TILE)
    if number>=287:
        aquarium(k)
    if number>=288:
        stadium(k)
    for x in (-5.8,5.8):
        k.bush(x,-7.92,1,.72)
