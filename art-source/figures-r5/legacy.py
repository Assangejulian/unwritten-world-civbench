"""Measure the original R4 pilot garments at rest, without writing to a GLB.

Bind-space heights of 1.31, 1.06 and 0.91 metres match the R5 tailoring
reports. R4 used ten engine units for a 1.75 m normalized figure. Raw X is
mirrored relative to Blender, which does not change a transverse width.
"""
from pathlib import Path
import json
import struct

import numpy as np


ROOT = Path(__file__).resolve().parents[2]
PILOTS = ('infantry', 'hatamoto_samurai', 'roman_legion')
SLICES = {'chest': 1.31, 'waist': 1.06, 'hip': .91}


def read_bind(path):
    """Resolve named accessors. The order differs across R4 exports."""
    blob = path.read_bytes()
    assert blob[:4] == b'glTF'
    end = 20 + struct.unpack_from('<I', blob, 12)[0]
    gltf = json.loads(blob[20:end])
    mesh, = gltf['meshes']
    primitive, = mesh['primitives']

    def array(i):
        acc = gltf['accessors'][i]
        view = gltf['bufferViews'][acc['bufferView']]
        dtype = np.dtype({5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[acc['componentType']])
        width = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[acc['type']]
        offset = end + 8 + view.get('byteOffset', 0) + acc.get('byteOffset', 0)
        stride = view.get('byteStride', width*dtype.itemsize)
        return np.ndarray((acc['count'], width), dtype, blob, offset, (stride, dtype.itemsize))

    attr = primitive['attributes']
    points = array(attr['POSITION'])[:, [0, 2, 1]] * np.array([-.175, -.175, .175])
    triangles = array(primitive['indices']).reshape(-1, 3)
    joints = array(attr['JOINTS_0'])
    weights = array(attr['WEIGHTS_0']).astype(float)
    weights /= weights.sum(axis=1, keepdims=True)
    names = [gltf['nodes'][i]['name'].removeprefix('DEF-') for i in gltf['skins'][0]['joints']]
    keep = np.array([name.startswith(('spine', 'pelvis', 'thigh')) for name in names])
    trunk = (weights*keep[joints]).sum(axis=1)
    return points, triangles, trunk, array(attr['_ALLOY'])[:, 1]


def section(points, faces, z):
    """Return line segments intersecting a horizontal half-open triangle cut."""
    tri = points[faces]
    keep = (tri[:, :, 2].min(axis=1) <= z) & (tri[:, :, 2].max(axis=1) > z)
    a = tri[keep]
    b = np.roll(a, 1, axis=1)
    cut = (a[:, :, 2] <= z) != (b[:, :, 2] <= z)
    start, stop = a[cut], b[cut]
    delta = stop-start
    t = (z-start[:, 2])/delta[:, 2]
    xy = start[:, :2]+delta[:, :2]*t[:, None]
    return xy.reshape(-1, 2, 2)


def bounds(lines):
    """Bounds of connected planar arcs, joining seam duplicates to 1 micrometre."""
    by_end = {}
    keys = []
    for i, segment in enumerate(lines):
        pair = [tuple(q) for q in np.rint(segment*1e6).astype(np.int64)]
        keys.append(pair)
        for q in pair:
            by_end.setdefault(q, []).append(i)
    seen = set()
    for i in range(len(lines)):
        if i in seen:
            continue
        stack, ids = [i], []
        while stack:
            j = stack.pop()
            if j in seen:
                continue
            seen.add(j)
            ids.append(j)
            for q in keys[j]:
                stack.extend(by_end.pop(q, ()))
        ends = lines[ids].reshape(-1, 2)
        yield np.array([ends.min(axis=0), ends.max(axis=0)])


def garment_width(lines):
    """Find the transverse extent of clothing, including bilateral armour panels.

    R4 has no semantic clothing labels. The main shell must cross the sagittal
    and coronal axes. Side lames and split skirt tabs can be separate arcs. We
    include these when an opposing arc mirrors their lateral extent within
    20 mm, they overlap in depth, and their front-to-back span exceeds one
    tenth of the shell depth. This rejects such details as rivets, isolated
    scabbards and the backpack. It is specific to these three upright pilots.
    It can miss a genuinely asymmetric flap or include a symmetric ornament.
    """
    arcs = list(bounds(lines))
    shell = max((a for a in arcs if (a[0] < 0).all() and (a[1] > 0).all()),
                key=lambda a: a[1, 0]-a[0, 0])
    left, front = shell[0]
    right, rear = shell[1]
    depth = rear-front
    eligible = [a for a in arcs if a[1, 1]-a[0, 1] >= .10*depth
                and a[0, 1] < rear and a[1, 1] > front]
    for a in eligible:
        mirror = -a[::-1, 0]
        if any(np.max(np.abs(mirror-b[:, 0])) <= .020
               and min(a[1, 1], b[1, 1]) > max(a[0, 1], b[0, 1]) for b in eligible):
            left = min(left, a[0, 0])
            right = max(right, a[1, 0])
    return float(right-left)


def measure(path):
    points, triangles, trunk, tags = read_bind(path)
    # Legacy _ALLOY.g codes 95 and 154 identify fabric/leather and metal.
    # Bone influence excludes the hands, arm guards and handheld equipment.
    fabric = np.isin(tags, (95, 154))
    wear = triangles[(trunk[triangles].mean(axis=1) > .5) & fabric[triangles].all(axis=1)]
    widths = {k: garment_width(section(points, wear, z)) for k, z in SLICES.items()}
    widths['waistHip'] = widths['waist']/widths['hip']
    return {k: round(v, 6) for k, v in widths.items()}


def main():
    source = ROOT/'web'/'assets'/'figures'
    report = {key: {tier: measure(source/tier/(key+'.glb')) for tier in ('gallery', 'field')}
              for key in PILOTS}
    dest = ROOT/'output'/'figures-r5'/'legacy.json'
    dest.parent.mkdir(exist_ok=True, parents=True)
    dest.write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
    print(dest)
    for key, tiers in report.items():
        print(key, tiers)


if __name__ == '__main__':
    main()
