"""Late-era landmarks. +Y faces the back of the plot; the game sees two facades."""
from math import cos, pi, sin, tau

from atelier import BONE, BRASS, GLASS, INK, JADE, MARBLE, SLATE, STONE, WINE, tint

IVORY = 'fff3d9'
STEEL = '34465a'
BRONZE = 'c1874f'
LAGOON = '19888e'
ICE = 'a4f1f4'
RED = 'ec4931'
WHEAT_LINE = 'f3c467'


def pane(k, corners, color, shine=1):
    # Painted sky reflection stays legible even when the whole facade is 9px wide.
    uv = ((0,0),(.08,0),(.08,1),(0,1))
    k.faces.append(tuple(k.point(p,tint(color,v),u,w,'canvas')
                         for p,(u,w),v in zip(corners,uv,(.64,.76,shine*1.4,shine*1.08))))


def grove(k,x,y,z,h):
    k.beam((x,y,z),(x,y,z+.72*h),h*.053,'675334',n=5)
    for i in range(3):
        a=i*2.4+x
        r=h*(.28-.028*i)
        k.turn((x+r*.48*cos(a),y+r*.49*sin(a),z+h*(.47+i*.12)),
               [(r*.54,-.29*r,'244c45'),(r,.37*r,'548634'),(r*.51,r,'b2c748')],6,'leaf',.19)


def avenue(k):
    k.bank(19,16,'9d985c',False)
    k.block(0,0,.04,30,22,.42,'c6ba9c',tex='paving')
    k.block(0,-10,.47,29,3.18,.06,STEEL,tex='canvas')
    for i in range(-5,6):
        k.block(i*2.55,-10,.53,1.26,.1,.025,WHEAT_LINE)
    for x in (-8,5):
        for j in range(6):
            k.block(x,-11.22+.49*j,.56,1.23,.25,.035,IVORY)
    for x,y,c in [(-11,-10.82,BRASS),(1,-9.22,RED),(10,-10.82,IVORY)]:
        k.block(x,y,.56,2.02,.87,.42,c,(1.9,.83),'canvas')
        k.block(x,y,.98,1.35,.78,.46,STEEL,(.85,.68),'canvas')
        k.block(x,y,1.44,.86,.69,.06,c)
    for x,y in [(-13,-7),(-10,-7),(12.9,-7),(14.5,-4),(-15,2),(13,8)]:
        grove(k,x,y,.43,3.8+.71*sin(x))


def office(k,x,y,z,w,d,h,levels,glass,trim,piers=False):
    """Chamfered block with individually lit bays, continuous glazing and corner fins."""
    with k.local(x,y,z):
        a,b=w*.5,d*.5
        bevel=min(a,b)*.28
        line=[(-a+bevel,-b),(a-bevel,-b),(a,-b+bevel),(a,b-bevel),
              (a-bevel,b),(-a+bevel,b),(-a,b-bevel),(-a,-b+bevel)]
        for side,(u,v) in enumerate(line):
            du,dv=line[(side+1)%8]
            count=max(1,round((abs(du-u)+abs(dv-v))/1.48)) if side%2==0 else 1
            def pos(f,rise,scale=1):
                return ((u+(du-u)*f)*scale,(v+(dv-v)*f)*scale,rise)
            def band(lo,hi,scale,c):
                k.face([pos(0,lo,scale),pos(1,lo,scale),pos(1,hi,scale),pos(0,hi,scale)],c,'canvas')
            band(0,h,1,STEEL)
            for i in range(levels):
                lo,hi=h*i/levels,h*(i+1)/levels
                band(hi-.26,hi,1.027,trim)
                for j in range(count):
                    l,r=(j+.044)/count,(j+.956)/count
                    warm=(j*7+i*11+side+int(x))%23==0
                    c='ffc660' if warm else tint(glass,.91+.22*sin(j*1.76+side)+.14*i/levels)
                    with k.local(light=1.31 if warm else .083):
                        pane(k,[pos(l,lo+.08,1.012),pos(r,lo+.08,1.012),
                                pos(r,hi-.28,1.012),pos(l,hi-.28,1.012)],c)
            if piers:
                for i in range(count):
                    k.beam(pos(i/count,0,1.035),pos(i/count,h+.27,1.035),.135,trim,n=4)
        k.faces.append(tuple(k.point((u*1.027,v*1.027,h),trim,u/w+.5,v/d+.5,'paving') for u,v in line))
        k.block(0,0,h,w*.76,d*.76,.13,STEEL,tex='canvas')


def modern(k):
    avenue(k)
    # The stepped stone and bronze crown should read above the blue glass wings.
    office(k,-2,3,.46,9.2,9.1,15.6,7,'43758a','e5c397',True)
    office(k,-2,3,16.06,7.75,7.63,7.6,4,'548dab',MARBLE,True)
    office(k,-2,3,23.66,6.17,6.18,4.21,2,'376383',BRASS,True)
    with k.local(-2,3,27.87,angle=pi/4):
        k.turn((0,0,0),[(4.22,0,BRONZE),(3.82,.58,BRASS),(3.49,.7,STEEL),
               (2.47,2.24,'a66136'),(1.93,2.41,BRASS),(.96,3.7,BRONZE),(.77,3.99,IVORY)],4,'canvas')
        for i in range(4):
            a=i*pi/2
            k.beam((4.1*cos(a),4.1*sin(a),.12),(cos(a),sin(a),3.9),.14,BRASS,n=4)
        k.beam((0,0,3.4),(0,0,6.48),.34,BRASS,.1,6)
    office(k,-11,4,.46,6.6,8.9,14.1,6,'6aa4ae',STONE,True)
    office(k,-11,4,14.56,5.1,7.2,4.6,2,'396285',BRONZE)
    office(k,7,6,.46,7.15,6.74,21.6,9,'466382','d8bb93')
    office(k,11,-1.1,.46,5.27,6.84,12.71,6,'495774',STONE,True)
    office(k,-11,-3.52,.46,5.27,5.15,8.26,4,'44718c','e88f56',True)
    k.roof(-11,-3.52,8.75,6.41,5.91,2.68,'ae462b',.53)
    for x,y,h in [(-11,4,19.16),(7,6,22.06),(11,-1.1,13.17)]:
        k.block(x-.43,y+.62,h,3,2,1.55,STONE)
        for s in (-1,1):
            k.drum(x+s*1.21,y-1.43,h,.66,.69,SLATE,n=8)
            k.drum(x+s*1.21,y-1.43,h+.69,.49,.11,INK,n=8)
        k.beam((x+1.51,y,h),(x+1.51,y,h+2.87),.11,BRASS,n=4)
    for s in (-1,1):
        for j in range(3):
            x=-2+s*(4.5+.43*j)
            h=19.7-2.06*j
            k.block(x,-.99,.51,.68,2.71,h,MARBLE,tex='paving')
            k.block(x,-.99,h+.5,.79,2.82,.63,BRASS)
            k.block(x,-2.38,3.21,.22,.14,h-3.54,BRONZE)
    for i in range(4):
        k.block(7,2.51+i*.11,3.87+4.5*i,7.38,.92,.37,IVORY)
        k.bush(9,2.41+i*.11,4.25+4.5*i,.73)
    # A low station with a copper barrel roof forms the foreground, not another tower.
    office(k,0,-5.3,.47,13.42,5,4.67,2,'37687a',MARBLE,True)
    for i in range(12):
        def roof(a,x):
            return (x,-5.3+2.47*cos(a),5.35+2.21*sin(a))
        a,b=pi*i/12,pi*(i+1)/12
        k.face([roof(a,-6.6),roof(b,-6.6),roof(b,6.6),roof(a,6.6)],'81503b','slate')
        for u in [-6.6,-3.3,0,3.3,6.6]:
            k.beam(roof(a,u),roof(b,u),.1,BRASS,n=4)
        for u in [-6.6,6.6]:
            k.face([roof(a,u),roof(b,u),(u,-5.3,5.25)],GLASS,'canvas')
    k.block(0,-8.28,3.34,10.3,1.62,.31,BRASS)
    for x in [-4.61,-2.31,2.31,4.61]:
        k.beam((x,-8.57,.48),(x,-8.57,3.34),.19,MARBLE,n=6)
    k.block(0,-7.89,3.5,4.57,1.31,2.63,'dfb678',tex='paving')
    k.beam((0,-7,6.15),(0,-8.62,6.15),2.26,BRONZE,n=16)
    k.beam((0,-8.62,6.15),(0,-8.84,6.15),1.91,BRASS,n=16)
    with k.local(light=.92):
        k.beam((0,-8.84,6.15),(0,-8.94,6.15),1.64,'ffdb95',n=16)
    for dx,dz in [(.88,.34),(-.41,1.2)]:
        k.beam((0,-9,6.15),(dx,-9,6.15+dz),.14,STEEL,n=5)
    for x in [-5,8]:
        grove(k,x,-12.42,.12,3.25)


def petal(k,x,y,w,d,h,lean,glass):
    """Sculpt the tower and its porcelain ribs on the same swept, sloping section."""
    n=16
    floors=round(h/2.6)
    def p(i,t,s=1):
        a=tau*i/n
        radius=(.91+.27*sin(t*pi)-.52*t**3)*s
        return (x+w*radius*cos(a)+lean*t*t,y+d*radius*sin(a)+t*t,
                .51+t*h-(1-cos(a)*.73-sin(a)*.52)*h*.096*t**4)
    for i in range(n):
        bright=i in (0,4,8,12)
        for j in range(floors):
            t,u=j/floors,(j+1)/floors
            f=u-.082/floors
            colour=tint(glass,1+.28*sin(i*1.82)+.25*t)
            with k.local(finish='glass'):
                pane(k,[p(i,t),p(i+1,t),p(i+1,f),p(i,f)],colour)
            # Stagger occupied floors across the facade, including the seam.
            occupied=(i*13+j*5+floors)%17
            with k.local(light=1.42 if occupied<6 else .1):
                k.face([p(i,f),p(i+1,f),p(i+1,u),p(i,u)],
                       'ffd898' if occupied<3 else 'c4ddff' if occupied<6 else '6682a2','canvas')
            if bright or i in (2,10):
                k.face([p(i-.36,t,1.027),p(i+.36,t,1.027),p(i+.36,u,1.027),p(i-.36,u,1.027)],
                       IVORY if bright else BRASS,'canvas')
        with k.local(light=1.17):
            k.beam(p(i,1),p(i+1,1),.23,ICE,n=5)
        k.face([p(i,1),p(i+1,1),p(i+1,1,.62),p(i,1,.62)],BRASS,'canvas')
    k.faces.append(tuple(k.point(p(i,1,.62),STEEL) for i in range(n)))
    for j in [floors//3,2*floors//3]:
        f=j/floors
        for i in range(n):
            k.face([p(i,f),p(i+1,f),p(i+1,f,1.16),p(i,f,1.16)],IVORY,'canvas')
            k.face([p(i,f,1.16),p(i+1,f,1.16),p(i+1,f+.017,1.16),p(i,f+.017,1.16)],IVORY)


def future(k):
    k.bank(19,16,'7b994d',False)
    k.drum(0,0,.03,16.42,.53,IVORY,n=32,squash=.79)
    k.drum(0,0,.56,15.88,.16,'aabbd0',n=32,squash=.78)
    petal(k,-6.41,3.27,4.14,4.37,35.53,1.51,'7396ba')
    petal(k,6.48,4.57,3.98,3.99,28.71,-.77,'486ca3')
    petal(k,-12.24,-.68,2.97,3.44,16.8,-.91,'95a5bf')
    for z in (12.5,20):
        k.block(0,3.6,z,10.83,2.26,1.28,GLASS,tex='canvas')
        for rise in (0,1.34):
            k.block(0,3.6,z+rise,10.9,2.69,.25,IVORY)
        for j in range(8):
            k.beam((-4+j,2.32,z),(-3+j,2.32,z+1.37),.085,BRASS,n=4)
        for x in (-2.4,2.4):
            k.bush(x,3.17,z+1.52,.92)
    for j in range(5):
        x,y,z=11.64-.28*j,-.17,.72+j*2.67
        k.turn((x,y,z),[(3.33,0,STEEL),(3.49,2.28,'5278a0'),(4.11,2.39,IVORY),
               (4.11,2.88,IVORY),(3.88,2.91,'97a957' if j==4 else 'c9c8bd')],16,'canvas',stretch=(1,.93))
        for a in (1,4):
            k.bush(x+3.49*cos(a),y+3.13*sin(a),z+2.86,.79)
    grove(k,10.52,0,14.29,3.25)
    # Cantilevered garden terraces and the waterfront auditorium.
    for x,y,r,h in [(-7,-4.6,4.36,6.67),(6.8,-5.2,4.6,5.28),(0,-7.8,4.3,3.66)]:
        k.turn((x,y,.5),[(r,0,STEEL),(r*.88,h*.63,GLASS),(r,h*.67,IVORY),
               (r,h*.74,IVORY),(r*.85,h*.75,STEEL),(r*.92,h,'526079'),
               (r,h+.16,IVORY),(r,h+.58,IVORY),(r*.87,h+.59,'7da840')],18,'canvas',stretch=(1,.76))
        for s in [-1,1]:
            grove(k,x+s*1.8,y,h+1.04,2.5+s*.42)
        for i in range(9):
            a=pi+i*pi/8
            k.beam((x+r*cos(a),y+.76*r*sin(a),.6),
                   (x+.86*r*cos(a+.36),y+.66*r*sin(a+.36),h+.47),.13,IVORY,n=4)
    # Loop line: the outer rim and train follow the same rising curve.
    def guide(a,r,z):
        return (r*cos(a),.71*r*sin(a),6.5+1.5*sin(a)+.51*cos(2*a)+z)
    for i in range(44):
        a,b=i*tau/44,(i+1)*tau/44
        for r,s,z,v,c in [(17.42,17.42,0,.61,IVORY),(17.42,15.73,.61,.61,STEEL),
                          (15.73,15.73,.61,0,BRONZE),(17.44,17.44,.31,.48,ICE)]:
            k.face([guide(a,r,z),guide(b,r,z),guide(b,s,v),guide(a,s,v)],c,'canvas')
        if i%4==0:
            x,y,z=guide(a,16.51,0)
            k.beam((x*.86,y*.86,.12),(x,y,z+.08),.36,IVORY,.64,6)
        if i in (31,32,33,34,35):
            for z,v,c in [(.61,.94,RED),(.94,1.51,STEEL),(1.51,1.76,IVORY)]:
                k.face([guide(a,17.3,z),guide(b-.01,17.3,z),guide(b-.01,17.3,v),guide(a,17.3,v)],c,'canvas')
            k.face([guide(a,17.3,1.76),guide(b,17.3,1.76),guide(b,16,1.76),guide(a,16,1.76)],IVORY)
            k.face([guide(a,16,1.76),guide(b,16,1.76),guide(b,16,.61),guide(a,16,.61)],GLASS)
            for t in (a,b):
                k.face([guide(t,16,.61),guide(t,17.3,.61),guide(t,17.3,1.76),guide(t,16,1.76)],BRONZE)


def dish(k,x,y,z,r,angle):
    with k.local(x,y,z,angle,r):
        k.turn((0,0,0),[(.47,0,STEEL),(.44,.18,SLATE),(.24,.21,BRONZE),(.14,.86,IVORY)],9)
        def point(i,f):
            a=tau*i/16
            y=f*sin(a)
            return (f*cos(a),.76*y-.65*f*f*.43,.87+.65*y+.76*f*f*.43)
        for i in range(16):
            k.face([point(i,.03),point(i+1,.03),point(i+1,.53),point(i,.53)],STONE,'canvas')
            k.face([point(i,.53),point(i+1,.53),point(i+1,1),point(i,1)],IVORY,'canvas')
            k.beam(point(i,1),point(i+1,1),.037,BRONZE,n=4)
            if i%4==0:
                k.beam(point(i,1),(0,-.78,1.81),.024,STEEL,n=4)
        k.oval(0,-.78,1.81,.107,.107,.13,RED,6)


def broadcast(k):
    k.bank(19,15,'929947',False)
    k.block(0,0,.08,29.7,19.7,.53,STONE,tex='paving')
    k.block(0,-10,.11,18,4,.42,'ccb799',tex='paving')
    # Stepped, glazed studio wing with a copper cornice and an audio-wave marquee.
    office(k,-8.8,3,.61,10.61,11.5,8.7,4,'477c96',MARBLE)
    office(k,-6.73,-4.63,.61,13.75,6.57,5.16,2,'447691',IVORY)
    k.block(-8.4,-8.01,1.36,8.11,.62,5.3,WINE,tex='canvas')
    for j,h in enumerate([1,2.2,1.34,3.72,2.46,1.06,2.87,1.98,.86]):
        with k.local(light=2.25):
            k.block(-11.53+j*.78,-8.38,4.03-h/2,.38,.18,h,'ffbd58')
    k.block(-6.9,-8.1,.91,12.36,1.48,.41,BRONZE)
    dish(k,-9,3.51,9.45,3.49,.28)
    dish(k,-4.4,-4.77,5.93,2.29,-.31)
    for x,y in [(-15,-4),(-12,-10),(14,-2),(10,7),(-14,6)]:
        grove(k,x,y,.15,4.13)
    with k.local(4.68,1.71,.51):
        k.turn((0,0,0),[(8.94,0,STEEL),(8.94,.62,STONE),(8.08,.72,MARBLE),
                       (7.55,1.17,STEEL),(7.77,3.87,GLASS),(8.13,3.91,IVORY),
                       (8.13,4.48,IVORY),(7.42,4.58,STEEL)],24,'canvas')
        for j in range(24):
            a=j*tau/24
            k.beam((7.56*cos(a),7.56*sin(a),1.21),(7.79*cos(a),7.79*sin(a),3.94),.15,IVORY,n=4)
        # Tapered lattice legs leave open sky beneath the two viewing decks.
        sections=[(4.36,4.63),(8.22,3.46),(12.44,2.51),(16.37,1.87),(20.45,1.51)]
        for i in range(4):
            with k.local(angle=i*pi/2):
                for j,((z,r),(h,s)) in enumerate(zip(sections,sections[1:])):
                    k.beam((-r,-r,z),(-s,-s,h),.55-j*.06,RED,.49-j*.06,6)
                    k.beam((-s,-s,h),(s,-s,h),.21,STEEL,n=4)
                    for sign in (-1,1):
                        k.beam((sign*r,-r,z),(-sign*s,-s,h),.147,IVORY if j%2 else 'f27b44',n=4)
        k.drum(0,0,4.4,.93,16,STEEL,.64,8)
        k.turn((0,0,0),[(2.49,18.87,STEEL),(4.48,20.25,RED),(4.72,20.44,IVORY),
               (4.72,20.91,IVORY),(4.33,21,STEEL),(4.63,22.94,'326083'),
               (4.91,23,BRASS),(4.91,23.42,BRASS),(3.74,23.76,RED),
               (2.51,24.74,RED),(1.69,24.96,IVORY)],24,'canvas')
        for j in range(20):
            a=j*tau/20
            k.beam((4.36*cos(a),4.36*sin(a),20.96),(4.67*cos(a),4.67*sin(a),22.99),.108,IVORY,n=4)
        k.turn((0,0,24.93),[(1.45,0,WINE),(1.16,1.96,RED),(2.48,2.01,IVORY),
               (2.48,2.42,IVORY),(1.91,2.53,STEEL),(1.72,3.42,GLASS),
               (2.06,3.48,RED),(2.06,3.96,RED),(.92,4.21,IVORY)],16,'canvas')
        for j in range(5):
            k.drum(0,0,29.13+j*1.13,.77-.1*j,1.14,RED if j%2==0 else IVORY,.67-.1*j,9)
        with k.local(light=2.58):
            k.oval(0,0,34.85,.54,.54,.58,'ff5933',8)
        with k.local(light=1.16):
            k.ring(0,0,23,4.95,.16,.26,'ffc057',n=24)
    for i in range(5):
        k.block(5,-11.27+i*1.09,.18,7.72-.26*i,1.11,.27+i*.29,MARBLE)
    for i in (-1,1):
        k.beam((5+i*3.56,-11.31,1.67),(5+i*3.56,-6.93,2.86),.106,BRASS,n=4)
        for j in (0,2,4):
            k.beam((5+i*3.56,-11.31+j*1.09,.21+j*.29),
                   (5+i*3.56,-11.31+j*1.09,1.67+j*.29),.105,STEEL,n=4)
    dish(k,11.47,-6.07,.64,3.12,1.36)


def stadium(k):
    k.drum(0,0,.11,17.78,.61,STONE,n=40,squash=.78)
    k.drum(0,0,.73,13.6,.25,'b2593a',n=40,squash=.73)
    for j in range(10):
        k.block(1.76*j-7.92,0,.96,1.76,10.1,.18,'599240' if j%2 else '77b64d',tex='grass')
    for s in (-1,1):
        k.block(0,s*4.84,1.14,17.1,.18,.06,IVORY)
        k.block(s*8.46,0,1.14,.17,9.69,.06,IVORY)
        k.block(s*5.91,0,1.14,.15,5.1,.06,IVORY)
        for end in (-1,1):
            k.block(s*7.2,end*2.51,1.14,2.61,.15,.06,IVORY)
            k.beam((s*8.6,end*1.61,1.14),(s*8.6,end*1.61,2.71),.12,IVORY,n=4)
        k.beam((s*8.6,-1.61,2.71),(s*8.6,1.61,2.71),.12,IVORY,n=4)
    k.block(0,0,1.14,.15,9.69,.06,IVORY)
    k.ring(0,0,1.14,1.82,.15,.06,IVORY,n=16)
    for i in range(6):
        k.ring(0,0,.74,12.98+.84*i,.91,1+i*.95,'a84332' if i%2 else 'cf6041',.75,n=40)
    for i in range(10):
        a=i*tau/10
        k.beam((12.36*cos(a),9.27*sin(a),1.85),(16.89*cos(a),12.67*sin(a),6.83),.36,STONE,n=4)
    k.ring(0,0,.14,17.65,.67,5.95,STEEL,.758,n=40)
    for z in (2.42,5.48):
        k.ring(0,0,z,17.94,.69,.37,STONE,.758,n=40)
    # A continuous folded sail roof rises over both ends. Leave the pitch open.
    def roof(a,r,dz=0):
        return (r*cos(a),.758*r*sin(a),8.36+2.06*cos(2*a)+.28*(r-15)+dz)
    for j in range(40):
        a,b=tau*j/40,tau*(j+1)/40
        pane(k,[(17.65*cos(a),13.38*sin(a),6.08),(17.65*cos(b),13.38*sin(b),6.08),
                roof(b,17.65),roof(a,17.65)],GLASS if j%2 else '478394')
        for r,s in [(14,16.5),(16.5,19.21)]:
            k.face([roof(a,r),roof(a,s),roof(b,s),roof(b,r)],IVORY if j%2 else 'e7ece8','canvas')
        k.beam(roof(a,14),roof(b,14),.19,BRONZE,n=5)
        k.beam(roof(a,19.21),roof(b,19.21),.24,IVORY,n=5)
        k.beam(roof(a,19.21),roof(b,14),.14,STONE,n=4)
        if j%2:continue
        k.beam((17.91*cos(a),13.57*sin(a),0),roof(a,18.44,1.38),.36,MARBLE,n=5)
        k.beam((17.91*cos(a),13.57*sin(a),2.45),roof(b,17.71),.16,STONE,n=4)
        k.beam(roof(a,18.44,1.38),roof(a,14),.126,IVORY,n=4)
        if j%4==0:
            k.face([roof(a,18.61,-.39),roof(b,18.61,-.39),roof(b,18.61,-4.17),
                    roof(a,18.61,-4.17)],WINE,'canvas')
    for s in (-1,1):
        for end in (-1,1):
            x,y=12.52*s,9.37*end
            k.beam((x,y,5),(x,y,14.92),.29,STEEL,n=6)
            k.block(x,y,14.13,4.61,.75,2.3,SLATE)
            for i in range(4):
                for j in range(2):
                    with k.local(light=2.63):
                        k.block(x-1.63+i*1.09,y-.48,14.32+j*1.04,.89,.25,.84,'ffefc2')
    k.block(0,-13.48,.17,10.28,2.47,4.61,STEEL)
    k.block(0,-13.73,4.77,11,3.29,.56,IVORY)
    for i in range(6):
        k.column(i*1.92-4.8,-14.95,.17,4.63,.31)


def laboratory(k):
    k.plaza()
    office(k,6.42,3.32,.51,12.41,11.46,10.19,4,'447a93',IVORY,True)
    office(k,1.5,-5.41,.54,19.24,5.36,5.29,2,LAGOON,IVORY)
    for j in range(3):
        k.block(3.16+3.23*j,4,10.75,2.84,7.41,.77,SLATE)
        for i in range(4):
            k.block(3.16+3.23*j,1.38+i*1.74,11.52,2.62,1.53,.18,'386faa',tex='canvas')
    k.block(2,-8.38,3.38,9.6,2.09,.43,BRASS)
    dish(k,9,-5,5.98,2.27,1.21)
    with k.local(-6.5,3,.51,angle=1.37):
        k.turn((0,0,0),[(7,0,SLATE),(6.71,1.29,IVORY),(6.44,7.9,GLASS),
               (6.77,8.14,IVORY),(6.77,9,IVORY),(6.16,9.28,STEEL),
               (6.11,11,STEEL),(6.63,11.26,BRASS),(6.6,11.82,BRASS)],24,'canvas')
        for j in range(18):
            a=j*tau/18
            k.beam((6.83*cos(a),6.83*sin(a),.43),(6.48*cos(a),6.48*sin(a),8.22),.25,MARBLE,n=4)
        # Two shell halves slide apart on a brass track to expose the telescope.
        for j in range(24):
            for i in range(6):
                def shell(a,b):
                    t=a*tau/24
                    h=b*pi/12
                    return (6.33*cos(t)*cos(h),6.33*sin(t)*cos(h),11.81+6.33*sin(h))
                seam=j in (16,17,18,19)
                points=[shell(j,i),shell(j+1,i),shell(j+1,i+1)]
                if i!=5:points.append(shell(j,i+1))
                k.face(points,STEEL if seam else IVORY if j%2 else 'd0dfea','canvas')
                if j%4==0:k.beam(shell(j,i),shell(j,i+1),.13,BRONZE,n=4)
        for i,(r,c) in enumerate([(1.46,STEEL),(1.63,BRASS),(1.48,IVORY),(1.68,STEEL),(1.72,BRASS)]):
            k.beam((0,-2.84-1.1*i,14.51+.86*i),(0,-3.96-1.1*i,15.38+.86*i),r,c,n=14)
        k.beam((0,-8.37,18.84),(0,-8.48,18.93),1.38,'204e74',n=14)


def spaceport(k):
    k.bank(19,15,'9a947b',False)
    k.block(0,0,.08,31,21,.63,STONE,tex='paving')
    office(k,-9.85,3.73,.73,9.32,12.1,12.28,5,'5c8f9e',IVORY,True)
    k.block(-9.81,-2.67,1,6.89,1.12,8.26,SLATE,tex='canvas')
    for i in range(7):
        k.block(-9.81,-3.31,1.52+i,6.12,.12,.77,'adbdc4')
    dish(k,-9.73,5,13.16,2.61,-.23)
    k.drum(3,0,.71,9.44,1.2,STEEL,n=24)
    k.ring(3,0,1.91,9.31,.71,.23,BRASS,n=24)
    k.ring(3,0,1.91,7.63,.16,.14,IVORY,n=24)
    with k.local(6,4,2):
        for side in range(4):
            with k.local(angle=side*pi/2):
                k.beam((-2.67,-2.67,0),(-2.67,-2.67,23.73),.39,'c15c36',n=6)
                for j in range(5):
                    z=j*4.72
                    k.beam((-2.67,-2.67,z),(2.67,-2.67,z+4.72),.18,STONE,n=4)
                    k.beam((2.67,-2.67,z),(-2.67,-2.67,z+4.72),.18,STEEL,n=4)
        for j in range(6):
            k.block(0,0,j*4.72,5.98,5.98,.48,BRONZE)
            k.block(-2.44,-3,j*4.72,6.42,1.61,.61,BRASS)
        k.beam((2.42,2.42,23.84),(2.42,2.42,28.14),.23,IVORY,n=5)
    # Match the launch film at map scale: engine cluster, tank ribs, interstage,
    # a pressurised capsule and the narrow escape motor above the truss.
    with k.local(1,-3,1.94):
        for x,y in [(0,0),(-.87,-.87),(.87,-.87),(.87,.87),(-.87,.87)]:
            k.turn((x,y,0),[(.64,0,INK),(.64,.21,BRONZE),(.33,1.21,STEEL)],10,'canvas')
        k.turn((0,0,0),[(1.97,1.12,INK),(2.12,1.66,SLATE),(2.12,2.45,STEEL),
               (2.04,2.52,IVORY),(2.04,4.24,IVORY),(2.07,4.33,LAGOON),
               (2.07,4.98,LAGOON),(2.03,5.01,RED),(2.03,5.22,IVORY),(2.03,12.82,IVORY),
               (2.06,12.92,STEEL),(1.91,13.98,INK),(1.91,14.09,BONE),
               (1.91,14.52,IVORY),(1.91,14.61,'e77e35'),(1.91,19.46,'db602b'),
               (1.88,19.62,IVORY),(1.88,20.27,LAGOON),(1.88,20.63,LAGOON),
               (1.84,20.73,IVORY),(1.84,22.84,IVORY),(1.91,22.97,INK),
               (1.84,23.22,BRONZE),(.71,25.34,IVORY),(.5,25.58,STEEL)],24,'canvas')
        for j in range(16):
            with k.local(angle=j*tau/16):
                k.beam((0,-2.05,12.92),(.77,-1.78,14.1),.075,BONE,n=4)
                k.block(0,-1.91,14.68,.087,.08,4.68,'ffa85e',tex='canvas')
                if not j%4:
                    k.block(0,-2.04,6.69,.75,.075,1.21,LAGOON,tex='canvas')
                    k.block(0,-1.86,21.02,.54,.083,1.18,STEEL,tex='canvas')
                    k.beam((0,-1.83,4.1),(0,-2.96,1.27),.19,WINE,n=5)
                    k.beam((0,-2,1.82),(0,-2.96,1.27),.19,RED,n=5)
                    k.beam((0,-.45,25.46),(0,-.27,26.98),.065,STEEL,n=4)
        k.drum(0,0,26.95,.38,1.88,RED,n=8)
        k.turn((0,0,28.83),[(.38,0,STONE),(.06,.79,IVORY)],8,'canvas')
        for z in (7.14,11.36,15.1,19.2,23.02):
            k.beam((1.63,1.68,z),(3.78,4.06,z),.21,BRONZE,n=5)
        with k.local(light=1.4):
            for j in range(12):
                k.drum(2+6.53*cos(j*tau/12),3+6.53*sin(j*tau/12),0,.13,.17,'fcab50',n=6)
    for x in (-11,-7,11):
        k.turn((x,-7,.72),[(1.72,0,STEEL),(1.65,.32,STONE),(1.65,3.61,IVORY),
               (1.72,3.68,RED),(1.72,4,RED),(1.59,4.26,IVORY),(.81,5.24,STONE)],12,'canvas')
    for i in range(12):
        k.block(i*2.42-13.2,-10.37,.71,1.92,.28,.09,BRASS)
    for i in range(4):
        k.block(-12.3+i*1.73,6.71,13.18,1.44,2.16,.64,STEEL)
        k.block(-12.3+i*1.73,6.71,13.83,1.28,2.01,.13,GLASS)
    for x,y,z in [(-7,-7,3.82),(-11,-7,3.82),(11,-7,3.82)]:
        k.beam((x,y+1.54,z),(x,y+3.26,z),.23,BRONZE,n=5)
        k.beam((x,y+3.26,z),(x,y+3.26,.72),.23,STEEL,n=5)
    for x in (-14.6,14.6):
        for j in range(6):
            k.beam((x,j*3-8,.5),(x,j*3-8,2.16),.11,SLATE,n=4)
        k.beam((x,-8,2.16),(x,7,2.16),.13,BRASS,n=4)
    k.block(6,4,26.1,5.79,5.79,.32,STEEL)
    for x in (3.35,8.65):
        k.beam((x,1.27,26.2),(x,1.27,27.56),.14,IVORY,n=4)
        k.beam((x,1.27,27.56),(x,6.71,27.56),.12,BRASS,n=4)
        k.beam((x,6.71,26.2),(x,6.71,27.56),.14,IVORY,n=4)
    for i in range(7):
        k.block(6,1.27+i*.84,26.45,4.43,.67,.18,'4777a4',tex='canvas')
