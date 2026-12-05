# The Heavyweight, Bellbrawl's special (docs/story/bellbrawl-progress.md "The foes"; pass 444): a huge belted wrestler,
# all bare skin, a vast belly, thick bare legs set wide, a navy wrestling belt with a gold buckle and its front flap, a
# topknot, white tape on his wrists; arms out low and wide, ready to grab. The game draws him 1.6x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- bb_heavy --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, bellbrawl_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, bellbrawl_kit): importlib.reload(m)
from hookrock_kit import *
from bellbrawl_kit import COL, head, topknot, torso, trousers, bare_legs
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.44, 1.1
POST = {'chest': (0.2, 0, 0), 'armL': (-0.5, 0, -0.55), 'elbowL': (-0.8, 0, 0), 'armR': (-0.5, 0, 0.55), 'elbowR': (-0.8, 0, 0),
        'legL': (0, 0, 0.18), 'legR': (0, 0, -0.18), 'kneeL': (0.25, 0, 0), 'kneeR': (0.25, 0, 0)}
Fg = Figure('bbheavy:', dict(COL, skin=(0.82, 0.6, 0.42), mawashi=(0.1, 0.16, 0.36)), SX=SX, arm=ARM, posture=POST)
u = 0.13
hc = head(Fg, u=u, hc=(0, 1.78, 0.06), cheeks=1.35, nose=1.1, scowl=0.4, grin=0.6, jaw=1.15)
topknot(Fg, hc, u, bun=1.1)
torso(Fg, SX, chest=1.45, belly=1.55, arms=1.4)
m = fld('mawashi', (-0.6, 0.6, -0.55), (0.6, 1.08, 0.6))   # the belt round his hips and its front flap
m.add(E((0, 0.88, 0.02), (0.4, 0.13, 0.33)), 0.03); m.add(BX((0, 0.7, 0.33), (0.13, 0.17, 0.035), 0.02), 0.03)
Fg.put('spin', 'mawashi', surface(m, 180))
gd = fld('gold', (-0.2, 0.75, 0.25), (0.2, 1.0, 0.45), 0.005); gd.add(BX((0, 0.88, 0.355), (0.08, 0.06, 0.02), 0.01), 0.0)
Fg.put('spin', 'gold', surface(gd, 50, 2, 1))
bare_legs(Fg, thick=1.5)
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/bb_heavy-stance.png')
