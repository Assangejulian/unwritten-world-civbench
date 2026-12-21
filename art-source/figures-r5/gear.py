"""Equipment for the three R5 pilots, built in the fitted Blender bind pose.

All dimensions are metres. The two hands locate an actual grip axis. Parts
stay rigid on the corresponding socket, including the blade or bore tip.
"""
from math import cos, sin, tau, pi
from mathutils import Vector
from mathutils.bvhtree import BVHTree

X, Y, Z = (Vector(axis) for axis in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))
HEAD, BACK, WAIST = 'DEF-spine.006', 'DEF-spine.003', 'DEF-spine.001'
R, L = 'socket_R', 'socket_L'
GOLD, BRASS, BRONZE = 'e6b550', 'b98236', '75431e'
LIGHT = 'cec6af'
BLUE, LACQUER, INK = '293b57', '191d27', '0f1017'


def tint(col, f):
    return bytes(min(255, max(0, round(k*f))) for k in bytes.fromhex(col)).hex()


def frame(axis, across):
    a = axis.normalized()
    v = a.cross(across).normalized()
    return v.cross(a), v


def angles(n):
    return [i*tau/n for i in range(n)]


def unit(i, n):
    return i/max(1, n-1)


class Part:
    """A material batch within a named, editable Blender object."""
    def __init__(self, ctx, name, bone, metal=0., rough=.68):
        self.ctx, self.name, self.bone = ctx, name, bone
        self.metal, self.rough = metal, rough
        self.low = ctx.low
        self.verts, self.faces, self.colors = [], [], []
        self.smooth = []

    def n(self, near, far):
        return far if self.low else near

    def emit(self):
        if not self.faces:
            return
        obj = self.ctx.add(self.name, self.verts, self.faces, self.colors, self.bone,
                           group='gear', metal=self.metal, rough=self.rough)
        if obj is not None and len(obj.data.polygons) == len(self.faces):
            obj.data.polygons.foreach_set("use_smooth", self.smooth)
            if self.name.startswith('Scutum.'):obj['r51_surface']='shield'
            elif self.name in ('Sashimono.Silk','Sashimono.Aoi mon'):obj['r51_surface']='banner'
            elif self.name=='Rifle.Walnut':obj['r51_surface']='wood'
            elif self.name in ('Kit.Suspenders','Kit.Cartridges','Rifle.Sling'):obj['r51_surface']='hide'
            if self.name.startswith('Scutum.'):obj['r51_surface']='shield'
            elif self.name in ('Sashimono.Silk','Sashimono.Aoi mon'):obj['r51_surface']='banner'
            elif self.name=='Rifle.Walnut':obj['r51_surface']='wood'
            elif self.name in ('Kit.Suspenders','Kit.Cartridges','Rifle.Sling'):obj['r51_surface']='hide'

    def face(self, f, smooth=False, flip=False):
        self.faces.append(tuple(reversed(f)) if flip else tuple(f))
        self.smooth.append(smooth)

    def row(self, coords, colors):
        start = len(self.verts)
        self.verts.extend(coords)
        self.colors.extend([colors]*len(coords) if isinstance(colors, str) else colors)
        return list(range(start, len(self.verts)))

    def cap(self, ids, flip):
        for k in range(1, len(ids)-1):
            self.face((ids[0], ids[k], ids[k+1]), flip=flip)

    def grid(self, rows, colors, wrap=False, caps=False, flip=False, smooth=True):
        """CCW rings seen along the advancing loft, or an open fabric panel."""
        prev = None
        for i, pts in enumerate(rows):
            indices = self.row(pts, colors if isinstance(colors, str) else colors[i])
            if prev:
                for j in range(0 if wrap else 1, len(indices)):
                    self.face((prev[j-1], prev[j], indices[j], indices[j-1]), smooth, flip)
            elif caps:
                self.cap(indices, not flip)
            prev = indices
        if caps:
            self.cap(prev, flip)

    def lathe(self, p, axis, profile, n, across=None, cap=True, smooth=True):
        """A turned metal, wood or fabric profile with elliptical cross section."""
        axis = axis.normalized()
        if across is None:
            across = X if abs(axis.x) < .85 else Y
        u, v = frame(axis, across)
        rings = [[p+axis*d+u*(ru*cos(t))+v*(rv*sin(t)) for t in angles(n)]
                 for d, ru, rv, _ in profile]
        self.grid(rings, [row[-1] for row in profile], True, cap, smooth=smooth)

    def rod(self, a, b, radius, color, n=None, cap=True):
        self.lathe(a, b-a, [(0, radius, radius, color),
                            ((b-a).length, radius, radius, color)], n or self.n(8, 5), cap=cap)

    def box(self, center, x, y, z, color):
        self.grid([[center+x*i+y*j+z*k for i, j in ((-1,-1), (1,-1), (1,1), (-1,1))]
                   for k in (-1, 1)], color, True, True, flip=x.cross(y).dot(z) < 0, smooth=False)

    def strip(self, path, half, color, normal):
        rows = [[p-half, p+half] for p in path]
        self.grid(rows, color, flip=half.cross(path[1]-path[0]).dot(normal)<0)

    def ribbon(self, path, half, thick, color, edge):
        # Closed cross section, for straps visible from either side.
        rows = []
        for i, p in enumerate(path):
            along = (path[min(len(path)-1, i+1)]-path[max(i-1, 0)]).normalized()
            normal = along.cross(half).normalized()*thick
            rows.append([p-half-normal, p+half-normal, p+half+normal, p-half+normal])
        self.grid(rows, [[tint(color,.87), edge, color, color]]*len(rows), True, True, smooth=False)


def helmet(ctx, part, kind):
    """Continuous rolled brim and crown sized from ear, brow and skull landmarks."""
    eye, ear = ctx.dims['eye'], ctx.dims['ear']
    crown = ctx.dims['crown']
    center = Vector((0., (ear.y+eye.y+.111)/2, eye.z))
    wide = max(abs(ear.x)+.009, .102)
    depth = max(center.y-eye.y+.031, .141)
    tall = crown-eye.z+.018
    if kind == 'steel':
        wide += .007
        depth += .008
    data = {
        'steel': ('393523','99916a','615e43','726c4c','59543b'),
        'kabuto': (BRONZE,GOLD,LACQUER,'34303a',INK),
        'galea': ('735025',LIGHT,'9c6c32','928a81','5f5c58')
    }
    shadow, glint, brim, peak, side = data[kind]
    n = part.n(24, 14)
    def dome(t, u, pad=0.):
        # u=0 at the visor, 1 at the cap. Drop behind the ears.
        f = 1.5*u
        radius = cos(f)**.84
        h = .006+.028*cos(t)
        if kind == 'steel':
            h -= .010
        if kind == 'kabuto' and not ctx.low:
            radius *= 1.+.024*cos(12*t)
        return center+Vector(((wide*radius+pad)*sin(t), -(depth*radius+pad)*cos(t),
                              h+(tall-h)*sin(f)+pad*sin(f)))
    levels = [0,.19,.39,.62,.82,1.] if not ctx.low else [0,.36,.68,1.]
    rows, colors = [], []
    for pad, dz, color in [(-.001,-.005,shadow),(.007,-.005,glint),(.008,.001,brim)]:
        if ctx.low and pad == .007:
            continue
        rows.append([dome(t,0,pad)+dz*Z for t in angles(n)])
        colors.append(color)
    for u in levels:
        rows.append([dome(t,u) for t in angles(n)])
        base = brim if u == 0 else side if u < .3 else peak
        colors.append([tint(base, .97+.08*sin(3*t+u)+(.10 if kind=='kabuto' and i%2 else 0))
                       for i,t in enumerate(angles(n))])
    part.grid(rows, colors, True, False)
    part.cap([len(part.verts)-n+i for i in range(n)], False)
    return center, wide, depth, dome


def rifle(ctx):
    walnut = Part(ctx, 'Rifle.Walnut', R, .02, .48)
    lock = Part(ctx, 'Rifle.Action', R, .76, .32)
    sling = Part(ctx, 'Rifle.Sling', R, .01, .65)
    p, support = ctx.p(R), ctx.p(L)
    f = (support-p).normalized()
    u = Z.cross(f).normalized()
    v = f.cross(u)
    span = (support-p).length
    fore = span+.118
    muzzle = span+.286
    def at(s, w=0., h=0.):
        return p+f*s+u*w+v*h

    # The wrist narrows under the trigger hand. The comb, toe and fore-end
    # intentionally have different cross sections and separate wood grain.
    stock = [(-.249,-.066,.028,.021),(-.226,-.058,.034,.022),
             (-.125,-.035,.034,.019),(-.084,-.028,.014,.018),
             (-.038,-.020,.013,.016),(.014,-.016,.019,.016),
             (.055,-.024,.019,.020),(.182,-.025,.019,.021),
             (.235,-.016,.020,.020),(fore-.023,-.012,.019,.019),
             (fore,-.008,.017,.016)]
    if ctx.low:
        stock = [stock[j] for j in (0,2,3,5,6,7,8,-1)]
    sections = []
    for s,b,t,w in stock:
        section = [(-.69,b),(.69,b),(1,b+.009),(1,t-.004),(.77,t),(-.77,t),(-1,t-.004),(-1,b+.009)]
        if ctx.low:
            section = [(-1,b),(1,b),(1,t),(-1,t)]
        sections.append([at(s,w*i,j) for i,j in section])
    grain = ['49271a','5b301e','75432a','935735','75422d','955937','80442a','632e1d']
    walnut.grid(sections, [[tint(c, 1+.12*cos(s*44)) for c in (grain[::2] if ctx.low else grain)]
                           for s,*_ in stock], True, True)
    lock.box(at(-.25,0,-.019), f*.004, u*.021, v*.048, '332b25')
    lock.box(at(.129,0,.018), f*.084, u*.020, v*.010, '484442')
    lock.box(at(.140,0,-.025), f*.049, u*.018, v*.012, '322f2d')
    lock.lathe(at(.201,0,.019), f,
               [(0,.011,.012,'4e5050'),(fore-.195,.009,.009,'292a29'),
                (muzzle-.207,.008,.008,'464449'),(muzzle-.201,.010,.010,'847d73'),
                (muzzle-.200,.005,.005,INK)], lock.n(10,6),u)
    for s in [fore, .25]:
        lock.lathe(at(s,0,.007), f, [(-.008,.022,.024,'1b1919'),(.008,.022,.024,'44403a')],
                   lock.n(9,5),u)
    lock.box(at(muzzle-.029,0,.033), f*.008, u*.004, v*.009, '242221')
    if not ctx.low:
        lock.lathe(at(.060,0,.025), f, [(0,.012,.013,'37383a'),(.019,.013,.014,'aaa397'),
                                         (.117,.013,.014,'766d61'),(.136,.014,.015,'333234')],9,u)
        lock.rod(at(.076,0,.020),at(.082,-.037,.000),.004,'8b8684')
        lock.lathe(at(.082,-.037,0),u,[(-.009,.004,.004,'29292b'),(0,.010,.010,'66696b'),
                                      (.009,.004,.004,'484446')],8)
        for i in [-1,1]:
            lock.box(at(.064,i*.012,.036), f*.010, u*.004, v*.009,'292a2b')
            lock.box(at(.148,i*.020,.012), f*.047, u*.002, v*.003,'726b62')
            lock.box(at(muzzle-.026,.007*i,.033),f*.009,u*.002,v*.010,'5d5852')
        lock.ribbon([at(s,0,h) for s,h in ((.022,-.014),(.028,-.047),(.068,-.053),(.094,-.045),(.101,-.018))],
                    u*.007,.002,'534941','3b3733')
        lock.rod(at(.054,0,-.017),at(.042,0,-.038),.003,'6d695f',5)
    if not ctx.low:
        # Side plates and machined bands sit proud of the differently tapered
        # barrel and fore-end. The sun catches the worn edges of the sights.
        for s in (-1,1):
            lock.box(at(.118,s*.020,.013),f*.061,u*.001,v*.007,'626160')
            for d in (.068,.158):
                root = at(d,s*.020,.012)
                lock.rod(root,root+s*u*.003,.0036,'b3a797',6)
            # Cut grain follows the widening stock and does not cross the wrist.
            for k in (-1,1):
                line = []
                for t,w,z in ((-.242,.0216,-.009),(-.225,.0223,-.007),
                              (-.170,.0208,-.003),(-.127,.0195,.001),(-.096,.0188,-.002)):
                    line.append(at(t,w*s,z+k*(.009+.018*(-t))))
                walnut.strip(line,v*.0015,'68321a' if k<0 else '925433',u*s)
        for t in (.336,.353):
            lock.lathe(at(t,0,.007), f, [(0,.021,.024,'332d2a'),(.004,.021,.024,'8a7968')],
                       10,u,cap=False)
    curve = []
    for i in range(sling.n(13,6)):
        t = unit(i,sling.n(13,6))
        s = -.169+(fore+.155)*t
        curve.append(at(s,-.022*sin(t*pi),-.041+.026*t-.153*4*t*(1-t)))
    sling.ribbon(curve,u*.012,.0025,'946444','664126')
    if not ctx.low:
        for a in [0,-1]:
            root = curve[a]
            lock.rod(root-.016*u,root+.016*u,.003,'aa895c',6)
        t = (curve[3]-curve[2]).normalized()
        lock.box(curve[2],u*.016,t*.005,t.cross(u)*.004,BRASS)
    ctx.aim('tip_R',at(muzzle,0,.019))
    if not hasattr(ctx,'notes'):
        ctx.notes = {}
    ctx.notes['rifle'] = {
        'space': 'Blender bind, metres',
        'butt': list(at(-.254,0,-.019)),
        'support': list(support),
        'muzzle': list(at(muzzle,0,.019)),
        'boreAxis': list(f),
        'up': list(v),
    }
    for part in (walnut,lock,sling):
        part.emit()


def service_helmet(ctx):
    shell = Part(ctx,'Helmet.M1',HEAD,.38,.63)
    cords = Part(ctx,'Helmet.Net',HEAD,.01,.83)
    chin = Part(ctx,'Helmet.Fastening',HEAD,.03,.7)
    center, wide, depth, dome = helmet(ctx,shell,'steel')
    # Woven diagonal net conforms to the pressed steel bowl. Each family has
    # a separate clearance layer to avoid coplanar diamonds at crossings.
    count, steps = cords.n(25,13), cords.n(12,5)
    for sign in (-1,1):
        for i,t in enumerate(angles(count)):
            rows = []
            for k in range(steps):
                u = .03+.92*unit(k,steps)
                angle = t+sign*(.87*u+.47*u*u)
                pad = (.0031 if sign>0 else .0025) + (.001 if ctx.low else 0)
                r = (.014 if not ctx.low else .023)/(1-.61*u)
                rows.append([dome(angle+a,u,pad) for a in (-r,r)])
            cords.grid(rows, [tint('a39670' if sign > 0 else '48402b',.82+.13*cos(i*3.))
                              for _ in rows])
    for s in (-1,1):
        a = dome(s*1.32,0)
        b = Vector((s*(wide-.020), center.y-.046, center.z-.050))
        c = Vector((s*.050,center.y-.079,ctx.dims['chin']+.005))
        d = Vector((0.,center.y-.080,ctx.dims['chin']-.004))
        chin.ribbon([a,b,c,d],Y*.009,.0025,'675338','413323')
        if not ctx.low:
            chin.box(b,X*.004,Y*.011,Z*.006,'b08b51')
    for obj in (shell,cords,chin):
        obj.emit()


def satchel(part, fix, w, d, h, flap, tab, base, trim, soft=False):
    """Chamfered fabric pack with a sewn bellows and separate overlapping lid."""
    outline = [(-.82,-1),(.81,-1),(1,-.70),(1,.66),(.74,1),(-.74,1),(-1,.64),(-1,-.7)]
    if part.low and not soft:
        outline = [(-1,-1),(1,-1),(1,1),(-1,1)]
    profile = [(-1.,.73,.57,.10,.63),(-.88,.96,.91,.03,.84),
               (-.48,1.,1.,0.,1.07),(.26,.98,.99,0.,.96),(.83,.94,.91,-.04,.81),(.98,.79,.73,-.09,.92)]
    if part.low:
        profile = [profile[i] for i in (0,2,5)]
    rows, colors = [], []
    for z,wx,dy,off,k in profile:
        rows.append([fix(x*w*wx,(y*dy+off)*d,z*h) for x,y in outline])
        colors.append([tint(base,k*(1-.09*abs(x))) for x,y in outline])
    part.grid(rows,colors,True,True)
    rows = []
    for y,z,scale in [(-.58,.93,.86),(.55,1.056,.92),(.98,.84,1.),(1.075,flap+.10,1.),(1.09,flap,.89)]:
        rows.append([fix(w*x*scale,y*d+(1-abs(x))*.004,h*(z-.09*(1-abs(x)) if z==flap else z))
                     for x in (-1,0,1)])
    part.grid(rows, [base,tint(base,1.2),tint(base,1.12),trim,tint(trim,.76)],smooth=True)
    if part.low:
        if not soft:
            a = fix(.0,1.12*d,flap*h)
            y = (fix(0,1,0)-fix(0,0,0)).normalized()
            part.rod(a,a+y*.006,.008,'d5a962',4)
        return
    part.strip(rows[-1], Z*.002, tint(trim,1.25), fix(0,1,0)-fix(0,0,0))
    for u in tab:
        path = [fix(u*w,d*dy,z*h) for dy,z in ((.92,.91),(1.08,.83),(1.16,flap),(1.125,flap-.22),(1.05,-.63))]
        x = (fix(1,0,0)-fix(0,0,0)).normalized()
        y = (fix(0,1,0)-fix(0,0,0)).normalized()
        part.ribbon(path,x*min(.014,w*.16),.002,tint(base,1.17),tint(base,.61))
        if soft:
            f = path[2]
            part.box(f+y*.002,x*.019,y*.004,Z*.014,'c3975d')
            part.box(f+y*.006,x*.012,y*.001,Z*.008,'4a3122')
        else:
            part.rod(path[2],path[2]+y*.005,.007,'bd9860',6)


def webbing(ctx):
    pack = Part(ctx,'Kit.Haversack',BACK,.01,.83)
    pouches = Part(ctx,'Kit.Cartridges',WAIST,.01,.75)
    brace = Part(ctx,'Kit.Suspenders',BACK,.02,.72)
    body = BVHTree.FromPolygons([v.co for v in ctx.body.data.vertices],
                                [p.vertices[:] for p in ctx.body.data.polygons])
    garments = [item for item in getattr(ctx,'items',()) if item.get('r5_group') in ('shirt','seams','external_cloth')]
    points, polygons = [], []
    for piece in garments:
        offset = len(points)
        points.extend(v.co for v in piece.data.vertices)
        polygons.extend([offset+i for i in p.vertices] for p in piece.data.polygons)
    shirt = BVHTree.FromPolygons(points, polygons) if polygons else None

    def front(x,z,extra=.023):
        hit = body.ray_cast(Vector((x,-.30,z)),Y,.30)[0]
        y = (hit.y if hit else -.119)-.033
        if shirt:
            cloth = shirt.ray_cast(Vector((x,-.30,z)),Y,.30)[0]
            if cloth:
                y = min(y,cloth.y-.003)
        return y-extra

    def shoulder(x,y):
        hit = body.ray_cast(Vector((x,y,1.6)),-Z,.30)[0]
        top = (hit.z if hit else 1.393)+.012
        if shirt:
            cloth = shirt.ray_cast(Vector((x,y,1.60)),-Z,.30)[0]
            if cloth:
                top = max(top,cloth.z+.007)
        return top

    def buckle(part,p,h,v):
        part.box(p,X*h,Y*.005,Z*v,'b38a52')
        if not ctx.low:
            part.box(p-Y*.005,X*(h-.004),Y*.002,Z*(v-.004),'483520')
            part.box(p-Y*.008,X*(h*.82),Y*.002,Z*.002,'cbac72')

    back = body.ray_cast(Vector((0,.31,1.274)),-Y,.28)[0]
    mid = Vector((0,(back.y if back else .116)+.096,1.244))
    def mount(x,y,z):
        return mid+X*x+Y*(y+.12*z)+Z*z
    satchel(pack,mount,.146,.086,.175,.43,[-.49,.49],'84603e','95724a',True)
    for s in (-1,1):
        def side(x,y,z):
            return mount(s*(.143+y),.003-x*s,z-.044)
        satchel(pack,side,.063,.043,.096,.28,[0],'81603e','98784f')
        x = s*.143
        near = [Vector((u*s,front(u*s,z,.011),z)) for u,z in
                ((.119,1.091),(.126,1.163),(.126,1.256),(.123,1.343),(.133,1.409))]
        over = [Vector((x,y,shoulder(x,y))) for y in [-.081,-.043,.008,.05,.081]]
        path = near+over+[mount(.114*s,-.060,.111)]
        if ctx.low:
            path = [path[i] for i in (0,2,4,6,8,10)]
        # Form the leather to the actual jacket across its full width.
        # Two separate edge samples avoid a suspended bridge above the chest.
        rows = []
        for j,p in enumerate(path):
            over_shoulder = j>=(3 if ctx.low else 5) and j<len(path)-1
            row = []
            for u in ([-1.,0.,1.] if ctx.low else [-1.,-.82,0.,.82,1.]):
                px = p.x+.020*u
                if over_shoulder:
                    q = Vector((px,p.y,shoulder(px,p.y)+.002*(1.-u*u)))
                elif j==len(path)-1:
                    q = p+X*.020*u
                else:
                    q = Vector((px,front(px,p.z,.008+.003*(1.-u*u)),p.z))
                row.append(q)
            rows.append(row)
        shades = ['714524','bf905d','604020'] if ctx.low else ['654124','c19764','a47850','bf8f5a','694223']
        brace.grid(rows,[shades]*len(rows))
        if not ctx.low:
            for a in (0,-1):
                ed = [row[a] for row in rows]
                brace.ribbon(ed,X*.002,.002,'bc895a','5d371c')
        buckle(brace,near[2]-Y*.006,.026,.019)
        if not ctx.low:
            for e in (-1,1):
                brace.rod(near[1]+e*X*.019-Y*.005,near[2]+e*X*.019-Y*.005,.0015,'c5a072',4)
            buckle(brace,near[1]-Y*.005,.022,.011)
            brace.box(near[3]-Y*.003,X*.021,Y*.003,Z*.009,'b38e5f')
            # Piping and compression straps follow the top and side bellows.
            rim = [mount(s*x,y,z) for x,y,z in ((.113,-.032,.156),(.125,.018,.173),
                                               (.129,.073,.150),(.127,.091,.097),
                                               (.137,.083,-.079),(.091,.060,-.155))]
            pack.ribbon(rim,X*.003,.003,'b38f61','6f492e')
            for z in (.049,-.089):
                pack.box(mount(s*.177,.002,z),X*.008,Y*.055,Z*.008,'64472f')
        for k in (0,1):
            a = s*(.397+.527*k)
            x = .165*sin(a)
            y = min(front(x,1.073,.029),-.180*cos(a)-.037)
            origin = Vector((x,y,1.087))
            def pocket(w,d,h):
                return origin-X*(cos(a)*w-sin(a)*d)-Y*(sin(a)*w+cos(a)*d)+Z*h
            satchel(pouches,pocket,.039,.030,.051,.18,[0],
                    '936a43' if k else '845e3d','a98253')
    diag = []
    # Both LODs need samples at the flap creases along this diagonal.
    for i in range(10):
        t = unit(i,10)
        x = -.124+.251*t
        z = 1.431-.356*t
        diag.append(Vector((x,front(x,z,.026),z)))
    brace.ribbon(diag,X*.015+Z*.010,.004,'936941','bc9362')
    if not ctx.low:
        buckle(brace,diag[len(diag)//2]-Y*.005,.017,.011)
    for part in (pack,pouches,brace):
        part.emit()


def gladius(ctx):
    metal = Part(ctx,'Gladius.Mainz',R,.84,.28)
    hilt = Part(ctx,'Gladius.Hilt',R,.45,.45)
    p = ctx.p(R)
    axis = ctx.handles['R'][1].normalized() if hasattr(ctx,'handles') else Vector((-.13,-.96,-.29)).normalized()
    across, wide = frame(axis,X*.853+Y*.354-Z*.451)
    # The broad faces are viewed from the side. A shallow central ridge catches
    # sky light, with honed steel edges tapering to a single point.
    sections = [(0.076,.035,.008),(.103,.033,.008),(.256,.030,.007),
                (.406,.034,.006),(.458,.031,.005),(.528,.014,.003)]
    if ctx.low:
        sections = [sections[i] for i in (0,2,4,5)]
    outline = [(1,0),(.77,.78),(0,1),(-.77,.78),(-1,0),(-.77,-.78),(0,-1),(.77,-.78)]
    palette = ['f5ecda','b4b5b4','e2dede','a4a4a0','f1ead9','8b8e90','cfcccc','a2a2a0']
    if ctx.low:
        outline, palette = outline[::2], palette[::2]
    rows = [[p+axis*s+wide*(w*a)-across*(d*b) for a,b in outline] for s,w,d in sections]
    metal.grid(rows,[palette]*len(rows),True,smooth=False)
    top = p+axis*.570
    ids = list(range(len(metal.verts)-len(outline),len(metal.verts)))
    end = metal.row([top],'eee5d4')[0]
    for i,j in enumerate(ids):
        metal.face((ids[i-1],j,end))
    ctx.aim('tip_R',top)
    hilt.lathe(p,axis,[(-.116,.014,.014,BRONZE),(-.107,.029,.029,BRASS),(-.087,.037,.037,GOLD),
                      (-.068,.030,.030,BRASS),(-.059,.017,.017,BRONZE)],hilt.n(14,7))
    hilt.lathe(p,axis,[(-.065,.017,.017,'714123'),(.060,.017,.017,'955830')],hilt.n(10,5))
    hilt.lathe(p,axis,[(.049,.020,.020,BRASS),(.057,.044,.030,BRONZE),
                      (.068,.049,.032,GOLD),(.080,.048,.031,BRASS),(.084,.039,.022,BRONZE)],
               hilt.n(14,7),wide)
    if not ctx.low:
        for k in range(5):
            d = -.045+.022*k
            hilt.lathe(p,axis,[(d,.018,.018,'492614'),(d+.003,.018,.018,'bd854d')],10,cap=False)
        hilt.rod(p-.122*axis,p-.114*axis,.010,GOLD)
        hilt.lathe(p,axis,[(.073,.049,.032,BRONZE),(.076,.049,.032,'f0ca79')],14,wide,False)
    metal.emit()
    hilt.emit()


def scutum(ctx):
    board = Part(ctx,'Scutum.Curved wood',L,.04,.69)
    trim = Part(ctx,'Scutum.Rim',L,.66,.37)
    motif = Part(ctx,'Scutum.Aquila',L,.26,.45)
    boss = Part(ctx,'Scutum.Umbo',L,.74,.29)
    p = ctx.p(L)
    front = Vector((.23,-1,0)).normalized()
    side = Z.cross(front)
    width, height = .235,.511
    def at(x,z,d=0.):
        return p+side*x+Z*z+front*(.098-.076*(x/width)**2+d)
    def row(x,k):
        u = abs(x)/width
        # A rounded rectangular outline with recessed rear leather.
        return height*k*(1-.123*max(0.,(u-.66)/.34)**2)
    columns = board.n(19,11)
    xs = [width*(2*unit(i,columns)-1) for i in range(columns)]
    tiers = [-1,-.93,-.58,0,.46,.93,1] if not ctx.low else [-1,0,1]
    for off, ground, rev in [(0.,'b5241c',False),(-.023,'744125',True)]:
        board.grid([[at(x,row(x,k),off) for x in xs] for k in tiers],
                   [[tint(ground,1.11-.21*k*k-.17*(x/width)**2+.047*sin(i*3+k))
                     for i,x in enumerate(xs)] for k in tiers],flip=rev)
    # Four raised returns meet round the side of the shield and connect the
    # painted hide to its backing. A rear lip remains visible from either side.
    edge = [(x,row(x,-1)) for x in xs[:-1]]+[(width,row(width,k)) for k in tiers[:-1]]
    edge += [(x,row(x,1)) for x in xs[:0:-1]]+[(-width,row(-width,k)) for k in tiers[:0:-1]]
    sections = [(.934,-.028,BRONZE),(1.,-.026,BRASS),(1.008,.001,BRONZE),
                (.99,.006,GOLD),(.944,.006,'d69741'),(.934,.002,BRONZE)]
    if ctx.low:
        sections = [sections[i] for i in (0,1,3,5)]
    trim.grid([[at(x*t,z*(.48+.52*t),k) for x,z in edge] for t,k,_ in sections],
              [c for _,_,c in sections],True)
    if not ctx.low:
        for s in [-1,1]:
            for i in range(-6,7):
                x = width*.967*s
                o = at(x,.067*i,.004)
                trim.rod(o,o+front*.008,.005,'f3c967',5)
            for i in range(-2,3):
                x = i*.07
                o = at(x,row(x,s)*.983,.004)
                trim.rod(o,o+front*.008,.005,'f3c967',5)
    boss.rod(p-Z*.089,p+Z*.089,.017,'5f3924',boss.n(9,5))
    for s in [-1,1]:
        boss.box(p+Z*s*.080+front*.038,side*.019,front*.041,Z*.012,'674328')
    base = at(0,0)
    edge = [(-.020,.112,.112,'3b2422'),(.003,.114,.114,BRASS),(.009,.111,.111,GOLD),
            (.014,.105,.105,'56402c'),(.016,.087,.087,'887a6c'),(.018,.083,.083,'362e25'),
            (.034,.081,.081,'6a6660'),(.068,.064,.064,'a39b93'),(.084,.039,.039,LIGHT),
            (.09,.013,.013,'918679')]
    if ctx.low:
        edge = [edge[i] for i in (0,2,4,6,7,9)]
    boss.lathe(base,front,edge,boss.n(24,12),side,False)
    n = boss.n(24,12)
    boss.cap(list(range(len(boss.verts)-n,len(boss.verts))),False)
    if not ctx.low:
        for t in angles(12):
            o = base+Z*(.096*cos(t))+side*(.096*sin(t))+front*.013
            boss.rod(o,o+front*.007,.006,'edc169',6)

    def emblem(points,c,offset=.004):
        # The relief follows the same cylindrical arc as the scutum.
        ring = [at(x,z,offset) for x,z in points]
        v = motif.row(ring,c)
        flip = (ring[1]-ring[0]).cross(ring[-1]-ring[0]).dot(front)<0
        motif.cap(v,flip)
    for up in [-1,1]:
        def stroke(points,c=GOLD):
            emblem([(x,z*up) for x,z in points],c,.006)
        stroke([(-.006,.086),(.006,.086),(.003,.414),(-.003,.414)])
        stroke([(-.018,.387),(0,.449),(.018,.387)])
        for s in [-1,1]:
            stroke([(0,.185),(.022*s,.308),(0,.258)],'f7cc61')
            def pair(a,b):
                return [at(x*s,z*up,.005) for x,z in (a,b)]
            points = [((.042,.086),(.068,.065)),((.069,.183),(.093,.119)),
                      ((.100,.237),(.139,.168)),((.132,.326),(.178,.258)),
                      ((.137,.392),(.156,.366))]
            motif.grid([pair(a,b) for a,b in points],['bf7532',BRASS,GOLD,'deb349','fff099'],
                       flip=s*up<0)
            m = motif.n(10,5)
            for i in range(m):
                t = unit(i,m)
                x = .057+.064*t+.013*sin(t*pi)
                z = .079+.221*t
                length = .069+.074*t
                radius = .050+.019*sin(t*pi)-.023*t
                if ctx.low:
                    q = [(x,z+.016),(x+radius,z+length),(x,z-.016)]
                    emblem([(a*s,b*up) for a,b in q],GOLD,.010)
                    continue
                # Alternating, tapered and swept pinions. Their shadows echo
                # the hand-painted dark lines between feathers in the reference.
                contours = []
                for u in [0.,.22,.50,.76,1.]:
                    cx = x+radius*(1-(1-u)**1.42)+.009*sin(u*pi)
                    cz = z+length*(u**1.29)
                    r = (.011+.003*sin(t*pi))*(1.-.97*u*u)
                    contours.append([at(s*(cx-r*u),up*(cz+r*(1-u)),.010),
                                     at(s*cx,up*cz,.011),
                                     at(s*(cx+r*u),up*(cz-r*(1-u)),.010)])
                motif.grid(contours,[['96521f','ffdf72','cc7f24']]*len(contours),flip=s*up<0)
    for s in [-1,1]:
        emblem([(.095*s,-.005),(.185*s,-.005),(.185*s,.005),(.095*s,.005)],GOLD)
        emblem([(.161*s,-.015),(.207*s,0),(.161*s,.015)],'fbc058')
    for part in (board,trim,motif,boss):
        part.emit()


def galea(ctx):
    bowl = Part(ctx,'Galea.Cassis',HEAD,.78,.36)
    trim = Part(ctx,'Galea.Brow and rivets',HEAD,.61,.4)
    flap = Part(ctx,'Galea.Bucculae',HEAD,.73,.42)
    center, w, d, dome = helmet(ctx,bowl,'galea')
    # Raised central rib from the peak to the nape and a projecting brow plate.
    path = [dome(0,u,.003) for u in (0,.2,.4,.6,.8,1.)]
    path += [dome(pi,u,.003) for u in (1.,.8,.6,.4,.2,0)]
    bowl.ribbon(path,X*.005,.003,'c9b995','4a4641')
    arc = [t*2.79 for t in [unit(i,trim.n(15,9))-.5 for i in range(trim.n(15,9))]]
    profile = [(.0,.012,'896331'),(.004,.019,LIGHT),(.015,.003,'c28f41'),(.033,.002,'f1c173')]
    trim.grid([[dome(t,0,r)+Z*h for t in arc] for h,r,c in profile],[c for h,r,c in profile])
    for t in arc[1::3]:
        n = Vector((sin(t),-cos(t),0.))
        a = dome(t,0,.005)+Z*.021
        trim.rod(a,a+n*.008,.006,BRONZE,trim.n(6,4))
    arc = [1.25+(tau-2.5)*unit(i,flap.n(21,9)) for i in range(flap.n(21,9))]
    neck = [(-.084,.043,'694728'),(-.080,.046,LIGHT),(-.074,.044,'80756a'),
            (-.039,.009,'77716a'),(-.020,.004,'b8af9d'),(.006,-.003,'5b554c')]
    if ctx.low:
        neck = [neck[i] for i in (0,1,3,5)]
    flap.grid([[dome(t,0,r)+Z*h for t in arc] for h,r,c in neck],[c for h,r,c in neck])
    # The inside return is visible from the front under the projecting neck guard.
    flap.grid([[dome(t,0,r-.005)+Z*(h-.002) for t in arc] for h,r,c in neck],
              '473e32',flip=True)
    flap.grid([[dome(t,0,neck[0][1]+dr)+Z*(neck[0][0]+dz) for t in arc]
               for dr,dz in [(-.005,-.002),(0.,0.)]],'a08d6e')
    # Paired tapering cheek guards are shaped around the ear and jaw.
    body = BVHTree.FromPolygons([v.co for v in ctx.body.data.vertices],
                                [p.vertices[:] for p in ctx.body.data.polygons])
    for s in (-1,1):
        profile = [(-.116,.054,.070,.061,.087),(-.099,.046,.079,.032,.095),
                   (-.056,.052,.086,.028,.102),(-.019,.058,.090,.032,.108),
                   (.002,.056,.088,.014,.111),(.017,.069,.089,.012,.105)]
        if ctx.low:
            profile = [profile[i] for i in (0,1,3,5)]
        def rail(row,k):
            z,inner,outer,y0,y1 = row
            y = y0+(y1-y0)*k
            x = outer+(inner-outer)*k+.010*sin(k*pi)
            q = center+Vector((x*s,-y,z))
            pos = body.ray_cast(Vector((s*.17,q.y,q.z)),-s*X,.17)[0]
            if pos:
                q.x = s*max(abs(q.x),abs(pos.x)+.011)
            return q
        rows = [[rail(row,k) for k in (0,.32,.77,1)] for row in profile]
        flap.grid(rows,[['62584b','a69a89','8b847d','5e4938']]*len(rows),flip=s>0)
        for k in (0,1):
            if ctx.low and not k:
                continue
            trim.ribbon([rail(row,k) for row in profile],Y*.003,.002,BRASS,'d6a155')
        ear = ctx.dims['ear']+X*s*.021+Z*.020
        trim.lathe(ear,X*s,[(-.011,.028,.028,BRONZE),(.0,.026,.026,BRASS),
                            (.004,.020,.020,'5f4931'),(.005,.014,.014,GOLD)],trim.n(12,6))
        if not ctx.low:
            for a in [rail(profile[i],.51) for i in [1,3,4]]:
                trim.rod(a,a+X*s*.006,.005,GOLD,6)
    for part in (bowl,trim,flap):
        part.emit()


def katana(ctx):
    blade = Part(ctx,'Uchigatana.Hamon',R,.83,.24)
    grip = Part(ctx,'Uchigatana.Tsuka',R,.06,.72)
    tsuba = Part(ctx,'Uchigatana.Tsuba',R,.65,.33)
    saya = Part(ctx,'Saya',WAIST,.22,.32)
    p, rear = ctx.p(R),ctx.p(L)
    axis = (p-rear).normalized()
    normal = Z.cross(axis).normalized()
    edge = axis.cross(normal)
    handle = (p-rear).length+.064
    # Shinogi-zukuri. The convex cutting edge sweeps into a distinct kissaki.
    # The spine and the polished edge have separate bevels and a curved chord.
    source = [(0,.0,1.,1.),(.06,.0,1.,1.),(.21,.0,.97,.96),
              (.42,.0,.93,.87),(.62,.0,.87,.79),(.666,.0,.86,.72),
              (.690,-.002,.79,.66),(.712,-.007,.51,.35)]
    if ctx.low:
        source = [source[i] for i in (0,2,3,4,5,7)]
    def curve(t):
        return p+axis*(.083+t)-edge*(.063*(t/.73)**2)
    section = [(.001,-.019),(.005,-.011),(.005,-.003),(.001,.014),(0,.022),
               (-.001,.014),(-.005,-.003),(-.005,-.011),(-.001,-.019)]
    colors = ['5c5a5c','777a7d','c1c5cc','939ca3','fff6de','ccd2d5','89949e','595d66','888888']
    if ctx.low:
        section, colors = [section[i] for i in (0,2,4,6)],[colors[i] for i in (0,2,4,6)]
    blade.grid([[curve(t)+normal*(w*y)+edge*(off+h*z) for y,z in section]
                for t,off,h,w in source],[colors]*len(source),True,smooth=False)
    ids = list(range(len(blade.verts)-len(section),len(blade.verts)))
    tip = curve(.730)-edge*.012
    end = blade.row([tip],'dae0de')[0]
    for i,j in enumerate(ids):
        blade.face((ids[i-1],j,end))
    ctx.aim('tip_R',tip)
    grip.lathe(p,axis,[(-handle,.015,.018,INK),(-.061,.014,.017,'302a2c'),
                       (.072,.016,.019,INK)],grip.n(10,6),normal)
    for s in (-1,1):
        n = grip.n(12,6)
        for i in range(n):
            t = -handle+.021+(.087+handle-.047)*unit(i,n)
            org = p+axis*t+normal*s*.016
            pts = [org-axis*.007,org-edge*.006,org+axis*.007,org+edge*.006]
            grip.face(grip.row(pts,'d9b37b'),flip=s>0)
    # Four-lobed iron guard with a gold border. No European crossguard.
    angles_t = angles(tsuba.n(24,10))
    rings = [(.062,.038,'594125'),(.065,.046,BRASS),(.067,.047,GOLD),
             (.071,.047,BRASS),(.074,.043,'655139'),(.075,.033,'312a25')]
    if ctx.low:
        rings = [rings[i] for i in (0,2,5)]
    tsuba.grid([[p+axis*t+(normal*cos(a)+edge*sin(a))*(r*(1-.076*cos(a*4)))
                 for a in angles_t] for t,r,_ in rings],[c for t,r,c in rings],True,True)
    tsuba.lathe(p,axis,[(.074,.013,.023,BRONZE),(.083,.014,.024,GOLD),
                        (.109,.009,.020,BRASS)],tsuba.n(9,5),normal)
    tsuba.lathe(p,axis,[(-handle-.005,.012,.013,GOLD),(-handle,.018,.020,BRASS),
                        (-handle+.015,.017,.019,BRONZE)],tsuba.n(10,6),normal)
    if not ctx.low:
        for a in angles(8):
            s = .033
            o = p+axis*.075+(normal*cos(a)+edge*sin(a))*s
            tsuba.rod(o,o+axis*.003,.003,GOLD,5)
        tsuba.lathe(p,axis,[(.033,.017,.020,BRASS),(.049,.017,.020,GOLD),
                            (.059,.016,.019,BRONZE)],10,normal)
    start = Vector((.243,-.112,1.089))
    direction = Vector((.081,.831,-.550)).normalized()
    u,v = frame(direction,X)
    samples = [.0,.014,.078,.18,.36,.56,.738,.754,.766,.768]
    shades = [GOLD,BRONZE,'191824','29242a','15141c','141319','25222a',BRASS,GOLD,BRONZE]
    if ctx.low:
        ix = [0,1,4,6,8]
        samples,shades = [samples[i] for i in ix],[shades[i] for i in ix]
    rows = []
    for d in samples:
        fac = 1-.15*d
        at = start+direction*d+v*(.056*(d/.77)**2)
        rows.append([at+(u*(.015*cos(a))+v*(.027*sin(a)))*fac for a in angles(saya.n(10,6))])
    saya.grid(rows,shades,True,True)
    for d in ([.108,.142] if not ctx.low else [.11]):
        saya.lathe(start,direction,[(d,.018,.030,'d2ba8c'),(d+.014,.018,.030,'927454')],saya.n(9,5),u)
    saya.ribbon([Vector((.174,-.075,1.047)),start+direction*.115-Z*.025,
                 Vector((.174,.006,1.030))],Z*.022,.004,'b99d73','66492d')
    for part in (blade,grip,tsuba,saya):
        part.emit()


def sashimono(ctx):
    frame = Part(ctx,'Sashimono.Sashimono-zutsu',BACK,.15,.47)
    flag = Part(ctx,'Sashimono.Silk',BACK,.02,.75)
    gold = Part(ctx,'Sashimono.Aoi mon',BACK,.31,.41)
    foot = Vector((0,.177,1.013))
    top = 2.051
    def pole(z):
        return foot+(Z+Y*.044)*(z-foot.z)
    frame.rod(foot,pole(top+.027),.014,'492e1b',frame.n(10,6))
    frame.rod(pole(top),pole(top)+Y*.306-Z*.039,.011,'593723',frame.n(8,5))
    # The receiver is secured at the spine and belt, not suspended in midair.
    for z in (1.06,1.332):
        c = pole(z)
        frame.box(c-.033*Y,X*.051,Y*.043,Z*.023,'3b322d')
        frame.box(c-.056*Y,X*.079,Y*.029,Z*.014,'65513c')
        frame.lathe(c,Z,[(-.024,.021,.021,BRASS),(.024,.021,.021,'926029')],frame.n(10,5))
    frame.lathe(pole(top),Z,[(.006,.018,.018,BRONZE),(.020,.022,.022,GOLD),
                             (.035,.009,.009,BRASS)],frame.n(9,5))
    def fabric(t,z,s):
        # Model the fall of the cloth once. No procedural animation.
        k = (top-z)/.71
        return pole(z)+Y*(.016+.251*t)+X*(s*.001+.012*t*k-.008*sin(5*t)*k)-Z*(.039*t)
    m, n = flag.n(7,3),flag.n(8,3)
    for s in [-1,1]:
        rows = [[fabric(unit(i,m),1.348+.689*unit(j,n),s) for i in range(m)] for j in range(n)]
        flag.grid(rows,[[tint('192035',.93+.12*sin(8*i/m)+.08*cos(i+j))
                         for i in range(m)] for j in range(n)],flip=s<0)
        if not ctx.low:
            for j in [0,1]:
                flag.strip([row[-1 if j else 0] for row in rows],Y*.004,'50463a',X*s)
        def glyph(u,v):
            return fabric(.503+u/.251,1.814+v,s)+X*s*.003
        ring = angles(gold.n(32,12))
        gold.grid([[glyph(r*cos(t),r*sin(t)) for t in ring] for r in (.104,.085)],
                  ['dca341','edbd65'],True,flip=s<0)
        for a in angles(3):
            def leaf(u,v):
                return glyph(cos(a)*u-sin(a)*v,sin(a)*u+cos(a)*v)
            ribs = [(.004,.001),(.024,.023),(.052,.038),(.069,.029),(.075,.015),(.077,.002)]
            if ctx.low:
                ribs = [ribs[i] for i in (0,2,4)]
            gold.grid([[leaf(-w,r),leaf(0,r-.001),leaf(w,r)] for r,w in ribs],
                      ['e0a640']*len(ribs),flip=s<0)
            if not ctx.low:
                for dx in [-.027,0,.027]:
                    line = [leaf(0,.012),leaf(dx*.33,.040),leaf(dx,.060 if dx else .071)]
                    gold.strip([p+X*s*.001 for p in line],
                               (Y*cos(a)+Z*sin(a))*.0018,'805522',X*s)
    for i in range(frame.n(7,4)):
        z = 1.358+.656*unit(i,frame.n(7,4))
        c = pole(z)
        frame.lathe(c,Z,[(-.014,.017,.019,'ac835a'),(.014,.017,.019,'e6ce98')],
                    frame.n(8,5),cap=False)
        if not ctx.low:
            frame.box(c+Y*.018,X*.010,Y*.012,Z*.012,'bc9660')
    for t in (.04,.36,.67,.97):
        p = fabric(t,top,0)
        frame.box(p-Z*.006,X*.013,Y*.013,Z*.021,'c2a37a')
    if not ctx.low:
        for t in (0,1):
            p = fabric(t,top,0)
            frame.rod(p,p-Z*.705,.004,'60482e',6)
    for part in (frame,flag,gold):
        part.emit()


def kabuto(ctx):
    bowl = Part(ctx,'Kabuto.Hachi',HEAD,.63,.39)
    neck = Part(ctx,'Kabuto.Shikoro',HEAD,.42,.53)
    fittings = Part(ctx,'Kabuto.Maedate',HEAD,.64,.33)
    mask = Part(ctx,'Mempo',HEAD,.52,.37)
    center, w, d, dome = helmet(ctx,bowl,'kabuto')
    n = fittings.n(12,6)
    apex = center+Z*(ctx.dims['crown']+.015-center.z)
    fittings.lathe(apex,Z,[(-.005,.021,.021,BRONZE),(.004,.021,.021,GOLD),
                           (.009,.009,.009,BRASS)],n)
    if not ctx.low:
        for a in angles(12):
            ribs = [[dome(a+t,u,.0019) for t in (-.022,.022)] for u in (0.,.23,.53,.77,.948)]
            bowl.grid(ribs,'605450')
    arc = [1.00+(tau-2.)*unit(i,neck.n(19,9)) for i in range(neck.n(19,9))]
    def guard(t,u):
        return center+Vector(((w+.050*u)*sin(t),-(d+.050*u)*cos(t),.011-.112*u-.011*cos(t)))
    count = neck.n(4,3)
    for k in range(count):
        start,end = k/count,(k+1)/count
        # Separate overlapping lame returns. The bottom lame has a brass edge.
        ts = [(end+.012,'846334' if k==count-1 else '15192c'),(end,BRASS if k==count-1 else '445378'),
              (start+.04,BLUE),(start,'17243d')]
        if ctx.low:
            ts = [ts[i] for i in (0,3)]
        neck.grid([[guard(t,u)+(Vector((sin(t),-cos(t),0))*((u-start)*.020))
                    for t in arc] for u,c in ts],[c for u,c in ts])
        if not ctx.low:
            for i,t in enumerate(arc):
                if i%2:
                    continue
                z = (start+end)/2
                p = guard(t,z)+Vector((sin(t),-cos(t),0))*.004
                a = Vector((cos(t),sin(t),0))
                fittings.face(fittings.row([p-a*.006-Z*.004,p+a*.006-Z*.004,
                                            p+a*.006+Z*.004,p-a*.006+Z*.004],GOLD))
    for s in (-1,1):
        p = center+X*s*.114-Y*.070
        chin = Vector((0,center.y-.093,ctx.dims['chin']-.004))
        neck.ribbon([p,p-X*s*.023-Z*.067,chin+X*s*.027,chin],Y*.006,.003,'9b5f40','442820')
        # Turned-back ear tabs with gilt edging.
        q = [p+X*s*a+Z*b+Y*y for a,b,y in
             ((-.021,-.018,-.028),(.025,-.026,.013),(.010,.028,.013),(-.011,.032,-.015))]
        neck.face(neck.row(q,'293952'),flip=s<0)
        if not ctx.low:
            for i,a in enumerate(q):
                fittings.rod(a,q[i-1],.0025,BRASS,5)
            o = sum(q,Vector())/4
            fittings.rod(o,o-Y*.006,.006,GOLD,6)
    # Down-curved peak in front of the brow, with a contrasting rolled edge.
    arc = [1.91*(unit(i,bowl.n(15,8))-.5) for i in range(bowl.n(15,8))]
    bowl.grid([[dome(t,0,pad*(1-.51*abs(t)))+Z*(h-.012*t*t) for t in arc]
               for pad,h in ((.035,-.004),(.032,.001),(-.001,.019))],
              [BRASS,'29242c','171820'])
    base = center-Y*(d+.025)+Z*.017
    fittings.rod(base+Y*.029,base-Y*.006,.023,BRONZE,n)
    fittings.rod(base-Y*.004,base-Y*.012,.016,GOLD,n)
    # Forged crescent with an actual wedge section and slender horn tips.
    m = fittings.n(26,12)
    rows = []
    for i in range(m):
        t = (unit(i,m)-.5)*4.84
        h = .001+.015*cos(t*pi/4.84)
        axis = X*sin(t)-Z*cos(t)
        p = base+Z*.082+axis*.078-Y*(.019*(1-cos(t)))
        rows.append([p+axis*h-Y*.003,p+axis*h+Y*.003,p-axis*h+Y*.003,p-axis*h-Y*.003])
    fittings.grid(rows,[['ffe391','a9692e','c68236','ebad40']]*m,True,True,smooth=False)
    # The iron mask follows the actual face, including the bridge of the nose.
    body = BVHTree.FromPolygons([v.co for v in ctx.body.data.vertices],
                                [p.vertices[:] for p in ctx.body.data.polygons])
    def nose(x,z,pad):
        h = body.ray_cast(Vector((x,-.32,z)),Y,.30)[0]
        y = h.y if h else center.y-.086
        return Vector((x,min(center.y-.075,y)-pad,z))
    eye = ctx.dims['eye'].z
    levels = [(ctx.dims['chin']-.003,.033,.003,.014,'2a2427'),
              (ctx.dims['chin']+.010,.053,.012,.017,'645146'),
              (eye-.091,.062,.009,.011,'30292b'),
              (eye-.075,.071,.015,.022,'17161b'),
              (eye-.063,.076,.020,.022,'433d3c'),
              (eye-.049,.079,.012,.010,'282633'),
              (eye-.041,.082,.010,.015,'5b4f49'),
              (eye-.033,.084,.013,.011,'26242b')]
    if ctx.low:
        levels = [levels[i] for i in (0,1,3,5,7)]
    rows, colors = [], []
    for z,width,outer,pad,col in levels:
        samples = [-1,-.83,-.64,-.39,-.19,0,.19,.39,.64,.83,1] if not ctx.low else [-1,-.60,-.28,0,.28,.60,1]
        coords = []
        for t in samples:
            zz = z+outer*(abs(t)**2)
            if z<eye-.085:
                zz += .014*abs(t)
            coords.append(nose(t*width,zz,pad+.005*(1-abs(t))))
        rows.append(coords)
        colors.append([tint(col,1.14-.25*abs(t)) for t in samples])
    mask.grid(rows,colors)
    for s in (-1,1):
        if not ctx.low:
            neck.ribbon([row[0 if s<0 else -1] for row in rows],X*.003,.003,'905329','6b3c20')
            # Fine gilt edging around a dark mouth slit.
            path = [nose(s*x,eye-z,.029) for x,z in ((.006,.071),(.018,.071),(.029,.073),(.040,.079))]
            mask.ribbon(path,Z*.004,.0018,'211819',INK)
            mask.ribbon([p-X*s*.002-Z*.004 for p in path],Z*.0015,.0018,'806352','563924')
            # Molded cheek ridge and the paired cheek fasteners.
            cheek = [nose(s*x,eye-z,.022) for x,z in ((.035,.050),(.048,.044),(.061,.039),(.072,.032))]
            mask.ribbon(cheek,Z*.0035,.0025,'534a43','352e2d')
            for x,z in ((.069,.035),(.057,.078)):
                root = nose(s*x,eye-z,.011)
                fittings.rod(root,root-Y*.011,.0032,BRASS,6)
            o = nose(s*.014,eye-.051,.025)
            mask.rod(o,o-Y*.004,.005,'191617',6)

    # Nose plate over the bridge, broadening into the nostril flares.
    ridge = []
    for dz, w, pad, lift in [(.057,.024,.018,.005),(.050,.028,.021,.001),
                             (.041,.020,.025,.004),(.036,.015,.023,.003),(.027,.011,.015,.001)]:
        ridge.append([nose(t*w,eye-dz+lift*abs(t),pad-.011*abs(t)) for t in (-1,-.46,0,.46,1)])
    mask.grid(ridge,['1e2023','554a41','544f4d','3f3c39','393834'])
    # Lower return of the visor protects the throat.
    chin = ctx.dims['chin']
    neck.grid([[Vector((.066*t,-.112+.027*abs(t)-.018*k,chin+.016-.040*k+.014*abs(t)))
                for t in (-1,-.55,0,.55,1)] for k in [1.,.92,.48,.38,0.]],
              [BRASS,'232133',BLUE,'171923','172239'])
    for part in (bowl,neck,fittings,mask):
        part.emit()


def build(ctx):
    if ctx.key=='infantry':
        service_helmet(ctx)
        webbing(ctx)
        rifle(ctx)
    elif ctx.key=='roman_legion':
        galea(ctx)
        scutum(ctx)
        gladius(ctx)
    elif ctx.key=='hatamoto_samurai':
        kabuto(ctx)
        sashimono(ctx)
        katana(ctx)
    else:
        raise ValueError(f"No R5 gear profile for {ctx.key!r}")
