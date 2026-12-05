# The Chain Gang, one foe in two bodies (docs/islands/hookrock/sheet.md "Foes"; pass 380, reshaped pass 383): two big
# convicts locked side by side in one heavy wooden yoke, hunched under it into ONE mass: a single wide striped back with
# two heads thrust out in front of the plank, two huge outer arms, four short thick legs chained at the ankles. The
# right-hand man swings a huge iron ball on a thick chain (the weapon bone: the tell of the Sweep and the Lob). Judges
# (pass 380) read the old pair as "two slim striped men, the same kind twice": the yoke, the fused back and the ball are
# what this one is told by, not its stripes.
# One skeleton carries both (js/rig.js): the arm bones sit at the outer shoulders (MODEL_DEFS.hrChainGang's
# proportions.shoulderX 0.64), each man's left leg rides legL and his right legR, the back, yoke and heads ride the chest.
# Built with tools/blender/hookrock_kit.py; the game draws it MODEL_DEFS / ENEMY_BY_ID.hrChainGang.scale times.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hr_chaingang --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.8, 0.55, 0.38), 'skin2': (0.55, 0.33, 0.2), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'teeth': (0.95, 0.92, 0.8),
       'stripe': (0.92, 0.9, 0.84), 'black': (0.04, 0.04, 0.05), 'iron': (0.2, 0.21, 0.24), 'ball': (0.1, 0.1, 0.12), 'hair': (0.05, 0.035, 0.03),
       'wool': (0.75, 0.12, 0.08), 'wood': (0.6, 0.36, 0.16), 'brass': (0.85, 0.6, 0.2)}
SX, ARM, OFF = 0.64, 1.15, 0.36     # outer shoulders; each man's centre x = +-OFF
Fg = Figure('hrgang:', COL, SX=SX, arm=ARM, posture={'armL': (-0.25, 0, -0.1), 'armR': (-0.25, 0, 0.1), 'elbowL': (-0.35, 0, 0), 'elbowR': (-0.35, 0, 0)})
put = Fg.put
def fb(name, pts, pad, vox=0.008): return fld_around(name, pts, pad, vox)
def striped(bone, f, keep, period=0.2):
    w, b = bands(f, period, 0.0, pad=0.016); put(bone, 'stripe', surface(w, keep, 3, 2)); put(bone, 'black', surface(b, keep, 3, 2))

# ---- one back for both: two barrel bodies fused at the middle, hunched forward under the yoke (chest) ------------------
t = fb('shirt', [(-0.75, 0.95, -0.35), (0.75, 1.7, 0.4)], 0.05)
for s in (-1, 1):
    cx = s * OFF
    t.add(E((cx, 1.12, 0.05), (0.33, 0.32, 0.28)), 0.2)                 # the belly, low and forward
    t.add(E((cx, 1.43, -0.04), (0.34, 0.2, 0.26)), 0.2)                # the hunched back, up to the yoke
    t.add(S((s * 0.6, 1.5, 0.0), 0.15), 0.12)                          # the outer shoulder, round and heavy
t.add(E((0, 1.36, -0.05), (0.4, 0.22, 0.26)), 0.2)                     # the middle: one mass, not two men
striped('chest', t, 950)
hp = fb('shirt', [(-0.7, 0.8, -0.3), (0.7, 1.1, 0.3)], 0.05)
hp.add(E((0, 0.9, 0.02), (0.66, 0.16, 0.26)), 0.0)
striped('spin', hp, 200)

# ---- the yoke: a thick plank over both their necks, iron-strapped, a brass padlock at the middle (chest) ---------------
yk = fb('wood', [(-0.92, 1.5, 0.0), (0.92, 1.7, 0.3)], 0.05)
yk.add(BX((0, 1.6, 0.14), (0.9, 0.075, 0.15), 0.025), 0.0)
for s in (-1, 1):
    yk.add(BX((s * 0.88, 1.6, 0.14), (0.05, 0.11, 0.17), 0.02), 0.03)  # the plank's ends, swelled
put('chest', 'wood', surface(yk, 260, 4, 2))
st = fb('iron', [(-0.95, 1.45, -0.05), (0.95, 1.75, 0.35)], 0.06, 0.006)
for x in (-0.72, -0.12, 0.12, 0.72):                                   # iron straps round the plank, bolts on them
    st.add(BX((x, 1.6, 0.14), (0.025, 0.088, 0.163), 0.008), 0.0)
    for y in (1.56, 1.64): st.add(S((x, y, 0.305), 0.018), 0.0)
put('chest', 'iron', surface(st, 200, 2, 1))
pl = fb('brass', [(0, 1.44, 0.3)], 0.14, 0.004)                        # the padlock hung off the plank's front
pl.add(BX((0, 1.4, 0.31), (0.07, 0.06, 0.03), 0.015), 0.0)
pl.add(RING((0, 1.49, 0.31), (0, 0, 1), 0.045, 0.012), 0.0)
put('chest', 'brass', surface(pl, 90, 2, 1))

# ---- two heads thrust out under the plank: L bald with a jutting black beard, R in a red wool cap, a broken nose ------
for side, cx in (('L', OFF), ('R', -OFF)):
    skin = 'skin' if side == 'L' else 'skin2'
    u = 0.17; hc = np.array((cx * 0.95, 1.6, 0.42))
    h = fb(skin, [hc, (cx, 1.45, 0.15)], 0.25); ey = fb('eye', [hc], 0.25, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth')
    h.add(E(hc, (0.85 * u, 0.88 * u, 0.85 * u))); h.add(E(hc + (0, -0.45 * u, 0.15 * u), (0.85 * u, 0.55 * u, 0.7 * u)), 0.3 * u)   # a heavy jaw
    h.add(S(hc + (0, -0.05 * u, 0.95 * u), 0.22 * u), 0.08 * u)                                                             # a big nose
    for s in (-1, 1): h.add(E(hc + (s * 0.85 * u, 0, 0), (0.14 * u, 0.24 * u, 0.16 * u)), 0.05 * u)                       # ears
    h.add(C((cx, 1.42, 0.12), hc + (0, -0.4 * u, -0.2 * u), 0.15, 0.12), 0.06)                                         # a bull neck under the plank
    face(ey, dk, hc, u, spread=0.36, size=1.25, brow=0.75, browk=1.4, teeth=tt, grin=1.3 if side == 'L' else 0.9)
    put('chest', skin, surface(h, 230)); put('chest', 'eye', surface(ey, 50, 2, 1)); put('chest', 'dark', surface(dk, 90, 2, 1)); put('chest', 'teeth', surface(tt, 40, 2, 1))
    if side == 'L':
        hr = fb('hair', [hc], 0.28)
        hr.add(E(hc + (0, -0.62 * u, 0.55 * u), (0.78 * u, 0.55 * u, 0.42 * u)), 0.0)                       # a black beard, jutting
        hr.add(E(hc + (0, -1.0 * u, 0.62 * u), (0.48 * u, 0.42 * u, 0.32 * u)), 0.2 * u)
        hr.sub(E(hc + (0, -0.5 * u, 0.98 * u), (0.36 * u, 0.14 * u, 0.3 * u)), 0.03 * u)                    # the mouth shows through
        put('chest', 'hair', surface(hr, 130))
    else:
        cp = fb('wool', [hc], 0.28)
        cp.add(E(hc + (0, 0.35 * u, -0.08 * u), (0.97 * u, 0.62 * u, 0.98 * u)), 0.0)                         # a red wool cap, pulled down
        cp.clip(Prim(lambda x, y, z, z0=hc[1] + 0.3 * u: z0 - z, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
        cp.add(S(hc + (0.1 * u, 1.05 * u, -0.35 * u), 0.22 * u), 0.1 * u)                                    # its bobble
        put('chest', 'wool', surface(cp, 110))

# ---- the outer arms (real arms on the rig): huge forearms, big fists, iron cuffs -----------------------------------------
for k, skin in (('L', 'skin'), ('R', 'skin2')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    a = fb(skin, [sh, el], 0.18); a.add(C(sh, el, 0.13, 0.1), 0.02); a.add(E(lerp(sh, el, 0.35), (0.13, 0.18, 0.13)), 0.05)
    sl = a.copy('sleeve'); sl.clip(Prim(lambda x, y, z, z0=sh[1] - 0.16: z0 - z, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0); sl.a = sl.a - np.float32(0.012)
    put('arm' + k, skin, surface(a, 130)); put('arm' + k, 'black', surface(sl, 60))
    b = fb(skin, [el, wr], 0.18); b.add(C(el, wr, 0.1, 0.085), 0.02); b.add(E(lerp(el, wr, 0.35), (0.12, 0.15, 0.12)), 0.04)
    b.add(E(wr + d * 0.07, (0.11, 0.11, 0.115)), 0.03)                                                 # a big fist
    put('elbow' + k, skin, surface(b, 150))
    cf = fb('iron', [wr], 0.18, 0.005); cf.add(RING(wr - d * 0.05, d, 0.095, 0.03), 0.0); cf.add(RING(wr - d * 0.11, d, 0.09, 0.025), 0.0)
    put('elbow' + k, 'iron', surface(cf, 70, 2, 1))

# ---- four short thick legs in plain black (the stripes are the back's), iron cuffs; each man's left leg on legL, right on legR ----------------------------
for side, cx in (('L', OFF), ('R', -OFF)):
    for ls, lb in ((1, 'L'), (-1, 'R')):
        hpj = np.array((cx + ls * 0.15, 0.92, 0.0)); kn = np.array((cx + ls * 0.16, 0.48, 0.05)); an = np.array((cx + ls * 0.17, 0.08, 0.0))
        a = fb('trouser', [hpj, kn], 0.17); a.add(C(hpj + (0, 0.05, 0), kn, 0.19, 0.15), 0.02); put('leg' + lb, 'black', surface(a, 90))
        c = fb('trouser', [kn, an], 0.15); c.add(C(kn + (0, 0.03, 0), an + (0, 0.1, 0), 0.15, 0.1), 0.02); put('knee' + lb, 'black', surface(c, 70))
        ft = fb('black', [an, an + (0, 0, 0.22)], 0.13)
        ft.add(C(an + (0, 0.1, 0), an, 0.1, 0.09), 0.01); ft.add(E(an + (0, -0.03, 0.09), (0.11, 0.06, 0.16)), 0.03)
        ft.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
        put('knee' + lb, 'black', surface(ft, 50))
        cf = fb('iron', [an + (0, 0.14, 0)], 0.13, 0.005); cf.add(RING(an + (0, 0.14, 0), (0, 1, 0), 0.105, 0.03)); put('knee' + lb, 'iron', surface(cf, 40, 2, 1))

def links(f, a, b, n, r=0.028, sag=0.0):
    pts = [lerp(a, b, i / n) + (0, -sag * math.sin(math.pi * i / n), 0) for i in range(n + 1)]
    for i in range(n):
        p, q = pts[i], pts[i + 1]; d = (q - p) / np.linalg.norm(q - p)
        ax = np.cross(d, (0, 1, 0)) if i % 2 else np.array((0, 1.0, 0)); ax = ax / (np.linalg.norm(ax) or 1)
        f.add(RING(lerp(p, q, 0.5), ax if i % 2 else np.cross(d, (0, 0, 1)), np.linalg.norm(q - p) * 0.55, r * 0.45), 0.0)
# ---- the ankle chain between the two men's inner ankles ------------------------------------------------------------------
ak = fb('iron', [(-0.3, 0.0, -0.1), (0.3, 0.25, 0.1)], 0.1, 0.006)
links(ak, np.array((OFF - 0.17, 0.14, 0.0)), np.array((-OFF + 0.17, 0.14, 0.0)), 5, r=0.05, sag=0.08)
put('spin', 'iron', surface(ak, 150, 2, 1))

# ---- the huge iron ball on its thick chain, in the right-hand man's fist (the weapon bone) -------------------------------
wr = Fg.wrist('R'); top = wr + (0, -0.08, 0.04); bc = wr + (-0.3, -0.38, 0.12)   # (pass 401) hung out wide of the bodies, so it reads (judges 383: "the ball lost by the bodies")   # held short: at rest (arm hung straight) it clears the floor
fl = fb('iron', [top, bc], 0.16, 0.006); links(fl, top, bc + (0, 0.34, 0), 3, r=0.07)
put('weapon', 'iron', surface(fl, 220, 2, 1))
bl = fb('ball', [bc], 0.6, 0.008); bl.add(S(bc, 0.36)); bl.add(RING(bc + (0, 0.35, 0), (0, 0, 1), 0.07, 0.026), 0.0)
# (pass 401, judges: "a lumpy flat blob, not an iron ball") round and smooth: a band of rivets round its middle, no spikes
for i in range(10):
    a = i / 10 * math.tau; bl.add(S(bc + np.array((0.36 * math.cos(a), 0, 0.36 * math.sin(a))), 0.035), 0.01)
put('weapon', 'ball', surface(bl, 520))

names = Fg.bake(5950)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/hr_chaingang-stance.png')
