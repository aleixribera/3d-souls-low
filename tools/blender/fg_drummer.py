# The Drummer, a rank's caller on Frostgate (docs/story/frostgate-progress.md "Foes"; pass 431): a boy sailor, small and
# round-faced, a white sailor's cap with a navy band, the navy coat with a single white belt, a big red-and-white snare
# drum slung at his left hip, a drumstick in each fist (the right one the weapon bone, along +z). The game draws him
# 1.15x (MODEL_DEFS.fgDrummer).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- fg_drummer --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, frostgate_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, frostgate_kit): importlib.reload(m)
from hookrock_kit import *
from frostgate_kit import COL, head, coat, legs, cutlass, round_shield
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.27, 1.0
POST = {'armL': (-0.6, 0, -0.25), 'elbowL': (-1.3, 0, 0), 'armR': (-0.6, 0, 0.25), 'elbowR': (-1.3, 0, 0), 'head': (-0.08, 0, 0)}   # both sticks over the drum
Fg = Figure('fgdrum:', dict(COL, drum=(0.75, 0.08, 0.06), cap=(0.95, 0.95, 0.93)), SX=SX, arm=ARM, posture=POST)
u = 0.145
hc = head(Fg, u=u, hc=(0, 1.82, 0.02), cheeks=1.15, scowl=0.2, grin=1.3)
cp = fld('cap', tuple(hc + (-0.25, 0.0, -0.25)), tuple(hc + (0.25, 0.35, 0.25)))
cp.add(E(hc + (0, 0.75 * u, -0.05 * u), (1.15 * u, 0.35 * u, 1.15 * u)), 0.02)   # a round sailor's cap, worn back
Fg.put('head', 'cap', surface(cp, 110))
bn = fld('hat', tuple(hc + (-0.22, -0.15, -0.22)), tuple(hc + (0.22, 0.25, 0.22)), 0.005)
bn.add(CYL(hc + (0, 0.45 * u, -0.05 * u), hc + (0, 0.65 * u, -0.05 * u), 1.0 * u), 0.0); bn.sub(CYL(hc + (0, 0.4 * u, -0.05 * u), hc + (0, 0.7 * u, -0.05 * u), 0.9 * u), 0.0)
bn.add(CH([hc + (0.4 * u, 0.5 * u, -0.95 * u), hc + (0.5 * u, -0.6 * u, -1.1 * u)], [0.05 * u, 0.04 * u], 0.0), 0.0)   # the ribbon's tail
Fg.put('head', 'hat', surface(bn, 70))
coat(Fg, SX, chest=0.88, skirt=0.3, belts=False)
bl = fld('belt', (-0.45, 0.85, -0.35), (0.45, 1.7, 0.35), 0.005)   # one white sling, right shoulder to the drum at the left hip
for zs in (1, -1): bl.add(CH([(-SX * 0.85, 1.56, zs * 0.03), (-0.05, 1.3, zs * 0.18), (0.18, 1.05, zs * 0.14)], [0.03, 0.03, 0.03], 0.0), 0.0)
Fg.put('chest', 'belt', surface(bl, 80, 2, 1))
legs(Fg, thick=0.9)
dc = np.array((0.16, 0.95, 0.2)); ax = np.array((0.0, 1.0, 0.3)); ax = ax / np.linalg.norm(ax)
dr = fld_around('drum', [dc - 0.3, dc + 0.3], 0.02, 0.005); dr.add(CYL(dc - ax * 0.12, dc + ax * 0.12, 0.24), 0.02)
Fg.put('spin', 'drum', surface(dr, 140))
dw = fld_around('belt', [dc - 0.32, dc + 0.32], 0.02, 0.005)
for t in (-0.12, 0.12): dw.add(RING(dc + ax * t, ax, 0.245, 0.022), 0.0)
dw.add(CYL(dc + ax * 0.115, dc + ax * 0.13, 0.225), 0.0)   # the white drumhead on top
for i in range(8):   # the zig-zag cords round its shell
    a0, a1 = i / 8 * math.tau, (i + 0.5) / 8 * math.tau
    e1 = np.cross(ax, (1, 0, 0)); e1 /= np.linalg.norm(e1); e2 = np.cross(ax, e1)
    p0 = dc + ax * 0.11 + (e1 * math.cos(a0) + e2 * math.sin(a0)) * 0.248; p1 = dc - ax * 0.11 + (e1 * math.cos(a1) + e2 * math.sin(a1)) * 0.248
    dw.add(C(p0, p1, 0.01, 0.01), 0.0)
Fg.put('spin', 'belt', surface(dw, 160, 2, 1))
for k, bone in (('L', 'elbowL'), ('R', 'weapon')):
    wr = Fg.wrist(k); g = wr + (0, -0.04, 0)
    st = fld_around('wood', [g + (0, 0, -0.08), g + (0, 0, 0.45)], 0.06, 0.004)
    st.add(C(g + (0, 0, -0.06), g + (0, 0, 0.4), 0.018, 0.012), 0.0); st.add(S(g + (0, 0, 0.42), 0.022), 0.0)
    Fg.put(bone, 'wood', surface(st, 50, 2, 1))
names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/fg_drummer-stance.png')
