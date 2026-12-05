# The Flicker, Starspire's mover (docs/story/starspire-progress.md "Foes"; pass 447): a thin, quick reflection leaning
# into its dart, its hood drawn to a long point behind, short cape, a long thin needle of glass in its right hand and a
# shard grown from its left forearm. Built with tools/blender/starspire_kit.py; drawn 1.3x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- ss_flicker --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, starspire_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, starspire_kit): importlib.reload(m)
from hookrock_kit import *
from starspire_kit import COL, facet, mask_head, body, legs, glass_blade
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.27, 1.05
POST = {'chest': (0.3, 0, 0), 'head': (-0.25, 0, 0), 'armL': (0.35, 0, -0.55), 'elbowL': (-0.4, 0, 0), 'armR': (-0.6, 0, 0.35), 'elbowR': (-0.5, 0, 0)}   # leaning into the dart
Fg = Figure('ssflick:', COL, SX=SX, arm=ARM, posture=POST)
hc = Fg.at('head', (0, 0.11, 0.02))
mask_head(Fg, u=0.12, hc=tuple(hc), peak=1.3)
body(Fg, SX, chest=0.85, cloak=0.25, shards=0.7, waist=0.85)
legs(Fg, thick=0.85)
glass_blade(Fg, length=1.1, width=0.035)
el, wr = Fg.J('elbowL'), Fg.wrist('L')   # a shard grown along the left forearm, edge out
sd = fld_around('shard', [el, wr + (0, 0, 0.4)], 0.15, 0.005)
sd.add(CH([lerp(el, wr, 0.2) + (0.04, 0, 0), lerp(el, wr, 0.8) + (0.08, 0.0, 0.1), wr + (0.06, -0.1, 0.3)], [0.05, 0.035, 0.006], 0.0), 0.01)
Fg.put('elbowL', 'shard', facet(sd, 60))
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/ss_flicker-stance.png')
