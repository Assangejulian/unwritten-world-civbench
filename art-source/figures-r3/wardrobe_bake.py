"""Bake edited MPFB meshes into a Work R2 player file, preserving the clip buffer."""
from pathlib import Path
import json
import struct
import bpy
import numpy as np

BASIS = np.array([[-1, 0, 0], [0, 0, 1], [0, -1, 0]], dtype='f')


def array(items, prop, width, dtype='f'):
    values = np.empty((len(items), width), dtype=dtype)
    items.foreach_get(prop, values.ravel())
    return values


def mesh_arrays(obj, low, lookup, scale):
    name = obj.name
    flags = [m for m in obj.modifiers if m.type in ('ARMATURE', 'SUBSURF') and m.show_viewport]
    for m in flags:
        m.show_viewport = False
    lod = None
    if low or (len(obj.data.vertices) > 14500 and 'MPFB' not in name):
        lod = obj.modifiers.new('Export reduction', 'DECIMATE')
        lod.ratio = .78 if not low else (
            .19 if 'MPFB' in name else .092 if any(s in name for s in ('locks', 'Moustache', 'beard', 'whisker'))
            else .142 if 'Sleeves' in name else .31 if name.startswith('Atelier') else .137)
    graph = bpy.context.evaluated_depsgraph_get()
    ob = obj.evaluated_get(graph)
    mesh = ob.to_mesh(preserve_all_data_layers=True, depsgraph=graph)
    try:
        mesh.calc_loop_triangles()
        if not mesh.loop_triangles:
            return None
        matrix = np.asarray(ob.matrix_world, dtype='f')
        n = len(mesh.vertices)
        xyz = (array(mesh.vertices, 'co', 3) @ matrix[:3,:3].T + matrix[:3,3]) @ BASIS.T * scale
        normals = array(mesh.vertices, 'normal', 3) @ np.linalg.inv(matrix[:3,:3]) @ BASIS.T
        normals /= np.maximum(1e-8, np.linalg.norm(normals, axis=1, keepdims=True))
        indices = array(mesh.loop_triangles, 'vertices', 3, 'i')[:,::-1]
        attr = next((c for c in mesh.color_attributes if c.domain == 'POINT' and c.name in ('Color','Pigment','Warmth')), None)
        rgba = array(attr.data, 'color', 4) if attr else np.tile(
            obj.data.materials[0].diffuse_color[:] if obj.data.materials else (.55,.44,.25,1), (n,1))
        rgba[:,3] = 1
        alloy = np.zeros((n,4), 'u1')
        alloy[:,3] = 235
        alloy[:,1] = (38 if name == 'MPFB.Body' else 119 if any(x in name for x in ('locks','hair','beard','Moustache','Crown'))
                      else 154 if 'Belt' in name else 95)
        if mesh.materials:
            metallic = np.array([180 if m and m.name.startswith(('Blued','Chased','Pewter','Oxidised')) else 0
                                 for m in mesh.materials], dtype='u1')
            mats = array(mesh.loop_triangles, 'material_index', 1, 'i').ravel()
            alloy[indices.ravel(),0] = metallic[mats].repeat(3)
        joints = np.zeros((n,4), 'u1')
        weights = np.zeros((n,4), 'f')
        parent = obj
        while parent and parent.parent_type != 'BONE':
            parent = parent.parent
        head = lookup['DEF-spine.006']
        fallback = lookup.get(parent.parent_bone, head) if parent else head
        groups = {g.index:lookup.get(g.name, head) for g in obj.vertex_groups if g.name.startswith('DEF-')}
        for i,v in enumerate(mesh.vertices):
            slots = sorted(((g.weight, groups[g.group]) for g in v.groups if g.group in groups and g.weight>.0001), reverse=True)[:4]
            for j,(w,b) in enumerate(slots or [(1,fallback)]):
                joints[i,j], weights[i,j] = b,w
        weights /= weights.sum(axis=1, keepdims=True)
        return xyz,normals,rgba,joints,weights,alloy,indices
    finally:
        ob.to_mesh_clear()
        if lod:
            obj.modifiers.remove(lod)
        for mod in flags:
            mod.show_viewport = True


def bake(source, destination, key, tier, scale):
    raw = (source / tier / (key+'.glb')).read_bytes()
    size = struct.unpack_from('<I', raw,12)[0]
    doc = json.loads(raw[20:20+size])
    views, acc = doc['bufferViews'],doc['accessors']
    prim = doc['meshes'][0]['primitives'][0]
    if (list(prim['attributes'].values()) != list(range(6)) or prim['indices'] != 6
        or any(acc[i]['bufferView']!=i for i in range(7)) or len(doc['animations'])!=7):
        raise ValueError('Unexpected Work export layout for '+key)
    bones = {doc['nodes'][b]['name']:i for i,b in enumerate(doc['skins'][0]['joints'])}
    # Work's map decimator may triangulate the same coordinates differently
    # across Blender versions. Reuse authored topology for unedited parts.
    binary = raw[28+size:]
    def original(slot,dtype,dim):
        v = views[slot]
        return np.frombuffer(binary, dtype=dtype, offset=v['byteOffset'],
                             count=acc[slot]['count']*dim).reshape((-1,dim))
    previous = [original(i,t,n) for i,(t,n) in enumerate(
        [('f',3),('f',3),('u2',4),('u1',4),('u1',4),('u1',4)])]
    old_faces = original(6,'u2' if acc[6]['componentType']==5123 else 'u4',1).reshape(-1,3)
    coords = previous[0].tobytes()
    pieces = []
    offset = 0
    scene = bpy.context.scene
    rig = bpy.data.objects['Rig']
    rig.data.pose_position='REST'
    scene.frame_set(1)
    for obj in scene.objects:
        if (obj.type != 'MESH' or not obj.parent or obj.hide_render
            or obj.name.startswith(('Seamless','WGT','Widget'))):
            continue
        if not obj.vertex_groups and not obj.name.startswith(('MPFB.Body','Eye','Eyebrow','Catchlight')):
            continue
        arrays = mesh_arrays(obj, tier=='field', bones, scale)
        if arrays:
            if not obj.get('r3'):
                hit = coords.find(arrays[0].astype('f').tobytes())
                if hit >= 0 and hit%12 == 0:
                    first = hit//12
                    last = first + len(arrays[0])
                    block = old_faces[(old_faces[:,0]>=first) & (old_faces[:,0]<last)].astype('i')-first
                    assert block.min() >= 0 and block.max()<len(arrays[0]), obj.name
                    arrays = tuple(a[first:last] if i not in (2,4) else a[first:last].astype('f')/(65535 if i==2 else 255)
                                   for i,a in enumerate(previous)) + (block,)
            arrays[-1][:] += offset
            offset += len(arrays[0])
            pieces.append(arrays)
    xyz, normals, rgba, joints, wt, alloy, indices = [np.concatenate(a) for a in zip(*pieces)]
    weights = np.rint(255*wt).astype('i')
    weights[:,0] += 255-weights.sum(axis=1)
    assert weights.min()>=0 and weights.max()<=255
    assert 0 <= indices.min() <= indices.max() < len(xyz)
    ind_type = 'u2' if len(xyz)<65536 else 'u4'
    acc[6]['componentType'] = 5123 if ind_type=='u2' else 5125
    acc[0].update(min=xyz.min(axis=0).tolist(),max=xyz.max(axis=0).tolist())
    prefix = bytearray()
    for i,(ar,ty) in enumerate(zip([xyz, normals, np.clip(rgba*65535,0,65535), joints, weights, alloy,indices.ravel()],
                                  ['f','f','u2','u1','u1','u1',ind_type])):
        assert np.isfinite(ar).all()
        data = np.asarray(ar,dtype=ty).tobytes()
        acc[i]['count'] = len(ar)
        views[i].update(byteOffset=len(prefix),byteLength=len(data))
        prefix.extend(data)
        prefix.extend(bytes((-len(prefix))%4))
    start = views[7]['byteOffset']
    delta = len(prefix)-start
    payload = prefix+raw[28+size+start:]
    for view in views[7:]:
        view['byteOffset'] += delta
    doc['buffers'][0]['byteLength'] += delta
    doc['asset']['generator'] = 'CivBench R3 / Rigify wardrobe'
    js = json.dumps(doc,separators=(',',':')).encode()
    js += b' '*((-len(js))%4)
    path = destination / tier / (key+'.glb')
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(payload),len(js),b'JSON')+
                     js+struct.pack('<I4s',len(payload),b'BIN\0')+payload)
    print('Baked',key,tier,offset,len(indices),flush=True)
