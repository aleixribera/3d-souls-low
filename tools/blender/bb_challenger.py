# The Challenger, Bellbrawl's crowd foe (docs/story/bellbrawl-progress.md "The foes"; pass 444): a tournament scrapper
# waiting his turn at the ropes. Bare-chested, a black topknot, white tape round his fists, wide indigo trousers bound at
# the shins, a red sash; fists up before his face. No weapon: his fists are his blows. The game draws him 1.3x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- bb_challenger --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, bellbrawl_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, bellbrawl_kit): importlib.reload(m)
from hookrock_kit import *
from bellbrawl_kit import COL, head, topknot, torso, trousers, bare_legs
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.3, 1.05
POST = {'chest': (0.15, 0, 0), 'armL': (-1.2, 0, -0.25), 'elbowL': (-1.8, 0, 0), 'armR': (-1.0, 0, 0.3), 'elbowR': (-1.9, 0, 0)}   # fists up
Fg = Figure('bbchal:', COL, SX=SX, arm=ARM, posture=POST)
u = 0.13
hc = head(Fg, u=u, scowl=0.9, grin=0.8)
topknot(Fg, hc, u)
torso(Fg, SX, chest=1.0, belly=0.95)
trousers(Fg, wide=1.15)
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/bb_challenger-stance.png')
