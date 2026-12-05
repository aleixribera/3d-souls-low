# The Echo, Hushfall's novice sworn to silence (docs/islands/hushfall/sheet.md "Foes"; pass 395): the slim one, a
# long white-painted egg of a head with closed ink eyes and no mouth, a rust robe to the floor with wide sleeves, a
# saffron sash across the chest from the left shoulder knotted at the right hip, bare forearms, a long staff capped in
# bronze at both ends held through the right fist (the weapon bone, along its +z). Built with
# tools/blender/hookrock_kit.py; the game draws him 1.3x (MODEL_DEFS.hfEcho).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hf_echo --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'mask': (0.95, 0.95, 0.93), 'dark': (0.02, 0.015, 0.02), 'skin': (0.75, 0.55, 0.42), 'robe': (0.6, 0.14, 0.08), 'sash': (0.95, 0.6, 0.1),
       'wood': (0.36, 0.22, 0.12), 'bronze': (0.8, 0.58, 0.25), 'beads': (0.7, 0.08, 0.06)}
SX, ARM = 0.24, 1.1
POST = {'head': (-0.05, 0, 0), 'elbowL': (-0.3, 0, 0), 'elbowR': (-0.45, 0, 0)}
Fg = Figure('hfecho:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put

# ---- the head: a tall white egg, closed ink eyes, no mouth (head bone) ----------------------------------------------
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
u = 0.12; hc = hb + up * 0.1 + fw * 0.02
f = fld_around('mask', [hc], 0.3, 0.005)
f.add(E(hc, (0.82 * u, 1.18 * u, 0.9 * u)), 0.0)                                  # the egg, taller than wide
f.add(E(hc - up * 0.6 * u + fw * 0.15 * u, (0.55 * u, 0.55 * u, 0.6 * u)), 0.35 * u)   # a narrow chin, no jaw line
f.add(CH([hc + fw * 0.78 * u + up * 0.05 * u, hc + fw * 0.95 * u - up * 0.22 * u], [0.1 * u, 0.12 * u], 0.0), 0.05 * u)   # a small nose ridge
for s in (-1, 1): f.add(E(hc + np.array((s * 0.86 * u, 0, 0)), (0.12 * u, 0.22 * u, 0.12 * u)), 0.05 * u)   # ears
put('head', 'mask', surface(f, 240))
dk = fld_around('dark', [hc + fw * u], 0.2, 0.004)
for s in (-1, 1):   # closed eyes, two long ink arcs, and high thin brows: a face at prayer
    e = hc + np.array((s * 0.36 * u, 0.05 * u, 0)) + fw * 0.8 * u
    dk.add(CH([e + np.array((s * 0.2 * u, 0.04 * u, -0.08 * u)), e - up * 0.04 * u + fw * 0.03 * u, e + np.array((-s * 0.2 * u, 0.02 * u, -0.02 * u))], [0.03 * u, 0.045 * u, 0.03 * u], 0.0), 0.0)
    b = e + up * 0.32 * u
    dk.add(CH([b + np.array((s * 0.22 * u, -0.04 * u, -0.1 * u)), b + fw * 0.04 * u, b + np.array((-s * 0.16 * u, 0.02 * u, 0))], [0.025 * u, 0.04 * u, 0.025 * u], 0.0), 0.0)
dk.add(CH([hc + fw * 0.88 * u - up * 0.62 * u + np.array((-0.06 * u, 0, 0)), hc + fw * 0.88 * u - up * 0.62 * u + np.array((0.06 * u, 0, 0))], [0.015 * u, 0.015 * u], 0.0), 0.0)   # a stitched-shut mark where the mouth would be
put('head', 'dark', surface(dk, 70, 2, 1))
nk = Fg.J('neck')
n = fld_around('skin', [nk, hb], 0.12); n.add(C(nk + (0, -0.04, 0), hb + up * 0.04, 0.07, 0.062)); put('neck', 'skin', surface(n, 60))

# ---- the robe's top: narrow shoulders, a crossed collar, wide sleeves; the saffron sash (chest bone) ------------------
ch = fld('robe', (-0.42, 0.9, -0.28), (0.42, 1.75, 0.28))
ch.add(E((0, 1.3, 0), (0.18, 0.3, 0.13)))
ch.add(E((0, 1.06, 0), (0.17, 0.14, 0.13)), 0.08)
for s in (-1, 1): ch.add(S((s * SX * 0.9, 1.5, 0), 0.07), 0.07)
ch.add(CH([(-0.1, 1.6, 0.06), (0.0, 1.38, 0.13), (0.1, 1.6, 0.06)], [0.035, 0.03, 0.035], 0.01), 0.02)   # the crossed collar's lip
put('chest', 'robe', surface(ch, 300))
sa = fld('sash', (-0.35, 0.85, -0.3), (0.35, 1.7, 0.3), 0.005)
for side in (1, -1):   # a band over the left shoulder, across the chest and back, down to the right hip
    pts = [(0.2, 1.56, 0.0), (0.12, 1.42, side * 0.12), (-0.02, 1.22, side * 0.135), (-0.15, 1.04, side * 0.13), (-0.19, 0.96, side * 0.05)]
    sa.add(CH(pts, [0.05, 0.055, 0.055, 0.05, 0.05], 0.01), 0.01)
put('chest', 'sash', surface(sa, 160))
sk = fld('skin', (-0.15, 1.35, -0.1), (0.15, 1.65, 0.2)); sk.add(E((0, 1.52, 0.06), (0.07, 0.06, 0.04)), 0.0)   # the throat in the collar's V
put('chest', 'skin', surface(sk, 40))
bd = fld('beads', (-0.3, 1.0, -0.2), (0.3, 1.7, 0.3), 0.004)   # a red bead mala round his neck to the sternum, his master's
for i in range(15):
    t = i / 14; a = (t - 0.5) * 2.4
    bd.add(S((0.13 * math.sin(a), 1.56 - 0.28 * math.cos(a * 0.5) ** 0.5 * (1 - abs(t - 0.5) * 1.4), 0.13 + 0.02 * math.cos(a)), 0.026), 0.0)
bd.add(S((0, 1.22, 0.15), 0.045), 0.0)
put('chest', 'beads', surface(bd, 120, 2, 1))

# ---- the robe's skirt to the floor, a sash knot hanging at the right hip (spin bone) --------------------------------
HEM = 0.26   # (pass 405, the judges' "no feet show under the robes"): the robe ends above the ankles, the shins and feet bare
rb = fld('robe', (-0.45, HEM - 0.1, -0.4), (0.45, 1.12, 0.4))
rb.add(C((0, 1.06, 0), (0, HEM + 0.04, -0.02), 0.17, 0.31), 0.04)
rb.add(CYL((0, HEM, -0.02), (0, HEM + 0.1, -0.02), 0.32), 0.05)   # a heavy hem
rb.sub(C((0, 0.95, 0), (0, HEM - 0.12, -0.02), 0.13, 0.29), 0.0)
for k in range(8):   # folds falling from the sash to the hem
    a = k / 8 * 2 * math.pi + 0.2
    rb.sub(CH([(math.sin(a) * 0.2, 0.9, math.cos(a) * 0.2 - 0.02), (math.sin(a) * 0.35, HEM + 0.02, math.cos(a) * 0.35 - 0.02)], [0.015, 0.045], 0.0), 0.02)
put('spin', 'robe', surface(rb, 380))
kn = fld('sash', (-0.35, 0.4, -0.2), (0.0, 1.1, 0.3), 0.005)
kn.add(S((-0.2, 0.98, 0.09), 0.05), 0.0)
kn.add(CH([(-0.2, 0.96, 0.1), (-0.23, 0.75, 0.14), (-0.24, 0.55, 0.15)], [0.035, 0.03, 0.02], 0.0), 0.0)   # the knot's long tails
kn.add(CH([(-0.18, 0.96, 0.12), (-0.17, 0.72, 0.17)], [0.03, 0.02], 0.0), 0.0)
put('spin', 'sash', surface(kn, 90))

# ---- the arms: wide sleeves to the elbow, bare forearms, long hands --------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fld_around('robe', [sh, el], 0.18)
    a.add(C(sh, el + (el - sh) * 0.1, 0.07, 0.11), 0.03); put('arm' + k, 'robe', surface(a, 110))
    b = fld_around('robe', [el, lerp(el, wr, 0.4)], 0.18)
    b.add(C(el, lerp(el, wr, 0.3), 0.11, 0.13), 0.02); b.sub(C(lerp(el, wr, 0.1), lerp(el, wr, 0.4), 0.09, 0.11), 0.0)   # the sleeve's open bell
    put('elbow' + k, 'robe', surface(b, 120))
    h = fld_around('skin', [el, wr], 0.12, 0.005)
    h.add(C(lerp(el, wr, 0.1), wr, 0.048, 0.04), 0.01); h.add(E(wr + (wr - el) * 0.25, (0.045, 0.085, 0.065)), 0.02)
    put('elbow' + k, 'skin', surface(h, 90))

# ---- bare feet in dark sandals, the toes out past the hem (knee bones; pass 402, the judges' "the robes show no feet") ----
for s, k in ((1, 'L'), (-1, 'R')):
    an = Fg.J('knee' + k) + (0, -0.38, 0); kn = Fg.J('knee' + k)
    sh_ = fld_around('skin', [kn, an], 0.14, 0.005); sh_.add(C(kn + (0, 0.05, 0), an + (0, 0.1, 0.03), 0.06, 0.045), 0.0)   # (pass 405) the bare shin under the hem
    put('knee' + k, 'skin', surface(sh_, 70))
    ft = fld_around('skin', [an, an + (0, 0, 0.7)], 0.22, 0.005); ft.add(E(an + (s * 0.03, 0.03, 0.1), (0.085, 0.06, 0.17)), 0.0)
    ft.add(C(an + (0, 0.0, 0.0), an + (0, 0.12, 0.02), 0.05, 0.045), 0.03)   # the ankle
    put('knee' + k, 'skin', surface(ft, 80))
    so = fld_around('dark', [an, an + (0, 0, 0.7)], 0.22, 0.005); so.add(BX(an + (s * 0.03, -0.03, 0.1), (0.09, 0.022, 0.19), 0.012), 0.0)   # the sole
    so.add(CH([an + (s * 0.03 - 0.07, -0.01, 0.12), an + (s * 0.03, 0.07, 0.17), an + (s * 0.03 + 0.07, -0.01, 0.12)], [0.014, 0.016, 0.014], 0.0), 0.0)   # the thong
    put('knee' + k, 'dark', surface(so, 60))

# ---- the staff (weapon bone): a long dark shaft through the right fist, a bronze cap at each end ---------------------
A, Bp = Fg.at('weapon', (0, 0, -0.85)), Fg.at('weapon', (0, 0, 1.1))
st = fld_around('wood', [A, Bp], 0.08, 0.006); st.add(C(A, Bp, 0.032, 0.03), 0.0)
put('weapon', 'wood', surface(st, 120, 4, 2))
br = fld_around('bronze', [A, Bp], 0.15, 0.005)
for P0, d in ((Bp, 1), (A, -1)):
    ax = Fg.at('weapon', (0, 0, d)) - Fg.at('weapon', (0, 0, 0))
    br.add(C(P0 - ax * 0.12, P0 + ax * 0.03, 0.05, 0.06), 0.01)   # the cap
    br.add(RING(P0 - ax * 0.16, ax, 0.045, 0.014), 0.0)
br.add(S(Bp + (Fg.at('weapon', (0, 0, 1)) - Fg.at('weapon', (0, 0, 0))) * 0.08, 0.07), 0.02)   # a bronze knob at the striking end
put('weapon', 'bronze', surface(br, 120, 2, 1))

names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/hf_echo-stance.png')
