# The Reveller, Confetti Key's crowd foe (docs/story/confettikey-progress.md "Foes"; pass 440): a masked dancer of the
# parade, slim and upright, in a harlequin suit of big magenta and yellow diamonds on cyan, a yellow sleeve and a cyan
# one, one cyan leg and one magenta, a white pleated ruff, a black-and-gold half mask with two tall pink plumes, black
# slippers curled at the toe, white gloves, and a short gilt ribbon baton in his right fist (the weapon bone, along +z)
# trailing pink, cyan and lime streamers. The game draws him 1.35x (MODEL_DEFS.ckReveller).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- ck_reveller --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, confettikey_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, confettikey_kit): importlib.reload(m)
from hookrock_kit import *
from confettikey_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.27, 1.0
POST = {'head': (-0.05, 0, 0.08), 'armL': (-0.35, 0, 0.75), 'elbowL': (-0.7, 0, 0), 'armR': (-0.45, 0, -0.2), 'elbowR': (-0.8, 0, 0),
        'legL': (0, 0, 0.06), 'legR': (0, 0, -0.06)}   # a dancer's flourish: the left hand flung out high, the baton held before him
Fg = Figure('ckrev:', COL, SX=SX, arm=ARM, posture=POST)

# ---- the head: the half mask, its plumes, black hair swept back ----
u = 0.13
hc, up, fw, side = head(Fg, u=u, scowl=0.2, grin=1.5)
half_mask(Fg, hc, u, up, fw, side, feather='pink', tall=1.0)
hr = fb('mask', [hc], 0.26, 0.006)
hr.add(E(hc + up * 0.2 * u - fw * 0.1 * u, (1.02 * u, 0.98 * u, 1.04 * u)), 0.0); hr.clip(halfspace(hc + up * 0.42 * u, up + fw * 0.2), 0.0)
hr.add(E(hc - fw * 0.75 * u - up * 0.1 * u, (0.75 * u, 0.6 * u, 0.4 * u)), 0.1 * u)
Fg.put('head', 'mask', surface(hr, 90))

# ---- the body: the harlequin doublet, a white ruff, harlequin trunks ----
ch = Fg.J('chest'); at = lambda p: Fg.at('chest', p)
t = fb('cyan', [ch, at((0, 0.62, 0))], 0.32)
t.add(E(at((0, 0.36, 0.01)), (0.23, 0.24, 0.155)), 0.0); t.add(E(at((0, 0.08, 0.0)), (0.17, 0.17, 0.13)), 0.08)
for s in (-1, 1): t.add(S(at((s * SX * 0.9, 0.52, 0)), 0.08), 0.07)
harlequin(Fg, 'chest', t, wide=0.21, high=0.26)
ruff(Fg, 'chest', Fg.at('chest', (0, 0.63, 0.0)), (0, 1, 0), 0.14, 0.07, n=14)
sp = Fg.J('spin')
tr = fb('cyan', [sp, Fg.J('legL'), Fg.J('legR')], 0.22)
tr.add(E(sp + (0, 0.0, 0.0), (0.19, 0.15, 0.145)), 0.0)
for k in 'LR': tr.add(E(Fg.J('leg' + k) + (0, 0.0, 0), (0.11, 0.1, 0.11)), 0.05)
harlequin(Fg, 'spin', tr, wide=0.21, high=0.26, keep=(90, 90, 120))
bl = fb('gold', [sp], 0.25, 0.005); bl.add(RING(sp + (0, 0.12, 0), (0, 1, 0), 0.16, 0.028), 0.0)   # a gold sash at the waist
Fg.put('spin', 'gold', surface(bl, 70, 2, 1))

# ---- the arms: puffed sleeve caps, one yellow sleeve, one cyan; white gloves ----
for k, sl in (('L', 'yellow'), ('R', 'cyan')):
    puff(Fg, k, sl, R=0.11)
    sleeve(Fg, k, sl, 0.065, 0.055, cuff='white')
    hand(Fg, k, 'white')

# ---- the legs: one cyan, one magenta; black slippers curled at the toe ----
for k, sl in (('L', 'cyan'), ('R', 'magenta')):
    an = hose(Fg, k, sl, 0.09, 0.07)
    slipper(Fg, k, an, 'mask', curl=0.07, bell='gold')

# ---- the ribbon baton (weapon bone): a short gilt stick, a ball at its tip, three streamers trailing back ----
wr = Fg.wrist('R'); g = wr + (0, -0.04, 0); tip = g + (0, 0.12, 0.62)
st = fb('gold', [g + (0, 0, -0.12), tip], 0.08, 0.004)
st.add(C(g + (0, -0.02, -0.1), tip, 0.022, 0.016), 0.0); st.add(S(tip, 0.04), 0.0); st.add(S(g + (0, -0.02, -0.11), 0.03), 0.0)
Fg.put('weapon', 'gold', surface(st, 70, 2, 1))
for i, sl in enumerate(('pink', 'cyan', 'lime')):
    a = (i - 1) * 0.9
    off = np.array((math.sin(a), math.cos(a) * 0.6, 0.0))
    pts = [tip + off * w + (0, 0, z) for w, z in ((0, 0), (0.08, -0.1), (0.13, -0.25), (0.22, -0.4), (0.26, -0.55))]   # waving in its own plane
    r = fb(sl, pts, 0.07, 0.004); r.add(CH(pts, [0.016, 0.034, 0.034, 0.03, 0.012], 0.0), 0.0)
    r.clip(Prim(lambda x, y, z, c=G(*tip), n=G(*np.cross(off, (0, 0, 1)))  : np.abs((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) / (np.linalg.norm(n) + 1e-9) - 0.02,
                np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.004)   # flat: a ribbon, not a rod
    Fg.put('weapon', sl, surface(r, 50, 2, 1))

names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/ck_reveller-stance.png')
