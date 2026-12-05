# The Chain Gang, one foe in two bodies (docs/islands/hookrock/sheet.md "Foes"; pass 380): two big convicts in the
# chalk-white and iron-black stripes, chained ankle to ankle, side by side, the wide low shape of Hook Rock's foes. The
# right-hand man swings an iron ball on a length of chain (the weapon bone: the tell of the Sweep and the Lob); their
# inner fists hold the chain between them taut at the waist.
# One skeleton carries both (js/rig.js): the arm bones sit at their outer shoulders (MODEL_DEFS.hrChainGang's
# proportions.shoulderX 0.64), so each man's outer arm is a real arm; each man's left leg rides legL and his right legR,
# so they step together, as men chained at the ankle do (a walk turns a leg about x, the same for a leg off to one side);
# both torsos and heads ride the chest and spin bones. Built with tools/blender/hookrock_kit.py; the game draws them 1.3x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hr_chaingang --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.58, 0.4, 0.28), 'skin2': (0.36, 0.22, 0.14), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'teeth': (0.95, 0.92, 0.8),
       'stripe': (0.92, 0.9, 0.84), 'black': (0.04, 0.04, 0.05), 'iron': (0.2, 0.21, 0.24), 'ball': (0.1, 0.1, 0.12), 'hair': (0.05, 0.035, 0.03), 'cap': (0.25, 0.22, 0.2)}
SX, ARM, OFF = 0.64, 1.05, 0.4      # outer shoulders; each man's centre x = +-OFF
Fg = Figure('hrgang:', COL, SX=SX, arm=ARM, posture={'elbowL': (-0.2, 0, 0), 'elbowR': (-0.2, 0, 0)})
put = Fg.put
def fb(name, pts, pad, vox=0.0075): return fld_around(name, pts, pad, vox)
def striped(bone, f, keep, period=0.14):
    w, b = bands(f, period, 0.0); put(bone, 'stripe', surface(w, keep, 3, 2)); put(bone, 'black', surface(b, keep, 3, 2))

for side, cx in (('L', OFF), ('R', -OFF)):
    sg = 1 if side == 'L' else -1            # +1: the man on the figure's left
    skin = 'skin' if side == 'L' else 'skin2'
    # ---- his torso: a barrel chest and a big belly, short neck sunk in heavy shoulders ------------------------------
    t = fb('shirt', [(cx - 0.3, 1.0, -0.2), (cx + 0.3, 1.7, 0.25)], 0.05)
    t.add(E((cx, 1.32, 0.0), (0.25, 0.27, 0.19)), 0.0); t.add(E((cx, 1.12, 0.06), (0.23, 0.16, 0.2)), 0.1)   # chest, belly
    t.add(E((cx, 1.52, -0.03), (0.27, 0.09, 0.15)), 0.1)                                                       # the shoulders' yoke
    for s in (-1, 1): t.add(S((cx + s * 0.25, 1.5, 0), 0.1), 0.08)
    striped('chest', t, 230)
    hp = fb('shirt', [(cx - 0.3, 0.8, -0.2), (cx + 0.3, 1.08, 0.2)], 0.05)
    hp.add(E((cx, 0.95, 0.02), (0.23, 0.13, 0.17)), 0.0)
    striped('spin', hp, 140)
    # ---- his head, low between his shoulders: L bald with a black beard, R in a cloth cap with a broken nose ------
    u = 0.13; hc = np.array((cx, 1.72, 0.04))
    h = fb(skin, [hc], 0.22); ey = fb('eye', [hc], 0.22, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth')
    h.add(E(hc, (0.85 * u, 0.9 * u, 0.88 * u))); h.add(E(hc + (0, -0.45 * u, 0.15 * u), (0.8 * u, 0.55 * u, 0.7 * u)), 0.3 * u)   # a heavy jaw
    h.add(S(hc + (0, -0.05 * u, 0.95 * u), 0.2 * u), 0.08 * u)
    for s in (-1, 1): h.add(E(hc + (s * 0.85 * u, 0, 0), (0.12 * u, 0.22 * u, 0.15 * u)), 0.05 * u)
    h.add(C((cx, 1.5, 0), hc + (0, -0.4 * u, -0.1 * u), 0.12, 0.1), 0.05)                                        # a bull neck
    face(ey, dk, hc, u, spread=0.36, size=1.2, brow=0.7, browk=1.3, teeth=tt, grin=1.2 if side == 'L' else 0.8)
    put('chest', skin, surface(h, 200)); put('chest', 'eye', surface(ey, 50, 2, 1)); put('chest', 'dark', surface(dk, 90, 2, 1)); put('chest', 'teeth', surface(tt, 40, 2, 1))
    if side == 'L':
        hr = fb('hair', [hc], 0.25)
        hr.add(E(hc + (0, -0.6 * u, 0.55 * u), (0.75 * u, 0.55 * u, 0.4 * u)), 0.0)                       # a black beard, jutting
        hr.add(E(hc + (0, -0.95 * u, 0.6 * u), (0.45 * u, 0.4 * u, 0.3 * u)), 0.2 * u)
        hr.sub(E(hc + (0, -0.5 * u, 0.95 * u), (0.35 * u, 0.14 * u, 0.3 * u)), 0.03 * u)                    # the mouth shows through
        put('chest', 'hair', surface(hr, 140))
    else:
        cp = fb('cap', [hc], 0.25)
        cp.add(E(hc + (0, 0.35 * u, -0.05 * u), (0.95 * u, 0.6 * u, 0.98 * u)), 0.0)                           # a striped convict's cap, pulled down
        cp.clip(Prim(lambda x, y, z, z0=hc[1] + 0.3 * u: z0 - z, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
        cp.add(CYL(hc + (0, 0.3 * u, 0.5 * u), hc + (0, 0.36 * u, 0.6 * u), 0.7 * u), 0.04 * u)               # its short peak
        w, b = bands(cp, 0.05, 0.0); put('chest', 'stripe', surface(w, 70, 2, 1)); put('chest', 'black', surface(b, 70, 2, 1))
    # ---- his legs: thick, striped to the ankle, iron cuffs; left leg on legL, right on legR -----------------------
    for ls, lb in ((1, 'L'), (-1, 'R')):
        hpj = np.array((cx + ls * 0.13, 0.9, 0.0)); kn = np.array((cx + ls * 0.14, 0.46, 0.03)); an = np.array((cx + ls * 0.15, 0.08, 0.0))
        a = fb('trouser', [hpj, kn], 0.15); a.add(C(hpj + (0, 0.05, 0), kn, 0.12, 0.085), 0.02); striped('leg' + lb, a, 110)
        c = fb('trouser', [kn, an], 0.14); c.add(C(kn + (0, 0.03, 0), an + (0, 0.1, 0), 0.085, 0.07), 0.02); striped('knee' + lb, c, 90)
        ft = fb('black', [an, an + (0, 0, 0.2)], 0.12)
        ft.add(C(an + (0, 0.1, 0), an, 0.07, 0.065), 0.01); ft.add(E(an + (0, -0.03, 0.08), (0.075, 0.05, 0.14)), 0.03)
        ft.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
        put('knee' + lb, 'black', surface(ft, 80))
        cf = fb('iron', [an + (0, 0.13, 0)], 0.12, 0.005); cf.add(RING(an + (0, 0.13, 0), (0, 1, 0), 0.075, 0.022)); put('knee' + lb, 'iron', surface(cf, 60, 2, 1))
    # ---- his outer arm (a real arm on the rig): huge forearm, a big fist ------------------------------------------
    k = side; sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb(skin, [sh, el], 0.15); a.add(C(sh, el, 0.1, 0.08), 0.02); a.add(E(lerp(sh, el, 0.35), (0.1, 0.15, 0.1)), 0.04)
    sl = a.copy('sleeve'); sl.clip(Prim(lambda x, y, z, z0=sh[1] - 0.15: z0 - z, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0); sl.a = sl.a - np.float32(0.01)
    put('arm' + k, skin, surface(a, 120)); put('arm' + k, 'black', surface(sl, 60))
    b = fb(skin, [el, wr], 0.15); b.add(C(el, wr, 0.08, 0.07), 0.02); b.add(E(lerp(el, wr, 0.35), (0.09, 0.13, 0.09)), 0.03)
    b.add(E(wr + (0, -0.06, 0), (0.08, 0.08, 0.085)), 0.03)
    put('elbow' + k, skin, surface(b, 140))
    # ---- his inner arm (on the chest bone): bent, the fist at his belly holding the chain between them -------------
    ish = np.array((cx - sg * 0.27, 1.5, 0.0)); iel = np.array((cx - sg * 0.32, 1.18, 0.12)); ifs = np.array((cx - sg * 0.24, 1.05, 0.32))
    ia = fb(skin, [ish, iel, ifs], 0.15)
    ia.add(CH([ish, iel, ifs], [0.1, 0.08, 0.07], 0.02), 0.02); ia.add(E(ifs, (0.08, 0.08, 0.08)), 0.03)
    put('chest', skin, surface(ia, 150))

# ---- the chain between their inner fists, taut at the waist; and the ankle chain between their inner ankles ----------
def links(f, a, b, n, r=0.028, sag=0.0):
    pts = [lerp(a, b, i / n) + (0, -sag * math.sin(math.pi * i / n), 0) for i in range(n + 1)]
    for i in range(n):
        p, q = pts[i], pts[i + 1]; d = (q - p) / np.linalg.norm(q - p)
        ax = np.cross(d, (0, 1, 0)) if i % 2 else np.array((0, 1.0, 0)); ax = ax / (np.linalg.norm(ax) or 1)
        f.add(RING(lerp(p, q, 0.5), ax if i % 2 else np.cross(d, (0, 0, 1)), np.linalg.norm(q - p) * 0.55, r * 0.45), 0.0)
ch = fb('iron', [(-0.3, 0.9, 0.3), (0.3, 1.1, 0.4)], 0.1, 0.005)
links(ch, np.array((OFF - 0.24, 1.03, 0.34)), np.array((-OFF + 0.24, 1.03, 0.34)), 6, sag=0.06)
put('chest', 'iron', surface(ch, 180, 2, 1))
ak = fb('iron', [(-0.3, 0.0, -0.1), (0.3, 0.2, 0.1)], 0.1, 0.005)
links(ak, np.array((OFF - 0.13 + 0.0, 0.12, 0.0)), np.array((-OFF + 0.13, 0.12, 0.0)), 6, sag=0.08)
put('spin', 'iron', surface(ak, 170, 2, 1))

# ---- the iron ball on its chain, in the right-hand man's fist (the weapon bone) ----------------------------------------
wr = Fg.wrist('R'); top = wr + (0, -0.06, 0.04); bc = wr + (-0.05, -0.62, 0.22)
fl = fb('iron', [top, bc], 0.12, 0.005); links(fl, top, bc + (0, 0.2, 0), 5, r=0.034)
put('weapon', 'iron', surface(fl, 220, 2, 1))
bl = fb('ball', [bc], 0.3, 0.0065); bl.add(S(bc, 0.2)); bl.add(RING(bc + (0, 0.19, 0), (0, 0, 1), 0.04, 0.015), 0.0)
for d in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0)):   # studs
    bl.add(C(bc + np.array(d) * 0.18, bc + np.array(d) * 0.27, 0.05, 0.005), 0.02)
put('weapon', 'ball', surface(bl, 340))

names = Fg.bake(6000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/hr_chaingang-stance.png')
