"""Late wonders. The open structures keep their silhouette through both sides."""
from math import cos, pi, sin, tau

from atelier import BONE, BRASS, GLASS, INK, JADE, MARBLE, SLATE, STONE, tint
from monuments import domain, stair
from skyline import BRONZE, ICE, IVORY, STEEL, grove, pane

SANDSTONE='d7b27e'


def park(k):
    k.bank(18.4,15.7,'87944c',False)
    k.block(0,0,.07,31.21,22.6,.45,'d8c6a2',tex='paving')
    k.block(0,-10,.03,9,9,.45,STONE,tex='paving')
    for x in [-12,12]:
        for y in [-8,8]:
            k.block(x,y,.51,6.82,5.82,.28,'849543',tex='grass')
            grove(k,x,y,.73,4.32+1.41*sin(x+y))
            k.bush(x-1.31,y-1.6,.68,1.63)
    for s in [-1,1]:
        k.block(5.71*s,-11.63,.15,1.61,4.51,.94,'648345',tex='leaf')


def eiffel(k):
    park(k)
    first=len(k.points)
    iron='bd7143'
    profile=[(.58,9.51,3.66),(4.12,7.8,3.16),(8.53,5.77,2.46),(12.12,4.24,2.21),
             (15.62,3.05,1.88),(18.43,2.22,1.45),(22.74,1.65,1.26),
             (26.85,1.21,.97),(30.37,.81,.68)]
    for i in range(4):
        with k.local(angle=pi*i/2):
            k.block(-9.51,-9.51,.2,5.23,5.23,1.47,STONE,(4.43,4.43))
            for (z,r,w),(h,s,d) in zip(profile,profile[1:]):
                for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                    def leg(t,r,w,a,b):
                        return (-r+a*w/2,-r+b*w/2,t)
                    start=leg(z,r,w,a,b)
                    end=leg(h,s,d,a,b)
                    cross=leg(h,s,d,-b,a)
                    k.beam(start,end,.09+w*.063,iron,.1+d*.058,5)
                    k.beam(start,cross,.076+w*.021,BRONZE,n=4)
                    k.beam(leg(z,r,w,-b,a),end,.063+w*.024,iron,n=4)
                    k.beam(end,cross,.11+d*.032,BRONZE,n=4)
                if z>=8.53:
                    k.beam((-r,-r,z),(s,-s,h),.15,iron,n=4)
                    k.beam((r,-r,z),(-s,-s,h),.15,BRONZE,n=4)
            for j in range(18):
                def arc(t):
                    a=t*pi/18
                    return (7.78*cos(a),-7.91+1.61*sin(a),2.54+5.85*sin(a))
                p,q=arc(j),arc(j+1)
                k.beam(p,q,.31,iron,n=5)
                if j%2==0:k.beam(p,(p[0]*.79,-6.82,8.92),.13,BRONZE,n=4)
    for z,w in [(8.5,14.18),(18.28,6.32),(30.21,3.55)]:
        for j in range(4):
            with k.local(angle=pi*j/2):
                k.block(0,-w/2+.54,z,w,1.41,.62,iron)
                with k.local(light=1.07):
                    k.block(0,-w/2+.54,z+.62,w+.51,1.72,.27,'ffb246',tex='canvas')
                k.block(0,-w/2+.54,z+.89,w,1.41,.66,STEEL)
                k.block(0,-w/2+.54,z+1.55,w+.15,1.56,.22,BRONZE)
                count=round(w/1.04)
                for i in range(count):
                    with k.local(light=1.39):
                        k.block((i+.5)*w/count-w*.5,-w/2-.23,z+.91,.31,.23,.65,'ffcb75')
    for j in range(4):
        with k.local(angle=j*pi/2):
            for z,r in [(10.32,7.1),(20.1,3.21)]:
                n=round(r*3)
                for i in range(n):
                    x=r*(2*i/n-1)
                    k.drum(x,-r,z-.2,.046,.82,BRONZE,n=4)
                    k.beam((x,-r,z),(x+2*r/n,-r,z+.46),.031,BRASS,n=4)
                k.block(0,-r,z+.48,2*r,.12,.12,BRASS)
            for i in range(20):
                a=i*pi/20
                with k.local(light=.84):
                    k.oval(7.78*cos(a),-8.18+1.61*sin(a),2.48+5.85*sin(a),.115,.119,.115,'ffbe6a',5)
    k.drum(0,0,31.94,1.36,1.59,iron,.54)
    with k.local(light=1.26):
        k.ring(0,0,33.27,.81,.28,.26,'ffbb41',n=12)
        k.beam((0,0,33.41),(0,0,35.76),.26,BRASS,.06,5)
    for i in range(first,len(k.points)):
        x,y,z=k.points[i]
        k.points[i]=(.75*x,.75*y,z)


def dial(k):
    ink='142f51'
    def point(a,r,y=-2.66):
        return (sin(a)*r,y,21.07+cos(a)*r)
    for y,r,c in [(-2.34,2.04,ink),(-2.46,1.92,BRASS),(-2.51,1.8,ink)]:
        k.beam((0,y,21.07),(0,y-.082,21.07),r,c,n=48)
    with k.local(light=.83):
        k.beam((0,-2.57,21.07),(0,-2.61,21.07),1.723,'fff2ce',n=48)
    for i in range(60):
        a=tau*i/60
        k.beam(point(a,1.53,-2.636),point(a,1.68,-2.636),.026,ink,n=4)
        if i%5==0:
            k.beam(point(a,.12,-2.625),point(a,1.01,-2.625),.014,'54708c',n=4)
        for r in [1.01,1.51]:
            k.beam(point(a,r,-2.624),point(a+tau/60,r,-2.624),.021,ink,n=4)
    for j,text in enumerate(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']):
        for i,ch in enumerate(text):
            a=tau*j/12+.092*(i-(len(text)-1)/2)
            for u in ([0] if ch=='I' else [-.045,.045]):
                k.beam(point(a-u if ch=='X' else a,1.085),point(a+u,1.438),.037,ink,n=4)
    for a,r,w in [(-1.08,1.04,.089),(.984,1.54,.062)]:
        k.beam(point(a,-.25,-2.728),point(a,r,-2.728),w,ink,w*.65,6)
        k.beam(point(a,r*.54,-2.734),point(a,r*.78,-2.734),w*1.62,ink,w,6)
    k.beam((0,-2.74,21.07),(0,-2.81,21.07),.118,BRASS,n=12)


def parliament(k):
    apron=len(k.points)
    domain(k)
    for i in range(apron,len(k.points)):
        x,y,z=k.points[i]
        k.points[i]=(.887*x,.9*y,z)
    honey='e5b569'
    for x,y,w,d,h in [(-4,5,21,8,9.71),(-8,-3,13,8,6.83)]:
        k.block(x,y,.48,w,d,h,honey)
        k.roof(x,y,h+.51,w+.66,d+.83,3.21,SLATE,.84)
        for i in range(round(w/2)):
            u=x-w*.5+1.16+i*2
            k.opening(u,y-d*.5-.06,1.64,1.19,h-2.41)
            k.block(u-.86,y-d*.5,.51,.38,.67,h+1.31,STONE)
            k.drum(u-.86,y-d*.5,h+1.73,.38,1.63,honey,.02,5)
    for x,sign in [(6.5,1),(-14.5,-1)]:
        with k.local(x,5,.48,sign*pi/2):
            for j in range(-2,3):
                u=1.4*j
                k.opening(u,-.08,1.4,.91,7.36)
                k.block(u-.64,-.16,.1,.19,.35,10.19,MARBLE)
                k.drum(u-.64,-.13,10.06,.144,.85,BRASS,.015,5)
    for x in [-13,-4,4]:
        k.block(x,2,.37,3.1,3.16,13.78,honey)
        k.block(x,2,14.14,3.58,3.58,4.58,SLATE,(.11,.11))
        k.opening(x,.38,8.66,1.56,3.85)
        k.drum(x,2,18.61,.21,1.72,BRASS,.02,6)
    k.block(3.18,-2.8,.46,7.63,4.74,6.57,honey)
    k.roof(3.18,-2.8,7,7.86,4.98,2.15,SLATE,.82)
    for i in range(4):
        k.opening(1+i*1.29,-5.24,1.51,.91,4.79)
    with k.local(7,-4,.48):
        k.block(0,0,0,4.33,4.33,18.63,honey)
        k.block(0,0,18.44,4.86,4.86,5.15,'ae8049')
        k.block(0,0,23.45,4.5,4.5,2.54,STEEL)
        for z,w in [(.23,5.17),(3.32,4.76),(10.56,4.78),(17.62,4.86),(18.34,5.23),
                    (23.39,5.26),(25.67,5.19),(30.26,2.45),(31.72,2.62)]:
            k.block(0,0,z,w,w,.21,MARBLE)
            k.block(0,0,z+.21,w+.08,w+.08,.106,BRASS)
        for i in range(4):
            with k.local(angle=i*pi/2):
                for j in range(-2,3):
                    x=j*.716
                    for z,h in [(1.06,1.85),(3.95,6.08),(11.16,5.85)]:
                        k.block(x,-2.168,z,.46,.14,h,'664932')
                        k.block(x,-2.242,z,.32,.092,h-.28,'2c4258')
                        for s in (-1,1):
                            k.beam((x,-2.34,z+h+.05),(x+.246*s,-2.34,z+h-.46),.074,MARBLE,n=4)
                        for m in range(1,4):
                            k.block(x,-2.32,z+m*h/4,.49,.066,.068,honey)
                    k.block(x,-2.31,23.74,.158,.18,1.92,honey)
                    with k.local(light=.75):
                        k.block(x*.64,-1.11,30.61,.122,.19,1.02,'ffbd76')
                for j in range(6):k.block((j-2.5)*.716,-2.22,.46,.13,.23,17.16,'f0c789')
                k.block(2.12,-2.12,.37,.43,.43,17.93,MARBLE)
                k.block(2.32,-2.32,18.45,.45,.45,7.69,MARBLE)
                k.drum(2.32,-2.32,26,.29,2.04,BRASS,.028,7)
                dial(k)
                with k.local(finish='gilt'):
                    for j in range(9):
                        u=(j-4)*.619
                        k.beam((u,-2.56,25.99),(u*.421,-1.12,30.36),.058,BRASS,n=4)
                        k.beam((u*.51,-1.33,31.95),(u*.041,-.13,34.28),.041,BRASS,n=4)
                    for s in (-1,1):
                        for sign in (-1,1):
                            k.oval(s*1.74,-2.45,21.07+sign*1.72,.252,.12,.24,BRASS,6)
                    for j in range(11):
                        k.block((j-5)*.45,-2.397,17.95,.202,.17,.4,BRASS)
        k.block(0,0,25.95,5.12,5.12,4.49,'33475c',(2.13,2.13))
        k.block(0,0,30.37,2.14,2.14,1.58,INK)
        k.block(0,0,31.95,2.67,2.67,2.48,STEEL,(.22,.22))
        k.drum(0,0,34.31,.147,1.15,BRASS,.016)
        k.oval(0,0,34.55,.22,.22,.21,BRASS)


def gate(k):
    park(k)
    k.block(0,0,.29,19,30,.31,'a28e76',tex='paving')
    for s in [-1,1]:
        k.hall(s*12,1.81,7.66,9.67,5.72,SLATE)
        for j in range(6):k.column((j-2.5)*3.5,3.65*s,.59,12.92,.91)
    for z,w,d,h,c in [(13.51,20.7,10.12,.92,MARBLE),(14.43,20.1,9.7,1.56,STONE),
                      (15.99,21.27,10.66,.6,BONE),(16.59,19.2,9.71,1.97,SANDSTONE),
                      (18.56,20.65,10.17,.47,MARBLE),(19.03,9.68,6.41,1.19,STONE)]:
        k.block(0,0,z,w,d,h,c)
    for i in range(15):
        k.block(1.26*(i-7),-4.94,14.58,.52,.31,1.18,MARBLE)
        k.oval(1.21*(i-7),-4.9,17.55,.48,.28,.67,STONE,6,.1)
    # Small bronze quadriga, with a common chariot axle.
    for j in range(4):
        x=(j-1.5)*2.18
        with k.local(x,0,20.16,angle=(j-1.5)*.17):
            k.oval(0,0,1.87,.74,1.77,.84,JADE,8)
            k.beam((0,-.91,1.76),(0,-1.46,3.6),.61,JADE,.42)
            k.oval(0,-1.97,3.65,.43,.86,.49,JADE,7)
            for s in [-1,1]:
                k.beam((s*.36,-1,1.76),(s*.45,-1.2+sin(j+s)*.5,0),.18,JADE,n=5)
                k.beam((s*.36,1,1.76),(s*.45,1.41,0),.19,JADE,n=5)
                k.beam((s*.27,-1.41,3.66),(s*.32,-1.36,4.39),.16,JADE,.03,4)
    k.block(0,1.5,20.34,4,2.51,2.23,JADE)
    k.drum(0,1.58,22.52,1.03,3.15,JADE,.47)
    k.oval(0,1.58,26.29,.64,.65,.73,BRONZE)
    for s in [-1,1]:
        k.face([(0,1,23.2),(3.62*s,1.93,27.82),(0,1,25.61)],JADE)
        k.beam((0,1.23,25.1),(2.14*s,.21,24),.22,BRONZE,n=5)


def palace(k):
    domain(k)
    for x,y,w,a in [(0,8.65,29,0),(-12,-1,17.6,pi/2),(12,-1,17.6,-pi/2)]:
        with k.local(x,y,.48,a):
            k.block(0,0,0,w,5,6.46,SANDSTONE)
            k.roof(0,0,6.45,w+.81,5.21,2.51,SLATE,.93)
            for i in range(round(w/2.36)):
                u=(i+.5)*w/round(w/2.36)-w*.5
                k.opening(u,-2.56,.28,1.36,2.41)
                k.opening(u,-2.56,3.51,1.26,2.09)
                k.block(u,-2.53,5.76,1.58,.65,.32,BONE)
            k.block(0,0,3.07,w+.56,5.31,.37,MARBLE)
            for u in [-w/2+2.5,w/2-2.5,0]:
                k.block(u,0,6.5,4.76,5.42,1.81,MARBLE)
                k.block(u,0,8.31,5.58,5.88,3.77,SLATE,(3.57,3.81),'slate')
                k.block(u,0,12.08,3.68,3.87,.29,BRASS)
                k.opening(u,-2.93,8.37,1.28,1.73)
                k.drum(u,0,12.37,.18,1.66,BRASS,.07,5)
    for x in [-6,6]:
        k.block(x,-9.73,.49,5.61,5.57,.49,BONE)
        k.block(x,-9.73,.98,5.19,5.1,.12,GLASS)
    with k.local(0,-1.79,.52):
        for j in range(4):
            with k.local(angle=j*pi/2):
                def p(a,b):
                    return ((2*a+b-8)*.94,-7.52+b*.94,b*1.38)
                for a in range(8):
                    for b in range(8-a):
                        pts=[p(a,b),p(a+1,b),p(a+1,b+1),p(a,b+1)]
                        if a+b==7:pts.pop(2)
                        k.face(pts,tint('67bdd6',1+.22*sin(a+.68*b+j)),'canvas')
                for sign in [-1,1]:
                    for i in range(8):
                        k.beam((sign*(i-4)*1.88,-7.54,0),(sign*i*.94,-.94*i,11.04-1.38*i),
                               .081,IVORY,n=4)
                k.beam((-7.52,-7.52,0),(0,0,11.04),.2,BRASS,n=5)


def empire(k):
    pearl='fff4de'
    gilt='ffc665'
    k.court(14.7,12.3)
    k.block(0,0,.05,23,17,.34,'ccd7de',tex='paving')
    # Setbacks, narrow piers and recessed ribbons of glass carry the eye
    # up the shaft; only the podium has a long horizontal window band.
    def tier(w,d,z,h,nx,ny,floors,crown=False):
        k.block(0,0,z,w,d,h,'bfd1d7',tex='canvas')
        for side in range(4):
            span,depth,n=(w,d,nx) if side%2==0 else (d,w,ny)
            step=(span-.64)/n
            with k.local(0,0,z,side*pi/2):
                y=-depth/2-.04
                for i in range(n):
                    x=(i-(n-1)/2)*step
                    a,b=x-step*.364,x+step*.364
                    k.face([(a,y,.1),(b,y,.1),(b,y,h),(a,y,h)],'264766','canvas')
                    for j in range(floors):
                        lo=.17+(h-.36)*j/floors
                        hi=lo+(h-.36)*.78/floors
                        warm=(i*7+j*13+side*3+int(z))%19<2
                        color='ffce77' if warm else tint('447fa3',.82+.26*j/floors+.16*sin(1.42*i+side))
                        with k.local(light=1.44 if warm else .095):
                            pane(k,[(a,y-.032,lo),(b,y-.032,lo),(b,y-.032,hi),(a,y-.032,hi)],color)
                for i in range(n+1):
                    x=(i-n/2)*step
                    wide=i in (0,n) or n>4 and i in (2,n-2)
                    k.block(x,y,0,.53 if wide else .23,.44 if wide else .21,h+.21,
                            pearl if wide else 'e0e6e4',tex='canvas')
                    if wide:
                        with k.local(light=.67 if crown else .32):
                            k.block(x,y-.235,.22,.125,.07,h-.08,gilt,tex='canvas')
                            k.block(x,y,h,.54,.48,.38,gilt,tex='canvas')
        k.block(0,0,z+h-.16,w+.39,d+.39,.32,pearl,tex='canvas')
        k.block(0,0,z+h+.16,w-.31,d-.31,.09,'809eac',tex='canvas')

    with k.local(0,.87,.39):
        tier(20.1,13.8,0,3.89,11,7,3)
        tier(16.7,11.7,4.08,3.36,9,7,3)
        tier(10.2,8.45,7.63,15.65,7,5,12)
        tier(8.21,6.91,23.47,2.73,5,5,2,True)
        tier(6.56,5.22,26.39,1.95,5,3,1,True)
        for side in range(4):
            with k.local(angle=side*pi/2):
                for s in (-1,1):
                    for j in range(2):
                        x=s*((4.68 if side%2==0 else 3.79)+j*.71)
                        y=-(4.03 if side%2==0 else 4.97)
                        h=10.62-4.37*j
                        k.block(x,y,7.54,.86,1.27,h,pearl,(.62,1),'canvas')
                        k.block(x,y,7.54+h,.65,1.03,.28,gilt)
                        k.block(x,y-.65,7.54,.21,.12,h-.14,BRONZE)
                # The podium terraces step down again at the two short ends.
                if side%2:
                    for j in range(3):
                        y=-6.01-j*.85
                        h=6.18-j*1.83
                        k.block(0,y,7.54,5.4-j,.95,h,pearl,tex='canvas')
                        k.block(0,y-.51,7.86,4.58-j,.12,h-.58,'497c95',tex='canvas')
                        for x in (-1.1,0,1.1):
                            k.block(x,y-.62,7.64,.22,.21,h,pearl,tex='canvas')
                        k.block(0,y,7.54+h,5.65-j,1.17,.17,gilt,tex='canvas')
        k.turn((0,0,28.5),[(2.63,0,STEEL),(2.62,.37,gilt),(2.09,.68,IVORY),
               (1.44,1.71,'7194a8'),(1.41,2.71,STEEL),(.83,3.32,gilt),
               (.59,4.16,pearl),(.32,4.47,STEEL),(.13,6.89,gilt)],20,'canvas')
        with k.local(light=1.12):
            for z,r in [(28.76,2.7),(30.23,1.52),(31.03,1.49),(32.41,.77)]:
                k.ring(0,0,z,r,.21,.19,'ffcc70',n=20)
            for i in range(12):
                a=tau*i/12
                k.beam((2.12*cos(a),2.12*sin(a),29.16),(1.45*cos(a),1.45*sin(a),30.26),.104,gilt,n=4)
            k.oval(0,0,35.3,.22,.22,.23,'ff9363')
            k.beam((0,0,32.78),(0,0,35.33),.32,'ffd36e',.12,8)
    # Bronze entrance marquee and a sunburst grille over the lobby.
    k.block(0,-6.46,.38,5.96,1.34,5.71,pearl,tex='canvas')
    k.block(0,-7.16,.4,4.89,.26,4.92,STEEL)
    for s in (-1,1):
        for j in range(3):
            h=5.82-.64*j
            k.block(s*(2.51+j*.33),-7.21,.39,.24,.48,h,gilt if j==1 else pearl,tex='canvas')
    for j in range(11):
        a=pi*j/10
        k.beam((0,-7.36,3.08),(2.23*cos(a),-7.36,3.08+2.08*sin(a)),.074,gilt,n=4)
    with k.local(light=.98):
        k.block(0,-7.74,2.69,5.91,1.68,.34,gilt)
        for x in (-1.39,0,1.39):
            k.block(x,-7.33,.41,1.11,.17,2.27,'ffbd62',tex='canvas')
    for s in (-1,1):
        k.block(s*7,-7.62,.28,5.65,1.78,.69,IVORY)
        k.block(s*7,-7.62,.97,5.45,1.61,.55,'639842',tex='leaf')
        for y in (-4.23,1.17,6.57):
            grove(k,s*11.94,y,.23,3.52)
    for i in range(3):
        k.block(0,-9.94+i*.59,.06,6.72-i*.24,.62,.11+.105*i,IVORY,tex='canvas')


def skyscraper(k,key):
    if key=='empire_state':
        empire(k)
    else:
        park(k)
        for j in range(3):
            with k.local(angle=tau*j/3-.19):
                for i in range(4):
                    y=6.14-i*1.52
                    r=2.26-i*.32
                    h=5.1+i*5.57+j*1.73
                    k.turn((0,y,.53),[(r,0,STEEL),(r,h*.31,'506583'),(r,h*.7,'849ebc'),
                           (r,h,'c4d3e5'),(r,.28+h,IVORY)],16,'canvas')
                    for n in range(1,round(h/.87)):
                        z=n*.87
                        for seg in range(8):
                            a,b=pi*seg/8,pi*(seg+1)/8
                            u,v=(r+.08)*cos(a),y+(r+.08)*sin(a)
                            m,l=(r+.08)*cos(b),y+(r+.08)*sin(b)
                            with k.local(light=.62 if (n*17+seg*5+j)%11<2 else .045,finish='glass'):
                                k.face([(u,v,z),(m,l,z),(m,l,z+.144),(u,v,z+.144)],'c0dfff')
                    with k.local(finish='alloy'):
                        for s in range(-4,5):
                            a=pi/2+s*.375
                            k.beam((r*cos(a),y+r*sin(a),.37),(r*cos(a),y+r*sin(a),h+.58),.059,IVORY,n=4)
                        k.ring(0,y,h+.27,r+.08,.24,.145,IVORY,n=24)
        for j in range(8):
            h=23.31+j*1.11
            k.ring(0,0,h,2.135-j*.218,.17,.146,ICE,n=24)
        k.turn((0,0,.4),[(3,0,STEEL),(2.14,20,GLASS),(1.62,26,ICE),(.96,29,IVORY),
               (.33,31.9,GLASS),(.097,35.49,IVORY)],14,'canvas')
        k.ring(0,0,.57,13.87,1.33,.31,GLASS,.79,32)
        with k.local(light=1.34):
            k.ring(0,0,.88,13.66,.29,.11,ICE,.79,32)
            k.beam((0,0,32.27),(0,0,35.89),.34,ICE,.093,8)


def shells(k):
    k.block(0,0,-3.24,32,22.91,3.42,'7b5948',tex='brick')
    for i in range(5):
        k.block(0,0,.07+i*.61,32-i*.77,23-i*.93,.67,'c8895b',tex='brick')
    stair(k,1,-14,.05,14.1,6.61,3.12,9)
    for i in range(2):
        k.block(0,0,3.13+.69*i,27-i*1.31,16-i*.71,.71,STEEL)
        k.block(0,0,3.71+.69*i,27.34-i*1.31,16.37-i*.71,.15,'e8bf83')
    # Each rib fans out from a shared springing point, with glazing set
    # back from the lip so the cantilever casts a shadow above the foyers.
    def canopy(x,y,w,d,h,angle):
        with k.local(x,y,4.48,angle):
            def leaf(u,v):
                r=sin(u*pi*.51)
                return (w*r*sin(v*pi*.5),d*(u-.5)-d*r*abs(v)**1.42*.49,
                        h*sin(u*pi*.43)*cos(v*pi*.48)+.13)
            for i in range(9):
                a,b=i/9,(i+1)/9
                for j in range(-9,9):
                    l,r=j/9,(j+1)/9
                    pts=[leaf(a,l),leaf(b,l),leaf(b,r),leaf(a,r)]
                    if not i:pts.pop()
                    k.face(pts[::-1],tint('fffff6',.99+.035*sin(j*3)+.07*a),'canvas')
                    if j%3==0:k.beam(leaf(a,l),leaf(b,l),.079,IVORY,n=4)
            for j in range(-9,9):
                a,b=leaf(1,j/9),leaf(1,(j+1)/9)
                pane(k,[(a[0],a[1]-a[2]*.23,0),(b[0],b[1]-b[2]*.23,0),b,a],'508194')
                k.beam(a,b,.23,IVORY,n=5)
                k.beam((a[0],a[1]-a[2]*.23,0),a,.099,BRONZE,n=4)
    for x,y,w,d,h,a in [(-8,3.6,4.55,9.63,10.4,1.59),(-2.3,3.6,5.07,12.82,16.56,1.63),
                         (5.59,3.6,4.68,12.81,11.48,-1.63),(-7,-3.96,3.87,10.85,8.72,1.82),
                         (1.18,-3.96,4.06,10.98,12.12,-1.84),(8,-4.19,3.43,8,7.47,-1.83)]:
        canopy(x,y,w,d,h,a)
    for i in range(20):
        k.block(13.93,i*.84-7.9,2.74,.71,.26,1.06,MARBLE)


def landmark(k,key):
    if key=='eiffel':eiffel(k)
    elif key=='big_ben':parliament(k)
    elif key=='brandenburg_gate':gate(k)
    elif key=='louvre':palace(k)
    elif key=='sydney_opera':shells(k)
    elif key in ('burj_khalifa','empire_state'):skyscraper(k,key)
    else:raise ValueError(key)
