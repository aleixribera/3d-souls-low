# The Drum Major, Frostgate's miniboss (docs/story/frostgate-progress.md "Foes"; pass 431): a giant of the fort's band,
# barrel-chested in the navy coat with gold-laced cross-belts, a towering black bearskin, a great walrus moustache, a
# huge bass drum strapped to his chest (red hoops, a white head with a gold anchor), and a long mace in his right fist
# (the weapon bone, along +z: a black staff, a gold ball head and chain). The game draws him 1.7x (MODEL_DEFS.fgDrumMajor).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- fg_drummajor --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, frostgate_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, frostgate_kit): importlib.reload(m)
from hookrock_kit import *
from frostgate_kit import COL, head, coat, legs, cutlass, round_shield
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.4, 1.15
POST = {'armL': (-0.35, 0, -0.35), 'elbowL': (-1.0, 0, 0), 'armR': (-0.15, 0, 0.2), 'elbowR': (-0.6, 0, 0)}
Fg = Figure('fgmajor:', dict(COL, drum=(0.75, 0.08, 0.06), gold=(0.95, 0.75, 0.25), fur=(0.02, 0.02, 0.03)), SX=SX, arm=ARM, posture=POST)
u = 0.14
hc = head(Fg, u=u, hc=(0, 1.83, 0.02), cheeks=1.2, nose=1.5, scowl=1.0, grin=0.6)
mo = fld('hair', tuple(hc + (-0.25, -0.2, 0.0)), tuple(hc + (0.25, 0.05, 0.25)), 0.004)   # the walrus moustache
for s in (-1, 1): mo.add(CH([hc + (0, -0.3 * u, 1.0 * u), hc + (s * 0.5 * u, -0.38 * u, 0.85 * u), hc + (s * 0.95 * u, -0.7 * u, 0.5 * u)], [0.15 * u, 0.13 * u, 0.06 * u], 0.03), 0.02)
Fg.put('head', 'hair', surface(mo, 80))
bs = fld('fur', tuple(hc + (-0.3, 0.0, -0.3)), tuple(hc + (0.3, 0.85, 0.3)))   # the bearskin, half his head again
bs.add(E(hc + (0, 2.6 * u, -0.1 * u), (1.15 * u, 2.3 * u, 1.1 * u)), 0.03)
for i in range(14):
    a = i / 14 * math.tau; bs.add(S(hc + (1.05 * u * math.cos(a), (1.2 + 2.6 * (i % 3) / 3) * u, -0.1 * u + 1.0 * u * math.sin(a)), 0.3 * u), 0.08)   # tufts
Fg.put('head', 'fur', surface(bs, 220))
gc = fld('gold', tuple(hc + (-0.2, -0.2, -0.2)), tuple(hc + (0.2, 0.6, 0.3)), 0.004)
gc.add(CH([hc + (-0.9 * u, 0.6 * u, 0.4 * u), hc + (0, -0.6 * u, 0.95 * u), hc + (0.9 * u, 0.6 * u, 0.4 * u)], [0.05 * u, 0.06 * u, 0.05 * u], 0.0), 0.0)   # the chin chain
gc.add(BX(hc + (0, 2.2 * u, 1.1 * u), (0.3 * u, 0.4 * u, 0.05 * u), 0.03 * u), 0.0)   # the brass plate
Fg.put('head', 'gold', surface(gc, 60, 2, 1))
coat(Fg, SX, chest=1.35, skirt=0.5, belly=1.2)
legs(Fg, thick=1.35, boot=1.2)
dc = np.array((0.0, 1.05, 0.42)); ax = np.array((0, 0, 1.0))
dr = fld_around('drum', [dc - (0.5, 0.5, 0.25), dc + (0.5, 0.5, 0.25)], 0.02, 0.006); dr.add(CYL(dc - ax * 0.18, dc + ax * 0.18, 0.42), 0.02)
Fg.put('chest', 'drum', surface(dr, 200))
dw = fld_around('belt', [dc - (0.5, 0.5, 0.25), dc + (0.5, 0.5, 0.25)], 0.02, 0.006)
dw.add(CYL(dc + ax * 0.17, dc + ax * 0.2, 0.39), 0.0)   # its white head, faced at you
for i in range(10):
    a0, a1 = i / 10 * math.tau, (i + 0.5) / 10 * math.tau
    dw.add(C(dc + (0.43 * math.cos(a0), 0.43 * math.sin(a0), 0.16), dc + (0.43 * math.cos(a1), 0.43 * math.sin(a1), -0.16), 0.014, 0.014), 0.0)
Fg.put('chest', 'belt', surface(dw, 200, 2, 1))
hp = fld_around('gold', [dc - (0.5, 0.5, 0.25), dc + (0.5, 0.5, 0.25)], 0.03, 0.006)
for t in (-0.18, 0.18): hp.add(RING(dc + ax * t, ax, 0.43, 0.035), 0.0)
z = 0.21; hp.add(C(dc + (0, 0.2, z), dc + (0, -0.2, z), 0.025, 0.025), 0.0); hp.add(C(dc + (-0.12, 0.12, z), dc + (0.12, 0.12, z), 0.022, 0.022), 0.0)
hp.add(CH([dc + (-0.2, -0.06, z), dc + (-0.1, -0.2, z), dc + (0, -0.22, z), dc + (0.1, -0.2, z), dc + (0.2, -0.06, z)], [0.022] * 5, 0.0), 0.0)   # a gold anchor on its head
Fg.put('chest', 'gold', surface(hp, 200, 2, 1))
wr = Fg.wrist('R'); g = wr + (0, -0.05, 0)
mc = fld_around('dark', [g + (0, 0, -0.3), g + (0, 0, 1.3)], 0.1, 0.006); mc.add(C(g + (0, 0, -0.25), g + (0, 0, 1.1), 0.035, 0.03), 0.0)
Fg.put('weapon', 'dark', surface(mc, 60, 2, 1))
mh = fld_around('gold', [g + (0, 0, -0.35), g + (0, 0, 1.45)], 0.2, 0.006)
mh.add(S(g + (0, 0, 1.2), 0.16), 0.0)
for i in range(6):
    a = i / 6 * math.tau; mh.add(C(g + (0, 0, 1.2), g + (0.2 * math.cos(a), 0.2 * math.sin(a), 1.2), 0.05, 0.02), 0.03)   # flanges
mh.add(S(g + (0, 0, 1.4), 0.05), 0.0); mh.add(S(g + (0, 0, -0.28), 0.06), 0.0)
for t in (0.2, 0.5, 0.8): mh.add(RING(g + (0, 0, t), (0, 0, 1), 0.038, 0.012), 0.0)   # gold bands up the staff
Fg.put('weapon', 'gold', surface(mh, 160, 2, 1))
names = Fg.bake(5000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/fg_drummajor-stance.png')
