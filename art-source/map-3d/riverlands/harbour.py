"""The salt coast. +Y is landward; the fairway opens towards -Y."""
from math import atan2, cos, hypot, pi, sin, tau

from atelier import (BEAM, BONE, BRASS, INK, MARBLE, OAK, SLATE, STONE,
                     TILE, WINE, tint)

TAR = '402c2a'
HEMP = 'd4a665'
NAVY = '214363'
SEA = '278e89'
IVORY = 'fff1cb'
RED = 'da4433'


def _line(k, a, b, sag=.42, r=.08, c=HEMP):
    last = a
    for t in (.25, .5, .75, 1):
        x, y, z = (u+(v-u)*t for u, v in zip(a, b))
        p = (x, y, z-4*sag*t*(1-t))
        k.beam(last, p, r, c, n=3)
        last = p


def _cask(k, x, y, z, s=1):
    with k.local(x, y, z, s=s):
        k.turn((0,0,0), [(.86,0,BEAM), (.98,.44,OAK), (1.02,1.1,'e2a159'),
               (.91,1.9,OAK), (.78,2,HEMP), (.72,1.89,BEAM)], 8, 'wood')
        for h in (.32, 1.49):
            k.drum(0,0,h,1.01,.2,INK,n=8)


def _pier(k, start, end, w, rail=False):
    """Planks run across two stringers; put the rope on the port edge only."""
    x, y = start
    dx, dy = end[0]-x, end[1]-y
    length = hypot(dx,dy)
    with k.local(x,y,angle=atan2(dy,dx)):
        n = round(length/.95)
        for i in range(n):
            u = (i+.5)*length/n
            k.block(u,0,1.22,length/n-.055,w+k.rng.uniform(-.14,.23),
                    .38+k.rng.uniform(-.04,.04),k.rng.choice(['c18c54','d99d60','cf9451','bf8651']),tex='wood')
        bays = max(1,round(length/5.2))
        for side in (-1,1):
            v = side*(w/2-.42)
            k.beam((0,v,.93),(length,v,.93),.4,BEAM,n=5)
            for i in range(bays+1):
                u = .47+(length-.94)*i/bays
                h = 3.37 if rail and side>0 else k.rng.uniform(2.12,2.57)
                k.turn((u,v,0), [(.43,-1.6,TAR),(.4,.39,'664034'),(.37,h-.33,BEAM),
                       (.44,h-.24,HEMP),(.4,h,OAK)], 6, 'wood')
                if i and rail and side>0:
                    _line(k,(u-(length-.94)/bays,v,h-.4),(u,v,h-.4),.56,.12)


# A lofting table: distance along keel, half breadth, height of sheer.
# The long run aft ends in a transom; the high stem rakes out over the water.
_STATIONS = ((-9.6,.10,4.13),(-8.1,1.25,3.25),(-6.3,2.18,2.65),
             (-4.4,2.8,2.34),(-2.2,3.1,2.16),(0,3.2,2.11),(2.2,3.14,2.16),
             (4.3,2.96,2.39),(6,2.65,2.76),(7.35,2.23,3.23),(8,1.87,3.63))


def _hull(k, paint, state='afloat'):
    # From garboard to sheer, over the bright gunwale and down the inside.
    levels = ((0,.38),(.36,.77),(.55,.9),(.64,.93),(.86,.99),(.94,1),
              (1,1.03),(1,.88),(.54,.78))
    colors = ('75372a',TAR,HEMP,paint,IVORY,BRASS,'ffc967',BEAM)
    wrecked = state == 'wreck'
    framed = state != 'afloat'
    if wrecked:
        colors = ('423331','553b31','ad7649','724336','97734c','cf965d','b4834c','573b32')

    def pt(i, side, j):
        x, w, z = _STATIONS[i]
        h, f = levels[j]
        return (x*(.9+.1*h), side*w*f, -1+(z+1)*h)

    for i in range(len(_STATIONS)-1):
        for s in (-1,1):
            # Missing strakes expose frames on the ways or a ragged breach at sea.
            count = len(colors)
            if wrecked:
                count = (8,6,4,2,1,1,2,4,6,8)[i] if s<0 else (8,8,6,3,3,4,6,5,8,8)[i]
            elif framed and 1 < i < 9:
                count = 3 if i<6 else 2
            for j in range(count):
                quad = [pt(i,s,j),pt(i+1,s,j),pt(i+1,s,j+1),pt(i,s,j+1)]
                if s>0:
                    quad.reverse()
                k.face(quad[1:]+quad[:1],colors[j],'wood',.1)
            if framed:
                x, y, z = pt(i,s,6)
                tip = (x,y,z+.46)
                if wrecked:
                    tip = (x+k.rng.uniform(-.61,.61),y*1.16,z*k.rng.uniform(.75,1.9))
                k.beam(pt(i,s,0),pt(i,s,2),.22,BEAM,n=4)
                k.beam(pt(i,s,2),tip,.25,'cd9255',.15,4)
        if not wrecked or i not in (3,4,5):
            k.face([pt(i,-1,8),pt(i+1,-1,8),pt(i+1,1,8),pt(i,1,8)],
                   '94613d' if i%2 else 'ac764a','wood',.18)
        k.face([pt(i,1,0),pt(i+1,1,0),pt(i+1,-1,0),pt(i,-1,0)],TAR)
    for i, s in ((0,-1),(-1,1)):
        for j in range(6):
            k.face([pt(i,-s,j),pt(i,s,j),pt(i,s,j+1),pt(i,-s,j+1)],colors[j],'wood')
    k.beam(pt(0,0,0),(-9.69,0,4.48),.26,BEAM,.21,5)
    if framed:
        k.beam((-8.8,0,-.83),(7.5,0,-.83),.45,BEAM,n=5)
    else:
        for i in (2,4,6,8):
            x,w,z = _STATIONS[i]
            k.block(x*.98,0,z-.76,.91,w*1.79,.21,'deaa65',tex='wood')


def _canvas(k, jib=False):
    """Loft the two sails independently, with wind in the belly and narrow reef bands."""
    last = None
    for v in (0,.06,.32,.61,.88,.94,1):
        row = []
        for i in range(9):
            u = i/8
            bow = sin(pi*u)
            if jib:
                x = -11.3+10.35*v+u*(9.6-9.26*v)
                y = .09+bow*(1-v)*1.63
                z = 5.04+10.71*v+(.62*bow-1.12*u)*(1-v)
            else:
                x = -.26+u*(8.64-1.4*v)-.36*v
                y = -.21-.32*x-bow*(.23+1.34*sin(pi*v))
                z = 4.43+9*v+u*(.52+3.24*v)+.48*bow*(1-v)
            c = RED if v>=.94 else ('ffcf79' if v==0 else IVORY)
            row.append(k.point((x,y,z),tint(c,1-.08*(i%2)),u,v,'canvas'))
        if last:
            k.strip(last,row)
        last = row


def _cutter(k):
    _hull(k,NAVY)
    k.beam((-.65,0,0),(-.65,0,19),.33,OAK,.16,8)
    k.beam((-6.9,0,2.2),(-12.34,0,5.47),.25,OAK,.12,6)
    k.beam((-.65,0,13.34),(6.98,-2.46,17.49),.19,BEAM,.13,5)
    k.beam((-.65,0,4.31),(8.75,-2.9,4.86),.17,BEAM,n=5)
    _canvas(k)
    _canvas(k,True)
    head = (-.65,0,16.45)
    k.beam((-12.25,0,5.45),head,.085,TAR,n=3)
    k.beam((-1.7,.09,3.92),(.53,3.06,2.18),.087,TAR,n=3)
    k.beam((6.74,-2.32,17.42),(-.65,0,18.32),.085,TAR,n=3)
    for s in (-1,1):
        for x in (-2.1,.51):
            k.beam((x,s*3.07,2.1),head,.09,TAR,n=3)
        k.beam((7.8,1.78*s,3.55),head,.071,TAR,n=3)
    for i in range(5):
        f = 1-(i+1)*.083
        k.beam((-.65-1.45*f,-3.07*f,16.45-14.35*f),
               (-.65+1.16*f,-3.07*f,16.45-14.35*f),.068,HEMP,n=3)
    k.drum(-.65,0,15.81,.63,.54,BRASS,.87,8)
    k.oval(-.65,0,19,.34,.34,.46,BRASS,6)
    for i in range(5):
        x = i-.65
        y, v = .37*sin(i*1.6), .37*sin((i+1)*1.6)
        k.face([(x,y,17.04+i*.24),(x+1,v,17.28+i*.24),
                (x+1,v,18.8-.07*i),(x,y,18.87-.07*i)],RED,'canvas')
    _cask(k,3.4,.75,.71,.83)
    _cask(k,3.37,-1,.71,.72)


def _tender(k, color, pilot=False):
    _hull(k,color)
    if pilot:
        k.block(1.7,0,1.66,5.3,4.3,2.64,IVORY,(4.6,3.8))
        for s in (-1,1):
            k.block(1.7,s*1.96,3.01,4.34,.23,1.16,NAVY)
            k.block(1.7,s*2.1,2.94,.24,.24,1.35,IVORY)
        k.block(-.76,0,3,.31,3.31,1.2,NAVY)
        k.roof(1.7,0,4.27,5.74,4.56,.73,TILE)
        k.turn((5.5,0,1.72),[(.74,0,INK),(.65,2.38,RED),(.68,2.44,IVORY),
               (.7,3,IVORY),(.88,3.1,INK),(.88,3.48,INK)],8)
        k.beam((-2,0,1),(-2,0,8.65),.18,BEAM,n=5)
        k.beam((-2,-1.95,7.04),(-2,1.95,7.04),.12,HEMP,n=4)
        _line(k,(-8.9,0,4.14),(-2,0,8.52),.36,.09,TAR)
    else:
        for s in (-1,1):
            k.beam((-4.5,-1.25*s,2.22),(2.5,2.46*s,2.02),.14,HEMP,n=5)
            k.beam((2.5,2.46*s,2.02),(4.51,3.5*s,1.86),.17,OAK,.39,5)


def _headland(k, r, h):
    """Shelves of dark wet rock rising to a grassy ledge."""
    k.turn((0,0,0),[(r,-1.5,'3e4142'),(r,.68,'6d655c'),(.9*r,h*.64,'938477'),
           (.73*r,h-.32,'b3a486'),(.67*r,h,'9ea452')],17,'rock',.073,(1,.81),2)
    for i in range(23):
        t = i*tau/23
        w = r*k.rng.uniform(.86,1.02)
        b = k.rng.uniform(1.23,2.38)
        x,y = w*cos(t),w*.8*sin(t)
        k.stone((x,y,-.46),b,k.rng.choice(['847565','928c83','b7a380','736c66']),
                k.rng.uniform(.74,1.41),5)
        if i%3==1:
            k.grass(x*.81,y*.81,h*.6,1.86)
    k.drum(0,0,h-.62,.68*r,.78,STONE,n=14,squash=.82)


def _beacon(k, n=16):
    # White courses and two bands of vermilion continue around to the land side.
    k.turn((0,0,0),[(4.45,-.29,SLATE),(4.29,.7,STONE),(3.96,.89,MARBLE),
           (3.93,1.29,IVORY),(3.52,1.54,STONE)],n,'rock')
    for i,(lo,hi) in enumerate(((1.54,4.92),(4.92,7.06),(7.06,11.28),
                                (11.28,13.39),(13.39,16.22))):
        c = IVORY if i%2==0 else RED
        k.turn((0,0,0),[(3.64-.096*z,z,c) for z in (lo,hi)],n,'brick',repeat=1.25)
    for h in (1.59,8.02,13.86):
        w = .78 if h>2 else 1.54
        height = 1.47 if h>2 else 2.47
        for i in range(4):
            with k.local(angle=i*pi/2):
                y = -3.64+.096*h
                k.block(0,y+.13,h,w,.45,height,INK)
                k.beam((0,y+.43,h+height),(0,y-.1,h+height),w*.5,INK,n=8)
                k.block(0,y,h-.09,w+.39,.57,.23,MARBLE)
    k.turn((0,0,16.12),[(2.12,0,STONE),(2.44,.22,BONE),(2.55,.64,MARBLE),
           (3.22,.92,INK),(3.22,1.29,SLATE),(1.84,1.31,STONE),
           (1.8,1.68,INK),(1.68,1.82,BRASS),(1.68,4.44,'fff994'),
           (1.92,4.5,BRASS),(1.98,4.78,INK)],n)
    for i in range(12):
        a = i*tau/12
        x,y = cos(a),sin(a)
        k.beam((3*x,3*y,17.26),(3*x,3*y,18.66),.095,INK,n=4)
        if i%2==0:
            k.beam((1.68*x,1.68*y,17.82),(1.68*x,1.68*y,20.71),.12,INK,n=4)
    k.ring(0,0,18.54,3.12,.2,.21,BRASS,n=12)
    k.turn((0,0,20.85),[(2.49,0,'672f2c'),(2.49,.37,TILE),(1.73,.84,RED),
           (1.24,1.58,RED),(.34,2.2,TILE)],n,'tiles')
    k.turn((0,0,23.03),[(.36,0,INK),(.46,.53,BRASS),(.26,.94,BRASS),(.04,2.11,BRASS)],8)


def _arcade(k):
    """Three barrel vaults with open water under the walk and separate voussoirs."""
    for i in range(4):
        x = i*5.64
        k.block(x,0,-1,1.88,4.48,2.21,STONE,(1.44,4),'brick')
        k.block(x,0,1.04,1.78,4.36,.38,MARBLE)
        for s in (-1,1):
            k.face([(x-.72*s,2*s,1.41),(x,2*s,4.03),(x+.72*s,2*s,1.41)],STONE,'brick')
        if i==3:
            break
        def section(t,side):
            c = cos(t)
            a = x+2.82
            return [(a+2.1*c,side*2,1.41+2.05*sin(t)),
                    (a+2.82*c,side*2,4.03)]
        for j in range(10):
            a,b = j*pi/10,(j+1)*pi/10
            for s in (-1,1):
                p,q = section(a,s),section(b,s)
                face = [*p,*q[::-1]]
                k.face(face if s<0 else face[::-1],STONE if j%2 else MARBLE,'rock',.13)
            k.face([section(a,-1)[0],section(b,-1)[0],section(b,1)[0],section(a,1)[0]],
                   '88735d','brick')
    k.block(-1.46,0,-.95,3.11,3.97,5,STONE,tex='brick')
    k.block(17.25,0,1.41,.78,3.97,2.64,STONE,tex='brick')
    k.block(7.34,0,4.02,20.97,4.58,.39,BONE,tex='rock')
    for s in (-1,1):
        end = 13.88 if s<0 else 16.92
        k.block(end/2,1.96*s,4.4,end,.51,.5,STONE,tex='brick')
        for u in (0,5.64,11.28,end):
            k.block(u,1.96*s,4.43,.78,.79,1.05,MARBLE)
            k.drum(u,1.96*s,5.44,.54,.34,INK,n=6)


def _customs(k):
    """A covered exchange below the tally rooms; a tide bell at the pier end."""
    k.block(0,0,-.16,10.32,5.67,.48,STONE)
    k.block(0,1,.28,9.96,3.41,3.49,'c2895c',tex='brick')
    for x in (-3.3,0,3.3):
        k.arch(x,-2.38,.26,3.3,2.99,.67,MARBLE)
        k.opening(x,-.71,.39,1.68,2.52,True)
    k.block(0,0,3.62,10.61,5.84,.47,MARBLE)
    k.block(0,.36,4.06,9.92,4.74,3.11,'f1bc7a',tex='brick')
    for angle in (0,pi):
        with k.local(0,.36,angle=angle):
            for x in (-3.3,0,3.3):
                k.opening(x,-2.37,4.46,1.42,2.03)
                for s in (-1,1):
                    k.block(x+s*1.16,-2.52,4.49,.47,.16,1.69,SEA,tex='wood')
    k.roof(0,.24,7.08,10.83,5.56,2.45,TILE)
    # A striped fall protects the scales on the arcade from the afternoon sun.
    for i in range(12):
        a,b = (i-6)*.86,(i-5)*.86
        c = IVORY if i%2 else SEA
        k.face([(a,-3.52,3.61),(b,-3.52,3.61),(b,-2,4.24),(a,-2,4.24)],c,'canvas')
        k.face([(a,-3.52,3.61),((a+b)/2,-3.52,3.18),(b,-3.52,3.61)],c,'canvas')
    with k.local(4.11,.19):
        k.block(0,0,.22,3.57,4.99,8.04,IVORY,tex='brick')
        k.opening(0,-2.5,.34,1.67,2.82,True)
        k.opening(0,-2.5,4.47,1.24,2.45)
        k.block(0,0,8.1,3.98,5.19,.47,MARBLE,(4.26,5.38))
        for x in (-1.45,1.45):
            for y in (-1.85,1.85):
                k.block(x,y,8.5,.46,.46,3.13,BEAM,tex='wood')
        k.beam((-1.58,0,11.16),(1.58,0,11.16),.24,OAK,n=4)
        k.turn((0,0,9.13),[(1.07,0,BRASS),(.98,.28,BRASS),(.68,.76,'ba692b'),
               (.61,1.56,BRASS),(.22,1.98,BRASS)],10)
        k.oval(0,0,9.07,.23,.23,.32,INK,6)
        k.roof(0,0,11.71,4.27,5.14,2.64,SEA,.12)
        k.drum(0,0,14.29,.22,1.01,BRASS,.04,6)


def _wharf_derrick(k):
    k.drum(0,0,0,1.14,.62,BEAM,n=8)
    k.drum(0,0,.59,.83,.28,BRASS,n=8)
    k.beam((0,0,.72),(0,0,7.45),.39,OAK,.23,6)
    k.beam((0,0,2.25),(-4.09,0,6.33),.29,HEMP,.19,5)
    k.beam((0,0,7.27),(-3.94,0,6.25),.105,TAR,n=4)
    k.beam((0,0,7.28),(1.21,0,.47),.13,BEAM,n=4)
    k.beam((-3.89,-.3,6.19),(-3.89,.3,6.19),.42,BRASS,n=8)
    k.beam((-4.21,0,6.24),(-4.21,0,3.15),.093,TAR,n=4)
    k.block(-4.21,0,.71,2.12,1.62,1.56,OAK,tex='wood')
    for s in (-1,1):
        x = -4.21+s*.81
        k.block(x,0,.68,.21,1.68,1.64,HEMP)
        k.beam((x,0,2.29),(-4.21,0,3.19),.082,TAR,n=3)


def _harbor(k):
    _pier(k,(-17.5,7.91),(6.9,7.91),6.38)
    _pier(k,(-15.65,4.76),(-16,-1.84),3.82,True)
    _pier(k,(7.55,4.89),(6.25,-12.35),4.24,True)
    with k.local(-11.1,-4.1,angle=.79,s=.96):
        _cutter(k)
    _line(k,(-14.49,-1.44,2.91),(-15.97,-5.23,2.23),.91,.13)
    with k.local(12.64,-6.8,angle=.99,s=.64):
        _tender(k,SEA)
    _line(k,(7.98,-12.01,2.91),(9.33,-11.9,2.44),.48,.11)
    with k.local(12.33,7.75,s=.62):
        _headland(k,9.85,3.21)
        with k.local(z=3.37):
            _beacon(k,12)
        k.cypress(4.5,2,3.11,8.5)
    with k.local(-1.37,7.93,1.54):
        _customs(k)
    with k.local(6.33,-8.48,1.58,.16):
        _wharf_derrick(k)
    for x,y in ((-9,8.45),(-7.9,6.47),(6.85,-2.31)):
        _cask(k,x,y,1.57,.95)


def _lighthouse(k):
    with k.local(-8.66,6.06):
        _headland(k,9.52,4.23)
        with k.local(-1.84,-.22,4.39,s=.9):
            _beacon(k)
        with k.local(3.26,1.65,4.39,-.23):
            k.house(0,0,5.3,4.24,3.91,TILE,IVORY,z=0)
        for x,y,h in ((-5,2.21,7.36),(-3.8,3.37,5),(1.7,4,5.92)):
            k.cypress(x,y,3.64,h)
    with k.local(.7,5.57,angle=-.31):
        _arcade(k)
        for i in range(6):
            k.block(16.11,-2.6-.81*i,-.84,3.39,.86,4.83-i*.47,STONE,tex='brick')
    _pier(k,(17.71,-6.4),(7.2,-9.32),3.72,True)
    with k.local(-9.6,-8.1,angle=.34,s=.81):
        _tender(k,NAVY,True)
    k.drum(-5.27,-1.92,-1.34,.4,3.53,BEAM,n=6)
    _line(k,(-3.55,-5.92,2.81),(-5.27,-1.92,1.92),.86,.12,TAR)
    _cask(k,10.51,-8.63,1.6)


def _dip_net(k):
    # A bamboo lift net. Both families of knots lie on the same curved surface.
    def mesh(u,v):
        return (6.01*u,4.62*v,.24+1.73*(u*u+v*v))

    for axis in range(2):
        for i in range(11):
            edge = i in (0,10)
            for j in range(11):
                uv = (i*.2-1,j*.2-1)
                p = mesh(*uv) if axis else mesh(*uv[::-1])
                if j:
                    k.beam(last,p,.155 if edge else .064,OAK if edge else 'c9b38a',n=4 if edge else 3)
                if edge and j in (2,5,8):
                    k.oval(*p,.33,.33,.39,BRASS,5)
                last = p
    for u in (-1,1):
        for v in (-1,1):
            k.beam(mesh(u,v),(0,0,8.19),.11,BEAM,n=4)
    k.oval(0,0,8.33,.42,.44,.52,BRASS,6)
    k.beam((0,0,8.29),(0,0,9.23),.13,TAR,n=4)
    k.beam((0,-.43,9.39),(0,11.41,3.93),.21,OAK,.38,6)
    for s in (-1,1):
        k.beam((2*s,10.48,1.41),(0,8.05,11.43),.28,BEAM,.19,5)
        k.beam((0,8.05,11.4),(3.8*s,12.96,1.54),.095,HEMP,n=3)
    k.beam((0,8.05,11.41),(0,-.39,9.31),.12,TAR,n=4)


def _fishery(k):
    _pier(k,(-18.24,6.57),(18.24,6.57),5.21)
    _pier(k,(16.54,4.02),(16,-7.23),3.2,True)
    with k.local(-10.2,-4.93,angle=-.07):
        _dip_net(k)
    with k.local(9.3,-3.68,angle=1.25,s=.84):
        _tender(k,SEA)
        _cask(k,-3.31,.5,.78,.76)
    _line(k,(11.29,2.71,2.78),(13.03,4.62,1.66),.72,.109)
    # Catch hung tail-up to dry, below a striped canvas sunshade.
    with k.local(2.3,6.24,1.56):
        for x in (-5.22,5.22):
            k.beam((x,1.89,0),(x,1.89,7.54),.21,BEAM,n=5)
            k.beam((x,-2.01,0),(x,-2.01,6.37),.24,OAK,n=5)
        k.beam((-5.67,-2.05,5.61),(5.67,-2.05,5.61),.18,OAK,n=5)
        for i in range(8):
            x = (i-4)*1.4
            c = IVORY if i%2 else SEA
            def edge(t):
                return [(u,2.1-4.61*t,7.5-1.21*t-.48*sin(pi*t)) for u in (x,x+1.4)]
            for j in range(4):
                k.face(edge((j+1)/4)+edge(j/4)[::-1],c,'canvas',.23)
            k.face([(x,-2.51,6.29),(x+.7,-2.52,5.42),(x+1.4,-2.51,6.29)],c,'canvas')
        for i in range(7):
            x = (i-3)*1.29
            with k.local(x,-2.06,5.55,s=.81 if i%2 else 1):
                k.turn((0,0,0),[(.13,-3.25,NAVY),(.42,-2.87,'89a9ae'),(.53,-2.06,'deede1'),
                       (.16,-.86,'6f9ba6'),(.48,-.46,SLATE)],6,stretch=(1,.58))
                k.beam((0,0,-.72),(0,0,.13),.086,TAR,n=3)
    for x,y,s in ((12.7,6.18,1.06),(15.21,6.38,.93),(-5.76,6.46,.76)):
        _cask(k,x,y,1.59,s)
    for x,y in ((-17.83,-9.76),(-5.16,-11.47),(14.26,-10.21)):
        with k.local(x,y,motion=4):
            k.turn((0,0,0),[(.52,-.89,TAR),(1.17,-.13,RED),(1.14,.46,RED),
                   (1.03,.57,IVORY),(.83,.99,IVORY),(.78,1.05,RED),(.22,1.43,RED)],9)
            k.drum(0,0,1.35,.13,.97,BEAM,n=5)


def _quay(k, x, y, w, d):
    """Chamfered harbour wall with a tide mark, coping and paved crown."""
    outline = ((-w/2+1,-d/2),(w/2-1,-d/2),(w/2,-d/2+1),(w/2,d/2-1),
               (w/2-1,d/2),(-w/2+1,d/2),(-w/2,d/2-1),(-w/2,-d/2+1))
    last = None
    for z,f,c in ((-1.34,1.02,INK),(.36,1,SLATE),(1.73,.99,STONE),
                  (1.79,1.015,BEAM),(2.12,1.015,MARBLE)):
        ring = [(x+a*f,y+b*f,z) for a,b in outline]
        if last:
            for i in range(8):
                length = hypot(outline[i][0]-outline[i-1][0],outline[i][1]-outline[i-1][1])
                k.face([last[i-1],last[i],ring[i],ring[i-1]],c,'brick',length/14)
        last = ring
    k.faces.append(tuple(k.point(p,'bdac94',(a+w/2)/15,b/d+.5,'rock')
                         for p,(a,b) in zip(ring,outline)))


def _truss(k, x, y, z, length, h, c, n):
    for dz in (0,h):
        k.beam((x,y,z+dz),(x+length,y,z+dz),.24,c,n=4)
    for i in range(n):
        k.beam((x+length*i/n,y,z+h*(i%2)),(x+length*(i+1)/n,y,z+h*(1-i%2)),.16,c,n=4)


def _ways(k, occupied):
    # The two slipways show the same vessel at different stages of construction.
    for s in (-1,1):
        k.beam((-11.12,s*2.49,-.19),(9.06,s*2.49,2.13),.42,BEAM,n=4)
        k.beam((-11.12,s*2.49,.16),(9.06,s*2.49,2.48),.22,SLATE,n=4)
    for i in range(9):
        x = 2.26*i-9.6
        z = .11*x+.59
        k.beam((x,-3.53,z),(x,3.53,z),.41,OAK,n=4)
        if i%2==0:
            for s in (-1,1):
                k.drum(x,s*2.49,-1.58,.36,z+1.58,TAR,n=5)
        if occupied and i in (2,4,6):
            for s in (-1,1):
                k.beam((x,s*3.3,z),(x,s*2,3.22),.32,HEMP,n=4)
    if occupied:
        with k.local(z=3):
            _hull(k,'a33f2c','building')
    else:
        # Steam-bent futtocks, still held to the moulds by temporary wales.
        def keel(x):
            return 1.59+.115*x
        k.beam((-8.5,0,keel(-8.5)),(6.6,0,keel(6.6)),.42,BEAM,n=4)
        k.beam((-8.32,0,keel(-8.32)),(-9.38,0,4.89),.35,OAK,n=4)
        for s in (-1,1):
            last = (-9.14,0,3.82)
            for x,w,h in _STATIONS[1:9]:
                z = keel(x)
                knee = (x,s*w*.69,z+.91)
                tip = (x,s*w,z+h+1.53)
                k.beam((x,0,z),knee,.26,BEAM,n=4)
                k.beam(knee,tip,.25,HEMP,.16,4)
                rail = (x,s*w*.91,z+h+.49)
                k.beam(last,rail,.18,OAK,n=4)
                last = rail
                if 2<w<3:
                    k.beam((x,s*3.29,z-1),knee,.19,BEAM,n=4)
            k.beam((6.02,0,2.28),last,.24,BEAM,n=4)


def _boiler_shop(k):
    """Brick steam plant with tall round-headed lights and a banded flue."""
    k.block(0,0,0,6.12,5.83,6.14,'b35838',tex='brick')
    for angle in (0,pi/2,pi,-pi/2):
        with k.local(angle=angle):
            y = -2.92 if angle in (0,pi) else -3.07
            for x in (-1.34,1.34):
                k.opening(x,y,1.06,1.68,4.06)
    k.block(0,0,5.84,6.6,6.28,.49,MARBLE)
    k.roof(0,0,6.54,6.68,6.48,1.88,SLATE)
    k.turn((1.08,1.19,5.24),[(1.26,0,BEAM),(1.17,1.79,'b45235'),
           (.86,5.32,'bd5337'),(1.06,5.36,STONE),(1.06,5.79,IVORY),
           (.91,5.82,RED),(.97,6.44,RED),(1.11,6.49,INK),
           (1.11,6.78,INK),(.76,6.78,TAR),(.76,6.23,INK)],10,'brick')


def _shipyard(k):
    _quay(k,-.25,9.06,35.36,8.3)
    with k.local(-10.41,-2.61,angle=1.26):
        _ways(k,True)
    with k.local(10.23,-2.71,angle=1.33):
        _ways(k,False)
    with k.local(-9.27,1.26,angle=-.29):
        for x in (-5.22,5.22):
            for s in (-1,1):
                k.beam((x,s*2.53,-1.35),(x,s*.68,13.54),.48,BRASS,.35,5)
                k.drum(x,s*2.53,-1.4,.87,3.2,SLATE,n=7)
                k.beam((x,s*1.34,8.33),(x*.54,s*.72,12.06),.34,OAK,n=4)
        for x in (-6.8,-5.22,5.22,6.8):
            k.beam((x,-.81,13.8),(x,.81,13.8),.23,BRASS,n=4)
        for y in (-.72,.72):
            _truss(k,-6.84,y,12.06,13.68,1.74,BRASS,12)
        k.block(-.72,0,13.54,2.91,2.34,.68,INK)
        for x in (-1.44,0):
            k.beam((x,0,13.58),(x,0,8.28),.09,TAR,n=4)
        k.beam((-1.44,0,8.3),(0,0,8.3),.34,BRASS,n=6)
        for x,y in ((-1.27,-4.49),(-.16,-2.24)):
            k.beam((x,0,8.3),(-.72,y,6.47),.1,BEAM,n=4)
        k.beam((-.72,-5.11,6.48),(-.72,-1.63,6.48),.4,HEMP,n=6)
    # Ribbed barrel vault with daylight monitor and a wheel over the slip.
    with k.local(6.71,9.56,2.11):
        k.block(0,2.62,0,10.22,.42,5.61,BEAM,tex='wood')
        for i in range(11):
            a = i*pi/10
            x,z = 5.44*cos(a),4.4+3.36*sin(a)
            if i:
                k.face([old[0],old[1],(x,3.18,z),(x,-3.18,z)],SLATE,'slate',.45)
                for y in (-3.18,0,3.18):
                    k.beam((old[0][0],y,old[0][2]),(x,y,z),.17,STONE,n=4)
                k.face([old[1],(x,3.18,z),(0,3.18,4.33)],BEAM,'wood')
            old = ((x,-3.18,z),(x,3.18,z))
        for s in (-1,1):
            k.block(s*5.23,0,0,.49,6.07,4.41,'b86848',tex='brick')
            k.beam((s*5.2,-3,2.57),(s*3,-3,4.46),.22,OAK,n=4)
        k.beam((-5.3,-3,4.4),(5.3,-3,4.4),.27,HEMP,n=4)
        k.block(0,0,7.29,4.39,6.08,1.79,'438194')
        for x in (-2.21,2.21):
            for y in (-3,-1,1,3):
                k.block(x,y,7.39,.23,.22,1.71,IVORY)
        k.roof(0,0,9.15,5.23,6.63,1.02,SEA)
        k.beam((0,-3.18,4.48),(0,-3.18,7.67),.19,OAK,n=4)
        k.beam((0,-3.04,6.16),(0,-3.55,6.16),1.12,INK,n=12)
        k.beam((0,-3.55,6.16),(0,-3.66,6.16),.84,BRASS,n=12)
        k.beam((0,-3.67,6.16),(0,-3.82,6.16),.38,BEAM,n=8)
    for x,y in ((-11.53,9.82),(6.32,9.21)):
        for j in range(3):
            for i in range(4-j):
                v,z = y+1.13*i+.56*j-1.73,2.67+.94*j
                k.beam((x-4.45,v,z),(x+4.26,v,z),.57,OAK if i%2 else HEMP,n=7)
    _pier(k,(16.59,4.94),(15.76,-6.7),3.64)
    for y in (-1.3,1.05):
        _cask(k,16.25,y,1.6)
    with k.local(-2.87,9.6,2.12):
        _boiler_shop(k)


def _container(k, x, y, z, c):
    k.block(x,y,z,5.38,2.34,2.18,c)
    for s in (-1,1):
        v = y+1.18*s
        for i in range(8):
            u = x-2.45+.68*i
            k.face([(u,v,z+.08),(u+.18,v,z+.08),(u+.18,v,z+2.11),(u,v,z+2.11)],tint(c,.68))
        k.block(x+s*2.56,y,z+.03,.16,2.41,2.21,tint(c,1.3))
    k.block(x+1.63,y-1.21,z+1.32,1.16,.084,.55,IVORY)


def _crane(k):
    steel = '34688d'
    for s in (-1,1):
        v = s*1.76
        for x in (-2.38,2.38):
            k.beam((x,v,0),(x*.43,v*.81,10.31),.54,steel,.42,5)
            k.block(x,v,0,1.42,1.29,.69,INK)
        k.beam((-2.31,v,3.33),(2.31,v,3.33),.23,steel,n=4)
        for side in (-1,1):
            k.beam((side*1.96,v*.94,3.36),(0,v*.83,7.56),.19,BRASS,n=4)
        k.block(0,v*.84,7.34,3.44,.33,.44,steel)
        k.beam((0,v*.61,10.06),(-1.87,v*.68,15.86),.34,steel,n=4)
        k.beam((-5.08,v*.61,10.71),(-1.87,v*.68,15.86),.15,INK,n=4)
        for x in (6.57,13.3):
            k.beam((-1.87,v*.68,15.86),(x,v*.61,11.54),.11,INK,n=4)
        _truss(k,-5.31,v*.61,10.1,19.32,1.47,RED,16)
    for x in (-5,-1.6,4.3,9.3,13.72):
        k.beam((x,-1.21,10.13),(x,1.21,10.13),.19,SLATE,n=4)
    k.beam((-1.87,-1.31,15.82),(-1.87,1.31,15.82),.28,BRASS,n=4)
    k.block(-4.16,0,8.93,2.98,3.41,2.37,steel,(3.34,3.62))
    k.block(2.06,0,7.94,2.14,2.25,2.1,IVORY,(2.62,2.41))
    k.block(2.22,0,8.67,2.47,2.51,1.04,NAVY)
    k.block(11.09,0,9.73,2.17,2.61,.6,steel)
    for x in (10.35,11.85):
        k.beam((x,0,10.05),(x,0,6.32),.094,TAR,n=4)
    k.block(11.09,0,6.07,2.22,3.26,.48,BRASS)


def _traffic_control(k):
    """Cantilevered pilot station with a wraparound canted bridge and radar."""
    k.block(0,0,0,4.52,4.69,1.12,SLATE)
    k.block(0,0,1,3.93,4.11,6.67,IVORY,(3.16,3.44))
    for angle in (0,pi/2,pi,-pi/2):
        with k.local(angle=angle):
            for z in (2.48,4.57,6.41):
                k.block(0,-2.11+.054*z,z,2.29,.33,.79,NAVY)
    k.block(0,0,7.35,3.62,3.77,1.46,RED,(6.37,5.83))
    k.block(0,0,8.69,6.76,6.21,.48,IVORY)
    with k.local(finish='glass'):
        k.block(0,0,9.08,5.34,4.83,2.14,'327596',(6.39,5.92))
    for s in (-1,1):
        for x in (-2.67,-.9,.9,2.67):
            k.beam((x,2.42*s,9.13),(x*1.2,2.97*s,11.19),.12,IVORY,n=4)
        k.beam((2.68*s,0,9.13),(3.21*s,0,11.19),.12,IVORY,n=4)
    k.block(0,0,11.08,7.07,6.44,.53,IVORY)
    k.block(0,0,11.57,6.47,5.82,.24,NAVY)
    k.drum(0,0,11.78,.84,1.64,IVORY,.46,8)
    k.block(0,0,13.39,4.06,.53,.52,RED)
    k.beam((-2,1,11.72),(-2,1,15.13),.14,INK,n=5)
    k.oval(-2,1,15.17,.25,.25,.34,RED,6)


def _seaport(k):
    _quay(k,-.22,8.69,35.1,9.19)
    _quay(k,11.66,-4.02,12.16,15.85)
    with k.local(-14.41,9.55,2.12):
        _traffic_control(k)
    for x in (6.64,10.19):
        k.block(x,1.23,2.13,.23,14.32,.14,SLATE)
    for i in range(6):
        x = -16.81+i*6.54
        k.drum(x,4.7,2.1,.36,.81,INK,n=6)
        k.drum(x,4.7,2.85,.52,.31,BRASS,n=6)
        k.beam((5.53,-10.43+i*2.59,-.41),(5.53,-10.43+i*2.59,2.06),.33,INK,n=6)
    with k.local(-11.65,-5.06,angle=1.03,s=1.14):
        _hull(k,NAVY)
        k.block(-1.12,0,1.69,10.33,4.69,.37,SLATE)
        for i,c in enumerate((RED,SEA,BRASS)):
            _container(k,-2.67,1.19*(i%2*2-1),2.06+2.24*(i//2),c)
        k.block(4.56,0,1.76,4.34,4.42,3.43,IVORY,(3.67,3.98))
        k.block(4.29,0,4.33,4.16,4.79,1.13,NAVY,(4.62,4.97))
        k.block(4.29,0,5.43,4.93,5.32,.42,IVORY)
        k.turn((5.24,0,5.78),[(.82,0,INK),(.82,1.73,RED),(.86,1.85,IVORY),
               (.86,2.33,IVORY),(.89,2.38,INK),(.89,2.94,INK)],8)
        k.beam((-7.44,0,1.56),(-7.44,0,7.46),.14,IVORY,n=5)
        _line(k,(-7.44,0,7.46),(2.09,0,5.89),.67,.085,INK)
    with k.local(-8.34,7.79,2.12,-1.99,.96):
        _crane(k)
    with k.local(9.39,3.82,2.12,-1.82):
        _crane(k)
        with k.local(11.09,0,3.9,pi/2):
            _container(k,0,0,0,BRASS)
    for i,(x,y,n) in enumerate(((-.45,7.09,2),(-.45,9.68,3),(14.75,9.33,2),
                                (14.77,-3.7,2),(14.77,-6.22,3),(8.91,-9.24,1))):
        for j in range(n):
            _container(k,x,y,2.12+2.26*j,(RED,SEA,BRASS,'5095b3',WINE)[(i+2*j)%5])


def wreck(k):
    """The cutter on a reef: a hard list, a snapped yard and strips of canvas."""
    with k.local(.1,-.36,-.13,.39,1.78):
        start = len(k.points)
        _hull(k,BEAM,'wreck')
        k.beam((-2.12,.2,-.73),(2.79,-.28,8.24),.44,OAK,.28,7)
        k.beam((-3.26,-.35,6.89),(5.76,-.74,4.58),.24,BEAM,.16,5)
        _line(k,(-9.32,0,4.23),(2.65,-.32,8.07),1.55,.088,TAR)
        _line(k,(2.65,-.32,8.07),(7.53,1.48,3.15),.91,.083,TAR)
        for i,drop in enumerate((2.32,3.73,1.06,2.28,3.84,2.44,.42,1.83,1.35)):
            x,y,h = i*.95-3.12,-.41-i*.04,6.82-i*.24
            k.face([(x-.52,y-.5,h-drop),(x+.13,y-.49,h-drop*.7),
                    (x+.93,y-.04,h-.24),(x,y,h)],'dbb47d' if i%2 else MARBLE,'canvas')
        for i in range(start,len(k.points)):
            x,y,z = k.points[i]
            k.points[i] = (x,.94*y-.34*z,.34*y+.94*z-.086*x)
    for x,y,r in ((-16.4,-3.71,2.74),(-13.11,-1.46,1.92),(13.57,2.69,3.41),
                  (16.64,1.8,1.92),(16.17,5.12,2.25),(13.53,-1.8,1.66)):
        k.stone((x,y,-.34),r,'706857',1.03,6)
    for x,y,a,w in ((-9,-10,.27,5.51),(-3,-9.34,.54,6.2),(1.3,7.51,-.2,7.72),
                    (8.33,-5.11,.53,4.36),(9.11,-7.83,.31,3.45)):
        with k.local(x,y,angle=a):
            k.beam((-w/2,0,-.21),(w/2,0,.14),.39,OAK,.29,4)


def port(k, key):
    scenes = {'harbor': _harbor, 'lighthouse': _lighthouse, 'fishery': _fishery,
              'shipyard': _shipyard, 'seaport': _seaport}
    if key not in scenes:
        raise ValueError(key)
    scenes[key](k)
