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
       'timber': (0.36, 0.22, 0.12), 'bell': (0.8, 0.58, 0.25), 'rope': (0.95, 0.75, 0.38), 'iron': (0.08, 0.08, 0.1),
       **{'bell' + k: (0.8, 0.58, 0.25) for k in 'ABCDE'}}   # pass 402: each back bell its own piece, hidden in the game once cut off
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
ch.sub(CH([Lc(0, 0.6, 0.27), Lc(0, 0.3, 0.33), Lc(0, 0.05, 0.31)], [0.018, 0.022, 0.018], 0.0), 0.03)   # (pass 405, "the torso a block-out") the sternum's groove
for s_ in (-1, 1):
    ch.sub(CH([Lc(s_ * 0.05, 0.28, 0.33), Lc(s_ * 0.26, 0.31, 0.27)], [0.012, 0.012], 0.0), 0.02)   # under the pecs
    ch.add(CH([Lc(s_ * 0.06, 0.67, 0.2), Lc(s_ * 0.3, 0.7, 0.14)], [0.025, 0.02], 0.0), 0.04)   # the collarbones
    ch.add(E(Lc(s_ * 0.31, 0.25, 0.14), (0.07, 0.17, 0.08)), 0.06)   # the obliques over the hips
put('chest', 'skin', surface(ch, 1300, 6, 3))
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
for y, w in ((1.7, 0.72), (1.02, 0.92), (0.42, 0.6)):
    bar(Lc(-w, y, -0.42), Lc(w, y, -0.42), 0.055, 110)
def bell(f, top, r, h):
    """A bronze bell hung mouth down from `top` (a point), mouth radius r, height h, in the chest's frame."""
    dn = D(0, -1, 0)
    f.add(C(top + dn * 0.02, top + dn * h * 0.8, r * 0.55, r * 0.9), 0.04 * r)
    f.add(RING(top + dn * h * 0.85, dn, r * 0.88, r * 0.14), 0.05 * r)          # the flared lip
    f.add(S(top - dn * 0.02, r * 0.22), 0.03)                                  # the crown loop
    f.sub(C(top + dn * h * 0.4, top + dn * h * 1.05, r * 0.4, r * 0.78), 0.0)  # its open mouth
# (pass 402) each bell its own slot, named as js/data/hushfall-kinds.js `backBells` names them: A the great one, B and D on
# his +x side (mid, low), C and E on his -x side
# (pass 402, the judges: "only three show") the four small ones hang along the middle bar, two over his shoulders and two
# out past them, so all five show from the front over and beside him
for slot, top, r, h, keep in (('bellA', Lc(0, 1.6, -0.45), 0.34, 0.52, 640), ('bellB', Lc(0.36, 0.97, -0.45), 0.17, 0.3, 380), ('bellC', Lc(-0.36, 0.97, -0.45), 0.2, 0.3, 400),
                              ('bellD', Lc(0.8, 0.97, -0.45), 0.14, 0.24, 320), ('bellE', Lc(-0.8, 0.97, -0.45), 0.12, 0.22, 300)):
    bl = fld_around(slot, [top, top + D(0, -h, 0)], r + 0.12, 0.007)
    bell(bl, top, r, h)
    put('chest', slot, surface(bl, keep))
rp = fld_around('rope', [Lc(0, 1.6, -0.45), Lc(0, 0.3, -0.4), Lc(0.85, 1.0, -0.45), Lc(-0.85, 1.0, -0.45)], 0.2, 0.006)
for x, y0, y1, z in ((0, 1.66, 1.6, -0.45), (0.36, 1.02, 0.97, -0.45), (-0.36, 1.02, 0.97, -0.45), (0.8, 1.02, 0.97, -0.45), (-0.8, 1.02, 0.97, -0.45)):
    rp.add(C(Lc(x, y0, z), Lc(x, y1, z), 0.03, 0.03), 0.0)
for s in (-1, 1):   # the straps over his shoulders that carry the frame
    rp.add(CH([Lc(s * 0.2, 0.3, -0.36), Lc(s * 0.22, 0.65, -0.12), Lc(s * 0.2, 0.62, 0.18), Lc(s * 0.12, 0.25, 0.3)], [0.03, 0.03, 0.03, 0.03], 0.0), 0.01)
put('chest', 'rope', surface(rp, 200, 2, 1))

# ---- the robe: a heavy rust skirt to the floor, a gold rope belt (spin bone) -----------------------------------------
# (pass 405, the judges' "the robe a block-out" and "no feet show"): the skirt ends at mid-shin over bare legs, a wrap of
# heavy cloth: deep folds that stand out and sink in (so the toon light bands them), a hem scalloped where the folds
# fall, the wrap's front edge crossing from his right hip to his left shin with a gold border
HEM = 0.3
sk = fld('robe', (-0.72, HEM - 0.1, -0.68), (0.72, 1.1, 0.68), 0.007)
sk.add(C((0, 1.02, 0.02), (0, HEM + 0.02, 0.0), 0.32, 0.5), 0.05)
sk.sub(C((0, 0.92, 0), (0, HEM - 0.2, 0.0), 0.24, 0.46), 0.0)
for k in range(12):   # folds: a ridge, then a groove, round the skirt, deepest at the hem
    a = k / 12 * 2 * math.pi + 0.13
    ca, sa = math.cos(a), math.sin(a)
    if k % 2 == 0: sk.add(CH([(sa * 0.33, 0.95, ca * 0.33), (sa * 0.51, HEM + 0.05, ca * 0.51)], [0.02, 0.06], 0.0), 0.04)
    else: sk.sub(CH([(sa * 0.36, 0.9, ca * 0.36), (sa * 0.56, HEM - 0.02, ca * 0.56)], [0.02, 0.065], 0.0), 0.025)
put('spin', 'robe', surface(sk, 1100, 4, 2))
wp = fld('robe', (-0.7, HEM - 0.1, -0.1), (0.7, 1.05, 0.7), 0.006)   # the wrap's front edge: a heavy overlapping panel, right hip to left shin
for t in (-0.06, 0.0, 0.06):
    wp.add(CH([(-0.26 + t, 0.96, 0.36), (-0.06 + t, 0.66, 0.47), (0.16 + t, HEM + 0.06, 0.56)], [0.035, 0.04, 0.045], 0.0), 0.03)
put('spin', 'robe', surface(wp, 260, 3, 1))
hm = fld('gold', (-0.72, HEM - 0.12, -0.72), (0.72, 1.05, 0.72), 0.006)
hm.add(RING((0, HEM + 0.08, 0), (0, 1, 0), 0.52, 0.026), 0.0)   # a gold band round the hem
put('spin', 'gold', surface(hm, 220, 2, 1))
rb2 = fld('rope', (-0.45, 0.8, -0.45), (0.45, 1.15, 0.45), 0.006)
rb2.add(RING((0, 0.98, 0.02), (0, 1, 0), 0.34, 0.035), 0.0)
rb2.add(CH([(0.15, 0.97, 0.33), (0.18, 0.7, 0.4), (0.17, 0.5, 0.45)], [0.03, 0.03, 0.025], 0.0), 0.0)
rb2.add(S((0.17, 0.48, 0.45), 0.05), 0.0)   # a tassel's knot
put('spin', 'rope', surface(rb2, 160, 2, 1))

# ---- the head: small and bald, sunk low, pale eyes, a gold brow band ---------------------------------------------------
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb; sd = np.array((1.0, 0, 0))
u = 0.21; hc = hb + up * 0.27 + fw * 0.08   # (pass 402) a bigger head, up out of the shoulders
f = fld_around('skin', [hc], 0.3, 0.005)
f.add(E(hc, (0.92 * u, 0.95 * u, 0.95 * u)))
f.add(E(hc - up * 0.5 * u + fw * 0.2 * u, (0.85 * u, 0.6 * u, 0.75 * u)), 0.3 * u)   # a heavy jaw
f.add(CH([hc + fw * 0.85 * u, hc + fw * 1.05 * u - up * 0.3 * u], [0.15 * u, 0.17 * u], 0.0), 0.05 * u)
for s in (-1, 1): f.sub(S(hc + sd * s * 0.36 * u + up * 0.08 * u + fw * 0.86 * u, 0.17 * u), 0.06 * u)
put('head', 'skin', surface(f, 220))
ey = fld_around('eye', [hc + fw * u], 0.2, 0.004)
for s in (-1, 1): ey.add(E(hc + sd * s * 0.36 * u + up * 0.08 * u + fw * 0.8 * u, (0.15 * u, 0.1 * u, 0.08 * u)), 0.0)
put('head', 'eye', surface(ey, 40, 2, 1))
dk = fld_around('dark', [hc + fw * u, hc - up * 1.8 * u, hc + up * 1.3 * u], 0.25, 0.004)
for s in (-1, 1): dk.add(CH([hc + sd * s * 0.62 * u + up * 0.38 * u + fw * 0.7 * u, hc + sd * s * 0.12 * u + up * 0.22 * u + fw * 0.95 * u], [0.06 * u, 0.07 * u], 0.0), 0.0)   # a scowl
dk.add(CH([hc + fw * 0.9 * u - up * 0.62 * u - sd * 0.25 * u, hc + fw * 0.95 * u - up * 0.66 * u + sd * 0.25 * u], [0.04 * u, 0.04 * u], 0.0), 0.0)
dk.add(CH([hc + fw * 0.6 * u - up * 0.75 * u, hc + fw * 0.9 * u - up * 1.2 * u, hc + fw * 0.7 * u - up * 1.6 * u], [0.45 * u, 0.32 * u, 0.12 * u], 0.0), 0.08 * u)   # a short black forked beard
dk.add(S(hc + up * 0.95 * u - fw * 0.15 * u, 0.32 * u), 0.05 * u)   # a topknot
put('head', 'dark', surface(dk, 160, 2, 1))
gd = fld_around('gold', [hc], 0.3, 0.005); gd.add(RING(hc + up * 0.38 * u, up, 0.92 * u, 0.12 * u), 0.0); put('head', 'gold', surface(gd, 90, 2, 1))
nk = Fg.J('neck'); n = fld_around('skin', [nk, hb], 0.2); n.add(C(nk + (0, -0.05, 0), hb + up * 0.1, 0.14, 0.12)); put('neck', 'skin', surface(n, 60))

# ---- the arms: huge bare arms, big fists, gold bands at the wrists -------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fld_around('skin', [sh, el], 0.22); a.add(C(sh, el, 0.15, 0.11), 0.04); a.add(E(lerp(sh, el, 0.35), (0.14, 0.17, 0.14)), 0.06)
    put('arm' + k, 'skin', surface(a, 220))
    tt = fld_around('dark', [sh, el], 0.22, 0.005)   # (pass 405) ink prayer bands round the upper arm, a monk's vows
    for t_ in (0.45, 0.58): tt.add(RING(lerp(sh, el, t_), el - sh, 0.15 - t_ * 0.03, 0.016), 0.0)
    put('arm' + k, 'dark', surface(tt, 120, 2, 1))
    b = fld_around('skin', [el, wr], 0.2); b.add(C(el, wr, 0.11, 0.09), 0.03); b.add(E(wr + (wr - el) * 0.25, (0.1, 0.12, 0.11)), 0.03)
    put('elbow' + k, 'skin', surface(b, 170))
    g = fld_around('gold', [lerp(el, wr, 0.8)], 0.2, 0.005); g.add(RING(lerp(el, wr, 0.8), wr - el, 0.1, 0.03), 0.0)
    put('elbow' + k, 'gold', surface(g, 70, 2, 1))

# ---- feet (pass 402, the judges' "no feet under the robes"): big bare verdigris feet out past the hem, dark toenails ----------
for s, k in ((1, 'L'), (-1, 'R')):
    an = Fg.J('knee' + k) + (0, -0.38, 0); kn = Fg.J('knee' + k)
    sh_ = fld_around('skin', [kn, an], 0.2, 0.007); sh_.add(C(kn + (0, 0.05, 0), an + (0, 0.1, 0.02), 0.12, 0.085), 0.0)   # (pass 405) the bare shin under the hem
    sh_.add(E(lerp(kn, an, 0.3) + (0, 0, -0.04), (0.11, 0.13, 0.12)), 0.05)   # the calf
    put('knee' + k, 'skin', surface(sh_, 140))
    ft = fld_around('skin', [an, an + (0, 0, 0.8)], 0.3, 0.006); ft.add(E(an + (s * 0.06, 0.03, 0.17), (0.15, 0.09, 0.23)), 0.0)
    ft.add(C(an + (s * 0.03, 0.0, 0.05), an + (0, 0.16, 0.02), 0.1, 0.085), 0.04)   # the ankle
    put('knee' + k, 'skin', surface(ft, 120))
    tn = fld_around('dark', [an + (0, 0, 0.38)], 0.25, 0.005)
    for t in (-1, 0, 1): tn.add(E(an + (s * 0.06 + t * 0.07, 0.07, 0.38), (0.03, 0.014, 0.024)), 0.0)
    put('knee' + k, 'dark', surface(tn, 60, 2, 1))

# ---- the mallet (weapon bone; pass 402, the judges' "a plain block"): a bell-founder's striker. A tapered timber haft, a
# rope-bound grip, iron straps up its throat, and a cast bronze head across its end: a waisted drum flaring to two broad
# striking faces, a raised rib round its middle, iron caps on the faces and a socket collar where the haft goes in.
A, Bp = Fg.at('weapon', (0, 0, -0.3)), Fg.at('weapon', (0, 0, 1.25))
zax = Fg.at('weapon', (0, 0, 1)) - Fg.at('weapon', (0, 0, 0)); zax = zax / np.linalg.norm(zax)
w = fld_around('timber', [A, Bp], 0.1, 0.006); w.add(C(A, Bp - zax * 0.1, 0.04, 0.052), 0.0); put('weapon', 'timber', surface(w, 110))
rw = fld_around('rope', [A, A + zax * 0.5], 0.1, 0.005)   # the grip: rope wound in turns
for i in range(7): rw.add(RING(A + zax * (0.08 + i * 0.055), zax, 0.046, 0.013), 0.0)
put('weapon', 'rope', surface(rw, 150, 2, 1))
ax = Fg.at('weapon', (1, 0, 1.25)) - Bp; ax = ax / np.linalg.norm(ax)
hd = fld_around('bell', [Bp - ax * 0.3, Bp + ax * 0.3], 0.28, 0.006)
hd.add(CYL(Bp - ax * 0.25, Bp + ax * 0.25, 0.105), 0.0)       # the waist
for sgn in (-1, 1):
    hd.add(CYL(Bp + ax * sgn * 0.15, Bp + ax * sgn * 0.27, 0.16), 0.015)   # a flared striking end each side, sharp-shouldered
hd.add(RING(Bp, ax, 0.105, 0.028), 0.0)                       # the rib round its waist
put('weapon', 'iron', surface(hd, 260))   # (pass 402, the judges' "a plain yellow cylinder") the head dark iron, banded in bronze
ir = fld_around('bell', [Bp - ax * 0.34, Bp + ax * 0.34, Bp - zax * 0.35], 0.2, 0.005)
for sgn in (-1, 1):
    ir.add(CYL(Bp + ax * sgn * 0.265, Bp + ax * sgn * 0.32, 0.145), 0.008)   # the iron striking faces
    ir.add(RING(Bp + ax * sgn * 0.15, ax, 0.16, 0.02), 0.0)                  # an iron hoop where each end flares
ir.add(CYL(Bp - zax * 0.16, Bp - zax * 0.08, 0.072), 0.01)               # the socket collar under the head
for t in (0.25, 0.4):
    ir.add(RING(Bp - zax * t, zax, 0.052, 0.012), 0.0)                    # iron straps up the haft's throat
ir.add(S(A - zax * 0.02, 0.065), 0.02)                                    # an iron pommel
put('weapon', 'bell', surface(ir, 220))

names = Fg.bake(9000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/hf_carillon-stance.png')
