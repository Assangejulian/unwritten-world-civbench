"""Civic architecture, in the same Z-up units as the fields and the village."""
from math import cos, pi, sin, tau

import skyline
import woodland
from atelier import (BEAM, BONE, BRASS, BRICK, GLASS, INK, JADE, LEAF, MARBLE, OAK,
                     PINE, SLATE, STONE, TILE, WHEAT, WINE, tint)
from civic_halls import capitol, legations
from countryside import pile, wheel, winch
from harbour import port, wreck


def clock(k,x,y,z,r):
    k.beam((x,y,z),(x,y-.52,z),r*1.16,BRASS,n=16)
    k.beam((x,y-.52,z),(x,y-.68,z),r,BONE,n=16)
    for dx,dz in [(.48,.34),(-.17,.82)]:
        k.beam((x,y-.74,z),(x+dx*r,y-.74,z+dz*r),r*.1,INK,n=5)


def highrise(k,x,y,w,d,h,c=GLASS,frame=MARBLE,z=.32):
    k.block(x,y,z,w,d,h,c,(w*.92,d*.92),'canvas')
    n=max(2,round(h/2.45))
    for i in range(n+1):
        f=1.03-.08*i/n
        k.block(x,y,z+i*h/n,w*f,d*f,.29 if i<n else .68,frame)
        if i==n:break
        for side in range(4):
            depth,span=(d,w) if side%2==0 else (w,d)
            count=max(2,round(span/1.57))
            with k.local(x,y,z+i*h/n,side*pi/2):
                for j in range(count):
                    u=(j+.5)/count-.5
                    length=span*(f-.06)
                    a,b=length*(u-.39/count),length*(u+.39/count)
                    y0=-depth*(f-.024)*.5
                    glass=['42748b','5b96a1','36556a','649db5','295272'][(j*3+i*2+side)%5]
                    if (i*11+j*3+side)%17==0:glass='ecb469'
                    k.face([(a,y0,.35),(b,y0,.35),(b,y0+depth*.034/n,h/n-.19),
                            (a,y0+depth*.034/n,h/n-.19)],glass,'canvas')
    for u in [-.44,.44]:
        k.block(x+w*u,y-d*.48,z,.28,.57,h,frame)
    k.block(x,y,z+h+.62,w*.52,d*.62,1.12,STONE)
    k.drum(x+w*.32,y,z+h+.64,.65,1.29,SLATE,n=8)
    k.drum(x+w*.32,y,z+h+1.93,.49,.16,INK,n=8)
    if h>14:k.beam((x,y,z+h+1.2),(x,y,z+h+4.83),.127,BRASS,.069,5)


def chimney(k,x,y,h,color=BRICK):
    k.turn((x,y,0),[(2,0,SLATE),(1.95,3,BRICK),(1.51,3.22,color),
        (1.02,h*.8,color),(1,h*.81,BONE),(1,h*.86,BONE),(.98,h*.87,color),
        (.98,h-1,color),(1.23,h-.81,INK),(1.23,h,SLATE),(.72,h,INK),(.72,h-.73,INK)],12,'brick')
    for i in range(3):
        k.drum(x,y,h*(.28+.18*i),1.59-i*.15,.24,SLATE,n=12)
    if (k.number in (26,100,110,111,210) and x<0) or (k.number==110 and x==8):
        steam(k,x,y,h)


def steam(k,x,y,h):
    for i in range(3):
        with k.local(motion=18+i):
            r=.71+.31*i
            k.oval(x+.5*i,y,h+.74+1.54*i,r,r*.84,r*1.26,'e2e0cf',7,.2)


def stalls(k,x,y,c):
    for a in [-1,1]:
        for b in [-1,1]:
            k.beam((x+a*3,y+b*1.69,0),(x+a*3,y+b*1.69,4.53),.2,BEAM,n=4)
    k.block(x,y-1,.3,6,2,1.8,OAK,tex='wood')
    for j in range(6):
        u=x-2.85+j*1.14
        paint=c if j%2 else BONE
        for s in [-1,1]:
            prev=None
            for dy,h in [(0,6.17),(.79,5.33),(1.7,4.77),(2.62,4.59),(2.68,4.07)]:
                row=[(u+d,y+s*dy,h+.23*(j-2.5)**2/6) for d in [-.57,.57]]
                if prev:k.face([prev[0],prev[1],row[1],row[0]],paint,'canvas')
                prev=row
            with k.local(motion=22 if k.number in (24,81,96) else None):
                k.face([prev[0],prev[1],(u,y+s*2.68,3.73)],paint)
        for i in range(4):
            k.drum(u+.27*cos(i*2),y-1.29+.34*sin(i*2),2.09+.14*i,.36,.44,[LEAF,BRASS,WINE][j%3],.16,5)


def town(k,key):
    if key=='city-modern':
        return skyline.modern(k)
    if key=='city-information':
        return skyline.future(k)
    if key=='shipwreck':
        wreck(k)
        return
    if key=='archaeology':
        k.bank(15,11,'b28c58')
        k.block(0,0,.08,19,12,.3,'614635')
        for s in [-1,1]:
            k.block(0,5*s,.36,18,1.83,1.15,STONE)
            k.block(s*8,0,.38,2,8,1.15,STONE)
            for b in [-1,1]:
                k.beam((s*10,b*6,0),(s*10,b*6,3.5),.24,OAK,n=5)
            k.beam((s*10,6,3.1),(s*10,-6,3.1),.12,BONE,n=4)
        for j in range(3):
            with k.local(j*3.5-4.5,2.13*sin(j*4.2),.46,s=[1.4,.77,1][j]):
                k.turn((0,0,0),[(.68,0,BRICK),(1.34,1.34,TILE),(1.29,1.75,INK),
                       (1.19,2.02,BRASS),(.59,2.42,TILE),(.61,3.07,BONE),(.49,3.1,INK),(.44,2.81,INK)],12)
                for side in [-1,1]:
                    k.beam((.67*side,0,2.83),(1.56*side,0,2.61),.13,OAK,n=4)
                    k.beam((1.55*side,0,2.68),(side,0,1.24),.16,OAK,n=4)
        for j in range(33):
            k.stone((k.rng.uniform(-7,7),k.rng.uniform(-4,4),.48),k.rng.uniform(.28,.78),STONE,.46,4)
        for x in [-8,-2,4,10]:
            k.beam((x,7,0),(x,7,4.53),.19,OAK,n=5)
        k.face([(-8,7,4.72),(10,7,4.72),(9,10,3.67),(-8,10,3.67)],BONE,'canvas')
        return
    if key=='ruin':
        k.bank(18,14,'93934e')
        k.arch(-3,4,0,12,10,3)
        k.column(8,5,.15,9,1.22)
        k.drum(-11,-3,0,1.79,4.24,STONE)
        k.beam((6,-4,1.6),(13,-2,1.6),1.55,MARBLE,n=9)
        for j in range(16):
            k.stone((k.rng.uniform(-10,10),k.rng.uniform(-6,4),0),k.rng.uniform(.69,1.89),STONE)
        for j in range(9):
            k.oval(-8+sin(j),2.13,j*1.3,1.13,.92,.99,LEAF,5)
        k.block(-1,-7,0,7.2,4.6,1.67,SLATE)
        k.block(-1,-7,1.69,6.64,4.1,.28,BRASS)
        k.block(-1,-7,1.99,5.42,3.2,.16,JADE)
        return
    if key=='city-ancient':
        k.bank(19,16,'c89a5d')
        k.house(0,7,12,8,7,WHEAT)
        for x,y in [(-12,2),(-9,-6),(11,2),(10,-6)]:
            k.drum(x,y,0,3.62,4.6,'dda25c',3.22)
            k.turn((x,y,4.42),[(4.31,0,OAK),(4.36,.57,WHEAT),(3.1,1.83,'b37531'),
                      (3.32,1.94,WHEAT),(1.8,3.28,'c58632'),(2,3.39,'ffcc66'),
                      (.41,4.85,'f8b748')],16,'reed',.06)
            k.opening(x,y-3.53,.11,2.26,3.28,True)
            for j in range(10):
                a=j*tau/10
                k.beam((x+3.61*cos(a),y+3.61*sin(a),0),(x+3.27*cos(a),y+3.27*sin(a),4.46),.16,BEAM,n=4)
        k.ring(0,0,-.4,17.2,1,2.73,'bd7948',.84,21,1.86*pi,-.42*pi)
        k.ring(0,-3,.09,3.3,.74,1.81,STONE,n=14)
        k.drum(0,-3,.14,2.59,.75,JADE)
        for s in [-1,1]:
            k.beam((s*3,-3,0),(s*3,-3,6.2),.29,OAK,n=5)
            k.beam((s*1.15,-10,.1),(s*1.15,-4,.1),.13,'f7cb84',n=4)
        k.roof(0,-3,5.46,7.4,5,2.56,WHEAT)
        k.fence([(-12,-9.41),(-9,-11),(-6,-12.36),(-3,-13.51)],3)
        k.tree(8,8,0,8)
        k.flag(-7,7,0,14)
        return
    k.plaza()
    if key=='cityState':
        k.hall(1,6,14,7,7,JADE)
        k.dome(1,6,11.4,4.36)
        k.flag(-8,5,0,17,JADE)
        stalls(k,-9,-2,WINE)
        stalls(k,9,-2,BRASS)
        k.ring(0,0,0,16.8,1,2.24,STONE,.84,24,1.84*pi,-.41*pi)
    elif key=='city-classical':
        k.hall(0,5,14,8,7.77)
        k.steps(0,-4,.52,7,5,.27)
        for s in [-1,1]:
            for y in [-5,3]:
                k.house(s*11,y,6,5,4.5,TILE,MARBLE)
            for j in range(4):
                k.column(s*5.45,-3-j*2.1,.5,4,.39)
            k.block(s*5.45,-6,4.5,1.3,8.3,.72,MARBLE)
    elif key=='city-medieval':
        for x,y,h in [(-11,3,7),(-5,8,9),(3,9,7),(11,4,9),(-8,-4,6),(9,-4,6)]:
            k.house(x,y,6,6,h,SLATE if h==9 else TILE,MARBLE,.51,2)
        k.block(0,2,.5,6,6,15,STONE)
        k.block(0,2,14.5,7,7,2.3,MARBLE)
        k.block(0,2,16.8,7.6,7.6,7,SLATE,(.43,.43))
        for i in range(4):
            with k.local(0,2,angle=pi*i/2):
                k.opening(0,-3.04,1,3,5.72,True)
                for x in [-1.14,1.14]:
                    k.opening(x,-3.03,7.4,.95,2.27)
                k.block(0,-3.2,10,6.21,.61,.45,MARBLE)
                k.beam((-3.8,-3.8,16.84),(0,0,23.85),.14,BRASS,n=5)
        clock(k,0,-1,12,1.62)
        k.arch(0,-10,.6,8,5,2)
        for s in [-1,1]:
            k.block(s*4.34,-10,.4,2.16,2.66,6.36,STONE)
            k.roof(s*4.34,-10,6.67,2.84,3.34,2.14,TILE,.35)
        k.flag(0,2,23,3)
    elif key=='city-industrial':
        chimney(k,-9,7,19)
        chimney(k,-5,6,15)
        highrise(k,5,6,11,7,11,BRICK,STONE)
        for i in [-1,1]:
            for y in [-5,1]:
                k.house(i*10,y,7,5,7,SLATE,BRICK,.4,2)
        k.house(0,-4,10,9,6,JADE,MARBLE)
        clock(k,0,-8.71,5,1.5)
    else:
        raise ValueError(key)


def district(k,key):
    if key in ('harbor','lighthouse','shipyard','seaport','aqueduct','canal','roman_bath'):
        waterfront(k,key)
    elif key=='broadcast':
        skyline.broadcast(k)
    elif key=='govplaza':
        capitol(k)
    elif key=='diplomatic_quarter':
        legations(k)
    elif key=='spaceport':
        skyline.spaceport(k)
    elif key=='lab':
        skyline.laboratory(k)
    elif key in ('industrial','workshop','factory','powerplant',
                  'coalplant','oilplant','hydroplant','solarplant','windplant'):
        industry(k,key)
    elif key in ('preserve','nationalpark','stadium','entertainment','amphitheater','theater'):
        gardens(k,key)
    else:
        civic(k,key)


def fountain(k,x,y):
    k.drum(x,y,.42,4.25,1.1,MARBLE,n=16)
    k.drum(x,y,1.5,3.71,.18,JADE,n=16)
    k.drum(x,y,1.69,.62,2.98,STONE)
    k.drum(x,y,3.47,.73,1.3,MARBLE,2.32)
    k.drum(x,y,4.78,2,.18,GLASS)
    k.oval(x,y,5.53,.65,.65,.88,BRASS)
    if k.number in (24,80,81):
        for j in range(8):
            a=j*pi/4
            def water(t):
                return (x+3.33*cos(a)*t,y+3.33*sin(a)*t,5.83+3.1*t-7.21*t*t)
            for i in range(6):k.beam(water(i/6),water((i+1)/6),.12,'a9f5ee',n=4)
            with k.local(motion=8):k.oval(*water(.97),.49,.4,.24,'c9fff6')


def waterfront(k,key):
    if key=='aqueduct':
        for i in range(4):
            k.arch(-13.5+9*i,0,-1.76,9,11,3.8)
        k.block(0,0,9.24,36,4,2.5,STONE)
        k.block(0,0,11.66,36,2.9,.18,JADE)
        for s in [-1,1]:
            k.block(0,s*1.8,11.75,36,.61,.61,MARBLE)
            for j in range(5):
                x=j*9-18
                k.block(x,s*1.65,-1,1.87,1.63,6.91,STONE,(1.42,1.22))
                k.block(x,s*1.65,5.86,1.94,1.58,.54,MARBLE)
                for i in range(3):
                    k.stone((x+sin(i),s*(2.4+.54*i),.09),1.28,STONE,.61)
                if j%2:k.bush(x,s*3,.13,1.62)
            for j in range(11):
                k.block(j*3.19-16,s*2.03,10.79,2.98,.12,.77,'e8c18a')
            k.cypress(-13*s,-4,0,6)
        return
    if key=='roman_bath':
        k.plaza()
        for i in [-1,0,1]:
            x=i*7
            k.arch(x,6,.45,7,9,5,'cb8e62')
            k.arch(x,3.26,.45,7,9,.71,MARBLE)
            k.block(x,8.94,.49,7,1,7.81,'9d5138',tex='brick')
            k.opening(x,8.43,1.52,3.11,5.17,True)
            # Hollow barrel vault over the arcade, not a solid cylinder.
            for j in range(14):
                a,b=j*pi/14,(j+1)*pi/14
                def vault(t,v):
                    return (x+3.64*cos(t),v,7.54+3.64*sin(t))
                k.face([vault(a,3),vault(a,9.7),vault(b,9.7),vault(b,3)],TILE,'tiles',.39)
                k.beam(vault(a,3),vault(b,3),.26,'da874f',n=5)
            k.column(x-3.09,2.77,.53,6.53,.46)
        k.column(10.03,2.77,.53,6.53,.46)
        k.drum(0,6,8.71,4.71,2.42,STONE,n=20)
        k.dome(0,6,11.13,5.21)
        k.block(0,-3,.62,16,9,1.39,MARBLE)
        k.block(0,-3,2.04,14,7,.21,'43b8be')
        for j in range(44):
            k.block(k.rng.uniform(-6.61,6.61),k.rng.uniform(-6.4,.31),2.245,
                    k.rng.uniform(.34,1.02),.09,.03,'9adbd9')
        for s in [-1,1]:
            k.block(0,-3+s*3.88,2.03,15.95,.67,.46,BONE)
            k.block(s*7.46,-3,2.03,.77,7.18,.46,STONE)
            for i in range(4):
                k.column(s*10,-7+i*3,.51,5.4)
            with k.local(s*10,-2.62,5.9,pi/2):
                k.block(0,0,0,11,2.5,.72,MARBLE)
                k.roof(0,0,.78,11.61,3.25,1.08,TILE)
        k.steps(0,-10,.5,6,4,.47)
        return
    if key=='canal':
        k.block(0,0,-1.1,45,11,1.51,'337a87')
        for s in [-1,1]:
            k.block(0,s*6,-2,44,2,4,STONE)
            k.block(0,s*6,2,44,2.4,.51,MARBLE)
            for i in range(6):
                k.drum(-18+7*i,s*6,2.5,.48,1.24,INK)
                k.beam((-18+7*i,s*6,3.6),(-15+7*i,s*6,3.08),.084,BEAM,n=4)
                k.beam((-15+7*i,s*6,3.08),(-11+7*i,s*6,3.6),.084,BEAM,n=4)
                k.bush(-18+7*i,s*8,.03,1.39)
            k.block(0,s*8,0,11,2,3,OAK,tex='wood')
            for j in [-1,1]:
                k.beam((j*12,s*4.96,1.14),(j*10,0,1.14),.28,OAK,n=6)
                k.beam((j*12,s*4.96,2.09),(j*10,0,2.09),.28,OAK,n=6)
        for i in range(29):
            k.block(k.rng.uniform(-19,19),k.rng.uniform(-4.4,4.4),.41,k.rng.uniform(.45,2.58),.11,.04,'72b6b5')
        k.house(7,10,7,5,5,JADE)
        with k.local(-6,0,0,pi/2):
            k.arch(0,0,0,14,5,3)
        return
    port(k,key)


def foundry(k):
    """The three furnace aisles take the rooflights and crane legs in industry_trim."""
    iron='30495b'
    copper='d67837'
    k.block(0,-.34,-.19,28.62,18.87,.48,'827c72',tex='paving')
    for i in range(8):
        k.block(-12+i*3.42,-10,.1,3.23,2.67,.23,'b1a186',tex='paving')

    # Keep the stack positions, rising profile and animated exhaust.
    for i in range(3):
        x=i*6-7
        h=16+i*2.35
        chimney(k,x,8,h)
        k.drum(x,8,h-1.92,1.15,.31,BRASS,n=12)
        k.drum(x,8,9.94,1.56,.43,iron,n=12)
        k.block(x,7.29,.16,4.26,3.68,3.51,BRICK)
        k.block(x,7.29,3.66,4.58,3.94,.46,STONE)
    for z,c in [(5.2,iron),(6.32,copper)]:
        k.beam((-7,9.42,z),(5,9.42,z),.38,c,n=8)
    for x in [-7,-1,5]:
        k.block(x,9.48,4.04,.34,.96,2.95,SLATE)

    # Steel roof planes sit just below the paired rows of skylights. Brick
    # gables and recessed furnace glazing replace the small town-house facade.
    k.block(-2,1,.23,18,13,6.17,'c35838',tex='brick')
    k.block(-2,1,.23,18.6,13.59,.79,iron)
    k.block(-2,1,5.84,18.6,13.56,.32,STONE)
    for x in [-8,-2,4]:
        for s in [-1,1]:
            with k.local(finish='alloy'):
                k.face([(x,-5.7,9.18),(x+s*3,-5.7,6.33),
                        (x+s*3,7.62,6.33),(x,7.62,9.18)],iron,'slate')
            for y in (-5.86,7.68):
                k.face([(x,y,6.09),(x+s*3,y,6.09),(x,y,9.21)],BRICK,'brick')
                k.beam((x,y,9.28),(x+s*3,y,6.34),.2,'83aeb7',n=4)
        if x!=-2:
            for i in (-1,0,1):
                a=x+i*1.42
                k.opening(a,-5.6,1.21,1.12,4.21)
                with k.local(light=.69 if i==0 else .28):
                    for j in range(3):
                        k.block(a,-5.82,1.37+j*1.11,.87,.08,.92,'ffb04c' if i==0 else '60afbf')
            for j in range(3):
                k.block(x,-5.96,6.58+j*.46,2.71-.57*j,.23,.26,iron)
    for x in (-11,-5,1,7):
        k.block(x,-5.68,.28,.62,.76,5.89,BRICK)
        k.block(x,-5.68,5.68,.89,1.03,.46,MARBLE)
    for s in (-1,1):
        x=-2+9*s
        for i in range(5):
            y=-4.14+i*2.57
            k.block(x,y-1.16,.3,.52,.42,5.62,BRICK)
            for j in (-1,1):
                a=y+.46*j
                for z in [1.5,3.57]:
                    with k.local(finish='glass',light=.23):
                        skyline.pane(k,[(x+.05*s,a-.39,z),(x+.05*s,a+.39,z),
                                        (x+.05*s,a+.39,z+1.68),(x+.05*s,a-.39,z+1.68)],'69bed1')
        k.block(x,1,3.29,.48,13,.21,STONE)

    # Projection over the rolling table. The stationary wheel is cast into
    # the entrance, not another motion channel or a moving map attachment.
    with k.local(-2,-7.26):
        k.block(0,0,5.39,6.24,3.9,3.66,'b44d32',tex='brick')
        k.block(0,0,9.05,6.57,4.19,.36,STONE)
        k.block(0,0,9.41,6.41,4.07,.72,iron,(4.67,2.56))
        k.block(0,0,10.12,4.81,2.68,.27,'78acb1')
        for s in (-1,1):
            k.block(s*2.59,0,.23,1.1,3.92,5.34,BRICK)
            for z in [.39,4.78]:
                k.block(s*2.59,0,z,1.32,4.16,.56,STONE)
        k.block(0,-2,5.35,6.53,.65,.37,STONE)
        k.beam((0,-1.93,7.38),(0,-2.09,7.38),1.61,iron,n=16)
        k.beam((0,-2.08,7.38),(0,-2.31,7.38),1.32,BRASS,n=16)
        k.beam((0,-2.3,7.38),(0,-2.34,7.38),1.02,iron,n=16)
        for i in range(8):
            a=i*pi/4
            k.beam((0,-2.35,7.38),(1.44*cos(a),-2.35,7.38+1.44*sin(a)),.14,BRASS,n=4)
        k.beam((0,-2.31,7.38),(0,-2.55,7.38),.39,BONE,n=10)
        k.block(0,1.52,.23,4.1,.3,5.11,'331e25')
        with k.local(light=1.46):
            k.block(0,1.32,.82,3.35,.24,2.71,'ff6426')
            k.block(0,-.54,1.27,1.91,4.33,.32,'ffc553')
        for i in range(7):
            y=1.08-i*.87
            k.beam((-1.4,y,1.07),(1.4,y,1.07),.26,SLATE,n=6)
        for s in (-1,1):
            k.block(1.51*s,-1.64,.21,.38,6.09,1.11,iron)
            k.block(1.51*s,-1.64,1.31,.38,6.09,.18,BRASS)

    # Hoist at the east siding and riveted receivers with a common header.
    for x in [9,14]:
        k.block(x,.45,5.96,.62,4.66,.55,iron)
    k.block(11.21,.45,6.43,1.74,4.51,.8,'e79627')
    for x in [10.75,11.67]:
        k.beam((x,.45,3.35),(x,.45,6.44),.09,INK,n=4)
    k.block(11.21,.45,2.93,1.74,1.56,.51,BRASS)
    for j in range(4):
        k.block(11.41,.48,.29+.48*j,3.25,2.55,.39,SLATE)
    for x in [9.14,12.68]:
        with k.local(finish='alloy'):
            k.turn((x,-5.99,.21),[(1.76,0,iron),(1.75,.76,iron),(1.58,.78,copper),
                   (1.58,4.92,copper),(1.62,5,iron),(1.61,5.29,iron),(.85,5.99,'f3b75b')],12)
        k.drum(x,-5.99,2.8,1.66,.37,iron,n=12)
        k.drum(x,-5.99,6.14,.43,1.08,iron,n=8)
    k.beam((5.99,-5.99,7.14),(12.92,-5.99,7.14),.36,iron,n=8)


def freight_works(k):
    """Rail-served transfer sheds and a counterweighted portal crane."""
    steel,ochre='304957','efa32f'
    k.block(0,0,-.2,28,17,.47,'81786c',tex='paving')
    # Align the slopes with the two banks of roof lights in industry_trim.
    for x in (-8,-2):
        k.block(x,1,.24,6,13,5.98,'c45f3e',tex='brick')
        k.block(x,1,5.86,6,13.6,.41,STONE)
        for s in (-1,1):
            with k.local(finish='alloy'):
                k.face([(x,-5.88,9.16),(x+3*s,-5.88,6.3),
                        (x+3*s,7.8,6.3),(x,7.8,9.16)],steel,'slate')
            for y in (-5.82,7.74):
                k.face([(x,y,6.21),(x+s*3,y,6.21),(x,y,9.16)],BRICK,'brick')
                k.beam((x,y,9.2),(x+s*3,y,6.3),.18,steel,n=4)
        k.beam((x,-5.8,7.26),(x,-6,7.26),.84,STONE,n=12)
        k.beam((x,-6,7.26),(x,-6.06,7.26),.62,steel,n=12)
        for y,angle in [(-5.5,0),(7.5,pi)]:
            with k.local(x,y,0,angle):
                k.opening(0,-.04,.61,3.94,4.79,True)
                for j in (-1,0,1):
                    with k.local(finish='glass',light=.36):
                        k.block(1.23*j,-.19,.93,1.07,.1,2.37,GLASS if j else 'f3a43c')
                k.block(0,-.21,3.47,3.95,.24,.26,steel)
                for s in (-1,1):
                    k.beam((0,-.23,3.57),(s*1.27,-.23,4.79),.11,BRASS,n=4)
    for x in (-11,-5,1):
        k.block(x,-5.58,.18,.63,.82,5.74,BRICK)
        k.block(x,-5.58,.18,.88,1.08,.77,STONE)
    # The east elevation has an open freight recess under a cantilevered canopy.
    for s in (-1,1):
        with k.local(-5+s*6,1,0,s*pi/2):
            for u in (-4.85,4.85):
                k.opening(u,-.03,.85,2.24,4.38)
            k.block(0,-.06,.31,6.34,.19,4.49,INK)
            k.block(0,-.9,.13,7,2.25,.82,STONE)
            k.block(0,-1.12,4.79,7.47,2.86,.38,steel)
            for t in (-1,1):
                k.block(t*3.23,-.2,.83,.48,.49,4.02,BRICK)
                k.beam((3*t,-.33,3.22),(3*t,-2.31,4.87),.17,ochre,n=4)
                k.block(t*2.33,-.19,.99,1.45,.18,3.71,'438881',tex='wood')
    # Secure the four coloured consignments supplied by the shared trim.
    k.block(-6.5,-9,.09,12.34,2.75,.29,BEAM,tex='wood')
    for x in (-11,-8,-5,-2):
        for s in (-1,1):
            k.block(x+s*.88,-9,.38,.18,2.39,1.78,steel)
    # Rail bogies, tapered trestles, glazed operator cabin and a trussed jib.
    for x in (5,9):
        k.block(x,0,.26,.38,16,.22,steel)
        k.block(x,2,.48,.97,6,.71,INK)
        for y in (-.43,4.43):
            k.beam((x,y,1),(7+(x-7)*.66,2+(y-2)*.6,7),.52,ochre,n=4)
    k.block(7,2,6.67,4.8,4.42,.64,steel)
    k.drum(7,2,7.3,2.09,.64,ochre)
    with k.local(7,2,7.92,-.59):
        k.block(-.77,0,0,6.69,2.92,.76,steel)
        k.block(-3,0,.68,2.42,3.16,1.83,SLATE,(2,3))
        k.block(-.13,-1,.65,2.43,1.95,1.31,ochre)
        with k.local(finish='glass'):
            k.block(-.13,-1,1.96,2.21,1.78,1.5,'75c4d1')
        k.block(-.13,-1,3.46,2.56,2.06,.22,steel)
        for y in (-.49,.49):
            k.beam((-2.84,y,2.41),(-1.24,y,5.81),.22,ochre,n=4)
            k.beam((1.52,y,.61),(-1.24,y,5.81),.22,ochre,n=4)
            k.beam((-1.24,y,5.81),(8.24,y,5.36),.085,INK,n=4)
            for h in (.7,1.88):
                k.beam((1.6,y,h),(8.24,y,h+3.48),.19,ochre,n=4)
            for i in range(4):
                a,b=1.6+1.66*i,.7+.87*i
                k.beam((a,y,b+1.18*(i%2)),(a+1.66,y,b+.87+1.18*(1-i%2)),.14,ochre,n=4)
        for x,z in [(-1.24,5.81),(8.24,4.8)]:
            k.beam((x,-.71,z),(x,.71,z),.65,steel,n=10)
        for x in (7.8,8.68):
            k.beam((x,0,4.8),(8.24,0,-1.74),.087,INK,n=4)
        k.block(8.24,0,-2.21,.86,.89,.78,ochre)
        for s in (-1,1):
            k.beam((8.24,0,-2),(8.24,s*2.1,-3.69),.11,INK,n=4)
        k.block(8.24,0,-4.53,1.15,5.51,.88,steel)
    for x in (5,9):
        k.block(x,-5,.48,1,3.42,.33,BEAM)
    for i in range(3):
        k.beam((4.38,-6+i,1.3),(10.32,-6+i,1.3),.49,'8da4aa',n=8)


def timber_mill(k):
    """Half-timbered saw loft with an overshot race feeding the moving buckets."""
    plaster='f3c489'
    k.block(-5,4,-.16,14,9.67,1.66,STONE)
    k.block(-5,4,1.42,13.46,9,6.78,plaster,tex='canvas')
    k.roof(-5,4,8.27,14.95,10.46,4.54,WHEAT,.91)
    for y,angle in [(-.5,0),(8.5,pi)]:
        with k.local(-5,y,0,angle):
            for z in (1.29,4.74,7.51):
                k.block(0,0,z,13.93,.5,.42,BEAM,tex='wood')
            for x in (-6.65,-2.31,2.31,6.65):
                k.block(x,0,1.46,.44,.56,6.54,BEAM,tex='wood')
            for x in (-4.5,4.5):
                for s in (-1,1):
                    k.beam((x+s*1.93,-.09,5.04),(x-s*1.93,-.09,7.65),.22,BEAM,n=4)
                    with k.local(light=.47):
                        k.block(x+s*.73,-.11,2,1.25,.22,2.31,'d47728')
                k.block(x,-.22,1.84,3.47,.54,.31,OAK)
            k.block(0,-.11,1.61,3.99,.31,5.81,'39251e',tex='wood')
            k.block(0,-.75,4.7,4.64,1.63,.39,OAK,tex='wood')
            for s in (-1,1):
                k.block(s*1.48,-.38,5.09,1.02,.23,2.36,JADE,tex='wood')
    # Projecting gable and loft pulley over the timber store.
    with k.local(-5,.23,0,pi/2):
        k.block(0,0,7.49,5.18,4.99,2.9,plaster)
        k.face([(-2.63,-2.53,10.26),(-2.63,2.53,10.26),(-2.63,0,12.89)],BEAM,'wood')
        k.roof(0,0,10.37,5.96,5.65,2.63,TILE,.99)
        k.block(-2.63,0,7.52,.23,3.71,2.7,BEAM,tex='wood')
        for y in (-.72,.72):
            with k.local(light=.6):
                k.block(-2.79,y,7.88,.1,1.17,1.97,'ffab47')
        k.block(-3.26,0,10.98,2.62,.39,.42,OAK)
        k.beam((-4.15,-.28,10.55),(-4.15,.28,10.55),.47,BEAM,n=8)
        k.beam((-4.53,0,10.47),(-4.53,0,7.37),.081,BEAM,n=4)
    pile(k,-11,-9,.16)
    k.block(-4,-5,-.13,9.23,3.1,.41,BEAM,tex='wood')
    for i in range(4):
        k.block(1.99,-5,.18+i*.49,2.72,6.94,.43,'d99a54',tex='wood')
    # Enclose the axle's uphill end in a braced transmission gallery.
    k.block(5.64,5,.02,8.2,4.91,5.89,OAK,tex='wood')
    k.roof(5.64,5,5.93,9.21,5.66,2.13,TILE)
    for x in (2,5.46,9.44):
        k.block(x,2.51,.19,.52,.61,5.42,BEAM)
    k.block(5.69,2.42,4.81,8.27,.54,.56,BEAM)
    k.opening(3.76,2.5,1.06,1.98,3.35)
    with k.local(motion=21):
        wheel(k,9,0,5,4.8)
    # The trough stays above the swept radius (1.08 * 4.8); only water falls in.
    k.block(.6,.25,7.74,2.48,3.17,2.71,OAK,tex='wood')
    k.block(.6,.25,10.31,2.82,3.47,.37,BEAM,tex='wood')
    k.block(-.59,.27,10.67,.24,3.45,.81,OAK)
    k.block(.6,-1.35,10.67,2.53,.25,.81,OAK)
    k.block(1.79,1.48,10.67,.24,.87,.81,OAK)
    k.block(.6,1.89,10.67,2.53,.25,.81,OAK)
    k.block(.6,.27,10.67,2.12,2.98,.37,'458e99')
    for y in (-1.14,1.14):
        k.block(3.05,y,.15,.51,.51,10.57,BEAM)
        k.beam((3.05,y,7.13),(6.23,y,10.42),.24,OAK,n=4)
        k.block(4.01,y,10.34,6.93,.37,1.16,BEAM,tex='wood')
    k.block(4.01,0,10.36,6.94,2.34,.34,OAK,tex='wood')
    k.block(4.01,0,10.69,7,1.93,.39,'4ea9ac')
    for i in range(3):
        y=-.91+.62*i
        k.face([(7.46,y,11.09),(7.46,y+.62,11.09),(7.82,y+.62,9.41),(7.82,y,9.41)],
               'a1efe6' if i==1 else '63c1c3')
    k.block(9,-1,.11,11.68,6.29,.22,'408e92',tex='canvas')
    k.block(9,-7.55,.12,5.4,6.85,.21,'488d87',tex='canvas')
    for side in (-1,1):
        for i in range(4):
            k.stone((9+side*3,-10+i*1.8,.21),1.21,STONE,.74,5)
        k.block(9+side*4.72,-4.24,.13,3.62,.77,.74,STONE)
        k.block(9+side*5.88,-1,.12,.65,6.42,.74,STONE)
    for i in range(5):
        k.block(7.4+.82*i,-6+.83*sin(i),.34,.18,1.93,.04,'9addd6')


def nuclear_station(k):
    """Natural-draft towers, reinforced containment and turbine galleries."""
    blue,steel='26879a','374f60'
    for s in (-1,1):
        x=s*7.5
        steam(k,x,4,17)
        # Open intakes beneath the shell; meet the shared fluting at z=2,11,16.
        k.drum(x,4,-.1,5.99,.52,steel,n=24)
        k.drum(x,4,.4,5.58,.1,'347e86',n=24)
        for j in range(12):
            a=j*tau/12
            for t in (-1,1):
                b=a+t*pi/12
                k.beam((x+5.7*cos(a),4+5.7*sin(a),.38),
                       (x+5.43*cos(b),4+5.43*sin(b),2),.23,STONE,n=4)
        k.turn((x,4,0),[(5.77,1.83,steel),(5.76,2.31,blue),(5.44,2.57,STONE),
               (3.22,11,'e4dfd1'),(3.64,15.05,MARBLE),(3.74,16,STONE),
               (4.06,17,BONE),(3.47,17,INK),(3.18,13,'25252a')],24,'canvas')
        k.ring(x,4,15.26,3.86,.29,.67,'d35331',n=24)
        k.ring(x,4,16.88,4.13,.23,.39,TILE,n=24)
        x=9.42*s
        k.block(x,-5.55,.04,7.53,6.78,4.73,'c2cfcc',tex='canvas')
        k.block(x,-5.55,.15,7.82,7.03,1.09,steel)
        k.block(x,-5.55,4.36,7.88,7.09,.62,blue)
        k.block(x,-5.55,4.98,7.61,6.85,1.31,MARBLE,(5.81,5.12))
        for j in (-1,0,1):
            with k.local(finish='glass',light=.28):
                k.block(x+j*2.22,-8.97,1.79,1.82,.15,2.13,GLASS)
                k.block(s*13.22,-5.55+j*1.87,1.79,.15,1.48,2.13,GLASS)
        for y in (-6.72,-4.38):
            k.block(x,y,6.28,4.92,1.61,.68,steel)
            k.block(x,y,6.95,5.21,1.86,.24,STONE)
        # Take the three coloured headers in industry_trim back into the hall.
        for j,c in enumerate((TILE,GLASS,BRASS)):
            u,v=s*(11+j*.65),-11.42-j*.62
            k.beam((s*10.81,v,1.2),(u,v,1.2),.24,c)
            k.beam((u,v,1.2),(u,-8.77,1.2),.24,c)
        for u in (8.59,10.28):
            k.beam((s*u,-2.36,1.08),(s*u,.74,1.08),.46,blue,n=8)
    # Low torispherical cap with a service crown, not a civic cupola.
    k.turn((0,-5.04,0),[(6.13,.05,steel),(6.13,.91,steel),(5.84,1.09,STONE),
           (5.84,6.34,'dfd8c6'),(5.81,7.11,MARBLE),(5.44,8.29,MARBLE),
           (4.61,9.38,'ebeada'),(3.28,10.24,'faf1dc'),(1.62,10.66,MARBLE)],32,'canvas')
    k.ring(0,-5.04,5.44,5.96,.21,1.02,blue,n=32)
    k.ring(0,-5.04,6.48,6.07,.44,.31,steel,n=32)
    k.drum(0,-5.04,10.62,1.76,.47,steel,n=16)
    k.drum(0,-5.04,11.08,1.33,.2,STONE,n=16)
    for j in range(12):
        a=j*tau/12
        with k.local(5.79*cos(a),-5.04+5.79*sin(a),0,a):
            k.block(0,0,.73,.68,.53,4.71,STONE,(.35,.53))
    k.block(0,-10.81,1.55,3.92,1.45,3.39,steel)
    k.block(0,-11.58,1.71,2.89,.13,2.74,blue)
    k.block(0,-11.03,4.86,4.41,2.13,.41,MARBLE)


def industry(k,key):
    k.bank(color='929555' if key in ('solarplant','windplant') else 'a18e74')
    if key=='windplant':
        for i,(x,y,h) in enumerate([(-10,4,16),(9,5,19),(-1,-7,12)]):
            k.turn((x,y,0),[(1.85,0,STONE),(1.73,.51,SLATE),(1.29,.66,MARBLE),(1.17,2.18,MARBLE),
                     (1.17,2.23,TILE),(1.12,2.73,TILE),(1.11,2.79,MARBLE),(.58,h,BONE)],12)
            k.beam((x,y+.87,h),(x,y-1.56,h),1.01,STONE,n=8)
            with k.local(x,y-1.46,h,motion=5+i):
                for j in range(3):
                    a=i*.65+j*tau/3
                    def p(r,b):
                        return (r*cos(a)-b*sin(a),0,r*sin(a)+b*cos(a))
                    k.face([p(.35,0),p(2,-1.06),p(8,-.32),p(8,.12)],MARBLE)
                    k.face([p(7,-.46),p(8.42,-.3),p(8.42,.1),p(7,.12)],TILE)
            k.oval(x,y-1.53,h,.89,.7,.89,WINE)
            for j in range(8):
                k.stone((x+1.86*cos(j*.78),y+1.86*sin(j*.78),.13),.69,'b6a67a',.43,5)
            k.beam((x,y,.12),(1,-8,.12),.47,'dfc18c',n=6)
        k.house(10,-5,5,4,3.33,'9d4330')
        for x,y in [(-10,-4),(6,8),(-14,-8),(9,-8)]:
            k.bush(x,y,.17,1.88)
    elif key=='solarplant':
        for i in [-1,1]:
            for j in range(4):
                x,y=7*i,j*5-8
                k.block(x,y+1,0,9,.54,3,SLATE)
                for u in range(4):
                    a=x-6+u*3
                    for v in range(2):
                        b=y-2+v*2
                        k.face([(a,b,1+v),(a+2.91,b,1+v),(a+2.91,b+1.9,1.96+v),(a,b+1.9,1.96+v)],
                               ['385b8c','436f9b'][(j+v)%2])
                k.beam((x-6,y+2,3),(x+6,y+2,3),.14,STONE,n=4)
        k.block(0,0,.07,1.64,26,.28,STONE)
        k.house(0,11,6,4,4.1,SLATE)
        k.fence([(-14,-10),(-10,-12),(-5,-13),(-2,-13)],1.51)
        k.fence([(2,-13),(5,-13),(10,-12),(14,-10)],1.51)
        for x in [-15,15]:
            for y in [-7,-2,3,8]:
                k.bush(x,y,.1,1.59)
    elif key=='powerplant':
        nuclear_station(k)
    elif key=='oilplant':
        highrise(k,6,5,12,7,7,SLATE,STONE)
        chimney(k,-10,5,18)
        for i in range(3):
            x=i*8-8
            k.drum(x,-5,0,3.68,6,MARBLE)
            k.drum(x,-5,4.34,3.75,.73,TILE)
            k.drum(x,-5,6,3.69,1.31,BONE,1.14)
            k.beam((x,-5,7),(x,4,7),.31,BRASS,n=6)
            k.ring(x,-5,5.88,3.92,.35,.26,SLATE,n=16)
            for side in [-1,1]:
                k.beam((x+side*.61,-8.7,.2),(x+side*.61,-8.7,6.55),.1,SLATE,n=4)
            for i in range(8):
                k.beam((x-.61,-8.71,i*.77+.57),(x+.61,-8.71,i*.77+.57),.07,BRASS,n=4)
    elif key=='hydroplant':
        highrise(k,0,7,20,6,7,GLASS,STONE)
        for i in range(4):
            x=i*5-7.5
            k.beam((x,4,8),(x,-7,1.2),1.46,SLATE,n=9)
            k.beam((x,2,6.9),(x,1,6.32),1.62,BRASS,n=9)
            k.drum(x,-8,0,2.09,2.44,JADE)
        k.block(0,-11,0,25,4,.53,GLASS,tex='canvas')
        for i in range(41):
            k.block(k.rng.uniform(-11,11),k.rng.uniform(-12.5,-9.5),.52,k.rng.uniform(.4,2.21),.19,.08,
                    'b6e9da' if i%4 else '61acb4')
        for s in [-1,1]:
            for i in range(4):
                k.stone((s*12,6-i*4,.4),4.63,'877765',1.54-i*.29)
            k.cypress(s*14,4,.2,10)
            k.cypress(s*12,7,.21,13)
    elif key=='factory':
        foundry(k)
    elif key=='workshop':
        timber_mill(k)
    elif key=='industrial':
        freight_works(k)
    else:
        sheds=3
        for j in range(sheds):
            x=j*6-8
            k.block(x,1,.16,5.87,13,6,BRICK)
            with k.local(x,1,angle=pi/2):
                k.roof(0,0,6,13.54,6.28,3,SLATE,.95)
                if j in (0,sheds-1):
                    s=1 if j==0 else -1
                    for i in range(5):
                        with k.local(angle=pi if s==1 else 0):
                            k.opening(i*2.45-4.9,-2.98,1.13,1.43,3.61)
                    k.block(0,s*3.03,4.86,13.1,.41,.29,STONE)
                    k.beam((4.32,s*3.27,.11),(4.32,s*3.27,5.79),.21,SLATE,n=6)
            for h in [1.32,4.12]:
                k.block(x,-5.53,h,4.56,.23,1.91,INK)
                k.block(x,-5.71,h-.28,5,.34,.34,STONE)
                for j in range(4):
                    k.block(x-1.71+j*1.14,-5.67,h+.12,.94,.11,1.56,'55808c' if j%3 else 'e4b466')
                k.block(x,-5.77,h+.86,4.44,.12,.12,'654830')
            k.beam((x,-5.78,7.21),(x,-5.95,7.21),.64,STONE,n=10)
            k.beam((x,-5.96,7.21),(x,-6.04,7.21),.41,INK,n=10)
        for i in range(8):
            k.block(-13+i*3.42,-10,.11,3.11,2.28,.16,'b1a186',tex='paving')
        chimney(k,8,6,19,SLATE)
        chimney(k,12,2,16,SLATE)
        k.beam((12,-7,1),(4,3,9),1.16,INK,n=5)
        for i in range(16):
            k.stone((k.rng.uniform(6,13),k.rng.uniform(-8,-4),.12),k.rng.uniform(1,2.45),'403b42')


def gardens(k,key):
    k.bank(color='91a850')
    if key in ('preserve','nationalpark'):
        for i in range(10):
            a=-.57+i*.475
            with k.local(14*cos(a),10*sin(a),.12,i*2.4,.42+.25*k.rng.random()):
                woodland.crown(k,key=='preserve' and i%3==1)
        for j in range(15):
            a=j*2.4
            k.grass(11*cos(a),8*sin(a),.2,1.72)
        if key=='nationalpark':
            for i in range(17):
                y=i*1.3-11
                x=-7+1.96*sin(i*.42)
                k.drum(x,y,.16,2.83,.16,'399fa2',n=10,squash=.43)
                k.stone((x-2.4,y,.22),.75,'a29c8a')
        if key=='nationalpark':
            for j in range(2):
                for x in [-5,-1]:
                    k.beam((x,3+j%2*4,0),(x,3+j%2*4,11),.33,OAK,n=5)
                    k.beam((x,3,0),(x,7,8),.21,BEAM,n=5)
                for h in [8.73,9.54]:
                    k.beam((-5,3+j*4,h),(-1,3+j*4,h),.21,OAK,n=5)
            k.block(-3,5,8,6,6,.54,BEAM)
            k.roof(-3,5,11,7,7,3,TILE)
            for j in range(14):
                with k.local(1+3*sin(j*.44),j*1.2-11,.17,-.72*cos(j*.44)):
                    k.block(0,0,0,4,1.23,.38,OAK,tex='wood')
                if j%3==0:
                    k.bush(5+3*sin(j*.44),j*1.2-11,.14,1.61)
            for j in range(10):
                k.beam((-5,3,j*.76),(-1,3,j*.76),.16,'b68754',n=5)
        else:
            k.drum(0,0,0,6,.43,LEAF)
            k.ring(0,0,.46,5,.63,.38,STONE)
            k.tree(-1,0,0,11)
            k.grass(6,-1,0,5)
        for x in [-4,4]:
            k.beam((x,-10,0),(x,-10,6.5),.42,BEAM,n=6)
        k.block(0,-10,5.47,10,1.1,1.77,OAK,tex='wood')
        k.block(0,-10.56,6,6,.14,.46,BRASS)
    elif key=='stadium':
        skyline.stadium(k)
    elif key=='entertainment':
        k.ring(0,0,.27,12,3.32,.26,STONE,.88)
        fountain(k,0,-3)
        for j in [0,1,3,4]:
            x=12*cos(j*pi/4)
            y=9*sin(j*pi/4)
            with k.local(x,y,.2):
                k.drum(0,0,0,2.65,.62,BRICK,n=12)
                for i in range(12):
                    a,b=i*tau/12,(i+1)*tau/12
                    c=[WINE,JADE,WHEAT,TILE,GLASS][j] if i%2 else BONE
                    k.beam((2.5*cos(a),2.5*sin(a),.4),(2.5*cos(a),2.5*sin(a),3.3),.15,OAK,n=4)
                    k.face([(3.26*cos(a),3.26*sin(a),3.3),(3.26*cos(b),3.26*sin(b),3.3),(0,0,7.42)],c,'canvas')
                    k.face([(3.26*cos(b),3.26*sin(b),3.3),(3.26*cos(a),3.26*sin(a),3.3),
                            (3.26*cos(a+.26),3.26*sin(a+.26),2.51)],c)
        for side in [-1,1]:
            k.beam((side*4,9,0),(0,9,9),.39,SLATE,n=6)
        for j in range(12):
            a=j*tau/12
            u,h=7.66*cos(a),9.26+7.66*sin(a)
            with k.local(motion=14):
                k.beam((0,9,9.26),(u,9,h),.139,OAK,n=4)
                for dy in [-.41,.41]:
                    k.beam((u,9+dy,h),(7.66*cos(a+pi/6),9+dy,9.26+7.66*sin(a+pi/6)),.22,WINE,n=5)
                with k.local(light=1.25):k.oval(u,8.5,h,.27,.25,.27,BONE)
            with k.local(motion=30+j):
                k.beam((u,9,h),(u,8.9,h-1.29),.11,BEAM,n=4)
                k.drum(u,8.9,h-1.36,.79,.94,[BRASS,JADE,TILE][j%3],1.19,7)
                k.drum(u,8.9,h-.6,1.21,.17,BONE,n=8)
        k.beam((0,9,9.26),(0,8,9.26),1.29,BRASS,n=12)
    else:
        amph=key=='amphitheater'
        if not amph:
            for x in (-10,10):
                k.column(x,-7,.4,7,.69)
                k.oval(x,-7,8.15,1.31,1.3,1.29,BRASS)
            fountain(k,0,-10.2)
        k.drum(0,-2,0,13,1.12,STONE,n=24,squash=.76)
        for i in range(5 if amph else 3):
            k.ring(0,-2,1.14,8+i*2.08,2.17,1.12+i*(1.6 if amph else 1),MARBLE if i%2 else STONE,.83,16,pi)
            for j in range(4):
                k.ring(0,-2,2.26+i*(1.6 if amph else 1),7.61+i*2.08,.81,.21,
                       'bf7359' if i%2 else 'a25439',.83,6,.68,j*pi/4+.052)
        for x in [-10,10]:
            k.column(x,-4,0,7,.76)
            k.flag(x,-4,7,4,JADE if amph else WINE)
        k.block(0,-6,1.13,13,5,.94,WINE,tex='cloth')
        for x in [-7,7]:
            k.column(x,-5,1.24,4.6,.37)
            k.column(x,-7,1.24,4.6,.37)
            k.block(x,-6,5.83,1.57,3.78,.46,BRASS)
        k.roof(0,-6,6.36,15.38,3.82,1.03,TILE)
        if not amph:
            k.house(0,8,14,6,5,TILE,MARBLE)
        else:
            for j in range(13):
                a=j*pi/12
                k.column(15*cos(a),12*sin(a)-2,8.32,3.22,.36)
            k.ring(0,-2,11.47,15.71,1.47,.83,MARBLE,.81,24,pi)
            k.ring(0,-2,12.31,15.83,1.69,.34,TILE,.81,24,pi)


def civic(k,key):
    k.plaza()
    if key in ('holy','shrine','temple'):
        for x in [-11,11]:
            for y in [-1,5]:
                k.cypress(x,y,.5,8+y*.55)
            k.column(x*.39,-5,.51,3,.49)
            k.oval(x*.39,-5,4,.74,.71,1.43,WHEAT)
        k.steps(0,-6,.55,6,5)
        k.block(0,2,.5,14,9,2.46,STONE)
        if key=='holy':
            k.turn((0,3,3),[(5.16,0,STONE),(5.16,.61,MARBLE),(4.46,.84,BRASS),
                  (4.46,1.52,MARBLE),(3.98,1.67,BONE),(3.9,2.13,OAK),(4.34,2.38,BRASS),
                  (3.3,2.59,BONE),(2.9,3.98,MARBLE),(1.76,5.92,BRASS),
                  (1.17,6.33,WHEAT),(.84,7.53,BRASS),(.16,12.3,BRASS)],20)
            for i in range(7):
                k.drum(0,3,10.16+i*.62,1.38-i*.16,.33,BRASS if i%2 else OAK,n=12)
            for i in range(8):
                x,y=5.48*cos(i*pi/4),3+3.27*sin(i*pi/4)
                k.column(x,y,3,3.49,.41)
                k.drum(x,y,6.51,.64,1.53,BRASS,.09,8)
        elif key=='shrine':
            k.house(0,3,9,7,5.43,WINE,BONE,3)
            k.roof(0,3,10.28,7,6,2.85,WINE,.58)
            k.block(0,-1.74,3,5,2,1.51,BEAM)
            k.drum(0,-1.83,4.53,.55,1.5,BRASS,1.23)
        else:
            k.hall(0,3,14,8,7.7,WINE,3)
            for s in [-1,1]:
                k.block(s*8,5,.5,3,5,11,STONE,(2.2,4.1))
                k.block(s*8,5,11.5,3,5,4.72,BRASS,(.38,.38))
    elif key in ('campus','library','university'):
        k.block(0,-3,.51,12,6,.2,'86a446')
        if key=='campus':
            k.hall(0,5,16,7,6,SLATE)
            for x in [-10,10]:
                k.house(x,-1,6,6,4,SLATE,MARBLE,.49)
                k.tree(x,-6,.51,4.5)
        elif key=='library':
            k.house(0,6,19,7,8.2,'8f332a',MARBLE,.48,2)
            for s in [-1,1]:
                k.block(10*s,0,.5,4,9,5,STONE)
                k.block(10*s,-4.58,1,3.68,.23,4.11,BEAM)
                for j in range(3):
                    for i in range(5):
                        k.block(10*s-1.26+i*.63,-4.78,1.24+j*1.21,.47,.4,.9,
                                [JADE,BRASS,BRICK,BONE][(i+j)%4])
            k.block(0,-3,.69,8,3,1.7,OAK)
            for x in [-2,2]:
                k.block(x,-3,2.39,2,1.41,.31,BONE)
        else:
            for s in [-1,1]:
                k.house(8*s,5,8,7,8,SLATE,MARBLE,.48,2)
                k.house(10*s,-2,5,6,7.36,JADE,STONE,.5,2)
            k.block(0,6,.5,7.92,8,14.5,'d1a56e')
            clock(k,0,1.87,11.41,2.26)
            k.block(0,6,15,8.7,8.7,.87,BONE)
            k.block(0,6,15.87,8.39,8.39,6.87,JADE,(.41,.41))
            k.arch(0,1.6,.61,6.73,5.61,2.24,MARBLE)
    elif key=='nuclear':
        k.drum(0,3,.48,11,6.2,STONE,n=24)
        k.drum(0,3,6,11.5,.78,BRASS,n=24)
        k.dome(0,3,6.74,8.94,BONE)
        k.ring(0,3,.5,13.6,1.98,3.24,SLATE,.97)
        k.block(0,-9,.58,8,6,4.48,BONE)
        k.block(0,-12,1,5,.61,2.98,GLASS)
    elif key in ('commercial','market'):
        for x in [-9,9]:
            if key=='commercial':
                k.house(x,3,8,10,7.82,TILE,STONE,.5,2)
                stalls(k,x,-5.21,JADE)
            else:
                for j,c in enumerate([JADE,WINE,BRASS]):
                    stalls(k,x,5-j*5.41,c)
        if key=='market':
            stalls(k,0,7,WINE)
            for i in range(8):
                k.drum(i%3*2-2,i//3*2-3,.51,.71,1.94,OAK,1.02,8)
                k.oval(i%3*2-2,i//3*2-3,2.44,.86,.83,.66,[TILE,BRASS,LEAF][i%3],6)
        else:
            k.arch(0,7,0,11,9,3)
            k.flag(0,7,10,6)
            fountain(k,0,-2)
    elif key in ('museum','bank','opera','exchange'):
        roof={'museum':GLASS,'bank':SLATE,'opera':JADE,'exchange':GLASS}[key]
        k.steps(0,-7,.5,12,5,.48)
        k.hall(0,3,18 if key=='bank' else 14,10,8,roof,1.88)
        if key=='museum':
            k.block(0,4,13.61,8,5,1.82,'93cdda',(6,2.71))
            for x in [-10,10]:
                k.block(x,-3,.5,4,4,3,MARBLE)
                k.drum(x,-3,3.5,1.35,3.24,STONE,.76)
                k.oval(x,-3,7.13,.81,.91,1.21,BONE)
        elif key=='bank':
            k.block(-10,3,.5,6.37,8,14.8,STONE)
            k.roof(-10,3,15.51,7.5,9,3,SLATE,.18)
            clock(k,-10,-1,11.52,2.21)
            k.drum(0,-10,.5,3.21,.73,BRASS)
        elif key=='opera':
            k.dome(0,4,12.21,6.57)
            for s in [-1,1]:
                k.drum(s*10,1,.5,4.28,7.73,BRICK)
                for rise in [1.12,4.21,7.61]:
                    k.drum(s*10,1,rise,4.44,.34,MARBLE,n=18)
                for j in range(7):
                    with k.local(s*10,1,angle=(j-3)*.54*s):
                        k.opening(0,-4.17,1.46,1.43,2.47)
                        k.opening(0,-4.17,4.7,1.33,2.56)
                k.dome(s*10,1,8.31,4.36)
                k.flag(s*9,-5,.54,8)
        elif key=='exchange':
            for i in [-1,1]:
                highrise(k,i*10,3,6,8,11,SLATE,MARBLE)
            k.turn((0,3,12.5),[(4.47,0,SLATE),(4.53,.42,MARBLE),(4.11,.47,GLASS),
                   (4.11,2.94,GLASS),(4.42,3,BRASS),(4.42,3.56,MARBLE),
                   (3.79,3.61,SLATE),(2,4.57,JADE),(.98,4.82,BRASS)],24,'canvas')
            for i in range(16):
                a=i*tau/16
                k.beam((4.18*cos(a),3+4.18*sin(a),12.97),(4.18*cos(a),3+4.18*sin(a),15.5),.14,MARBLE,n=5)
            clock(k,0,-1.44,14.48,1.86)
            k.block(0,-5,4,13,.46,1.18,INK)
            for j in range(14):
                with k.local(light=1.72):
                    k.block(-5.82+j*.89,-5.28,4.24,.62,.17,.34+.32*abs(sin(j*1.45)),
                            'ffbe51' if j%3 else '42e6c3')
    elif key=='neighborhood':
        for j in range(3):
            for x in [-8,8]:
                k.house(x,7-j*6,7,5,11-j*2.73,[TILE,SLATE,WINE][j],MARBLE,.53,3-j)
        for j in range(3):
            k.tree((-1)**j*1.76,4-j*5,.51,6.13)
    else:
        raise ValueError(key)
