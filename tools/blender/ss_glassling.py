# The Glassling, Starspire's crowd foe (docs/story/starspire-progress.md "Foes"; pass 447): one of Gemini's reflections,
# a figure of faceted mirror-glass in a cloak of the stolen night, a blank silver mask under its hood, a blade of glass
# grown from its right hand (the weapon bone, along +z). Built with tools/blender/starspire_kit.py; drawn 1.35x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- ss_glassling --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, starspire_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, starspire_kit): importlib.reload(m)
from hookrock_kit import *
from starspire_kit import COL, facet, mask_head, body, legs, glass_blade
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.3, 1.0
POST = {'armL': (-0.25, 0, -0.25), 'elbowL': (-0.7, 0, 0), 'armR': (-0.3, 0, 0.12), 'elbowR': (-0.6, 0, 0)}   # blade low before it, left hand open
Fg = Figure('ssglass:', COL, SX=SX, arm=ARM, posture=POST)
mask_head(Fg, peak=0.4)
body(Fg, SX, chest=1.0, cloak=0.55, shards=1.0)
legs(Fg)
glass_blade(Fg, length=0.95)
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/ss_glassling-stance.png')
