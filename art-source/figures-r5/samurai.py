"""Hatamoto tailoring on the fitted MPFB figure. Lengths are in metres."""
from workshop import (
    BACK, HEAD, PELVIS, SIDES, V, X, Y, Z, atan2, bpy,
    clamp, cos, np, pi, rgb, sin, smooth, tau,
)
from uniform import Patch, Tailor, trunk_bind


def _piece(ctx, name):
    return next(ob for ob in ctx.items if ob.name == name)


def _replace(ctx, *names):
    for name in names:
        ob = _piece(ctx, name)
        ctx.items.remove(ob)
        mesh = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        if not mesh.users:
            bpy.data.meshes.remove(mesh)


def _leg(ctx, side):
    hip, knee, ankle = [ctx.p('DEF-' + joint + '.' + side) for joint in ('thigh', 'shin', 'foot')]
    forward = ctx.tip('DEF-toe.' + side) - ankle
    forward.z = 0
    forward.normalize()
    right = Z.cross(forward)

    def centre(z):
        a, b = (ankle, knee) if z <= knee.z else (knee, hip)
        return a.lerp(b, (z - a.z) / (b.z - a.z))

    def bind(p):
        # Both pieces use the same shin weights where the trousers enter the cuff.
        z = p.z
        s = smooth(z, knee.z - .016, knee.z + .086)
        t = smooth(z, knee.z + .134, hip.z - .112)
        a = smooth(z, ankle.z + .12, knee.z - .126)
        return {'DEF-thigh.' + side: t * s,
                'DEF-thigh.' + side + '.001': (1 - t) * s,
                'DEF-shin.' + side: a * (1 - s),
                'DEF-shin.' + side + '.001': (1 - a) * (1 - s)}

    return centre, bind, forward, right


def _hakama(ctx, tailor):
    _replace(ctx, 'Twill trousers with knee gathers')
    patch = Patch(ctx)
    # Radius and pleat relief are independent. The lowest five rings form a
    # tucked return, below the upper edge of the tateage even at the field LOD.
    sections = [
        (.404, .041, .000), (.455, .045, .001), (.467, .051, .002),
        (.478, .059, .002), (.485, .064, .003), (.491, .079, .006),
        (.503, .095, .010), (.520, .105, .011), (.546, .108, .010),
        (.581, .106, .009), (.625, .100, .009), (.674, .095, .008),
        (.709, .090, .006), (.745, .084, .004), (.784, .078, .002),
        (.830, .074, .001), (.897, .068, 0), (.942, .060, 0)]
    if ctx.low:
        sections = [sections[j] for j in (0, 1, 4, 6, 8, 10, 12, 13, 14, 15, 17)]
    n = 14 if ctx.low else 28
    count = 5 if ctx.low else 9
    for side, h in SIDES:
        centre, bind, f, r = _leg(ctx, side)

        def fold(u, t):
            z, width, amp = sections[round(u * (len(sections) - 1))]
            a = tau * t
            k = h * count * a + 1.8 * sin(z * 16 + cos(a)) + .65 * sin(3 * a + h)
            ridge = .77 * sin(k) - .23 * cos(2 * k) + .38 * sin(3 * a + z * 22)
            return z, width, amp, a, ridge

        def cloth(u, t):
            z, width, amp, a, ridge = fold(u, t)
            b = centre(z)
            # Keep the upper thighs beneath the articulated skirt. Their
            # widest, folded part hangs freely below the lower skirt edge.
            b.x -= h * .015 * smooth(z, .602, .795)
            d = width + amp * ridge
            return b + r * (d * sin(a)) + f * (d * cos(a) * 1.10) + Z * (
                amp * (.54 * sin(3 * a + h) + .20 * ridge))

        def pigment(u, t):
            z, width, amp, a, ridge = fold(u, t)
            return rgb('273656') * (.87 + .31 * ridge + .14 * cos(2 * a) + .07 * sin(71 * z))

        patch.grid(len(sections) - 1, n, cloth, pigment, bind, True)

    # A continuous, tucked seat bridges the fork behind the skirt openings.
    def seat(u, t):
        z = .817 + .222 * u
        return tailor.at(z, t * tau, -.008 + .006 * sin(pi * u))

    patch.grid(3 if ctx.low else 5, 16 if ctx.low else 26, seat, '192740', PELVIS, True)
    patch.flush('Hakama | gathered indigo twill', 'trousers', metal=.011, rough=.793)


def _suneate(ctx):
    patch = Patch(ctx)
    # Backed splints, twin bound rims and a turned-up knee guard. Each rim
    # shares all vertices of the backing. No floating decorative cylinders.
    rows = [
        (.084, .056, '22202a'), (.111, .055, '36323a'),
        (.118, .056, 'c6964c'), (.128, .055, '996336'),
        (.137, .048, '252738'), (.163, .046, '1c1e2b'),
        (.248, .055, '2a2a3c'), (.325, .067, '313247'),
        (.396, .070, '282c3c'), (.423, .068, '171b2c'),
        (.428, .071, '946132'), (.435, .072, 'd1a156'),
        (.442, .072, '635037'), (.450, .071, '835c30'),
        (.454, .071, 'e7bd77'), (.458, .068, '9d672d')]
    if ctx.low:
        rows = [rows[j] for j in (0, 2, 4, 6, 7, 9, 11, 14, 15)]
    n = 9 if ctx.low else 14
    for side, h in SIDES:
        centre, bind, f, r = _leg(ctx, side)

        def boot(u, t):
            z, w, _ = rows[round(u * (len(rows) - 1))]
            a = t * tau
            # The calf swells to the rear. The splint edges catch the light.
            calf = .010 * sin(pi * clamp((z - .142) / .310))
            fluting = .0015 * cos(7 * a) * smooth(z, .130, .168) * smooth(z, .420, .380)
            return centre(z) + (w + fluting) * (f * cos(a) + r * sin(a)) + f * (
                .009 * cos(a) - calf * .56 * (1 - cos(a)))

        def colour(u, t):
            _, _, mark = rows[round(u * (len(rows) - 1))]
            return rgb(mark) * (1. + .19 * cos(7 * tau * t))

        patch.grid(len(rows) - 1, n, boot, colour, bind, True)
        # Project the tateage out over the front of the cuff. The rear
        # remains open above the bound edge for the gathered fabric.
        def knee(u, t):
            a = (t - .5) * 2.86
            crown = cos((t - .5) * pi) ** 2
            z = .441 + u * (.015 + .027 * crown)
            w = .074 + .005 * u + .003 * crown
            return centre(z) + f * ((w + .010) * cos(a)) + r * (w * sin(a))

        patch.grid(2 if ctx.low else 4, 6 if ctx.low else 10, knee,
                   lambda u, t: rgb('bc8642') * (.64 + .52 * u + .24 * cos(4 * pi * u)),
                   bind)
        if not ctx.low:
            # Long narrow ribs follow the calf instead of cutting across it.
            for i in (-3, -2, -1, 0, 1, 2, 3):
                def rib(u, t):
                    j = 4 + round(5 * u)
                    a = (i + (t - .5) * .22) / n
                    return boot(j / (len(rows) - 1), a) + (f * cos(a*tau) + r * sin(a*tau)) * .0017
                patch.grid(5, 1, rib, '88704f' if i % 2 else '675c51', bind)
    ob = patch.flush('Suneate | bound splints and raised tateage', 'greaves', metal=.428, rough=.483)
    ob['r51_keep'] = True


def _waraji(ctx):
    _replace(ctx, 'Fitted boots and gaiters')
    sock, sole, ties = Patch(ctx), Patch(ctx), Patch(ctx)
    for side, h in SIDES:
        centre, _, f, r = _leg(ctx, side)
        heel = centre(.074)
        heel.z = 0
        foot = 'DEF-foot.' + side

        def bind(p):
            toe = smooth((p - heel).dot(f), .127, .185)
            return {foot: 1. - toe, 'DEF-toe.' + side: toe}

        # Longitudinal last. The big toe has its own rounded lobe at the
        # inside of each tabi, and the sandal thong seats in the cleft.
        last = [(-.061, .010, .028), (-.054, .039, .052), (-.028, .052, .084),
                (.008, .054, .098), (.043, .054, .087), (.081, .054, .071),
                (.117, .059, .056), (.151, .062, .049), (.179, .060, .044),
                (.205, .048, .037), (.217, .031, .026), (.222, .009, .008)]
        if ctx.low:
            last = [last[j] for j in (0, 1, 3, 5, 7, 8, 9, 11)]
        n = 6 if ctx.low else 10

        def arch(d, x, pad=0):
            w = float(np.interp(d, [v[0] for v in last], [v[1] for v in last]))
            high = float(np.interp(d, [v[0] for v in last], [v[2] for v in last]))
            groove = smooth(d, .143, .194) * max(0., 1. - abs(x * h + .333) * 4.6)
            u = max(0, 1. - x*x) ** .49
            z = .017 + (high + pad) * u - .019 * groove
            return heel + f * (d - .019 * groove) + r * ((w + pad) * x) + Z * z

        def tabi(u, t):
            x = sin(pi * (t - .5))
            d = last[round(u * (len(last) - 1))][0]
            return arch(d, x)

        sock.grid(len(last) - 1, n, tabi, lambda u, t: rgb('333748') * (
            .83 + .22 * sin(t*pi) - .48 * smooth(u, .58, .88) *
            max(0., 1. - abs(sin(pi * (t - .5)) * h + .333) * 4.)), bind, False, True)

        # Braided straw sole, including the underside and upturned toe.
        def edge(t):
            a = t * tau
            return f * (.081 - .148 * cos(a)) - r * ((.064 - .005 * cos(a)) * np.sign(sin(a)) * abs(sin(a)) ** .526)

        segments = 12 if ctx.low else 20

        def welt(u, t):
            return heel + edge(t) + Z * (.001 + .018 * u + .003 * (max(0., -cos(t*tau)) ** 6))

        sole.grid(1 if ctx.low else 2, segments, welt, lambda u, t: rgb('ab773e') * (
            .66 + .65 * sin(u * pi) + .11 * cos(10 * t * tau)), bind, True)
        sole.grid(1, segments, lambda u, t: welt(1, t).lerp(heel + f * .083 + Z * .018, u * .978),
                  'a27241', bind, True)
        sole.grid(1, segments, lambda u, t: welt(0, t).lerp(heel + f * .083 + Z * .001, u * .978),
                  '62442e', bind, True, True)

        for i in (-1, 1):
            def strap(u, t):
                x = -.333 * h * (1 - u) + i * u
                d = .165 - .082 * u + (t - .5) * .012
                return arch(d, x, .0055)
            ties.grid(4 if ctx.low else 7, 1, strap,
                      lambda u, t: rgb('cc9c5a') * (.88 + .24 * t), bind, False, i > 0)

        def thong(u, t):
            q = arch(.159, -.333 * h + (t - .5) * .162, .006)
            end = heel + f * .216 - r * (.016 * h) + Z * .019 + r * ((t - .5) * .008)
            return q.lerp(end, u) + Z * (.0065 * sin(pi*u))

        ties.grid(3, 1, thong, 'cc9b58', bind, False, True)
        if not ctx.low:
            for i in (-1, 1):
                def crossing(u, t):
                    x = sin(pi * (u - .5))
                    d = .088 + i * x * .025 + .011 * (t - .5)
                    return arch(d, x, .004 + i * .001)
                ties.grid(8, 1, crossing, 'b68b57', bind)
    sock.flush('Tabi | split indigo toes', 'boots', rough=.738)
    sole.flush('Waraji | plaited straw soles', 'boots', rough=.782)
    ties.flush('Waraji | toe thong and crossed ties', 'boots', rough=.681)


def _gloves(ctx, tailor):
    from mathutils.bvhtree import BVHTree

    _replace(ctx, 'Exposed extremities')
    # Use the fitted fingers and their original Rigify weights, including the
    # gaps between fingers and the palm contact with the tsuka. Leave out the
    # duplicate forearm skin under the separate sleeves.
    use = tailor.hand.copy()
    p = tailor.xyz.copy()
    pigment = np.tile(rgb('252331'), (len(p), 1))
    for side, h in SIDES:
        a, b = (ctx.p('DEF-' + bone + '.' + side) for bone in ('forearm', 'hand'))
        direction = np.array(b - a)
        t = (p - np.array(a)) @ direction / (direction @ direction)
        active = (h * tailor.fit[:, 0] > .28) & tailor.arm
        use |= active & (t > .987)
        pigment[active] = rgb('303347') * (
            .96 + .12 * np.cos(230 * p[active, 2]) + .04 * np.sin(109 * p[active, 1]))[:, None]
        fingers = active & np.array(['f_' in n or 'thumb' in n for n in tailor.major])
        pigment[fingers] *= (.67 + .20 * np.sin(182 * p[fingers, 2]))[:, None]
    ob = tailor.cut('Kote | fitted dark leather gloves', 'skin', use, p, pigment, minimum=.45)
    ob['r5_rough'] = .652
    tree = BVHTree.FromPolygons([v.co for v in ob.data.vertices],
                                [tuple(q.vertices) for q in ob.data.polygons])
    patch = Patch(ctx)
    for side, h in SIDES:
        bone = 'DEF-hand.' + side
        wrist = ctx.p(bone)
        index, middle, little = [ctx.p('DEF-f_' + k + '.01.' + side)
                                 for k in ('index', 'middle', 'pinky')]
        across = (index - little).normalized()
        normal = across.cross(middle - wrist).normalized() * h

        def plate(u, t, raise_by=.0048):
            center = wrist.lerp(middle, .20 + .67 * u)
            p = center + across * ((t - .5) * (.045 + .026 * u))
            hit = tree.ray_cast(p + .085 * normal, -normal, .15)[0]
            if hit is None:
                hit = tree.find_nearest(p + normal * .028)[0]
            return hit + normal * (raise_by + .003 * sin(pi*t))

        patch.grid(2 if ctx.low else 5, 3 if ctx.low else 6, plate,
                   lambda u, t: rgb('414255') * (.87 + .29 * sin(t*pi)), bone, False, h < 0)
        if not ctx.low:
            for f in (.18, .50, .82):
                patch.grid(4, 1, lambda u, t: plate(.1 + .78 * u, f + (t - .5) * .039, .0069),
                           'aa844f', bone, False, h < 0)
    patch.flush('Tekko | ridged hand backs', 'trim', metal=.391, rough=.486)


def _obi(ctx, tailor):
    _replace(ctx, 'Shaped equipment belt')
    # Fold the skirt hinges inside the sash so that no blue plate corners
    # flicker through the lower ivory fold. Keep their original bindings.
    skirt = _piece(ctx, 'Kusazuri | eight hinged skirts')
    for v in skirt.data.vertices:
        p = v.co
        a = atan2(p.x, -p.y - .016)
        tuck = (.012 + .005 * max(0., cos(a - .94)) ** 8) * smooth(p.z, .956, 1.025)
        p -= V((sin(a), -cos(a), 0)) * tuck
    skirt.data.update()
    patch = Patch(ctx)
    # The padded wrap compresses where the near forearm passes the waist.
    rows = [(0., .041, '8c765b'), (.075, .055, 'e2cea5'),
            (.22, .056, 'fff4d8'), (.33, .051, 'b8a587'),
            (.48, .057, 'f8eacd'), (.60, .054, 'ae9a7c'),
            (.77, .056, 'f9eccc'), (.94, .054, 'e5d4b3'),
            (1., .043, 'bcaa8b')]
    if ctx.low:
        rows = [rows[i] for i in (0, 2, 6, 8)]

    def wrap(u, t):
        a = t * tau
        k, d, _ = rows[round(u * (len(rows) - 1))]
        z = .997 + .073 * k + .004 * sin(2 * a + 2.5 * k)
        pinch = .019 * max(0., cos(a - .902)) ** 13
        return tailor.at(z, a, d - pinch + .0017 * cos(6*a + 4*k))

    patch.grid(len(rows) - 1, 13 if ctx.low else 23, wrap,
               lambda u, t: rows[round(u * (len(rows) - 1))][2], PELVIS, True)
    pivot = tailor.at(1.032, -.043, .068)
    # The loose ends follow the outside of the kusazuri instead of hanging
    # from the hands. Their pleats spread from a single tight central knot.
    for h in (-1, 1):
        def tail(u, t):
            spread = (.026 + .019 * u) * (t - .5)
            x = h * (.014 + .025 * u) + spread
            z = -.012 - (.143 + .011 * h) * u + .006 * (t - .5) * h
            y = -.006 + .031*u - .006*sin(pi*u) + .006 * cos(2*t*pi + u)
            return pivot + V((x, y, z))

        patch.grid(3 if ctx.low else 6, 2 if ctx.low else 4, tail,
                   lambda u, t: rgb('eedfba') * (.76 + .23*sin(t*pi) + .07*cos(4*t*pi + u)),
                   PELVIS, False, True)

    def knot(u, t):
        a = tau*t
        w = .026 + .006 * sin(pi*u)
        return pivot + V((.057 * (u - .5) + .010 * cos(a), w*sin(a),
                          .037*cos(a) + .009 * sin(pi*u)))

    patch.grid(2 if ctx.low else 5, 6 if ctx.low else 9, knot,
               lambda u, t: rgb('f3e6c5') * (.93 - .15 * cos(4*u*pi)), PELVIS, True, True)
    patch.flush('Obi | folded ivory sash and knot', 'belt', metal=.018, rough=.776)


def _tuck(ctx):
    # Compress the shirt into the flared elbow and gather the invisible cuff
    # midway down the vambrace. Follow the bent forearm rather than clipping
    # faces on a horizontal cutting plane.
    shirt = _piece(ctx, 'Seamless undertunic')
    arm_groups = {g.index for g in shirt.vertex_groups if 'arm' in g.name}
    for side, h in SIDES:
        elbow, wrist = (ctx.p('DEF-' + bone + '.' + side) for bone in ('forearm', 'hand'))
        axis = (wrist - elbow).normalized()
        length = (wrist - elbow).length
        for v in shirt.data.vertices:
            if v.co.x*h < 0 or not any(g.group in arm_groups for g in v.groups):
                continue
            d = v.co - elbow
            t = d.dot(axis)/length
            radial = d - axis * (length*t)
            if t <= -.04 or radial.length > .131:
                continue
            cap = .050 - .022 * smooth(t, .32, .83)
            scale = min(1., cap/max(.0001, radial.length))
            ease = smooth(t, -.037, .085)
            v.co += radial * ((scale - 1.)*ease)
            v.co -= axis * (length * .87 * max(0., t - .62))
    shirt.data.update()


def _kote(ctx, tailor):
    _tuck(ctx)
    patch = Patch(ctx)
    # The left ulna passes close to the belly in the fitted guard. Fit the
    # *inside* of the bracer to the cuirass, leaving sockets and palms intact.
    for side, h in SIDES:
        elbow, wrist = (ctx.p('DEF-' + bone + '.' + side) for bone in ('forearm', 'hand'))
        axis = (wrist - elbow).normalized()
        v = axis.cross(Z).normalized() * h
        w = axis.cross(v)
        rows = [(.086, .068, '231e29'), (.126, .070, 'b08648'),
                (.161, .069, 'ba8c50'), (.186, .066, '282536'),
                (.32, .065, '33344a'), (.52, .059, '3b394d'),
                (.72, .054, '313246'), (.865, .048, '222333'),
                (.9, .050, 'b58949'), (.938, .049, '846335'),
                (.977, .047, '262335'), (1.001, .036, '191b29')]
        if ctx.low:
            rows = [rows[i] for i in (0, 1, 4, 6, 7, 8, 11)]

        def bind(p):
            t = (p - elbow).dot(axis)/(wrist - elbow).length
            lower = smooth(t, .24, .71)
            bone = 'DEF-forearm.' + side
            return {bone: 1. - lower, bone + '.001': lower}

        def sleeve(u, t):
            d, radius, _ = rows[round(u*(len(rows)-1))]
            a = t * tau
            p = elbow.lerp(wrist, d) + (v * cos(a) + w * sin(a)) * radius
            angle = atan2(p.x, -p.y - .02)
            # Between chest and sash, allow for the eased edges of both.
            reserve = .046 + .016 * smooth(p.z, 1.114, 1.071)
            pos = tailor.at(max(1.012, p.z), angle, reserve)
            floor = V((pos.x, pos.y + .02)).length
            depth = V((p.x, p.y + .02)).length
            if depth < floor:
                p += V((sin(angle), -cos(angle), 0)) * (floor - depth)
            return p

        n = 8 if ctx.low else 14
        patch.grid(len(rows) - 1, n, sleeve,
                   lambda u, t: rgb(rows[round(u*(len(rows)-1))][2]) * (1. + .13 * cos(7*t*tau)),
                   bind, True)
        if not ctx.low:
            for i in (-3, -2, -1, 0, 1, 2, 3):
                def ridge(u, t):
                    a = (i/n + (t - .5)*.013)
                    return sleeve((3 + round(u * 4))/(len(rows) - 1), a) + (
                        v*cos(a*tau) + w*sin(a*tau)) * .0016
                patch.grid(4, 1, ridge, '80725e', bind)
    ob = patch.flush('Kote sleeves | bound splints', 'metal', metal=.403, rough=.489)
    ob['r51_surface'] = 'plate'

    # The lower half of the sheath must clear the skirt while its throat
    # sits behind the left elbow. The suspension strap stays at the obi.
    saya = _piece(ctx, 'Saya')
    for v in saya.data.vertices:
        p = v.co
        attach = smooth(p.x, .180, .227)
        p.z -= (.088 - .027 * smooth(p.y, -.08, .40)) * attach
        p.x += .010 * attach
        if p.x < .193:
            front = p.y < -.02
            p.x += .026 if front else .019
            p.y += .068 if front else .035
            p.z = 1.040 + .43*(p.z - (1.047 if front else 1.030))
    saya.data.update()


def _do(ctx, tailor):
    _replace(ctx, 'Lacquered lames', 'Articulated shoulder armour', 'Lacing, balteus and clasps')
    patch = Patch(ctx)
    trim = Patch(ctx)
    # Laced armour follows the MPFB ribs. The top course ends in a separate
    # turned lip, and the bottom courses disappear under the obi.
    n = 17 if ctx.low else 33
    count = 7

    def face(z, a, relief=0):
        underarm = max(0., abs(sin(a))) ** 5
        recess = .020 * underarm * smooth(z, 1.152, 1.306)
        return tailor.at(z, a, .030 + relief - recess)

    for i in range(count):
        def row(u, t):
            a = tau*t
            z = 1.055 + .046 * (i + 1.023 * u)
            return face(z, a, .008 * (1 - u))

        patch.grid(1 if ctx.low else 2, n, row,
                   lambda u, t: rgb('273959') * (.70 + .46 * u), trunk_bind, True)
        if i in (0, 3, 6) and not ctx.low:
            patch.grid(1, n, lambda u, t: row(.112 * u, t) + V((sin(t*tau), -cos(t*tau), 0)) * .0018,
                       '815736' if i == 3 else '1a1e31', trunk_bind, True)

    patch.grid(2, n, lambda u, t: face(1.369 + .048 * u, t*tau, .004 + .003*sin(u*pi)),
               '273248', BACK, True)
    patch.flush('Do | laced kozane cuirass', 'metal', metal=.631, rough=.427)

    for side, h in SIDES:
        shoulder, elbow = [ctx.p('DEF-' + joint + '.' + side) for joint in ('upper_arm', 'forearm')]
        bone = 'DEF-upper_arm.' + side
        # Wide curved sode hang from straps over the shoulder rather than
        # terminating at an open circular cut above the deltoid.
        def plate(u, t):
            angle = (t - .5) * 2.85
            base = shoulder.lerp(elbow, .57 * u)
            x = (.092 + .022 * u) * (cos(angle) ** .72) - .022*(1-u)**3
            return base + V((h * x, -.005 + (.107 + .008*u)*sin(angle),
                             .077 - .089*u + .017*cos(angle)))

        for j in range(5):
            def lame(u, t):
                return plate((j + 1.031 * u) / 5.06, t) + X * (h * .006 * u)

            m = 7 if ctx.low else 12
            patch.grid(1 if ctx.low else 2, m, lame,
                       lambda u, t: rgb('293959') * (.93 + .22*u), bone, False, h > 0)
            if j == 4 or (not ctx.low and j == 0):
                patch.grid(1, m, lambda u, t: lame(.83 + .16*u, t) + X*(h*.0016),
                           'be8d49', bone, False, h > 0)

        def cap(u, t):
            end = plate(0., t)
            start = shoulder + V((-.045*h, .079*(2*t-1), .066-.009*abs(2*t-1)))
            return start.lerp(end, u) + Z * (.009 * sin(pi*u))

        patch.grid(2, m, cap, '222f46', bone, False, h > 0)
        # Gold shoulder cords attach to the same panel points as the lames.
        if not ctx.low:
            for f in (.106, .308, .503, .699, .895):
                for j in range(5):
                    def stitch(u, t):
                        d = (j + .17 + u * .58) / 5.06
                        return plate(d, f + (t - .5) * .021) + X * h * (.0039 + .004 * u)
                    trim.grid(1, 1, stitch, 'ab7e44', bone, False, h > 0)

        # Pair of shoulder straps, with a raised brass button and edging.
        def strap(u, t):
            q = face(1.354 + .067 * min(1., u * 1.9), h*(.612 + .195*t + .18*u), .010)
            r = shoulder + V((h*(-.027 + .042*t), -.024, .076))
            k = smooth(u, .29, 1.)
            return q.lerp(r, k) + Z*(.009 * sin(k*pi))

        trim.grid(4 if ctx.low else 7, 2, strap, '48352c', BACK, False, h < 0)
        trim.badge(strap(.108, .5) - .003*Y, .012, 'ce9e52', BACK, n=5 if ctx.low else 8)
        if not ctx.low:
            for j in range(5):
                for a in (.171, .475, .787):
                    def stitch(u, t):
                        angle = h * (a + (t - .5)*.032)
                        return face(1.109 + .046*j + .026*u, angle, .010 - .003 * u)
                    trim.grid(1, 1, stitch, 'ac7843', trunk_bind, False, h < 0)

    patch.flush('Sode | articulated shoulder guards', 'metal', metal=.517, rough=.437)
    trim.flush('Odoshi | shoulder cords and fittings', 'trim', metal=.286, rough=.508)

    # Three shallow overlapping throat plates, attached at the lower mask.
    for i in range(3):
        def gorget(u, t):
            v = (i + 1.04 * u) / 3.1
            a = (t - .5) * 2.18
            depth = .130 + .039 * v + .010 * sin(v*pi)
            return V(((.082 + .047*v)*sin(a), -.037 - depth*(.31 + .69*cos(a)) - .003*u,
                      1.502 - .117*v + .019*(1 - cos(a))))

        def links(p):
            chin = smooth(p.z, 1.409, 1.502) * .44
            return {BACK: 1. - chin, HEAD: chin}

        patch.grid(1 if ctx.low else 2, 7 if ctx.low else 12, gorget,
                   lambda u, t: rgb('233249')*(.69 + .52*u), links, False, True)
        if i == 2 or not ctx.low:
            patch.grid(1, 7 if ctx.low else 12,
                       lambda u, t: gorget(.84 + .15*u, t) - Y*.0015,
                       'b18a53' if i == 2 else '563831', links, False, True)
    patch.flush('Yodarekake | throat lames', 'tailoring', metal=.462, rough=.453)


def _banner(ctx):
    from mathutils.bvhtree import BVHTree

    _replace(ctx, 'Sashimono.Silk')
    cloth = Patch(ctx)

    def fabric(u, t, h):
        z = 1.348 + .689 * u
        k = (2.051 - z) / .71
        x = (.012*t - .008 * sin(5*t)) * k
        # The upper rod and both side tapes pin the silk. Relief increases
        # toward the lower edge, away from the tethered corners.
        tension = .16 + .84 * smooth(z, 1.702, 1.531)
        wave = tension * sin(pi*t) * (.006 + .015*k) * sin(2.43*tau*t + 1.27*k + .9*sin(6.5*u))
        y = .177 + .044 * (z-1.013) + .016 + .251*t
        return V((x + wave + h*.001, y, z - .039*t))

    for h in (-1, 1):
        cloth.grid(5 if ctx.low else 10, 6 if ctx.low else 13,
                   lambda u, t: fabric(u, t, h),
                   lambda u, t: rgb('1d233a') * (1. + .16*cos(2.43*tau*t + u)),
                   BACK, False, h < 0)
    panel = cloth.flush('Sashimono.Silk', 'gear', metal=.02, rough=.75)
    mesh = panel.data
    mesh.calc_loop_triangles()
    bvh = BVHTree.FromPolygons([v.co for v in mesh.vertices],
                               [tuple(q.vertices) for q in mesh.loop_triangles], all_triangles=True)
    crest = _piece(ctx, 'Sashimono.Aoi mon')
    for v in crest.data.vertices:
        p = v.co
        t = (p.y - .177 - .044*(p.z-1.013) - .016)/(.251 + .044*.039)
        k = (2.051 - p.z - .039*t)/.71
        offset = p.x - (.012*t - .008*sin(5*t))*k
        h = 1 if offset > 0 else -1
        hit = bvh.ray_cast(V((.08*h, p.y, p.z)), -h*X, .16)[0]
        if hit is not None:
            p.x = hit.x + h*(.004 + max(0., abs(offset) - .004))
    crest.data.update()
    frame = _piece(ctx, 'Sashimono.Sashimono-zutsu')
    for v in frame.data.vertices:
        p = v.co
        if abs(p.y - .490) < .023 and p.z < 1.344:
            p.x += .019
            p.y -= .030
            p.z += .013
    frame.data.update()


def refine(ctx):
    if ctx.key != 'hatamoto_samurai':
        raise ValueError('Hatamoto patterns require the fitted samurai form')
    tailor = Tailor(ctx)
    _hakama(ctx, tailor)
    _suneate(ctx)
    _waraji(ctx)
    _gloves(ctx, tailor)
    _obi(ctx, tailor)
    _kote(ctx, tailor)
    _do(ctx, tailor)
    _banner(ctx)


def textile(x, y, z, rough, metal, color, height):
    """Paint the lacing in metres, before tangent gradients and AO.

    The authored alloy factors distinguish the specific patterns. Do not infer
    armour from colour alone: the faceguard, blade and banner are separate.
    """
    def alloy(value):
        return abs(metal - value) < .00025

    def mix(area, rgb_value, opacity):
        t = np.clip(opacity, 0., 1.)[:, None]
        color[area] = color[area] * (1 - t) + np.asarray(rgb_value) * t

    def lattice(area, u, v, hem=False):
        # Recessed kozane seams and the light catching their bevels. Each
        # vertical pair of silk stitches runs between two dark lace holes.
        s, t = u - np.floor(u) - .5, v - np.floor(v)
        slot = np.maximum(0., 1. - (abs(s) - .50)**2/.006)
        lip = np.maximum(0., 1. - (t - .88)**2/.010)
        edge = np.maximum(0., 1. - (t - .026)**2/.0075)
        cross = .046 * np.sin(t*tau) * np.cos(u*pi)
        distance = abs(abs(s + cross) - .126)
        line = np.maximum(0., 1. - (distance / .106)**2)
        cord = line * np.clip(11 * np.minimum(t-.116, .82-t), 0., 1.)
        eye = np.maximum(0., 1. - ((distance/.155)**2 + (np.minimum(abs(t-.198), abs(t-.771))/.104)**2))
        length = np.floor(u)
        fleck = .70 + .23 * np.cos(35*t + 14*s) + .07*np.cos(length * 2.71)
        gilt = .35 + .52 * (np.mod(length, 3) != 1)
        color[area] *= (1. - .38*slot + .28*lip - .38*edge - .57*eye)[:, None]
        mix(area, rgb('c3924f'), cord * gilt * fleck)
        mix(area, rgb('211824'), cord * (1. - gilt))
        stud = np.maximum(0., 1. - (s/.145)**2 - ((t-.975)/.112)**2)
        if hem:
            stud = np.maximum(stud, np.maximum(0., 1. - (s/.217)**2 - ((v-4.674)/.158)**2))
        mix(area, rgb('edbf6c'), stud*.85)
        height[area] += -.081*slot + .049*lip - .083*edge - .059*eye + .142*cord + .156*stud
        rough[area] += .083*cord - .10*stud
        metal[area] *= 1. - .63*cord

    do = alloy(.631) & (z > 1.04) & (z < 1.43)
    sode = alloy(.517) & (z > 1.185) & (z < 1.49)
    throat = alloy(.462) & (z > 1.37) & (z < 1.53)
    skirt = alloy(.36) & (z > .719) & (z < 1.035)
    legs = alloy(.428) & (z < .5)
    elbows = alloy(.403) & (z > .952) & (z < 1.235)
    cloth = alloy(.011) & (z < .992)
    sash = alloy(.018) & (z > .82) & (z < 1.09)
    a = np.arctan2(x[do], -y[do] - .02)
    lattice(do, 38 * a / tau + .5, (z[do] - 1.055) / .046)
    u = np.arctan2(x[skirt], -y[skirt] - .016) * 8 / tau
    panel = np.rint(u)
    row = (1.028 - z[skirt]) * 5.14 / (.281 + .014 * np.cos(panel * pi / 2))
    lattice(skirt, 5.38 * (u - panel) + 2.5, row, True)
    angle = np.arcsin(np.clip((y[sode] + .023) / .116, -.995, .995))
    level = (1.456 + .017*np.cos(angle) - z[sode]) / .044
    lattice(sode, angle * 2.57 + 3.5, level)
    lattice(throat, x[throat]/.029 + .5, (1.502 - z[throat])/.038)

    def splints(area, u, v):
        d = np.minimum(abs(v-.952), abs(v-.04))
        line = np.maximum(0., 1. - (6.9 * (np.mod(u, 1.) - .5)) ** 2)
        wrap = np.clip(1. - (d/.042)**2, 0., 1.)
        stripe = np.maximum(0., np.cos(u*tau - 1.14)) ** 4
        band = np.clip(1. - (d/.088)**2, 0., 1.) * (.74 + .26 * np.sin(13*u + 46*v))
        color[area] *= (1. - .30*line + .22*stripe)[:, None]
        mix(area, rgb('a77d49'), .23*stripe + .68*wrap)
        mix(area, rgb('deb274'), .35 * band)
        height[area] += -.09*line + .054*stripe + .075*band
        rough[area] += .076*band

    t = (z[legs] - .074) / .425
    a = np.arctan2(abs(x[legs]) - .192 + .039*t, -y[legs] - .005 - .015*t)
    splints(legs, 14*a/tau, (z[legs]-.114)/.331)
    # Measure around each fitted forearm, in its own projected frame.
    for h, origin, wrist in ((1, (.242, -.021, 1.130), (.093, -.216, 1.048)),
                             (-1, (-.244, -.055, 1.134), (-.105, -.269, 1.094))):
        mask = elbows & (x*h > 0)
        p = np.column_stack((x[mask], y[mask], z[mask])) - origin
        d = np.asarray(wrist) - origin
        r = np.cross(d, [0, 0, 1])
        r /= np.linalg.norm(r)
        a = np.arctan2(p @ (np.cross(d, r)/np.linalg.norm(d)), p @ r)
        splints(mask, a*13/tau, (p @ d/(d@d)-.10)/.86)

    # Indigo herringbone, compressed below the knee. Obi creases follow the
    # actual turn of the waist rather than the arbitrary direction of UVs.
    a = np.arctan2(abs(x[cloth])-.145, -y[cloth]-.010)
    twist = 38*a + 5*np.sin(24*z[cloth] - 3*a)
    weave = np.cos(twist) * np.sin(290*z[cloth] + 2*np.cos(8*a))
    color[cloth] *= (.98 + .105*weave + .085*np.cos(twist*.25))[:, None]
    height[cloth] += .065*weave + .041*np.cos(twist*.25)
    a = np.arctan2(x[sash], -y[sash])
    crease = np.cos(294*z[sash] + 1.24*np.cos(3*a))
    color[sash] *= (1. + .083*crease)[:, None]
    height[sash] += .079*crease
