"""Specialised campuses and military plots for the Riverlands catalogue."""
from math import cos, pi, sin, tau

from atelier import BRASS, INK, SLATE, STONE, TILE
from skyline import grove

WHITE = 'e7ebe4'
FRAME = '93a6ad'
COBALT = '335995'
ICE = '71e5f5'
NAVY = '25354a'
TERRA = 'ae4225'


def apron(k):
    k.bank(19, 16, '727d54', False)
    k.block(0, 0, 0, 30, 22, .5, '899497', tex='paving')
    k.block(0, -10, .51, 28, 2.4, .1, '44505a', tex='canvas')
    for i in range(-5, 6):
        k.block(i*2.45, -10, .62, 1, .12, .05, WHITE)
    for x, y in [(-14, -8), (-15, 5), (12, -8), (15, -6), (12, 10)]:
        grove(k, x, y, .3, 3.2 + .63*cos(x))


def datacenter(k):
    apron(k)
    for side in [-1, 1]:
        x = side*7
        k.block(x, 1, .5, 10.4, 17, 6.7, NAVY, tex='canvas')
        with k.local(finish='alloy'):
            k.block(x, 1, 7.2, 10.9, 17.5, .67, WHITE)
            for j in range(6):
                k.block(x + 5.22*side, j*2.8 - 6, .5, .46, .38, 6.6, FRAME)
        for z in [2.3, 4.9]:
            with k.local(finish='glass', light=.62):
                k.block(x, -7.55, z, 9.4, .2, 1.31, '9fc5ff')
                k.block(x + side*5.21, 1, z, .14, 16.57, 1.12, COBALT)
        for j in range(5):
            k.block(x-4+j*2, -7.71, .5, .32, .33, 6.72, WHITE)
        # Open fan housings, manifold and a protected central cable spine.
        for j in range(3):
            y = -4.2+j*5.12
            k.block(x, y, 7.87, 7.9, 4.8, 1.28, FRAME)
            for dx in [-1.86, 1.86]:
                k.turn((x+dx, y, 9.15), [(1.92, 0, SLATE), (1.75, 1.16, WHITE),
                       (1.54, 1.19, WHITE), (1.42, .76, INK)], 14)
                k.drum(x+dx, y, 9.92, .42, .4, FRAME)
                for n in range(3):
                    with k.local(x+dx, y, 10.12, n*tau/3+j):
                        k.block(.77, 0, 0, 1.14, .33, .12, '627a89')
        k.beam((x-side*4.58, -6, 8.33), (x-side*4.58, 9, 8.33), .28, 'cf6e36')
    for y in [-3, 5]:
        k.block(0, y, 4.4, 4, 3, 1.8, COBALT)
        k.block(0, y, 6.2, 4, 3.2, .36, WHITE)
    k.block(0, 9, .5, 4.9, 4.2, 11, SLATE)
    with k.local(light=1.2):
        k.block(0, 9, 11.5, 5.4, 4.7, .66, '8fb9ff')


def mediahub(k):
    apron(k)
    # Two offset glass blades cross above an open entrance plaza.
    for side in [-1, 1]:
        with k.local(side*5, 3+side, angle=side*.29):
            for floor in range(6+side):
                z = .5+floor*2.55
                x = -side*floor*.43
                with k.local(finish='glass', light=.14):
                    k.block(x, 0, z, 8.5, 10, 2.28, '3d406c' if side>0 else '8f3545', tex='canvas')
                k.block(x, 0, z+2.28, 9, 10.4, .27, WHITE)
                for dx in [-3.8, 0, 3.8]:
                    k.block(x+dx, -5.12, z, .19, .27, 2.28, FRAME)
            for sign in [-1, 1]:
                k.beam((sign*4, -5.53, .5), (-side*(5+side)*.43-sign*4, -5.53, z+2.55), .31, WHITE)
            if side < 0:
                # A banded broadcast mast opposite the dish.
                for j in range(5):
                    k.drum(x, 0, 13.25+j*1.52, .48-.06*j, 1.52, TERRA if j%2==0 else WHITE, n=8)
                for dx in (-2.45, 2.45):
                    k.beam((x+dx, 0, 13.25), (x, 0, 17.6), .13, FRAME)
                with k.local(light=1.7):
                    k.oval(x, 0, 20.95, .32, .32, .37, 'ff4432')
    for i in range(-6, 7):
        with k.local(angle=i*.129):
            k.block(0, -9.4, 1, 1.28, .92, 6.3, NAVY)
            with k.local(light=.74, finish='glass'):
                k.block(0, -9.94, 1.6, 1.16, .2, 5.1, ['943561', 'e04645', 'e2a853', 'dc6448'][(i+6)//4])
                k.block(0, -10.1, 2.1, .7, .16, 1.7+1.3*sin(i*2), WHITE)
            k.block(0, -9.4, 7.3, 1.3, 1.3, .32, WHITE)
    for x, y, h in [(2.52, 4, 18.35), (-10, -4, .53)]:
        k.drum(x, y, h, 1.56, 1.35, NAVY, .7)
        k.turn((x,y,h+1.32), [(.7,0,FRAME),(3.6,1.96,WHITE),(3.3,2.02,WHITE),(.4,.57,FRAME)], 18)
        for i in range(3):
            a = tau*i/3
            k.beam((x+3.3*cos(a),y+3.3*sin(a),h+3.32),(x,y,h+5),.11,NAVY)
        k.drum(x,y,h+4.86,.39,.48,BRASS)


def command(k):
    k.bank(18, 17, '707e56', False)
    k.drum(0, 0, 0, 15.1, .55, '9da699', n=32)
    k.drum(0, 0, .55, 7, .15, '686c75', n=24)
    for i in range(24):
        with k.local(angle=tau*i/24):
            if i not in (0, 1, 23):
                k.block(0, -10.5, .55, 3.24, 6.6, 2.7, SLATE)
            for z in [3.26, 5.29]:
                with k.local(finish='glass', light=.42):
                    k.block(0, -10.5, z, 3.61, 6.8, 1.48, '2a3952', tex='canvas')
                k.block(0, -10.5, z+1.48, 3.73, 7.14, .55, FRAME)
            k.block(0, -10.5, 7.32, 2.3, 5.12, .5, NAVY)
            k.block(0, -13.95, 3.21, .35, .48, 3.99, WHITE)
            if i%4==0:
                with k.local(light=1.3):
                    k.block(0, -13.72, 7.32, 1.42, .42, .3, 'ff9e38')
    for i in range(3):
        x, y = 10.36*cos(pi/2+i*tau/3), 10.36*sin(pi/2+i*tau/3)
        k.drum(x, y, 7.55, 3.35, 1.43, INK, 2.88, 14)
        k.turn((x,y,9), [(2.55,0,FRAME),(3.02,1.75,WHITE),(2.7,3.3,WHITE),
                        (1.54,4.65,WHITE),(.26,5,WHITE)], 12, 'canvas')
    k.drum(0,0,.7,3.2,1,NAVY)
    for z, w in [(1.7,1.7),(5.7,1),(9.7,.55)]:
        k.drum(0,0,z,w,4,FRAME,w*.47)
        with k.local(light=1.6):
            k.drum(0,0,z+3.89,w*.8,.32,'ff9e38')
    k.block(0,-10,.55,4.35,12,.12,'bdb6a5',tex='paving')


def barracks(k):
    k.bank(18.7, 16.3, '918454', False)
    k.block(0,0,0,32,27,.68,'cca878',tex='paving')
    k.block(0,-1,.69,14,16,.13,'deb87c',tex='paving')
    for s in [-1,1]:
        k.block(s*15,0,.65,1.46,25,4.14,STONE)
        k.block(s*9,-12,.65,12,1.5,4.15,STONE)
        k.block(s*9,-12,4.8,12.6,1.8,.33,'fae2ad')
        for x in range(5,14,2):
            k.block(s*x,-12,5.08,.88,1.37,.86,STONE)
        for y in [-11.6,11.6]:
            x = s*14.4
            k.block(x,y,.66,4.7,4.6,6.35,STONE,(4.14,4.14),tex='brick')
            k.block(x,y,7,4.66,4.66,1.99,'865639')
            for dx in [-1,1]:
                k.block(x+dx,y-2.36,7.19,1,.16,1.44,INK)
            k.roof(x,y,8.97,5.87,5.87,2.52,TERRA,.12)
        # Long pitched dormitories with an open portico facing the yard.
        with k.local(s*10.7,-.6,angle=-s*pi/2):
            k.block(0,0,.68,15.8,4.3,4.3,STONE)
            for j in range(-2,3):
                k.block(j*3,-2.16,.7,1.35,.14,3.13,'5f4333')
                k.arch(j*3,-3.35,.69,3,3.55,.51,'f6dca4')
            k.roof(0,-.51,4.86,17.62,6.92,2.63,TILE)
        for i in range(4):
            k.beam((s*5.5,-5+i*1.5,.79),(s*5.22,-5+i*1.5,3.3),.12,'775435')
            k.drum(s*5.22,-5+i*1.5,3.27,.24,.65,FRAME,.01,6)
    k.block(0,11,.65,25,3.2,3.68,STONE)
    k.block(0,8,.67,13,6.68,6.74,STONE)
    k.roof(0,8,7.4,15.82,8.72,3.14,TERRA)
    for j in [-1,0,1]:
        k.block(j*3.8,4.6,.7,2.12,.33,4.17,'5c3625')
        k.arch(j*3.8,3.97,.82,3.8,4.91,.72,'f5da9e')
    k.arch(0,-12,.68,7.78,6.41,2.26,STONE)
    k.roof(0,-12,7.94,9.16,4.25,1.81,TERRA)
    k.flag(0,2,.83,13.32)
    for s in [-1,1]:
        with k.local(light=1.8):
            for y in [-13.16,3.28]:
                k.drum(s*3.2,y,4.31,.42,1.1,'ffbd46',.21,6)


def silo(k):
    k.bank(18,16,'768353',False)
    k.block(0,0,0,24,24,.68,'acafa1',tex='paving')
    k.block(0,-12,.53,6.3,7,.29,'7c8079',tex='paving')
    k.turn((0,0,.65),[(10.4,0,FRAME),(9.63,1.22,WHITE),(8.82,1.22,NAVY),
                      (8.36,.62,INK)],32)
    k.drum(0,0,1.28,8.22,.22,'343e48',n=32)
    # The hatch and its blast ring share the launch effect's tile centre.
    for j in range(32):
        with k.local(angle=tau*j/32):
            k.block(0,-9.2,1.88,1.81,.92,.12,'fbc344' if j%2 else INK)
    for side in [-1,1]:
        for i in range(8):
            a,b=pi*(i-4)/8,pi*(i-3)/8
            def arc(phi):
                return (side*(.39+7.72*cos(phi)),7.72*sin(phi),2.17)
            pts=[(side*.39,7.72*sin(a),2.17),arc(a),arc(b),(side*.39,7.72*sin(b),2.17)]
            k.face(pts if side>0 else pts[::-1], 'a5a99e' if i%2 else '9ba199','paving')
        k.block(side*.78,0,1.52,.82,15.5,.86,SLATE)
        for y in [-4.1,0,4.1]:
            k.block(side*3.33,y,2.19,5,.37,.32,'767f80')
        for y in [-8,8]:
            k.drum(side*10,y,.68,1.49,2.71,SLATE)
            k.drum(side*10,y,3.4,1.83,.46,WHITE)
        for i in range(-3,4):
            k.drum(side*13,i*3.19,.42,.16,2.12,FRAME,n=5)
        for z in [1.21,2.31]:
            k.beam((side*13,-9.57,z),(side*13,9.57,z),.078,INK)
    k.block(0,10,.66,10,4.2,3.36,'7d886a',(8.13,3.9))
    k.block(0,7.91,.7,4.8,.44,2.76,NAVY)
    for i in range(6):
        k.drum(10,8,3.86+i*1.44,.32,1.46,WHITE if i%2 else 'e24530',n=7)
    with k.local(light=2):
        k.drum(10,8,12.5,.55,.72,'ff3e1b')
        for x in [-2.72,2.72]:
            k.block(x,7.8,2.82,.66,.68,.6,ICE)


def installation(k, number):
    angle = {291:-.26,292:-.18,293:-.11,294:-.29,295:-.42}[number]
    with k.local(angle=angle):
        {291:datacenter,292:mediahub,293:command,294:barracks,295:silo}[number](k)
