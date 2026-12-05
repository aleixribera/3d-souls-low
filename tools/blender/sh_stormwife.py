# The Storm Wife (docs/story/stormhold-progress.md "Foes"; pass 441): an old whaler's widow in black, a black shawl over
# her head and shoulders, a long black skirt, a grey face and white hair, a ship's lantern hung from the top of a long
# iron pole in her right fist (the weapon bone, along +z), its glass lit (`lamp`). She calls the storm down where you
# stand. The game draws her 1.3x (MODEL_DEFS.shStormWife).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- sh_stormwife --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, stormhold_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, stormhold_kit): importlib.reload(m)
from hookrock_kit import *
from stormhold_kit import COL, head, souwester, oilskin, legs, pole, flat_blade
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.27, 1.05
POST = {'chest': (0.25, 0, 0), 'head': (-0.15, 0, 0), 'armL': (-0.3, 0, -0.2), 'elbowL': (-1.2, 0, 0), 'armR': (-0.9, 0, 0.2), 'elbowR': (-0.6, 0, 0)}
Fg = Figure('shwife:', dict(COL, shawl=(0.04, 0.04, 0.06), skirt=(0.06, 0.05, 0.07), lamp=(1.0, 0.8, 0.4), brass=(0.75, 0.55, 0.2)), SX=SX, arm=ARM, posture=POST)
u = 0.125
hc = head(Fg, u=u, cheeks=0.85, nose=1.4, scowl=1.2, grin=0.3)
hr = fld('hair', tuple(hc + (-0.2, -0.3, -0.25)), tuple(hc + (0.2, 0.2, 0.1)))   # white hair from under the shawl
hr.add(E(hc + (0, -0.3 * u, -0.5 * u), (1.0 * u, 1.3 * u, 0.7 * u)), 0.03)
Fg.put('head', 'hair', surface(hr, 90))
sw = fld('shawl', tuple(hc + (-0.3, -0.5, -0.3)), tuple(hc + (0.3, 0.3, 0.25)))   # the shawl over her head, open at the face
sw.add(E(hc + (0, 0.15 * u, -0.15 * u), (1.15 * u, 1.2 * u, 1.15 * u)), 0.03); sw.sub(E(hc + (0, -0.15 * u, 0.9 * u), (0.75 * u, 0.95 * u, 0.6 * u)), 0.02)
sw.sub(E(hc + (0, 0.05 * u, -0.15 * u), (1.0 * u, 1.05 * u, 1.0 * u)), 0.0)
Fg.put('head', 'shawl', surface(sw, 160))
ch = fld('shawl', (-0.55, 0.85, -0.45), (0.55, 1.8, 0.45))
ch.add(E((0, 1.33, 0.0), (0.24, 0.3, 0.18))); ch.add(E((0, 1.48, -0.02), (0.36, 0.14, 0.24)), 0.08)   # the shawl over her shoulders
Fg.put('chest', 'shawl', surface(ch, 260))
sk = fld('skirt', (-0.6, 0.0, -0.6), (0.6, 1.12, 0.6))   # the long black skirt to the boards
sk.add(C((0, 1.06, 0), (0, 0.04, 0), 0.22, 0.42), 0.04)   # solid to the boards
Fg.put('spin', 'skirt', surface(sk, 300))
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fld_around('shawl', [sh, el], 0.12); a.add(C(sh, el, 0.075, 0.065), 0.02); Fg.put('arm' + k, 'shawl', surface(a, 70))
    b = fld_around('shawl', [el, wr], 0.12); b.add(C(el, lerp(el, wr, 0.85), 0.065, 0.06), 0.02); Fg.put('elbow' + k, 'shawl', surface(b, 60))
    h = fld_around('skin', [wr], 0.12, 0.005); h.add(E(wr + (0, -0.04, 0.0), (0.05, 0.075, 0.06)), 0.0); Fg.put('elbow' + k, 'skin', surface(h, 60))
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = kn + (0, -0.38, 0)
    bo = fld_around('boots', [kn, an + (0, -0.1, 0.25)], 0.13, 0.006); bo.add(C(kn, an, 0.06, 0.06), 0.02); bo.add(E(an + (0, -0.03, 0.07), (0.06, 0.05, 0.12)), 0.02)
    bo.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    Fg.put('knee' + k, 'boots', surface(bo, 70))
g, tip = pole(Fg, 1.9, back=0.3, r=0.025, slot='iron')
lc = tip + (0, -0.3, 0.05)   # the lantern hangs from the pole's crook
ir = fld_around('iron', [tip + (-0.1, -0.5, -0.1), tip + (0.1, 0.12, 0.2)], 0.04, 0.005)
ir.add(CH([tip, tip + (0, 0.08, 0.08), tip + (0, 0.0, 0.12), lc + (0, 0.2, 0)], [0.022, 0.02, 0.018, 0.012], 0.0), 0.0)
ir.add(CYL(lc + (0, 0.1, 0), lc + (0, 0.15, 0), 0.1), 0.0); ir.add(CYL(lc + (0, -0.16, 0), lc + (0, -0.11, 0), 0.1), 0.0)
for a in range(4): ir.add(C(lc + (0.085 * math.cos(a * 1.5708 + 0.785), -0.12, 0.085 * math.sin(a * 1.5708 + 0.785)), lc + (0.085 * math.cos(a * 1.5708 + 0.785), 0.12, 0.085 * math.sin(a * 1.5708 + 0.785)), 0.012, 0.012), 0.0)
Fg.put('weapon', 'iron', surface(ir, 120, 2, 1))
lp = fld_around('lamp', [lc + (-0.1, -0.12, -0.1), lc + (0.1, 0.12, 0.1)], 0.02, 0.005); lp.add(CYL(lc + (0, -0.11, 0), lc + (0, 0.1, 0), 0.075), 0.01)
Fg.put('weapon', 'lamp', surface(lp, 50, 2, 1))
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/sh_stormwife-stance.png')
