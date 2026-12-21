"""Riverlands pasture and mulberry studies. Animals face local +X; +Z is up."""
from math import cos, pi, sin, tau

from atelier import tint


IVORY = 'fff1d4'
UMBER = '422d29'
HOOF = '302426'
UP = pi / 2


def _loft(k, sections, n, paint=None, tex='fur', capped=True):
    """Follow an XZ spine with oval slices: x, z, half-width, depth, pitch, pigment.

    Start each slice at the belly so the nap runs down the back without a seam.
    Use the same construction vertically for legs, root flares and cocoons.
    """
    prev = None
    for j, (x, z, width, depth, pitch, pigment) in enumerate(sections):
        row = []
        for i in range(n+1):
            t = tau*i/n
            side, up = sin(t), -cos(t)
            p = (x-depth*up*sin(pitch), width*side, z+depth*up*cos(pitch))
            c = paint(j, side, up, pigment) if paint else pigment
            light = 1 + .13*up - .045*side + .035*sin(3*t+j*2)
            row.append(k.point(p, tint(c, light), i/n, j/(len(sections)-1), tex))
        if prev is None and capped:
            k.faces.append(tuple(reversed(row[:-1])))
        elif prev:
            k.strip(prev, row)
        prev = row
    if capped:
        k.faces.append(tuple(prev[:-1]))


def _bead(k, x, y, z, r, h, c, n=5):
    """Small flecks of volume, lit at the crown."""
    low = k.point((x,y,z-h), tint(c,.62))
    top = k.point((x-r*.17,y,z+h), tint(c,1.34), .16, 1)
    rim = [k.point((x+r*cos(i*tau/n),y+r*sin(i*tau/n),z), c, i*.04, .5)
           for i in range(n)]
    for a,b in zip(rim,rim[1:]+rim[:1]):
        k.faces.extend(((a,b,top),(b,a,low)))


def _barrel(k, kind, hide, pied, young):
    cow = kind == 'cow'
    deer = kind == 'deer'
    width = 1.69 if cow else (1.24 if deer else 1.43)
    depth = 2.03 if cow else (1.43 if deer else 1.67)
    # Haunch, hollow of the loin, sprung ribs, raised withers and brisket.
    outline = [(-3.72,4.32,.30,.39), (-3.39,4.34,.75,.79), (-2.54,4.34,1,1),
               (-1.43,4.33,.91,.91), (-.42,4.19,1,.98), (.81,4.23,1.02,1.02),
               (1.9,4.39,.97,1.06), (2.65,4.29,.83,.92), (3.23,4.13,.41,.58)]

    def coat(j, side, up, c):
        # Put the irregular saddle directly in the coat, not on attached blobs.
        if pied:
            if (j in (1,2) and up > .26 + side*.5) or (j == 5 and up > -.73):
                return IVORY
            if (j == 6 and up < .45-side*.35) or (j == 4 and side < -.66):
                return 'f9e9ce'
        if deer and (j < 2 or up < -.77):
            return 'ffe5b8'
        if up < -.77:
            return 'eac599' if cow else tint(c,.85)
        return tint(c, (1,.94,1.06,.92,1.04,1,.93,1.07,.89)[j])

    _loft(k, [(x,z,w*width,d*depth,0,hide) for x,z,w,d in outline], 12, coat)
    if deer and young:
        # Fallow fawn: two broken rows just below the spine.
        for x,z,y in [(-2.61,5.15,.99),(-2.17,4.88,1.07),(-1.7,5.09,.89),
                      (-.74,4.92,1),(-.24,4.7,1.12),(.44,5,1),(.99,4.86,1.1)]:
            for side in (-1,1):
                _bead(k,x,side*y,z,.143,.14,IVORY,3)


def _legs(k, kind, hide, pied, stride):
    cow = kind == 'cow'
    stock = 1.18 if cow else (.81 if kind == 'deer' else 1)
    for front in (False,True):
        for side in (-1,1):
            # Stagger the two pairs in opposition. Hind hocks point backward,
            # fore knees forward; the short pastern tips back onto the heel.
            x = 2.32 if front else -2.37
            step = side*stride*(1 if front else -1)
            ankle = x + step - (.04 if front else .37)
            knee = x + step*.55 + (.19 if front else -.55)
            sock = IVORY if pied and (front or side < 0) else hide if cow else '54332b'
            rows = [(ankle+.14,-.09,.31,.39,HOOF), (ankle+.08,.38,.265,.295,HOOF),
                    (ankle-.05,.76,.22,.24,sock), (ankle,1.02,.163,.18,sock),
                    (knee,1.93,.24,.27,tint(sock,.88)),
                    (x+step*.25+(-.23 if front else .25),2.97,.39,.53,hide),
                    (x,4.42,.52,.73,hide)]
            with k.local(x,side*.86*stock,angle=side*.075):
                _loft(k, [(u-x,z,w*stock,d*stock,UP,c) for u,z,w,d,c in rows], 5)


def _tail(k, kind, hide, mane, stride):
    with k.local(-3.18,0,0,-.23*stride):
        if kind == 'deer':
            rows = [(-1.13,4.24,.07,IVORY),(-.76,4.72,.4,IVORY),
                    (-.55,5.16,.32,hide),(0,5.35,.25,hide)]
        elif kind == 'cow':
            rows = [(-1.12,.95,.05,UMBER),(-.97,1.69,.32,UMBER),(-.87,2.29,.135,hide),
                    (-.94,4.11,.15,hide),(-.52,5.03,.22,hide),(0,5.42,.24,hide)]
        else:
            rows = [(-1.16,.61,.055,UMBER),(-1.42,1.47,.34,mane),(-1.38,2.39,.48,mane),
                    (-1.04,4.34,.46,mane),(-.53,5.34,.41,mane),(.12,5.51,.27,mane)]
            for i in (-1,1):
                lock = [(-1.03,i*.31,4.48),(-1.73,i*.34,2.32),(-1.9,i*.23,.98),
                        (-1.36,i*.42,2.21)]
                k.face(lock if i < 0 else lock[::-1],tint(mane,1.28),'fur')
        _loft(k, [(x,z,r,r*1.08,UP,c) for x,z,r,c in rows], 5)


def _ear(k, side, kind, hide):
    # Cupped leaves of the ear, with dark warm insides and a light rolled rim.
    cow = kind == 'cow'
    span = .55 if kind == 'horse' else 1.32
    high = .19 if cow else 1.27
    with k.local(-.34,side*.54,.53,side*.34):
        a = k.point((0,0,0),hide)
        b = k.point((-.36,side*span*.51,high*.52+.17),tint(hide,1.24))
        c = k.point((-.18,side*span,high+.1*side),IVORY)
        d = k.point((.39,side*span*.56,high*.46-.03),tint(hide,1.17))
        inner = k.point((.05,side*span*.49,high*.42), '904932')
        back = k.point((-.18,side*span*.56,high*.41-.15),hide)
        ring = [a,b,c,d] if side < 0 else [d,c,b,a]
        for u,v in zip(ring,ring[1:]+ring[:1]):
            k.faces.extend(((u,v,inner),(v,u,back)))


def _rack(k, side, cow):
    with k.local(.08,side*.55,.68,side*UP):
        if cow:
            rows = [(0,0,.26,'b79061'),(.66,.29,.22,'ffe5b2'),
                    (1.14,.68,.135,IVORY),(1.29,1.18,.026,'956844')]
        else:
            rows = [(0,0,.2,'795135'),(.5,.96,.185,'ae7341'),(1.41,1.69,.16,'b97a42'),
                    (1.82,2.54,.13,'dea363'),(1.66,3.37,.024,'ffe1a0')]
            for x,z,dx,dy,h in [(.39,.77,-.05,-.82,1.18), (1.21,1.52,.04,.42,1.38),
                                (1.74,2.39,.58,.33,.85)]:
                k.beam((x,0,z),(x+dx,side*dy,z+h),.152,'e1ab6d',.023,3)
        _loft(k, [(x,z,r,r,UP,c) for x,z,r,c in rows],4)


def _face(k, kind, hide, pied, young, grazing):
    cow = kind == 'cow'
    horse = kind == 'horse'
    pitch = -1.11 if grazing else (-.61 if cow else -.77)
    length = 1 if horse or cow else .84
    width = 1 if cow else (.9 if horse else .82)
    muzzle = 'db9a81' if cow else UMBER
    profile = [(-.91,.53,.65,hide),(-.48,.94,1.03,hide),(.05,1.02,1.12,hide),
               (.65,.83,.93,hide),(1.41,.61,.62,hide),
               (1.84,.71,.62,muzzle),(2.24,.49,.39,tint(muzzle,.87))]

    def point(u,v):
        return u*length*cos(pitch)-v*sin(pitch), u*length*sin(pitch)+v*cos(pitch)

    def blaze(j, side, up, c):
        if pied and 1 <= j <= 4 and up > (.54 if cow else .9):
            return IVORY
        if kind == 'deer' and (up < -.63 or j == 3 and up > .75):
            return 'ffe3b8'
        return c

    _loft(k, [(*point(u,0),w*width,d,pitch,c) for u,w,d,c in profile],8,blaze)
    for side in (-1,1):
        x,z = point(.37,.36)
        _bead(k,x,.87*width*side,z,.205,.19,'23191a')
        _bead(k,x+.05,(.87*width+.16)*side,z+.05,.058,.053,IVORY,3)
        x,z = point(1.99,.29)
        _bead(k,x,side*.5*width,z,.128,.12,'24191a',4)
        _ear(k,side,kind,hide)
        if not young and (cow or kind == 'deer'):
            _rack(k,side,cow)


def _neck(k, kind, hide, mane, pied, young, grazing):
    horse = kind == 'horse'
    cow = kind == 'cow'
    if grazing:
        head_x, head_z = 2.74, 2.98
        rows = [(-.27,4.44,1.26,1.43,-.18),(.88,4.22,1.08,1.32,-.5),
                (1.85,3.54,.83,1.02,-.6),(2.7,3.01,.72,.79,-.56)]
    elif cow:
        head_x, head_z = 1.98, 5.06
        rows = [(-.35,4.46,1.39,1.73,.43),(.69,4.69,1.19,1.53,.28),
                (1.31,4.87,.95,1.23,.25),(2,5.09,.82,.91,.13)]
    else:
        head_x, head_z = (1.99,7.64) if horse else (1.81,7.03)
        rows = [(-.24,4.41,1.25,1.42,.97),(.62,5.76,1.07,1.35,1.07),
                (1,head_z-.44,.79,1.05,.89),(1.83,head_z,.69,.79,.38)]
    if kind == 'deer':
        rows = [(x,z,w*.78,d*.75,a) for x,z,w,d,a in rows]

    def throat(j, side, up, c):
        return 'f9d5a3' if kind == 'deer' and up < -.54 else c

    _loft(k, [(x,z,w,d,a,hide) for x,z,w,d,a in rows], 8, throat, capped=False)
    if horse:
        # The crest follows the neck in both poses. Locks spill down its near side.
        crest = [(x-.88*d*sin(a),z+.88*d*cos(a),.42,.37,a,mane) for x,z,w,d,a in rows]
        _loft(k,crest,5)
        for i,(p,q) in enumerate(zip(crest,crest[1:])):
            x,z = p[:2]
            u,h = q[:2]
            for f in (.23,.6):
                lock = [(x,-.26,z+.1),(u,-.26,h+.09),
                        (x+f*(u-x)-.28,-1.14+.13*i,z+f*(h-z)-.84)]
                k.face(lock if h-z > 3*(u-x) else lock[::-1],
                       tint(mane,1.18 if f < .5 else .9),'fur')
    with k.local(head_x,0,head_z):
        _face(k,kind,hide,pied,young,grazing)


def _pose(k,x,y,angle,kind,s,hide,*,grazing=False,turn=0,stride=.56,pied=False,young=False):
    mane = '594844' if hide == 'e4d7c3' else '39252a'
    with k.local(x,y,.08,angle,s):
        _barrel(k,kind,hide,pied,young)
        _legs(k,kind,hide,pied,stride)
        _tail(k,kind,hide,mane,stride)
        with k.local(2,angle=turn,motion=3):
            _neck(k,kind,hide,mane,pied,young,grazing)


def animal(k,x,y,angle,kind,s,hide):
    """Standing animal for the pasture and riding ring."""
    _pose(k,x,y,angle,kind,s,hide,turn=-.14*cos(angle),stride=.59*cos(angle),
          pied=kind=='cow')


def _leaf(k, x, y, z, a, length, w, rise, drop, c):
    """A pointed, folded blade, with a lighter midrib and a bent tip."""
    u,v = cos(a),sin(a)

    def p(t,side,h,value):
        dx,dy = t*length,side*w
        return k.point((x+dx*u-dy*v,y+dx*v+dy*u,z+h),
                       tint(c,value),.12*(1+side),t,'leaf')

    heel = p(0,0,0,.6)
    spine = p(.49,0,rise+.37*w,1.32)
    tip = p(1,.16,rise-drop,1.04)
    left,right = p(.39,1,rise-.1*w,.89),p(.43,-1,rise-.26*w,1.04)
    k.faces.extend(((heel,right,spine),(heel,spine,left),(right,tip,spine),(spine,tip,left)))


def _bloom(k,x,y,z,r,c):
    center = k.point((x,y,z),'ffb832')
    for i in range(5):
        a = tau*i/5
        b = k.point((x+r*cos(a-.56),y+r*sin(a-.56),z+.34*r),c)
        d = k.point((x+r*cos(a+.56),y+r*sin(a+.56),z+.59*r),c)
        k.faces.append((center,b,d))


def _forage(k, orchard=False):
    """Broken mats of moss and clover. The map ground shows through between them."""
    rng = k.rng
    for j in range(19 if orchard else 25):
        a = 2.4*j
        d = .98 if j < 13 else rng.uniform(.28,.8)
        x,y = (11.85 if orchard else 11.4)*d*cos(a),7.81*d*sin(a)
        r = rng.uniform(1.67,2.59)
        c = rng.choice(['849244','998b44','9b9d47','8e883c','a59158'])
        center = k.point((x,y,rng.uniform(.18,.34)),tint(c,1.15),.5,.5,'grass')
        rim = []
        for i in range(10):
            t = tau*i/10
            u,v = cos(t),sin(t)
            l = r*rng.uniform(.69,1.17)
            rim.append(k.point((x+l*u,y+.78*l*v,-.14),tint(c,rng.uniform(.55,1)),
                               .49+.47*u,.49+.47*v,'grass'))
        for i in range(10):
            k.faces.append((center,rim[i-1],rim[i]))
        k.grass(x-.62,y,-.06,rng.uniform(.94,1.68))
        k.grass(x+.65,y-.53,-.08,rng.uniform(.82,1.14))
        if j%4 == 1:
            k.stone((x+.23,y+.51,-.04),rng.uniform(.42,.81),'baab7d',.72,5)
        if j%3 != 1:
            for i in range(5):
                _leaf(k,x,y,.21,i*2.4+a,rng.uniform(.62,1.23),.25,.57,.12,'8eaa43')
            for i in range(3):
                u,v,h = x+.47*cos(2.1*i),y+.46*sin(2.1*i),.84+i*.053
                k.face([(x-.084,y,.16),(x+.084,y,.16),(u,v,h)],'778337','grass')
                _bloom(k,u,v,h,rng.uniform(.16,.29),IVORY if j%2 else 'ffcc53')


def herd(k,key):
    """Three asymmetrical groups, with open ground around the lowered muzzles."""
    _forage(k)
    if key == 'cattle':
        _pose(k,1.84,5.25,-.29,'cow',1.22,'3f3435',grazing=True,turn=-.21,pied=True)
        _pose(k,-5.7,-.75,-.66,'cow',1.32,'a55230',grazing=True,turn=.16,
              stride=-.72,pied=True)
        _pose(k,6.16,-4.56,-.61,'cow',.92,'c07a45',young=True,turn=-.23)
    elif key == 'horses':
        _pose(k,5.89,5.05,3.47,'horse',1.12,'e4d7c3',grazing=True,turn=.19)
        _pose(k,-6.21,.48,-.47,'horse',1.34,'a85532',turn=-.24,stride=-.7)
        _pose(k,4.36,-4.64,-.48,'horse',1.17,'924328',grazing=True,turn=-.23,pied=True)
    elif key == 'deer':
        _pose(k,4.38,4.95,-.41,'deer',1.11,'ac6336',turn=-.36,stride=-.62,young=True)
        _pose(k,-6.42,.53,-.54,'deer',1.34,'a75d34',turn=-.32)
        _pose(k,4.41,-4.16,3.71,'deer',.92,'d68b4e',grazing=True,turn=.25,young=True)


def _cluster(k, x, y, z, silk):
    # Hanging fruit is concentrated at the outside of the canopy, not embedded
    # in the crown. A hooked pedicel meets the shaded underside of each branch.
    with k.local(x,y,z,k.rng.uniform(-.42,.42),k.rng.uniform(.84,1.15)):
        k.beam((0,.71,.24),(0,-.06,-.42),.095,'7d8d37',.053,3)
        if silk:
            _loft(k, [(.14,-2.19,.13,.12,UP,'d7b892'),(.18,-1.79,.48,.43,UP,'f8dfba'),
                      (.08,-1.15,.54,.49,UP,IVORY),(0,-.61,.36,.34,UP,'fffbea'),
                      (0,-.32,.14,.14,UP,'decda6')],5)
        else:
            k.beam((0,0,-.27),(.13,-.29,-2.3),.068,'8c442e',.04,3)
            for i in range(6):
                a = i*2.43
                r = .38-.019*i
                _bead(k,.23*cos(a)+.02*i,.23*sin(a)-.064*i,-.54-.36*i,
                      r,r*1.23,('ff5127','d51d1e','fd3419')[i%3],4)


def _bough(k,x,y,z,r,silk,exposed):
    rng = k.rng
    shade = '345331' if silk else '244c32'
    green = rng.choice(['84a33c','85a93b','9ba840'] if silk else ['517d35','658a2d','7e9936'])
    k.turn((x,y,z),[(.56*r,-.68*r,shade),(r,-.17*r,tint(green,.78)),
                    (.86*r,.35*r,green),(.34*r,.69*r,tint(green,1.26))],
           7,'leaf',wobble=.21,stretch=(1,.92))
    # Drooping skirt, then the upward flush of young leaves catching the sun.
    for i in range(20):
        a = i*2.4 + z
        outer = i < 12
        d = (.67 if outer else .14)*r
        c = tint(green,rng.uniform(.81,1.18) if outer else rng.uniform(1,1.33))
        _leaf(k,x+d*cos(a),y+d*sin(a),z+r*(.25 if outer else .57),a,
              r*rng.uniform(.7,1.05),r*(.32 if silk else .235),
              r*rng.uniform(.11,.34),r*rng.uniform(.61,1.13) if outer else r*.53,c)
    if not silk:
        for i in range(3):
            _bloom(k,x+.41*cos(2.1*i),y-.65+.43*sin(2.1*i),z+.78*r,.26,'fff0ba')
    for a in ((-2.48,-1.48,-.4) if exposed else (-2.29,-.77)):
        _cluster(k,x+1.12*r*cos(a),y+1.12*r*sin(a),z+.29*r,silk)


def _tree(k,x,y,h,silk,flip):
    # Fluted root flare and a crooked trunk, split low to expose the forks.
    with k.local(x,y):
        _loft(k, [(0,-.16,1.19,1.31,UP,'644134'),(-.21,.76,.81,.82,UP,'956442'),
                  (.28*flip,.27*h,.65,.7,UP,'aa7750'),(-.4*flip,.5*h,.5,.61,UP,'754931'),
                  (.23*flip,.8*h,.36,.33,UP,'815734')],7,tex='wood')
        for i in range(5):
            a = i*2.39+flip
            k.beam((-.15,0,1.52),(1.96*cos(a),1.96*sin(a),.04),.4,'a77a4d',.14,4)
        for i in range(5):
            a = i*UP+.51*flip
            u,v = (3.21*cos(a),2.64*sin(a)) if i < 4 else (.35*flip,.16)
            z = (.71+.068*sin(a*3)) * h if i < 4 else .96*h
            if i < 4:
                elbow = (u*.68,v*.53,h*(.43+.05*cos(a)))
                k.beam((0,0,h*.31),elbow,.51,'9e6841',.41,5)
                k.beam(elbow,(u,v,z),.43,'b17a53',.19,5)
            _bough(k,u,v,z,2.54 if i < 4 else 2.72,silk,v < 0)


def _basket(k):
    with k.local(4.22,-5.44):
        # Alternating courses, pale rolled lip and a recessed red interior.
        k.turn((0,0,0),[(1.47,-.13,'815033'),(1.64,.45,'bd7b42'),(1.93,2.22,'db9b50'),
                        (2.06,2.33,'f6be6c'),(2.04,2.57,'ffe09b'),(1.78,2.6,'edb05d'),
                        (1.73,2.24,'862f1c')],14,'reed')
        for i in range(3):
            k.drum(0,0,.57+i*.52,1.74+i*.084,.14,'efb866',n=12)
        for i in range(21):
            r,a = .314*i**.5,i*2.4
            _bead(k,r*cos(a),r*sin(a),2.83-.27*r,.4,.44,'fa3b1a' if i%3 else 'ca1e14',4)
        for i in range(7):
            _bead(k,-2.13-.51*i,-1.48+.61*sin(i),.3,.33,.37,'ea3717',4)


def _skeins(k):
    def strand(x,radius,a):
        return (x,-(radius+.05)*cos(a),.06*cos(x)+(radius+.05)*sin(a))

    for x,y,a in [(-4.46,-5.11,.27),(-3.82,-6.92,-.24)]:
        with k.local(x,y,1.03,a):
            sections = [(-2.53,.34),(-2.21,.79),(-1.58,1.11),(-.37,1.03),
                        (.35,1.04),(1.52,1.14),(2.18,.89),(2.48,.39)]
            _loft(k,[(u,.06*cos(u),r,r,0,IVORY) for u,r in sections],10)
            for i in range(5):
                # Arcing filaments and a narrow binding across the middle.
                t = .28+i*.51
                for (u,r),(v,s) in zip(sections,sections[1:]):
                    k.face([strand(u,r,t),strand(v,s,t),strand(v,s,t+.105),strand(u,r,t+.105)],
                           'fffdf4','fur')
            _loft(k,[(-.33,.06,1.08,1.08,0,'cd954d'),(0,.06,1.1,1.1,0,'fcd686'),
                     (.29,.06,1.09,1.09,0,'dda65b')],10)


def orchard(k,key):
    _forage(k,orchard=True)
    if key == 'silk':
        _tree(k,-5.49,2.7,11.5,True,-1)
        _tree(k,5.63,-.74,10.18,True,1)
        _skeins(k)
    else:
        _tree(k,5.05,3.16,9.38,False,1)
        _tree(k,-5.84,-.88,8.32,False,-1)
        _basket(k)
