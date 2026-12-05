# The Capman, Mosshorn's foe that never takes a step (docs/islands/mosshorn/sheet.md "Foes"; pass 396): a glow-cap 2.8 m
# tall at the game's 1.35x (MODEL_DEFS.mhCapman), a cap 3 m wide spotted cyan, a pale fibrous stem with a slit face, two
# root arms, roots spread round its foot into the floor. On tools/blender/hookrock_kit.py's skeleton: spin and chest the
# stem, head the cap (it lifts and slams it), arms the root arms, legs the roots at its foot.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- mh_capman --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from sdf_sculpt import noise
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'stem': (0.82, 0.8, 0.7), 'gill': (0.45, 0.55, 0.6), 'cap': (0.12, 0.3, 0.38), 'spot': (0.4, 1.0, 0.95), 'slit': (0.25, 0.95, 0.9),
       'dark': (0.02, 0.03, 0.03), 'root': (0.35, 0.25, 0.17), 'moss': (0.3, 0.45, 0.2)}
SX, ARM = 0.27, 1.35
POST = {'armL': (-0.35, 0, 0.55), 'armR': (-0.35, 0, -0.55), 'elbowL': (-0.5, 0, 0), 'elbowR': (-0.5, 0, 0)}
Fg = Figure('mhcap:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0075): return fld_around(name, pts, pad, vox)
fib = lambda f, lo, hi, a=0.008: f.disp(lambda x, y, z: a * noise(x * 3, y * 3, z * 0.6, 12, 5), box(lo, hi))   # fibres along the stem

# ---- the stem: thick at the foot, a slit face in it (spin: the lower stem; chest: the upper) ---------------------------
st = fld('stem', (-0.45, 0.0, -0.45), (0.45, 1.05, 0.45))
st.add(C((0, 0.1, 0), (0, 1.02, 0), 0.34, 0.24), 0.05)
st.add(E((0, 0.18, 0), (0.38, 0.16, 0.38)), 0.1)                                    # the swollen foot
fib(st, (-0.5, -0.1, -0.5), (0.5, 1.1, 0.5))
put('spin', 'stem', surface(st, 360))
sc = fld('stem', (-0.4, 0.95, -0.4), (0.4, 1.75, 0.4))
sc.add(C((0, 1.0, 0), (0, 1.7, 0), 0.25, 0.2), 0.04)
for s in (-1, 1): sc.add(S((s * SX * 0.85, 1.52, 0), 0.09), 0.08)                   # where the root arms grow out
sc.sub(E((0, 1.3, 0.22), (0.17, 0.05, 0.1)), 0.01)                               # the slit mouth
for s in (-1, 1): sc.sub(E((s * 0.1, 1.5, 0.2), (0.075, 0.03, 0.08)), 0.01)     # the slit eyes
fib(sc, (-0.45, 0.9, -0.45), (0.45, 1.8, 0.45))
put('chest', 'stem', surface(sc, 280))
gl = fld('slit', (-0.25, 1.2, 0.05), (0.25, 1.6, 0.35), 0.004)
gl.add(E((0, 1.3, 0.19), (0.15, 0.035, 0.04)), 0.0)                                 # light inside the slits
for s in (-1, 1): gl.add(E((s * 0.1, 1.5, 0.18), (0.065, 0.022, 0.035)), 0.0)
put('chest', 'slit', surface(gl, 60, 2, 1))
rg = fld('gill', (-0.4, 1.6, -0.4), (0.4, 1.8, 0.4)); rg.add(CYL((0, 1.62, 0), (0, 1.7, 0), 0.3), 0.02); rg.sub(CYL((0, 1.6, 0), (0, 1.72, 0), 0.22))
put('chest', 'gill', surface(rg, 90))                                               # a torn ring on the stem below the cap

# ---- the cap: 3 m across in the game, a low dome, gills under it, glowing cyan spots (head bone) ------------------------
CP = np.array((0, 1.72, 0)); RC = 1.1
cp = fld('cap', (-1.25, 1.5, -1.25), (1.25, 2.4, 1.25), 0.01)
cp.add(E(CP + (0, 0.18, 0), (RC, 0.36, RC)), 0.0)
cp.add(E(CP + (0, 0.36, 0), (0.6, 0.22, 0.6)), 0.25)                                # a rounded crown
cp.sub(E(CP + (0, 0.02, 0), (RC * 0.98, 0.24, RC * 0.98)), 0.06)                   # hollow under
cp.disp(lambda x, y, z: 0.02 * noise(x, y, z, 5, 8), box((-1.3, 1.4, -1.3), (1.3, 2.5, 1.3)))
put('head', 'cap', surface(cp, 560))
gi = fld('gill', (-1.15, 1.6, -1.15), (1.15, 2.0, 1.15), 0.008)
gi.add(C(CP + (0, 0.02, 0), CP + (0, 0.16, 0), 0.24, RC * 0.92), 0.0)               # the gills' underside, a shallow cone
for i in range(28):
    a = i / 28 * math.tau; d = np.array((math.sin(a), 0, math.cos(a)))
    gi.add(C(CP + d * 0.3 + (0, 0.06, 0), CP + d * RC * 0.9 + (0, 0.16, 0), 0.02, 0.012), 0.0)
put('head', 'gill', surface(gi, 300, 2, 1))
sp = fld('spot', (-1.2, 1.6, -1.2), (1.2, 2.5, 1.2), 0.008)
rng = np.random.default_rng(396)
for j in range(15):                                                                 # the cyan spots, round and raised
    a = rng.uniform(0, math.tau); t = rng.uniform(0.1, 0.85)
    x, z = math.sin(a) * t * RC, math.cos(a) * t * RC
    y = CP[1] + 0.18 + 0.36 * math.sqrt(max(0, 1 - t * t)) + (0.05 if t < 0.5 else 0)
    sp.add(E((x, y, z), (0.11 + 0.06 * (1 - t), 0.04, 0.11 + 0.06 * (1 - t))), 0.0)
put('head', 'spot', surface(sp, 200, 2, 1))

# ---- the root arms: knotted, long, three root fingers each ---------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb('root', [sh, el], 0.15); a.add(CH([sh, lerp(sh, el, 0.5) + (s * 0.04, 0, 0.03), el], [0.12, 0.095, 0.1], 0.02), 0.02)
    a.add(S(lerp(sh, el, 0.6), 0.11), 0.02); put('arm' + k, 'root', surface(a, 100))
    f = (wr - el) / np.linalg.norm(wr - el)
    b = fb('root', [el, wr + f * 0.3], 0.18); b.add(CH([el, lerp(el, wr, 0.5), wr], [0.1, 0.08, 0.09], 0.02), 0.02)
    for d in ((0.12, 0, 0.09), (-0.09, 0, 0.12), (0.0, 0, -0.1)):                  # root fingers, curled
        p = wr + np.array(d); b.add(CH([wr, p + f * 0.12, p + f * 0.28 + np.array(d) * 0.8], [0.055, 0.04, 0.012], 0.01), 0.01)
    put('elbow' + k, 'root', surface(b, 160))

# ---- the roots at its foot, spread into the floor (leg bones: a fan of three roots each side) -------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    r = fld('root', (-1.2, -0.1, -1.2), (1.2, 0.5, 1.2), 0.007)
    for a in (-0.9, 0.0, 0.9):
        ang = (math.pi / 2 if s > 0 else -math.pi / 2) + a
        d = np.array((math.sin(ang), 0, math.cos(ang)))
        r.add(CH([d * 0.25 + (0, 0.3, 0), d * 0.55 + (0, 0.12, 0), d * 0.9 + (0, 0.03, 0), d * 1.1 + (0, -0.02, 0)], [0.09, 0.07, 0.045, 0.02], 0.02), 0.02)
    r.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'root', surface(r, 220))
    ms = fld('moss', (-1.1, -0.05, -1.1), (1.1, 0.3, 1.1), 0.008)
    for a in (-0.5, 0.5):
        ang = (math.pi / 2 if s > 0 else -math.pi / 2) + a; d = np.array((math.sin(ang), 0, math.cos(ang)))
        ms.add(E(d * 0.6 + (0, 0.04, 0), (0.18, 0.05, 0.18)), 0.0)
    ms.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'moss', surface(ms, 80))

names = Fg.bake(3000)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/mh_capman-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
