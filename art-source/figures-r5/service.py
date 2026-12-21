"""R5 Batch 1 uniform patterns, equipment and socket-bound weapons.

All dimensions are metres in the Blender bind frame. Shared MPFB fitting,
rolled trouser cuffs and laced boots come from the approved infantry pattern.
There is no dependency on post-export data or procedurally animated poses.
"""
from math import atan2, cos, exp, pi, sin, tau
import numpy as np

from mathutils import Vector as V
from gear import Part, angles, tint
import gear
import infantry as army
from uniform import Tailor, Patch, trunk_bind
from workshop import BACK, HEAD, PELVIS, SIDES, X, Y, Z, attr, rgb, smooth


COLOURS = {
    'fieldmedic': ('705339','55422f','aa8459','553322','c79855'),
    'ranger': ('bf9866','ad8352','d7b27a','754425','b58d52'),
    'specops': ('8c794d','897345','a58959','503a23','96855d'),
    'rifleman': ('2d4162','2d4060','495d7e','52331f','cc9d4a'),
}
GILT = 'd3a24f'
TAN = 'b78b56'


def pigment(ob, base, reference, variation=1.):
    """Keep the woven fold values of the fitted garment, replacing its dye."""
    data = ob.data.color_attributes['Pigment'].data
    pixels = attr(data,'color',4)
    ratio = pixels[:,:3].mean(1)/max(.001,rgb(reference).mean())
    ratio = np.clip(1.+(ratio-1.)*variation,.44,1.63)
    pixels[:,:3] = rgb(base)*ratio[:,None]
    data.foreach_set('color',pixels.ravel())


def emit(part,group='gear',surface=None,keep=False):
    if not part.faces:
        return None
    part.emit()
    ob = part.ctx.items[-1]
    ob['r5_group'] = group
    if surface:
        ob['r51_surface'] = surface
    if keep:
        ob['r51_keep'] = True
    return ob


def sleeves(ctx, pattern):
    """Expose the original forearm and fold the cloth around its local axis."""
    original = pattern.hand.copy()
    distal = np.zeros(len(original),bool)
    for side,h in SIDES:
        el = np.array(ctx.p('DEF-forearm.'+side))
        d = np.array(ctx.p('DEF-hand.'+side))-el
        length = ((pattern.xyz-el)@d)/np.dot(d,d)
        distal |= (pattern.arm & (pattern.fit[:,0]*h>0) & (length>.18)
                   & np.char.startswith(pattern.major,'DEF-forearm.'))
    # Skin and sleeves are opposite cuts of the same posed MPFB surface, with
    # a broad folded facing covering the shoulder-side boundary.
    pattern.hand = original | np.char.startswith(pattern.major,'DEF-forearm.')
    pattern.skin()
    pattern.hand = original | distal
    pattern.tunic()
    pattern.hand = original


def rolled_cuffs(ctx, col):
    for side,h in SIDES:
        joint = 'DEF-forearm.'+side
        el, hand = ctx.p(joint),ctx.p('DEF-hand.'+side)
        f = (hand-el).normalized()
        upper = (el-ctx.p('DEF-upper_arm.'+side)).normalized()
        u = (f.cross(X*h)).normalized()
        v = f.cross(u)
        part = Part(ctx,'Rolled field sleeve.'+side,joint,rough=.78)
        rows = [(-.068,.073,.70),(-.035,.080,.94),(-.008,.083,1.13),(.014,.071,.74),
                (.032,.070,.92),(.037,.078,1.13),(.049,.072,.89),(.059,.075,1.18),
                (.067,.070,1.01),(.064,.065 if ctx.low else .061,.50)]
        if ctx.low:
            rows = [rows[i] for i in (0,1,3,5,7,9)]
        section,tone = [],[]
        for z,r,k in rows:
            points,shades = [],[]
            bend = upper.lerp(f,smooth(z,-.058,.034)).normalized()
            center = el+min(0.,z)*upper+max(0.,z)*f
            turn = f.rotation_difference(bend)
            for a in angles(part.n(17,8)):
                rad = r+(.001 if k==.50 else .004)*sin(4*a+z*30)
                points.append(center+bend*.006*sin(2*a)+turn@((u*cos(a)+v*sin(a))*rad))
                shades.append(tint(col,k*(1+.07*cos(5*a))))
            section.append(points)
            tone.append(shades)
        part.grid(section,tone,True)
        emit(part,'trim')


def outfit(ctx):
    """Fit the torso and fork before tailoring the four different loadouts."""
    col,pants,trim,leather,button = COLOURS[ctx.key]
    rolled = ctx.key in ('fieldmedic','specops')
    pat = Tailor(ctx)
    pat.cloth,pat.dark,pat.edge,pat.hide,pat.gold = COLOURS[ctx.key]
    if rolled:
        sleeves(ctx,pat)
    else:
        pat.skin()
        pat.tunic()
    pat.trousers()
    pat.belt()
    gear.webbing(ctx)
    army.remove(ctx,{'Collar, jacket vent and hem'})
    if ctx.key!='specops':
        army.remove(ctx,{'Cargo bellows pockets'})
    army.jacket(ctx,pat)
    if rolled:
        army.remove(ctx,{'Shoulder tabs and button cuffs'})
        rolled_cuffs(ctx,trim)
    if ctx.key!='ranger':
        army.remove(ctx,{'Kit.Cartridges','Kit.Suspenders'})
    if ctx.key=='fieldmedic':
        army.remove(ctx,{'Kit.Haversack'})
    if ctx.key in ('ranger','rifleman'):
        army.kit(ctx,pat)
        army.remove(ctx,{'Ammunition belt and utility cases'})
        if ctx.key=='ranger':
            army.remove(ctx,{'Canteen in canvas carrier'})
    legs = [army.Leg(ctx,s,h) for s,h in SIDES]
    army.trousers(ctx,legs)
    trouser = army.piece(ctx,'Twill trousers with knee gathers')
    if ctx.low:
        army.preserve_field_hem(trouser,legs)
    pigment(trouser,pants,'6c603f')
    for leg in legs:
        army.boot(ctx,leg)
        if ctx.key in ('fieldmedic','ranger'):
            army.puttee(ctx,leg)
            pigment(ctx.items[-1],'816344' if ctx.key=='fieldmedic' else '6f5631','967947')
        else:
            high_boot(ctx,leg)
    for ob in ctx.items:
        if ob.name.startswith('Jacket yoke'):
            pigment(ob,col,'776b48')
        elif ob.name.startswith('Box pleat breast pocket'):
            pigment(ob,trim,'907c4e')
        elif ob.name.startswith(('Standing collar','Turned lapel','Shoulder tabs')):
            pigment(ob,col,'81704b')
        elif ob.name.startswith('Kit.Haversack') and ctx.key!='ranger':
            pigment(ob,'614328' if ctx.key=='rifleman' else '675631','84603e',.84)
    return pat,legs


def cloth_cap(ctx,kepi=False):
    """A slouched pleated kepi or a lower gathered field cap with curved peak."""
    eye,ear = ctx.dims['eye'],ctx.dims['ear']
    base = V((0,(eye.y+ear.y+.109)/2,eye.z+.033))
    body = Part(ctx,'Kepi.Crown' if kepi else 'FieldCap.Crown',HEAD,rough=.79)
    bill = Part(ctx,'Kepi.Visor' if kepi else 'FieldCap.Visor',HEAD,rough=.52)
    dark,mid,light,edge = (('141e31','314666','405b80','242324') if kepi
                          else ('504729','7c693e','9b8255','5a4b2b'))
    h = max(.092,ctx.dims['crown']-base.z+.016)
    profile = [(0,.102,.130,dark),(.008,.105,.134,light),(.022,.105,.134,mid),
               (.031,.104,.134,dark),(.038,.112,.139,mid),(.051,.111,.139,light),
               (.060,.108,.137,mid),(h-.021,.112,.139,mid),(h-.005,.104,.135,light),
               (h,.096,.126,mid),(h+.001,.058,.083,mid)]
    if ctx.low:
        profile = [profile[i] for i in (0,2,4,7,9,10)]
    rings,colors = [],[]
    for z,w,d,col in profile:
        row,tones = [],[]
        for a in angles(body.n(22,12)):
            v = smooth(z,0,h)
            fold = (.003*cos(4*a+z*38)+.002*sin(7*a-z*61))*sin(v*pi)
            lift = (-.009*v*cos(a)-.005*v*sin(a)-.007*v) if kepi else (.006*sin(3*a+v)*v)
            lift -= .024*max(.0,-cos(a))*(1-v)
            if not kepi:
                lift -= .018*v*min(1.,w/.10)+.005*sin(a+v*2)*v
                fold -= .006*v
            p = base+V(((w+fold)*sin(a),-(d+fold+.017*max(0.,cos(a)))*cos(a)-.003*v,z+lift))
            row.append(p)
            tones.append(tint(col,1+.064*cos(a*3)+18*fold))
        rings.append(row)
        colors.append(tones)
    body.grid(rings,colors,True)
    center = body.row([base+Z*(h+.003)],mid)[0]
    ids = list(range(center-len(rings[0]),center))
    for i,j in enumerate(ids):
        body.face((ids[i-1],j,center),True)
    arc = [1.28*(i/(body.n(16,8)-1)-.5)*2 for i in range(body.n(16,8))]
    def visor(a,k):
        f = max(.0,cos(a*1.19))
        return base+V(((.104+.014*k)*sin(a),-(.133+.016*f)*cos(a)-.052*k*f,
                       .005-.020*k*f-.007*sin(a)**2))
    bill.grid([[visor(a,k)+Z*dz for a in arc] for k,dz in ((1.,-.005),(1.,0),(.68,.003),(0,.004))],
              [dark,edge,'514633' if not kepi else '292324',edge])
    if not ctx.low:
        bill.grid([[visor(a,u)+Z*.002 for a in arc] for u in (.96,.91)],'998355' if not kepi else '73583b')
        for s in (-1,1):
            p = base+V((.099*s,-.057,.020))
            bill.rod(p,p+X*s*.008,.007,GILT,7)
    if kepi:
        bill.grid([[base+V((.109*sin(a),-(.141+.016*max(0.,cos(a)))*cos(a),z)) for a in arc] for z in (.010,.024)],
                  ['28201d','654528'])
    else:
        bill.rod(base-Y*.151+Z*.020,base-Y*.159+Z*.020,.007,'b59c61',bill.n(8,5))
    emit(body,keep=True)
    emit(bill,surface='hide')


def pocket(part, center, n, w, d, h, fabric, trim):
    """A gusseted leather carrier with a rolled envelope flap and press stud."""
    x = n.cross(Z).normalized()
    def pos(a,b,c):
        return center+x*a+n*b+Z*c
    shape = [(-.77,-1),(.77,-1),(1,-.66),(1,.62),(.76,1),(-.76,1),(-1,.62),(-1,-.66)]
    if part.low:
        shape = [(-1,-1),(1,-1),(1,1),(-1,1)]
    rows = [(-1.,.82,.57),(-.78,1.,.96),(.01,1.03,1.),(.80,1.,.93),(.99,.83,.65)]
    if part.low:
        rows = [rows[j] for j in (0,2,4)]
    part.grid([[pos(w*a*s,d*b*t,z*h) for a,b in shape] for z,s,t in rows],
              [tint(fabric,.92+.16*s) for _,s,_ in rows],True,True)
    part.grid([[pos(a*w,d*b,h*(c+.12*abs(a))) for a in (-1,0,1)]
               for b,c in ((-.31,.96),(.81,.98),(1.09,.74),(1.13,.24),(1.10,.16))],
              [fabric,trim,trim,tint(trim,.93),tint(fabric,.70)])
    if not part.low:
        part.rod(pos(0,d,.35*h),pos(0,d+.009,.35*h),min(.007,w*.19),GILT,6)
    return pos


def route(part,points,across,width,colour,buckled=True):
    """Turned leather edges follow the path tangent and pass behind the buckle."""
    p = [V(a) for a in points]
    sides,rows = [],[]
    for i,q in enumerate(p):
        tangent = (p[min(i+1,len(p)-1)]-p[max(i-1,0)]).normalized()
        left = (across-tangent*across.dot(tangent)).normalized()
        sides.append(left)
        out = left.cross(tangent).normalized()
        row = [q+left*(width*j)-out*.002*abs(j) for j in (-1,-.76,.76,1)]
        rows.append(row[::3] if part.low else row)
    colour_row = [tint(colour,.62),tint(colour,1.28),tint(colour,1.03),tint(colour,.66)]
    part.grid(rows,colour if part.low else [colour_row]*len(rows))
    if buckled:
        i = min(len(p)-2,max(1,len(p)//3))
        f = (p[i+1]-p[i-1]).normalized()
        x = sides[i]
        normal = x.cross(f)
        part.box(p[i],x*(width+.004),normal*.004,f*.013,'b98d55')
        if not part.low:
            part.box(p[i]+normal*.004,x*(width-.002),normal*.002,f*.009,colour)
            part.rod(p[i]-x*width+normal*.006,p[i]+x*width+normal*.006,.002,GILT,5)


def crossbelt(ctx, side, front, back, colour,width=.019,reverse=False):
    # Strap runs from the hip on one side across the opposite shoulder.
    out = Part(ctx,'Leather crossbelt.'+str(side),BACK,rough=.64)
    wear = [army.surface(o) for o in ctx.items if o.get('r5_group') in
            ('shirt','seams','tailoring') and not o.name.startswith('Canvas blanket')]
    def front_at(x,z):
        probes = [target.ray_cast(V((x,-.33,z)),Y,.302)[0] for target in wear]
        return min([-.129]+[p.y for p in probes if p is not None])
    path = [front]
    for i in range(12):
        u = i/11
        x = side*(.149-.269*u)
        z = 1.072+.343*u
        d = min(front_at(x+dx,z+dz) for dx,dz in [(0.,0.),(-.012,.017),(.012,-.017)])
        path.append(V((x,d-(.020 if reverse else .011),z)))
    h = -side
    path.extend([V((h*.129,-.102,1.449)),V((h*.139,-.044,1.475)),
                 V((h*.138,.020,1.482)),V((h*.138,.081,1.466))])
    if back is not None:
        path.extend([V((h*.124,.133,1.405)),V((h*.052,.157,1.319)),
                     V((side*.060,.155,1.195)),V((side*.157,.147,1.088)),back])
    if ctx.low:
        path = path[::2]+([] if len(path)%2 else [path[-1]])
    route(out,path,X,width,colour)
    emit(out,surface='hide')


def neckerchief(ctx,base,fold):
    """A bias-cut kerchief with tapered triangular tails and a gathered knot."""
    band = Part(ctx,'Garrison scarf',BACK,rough=.89)
    origin = V((0,-.024,1.468))
    def turn(a,t):
        facing = max(0.,cos(a))
        side = sin(a)
        stretch = 1.-.21*t
        return origin+V((.111*side*stretch,-.117*cos(a)*stretch-.039*(facing**4),
                         -.013+.040*t-.057*(facing**3)+.009*side))
    rings = [(0.,.80),(.14,1.08),(.31,.80),(.47,1.18),(.72,.88),(.84,1.15),(1.,.83)]
    if ctx.low:
        rings = [rings[k] for k in (0,2,4,6)]
    band.grid([[turn(a,t) for a in angles(band.n(22,12))] for t,_ in rings],
              [tint(base,k) for t,k in rings],True)
    for s in (-1,1):
        rows = []
        for z,k,x,y in ((1.317,.011,.016,.214),(1.358,.020,.022,.204),
                        (1.392,.022,.014,.199),(1.413,.012,.0,.192)):
            rows.append([V((s*x+k*t,-y-.006*(1-abs(t)),z+.007*t*s)) for t in (-1,0,1)])
        band.grid(rows,[[fold,base,tint(base,.84)]]*4)
    band.lathe(V((0,-.190,1.414)),Z,[(-.020,.011,.014,fold),(-.011,.024,.020,base),
                (.010,.024,.025,tint(base,1.05)),(.018,.014,.013,fold)],band.n(9,5))
    emit(band,'tailoring')


def first_aid(ctx):
    cloth_cap(ctx)
    neckerchief(ctx,'c5a682','887151')
    # Three raised leaves on a contrasting cotton patch, visible from the map.
    bag = Part(ctx,'Medic shoulder bag',PELVIS,rough=.76)
    n = V((-.56,-.83,0)).normalized()
    x = n.cross(Z)
    ctr = V((-.271,.111,.886))
    pos = pocket(bag,ctr,n,.130,.072,.129,'815131','b58147')
    centre = pos(0,.083,-.013)
    emblem = Part(ctx,'Medicine leaf and aid patch',PELVIS,rough=.82)
    emblem.lathe(centre,n,[(-.021,.069,.069,'775238'),(0,.071,.071,'cead68'),
                           (.003,.065,.065,'f9ebbc')],emblem.n(24,12))
    root = centre+n*.005-Z*.038
    for k in (-1,0,1):
        a = k*.94
        stem = Z*cos(a)+x*sin(a)
        cross = Z*sin(a)-x*cos(a)
        length = .091-.025*abs(k)
        p = root+stem*.011+n*(.001 if k==0 else 0)
        rows = [(.0,.002),(.32,.017),(.62,.018),(.99,.001)]
        emblem.grid([[p+stem*(u*(length-.011))+cross*(s*w)+n*(.004*(1-abs(s)))
                     for s in (-1,0,1)] for u,w in rows], [['165332','469944','236337']]*4)
    emblem.rod(root-Z*.015,root+Z*.021,.0036,'245c29',5)
    # A folded blanket is lashed to the top of the satchel.
    q = pos(0.,.001,.144)
    bag.lathe(q,x,[(-.126,.043,.043,'6c5136'),(-.118,.052,.052,'b39369'),
                   (.118,.052,.052,'b59b77'),(.126,.042,.042,'795636')],bag.n(12,7))
    for s in [-1,1]:
        bag.lathe(q+s*x*.076,x,[(-.009,.055,.055,'533722'),(.009,.055,.055,'705035')],
                  bag.n(12,7),cap=False)
        strap = pos(s*.095,.081,.060)
        bag.box(strap,x*.009,n*.003,Z*.058,'714626')
        if not ctx.low:
            bag.box(strap-Z*.005,x*.014,n*.005,Z*.010,'c49a61')
            bag.box(strap-Z*.005+n*.005,x*.009,n*.002,Z*.005,'523421')
            for radius in (.018,.035):
                t = q+x*s*.127
                bag.grid([[t+(n*cos(a)+Z*sin(a))*r for a in angles(10)] for r in (radius,radius+.003)],
                         'c4a681',True,flip=s<0)
    emit(bag,surface='hide')
    emit(emblem,'tailoring',keep=True)
    crossbelt(ctx,-1,pos(-.103,.006,.085),pos(.103,.006,.091),'875536',.026)
    braces = Part(ctx,'Medic leather braces',BACK,rough=.71)
    for s in (-1,1):
        path = [(s*x,y,z) for x,y,z in ((.131,-.138,1.057),(.144,-.155,1.197),
                (.141,-.173,1.308),(.136,-.140,1.409),(.138,-.059,1.464),
                (.143,.012,1.477),(.130,.100,1.443),(.127,.129,1.34),
                (.128,.125,1.191),(.128,.108,1.051))]
        chest = [army.surface(o) for o in ctx.items if o.get('r5_group') in ('shirt','seams','tailoring')]
        for i,(x,y,z) in enumerate(path):
            if i in (4,5):
                continue
            sign = -1 if y<0 else 1
            hits = [tree.ray_cast(V((x,.26*sign,z)),-sign*Y,.24)[0] for tree in chest]
            ys = [h.y*sign for h in hits if h]
            if ys:
                path[i] = (x,sign*(max(ys)+.008),z)
        route(braces,path,X,.013,'77482d')
    emit(braces)



def harness(ctx,colour):
    leather = Part(ctx,'Leather pack harness',BACK,rough=.65)
    support = [army.surface(ob) for ob in ctx.items if ob.get('r5_group') in ('seams','shirt','tailoring')]
    for side in (-1,1):
        path = []
        for x,z in ((.145,1.059),(.135,1.136),(.123,1.208),(.125,1.284),(.134,1.343),(.143,1.410)):
            d=[-.120]
            for t in support:
                for dx in (-.015,.015):
                    hit=t.ray_cast(V((x*side+dx,-.31,z)),Y,.31)[0]
                    if hit:
                        d.append(hit.y)
            path.append((side*x,min(d)-.011,z))
        path.extend([(side*x,y,z) for x,y,z in ((.147,-.092,1.446),(.145,-.028,1.472),
                     (.143,.041,1.468),(.133,.117,1.430),(.114,.156,1.324))])
        route(leather,path[::2] if ctx.low else path,X,.022,colour)
        if not ctx.low:
            q=V(path[2])-Y*.004
            leather.box(q,X*.024,Y*.006,Z*.009,'764324')
            leather.box(q-Y*.004,X*.018,Y*.002,Z*.003,GILT)
    emit(leather,surface='hide')

def campaign_hat(ctx):
    """Felt bush hat with a pinched crease and a rising brim on both sides."""
    brow = ctx.dims['eye']
    root = V((0,brow.y+.103,brow.z+.031))
    felt = Part(ctx,'Hat.Felt with a centre crease',HEAD,rough=.89)
    tape = Part(ctx,'Hat.Braided band and eyelets',HEAD,rough=.66)
    n = felt.n(26,14)
    rows,colors = [],[]
    for r,w,z,colour in [(.72,.83,-.008,'83552a'),(.96,.975,-.006,'aa763d'),
                         (1.,1.,-.002,'684527'),(.993,.993,.004,'be8d51'),
                         (.955,.965,.004,'d6ab6b'),(.81,.87,.0,'c19152'),
                         (.625,.82,.002,'9d703b')]:
        if ctx.low and r in (.96,.993,.81):
            continue
        rows.append([root+V((.173*r*sin(a),-.211*w*cos(a),z+
                             (.034*sin(a)**2-.012*cos(a))*r*r)) for a in angles(n)])
        colors.append(colour)
    felt.grid(rows,colors,True)
    h = max(.109,ctx.dims['crown']-root.z+.024)
    rings = [(0,.111,.153,'815630'),(.014,.109,.151,'bc8646'),(.036,.105,.146,'b97f40'),
             (.060,.102,.143,'af773a'),(h-.018,.092,.126,'c38d51'),
             (h,.081,.117,'d0a361'),(h-.010,.068,.106,'bb8a45'),
             (h-.024,.019,.092,'876138')]
    if ctx.low:
        rings = [rings[i] for i in (0,2,4,5,7)]
    rows=[]
    for z,w,d,col in rings:
        row = []
        for a in angles(n):
            # Twin thumb dents sit above the brow and pinch into the crease.
            thumb = exp(-((abs(sin(a))-.60)/.26)**2)*max(0,cos(a))
            press = .023*thumb*exp(-((z-.081)/.040)**2)
            row.append(root+V(((w-press)*sin(a),-(d-press+.009)*cos(a),
                       z+.005*sin(a*3)*z/h+.007*cos(a)**3)))
        rows.append(row)
    felt.grid(rows,[c for z,w,d,c in rings],True)
    felt.cap(list(range(len(felt.verts)-n,len(felt.verts))),False)
    tape.lathe(root,Z,[(.012,.114,.155,'643c1d'),(.015,.115,.155,'b3854c'),
                       (.031,.113,.154,'674427'),(.034,.112,.154,'d3a157')],n,X,cap=False)
    for s in (-1,1):
        root1 = root+X*s*.112-Y*.031+Z*.024
        tape.box(root1,X*.004,Y*.018,Z*.013,GILT)
        if not ctx.low:
            tape.box(root1+X*s*.005,X*.003,Y*.011,Z*.008,'4f3521')
            for dz in (.041,.056):
                o = root+s*X*.102+Z*dz
                tape.rod(o,o+X*s*.005,.004,'83501f',7)
    emit(felt,keep=True)
    emit(tape,surface='hide')


def ranger(ctx,pat):
    campaign_hat(ctx)
    army.remove(ctx,{'Kit.Suspenders','Kit.Cartridges'})
    harness(ctx,'975a38')
    # Lower pleats and gusseted patch pockets form a hunting jacket.
    flap = Patch(ctx)
    for s in (-1,1):
        def seam(u,t):
            a=s*(.25+.66*t)
            q=pat.at(.911+.088*u,a,.029+.012*sin(t*pi))
            q.z+=.003*sin(3*a)
            return q
        flap.grid(3,5 if not ctx.low else 2,seam,'af885b',PELVIS,False,s<0)
        flap.grid(1,5 if not ctx.low else 2,lambda u,t:seam(.81+.22*u-.10*sin(pi*t),t)-Y*.006,
                  'd6b37a',PELVIS,False,s<0)
        flap.badge(seam(.80,.50)-Y*.008,.007,'82512d',PELVIS,n=6 if not ctx.low else 4)
    flap.flush('Hunting jacket.Skirtless hip pockets','trim')
    # The stock and both grip points use the approved bolt-action pose.
    gear.rifle(ctx)
    p,support = ctx.p('socket_R'),ctx.p('socket_L')
    f = (support-p).normalized()
    u = Z.cross(f).normalized()
    v = f.cross(u)
    q = V(ctx.notes['rifle']['muzzle'])
    lock = Part(ctx,'Scope.Long range sights','socket_R',.78,.33)
    glass = Part(ctx,'Scope.Tinted glass','socket_R',.24,.18)
    bore = q+f*.143
    lock.lathe(q,f,[(-.007,.009,.009,'312a27'),(.115,.009,.009,'3c3733'),
                    (.140,.010,.010,'72685b'),(.143,.006,.006,'141412')],lock.n(9,5))
    scope = p+v*.079+f*.027
    lock.lathe(scope,f,[(0,.022,.022,'322920'),(.021,.024,.024,'564940'),
                       (.052,.013,.013,'1d1b19'),(.181,.013,.013,'47403d'),
                       (.224,.026,.026,'211f1e'),(.241,.026,.026,'756959')],lock.n(11,6))
    for t in (.076,.16):
        lock.box(scope+t*f-v*.029,u*.011,f*.009,v*.026,'302d29')
        lock.lathe(scope+t*f,f,[(-.006,.017,.017,'926039'),(.006,.017,.017,'c79b61')],
                   lock.n(9,6),cap=False)
    glass.rod(scope+.241*f,scope+.242*f,.020,'24423e',glass.n(10,6))

    glass.rod(scope-f*.002,scope,.018,'1d2626',glass.n(10,6))
    if not ctx.low:
        lock.rod(scope+f*.113,scope+v*.023+f*.113,.011,'1d1b18',9)
        lock.rod(scope+f*.113,scope+u*.023+f*.113,.009,'3d3932',9)
    emit(lock)
    emit(glass)
    ctx.aim('tip_R',bore)
    ctx.notes['rifle']['muzzle']=list(bore)
    pouch = Part(ctx,'Ranger.Hunting pouches',PELVIS,.04,.68)
    for s in (-1,1):
        for k in (0,1):
            a = s*(1.77+.52*k)
            normal = V((sin(a),-cos(a),0))
            p = pat.at(.987,a,.071)
            pocket(pouch,p,normal,.042,.027,.069,'7b4426','b46f3d')
    emit(pouch,surface='hide')
    expedition_pack(ctx,False)


def expedition_pack(ctx,blue):
    """Fill the side gussets and compress the blanket under two leather ties."""
    sack = army.piece(ctx,'Kit.Haversack')
    for vert in sack.data.vertices:
        q = vert.co
        fullness = max(0.,1.-((q.z-1.222)/.190)**2)
        q.x *= 1.02+.075*fullness
        q.y += .019*fullness*smooth(q.y,.11,.23)
    sack.data.update()
    pack = army.piece(ctx,'Canvas blanket and compression straps')
    verts = pack.data.vertices
    coords = attr(verts,'co',3)
    middle = V((coords.max(axis=0)+coords.min(axis=0))*.5)
    data = pack.data.color_attributes['Pigment'].data
    colors = attr(data,'color',4)
    for i,vertex in enumerate(verts):
        diff = vertex.co-middle
        vertex.co = middle+V((diff.x*1.25,diff.y*1.31,diff.z*1.31+.013))
        dye = colors[i,:3]
        if dye[0] < 1.8*dye[1]:
            wool = '425d88' if blue else 'ab7543'
            colors[i,:3] = rgb(wool)*np.clip(dye.mean()/rgb('82734f').mean(),.42,1.46)
    data.foreach_set('color',colors.ravel())
    pack.data.update()


def high_boot(ctx,leg):
    """Extend the infantry boot with leather quarters, eyelets and instep lacing."""
    modern = ctx.key=='specops'
    low = ctx.low
    col = '59412c' if modern else '4c352a'
    up = '735a3a' if modern else '795341'
    boot = Part(ctx,'Leg.Marching boot.'+leg.side,leg.shin,rough=.63)
    seam = Part(ctx,'Leg.Laces and side seams.'+leg.side,leg.shin,rough=.59)
    bottom = army.BASE
    top = .255 if modern else army.LIP
    rows = [(0.,.011,.65),(.075,.016,.86),(.13,.013,.93),(.25,.016,.85),
            (.31,.013,.76),(.50,.013,.91),(.76,.010,.98),(.88,.009,.86),
            (.91,.014,1.13),(.953,.016,1.06),(1.,.013,.84),(1.,-.008,.48)]
    if low:
        rows = [rows[i] for i in (0,1,4,6,9,10,11)]
    n = boot.n(16,9)
    yaw = atan2(leg.front.x,-leg.front.y)
    def side(t,width):
        return leg.at(bottom+t*(top-bottom),yaw+width,.014+.003*sin(5*t))
    ring,tones = [],[]
    for t,d,shade in rows:
        ring.append([leg.at(bottom+t*(top-bottom),yaw+a,d+.002*cos(a*3+6*t)) for a in angles(n)])
        tones.append([tint(col,shade+.10*cos(2*a)) for a in angles(n)])
    boot.grid(ring,tones,True)
    for h in (-1,1):
        seam.grid([[side(t,h*a) for a in (.33,.55)] for t in (0.,.34,.66,.90)],
                  up,flip=h<0)
    m = seam.n(6 if modern else 9,3)
    for j in range(m):
        a = j/m*.88
        for h in (-1,1):
            if h<0 and low:
                continue
            p = side(a,.40*h)+leg.front*.003
            q = side(a+.71/m,-.40*h)+leg.front*.003
            seam.rod(p,q,.0027,'bc9868' if modern else 'a77950',seam.n(4,3),False)
    emit(boot,'boots',keep=True)
    emit(seam,'boots')


def historic_rifle(ctx):
    """Full-length walnut stock with a percussion lock, rod and pinned bands."""
    stock = Part(ctx,'Rifle.Walnut long stock','socket_R',rough=.53)
    lock = Part(ctx,'Rifle.Percussion lock','socket_R',.79,.37)
    sling = Part(ctx,'Rifle.Sling','socket_R',.01,.67)
    p,q = ctx.p('socket_R'),ctx.p('socket_L')
    f = (q-p).normalized()
    across = Z.cross(f).normalized()
    up = f.cross(across)
    def at(s,a=0.,h=0.):
        return p+s*f+a*across+h*up
    sections = [(-.275,-.076,.025,.023),(-.25,-.07,.033,.023),(-.143,-.052,.026,.020),
                (-.112,-.043,.013,.019),(-.034,-.017,.015,.016),(.036,-.021,.017,.017),
                (.101,-.019,.015,.019),(.247,-.016,.013,.018),(.656,-.012,.009,.016),
                (.738,-.011,.009,.015)]
    loops=[]
    for s,b,t,w in sections:
        arc = [(-.63,b),(.63,b),(1,b+.005),(1,t-.005),(.7,t),(-.7,t),(-1,t-.005),(-1,b+.005)]
        if ctx.low:
            arc=[arc[i] for i in (0,2,4,6)]
        loops.append([at(s,u*w,z) for u,z in arc])
    grain = ['45251c','5b301f','985332','ad6840','73331e','a55831','713720','4c2517']
    stock.grid(loops,[grain[::2] if ctx.low else grain]*len(loops),True,True)
    lock.box(at(-.276,0,-.025),f*.005,across*.023,up*.051,'9e7035')
    lock.lathe(at(.045,0,.017),f,[(0,.014,.013,'635e58'),(.24,.012,.012,'464449'),
                (.741,.010,.010,'252525'),(.778,.011,.011,'675f55'),
                (.782,.0105,.0105,'a59b8b'),(.782,.005,.005,'161614')],lock.n(10,6))
    lock.box(at(.775,0,.03),f*.007,across*.003,up*.006,'554937')
    lock.rod(at(.207,0,-.015),at(.752,0,-.014),.0035,'5b5546',lock.n(7,4))
    for s in [.158,.289,.511,.712]:
        lock.lathe(at(s,0,.006),f,[(-.008,.021,.026,'36302a'),(0,.021,.026,'a1957d'),
                   (.008,.021,.026,'554e46')],lock.n(9,5),across,cap=False)
    lock.box(at(.069,-.020,.003),f*.057,across*.003,up*.014,'a1824d')
    lock.rod(at(.049,-.022,.009),at(.037,-.024,.041),.007,'604431',lock.n(7,4))
    lock.rod(at(.037,-.024,.041),at(.071,-.021,.034),.005,'81715a',lock.n(7,4))
    lock.ribbon([at(x,0,z) for x,z in [(.021,-.013),(.028,-.045),(.061,-.052),(.091,-.042),(.094,-.016)]],
                across*.006,.003,'ab7a39','724625')
    if not ctx.low:
        for s in [.033,.088]:
            lock.rod(at(s,-.02,.006),at(s,-.026,.006),.005,GILT,6)
        lock.rod(at(.059,0,-.019),at(.049,0,-.042),.004,'4a443a',6)
        lock.rod(at(.702,0,-.016),at(.753,0,-.015),.005,'beb08f',7)
    count = sling.n(15,7)
    path=[]
    for i in range(count):
        t=i/(count-1)
        path.append(at(-.176+.845*t,-.017*sin(t*pi),-.053+.041*t-.183*4*t*(1-t)))
    sling.ribbon(path,across*.013,.0025,'89502d','64351f')
    emit(stock)
    emit(lock)
    emit(sling,surface='hide')
    muzzle = at(.827,0,.017)
    ctx.aim('tip_R',muzzle)
    ctx.notes['rifle'] = dict(space='Blender bind, metres',butt=list(at(-.281,0,-.026)),
                               support=list(q),muzzle=list(muzzle),boreAxis=list(f),up=list(up))


def rifleman(ctx,pat):
    cloth_cap(ctx,True)
    historic_rifle(ctx)
    army.remove(ctx,{'Standing collar, lapels and placket','Turned lapel facings',
                     'Box pleat breast pocket.-1','Box pleat breast pocket.1'})
    harness(ctx,'875533')
    # Carry the blue jacket straight below the leather belt. Shift only its
    # cloth hem, leaving the tailored chest and shoulder sections intact.
    coat = army.piece(ctx,'Jacket yoke and split hem')
    for v in coat.data.vertices:
        p = v.co
        if p.z<1.014:
            k = smooth(1.014-p.z,0.,.112)
            p.z -= .034*k
            p.x *= 1.+.019*k
            p.y *= 1.+.083*k
    coat.data.update()
    hits = [army.surface(ob) for ob in (coat,army.piece(ctx,'Field jacket'))]
    def breast(x,z,depth):
        ray = V((x,-.34,z))
        near = [tree.ray_cast(ray,Y,.29)[0] for tree in hits]
        y = min([-.179+.056*smooth(z,1.35,1.477)]+[q.y for q in near if q])
        return V((x,y-depth,z))
    piping = Patch(ctx)
    n = 24 if not ctx.low else 12
    # Raised collar with gilt piping, doubled throat tabs and domed buttons.
    def collar(u,t):
        a=t*tau
        return V(((.105-u*.016)*sin(a),-.024-(.108-.008*u)*cos(a),
                  1.433+.067*u-.034*max(0.,cos(a))**4))
    piping.grid(3,n,collar,lambda u,t:rgb('314969')*(.80+.14*sin(t*19)),BACK,True)
    piping.grid(1,n,lambda u,t:collar(.93+.07*u,t)+.002*V((sin(t*tau),-cos(t*tau),0)),
                'c19051',BACK,True)
    piping.grid(8,3 if not ctx.low else 1,
                lambda u,t:breast((t-.5)*.054,1.066+.40*u,.007+.004*sin(t*pi)),
                '273a5a',trunk_bind)
    for side in (-1,1):
        def facing(u,t):
            p = breast(.052*t*side,1.335+.116*u,.005)
            p.y += .009*t
            return p
        piping.grid(3,3 if not ctx.low else 1,facing,'2b4064',BACK,False,side<0)
        def stripe(u,t):
            z = .872+.148*u
            a = side*(.02+.086*t+.063*(1-u))
            q = pat.at(z,a,.024)
            q.y -= .007
            return q
        piping.grid(3,2,stripe,'293650',PELVIS,False,side<0)
        piping.grid(1,1,lambda u,t:breast(side*(.006+.003*t),1.402+.059*u,.018),
                    GILT,BACK,False,side<0)
    for z in [1.095,1.146,1.195,1.244,1.294,1.345,1.397,1.448]:
        root = breast(0.,z,.016)
        piping.badge(root,.010,GILT,trunk_bind,n=8 if not ctx.low else 4)
        if not ctx.low:
            piping.badge(root-Y*.002,.006,'efc370',trunk_bind,n=6)
    piping.flush('Union blue standing collar and brass buttons','tailoring',rough=.59)
    # Make the buff braces follow the raised shoulder facing, not the hidden
    # skin under the cloth. The offset stays continuous through the turn.
    shoulder = [army.surface(o) for o in ctx.items if o.get('r5_group') in ('shirt','seams','trim')]
    def fit_belt(ob,pad):
        for v in ob.data.vertices:
            p=v.co
            if p.z<1.313:
                continue
            if p.y<-.066:
                taps=[tree.ray_cast(V((p.x,-.32,p.z)),Y,.28)[0] for tree in shoulder]
                p.y=min([p.y]+[q.y-pad for q in taps if q])
            elif p.z>1.417:
                taps=[tree.ray_cast(V((p.x,p.y,1.615)),-Z,.279)[0] for tree in shoulder]
                p.z=max([p.z]+[q.z+pad for q in taps if q])
            # Keep the middle of each span over the crest of the deltoid.
            p.z += .012*smooth(p.z,1.39,1.463)
            p.y -= .015*smooth(p.z,1.325,1.395)*(1-smooth(p.y,-.112,-.044))
        ob.data.update()
    fit_belt(army.piece(ctx,'Leather pack harness'),.010)
    # Cross-straps are layered at the centre instead of sharing a single plane.
    for side in (-1,1):
        path = [(side*x,depth,z) for x,depth,z in
                ((.151,-.152,1.067),(.119,-.183,1.121),(.089,-.199,1.179),
                 (.050,-.212,1.233),(.0,-.217,1.283),(-.052,-.198,1.331),
                 (-.098,-.167,1.393),(-.119,-.128,1.437),
                 (-.129,-.059,1.464),(-.130,.033,1.472),(-.125,.113,1.428))]
        delta = -.011 if side==1 else .0
        points = [(x,y+delta*exp(-((z-1.288)/.156)**2),z) for x,y,z in path]
        straps = Part(ctx,'Buff leather crossbelt.'+str(side),BACK,rough=.61)
        route(straps,points[::2] if ctx.low else points,X,.025,'c2915e',False)
        fit_belt(emit(straps,surface='hide'),.007)
    box = Part(ctx,'Leather cartridge boxes',PELVIS,rough=.69)
    for s in (-1,1):
        for a in (.52,1.10,1.89):
            n = V((s*sin(a),-cos(a),0))
            anchor = pat.at(1.049,a*s,.052)
            pocket(box,anchor,n,.039,.024,.049,'653b26','875634')
    emit(box,surface='hide')
    # Distinct blue cuffs and a darker boot hide than the khaki uniforms.
    for ob in ctx.items:
        if ob.name.startswith('Service boot.'):
            pigment(ob,'503326','62432c')
    expedition_pack(ctx,True)


def assault_rifle(ctx):
    """Compact shoulder stock, split receiver, charging handle, magazine and optic."""
    p,q = ctx.p('socket_R'),ctx.p('socket_L')
    f = (q-p).normalized()
    u = Z.cross(f).normalized()
    v = f.cross(u)
    def at(s,w=0.,h=0.):
        return p+f*s+u*w+v*h
    metal = Part(ctx,'Rifle.Action.Modular carbine','socket_R',.68,.41)
    polymer = Part(ctx,'Rifle.Action.Stock and fore end','socket_R',.21,.59)
    glass = Part(ctx,'Rifle.Action.Red dot sight','socket_R',.45,.22)
    # The hand encloses a narrow neck on the registered grip axis.
    metal.rod(at(-.145,0,.021),at(.053,0,.021),.012,'28282a',metal.n(9,5))
    polymer.box(at(-.205,0,-.019),f*.011,u*.024,v*.056,'251f1b')
    polymer.box(at(-.159,0,.021),f*.056,u*.020,v*.018,'3a3730')
    polymer.rod(at(-.199,0,-.055),at(-.104,0,.010),.013,'292824')
    polymer.rod(at(.025,0,-.004),at(-.003,0,-.083),.017,'2d2b27')
    metal.box(at(.121,0,.014),f*.115,u*.022,v*.028,'393a39')
    metal.box(at(.115,0,.045),f*.122,u*.019,v*.007,'191a1a')
    metal.box(at(.147,-.023,.024),f*.035,u*.003,v*.009,'655d50')
    if not ctx.low:
        for s in (-1,1):
            for d in [.083,.198]:
                metal.rod(at(d,.022*s,.001),at(d,.026*s,.001),.0045,'8c7b5f',6)
        metal.ribbon([at(.026,0,-.012),at(.043,0,-.040),at(.105,0,-.033),at(.118,0,-.011)],
                     u*.008,.003,'323332','1d1b19')
        metal.rod(at(.074,0,-.011),at(.061,0,-.027),.003,'6f716b',5)
    outline = [(-1,-.72),(-.80,-1),(.75,-1),(1,-.72),(1,.75),(.83,1),(-.78,1),(-1,.75)]
    if ctx.low:
        outline=[(-1,-1),(1,-1),(1,1),(-1,1)]
    magazine=[(-.014,.139),(-.077,.150),(-.114,.167),(-.136,.180),(-.147,.184)]
    # Width along the bore, narrow side across it. The forward curve clears
    # the fingers of the support hand.
    polymer.grid([[at(s+a*.039,b*.015,z) for a,b in outline] for z,s in magazine],
                 ['27251e','48433a','575046','48453e','171513'],True,True,flip=True)
    if not ctx.low:
        for s in (-1,1):
            for t in [-.020,0.,.020]:
                path=[at(d+t,.016*s,z) for z,d in magazine[:-1]]
                polymer.strip(path,f*.003,'24221f',u*s)
    muzzle = max(.555,(q-p).length+.201)
    metal.lathe(at(.215,0,.016),f,[(0,.011,.011,'444648'),(muzzle-.280,.011,.011,'222323'),
                    (muzzle-.276,.015,.015,'4d4e4c'),(muzzle-.215,.015,.015,'242424'),
                    (muzzle-.215,.009,.009,'151311')],metal.n(10,6))
    polymer.lathe(at(.207,0,.006),f,[(0,.022,.028,'3d392e'),(.022,.023,.032,'25251e'),
                      (.215,.021,.024,'373831'),(.230,.019,.021,'252522')],polymer.n(8,6),u)
    for s in (-1,1):
        for j in range(metal.n(9,4)):
            d=.238+j*.021
            metal.box(at(d,.022*s,.018),f*.006,u*.001,v*.005,'12110e')
    if not ctx.low:
        for j in range(12):
            d=.125+j*.025
            metal.box(at(d,0,.054-.015*(d>.233)),f*.005,u*.016,v*.004,'484a48')
        for j in range(3):
            metal.box(at(muzzle-.016-j*.012,-.014,.016),f*.003,u*.001,v*.008,'15120f')
    metal.box(at(.078,0,.060),f*.030,u*.020,v*.011,'302e2a')
    metal.rod(at(.056,0,.083),at(.115,0,.083),.022,'403a30',metal.n(10,6))
    glass.rod(at(.115,0,.083),at(.116,0,.083),.017,'76403a',glass.n(10,6))
    metal.box(at(.411,0,.052),f*.008,u*.006,v*.023,'23211c')
    sling = Part(ctx,'Rifle.Sling','socket_R',rough=.76)
    sling.ribbon([at(-.157,0,-.018),at(-.086,-.048,-.131),at(.075,-.052,-.178),
                     at(.298,-.058,-.134),at(.403,-.060,-.092),at(.479,-.014,.006)],u*.013,.002,'423a2b','282821')
    tip = at(muzzle,0,.016)
    ctx.aim('tip_R',tip)
    ctx.notes['rifle'] = dict(space='Blender bind, metres',butt=list(at(-.216,0,-.015)),
                               support=list(q),muzzle=list(tip),boreAxis=list(f),up=list(v))
    emit(metal,'metal')
    emit(polymer)
    emit(sling,surface='hide')
    emit(glass)


def fasthelmet(ctx):
    """A high-cut shell, side rails, ear protection and a stowed NVG bridge."""
    brow,ear=ctx.dims['eye'],ctx.dims['ear']
    root=V((0,brow.y+.108,brow.z))
    height=ctx.dims['crown']-root.z+.021
    shell=Part(ctx,'FastHelmet.Kevlar',HEAD,.18,.69)
    mount=Part(ctx,'FastHelmet.Rails and communications',HEAD,.34,.53)
    optical=Part(ctx,'FastHelmet.Folding binoculars',HEAD,.68,.34)
    lens=Part(ctx,'FastHelmet.Objectives',HEAD,.12,.21)
    angles_h=angles(shell.n(24,14))
    def helmet(a,t,r=0):
        front=max(0.,cos(a))
        browline=.002+.033*front**4-.060*max(0.,-cos(a))**2+.032*sin(a)**6
        s=cos(1.51*t)**.89
        return root+V(((.124*s+r)*sin(a),-((.163 if ctx.low else .156)*s+r)*cos(a),
                        browline+(height-browline)*sin(1.51*t)))
    shellrows=[(.0,-.009,'322b22'),(.006,.004,'463d2b'),(.046,.004,'715f46'),
               (.064,0,'9c835a'),(.250,.0,'82714d'),(.488,.0,'9d8755'),
               (.690,.0,'71603b'),(.86,.0,'82663d'),(1.,.0,'8b784f')]
    if ctx.low:
        shellrows=[shellrows[i] for i in (0,1,3,5,6,8)]
    shell.grid([[helmet(a,t,pad) for a in angles_h] for t,pad,c in shellrows],
               [[tint(c,1+.12*sin(7*a+3*t)) for a in angles_h] for t,pad,c in shellrows],True)
    shell.cap(list(range(len(shell.verts)-len(angles_h),len(shell.verts))),False)
    for s in (-1,1):
        ear_c = V((s*.110,ear.y,ear.z-.005))
        mount.lathe(ear_c,X*s,[(-.014,.046,.052,'281f18'),(.007,.050,.055,'403526'),
                      (.024,.044,.050,'594a31'),(.029,.035,.040,'85704a')],mount.n(10,6),Y)
        mount.box(ear_c+s*X*.028,Z*.018,X*.003,Y*.027,'5a5139')
        path=[helmet(s*(.65+i*.29),.12,.004) for i in range(6)]
        mount.ribbon(path,Z*.012,.004,'443b2a','5c4f39')
        mount.ribbon([ear_c+X*s*.021,ear_c+X*s*.030+Z*.040,helmet(s*1.59,.23,.004)],
                     Y*.006,.004,'342a1f','4b4030')
        chin = V((0,root.y-.091,ctx.dims['chin']-.005))
        mount.ribbon([ear_c-Y*.032,ear_c-Y*.056-X*s*.020-Z*.052,
                      chin+X*s*.047,chin],Y*.009,.003,'66583c','423728')
        if not ctx.low:
            for i,t in enumerate(path):
                mount.rod(t,t+X*s*.008,.005,'b19662',5)
            for t in (-.25,.25):
                shell.grid([[helmet(s*(1.7+t)+da,level,.004) for da in (-.032,.032)]
                            for level in (.45,.63,.81,.96)],'907b5a')
    plate = root-Y*.156+Z*.079
    mount.box(plate+Y*.011,X*.044,Y*.015,Z*.034,'4d422d')
    mount.box(plate-Y*.011,X*.031,Y*.014,Z*.026,'2d2a23')
    hinge=plate-Y*.041+Z*.007
    optical.rod(hinge-X*.049,hinge+X*.049,.012,'34302b',optical.n(9,6))
    forward=V((0,-1.,.27)).normalized()
    for s in (-1,1):
        o = hinge+X*s*.032
        optical.lathe(o,forward,[(-.046,.022,.022,'29231d'),(-.026,.024,.024,'484037'),
                      (-.019,.018,.018,'2e2e28'),(.014,.022,.022,'1b1d1c'),
                      (.025,.026,.026,'514937'),(.044,.026,.026,'252728'),
                      (.046,.018,.018,'776852')],optical.n(12,7))
        lens.rod(o+forward*.046,o+forward*.047,.017,'255361',lens.n(12,6))
        if not ctx.low:
            lens.rod(o+forward*.047+X*.006+Z*.005,o+forward*.048+X*.006+Z*.005,.004,'91cdca',6)
            optical.rod(o+Z*.016,o+Z*.028,.007,'625a47',6)
    # Crown rails and a fabric patch over the high-cut rear shell.
    crown = Part(ctx,'FastHelmet.Crown webbing',HEAD,rough=.74)
    for a in (.0,pi):
        for side in (-1,1):
            crown.grid([[helmet(a+side*b,z,.004) for b in (.41,.56)] for z in (.18,.43,.70,.94)],
                       '594a31',flip=side<0)
    patch=[1.94+i*.26 for i in range(10)]
    crown.grid([[helmet(a,t,.007) for a in patch] for t in (.19,.31,.46)],
               ['5a4830','66583d','514431'])
    emit(crown)
    # The microphone stalk terminates beside the cheek, away from the mouth.
    start=V((-.138,ear.y-.019,ear.z-.027))
    end=V((-.056,brow.y-.039,brow.z-.068))
    mount.rod(start,end,.0037,'362e26',5)
    mount.rod(end-X*.008,end+X*.010,.008,'302a20',6)
    emit(shell,keep=True)
    emit(mount)
    emit(optical,'metal',keep=True)
    emit(lens,'metal',keep=True)


def plate_carrier(ctx,pat):
    vest = Part(ctx,'Tactical.Plate carrier',BACK,rough=.82)
    molle = Part(ctx,'Tactical.Load bearing webbing',BACK,rough=.80)
    mag = Part(ctx,'Tactical.Rifle magazine pouches',BACK,rough=.76)
    # The upper corners taper into the shoulder straps while the cummerbund
    # tracks the posed chest surface. Distinct rows break the plate silhouette.
    def shell(t,a,pad=.0):
        # A rigid rectangular strike plate over a shaped fabric carrier.
        # Keep the lower corners inside the forward reach of each forearm.
        narrow = smooth(t,.66,.93)
        x = (.149-.038*narrow)*a
        z = 1.110+.289*t-.012*abs(a)**4
        y = -.210-.007*sin(t*pi)+.026*abs(a)**3-.016*smooth(t,.57,.80)
        return V((x,y-pad,z))
    rows = [0.,.06,.34,.52,.62,.81,.93,1.]
    if ctx.low:
        rows=[0.,.49,.69,1.]
    n = vest.n(15,8)
    span=[-1.+2*i/(n-1) for i in range(n)]
    vest.grid([[shell(t,a) for a in span] for t in rows],
              [tint('605538',1.+.15*sin(t*5)) for t in rows])
    for side in (-1,1):
        vest.grid([[shell(t,side)+Y*d for d in (0.,.059)] for t in rows],
                  ['685535']*len(rows),flip=side<0)
    vest.grid([[shell(1.,a)+Y*d for a in span] for d in (0.,.066)],'4b402c')
    for t in ([.08,.18,.30,.46,.61,.72,.83] if not ctx.low else [.35,.62,.79]):
        molle.grid([[shell(t+b,a,.008) for a in span] for b in (0,.045)],
                   ['4b3f2a','8d7850'])
    for s in (-1,1):
        path = [(s*x,y,z) for x,y,z in ((.122,-.216,1.265),(.114,-.229,1.324),
                (.094,-.226,1.391),(.121,-.154,1.443),(.132,-.065,1.479),
                (.130,.032,1.483),(.123,.111,1.443),(.140,.142,1.335))]
        route(molle,path,X,.028,'51432b')
        vest.box(V((s*.099,-.230,1.374)),X*.027,Y*.011,Z*.019,'392f22')
        if not ctx.low:
            for j in (-1,1):
                vest.box(V((s*.099,-.242,1.374+j*.006)),X*.024,Y*.002,Z*.003,'978359')
        # Side armour returns and a compact radio holster on the support side.
        vest.grid([[pat.at(z,s*a,.031) for a in (1.03,1.43,1.80,2.13,2.52)]
                   for z in [1.176,1.209,1.249]],'5d5238',flip=s<0)
    # Flat hook-and-loop name strip and a subdued identification patch.
    vest.box(V((0,-.238,1.354)),X*.061,Y*.004,Z*.021,'6c6447')
    if not ctx.low:
        vest.box(V((0,-.243,1.355)),X*.053,Y*.002,Z*.012,'473d29')
        for i in range(7):
            vest.box(V((-.036+i*.012,-.246,1.354)),X*.003,Y*.001,Z*.006,'8e815c')
    for a in (-.54,-.18,.18,.54):
        normal=V((sin(a),-cos(a),0.))
        at = V((a*.204,-.231+.049*abs(a)**2,1.174))
        pocket(mag,at,normal,.034,.028,.073,'605335','806a44')
        mag.box(at+Z*.078,Z*.009,normal*.022,normal.cross(Z)*.028,'352e24')
    receiver=V((-.161,.158,1.296))

    mag.box(receiver,X*.028,Y*.029,Z*.074,'493f2b')
    mag.rod(receiver+Z*.067,receiver+Z*.11,.012,'292820',5)
    mag.rod(receiver+Z*.10,receiver+Z*.241+X*.008,.005,'282723',5)
    # The back panel carries webbing rather than the historical bedroll.
    pack=army.piece(ctx,'Kit.Haversack')
    pts=attr(pack.data.vertices,'co',3)
    rear=pts[:,1].max()
    for i in range(4):
        p = V((0.,rear-.026+.009*i,1.138+.059*i))
        molle.box(p,X*.118,Y*.010,Z*.012,'645737' if i%2 else '705d3c')
    emit(vest)
    emit(molle,surface='hide')
    emit(mag,surface='hide')


def gloves(ctx):
    glove = army.piece(ctx,'Exposed extremities')
    data = glove.data.color_attributes['Pigment'].data
    for side,h in SIDES:
        joint='DEF-hand.'+side
        w = ctx.p(joint)
        fore = (w-ctx.p('DEF-forearm.'+side)).normalized()
        reaches = [ctx.p('DEF-f_middle.01.'+side),
                   ctx.p('DEF-f_index.01.'+side)]
        for v in glove.data.vertices:
            if v.co.x*h<0 or (v.co-w).dot(fore)<-.053:
                continue
            d=min((v.co-p).length for p in reaches)
            data[v.index].color = (*tuple(rgb('4a3b29')*(.75+.4*exp(-d*24))),1.)
        pad=Part(ctx,'Gloves.Wrist tab.'+side,joint,rough=.66)
        pad.lathe(w,fore,[(-.059,.044,.044,'352a1c'),(-.051,.045,.045,'5b4a35'),
                          (-.033,.048,.047,'423423'),(-.026,.044,.044,'604b32')],
                  pad.n(12,7),cap=False)
        emit(pad,'trim',surface='glove')
    glove.data.update()


def lower_combat_trousers(ctx,legs):
    """Blouse the same twill pattern above the lower quarter of a modern boot."""
    trouser=army.piece(ctx,'Twill trousers with knee gathers')
    for v in trouser.data.vertices:
        q=v.co.copy()
        z=q.z
        if z>=.526:
            continue
        leg=legs[q.x>0]
        o=leg.origin(z)[2]
        angle=atan2(q.x-o[0],o[1]-q.y)
        old=leg.at(z,angle)
        distance=(q-old).dot(V((sin(angle),-cos(angle),0)))
        z1=z-(army.LIP-.255)*(1-smooth(z,.367,.526))
        v.co=leg.at(z1,angle,distance+.003*smooth(z1,.260,.285))
    trouser.data.update()
    trouser['r51_keep']=True
    surface = army.surface(trouser)
    for leg in legs:
        pad=Part(ctx,'Knee.Protection.'+leg.side,leg.shin,rough=.62)
        web=Part(ctx,'Knee.Straps.'+leg.side,leg.shin,rough=.73)
        knee=ctx.p(leg.shin)
        anchor=knee.copy()
        anchor.y-=.106
        n=pad.n(12,7)
        rings,shades=[],[]
        profile=[(1.,.0,'392e1e'),(.98,.011,'8b754e'),(.81,.017,'4e412f'),
                 (.73,.023,'91774d'),(.49,.034,'a1875c'),(.22,.036,'8e7244')]
        if ctx.low:
            profile=[profile[k] for k in (0,1,3,5)]
        for radius,raise_z,c in profile:
            row=[]
            for t in angles(n):
                dx,dz=sin(t),cos(t)
                x=knee.x+np.sign(dx)*abs(dx)**.69*.064*radius
                z=knee.z+np.sign(dz)*abs(dz)**.74*.076*radius
                hit=surface.ray_cast(V((x,-.34,z)),Y,.35)[0]
                y=hit.y if hit else anchor.y
                row.append(V((x,min(y-.010,anchor.y+.023)-raise_z,z)))
            rings.append(row)
            shades.append(c)
        pad.grid(rings,shades,True,flip=True)
        if not ctx.low:
            for j in (1,5,7,11):
                o = rings[1][j]
                pad.rod(o,o-Y*.005,.004,'4b402f',5)
        pad.cap(list(range(len(pad.verts)-n,len(pad.verts))),True)
        for dz in (-.046,.047):
            z0=knee.z+dz
            def strap_at(z,a):
                center = leg.origin(z)[2]
                start = V((center[0],center[1],z))
                ray = V((sin(a),-cos(a),0))
                hit = surface.ray_cast(start+ray*.134,-ray,.134)[0]
                return hit+ray*(.008 if not ctx.low else .013) if hit else leg.at(z,a,.042)
            web.grid([[strap_at(z0+k,a) for a in angles(web.n(17,13))]
                      for k in (-.011,.011)],['463b26','75603b'],True)
        emit(pad,'trim',keep=True)
        emit(web,'trim',keep=True)
        if leg.sign<0:
            pouch = Part(ctx,'Leg.Utility holster','DEF-thigh.R',rough=.71)
            axis = V((-.96,-.28,0))
            pocket(pouch,V((-.234,-.052,.749)),axis,.067,.027,.078,'403524','625038')
            for z0 in (.703,.787):
                def harness_pt(z,a):
                    point=V((-.116,-.025,z))
                    ray=V((sin(a),-cos(a),0))
                    hit=surface.ray_cast(point+ray*.154,-ray,.154)[0]
                    return (hit+ray*.005) if hit else point+ray*.112
                pouch.grid([[harness_pt(z0+dz,a) for a in angles(pouch.n(15,8))]
                            for dz in (-.012,.012)],['382c22','56462f'],True)
            emit(pouch,surface='hide')


def specops(ctx,pat,legs):
    army.remove(ctx,{'Box pleat breast pocket.-1','Box pleat breast pocket.1',
                     'Standing collar, lapels and placket','Turned lapel facings',
                     'Cargo bellows pockets'})
    fasthelmet(ctx)
    # A flattened throat guard tucked under the shoulder straps.
    collar = Part(ctx,'Collar.Inner combat shirt',BACK,rough=.85)
    arc = angles(collar.n(20,10))
    rings = []
    for z,d,w,r in [(1.404,.155,.136,.062),(1.435,.145,.112,.044),
                    (1.463,.124,.099,.024),(1.486,.101,.086,.016)]:
        rings.append([V((w*sin(a),-.030-d*cos(a),z-r*max(0.,cos(a))**3)) for a in arc])
    collar.grid(rings,['2b2923','4e4637','36332a','544a34'],True)
    emit(collar,'tailoring')
    gloves(ctx)
    lower_combat_trousers(ctx,legs)
    plate_carrier(ctx,pat)
    assault_rifle(ctx)


def textile(key,x,y,z,rough,metal,color,height,kind=None):
    """Cut a continuous, broken-edge woodland pattern in bind-space metres."""
    if key!='specops':
        return
    mask = (rough>.57)&(metal<.20)&(z>.27)
    if kind is not None:
        mask &= kind==0
    x,y,z = x[mask],y[mask],z[mask]
    # Low-frequency islands, smaller breakup, and a subdued sand edge.
    w = x+.59*y+.009*np.sin(38*z+32*y)
    broad = np.sin(58*w-39*z)+.74*np.sin(61*y+31*x+73*z)
    detail = .66*np.cos(149*w+116*z)+.45*np.sin(276*z+155*y+82*w)
    broken = broad+detail+.18*np.sin(345*x+398*z)
    dyes = np.array([[.45,.42,.36],[.73,.77,.50],[1.07,1.,.86],[1.44,1.40,1.30]])
    index = np.searchsorted([-.99,-.11,.87],broken)
    color[mask] *= dyes[index]
    height[mask] += .013*detail


def build(ctx):
    """Create one authorized Batch 1 service uniform on its posed Rigify form."""
    if ctx.key not in COLOURS:
        raise ValueError(f'No service pattern for {ctx.key!r}')
    pat,legs = outfit(ctx)
    if ctx.key=='fieldmedic':
        first_aid(ctx)
    elif ctx.key=='ranger':
        ranger(ctx,pat)
    elif ctx.key=='rifleman':
        rifleman(ctx,pat)
    elif ctx.key=='specops':
        specops(ctx,pat,legs)
