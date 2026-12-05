# The Hireling, Aurel's crowd foe (js/data/aurel-kinds.js HIRELING; pass 433): a pirate in Hollis the Gilded Governor's
# pay, met in crowds on the golden port's quays. Lean and wiry, a head under the specials: sun-dark skin, a loose white
# head wrap banded indigo with its tail hanging down his back, a short open vest (deep blue; madder red in the 'red'
# look) over a bare chest and a gold chain, a wide gold-yellow sash, baggy pale trousers gathered at the shin over soft
# boots, gold hoops in his ears, and a curved cutlass in his right fist, held up and ready. Built with
# tools/blender/hookrock_kit.py in his stance (MODEL_DEFS.auHireling's posture); the game draws him 1.35x.
# Against Corvel's Dock Thug (stocky, striped jersey, knit cap, club): narrow shoulders, bare chest, a tall wrap with
# a tail, ballooning trousers and a long bright blade.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- au_hireling --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, sdf_sculpt
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
from sdf_sculpt import ellipsoid, frame
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.36, 0.17, 0.08), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'teeth': (0.95, 0.92, 0.8),
       'wrap': (0.9, 0.88, 0.82), 'indigo': (0.04, 0.06, 0.32), 'vest': (0.03, 0.09, 0.42), 'gold': (0.95, 0.66, 0.12),
       'sash': (0.92, 0.7, 0.08), 'trousers': (0.82, 0.76, 0.62), 'boots': (0.13, 0.055, 0.03), 'leather': (0.22, 0.11, 0.05),
       'steel': (0.78, 0.82, 0.86)}
SX, ARM = 0.3, 1.0
POST = {'chest': (0.26, 0.12, 0), 'neck': (0.04, 0, 0), 'head': (-0.26, -0.12, 0), 'armL': (-0.45, 0, 0.55), 'armR': (-0.75, 0, 0.32),
        'elbowL': (-0.7, 0, 0), 'elbowR': (-0.95, 0, 0), 'legL': (-0.5, 0, 0.2), 'legR': (0.12, 0, -0.22), 'kneeL': (0.6, 0, 0), 'kneeR': (0.35, 0, 0)}
Fg = Figure('auhire:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0065): return fld_around(name, pts, pad, vox)
def half(c, n):   # keep the side of the plane through game point c that game direction n points away from
    N, Cc = G(*n), G(*c)
    return Prim(lambda x, y, z: (x - Cc[0]) * N[0] + (y - Cc[1]) * N[1] + (z - Cc[2]) * N[2], np.array((-9, -9, -9)), np.array((9, 9, 9)))

# ---- the head: lean and long-jawed, a drooping moustache, glaring under the wrap; gold hoops ---------------------------
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
side = np.cross(up, fw); side /= np.linalg.norm(side)
u = 0.17; hc = hb + up * 0.13 + fw * 0.02
f = fb('skin', [hc], 0.22); ey = fb('eye', [hc], 0.22, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth')
f.add(E(hc, (0.86 * u, 1.0 * u, 0.92 * u))); f.add(E(hc + fw * 0.3 * u - up * 0.55 * u, (0.62 * u, 0.5 * u, 0.6 * u)), 0.3 * u)   # a long narrow jaw
for s in (-1, 1): f.add(E(hc + side * s * 0.86 * u, (0.12 * u, 0.2 * u, 0.14 * u)), 0.05 * u)                                  # ears
f.add(CH([hc + fw * 0.78 * u + up * 0.15 * u, hc + fw * 1.02 * u - up * 0.15 * u], [0.1 * u, 0.15 * u], 0.0), 0.06 * u)    # a hooked nose
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.4, size=1.6, brow=0.8, browk=1.7, teeth=tt, grin=1.3)
m0 = hc + fw * 0.86 * u - up * 0.3 * u                                                                       # a drooping moustache
for s in (-1, 1): dk.add(CH([m0, m0 + side * s * 0.3 * u - up * 0.08 * u + fw * -0.05 * u, m0 + side * s * 0.42 * u - up * 0.4 * u - fw * 0.1 * u], [0.07 * u, 0.06 * u, 0.035 * u], 0.02 * u), 0.02 * u)
dk.add(E(hc + fw * 0.72 * u - up * 0.95 * u, (0.16 * u, 0.22 * u, 0.14 * u)), 0.03 * u)                         # a pointed beard tuft
put('head', 'skin', surface(f, 220)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 150, 2, 1)); put('head', 'teeth', surface(tt, 36, 2, 1))
# the wrap: a loose white dome to the brow, knotted at the back, its tail hanging to the shoulder blades
wr0 = fb('wrap', [hc + up * 0.5 * u, hc - fw * 1.6 * u - up * 3.2 * u], 0.26, 0.0055)
wr0.add(E(hc + up * 0.35 * u - fw * 0.12 * u, (1.08 * u, 0.95 * u, 1.12 * u)), 0.0)
wr0.add(E(hc + up * 0.88 * u - fw * 0.1 * u, (0.92 * u, 0.6 * u, 0.98 * u)), 0.15 * u)                      # loose folds on top
wr0.clip(half(hc + up * 0.28 * u, -(up * 0.8 - fw * 0.6)), 0.0)                                           # its edge: the brow in front, the nape behind
kn = hc - fw * 1.05 * u + up * 0.05 * u
wr0.add(S(kn, 0.28 * u), 0.08 * u)                                                                        # the knot
for i in range(8):                                                                                        # a flat cloth tail down his back
    t0 = i / 7; p = kn - fw * (0.25 + 0.3 * t0) * u - up * (0.3 + 2.6 * t0) * u + side * 0.2 * t0 * u
    wr0.add(E(p, (0.5 * u * (1 - 0.25 * t0), 0.32 * u, 0.13 * u)), 0.06 * u)                                             # the tail down his back
put('head', 'wrap', surface(wr0, 230))
ib = fb('indigo', [hc], 0.26, 0.005)                                                                       # the indigo band round the wrap's edge
ib.add(RING(hc + up * 0.2 * u - fw * 0.1 * u, up * 0.8 - fw * 0.6, 1.0 * u, 0.2 * u), 0.0)
ib.add(RING(hc + up * 0.62 * u - fw * 0.1 * u, up * 0.95 - fw * 0.3, 0.9 * u, 0.1 * u), 0.0)
put('head', 'indigo', surface(ib, 120))
gd = fb('gold', [hc], 0.24, 0.004)                                                                         # the hoops
for s in (-1, 1): gd.add(RING(hc + side * s * 0.92 * u - up * 0.48 * u, side, 0.24 * u, 0.06 * u), 0.0)
put('head', 'gold', surface(gd, 80, 2, 1))
nk, ch0 = Fg.J('neck'), Fg.J('chest')
n = fb('skin', [nk, hb], 0.14); n.add(C(nk, hb + up * 0.03, 0.075, 0.068)); put('neck', 'skin', surface(n, 60))

# ---- the body: a lean bare chest, the short open vest, the gold chain -----------------------------------------------
cup = Fg.at('chest', (0, 1, 0)) - ch0; cfw = Fg.at('chest', (0, 0, 1)) - ch0; cside = np.cross(cup, cfw)
c1, c2 = Fg.at('chest', (0, 0.2, 0.02)), Fg.at('chest', (0, 0.44, 0.0))
t = fb('skin', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.24)
t.add(E(c2, (0.25, 0.15, 0.16)), 0.0); t.add(E(c1, (0.18, 0.2, 0.14)), 0.1)                                  # a wide ribcage, a narrow waist
for s in (-1, 1): t.add(E(c2 + cside * s * 0.1 + cfw * 0.11 - cup * 0.04, (0.1, 0.07, 0.05)), 0.04)           # flat pecs
for k in ('L', 'R'): t.add(S(Fg.J('arm' + k), 0.09), 0.07)
t.add(C(Fg.at('chest', (0, 0.5, 0)), nk, 0.1, 0.075), 0.04)
put('chest', 'skin', surface(t, 300))
v = t.copy('vest'); v.a = v.a - np.float32(0.03)                                                            # the vest: a shell over the chest...
v.clip(half(Fg.at('chest', (0, 0.12, 0)), -cup), 0.0)                                                      # ...short, ending at the ribs
def vcut(cc, sd, fwd, uu):
    def f(x, y, z):
        dx, dy, dz = x - cc[0], y - cc[1], z - cc[2]
        h = dx * uu[0] + dy * uu[1] + dz * uu[2]
        return np.maximum(np.abs(dx * sd[0] + dy * sd[1] + dz * sd[2]) - (0.045 + 0.22 * np.clip(h + 0.05, 0, 1)), -(dx * fwd[0] + dy * fwd[1] + dz * fwd[2]))
    return Prim(f, np.array((-9, -9, -9)), np.array((9, 9, 9)))
v.sub(vcut(G(*Fg.at('chest', (0, 0.25, 0.0))), G(*cside), G(*cfw), G(*cup)), 0.01)   # open down the front, a V to the collar
for k in ('L', 'R'): v.sub(S(Fg.J('arm' + k) - cup * 0.05, 0.1), 0.02)                                       # armholes
put('chest', 'vest', surface(v, 300))
gc = fb('gold', [c2], 0.3, 0.0045)                                                                          # the gold chain hanging on the bare chest
gn = cup * 0.85 + cfw * 0.55
gc.add(RING(Fg.at('chest', (0, 0.5, 0.06)), gn, 0.13, 0.016), 0.0)
gc.add(S(Fg.at('chest', (0, 0.36, 0.17)), 0.03), 0.01)                                                      # a coin pendant
put('chest', 'gold', surface(gc, 90, 2, 1))

# ---- the hips: baggy trousers' seat under the wide gold sash, its tails at his left hip --------------------------------
sp = fb('trousers', [Fg.J('spin'), Fg.J('legL'), Fg.J('legR')], 0.24)
sp.add(E(Fg.J('spin') + (0, 0.0, 0.01), (0.25, 0.17, 0.19)), 0.0)
put('spin', 'trousers', surface(sp, 120))
sa = fb('sash', [Fg.J('spin') + (0, 0.1, 0)], 0.36, 0.006)
s0 = Fg.J('spin') + (0, 0.1, 0.01)
sa.add(E(s0, (0.285, 0.45, 0.235)), 0.0)                                                                  # a wide band, over the trousers' top...
sa.clip(Prim(lambda x, y, z, c=s0[1]: np.abs(z - c) - 0.085, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)   # ...waist to ribs' foot (game y is Blender z)
sa.add(E(s0 + (0.17, 0.0, 0.1), (0.07, 0.07, 0.06)), 0.03)                                                 # the knot
sa.add(CH([s0 + (0.2, -0.02, 0.1), s0 + (0.25, -0.18, 0.1), s0 + (0.28, -0.36, 0.06)], [0.06, 0.055, 0.04], 0.02), 0.02)
sa.add(CH([s0 + (0.15, -0.02, 0.12), s0 + (0.16, -0.2, 0.14), s0 + (0.16, -0.3, 0.12)], [0.05, 0.045, 0.035], 0.02), 0.02)
put('spin', 'sash', surface(sa, 130))

# ---- the arms: lean bare arms, leather bracers -------------------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    a = fb('skin', [sh, el], 0.15); a.add(C(sh, el, 0.08, 0.06), 0.02); a.add(E(lerp(sh, el, 0.4), (0.075, 0.1, 0.075)), 0.03)
    put('arm' + k, 'skin', surface(a, 90))
    fa = fb('skin', [el, wr], 0.16); fa.add(C(el, wr, 0.06, 0.05), 0.02)
    fa.add(E(wr + d * 0.06, (0.075, 0.08, 0.08)), 0.03)                                                     # the fist
    put('elbow' + k, 'skin', surface(fa, 110))
    cf = fb('gold', [wr], 0.12, 0.0045); cf.add(CYL(wr - d * 0.06, wr + d * 0.01, 0.062), 0.006)          # a gold cuff at the wrist
    put('elbow' + k, 'gold', surface(cf, 40, 2, 1))

# ---- the legs: ballooning pale trousers gathered at the shin, soft boots ---------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('trousers', [hp, kn], 0.2); a.add(C(hp + (0, 0.04, 0), kn, 0.16, 0.15), 0.03)
    a.add(E(lerp(hp, kn, 0.55) + (s * 0.03, 0, 0), (0.17, 0.2, 0.17)), 0.06); put('leg' + k, 'trousers', surface(a, 90))
    g = lerp(kn, an, 0.55)
    c = fb('trousers', [kn, an], 0.22); c.add(E(lerp(kn, an, 0.22), (0.17, 0.17, 0.17)), 0.0)               # the balloon over the knee...
    c.add(C(kn, g, 0.15, 0.075), 0.06)                                                                     # ...gathered at the shin
    put('knee' + k, 'trousers', surface(c, 110))
    bt = fb('boots', [g, an + (0, 0, 0.25)], 0.14)
    bt.add(C(g + (0, 0.03, 0), an + (0, 0.04, 0), 0.075, 0.075), 0.02); bt.add(E(an + (0, -0.02, 0.08), (0.085, 0.065, 0.17)), 0.03)
    bt.add(RING(g, kn - an, 0.075, 0.025), 0.01)                                                           # the boot's soft top
    bt.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'boots', surface(bt, 90))

# ---- the cutlass (weapon bone): a curved bright blade, a gold guard and pommel, a leather grip ------------------------
el, wr = Fg.J('elbowR'), Fg.wrist('R'); d = (wr - el) / np.linalg.norm(wr - el)
fwd = np.cross(d, (1, 0, 0)); fwd = fwd if fwd[1] > 0 else -fwd; fwd /= np.linalg.norm(fwd)
e = d - fwd * np.dot(d, fwd); e /= np.linalg.norm(e)                                                        # the edge faces on along the forearm
fl = np.cross(fwd, e)
g0 = wr + d * 0.06 - fwd * 0.1; g1 = wr + d * 0.06 + fwd * 0.08
gp = fb('leather', [g0, g1], 0.1, 0.004); gp.add(C(g0, g1, 0.026, 0.026), 0.0)
put('weapon', 'leather', surface(gp, 40, 2, 1))
L, bend = 0.78, 0.16
ts = np.linspace(0, 1, 32)
pts = [g1 + fwd * (0.03 + L * t) - e * bend * t * t for t in ts]
st = fb('steel', [pts[0], pts[-1], pts[16]], 0.12, 0.004)
for i, t in enumerate(ts):
    tan = (pts[min(i + 1, 31)] - pts[max(i - 1, 0)]); tan /= np.linalg.norm(tan)
    w = 0.03 + 0.03 * t if t < 0.85 else 0.054 * (1 - t) / 0.15 + 0.012                                  # widening to the tip, then a point
    R = frame(G(*tan), G(*e))
    st.add(ellipsoid(G(*(pts[i] + e * w * 0.35)), (w, 0.011, L / 31 * 1.2), R), 0.012)
put('weapon', 'steel', surface(st, 160, 2, 1))
gl = fb('gold', [g0, g1], 0.14, 0.004)
gl.add(ellipsoid(G(*(g1 + fwd * 0.015)), (0.085, 0.022, 0.018), frame(G(*fwd), G(*e))), 0.0)               # the guard across the blade
gl.add(CH([g1 + fwd * 0.015 + e * 0.07, wr + d * 0.16 + fwd * 0.0, g0 + e * 0.07], [0.014, 0.014, 0.014], 0.0), 0.0)  # a knuckle bow
gl.add(S(g0 - fwd * 0.02, 0.035), 0.01)                                                                    # the pommel
put('weapon', 'gold', surface(gl, 90, 2, 1))

names = Fg.bake(2900)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/au_hireling-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
