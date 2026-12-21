"""Axial processions, stacked courts, carved towers and monastic gardens."""
from math import cos, pi, sin, tau

from atelier import BEAM, BRASS, BRICK, INK, JADE, MARBLE, SLATE, STONE, TILE, WHEAT, WINE, tint
from civic_halls import portico
from masonry import AZURE, BLUE, CHALK, CLAY, GILT, LEAD, MILK, MINT, elevation, gallery
from monuments import domain, stair
from skyline import grove
from wildlands import peak, pool


def pavilion(k,x,y,z,w,d,h,color,wall=WINE):
    with k.local(x,y,z):
        k.block(0,0,-.29,w+.46,d+.3,.84,STONE)
        k.block(0,0,.52,w*.78,d*.76,h,wall)
        k.block(0,0,h,w,d,.53,JADE if wall==WINE else STONE)
        for i in range(7):
            u=(i-3)*w*.145
            k.drum(u,-.48*d,.52,.23,h,wall,n=7)
            k.block(u,-.396*d,.6,w*.092,.16,h*.72,'6d3224' if wall==WINE else INK)
            k.block(u,-.48*d,h-.5,.72,.76,.6,BRASS)
        # Concave eaves sweep up at each corner. Share end points with the
        # hip trays, and trace the seams with individual glazed ribs.
        def corner(s,t,f):
            return (s*w*(.606-.31*f),t*d*.64*(1-f),
                    h+.42+w*.214*f*f+.95*abs(s)**5*(1-f))
        for t in [-1,1]:
            for i in range(16):
                a=i/8-1
                for j in range(4):
                    f=j*.25
                    k.face([corner(a,t,f),corner(a+.125,t,f),corner(a+.125,t,f+.25),corner(a,t,f+.25)],
                           tint(color,.89+.07*j),'tiles')
                    k.beam(corner(a,t,f),corner(a,t,f+.25),.087,tint(color,1.24),n=4)
                    if i==0:
                        k.face([corner(t,-1,f),corner(t,1,f),corner(t,1,f+.25),corner(t,-1,f+.25)],color,'tiles')
                k.beam(corner(a,t,0),corner(a+.125,t,0),.159,BRASS,n=4)
        k.beam(corner(-1,1,1),corner(1,1,1),.28,BRASS,n=7)
        for s in (-1,1):
            p=corner(s,1,1)
            k.beam(p,(p[0]+s*.76,0,p[2]+.81),.36,color,.16)


def royal(k,n):
    domain(k)
    if n==215:
        pool(k,0,-7,.69,16,7,(MINT,AZURE,'257991'),.082)
        peak(k,0,6,10.4,9,'678738','table',2,0)
        for i in range(3):pavilion(k,0,6,8.36+4.35*i,10-i*1.43,7-i,2.71,GILT)
        for s in [-1,1]:
            with k.local(10*s,1,.48,-s*.42):gallery(k,0,0,0,10,3,5,WINE,JADE)
            grove(k,13*s,7,.47,7)
        for j in range(9):
            h=1.4+1.47*sin(j*pi/8)
            k.arch((j-4)*2.86,-8,.67,2.86,h,2.7,CHALK)
            k.block((j-4)*2.86,-8,h+.68,2.88,3,.48,MILK)
        return
    if n==200:
        peak(k,-1,3,16.8,15,'9c8260','table',1.6,-1)
        for i in range(4):
            for j in range(5-i):
                x=(j-(4-i)/2)*6.42
                z=i*4.66
                with k.local(x,-6+i*3.69,z,angle=.046*sin(i+j)):
                    elevation(k,0,0,.26,6.54,8.44,7.7+(j%2),'ac3423' if i>1 else CHALK,None,3,3,False)
                    k.block(0,0,7.69+j%2,6.79,8.58,.54,'6c3528')
        for x in [-5,0,5]:
            k.block(x,3,18.4,5.16,7.92,5.24,'a53022',(4.73,7.41))
            for j in [-1,0,1]:
                k.block(x+j*1.29,-.88,20.21,.82,.43,1.45,'47241f')
                k.block(x+j*1.29,-1.08,21.66,.99,.43,.29,GILT)
            pavilion(k,x,3,23.64,4.13,4,2.42,GILT)
        stair(k,0,-15,.42,4,9,5,13)
        return
    if n==196:
        k.block(0,2,.41,27,18,6,SLATE,(22,15))
        for j in range(5):pavilion(k,-2,3,6+j*3.63,15-j*1.95,11-j*1.45,2.78,BLUE,MILK)
        for s in [-1,1]:
            for j in range(2):pavilion(k,10*s,-3,5.7+j*4.01,7-j*1.7,6-j,3.42,BLUE,MILK)
            grove(k,11*s,-9,.52,5)
        stair(k,0,-13,.46,5,8,6,13)
        return
    han=n==187
    tile=BLUE if han else 'ef9a16'
    k.block(0,1,.34,27,22,2.1 if han else .43,'c5a270')
    with k.local(z=1.6 if han else 0):
        k.block(0,3,.76,17,14,2.5,CHALK)
        for z in [1.1,2,3.12]:k.block(0,3,z,18,14.5,.21,MILK)
        pavilion(k,0,6,3.24,14,8,5.71,tile)
        pavilion(k,0,6,10.34,10.74,6,2.5,tile)
        pavilion(k,0,-6,.88,13,4,3.51,tile)
        for s in [-1,1]:
            with k.local(s*12,1,.74,angle=-s*pi/2):
                for j in [-6,1,8]:pavilion(k,j,0,0,6,4.7,3.1,tile)
            k.block(s*8,-10,.47,11,2.31,2.63,WINE)
            k.roof(s*8,-10,3.1,11.5,2.78,1.41,tile)
            if han:
                k.block(s*6,-10,.6,4,4,7.7,CLAY,(3,3))
                pavilion(k,6*s,-10,8.2,4,4,2,tile)
        stair(k,0,-3,.74,5.3,4.6,2.59,7)
    stair(k,0,-15,.38,6,5.66,2.54 if han else .61,6)


def stone_spire(k,x,y,z,r,h,c):
    with k.local(x,y,z):
        for i in range(7):
            f=i/7
            radius=r*(1-.67*f**1.4)
            k.drum(0,0,h*f,radius,h*.148,tint(c,.93+.12*f),radius*.88,12)
            k.drum(0,0,h*(f+.1),radius*1.09,h*.042,tint(c,1.21),radius*.94,12)
            for j in range(8):
                a=j*pi*.25
                k.beam((radius*cos(a),radius*sin(a),h*f),(.94*radius*cos(a),.94*radius*sin(a),h*(f+.12)),
                       .099*r,tint(c,1.15),.049*r,4)
        k.turn((0,0,h),[(.49*r,0,STONE),(.46*r,.48,BRASS),(.22*r,.23*r,CHALK),(.07*r,.84*r,GILT)],8)


def temples(k,n):
    domain(k,n in [173,175,176,177,181,182,193,204])
    if n==167:
        k.drum(0,1,.26,13,5.6,'bb7950',n=40)
        k.drum(0,1,5.86,13.27,.47,CHALK,n=40)
        k.ring(0,1,6.33,12.62,1.37,6.73,BLUE,n=36,arc=pi*1.1,start=-.14)
        for j in range(15):
            a=j*pi/14
            with k.local(12.44*cos(a),1+12.44*sin(a),6,angle=a+pi/2):k.arch(0,0,0,2.7,5.6,1,CHALK)
        for s in [-1,1]:
            for i in range(24):
                def p(j):
                    a=j*1.37/24
                    return (s*1.8,12-24*sin(a),29-23*cos(a))
                k.beam(p(i),p(i+1),.58,BRASS,n=6)
                x,y,z=p(i)
                k.block(x,y,5.81,1.19,.98,z-5.66,STONE)
        stair(k,0,-14,.33,5,9,6,11)
    elif n in (173,175):
        tomb=n==173
        h=7.7 if tomb else 1.67
        k.block(0,1,.42,23,18,h,STONE,(20,16))
        k.block(0,1,h+.39,21,17,.67,CHALK)
        k.block(0,1,h+.98,13,9,8,'dcaa75')
        for s in (-1,1):
            for j in range(9):k.column(-9.4+j*2.35,1+s*7.39,h+1,8,.5)
            for j in range(-2,3):k.column(s*9.4,1+j*2.46,h+1,8,.5)
        k.block(0,1,h+8.94,21.4,17,.97,CHALK)
        if tomb:
            for j in range(9):k.block(0,1,h+9.85+j*.72,21-j*1.88,16.6-j*1.45,.79,MARBLE)
            for x in [-2,0,2]:
                k.oval(x,1,25.61,1,1.9,1.51,JADE)
                k.oval(x,-.56,27.47,.71,.68,1.25,JADE)
        else:
            portico(k,-8.35,h+1,20,8,4,8)
            k.roof(0,1,h+10.23,22,18,4.34,TILE,.93)
        stair(k,0,-14,.44,8,6,h+.61,10)
    elif n==176:
        for x,y,w,d,levels in [(-10,1,8,17,2),(2,7,13,8,3),(11,0,6,13,2),(-2,-8,11,6,1)]:
            for j in range(levels):
                elevation(k,x,y+j,j*4.43+.4,w-j,d-j,4.33,CHALK if j%2 else CLAY,None,1,3,False)
                for a in [-1,0,1]:k.drum(x+a*(w-1-j)*.38,y+j-(d-j)*.5-.61,j*4.43+.46,.22,4.07,WINE,.53,8)
        stair(k,0,-4,.49,5,8,4,10)
    elif n==177:
        for j in range(3):
            y=-8+8*j
            for s in [-1,1]:
                k.block(s*6.31,y,.36,10,4,9+j*2,CLAY,(8,3))
                k.block(s*6.31,y,9.36+j*2,8.71,3.69,.46,STONE)
                for i in [-1,0,1]:
                    k.block(s*6.31+i*2.56,y-1.93,2,.43,.71,6+j*1.67,'e4a354')
                for i in range(4):
                    k.drum(s*13,y-1+i*1.72,.36,.71,7,STONE,.87,8)
                    k.drum(s*13,y-1+i*1.72,7.36,.71,1.25,BLUE,1.2,8)
            k.block(0,y,7+j*2,7,3,1.42,STONE)
        for x in [-4,4]:
            k.block(x,-12,.37,2,2,14,MARBLE,(1.2,1.2))
            k.block(x,-12,14.34,1.21,1.21,2,BRASS,(.09,.09))
    elif n==181:
        for i in range(9):
            x=(i-4)*3.42
            peak(k,x,5-abs(i-4)*1.12,6,21+7*sin(i*.72)**2,'b85936','table',1.6,.4,15)
        for i in range(2):
            k.block(0,-2,1+i*9,18,4,9,'cd7c51')
            portico(k,-5.22,1+i*9,16-i*3,7.41,2.35,6)
        k.drum(0,-5,17,2.92,2.52,STONE)
        k.dome(0,-5,19.52,3.11,CLAY)
        stair(k,0,-11,.39,13,5,1,5)
    elif n==182:
        for j in range(6):
            x=-12.5+5*j
            k.block(x-2.19,0,.43,.81,22,2.24,'b7774d')
            for i in range(8):
                y=-9+i*2.57
                c=['786359','a77555','8c7059'][j%3]
                k.block(x,y,.41,1.63,1.29,1.2,c)
                k.drum(x,y,1.57,1.14,1.33,c,.82,7)
                k.oval(x,y,3.47,.69,.67,.79,tint(c,1.34),7)
                k.oval(x,y+.28,4.17,.51,.42,.33,BEAM,6)
                k.beam((x-.83,y,2.56),(x+.61,y-.77,2.12),.23,c,n=5)
        k.block(15,0,.3,1,22,2.72,CLAY)
    elif n in (183,185,195):
        angkor=n==195
        if angkor:
            k.block(0,0,.48,31,24,.23,'459794')
            k.block(0,0,.69,25,17,1.36,STONE)
            k.block(0,-10,.71,4,11,1.2,'b88e62')
        if n==185:
            for s in [-1,1]:
                with k.local(11*s,1,.43,-s*pi/2):elevation(k,0,0,0,18,5,6,BRICK,None,2,6)
            elevation(k,0,9,.43,17,5,8,BRICK,None,2,5)
        for j in range(3):k.block(0,1,.47+j*1.25,20-j*3,14-j*2,1.31,BRICK if n==185 else STONE)
        c={183:'cf9860',185:BRICK,195:'918475'}[n]
        stone_spire(k,0,2,4.34,4.78,23 if n==183 else 17,c)
        for s in (-1,1):
            for t in (-1,1):
                stone_spire(k,s*6,t*4.34,3.26,2.73 if angkor else 1.89,13.42 if angkor else 9,c)
        if angkor:gallery(k,0,-7,2.09,24,3,9,STONE,LEAD)
        if n==183:grove(k,-11,1,.41,14)
        stair(k,0,-11,1.86 if angkor else .47,4,7,2.67 if angkor else 3.94,9)
    elif n==192:
        for j in range(6):
            a=23-j*2.38
            k.block(0,0,.36+j*1.47,a,a,1.48,'756962')
            k.block(0,0,1.64+j*1.47,a+.54,a+.54,.32,'b9a790')
        for i in range(3):
            r=9.21-i*2.73
            k.drum(0,0,8+i*1.78,r,1.9,'8c7b69',n=24)
            for j in range(16-i*4):
                a=tau*j/(16-i*4)
                k.turn(((r-.71)*cos(a),(r-.71)*sin(a),9.84+1.78*i),
                       [(1,0,STONE),(.91,.75,LEAD),(.41,1.4,STONE),(.12,2.63,STONE)],8)
        stone_spire(k,0,0,12.5,2.72,6.71,STONE)
        stair(k,0,-13,.36,3.47,10,9,16)
    elif n==193:
        for j in range(11):k.ring(0,0,.25+j*.82,15.6-.19*j,2,.86,tint('a9885e',.94+j%3*.076),.81,38,5.84,-1.19)
        k.ring(-3,3,.4,9,1.21,6,STONE,.74,25,4.7)
        k.drum(5,-2,.35,4,13,'c19060',1.2,18)
        for x in [-8,-3,2]:
            k.drum(x,5,.33,2.4,6,CLAY)
            k.drum(x,5,6.33,3,3,WHEAT,.19)
    elif n==204:
        for x,y,w,h in [(0,4,11,22),(-9,3,7,11),(9,1,6,8),(-4,-5,10,6)]:
            k.block(x,y,.33,w,w,h,'bf8555',(w*.47,w*.47))
            for j in range(2,int(h),2):
                for i in [-1,0,1]:
                    k.beam((x+i*w*.19,y,j),(x+i*w*.19,y-w*.53*(1-.43*j/h)-1.36,j),.24,BEAM,n=5)
            for i in [-1,1]:k.drum(x+i*w*.22,y-w*.22,h,.5,2.19,CLAY,.17)
    else:raise KeyError(n)
