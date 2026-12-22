"""Europe and the Mediterranean: vaulted halls, tidal abbeys and waterfronts."""
from math import cos, pi, sin, tau

from atelier import BRASS, BRICK, INK, JADE, MARBLE, SLATE, STONE, TILE, WINE
from civic_halls import portico
from masonry import AZURE, BLUE, CHALK, CLAY, GILT, LEAD, MILK, MINT, crown, elevation, gallery, lantern, parterre
from monuments import domain, stair
from skyline import grove
from towns import clock
from wildlands import peak


def rose(k,x,y,z,r):
    k.beam((x,y,z),(x,y-.34,z),r*1.17,STONE,n=24)
    k.beam((x,y-.39,z),(x,y-.48,z),r,'29426a',n=24)
    for i in range(12):
        a=i*pi/6
        k.beam((x,y-.55,z),(x+r*cos(a),y-.55,z+r*sin(a)),.094,CHALK,n=4)
        with k.local(light=.66):
            k.oval(x+r*.64*cos(a+.26),y-.56,z+r*.64*sin(a+.26),.22,.1,.22,BRASS if i%2 else WINE)


def church(k,n):
    domain(k)
    if n==194:
        elevation(k,0,1,.41,12,20,12,CHALK,LEAD,2,4)
        elevation(k,0,4,.41,19,6,11,STONE,BLUE,2,6)
        for s in (-1,1):
            elevation(k,s*6.6,-7,.41,5.7,6,18.92,STONE,None,3,2)
            for j in [-1,1]:
                k.arch(s*6.6+j*1.19,-10.29,13.34,2.21,4.94,.54,MILK)
                k.block(s*6.6+j*1.19,-10.04,13.39,1.61,.24,4.23,INK)
            for y in range(-3,11,3):
                k.block(10*s,y,.39,.94,1.09,6.6,STONE)
                k.drum(10*s,y,6.9,.74,2.72,MARBLE,.12,6)
                for i in range(6):
                    def rib(j):return ((6+j*.69)*s,y,11.35-4.63*(j/6)**1.62)
                    k.beam(rib(i),rib(i+1),.34,CHALK)
        gallery(k,0,-10,.45,15.8,6,3,CHALK,None)
        rose(k,0,-9.66,10.3,2.73)
        lantern(k,0,3,13.79,1.83,3.87,SLATE)
    elif n==222:
        elevation(k,0,3,.38,17,14,11,'d6b38a',JADE,2,6)
        for y in (-5,7):
            for i in [-3,-1,1,3]:
                x=i*2.86
                h=20+4*(abs(i)==1)+(y==7)
                k.turn((x,y,.39),[(3,0,STONE),(2.43,9,'d09960'),(2.1,14,'e7b97e'),(.72,h,CHALK)],16)
                for j in range(6):
                    for s in (-1,1):
                        with k.local(x,y,angle=s*.41):
                            k.block(0,-2.3+.24*j,11+j*1.58,.44,.26,1.14,'6b5141')
                k.oval(x,y,h+.87,1.12,1.12,1.52,[JADE,TILE,GILT][i%3])
        k.drum(0,1,11,4,18,CHALK,.81,16)
        k.beam((0,1,28),(0,1,33),.41,BRASS)
        k.beam((-1.8,1,31),(1.8,1,31),.39,BRASS)
        gallery(k,0,-8,.37,17,6,3,STONE,TILE)
    elif n==205:
        k.block(0,0,.35,21,17,4,BRICK)
        for j in range(9):
            a=j*pi/4
            x,y=(10*cos(a),8*sin(a)) if j else (0,0)
            h,r=(22,4) if not j else (11+j%2*4.6,2.83)
            k.drum(x,y,1,r*1.18,h,BRICK,n=8)
            for z in (5,h-2,h):k.drum(x,y,z,r*1.23,.72,MILK,n=8)
            for i in range(8):
                with k.local(x,y,angle=i*pi/4):
                    k.block(0,-r*1.12,h-5.42,r*.39,.27,2.83,CHALK)
                    k.block(0,-r*1.19,h-5,r*.22,.22,2.04,BLUE)
            crown(k,x,y,h+.54,r*1.21,[GILT,JADE,TILE,'3889bf',WINE][j%5],.77 if j%2 else -.51)
        stair(k,0,-14,.37,5.1,7,4,9)
    elif n in (188,202):
        peter=n==202
        y=6 if peter else 1
        elevation(k,0,y,.5,20,11,10.5,MARBLE if peter else 'de916a',None,2,7)
        k.drum(0,y,10.94,7.46,4.1 if peter else 2.1,CHALK,n=28)
        with k.local(finish='alloy' if peter else None):
            k.dome(0,y,14.9 if peter else 12.9,7.64,'888e9c' if peter else LEAD)
        if peter:
            portico(k,-2,.51,21,9.7,5.1,9)
            for i in range(31):
                a=i*4.69/30-.77
                k.column(13.73*cos(a),-6-6.77*sin(a),.48,5,.39)
            k.ring(0,-6,5.48,14.68,1.75,.92,STONE,.49,40,4.69,pi-.77)
            k.block(0,-8,.5,1.24,1.24,10,'c09b75',(.48,.48))
            with k.local(light=.8):
                for x in (-9,-6,-3,3,6,9):
                    k.block(x,-3.2,.58,.86,.53,.28,'ffcd86')
        else:
            for s in (-1,1):
                k.dome(7.86*s,1,7.44,5.61,BLUE)
                k.drum(7.86*s,1,.42,5.6,7.24,'d9aa88')
                for t in (-1,1):
                    k.drum(s*12,t*8,.34,1.38,19.2,CHALK,.93)
                    k.drum(s*12,t*8,15.61,1.64,.66,BRASS)
                    k.drum(s*12,t*8,19.5,1.43,6.57,BLUE,.11)
            gallery(k,0,-6,.47,18,5,6,STONE,SLATE)
    elif n==199:
        k.block(0,5,.46,27,15,2.37,MILK)
        k.block(0,5,2.72,14,11,10,CHALK)
        k.block(0,-.42,2.77,6.61,2.49,11.91,MILK)
        k.block(0,-1.71,2.79,4.33,.26,7.6,'6d8391')
        k.arch(0,-1.87,2.71,6.34,9.84,1.05,CHALK)
        for s in (-1,1):
            for j in range(2):k.arch(5.1*s,-.82,3+j*4.36,3.44,3.74,1.08,MILK)
            for t in [-1,1]:
                x,y=12*s,5+t*6.3
                k.drum(x,y,2.77,1.06,13.8,MILK,.63,14)
                for i in range(3):k.drum(x,y,7+i*4.5,1.27-i*.11,.42,STONE)
                crown(k,x,y,16.5,1.04,MILK)
                k.drum(s*5,5+t*4,12.54,1.42,1.8,STONE)
                crown(k,s*5,5+t*4,14.34,1.51,MILK)
        k.drum(0,5,12.64,4.36,2.2,MILK,n=24)
        crown(k,0,5,14.72,5.8,MILK)
        parterre(k,0,-8,.46,3.7,11.8)
        for s in (-1,1):k.block(s*7,-7,.48,3.74,8,.27,'6a913c',tex='grass')
    else:raise KeyError(n)


def courts(k,n):
    if n==189:
        k.drum(0,0,-3,16,4.3,'777766',n=28,squash=.81)
        peak(k,0,2,14,13,'878276','table',1.5,0,27)
        k.ring(0,0,.12,16,1.4,4.56,'a3947a',.78,40)
        for i in range(19):
            a=i*.48
            r=13-.42*i
            z=3.36+.46*i
            with k.local(r*cos(a),r*.83*sin(a),angle=a+pi/2):
                k.block(0,0,.16,4,4,z,'9c896d')
                k.house(0,0,3.7,3.8,3.7+i%3,SLATE,STONE,z)
        elevation(k,0,3,13,13,8,6.6,STONE,LEAD,1,6)
        elevation(k,-1,2,17,5,5,7,STONE,BLUE,2,2)
        lantern(k,-1,2,24,1.52,3.86,LEAD)
        k.drum(-1,2,29,1.2,5.53,'476674',.13,12)
        k.drum(-1,2,34.5,.14,1.22,GILT)
        for i in range(7):
            a=i*.46+.18
            with k.local(15.62*cos(a),12.29*sin(a),angle=a+pi/2):
                k.drum(0,0,-2,1.87,7.63,'b6a383',n=10)
                k.drum(0,0,5.57,2.1,.48,CHALK,n=10)
                k.drum(0,0,6.05,2.05,3.56,BLUE,.13,10)
                k.block(0,-1.84,3.15,.38,.25,1.33,INK)
        for s in [-1,1]:
            for i in range(3):
                k.block(5*s,-1+i*3,10,1.22,1.36,9,CHALK)
                k.drum(5*s,-1+i*3,19,.93,3.18,LEAD,.12,6)
        return
    domain(k,n in [197,207])
    if n==170:
        for s in [-1,1]:
            with k.local(11*s,1,angle=-s*pi/2):
                elevation(k,0,0,.5,19,5,9,'c7a678',BLUE,2,7)
                gallery(k,0,-3,.58,18,4.29,6,MARBLE,None)
            lantern(k,11*s,-7,9.4,2.1,3.44,SLATE)
        elevation(k,0,8,.47,19,6,11,'cba877',SLATE,2,6)
        k.drum(0,1,.43,5.87,11.7,STONE,n=20)
        for j in range(14):k.column(5.82*cos(j*tau/14),1+5.82*sin(j*tau/14),4,8,.41)
        k.dome(0,1,12,6.41,'588983')
        k.block(0,-8,.54,11,5.7,.09,'85a445')
    elif n in (197,207):
        red=n==197
        c=CLAY if red else CHALK
        roof=TILE if red else '827f83'
        parterre(k,0,-1,.41,4.2,17)
        for s in [-1,1]:
            with k.local(9*s,0,angle=-s*pi/2):
                elevation(k,0,1,.42,20,5,7,c,roof,2,6)
                gallery(k,0,-2.5,.53,18,4.64,6,c,roof)
            for y in [-8,8]:
                elevation(k,11*s,y,.43,5,5,10,c,None,2,2)
                if red:
                    for j in [-1,0,1]:k.block(11*s+j*2,y-2.1,10.8,1,1,1.18,CLAY)
                else:
                    for z in (2.86,7.84,10.35):
                        k.block(11*s,y,z,5.14,5.14,.32,BRICK)
                    lantern(k,11*s,y,10.8,2.35,2.47,'9397a1')
        gallery(k,0,7,.5,14,6,5,c,roof)
        if not red:
            with k.local(finish='alloy'):
                k.dome(0,8,6.44,4.54,'9e9da3')
    elif n==208:
        elevation(k,0,4,.47,31,10,12,'a3c5b9',LEAD,3,13)
        for x in [-12,0,12]:
            elevation(k,x,-1,.48,7,6,13.5,'a8cfc2','53616e',3,3)
            for i in range(4):
                k.column(x-3+2*i,-4.59,4.6,9,.38)
                with k.local(finish='gilt'):
                    k.oval(x-3+i*2,-4.56,14.84,.42,.51,.81,BRASS)
        forecourt_y=-9
        k.block(0,forecourt_y,.43,20,6,.18,'ceb997',tex='paving')
        for x in [-8,8]:grove(k,x,forecourt_y,.57,3.1)
    elif n==227:
        elevation(k,-4,4,.51,19,9,9,BRICK,SLATE,2,7)
        elevation(k,-6,0,.52,6,5,14,BRICK,SLATE,3,2)
        clock(k,-6,-2.59,11.1,1.87)
        for x in [-9,2,10]:
            with k.local(x,-6,.47,angle=pi*.39):k.house(0,0,9,4,3,'646573','665646')
        for y in (-5,4,10):grove(k,13,y,.45,5.3)
    else:raise KeyError(n)


def port(k,n):
    k.drum(0,0,-4,16,4.47,'ac9c83',n=24,squash=.68)
    if n==178:
        k.block(0,2,.4,14,13,13.8,MARBLE,(10,10))
        k.block(0,2,14.2,12,12,1.31,MILK)
        for i in range(4):
            with k.local(0,2,angle=i*pi/2):
                for j in range(4):
                    for x in [-2,2]:k.block(x,-6.27+j*.34,2+j*2.91,.93,.81,1.77,BLUE)
                k.drum(5,5,15.4,.61,1.86,BRASS,.07)
        k.drum(0,2,15.51,4.64,7.29,CHALK,3.7,8)
        k.drum(0,2,22.8,4.67,.96,STONE,n=16)
        for j in range(8):k.column(2.87*cos(j*pi/4),2+2.87*sin(j*pi/4),23.68,4.65,.41)
        with k.local(light=2.9):k.oval(0,2,26,2.36,2.36,2.76,'ff9d25')
        k.dome(0,2,28.25,3.45,JADE)
        stair(k,0,-11,.38,6,7,3.68,9)
    elif n==198:
        k.block(0,0,.37,21,14,4,MARBLE)
        elevation(k,0,3,4.4,11,9,14,STONE,None,3,4)
        for j in [-1,1]:
            for s in [-1,1]:
                lantern(k,9*j,6*s,4.33,1.44,3.5,JADE)
                lantern(k,5*j,3+4*s,18.71,1.01,2.14,JADE)
        gallery(k,0,-2.85,9.4,10,3.76,4,CHALK,None)
        for j in range(-5,6):k.block(2*j,-6.49,4.46,1.19,.83,1.21,CHALK)
    elif n==201:
        k.block(0,0,.41,29,21,.26,AZURE)
        for i in range(5):
            x=(i-2)*5.64
            elevation(k,x,6,.62,5.43,9,6,BRICK,TILE,1,2)
            k.arch(x,1,.64,5.6,4.7,1.42,STONE)
            k.block(x,1.44,.69,3.9,.36,4,INK)
        for s in (-1,1):
            elevation(k,7*s,-6,.66,6,6,10.68,BRICK,TILE,2,2)
            k.drum(7*s,-6,13.79,.31,4.34,BRASS)
        gallery(k,0,-6,.66,9,6.7,1,CHALK,JADE)
    else:raise KeyError(n)
