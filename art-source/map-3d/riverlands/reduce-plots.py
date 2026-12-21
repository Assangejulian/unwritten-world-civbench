"""Bake low-detail geometry from the installed miniatures. Requires NumPy and Pillow."""
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image

assets = Path(__file__).resolve().parents[3] / 'web' / 'assets'
folder = assets / 'map-3d'
catalog = (assets.parent / 'riverlands-catalog.js').read_text(encoding='utf-8')
inventory = json.loads(catalog.split('INVENTORY=')[1].split(';')[0])
output = assets / 'relief-miniatures.glb'
blob = bytearray()
doc = dict(asset={'version': '2.0'}, scenes=[{'nodes': []}], scene=0,
           nodes=[], meshes=[], accessors=[], bufferViews=[],
           materials=[dict(doubleSided=True, pbrMetallicRoughness={'metallicFactor': 0})])


def read(entry):
    buf = (folder / (entry['id']+'-'+entry['key']+'.glb')).read_bytes()
    end = 20 + struct.unpack_from('<I', buf, 12)[0]
    gltf = json.loads(buf[20:end])
    data = memoryview(buf)[end+8:]

    def view(index):
        item = gltf['bufferViews'][index]
        start = item.get('byteOffset', 0)
        return data[start:start+item['byteLength']]

    def values(index, dims):
        a = gltf['accessors'][index]
        dtype = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        v = np.frombuffer(view(a['bufferView']), dtype, count=a['count']*dims,
                          offset=a.get('byteOffset', 0)).reshape(-1, dims)
        return v / np.iinfo(v.dtype).max if a.get('normalized') else v

    mesh = gltf['meshes'][0]['primitives'][0]
    attr = mesh['attributes']
    coords = values(attr['POSITION'], 3)
    uv = values(attr['TEXCOORD_0'], 2) % 1
    atlas = np.asarray(Image.open(io.BytesIO(view(gltf['images'][0]['bufferView']))).convert('RGB'))
    pixels = atlas[(uv[:, 1]*atlas.shape[0]).astype(int) % atlas.shape[0],
                   (uv[:, 0]*atlas.shape[1]).astype(int) % atlas.shape[1]] / 255.
    colors = values(attr['COLOR_0'], 4)[:, :3] * pixels**2.2
    indices = values(mesh['indices'], 1).reshape(-1, 3)
    return coords, colors, indices[coords[indices, 1].max(1) > -.55]


def cluster(points, colors, faces, step):
    # Collapse coincident seams and small details. Scale vertical cells more
    # finely to keep decks, eaves and thin walls distinct on the horizon.
    bins = np.rint(points * [1, 1.42, 1] / step).astype(np.int64)
    ids = (bins[:, 0]*4096 + bins[:, 1])*4096 + bins[:, 2]
    _, group = np.unique(ids, return_inverse=True)
    group = group.reshape(-1)
    triangles = group[faces]
    a, b, c = triangles.T
    triangles = triangles[(a != b) & (b != c) & (a != c)]
    key = np.sort(triangles, axis=1).astype(np.int64) @ [1, 65536, 4294967296]
    triangles = triangles[np.unique(key, return_index=True)[1]]
    used, remap = np.unique(triangles, return_inverse=True)
    counts = np.bincount(group)[used]
    def average(array):
        return np.column_stack([np.bincount(group, x)[used]/counts for x in array.T])
    vertices = average(points)
    pigment = average(colors)
    indices = remap.reshape(-1, 3)
    return vertices, pigment, indices


def put(array, kind, fmt, **extra):
    while len(blob) % 4:
        blob.append(0)
    key = len(doc['bufferViews'])
    doc['bufferViews'].append(dict(buffer=0, byteOffset=len(blob), byteLength=array.nbytes))
    doc['accessors'].append(dict(bufferView=key, componentType=fmt, count=len(array), type=kind, **extra))
    blob.extend(array.tobytes())
    return key


def add(entry):
    points, colors, faces = read(entry)
    target = 670 if entry['group'] in ('人造奇观', '自然奇观', '城市') else 355
    step = max(np.ptp(points, axis=0)) / 12
    if entry['key'] == 'statue_of_liberty':
        # Keep the crown and torch from collapsing into the shoulders. The
        # broad plinth still uses the normal grid and the same triangle budget.
        step = np.where(points[:, 1:2] >= 22, step * .5, step)
    for _ in range(6):
        p, color, f = cluster(points, colors, faces, step)
        if .72*target < len(f) < target*1.24:
            break
        step *= np.clip((len(f)/target)**.52, .6, 1.65)
    assert len(f) and len(p) < 65535 and np.isfinite(p).all(), entry
    p = p.astype('<f4')
    rgb = np.column_stack((color, np.ones(len(color))))
    attr = dict(POSITION=put(p, 'VEC3', 5126, min=p.min(0).tolist(), max=p.max(0).tolist()),
                COLOR_0=put(np.rint(np.clip(rgb, 0, 1)*255).astype('u1'), 'VEC4', 5121, normalized=True))
    primitive = dict(attributes=attr, indices=put(f.flatten().astype('<u2'), 'SCALAR', 5123), material=0)
    idx = len(doc['nodes'])
    doc['scenes'][0]['nodes'].append(idx)
    # Original extents give the two representations identical footprint scale.
    doc['nodes'].append(dict(name=entry['key'], mesh=idx, extras={'span': np.ptp(points, axis=0).tolist()}))
    doc['meshes'].append(dict(primitives=[primitive]))
    return len(f)


parts = {'outpost', 'dam', 'airport', 'survey', 'construction', 'archaeological_museum',
         'steam-mine', 'open-pit', 'furrows', 'harvester'}
counts = [add(item) for item in inventory if item['group'] not in ('风物', '地貌') or item['key'] in parts]
while len(blob) % 4:
    blob.append(0)
doc['buffers'] = [{'byteLength': len(blob)}]
header = json.dumps(doc, separators=(',', ':')).encode()
header += b' '*(-len(header) % 4)
output.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(blob), len(header), b'JSON') +
                   header + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print(len(counts), 'meshes;', sum(counts), 'triangles;', output.stat().st_size, 'bytes')
