# The Temple Dog, Hushfall's mover, always two (docs/islands/hushfall/sheet.md "Foes"; pass 395): a lion-dog of
# verdigris bronze on four legs, its great round head held high in a mane of curled gold, bulging cold pale eyes, a wide
# fanged grin, a gold collar with a small bell, a curled gold tail like a flame, curls at its elbows and hocks. On
# js/rig.js's skeleton as Hook Rock's Hound is (`gait: 'four'`; tools/blender/hr_hound.py is its template): the chest
# pitched level, the arms its forelegs. Built with tools/blender/hookrock_kit.py; the game draws it 1.45x (MODEL_DEFS.hfDog).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hf_dog --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from sdf_sculpt import noise
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'bronze': (0.3, 0.62, 0.48), 'mane': (0.95, 0.7, 0.28), 'deep': (0.45, 0.24, 0.08), 'eye': (0.85, 1.0, 0.9), 'dark': (0.02, 0.015, 0.012), 'teeth': (0.95, 0.92, 0.85), 'gold': (0.95, 0.75, 0.38)}
SX, ARM = 0.21, 1.72
POST = {'chest': (1.38, 0, 0), 'neck': (-0.75, 0, 0), 'head': (-0.65, 0, 0), 'armL': (-1.36, 0, 0), 'armR': (-1.36, 0, 0),
        'elbowL': (0.12, 0, 0), 'elbowR': (0.12, 0, 0)}
Fg = Figure('hfdog:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0075): return fld_around(name, pts, pad, vox)
rg = np.random.default_rng(395)
def curls(f, centre, n, R, r, spread=(1, 1, 1), lift=0.0):
    """Tight round curls (balls) scattered over an ellipsoid shell: the lion-dog's carved mane."""
    for j in range(n):
        v = rg.normal(size=3); v /= np.linalg.norm(v)
        if v[2] < -0.3: v[2] = -v[2] * 0.3
        p = np.array(centre) + v * np.array(spread) * R + np.array((0, lift, 0))
        f.add(S(p, r * rg.uniform(0.8, 1.15)), 0.0)

def curl(f, deep, p, n, r, sunk=0.55):
    """(pass 405, the judges' "the mane a smooth ring") one carved snail curl: a ball facing `n`, a groove wound into its
    face (a torus cut in) and a dark hollow behind it in `deep`, so each curl parts from its neighbours at the game camera."""
    n = np.array(n, float); n /= np.linalg.norm(n); p = np.array(p, float)
    f.add(S(p, r), 0.0)
    f.sub(RING(p + n * r * 0.82, n, r * 0.45, r * 0.13), 0.0)
    deep.add(S(p - n * r * sunk, r * 0.8), 0.0)
ch0, nk, hb = Fg.J('chest'), Fg.J('neck'), Fg.J('head')
# ---- the chest: a deep proud chest and shoulders, smooth cast bronze (chest bone) --------------------------------------
c = fb('bronze', [ch0 + (0, 0, -0.25), nk, Fg.J('armL'), Fg.J('armR'), (0, 0.6, 0.6)], 0.25)
c.add(E((0, 0.95, 0.38), (0.25, 0.32, 0.3)), 0.0)
c.add(E((0, 0.82, 0.6), (0.21, 0.26, 0.17)), 0.1)                      # the brisket, thrust forward
c.add(E((0, 0.97, 0.05), (0.18, 0.18, 0.2)), 0.12)                     # a lean waist
for s in (-1, 1): c.add(E((s * 0.19, 1.04, 0.52), (0.1, 0.17, 0.14)), 0.07)
put('chest', 'bronze', surface(c, 380))
mc = fb('mane', [(0, 1.05, 0.55), (0, 1.4, 0.9)], 0.3, 0.006); md = mc.copy('deep')   # the mane's back over the withers: rows of big carved curls
for row, (z, n, R, span) in enumerate(((0.66, 7, 0.31, 2.4), (0.46, 6, 0.29, 2.0), (0.28, 4, 0.27, 1.4))):   # arcs over the back, round the body's line (0, 0.95)
    for j in range(n):
        a = (j / (n - 1) - 0.5) * span
        p = (math.sin(a) * R, 0.95 + math.cos(a) * R, z); nrm = (math.sin(a), math.cos(a), 0.45 - row * 0.15)
        curl(mc, md, p, nrm, 0.08 - row * 0.008)
put('chest', 'mane', surface(mc, 420, 2, 1)); put('chest', 'deep', surface(md, 90, 2, 1))

# ---- the rump and the flame of a tail (spin bone) -------------------------------------------------------------------
sp = fb('bronze', [(0, 0.7, -0.4), (0, 1.15, 0.15)], 0.2)
sp.add(E((0, 0.95, -0.15), (0.2, 0.19, 0.21)), 0.0)
for s in (-1, 1): sp.add(E((s * 0.15, 0.88, -0.17), (0.1, 0.18, 0.16)), 0.08)
put('spin', 'bronze', surface(sp, 250))
tl = fb('mane', [(0, 0.95, -0.3), (0, 1.6, -0.6)], 0.25, 0.007)
tl.add(CH([(0, 1.0, -0.32), (0, 1.2, -0.48), (0, 1.42, -0.46), (0, 1.5, -0.32)], [0.08, 0.1, 0.09, 0.05], 0.03), 0.03)   # the tail up and curled forward over the back
for j, (y, z) in enumerate(((1.12, -0.42), (1.3, -0.5), (1.46, -0.42), (1.52, -0.28))):   # curls up the flame of the tail
    for sx in (-1, 1): tl.add(S((sx * 0.06, y, z), 0.06), 0.0)
put('spin', 'mane', surface(tl, 220, 2, 1))

# ---- the neck: thick bronze, a gold collar with a small bell (neck bone) ---------------------------------------------
n = fb('bronze', [nk, hb, ch0 + (0, 0.2, 0.6)], 0.25)
n.add(C(nk + (0, -0.05, -0.08), hb, 0.19, 0.16), 0.06)
put('neck', 'bronze', surface(n, 140))
cd = lerp(nk, hb, 0.35); ax = (hb - nk) / np.linalg.norm(hb - nk)
gl = fb('gold', [cd], 0.45, 0.0055); gl.add(RING(cd, ax, 0.2, 0.04), 0.0)
perp = np.cross(ax, (1, 0, 0)); perp /= np.linalg.norm(perp)
bp = cd + perp * 0.27 * (1 if perp[1] < 0 else -1)   # the little bell under the throat
gl.add(C(bp + ax * 0.02, bp - (0, 0.1, 0), 0.04, 0.075), 0.02); gl.add(S(bp - (0, 0.11, 0), 0.03), 0.01)
put('neck', 'gold', surface(gl, 170, 2, 1))

# ---- the head: a great round head, bulging cold eyes, a wide grin of fangs, a curled gold mane round it (head bone) ----
up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb; sd = np.array((1.0, 0, 0))
hc = hb + up * 0.1 + fw * 0.12; mz = hc + fw * 0.24 - up * 0.08
h = fb('bronze', [hc, mz + fw * 0.15], 0.32, 0.006)
h.add(E(hc, (0.24, 0.22, 0.22)), 0.0)                                   # the broad round skull
h.add(E(mz, (0.2, 0.13, 0.14)), 0.06)                                   # a short wide snout
for s in (-1, 1):
    h.add(E(hc + sd * s * 0.12 + up * 0.08 + fw * 0.16, (0.1, 0.09, 0.08)), 0.03)   # brow knots over the eyes
    h.add(E(mz + sd * s * 0.1 - up * 0.02, (0.09, 0.08, 0.09)), 0.03)                  # cheeks
put('head', 'bronze', surface(h, 330))
ey = fb('eye', [hc + fw * 0.2], 0.2, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth')
for s in (-1, 1):
    e = hc + sd * s * 0.12 + up * 0.03 + fw * 0.22
    ey.add(S(e, 0.07), 0.0)                                             # bulging round eyes
    dk.add(S(e + fw * 0.055, 0.028), 0.0)                                # small hard pupils
mo = mz + fw * 0.11 - up * 0.07
dk.add(CH([mo - sd * 0.17 + up * 0.04, mo, mo + sd * 0.17 + up * 0.04], [0.025, 0.035, 0.025], 0.0), 0.0)   # a wide grin
dk.add(E(mz + fw * 0.13 + up * 0.06, (0.06, 0.04, 0.03)), 0.0)        # the nose
for j in (-2, -1, 1, 2):                                                 # fangs down over the lip, the outer ones long
    p = mo + sd * j * 0.07 + up * (0.02 + 0.01 * abs(j))
    tt.add(C(p, p - up * (0.05 + 0.03 * (abs(j) == 2)), 0.02, 0.004), 0.0)
put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 80, 2, 1)); put('head', 'teeth', surface(tt, 60, 2, 1))
mh = fb('mane', [hc], 0.6, 0.0055); hd = mh.copy('deep')   # the mane round the face: two rings of carved curls, open in front
mh.add(E(hc - fw * 0.16 + up * 0.02, (0.27, 0.27, 0.09)), 0.0)   # its ruff behind (the curls' dark hollows show between them)
for ring, (n, R, back, r) in enumerate(((13, 0.33, 0.0, 0.085), (11, 0.22, 0.1, 0.08))):
    for j in range(n):
        a = (j + 0.5 * ring) / n * math.tau
        dirn = sd * math.cos(a) + up * math.sin(a)
        if math.sin(a) < -0.55 and ring == 0: continue   # under the chin: the collar's bell shows
        curl(mh, hd, hc - fw * back + dirn * R, fw * 0.75 + dirn * 0.5, r)
for s_ in (-1, 1): curl(mh, hd, hc + sd * s_ * 0.2 + up * 0.24, fw * 0.6 + up * 0.6 + sd * s_ * 0.3, 0.07)   # curled ears
put('head', 'mane', surface(mh, 780, 2, 1)); put('head', 'deep', surface(hd, 110, 2, 1))

# ---- the forelegs (arms): straight columns, big round paws with dark claws, curls at the elbow ------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb('bronze', [sh, el], 0.18); a.add(C(sh + (0, 0.05, 0), el, 0.13, 0.095), 0.03); put('arm' + k, 'bronze', surface(a, 100))
    b = fb('bronze', [el, wr + (0, -0.05, 0.12)], 0.15); b.add(C(el, wr, 0.09, 0.075), 0.02)
    b.add(E(wr + (0, -0.01, 0.07), (0.11, 0.065, 0.13)), 0.04)
    b.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('elbow' + k, 'bronze', surface(b, 120))
    cl = fb('dark', [wr + (0, -0.05, 0.15)], 0.1, 0.004)
    for o in (-0.05, 0, 0.05): cl.add(C(wr + (o, 0.0, 0.15), wr + (o * 1.2, -0.05, 0.21), 0.016, 0.003), 0.0)
    put('elbow' + k, 'dark', surface(cl, 40, 2, 1))

# ---- the hind legs -----------------------------------------------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp = Fg.J('leg' + k); kn = np.array((s * 0.17, 0.5, -0.02)); hk = np.array((s * 0.17, 0.22, -0.2)); pw = np.array((s * 0.17, 0.04, -0.1))
    a = fb('bronze', [hp, kn, hp + (0, 0, -0.3)], 0.2); a.add(E(lerp(hp, kn, 0.3) + (0, 0, -0.08), (0.13, 0.25, 0.19)), 0.0); a.add(C(hp, kn, 0.12, 0.085), 0.05)
    put('leg' + k, 'bronze', surface(a, 130))
    b = fb('bronze', [kn, hk, pw], 0.12); b.add(CH([kn, hk, pw], [0.08, 0.055, 0.055], 0.02), 0.02); b.add(E(pw + (0, -0.01, 0.07), (0.1, 0.06, 0.12)), 0.03)
    b.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'bronze', surface(b, 110))

names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/hf_dog-stance.png')
