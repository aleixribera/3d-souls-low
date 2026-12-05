# The Flenser, Stormhold's crowd foe (docs/story/stormhold-progress.md "Foes"; pass 441): one of the village's flensers,
# a stocky man in Mother Agathe's storm-yellow oilskin to the shins and a sou'wester, black sea boots, a long flensing
# spade in his right fist (the weapon bone, along +z: an ash pole, a broad flat steel spade). The game draws him 1.35x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- sh_flenser --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, stormhold_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, stormhold_kit): importlib.reload(m)
from hookrock_kit import *
from stormhold_kit import COL, head, souwester, oilskin, legs, pole, flat_blade
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.3, 1.05
POST = {'armL': (-0.7, 0, -0.15), 'elbowL': (-1.1, 0, 0), 'armR': (-0.35, 0, 0.15), 'elbowR': (-0.7, 0, 0)}   # the spade held low before him in both hands
Fg = Figure('shflen:', COL, SX=SX, arm=ARM, posture=POST)
u = 0.13
hc = head(Fg, u=u, scowl=0.8, grin=0.6)
bd = fld('beard', tuple(hc + (-0.2, -0.3, 0.0)), tuple(hc + (0.2, 0.0, 0.25)))   # a short dark beard
bd.add(E(hc + (0, -0.55 * u, 0.55 * u), (0.75 * u, 0.5 * u, 0.5 * u)), 0.03); bd.sub(E(hc + (0, -0.35 * u, 1.0 * u), (0.3 * u, 0.12 * u, 0.3 * u)), 0.01)
Fg.put('head', 'beard', surface(bd, 90))
souwester(Fg, hc, u)
oilskin(Fg, SX, chest=1.05, skirt=0.6)
legs(Fg)
g, tip = pole(Fg, 1.55, back=0.35)
flat_blade(Fg, tip + (0, -0.02, 0.12), (0.01, 0.12, 0.17))
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/sh_flenser-stance.png')
