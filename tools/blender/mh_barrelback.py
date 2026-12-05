# The Barrelback, Mosshorn's mover (docs/islands/mosshorn/sheet.md "Foes"; pass 396): a hermit crab the size of a cart
# living in a rum cask on its side, pink glowing barnacles on the staves, one huge coral claw (the right, the weapon bone)
# and one small one, spindly legs splayed wide, eyes on stalks over the cask's mouth. It only moves sideways
# (js/foe-moves.js `sidestep`). 2.6 m at the game's 1.3x (MODEL_DEFS.mhBarrelback). On tools/blender/hookrock_kit.py's
# skeleton: chest the cask, spin the soft body under it, head the eye stalks, arms the claws, each leg bone two legs.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- mh_barrelback --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from sdf_sculpt import noise
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'wood': (0.45, 0.28, 0.14), 'hoop': (0.2, 0.2, 0.22), 'barnacle': (1.0, 0.45, 0.75), 'shell': (0.75, 0.3, 0.15), 'coral': (0.95, 0.35, 0.3),
       'belly': (0.85, 0.7, 0.55), 'eye': (0.02, 0.02, 0.02), 'tip': (0.15, 0.08, 0.06)}
SX, ARM = 0.5, 1.3
POST = {'armR': (-0.55, 0, 0.35), 'elbowR': (-0.9, 0, 0), 'armL': (-0.7, 0, -0.25), 'elbowL': (-1.2, 0, 0)}
Fg = Figure('mhbarrel:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0075): return fld_around(name, pts, pad, vox)

# ---- the cask: on its side, its mouth to the front, the crab's soft body inside (chest bone) --------------------------
CC = np.array((0, 1.22, -0.05)); R, L = 0.5, 1.2
def stave(x): return R * (1 + 0.12 * math.cos(x / (L / 2) * math.pi / 2))     # the bulge
ck = fld('wood', (-0.65, 0.6, -0.75), (0.65, 1.85, 0.7))
# the cask lies along z (its mouth forward), its bulge round its middle
ck.add(C(CC + (0, 0, -0.6), CC + (0, 0, 0.0), 0.45, 0.56), 0.15)
ck.add(C(CC + (0, 0, 0.0), CC + (0, 0, 0.55), 0.56, 0.47), 0.15)
ck.sub(C(CC + (0, 0, 0.2), CC + (0, 0, 0.8), 0.36, 0.4), 0.02)                    # its open mouth
put('chest', 'wood', surface(ck, 520))
hp = fld('hoop', (-0.7, 0.6, -0.8), (0.7, 1.85, 0.7), 0.006)
for z, r in ((-0.52, 0.47), (-0.2, 0.545), (0.2, 0.54), (0.48, 0.48)): hp.add(RING(CC + (0, 0, z), (0, 0, 1), r, 0.028), 0.0)
put('chest', 'hoop', surface(hp, 300, 2, 1))
bn = fld('barnacle', (-0.6, 1.2, -0.7), (0.6, 1.95, 0.6), 0.006)
rg = np.random.default_rng(396)
for j in range(14):                                                                # glowing barnacles crusted on top, in clumps
    a = rg.uniform(-1.3, 1.3); z = rg.uniform(-0.55, 0.4); r = stave(z) * (0.97 if abs(z) < 0.45 else 0.9) + 0.02
    p = CC + np.array((math.sin(a) * r, math.cos(a) * r, z)); s = rg.uniform(0.07, 0.12)
    bn.add(C(p, p + np.array((math.sin(a), math.cos(a), 0)) * s * 1.3, s, s * 0.6), 0.01)
    bn.sub(S(p + np.array((math.sin(a), math.cos(a), 0)) * s * 1.45, s * 0.45), 0.0)
put('chest', 'barnacle', surface(bn, 260))
# the crab in the mouth: a pale soft face, the shell plates of its front over it
cf = fld('shell', (-0.45, 0.8, 0.0), (0.45, 1.6, 0.75))
cf.add(E(CC + (0, -0.04, 0.38), (0.34, 0.3, 0.2)), 0.0)
for s in (-1, 1): cf.add(E(CC + (s * 0.18, 0.12, 0.45), (0.13, 0.1, 0.1)), 0.05)
put('chest', 'shell', surface(cf, 200))
mo = fld('belly', (-0.3, 0.8, 0.3), (0.3, 1.3, 0.75), 0.005)
mo.add(E(CC + (0, -0.2, 0.52), (0.18, 0.08, 0.08)), 0.0)                            # mouthparts
for s in (-1, 1): mo.add(C(CC + (s * 0.08, -0.2, 0.55), CC + (s * 0.12, -0.36, 0.6), 0.03, 0.012), 0.01)
put('chest', 'belly', surface(mo, 90))

# ---- the soft body hanging under the cask (spin) -----------------------------------------------------------------------
sb = fld('belly', (-0.45, 0.55, -0.6), (0.45, 1.05, 0.5))
sb.add(E((0, 0.82, -0.05), (0.34, 0.18, 0.4)), 0.0)
for k in range(4): sb.add(E((0, 0.77 - 0.01 * k, -0.35 + 0.2 * k), (0.3, 0.08, 0.06)), 0.03)   # segmented
put('spin', 'belly', surface(sb, 200))

# ---- the eyes on stalks over the cask's mouth (head bone) ------------------------------------------------------------
hb = Fg.J('head')
es = fb('shell', [CC + (0, 0.35, 0.45), CC + (0, 0.8, 0.5)], 0.25, 0.005); ey = es.copy('eye')
for s in (-1, 1):
    b = CC + (s * 0.12, 0.25, 0.42); t = CC + (s * 0.24, 0.72, 0.52)
    es.add(C(b, t, 0.04, 0.03), 0.01); ey.add(S(t + (0, 0.04, 0.02), 0.06), 0.0)
put('head', 'shell', surface(es, 90)); put('head', 'eye', surface(ey, 60, 2, 1))

# ---- the claws: the great coral claw on the right (to the weapon bone), a small one on the left -----------------------
def claw(k, big):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb('shell', [sh, el], 0.15); a.add(C(sh, el, 0.09 if big else 0.06, 0.08 if big else 0.05), 0.02)
    put('arm' + k, 'shell', surface(a, 100))
    b = fb('shell', [el, wr], 0.18); b.add(C(el, wr, 0.08 if big else 0.05, 0.11 if big else 0.06), 0.02)
    for t in (0.3, 0.6): b.add(S(lerp(el, wr, t) + (0, 0.04, 0), 0.025), 0.01)   # knobs
    put('elbow' + k, 'shell', surface(b, 100))
    bone = 'weapon' if big else 'elbow' + k
    f = Fg.at('weapon', (0, 0, 1)) - Fg.J('weapon') if big else (wr - el) / np.linalg.norm(wr - el)
    f = f / np.linalg.norm(f); u = np.array((0, 1.0, 0)); u = u - f * f.dot(u); u /= np.linalg.norm(u)
    K = 1.0 if big else 0.42
    c = fb('coral', [wr, wr + f * 0.9 * K, wr + u * 0.4 * K, wr - u * 0.4 * K], 0.2 * K + 0.05, 0.007 if big else 0.005)
    c.add(E(wr + f * 0.2 * K, (0.24 * K, 0.22 * K, 0.3 * K)), 0.0)                  # the palm, swollen
    c.add(CH([wr + f * 0.35 * K + u * 0.1 * K, wr + f * 0.7 * K + u * 0.22 * K, wr + f * 0.98 * K + u * 0.08 * K], [0.13 * K, 0.09 * K, 0.03 * K], 0.03 * K), 0.06 * K)   # the fixed finger
    c.add(CH([wr + f * 0.3 * K - u * 0.12 * K, wr + f * 0.62 * K - u * 0.26 * K, wr + f * 0.9 * K - u * 0.12 * K], [0.1 * K, 0.07 * K, 0.025 * K], 0.03 * K), 0.05 * K)   # the moving finger, open
    for j in range(5 if big else 0):                                               # coral knobs on the palm
        p = wr + f * (0.05 + 0.08 * j) * K + u * 0.2 * K + np.array((0.08 * (-1) ** j, 0, 0)) * K
        c.add(C(p, p + u * 0.1 * K, 0.045 * K, 0.015 * K), 0.02)
    c.disp(lambda x, y, z: 0.006 * noise(x, y, z, 22, 7), box(tuple(wr - 1.2 * K), tuple(wr + 1.2 * K)))
    put(bone, 'coral', surface(c, 420 if big else 120))
    tp = fb('tip', [wr + f * 0.98 * K, wr + f * 0.9 * K - u * 0.12 * K], 0.08 * K, 0.004)
    tp.add(S(wr + f * 0.98 * K + u * 0.08 * K, 0.035 * K), 0.0); tp.add(S(wr + f * 0.9 * K - u * 0.12 * K, 0.03 * K), 0.0)
    put(bone, 'tip', surface(tp, 30, 2, 1))
claw('R', True)
claw('L', False)

# ---- the legs: each leg bone carries two, a fore and a hind, up and out from the cask and down, thin and jointed ------
for s, k in ((1, 'L'), (-1, 'R')):
    hp = Fg.J('leg' + k)
    up = fld('shell', (-1.1, 0.4, -0.9), (1.1, 1.15, 0.9), 0.006); lo = fld('shell', (-1.3, -0.05, -1.0), (1.3, 0.85, 1.0), 0.006)
    for dz in (0.32, -0.3):
        a0 = hp + (0, 0.05, dz * 0.4); kn = np.array((s * 0.82, 0.78, dz * 1.4)); ft = np.array((s * 1.08, -0.03, dz * 1.75))
        up.add(CH([a0, lerp(a0, kn, 0.5) + (0, 0.1, 0), kn], [0.06, 0.05, 0.045], 0.01), 0.02)
        lo.add(CH([kn, lerp(kn, ft, 0.5) + (s * 0.05, 0, 0), ft], [0.045, 0.035, 0.012], 0.01), 0.01)
    put('leg' + k, 'shell', surface(up, 140)); put('knee' + k, 'shell', surface(lo, 140))

names = Fg.bake(3000)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/mh_barrelback-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
