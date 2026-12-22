"""Two civic landmarks: a high, axial capitol and a low courtyard of legations."""
from math import cos, pi, sin, tau

from atelier import BRASS, MARBLE, tint

CHALK = 'fff9ed'
LIMESTONE = 'e4dccd'
SHADOW = '9babb6'
GLASS = '254664'
SLATE = '486680'
COPPER = '318589'
GOLD = 'ffc965'
LAMP = 'ffbf62'


def panel(k,x,y,z,w,h,c):
    k.face([(x-w/2,y,z),(x+w/2,y,z),(x+w/2,y,z+h),(x-w/2,y,z+h)],c,'canvas')


def sill(k,x,y,z,w):
    a,b=x-w*.5,x+w*.5
    k.face([(a,y-.27,z),(b,y-.27,z),(b,y-.27,z+.16),(a,y-.27,z+.16)],LIMESTONE,'canvas')
    k.face([(a,y-.27,z+.16),(b,y-.27,z+.16),(b,y+.01,z+.16),(a,y+.01,z+.16)],CHALK,'canvas')


def bay(k,x,y,z,w,h,lit=False,arched=False):
    """Inset glazing, a transom and a projecting stone sill, looking towards -Y."""
    r=w*.5
    head=h-r if arched else h
    panel(k,x,y-.03,z,w,head,GLASS)
    with k.local(light=.77 if lit else .075):
        panel(k,x,y-.058,z+.12,w-.19,head-.21,LAMP if lit else '477998')
    panel(k,x,y-.08,z,.085,head,LIMESTONE)
    panel(k,x,y-.09,z+head*.67,w,.105,LIMESTONE)
    sill(k,x,y,z-.13,w+.41)
    if arched:
        def rim(i,radius,d):
            return (x+radius*cos(i*pi/6),y-d,z+head+radius*sin(i*pi/6))
        for i in range(6):
            k.face([rim(i,r,.05),rim(i+1,r,.05),(x,y-.05,z+head)],GLASS,'canvas')
            k.face([rim(i,r,.15),rim(i,r+.21,.15),rim(i+1,r+.21,.15),rim(i+1,r,.15)],
                   CHALK if i not in (2,3) else MARBLE,'canvas')
        panel(k,x,y-.19,z+h-.16,.32,.49,MARBLE)


def colonnade(k,y,z,w,h,n,r):
    for j in range(n):
        x=w*(j/(n-1)-.5)
        k.turn((x,y,z),[(1.36*r,0,LIMESTONE),(1.36*r,.32,CHALK),(r,.51,LIMESTONE),
               (.87*r,h-.53,CHALK),(1.37*r,h-.29,MARBLE),(1.37*r,h,CHALK)],7,'canvas')


def portico(k,y,z,w,h,depth,n):
    """A temple front with a separate roof behind the recessed tympanum."""
    with k.local(0,y,z):
        colonnade(k,0,0,w-1.58,h,n,.44)
        for s in (-1,1):
            k.beam((s*(w/2-.79),depth*.59,0),(s*(w/2-.79),depth*.59,h),.43,CHALK,.38,7)
        k.block(0,depth*.5,h,w,depth+1.18,.84,LIMESTONE,tex='canvas')
        k.block(0,depth*.5,h+.84,w+.63,depth+1.56,.29,CHALK,tex='canvas')
        for i in range(2*n):
            k.block((i+.5-n)*w/(2*n),-.67,h+.43,.31,.24,.33,CHALK,tex='canvas')
        rise=w*.193
        a=h+1.13
        for front,tone in [(-.6,'c2b6a3'),(depth+.52,CHALK)]:
            k.face([(-w/2,front,a),(w/2,front,a),(0,front,a+rise)],tone,'canvas')
        for s in (-1,1):
            x=s*(w/2+.27)
            k.face([(0,-.83,a+rise),(x,-.83,a),(x,depth+.54,a),(0,depth+.54,a+rise)],SLATE,'slate')
            k.beam((x,-.84,a),(0,-.84,a+rise),.25,CHALK,n=5)
            k.beam((x*.78,-.7,a+.1),(0,-.7,a+rise-.45),.085,MARBLE,n=4)
            for j in range(4):
                k.oval(s*w*(.092+.051*j),-.71,a+.39,.38,.17,.52-.09*j,CHALK,5)
        k.beam((0,-.59,a+rise*.36),(0,-.92,a+rise*.36),rise*.257,BRASS,n=12)


def stairs(k,front,length,width,h,n,runner=False):
    run=length/n
    for j in range(n):
        k.block(0,front+(j+.5)*run,-.05,width,run+.04,.05+h*(j+1)/n,CHALK,tex='canvas')
        if runner:
            k.block(0,front+(j+.5)*run-.04,h*j/n,2.76,run+.04,h/n+.05,'b22d40',tex='canvas')
            for x in (-1.25,1.25):
                k.block(x,front+(j+.5)*run-.06,h*j/n,.09,run+.05,h/n+.07,GOLD)
    for s in (-1,1):
        x=s*width*.5
        a,b=front,front+length
        k.face([(x,a,.06),(x,b,.06),(x,b,h+.21),(x,a,.21)],LIMESTONE,'paving')
        k.beam((x,front,.4),(x,front+length,h+.41),.43,LIMESTONE,n=4)
        for y,z in [(front,.05),(front+length,h)]:
            k.block(x,y,z-.19,.93,.93,.99,CHALK,tex='canvas')
            k.block(x,y,z+.8,1.11,1.11,.21,MARBLE,tex='canvas')
            with k.local(light=1.32):
                k.oval(x,y,z+1.39,.36,.36,.46,LAMP,7)


def facade(k,w,d,h,count,stone,sides=(0,1,2,3)):
    k.block(0,0,0,w,d,h,stone,tex='canvas')
    for z,over,thick,color in [(0,.52,.64,SHADOW),(.64,.76,.25,CHALK),
                               (h*.51,.39,.24,CHALK),(h-.59,.6,.28,LIMESTONE),
                               (h-.31,.96,.37,CHALK)]:
        k.block(0,0,z,w+over,d+over,thick,color,tex='canvas')
    for i in sides:
        with k.local(angle=i*pi/2):
            span,y,bays=(w,-d/2,count) if i%2==0 else (d,-w/2,max(3,round(d/2.38)))
            pitch=(span-.68)/bays
            for j in range(bays):
                x=pitch*(j-(bays-1)/2)
                bay(k,x,y,1.29,pitch*.51,h*.51-1.72,(j+i)%5==2)
                bay(k,x,y,h*.51+.68,pitch*.56,h*.49-1.73,(j+2*i)%4==0,i!=2)
            for s in (-1,1):
                k.block(s*(span*.5-.29),y,.89,.55,.42,h-1.46,CHALK,tex='canvas')


def rotunda(k):
    # The dark drum separates two rings of columns from the white dome at map scale.
    k.turn((0,0,0),[(6.4,0,LIMESTONE),(6.51,.53,CHALK),(5.12,1.03,SHADOW),
           (5.09,1.23,GLASS),(5.09,5.52,SLATE),(6.28,5.56,LIMESTONE),
           (6.42,5.98,CHALK),(6.46,6.29,CHALK),(5.13,6.52,LIMESTONE),
           (5.12,7.97,SHADOW),(5.71,8.12,CHALK),(5.72,8.41,MARBLE)],36,'canvas')
    for j in range(18):
        with k.local(angle=j*tau/18):
            k.turn((0,-5.76,1),[(.47,0,CHALK),(.46,.31,LIMESTONE),(.33,.43,CHALK),
                   (.29,4.16,CHALK),(.46,4.33,MARBLE),(.46,4.57,CHALK)],6,'canvas')
            with k.local(angle=pi/18):
                with k.local(light=.84 if j%3==0 else .08):
                    panel(k,0,-5.1,1.69,.83,3.23,LAMP if j%3==0 else '6790a9')
                panel(k,0,-5.16,6.69,.86,1.08,GLASS)
                k.block(0,-5.24,7.77,1.12,.24,.16,CHALK,tex='canvas')
    profile=[(5.55,8.38),(5.49,9.56),(5.17,10.98),(4.56,12.38),
             (3.71,13.52),(2.72,14.39),(1.43,15.16)]
    with k.local(light=.16):
        k.turn((0,0,0),[(r,z,tint('f2f6fa',.88+.023*i)) for i,(r,z) in enumerate(profile)],36,'canvas')
    # Thin raised radial seams follow the curvature instead of drawing a grid.
    for j in range(18):
        a=tau*j/18
        def seam(r,z,s):
            return ((r+.07)*cos(a+s*.027),(r+.07)*sin(a+s*.027),z+.074)
        for (r,z),(u,v) in zip(profile,profile[1:]):
            k.face([seam(r,z,-1),seam(r,z,1),seam(u,v,1),seam(u,v,-1)],CHALK,'canvas')
    k.ring(0,0,8.39,5.74,.19,.12,BRASS,n=36)
    k.turn((0,0,15.08),[(1.77,0,CHALK),(1.85,.36,MARBLE),(1.09,.55,SLATE),
           (1.09,2.09,'45687c'),(1.51,2.21,CHALK),(1.49,2.52,CHALK),
           (.76,3.17,BRASS),(.42,3.31,BRASS),(.34,3.9,GLASS)],16,'canvas')
    for i in range(9):
        x,y=1.24*cos(i*tau/9),1.24*sin(i*tau/9)
        k.beam((x,y,15.53),(x,y,17.24),.144,CHALK,n=5)
    k.turn((0,0,18.95),[(.63,0,'36585e'),(.37,.87,'517671'),(.51,1.34,'385352'),
           (.22,1.54,'567369'),(.29,1.89,BRASS),(.05,2.24,BRASS)],8,'canvas')
    k.beam((-.28,0,20.22),(-.61,0,20.03),.14,'36585e',n=5)
    k.beam((-.61,0,20.03),(-.77,0,20.63),.11,'517671',n=5)
    k.beam((-.75,0,19.13),(-.75,0,20.97),.064,BRASS,n=4)
    k.oval(-.75,0,21.02,.15,.15,.24,GOLD,6)
    with k.local(light=.6):
        k.ring(0,0,5.78,6.42,.11,.13,GOLD,n=36)
        k.ring(0,0,15.4,1.9,.13,.14,GOLD,n=18)


def capitol(k):
    k.court(18.1,15.5)
    k.block(0,3.01,.02,31.57,12.77,1.19,LIMESTONE,tex='paving')
    for s in (-1,1):
        with k.local(s*10.92,3.1,.69):
            facade(k,9.18,10.34,8.23,4,'ede7db',(0,1 if s>0 else 3,2))
            k.block(0,0,8.29,9.83,10.97,1.43,SLATE,(6.45,7.46),'slate')
            k.block(0,0,9.72,5.43,6.51,.22,CHALK,tex='canvas')
            k.block(0,0,9.94,4.91,6,.73,'467192',(3.33,4.37),'canvas')
            for j in (-1,0,1):
                k.beam((j*1.32,-2.21,10.69),(j*1.32,2.21,10.69),.084,CHALK,n=4)
                k.beam((-1.68,j*1.74,10.69),(1.68,j*1.74,10.69),.084,MARBLE,n=4)
            for t in (-1,1):
                k.beam((-1.68,t*2.21,10.69),(1.68,t*2.21,10.69),.11,CHALK,n=4)
                for x in (-1.32,0,1.32):
                    k.beam((x,t*2.21,10.69),(x*1.39,t*3,9.96),.093,CHALK,n=4)
            k.block(0,-5.64,0,9.46,2.26,2.19,LIMESTONE,tex='paving')
            for j in range(4):
                panel(k,(j-1.5)*2.03,-6.81,1.24,.94,.62,SLATE)
            colonnade(k,-6.19,2.19,8.08,5.19,5,.38)
            k.block(0,-5.97,7.32,9.74,2.31,.58,CHALK,tex='canvas')
            k.block(0,-5.97,7.9,9.84,2.51,.19,MARBLE,tex='canvas')
        k.block(s*10.71,-7.83,.02,7.73,6.27,.23,'77a052',tex='grass')
        for x in (7.68,13.61):
            k.cypress(s*x,-6.17,.26,4.48)
        k.block(s*10.66,-10.06,.22,6.1,.91,.74,'527e48',tex='leaf')
        k.block(s*10.7,-7.96,.24,3.74,2.71,.17,CHALK,tex='canvas')
        k.block(s*10.7,-7.96,.41,3.37,2.37,.07,'51b1bd',tex='canvas')
        k.ring(s*10.7,-7.96,.48,.93,.09,.044,'b5f4e9',.78,12)
        k.turn((s*10.7,-7.96,.48),[(.41,0,MARBLE),(.26,.32,'68cfd8'),
               (.19,1.22,'c8fff3'),(.05,1.57,CHALK)],7,'canvas')
    with k.local(0,2.64):
        facade(k,13.63,12.31,10.42,6,CHALK,(2,))
        with k.local(0,0,10.36):
            rotunda(k)
    with k.local(0,8.8,0,pi):
        k.block(0,-1.62,.04,12.1,3.46,1.6,LIMESTONE,tex='paving')
        colonnade(k,-2.71,1.64,10.59,7.14,7,.44)
        k.block(0,-1.5,8.78,12.11,3.6,.77,CHALK,tex='canvas')
        k.block(0,-1.5,9.55,12.53,3.97,.64,SLATE,(11,2.15),'slate')
        stairs(k,-6.01,2.73,6.87,1.64,6)
    k.block(0,-4.64,.03,13.91,4.21,3.12,LIMESTONE,tex='paving')
    k.block(0,-4.64,3.15,14.23,4.56,.36,CHALK,tex='canvas')
    for x in (-4.81,-2.8,0,2.8,4.81):
        bay(k,x,-3.59,3.51,1.95 if x==0 else 1.31,4.85,x==0,True)
    portico(k,-6.15,3.51,13.19,6.24,2.81,8)
    stairs(k,-13.67,6.76,10.49,3.51,11)


def mansard(k,w,d,z,h,color,sides=(0,1,2,3)):
    """Break the roof pitch above the dormers, then cap the ridge in brass."""
    k.block(0,0,z,w,d,h*.79,color,(w-2.34,d-2.34),'slate')
    k.block(0,0,z+h*.79,w-2.34,d-2.34,h*.21,tint(color,1.17),(w-4.2,d-4.2),'slate')
    k.block(0,0,z+h,w-4.14,d-4.14,.12,BRASS,tex='canvas')
    k.block(0,0,z+h+.12,w-4.47,d-4.47,.66,tint(color,1.06),
            (max(.14,w-6.98),max(.14,d-6.98)),'slate')
    for s in (-1,1):
        for t in (-1,1):
            k.beam((s*w/2,t*d/2,z),(s*(w-2.34)/2,t*(d-2.34)/2,z+.79*h),.11,BRASS,n=4)
    for side in sides:
        with k.local(angle=side*pi/2):
            span,depth=(w,d) if side%2==0 else (d,w)
            count=max(1,round((span-2.72)/2.67))
            for j in range(count):
                x=(j-(count-1)*.5)*(span-2.74)/count
                y=-depth/2+.53
                k.block(x,y,z,1.21,1.02,1.14,MARBLE,tex='canvas')
                panel(k,x,y-.57,z+.08,.81,.92,GLASS)
                k.block(x,y,z+1.14,1.48,1.43,.67,color,(.23,.87),'slate')


def fountain(k):
    k.turn((0,0,0),[(4.36,.09,SHADOW),(4.26,.42,CHALK),(4.31,.66,MARBLE),
           (3.86,.7,CHALK),(3.79,.51,'35bfc7')],24,'canvas')
    k.turn((0,0,.51),[(1.56,0,MARBLE),(1.42,.42,CHALK),(.64,.76,BRASS),
           (.43,1.78,MARBLE),(1.83,2.23,CHALK),(1.86,2.44,BRASS),
           (1.71,2.48,'6dddd7'),(.48,2.51,'3cb6ba'),(.39,3.01,BRASS)],16,'canvas')
    k.oval(0,0,4.85,1.56,1.56,1.54,'168da7',12)
    for j in range(8):
        with k.local(angle=j*tau/8):
            for i in range(8):
                a,b=pi*i/8,pi*(i+1)/8
                k.beam((1.65*sin(a),0,4.85+1.65*cos(a)),(1.65*sin(b),0,4.85+1.65*cos(b)),.08,GOLD,n=4)
            for a in range(4):
                b=a+1
                with k.local(light=.32):
                    k.beam((1.74+.29*a,0,2.99-.154*a*a),(1.74+.29*b,0,2.99-.154*b*b),.095,'a4efef',n=4)
    k.ring(0,0,4.74,1.75,.18,.21,GOLD,n=20)


def legations(k):
    k.court(19,16)
    k.block(0,0,.05,28.72,20.89,.23,'e5d7be',tex='paving')
    # The reception salon projects from the main range between the two pavilions.
    with k.local(0,7.01,.28):
        facade(k,21.64,7.99,9.78,9,'ecd4af',(2,))
        mansard(k,22.25,8.66,9.84,3.4,'444c64',(2,))
        for s in (-1,1):
            with k.local(s*6.41,-4.04,0):
                bay(k,0,0,1.26,1.53,3.09)
                bay(k,0,0,5.61,1.76,3.11,True,True)
    with k.local(0,4.17,.28):
        facade(k,9.69,8.37,11.47,4,MARBLE,(1,3))
        mansard(k,10.45,9.24,11.53,5.45,'394667',(0,1,3))
        k.turn((0,0,17.47),[(2.03,0,BRASS),(1.91,.44,MARBLE),(1.13,.55,GLASS),
               (1.13,1.49,SLATE),(1.62,1.62,BRASS),(1.38,2.13,COPPER),
               (.52,2.91,COPPER),(.12,3.97,GOLD)],12,'canvas')
        for j in range(8):
            x,y=1.21*cos(j*pi/4),1.21*sin(j*pi/4)
            k.beam((x,y,17.87),(x,y,19.12),.12,MARBLE,n=4)
        for x in (-3.06,3.06):
            k.block(x,0,16.97,.46,.55,1.13,BRASS)
            k.oval(x,0,18.2,.34,.34,.44,GOLD,7)
    for s in (-1,1):
        with k.local(s*11.69,1.6,.28):
            facade(k,7.91,13.35,7.56,3,'dfc29e',(1,2,3))
            mansard(k,8.63,14.07,7.62,3.16,'525d78',(1,2,3))
        with k.local(s*11.69,-4.31,.28):
            facade(k,8.59,6.24,9.42,3,'f8debb',(0,1,3))
            mansard(k,9.24,6.98,9.48,4.41,'364462',(0,1,3))
            k.beam((-1.34,0,14.69),(1.34,0,14.69),.12,BRASS,n=4)
            for x in (-1.28,1.28):
                k.beam((x,0,14.51),(x,0,15.53),.16,GOLD,.06,6)
            k.block(0,-3.75,4.58,7.42,1.79,.34,CHALK,tex='canvas')
            colonnade(k,-4.25,.31,6.58,4.27,4,.28)
            for j in range(10):
                k.block(j*.72-3.24,-4.5,4.92,.14,.16,1.1,SLATE)
            k.block(0,-4.5,6.02,7.29,.24,.16,BRASS)
        for x in (6.41,15.93):
            k.cypress(s*x,-7.31,.27,5.57)
        k.block(s*8.89,-10.7,.08,5.03,2.84,.27,CHALK,tex='canvas')
        k.block(s*8.89,-10.7,.35,4.68,2.53,.72,'538444',tex='leaf')
        for j in range(6):
            k.oval(s*(7.07+.73*j),-10.7,1.12,.42,.66,.37,'f79b66' if j%2 else GOLD,5)
    k.block(0,-.97,.27,10.3,2.82,1.32,LIMESTONE,tex='paving')
    portico(k,-1.91,1.59,9.64,6.93,2.03,6)
    stairs(k,-4.63,2.41,7.23,1.59,5,True)
    for x in (-2.72,0,2.72):
        bay(k,x,-.11,1.59,1.71,4.09,True,True)
    with k.local(0,-8.99,.28):
        fountain(k)
    for s in (-1,1):
        for j in range(7):
            x,y=s*(4.49+j*1.36),-13.47+.048*j*j
            k.block(x,y,0,.46,.51,1.57,CHALK,tex='canvas')
            if j:
                k.beam((x-1.36*s,-13.47+.048*(j-1)**2,1.51),(x,y,1.51),.23,MARBLE,n=4)
            if j%3==0:
                k.block(x,y,1.57,.78,.78,.27,BRASS)
                with k.local(light=1.07):
                    k.oval(x,y,2.29,.4,.4,.53,LAMP,6)
