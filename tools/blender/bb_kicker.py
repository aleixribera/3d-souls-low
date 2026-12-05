# The Kicker, Bellbrawl's mover (docs/story/bellbrawl-progress.md "The foes"; pass 444): a lithe boxer who never stands
# square. Lean, side-on, a short saffron vest open over his chest, a green headband with long tails, black trousers bound
# with tape at the shins, bare feet; lead fist low, rear fist high. The game draws him 1.25x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- bb_kicker --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, bellbrawl_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, bellbrawl_kit): importlib.reload(m)
from hookrock_kit import *
from bellbrawl_kit import COL, head, topknot, torso, trousers, bare_legs
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.26, 1.05
POST = {'chest': (0.1, 0.3, 0), 'head': (-0.05, -0.3, 0), 'armL': (-1.0, 0, -0.4), 'elbowL': (-1.7, 0, 0), 'armR': (-0.6, 0, 0.3), 'elbowR': (-1.6, 0, 0),
        'legL': (-0.25, 0, 0.12), 'kneeL': (0.35, 0, 0)}
Fg = Figure('bbkick:', dict(COL, vest=(0.9, 0.63, 0.14), pants=(0.07, 0.07, 0.08), sash=(0.15, 0.55, 0.42)), SX=SX, arm=ARM, posture=POST)
u = 0.125
hc = head(Fg, u=u, scowl=0.5, grin=1.2, jaw=0.9)
topknot(Fg, hc, u, bun=0.8, band='sash')
torso(Fg, SX, chest=0.82, belly=0.8, arms=0.85)
v = fld('vest', (-0.5, 0.95, -0.4), (0.5, 1.75, 0.4))   # the short vest, open down the front
v.add(E((0, 1.36, 0.0), (0.24, 0.3, 0.165)), 0.02); v.sub(E((0, 1.36, 0.0), (0.225, 0.4, 0.15)), 0.0)
v.sub(BX((0, 1.3, 0.2), (0.07, 0.5, 0.1)), 0.03); v.clip(Prim(lambda x, y, z: 1.08 - z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
Fg.put('chest', 'vest', surface(v, 200))
trousers(Fg, wide=0.9, thick=0.85, shin='tape')
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/bb_kicker-stance.png')
