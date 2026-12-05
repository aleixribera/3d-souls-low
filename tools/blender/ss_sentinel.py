# The Sentinel, Starspire's statue (docs/story/starspire-progress.md "Foes"; pass 447): a tall reflection that stands as
# one of the place's statues until you come near, broad and heavy, a crown of glass shards round its hood, great shards
# on its shoulders, a long cloak to the floor and a glass greatsword in its right fist (the weapon bone, along +z).
# Built with tools/blender/starspire_kit.py; drawn 1.9x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- ss_sentinel --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, starspire_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, starspire_kit): importlib.reload(m)
from hookrock_kit import *
from starspire_kit import COL, facet, mask_head, body, legs, glass_blade
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.4, 1.12
POST = {'armL': (-0.2, 0, -0.2), 'elbowL': (-0.5, 0, 0), 'armR': (-0.45, 0, 0.1), 'elbowR': (-0.4, 0, 0)}   # greatsword held point down before it
Fg = Figure('sssent:', COL, SX=SX, arm=ARM, posture=POST)
mask_head(Fg, u=0.135, hood=1.05, crown=5)
body(Fg, SX, chest=1.35, cloak=0.85, shards=1.7, waist=1.1)
legs(Fg, thick=1.3)
glass_blade(Fg, length=1.5, width=0.11)
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/ss_sentinel-stance.png')
