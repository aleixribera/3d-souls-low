# The Carillon, Hushfall's miniboss (docs/islands/hushfall/sheet.md "Miniboss: the Carillon"; pass 395): the heavy. A
# broad bell-ringer, bare verdigris shoulders and arms like the Warden's, a rust robe from the waist with a gold rope belt,
# a timber frame strapped to his back over his head with five bronze bells of five sizes hung in it (the great one in the
# middle), a small head sunk between his shoulders under the frame, pale cold eyes and a gold brow band, gold bands at
# the wrists, a long mallet with a bronze head (the weapon bone, along its +z). Built with tools/blender/hookrock_kit.py;
# the game draws him 1.5x (js/data/hushfall-kinds.js), a boss's budget.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hf_carillon --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.38, 0.62, 0.53), 'eye': (0.85, 1.0, 0.9), 'dark': (0.02, 0.015, 0.02), 'gold': (0.95, 0.75, 0.38), 'robe': (0.6, 0.14, 0.08),
       'timber': (0.36, 0.22, 0.12), 'bell': (0.8, 0.58, 0.25), 'rope': (0.95, 0.75, 0.38)}
SX, ARM = 0.42, 1.2
POST = {'chest': (0.15, 0, 0), 'head': (-0.1, 0, 0), 'armL': (-0.1, 0, -0.2), 'armR': (-0.1, 0, 0.2), 'elbowL': (-0.3, 0, 0), 'elbowR': (-0.5, 0, 0)}
Fg = Figure('hfcar:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
O = Fg.at('chest', (0, 0, 0))
Lc = lambda *p: Fg.at('chest', p)
D = lambda *p: Fg.at('chest', p) - O   # a direction in the chest's frame

# ---- the body: a huge bare chest and shoulders, a gut (chest bone) ---------------------------------------------------
ch = fld_around('skin', [Lc(0, 0, 0), Lc(0, 0.75, 0), Lc(0.6, 0.55, 0), Lc(-0.6, 0.55, 0)], 0.25, 0.008)
ch.add(E(Lc(0, 0.38, 0.0), (0.36, 0.3, 0.26)))                          # the barrel chest
ch.add(E(Lc(0, 0.1, 0.06), (0.32, 0.2, 0.27)), 0.1)                     # the gut
for s in (-1, 1):
    ch.add(E(Lc(s * 0.36, 0.55, -0.02), (0.2, 0.17, 0.19)), 0.1)        # the shoulders, mounded
    ch.add(E(Lc(s * 0.15, 0.46, 0.2), (0.15, 0.1, 0.08)), 0.06)          # the pecs
ch.add(E(Lc(0, 0.62, -0.08), (0.24, 0.12, 0.17)), 0.1)                  # the yoke of muscle the head sinks into
put('chest', 'skin', surface(ch, 700))
rb = fld_around('robe', [Lc(0, -0.05, 0), Lc(0.5, 0.65, 0)], 0.3, 0.008)   # the robe's top half knotted round his waist, one end up over his left shoulder
rb.add(CH([Lc(-0.3, 0.0, 0.18), Lc(0.0, 0.05, 0.3), Lc(0.3, 0.0, 0.2)], [0.08, 0.09, 0.08], 0.03), 0.03)
rb.add(CH([Lc(0.22, 0.05, 0.25), Lc(0.3, 0.35, 0.24), Lc(0.38, 0.62, 0.12), Lc(0.3, 0.7, -0.15), Lc(0.15, 0.4, -0.3)], [0.08, 0.1, 0.1, 0.09, 0.08], 0.03), 0.03)
put('chest', 'robe', surface(rb, 220))
# the frame: two posts up his back past his head, three crossbars, braced to his shoulders
def bar(a, b, r, keep):   # each bar its own piece: one decimated field would web the frame's openings shut
    f = fld_around('timber', [a, b], r + 0.05, 0.006); f.add(C(a, b, r, r), 0.0); f.add(S(a, r * 1.15), 0.0); f.add(S(b, r * 1.15), 0.0)
    put('chest', 'timber', surface(f, keep))
for s in (-1, 1):
    bar(Lc(s * 0.55, 0.1, -0.42), Lc(s * 0.55, 1.7, -0.42), 0.06, 120)
    bar(Lc(s * 0.45, 0.4, -0.38), Lc(s * 0.3, 0.6, -0.22), 0.03, 40)   # the brace to his shoulders
for y, w in ((1.7, 0.72), (1.02, 0.6), (0.42, 0.6)):
    bar(Lc(-w, y, -0.42), Lc(w, y, -0.42), 0.055, 110)
bl = fld_around('bell', [Lc(0, 1.2, -0.45), Lc(0.5, 0.6, -0.45), Lc(-0.5, 0.6, -0.45)], 0.35, 0.007)
def bell(f, top, r, h):
    """A bronze bell hung mouth down from `top` (a point), mouth radius r, height h, in the chest's frame."""
    dn = D(0, -1, 0)
    f.add(C(top + dn * 0.02, top + dn * h * 0.8, r * 0.55, r * 0.9), 0.04 * r)
    f.add(RING(top + dn * h * 0.85, dn, r * 0.88, r * 0.14), 0.05 * r)          # the flared lip
    f.add(S(top - dn * 0.02, r * 0.22), 0.03)                                  # the crown loop
    f.sub(C(top + dn * h * 0.4, top + dn * h * 1.05, r * 0.4, r * 0.78), 0.0)  # its open mouth
bell(bl, Lc(0, 1.6, -0.45), 0.34, 0.52)                                   # the great bell
for s in (-1, 1):
    bell(bl, Lc(s * 0.32, 0.97, -0.45), 0.17 if s > 0 else 0.2, 0.3)
    bell(bl, Lc(s * 0.33, 0.38, -0.5), 0.13 if s > 0 else 0.11, 0.22)
put('chest', 'bell', surface(bl, 1100))
rp = fld_around('rope', [Lc(0, 1.6, -0.45), Lc(0, 0.3, -0.4)], 0.2, 0.006)
for x, y0, y1, z in ((0, 1.66, 1.6, -0.45), (0.32, 1.02, 0.97, -0.45), (-0.32, 1.02, 0.97, -0.45), (0.33, 0.42, 0.38, -0.5), (-0.33, 0.42, 0.38, -0.5)):
    rp.add(C(Lc(x, y0, z), Lc(x, y1, z), 0.03, 0.03), 0.0)
for s in (-1, 1):   # the straps over his shoulders that carry the frame
    rp.add(CH([Lc(s * 0.2, 0.3, -0.36), Lc(s * 0.22, 0.65, -0.12), Lc(s * 0.2, 0.62, 0.18), Lc(s * 0.12, 0.25, 0.3)], [0.03, 0.03, 0.03, 0.03], 0.0), 0.01)
put('chest', 'rope', surface(rp, 200, 2, 1))

# ---- the robe: a heavy rust skirt to the floor, a gold rope belt (spin bone) -----------------------------------------
sk = fld('robe', (-0.6, 0.0, -0.55), (0.6, 1.1, 0.55), 0.008)
sk.add(C((0, 1.02, 0.02), (0, 0.08, 0.0), 0.32, 0.5), 0.05)
sk.add(CYL((0, 0.04, 0), (0, 0.15, 0), 0.5), 0.05)
sk.sub(C((0, 0.92, 0), (0, 0.0, 0.0), 0.24, 0.42), 0.0)
put('spin', 'robe', surface(sk, 380))
rb2 = fld('rope', (-0.45, 0.8, -0.45), (0.45, 1.15, 0.45), 0.006)
rb2.add(RING((0, 0.98, 0.02), (0, 1, 0), 0.34, 0.035), 0.0)
rb2.add(CH([(0.15, 0.97, 0.33), (0.18, 0.7, 0.4), (0.17, 0.5, 0.43)], [0.03, 0.03, 0.025], 0.0), 0.0)
rb2.add(S((0.15, 0.48, 0.43), 0.05), 0.0)   # a tassel's knot
put('spin', 'rope', surface(rb2, 160, 2, 1))

# ---- the head: small and bald, sunk low, pale eyes, a gold brow band ---------------------------------------------------
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb; sd = np.array((1.0, 0, 0))
u = 0.14; hc = hb + up * 0.16 + fw * 0.08
f = fld_around('skin', [hc], 0.3, 0.005)
f.add(E(hc, (0.92 * u, 0.95 * u, 0.95 * u)))
f.add(E(hc - up * 0.5 * u + fw * 0.2 * u, (0.85 * u, 0.6 * u, 0.75 * u)), 0.3 * u)   # a heavy jaw
f.add(CH([hc + fw * 0.85 * u, hc + fw * 1.05 * u - up * 0.3 * u], [0.15 * u, 0.17 * u], 0.0), 0.05 * u)
for s in (-1, 1): f.sub(S(hc + sd * s * 0.36 * u + up * 0.08 * u + fw * 0.86 * u, 0.17 * u), 0.06 * u)
put('head', 'skin', surface(f, 220))
ey = fld_around('eye', [hc + fw * u], 0.2, 0.004)
for s in (-1, 1): ey.add(E(hc + sd * s * 0.36 * u + up * 0.08 * u + fw * 0.8 * u, (0.15 * u, 0.1 * u, 0.08 * u)), 0.0)
put('head', 'eye', surface(ey, 40, 2, 1))
dk = fld_around('dark', [hc + fw * u], 0.2, 0.004)
for s in (-1, 1): dk.add(CH([hc + sd * s * 0.62 * u + up * 0.38 * u + fw * 0.7 * u, hc + sd * s * 0.12 * u + up * 0.22 * u + fw * 0.95 * u], [0.06 * u, 0.07 * u], 0.0), 0.0)   # a scowl
dk.add(CH([hc + fw * 0.9 * u - up * 0.62 * u - sd * 0.25 * u, hc + fw * 0.95 * u - up * 0.66 * u + sd * 0.25 * u], [0.04 * u, 0.04 * u], 0.0), 0.0)
put('head', 'dark', surface(dk, 50, 2, 1))
gd = fld_around('gold', [hc], 0.3, 0.005); gd.add(RING(hc + up * 0.38 * u, up, 0.92 * u, 0.12 * u), 0.0); put('head', 'gold', surface(gd, 90, 2, 1))
nk = Fg.J('neck'); n = fld_around('skin', [nk, hb], 0.2); n.add(C(nk + (0, -0.05, 0), hb + up * 0.1, 0.14, 0.12)); put('neck', 'skin', surface(n, 60))

# ---- the arms: huge bare arms, big fists, gold bands at the wrists -------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fld_around('skin', [sh, el], 0.22); a.add(C(sh, el, 0.15, 0.11), 0.04); a.add(E(lerp(sh, el, 0.35), (0.14, 0.17, 0.14)), 0.06)
    put('arm' + k, 'skin', surface(a, 160))
    b = fld_around('skin', [el, wr], 0.2); b.add(C(el, wr, 0.11, 0.09), 0.03); b.add(E(wr + (wr - el) * 0.25, (0.1, 0.12, 0.11)), 0.03)
    put('elbow' + k, 'skin', surface(b, 170))
    g = fld_around('gold', [lerp(el, wr, 0.8)], 0.2, 0.005); g.add(RING(lerp(el, wr, 0.8), wr - el, 0.1, 0.03), 0.0)
    put('elbow' + k, 'gold', surface(g, 70, 2, 1))

# ---- feet under the hem --------------------------------------------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    an = Fg.J('knee' + k) + (0, -0.38, 0)
    ft = fld_around('dark', [an], 0.25, 0.006); ft.add(E(an + (s * 0.06, -0.02, 0.14), (0.1, 0.06, 0.16)), 0.0)
    ft.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'dark', surface(ft, 60))

# ---- the mallet (weapon bone): a long timber haft, a bronze head across its end -------------------------------------------
A, Bp = Fg.at('weapon', (0, 0, -0.3)), Fg.at('weapon', (0, 0, 1.25))
w = fld_around('timber', [A, Bp], 0.1, 0.006); w.add(C(A, Bp, 0.045, 0.04), 0.0); put('weapon', 'timber', surface(w, 100))
hd = fld_around('bell', [Bp], 0.4, 0.006)
ax = Fg.at('weapon', (1, 0, 1.25)) - Bp
hd.add(CYL(Bp - ax * 0.24, Bp + ax * 0.24, 0.15), 0.04)   # the head, a bronze drum across the haft
for t in (-0.24, 0.24): hd.add(RING(Bp + ax * t, ax, 0.15, 0.03), 0.0)
hd.add(S(A, 0.07), 0.02)                                   # a bronze pommel
put('weapon', 'bell', surface(hd, 200))

names = Fg.bake(9000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/hf_carillon-stance.png')
