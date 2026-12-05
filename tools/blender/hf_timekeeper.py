# The Timekeeper, Hushfall's old monk who keeps the beat (docs/islands/hushfall/sheet.md "Foes"; pass 395): the stooped,
# wide one. A bell of a black robe to the floor, a rust stole down both sides of his front, a red lacquered wooden-fish
# drum hung on a gold cord at his chest, a beater in each fist (the right one the weapon bone, along its +z), a bald
# verdigris head with pale cold eyes, long white brows and a white beard to the drum, a flat gold cap. Built with
# tools/blender/hookrock_kit.py; the game draws him 1.45x (MODEL_DEFS.hfTimekeeper).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hf_timekeeper --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.38, 0.62, 0.53), 'eye': (0.85, 1.0, 0.9), 'dark': (0.02, 0.015, 0.02), 'beard': (0.95, 0.93, 0.89), 'gold': (0.95, 0.75, 0.38),
       'robe': (0.1, 0.08, 0.12), 'stole': (0.6, 0.14, 0.08), 'drum': (0.85, 0.1, 0.07), 'cord': (0.95, 0.75, 0.38), 'wood': (0.36, 0.22, 0.12),
       'straw': (0.78, 0.62, 0.36)}
SX, ARM = 0.27, 1.0
POST = {'chest': (0.3, 0, 0), 'neck': (-0.05, 0, 0), 'head': (-0.3, 0, 0), 'armL': (-0.35, 0, -0.15), 'armR': (-0.35, 0, 0.15), 'elbowL': (-0.9, 0, 0), 'elbowR': (-0.9, 0, 0)}
Fg = Figure('hftime:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
Lc = lambda *p: Fg.at('chest', p)   # a point in the stooped chest's frame (its joint at the waist)

# ---- the head: bald and round, pale eyes under long drooping white brows, a white beard, a flat gold cap ---------------
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
side = np.array((1.0, 0, 0)); u = 0.15; hc = hb + up * 0.1 + fw * 0.02
f = fld_around('skin', [hc], 0.3, 0.005)
f.add(E(hc, (0.95 * u, 0.98 * u, 0.95 * u)), 0.0)
f.add(CH([hc + fw * 0.85 * u, hc + fw * 1.1 * u - up * 0.3 * u], [0.16 * u, 0.18 * u], 0.0), 0.06 * u)   # a broad nose
for s in (-1, 1):
    f.add(E(hc + side * s * 0.95 * u - up * 0.05 * u, (0.15 * u, 0.32 * u, 0.15 * u)), 0.05 * u)          # long-lobed ears
    f.sub(S(hc + side * s * 0.36 * u + up * 0.08 * u + fw * 0.86 * u, 0.16 * u), 0.06 * u)              # deep set eyes
put('head', 'skin', surface(f, 240))
ey = fld_around('eye', [hc + fw * u], 0.2, 0.004)
for s in (-1, 1): ey.add(E(hc + side * s * 0.36 * u + up * 0.08 * u + fw * 0.8 * u, (0.15 * u, 0.09 * u, 0.08 * u)), 0.0)   # pale cold slits
put('head', 'eye', surface(ey, 40, 2, 1))
dk = fld_around('dark', [hc + fw * u], 0.2, 0.004)
dk.add(CH([hc + fw * 0.97 * u - up * 0.55 * u - side * 0.2 * u, hc + fw * 1.0 * u - up * 0.6 * u, hc + fw * 0.97 * u - up * 0.55 * u + side * 0.2 * u], [0.03 * u, 0.04 * u, 0.03 * u], 0.0), 0.0)   # a set mouth in the beard
put('head', 'dark', surface(dk, 40, 2, 1))
bd = fld_around('beard', [hc, hc - up * 3 * u + fw * u], 0.35, 0.006)
for s in (-1, 1):   # long white brows, drooping past his eyes
    b0 = hc + side * s * 0.15 * u + up * 0.3 * u + fw * 0.9 * u
    bd.add(CH([b0, b0 + side * s * 0.35 * u + up * 0.02 * u, b0 + side * s * 0.6 * u - up * 0.35 * u - fw * 0.1 * u], [0.07 * u, 0.06 * u, 0.025 * u], 0.0), 0.0)
bd.add(CH([hc + fw * 0.75 * u - up * 0.45 * u, hc + fw * 0.95 * u - up * 1.3 * u, hc + fw * 1.05 * u - up * 2.4 * u, hc + fw * 1.0 * u - up * 3.1 * u], [0.55 * u, 0.48 * u, 0.3 * u, 0.08 * u], 0.03), 0.05)   # the beard, to his drum
for s in (-1, 1): bd.add(CH([hc + fw * 0.85 * u - up * 0.35 * u + side * s * 0.25 * u, hc + fw * 0.95 * u - up * 0.45 * u + side * s * 0.65 * u, hc + fw * 0.7 * u - up * 0.9 * u + side * s * 0.75 * u], [0.12 * u, 0.1 * u, 0.04 * u], 0.0), 0.02)   # the moustache
put('head', 'beard', surface(bd, 260))
gd = fld_around('gold', [hc + up * u], 0.3, 0.005)
gd.add(CYL(hc + up * 0.7 * u, hc + up * 0.95 * u, 1.0 * u), 0.03)   # the flat gold cap
gd.add(CYL(hc + up * 0.98 * u, hc + up * 1.12 * u, 0.55 * u), 0.02)
put('head', 'gold', surface(gd, 90))
# (pass 402, the judges' "the two monks part by colour more than outline") a wide straw kasa over the cap, tipped with his
# stoop: a broad shallow cone, so his outline in a crowd is a round hat over a hunched back and a drum
kc = hc + up * 0.9 * u + fw * 0.15 * u
def KCONE(a, b, r):
    """A flat cone, its base a disc of radius r round game point a, its tip at b (C is a round cone: a ball when wide)."""
    A, Bp = G(*a), G(*b); n = Bp - A; L = float(np.linalg.norm(n)); n = n / L; k = L / math.hypot(L, r)
    def f(x, y, z):
        px, py, pz = x - A[0], y - A[1], z - A[2]; h = px * n[0] + py * n[1] + pz * n[2]
        q = np.sqrt(np.maximum(px * px + py * py + pz * pz - h * h, 0))
        return np.maximum(np.maximum((q - r * (1 - h / L)) * k, -h), h - L)
    return Prim(f, np.minimum(A, Bp) - r, np.maximum(A, Bp) + r)
ks = fld_around('straw', [kc, kc + up * 1.1 * u], 3.2 * u, 0.006)
ks.add(KCONE(kc, kc + up * 1.1 * u, 2.9 * u), 0.0)
ks.add(CYL(kc - up * 0.06 * u, kc + up * 0.04 * u, 2.85 * u), 0.03 * u)   # the brim's rolled edge
ks.add(S(kc + up * 1.1 * u, 0.18 * u), 0.05 * u)   # a knob at the crown
put('head', 'straw', surface(ks, 240))
nk = Fg.J('neck'); n = fld_around('skin', [nk, hb], 0.14); n.add(C(nk + (0, -0.04, 0), hb + up * 0.03, 0.08, 0.07)); put('neck', 'skin', surface(n, 60))

# ---- the robe's top, stooped: round shoulders, a heavy collar; the stole down both sides; the drum on its cord ---------
ch = fld_around('robe', [Lc(0, 0, 0), Lc(0, 0.7, 0), Lc(0.4, 0.55, 0), Lc(-0.4, 0.55, 0)], 0.25)
ch.add(E(Lc(0, 0.3, -0.02), (0.22, 0.32, 0.17)))
ch.add(E(Lc(0, 0.08, 0), (0.22, 0.15, 0.17)), 0.08)
ch.add(E(Lc(0, 0.45, -0.1), (0.24, 0.2, 0.17)), 0.08)   # a rounded back
for s in (-1, 1): ch.add(S(Lc(s * SX * 0.85, 0.5, -0.02), 0.1), 0.08)
put('chest', 'robe', surface(ch, 320))
sl = fld_around('stole', [Lc(0, 0.62, 0), Lc(0, -0.1, 0.2)], 0.3, 0.006)
for s in (-1, 1):   # the stole, a broad rust band down each side of his front, round the back of the neck
    sl.add(CH([Lc(s * 0.08, 0.62, -0.06), Lc(s * 0.13, 0.5, 0.12), Lc(s * 0.13, 0.25, 0.18), Lc(s * 0.13, 0.0, 0.18)], [0.055, 0.06, 0.06, 0.06], 0.01), 0.01)
sl.add(CH([Lc(-0.1, 0.62, -0.06), Lc(0, 0.64, -0.12), Lc(0.1, 0.62, -0.06)], [0.05, 0.05, 0.05], 0.01), 0.02)
put('chest', 'stole', surface(sl, 160))
dc = Lc(0, 0.16, 0.42)   # the drum: a fat red wooden fish, its mouth a dark slot, hung low at his chest
dr = fld_around('drum', [dc], 0.35, 0.006)
dr.add(E(dc, (0.27, 0.22, 0.2)), 0.0)   # (pass 402, a judge: "the drum hardly shows") bigger
dr.add(E(dc + Lc(0, 0, 0.12) - Lc(0, 0, 0), (0.12, 0.1, 0.08)), 0.06)
for s in (-1, 1): dr.add(S(dc + Lc(s * 0.22, 0.06, 0) - Lc(0, 0, 0), 0.09), 0.05)   # the fish's two curled lobes
dr.sub(BX(dc + Lc(0, -0.02, 0.15) - Lc(0, 0, 0), (0.17, 0.025, 0.08), 0.01), 0.01)
put('chest', 'drum', surface(dr, 220))
dk2 = fld_around('dark', [dc], 0.35, 0.005)
dk2.add(BX(dc + Lc(0, -0.02, 0.13) - Lc(0, 0, 0), (0.15, 0.018, 0.04), 0.008), 0.0)   # the slot's dark inside
put('chest', 'dark', surface(dk2, 40, 2, 1))
cd = fld_around('cord', [dc, Lc(0, 0.62, 0)], 0.25, 0.005)
for s in (-1, 1): cd.add(CH([dc + Lc(s * 0.16, 0.12, -0.02) - Lc(0, 0, 0), Lc(s * 0.12, 0.45, 0.14), Lc(s * 0.09, 0.62, 0.02)], [0.018, 0.018, 0.018], 0.0), 0.0)
cd.add(RING(dc + Lc(0, 0.17, 0) - Lc(0, 0, 0), Lc(0, 1, 0) - Lc(0, 0, 0), 0.04, 0.014), 0.0)   # a gold ring the cord hangs from
put('chest', 'cord', surface(cd, 120, 2, 1))

# ---- the skirt: a wide bell of black to the floor, the stole's ends hanging over it (spin bone) ------------------------
HEM = 0.24   # (pass 405, the judges' "no feet show under the robes"): the robe ends over white tabi leggings, the feet in sandals
rb = fld('robe', (-0.55, HEM - 0.1, -0.5), (0.55, 1.12, 0.5))
rb.add(C((0, 1.04, 0), (0, HEM + 0.04, 0.0), 0.2, 0.42), 0.05)
rb.add(CYL((0, HEM, 0), (0, HEM + 0.1, 0), 0.43), 0.05)
rb.sub(C((0, 0.95, 0), (0, HEM - 0.12, 0.0), 0.15, 0.38), 0.0)
for k in range(10):   # folds falling to the hem
    a = k / 10 * 2 * math.pi + 0.15
    rb.sub(CH([(math.sin(a) * 0.24, 0.9, math.cos(a) * 0.24), (math.sin(a) * 0.46, HEM + 0.02, math.cos(a) * 0.46)], [0.015, 0.05], 0.0), 0.02)
put('spin', 'robe', surface(rb, 380))
se = fld('stole', (-0.35, 0.2, -0.1), (0.35, 1.05, 0.5), 0.006)
for s in (-1, 1): se.add(CH([(s * 0.13, 1.0, 0.24), (s * 0.15, 0.7, 0.3), (s * 0.16, 0.45, 0.35)], [0.06, 0.065, 0.07], 0.01), 0.01)
se.add(BX((0, 0.98, 0.2), (0.24, 0.05, 0.06), 0.02), 0.02)   # a broad rust sash
put('spin', 'stole', surface(se, 160))

# ---- the arms: wide black sleeves, verdigris hands, the left beater -----------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fld_around('robe', [sh, el], 0.2); a.add(C(sh, el, 0.09, 0.11), 0.03); put('arm' + k, 'robe', surface(a, 110))
    b = fld_around('robe', [el, lerp(el, wr, 0.6)], 0.22)
    b.add(C(el, lerp(el, wr, 0.55), 0.11, 0.15), 0.02); b.sub(C(lerp(el, wr, 0.25), lerp(el, wr, 0.6), 0.1, 0.13), 0.0)
    put('elbow' + k, 'robe', surface(b, 130))
    h = fld_around('skin', [lerp(el, wr, 0.4), wr], 0.14, 0.005)
    h.add(C(lerp(el, wr, 0.4), wr, 0.05, 0.045), 0.01); h.add(E(wr + (wr - el) * 0.22, (0.055, 0.075, 0.07)), 0.02)
    put('elbow' + k, 'skin', surface(h, 90))
wl = Fg.wrist('L'); ax = Fg.at('elbowL', (0, -0.3 * ARM, 1)) - wl   # the left beater, as the right: along the fist's +z
bt = fld_around('wood', [wl - ax * 0.15, wl + ax * 0.5], 0.12, 0.005)
bt.add(C(wl - ax * 0.12, wl + ax * 0.42, 0.025, 0.025), 0.0); bt.add(S(wl + ax * 0.46, 0.06), 0.01)
put('elbowL', 'wood', surface(bt, 80))

# ---- feet (pass 402, the judges' "the robes show no feet"): white tabi socks in dark sandals, the toes out past the hem ------
for s, k in ((1, 'L'), (-1, 'R')):
    an = Fg.J('knee' + k) + (0, -0.38, 0); kn = Fg.J('knee' + k)
    lg = fld_around('beard', [kn, an], 0.15, 0.005); lg.add(C(kn + (0, 0.05, 0), an + (0, 0.1, 0.04), 0.075, 0.055), 0.0)   # (pass 405) white leggings under the hem
    for t_ in (0.35, 0.6): lg.add(RING(lerp(kn, an + (0, 0.1, 0.04), t_), an - kn, 0.07 - t_ * 0.02, 0.012), 0.01)   # their ties
    put('knee' + k, 'beard', surface(lg, 90))
    ft = fld_around('beard', [an, an + (0, 0, 0.7)], 0.2, 0.005); ft.add(E(an + (s * 0.03, 0.02, 0.1), (0.09, 0.065, 0.17)), 0.0)
    ft.add(C(an + (0, 0.0, 0.0), an + (0, 0.12, 0.03), 0.06, 0.055), 0.03)   # the ankle
    put('knee' + k, 'beard', surface(ft, 80))
    so = fld_around('dark', [an, an + (0, 0, 0.7)], 0.2, 0.005); so.add(BX(an + (s * 0.03, -0.035, 0.1), (0.1, 0.022, 0.19), 0.015), 0.0)   # the sole
    so.add(CH([an + (s * 0.03 - 0.08, -0.01, 0.14), an + (s * 0.03, 0.08, 0.2), an + (s * 0.03 + 0.08, -0.01, 0.14)], [0.016, 0.018, 0.016], 0.0), 0.0)   # the thong
    put('knee' + k, 'dark', surface(so, 70))

# ---- the right beater (weapon bone): a short dark stick, a gold-wrapped head ---------------------------------------------
A, Bp = Fg.at('weapon', (0, 0, -0.12)), Fg.at('weapon', (0, 0, 0.45))
w = fld_around('wood', [A, Bp], 0.1, 0.005); w.add(C(A, Bp, 0.026, 0.026), 0.0); put('weapon', 'wood', surface(w, 60))
g2 = fld_around('gold', [Bp], 0.15, 0.005); g2.add(S(Fg.at('weapon', (0, 0, 0.5)), 0.068), 0.0); g2.add(RING(Fg.at('weapon', (0, 0, -0.08)), Bp - A, 0.032, 0.012), 0.0)
put('weapon', 'gold', surface(g2, 80))

names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/hf_timekeeper-stance.png')
