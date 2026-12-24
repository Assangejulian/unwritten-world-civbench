"""Restore the MPFB herbalist from Work's R2 Hope sources.

Run Hope/rig/build.py with MPFB 2.0.18, then run Blender 4.5 in background
with body.blend open, -P herbalist.py -- <R2 code folder> <output folder>.
Outputs the editable project and both game LODs via the R2 deform baker.
"""
from pathlib import Path
import os
import sys

import bpy
from mathutils.bvhtree import BVHTree

code, out = (Path(s).resolve() for s in sys.argv[sys.argv.index('--')+1:])
hope = code / 'Hope'
sys.path[:0] = [str(code), str(hope / 'rig')]
import motion

# Keep the authored body, facial animation and 6s inspection cycle.
core = (hope / 'ref/Herbalist/source/core.py').read_text(encoding='utf8')
exec(core[:core.index('bpy.ops.wm')] + 'S=bpy.context.scene\n' + core[core.index('A={}'):])
rig, body = motion.rig, motion.body
H = 'DEF-spine.006'
bvh = BVHTree.FromPolygons([v.co for v in body.data.vertices],
                           [f.vertices[:] for f in body.data.polygons])
for module in ('hair', 'garment'):
    exec((hope / (module + '.py')).read_text(encoding='utf8'))

# Free the hem from the pelvis for walking and crouching. Keep the
# embroidery and hem on exactly the same weights as the underlying linen.
mask.add([v.index for v in body.data.vertices
          if .524 < v.co.z < .63 or 1.37 < v.co.z < 1.424 and abs(v.co.x)<.207],
         1,'REPLACE')
hem = BANK[tn]
for idx,(x,y,z) in enumerate(hem[2]):
    follow = .86*(1-persp(z,.51,.91))
    side = persp(x,-.105,.105)
    hem[6][idx] = {hip:1-follow,'DEF-thigh.L.001':follow*side,
                  'DEF-thigh.R.001':follow*(1-side)}
# In rest space this is the axis of the grasp, not the wrist pivot.
rig.data.pose_position = 'REST'
motion.update()
grip = bpy.data.objects['Herb.Anchor'].matrix_world.copy()
herb = '04|Flowering sage'
stem = mat('Silver sage', '829844', .7)
green = mat('Leaf underside', '476130', .84)
bud = mat('Violet buds', 'a681c2', .78)
hand = 'DEF-hand.R'
for i in range(4):
    a = i*pi/2 + .4
    d = V((cos(a),sin(a),0))
    height = [.221,.243,.191,.174][i]
    def sprig(z):
        return V((0,0,z)) + d*(.0045+.040*max(0,(z-.05)/.18)**1.4)
    tube(herb,stem,[grip @ sprig(z) for z in (-.104+.006*i,.054,.120,height)],
         [.0027,.0026,.0021,.0013],16,8,bone=hand)
    for j in range(5):
        theta = a + (-1)**j*.92
        side = V((cos(theta),sin(theta),0))
        tangent = V((-side.y,side.x,0))
        z = .077 + j*.215*(height-.094)
        def leaf(u,t):
            mid = sprig(z) + side*.05*u + V((0,0,.056*u+.011*sin(pi*u)))
            return grip @ (mid + (tangent*(2*t-1)*.019-side*.006*abs(2*t-1))*sin(pi*u)**.85)
        grid(herb,stem if j%2 else green,leaf,9,6,bone=hand)
    for j in range(7):
        q = sprig(height-.026+.0045*j)
        pod(herb,bud,grip @ (q+d*(.005*(-1)**j)),(.004,.004,.007),n=9,r=6,bone=hand)

# Curved leather medical case, flap, piped seams and strap across the mantle.
case = '04|Apothecary case'
def bag(u,t,extra=0):
    a = t*TAU
    def roundoff(v):
        return math.copysign(abs(v)**.48,v)
    return V((-.215+(.111+extra)*roundoff(sin(a)), -.118-(.063+extra)*roundoff(cos(a)),
              .804+.197*u+.01*cos(a)))
grid(case,hide,bag,14,64,True,bone=hip,ends=True)
grid(case,trim,lambda u,t:bag(.64+u*.36-.1*max(0,cos(TAU*t))**3,t,.005),
     8,64,True,bone=hip)
for z in (.035,.96):
    tube(case,trim,[bag(z,t/64,.003) for t in range(65)],.003,64,6,bone=hip)
for x in (-.276,-.16):
    strap(case,hide,[(x,-.19,.872),(x,-.192,.959),(x,-.181,1.01)],.024,
          .005,12,axis=(0,-1,0),edge=trim,bone=hip)
    pod(case,gold,(x,-.197,.919),(.008,.004,.008),bone=hip)
strap(case,hide,[(-.218,-.127,.978),(-.142,-.199,1.12),(.014,-.236,1.245),
                 (.118,-.205,1.38),(.155,-.12,1.447),(.159,-.04,1.476),
                 (.153,.103,1.43),(.085,.181,1.315),(-.043,.171,1.19),
                 (-.154,.098,1.067),(-.224,-.056,.971)],.047,.006,106,
      axis=(0,-1,0),edge=trim,stitches=True,weights=wd)
for key in BANK:
    piece = inst(key)
    piece.parent = rig
    modifier = piece.modifiers.new('Rigify deformation','ARMATURE')
    modifier.object = rig
    modifier.use_deform_preserve_volume = True
rig.data.pose_position = 'POSE'
S.frame_set(1)
motion.update()
out.mkdir(parents=True,exist_ok=True)
# Preserve all the idle keys. Resolve the same finger curl and the palm
# anchor at each action key so the stems follow the right hand throughout.
from acting import clips
S.frame_end = 441
# Otherwise Blender holds the raised foot from the first step during idle.
for foot in ('foot_ik.L','foot_ik.R'):
    for frame in (1,145):
        motion.location(foot,(0,0,0),frame)
for action, (begin, end, step) in clips.items():
    if action == 'idle':
        continue
    S.timeline_markers.new(action, frame=begin)
    for f in range(begin,end+1,step):
        t = (f-begin)/(end-begin)
        p = TAU*t
        def envelope(clip):
            return sin(pi*t)**2 if action==clip else 0
        walk = action=='move'
        stride = sin(p) if walk else 0
        work, reach = envelope('work'), envelope('attack')
        hurt, turn = envelope('hurt'), envelope('turn')
        fall = t*t*(3-2*t) if action=='death' else 0
        motion.rotate('root',motion.rot(),None)
        motion.location('root',(0,0,0),None)
        motion.location('torso',(.011+.022*stride,-.02*work+.046*fall,
                             -.012-.022*stride**2-.095*work-.185*fall),f)
        motion.rotate('torso',motion.rot(1+9*work-11*hurt,1.1,13*turn),f)
        motion.rotate('hips',motion.rot(-.35,-2,-3+4*stride),f)
        motion.rotate('chest',motion.rot(1+6*work-8*hurt,3*hurt,2.6-6*stride+8*turn),f)
        motion.axis_world('head',motion.rot(14*work-8*hurt,-1,3+23*turn-8*work),f)
        motion.axis_world('neck',motion.rot(2+5*work,0,1),f)
        for side,sign in [('L',1),('R',-1)]:
            lift = .099*max(0,-sign*cos(p))**1.6 if walk else 0
            motion.location('foot_ik.'+side,(0,-.185*sign*stride,lift),f)
            motion.axis_world('shoulder.'+side,motion.rot(0,2,sign*(-2+4*stride)),f)
        motion.update()
        left = motion.pb['upper_arm_fk.L'].head
        motion.arm('L',left+V((.102+.078*fall,-.07+.115*stride-.22*work,-.472+.125*work+.022*stride**2+.03*fall)),
               (.7,1,.04),(-.065,-.14,-1),(-.275,-1,.04),f)
        right = motion.pb['upper_arm_fk.R'].head
        motion.arm('R',right+V((-.022-.07*fall,-.307-.04*stride-.134*reach-.071*work,
                            -.187+.038*stride+.081*hurt-.059*work)),
               (-.81,.175,-1),(.825,-.543,.225),(.008,-.069,1),f)
        motion.fingers(f,sin(p-.7))
        motion.rotate('root',motion.rot(-89*fall,0,0),f)
        motion.location('root',(0,0,.165*fall),f)
        motion.update()
S.frame_set(1)
motion.update()
bpy.ops.wm.save_as_mainfile(filepath=str(out / 'Herbalist-MPFB-Rigify.blend'),compress=True)

# Ship the native Rigify skin format supported by figureClips. The R2
# exporter resolves D/ relative to its working directory.
clips['idle'] = (1,145,3)
os.chdir(out)
for tier in ('gallery','field'):
    (out/'D'/tier).mkdir(parents=True,exist_ok=True)
os.environ['UNIT']='herbalist'
import exporter
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build_figures import check_mesh
for tier in ('gallery','field'):
    print(tier,check_mesh(out/'D'/tier/'herbalist.glb'))
