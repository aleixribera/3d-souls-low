# The Bolter, an escaped convict who runs the bars (docs/islands/hookrock/sheet.md "Foes"; pass 380): Hook Rock's mover,
# wiry and always crouched, his arms hanging to his knees, a shiv in each fist, broken shackles on his wrists with their
# chain ends swinging, a shaved head and a wild grin, in the convicts' chalk-white and iron-black stripes, barefoot.
# Sculpted in his stance (MODEL_DEFS.hrBolter's posture: the chest pitched well forward, the head held up to look at you)
# with tools/blender/hookrock_kit.py; the game draws him 1.35x, 2.3 m stood up.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hr_bolter --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'band': (0.8, 0.12, 0.08), 'skin': (0.7, 0.46, 0.3), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'teeth': (0.95, 0.92, 0.8), 'stripe': (0.92, 0.9, 0.84),
       'black': (0.04, 0.04, 0.05), 'iron': (0.2, 0.21, 0.24), 'blade': (0.7, 0.72, 0.75), 'rag': (0.5, 0.42, 0.3)}
SX, ARM = 0.32, 1.45   # (pass 401) shoulders 0.27 -> 0.32: judges 383 called him thin beside Bertil
POST = {'chest': (0.85, 0, 0), 'neck': (0.05, 0, 0), 'head': (-0.85, 0, 0), 'armL': (-0.25, 0, -0.12), 'armR': (-0.25, 0, 0.12),
        'elbowL': (-0.35, 0, 0), 'elbowR': (-0.35, 0, 0)}
Fg = Figure('hrbolt:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0065): return fld_around(name, pts, pad, vox)

# ---- the head: shaved and knobbly, big glaring eyes, a wide grin of teeth; carried up on a craned neck ----------------
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
u = 0.17; hc = hb + up * 0.14 + fw * 0.02
f = fb('skin', [hc], 0.22); ey = fb('eye', [hc], 0.22, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth')
f.add(S(hc, 0.92 * u)); f.add(E(hc + fw * 0.35 * u - up * 0.45 * u, (0.72 * u, 0.55 * u, 0.6 * u)), 0.3 * u)   # a long jaw thrust out
for s in (-1, 1): f.add(E(hc + np.array((s * 0.9 * u, 0, 0)) - up * 0.05 * u, (0.12 * u, 0.25 * u, 0.15 * u)), 0.05 * u)   # ears out
f.add(S(hc + fw * 0.95 * u - up * 0.1 * u, 0.2 * u), 0.08 * u)                                                     # a broken nose
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.38, size=1.3, brow=0.4, browk=1.2, teeth=tt, grin=1.6)
put('head', 'skin', surface(f, 240)); put('head', 'eye', surface(ey, 70, 2, 1)); put('head', 'dark', surface(dk, 120, 2, 1)); put('head', 'teeth', surface(tt, 40, 2, 1))
bn = fb('band', [hc, hc - fw * 0.5], 0.25, 0.005)                                             # a red rag bandana, its tails flying behind
bn.add(E(hc + up * 0.06 * u - fw * 0.04 * u, (1.0 * u, 0.95 * u, 1.0 * u)), 0.0)
bn.clip(Prim(lambda x, y, z, n=G(*up), c=G(*(hc + up * 0.18 * u)): -((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
k0 = hc - fw * 0.9 * u + up * 0.35 * u
for sd in (-1, 1): bn.add(CH([k0, k0 - fw * 0.18 + up * 0.04 + np.array((sd * 0.05, 0, 0)), k0 - fw * 0.34 - up * 0.02 + np.array((sd * 0.1, 0, 0))], [0.035, 0.03, 0.012], 0.02), 0.02)
put('head', 'band', surface(bn, 150))
nk, ch0 = Fg.J('neck'), Fg.J('chest')
n = fb('skin', [nk, hb], 0.12); n.add(C(nk - (Fg.J('neck') - ch0) * 0.08, hb + up * 0.03, 0.06, 0.05)); put('neck', 'skin', surface(n, 60))

# ---- the body (pass 383): bare to the waist, all sinew and ribs, the torn-off shirt's rags knotted round his middle, so
# he is told from the striped gang and the Trusty by his build: thin, crouched, long-armed, skin and a red rag --------
cu = Fg.at('chest', (0, 1, 0)) - ch0
c1, c2 = Fg.at('chest', (0, 0.22, 0.01)), Fg.at('chest', (0, 0.48, -0.02))
t = fb('skin', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.26)
t.add(E(c2, (0.31, 0.2, 0.2)), 0.0); t.add(E(c1, (0.2, 0.22, 0.15)), 0.1)                    # a deep narrow ribcage, a pinched waist
t.add(E(Fg.at('chest', (0, 0.5, -0.12)), (0.27, 0.19, 0.18)), 0.08)                                # the hunched back
for s in (-1, 1):
    t.add(S(Fg.J('arm' + ('L' if s > 0 else 'R')), 0.13), 0.08)                                  # knobbly shoulders
    for i in range(3): t.add(E(Fg.at('chest', (s * 0.13, 0.24 + i * 0.07, 0.145)), (0.1, 0.02, 0.045)), 0.02)   # ribs showing
put('chest', 'skin', surface(t, 330))
rg = fb('band', [ch0, c1], 0.4, 0.006)                                                          # the torn shirt's rags, knotted round his middle
rg.add(E(Fg.at('chest', (0, 0.06, 0.0)), (0.25, 0.09, 0.2)), 0.0)
for sd in (0.1, 0.19): rg.add(CH([Fg.at('chest', (sd, 0.06, 0.17)), Fg.at('chest', (sd + 0.06, -0.12, 0.2)), Fg.at('chest', (sd + 0.08, -0.32, 0.18))], [0.045, 0.04, 0.025], 0.02), 0.02)   # its knot's tails
put('chest', 'band', surface(rg, 120))
sp = fb('shirt', [Fg.J('spin'), Fg.J('legL'), Fg.J('legR')], 0.2)
sp.add(E(Fg.J('spin') + (0, 0.04, 0), (0.2, 0.15, 0.16)), 0.0)
w, b = bands(sp, 0.13, 0.0)
put('spin', 'stripe', surface(w, 120, 3, 2)); put('spin', 'black', surface(b, 120, 3, 2))

# ---- the arms: long and sinewy, bare, with big knuckled fists, broken shackles on the wrists ---------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb('skin', [sh, el], 0.16); a.add(C(sh, el, 0.095, 0.07), 0.02); a.add(E(lerp(sh, el, 0.3), (0.1, 0.14, 0.1)), 0.04)   # (pass 401) roped biceps
    put('arm' + k, 'skin', surface(a, 110))
    b = fb('skin', [el, wr], 0.18); b.add(C(el, wr, 0.075, 0.06), 0.02); b.add(E(lerp(el, wr, 0.3), (0.085, 0.13, 0.085)), 0.03)
    d = (wr - el) / np.linalg.norm(wr - el)
    b.add(E(wr + d * 0.07, (0.095, 0.1, 0.1)), 0.03)                                                             # a big fist
    put('elbow' + k, 'skin', surface(b, 130))
    ir = fb('iron', [wr], 0.2, 0.005)
    ir.add(C(wr - d * 0.09, wr - d * 0.02, 0.08, 0.08), 0.0); ir.sub(C(wr - d * 0.11, wr, 0.058, 0.058), 0.0)   # the cuff
    p = wr - d * 0.05 + np.array((s * 0.05, 0, -0.02))
    for i in range(3):                                                                                       # the broken chain's last links
        q = p + np.array((s * 0.025, -0.06, -0.02)); ir.add(C(p, q, 0.012, 0.012), 0.0); p = q
    put('elbow' + k, 'iron', surface(ir, 110, 2, 1))

# ---- the legs: bent, striped trousers to the shin, bare dark feet -----------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kj = Fg.J('leg' + k), Fg.J('knee' + k); kn = kj + (s * 0.07, 0.04, 0.2); an = np.array((s * 0.25, 0.07, -0.02))
    a = fb('trouser', [hp, kn], 0.14); a.add(C(hp + (0, 0.04, 0), kn, 0.11, 0.08), 0.02)
    w, b = bands(a, 0.13, 0.0); put('leg' + k, 'stripe', surface(w, 80, 3, 2)); put('leg' + k, 'black', surface(b, 80, 3, 2))
    c = fb('trouser', [kn, an], 0.14); c.add(C(kn, lerp(kn, an, 0.78), 0.08, 0.065), 0.02)
    w, b = bands(c, 0.13, 0.0); put('knee' + k, 'stripe', surface(w, 60, 3, 2)); put('knee' + k, 'black', surface(b, 60, 3, 2))
    ft = fb('skin', [an, an + (0, 0, 0.25)], 0.12, 0.005)
    ft.add(C(lerp(kn, an, 0.6), an, 0.05, 0.04), 0.02); ft.add(E(an + (0, -0.035, 0.08), (0.055, 0.035, 0.12)), 0.03)
    ft.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'skin', surface(ft, 90))

# ---- the shivs: a long jagged blade out of each fist (the right on the weapon bone), its grip bound in rag -------------
for k, bone in (('R', 'weapon'), ('L', 'elbowL')):
    el, wr = Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    fwd = np.cross(d, (1, 0, 0)); fwd = fwd if fwd[2] > 0 else -fwd; fwd /= np.linalg.norm(fwd)
    g0 = wr + d * 0.06 - fwd * 0.08; g1 = wr + d * 0.06 + fwd * 0.1; tip = g1 + fwd * 0.62   # (pass 401) broader and longer: they read at 10 m
    rg = fb('rag', [g0, g1], 0.08, 0.004); rg.add(C(g0, g1, 0.034, 0.034)); put(bone, 'rag', surface(rg, 50, 2, 1))
    bl = fb('blade', [g1, tip], 0.14, 0.004)
    bl.add(CH([g1, lerp(g1, tip, 0.4) + d * 0.015, tip], [0.06, 0.05, 0.006], 0.0))
    bl.add(E(lerp(g1, tip, 0.28), (0.024, 0.1, 0.14)), 0.01)
    put(bone, 'blade', surface(bl, 70, 2, 1))

names = Fg.bake(3000)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/hr_bolter-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
