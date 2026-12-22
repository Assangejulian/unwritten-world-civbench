"""Leader district compounds. Positive Y is uphill, Z is height, fronts face -Y."""
from math import cos, sin, pi, tau

from atelier import BEAM, BRASS, BRICK, INK, MARBLE, OAK, SLATE, STONE, WINE, tint

PRECINCTS = {
    301: ('lavra', '拉夫拉修道院'),
    302: ('seowon', '书院'),
    303: ('acropolis', '卫城'),
    304: ('jokamachi', '城下町'),
    305: ('chidao', '将作监·驰道工坊'),
    306: ('westmarket', '西市·鸿胪坊'),
}
WHITE, WOOD, VERMILION = 'f7ebce', '51352a', 'ba3625'
TILE, SEA, IRON = '394254', '377679', '282938'


def terrace(k, w, d, c):
    """Battered foundations disappear into the hill without a grass pad."""
    k.block(0, 0, -5.6, w - 3, d - 3, 5.45, '867158', (w, d), 'brick')
    k.block(0, 0, -.22, w + .3, d + .3, .48, c, tex='paving')


def pine(k, x, y, z, h):
    k.beam((x, y, z - .4), (x + .7, y, z + h * .78), .4, WOOD, .21, 6)
    for i in range(4):
        a = 2.42 * i
        u, v = x + 1.65 * cos(a), y + 1.4 * sin(a)
        top = z + h * (.45 + i * .17)
        k.beam((x + .43, y, top - 1.6), (u, v, top), .21, WOOD, n=4)
        for j in range(4):
            b = j * 2.4
            k.turn((u + 1.14 * cos(b), v + 1.21 * sin(b), top + .23 * j),
                   [(1, -.54, '223b33'), (1.61, .09, '2e563d'),
                    (1.24, .65, '49784d'), (.67, 1, '87a354')], 7, 'leaf', .27)


def onion(k, x, y, z, scale, gold=False):
    with k.local(x, y, z, s=scale):
        k.drum(0, 0, 0, 2.37, 3.9, WHITE, n=14)
        k.drum(0, 0, 3.44, 2.69, .46, BRASS)
        for i in range(8):
            with k.local(angle=i * tau / 8):
                k.block(0, -2.31, 1.15, .58, .25, 1.76, INK)
        a, b = ('d87c20', 'ffde65') if gold else ('183d89', '508dc5')
        profile = [(2, 3.86, a), (3.03, 4.7, a), (3.28, 6, b),
                   (2.84, 7.45, b), (1.12, 8.96, a), (.28, 10.34, b)]
        with k.local(finish='gilt' if gold else None):
            k.turn((0, 0, 0), profile, 16)
        with k.local(finish='gilt'):
            for i in range(8):
                t = tau * i / 8
                if gold:
                    points = [(r * cos(t), r * sin(t), h) for r, h, _ in profile]
                    for m, n in zip(points, points[1:]):
                        k.beam(m, n, .075, 'fff19e', n=4)
                else:
                    k.oval(3.2 * cos(t), 3.2 * sin(t), 6.22, .21, .21, .37, BRASS, 5)
            k.drum(0, 0, 10.22, .16, 2.95, BRASS, n=6)
            k.oval(0, 0, 10.56, .46, .46, .46, BRASS)
            k.block(0, 0, 11.95, 1.8, .28, .28, BRASS)
            k.block(0, 0, 12.7, .98, .25, .22, BRASS)
            k.beam((-.54, 0, 11.48), (.54, 0, 11.04), .16, BRASS, n=4)


def lavra(k):
    terrace(k, 32, 26, 'c3c3bc')
    k.block(0, 3, .16, 16, 12, 1.46, STONE)
    k.block(0, 3, 1.45, 14, 10, 9.15, WHITE, tex='brick')
    k.block(0, 3, 10.47, 14.8, 10.7, .56, SLATE)
    k.block(0, 3, 10.94, 8.3, 7.8, 2.4, WHITE)
    k.roof(0, 3, 13.24, 8.96, 8, 1.47, SLATE)
    onion(k, 0, 3, 13.74, 1.31, True)
    for s in (-1, 1):
        for y in (-1.4, 7.4):
            x = s * 5.7
            k.drum(x, y, 1.45, 2.65, 9.35, WHITE)
            k.drum(x, y, 10.8, 2.84, 1.2, SLATE, 2.2)
            onion(k, x, y, 11.86, .88)
        for u in (1.5, 3.5, 5.6):
            k.opening(s * u, -2.04, 6.46, 1.06, 2.8)
        for u in (1.2, 3.4, 5.6):
            with k.local(s * 7, u, 2.74, angle=s * pi / 2):
                k.opening(0, 0, 0, 1.28, 5.15)
        k.block(s * 15, 0, .17, 1.4, 24, 3.03, BRICK, tex='brick')
        k.block(s * 9, -12, .17, 12, 1.43, 3.03, BRICK, tex='brick')
        for i in range(12):
            k.block(s * 15, i * 2 - 11, 3.12, 1.38, 1.24, .78, MARBLE)
            if i < 6:
                k.block(s * (3.94 + i * 2), -12, 3.12, 1.21, 1.38, .78, MARBLE)
        for y in (-11.5, 11.5):
            k.drum(s * 15, y, .13, 2.46, 5.8, BRICK, n=8)
            k.drum(s * 15, y, 5.76, 2.54, .55, WHITE, n=8)
            k.drum(s * 15, y, 6.31, 2.82, 3.8, SLATE, .28, 8)
            k.drum(s * 15, y, 10.1, .24, .97, BRASS)
        for u in range(2):
            k.cypress(s * (11.6 + .41 * u), -6 + 12 * u, .19, 7.5 + (s + u) * 1.45)
    k.block(0, 12, .16, 30, 1.43, 3.07, BRICK, tex='brick')
    k.steps(0, -5.1, .19, 6, n=3, rise=.47)
    k.opening(0, -2.15, 1.6, 3.34, 4.41, True)
    k.arch(0, -11.75, .12, 7.02, 5.9, 3.54, WHITE)
    k.block(0, -11.75, 6.17, 7.38, 3.95, .6, MARBLE)
    k.arch(0, -11.75, 6.75, 4.08, 3.56, 2.72, WHITE)
    k.drum(0, -11.75, 7.7, 1.11, 1.47, BRASS, .44)
    k.drum(0, -11.75, 10.39, 2.92, 3.36, SLATE, .21, 8)


def eaves(k, width, depth, pitch, color, hip=.61, sweep=.98):
    """A concave tile roof with kicked-up corners, hip rolls and a crest."""
    def point(s, t, u, v):
        x = width * .5 * u * (1 - (1 - hip) * v)
        y = depth * .5 * (1 - v)
        z = pitch * (.54 * v + .46 * v * v) + sweep * abs(u)**4 * (1 - .65 * v)
        return (s * x, t * y, z)
    for t in (-1, 1):
        for i in range(8):
            a, b = (i - 4) * .25, (i - 3) * .25
            q, p = point(1, t, a, 0), point(1, t, b, 0)
            k.beam(q, p, .18, tint(color, 1.33), n=5)
            for j in range(3):
                v, w = j / 3, (j + 1) / 3
                panel = [point(1, t, a, v), point(1, t, b, v),
                         point(1, t, b, w), point(1, t, a, w)]
                k.face(panel if t < 0 else panel[::-1], tint(color, 1 + .08 * (i % 2)), 'slate')
        for s in (-1, 1):
            for j in range(3):
                v, w = j / 3, (j + 1) / 3
                k.beam(point(s, t, 1, v), point(s, t, 1, w), .19, tint(color, 1.47), n=5)
                if t < 0:
                    panel = [point(s, -1, 1, v), point(s, 1, 1, v), point(s, 1, 1, w)]
                    if j < 2:
                        panel.append(point(s, -1, 1, w))
                    k.face(panel if s > 0 else panel[::-1], tint(color, .87), 'slate')
    x = width * hip * .53
    k.beam((-x, 0, pitch), (x, 0, pitch), .34, tint(color, 1.57), n=6)
    for s in (-1, 1):
        k.beam((s * x, 0, pitch), (s * (x + .58), 0, pitch + .76), .25, BRASS, .12, 5)


def hall(k, w, d, h, roof=TILE, post=VERMILION, plaster=WHITE, hip=.61):
    k.block(0, 0, 0, w + 1.2, d + .94, .63, STONE)
    k.block(0, .36, .62, w - .58, d - .9, h - .59, plaster)
    k.block(0, 0, h - .49, w + 1, d + .95, .53, WOOD)
    k.block(0, 0, h - .27, w + 1.3, d + 1.22, .17, tint(post, 1.19))
    bays = 5 if w > 11 else 3
    for i in range(bays + 1):
        x = (i / bays - .5) * (w - .7)
        for s in (-1, 1):
            k.block(x, s * (d / 2 - .14), .52, .47, .47, h - .72, post, tex='wood')
            k.block(x, s * d / 2, h - .96, .94, .72, .52, tint(post, 1.16))
        if i < bays:
            x += (w - .7) / bays / 2
            k.block(x, -d / 2 + .77, .74, w / bays * .85, .15, h - 1.6, WOOD)
            if i != bays // 2:
                with k.local(light=.24):
                    k.block(x, -d / 2 + .68, h * .37, w / bays * .63, .12, h * .39, 'e7c393')
                k.block(x, -d / 2 + .59, h * .37, .12, .12, h * .42, WOOD)
    with k.local(z=h):
        eaves(k, w + 2.84, d + 2.59, min(w, d) * .5, roof, hip, min(.92, d * .14))


def seowon(k):
    terrace(k, 32, 26, 'bca582')
    k.block(0, 6.2, .18, 32, 13.5, 3.8, 'a8a298', (30.3, 12), 'brick')
    k.block(0, 8.1, 3.92, 22, 9.8, 3.1, STONE, (20.8, 9.1), 'brick')
    with k.local(0, 8, 6.98):
        hall(k, 14, 6.8, 5.15, '405169')
    k.steps(0, .51, 3.91, 6.6, 4, .77)
    with k.local(0, -.55, 3.68):
        hall(k, 16, 5.65, 5.33, '354657', 'a13823')
    k.block(0, -2.12, .23, 18, 4.2, 3.49, 'afa494', (17.73, 4), 'brick')
    k.steps(0, -9.06, .26, 8, 6, .58)
    for s in (-1, 1):
        with k.local(s * 11.7, -5.14, .29, s * -pi / 2):
            hall(k, 9.2, 4.4, 3.91, '444e55', '88442b')
        pine(k, s * 12.66, 7.8, 3.97, 9.7 if s < 0 else 7.34)
        k.block(10.1 * s, -12, .21, 11.54, .72, 1.67, STONE, tex='brick')
        k.block(10.1 * s, -12, 1.8, 11.88, .98, .53, SLATE)
    k.drum(-6.5, -10, .27, 3.1, .23, '75806e', n=15, squash=.49)
    k.drum(-6.5, -10, .49, 2.72, .11, '568f96', n=15, squash=.46)
    for s in (-1, 1):
        k.block(s * 3.2, -12, .24, .55, .55, 4.12, VERMILION)
    k.block(0, -12, 4, 8.2, .64, .73, WOOD)
    with k.local(0, -12, 4.71):
        eaves(k, 9, 3.4, 1.39, TILE)


def acropolis(k):
    # The terraced audience faces the lower stage, away from the hilltop temple.
    k.bank(19, 15, 'd1ae77', False)
    for i in range(29):
        a = tau * i / 29
        k.stone((13.1 * cos(a) - 1.74, 5 + 6.25 * sin(a), .66), 2.87,
                k.brush.choice(['b48760','c6a67c','d5b279']), 1.8 + .76 * sin(a), 6)
    k.block(-1.7, 5, -.41, 27, 13.3, 8.5, 'bd936a', (24, 12), 'rock')
    for i in range(3):
        k.block(-1.7, 5, 7.76 + .52 * i, 25 - i, 13.4 - .68 * i, .61, MARBLE)
    with k.local(-1.7, 5, 9.2):
        k.hall(0, 0, 19.6, 9.3, 7.72, 'bd5832', .13)
        for s in (-1, 1):
            for i in range(3):
                k.column(s * 9.36, -2.24 + i * 2.17, 1.17, 7.76, .53)
    for i in range(7):
        r = 4.36 + i * 1.29
        k.ring(-3.8, -11, .06, r, 1.33, .58 + .87 * i, MARBLE if i % 2 else 'dbcdb1',
               n=19, squash=.78, arc=pi)
        for s in (-1, 1):
            k.block(-3.8 + s * (r - .65), -11, .06, 1.35, .26, .58 + .87 * i, STONE)
    # Cast bronze votive on the upper gallery, with lance and round shield.
    k.block(9.16, 3.7, 8.27, 2.34, 2.21, 2.35, STONE)
    with k.local(9.16, 3.7, 10.6, finish='patina'):
        k.turn((0, 0, 0), [(.86, 0, '526954'), (.47, 2.31, '6d9380'),
                           (.84, 3.61, '629981'), (.26, 4, '568271')], 8)
        k.oval(0, 0, 4.31, .5, .51, .68, '618a77')
        k.block(0, 0, 4.79, .31, 1.44, .6, BRASS)
        k.beam((.82, -.67, 2.5), (.82, -1.12, 2.5), 1.25, '598170', n=12)
        k.beam((-1, 0, 0), (-1, 0, 7), .11, BRASS, n=4)
        k.beam((-.63, 0, 3.35), (-1, 0, 2.65), .21, '628c68', n=5)
    k.drum(-3.8, -11, .12, 3.25, .33, 'c48b58', n=16, squash=.62)
    k.block(-3.8, -13.2, .05, 12.42, 2.1, .92, STONE)
    k.steps(10.69, -8.83, .08, 6.95, 11, .72)
    k.block(11.5, .33, 7.66, 6.5, 4.21, .66, MARBLE)
    for i in range(4):
        k.column(9.08 + i * 1.57, -.74, 8.25, 4.32, .36)
    k.roof(11.47, .32, 12.43, 6.96, 4.07, 1.7, 'da7843')
    k.cypress(14.67, 5.67, .07, 10)
    k.cypress(14.07, -6.73, .07, 6.26)
    k.cypress(-15.8, -4.92, .03, 8.4)



def wheel(k, x, y, z, radius, spokes):
    """Spoked wheel on the XZ plane, rim centered on the axle."""
    for i in range(spokes):
        a, b = tau * i / spokes, tau * (i + 1) / spokes
        tip = (x + radius * cos(a), y, z + radius * sin(a))
        k.beam(tip, (x + radius * cos(b), y, z + radius * sin(b)), .2, WOOD, n=4)
        k.beam((x, y, z), tip, .11, OAK, n=4)
        if radius > 2:
            k.beam((tip[0], y - .54, tip[2]), (tip[0], y + .54, tip[2]), .27, OAK, n=4)
    k.beam((x, y - .87, z), (x, y + .8, z), .34, BRASS, n=7)


def lantern(k, x, y, z):
    k.drum(x, y, z, .12, 1.05, WOOD)
    with k.local(light=1.13):
        k.oval(x, y, z, .53, .53, .68, 'ed5329')
    for dz in (.56, -.68):
        k.drum(x, y, z + dz, .29, .14, BRASS)


def jokamachi(k):
    terrace(k, 32, 27, 'aea393')
    k.block(-1, 5.9, .14, 16, 12.4, 3.51, '827b73', (13, 10.1), 'brick')
    for j in range(3):
        with k.local(-1, 5.9, 3.65 + 4.98 * j):
            hall(k, 12 - j * 2.6, 8.9 - j * 1.82, 4.45, IRON, '5e4537', WHITE, .67)
    k.block(0, -7.34, .24, 32.1, 3.8, .18, '45778b')
    for s in (-1, 1):
        k.block(0, -7.34 + s * 1.8, .27, 32, .41, .48, STONE)
        k.block(s * 2.14, -7.36, 1.34, .27, 5.8, .29, VERMILION)
    for i in range(-4, 5):
        k.block(0, -7.33 + i * .66, .53, 4.68, .63, .41 - i * i * .017, OAK)
        if i % 2 == 0:
            for s in (-1, 1):
                k.block(s * 2.14, -7.33 + i * .66, .55, .32, .31, 1.43, VERMILION)
    for i, (x, y, angle) in enumerate([(-12, 7, -pi/2), (10.6, 7, pi/2),
                                       (-11.6, -1.8, -.12), (10.6, -1.8, .12),
                                       (-8.7, -11.49, 0), (8.7, -11.49, 0)]):
        with k.local(x, y, .26, angle):
            h = 4.1 + (i % 3) * .36
            hall(k, 9.6, 4.1, h, '39465a', WOOD, 'b58a60', .86)
            for j in range(5):
                k.block((j - 2) * 1.28, -2.43, 1.97, 1.2, .13, h - 2.63, '24466b', tex='cloth')
            lantern(k, 3.66, -2.6, h - 1.46)
    wheel(k, -8.4, -6.78, 3.32, 3.17, 13)
    k.beam((4, -3.1, .22), (4.4, -2, 5.9), .53, WOOD, .27)
    for i in range(7):
        a = i * 2.4
        u, v, h = 4.2 + 1.7 * cos(a), -2 + 1.8 * sin(a), 5.7 + .28 * i
        k.beam((4.27, -2.37, 3.6), (u, v, h), .22, WOOD, n=5)
        k.oval(u, v, h, 1.81, 1.6, 1.23, ['e59998', 'ffc6b4', 'efaabe'][i % 3], 7, .22)


def chidao(k):
    terrace(k, 33, 29, 'b6925a')
    k.block(0, 6.45, .16, 25, 13.82, 5.51, 'ad7744', (22, 11.43), 'brick')
    with k.local(0, 6.23, 5.62):
        hall(k, 19.65, 8.53, 6.5, IRON, '8e311c', 'b4834f', .49)
    k.steps(0, -6.78, .2, 8.08, 9, .61)
    for j in range(5):
        k.block(0, -13.74 + 1.53 * j, .25, 8.54, 1.45, .25, STONE)
    for x in (-11, -5):
        k.flag(x, 1.17, 5.64, 8.35, IRON)
    for x, y, h in [(11, -2.41, 14.22), (14, 6.4, 17.51)]:
        k.turn((x, y, .22), [(3.33, 0, BRICK), (3.85, 4, '924122'), (2.06, 7, BRICK),
                              (1.44, h, '583328'), (1.74, h + .65, '462921')], 10, 'brick')
        k.drum(x, y, .88 + h, 1.26, .02, INK)
        for u, r in [(h - .53, 1.71), (h * .67, 2), (6.78, 2.5), (3.4, 3.92)]:
            k.drum(x, y, u, r, .51, '7b542d')
        k.opening(x, y - 3.79, .36, 2.12, 2.85, True)
        with k.local(light=1.83):
            k.oval(x, y - 3.93, 1.4, .79, .26, 1.25, 'ff8421')
    with k.local(-10.65, -7.04, .32):
        for x in (-3.74, 3.74):
            for s in (-1, 1):
                k.beam((x, s * 3.29, 0), (x, 0, 10), .41, OAK, n=5)
            k.block(x, 0, 5.03, .64, 3.5, .58, WOOD)
        k.block(0, 0, 9.38, 10, .9, .84, WOOD)
        k.beam((-3.77, 0, 3.6), (3.74, 0, 3.6), .52, WOOD)
        wheel(k, 3.63, -.67, 3.51, 2.63, 10)
        for x in (-1.35, 1.35):
            k.drum(x, -.62, 2.33, .13, 7.48, 'c49052', n=4)
            k.block(x, -.57, 1.73, .16, 2.25, 1.8, BEAM)
        k.block(0, -.63, 1.8, 5.78, 2.04, 1.66, STONE)
    for j in range(7):
        k.block(7.7 + (j % 2) * 4.53, -12.22 + 1.95 * ((j // 2) % 2),
                .24 + (j // 4) * 1.6, 4.32, 1.79, 1.58, 'af9c83' if j % 2 else STONE)


def westmarket(k):
    terrace(k, 34, 28, 'd2af78')
    k.drum(0, 4, .22, 9.22, .72, MARBLE, n=8)
    for i, r in enumerate([7.6, 5.23]):
        with k.local(0, 4, .92 + 7.59 * i):
            k.drum(0, 0, 0, r - 1.29, 5.63, 'a84a2e', n=8)
            for j in range(8):
                angle = j * tau / 8
                with k.local(angle=angle):
                    k.block(0, -r, .13, .52, .52, 5.93, VERMILION)
                    k.block(0, -r, 4.92, 1.31, 1.3, .73, BRASS)
                with k.local(angle=angle + pi / 8):
                    k.block(0, -r * .94 + 1.32, .69, r * .5, .19, 3.71, WOOD)
                    k.block(0, -r * .94 + 1.19, 1.94, r * .41, .13, 1.78, 'eca851')
                    lantern(k, 0, -r * 1.12, 5.04)
                k.beam(((r + 1.52) * cos(angle), (r + 1.52) * sin(angle), 6.59),
                       (.92 * cos(angle), .92 * sin(angle), 9.43), .18, BRASS, n=5)
            k.turn((0, 0, 5.61), [(r + .44, 0, WOOD), (r + 1.76, .39, SEA),
                                     (r + 1.76, .63, '569497'), (r * .63, 1.79, SEA),
                                     (.95, 3.82, '245e6b')], 8, 'slate')
    with k.local(finish='gilt'):
        k.turn((0, 4, 17.81), [(1, 0, BRASS), (.75, 1.06, BRASS), (.94, 1.43, BRASS),
                              (.55, 2.31, BRASS), (.05, 4.1, BRASS)], 8)
    for s in (-1, 1):
        with k.local(12.83 * s, 6, .26, s * -pi / 2):
            hall(k, 12.3, 4.52, 5.2, TILE, VERMILION)
        for j, color in enumerate(['d76130', '27538b', 'd79526']):
            with k.local(11.4 * s, -2.62 - j * 3.55, .28, -s * pi / 2):
                k.block(0, -1.4, 0, 3.17, 1.72, 1.19, BEAM)
                for sign in (-1, 1):
                    k.block(1.48 * sign, 1.6, 0, .24, .27, 4.7, BEAM)
                    k.block(1.48 * sign, -2.64, 0, .24, .27, 3.33, OAK)
                    k.drum(.68 * sign, -1.56, 1.2, .49, .89, MARBLE, .33, 7)
                for i in range(5):
                    u = -1.72 + .69 * i
                    k.face([(u, -2.97, 3.3), (u + .69, -2.97, 3.3), (u + .69, 2, 4.8),
                            (u, 2, 4.8)], WHITE if i % 2 else color, 'cloth')
        k.block(10.8 * s, -12.24, .14, 10.74, 1.25, 2.56, WHITE, tex='brick')
        k.block(10.8 * s, -12.24, 2.59, 11.13, 1.56, .55, TILE)
        k.block(4.8 * s, -12.24, .17, .76, .76, 7.22, VERMILION)
        lantern(k, 3.52 * s, -12.48, 4.67)
    k.block(0, -12.24, 5.55, 12.8, .8, .81, VERMILION)
    k.block(0, -12.24, 6.32, 12.11, .85, .28, BRASS)
    with k.local(0, -12.24, 6.6):
        eaves(k, 13.3, 4.17, 2.47, SEA)


def precinct(k, number):
    models = {301: lavra, 302: seowon, 303: acropolis,
              304: jokamachi, 305: chidao, 306: westmarket}
    models[number](k)
