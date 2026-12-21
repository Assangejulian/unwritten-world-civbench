"""Small-scale scenery kit. Blender coordinates: +Y away from the player, Z up."""
import math
import random
from functools import lru_cache
from math import cos, sin, tau

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


@lru_cache(None)
def rgb(code):
    return tuple(int(code[i:i+2], 16) / 255 for i in (0, 2, 4))


def tint(color, value=1):
    return tuple(min(1, x * value) for x in (rgb(color) if isinstance(color, str) else color))


def weave():
    """One mip-safe sheet shared by all parts: reed bundles, joinery, soil and dyed cloth."""
    rng = np.random.default_rng(741)
    data = np.ones((512, 512, 4), dtype=np.float32)
    y, x = np.mgrid[0:256, 0:512]
    grain = rng.normal(0, .045, x.shape)
    warp = x + 1.9 * np.sin(x * .064 + y * .023) + .7 * np.cos(y * .051 + x * .31)
    lookup = rng.uniform(.68, 1, 512)
    fibers = lookup[np.floor(warp / 1.6).astype(int) % 512]
    bundles = .90 + .08 * np.sin(warp * .24) + .045 * np.cos(warp * .65)
    split = np.where((warp + 2 * np.sin(y * .035)) % 15 < 1.6, -.20, 0)
    factor = fibers * bundles + split + grain
    data[:256, :, :3] = np.stack([factor * 1.16, factor, factor ** 1.24], axis=-1)
    wood = .77 + .10 * np.cos(warp * .42) + .08 * np.sin(warp * 1.23) + grain
    data[256:352, :, :3] = wood[:96, :, None]
    soil = .82 + grain * 1.9 + .055 * np.cos(x * .074 - y * .13) * np.cos(y * .183)
    data[352:448, :, :3] = soil[:96, :, None]
    u, v = x[:64] / 512, y[:64] / 64
    diamond = np.abs((u * 4 % 1) - .5) + np.abs(v - .5)
    dye = np.where((v < .17) | (v > .83), 1, 0)
    dye[(diamond < .33) & (diamond > .23)] = 2
    dye[diamond < .11] = 2
    dye[(abs(v - .16) < .032) | (abs(v - .84) < .032)] = 2
    dye[(abs(v - .08) < .019) | (abs(v - .92) < .019)] = 3
    data[448:, :, :3] = np.array([[.025, .23, .24], [.48, .061, .016], [1, .74, .31], [.93, .28, .056]])[dye] * (1 + grain[:64, :, None])
    image = bpy.data.images.new('Reed, timber and river cloth', width=512, height=512, alpha=False)
    image.pixels.foreach_set(data.clip(.005, 1).ravel())
    image.pack()
    mat = bpy.data.materials.new('Sun-baked earth')
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = .94
    tex = nodes.new('ShaderNodeTexImage')
    tex.image, tex.location = image, (-810, 400)
    paint = nodes.new('ShaderNodeVertexColor')
    paint.layer_name, paint.location = 'Pigment', (-810, 70)
    mix = nodes.new('ShaderNodeMixRGB')
    mix.blend_type, mix.location = 'MULTIPLY', (-470, 320)
    mix.inputs[0].default_value = 1
    links.new(tex.outputs[0], mix.inputs[1])
    links.new(paint.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], bsdf.inputs['Base Color'])
    return mat


class Kit:
    bands = {'reed': (3, 252), 'wood': (260, 348), 'earth': (356, 444), 'cloth': (449, 511)}

    def __init__(self, seed):
        self.rng = random.Random(seed)
        self.material = weave()
        self.objects = []
        self.clear()

    def clear(self):
        self.points, self.colors, self.uv, self.faces = [], [], [], []

    def point(self, pos, color, u=0, v=0, tex='earth'):
        lo, hi = self.bands[tex]
        self.points.append(tuple(pos))
        self.colors.append(tint(color))
        self.uv.append((u, (lo + (hi - lo) * v) / 512))
        return len(self.points) - 1

    def strip(self, a, b):
        for i in range(len(a)-1):
            self.faces.append((a[i], a[i+1], b[i+1], b[i]))

    def turn(self, center, rings, count=10, tex='earth', wobble=0, stretch=(1, 1), repeat=1):
        """A section from the underside to the rim, then back inward for hollow vessels."""
        x, y, z = center
        wave = [self.rng.uniform(-1, 1) * wobble for _ in range(count)]
        prev = None
        for j, (radius, height, color) in enumerate(rings):
            row = []
            for i in range(count+1):
                t = i * tau / count
                w = wave[i % count]
                r = radius * (1 + w)
                p = (x + cos(t)*r*stretch[0], y + sin(t)*r*stretch[1], z + height + w*radius*.38)
                row.append(self.point(p, tint(color, 1 + w*.85), i*repeat/count, j/(len(rings)-1), tex))
            if prev:
                self.strip(prev, row)
            prev = row
        self.faces.append(tuple(prev[:-1]))

    def beam(self, start, end, r, color, r2=None, n=6):
        a, b = Vector(start), Vector(end)
        axis = (b - a).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        rows = [[], []]
        for i in range(n+1):
            t = tau * i/n
            ray = u*cos(t) + v*sin(t)
            c = tint(color, 1 + .08*cos(t*3))
            for j, (center, width) in enumerate(((a, r), (b, r if r2 is None else r2))):
                rows[j].append(self.point(center + ray*width, c, i/(n*8), j, 'wood'))
        self.strip(*rows)
        self.faces.extend((tuple(reversed(rows[0][:-1])), tuple(rows[1][:-1])))

    def stone(self, center, r, color, height=.75, count=6):
        self.turn(center, [(r*.91, -r*.32, tint(color,.55)), (r, r*height*.43, color),
                           (r*.64, r*height, tint(color,1.10))], count, wobble=.21,
                  stretch=(1, self.rng.uniform(.64, 1.13)))

    def finish(self, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.materials.append(self.material)
        mesh.update()
        uv = mesh.uv_layers.new()
        colors = mesh.color_attributes.new(name='Pigment', type='BYTE_COLOR', domain='POINT')
        for i, color in enumerate(self.colors):
            colors.data[i].color_srgb = (*color, 1)
        for loop in mesh.loops:
            uv.data[loop.index].uv = self.uv[loop.vertex_index]
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        self.objects.append(obj)
        self.clear()

    def occlusion(self):
        # Short rays keep eaves, door reveals and the bases of pots legible at icon scale.
        points, faces = [], []
        for obj in self.objects:
            offset = len(points)
            points.extend(v.co for v in obj.data.vertices)
            faces.extend(tuple(i + offset for i in face.vertices) for face in obj.data.polygons)
        tree = BVHTree.FromPolygons(points, faces)
        rays = []
        for i in range(26):
            h = (i + .5)/13 - 1
            r = math.sqrt(1 - h*h)
            rays.append(Vector((cos(i*2.4)*r, sin(i*2.4)*r, h)))
        for obj in self.objects:
            mesh = obj.data
            pigment = mesh.color_attributes['Pigment'].data
            for v in mesh.vertices:
                p, n = v.co, v.normal
                start = p + n*.035
                shade = 0
                for ray in rays:
                    dot = ray.dot(n)
                    if dot <= 0:
                        continue
                    d = tree.ray_cast(start, ray, 4.6)[3]
                    if d is not None:
                        shade += dot * (1 - d/4.6)
                c = pigment[v.index]
                c.color_srgb = (*tint(c.color_srgb[:3], max(.61, 1 - .070*shade)), 1)

    def export(self, path, ratios):
        # Keep the editable objects in the .blend; ship just one material and primitive.
        for obj, ratio in zip(self.objects, ratios, strict=True):
            if ratio < 1:
                bpy.context.view_layer.objects.active = obj
                lod = obj.modifiers.new('Map scale', 'DECIMATE')
                lod.ratio = ratio
                bpy.ops.object.modifier_apply(modifier=lod.name)
            obj.select_set(True)
        bpy.context.view_layer.objects.active = self.objects[0]
        bpy.ops.object.join()
        obj = bpy.context.object
        obj.name = obj.data.name = path.stem
        # Preserve hard folds, but share vertices between the small facets of a bundle.
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(46))
        mat = self.material.node_tree
        base = mat.nodes.get('Principled BSDF').inputs['Base Color']
        mat.links.new(next(n for n in mat.nodes if n.type=='TEX_IMAGE').outputs[0], base)
        bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True,
                                  export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                                  export_yup=True, export_cameras=False, export_lights=False)
