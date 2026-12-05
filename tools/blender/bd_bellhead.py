# The Bellhead, a Brassdeep special (docs/story/brassdeep-progress.md "The foes"; pass 446): a salvage diver in the whole
# riveted helmet (Hale's kind: a brass ball, a barred port, two green-lit eyes), a brass corselet hung with lead weights,
# a grey-green canvas dress, both lead boots; his air hose out of the helmet's back. A rivet hammer in his right fist
# (the weapon bone, along +z: a short iron haft, a heavy square head). The game draws him 1.6x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- bd_bellhead --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, brassdeep_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, brassdeep_kit): importlib.reload(m)
from hookrock_kit import *
from brassdeep_kit import COL, head, bonnet, helmet, corselet, dress, legs, hose, pole
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.42, 1.12
POST = {'armL': (-0.3, 0, -0.35), 'elbowL': (-0.6, 0, 0), 'armR': (-0.35, 0, 0.3), 'elbowR': (-0.9, 0, 0)}
Fg = Figure('bdbell:', dict(COL, canvas=(0.36, 0.44, 0.38)), SX=SX, arm=ARM, posture=POST)
hc = np.array((0, 1.86, 0.03))
helmet(Fg, hc, R=0.27)
corselet(Fg, SX, chest=1.4)
dress(Fg, SX, chest=1.4, belly=1.2)
legs(Fg, thick=1.4, lead=(True, True), boot=1.1)
hose(Fg, [hc + (0.05, -0.05, -0.27), (0.1, 1.62, -0.42), (0.22, 1.3, -0.4), (0.3, 1.0, -0.3), (0.32, 0.85, -0.15)], r=0.05)
g, tip = pole(Fg, 0.85, back=0.15, r=0.04, slot='iron')
hd = fld_around('steel', [tip + (-0.2, -0.2, -0.15), tip + (0.2, 0.2, 0.15)], 0.03, 0.005)
hd.add(BX(tip + (0, 0, 0.02), (0.11, 0.11, 0.2), 0.03), 0.0)
Fg.put('weapon', 'steel', surface(hd, 80, 2, 1))
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/bd_bellhead-stance.png')
