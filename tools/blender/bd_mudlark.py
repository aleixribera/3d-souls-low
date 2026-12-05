# The Mudlark, Brassdeep's crowd foe (docs/story/brassdeep-progress.md "The foes"; pass 446): a salvage diver in a
# patched canvas dress and half a helmet (a brass bonnet, his face open), one lead boot and one rubber one (the suits are
# shared out: nobody has a whole one), his air hose from the bonnet's back down over his shoulder; a boat hook in his
# right fist (the weapon bone, along +z: an ash pole, an iron hook and spike). The game draws him 1.35x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- bd_mudlark --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, brassdeep_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, brassdeep_kit): importlib.reload(m)
from hookrock_kit import *
from brassdeep_kit import COL, head, bonnet, dress, legs, hose, pole
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.3, 1.05
POST = {'armL': (-0.7, 0, -0.15), 'elbowL': (-1.1, 0, 0), 'armR': (-0.35, 0, 0.15), 'elbowR': (-0.7, 0, 0)}   # the hook held low before him in both hands
Fg = Figure('bdmud:', COL, SX=SX, arm=ARM, posture=POST)
u = 0.14
hc = head(Fg, u=u, scowl=0.7, grin=0.9)
bonnet(Fg, hc, u)
dress(Fg, SX, chest=1.05)
legs(Fg, lead=(True, False))
hose(Fg, [hc + (0.0, 0.0, -0.17), (0.08, 1.62, -0.24), (0.2, 1.45, -0.24), (0.26, 1.2, -0.2), (0.28, 1.0, -0.1)])
g, tip = pole(Fg, 1.2, back=0.3)
hk = fld_around('iron', [tip + (-0.1, -0.2, -0.1), tip + (0.1, 0.25, 0.32)], 0.03, 0.004)   # the hook and its spike
hk.add(CH([tip, tip + (0, 0.0, 0.24), tip + (0, 0.14, 0.26), tip + (0, 0.18, 0.12)], [0.026, 0.024, 0.019, 0.008], 0.0), 0.0)
Fg.put('weapon', 'iron', surface(hk, 70, 2, 1))
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/bd_mudlark-stance.png')
