"""Retouch the R2 military figures in the same normalized bind frame as tailor.py.

    python military.py <R2-directory> <output-directory> [id ...]

Requires NumPy. Reads gallery and field tiers, writes only refined variants.
The source gallery defines each pair's weapon frame. Never overwrite R2.
"""
import argparse
from functools import lru_cache
import json
from math import cos, pi, sin, tau
from pathlib import Path
import struct

import numpy as np

# Normalized Blender coordinates: X to the left of the wearer, -Y forward, Z up.
BASIS = np.array([[-1., 0, 0], [0, 0, 1.], [0, -1., 0]])
S = 1.75 / 10
X, Y, Z = np.eye(3)
HEAD, BACK, HIP, HAND = 'spine.006', 'spine.003', 'spine', 'hand.R'
GUNS = ('infantry', 'ranger', 'specops')
QIN = 'qin_crossbow'
MAIL = {
    # R2 mass, lacquer, lacing, studs
    QIN: (74, '303036', 'a72920', 'cf9b55'),
    'hatamoto_samurai': (73, '24354b', '55627a', 'c7a156'),
    'wuju_guard': (76, '46392f', '8a6328', 'cca151'),
    'praetorian_guard': (87, '859397', '633452', 'd9ae6b'),
    'persian_immortal': (72, '9e6428', '732c21', 'e2bf74'),
}
DTYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDTH = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def unit(v):
    return v / max(1e-9, np.linalg.norm(v))


def blend(t):
    t = min(1, max(0, t))
    return t*t*(3 - 2*t)


@lru_cache(None)
def rgb(color):
    a = np.asarray(tuple(bytes.fromhex(color))) / 255.
    return np.where(a <= .04045, a/12.92, ((a+.055)/1.055)**2.4) * 65535


def weights(z):
    for i, (a, b) in enumerate(zip([.968, 1.075, 1.17], [1.075, 1.17, 1.29])):
        if z < b:
            t = blend((z-a)/(b-a))
            return {HIP if not i else 'spine.00'+str(i): 1-t, 'spine.00'+str(i+1): t}
    return BACK


def hem(x, z):
    t = blend((x+.108)/.216)
    a = blend((1.017-z)/.37) * (.565 + .24*min(1, abs(x)/.20))
    return {HIP: 1-a, 'thigh.L': t*a, 'thigh.R': (1-t)*a}


def shin(side, t):
    i = int(t >= .5)
    a = blend((2*t-i-.23)/.76)
    l = 'shin.' + side
    return {(l+'.001' if i else l): 1-a, ('foot.'+side if i else l+'.001'): a}


def sections(n, k, wrap=False):
    return [(i*k+j, i*k+(j+1)%k, (i+1)*k+(j+1)%k, (i+1)*k+j)
            for i in range(n-1) for j in range(k if wrap else k-1)]


def catmull(points, steps):
    a = np.asarray(points)
    path = np.concatenate((a[:1], a, a[-1:]), axis=0)
    out = []
    for i in range(len(a)-1):
        a0, b, c, d = path[i:i+4]
        for j in range(steps):
            t = j/steps
            out.append(.5*(2*b+(c-a0)*t+(2*a0-5*b+4*c-d)*t*t+(3*(b-c)+d-a0)*t**3))
    return np.array(out+[a[-1]])


class Figure:
    def __init__(self, file):
        b = file.read_bytes()
        self.id, self.low = file.stem, file.parent.name == 'field'
        assert b[:4] == b'glTF' and len(b) == struct.unpack_from('<I', b, 8)[0]
        n = struct.unpack_from('<I', b, 12)[0]
        self.doc = j = json.loads(b[20:20+n])
        self.data = []
        for a in j['accessors']:
            v = j['bufferViews'][a['bufferView']]
            self.data.append(np.frombuffer(b, DTYPES[a['componentType']], a['count']*WIDTH[a['type']],
                                          28+n+v['byteOffset']).copy().reshape(a['count'], -1))
        primitive = j['meshes'][0]['primitives'][0]
        assert list(primitive['attributes'].values()) == list(range(6)) and primitive['indices'] == 6
        nodes = [j['nodes'][ix] for ix in j['skins'][0]['joints']]
        self.names = [n['name'].removeprefix('DEF-') for n in nodes]
        self.bone = {k: i for i, k in enumerate(self.names)}
        self.rest = np.array([n['translation'] for n in nodes]) @ BASIS * S
        self.p = self.data[0] @ BASIS * S
        self.c, self.j, self.w, self.a = self.data[2:6]
        self.f = self.data[6].reshape(-1, 3)
        self.primary = np.array(self.names)[self.j[:, 0]]
        self.keep = np.ones(len(self.p), bool)
        self.pts, self.faces, self.tints, self.skin, self.mats = [], [], [], [], []

    def paint(self, mask, color, factor=1., metallic=None):
        intensity = np.asarray(factor)
        value = rgb(color)*intensity if intensity.ndim == 0 else rgb(color)*intensity[mask, None]
        self.c[mask, :3] = np.clip(value, 0, 65535).astype('u2')
        if metallic is not None:
            self.a[mask, 0] = metallic

    def mesh(self, points, polygons, tint, bone, metal=0, flip=False):
        xyz = np.asarray(points)
        offset = len(self.pts)
        for poly in polygons:
            for j in range(1, len(poly)-1):
                a, b, c = poly[0], poly[j], poly[j+1]
                self.faces.append((offset+a, offset+(c if flip else b), offset+(b if flip else c)))
        self.pts.extend(xyz)
        if callable(bone):
            self.skin.extend(map(bone, xyz))
        else:
            self.skin.extend([bone]*len(xyz))
        if isinstance(tint, str):
            self.tints.extend([rgb(tint)]*len(xyz))
        else:
            self.tints.extend(tint)
        self.mats.extend([metal]*len(xyz))

    def tube(self, line, r, color, bone, m=0, n=7, squeeze=1., up=None, close=False):
        pt = np.asarray(line)
        rr = np.broadcast_to(r, (len(pt),))
        vec = np.gradient(pt, axis=0)
        normal = up
        rings = []
        for p, v, radius in zip(pt, vec, rr):
            v = unit(v)
            if normal is None or abs(v @ normal) > .98:
                normal = Z if abs(v[2]) < .9 else Y
            normal = unit(normal-v*(normal @ v))
            right = np.cross(v, normal)
            rings.extend(p+radius*(normal*cos(t*tau/n)*squeeze+right*sin(t*tau/n)) for t in range(n))
        quads = sections(len(pt), n, True)
        if close:
            quads.extend([tuple(reversed(range(n))), tuple(range(len(rings)-n, len(rings)))])
        self.mesh(rings, quads, color, bone, m)

    def box(self, p, dims, color, bone, m=0, axes=None):
        basis = np.eye(3) if axes is None else np.array(axes)
        x, y, z = np.array(dims)/2
        b = min(x, y, z)*.24
        loop = [(x-b, -y), (x, b-y), (x, y-b), (x-b, y),
                (b-x, y), (-x, y-b), (-x, b-y), (b-x, -y)]
        if self.low:
            loop = [(x, -y), (x, y), (-x, y), (-x, -y)]
        levels = [(-z, 1), (b-z, 0), (z-b, 0), (z, 1)] if not self.low else [(-z, 0), (z, 0)]
        pts = [(u*(1-b/x*k), v*(1-b/y*k), w) for w, k in levels for u, v in loop]
        n = len(loop)
        faces = sections(len(levels), n, True) + [tuple(reversed(range(n))), tuple(range(len(pts)-n, len(pts)))]
        self.mesh(p+np.array(pts)@basis, faces, color, bone, m, np.linalg.det(basis) < 0)

    def finish(self, dest):
        verts = np.array(self.pts)
        idx = np.asarray(self.faces, int)
        normals = np.zeros_like(verts)
        a, b, c = verts[idx].transpose(1, 0, 2)
        norm = np.cross(b-a, c-a)
        length = np.linalg.norm(norm, axis=1)
        assert np.isfinite(verts).all()
        good = length > 1.e-11
        idx = idx[good]
        norm = norm[good]/length[good, None]
        for col in idx.T:
            np.add.at(normals, col, norm)
        d = np.linalg.norm(normals, axis=1)
        normals[d < 1.e-8] = Z
        normals /= np.linalg.norm(normals, axis=1)[:, None]
        joints, masses = np.zeros((2, len(verts), 4), dtype='u1')
        for i, row in enumerate(self.skin):
            if isinstance(row, str):
                joints[i, 0], masses[i, 0] = self.bone[row], 255
            else:
                pairs = sorted(((wt, self.bone[name]) for name, wt in row.items() if wt > 0), reverse=True)
                assert 0 < len(pairs) <= 4 and abs(sum(a[0] for a in pairs)-1) < .00001
                for j, (amount, k) in enumerate(pairs):
                    joints[i, j] = k
                    masses[i, j] = round(amount * 255)
                masses[i, 0] = int(masses[i, 0])+255-int(masses[i].sum())
        assert (masses.sum(1) == 255).all()
        colors = np.column_stack([np.clip(self.tints, 0, 65535), np.full(len(verts), 65535)])
        alloy = np.tile([0, 95, 0, 235], (len(verts), 1))
        alloy[:, 0] = self.mats
        extra = [verts @ BASIS.T / S, normals @ BASIS.T, colors, joints, masses, alloy]
        mask = self.keep[self.f]
        if not np.all(mask.all(1) | (~mask).all(1)):
            raise ValueError(f'{self.id}: partial component removal')
        remap = np.cumsum(self.keep)-1
        self.data[0][:] = self.p @ BASIS.T / S
        for i, x in enumerate(extra):
            self.data[i] = np.vstack((self.data[i][self.keep], np.asarray(x, self.data[i].dtype)))
        # The bind frame includes a reflection, so reverse new triangles once.
        self.data[6] = np.vstack((remap[self.f[mask.all(1)]], idx[:, ::-1]+self.keep.sum())).reshape(-1, 1)
        self.doc['accessors'][6]['componentType'] = 5123 if len(self.data[0]) <= 65535 else 5125
        assert self.data[6].max() < len(self.data[0])
        buf = bytearray()
        for a, block in zip(self.doc['accessors'], self.data, strict=True):
            block = np.asarray(block, dtype=DTYPES[a['componentType']])
            assert np.isfinite(block).all()
            v = self.doc['bufferViews'][a['bufferView']]
            a['count'] = len(block)
            if 'min' in a:
                a.update(min=block.min(0).tolist(), max=block.max(0).tolist())
            v.update(byteOffset=len(buf), byteLength=block.nbytes)
            buf.extend(block.tobytes())
            buf.extend(b'\0'*(-len(buf)%4))
        self.doc['buffers'][0]['byteLength'] = len(buf)
        doc = json.dumps(self.doc, ensure_ascii=False, separators=(',', ':')).encode()
        doc += b' '*(-len(doc)%4)
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(doc)+len(buf), len(doc), b'JSON')
                         + doc + struct.pack('<I4s', len(buf), b'BIN\0') + buf)
        print(f'{self.id} {dest.parent.name}: {len(self.p):,} -> {len(self.data[0]):,} vertices, '
              f'{len(self.f):,} -> {len(self.data[6])//3:,} triangles')



def head_center(fig):
    # Use the rim plane, avoiding the reduced field rig's stripped eye bones.
    mask = (fig.primary == HEAD) & (fig.a[:, 1] == 95)
    if fig.id == QIN:
        mask &= fig.a[:, 0] == 180
        top = fig.p[mask, 2].max()
        return np.array([0., fig.rest[fig.bone[HEAD], 1]-.008, top-.132])
    mask &= (fig.p[:, 2] > 1.69) & (np.abs(fig.p[:, 1]) < .219)
    return np.array([0., -.066, fig.p[mask, 2].max()-.132])


def qin_helmet(fig):
    # A small bronze socket and a weighted horsehair tuft replace the vertical fan.
    h = head_center(fig)
    mask = (fig.primary == HEAD) & (fig.a[:, 1] == 95)
    scarlet = mask & (fig.a[:, 0] == 0) & (fig.c[:, 0] == 20281)
    fig.keep[scarlet] = False
    metal = mask & (fig.a[:, 0] == 180)
    x, y, z = (fig.p-h).T
    fig.paint(metal & (z > -.023), 'ad763b', .86 + .09*np.cos(atan_grid(x, y)*16), 119)
    # Recolor the temple flaps and tuck their outer edges under the cheek guards.
    t = np.clip((-z-.01)/.066, 0, 1)
    fig.p[metal, 0] *= (1-.105*t[metal])
    fig.paint(metal & (z < -.023), '483929', 1., 82)
    n = 6 if fig.low else 12
    fig.tube(h+np.array([[0, .008, .122], [0, .008, .152], [0, .008, .164]]),
             [.031, .023, .012], 'be873f', HEAD, 135, n, close=True)
    def curtain(a, v, d=0):
        return h+np.array([( .122+d+.015*v*v)*sin(a), -(.135+d+.031*v*v)*cos(a),
                           -.001-.163*v+.031*max(0, cos(a))**2])
    arc = np.linspace(1.08, tau-1.08, 13 if fig.low else 25)
    for i in range(3):
        points = [curtain(a, v, d) for v, d in [(i/3, 0), ((i+1)/3, .007)] for a in arc]
        fig.mesh(points, sections(2, len(arc)), '323036' if i%2 else '3b3634', HEAD, 98, True)
        fig.tube([curtain(a, (i+1)/3, .007) for a in arc],
                 .004 if i < 2 else .006, '90271b' if i < 2 else 'a47638', HEAD, 60, 3 if fig.low else 5)
    for u in (arc[0], arc[-1]):
        fig.tube([curtain(u, v, .006) for v in [0, .5, 1]], .006, 'bc8535', HEAD, 142, 5)
    if not fig.low:
        for a in arc[1:-1:2]:
            for j in range(3):
                u = np.array([sin(a), -cos(a), 0])
                point = curtain(a, (j+.79)/3, .007)
                fig.tube([point, point+.004*u], .004, 'ce9845', HEAD, 157, 5, close=True)
        for a in np.linspace(0, tau, 9)[:-1]:
            pts = [(h[0]+w*sin(a), h[1]-d*cos(a), h[2]+z)
                   for z, w, d in [(.011, .117, .133), (.033, .116, .13),
                                   (.066, .101, .113), (.104, .077, .09), (.13, .037, .041)]]
            fig.tube(catmull(pts, 2), .0027, 'd59d5b', HEAD, 135, 4)
    path = h+np.array([[0, .009, .154], [0, .045, .178], [0, .112, .154],
                       [0, .159, .073], [0, .196, -.018], [0, .239, -.07]])
    for i in range(3 if fig.low else 9):
        dx = (i-(1 if fig.low else 4)) * (.022 if fig.low else .008)
        path2 = path.copy()
        path2[:, 0] += dx*np.array([.34, .78, 1., .84, 1.13, 1.07])
        path2[:, 2] += sin(3.8*i)*np.array([0., .006, .011, .012, .017, .037])
        pts = catmull(path2, 1 if fig.low else 3)
        radii = np.interp(np.linspace(0, 1, len(pts)), [0., .18, .54, .8, 1.],
                          [.017, .026, .021, .025, .001])
        fig.tube(pts, radii, ['8d160e', 'a12315', 'b42918', '791810'][i%4],
                 HEAD, n=4 if fig.low else 6, squeeze=.72, up=X)


def atan_grid(x, y):
    return np.arctan2(x, -y)


def armor(fig):
    mass, coat, lace, gold = MAIL[fig.id]
    qin = fig.id == QIN
    if qin:
        qin_helmet(fig)
    narrow = 1+.002*(mass-50)
    # R2 reference profile sampled on normalized coordinates to ensure that the
    # lames and their laces receive the same interpolated spine weights as cloth.
    knots = [1.01, 1.083, 1.22, 1.32, 1.394, 1.426]
    def surface(z, a, lift):
        y = np.interp(z, knots, [-.03, -.03, -.025, -.024, -.02, -.018])
        w = np.interp(z, knots, [.177, .166, .19, .208, .203, .177])
        d = np.interp(z, knots, [.132, .115, .121, .133, .107, .095])
        return np.array([(narrow*w+lift)*sin(a), y-(d+lift)*cos(a), z])
    x, y, z = fig.p.T
    near_body = (np.char.startswith(fig.primary, 'spine') & (z > 1.067) & (z < 1.408)
                 & (np.abs(x) < .24) & (fig.a[:, 1] == 95) & (fig.a[:, 0] == 0))
    if qin:
        fig.paint(near_body & (np.hypot(x, y+.025) < .209), '70251e')
        # Keep gold piping subtle so the highly saturated waist does not dominate.
        fig.paint((fig.a[:, 0] == 180) & (fig.a[:, 1] == 95) & (z < 1.49)
                  & (z > .48) & (fig.c[:, 0] > 24500), '975329', 1., 93)
    rows, cols = (4, 12) if fig.low else (6, 22)
    skin = lambda p: weights(p[2])
    for i in range(rows):
        z0, z1 = 1.074+i*.33/rows, 1.074+(i+1)*.33/rows
        for j in range(cols):
            a = tau*(j+.5)/cols
            t = (pi-.076)/cols
            if fig.low:
                coords = [(z0+.005, a-t, .022), (z0+.005, a+t, .022),
                          (z1, a-t, .018), (z1, a+t, .018)]
                tint = [1.15, .88, .71, .62]
                quads = [(0, 1, 3, 2)]
            else:
                coords = [(zz, a+u*t, d+.003*(1-abs(u))) for zz, d in [
                    (z0+.005, .026), (z0+.011, .025), (z1-.003, .021)] for u in [-1, 0, 1]]
                tint = [.72, .86, .71, 1.16, 1.45, 1.06, .77, .96, .73]
                quads = sections(3, 3)
            shade = 1.+.09*cos(j*3.25+i*1.8)
            fig.mesh([surface(*w) for w in coords], quads,
                     np.outer(tint, rgb(coat)*shade), skin, 92)
            if not fig.low:
                # Short stitches preserve broken highlights at oblique angles.
                dot = surface(z0+.021, a-.53*t, .027)
                n = np.array([sin(a), -cos(a), 0])
                fig.tube([dot, dot+n*.003], .004, gold, skin, 118, 4, close=True)
                fig.tube([surface(z0+.012, a+.58*t, .027), surface(z0+.037, a+.58*t, .024)],
                         .0035, lace, skin, n=4)
        steps = 15 if fig.low else 33
        fig.tube([surface(z0, a, .023) for a in np.linspace(0, tau, steps)],
                 .005, lace if i != rows-1 else gold, skin, 32, 3 if fig.low else 5)
    if qin:
        for level in range(3):
            r = .111-.01*level
            line = [[r*sin(a), -.037-(r+.006)*cos(a), 1.426+.021*level-.024*cos(a)]
                    for a in np.linspace(0, tau, 11 if fig.low else 28)]
            fig.tube(line, .017, '812018' if level<2 else 'ac3327', BACK, 0, 4 if fig.low else 7)
        # The split red tunic peeks out under linked lower panels.
        waist = ((fig.a[:, 1] == 95) & (z > .655) & (z < 1.013) & (np.abs(x) < .315)
                 & (np.hypot(x, y+.022) > .15) & (np.char.startswith(fig.primary, 'thigh')
                 | (fig.primary == HIP)) & (fig.a[:, 0] == 0))
        fig.paint(waist & (z < .774), '9b291b', 1.+.15*np.cos(atan_grid(x, y+.022)*21))
        def fold(t, a, o=0):
            return np.array([(.212+.065*t+o)*sin(a), -.022-(.162+.07*t+o)*cos(a),
                             1.006-.24*t-.014*t*cos(a*3)])
        lower = lambda p: hem(p[0], p[2])
        for j in range(14):
            a, t = tau*(j+.5)/14, (pi-.176)/14
            pt = [fold(v, a+t*u, d) for v, d in [(0, .001), (.53, .013), (1, .012)]
                  for u in [-1, 0, 1]]
            fig.mesh(pt, sections(3, 3), np.outer([.6,.84,.73,.9,1.32,.91,.82,1.2,.8], rgb(coat)),
                     lower, 92, True)
            if not fig.low:
                for v in [.16, .46, .75, .983]:
                    fig.tube([fold(v, a+t*u, .006+.014*sin(v*2)) for u in [-1, 0, 1]],
                             .0048, lace if v<.97 else gold, lower, 67, 4)
                for v in [.36, .66, .93]:
                    for sign in [-1, 1]:
                        p = fold(v, a+t*.59*sign, .016)
                        d = np.array([sin(a), -cos(a), 0])
                        fig.tube([p-d*.003, p+d*.009], .0048, gold, lower, 105, 4, close=True)
        for q in (-1, 1):
            # Red laddered edges and fixed leather lames on the upper arms.
            side = 'L' if q > 0 else 'R'
            b = 'upper_arm.'+side
            s, e = fig.rest[[fig.bone[b], fig.bone['forearm.'+side]]]
            axis = unit(e-s)
            right = unit(np.cross(axis, -Y))
            front = np.cross(right, axis)
            for j in range(3):
                r = .109-.005*j
                def shoulder(t, a):
                    return s+(e-s)*t+r*(right*sin(a)+front*cos(a))
                ns = 8 if fig.low else 16
                angles = np.linspace(0, tau, ns+1)[:-1]
                t = .153+.183*j
                fig.tube([shoulder(t, a) for a in np.linspace(0, tau, ns+1)], .006, lace, b, 0, 4)
                if not fig.low:
                    for a in angles:
                        fig.tube([shoulder(t-.131, a), shoulder(t, a)], .0025, '2f2825', b, 48, 4)
                        mid = shoulder(t-.052, a+.13)
                        fig.tube([mid, mid+unit(mid-s-(e-s)*(t-.052))*.005], .004, gold, b, 131, 4, close=True)
        # A small hip-mounted tube, clear of the crossbow's stock throughout recoil.
        hip = np.array([-.244, -.064, .994])
        d = np.array([-.077, .06, -.292])
        fig.tube([hip, hip+d], [.054, .043], '804929', HIP, 0, 6 if fig.low else 12, close=True)
        for s in [.04, .18, .91]:
            fig.tube([hip+d*s, hip+d*(s+.05)], .056-s*.009, '4b2a1b', HIP, 42, 6 if fig.low else 12)



def straps(fig, coat, edge):
    # Two front leather braces and the folds of the turned collar.
    for side in [-1, 1]:
        def buckle(point, half, height):
            center = np.array(point)
            points = [center+np.array([side*x*half, -.013, zs*height])
                      for x, zs in [(-1, 1), (1, 1), (1, -1), (-1, -1), (-1, 1)]]
            fig.tube(points, .0045, 'b08a56', lambda p: weights(p[2]), 144, 4)
        path = np.array([[.126, -.133, 1.056], [.145, -.131, 1.166], [.163, -.146, 1.304],
                         [.167, -.118, 1.383], [.162, -.075, 1.422], [.158, -.008, 1.453],
                         [.144, .098, 1.431], [.122, .173, 1.392]])
        path[:, 0] *= side
        strip = [p+np.array([o, -.006 if o == 0 else 0, 0.]) for p in path for o in [-.026, 0, .026]]
        fig.mesh(strip, sections(len(path), 3), np.outer([.55, 1.22, .68]*len(path), rgb(coat)),
                 lambda p: weights(p[2]))
        if not fig.low:
            for s in [-1, 1]:
                fig.tube(path+np.array([s*.026, 0., 0.]), .0033, edge, lambda p: weights(p[2]), 0, 5)
            buckle(path[2], .026, .017)
        if fig.id != 'specops':
            pts = np.array([[.098, -.113, 1.468], [.114, -.153, 1.416], [.082, -.19, 1.334],
                            [.019, -.16, 1.385], [.059, -.14, 1.463], [.072, -.18, 1.402]])
            pts[:, 0] *= side
            fig.mesh(pts, [(i, 5, (i+1)%5) for i in range(5)],
                     np.outer([.7, 1., .88, .68, 1.09, 1.18], rgb('888054' if fig.id == 'infantry' else 'd9b87c')),
                     BACK, flip=side < 0)
            if not fig.low:
                fig.tube(pts[[1, 2, 3]], .004, coat, BACK, n=5)
        if fig.id == 'infantry':
            # Folded side pockets on both sides of the field pack.
            p = np.array([.18*side, .181, 1.17])
            fig.box(p, [.096, .104, .169], coat, BACK)
            fig.box(p+Z*.052+X*.016*side, [.092, .111, .055], edge, BACK)
        if fig.id == 'ranger':
            p = np.array([side*.176, -.14, .939])
            fig.box(p, [.117, .081, .167], '694326', HIP)
            fig.box(p-Y*.03+Z*.035, [.122, .05, .078], '8a542b', HIP)
            fig.box(p-Y*.053, [.022, .016, .149], '512f1d', HIP)
            if not fig.low:
                buckle(p-Y*.054, .011, .014)
        fig.box([side*.102, .27, 1.235], [.028, .016, .334], edge, BACK)
        if not fig.low:
            fig.box([side*.102, .285, 1.235], [.036, .013, .046], '8a6b3a', BACK, 124)
            fig.box([side*.102, .296, 1.235], [.022, .008, .031], coat, BACK)
    fig.box([0., .272, 1.327], [.307, .02, .131], coat, BACK)


def helmet(fig):
    tactical = fig.id == 'specops'
    h = head_center(fig)
    x, y, z = (fig.p-h).T
    mask = (fig.primary == HEAD) & (fig.a[:, 1] == 95)
    locks = ((fig.a[:, 1] == 119) & (z < .025) & (y > -.093))
    # Tuck the stray curls behind the helmet and tighten the nape.
    fig.p[locks] = h+(fig.p[locks]-h)*[.82, .79, .63]
    if tactical:
        mask &= (z >= -.025) & (y > -.15)
        fig.paint(mask, '726047', .9+.23*np.sin(x*81+z*66)*np.cos(y*123+z*45))
    else:
        mask &= (z > -.027) & (fig.c[:, 0] > 3950) & (fig.c[:, 1] > 1580)
        fig.paint(mask, '5d583d', .82+.12*np.cos(x*245)*np.sin(y*145+z*52), 35)
        # Trim the original thick brim and taper behind, leaving a small front visor.
        shrink = mask & (z < .016) & (np.hypot(x, y) > .11)
        fig.p[shrink, 0] *= .946
        fig.p[shrink, 1] -= .11*y[shrink]
        fig.p[shrink, 2] -= .007+.054*y[shrink]
        # A fitted cloth net follows the existing varying dome. Two counter-
        # rotating helices make a diamond weave, retained only on the near model.
        if not fig.low:
            for d in [-1, 1]:
                for i in range(16):
                    pts = []
                    for t in np.linspace(.0, 1., 11):
                        a = tau*i/16+d*t*.962
                        w = np.interp(t, [0., .13, .38, .62, .87, 1.], [.125, .12, .108, .088, .058, .009])
                        s = np.interp(t, [0., .13, .38, .62, .87, 1.], [.146, .138, .125, .102, .069, .012])
                        z0 = np.interp(t, [0., .13, .38, .62, .87, 1.], [.004, .03, .063, .094, .122, .139])
                        pts.append(h+np.array([w*sin(a), -s*cos(a), z0]))
                    fig.tube(pts, .0025 if d == 1 else .0023, '887a52' if d == 1 else '847551', HEAD, 0, 4)
        fig.tube([h+np.array([.125*sin(a), -.144*cos(a), .005])
                  for a in np.linspace(0, tau, 17 if fig.low else 41)],
                 .0043, '443d2d', HEAD, 21, 4)
    for side in [-1, 1]:
        path = np.array([[.107, -.077, .005], [.088, -.058, -.074], [.066, -.053, -.14],
                         [.036, -.055, -.161], [0., -.055, -.177]])
        path[:, 0] *= side
        fig.tube(h+path, .0085 if tactical else .0073, '453225' if not tactical else '24201c', HEAD, n=5)
        if tactical:
            ear = h+np.array([side*.116, .004, -.049])
            fig.box(ear, [.048, .108, .119], '373025', HEAD)
            fig.box(ear+X*side*.019, [.029, .085, .091], '5c5341', HEAD)
            # Lenses of the flip-up goggles.
            rim = h+np.array([side*.044, -.177, .045])
            fig.tube([rim, rim-.014*Y], [.034, .029], '3b3931', HEAD, 143, 7 if fig.low else 14)
            fig.tube([rim-.013*Y, rim-.017*Y], .022, '283e43', HEAD, 110, 7 if fig.low else 12, close=True)


def leggings(fig):
    x, _, z = fig.p.T
    knot = fig.id == 'ranger'
    boots = '584329' if knot else 'ad8c54'
    border = '37251a' if knot else '6d5231'
    for s in ['L', 'R']:
        bone = 'shin.'+s
        start, end = fig.rest[[fig.bone[bone], fig.bone['foot.'+s]]]
        axis = unit(end-start)
        raw = fig.p-start
        t = (raw @ axis)/np.linalg.norm(end-start)
        mask = (np.char.startswith(fig.primary, 'shin.'+s) | (fig.primary == 'foot.'+s)) & (t > .18) & (t < .78)
        mask &= (fig.a[:, 1] == 95)
        fig.paint(mask, boots, .86+.12*np.cos(83*t+.15*np.sin(x*55)))
        def pos(q, a):
            width = np.interp(q, [.19, .26, .34, .47, .68, .78], [.079, .081, .076, .066, .061, .058])
            return start+(end-start)*q + width*(np.array([cos(a), sin(a), 0.]))
        def wt(p):
            return shin(s, np.clip((p-start) @ axis/np.linalg.norm(end-start), 0., 1.))
        steps = 3 if fig.low else 8
        for j, u in enumerate(np.linspace(.223, .75, steps)):
            points = [pos(u+.015*sin(a)*(-1)**j, a) for a in np.linspace(0, tau, 8 if fig.low else 15)]
            fig.tube(points, .004, border if j in [0, steps-1] else boots, wt, n=3 if fig.low else 5)
        if not fig.low:
            for q in [.84, .885, .93]:
                p = start+(end-start)*q
                fig.tube([p-.028*X-.057*Y, p-.061*Y, p+.028*X-.057*Y], .003, border, wt, n=4)


def tacvest(fig):
    x, y, z = fig.p.T
    pattern = (.55+.19*np.sin(41*x+np.sin(z*32)*2)*np.cos(87*y+46*z)+
               .19*np.sin(44*y+np.sin(x*37)*1.28)*np.cos(56*x+51*z))
    cloth = ((fig.a[:, 1] == 95) & (fig.a[:, 0] == 0) & (z < 1.448)
             & (z > .214) & (fig.primary != HAND) & (fig.primary != 'hand.L'))
    fig.paint(cloth, '83724f', pattern)
    bracers = (np.char.startswith(fig.primary, 'forearm.') & (fig.a[:, 0] == 180)
               & (fig.a[:, 1] == 95))
    fig.paint(bracers, '6c5c43', pattern, 12)
    glove = np.char.startswith(fig.primary, 'hand.')
    for prefix in ('palm.', 'thumb.', 'f_'):
        glove |= np.char.startswith(fig.primary, prefix)
    fig.paint(glove & (fig.a[:, 1] == 38), '443323')
    # Tactical throat cover and armor rows.
    for i in range(3):
        path = [np.array([(.119+.014*i)*sin(a), -.032-(.109+.018*i)*cos(a),
                          1.48-.037*i-.024*cos(a)]) for a in np.linspace(0, tau, 13 if fig.low else 27)]
        fig.tube(path, .025, '342f27', BACK, n=4 if fig.low else 7)
    for i in range(4):
        path = [np.array([.205*sin(a), -.026-.16*cos(a), 1.143+i*.057]) for a in np.linspace(-1., 1., 11)]
        fig.tube(path, .014, '594a34', lambda p: weights(p[2]), n=4, squeeze=.48, up=Y)
    for s in ['L', 'R']:
        d = 1 if s == 'L' else -1
        bone = 'shin.'+s
        knee = fig.rest[fig.bone[bone]]
        fig.box(knee-Y*.078, [.126, .055, .142], '352e24', bone)
        fig.box(knee-Y*.099, [.105, .044, .114], '544732', bone)
        if not fig.low:
            for j in [-1, 1]:
                fig.box(knee-Y*.124+Z*.026*j, [.079, .011, .011], '40301f', bone)
        if d == -1:
            thigh = fig.rest[fig.bone['thigh.R']]
            bag = thigh*.46+knee*.54-X*.099-Y*.02
            fig.box(bag, [.092, .113, .164], '3c3429', 'thigh.R.001')
            fig.box(bag-X*.042+Z*.037, [.037, .117, .071], '615137', 'thigh.R.001')
    fig.tube([[-.162, .168, 1.241], [-.162, .168, 1.533]], .014, '2c2620', BACK, n=6)
    fig.tube([[-.162, .168, 1.492], [-.162, .168, 1.712]], .006, '17181b', BACK, n=4)


def soldier(fig):
    tactical = fig.id == 'specops'
    ranger = fig.id == 'ranger'
    if not ranger:
        helmet(fig)
    if not tactical:
        leggings(fig)
    else:
        tacvest(fig)
    x, y, z = fig.p.T
    # Vegetation-toned woven webbing replaces the red parade harness.
    webbing = fig.a[:, 1] == 154
    light = '95794d' if not tactical else '625332'
    dark = '775f3e' if not tactical else '473a2b'
    fig.paint(webbing & (fig.a[:, 0] == 0), dark if not ranger else '785033',
              np.clip(.8 + .37*(fig.c[:, 0]/9200.), .86, 1.27))
    if not tactical and not ranger:
        mask = (fig.a[:, 1] == 95) & (z > .432) & (z < 1.45) & (fig.a[:, 0] == 0)
        mask &= (fig.primary != HAND) & (fig.primary != 'hand.L') & (fig.c[:, 1] > 3400)
        fig.paint(mask, '6b6941', .96+.104*np.sin(x*97+z*38)*np.cos(92*z+y*39))
    straps(fig, dark, light)
    # Webbing must remain readable when seen from above. Roll the front ammo
    # pocket flaps over the belt with a different color from the buckle.
    if not ranger:
        for x0 in [-.143, -.064, .064, .143]:
            y0 = -.18+.24*abs(x0)
            fig.box([x0, y0-.042, 1.082], [.069, .021, .068], light, HIP)
            if not fig.low:
                fig.box([x0, y0-.054, 1.047], [.018, .011, .049], dark, HIP)
                p = np.array([x0, y0-.056, 1.052])
                fig.tube([p, p-.01*Y], .006, '9b7c43', HIP, 94, 6, close=True)



def weapon_frame(fig):
    # Locate the baked tool in bind space from R2's barrel and stock ferrule.
    # The same inverse-palm transform is applied to both tiers in props.py.
    part = (fig.primary == HAND) & (fig.a[:, 1] == 95)
    j = np.flatnonzero(part)[-1]
    start = j+1-(253+42+90+(30+12+171+60 if fig.id == QIN else 21 if fig.id != 'ranger' else 0))
    assert np.all(part[start:j+1])
    points = fig.p[start+253:start+253+42]
    a, _, b = points.reshape(3, 14, 3).mean(1)
    v = unit(b-a)
    center = fig.p[start+295:start+325].mean(0)-.1395*v
    q = a+.046*v-center
    assert .029 < np.linalg.norm(q) < .035
    n = unit(np.cross(q, v))
    return center, v, n, unit(q)


def weapon(fig, frame):
    center, v, n, q = frame
    low = fig.low
    basis = np.array([v, n, q])
    def p(x, z, y=0):
        return center + x*v + z*q + y*n
    def bar(a, b, r, tint, metal=0):
        fig.tube([a, b], r, tint, HAND, metal, 5 if low else 9, close=True)
    def block(x, z, l, w, h, tint, metal=0, y=0):
        fig.box(p(x, z, y), [l, w, h], tint, HAND, metal, basis)
    metal, ring = '3f4545', '8e7244'
    tactical = fig.id == 'specops'
    rifle = fig.id != QIN
    wood = '392d25' if tactical else '764127'
    wrap = '483426' if not tactical else '272322'
    # A narrow inlaid lock, wrapped grip and trigger guard fill the gap between
    # the metacarpal and stock without changing the R2 primary hand pivot.
    block(.063, .012, .089, .055, .053, metal if rifle else '915d2c', 104)
    if not low:
        for t in [-.022, -.009, .004, .017]:
            bar(p(t, 0.), p(t+.007, 0.), .033, wrap)
        for side in [-1, 1]:
            block(.074, .012, .053, .008, .026, '2c2927', 73, side*.028)
            bar(p(.067, .016, side*.029), p(.067, .016, side*.034), .007, ring, 110)
        fig.tube([p(.028, -.009), p(.035, -.051), p(.087, -.049), p(.101, -.012)],
                 .006, metal, HAND, 105, 5)
    # Wrapped front purchase under the supporting palm.
    bar(p(.23, .002), p(.317, .002), .034, wrap)
    if not low:
        for t in [.236, .253, .27, .287, .304]:
            bar(p(t, .002), p(t+.004, .002), .036, '634a38' if not tactical else '494238')
    if rifle:
        barrel = .66 if tactical else .71
        bar(p(.564, .033), p(barrel, .033), .014, '2a2b29', 130)
        bar(p(barrel-.035, .033), p(barrel+.008, .033), .02, '322f28', 132)
        bar(p(barrel+.008, .033), p(barrel+.01, .033), .01, '111318', 27)
        block(barrel-.051, .057, .022, .012, .041, '292d2c', 90)
        block(.381, .003, .174, .052, .063, wood, 18)
        bar(p(.413, .003), p(.429, .003), .041, metal, 107)
        if tactical:
            block(.13, .038, .249, .065, .077, '292b28', 102)
            for i in range(3 if low else 6):
                block(.323+.022*i, .028, .012, .064, .045, metal, 124)
            block(.146, -.081, .081, .056, .156, '282926', 61)
        else:
            block(-.237, -.047, .211, .054, .087, wood)
            block(-.342, -.049, .021, .058, .102, '34251e', 76)
            # A hanging sling carries through the rest animation as a single
            # attachment, so the elbows and the existing Rigify FK stay intact.
            path = [p(-.239, -.086, -.018), p(-.084, -.174, -.046),
                    p(.12, -.205, -.065), p(.338, -.123, -.041), p(.442, -.022, -.019)]
            fig.tube(catmull(path, 1 if low else 3), .011, '694025', HAND,
                     n=4 if low else 6, squeeze=.39, up=n)
            if fig.id == 'infantry':
                # The original infantry painting has a slim wooden stock.
                # Remove the detachable magazine, a detail reserved for specops.
                last = np.flatnonzero((fig.primary == HAND) & (fig.a[:, 1] == 95))[-1]
                mask = ((fig.primary == HAND) & (fig.a[:, 1] == 95) & (fig.a[:, 0] == 0)
                        & (fig.c[:, 0] == fig.c[last, 0]) & (fig.c[:, 1] == fig.c[last, 1])
                        & (np.arange(len(fig.p)) > last-22))
                fig.keep[mask] = False
                block(.168, -.019, .09, .051, .053, metal, 82)
                bar(p(.063, .03, -.024), p(.07, .059, -.059), .006, '494c44', 132)
                bar(p(.07, .059, -.052), p(.07, .059, -.066), .012, '302521', 81)
    else:
        # Rebuild both limbs and their string in one aligned plane. The R2
        # diagonal arms hid the bow at the opening camera angle.
        held = np.flatnonzero((fig.primary == HAND) & (fig.a[:, 1] == 95))
        last = held[-1]
        bow = ((fig.a[:, 0] == 0) & (fig.a[:, 1] == 95) & (fig.primary == HAND)
               & (np.arange(len(fig.p)) > last-(231 if not low else 34)))
        if low:
            # Locate the limb and string groups by material; decimation varies
            # the vertex count of the arrow and limb separately.
            ids = np.arange(len(fig.p))
            arrow = np.flatnonzero((ids > last-55) & (fig.a[:, 0] == 180))[-1]
            bow = ids > arrow
        fig.keep[bow] = False
        block(.117, -.008, .511, .049, .067, '703918')
        block(.398, .009, .074, .085, .073, 'b2783d', 116)
        block(-.214, -.041, .233, .046, .072, '774628')
        block(-.33, -.047, .026, .054, .082, 'a57235', 125)
        for s in [-1, 1]:
            path = [p(.405-.193*t*t, .027+.025*t, s*t*.351) for t in np.linspace(0, 1, 7 if low else 16)]
            fig.tube(path, np.linspace(.031, .012, len(path)), '914d29', HAND, 17,
                     5 if low else 8, squeeze=.73, up=q)
            end = path[-1]
            bar(end, p(-.072, .057), .0028, 'd4b875')
            for t in ([.94] if low else [.19, .27, .73, .94]):
                a = p(.405-.193*t*t, .027+.025*t, s*t*.351)
                u = t+.04
                b = p(.405-.193*u*u, .027+.025*u, s*u*.351)
                bar(a, b, .035-.017*t, ring, 91)
            if not low:
                bar(p(-.106, .025, s*.027), p(.214, .024, s*.026), .0033, 'bd843c', 77)
        bar(p(.457, .061), p(.492, .061), .014, 'a37530', 105)



def normalized(a):
    return a/np.maximum(1e-10, np.linalg.norm(a, axis=-1, keepdims=True))


def dot(a, b):
    return (a*b).sum(-1, keepdims=True)


def quat_mul(a, b):
    p, q = a[..., :3], b[..., :3]
    return np.concatenate((np.cross(p, q)+a[..., 3:]*q+b[..., 3:]*p,
                           a[..., 3:]*b[..., 3:]-dot(p, q)), axis=-1)


def rotate(q, v):
    a = q[..., :3]
    return v + 2*np.cross(a, np.cross(a, v)+q[..., 3:]*v)


def rotate_towards(a, b):
    a, b = normalized(a), normalized(b)
    return normalized(np.concatenate((np.cross(a, b), 1+dot(a, b)), axis=-1))


def resample(sample, t, rotation):
    i = np.minimum(len(sample)-2, np.floor(t).astype(int))
    alpha = (t-i)[:, None]
    a, b = sample[i].astype(float), sample[i+1].astype(float)
    if not rotation:
        return a*(1-alpha)+b*alpha
    b *= np.where(dot(a, b) < 0, -1., 1.)
    theta = np.maximum(1.e-7, np.arccos(np.clip(dot(a, b), -1., 1.)))
    return normalized(a*np.sin((1.-alpha)*theta)+b*np.sin(alpha*theta))


def carry(fig):
    # A rigid rotation of both palms preserves every rifle/bow purchase. Solve
    # the two elbow circles independently and carry the original twist along.
    # Coordinates here are glTF XYZ, in the exporter's flat deform skeleton.
    magnitude = {QIN: .315, 'infantry': .751, 'ranger': .795, 'specops': .898}[fig.id]
    def grip(side):
        points = np.array([fig.rest[fig.bone['f_'+key+'.01.'+side]]
                           for key in ('index', 'middle', 'ring', 'pinky')])
        y = unit(points.mean(0)-fig.rest[fig.bone['hand.'+side]])
        x = unit(np.cross(y, points[0]-points[-1]))
        return BASIS @ (.096*y+(.029 if side == 'L' else -.029)*x)/S
    reference = None
    for clip in fig.doc['animations']:
        name = clip['name']
        samplers = {}
        for ch in clip['channels']:
            key = fig.names[ch['target']['node']-1]
            if key.startswith(('hand.', 'f_', 'thumb.', 'palm.', 'upper_arm.', 'forearm.')):
                samplers[key, ch['target']['path']] = clip['samplers'][ch['sampler']]
        inputs = {s['input'] for s in samplers.values()}
        assert len(inputs) == 1
        source_times = fig.data[inputs.pop()]
        n = len(source_times)-1
        # The entrance to the strike needs denser sampling than the original
        # flat held pose; all authored time marks and durations are retained.
        steps = 1 if name in ('idle', 'move') else 2
        t = np.linspace(0, n, n*steps+1)
        data = {k: resample(fig.data[s['output']], t, k[1]=='rotation') for k, s in samplers.items()}
        if steps > 1:
            times = resample(source_times, t, False)
            index = len(fig.data)
            fig.data.append(times)
            fig.doc['bufferViews'].append({'buffer': 0})
            fig.doc['accessors'].append(dict(bufferView=index, componentType=5126, type='SCALAR', min=[0.]))
            for s in samplers.values():
                s['input'] = index
        w = t/n
        if name == 'attack':
            amount = [1-blend((u-.025)/.344)*blend((.985-u)/.306) for u in w]
        elif name in ('work', 'hurt'):
            amount = [1-blend(u/.31)*blend((1-u)/.31) for u in w]
        elif name == 'death':
            amount = [1-blend(u/.394) for u in w]
        else:
            amount = np.ones_like(w)
        amount = np.asarray(amount)[:, None]
        angle = amount*magnitude/2
        turn = np.column_stack((angle*0, angle*0, np.sin(angle), np.cos(angle)))
        old = {}
        for side in ['R', 'L']:
            old[side] = [data[name+'.'+side, 'translation'].copy() for name in ('upper_arm', 'forearm', 'hand')]
        pivot = .5*(old['R'][2]+old['L'][2])
        offset = amount*np.array([0., -.014, -.026])/S
        targets = {s: pivot+offset+rotate(turn, old[s][2]-pivot) for s in old}
        # Keep the original primary-palm target, including at interpolated
        # keys. Re-project only the support wrist onto the same stock frame.
        right = quat_mul(turn, data['hand.R', 'rotation'])
        left = quat_mul(turn, data['hand.L', 'rotation'])
        palm_r = rotate(right, grip('R')*data.get(('hand.R', 'scale'), 1))
        palm_l = rotate(left, grip('L')*data.get(('hand.L', 'scale'), 1))
        if reference is None:
            offset = targets['L'][0]+palm_l[0]-targets['R'][0]-palm_r[0]
            reference = rotate(right[0]*[-1, -1, -1, 1], offset)
        targets['L'] = targets['R']+palm_r+rotate(right, reference)-palm_l
        for _ in range(5):
            for s in old:
                root, elbow, wrist = old[s]
                reach = np.linalg.norm(root-elbow, axis=1)+np.linalg.norm(wrist-elbow, axis=1)
                r = targets[s]-root
                over = np.maximum(0, np.linalg.norm(r, axis=1)-reach+.018)[:, None]
                correction = normalized(r)*over
                for h in old:
                    targets[h] -= correction
        for side in old:
            a, e, w0 = old[side]
            w1 = targets[side]
            up, fore = e-a, w0-e
            unit_axis = normalized(w1-a)
            reach = np.linalg.norm(w1-a, axis=1, keepdims=True)
            span = (dot(up, up)-dot(fore, fore)+reach*reach)/(2*reach)
            transverse = np.sqrt(np.maximum(0., dot(up, up)-span*span))
            pole = normalized(up-unit_axis*dot(up, unit_axis))
            joint = a+span*unit_axis+transverse*pole
            arm = rotate_towards(up, joint-a)
            lower = rotate_towards(fore, w1-joint)
            for key in {k[0] for k in samplers}:
                if '.'+side not in key:
                    continue
                if key.startswith('upper_arm.'):
                    anchor, moved, rot = a, a, arm
                elif key.startswith('forearm.'):
                    anchor, moved, rot = e, joint, lower
                else:
                    anchor, moved, rot = w0, w1, turn
                data[key, 'translation'] = moved+rotate(rot, data[key, 'translation']-anchor)
                data[key, 'rotation'] = normalized(quat_mul(rot, data[key, 'rotation']))
        for k, sampler in samplers.items():
            fig.data[sampler['output']] = data[k].astype('f')



def identity(fig):
    x, y, z = fig.p.T
    detail = fig.a[:, 1] == 95
    if fig.id == QIN:
        for side in ['R', 'L']:
            k, f = fig.rest[[fig.bone[l+'.'+side] for l in ['shin', 'foot']]]
            axis = unit(f-k)
            front = unit(-Y+axis*axis[1])
            lateral = np.cross(front, axis)
            def local(u, a, d=0.):
                r = .091-.042*u+d
                return k+u*(f-k)+r*(cos(a)*front+sin(a)*lateral)
            def skin(p):
                return shin(side, float(np.clip((p-k) @ axis/np.linalg.norm(f-k), 0., 1.)))
            for a in np.linspace(-1.15, 1.15, 5):
                pts = [local(u, a+t*.254) for u in [.214, .46, .82] for t in [-1., 1.]]
                fig.mesh(pts, sections(3, 2), np.outer([.8,1.,.94,1.3,.66,.8], rgb('423a34')),
                         skin, 102)
            for u in [.24, .49, .789]:
                fig.tube([local(u, a, .003) for a in np.linspace(0, tau, 9 if fig.low else 17)],
                         .008, '7c2117', skin, n=4)
                if not fig.low:
                    fig.tube([local(u, .0, .007), local(u, .0, .014)], .008, 'b58043',
                             skin, 103, n=6, close=True)
        # Restore the cropped sleeves and mix skin and wrapped cuff colors.
        arm = np.char.startswith(fig.primary, 'forearm.') & detail
        band = arm & (fig.a[:, 0] == 0)
        fig.paint(band, 'af6a43', .92+.056*np.sin(x*53))
        fig.paint(arm & (fig.a[:, 0] == 180), '4d3530', 1., 31)
    elif fig.id == 'wuju_guard':
        # The gold socket is small; let the shoulder plates define the outline.
        spike = (fig.primary == HEAD) & detail & (z>1.8)
        fig.p[spike, 2] = 1.8+(z[spike]-1.8)*.48
        fig.tube([[0., -.194, 1.03], [0., -.222, 1.03]], .052, 'af803b', HIP, 137, n=12, close=True)
        fig.tube([[0., -.224, 1.03], [0., -.23, 1.03]], .036, '644126', HIP, 80, n=10, close=True)
        skirt = ((fig.a[:, 0] == 0) & (z > .58) & (z < 1.015) & (np.abs(x) < .32)
                 & (np.hypot(x, y+.022) > .16) & (np.char.startswith(fig.primary, 'thigh')
                 | (fig.primary == HIP)))
        fig.paint(skirt, '4c3c2e', .8+.24*np.cos(atan_grid(x, y+.022)*18), 52)
    elif fig.id == 'hatamoto_samurai':
        # Compact neck guard. A knotted silk sash separates breastplate and skirt.
        center = fig.rest[fig.bone[HEAD]]+Z*.086
        for j in range(3):
            r = .111+.008*j
            for k in range(2 if not fig.low else 1):
                angles = np.linspace(1.04, tau-1.04, 9 if fig.low else 21)
                p = [center + np.array([r*sin(a), -r*cos(a)+.038, -.049*j-.024*k]) for a in angles]
                fig.tube(p, .028, '203043', HEAD, 76, 5)
            if not fig.low:
                fig.tube([v+np.array([.026*sin(a), -.026*cos(a), -.012]) for v, a in zip(p, angles)],
                         .0042, '997442', HEAD, 125, 4)
        for level in range(2):
            band = [[.207*sin(a), -.028-.164*cos(a), 1.033+.023*level+.009*sin(2*a)]
                    for a in np.linspace(0, tau, 13 if fig.low else 28)]
            fig.tube(band, .016, 'd8c294', HIP, n=4 if fig.low else 6)
        for s in [-1, 1]:
            pt = [np.array([s*.029, -.205, 1.04]), np.array([s*.035, -.229, .963]),
                  np.array([s*.051, -.244, .886])]
            fig.tube(pt, [.023, .019, .027], 'd2c199', HIP, n=5, squeeze=.42, up=Y)
        fig.box([0., -.228, 1.034], [.083, .043, .062], 'e3d6b8', HIP)
        fig.tube([[.189, .208, .65], [.223, .016, 1.01]], [.015, .024], '26201c', HIP, 46, 7, close=True)
        fig.tube([[.223, .016, 1.01], [.236, -.077, 1.148]], .02, '523529', HIP, 8, 7, close=True)
    elif fig.id == 'persian_immortal':
        skirt = ((fig.a[:, 0] == 0) & (z > .525) & (z < 1.015) & (np.abs(x) < .323)
                 & (np.hypot(x, y+.022) > .16) & (np.char.startswith(fig.primary, 'thigh')
                 | (fig.primary == HIP)))
        fig.paint(skirt, '982a1f', .93+.22*np.cos(atan_grid(x, y+.022)*19))
        for side in ['L','R']:
            sleeves = (np.char.startswith(fig.primary, 'upper_arm.'+side) & detail)
            fig.paint(sleeves, '912515', 1.+.27*np.sin(z*180)*np.sin(x*116), 9)
        base = np.array([-.25, .069, .684])
        delta = np.array([.087, .128, .37])
        fig.tube([base, base+delta], [.037, .071], '6e3e25', HIP, n=6 if fig.low else 12, close=True)
        for u in [.065, .85, 1.]:
            fig.tube([base+u*delta, base+(u+.044)*delta], .05+.029*u, 'bf8543',
                     HIP, 103, 6 if fig.low else 12)
        for i in range(3 if fig.low else 7):
            tip = base+delta+np.array([.043*cos(i), .045*sin(i), 0.])
            fig.tube([tip, tip+delta*(.246+.017*i)], [.009, .004], 'bd9452', HIP, n=4)
    elif fig.id == 'praetorian_guard':
        boots = (np.char.startswith(fig.primary, 'shin.') & (z > .148) & detail)
        fig.paint(boots, '9e6f32', .96+.127*np.sin(z*61), 121)
        for j in range(2):
            band = [[.121*sin(a), -.035-.122*cos(a), 1.415+.036*j-.05*cos(a)]
                    for a in np.linspace(0, tau, 12 if fig.low else 23)]
            fig.tube(band, .033, '5c2050', BACK, n=5)
        p = np.array([-.135,-.14,1.379])
        fig.tube([p, p-.027*Y], .036, 'b48538', BACK, 137, 9, close=True)


def components(fig):
    f, parent = fig.f, np.arange(len(fig.p))
    while True:
        old = parent.copy()
        np.minimum.at(parent, f.ravel(), np.repeat(parent[f].min(axis=1), 3))
        parent = parent[parent]
        if np.array_equal(old, parent):
            break
    a = np.argsort(parent, kind='stable')
    return np.split(a, np.flatnonzero(np.diff(parent[a]))+1)


def equipment(fig):
    if fig.id == 'hatamoto_samurai':
        # Replace the cream flag with indigo silk, brass bindings and a
        # three-lobed crest. Both sides of the standard have matching emblems.
        def banner(h, t, sign=0):
            return np.array([.036+.067*sin(t*4+h*4)*t+sign*.006, .19+.281*t, 1.48+.58*h])
        for a in components(fig):
            p = fig.p[a]
            if p[:, 1].max() > .402 and p[:, 2].max() > 1.469 and fig.primary[a[0]] == BACK:
                if np.ptp(p[:, 2]) > .36:
                    fig.paint(a, '162034', .79+.24*np.cos(fig.p[:, 1]*66))
                else:
                    fig.paint(a, 'af873a', 1., 111)
        for h in [.015, .985]:
            fig.tube([banner(h, t) for t in np.linspace(0., 1., 10)], .004, 'bd9749', BACK, 86, 4)
        fig.tube([banner(0, 1), *[banner(h, 1) for h in np.linspace(.1, 1., 10)]],
                 .005, 'b4823e', BACK, 65, 4)
        for side in [-1, 1]:
            def badge(u, v):
                return banner(.65+v/.58, .5+u/.281, side)
            steps = 10 if fig.low else 28
            fig.tube([badge(.104*sin(a), .104*cos(a)) for a in np.linspace(0., tau, steps+1)],
                     .007, 'c4953e', BACK, 81, 4)
            for a in np.linspace(0., tau, 4)[:3]:
                ring = [badge(.052*sin(a)+.036*sin(t), .052*cos(a)+.036*cos(t))
                        for t in np.linspace(0., tau, steps+1)]
                fig.tube(ring, .011, 'c49a50', BACK, 55, 4)
    if fig.id == 'wuju_guard':
        # Unlike the Roman shield the painted tower has no wing motif.
        for a in components(fig):
            if fig.primary[a[0]] != 'hand.L' or fig.a[a[0], 0] != 180:
                continue
            span = np.max(np.ptp(fig.p[a], axis=0))
            bronze = fig.c[a[0], 0] > 26000
            if span > .45:
                fig.paint(a, '875c27' if bronze else '392c25', 1., 91)
            elif .088 < span < .36 and bronze:
                fig.keep[a] = False
            elif .111 < span < .24:
                fig.paint(a, '6b4427', 1., 96)
    if fig.id in GUNS:
        # Tunic instead of a bell-shaped skirt. Remap the hem's thigh influence
        # as the panels move closer to the belt, so the walk cycle stays smooth.
        tactical = fig.id == 'specops'
        for a in components(fig):
            xyz = fig.p[a]
            z0 = xyz[:, 2].min()
            if (fig.a[a[0], 1] == 95 and .637 < z0 < .91 and xyz[:, 2].max() <= 1.11
                    and xyz[:, 0].min() < -.136 and xyz[:, 0].max() > .136):
                k = np.clip((1.018-xyz[:, 2])/.295, 0., 1.)
                fig.p[a, 0] *= 1. - (.143 if tactical else .086)*k
                fig.p[a, 1] += (.096 if tactical else .062)*k*(-.022-xyz[:, 1])
                if tactical:
                    fig.p[a, 2] += .154*k
                    for i in a:
                        wt = hem(fig.p[i, 0], fig.p[i, 2])
                        fig.j[i, :3] = [fig.bone[k] for k in wt]
                        row = np.rint(np.array(list(wt.values()))*255).astype(int)
                        row[0] += 255-row.sum()
                        fig.w[i] = [*row, 0]
                if z0 < .81 and not tactical and fig.id == 'infantry':
                    fig.paint(a, '695c3e', .84)
            if z0 > .435 and z0 < .56 and np.ptp(xyz[:, 2]) > .38 and fig.primary[a[0]].startswith('thigh.'):
                mid = (xyz.min(axis=0)+xyz.max(axis=0))*.5
                fig.p[a, 0] += .11*(xyz[:, 0]-mid[0])
                fig.p[a, 1] += .12*(xyz[:, 1]-mid[1])
                for q in [.24, .68]:
                    pos = mid[0]
                    fig.p[a, 1] += .003*sin(q*pi)*np.sin(xyz[:, 2]*74+pos*4)



def build(root, dest, units):
    if root.resolve() == dest.resolve():
        raise ValueError('Use a fresh output directory; the source pair must stay intact')
    unsupported = set(units).difference(MAIL, GUNS)
    if unsupported:
        raise ValueError(f'Unsupported unit ids: {sorted(unsupported)}')
    for key in units or (*MAIL, *GUNS):
        for tier in ('gallery', 'field'):
            fig = Figure(root/tier/(key+'.glb'))
            if key in MAIL:
                armor(fig)
                identity(fig)
            if key in GUNS:
                soldier(fig)
            if key in (*GUNS, QIN):
                if not fig.low:
                    frame = weapon_frame(fig)
                weapon(fig, frame)
                carry(fig)
            equipment(fig)
            fig.finish(dest/tier/(key+'.glb'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('ids', nargs='*')
    args = parser.parse_args()
    build(args.directory, args.output, args.ids)
