"""Field, forest and mineral studies. All animals are scenery, not units."""
from math import cos, pi, sin, tau

from atelier import (BEAM, BONE, BRASS, BRICK, GLASS, INK, JADE, LEAF, MARBLE, OAK,
                     PINE, SLATE, STONE, TILE, WHEAT, WINE, tint)
from harbour import port
from living import animal, herd, orchard
from outcrops import crag, mineral


def field(k,x,y,w,d,angle,c):
    """Overlapping tufts with individually tapered, wind-tagged ears."""
    with k.local(x,y,.12,angle):
        rows=round(w/2.91)
        rng=k.rng
        for j in range(rows):
            u=w*((j+.5)/rows-.5)
            length=d*rng.uniform(.89,1.02)
            n=round(length*.93)
            with k.local(motion=1):
                for i in range(n+1):
                    v=length*(i/n-.5)
                    dx=.19*sin(v*.52+j*.63)+rng.uniform(-.082,.082)
                    # Stems fan out from a shared root. No solid ridge reaches
                    # the top: there should be daylight between the ears.
                    h=rng.uniform(2.33,3.15)*(.78 if i in (0,n) else 1)
                    for m in range(6):
                        a=m*2.4+i*.77
                        s=u+dx+.56*cos(a)
                        b=v+.44*sin(a)
                        z=h*rng.uniform(.7,1.13)
                        p=s+.54*cos(a)+.18
                        q=b+.39*sin(a)
                        shade=tint(c,rng.uniform(.94,1.17))
                        k.faces.append((k.point((s-.25,b-.26,-.1),'8e7332',0,0,'reed'),
                                        k.point((s+.31,b+.12,.1),'ae852c',.055,0,'reed'),
                                        k.point((p+.17,q,z-.23),shade,.05,.93,'reed'),
                                        k.point((p-.18,q-.12,z-.24),shade,.01,.92,'reed')))
                        if m%2:
                            k.face([(s-.11,b,.12),(p+.62*cos(a),q+.57*sin(a),z*.86),(p+.18,q-.27,z*.37)],
                                   'dabe54' if m%3 else 'ab9a41','reed',.02)
                        bottom=k.point((p,q,z-.75),shade,.02,.1,'reed')
                        tip=k.point((p+.24,q+.19,z+.48),'ffe386',.04,1,'reed')
                        edge=k.point((p-.17,q-.21,z-.08),shade,0,.49,'reed')
                        ridge=k.point((p+.25,q-.17,z),tint(shade,1.18),.05,.54,'reed')
                        end=k.point((p+.21,q+.18,z-.09),shade,.08,.55,'reed')
                        k.faces.extend([(bottom,ridge,tip,edge),(bottom,end,tip,ridge)])


def pile(k,x,y,z=0):
    for j in range(3):
        for i in range(4-j):
            u=x+1.32*i+j*.65
            k.beam((u,y,z+j*1.11+.71),(u+.18,y+5,z+j*1.11+.71),.68,BEAM,n=7)
            k.beam((u,y-.1,z+j*1.11+.71),(u,y+.13,z+j*1.11+.71),.54,'e3b271',n=7)


def winch(k,x,y,z):
    for dx in [-2,2]:
        k.beam((x+dx,y,z),(x,y,z+11),.56,OAK,n=5)
    k.beam((x-2,y,z+9),(x+7,y,z+12),.57,BEAM,n=5)
    k.beam((x,y,z+5),(x+6,y,z+11.7),.33,OAK,n=4)
    k.beam((x+6,y,z+11.76),(x+6,y,z+6.04),.11,INK,n=4)
    k.block(x+6,y,z+4.3,2.15,2.4,2,OAK,(3.3,2.87),'wood')
    k.block(x+6,y,z+5.88,3.27,2.92,.32,BEAM)
    k.beam((x+6,y-.54,z+11.71),(x+6,y+.54,z+11.71),.74,BRASS,n=8)
    for side in [-1,1]:
        k.beam((x+6+side*1.52,y,z+6.26),(x+6,y,z+8.56),.11,INK,n=4)


def works(k,key):
    if key=='mine':
        # Two flanking faults leave a real recess behind the timber entrance.
        for profile in [(-2,5,8,7,18,-.41,.12),(5,5,7.5,6,15,.24,.21),
                        (-9,3,7,6,11,-.36,-.11),(11,0,5.7,5,9.7,.47,-.24),
                        (-7,-2,4.7,5.1,11.8,-.1,.18),(6,-1,4,5,12.6,.24,-.21)]:
            crag(k,'stone',*profile)
        for x,y,z,r,h in [(-1,3,11,5,1.27),(4,4,10,5,1.33),(8,3,8,4,1.28),(-4,1,9,4,1.37),
                          (-1,-2,9.6,5,1),(-5,-3,9,3,1),(4,-3,9,4,.9),(0,-5,9,3.7,.82)]:
            k.stone((x,y,z),r,'b19e87',h,8)
            k.bush(x+r*.48,y+.13,z+r*h*.66,r*.31)
        k.block(0,-4.4,0,8.3,1.23,7.86,'151319',(6.91,2.39))
        for a in [-1,1]:
            k.block(a*4.21,-5.61,.1,1.82,3.6,7.72,'544033',(1.7,3.91),'wood')
            k.beam((a*3.23,-5.14,0),(a*2.92,-5.14,7.53),.45,BEAM,n=6)
            k.beam((a*3.82,-7.79,0),(a*3.35,-7.79,8.41),.63,OAK,n=6)
            k.beam((a*3.52,-8.14,5),(a*1.37,-8.11,7.52),.36,'d8a463',n=5)
            k.block(a*1.43,-8.34,.44,.39,12,.38,SLATE)
            for j in range(4):
                k.block(a*(3.78-.1*j),-7.79,1.14+j*1.87,1.38,1.41,.24,'55433a')
            for j in range(5):
                k.stone((a*(5.8+j*1.76),-5.7+j*.53,1.14),2.76-j*.14,'897057',1.54-j*.24)
        k.block(0,-7.96,7.54,9.48,1.4,1.39,'d69a4f',tex='wood')
        for j in range(9):
            k.block(j*1.14-4.56,-5.94,8.74,1.08,4.8,.36,tint(OAK,.84+.14*(j%3)),tex='wood')
            k.stone((j*1.18-4.69,-6,9.25),k.rng.uniform(.99,1.85),'aa9a87',1.34)
        for j in range(8):
            v=-8.9+j*.68
            k.beam((7.71,v,.51+j*1.12),(10.24,v,.51+j*1.12),.14,'e0aa5f',n=4)
        for x in [7.89,10.04]:
            k.beam((x,-9,0),(x,-3.1,9.74),.19,OAK,n=5)
        k.beam((-4.62,-8.86,8.38),(-4.62,-8.86,6.17),.11,INK,n=4)
        k.turn((-4.62,-8.86,4.69),[(.38,0,BEAM),(.61,.27,BRASS),(.58,1.35,'fff092'),(.38,1.64,BEAM)],6)
        k.fence([(-5,-10),(-8,-11),(-12,-9)],1.72)
        for j in range(8):
            k.stone((-7+2.48*cos(j),-8+1.11*sin(j),.32),1.36,'69616a',1.13,5)
        for j in range(7):
            k.block(0,-14+j*1.49,.16,4.83,.63,.34,BEAM)
        with k.local(0,-10,1,motion=2):
            k.block(0,0,.33,3.48,3,2.36,'ae6137',(4.56,3.48),'wood')
            k.block(0,0,2.46,4.86,3.6,.44,'54433d')
            k.block(0,0,1.29,4.09,3.42,.22,'5b402c')
            for a in [-1,1]:
                k.beam((a*1.43,-1.63,.56),(a*1.88,-1.87,2.68),.14,'e5a351',n=4)
                for b in [-1,1]:
                    k.oval(a*1.66,b*1.07,.46,.43,.63,.59,INK,6)
                    k.stone((a*.72,b*.61,2.75),1.13,'81777b')
            k.stone((.27,.18,3.37),1.29,'aaa19a')
        k.block(-12,2,7.82,7,6,.68,BEAM,tex='wood')
        with k.local(-12,2,8.47,angle=2.3,s=.87):
            winch(k,0,0,0)
        pile(k,11,-9)
        for x in [-3.35,3.35]:
            for j in range(4):
                y=-13.14+j*1.918
                k.beam((x,y,.21),(x,y,1.816),.161,OAK,n=6)
                k.beam((x,y,1.706),(x,y+1.918,1.706),.113,BEAM,n=6)
                if j%3==0:
                    k.block(x,y,1.76,.491,.491,.181,BRASS)
                    with k.local(light=1.27):k.oval(x,y,2.261,.244,.238,.438,'ffb356')
                    k.block(x,y,2.609,.546,.546,.147,INK)
        for i in range(43):
            x=k.rng.uniform(2.31,11)*(-1 if i%2 else 1)
            k.stone((x,k.rng.uniform(-12.8,-8),.12),k.rng.uniform(.17,.69),'bcaa88',.75,5)
    else:
        for j in range(3):
            for i in range(5-j):
                x=-12+i*6+j*3
                y=2+j*3-k.rng.random()
                h=3+j*3.5+k.rng.uniform(-.54,.34)
                with k.local(x,y,angle=k.rng.uniform(-.073,.09)):
                    k.block(0,0,0,5.92,8-j,h,'ccc0ac',(5.53,7.72-j),'rock')
                    k.block(0,0,h-.02,5.49,7.7-j,.42,'ffeece',(5.28,7.51-j),'rock')
                    for p in [-1,1]:
                        k.block(p*1.25,-3.92+.5*j,.04,2.38,.74,h-.33,'e7dac5',tex='rock')
        for i in range(41):
            x,y=k.rng.uniform(-15,15),k.rng.uniform(-8,-3)
            k.stone((x,y,.05),k.rng.uniform(.37,1.53),'e1d2bf',.77,5)
        for x in [-13,-10,-6]:
            k.cypress(x,9,0,11+2*cos(x))
        for j in range(5):
            k.block(-11+j*2.14,-6,0,2,3.5,k.rng.uniform(2,3.88),'ede1cb')
        winch(k,7,0,3.2)
        for i in range(2):
            k.beam((-2+i*2,-6,0),(-2+i*2,1,5),.16,OAK,n=5)
        for i in range(6):
            k.beam((-2.33,i-6,i*.71),(.33,i-6,i*.71),.14,BEAM,n=5)


def oilfield(k):
    steel='244461'
    blue='1484ab'
    orange='ff6726'
    rail='ffb518'
    white='f3fbff'
    # A raised service deck retains its footings on both land and water.
    for x in (-12,0,12):
        for y in (-8,8):
            k.drum(x,y,-4.5,1.14,5.18,steel,n=8)
            k.drum(x,y,-.32,1.23,.66,rail,n=8)
    k.block(0,0,.08,30,20.4,1.2,steel,tex='canvas')
    k.block(0,0,1.28,30.3,20.7,.38,'aab9c4',tex='canvas')
    for s in (-1,1):
        k.block(0,8.99*s,1.66,29,.22,.04,white)
        k.block(14.04*s,0,1.66,.22,18,.04,white)
        for j in range(4):
            with k.local(s*(11.2+j*.87),-10.22,.73):
                k.face([(-.47,0,-.51),(.02,0,-.51),(.48,0,.51),(-.01,0,.51)],rail)
        for j in range(6):
            y=j*3.84-9.6
            k.beam((s*14.72,y,1.65),(s*14.72,y,3.27),.11,steel,n=4)
        for z in (2.43,3.27):
            k.beam((s*14.72,-9.62,z),(s*14.72,9.62,z),.104,rail,n=5)
    for y in (-3.85,4.45):
        with k.local(9.48,y,1.66):
            k.turn((0,0,0),[(3.79,0,steel),(3.79,.47,steel),(3.54,.52,white),
                   (3.54,4.43,'d4e5ef'),(3.59,4.47,blue),(3.59,5.36,blue),(3.54,5.39,white),
                   (3.54,6.53,white),(3.64,6.55,steel),(3.64,6.78,white),(.83,7.46,'bbd3dc')],24,'canvas')
            k.drum(0,0,7.45,.78,.53,steel)
            k.ring(0,0,7.87,3.43,.14,.13,rail,n=20)
            for i in range(10):
                a=tau*i/10
                k.beam((3.37*cos(a),3.37*sin(a),6.79),(3.37*cos(a),3.37*sin(a),7.92),.072,rail,n=4)
            for x in (-.63,.63):
                k.beam((x,-3.64,.19),(x,-3.64,7.97),.092,steel,n=4)
            for j in range(11):
                k.beam((-.64,-3.68,.69+j*.68),(.64,-3.68,.69+j*.68),.073,rail,n=4)
    for i,c in enumerate([blue,orange,white]):
        y=-7.94+i*.89
        x=3.29+i*.91
        pts=[(-11.94,y,1.72),(-11.94,y,2.48),(x-.53,y,2.48),(x,y+.53,2.48),
             (x,4.46,2.48),(6.14,4.46,2.48)]
        for a,b in zip(pts,pts[1:]):
            k.beam(a,b,.25,c,n=8)
        for u in (-9,-4,1):
            k.beam((u,y,2.48),(u+.31,y,2.48),.31,steel,n=8)
    k.block(-5.28,1.24,1.68,17.3,6.57,.42,'718796',tex='canvas')
    # Walking beam and the arc of its horsehead share a single pivot.
    with k.local(-5,1,2.1):
        for s in (-1,1):
            k.block(0,2.3*s,0,13.45,.72,.71,steel)
            for x in (-3.41,3.41):
                k.beam((x,2.3*s,.51),(0,1.08*s,11.81),.62,blue,.39,5)
            k.beam((-1.99,1.76*s,5.31),(1.99,1.76*s,5.31),.28,steel,n=4)
            k.beam((-3.31,2.19*s,.61),(1.86,1.73*s,5.31),.18,white,n=4)
        k.beam((0,-1.67,11.9),(0,1.67,11.9),.78,steel,n=12)
        k.beam((0,-1.84,11.9),(0,-1.66,11.9),.49,rail,n=10)
        with k.local(motion=10):
            k.block(-.92,0,11.21,13.76,1.52,1.38,blue,tex='canvas')
            for z in (11.12,12.54):
                k.block(-.92,0,z,13.86,1.98,.21,steel,tex='canvas')
            for x in (-5,-3,2.61,4.36):
                k.block(x,0,11.29,.19,1.83,1.24,white)
            for i in range(10):
                def arc(j,r,side):
                    a=-.44+j*.077
                    return (-r*cos(a),1.19*side,11.9+r*sin(a))
                for s in (-1,1):
                    k.face([arc(i,6.48,s),arc(i,8.16,s),arc(i+1,8.16,s),arc(i+1,6.48,s)],orange,'canvas')
                for radius in (6.48,8.16):
                    k.face([arc(i,radius,-1),arc(i,radius,1),arc(i+1,radius,1),arc(i+1,radius,-1)],
                           'ff9532' if radius>8 else orange,'canvas')
            for j in (0,10):
                k.face([arc(j,6.48,-1),arc(j,8.16,-1),arc(j,8.16,1),arc(j,6.48,1)],orange)
            for s in (-1,1):
                k.beam((-7.36,1.2*s,11.88),(-7.36,1.34*s,11.88),.51,steel,n=10)
        with k.local(motion=11):
            k.beam((-8.14,0,1.04),(-8.14,0,11.84),.139,steel,n=6)
            k.drum(-8.14,0,5.21,.39,.59,rail)
        k.drum(-8.14,0,-.48,1.08,1.59,steel)
        k.drum(-8.14,0,1.11,.57,1.39,blue)
        k.drum(-8.14,0,2.5,.74,.28,orange)
        k.block(5.23,0,0,3.78,2.74,3.73,steel,tex='canvas')
        for s in (-1,1):
            k.beam((5.26,1.42*s,3.19),(5.26,1.92*s,3.19),2.06,orange,n=16)
            k.beam((5.26,1.93*s,3.19),(5.26,2.16*s,3.19),.73,steel,n=10)
            with k.local(motion=12):
                k.beam((5.26,1.22*s,3.19),(5.26,.93*s,11.86),.21,white,n=5)
    k.block(-7,6.58,1.66,9.2,3.66,3.36,white,tex='canvas')
    k.block(-7,6.58,5.02,9.61,4.04,.39,blue)
    with k.local(light=.61):
        for j in range(4):
            k.block(-10.17+2.07*j,4.68,2.87,1.77,.16,1.66,'50b5d7',tex='canvas')
    for x,y in [(-13.65,-8.61),(13.63,8.76)]:
        k.beam((x,y,1.61),(x,y,8.61),.16,steel,n=5)
        k.block(x,y,8.55,2.37,.83,1.28,steel)
        with k.local(light=2.04):
            k.block(x,y-.46,8.76,2.03,.18,.83,'ffde9b')


def farmstead(k,x,y,w):
    k.house(x,y,w,6,5,TILE,'efd9ae')
    for s in [-1,1]:
        k.beam((x+2.04*s,y-4.62,0),(x+2.04*s,y-4.62,3.73),.22,OAK,n=5)
    k.block(x,y-3.97,3.43,5.23,2.22,.42,BEAM,tex='wood')
    k.face([(x-2.43,y-5.13,2.69),(x+2.43,y-5.13,2.69),
            (x+2.43,y-5.13,3.91),(x-2.43,y-5.13,3.91)],JADE,'cloth')
    for j in range(3):
        k.block(x,y-6.24+j*.65,.06,2.71-j*.13,.67,.22+j*.19,STONE)
    k.turn((x+2.93,y-4.28,.12),[(.46,0,BEAM),(.87,.71,TILE),(.43,1.48,'da673a'),
           (.57,1.62,BRASS),(.34,1.64,INK)],8)


def wheel(k,x,y,z,r):
    """An open millwheel with two fellies, spokes and overshot buckets."""
    with k.local(x,y,z,s=r):
        k.beam((0,-.38,0),(0,.96,0),.17,BEAM,n=9)
        k.beam((0,-.41,0),(0,-.34,0),.11,BRASS,n=8)
        for side in [-1,1]:
            for j in range(16):
                a,b=j*tau/16,(j+1)*tau/16
                k.beam((cos(a),side*.31,sin(a)),(cos(b),side*.31,sin(b)),.071,BEAM,n=5)
                if j%2==0:
                    k.beam((0,side*.27,0),(cos(a),side*.31,sin(a)),.061,OAK,n=4)
                if side<0:
                    k.face([(s*cos(a),v,s*sin(a)) for s,v in [(.82,-.32),(1.08,-.32),(1.08,.32),(.82,.32)]],
                           tint('cd934d',1+.15*cos(j*4)),'wood')


def tent(k,x,y,angle,s):
    with k.local(x,y,.15,angle,s):
        for sign in [-1,1]:
            prev=None
            for j in range(7):
                t=j/6
                u=(t*5.41+.36)*sign
                h=(1-t)**1.34*7.84
                row=[k.point((u,v*4.18,h+(v*v-1)*.49),tint('f2dfb6',1-.19*t),t,v*.5+.5,'canvas')
                     for v in [-1,-.45,0,.45,1]]
                if prev:k.strip(prev,row)
                prev=row
            k.beam((0,-5*sign,0),(0,-4.32*sign,8.57),.18,OAK,n=5)
            for v in [-1,1]:
                k.beam((sign*3.5,v*3.91,2.67),(sign*7,v*4.72,.16),.072,OAK,n=4)
                k.beam((sign*7,v*4.72,0),(sign*7.2,v*4.72,.98),.166,BEAM,n=4)
            k.face([(sign*2.94,-4.19,0),(sign*5.67,-4.19,0),(0,-4.25,7.86)],'ddbf8b','canvas')
        k.face([(-5.8,4.16,0),(5.8,4.16,0),(0,4.16,8)],WHEAT,'canvas')
        k.face([(-3.5,-3.61,0),(3.5,-3.61,0),(0,-3.61,7.67)],'48362c')
        k.beam((0,-5,8),(0,5,8),.28,BEAM,n=6)


def improvement(k,key):
    if key not in ('fishery','well','farm'):
        k.bank(color='98a347' if key in ('pasture','horse-ranch','plantation','sericulture') else 'b39758')
    if key=='farm':
        # 24 is the turntable plinth. The live map grows its own rows
        # across the underlying relief, keeping the farm buildings and trees.
        with k.local(motion=24):k.bank(color='b39758')
        field(k,-7.6,-3.9,15,13.6,-.19,'ffce4a')
        field(k,7.5,-5.9,12.8,10,-.37,'ebac2e')
        field(k,-8.6,7.7,12.5,7.4,.26,'b6b53c')
        with k.local(6.4,7.5,angle=-.19):
            farmstead(k,0,0,10)
            # Wood shutters, stone flue and a rain barrel under the eaves.
            for f in [-1,1]:
                k.block(f*3.496,-3.064,1.992,1.272,.188,1.679,BEAM)
                k.block(f*3.496,-3.173,2.134,1.064,.066,1.214,GLASS)
                for x in [-.51,0,.51]:k.block(f*3.496+x,-3.228,2.176,.096,.111,1.367,BONE)
                k.block(f*3.496,-3.26,2.089,1.256,.108,.093,BONE)
                for x in [-.931,.931]:k.block(f*3.496+x,-3.068,1.99,.511,.103,1.634,JADE)
            k.block(2.684,.96,4.311,1.209,1.265,3.705,BRICK)
            k.block(2.684,.96,7.896,1.523,1.51,.352,STONE)
            k.block(2.684,.96,8.254,.816,.806,.042,INK)
            k.turn((-3.583,-4.412,.08),[(.62,0,OAK),(.731,.236,BEAM),(.796,.85,OAK),
                   (.696,1.466,BEAM),(.565,1.472,GLASS)],12)
            for j in range(5):k.block(-1.921+j*.959,-5.137,2.73,.469,.047,1.095,'e7cd90')
        for x,y,h in [(14.4,4,3.7),(12.8,1.8,2.64),(-.43,5,2.83)]:
            k.turn((x,y,0),[(1.95,.09,'bc853c'),(1.58,h*.47,WHEAT),(1.27,h*.54,'875330'),
                   (1.34,h*.66,'a46b34'),(1.52,h*.76,'ffdd65'),(.4,h*1.23,WHEAT)],10,'reed',.13)
        k.fence([(-16,-8),(-12,-11.1),(-7,-12),(-1,-12.45)])
        k.tree(-14,7,0,7.9)
        k.cypress(13,9,.1,10)
        k.bush(1.3,1,.16,1.7)
        for i in range(5):
            k.stone((.44,.56-i*2.34,.18),.83,'d1b476',.31)
        for i in range(24):
            u=-14.4+i*1.22
            k.grass(u,-10.57+sin(i*.4),-.23,k.rng.uniform(1.37,2.51))
        for j in range(9):
            k.grass(-15.22,-7+j*1.42,-.07,2.04)
    elif key in ('mine','quarry'):
        works(k,key)
    elif key in ('pasture','horse-ranch'):
        horse=key=='horse-ranch'
        k.fence([(4,-11.4),(8,-11.4),(12,-9.5),(15.6,-6.6),(16.1,-2),(16,3),(14,7),
                 (10,10.4),(5.6,11.7),(-.2,12.1),(-6.5,12),(-11.4,10.4),(-15,7),(-16,3),
                 (-15.8,-2.7),(-15,-6.7),(-12,-9.6),(-7.6,-11.5),(-2.3,-11.8)])
        if horse:
            k.ring(0,0,.08,14.94,3,.16,'c89a62',.74)
            k.house(-3,7,17,6,5,TILE)
            for x in [-9,-5,-1,3]:
                k.block(x,3.86,.14,3.28,.44,3.73,BEAM)
                for s in [-1,1]:
                    k.beam((x-1.53*s,3.6,.31),(x+1.53*s,3.6,3.62),.17,OAK,n=4)
        else:
            with k.local(-2.87,7.39,angle=-.15):
                k.house(0,0,12,7,5.6,'a6382c','e8af7a')
                for i in [-1,1]:
                    k.block(1.24*i,-3.81,.16,2.45,.33,4.34,BEAM,tex='wood')
                    k.beam((.08*i,-4,.22),(2.38*i,-4,4.44),.16,'e4be84',n=4)
                    k.beam((.08*i,-4,4.41),(2.38*i,-4,.24),.16,'e4be84',n=4)
                k.block(0,-3.86,4.54,6,.62,.33,'e8c17b')
                k.roof(0,-2.21,8.43,4.33,4.2,1.85,'a6382c',.32)
                k.block(0,-2.21,5.33,3.26,3.18,3.12,'e8af7a',tex='wood')
                k.opening(0,-3.85,6.29,1.33,1.56)
        for x,y in [(6.72,8.86),(8.52,6.44),(9.91,8.66)]:
            k.turn((x,y,.1),[(1.8,0,'b3762b'),(1.72,1.9,WHEAT),(1.73,2,'9b6332'),
                   (1.72,2.25,'c3914c'),(1.49,2.61,'e6af3c'),(.4,4.24,'ffdd75')],9,'reed',.08)
        for i in range(16):
            a=i*2.399
            k.grass(13*cos(a),10.5*sin(a),.06,k.rng.uniform(1.2,2.19))
        k.block(11,0,.15,2.6,5,1.32,BEAM,tex='wood')
        k.block(11,0,1.47,1.88,4.32,.07,JADE)
        for s in [-1,1]:
            k.block(11+s*1.15,0,1.32,.36,5,.41,OAK,tex='wood')
            k.block(11,s*2.32,1.32,2.46,.36,.41,OAK,tex='wood')
            k.block(11,s*1.67,.05,2.83,.33,1.47,SLATE)
        k.tree(-12,4,0,9.1)
        for x,y in [(-13,-4),(10,8),(12,-6),(-9,7)]:
            k.bush(x,y,.03,1.61)
        for j,(x,y,a,hide) in enumerate([(-8,-3,-.66,'ad562b'),(5,-5,3.56,'f1d4a6'),(5.2,2,-.43,'472e29')]):
            animal(k,x,y,a,'horse' if horse else 'cow',.72 if j==2 else .88,hide)
    elif key=='camp':
        for x,y,h in [(-11,9,13),(-15,4,9),(-9,10,16),(4,10,13),(12,6,11)]:
            k.cypress(x,y,0,h)
        tent(k,-6,2,.24,1)
        tent(k,5,5,-.49,.77)
        pile(k,-12,-9)
        for x in [5,12]:
            k.beam((x,-4,0),(x,-4,6),.31,OAK,n=5)
        k.beam((4,-4,5),(13,-4,5),.27,BEAM,n=5)
        for i in range(5):
            x=5.41+i*1.31
            k.face([(x,-4.1,1+sin(i)),(x+1.14,-4.1,1.44),(x+1.26,-4.1,5),(x,-4.1,5)],
                   [BRICK,STONE,BONE,TILE,BRASS][i],'cloth')
        for i in range(11):
            a=i*tau/11
            k.stone((2.6*cos(a),-6+2.6*sin(a),.01),.92,STONE,.95)
            k.beam((1.65*cos(a),-6+1.65*sin(a),0),(0,-6,2.4),.33,BEAM,n=4)
            k.drum(cos(a),-6+sin(a),.8,.72,1.74+1.61*cos(2*a)**2,BRASS if i%3 else TILE,.08,4)
    elif key in ('plantation','sericulture'):
        silk=key=='sericulture'
        for i in range(3):
            for j in range(3 if i==0 else 2):
                k.tree(-12+i*5.6,-5+j*6,.13,(5.45 if silk else 6.43)+.92*cos(i+j*3),
                       BONE if silk else 'ee4126')
        k.house(6,6,11,7.8,6,SLATE if silk else TILE,BONE if silk else 'eaaf64')
        for j in range(3):
            x,y=4.9+j*3.54,-5+1.65*sin(3.81*j)
            k.turn((x,y,.04),[(1.29,0,BEAM),(1.58,1.13,OAK),(1.64,1.49,WHEAT),
                             (1.39,1.64,OAK),(1.36,1.42,BEAM)],10,'wood',.03)
            for i in range(14):
                a=i*2.41
                k.drum(x+cos(a)*(.3+i*.069),y+sin(a)*(.3+i*.069),1.42,.44,.92-i*.031,
                       'f1e6cd' if silk else ['bd2825','f65827','e03926'][i%3],.22,5)
        k.fence([(-11,-10),(-6,-12),(-1,-12),(3,-11)])
    elif key=='fishery':
        port(k,key)
    elif key=='well':
        oilfield(k)
    elif key=='lumbermill':
        k.house(1,6,15,8,6,SLATE,OAK)
        with k.local(motion=23):wheel(k,-5,.43,5,4.99)
        for i in range(2):
            pile(k,-8+i*5.36,-10)
        k.block(11,0,0,5,14,.85,BEAM,tex='wood')
        for i in [-1,1]:
            for j in [-1,1]:
                k.beam((11+i*2.7,j*4,0),(11+i*2.7,j*4,5.7),.34,BEAM,n=5)
        k.roof(11,0,5.76,7,10,2.16,SLATE)
        for i in range(6):
            k.beam((9,i*2-5,1),(13,i*2-5,1),.49,OAK,n=6)
        k.cypress(-12,5,0,15)
        k.cypress(-15,1,0,10)


def resource(k,key):
    if key in ('cattle','horses','deer'):
        herd(k,key)
    elif key=='wheat':
        for i in range(57):
            a=2.4*i
            t=(i/57)**.6
            x,y=10*t*cos(a),7*t*sin(a)
            h=k.rng.uniform(7.7,10.71)-t*2.56
            k.grass(x,y,0,h*.74)
            with k.local(motion=1):
                u,v=x+cos(a)*2.24*t,y+sin(a)*1.81*t
                k.beam((x,y,-.34),(u,v,h),.116,WHEAT,n=3)
                k.turn((u,v,h),[(.36,-1.16,'d68923'),(.58,.28,WHEAT),(.06,1.86,BONE)],5,'reed')
                for j in range(8):
                    r=h-1.18+j*.29
                    dx,dy=.83*cos(j*2.4),.82*sin(j*2.4)
                    k.face([(u+.22*dy,v-.22*dx,r),(u+dx,v+dy,r+.96),(u-.22*dy,v+.22*dx,r+.29)],
                           'ffe082' if j%2 else 'efa331')
    elif key in ('silk','spices'):
        orchard(k,key)
    else:
        mineral(k,key)
