# The Skater, Frostgate's mover (docs/story/frostgate-progress.md "Foes"; pass 431): a lean marine on blades, leaning
# into his stride, a long red scarf flying behind, a knitted navy cap with a white bobble, the navy coat cut short
# with its cross-belts, steel skate runners under his boots, a cutlass in his right fist (the weapon bone, along +z).
# The game draws him 1.35x (MODEL_DEFS.fgSkater).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- fg_skater --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, frostgate_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, frostgate_kit): importlib.reload(m)
from hookrock_kit import *
from frostgate_kit import COL, head, coat, legs, cutlass, round_shield
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.28, 1.05
POST = {'chest': (0.25, 0, 0), 'head': (-0.2, 0, 0), 'armL': (0.3, 0, -0.5), 'elbowL': (-0.4, 0, 0), 'armR': (-0.5, 0, 0.3), 'elbowR': (-0.6, 0, 0)}   # leaning into the stride
Fg = Figure('fgskate:', dict(COL, scarf=(0.75, 0.1, 0.08), knit=(0.1, 0.14, 0.4)), SX=SX, arm=ARM, posture=POST)
hc = Fg.at('head', (0, 0.13, 0.02))
u = 0.13
head(Fg, u=u, hc=tuple(hc), scowl=0.9, grin=0.9)
kc = fld('knit', tuple(hc + (-0.22, -0.05, -0.22)), tuple(hc + (0.22, 0.4, 0.22)))
up = Fg.at('head', (0, 1, 0)) - Fg.J('head'); up /= np.linalg.norm(up)
kc.add(E(hc + up * 0.45 * u - (0, 0, 0.08 * u), (1.02 * u, 0.75 * u, 1.02 * u)), 0.02); kc.clip(Prim(lambda x, y, z: (hc[1] + 0.25 * u) - z, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.01)
Fg.put('head', 'knit', surface(kc, 100))
bb = fld('belt', tuple(hc + (-0.12, 0.1, -0.15)), tuple(hc + (0.12, 0.35, 0.12)), 0.005); bb.add(S(hc + up * 1.25 * u - (0, 0, 0.1 * u), 0.3 * u), 0.0)
Fg.put('head', 'belt', surface(bb, 40))
coat(Fg, SX, chest=0.95, skirt=0.25)
sc = fld('scarf', (-0.4, 1.0, -0.9), (0.4, 1.8, 0.35), 0.006)   # the scarf round his neck, its long ends flying behind
nk = Fg.J('neck')
sc.add(RING(nk + (0, 0.02, 0.0), Fg.at('neck', (0, 1, 0)) - nk, 0.1, 0.045), 0.0)
sc.add(CH([nk + (0.05, 0.0, -0.08), nk + (0.15, 0.02, -0.4), nk + (0.1, -0.08, -0.7)], [0.05, 0.045, 0.035], 0.02), 0.01)
sc.add(CH([nk + (-0.04, -0.02, -0.08), nk + (-0.1, -0.1, -0.35), nk + (-0.18, -0.2, -0.55)], [0.045, 0.04, 0.03], 0.02), 0.01)
Fg.put('chest', 'scarf', surface(sc, 140))
legs(Fg, thick=0.95, blades=True)
cutlass(Fg)
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/fg_skater-stance.png')
