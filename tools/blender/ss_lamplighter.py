# The Lamplighter, Starspire's miniboss (docs/story/starspire-progress.md "Foes"; pass 447): a giant reflection, stooped
# under a heavy indigo cloak, a mask with a crown of shards, carrying the old lamp on a long gold-banded pole in its
# right fist (the weapon bone, along +z): a brass lantern cage hung from the pole's end with its lens lit gold. Its own
# light falls before it (MODEL_DEFS.ssLamplighter, glass.carry). Built with tools/blender/starspire_kit.py; drawn 1.9x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- ss_lamplighter --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, starspire_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, starspire_kit): importlib.reload(m)
from hookrock_kit import *
from starspire_kit import COL, facet, mask_head, body, legs, glass_blade
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.42, 1.15
POST = {'chest': (0.15, 0, 0), 'head': (-0.1, 0, 0), 'armL': (-0.3, 0, -0.3), 'elbowL': (-0.8, 0, 0), 'armR': (-0.7, 0, 0.15), 'elbowR': (-0.5, 0, 0)}   # stooped, the pole held out before it
Fg = Figure('sslamp:', COL, SX=SX, arm=ARM, posture=POST)
hc = Fg.at('head', (0, 0.11, 0.02))
mask_head(Fg, u=0.14, hc=tuple(hc), hood=1.1, crown=3)
body(Fg, SX, chest=1.4, cloak=0.8, shards=1.2, waist=1.15)
legs(Fg, thick=1.3)
wr = Fg.wrist('R'); g = wr + (0, -0.05, 0)
pole = fld_around('gold', [g + (0, 0, -0.5), g + (0, 0.3, 1.3)], 0.12, 0.006)
pole.add(C(g + (0, 0, -0.45), g + (0, 0.2, 1.15), 0.035, 0.03), 0.0)
pole.add(CH([g + (0, 0.2, 1.1), g + (0, 0.36, 1.28), g + (0, 0.26, 1.42)], [0.03, 0.03, 0.025], 0.0), 0.0)   # the hook at its end
Fg.put('weapon', 'gold', surface(pole, 160, 2, 1))
lc = g + (0, -0.05, 1.42)   # the lantern hangs under the hook
cg = fld_around('dark', [lc + (-0.2, -0.3, -0.2), lc + (0.2, 0.3, 0.2)], 0.05, 0.005)
for a in range(6):
    ang = a * math.pi / 3
    o = np.array((math.sin(ang) * 0.16, 0, math.cos(ang) * 0.16))
    cg.add(C(lc + o + (0, -0.22, 0), lc + o + (0, 0.16, 0), 0.018, 0.018), 0.0)
cg.add(CYL(lc + (0, 0.16, 0), lc + (0, 0.22, 0), 0.2), 0.01); cg.add(CYL(lc + (0, -0.28, 0), lc + (0, -0.22, 0), 0.19), 0.01)
cg.add(C(lc + (0, 0.22, 0), lc + (0, 0.42, 0), 0.14, 0.02), 0.01)
Fg.put('weapon', 'dark', surface(cg, 200, 2, 1))
ln = fld_around('lamp', [lc + (-0.15, -0.2, -0.15), lc + (0.15, 0.15, 0.15)], 0.03, 0.005)
ln.add(E(lc + (0, -0.03, 0), (0.13, 0.17, 0.13)), 0.0)
Fg.put('weapon', 'lamp', facet(ln, 80))
names = Fg.bake(5000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/ss_lamplighter-stance.png')
