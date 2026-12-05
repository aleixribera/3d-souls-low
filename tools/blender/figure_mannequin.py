# The figure kit's bare body (docs/bosses/figure-method.md): figure_kit's torso, arms, legs, hands and boots on a Body
# with no clothes, so a change to the shared anatomy can be judged on its own before any boss wears it.
#   blender -b --factory-startup -P tools/blender/figure_render.py -- figure_mannequin <out.png>
import importlib
import bpy
import numpy as np
import toon, toon_rig, sdf_blender, figure_kit as FK
for m in (sdf_blender, toon, toon_rig, FK): importlib.reload(m)
from toon import Body
from toon_rig import P

SX, EL, FY = 0.36, 1.25, 0.93
B = Body(dict(h=2.0, head=0.07, neck=0.026, hy=0.0, legs=0.46, shz=0.795, sw=0.17, chest=0.15, waist=0.09, hips=0.1, depth=0.72,
              hand=1.3, limb=0.92, fore=1.0, leg_r=0.8,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(0, -1, 0))},
              stance=0.08, feet={'r': P(-0.16, 0.06, 0.0), 'l': P(0.16, 0.06, 0.0)}), roles=('skin',))
R = FK.FigureRig('m:', {'skin': (0.75, 0.62, 0.52), 'boots': (0.1, 0.08, 0.07)})
t = B.field('torso'); FK.torso(B, t)
R.put('chest', 'skin', FK.surface(t, 2500))
for k, bone in (('r', 'R'), ('l', 'L')):
    a = B.field('arm' + k); FK.arm(B, a, k); FK.grip_hand(B, a, k)
    R.put('arm' + bone, 'skin', FK.surface(a, 1200))
    l = B.field('leg' + k); FK.leg(B, l, k, to=0.75)
    R.put('leg' + bone, 'skin', FK.surface(l, 1000))
    b = B.field('boot' + k); FK.boot(B, b, k, top=0.7)
    R.put('knee' + bone, 'boots', FK.surface(b, 700))
hd = B.field('head'); from sdf_sculpt import sphere, v3; hd.add(sphere(v3((0, 0, B.hz)), B.rh)); hd.add(sphere(v3((0, 0, B.sh_z + 0.05)), 0.06), 0.04)
R.put('head', 'skin', FK.surface(hd, 400))
names = R.bake()
result = toon_rig.report(names)
