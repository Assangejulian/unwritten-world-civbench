"""Runway 09/27. Positive Y points behind the aircraft in the map camera."""
from math import cos, pi, sin

from atelier import BONE, GLASS, INK, WHEAT
from skyline import pane

STEEL = '456074'
EDGE = 'aebdc2'
PAINT = 'fff6d7'
SAFETY = 'f48229'
PANE = '287490'


def stripe(k, x, y, w, d, c=PAINT, z=.69):
    a, b = w/2, d/2
    k.face([(x-a,y-b,z),(x+a,y-b,z),(x+a,y+b,z),(x-a,y+b,z)], c)


def threshold(k, code):
    # Inbound runway designators, readable from either end.
    for i, digit in enumerate(code):
        y = -.68+i*1.36
        for j in {'0':'012456','9':'012346','2':'01356','7':'014'}[digit]:
            x, dy, w, d = [(-1,0,.32,1.14),(-.5,.41,1,.32),(-.5,-.41,1,.32),
                           (0,0,.32,1.14),(.5,.41,1,.32),(.5,-.41,1,.32),
                           (1,0,.32,1.14)][int(j)]
            stripe(k, x+13.4, y+dy, w, d)
    for i in range(10):
        stripe(k,16.92,(i-4.5)*.97,2.85,.5)
    for y in [-3.6,3.6]:
        stripe(k,10.23,y,2.24,1)


def apron(k):
    # Chamfer the slab corners to clear adjacent city streets and cliffs.
    outline = [(-14,-16),(14,-16),(20,-10),(20,8),(14,14),(-14,14),(-20,8),(-20,-10)]
    prev = None
    for h, s, c in [(-4,.94,'76694e'),(-.18,1,'9e8b66'),(.18,1,'877e62'),
                    (.32,.98,'cfba8e'),(.33,.93,'6a8252')]:
        ring = [(x*s,y*s,h) for x,y in outline]
        if prev:
            for i in range(8):
                k.face([prev[i-1],prev[i],ring[i],ring[i-1]],c,'paving')
        prev = ring
    for i in range(8):
        k.face([prev[i-1],prev[i],(0,0,.33)],'798947','grass')
    k.block(0,4,.31,36.7,11.6,.21,'98998f',tex='paving')
    for i in range(-4,5):
        stripe(k,i*3.84,3.9,.08,10.9,STEEL,.54)
    for i in range(-2,3):
        stripe(k,0,3.97+i*2.62,36.6,.092,STEEL,.54)
    for x in [-10,1.6,12.3]:
        stripe(k,x,2.95,.19,4.4,WHEAT,.59)
        for y in [1.69,3.41]:
            stripe(k,x,y,1.87,.17,WHEAT,.59)
    # The Skywake stand reaches Y=4.70. Only paint in the centre of the apron.
    for s in (-1,1):
        stripe(k,s*14.62,2.99,.15,4.53,PAINT,.58)
        for i in range(6):
            with k.local(s*13.97,1.28+i*.62,angle=s*.45):
                stripe(k,0,0,1.13,.18,WHEAT,.58)
    for s in [-1,1]:
        for i in range(14):
            stripe(k,s*(i*1.3+.58),.44,.8,.17,PAINT,.58)
    # Set the centre line just below the wheel contact plane at .76.
    k.block(0,-6.6,.29,38.4,11.6,.32,'344452',tex='canvas')
    stripe(k,0,-6.6,37.05,9.91,'526170',.63)
    for s in (-1,1):
        for side in (-1,1):
            for i in range(3):
                stripe(k,s*(7.1+i*.63),-6.6+side*(1.17+i*.26),
                       7.3-i*1.26,.19,'384653',.656)
    for i in range(-3,4):
        stripe(k,i*2.76,-6.6,1.59,.26)
    for s in [-1,1]:
        with k.local(y=-6.6,angle=0 if s==1 else pi):
            threshold(k,'27' if s==1 else '09')
        y = -6.6+s*5.06
        stripe(k,0,y,37.1,.2)
        for x in range(-18,19,3):
            with k.local(light=1.25):
                k.drum(x,y+s*.45,.61,.15,.09,'84eaff' if abs(x)<15 else 'ff643a',n=5)
        stripe(k,s*18.66,-6.6,.23,10.35)
    for x in [-12,12]:
        # Edge chevrons on the taxiway turnoffs.
        for i in range(5):
            with k.local(x=x+(i-2)*.78,y=-.17,angle=.49):
                stripe(k,0,0,.39,1.09,SAFETY,.68)


def hangar(k):
    # Ribbed barrel vault over two pocket doors and a recessed maintenance bay.
    k.block(0,9.47,.38,12.56,7.41,.24,STEEL)
    k.block(0,11.72,.56,12.56,2.81,4.35,STEEL)
    k.block(0,10.21,.61,7.11,.23,4.18,'142436')
    k.block(0,8.13,4.64,11.48,4.9,.24,INK)
    for i in range(3):
        with k.local(light=.84):
            k.block(0,6.41+i*1.46,4.51,4.63,.24,.16,BONE)
        k.block(0,10.05,1.22+i*.82,6.4,.17,.24,STEEL)
    for side in [-1,1]:
        k.block(side*4.66,8.09,.56,3.24,4.75,4.32,STEEL)
        stripe(k,side*2.39,7.8,.16,4.3,WHEAT,.66)
        for i in range(4):
            k.block(side*6.30,6.25+1.94*i,.47,.19,.27,4.54,EDGE)
        k.block(side*4.27,5.52,.7,2.52,.16,4.25,'99aeb8')
        for i in range(4):
            x = side*(3.25+i*.66)
            k.block(x,5.39,.7,.102,.15,4.1,STEEL)
            with k.local(finish='glass'):
                k.block(x+.31*side,5.38,3.19,.52,.1,.76,GLASS)
        k.block(side*4.39,5.32,1.22,2.43,.18,.39,SAFETY)
        k.block(side*5.95,5.58,.49,.62,.77,4.73,EDGE)
        for row in range(4):
            k.block(side*5.95,5.16,1.11+row*.94,.59,.1,.48,SAFETY)
        with k.local(light=1.41):
            k.block(side*3.5,5.26,4.46,1.62,.28,.28,BONE)
    k.block(0,5.5,4.77,12.91,.74,.4,'9bb0b4')
    # Fanlights follow the vault at both ends, including the landside view.
    for y in [5.61,13.24]:
        for i in range(-4,5):
            a,b = i*1.27-.54,i*1.27+.54
            with k.local(finish='glass',light=.19):
                pane(k,[(a,y,5.24),(b,y,5.24),(b,y,7.51-.057*b*b),(a,y,7.51-.057*a*a)],'60bcd7')
    k.block(0,13.17,1.72,12.51,.19,2.18,'7996a5')
    for i in range(7):
        k.block((i-3)*1.76,13.32,2.21,1.49,.13,1.32,PANE)
    def arc(i,y,z=0):
        a = pi*i/12
        return (6.58*cos(a),y,z+4.86+2.98*sin(a))
    with k.local(finish='alloy'):
        for i in range(12):
            d = i+1
            k.face([arc(i,5.29),arc(i,13.35),arc(d,13.35),arc(d,5.29)],
                   '517e99' if i%3==0 else '6c98ad')
            for y in [5.26,13.35]:
                k.face([arc(i,y,-.21),arc(i,y,.14),arc(d,y,.14),arc(d,y,-.21)],PAINT)
            for y in [5.26,7.3,9.3,11.3,13.19]:
                k.face([arc(i,y,.09),arc(i,y+.17,.09),arc(d,y+.17,.09),arc(d,y,.09)],'d3e5e7')
    for i in range(12):
        k.face([arc(i,5.65),arc(i+1,5.65),(0,5.65,4.86)],STEEL)
        k.face([arc(i+1,13.2),arc(i,13.2),(0,13.2,4.86)],STEEL)
    for x in [-2.33,2.33]:
        k.block(x,9.29,7.21,1.48,6.85,.59,INK)
        for j in range(4):
            with k.local(finish='glass'):
                k.block(x,6.77+j*1.68,7.78,1.23,1.46,.18,'71bdd1')


def terminal(k):
    # Long arrivals hall; wrap the curtain wall onto the street frontage.
    k.block(6,9.4,.35,18.45,7.28,3.29,STEEL)
    k.block(6,9.4,3.54,18.91,7.69,.44,'a3b7bf')
    for y,sign in [(5.7,-1),(13.1,1)]:
        for i in range(12):
            x=-2.43+1.52*i
            with k.local(finish='glass',light=.44 if i in (3,4,9) else .12):
                pane(k,[(x-.67,y,.79),(x+.67,y,.79),(x+.67,y,3.27),(x-.67,y,3.27)],
                     'ffd08b' if i in (3,4,9) else '479bb8')
            if i%2==0:
                k.block(x-.76,y+sign*.11,.49,.23,.32,3.09,PAINT)
        k.block(6,y,2.82,18.72,1.02,.28,PAINT)
        k.block(6,y+sign*.53,2.89,18.74,.1,.21,SAFETY)

    # Three folded shells. The tall centre flight hall shares a low gutter
    # with both wings. Their splayed front trusses sit behind Y=5.1.
    for x,width,rise in [(-1.05,4.4,1.36),(3.95,5.6,2.93),(8.95,4.4,1.36)]:
        def height(t):
            return 6.92+rise*(1-t*t)
        for j in range(6):
            t=j/3-1
            a,b=x+width*t/2,x+width*(t+1/3)/2
            ha,hb=height(t),height(t+1/3)
            for y,lean in [(6.33,-.61),(12.37,.41)]:
                with k.local(finish='glass',light=.23):
                    pane(k,[(a,y,3.98),(b,y,3.98),(b,y+lean,hb-.26),(a,y+lean,ha-.26)],
                         ['4493af','76c8d9','60afcd'][j%3])
                if j:
                    k.beam((a,y,3.98),(a,y+lean,ha-.21),.088,STEEL,n=4)
            for y in [5.13,13.32]:
                k.face([(a,y,ha-.51),(b,y,hb-.51),(b,y,hb),(a,y,ha)],PAINT)
            with k.local(finish='alloy'):
                k.face([(a,5.13,ha),(b,5.13,hb),(b,13.32,hb),(a,13.32,ha)],'e6efea')
            if j in (1,2,3,4):
                with k.local(finish='glass'):
                    pane(k,[(a,6.65,ha+.05),(b,6.65,hb+.05),
                            (b,11.61,hb+.05),(a,11.61,ha+.05)],'3593b8')
            k.beam((a,5.16,ha+.03),(a,13.3,ha+.03),.095,EDGE,n=4)
        for s in [-1,1]:
            u=x+s*width/2
            k.beam((u,5.66,3.91),(x+s*width*.23,5.34,height(.46)-.14),.17,PAINT,n=4)
            k.face([(u,6.33,3.98),(u,12.37,3.98),(u,12.78,6.9),(u,5.72,6.9)],PANE)
    for x in [-3.25,1.15,6.75,11.15]:
        k.block(x,5.57,3.82,.28,.51,3.18,SAFETY)
        k.block(x,12.6,3.82,.24,.49,3.18,EDGE)


def control_tower(k):
    # Tapering service core, flared control room and a striped aerial.
    k.block(0,0,3.68,3.58,4.41,7.51,PANE,(2.74,3.06),'canvas')
    for s in (-1,1):
        k.block(s*1.44,0,3.89,1.04,4.87,7.29,PAINT,(.65,3.64),'canvas')
        for i in range(4):
            k.block(0,s*(2.23-i*.14),4.34+i*1.49,2.07,.27,.14,EDGE)
    k.turn((0,0,10.72),[(2.34,0,STEEL),(3.84,1.21,STEEL),
                        (3.86,1.54,PAINT),(3.13,1.64,INK)],10)
    with k.local(finish='glass',light=.48):
        k.drum(0,0,12.36,2.97,2.45,'55d3e7',3.61,10)
    for i in range(10):
        a = i*pi/5
        k.beam((3*cos(a),3*sin(a),12.25),(3.65*cos(a),3.65*sin(a),14.84),.117,INK,n=4)
        k.beam((3.6*cos(a),3.6*sin(a),12.24),(3.6*cos(a),3.6*sin(a),12.94),.067,EDGE,n=3)
    k.ring(0,0,12.89,3.66,.14,.1,PAINT,n=10)
    k.drum(0,0,14.76,3.94,.42,PAINT,n=10)
    k.drum(0,0,15.17,3.78,.36,SAFETY,3.53,10)
    k.drum(0,0,15.5,3.34,.21,STEEL,n=10)
    k.drum(0,0,15.71,1.24,.97,EDGE,n=10)
    for i in range(6):
        k.drum(0,0,16.67+i*.61,.21,.62,PAINT if i%2 else SAFETY,n=6)
    with k.local(light=1.85):
        k.oval(0,0,20.47,.32,.32,.39,'ff4121')
    k.drum(-2.01,0,15.65,.095,2.51,INK,n=5)
    k.drum(2.13,0,15.65,.76,.35,INK,n=8)
    k.oval(2.13,0,16.56,.85,.85,.89,PAINT)
    k.beam((-1,0,17.42),(1,0,17.42),.11,STEEL)


def tug(k):
    k.block(0,0,.92,4.27,1.8,.93,SAFETY)
    k.block(.84,0,1.8,1.78,1.73,1,INK,(1.44,1.53))
    k.block(.84,0,2.79,1.79,1.8,.23,PAINT)
    k.block(.84,0,2.97,.76,.41,.29,SAFETY)
    for side in [-1,1]:
        for x in [-1.31,1.31]:
            k.beam((x,side*.76,1.05),(x,side*1.06,1.05),.48,INK,n=8)
            k.beam((x,side*1.05,1.05),(x,side*1.11,1.05),.22,EDGE,n=8)


def watch(k):
    # Braced timber observation deck with a checkerboard recognition panel.
    for s in [-1,1]:
        for t in [-1,1]:
            k.beam((s*2.3,t*2.3,.36),(s*1.85,t*1.85,6.5),.24,'71543b',n=4)
            k.beam((s*2.3,t*2.3,.47),(-s*1.85,t*1.85,6.4),.13,'a08053',n=4)
            k.beam((s*2.3,t*2.3,.47),(s*1.85,-t*1.85,6.4),.13,'a08053',n=4)
    k.block(0,0,6.3,5.9,5.9,.35,'b48149')
    k.block(0,0,6.62,4.4,4.4,1.8,'776847')
    for i in range(5):
        for j in range(2):
            k.block((i-2)*.85,-2.26,6.63+.85*j,.86,.16,.86,PAINT if (i+j)%2 else 'b2372a')
    with k.local(finish='glass',light=.34):
        k.block(0,0,8.35,4.54,4.54,1.72,PANE)
    for s in [-1,1]:
        for i in range(-2,3):
            k.block(1.1*i,2.3*s,8.3,.13,.16,1.86,BONE)
    k.block(0,0,10,5.1,5.1,1.08,'687253',(.4,.4),'canvas')
    k.drum(0,0,11,.09,2,STEEL,n=5)
    with k.local(light=2):
        k.oval(0,0,13.04,.22,.22,.24,'ff361a')


def shelter(k):
    # The soil mantle flares into the taxiway, with a recessed armoured portal.
    def arch(i,y,r):
        a=pi*i/14
        return (r*cos(a),y,.54+r*.84*sin(a))
    for i in range(14):
        a,b=i,i+1
        for r1,y1,r2,y2,c,tex in [
            (4.97,5.14,5.62,5.14,'c6bda4','paving'),
            (5.62,5.14,5.62,6.27,'877f73','paving'),
            (5.62,6.27,6.09,7.02,'789055','grass'),
            (6.09,7.02,6.09,12.29,'657e43','grass'),
            (6.09,12.29,5.28,13.41,'586e3d','grass'),
            (4.97,6.34,4.97,5.14,'4a504b','paving')]:
            k.face([arch(a,y1,r1),arch(a,y2,r2),arch(b,y2,r2),arch(b,y1,r1)],c,tex)
        k.face([arch(a,6.32,4.98),arch(b,6.32,4.98),(0,6.32,.54)],'17212a')
        k.face([arch(b,13.41,5.28),arch(a,13.41,5.28),(0,13.41,.54)],'546b3f','grass')
    for i in range(9):
        x=(i-4)*.99
        h=.84*(4.97**2-(abs(x)+.5)**2)**.5
        k.block(x,6.02,.54,.94,.31,h,'626d62' if i!=4 else '384a46')
        k.block(x,5.84,1.38,.94,.08,.36,'e6b557')
    k.block(0,10.8,5.26,3.27,1.62,.91,'868975')
    for i in range(5):
        k.block(0,10.2+i*.29,6.15,2.77,.16,.14,INK)
    with k.local(light=1.32):
        k.block(0,5.1,4.86,2.66,.23,.29,PAINT)


def strategic_bay(k):
    # Low, wide maintenance hall. The roof trusses span the entire open bay.
    k.block(0,9.41,.41,20.8,7.93,.26,'999d99')
    k.block(0,12.88,.65,20.8,1.03,5.92,STEEL)
    k.block(0,12.31,.67,16,.14,5.62,'172b39')
    for s in [-1,1]:
        k.block(9.1*s,9.33,.64,2.64,7.97,6.03,'748899',tex='canvas')
        for i in range(6):
            k.block(s*(5.39+i*.91),5.49,.68,.87,.42,5.68,'9aaab2')
            k.block(s*(5.39+i*.91),5.25,2.94,.84,.13,.55,STEEL)
        for i in range(7):
            k.block(10.42*s,6.07+i*1.12,.69,.24,.25,5.98,EDGE)
        k.block(10.13*s,5.16,.65,.44,.51,5.94,SAFETY)
        k.block(3.86*s,8.78,.67,.12,6.26,.05,WHEAT)
        for j in range(5):
            k.block(10.12*s,4.88,.87+j*1.04,.47,.12,.52,BONE)
    k.block(0,9.25,6.44,21.52,8.54,.64,INK)
    for i in range(8):
        x=(i-3.5)*2.68
        with k.local(finish='alloy'):
            k.block(x,9.25,7.02,2.67,8.54,.5,'c2cbd0',tex='canvas')
        for y in [5.13,13.28]:
            k.beam((x-1.34,y,6.52),(x,y,7.47),.12,PAINT,n=4)
            k.beam((x+1.34,y,6.52),(x,y,7.47),.12,PAINT,n=4)
        with k.local(finish='glass',light=.15):
            k.block(x,9.36,7.51,1.28,5.43,.18,'39879d')
        for y in [8.1,9.41,10.72]:
            k.block(x,y,7.69,1.3,.12,.07,EDGE)
    for i in range(4):
        with k.local(light=1.27):
            k.block(0,6.14+i*1.58,6.33,8.84,.28,.16,BONE)
    for i in range(-4,5):
        k.block(i*2.36,5.01,6.41,2.34,.28,.25,SAFETY)
    # Fixed sloped radar array and jet blast deflectors off the active lane.
    k.drum(-8.22,10.44,7.49,.96,1.38,INK,n=8)
    for i in range(3):
        k.block(-8.22,10.16+i*.29,8.73+i*.84,4.31,.74,.86,STEEL)
        for j in range(6):
            k.block(-9.96+j*.695,9.75+i*.29,8.76+i*.84,.64,.16,.74,'819795')
    for j in range(5):
        y=.65+j*.91
        k.face([(12.53,y,.54),(17.44,y,2.74),(17.44,y+.85,2.74),(12.53,y+.85,.54)],EDGE,'paving')
        k.beam((17.31,y,2.67),(17.31,y,.42),.11,STEEL,n=4)
        k.block(17.44,y+.42,2.66,.21,.91,.24,SAFETY if j%2 else BONE)


def airport(k,n):
    apron(k)
    if n==86:
        with k.local(x=-9.18):
            hangar(k)
        with k.local(x=11.6,y=9.4):
            watch(k)
        for j in range(3):
            x=1.19+j*2.42
            k.drum(x,10,.35,1.13,2.51,'b7ac82',n=10)
            k.drum(x,10,2.7,1.19,.26,'ba5332',n=10)
            k.drum(x,10,2.96,.68,.23,'766c51',n=10)
    elif n==289:
        for x in [-9.74,2.78]:
            with k.local(x=x):
                shelter(k)
        with k.local(x=12.94,y=8.96,z=-2.33,s=.84):
            control_tower(k)
    else:
        with k.local(x=-5.64):
            strategic_bay(k)
        with k.local(x=7.91,y=3.82,z=.18,s=.65):
            terminal(k)
        with k.local(x=11.2,y=9.24,z=-1.19):
            control_tower(k)
    with k.local(x=-15.12,y=2.63,angle=-.26):
        tug(k)
    # Windsock, entirely outside the parking rectangle and runway.
    k.drum(-17.58,5.68,.47,.13,6.7,PAINT,n=6)
    for i in range(5):
        k.beam((-17.58-.44*i,5.68,6.94-.17*i),(-18.02-.44*i,5.68,6.77-.17*i),
               .51-.065*i,SAFETY if i%2==0 else PAINT,.445-.065*i,n=6)
    if n==290:
        return
    for j in range(2):
        k.block(15.61+j*1.51,2.73,.53,1.29,1.73,1.31,SAFETY if j else EDGE)
        k.block(15.61+j*1.51,2.73,1.8,.32,1.75,.1,INK)
