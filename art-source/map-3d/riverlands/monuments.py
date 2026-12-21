"""Stone, brick and timber monuments for the oblique map camera."""
from math import cos, pi, sin, tau

from atelier import BONE, BRASS, BRICK, INK, JADE, MARBLE, SLATE, STONE, TILE, WINE, tint
from skyline import grove

SAND='d5a567'
BLUE='235999'
IVORY='fff0cf'
MOSS='6e8d39'


def domain(k,desert=False):
    k.bank(19,16,'d7ad63' if desert else 'aca16b',False)
    if desert:
        k.drum(0,0,.06,17.9,.22,SAND,18.53,24,.81)
    else:
        k.block(0,0,.03,29,22,.45,'cbb691',tex='paving')
    for j in range(14):
        a=j*tau/14
        if abs(cos(a))<.26:continue
        x,y=16*cos(a),13.16*sin(a)
        if desert or j%3==1:
            for i in range(3):
                k.stone((x+i*.74,y-.47*i,.27),k.rng.uniform(.48,1.19),SAND if desert else STONE,.7,5)
        else:
            k.bush(x,y,.2,1.34)
            if j%3==0:k.cypress(x,y,.19,4.86+1.7*sin(a))


def stair(k,x,y,z,w,run,h,n,c=MARBLE):
    for j in range(n):
        k.block(x,y+run*(j+.5)/n,z+j*h/n-.28,w,run/n+.05,h/n+.28,c)
    for s in [-1,1]:
        u=x+s*w/2
        k.beam((u,y,z+.28),(u,y+run,z+h+.39),.39,STONE,n=4)


def pyramid(k,x,y,w,h,n):
    for j in range(n):
        a=w*(1-j/n)
        b=w*(1-(j+.94)/n)
        z=.29+j*h/n
        colour=tint(SAND,.94+.22*j/n+.08*sin(j*3.7))
        if j==n-1:colour=BRASS
        k.block(x,y,z,a,a,h/n+.01,colour,(b,b),'brick')
        if j>=n-2:continue
        for side in range(4):
            with k.local(x,y,z,side*pi/2):
                for i in range(round(a/2)):
                    f=(i+.45*(j%2))/round(a/2)-.5
                    k.face([(a*f,-a/2-.03,0),(a*f+.075,-a/2-.03,0),
                            (b*f+.075,-b/2-.03,h/n),(b*f,-b/2-.03,h/n)],'936842')


def giza(k):
    domain(k,True)
    pyramid(k,-2,3,20,18.7,16)
    pyramid(k,11.47,1,7.65,7.47,7)
    pyramid(k,-10.48,-10.24,6.48,5.91,6)
    with k.local(3,-9.13,.2,.55):
        k.block(0,0,0,6.85,9.41,.57,'b47c43',tex='brick')
        k.oval(0,.85,1.87,2.03,3.17,1.55,SAND)
        for s in [-1,1]:
            k.oval(s*1.38,-2.05,1.11,.65,2.3,.65,BONE)
            k.oval(s*1.54,2.34,1.51,1.04,1.51,1.03,SAND)
        k.block(0,-1.27,2.08,4.34,1.94,3.78,BRASS,(2.71,2.33))
        k.oval(0,-2.07,4.42,1.34,1.09,1.46,SAND)
        for s in [-1,1]:
            k.oval(s*.49,-3.04,4.71,.25,.15,.11,INK,5)
            for i in range(4):
                k.block(s*(1.78-i*.1),-2.31,2.61+i*.57,.63,.18,.23,BLUE)
        k.drum(0,-1.95,5.41,1.44,.54,BRASS)
        k.block(0,-3.13,3.96,.28,.49,.69,BONE)
    for i in range(8):
        k.block(-4+i*1.18,-10.1,.26,.94,4.62,.14,STONE,tex='paving')


def stonehenge(k):
    k.bank(19,16,'879340')
    for radius,n,height in [(12.7,22,8.15),(7.48,10,10.42),(3.74,7,3.46)]:
        def pillar(i):
            a=i*tau/n+.17
            return (radius*cos(a),.91*radius*sin(a),.42+height*(.89+.12*sin((i//2)*4.24)))
        for i in range(n):
            x,y,h=pillar(i)
            fallen=(n==22 and i in [13,14,18]) or (n==10 and i in (6,7))
            c=k.rng.choice(['8d8878','887d6c','aba28c','746e68','887e70'])
            if fallen:
                k.stone((x,y,.12),1.56,c,.56,6)
                continue
            w=1.46 if n>7 else .86
            with k.local(x,y,0,angle=i*tau/n):
                k.turn((0,0,0),[(w*1.19,-.5,'5a5546'),(w*1.16,1.4,c),
                       (w*.88,h*.78,c),(w*.89,h,tint(c,1.31))],7,'rock',.21,(.71,1))
                for j in range(3):
                    k.stone((.65,j-.68,.05),.54,MOSS,.75,5)
            if (n==22 and i not in (4,8,12,17)) or (n==10 and i%2==0):
                a,b,z=pillar((i+1)%n)
                k.beam((x,y,h-.21),(a,b,z-.21),1.12 if n==22 else 1.4,c,n=5)
    k.stone((0,0,.42),2.31,'798273',.41)
    for j in range(20):
        a=j*tau/20
        k.grass(14.91*cos(a),13.71*sin(a),0,2.24)


def terraces(k,key):
    maya=key=='chichen_itza'
    sun=key=='teotihuacan_sun_pyramid'
    domain(k,not maya)
    n,step,shrink,w=(9,1.54,1.85,25) if maya else (5,2.74,4.09,28) if sun else (3,4.76,5.85,27)
    c='cbb394' if maya else 'ac6444' if sun else 'cb8750'
    with k.local(0,0 if maya else 2.02,.32):
        for i in range(n):
            u=w-i*shrink
            d=u*(1 if maya else .82)
            v=u-shrink*.57
            k.block(0,0,i*step,u,d,step,c,(v,d-(u-v)),'brick')
            k.block(0,0,(i+1)*step-.18,v+.28,d-(u-v)+.28,.38,STONE if maya else SAND,tex='brick')
            if not maya:
                for side in range(4):
                    with k.local(angle=side*pi/2):
                        depth=d if side%2==0 else u
                        for j in [-3,-2,2,3]:
                            x=j*(u if side%2==0 else d)/8
                            k.beam((x,-depth*.5,i*step),(x,-depth*.5+(u-v)*.5,(i+1)*step),
                                   .27,'bc8657',n=4)
        h=n*step+.17
        if sun:
            k.block(0,0,h,6.65,5.3,.69,SAND)
            k.drum(0,0,h+.69,1.77,.58,WINE,n=8)
            stair(k,0,-16,.22,6.42,13.14,h,20,SAND)
            for s in [-1,1]:
                for j in range(4):
                    k.block(s*(5.72+j*1.76),-12,.15,1.44,3.76,1.1,TILE,(1.17,3.41))
        elif maya:
            k.block(0,0,h,6.97,6.97,4.41,STONE)
            k.block(0,0,h+4.41,7.52,7.52,.63,MARBLE)
            k.block(0,0,h+5.04,6.24,6.24,.98,STONE)
            for i in range(4):
                with k.local(angle=i*pi/2):
                    stair(k,0,-14.58,.06,4,11.6,h,24)
                    k.block(0,-3.52,h,3.2,.13,3.63,INK)
                    for s in [-1,1]:
                        k.column(s*.82,-3.64,h,3.64,.27)
                        k.block(s*1.97,-14.23,.26,1.03,2.6,1.24,STONE)
                        k.oval(s*1.97,-15.18,1.43,.72,1.07,.56,MARBLE)
        else:
            k.house(0,.52,9.65,7.42,4.18,BLUE,SAND,h)
            stair(k,0,-17,.09,4.44,9,6.28,11,SAND)
            stair(k,0,-8,6.36,4.44,5.54,h-6.36,12,SAND)
            for s in [-1,1]:
                with k.local(0,-9,.18,angle=-s*pi/2):
                    stair(k,0,-13,.12,3.14,11,6.23,12,SAND)
            k.block(0,-9,4.33,5.73,3.52,2.11,STONE)
            for x in [-2,2]:k.block(x,-9,6.43,1.15,2.36,2.17,BLUE)


def gardens(k):
    domain(k)
    for j in range(3):
        w=26-j*6.9
        z=.5+5.11*j
        k.block(0,0,z,w,w*.8,4.39,'a46a45',tex='brick')
        k.block(0,0,z+4.39,w+1,w*.8+1,.54,SAND)
        k.block(0,0,z+4.92,w+.6,w*.8+.6,.24,MOSS,tex='grass')
        for i in range(4):
            with k.local(angle=i*pi/2):
                d=w*(.4 if i%2==0 else .5)
                n=6-j*2 if i%2==0 else 5-j
                pitch=w*(1 if i%2==0 else .8)/n
                for m in range(n):
                    x=pitch*(m+.5-n/2)
                    k.opening(x,-d-.08,z,pitch*.69,3.67,True)
                    if (m+i)%2==0:
                        k.bush(x,-d+.25,z+5.1,1.81)
                        for f in [-.69,0,.69]:
                            k.oval(x+f,-d-.55,z+4.71,.66,.46,1.4+f,'579139',5,.2)
                k.block(0,-d-.1,z+4.12,w*(1 if i%2==0 else .8),.35,.32,BLUE)
        for s in [-1,1]:
            grove(k,s*(w/2-1.34),1.71,z+5.13,5.96)
            k.cypress(s*(w/2-1.26),-w*.28,z+5.07,4.48)
    k.house(0,.83,7.12,5.8,3.84,JADE,BONE,15.62)
    for j in range(3):
        z=16.02-5.1*j
        y=-5.81-j*2.84
        k.block(0,y,z-5.14,2.44,.53,5.19,'55cfe0',tex='canvas')
        k.block(0,y-1.51,z-5.13,2.45,3.1,.1,JADE,tex='canvas')
        for x in [-.86,.11,.72]:
            k.beam((x,y-.32,z),(x,y-.44,z-5.01),.11,BONE,n=4)
            k.oval(x,y-.6,z-4.88,.47,.41,.34,'c5f9f0',6)


def temple(k,key):
    domain(k)
    if key=='greatlibrary':
        k.hall(0,6,18,9,8,JADE)
        for s in [-1,1]:
            with k.local(s*11,0,.23,s*pi/2):
                k.hall(-2,0,15,6,5,TILE)
            k.block(s*10,-9,.41,4.82,5.28,7.22,MARBLE)
            k.dome(s*10,-9,7.63,2.39,BLUE)
            k.opening(s*10,-11.73,.81,2.59,4.61,True)
        k.block(0,-5,.51,11,7.8,.41,BONE)
        k.block(0,-5,.93,10,6.9,.19,JADE,tex='canvas')
        k.drum(0,-5,1.11,1.52,.63,MARBLE)
        k.column(0,-5,1.73,3.21,.46)
        k.oval(0,-5,5.21,.94,.94,.94,BRASS)
    elif key=='oracle':
        for j in range(19):
            a=j*tau/19
            k.stone((11*cos(a),3+8*sin(a),2.19),3.62,'a38d70',1.39,7)
        k.block(0,3,.35,23,18,6.27,STONE,(21,16))
        k.hall(0,3,14.44,11.78,6.56,TILE,6.51)
        stair(k,-4,-14,.36,5,7.4,3.56,8)
        k.block(0,-7.78,0,15,3.8,3.98,STONE)
        stair(k,3,-8.71,3.86,4.59,4.93,3.81,8)
        for i in [-1,1]:
            for j in range(4):k.cypress(i*(12+.48*j),-7+5*j,.11,9.6+j*2)
    elif key=='parthenon':
        for j in range(4):
            k.block(0,0,.2+.55*j,21-j,27-j,.61,MARBLE)
        k.block(0,0,2.44,10.6,15.8,9.31,'ae805b')
        for s in [-1,1]:
            for i in range(8):k.column(s*(i-3.5)*2.26,s*10.34,2.46,9.63,.64)
            for i in range(1,10):k.column(s*7.91,(i-5)*2.07,2.46,9.63,.64)
            k.face([(-9,s*11.44,13.63),(9,s*11.44,13.63),(0,s*11.44,17.53)],SAND)
            for x in range(-5,6):
                k.oval(x*1.14,s*11.5,14.52,.39,.34,1.13-abs(x)*.14,IVORY,6)
            for end in [-1,1]:
                k.beam((9*end,s*11.52,13.62),(0,s*11.52,17.58),.33,MARBLE,n=5)
        k.block(0,0,12.09,17.47,22.17,1.24,STONE)
        k.block(0,0,13.32,18.51,23,.46,IVORY)
        with k.local(angle=pi/2):
            k.roof(0,0,13.94,23.21,18.63,3.67,TILE,.98)
    else:
        k.drum(0,3,.5,11.78,9.84,'bd6c4b',n=32)
        for j in range(18):
            with k.local(0,3,0,tau*j/18):
                k.opening(0,-11.83,1,2.47,5.41)
        k.drum(0,3,9.9,12.32,.74,STONE,n=32)
        for j in range(6):
            k.ring(0,3,10.64+j*.68,11.53-j*.43,.72,.79,'ae8b62',n=32)
        k.turn((0,3,13.7),[(9.46,0,JADE),(8.31,1.84,'468b8b'),(6.45,3.39,'578e8c'),
               (4.06,4.28,'61918b'),(2.12,4.74,BRASS),(1.7,4.91,BONE),(1.69,4.17,INK)],32,'slate')
        k.hall(0,-8.98,15.49,9,8.02,TILE)
        k.steps(0,-16,.05,16,4,.34)


def arena(k):
    domain(k)
    k.drum(0,0,.23,17.61,1.11,SAND,n=40,squash=.76)
    for j in range(6):
        k.ring(0,0,1.34,9.68+j*1.07,1.23,1+j*1.13,STONE,.73,40)
    for row in range(3):
        z=1.33+row*4.83
        for i in range(26):
            if row>0 and 16<=i<=17+row*2:continue
            a=i*tau/26
            with k.local(16.26*cos(a),12.42*sin(a),z,a+pi/2+.13*sin(2*a)):
                w=3.2+.92*sin(a)**2
                # Fill the spandrels up to the cornice but keep the arches open.
                for j in range(7):
                    def edge(t,y):
                        return (w*.33*cos(t),y,2.39+1.21*sin(t))
                    u,v=pi*j/7,pi*(j+1)/7
                    for side in [-1.21,1.21]:
                        l,r=edge(u,side),edge(v,side)
                        k.face([l,r,(r[0],side,4.21),(l[0],side,4.21)],
                               tint('d2af83',1+.1*(j%2)),'brick')
                    k.face([edge(u,-1.21),edge(v,-1.21),edge(v,1.21),edge(u,1.21)],'967858')
                for s in [-1,1]:
                    k.block(s*w*.44,0,0,w*.23,2.43,4.21,'d6ad7e')
                k.block(0,0,4.21,w+.36,2.68,.62,MARBLE)
                k.block(-w*.45,-1.21,.06,.42,.39,4.15,BONE)
                if row==2:
                    k.block(0,0,4.87,w+.15,2.35,2.26,STONE)
                    k.block(0,-1.22,5.6,.82,.13,.97,INK)
                    k.block(0,0,7.13,w+.33,2.63,.34,MARBLE)
    for i in range(10):
        a=i*tau/10
        k.beam((9*cos(a),6.58*sin(a),2.43),(14.62*cos(a),10.87*sin(a),8.4),.31,MARBLE,n=4)


def pagoda(k,key):
    domain(k)
    if key=='temple_of_heaven':
        k.block(0,-9,.3,5.94,13,.64,WINE)
        for j in range(3):
            r,z=13-1.51*j,.51+j*1.38
            k.drum(0,2,z,r,1.38,IVORY,n=32)
            k.ring(0,2,z+1.38,r,.29,.84,STONE,n=32)
            for i in range(24):
                a=i*tau/24
                k.drum(r*cos(a),2+r*sin(a),z+1.31,.23,1.37,IVORY,n=5)
        stair(k,0,-14,.39,5.73,9.37,4.61,11)
        for j in range(3):
            z,r=[(4.64,10.91),(13.63,8.51),(20.42,6.57)][j]
            h=5.41 if not j else 3.2
            k.drum(0,2,z,r*.72,h,BLUE,n=24)
            for i in range(20):
                a=tau*i/20
                k.drum(.72*r*cos(a),2+.72*r*sin(a),z,.36,h,WINE,n=6)
            k.drum(0,2,z+h-.83,r*.83,.69,JADE,n=24)
            top=4.22 if j<2 else 6.4
            k.turn((0,2,z+h-.32),[(r*.81,0,WINE),(r,.41,BRASS),(r,.76,BLUE),
                   (r*.77,1.27,BLUE),(r*.49,top*.61,'356caa'),(r*(.34 if j<2 else .09),top,BLUE)],32,'slate')
            for i in range(24):
                a=tau*i/24
                k.beam((r*cos(a),2+r*sin(a),z+h+.4),(.77*r*cos(a),2+.77*r*sin(a),z+h+.98),.096,'6093c4',n=3)
        k.turn((0,2,29.61),[(1.21,0,BRASS),(.51,1.51,BONE),(.91,2.23,BRASS),(.08,3.51,BRASS)],12)
    else:
        k.block(0,2,.44,19,16,2.13,STONE)
        for j in range(7):
            w,z=13.4-1.18*j,2.51+4.1*j
            k.block(0,2,z,w,w,3.59,'d7a762',(w-.67,w-.67),'brick')
            k.block(0,2,z+3.43,w+1.13,w+1.13,.47,SAND)
            k.block(0,2,z+3.9,w+1.52,w+1.52,.49,'966843',(w-.4,w-.4))
            for side in range(4):
                with k.local(0,2,z,side*pi/2):
                    k.opening(0,-w/2,0,1.6,2.76)
                    for s in [-1,1]:
                        k.block(s*w*.32,-w/2+.08,0,.44,.43,3.51,STONE)
        k.roof(0,2,31.12,6.86,6.83,2.14,SLATE,.12)
        k.drum(0,2,32.82,.47,2.52,BRASS,.09)
        for x in [-11,11]:
            with k.local(x,0,.24,pi/2):
                k.house(0,0,14,5,3.78,SLATE,WINE)
        k.arch(0,-10,.37,7,4.25,2.86,WINE)
        k.roof(0,-10,5.36,9.23,4.74,2.33,JADE)


def monument(k,key):
    if key=='pyramids':giza(k)
    elif key=='stonehenge':stonehenge(k)
    elif key in ('chichen_itza','great_ziggurat','teotihuacan_sun_pyramid'):terraces(k,key)
    elif key=='hanging_gardens':gardens(k)
    elif key in ('greatlibrary','parthenon','oracle','pantheon_rome'):temple(k,key)
    elif key=='colosseum':arena(k)
    elif key in ('dayan_pagoda','temple_of_heaven'):pagoda(k,key)
    else:raise ValueError(key)
