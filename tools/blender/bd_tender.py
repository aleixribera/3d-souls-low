# The Tender, Brassdeep's mover (docs/story/brassdeep-progress.md "The foes"; pass 446): the line-tender who runs the
# hose for a helmeted diver: lithe, bare-headed but for a knit cap with brass goggles pushed up on it, a dark oilcloth
# smock, rubber boots, a coil of red air hose slung from his left shoulder to his right hip; a hook knife in his right
# fist (the weapon bone, along +z: a short grip, a curved iron bill). The game draws him 1.22x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- bd_tender --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, brassdeep_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, brassdeep_kit): importlib.reload(m)
from hookrock_kit import *
from brassdeep_kit import COL, head, bonnet, helmet, corselet, dress, legs, hose, pole
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.26, 1.08
POST = {'chest': (0.2, 0, 0), 'head': (-0.15, 0, 0), 'armL': (0.2, 0, -0.5), 'elbowL': (-0.6, 0, 0), 'armR': (-0.6, 0, 0.35), 'elbowR': (-0.7, 0, 0), 'legL': (-0.3, 0, 0.1), 'kneeL': (0.4, 0, 0)}
Fg = Figure('bdtend:', COL, SX=SX, arm=ARM, posture=POST)
u = 0.13
hc = head(Fg, u=u, hc=Fg.at('head', (0, 0.06, 0.02)), scowl=0.4, grin=1.6)
cp = fld('cap', tuple(hc + (-0.2, 0.0, -0.2)), tuple(hc + (0.2, 0.35, 0.2)))   # the knit cap
cp.add(E(hc + (0, 0.5 * u, -0.1 * u), (0.98 * u, 0.72 * u, 0.98 * u)), 0.02)
cp.clip(Prim(lambda x, y, z: (hc[1] + 0.15 * u) - z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
Fg.put('head', 'cap', surface(cp, 110))
gg = fld('brass', tuple(hc + (-0.2, 0.0, -0.05)), tuple(hc + (0.2, 0.3, 0.25)), 0.004)   # the goggles, pushed up
for s in (-1, 1): gg.add(RING(hc + (s * 0.42 * u, 0.62 * u, 0.82 * u), (0, 0.4, 1), 0.3 * u, 0.07 * u), 0.0)
Fg.put('head', 'brass', surface(gg, 80, 2, 1))
dress(Fg, SX, chest=0.82, slot='cap', patch=False, gloves=False)
legs(Fg, thick=0.82, slot='canvas', lead=(False, False))
co = fld('hose', (-0.6, 0.8, -0.5), (0.6, 1.9, 0.5), 0.006)   # the coil of hose over his shoulder
for d in (-0.035, 0.035): co.add(RING((d, 1.3 + d, 0), (0.7, 0.7, 0), 0.33, 0.04), 0.01)
Fg.put('chest', 'hose', surface(co, 160))
g, tip = pole(Fg, 0.3, back=0.08, r=0.03, slot='wood')
hk = fld_around('iron', [tip + (-0.1, -0.1, -0.05), tip + (0.1, 0.3, 0.35)], 0.03, 0.004)
hk.add(CH([tip, tip + (0, 0.04, 0.2), tip + (0, 0.16, 0.3), tip + (0, 0.26, 0.24)], [0.03, 0.026, 0.02, 0.008], 0.0), 0.0)
Fg.put('weapon', 'iron', surface(hk, 70, 2, 1))
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/bd_tender-stance.png')
