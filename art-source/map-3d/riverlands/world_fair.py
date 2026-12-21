"""Civil engineering, sculpture and the silhouette of the modern city."""
from math import cos, pi, sin, tau

from atelier import BONE, BRASS, BRICK, GLASS, INK, MARBLE, SLATE, STONE, TILE, WINE, tint
from copper import liberty
from masonry import BLUE, CHALK, GILT, LEAD, MILK, elevation
from monuments import domain, stair
from old_world import church, courts, port
from palaces import royal, temples
from research import gateway, tokamak
from sculpture import corcovado, helios, rushmore
from skyline import grove
from towns import chimney, winch
from wildlands import peak


def suspension(k,brooklyn):
    steel='df4828' if not brooklyn else '8d795e'
    # A shallow river inset when the legal site is inland, open channel at sea.
    k.drum(0,0,-1,18,.98,'389599',n=32,squash=.48)
    for x in [-10,10]:
        k.block(x,0,-2,4,11,4.1,STONE)
        if brooklyn:
            k.block(x,0,1.86,3,10,5.74,steel)
            with k.local(x,0,7,pi/2):
                for j in (-1,1):k.arch(2.36*j,0,0,4.83,11.8,2.71,STONE)
            k.block(x,0,19.3,3.3,10,1.52,MARBLE)
        else:
            for j in [-1,1]:
                k.block(x,3.49*j,1.83,2,1.87,20,steel,(1.34,1.23))
                for i in (-1,1):k.block(x+.49*i,4.24*j,2,.18,.23,19.5,'f96636')
                with k.local(light=1.75):k.drum(x,3.49*j,21.78,.39,.56,WINE)
            for z in [5,10,14,17.72,20.87]:
                k.block(x,0,z,1.29,7.23,.73,steel)
                for s in (-1,1):
                    k.beam((x,3.45*s,z-1.37),(x,1.43*s,z+.37),.35,steel,n=4)
    k.block(0,0,5.6,42,6.4,1.23,steel)
    k.block(0,0,6.83,42,6,.24,SLATE)
    for x in range(-20,21,2):k.block(x,0,7.07,1,.12,.05,CHALK)
    for s in [-1,1]:
        def cable(x):
            u=abs(x)
            return (x,s*3.37,(11.81+9.11*(u/10)**2 if u<=10 else 7.5+13.42*((21-u)/11)**1.62))
        for i in range(-42,42):
            x=i*.5
            k.beam(cable(x),cable(x+.5),.17,steel if not brooklyn else LEAD,n=5)
            if i%2==0:
                k.beam(cable(x),(x,3.19*s,6.82),.079,steel if not brooklyn else LEAD,n=4)
                k.beam((x,3.18*s,6.82),(x+1,3.18*s,5.7),.094,steel,n=4)
            if brooklyn and i%5==0:k.beam((x,3.1*s,7),(10 if x>=0 else -10,s*3.38,19.4),.077,LEAD,n=4)


def hydraulic(k,n):
    canal=n==219
    arch=n==223
    k.bank(18,14,'b48a61' if arch else '83984d',False)
    k.block(0,0,.15,30,22,.32,'348997')
    if canal:
        for side in [-1,1]:
            k.block(side*10,0,.31,8,23,3.1,'819c48')
            for j in range(3):
                y=-9+8*j
                k.block(side*5,y,.34,1.2,8,2.61+j,STONE)
                k.block(side*2.47,y-2.5,.47,4.91,.88,1.9+j,LEAD)
                k.block(side*2.47,y,.44,4.77,5.12,.76+j,'49b8bc')
                k.house(side*7.71,y+1.32,3,3,3,TILE,CHALK,3.3)
            for i in range(6):grove(k,side*(10+i%2*2),i*3.2-7,3.39,4)
        return
    for s in [-1,1]:
        peak(k,s*13,3,7,15 if arch else 7,'9c5435' if arch else '618258','table',1.9,1,15)
    def p(i,t,z):
        x=i*1.6
        return (x,t+(x*x*.029-3.4 if arch else 0),z)
    height=12 if arch else 9
    for i in range(-9,9):
        a,b=p(i,1,height),p(i+1,1,height)
        u,v=p(i,-3,.47),p(i+1,-3,.47)
        k.face([u,v,b,a],STONE if i%2 else MARBLE,'paving')
        k.face([a,b,p(i+1,4,height),p(i,4,height)],CHALK)
        k.face([p(i,4,.4),p(i+1,4,.4),p(i+1,4,height),p(i,4,height)],STONE)
        k.beam(u,a,.36,'dac6ac',n=5)
        k.beam(a,b,.26,BRASS)
        if not arch and abs(i)<6:
            with k.local(motion=9):
                k.face([p(i,-3.36,.66),p(i+1,-3.36,.66),p(i+1,-.46,6.72),p(i,-.46,6.72)],'9cddeb')
            with k.local(motion=8):k.oval(i*1.6,-4,.66,1.3,2,.56,'e7fffc')
    if arch:
        for s in [-1,1]:
            for j in range(2):
                x,y=5.84*s,3.1+j*5
                k.drum(x,y,.42,1.16,14.68,STONE,1.49)
                k.drum(x,y,15.07,1.87,.72,MARBLE)
                k.drum(x,y,15.8,1.31,1.26,GLASS)
                k.drum(x,y,17,1.91,.51,LEAD)
            elevation(k,7*s,-8,.41,8,4,4.73,STONE,None,1,5)
    else:
        for s in [-1,1]:
            for j in range(5):k.block(11*s,-7+j*4,.4,3,3.92,j+1.12,GLASS)
            with k.local(6*s,2,height,s=.42):winch(k,0,0,0)


def liberty_island(k):
    # Eleven points of Fort Wood, with a continuous battered seawall.
    def point(i,z,scale):
        a=i*tau/22-pi/2
        r=(10.08 if i%2 else 13.34)*scale
        return (cos(a)*r,sin(a)*r,z)
    for i in range(22):
        for z,r,h,s,c in [(-4,1.03,.24,1,'746758'),(.24,1,1.17,.98,'a98c73'),
                           (1.17,.98,1.39,.99,'e2d5ba'),(1.39,.99,1.39,.89,'f2e4c9')]:
            k.face([point(i,z,r),point(i+1,z,r),point(i+1,h,s),point(i,h,s)],c,'paving')
        k.face([point(i,1.32,.903),point(i+1,1.32,.903),(0,0,1.32)],'899c53','grass')
        k.beam(point(i,1.41,.93),point(i+1,1.41,.93),.11,'e8ddc0',n=5)
        if not i%2:
            x,y,_=point(i,0,.72)
            k.bush(x,y,1.26,.68)


def statue(k,n):
    if n==211:
        liberty_island(k)
        liberty(k)
        return
    if n==212:
        with k.local(angle=.29):
            corcovado(k)
        return
    # A marble bathron on a rocky mole, not a second torch-bearing figure.
    k.drum(0,0,-4,9.74,4.91,'93755a',8.79,23)
    for j in range(39):
        a=j*2.4
        r=k.rng.uniform(8.72,10.62)
        k.stone((r*sin(a),r*cos(a),-.38),k.rng.uniform(.97,2.17),
                ['96785f','8b7764','ae9678','6e6c61'][j%4],.61)
    for j in range(4):
        k.drum(0,0,.57+j*.389,8.87-.66*j,.411,MARBLE if j%2 else STONE,n=44)
    k.turn((0,0,2.08),[(6.33,0,CHALK),(6.26,.323,MARBLE),(5.998,.485,STONE),
           (5.408,.71,CHALK),(5.283,1.069,STONE),(4.969,5.075,'ddbb8f'),
           (5.273,5.341,MARBLE),(5.31,5.974,'756349'),(5.626,6.067,CHALK),
           (5.902,6.316,STONE),(5.922,6.694,MARBLE),(5.412,6.868,CHALK)],48,'paving')
    for j in range(32):
        with k.local(angle=j*tau/32):
            k.block(0,-5.311,7.51,.431,.123,.482,'e1b879')
            k.block(0,-5.39,7.633,.168,.069,.264,'8b694a')
            if j%2==0:
                k.beam((0,-5.287,3.112),(0,-4.98,7.148),.023,'9c7f60',n=5)
    for j in range(1,4):k.ring(0,0,3.14+j,5.328-j*.082,.09,.022,'af9274',n=48)
    with k.local(angle=.33):
        k.block(0,-5.193,3.606,3.11,.351,3.032,'976c43')
        k.block(0,-5.395,3.754,2.839,.062,2.756,'486458')
        with k.local(finish='gilt'):
            for j in range(16):
                a=j*tau/16
                k.beam((.46*sin(a),-5.47,5.14+.46*cos(a)),
                       (1.222*sin(a),-5.47,5.14+1.222*cos(a)),.102,BRASS,.012)
            k.oval(0,-5.457,5.14,.574,.182,.574,BRASS,18)
    with k.local(0,0,8.943,angle=.366,s=1.106,finish='alloy'):
        helios(k)


def carved(k,n):
    if n==206:
        k.bank(18,15,'8ca043',False)
        peak(k,3,8,10,22,'60794a','spire',1.5,1,20)
        peak(k,-9,7,8,14,'798650','table',1.54,1,16)
        for j in range(9):
            w=29-j*1.31
            y=j*1.94-9
            with k.local(2*sin(j*.47),y,0,.12):
                k.block(0,0,-.31,w,3,1.57+j*1.41,'8a8068')
                k.block(0,0,1.26+j*1.41,w,2.99,.26,'95b449',tex='grass')
                if j in (2,5,8):
                    for x in [-4.7,1,6]:
                        k.block(x,0,1.56+j*1.41,4,2.87,3.11,STONE)
                        k.block(x,-1.49,1.53+j*1.41,1,.19,2.2,INK)
                        k.roof(x,0,4.67+j*1.41,4.44,3,1.62,'807456')
        stair(k,-9,-11,.42,2.27,16,10.6,22)
    else:
        with k.local(angle=.41):
            rushmore(k)


def exhibition(k,n):
    if n==230:
        k.bank(19,14,'bfcdd0',False)
        for i in range(5):peak(k,-11+5.5*i,6,8.27,13+3.7*sin(i*4),'91a2b2','dome',.21,1,18)
        k.block(0,-3,.4,8,16,9.34,'aeb8bd',(7,14))
        k.block(0,-10.4,.38,6.01,2.32,8.67,BLUE)
        k.block(0,-11.76,.41,3,.63,4.11,INK)
        for i in range(52):
            with k.local(light=1.15):
                k.block(k.rng.uniform(-2.72,2.72),-11.64,k.rng.uniform(5,8.61),.31,.19,.29,
                        ['47dfde','7387fe','91ecff'][i%3])
        stair(k,0,-15,.09,4.91,5,1,4,SLATE)
    elif n==228:
        k.bank(18,15,'618339',False)
        for j in range(15):
            a=j*tau/15
            peak(k,14.6*cos(a),13.7*sin(a),4.76,7.49+sin(a)*2,'7f9953','dome',2,.2,8)
        def point(i,j):
            a=i*tau/48
            r=j*1.69
            return (r*cos(a),r*sin(a),1.7+.036*r*r)
        for i in range(48):
            for j in range(8):
                k.face([point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j)],['b9cede','94b7c9','e2e8e8'][(i+j)%3],'canvas')
                if i%4==0:k.beam(point(i,j),point(i,j+1),.093,SLATE,n=4)
                if j%2:k.beam(point(i,j),point(i+1,j),.08,MILK,n=4)
            if i%8==0:
                x,y,_=point(i,9)
                k.drum(x,y,0,.73,16,MARBLE,.38,6)
                k.beam((x,y,16),(0,0,11),.12,LEAD)
        k.drum(0,0,10,1.17,2,CHALK)
    elif n==218:
        domain(k)
        k.block(0,0,.45,8,23,.18,LEAD)
        for s in (-1,1):
            for j in range(4):
                x,y,h=s*(8.73+j%2),6.42*j-9.42,8+j*3.79+2.4*s
                elevation(k,x,y,.53,8,5.7,h,BRICK if j%2 else SLATE,None,j+2,3,False)
                c=['ee6a45','45b9b4','d74858','f2972a'][j]
                k.block(x,y-3,.62,7,.62,h*.67,c)
                with k.local(light=1.14):
                    for i in range(6):
                        k.block(x,y-3.42,1.26+i*.68,5.4-1.2*sin(i),.23,.21,BONE)
                    k.block(x-s*4,y-3.33,3,.78,.84,h*.81,c)
                    k.block(x,y-4,4.71,8.1,2.8,.57,GILT)
            for j in range(7):k.block(s*2,-10+3*j,.69,1.6,.17,.08,CHALK)
    elif n==225:gateway(k)
    elif n==231:tokamak(k)
    elif n==210:
        domain(k)
        for i in range(4):
            x=i*5-10
            elevation(k,x,3,.5,5,12,6.31,BRICK,SLATE,2,2,False)
            chimney(k,x,8,14+i*3.15)
        for y in [-6,-9]:
            for s in (-1,1):k.block(0,y+.61*s,.56,27,.2,.16,INK)
        for x in (-11,8):
            with k.local(x,-5,.61,s=.86):winch(k,0,0,0)
    else:raise KeyError(n)


def world_fair(k,n):
    if n in (168,187,196,200,215):royal(k,n)
    elif n in (167,173,175,176,177,181,182,183,185,192,193,195,204):temples(k,n)
    elif n in (188,194,199,202,205,222):church(k,n)
    elif n in (170,189,197,207,208,227):courts(k,n)
    elif n in (178,198,201):port(k,n)
    elif n in (179,211,212):statue(k,n)
    elif n in (206,217):carved(k,n)
    elif n in (216,220):suspension(k,n==216)
    elif n in (219,223,229):hydraulic(k,n)
    else:exhibition(k,n)
