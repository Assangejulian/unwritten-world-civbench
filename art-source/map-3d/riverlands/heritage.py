"""Civilization landmarks. Standalone districts and the smaller city gate pieces."""
from math import cos, pi, sin, tau

from atelier import BEAM, BONE, BRASS, BRICK, INK, JADE, MARBLE, OAK, SLATE, STONE, TILE, WHEAT, WINE
from harbour import _cutter, _pier, _quay, _tender
from monuments import stair
from skyline import grove
from towns import clock, stalls

AZURE='206798'
CYAN='38a3ac'
PALM='719735'
HONEY='dfa965'
RED='b83623'
MILK='fff3d8'
SHADE='635f61'
TURF='80a45c'


def pavilion(k,x,y,z,w,d,h,roof,wall,hip=.55):
    k.block(x,y,z-.41,w+1.6,d+1.6,1.01,STONE)
    k.block(x,y,z+.54,w*.81,d*.82,h-.54,wall,tex='wood')
    for side in range(4):
        a,b=(d,w) if side%2 else (w,d)
        with k.local(x,y,z,side*pi/2):
            n=max(3,int(a/2.6))
            for i in range(n+1):
                u=a*(i/n-.5)
                k.drum(u,-b*.5,.53,.21,h-.31,RED if wall!=MILK else INK,n=6)
                k.block(u,-b*.5,h-.77,.86,.91,.41,JADE if wall!=MILK else SHADE)
                k.block(u,-b*.5,h-.34,1.22,1.32,.38,BRASS if roof==BRASS else BEAM)
                if i<n:
                    v=u+a/(2*n)
                    k.block(.81*v,-b*.413,1,.57*a/n,.14,h*.56,INK)
                    for s in (-1,1):k.block(.81*v+s*.22,-b*.43,1,.09,.09,h*.56,HONEY)
            k.block(0,-b*.5,.99,a+.27,.26,.19,WINE)
    k.roof(x,y,z+h,w+3.6,d+3.34,h*.61,roof,hip)
    # Curled corner rafters pick up gold at the tip.
    for s in (-1,1):
        for v in (-1,1):
            a=(x+s*(w/2+1.76),y+v*(d/2+1.7),z+h+.14)
            b=(a[0]+s*.61,a[1]+v*.51,a[2]+.91)
            k.beam(a,b,.23,BRASS,.11,5)
            k.oval(*b,.19,.19,.26,BRASS,5)


def east(k,key):
    fort=key in ('great_wall_bastion','tenshu_keep')
    k.court(18,14)
    if fort:
        japan=key=='tenshu_keep'
        k.block(0,0,0,20,16,6.2,SHADE,(16,12),'brick')
        for s in [-1,1]:
            with k.local(12.1*s,-1,0,-s*.41):
                k.block(0,0,-1,12,5,5.5,STONE,(11,3.8),'brick')
                k.block(0,0,4.48,11,4,.44,SHADE)
                for i in range(7):
                    for t in [-1,1]:k.block(i*1.63-4.94,1.66*t,4.86,1.06,.63,1.31,STONE)
        if japan:
            for i in range(4):
                pavilion(k,0,1,6.14+i*5.15,15-i*2.6,11-i*1.75,4.33,SLATE,MILK,.67)
            k.face([(-5.4,-4.63,15.4),(5.4,-4.63,15.4),(0,-4.63,19.87)],MILK)
            for s in [-1,1]:
                k.face([(s*5.4,-4.63,15.4),(s*5.4,-1.8,15.4),(0,-1.8,19.87),(0,-4.63,19.87)],SLATE,'slate')
                k.beam((s*5.4,-4.63,15.4),(0,-4.63,19.87),.37,SLATE,n=5)
                k.block(s*.66,-4.69,16.31,.58,.19,1.64,INK)
                k.beam((1.72*s,1,28.64),(2.53*s,1,29.73),.31,BRASS,.13,5)
        else:
            k.block(0,0,5.9,16,12,6.4,'9f8970',(15,11),'brick')
            for i in [-1,0,1]:k.opening(i*4.27,-6,7.38,2.16,3.53)
            for j in range(10):
                for s in [-1,1]:k.block(j*1.64-7.34,5.32*s,12.23,1.12,.64,1.3,STONE)
            pavilion(k,0,1,12.28,10,7,4.76,SLATE,WINE)
            k.flag(6,3,12.31,9,RED)
        k.opening(0,-7.84,.22,4.91,5.22,True)
        k.steps(0,-11,.03,6,4,.25)
        return
    hall=key=='mingtang_hall'
    school=key=='jiphyeonjeon'
    embassy=key=='honglu_pavilion'
    roof=BRASS if hall else '536b83' if school else '635967' if embassy else SLATE
    if key=='salt_iron_office':
        # A salt store, two kiln stacks and an open casting yard.
        pavilion(k,-5,6,.48,15,7,5,roof,'d5b184')
        with k.local(-11,-4,.22,-pi/2):
            pavilion(k,0,0,0,9,4,3.62,roof,'d5b184')
        for x,y,h in [(7,4,13.7),(11,-3,9.3)]:
            k.turn((x,y,.12),[(4,0,SHADE),(3.82,2,BRICK),(3.5,4.5,BRICK),
                     (2.36,h-2,'7a4131'),(2.74,h-1,BEAM),(2.62,h,'563832'),
                     (1.95,h,INK),(1.76,h-1.6,INK)],12,'brick')
            for z,r in [(3.92,3.59),(h-3,2.82)]:
                k.drum(x,y,z,r,.53,INK,n=12)
            k.block(x,y-3.53,.41,2.76,.74,2.68,INK)
            with k.local(light=1.9):
                k.block(x,y-3.96,.52,1.9,.22,1.89,'ff8138')
                k.drum(x,y,h-1.5,1.76,.23,'f06a25')
        for i in range(3):
            x=-5.72+i*2.74
            k.drum(x,-7,.04,1.26,1.82,'98522d',1.31,9)
            k.oval(x,-7,1.92,1.31,1.31,.89,MILK,7)
        for i in range(6):
            k.block(3+i%2*1.93,-10+i//2*1.11,.08,1.7,.94,1.22,SHADE,(1.24,.47))
        return
    if hall:
        for i in range(3):
            k.drum(0,2,i*.77,14-i,1,MARBLE,14-i,12,.83)
        pavilion(k,0,2,2.54,17,13,5.8,roof,WINE,.41)
        pavilion(k,0,2,9.78,11.6,9,5.32,roof,WINE,.29)
        k.turn((0,2,16),[(3.71,0,RED),(3.7,3.38,WINE),(6.2,3.9,BRASS),(4.14,4.47,BRASS),
                          (1.1,8.16,BRASS),(.29,10,BONE)],12,'tiles')
        stair(k,0,-14,.11,5.2,7.3,2.91,9)
    else:
        pavilion(k,0,5,.48,18,9,6.3,roof,'eddaa7' if school else 'fff1d4' if embassy else WINE)
        if embassy:
            # Raised gilt chiwen sit directly on the two ends of the main ridge.
            with k.local(finish='gilt'):
                for s in (-1,1):
                    with k.local(5.97*s,5,10.62):
                        k.block(0,0,0,.95,.75,1.16,BRASS,(.53,.46))
                        k.beam((0,0,.87),(.55*s,0,1.84),.34,BRASS,.09,6)
            k.block(0,.24,5.91,18.61,.51,.56,WINE)
            k.block(0,-.04,5.46,3.41,.24,.89,BRASS)
            k.block(0,-.18,5.54,3.12,.13,.72,INK)
        for s in [-1,1]:
            with k.local(12*s,-3,.27,s*pi/2):
                pavilion(k,0,0,0,11,4.1,3.71,roof,'f0d39f')
        k.steps(0,-2,.09,6,3,.31)
        if school:
            pavilion(k,0,-9,.37,6,3.92,3.67,roof,WINE)
            # Painted eaves and pale stone approach steps.
            for width,y,z in [(18,.26,6.05),(6,-11.15,3.37)]:
                k.block(0,y,z,width+.76,.47,.31,'296168')
                k.block(0,y-.24,z-.11,width+.87,.12,.13,'e09951')
                for i in range(-width//2,width//2+1):
                    k.block(i,y-.21,z+.03,.36,.23,.22,'80b3a1' if i%2 else RED)
            for i in range(3):
                k.block(0,-12.61+.45*i,.12,4.64,.51,.19*(i+1),MILK)
            for s in [-1,1]:grove(k,s*7,-7,.11,5)
        else:
            k.block(0,-6,.12,13,6,.3,JADE)
            for x in range(-6,7):k.block(x,-6,.41+1.26*cos(x/4),1,2.3,.29,RED)
            for s in [-1,1]:
                k.flag(s*7,-3,.24,6.81,RED)
                k.block(s*5.8,-10,.18,3.91,3.7,4.32,WINE)
                k.roof(s*5.8,-10,4.5,5.32,4.87,2.67,roof)
                k.block(s*5.8,-10,6.3,2.82,2.16,1.57,RED)
                k.roof(s*5.8,-10,7.87,4.69,3.56,1.92,BRASS)
                with k.local(light=1.1):
                    k.oval(s*4.94,-11.92,3.42,.52,.52,.81,'ff8041')
            k.block(0,-10,3.56,8.6,1.32,.77,RED)
            k.roof(0,-10,4.33,9.1,3.34,1.34,roof)
    for s in [-1,1]:k.cypress(14*s,7,.09,7)


def west(k,key):
    k.court(18,15)
    if key=='triumphal_forum':
        for i in range(4):k.block(0,0,.38*i,28-i*.8,16-i*.8,.39,MARBLE)
        k.arch(0,0,1.54,11,12,6.3,MARBLE)
        for s in [-1,1]:
            k.arch(8*s,0,1.54,6.5,8,5.6,STONE)
            k.block(8*s,0,9.51,6.53,5.68,3.9,STONE)
            for u in [5.12,10.77]:k.column(u*s,-3.42,1.42,12.1,.54)
            for side in (-1,1):
                k.block(8*s,side*2.91,10.75,3.95,.34,2.21,WINE)
                k.oval(8*s,side*3.11,11.89,.85,.14,.89,BRASS)
            k.flag(s*12,-5.32,1.23,9.17,WINE)
        # The metal rim follows the intrados. Leave all three spans open.
        with k.local(finish='gilt'):
            for x,r,h,depth in [(0,4.07,9.58,3.27),(-8,2.4,7.2,2.9),(8,2.4,7.2,2.9)]:
                for j in range(10):
                    a,b=j*pi/10,(j+1)*pi/10
                    k.beam((x+r*cos(a),-depth,h+r*sin(a)),(x+r*cos(b),-depth,h+r*sin(b)),.24,BRASS,n=5)
        for j,c in enumerate([MARBLE,BRASS,STONE,MARBLE]):
            k.block(0,0,13.4+j*.6,24+sin(j*2),7.66,.64,c)
        k.block(0,0,15.66,13,7,3.12,MARBLE)
        k.block(0,-3.53,16,11,.18,2,BRASS)
        for j in range(3):k.block(0,-3.66,16.58+j*.48,7-j,.18,.15,BEAM)
        # Crossed wings, a bronze victory wreath and paired legion standards.
        k.block(0,0,18.77,13.7,7.73,.63,STONE)
        k.block(0,0,19.39,6.4,3.84,.73,INK)
        with k.local(finish='patina'):
            for j in range(16):
                a,b=j*pi/8,(j+1)*pi/8
                k.beam((2.3*cos(a),0,22.31+2.3*sin(a)),(2.3*cos(b),0,22.31+2.3*sin(b)),.49,JADE,n=6)
            for s in (-1,1):
                for j in range(4):
                    k.beam((1.73*s,0,20.43+j*.56),(s*(4.65+j*1.22),0,20.97+j*1.63),.61,JADE,.12,6)
        for s in (-1,1):
            k.cypress(s*13,5,.14,9)
            k.block(9.1*s,0,15.81,3.82,3.82,1.05,STONE)
            k.drum(s*9.1,0,16.81,.86,3.31,JADE,1.4,n=8)
            k.oval(s*9.1,0,20.44,1.35,1.35,1.21,BRASS)
    elif key=='acropolis_odeon':
        k.drum(0,-4,.01,9,.59,'d9aa76',n=30)
        for j in range(9):
            k.ring(0,-4,.34+j*.79,7.72+j*1.16,1.22,.88,MARBLE if j%2 else STONE,1,32,pi)
        for i in range(15):
            a=(i+.5)*pi/15
            with k.local(17.34*cos(a),-4+17.34*sin(a),0,a-pi*.5):
                k.arch(0,0,0,3.52,9.18,1.82,'d0a878')
                k.block(0,0,9.05,3.77,2.13,.66,MARBLE)
        k.block(0,-7,.43,15,4,.56,TILE)
        for s in [-1,1]:
            k.column(s*7,-7,1,4)
            k.flag(s*10,-7,.17,6.81,WINE)
    elif key=='ptolemaic_mouseion':
        k.hall(0,3,19,11,7.4,TILE)
        k.drum(0,4,9,5,5.1,STONE,5.4,16)
        k.dome(0,4,14,5.6,AZURE)
        for s in [-1,1]:
            for j in range(6):k.column(s*12,6-j*2.7,.11,5.5,.44)
            k.roof(s*12,-1,5.55,3.42,17,1.48,TILE)
            k.cypress(s*8,-7,.11,6)
        with k.local(0,-6,4,0,finish='gilt'):
            k.drum(0,0,-4,1.1,3,STONE)
            for i in range(3):
                pts=[(3*cos(t),3*sin(t)*cos(i),3*sin(t)*sin(i)) for t in [j*tau/18 for j in range(19)]]
                for a,b in zip(pts,pts[1:]):k.beam(a,b,.121,BRASS,n=4)
            k.oval(0,0,0,.89,.89,.89,CYAN,8)
    else:
        k.hall(0,4,18,9,6.2,TILE)
        for s in [-1,1]:
            k.house(s*12,-4,5.16,12,4.3,TILE,STONE)
            k.flag(s*8,-7,.25,8,'346693')
        for i in range(6):
            k.drum(-5+i*2,-6,.12,.74,1.15,STONE,n=8)
            k.drum(-5+i*2,-6,1.28,.53,.65,BRASS,n=8)
        k.block(0,-10,.14,11,1.7,.42,MARBLE)


def pillar(k,x,y,z,h,lotus=False):
    for i in range(3):
        k.block(x,y,z+i*.68,5-i,5-i,.72,STONE)
    if lotus:
        k.drum(x,y,z+2,1.6,h-3,'e7b265',1.09,16)
        k.turn((x,y,z+h-1),[(1.12,0,HONEY),(2.34,2,BRASS),(2.59,2.3,MARBLE)],16)
        for j in range(4):
            with k.local(x,y,z+h+1.24,j*pi/2):
                k.oval(0,-.93,1,.86,1.37,1.76,HONEY)
                k.oval(0,-1.68,2.51,1.08,.88,1.14,BRASS)
                k.oval(0,-2.33,2.32,.61,.49,.45,BONE,6)
                for s in [-1,1]: k.oval(s*.44,-1.94,.41,.24,.38,.53,HONEY,5)
    else:
        k.block(x,y,z+2,3.25,3.25,h-2,'e1ad61',(2.09,2.09))
        k.block(x,y,z+h,2.12,2.12,2.61,BRASS,(.09,.09))
        for s in range(4):
            with k.local(x,y,z,s*pi/2):
                for j in range(9):
                    u=(h-4)*j/9
                    k.block(0,-1.65+.57*u/(h-2),3+u,.51+.41*sin(j*4)**2,.16,.33,'a15b36')


def south(k,key):
    k.court(17,14)
    if key=='maurya_stepwell':
        k.block(0,0,.01,13,9,.26,CYAN)
        k.block(0,0,.28,8,6,.16,'158fa3')
        for i in range(6):
            for s in [-1,1]:
                k.block(s*(6+i*1.38),0,.12,1.44,9+i*2.53,1.04+i*.88,STONE)
                for d in [-1,1]:
                    k.block(s*(3.1+.64*i),d*(4.31+i*1.27),.1,6.24+i*1.29,1.32,1.07+i*.88,HONEY)
            for j in range(7):k.block(0,-4.04-i*1.25-j*.17,.29+i*.88,4-j*.17,.27,.17+.122*j,MARBLE)
        for x in [-10,0,10]:
            for v in [-1,1]:k.column(x+v*1.91,9,5.46,4.64,.32)
            k.roof(x,9,10,5,3,2,RED,.24)
        for s in (-1,1):
            for i in range(4):
                with k.local(11*s,i*4.31-7,4.64,s*pi/2):
                    k.arch(0,0,0,3.8,3.14,1.42,HONEY)
                    k.block(0,0,3.07,4.03,1.71,.35,MILK)
    elif key=='mortuary_temple':
        for s in [-1,1]:
            k.block(6*s,3,.04,9.8,9.2,13.6,HONEY,(8.52,7.31),'brick')
            k.block(6*s,3,13.55,9.51,8.32,.88,MARBLE)
            for j in range(7):
                k.block(6*s,-1.61+.127*j,.72+1.81*j,6.38,.17,.28,AZURE if j in (1,5) else BRASS)
            for u in range(4):k.column(11*s,-9+u*3,.21,6.34,.73)
            pillar(k,s*5,-6,.01,9.22)
            grove(k,s*14,-3,.21,7.91)
        k.block(0,0,9.04,7,3.12,1.46,MARBLE)
        k.block(0,2,.12,4.3,2.41,9,INK)
    else:
        lotus=key=='edict_pillar'
        for j in range(4):k.drum(0,0,.51*j,10-j,.59,MARBLE,n=24)
        pillar(k,0,0,2.04,18 if lotus else 22,lotus)
        for j in range(12):
            a=j*tau/12
            if j not in (3,9):
                k.bush(12*cos(a),9.7*sin(a),.21,1.94)
        if not lotus:
            for s in [-1,1]:
                k.oval(s*7,-6,1.44,1.89,3.18,1.24,HONEY)
                k.oval(s*7,-7.6,3.34,1.34,1.42,1.86,BRASS)
                k.oval(s*7,-8.41,3.11,.99,.89,1.25,STONE)
        else:
            k.ring(0,0,.34,13.1,.41,.77,BRASS,.73,28)


def court(k,key):
    garden=key=='pairidaeza_garden'
    madrasa=key=='ayyubid_madrasa'
    bazaar=key=='grand_bazaar'
    k.court(18,15)
    k.block(0,-2,.1,2.83,22,.26,CYAN)
    k.block(0,-3,.14,27,1.66,.21,CYAN)
    k.drum(0,-3,.14,4.6,.38,MARBLE,n=16)
    k.drum(0,-3,.52,4.16,.18,CYAN,n=16)
    k.drum(0,-3,.7,.86,2.22,BRASS,.41)
    k.drum(0,-3,2.87,1.27,.27,MARBLE)
    for s in [-1,1]:
        if garden:
            for j in range(2):
                x,y=s*9.1,-8.27+j*10.1
                k.block(x,y,.08,9.7,6.41,.86,PALM)
                k.block(x,y,1,8.42,5.34,.24,'8cb14d')
                for i in range(6):
                    k.oval(x-3.32+i*1.34,y-1.49,1.61,.73,.87,.52,'dc5141' if j else WHEAT,6)
                k.cypress(x+2*s,y,.76,7.3)
                k.cypress(x-2*s,y,1.1,5.62)
        else:
            for j in range(5):
                with k.local(s*12.54,8-j*4,.14,s*pi/2):
                    k.arch(0,0,0,4.19,5.74,3.41,HONEY)
                    k.block(0,0,5.67,4.19,3.7,.82,SLATE if bazaar else JADE)
                    if bazaar:
                        k.turn((0,0,6.3),[(2,0,'675e60'),(1.82,1.03,'a5a0a2'),(1.05,1.86,'c5b7a8'),(.22,2.3,BRASS)],10)
            if madrasa:
                k.drum(s*11,7,2,1.58,15.4,HONEY,1.01,12)
                for z in [8,12,16.7]:k.drum(s*11,7,z,1.97,.78,AZURE,1.62,16)
                k.drum(s*11,7,17.41,1.41,4,CYAN,.14,12)
            elif bazaar:stalls(k,7*s,-8,RED if s>0 else '384b85')
            else:k.cypress(s*9,-7,.16,8)
    if garden:
        for i in [-1,1]:
            for j in [-1,1]:k.column(3*i,7+3*j,.19,6.41,.42)
        k.block(0,7,6.3,7.7,7.7,.77,MARBLE)
        k.dome(0,7,6.93,3.68,CYAN)
    else:
        k.block(0,7,.2,18,8,8.1,HONEY)
        k.block(0,7,8.24,18.51,8.64,.68,MILK)
        k.dome(0,7,8.87,5.21,AZURE if madrasa else '827782' if bazaar else BRASS)
        for i in [-1,1]:k.opening(i*6,3,1,2.16,4.76)
        k.arch(0,2,.17,7,9.46,2.73,AZURE)
        k.opening(0,3.12,.18,4.17,6.51,True)
        if not bazaar and not madrasa:
            for i in [-2,-1,1,2]:k.column(4*i,2.32,.14,8.12,.42)


def caravan(k,key):
    if key=='suguba_market':
        k.bank(18,14,'c79552',False)
        for x,y,z in [(-8,5,8),(0,6,12),(8,4,8)]:
            k.block(x,y,0,8.24,7,z,'cf814a',(6.95,6.34),'brick')
            for i in range(4):
                k.block(x+1.73*i-2.6,y-3.31,.04,.85,1,z+1.27,'eb975b',(.42,.74))
                for j in range(3):k.beam((x+1.73*i-2.6,y-3.42,2+j*2),(x+1.73*i-2.6,y-4.57,2+j*2),.15,BEAM,n=5)
            k.opening(x,y-3.55,.21,1.72,4.1,True)
        for i in [-1,0,1]:stalls(k,i*8,-6,[WINE,AZURE,WHEAT][i])
    elif key=='inca_tambo':
        for i in range(4):
            k.block(0,2*i,.01,33-3*i,24-3*i,1.45+i*1.56,'978470',tex='brick')
            k.block(0,2*i,1.45+i*1.56,33-3*i,24-3*i,.32,TURF)
        for j in [-1,0,1]:k.house(7*j,6,5.14,6,5,WHEAT,STONE,6.46)
        for s in [-1,1]:k.house(8*s,-5,6,4.62,3.74,WHEAT,'b39c73',3.28)
        stair(k,0,-12,.12,4,14.71,6.56,16)
    else:
        steppe=key=='mongol_ordu'
        k.bank(18,15,'9da74c',False)
        for i in range(32):
            a=i*tau/32
            if abs(a-1.5*pi)<.18:continue
            x,y=16*cos(a),13*sin(a)
            k.beam((x,y,-.3),(x,y,3.21),.36,BEAM,.23,5)
        for i in range(32):
            a=i*tau/32
            if abs(a-1.5*pi)<.26:continue
            for z in [1,2]:k.beam((16*cos(a),13*sin(a),z),(16*cos(a+tau/32),13*sin(a+tau/32),z),.19,OAK,n=4)
        for x,y,r in [(0,4,6.67),(-9,-4,3.67),(9,-4,3.67),(-11,4,2.89),(11,4,2.89)]:
            if steppe:
                k.turn((x,y,.14),[(r,0,BEAM),(r,r*.73,BONE),(r*1.09,r*.78,RED),
                                   (r*1.08,r*.85,MILK),(r*.29,r*1.44,BONE),(r*.23,r*1.59,BRASS)],16,'canvas')
                k.ring(x,y,r*.51,r*1.02,.13,.35,AZURE,n=16)
                for i in range(12):
                    a=i*tau/12
                    k.beam((x+r*1.06*cos(a),y+r*1.06*sin(a),r*.91),
                           (x+r*.29*cos(a),y+r*.29*sin(a),r*1.47),.066,RED,n=3)
            else:
                k.turn((x,y,.13),[(r,0,BEAM),(r,.41*r,WHEAT),(.82*r,.86*r,OAK),
                                   (.47*r,1.24*r,WHEAT),(.11*r,1.41*r,BEAM)],14,'reed')
                for i in range(4):k.ring(x,y,r*(.44+.14*i),r*(1-.061*i),.18,.17,BEAM,n=14)
            k.opening(x,y-r+.07,.08,1.27,r*.58,True)
        for s in [-1,1]:k.flag(s*5,-8,.08,8.67,AZURE if steppe else RED)


def north(k,key):
    if key=='royal_dockyard':
        _quay(k,0,7,32,10)
        for s in (-1,1):
            _pier(k,(s*9,3),(s*9,-11),2.82,True)
            k.house(s*9,7.5,8,6,6,SLATE,BRICK,1.03)
        with k.local(0,-6,.19,.18,.83):_cutter(k)
        with k.local(13,-5,.15,pi/2,.69):_tender(k,WINE)
        k.arch(0,4,1,6.6,8.4,2.41,MARBLE)
        k.flag(0,4,9.21,8.87,WINE)
    else:
        k.court(18,15)
        for s in [-1,1]:
            k.house(s*10,3,10,11,9,SLATE,'82aed9',.23,2)
            for i in range(3):k.column(7*s+s*i*2.8,-2.82,.28,8.84,.33)
        k.drum(0,2,.1,5.71,13.86,'739aca',n=12)
        for z,r in [(9,6.18),(14,5.93),(19,4.32)]:
            k.drum(0,2,z,r,.84,MARBLE,n=16)
        k.drum(0,2,14.72,4,4.49,'425d90',n=12)
        for j in range(10):
            a=j*tau/10
            k.column(4*cos(a),2+4*sin(a),14.77,4.32,.26)
        k.dome(0,2,19.72,3.91,'455370')
        # A gilded armillary sphere crowns the observation tower.
        with k.local(finish='gilt'):
            k.drum(0,2,25.32,.23,2.48,BRASS,n=6)
            k.oval(0,2,27.78,.51,.51,.51,BRASS)
            for tilt in (.44,1.73):
                def orbit(a):
                    return (1.93*cos(a),2+1.93*sin(a)*cos(tilt),27.78+1.93*sin(a)*sin(tilt))
                for j in range(14):
                    k.beam(orbit(j*tau/14),orbit((j+1)*tau/14),.145,BRASS,n=5)
        clock(k,0,-3.72,11,1.84)
        k.steps(0,-7,.1,6.3,5)
        for s in [-1,1]:grove(k,10*s,-8,.12,7.2)


def heritage(k,key):
    if key in ('honglu_pavilion','great_wall_bastion','tenshu_keep','salt_iron_office','mingtang_hall','jiphyeonjeon'):
        east(k,key)
    elif key in ('basilikoi_paides','triumphal_forum','acropolis_odeon','ptolemaic_mouseion'):
        west(k,key)
    elif key in ('mortuary_temple','obelisk','edict_pillar','maurya_stepwell'):
        south(k,key)
    elif key in ('pairidaeza_garden','satraps_court','ayyubid_madrasa','grand_bazaar'):
        court(k,key)
    elif key in ('suguba_market','inca_tambo','mongol_ordu','ikanda'):
        caravan(k,key)
    elif key in ('royal_dockyard','peter_arsenal'):north(k,key)
    else:raise KeyError(key)
