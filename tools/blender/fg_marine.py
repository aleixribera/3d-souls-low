# The Marine, Frostgate's crowd foe (docs/story/frostgate-progress.md "Foes"; pass 431): the King's navy in winter, a
# stocky young man in the night navy coat with white cross-belts, a tall black shako with a brass plate and a red
# plume, a round navy shield on his left arm (a white anchor on it) and a cutlass in his right fist (the weapon bone,
# along +z). Built with tools/blender/frostgate_kit.py; the game draws him 1.4x (MODEL_DEFS.fgMarine).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- fg_marine --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, frostgate_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, frostgate_kit): importlib.reload(m)
from hookrock_kit import *
from frostgate_kit import COL, head, coat, legs, cutlass, round_shield
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.3, 1.05
POST = {'armL': (-0.5, 0, -0.1), 'elbowL': (-1.2, 0, 0), 'armR': (-0.2, 0, 0.12), 'elbowR': (-0.5, 0, 0)}   # shield up before him, cutlass low
Fg = Figure('fgmarine:', dict(COL, plume=(0.7, 0.08, 0.06)), SX=SX, arm=ARM, posture=POST)
hc = head(Fg, scowl=0.7, grin=0.7)
# the shako: a tall black drum of a hat, a brass plate on its front, a short peak, a red plume
u = 0.13
sk = fld('hat', tuple(hc + (-0.2, 0.0, -0.2)), tuple(hc + (0.2, 0.55, 0.3)))
sk.add(C(hc + (0, 0.6 * u, -0.01), hc + (0, 2.9 * u, -0.02), 0.9 * u, 1.0 * u), 0.02); sk.add(CYL(hc + (0, 2.6 * u, -0.02), hc + (0, 3.0 * u, -0.02), 1.02 * u), 0.02)
sk.add(E(hc + (0, 0.7 * u, 0.85 * u), (0.75 * u, 0.06, 0.4 * u)), 0.02)   # the peak
Fg.put('head', 'hat', surface(sk, 160))
br = fld('brass', tuple(hc + (-0.15, 0.1, 0.0)), tuple(hc + (0.15, 0.45, 0.25)), 0.004)
br.add(BX(hc + (0, 1.7 * u, 0.95 * u), (0.32 * u, 0.42 * u, 0.04 * u), 0.03 * u), 0.0)
br.add(CYL(hc + (0, 2.85 * u, -0.02), hc + (0, 3.0 * u, -0.02), 1.04 * u), 0.0); br.sub(CYL(hc + (0, 2.8 * u, -0.02), hc + (0, 3.05 * u, -0.02), 0.95 * u), 0.0)
Fg.put('head', 'brass', surface(br, 80, 2, 1))
pl = fld('plume', tuple(hc + (-0.1, 0.3, -0.1)), tuple(hc + (0.1, 0.75, 0.2)), 0.005)
pl.add(CH([hc + (0, 3.0 * u, 0.55 * u), hc + (0, 3.6 * u, 0.62 * u), hc + (0, 4.3 * u, 0.5 * u)], [0.12 * u, 0.2 * u, 0.06 * u], 0.03), 0.02)
Fg.put('head', 'plume', surface(pl, 60))
coat(Fg, SX, chest=1.05)
legs(Fg)
cutlass(Fg)
round_shield(Fg)
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/fg_marine-stance.png')
