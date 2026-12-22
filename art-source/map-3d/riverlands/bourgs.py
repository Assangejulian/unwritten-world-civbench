"""Town portraits and civic precincts, in historical rather than model order."""
from math import cos, pi, sin

from atelier import BEAM, BRASS, BRICK, GLASS, JADE, MARBLE, OAK, SLATE, STONE, TILE, WHEAT, WINE
from civic_halls import portico
from masonry import BLUE, CHALK, CLAY, GILT, LEAD, MILK, MINT, elevation, forecourt, gallery, lantern, parterre, vaulted
from research import ALLOY, GLAZE, SMOKE, WHITE, ducts
from skyline import grove, pane
from towns import chimney, clock, fountain, stalls, town


def market_street(k):
    k.plaza()
    elevation(k,0,8,0,8,6,13,CLAY,JADE,3,3)
    clock(k,0,4.94,10.53,1.9)
    lantern(k,0,8,15.5,1.66,2.5)
    for s in (-1,1):
        with k.local(10*s,1,angle=-s*pi/2):
            elevation(k,0,1,.5,18,5,8,STONE if s==1 else BRICK,TILE,2,6)
            gallery(k,0,-2.63,.47,18,4.27,5,STONE,None)
            for j in range(3):stalls(k,5.81*j-5.81,-4.63,[JADE,WINE,BRASS][j])
    fountain(k,0,-6)


def city(k,number):
    if number==23:
        town(k,'city-ancient')
        for s in (-1,1):
            for i in range(2):
                k.turn((s*(6.8+i*3.8),10.4-1.36*i,.1),
                       [(2,0,OAK),(1.95,4.6,'d39556'),(2.48,4.72,BEAM),(.19,7.3,WHEAT)],12,'reed')
            for j in range(4):
                k.drum(s*(2.4+j*1.29),-10+.33*j,.1,.62,1.3,OAK,.68,8)
                k.oval(s*(2.4+j*1.29),-10+.33*j,1.41,.58,.58,.32,WHEAT)
        with k.local(0,7,angle=pi/2):
            k.block(0,0,9,6,7,3.7,OAK)
            k.roof(0,0,12.7,7.32,8,3,WHEAT,.52)
            k.beam((-3,0,15.8),(3,0,15.8),.37,BEAM)
    elif number==24:
        k.plaza()
        k.hall(0,6,15,8,8.3,TILE,1.6)
        for s in (-1,1):
            for j in range(3):
                elevation(k,s*11.46,7.73-j*6.2,.47,6.17,5.1,7.1-j*.88,
                          MARBLE if j else 'e4ad74',[TILE,'b44a29','ef8a49'][j],1,2)
            with k.local(s*7.12,-3,angle=-s*pi/2):gallery(k,0,0,.41,14,4,4,MARBLE,TILE)
            stalls(k,s*9,-9,WINE if s>0 else JADE)
        k.steps(0,0,.42,11,6,.34)
        fountain(k,0,-6.61)
    elif number==25:
        town(k,'city-medieval')
        for s in (-1,1):
            for j in range(3):
                x,y=s*(13-j*.8),-1.42-3.68*j
                h=7.26-1.33*j
                elevation(k,x,y,.4,3.72,3.16,h,'edc190',[SLATE,TILE,JADE][j],2,2,False)
                for i in (-1,1):
                    k.beam((x+1.71*i,y-1.75,.6),(x+1.71*i,y-1.75,h+.4),.13,BEAM)
                    k.beam((x+1.71*i,y-1.76,h),(x,y-1.76,h*.56),.11,BEAM)
            lantern(k,s*11,4,11,1.86,3.51,SLATE)
        k.drum(0,2,23,.42,4,BRASS,.11,8)
    else:
        k.plaza()
        for i in range(3):
            x=-10+i*6.1
            elevation(k,x,6,.36,5.74,10,8+i%2,BRICK,False,2,2)
            with k.local(x,6,8.9+i%2,pi/2):k.roof(0,0,0,10.77,6,3,LEAD,.97)
            chimney(k,x,10,16+i*2)
        elevation(k,10,4,.5,7,12,12,'c6734f',SLATE,3,3)
        k.block(0,-5,.31,26,8,3.74,'a5523b')
        vaulted(k,0,-5,4.16,18,8,5.3)
        for x in [-11,11]:
            elevation(k,x,-6,.46,5,7,7.4,BRICK,LEAD,2,2)
        gallery(k,0,-9.44,.47,18,3.87,5,STONE,None)
        elevation(k,1,.6,.42,6,6,16.62,BRICK,'864a32',3,2)
        clock(k,1,-2.52,14.28,1.94)
        for y in [-11.24,-12.85]:
            for x in range(-11,12,2):k.block(x,y,.38,.52,1.62,.26,BEAM)
            for s in [-1,1]:k.block(0,y+.53*s,.61,24,.12,.13,LEAD)


def precinct(k,n):
    if n==81:return market_street(k)
    k.plaza()
    if n in (78,88):
        college=n==88
        roof=LEAD if college else TILE
        elevation(k,0,7,.41,24,6,9 if college else 6,STONE,roof,2,9)
        for s in (-1,1):
            with k.local(s*10,-1,angle=-s*pi/2):
                elevation(k,0,1,.45,12,4,6.3,MARBLE,roof,2,4)
                gallery(k,0,-1.54,.42,12,3.57,4,STONE,None)
            if college:
                elevation(k,10*s,-6,.36,5,4,10,STONE,False,2,2)
                lantern(k,10*s,-6,10.5,2.24,3.91,BLUE)
        k.block(0,-4,.49,11,9.82,.09,'87ad4c',tex='grass')
        for a in (-.58,.58):
            with k.local(0,-4,.58,a):k.block(0,0,0,1.1,11,.06,STONE)
        if college:
            elevation(k,0,3,.34,7,6,17,'daae78',None,3,2)
            clock(k,0,-.05,14.34,2.18)
            for x in (-3,3):
                for y in (.23,5.77):lantern(k,x,y,17.36,.86,2.95,BLUE)
            k.roof(0,3,17.95,7.36,6.44,6.8,BLUE,.05)
        else:portico(k,2,.58,10,6,3,6)
    elif n in (87,94,97,120):
        opera=n==120
        color={87:'e7bd89',94:'ddb992',97:'ede3ce',120:'b25c4e'}[n]
        elev=8 if n==87 else 10
        elevation(k,0,4,.43,25,11,elev,color,None,2,9)
        k.steps(0,-5,.44,15,7,.39)
        portico(k,-3.17,2.72,15,7.24,3.61,8)
        if opera:
            k.dome(0,5,10.67,7.57,'853046')
            for s in [-1,1]:
                k.drum(s*10,-1,.43,4.27,9.52,color,n=16)
                for j in range(6):
                    with k.local(s*10,-1,angle=(j-2.5)*.61):
                        k.column(0,-4.13,.54,9.41,.37)
                        with k.local(light=.58):k.block(.97,-4.1,3,1.07,.11,4,'ffb247')
                k.dome(s*10,-1,9.8,4.62,'6e2632')
            k.block(0,-10,.53,4.73,8.2,.12,WINE,tex='cloth')
        elif n==97:
            k.roof(0,4,10.98,26,12,3.2,BLUE)
            for s in (-1,1):
                elevation(k,s*11,-1,.46,5.6,5,13,STONE,SLATE,3,2)
                clock(k,s*11,-3.59,10.96,1.65)
            k.drum(0,-10,.53,3,.42,BRASS)
        else:
            for s in (-1,1):
                k.roof(8*s,4,elev+.98,10,11,2.34,TILE if n==87 else SLATE)
                if n==94:
                    k.drum(s*9,-6,.57,1.66,3.14,STONE)
                    k.oval(s*9,-6,5.1,1.3,.96,2,JADE)
                    k.oval(s*9,-6,7.34,.92,.86,1.1,JADE)
            vaulted(k,0,4,elev+.98,9 if n==87 else 12,10,3.47,GLASS)
            if n==87:
                for s in (-1,1):gallery(k,9*s,-3,.51,6,6.1,2,BRICK,JADE)
    elif n==90:
        for s in (-1,1):
            elevation(k,10*s,3,.39,6.5,14,7.3,'b8cbd4',None,2,2,False)
            for j in range(3):
                y=7-j*4
                k.block(s*10,y,8.12,4,2.26,.67,SMOKE)
                for i in range(6):k.block(s*10-1.61+i*.65,y,8.8,.56,2.16,.14,GLAZE,tex='canvas')
            ducts(k,8.73*s,-5.75,4.66,s*4.36)
            for z in [2.6,5.8,7.76]:k.block(13.38*s,3,z,.41,14.35,.29,ALLOY)
        k.drum(0,4,.41,6.1,7,MILK,n=24)
        for j in range(3):k.ring(0,4,1.7+j*2.1,6.28,.38,.78,GLAZE)
        k.turn((0,4,7.36),[(6.22,0,SMOKE),(6.21,.46,ALLOY),(6,2,WHITE),(5.39,3.86,ALLOY),
               (4,5.22,WHITE),(2.06,6.14,ALLOY),(.52,6.38,WHITE)],32,'canvas')
        k.ring(0,4,8,6.32,.32,.38,'e89342',n=32)
        k.drum(0,4,13.5,1.22,.56,SMOKE,n=20)
        k.drum(0,4,14,.76,.38,WHITE,n=16)
        k.block(0,-5,.42,16,5,4.71,GLAZE,tex='canvas')
        for j in range(11):k.block(j*1.54-7.7,-7.54,.42,.15,.19,4.63,ALLOY)
        k.block(0,-5,5.1,17,6,.53,CHALK)
        with k.local(light=.84):k.block(0,-7.57,4.17,16,.22,.46,'76e6f3')
    elif n==121:
        for s in (-1,1):
            for j in range(3):
                x,y=s*(8+j%2),7-j*6
                h=12-2.71*j+(s+1)*.61
                elevation(k,x,y,.44,7,5,h,['df8a6e',MINT,STONE][j],SLATE if j==1 else TILE,3-j,3)
                for i in range(1,3-j):
                    k.block(x,y-2.92,i*h/(3-j)+.48,5,1.42,.26,CHALK)
                    k.block(x,y-3.62,i*h/(3-j)+.71,5,.19,.63,GLASS)
        parterre(k,0,2,.44,3.6,12)
        for s in [-1,1]:grove(k,3*s,-6,.62,6)
    forecourt(k)


def industry_trim(k,n):
    if n in (83,100,110):
        for j in range(2 if n==83 else 3):
            x=j*6-8
            for side in [-1,1]:
                for i in range(5):
                    with k.local(x,1,9.12):
                        a=-5.81+i*2.44
                        pane(k,[(.36*side,a,-.16),(2.22*side,a,-1.94),
                                (2.22*side,a+2.02,-1.94),(.36*side,a+2.02,-.16)],'659fb4')
            k.block(x,1,9.06,.58,13.3,.26,'bac6bf')
        if n==100:
            for y in [-1.2,2.1]:
                k.beam((9,y,5.74),(14,y,5.74),.53,BRASS)
                for x in [9,14]:k.beam((x,y,.1),(x,y,5.74),.52,'5e8595')
        if n==110:
            for i in range(9):
                k.block(12-i*.99,-7+i*1.22,1.71+i*.97,3.17,1.71,.28,BRASS)
                for s in [-1,1]:k.block(12-i*.99+s*1.53,-7+i*1.22,.28,.16,.22,2.63+i*.98,LEAD)
        if n==83:
            for j in range(4):
                k.block(-11+j*3,-9,.38,2.8,2.3,1.73,[TILE,JADE,BRICK,GILT][j])
    elif n in (109,111,115):
        for j in range(3):
            y=-11.42-j*.62
            k.beam((-11,y,1.2),(11,y,1.2),.23,[TILE,GLASS,GILT][j])
        for x in [-11,-7,0,7,11]:
            k.block(x,-12,0,.51,2.32,1.18,SLATE)
        if n==111:
            for x in [-8,0,8]:
                for j in range(16):
                    a=j*pi/8
                    k.beam((x+3.73*cos(a),-5+3.73*sin(a),6),(x+3.73*cos(a),-5+3.73*sin(a),7.34),.085,BRASS)
                k.ring(x,-5,7.23,3.82,.19,.16,BRASS,n=16)
        if n==109:
            for x in [-7.5,7.5]:
                for j in range(20):
                    a=j*pi/10
                    for r,z,u,h in [(5.68,2,3.27,11),(3.27,11,3.79,16)]:
                        k.beam((x+r*cos(a),4+r*sin(a),z),(x+u*cos(a),4+u*sin(a),h),.088,CHALK,n=4)
    elif n==117:
        for s in (-1,1):
            for j in range(4):
                y=j*5-8
                for i in range(5):
                    x=7*s-6+3*i
                    k.beam((x,y-2,1.04),(x,y+2,3.07),.081,'afccd3',n=4)
                    if i%2:k.beam((x,y+1,0),(x,y+1,2.6),.19,SLATE)
    elif n==116:
        for i in range(3):k.block(5+i*2.17,-9,.1,2,2.52,2.1,'dbddd6')
    elif n==99:
        k.roof(-4,-5,4.73,10,4,1.95,TILE)
        for x in [-8,0]:
            k.beam((x,-6.21,.24),(x,-6.21,5),.29,BEAM)
        for i in range(5):k.drum(i*1.37-6,-5,.28,.64,2.36,OAK,n=8)
    for x in [-12,12]:
        k.beam((x,-9,.22),(x,-9,5.1),.17,LEAD)
        with k.local(light=1.23):k.oval(x,-9,5.12,.47,.44,.29,'ffb542')
