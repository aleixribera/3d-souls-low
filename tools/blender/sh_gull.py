# The Gull, Stormhold's mover (docs/story/stormhold-progress.md "Foes"; pass 441): a skinny lad of the village who runs
# the stilt-walks, a red knit cap, a striped jersey under an open short oilskin, bare shins and big boots; a boat hook on
# a short pole in his right fist (the weapon bone, along +z). The game draws him 1.25x (MODEL_DEFS.shGull).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- sh_gull --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, stormhold_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, stormhold_kit): importlib.reload(m)
from hookrock_kit import *
from stormhold_kit import COL, head, souwester, oilskin, legs, pole, flat_blade
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.26, 1.08
POST = {'armL': (0.2, 0, -0.5), 'elbowL': (-0.6, 0, 0), 'armR': (-0.6, 0, 0.35), 'elbowR': (-0.7, 0, 0)}
Fg = Figure('shgull:', dict(COL, cap=(0.75, 0.1, 0.08), jersey=(0.9, 0.9, 0.86), stripe=(0.1, 0.16, 0.42)), SX=SX, arm=ARM, posture=POST)
u = 0.13
hc = head(Fg, u=u, scowl=0.3, grin=1.5)
cp = fld('cap', tuple(hc + (-0.2, 0.0, -0.2)), tuple(hc + (0.2, 0.35, 0.2)))   # a red knit cap with a bobble
cp.add(E(hc + (0, 0.5 * u, -0.1 * u), (0.98 * u, 0.75 * u, 0.98 * u)), 0.02); cp.add(S(hc + (0, 1.35 * u, -0.25 * u), 0.25 * u), 0.04)
cp.clip(Prim(lambda x, y, z: (hc[1] + 0.15 * u) - z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
Fg.put('head', 'cap', surface(cp, 120))
ch = fld('jersey', (-0.5, 0.85, -0.35), (0.5, 1.75, 0.35))
ch.add(E((0, 1.33, 0.0), (0.22, 0.3, 0.16))); ch.add(E((0, 1.05, 0.0), (0.19, 0.15, 0.14)), 0.08)
for s in (-1, 1): ch.add(S((s * SX * 0.95, 1.52, 0), 0.08), 0.08)
st, body = bands(ch, 0.11, 1.0, 'stripe')   # his jersey's blue stripes, as geometry
Fg.put('chest', 'jersey', surface(body, 260)); Fg.put('chest', 'stripe', surface(st, 240))
sk = fld('oil', (-0.45, 0.6, -0.4), (0.45, 1.1, 0.4))   # a short open oilskin skirt
sk.add(C((0, 1.04, 0), (0, 0.72, -0.02), 0.2, 0.25), 0.03); sk.sub(C((0, 0.98, 0), (0, 0.66, -0.02), 0.165, 0.215), 0.0); sk.sub(BX((0, 0.85, 0.3), (0.1, 0.3, 0.15)), 0.03)
Fg.put('spin', 'oil', surface(sk, 200))
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fld_around('jersey', [sh, el], 0.12); a.add(C(sh, el, 0.07, 0.06), 0.02); Fg.put('arm' + k, 'jersey', surface(a, 70))
    b = fld_around('skin', [el, wr], 0.12); b.add(C(el, wr, 0.055, 0.045), 0.02); b.add(E(wr + (0, -0.04, 0.0), (0.05, 0.07, 0.065)), 0.02); Fg.put('elbow' + k, 'skin', surface(b, 70))
legs(Fg, thick=0.85, boot=1.15)
g, tip = pole(Fg, 1.2, back=0.25, r=0.025)
hk = fld_around('iron', [tip + (-0.1, -0.2, -0.1), tip + (0.1, 0.25, 0.25)], 0.03, 0.004)
hk.add(CH([tip, tip + (0, 0.0, 0.18), tip + (0, 0.12, 0.2), tip + (0, 0.16, 0.08)], [0.025, 0.022, 0.018, 0.008], 0.0), 0.0)
Fg.put('weapon', 'iron', surface(hk, 70, 2, 1))
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/sh_gull-stance.png')
