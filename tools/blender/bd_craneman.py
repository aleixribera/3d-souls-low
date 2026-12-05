# The Craneman, a Brassdeep special (docs/story/brassdeep-progress.md "The foes"; pass 446): a crane hand from the
# gantries: broad, rust-orange overalls, a flat cap, big leather gloves, a length of chain over his shoulder; rubber
# boots. A great spanner in his right fist (the weapon bone, along +z: an iron shank, an open jaw). From far he drops the
# load where you stand. The game draws him 1.45x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- bd_craneman --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, brassdeep_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, brassdeep_kit): importlib.reload(m)
from hookrock_kit import *
from brassdeep_kit import COL, head, bonnet, helmet, corselet, dress, legs, hose, pole
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.36, 1.12
POST = {'armL': (-0.2, 0, -0.3), 'elbowL': (-0.5, 0, 0), 'armR': (-0.5, 0, 0.25), 'elbowR': (-0.8, 0, 0)}
Fg = Figure('bdcrane:', COL, SX=SX, arm=ARM, posture=POST)
u = 0.14
hc = head(Fg, u=u, hc=(0, 1.82, 0.03), cheeks=1.2, nose=1.3, scowl=0.9, grin=0.5)
cp = fld('cap', tuple(hc + (-0.25, -0.05, -0.25)), tuple(hc + (0.25, 0.3, 0.35)))   # a flat cap, its peak out over the eyes
cp.add(E(hc + (0, 0.55 * u, 0.0), (1.08 * u, 0.42 * u, 1.1 * u)), 0.02); cp.add(E(hc + (0, 0.42 * u, 0.95 * u), (0.8 * u, 0.06, 0.55 * u)), 0.02)
cp.clip(Prim(lambda x, y, z: (hc[1] + 0.3 * u) - z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
Fg.put('head', 'cap', surface(cp, 110))
dress(Fg, SX, chest=1.2, belly=1.15, slot='rust', patch=False)
legs(Fg, thick=1.2, slot='rust', lead=(False, False))
ch = fld('iron', (-0.6, 0.8, -0.5), (0.6, 1.8, 0.5), 0.006)   # a chain over his left shoulder, links as beads
pts = [(0.36, 1.66, 0.0), (0.2, 1.48, 0.26), (-0.05, 1.25, 0.27), (-0.28, 1.0, 0.18), (-0.32, 0.9, 0.0)]
for a, b in zip(pts, pts[1:]):
    for t in np.linspace(0, 1, 4, endpoint=False): ch.add(S(lerp(a, b, t), 0.04), 0.0)
Fg.put('chest', 'iron', surface(ch, 160))
g, tip = pole(Fg, 0.75, back=0.12, r=0.035, slot='steel')
jw = fld_around('steel', [tip + (-0.15, -0.15, -0.1), tip + (0.15, 0.2, 0.25)], 0.03, 0.005)   # the open jaw
jw.add(RING(tip + (0, 0, 0.1), (1, 0, 0), 0.12, 0.04), 0.0); jw.sub(BX(tip + (0, 0, 0.24), (0.1, 0.06, 0.1)), 0.0)
Fg.put('weapon', 'steel', surface(jw, 80, 2, 1))
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/bd_craneman-stance.png')
