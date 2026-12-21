"""Riverlands: broken scarps, crystal pockets and a natural petroleum seep."""
from math import cos, pi, sin, tau

from atelier import tint


# Soil, shadowed matrix, weathered face, fresh fracture, lode, glint.
PIGMENTS = {
    'stone':    ('99805b', '78695d', 'ccbca7', 'ffedce', 'a9977f', 'fff5db'),
    'copper':   ('995d3c', '602f29', 'c26438', 'f29855', '228d79', '79edbd'),
    'iron':     ('804832', '512931', 'a1432b', 'ee743d', '35313e', '96919a'),
    'gold':     ('89704a', '49403c', '857766', 'c7ac81', 'ffae16', 'fff486'),
    'gems':     ('9d805b', '675563', 'af9880', 'eed8b3', '8f51bf', 'e6abfe'),
    'uranium':  ('756444', '323136', '585a53', '918978', 'aec62f', 'efff65'),
    'niter':    ('b39469', '80604b', 'b79670', 'efcf99', 'efe1c6', 'fffbea'),
    'coal':     ('655344', '16151e', '32313d', '717080', '201f29', 'a9b2bc'),
    'aluminum': ('b15d35', '7f342b', 'cb5933', 'ff995e', 'bbbaba', 'fff1d8'),
    'oil':      ('71614c', '14131d', '36313a', '77727a', '22202a', 'b4a98e'),
}

# x, y, half-length, half-depth, summit, strike (radians), dip (rise along strike).
# Keep the fault lines and the hollows between groups visible from the south.
SCARPS = {
    'stone': [(-2, 4, 5, 4, 11, -.54, -.13), (4, 1, 5.6, 3.4, 8.8, -.78, -.16),
              (-7, -.6, 4, 3.2, 7.4, .72, .11), (-2, -5, 5.6, 3, 5.6, -.52, -.11),
              (8, -3, 2.7, 2, 4.3, -.8, -.13), (5, 5, 3, 2, 5, -.6, -.1)],
    'copper': [(-4, 2, 6.1, 4.3, 11.2, .33, .16), (3, 4, 4.7, 3.6, 8.4, .3, .19),
               (6, -.6, 5.3, 3.6, 6.8, .72, .14), (-7, -3, 3.8, 2.7, 5.4, .3, .17),
               (1, -4.8, 4.8, 3, 4.2, .45, .22)],
    'iron': [(2.2, 3, 6.9, 4.7, 11.6, -.71, -.14), (-5.4, -.3, 4.8, 4, 7.8, -.6, -.18),
             (6, -4, 4.4, 2.7, 4.5, -.66, -.14), (-2.8, -5.7, 3.3, 2.4, 3.3, 0, .09),
             (9, 2.6, 2.6, 2, 4, -.5, -.19)],
    'gold': [(-3, 4, 4.2, 3.8, 11.6, -.38, -.12), (3.4, 1.6, 6.5, 4.4, 9.5, -.62, -.19),
             (-6, -2.5, 4.7, 3.8, 7.9, -.51, .12), (-2.8, -5, 3.2, 2.7, 5.1, -.48, -.11),
             (8.5, 2.8, 3, 2.2, 4.5, -.5, -.14)],
    'gems': [(-1.8, 5, 5.4, 3.1, 9.1, -.55, .17), (-7.4, .6, 4.8, 3.5, 8.3, -.85, -.2),
             (6.6, 2.2, 5.4, 3.8, 5.6, -.54, -.19), (-2.4, -.2, 4.4, 3.4, 4.7, .27, .12),
             (.3, -5.4, 3.2, 2.7, 4.2, .5, .11)],
    'uranium': [(0, 2, 7.7, 5.3, 11.9, -.33, -.14), (-7, -3.5, 4.5, 3.4, 5.7, -.28, -.09),
                (5, -4.2, 4.2, 3, 5, -.79, -.16), (8, 2, 3.3, 3.2, 6.4, -.18, -.19),
                (-7, 4.3, 3, 2, 5, -.3, -.1)],
    'niter': [(-4.2, 1.2, 7.1, 4.1, 6.2, .48, .17), (2, 4.6, 6.3, 3, 8.9, .36, .15),
              (5.3, -2.1, 6, 3.8, 4.1, .52, .14), (-7, -3.7, 3.6, 2, 3.1, .59, .13)],
    'coal': [(-4.6, 3.2, 6.4, 4, 11.3, -.25, .19), (2.6, 2, 7.9, 4.6, 9.3, .33, .21),
             (5.8, -.9, 6.5, 3, 7, .46, .26), (-5.5, -3.3, 5, 3.1, 5.7, .48, .26),
             (1.4, -5.8, 5, 2.5, 3.6, .32, .24)],
    'aluminum': [(-3.7, 2.5, 7.6, 4.5, 10.9, .5, .23), (5.8, .5, 6.4, 3.9, 7.9, .61, .25),
                 (-6, -4, 5, 3.1, 5.4, -.33, -.21), (3.3, -5, 3.8, 2.1, 3.3, .46, .22)],
    'oil': [(1.8, 5.7, 3.6, 3, 9.3, -.63, -.12), (6.9, 1.8, 5.3, 3.4, 6.4, -.81, -.23),
            (-7.6, -3, 3.8, 2.9, 4.1, .3, .1), (1.2, -7, 4.3, 2.6, 3.5, -.25, -.11),
            (-6.7, 3.9, 2.6, 2.3, 3, -.45, -.2)],
}


def crag(k, key, x, y, w, d, h, strike, dip):
    """Cut bedding and a wandering ore fissure into the same skin as the host."""
    _, shade, body, edge, ore, flash = PIGMENTS[key]
    rng = k.rng
    n = 14 if w >= 5 else 10
    veined = key in ('copper', 'gold', 'uranium', 'iron')
    # Radius, elevation. Recessed breaks undercut the sunlit lips of each bed.
    beds = [(.94, 0), (1, .18), (.92, .43), (.77, .51),
            (.87, .61), (.68, .82), (.4, .95)]
    if key == 'coal':
        beds = [(.94, 0), (1, .19), (.81, .27), (.97, .34), (.9, .51),
                (.73, .56), (.89, .62), (.84, .76), (.63, .8), (.72, .88), (.42, .97)]
    elif key in ('stone', 'gems', 'oil'):
        beds = [(.89, 0), (1, .22), (.91, .52), (.78, .71), (.65, .83), (.33, .96)]

    lean = rng.uniform(-.34, .34)
    # A split sector adds two pinching margins and a raised, fractured centre.
    splits = {0, n-3 if strike > 0 else 3} if veined else set()
    start = -pi/2 + rng.uniform(-.3, .03)
    angles = [start + (i + rng.uniform(-.19, .19))*tau/n for i in range(n)]
    radii = [rng.uniform(.8, 1.16) for _ in angles]
    fault = [rng.uniform(-.09, .09) for _ in angles]
    rows = []
    with k.local(x, y, angle=strike):
        for j, (radius, t) in enumerate(beds):
            row = []
            drift = rng.uniform(-.18, .18) + (t-.5)*lean
            for i, a in enumerate(angles):
                span = angles[(i+1) % n] - a + (tau if i == n-1 else 0)
                width = rng.uniform(.08, .42) if i == 0 else rng.uniform(.035, .24)
                mid = rng.uniform(.4, .6)
                width = min(width, mid-.04, .96-mid)
                cuts = (0, mid-width, mid, mid+width) if i in splits else (0,)
                r = radius*radii[i]*rng.uniform(.9, 1.09)
                for m, u in enumerate(cuts):
                    theta = a + span*u + drift
                    relief = (0, -.06, .06, -.035)[m]
                    length = r*(1+relief)
                    sx, sy = cos(theta)*length, sin(theta)*length
                    jitter = .012 if key == 'coal' else .039
                    offset = dip*cos(a + span*u) + fault[i] + rng.uniform(-jitter, jitter)
                    offset *= min(1, 3.2*(1-t))
                    z = h*(t + offset*min(1, t*3)) if j else -1.6
                    p = (w*(sx+lean*t), d*(sy+.16*t), z)
                    row.append((p, i, m))
            rows.append(row)

        for j, (lower, upper) in enumerate(zip(rows, rows[1:])):
            for a, (p, i, m) in enumerate(lower):
                b = (a+1) % len(lower)
                fresh = j == len(beds)-2
                c = shade if j == 0 else body
                if fresh or rng.random() < .14:
                    c = edge
                if key == 'coal':
                    c = (shade, body, shade, body, edge, shade, body, edge, shade, body)[j]
                    if j in (4, 7) and rng.random() < .24:
                        c = flash
                elif key in ('aluminum', 'niter') and j == 3:
                    c = rng.choice((ore, ore, flash, edge))
                elif m in (1, 2) and rng.random() < .92:
                    c = flash if m == 1 and rng.random() < .55 else ore
                elif veined and (m == 3 or rng.random() < .09):
                    c = ore if rng.random() < .43 else shade
                elif j == 2 and not fresh:
                    c = shade if rng.random() < .65 else body
                # Vary both pigment and texture phase across independent cleavage planes.
                value = rng.uniform(.84, 1.16)
                u = i/n + j*.13
                du = .04 if m else .17
                k.faces.append(tuple(k.point(pos, tint(c, value*light), s, v, 'rock')
                                     for pos, light, s, v in (
                                         (p, .76, u, .05), (lower[b][0], .88, u+du, 0),
                                         (upper[b][0], 1.14, u+du, .96), (upper[a][0], 1, u, .82))))

        peak = (lean*w, .18*d, h)
        for a, (p, i, m) in enumerate(rows[-1]):
            c = ore if m in (1, 2) else rng.choice((body, edge, edge))
            k.face([p, rows[-1][(a+1) % len(rows[-1])][0], peak], tint(c, rng.uniform(.88, 1.13)), 'rock')


def _chip(k, x, y, z, size, c, height):
    """Splinters with one sloping fresh break, also used for hummocks of moss."""
    rng = k.rng
    a = rng.random()*tau
    foot, rim = [], []
    for i in range(5):
        t = a + i*tau/5
        r = size*rng.uniform(.73, 1.2)
        dx, dy = r*cos(t), .78*r*sin(t)
        foot.append(k.point((x+dx, y+dy, max(-1.6, z-size*.55)), tint(c, .47), i*.08, 0, 'rock'))
        rim.append(k.point((x+dx*.76, y+dy*.7, z+height*rng.uniform(.28, .85)),
                           tint(c, rng.uniform(.78, 1.2)), i*.08, .75, 'rock'))
    k.strip(foot + foot[:1], rim + rim[:1])
    top = k.point((x+size*.16, y, z+height), tint(c, 1.29), .2, 1, 'rock')
    for i in range(5):
        k.faces.append((rim[i], rim[(i+1) % 5], top))


def _verge(k, key):
    soil, shade, body, edge, ore, _ = PIGMENTS[key]
    rng = k.rng
    # Broken turf scallops, not a uniform pedestal. Let ochre show between tufts.
    centre = k.point((0, 0, .66), tint(soil, .61), .5, .5)
    bottom, lip, crest = [], [], []
    for i in range(36):
        a = i*tau/36
        r = rng.uniform(.88, 1.04)
        x, y = 13.55*r*cos(a), 10.6*r*sin(a)
        c = rng.choice((soil, soil, soil, '83743e', '918045'))
        bottom.append(k.point((.94*x, .94*y, -1.6), tint(soil, .43), .5+x/16, .1))
        lip.append(k.point((x, y, -.24), tint(c, .72), .5+x/16, .5+y/23))
        crest.append(k.point((x*.88, y*.88, rng.uniform(.15, .52)), c, .5+x/18, .5+y/26))
        if i % 3 == 0:
            _chip(k, x*.82, y*.82, .06, rng.uniform(1.25, 2.1), c, rng.uniform(.52, 1.18))
        for _ in range(1 + (i % 3 == 0)):
            s = rng.uniform(.28, 1.16)
            color = rng.choice((shade, body, body, edge, soil, ore))
            _chip(k, x*.93+rng.uniform(-.75, .75), y*.93+rng.uniform(-.85, .85), .02, s, color, s*.91)
    for ring in (bottom, lip, crest):
        ring.append(ring[0])
    k.strip(bottom, lip)
    k.strip(lip, crest)
    for i in range(36):
        k.faces.append((crest[i], crest[i+1], centre))

    dry = key in ('niter', 'oil', 'gold', 'iron')
    for i in range(13 if not dry else 9):
        a = i*2.4 + rng.uniform(-.16, .16)
        x, y = 11.5*cos(a), 8.85*sin(a)
        _chip(k, x, y, .12, 1.45, '998040' if dry else '778139', .67)
        # Bent, tapered strokes: dark roots and an occasional straw-coloured tip.
        for j in range(9):
            t = j*2.4 + a
            length = rng.uniform(.75, 1.92)
            h = rng.uniform(1.02, 2.38)
            dx, dy = length*cos(t), length*sin(t)
            c = rng.choice(('caa750', 'e9c375', 'ad8b44') if dry else
                           ('96a142', '6b822e', 'd8b645', 'aeb942'))
            points = [(x+dx*u+v, y+dy*u, z) for u, v, z in
                      ((.2, -.29, .15), (.2, .29, .15), (.58, .17, h*.77),
                       (.58, -.17, h*.77), (1, 0, h))]
            ids = [k.point(p, tint(c, light), u, v) for p, light, u, v in zip(
                points, (.48, .57, 1, .91, 1.35), (0, .08, .08, 0, .04), (0, 0, .6, .6, 1))]
            k.faces.extend((tuple(ids[:4]), (ids[3], ids[2], ids[4])))


def _pocket(k, x, y, z, size, palette, count):
    """Fan of intergrown prisms, with off-centre terminations and split reflections."""
    dark, color, light, glint = palette
    rng = k.rng
    for j in range(count):
        a = j*2.4
        r = 0 if not j else rng.uniform(.56, 1.14)
        dx, dy = cos(a)*r*size, sin(a)*r*size
        h = size*(3.55 if not j else rng.uniform(1.7, 2.86))
        w = size*(.87 if not j else rng.uniform(.31, .63))
        foot, shoulder = [], []
        for i in range(6):
            t = i*tau/6+a
            u, v = w*cos(t), w*sin(t)
            foot.append((x+dx*.6+u, y+dy*.6+v, z-size))
            shoulder.append((x+dx*1.52+u*.91, y+dy*1.42+v*.91, z+h*rng.uniform(.54, .79)))
        tip = (x+dx*1.87-w*.18, y+dy*1.6, z+h)
        for i in range(6):
            b = (i+1) % 6
            c = (color, light, dark, color, dark, light)[(i+j) % 6]
            k.face([foot[i], foot[b], shoulder[b]], c, 'rock')
            k.face([foot[i], shoulder[b], shoulder[i]], tint(c, 1.29), 'rock')
            k.face([shoulder[i], shoulder[b], tip], (light, color, glint)[(i+j) % 3], 'rock')


def _seep(k):
    """One dark, flat mirror meeting a ragged wet bank. Broken films catch the sky."""
    rng = k.rng
    center = k.point((0, 0, .87), '14121e', .5, .5)
    wet, rim, pool = [], [], []
    for i in range(44):
        a = tau*i/44
        r = 1 + .09*sin(3*a) + .12*cos(5*a+.3) + rng.uniform(-.064, .064)
        x, y = 9.9*r*cos(a), 7.65*r*sin(a)
        wet.append(k.point((x*1.11, y*1.11, -.22), '4a372d', i/44, 0))
        rim.append(k.point((x, y, .87), rng.choice(('241b21', '413039', '796047')), i/44, .9))
        pool.append(k.point((x*.89, y*.89, .87), '413f56' if y > 0 else '171320', i/44, 1))
    for ring in (wet, rim, pool):
        ring.append(ring[0])
    k.strip(wet, rim)
    k.strip(rim, pool)
    for i in range(44):
        k.faces.append((pool[i], pool[i+1], center))
    for x, y, r in [(-2.9, 1.1, 3.7), (1.2, -2.7, 2.6), (-5, -.6, 1.3)]:
        for j, c in enumerate(('52546b', '88707a', '69918b', 'e2d7b8')):
            start = rng.uniform(.2, 4.7)
            edge, inner = [], []
            for i in range(10):
                a = start + i*.22
                radius = r*(1-j*.13+.06*sin(a*3))
                for row, size in ((edge, radius), (inner, radius-.19*sin((i+.1)*pi/9.2))):
                    row.append(k.point((x+cos(a)*size, y+.65*sin(a)*size, .91+j*.015),
                                       tint(c, .63+.44*sin(i*pi/9)), i*.05, .5))
            k.strip(edge, inner)
        k.turn((x, y, .84), [(r*.14, 0, '191723'), (r*.116, r*.064, '353647'),
                             (r*.068, r*.095, '8e8da0')], 7, stretch=(1, .83))


def mineral(k, key):
    _verge(k, key)
    if key == 'oil':
        _seep(k)
    for profile in SCARPS[key]:
        crag(k, key, *profile)
    # Dip the broken end of each seam into the soil, rather than outlining
    # the deposit with equally sized, equally bright stones.
    if key!='oil':
        _,dark,stone,_,seam,glint=PIGMENTS[key]
        for i in range(18):
            x,y=i*1.05-9,-6+.95*sin(i*.66)
            r=.34+k.rng.random()*.82
            _chip(k,x,y,.13,r,[stone,dark,seam][i%3],r*.78)
            if i%4==1:
                with k.local(light=.28 if key in ('gold','gems','copper') else 0):
                    _chip(k,x+.41,y-.51,.14,r*.46,glint,r*.63)
    if key == 'gems':
        violet = ('502472', '983ac6', 'd685fa', 'ffe1ff')
        emerald = ('074f48', '0ca774', '54e7ad', 'd6ffdc')
        _pocket(k, -4, .7, 4.7, 2.05, violet, 6)
        _pocket(k, 3.3, 2.4, 3.9, 1.64, emerald, 4)
        _pocket(k, 5, -3.8, 1.1, 1.58, emerald, 5)
        _pocket(k, -3.5, -5.2, .8, .89, violet, 3)
    elif key == 'niter':
        salt = ('bd8e5c', 'ebc492', 'ffeccd', 'fffff8')
        _pocket(k, -4.3, 1.1, 5.25, 1.94, salt, 9)
        _pocket(k, 4.2, -2, 3.25, 1.61, salt, 8)
        _pocket(k, .4, -5.4, .62, .93, salt, 5)
    elif key == 'gold':
        for x, y, r in ((4.5, -4.8, 2.06), (8.1, -5.4, 1.25), (6.5, -6, .66)):
            _chip(k, x, y, .38, r, 'ffb51b', r*1.22)
