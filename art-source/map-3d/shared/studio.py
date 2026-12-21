"""Render the open .blend at the game's camera pitch. Pass -- <output.png> [width]."""
import sys
from math import radians
from pathlib import Path

import bpy
from mathutils import Vector


def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


def light(pos, energy, color, angle):
    bpy.ops.object.light_add(type='SUN', location=pos)
    sun = bpy.context.object
    sun.data.energy, sun.data.color, sun.data.angle = energy, color, radians(angle)
    aim(sun,(0,0,0))


args=sys.argv[sys.argv.index('--')+1:]
width=int(args[1]) if len(args)>1 else 1600
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=20 if width>=1200 else 6
scene.cycles.use_denoising=True
scene.cycles.max_bounces=3
scene.render.resolution_x,scene.render.resolution_y=width,round(width*.72)
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=bpy.data.worlds.new('North light')
scene.world.color=(.43,.53,.70)
light((-38,-23,51),4.2,(1,.82,.62),11)
light((12,49,22),3.5,(1,.70,.36),14)
bpy.ops.object.light_add(type='POINT',location=(0,-4.25,2.8))
bpy.context.object.data.energy=670
bpy.context.object.data.shadow_soft_size=1.14
bpy.context.object.data.color=(1,.28,.046)
bpy.ops.mesh.primitive_plane_add(size=320,location=(0,0,-1.1))
ground=bpy.data.materials.new('Lichen')
ground.use_nodes=True
nodes,links=ground.node_tree.nodes,ground.node_tree.links
bsdf=nodes['Principled BSDF']
bsdf.inputs['Roughness'].default_value=1
noise=nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value=39
noise.inputs['Detail'].default_value=8
noise.inputs['Roughness'].default_value=.76
ramp=nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position=.25
ramp.color_ramp.elements[0].color=(.012,.024,.016,1)
ramp.color_ramp.elements[1].position=.79
ramp.color_ramp.elements[1].color=(.19,.204,.062,1)
bump=nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value=.63
links.new(noise.outputs[0],ramp.inputs[0])
links.new(noise.outputs[0],bump.inputs['Height'])
links.new(ramp.outputs[0],bsdf.inputs['Base Color'])
links.new(bump.outputs[0],bsdf.inputs['Normal'])
bpy.context.object.data.materials.append(ground)
bpy.ops.object.camera_add(location=(0,-80,64.8))
scene.camera=bpy.context.object
aim(scene.camera,(0,0,4.8))
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=52
scene.render.filepath=str(Path(args[0]).resolve())
bpy.ops.render.render(write_still=True)
