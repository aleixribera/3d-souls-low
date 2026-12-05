# The Deckhand, the Wreck Throne's crowd foe (docs/story/wreckthrone-progress.md; pass 436): one of Aldric's old crew,
# as old as he is and still boarding. Stooped, a long white beard and a red headscarf, a salt-faded blue coat with the
# star's gold in its stitches (the light that will not let him stay down), a notched cutlass in his right fist, a peg
# for his right leg. Built with tools/blender/hookrock_kit.py in his stance (MODEL_DEFS.wtDeckhand's posture).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- wt_deckhand --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.45, 0.3, 0.22), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'beard': (0.9, 0.88, 0.84), 'scarf': (0.6, 0.06, 0.04),
       'coat': (0.06, 0.12, 0.26), 'shirt': (0.7, 0.62, 0.45), 'star': (1.0, 0.75, 0.3), 'trousers': (0.28, 0.22, 0.13),
       'sash': (0.7, 0.33, 0.04), 'boots': (0.02, 0.012, 0.008), 'wood': (0.3, 0.17, 0.08), 'steel': (0.6, 0.62, 0.65)}
SX, ARM = 0.3, 1.0
POST = {'chest': (0.42, 0, 0), 'neck': (0.1, 0, 0), 'head': (-0.45, 0, 0), 'armL': (-0.5, 0, -0.3), 'armR': (-0.45, 0, 0.3),
        'elbowL': (-1.0, 0, 0), 'elbowR': (-0.9, 0, 0), 'legL': (-0.3, 0, 0.12), 'legR': (-0.05, 0, -0.12), 'kneeL': (0.4, 0, 0), 'kneeR': (0.25, 0, 0)}
Fg = Figure('wtdeck:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0065): return fld_around(name, pts, pad, vox)
def side_clip(f, c, n, keep_pos=True):
    f.clip(Prim(lambda x, y, z, n=G(*n), c=G(*c): (-1 if keep_pos else 1) * ((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)

# ---- the head: gaunt and old, a hook nose, a long white beard to the chest, a red scarf knotted over the skull ----
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
u = 0.16; hc = hb + up * 0.13 + fw * 0.02
f = fb('skin', [hc], 0.22); ey = fb('eye', [hc], 0.22, 0.004); dk = ey.copy('dark')
f.add(S(hc, 0.9 * u)); f.add(E(hc + fw * 0.2 * u - up * 0.45 * u, (0.7 * u, 0.5 * u, 0.6 * u)), 0.25 * u)   # a long narrow jaw
for s in (-1, 1): f.add(E(hc + np.array((s * 0.88 * u, 0, 0)), (0.14 * u, 0.25 * u, 0.14 * u)), 0.05 * u)      # big old ears
f.add(CH([hc + fw * 0.8 * u + up * 0.1 * u, hc + fw * 1.15 * u - up * 0.2 * u, hc + fw * 1.05 * u - up * 0.35 * u], [0.12 * u, 0.14 * u, 0.1 * u], 0.04), 0.05 * u)   # a hook nose
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.42, size=1.5, brow=0.8, browk=1.8, mouth=False)
put('head', 'skin', surface(f, 220)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 110, 2, 1))
bd = fb('beard', [hc - up * 1.6 * u + fw * 0.6 * u, hc], 0.3, 0.006)                         # the beard: from the cheeks down to his chest, forked
bd.add(E(hc + fw * 0.55 * u - up * 0.6 * u, (0.8 * u, 0.55 * u, 0.5 * u)), 0.2 * u)
for s in (-1, 1): bd.add(CH([hc + fw * 0.7 * u - up * 0.7 * u + np.array((s * 0.3 * u, 0, 0)), hc + fw * 0.9 * u - up * 1.6 * u + np.array((s * 0.35 * u, 0, 0)),
                              hc + fw * 0.8 * u - up * 2.4 * u + np.array((s * 0.25 * u, 0, 0))], [0.35 * u, 0.28 * u, 0.1 * u], 0.05), 0.15 * u)
bd.sub(E(hc + fw * 0.95 * u - up * 0.32 * u, (0.35 * u, 0.12 * u, 0.3 * u)), 0.05 * u)          # the mouth shows dark under the moustache
for s in (-1, 1): bd.add(CH([hc + fw * 0.95 * u - up * 0.2 * u, hc + fw * 1.0 * u - up * 0.3 * u + np.array((s * 0.6 * u, 0, 0)), hc + fw * 0.8 * u - up * 0.7 * u + np.array((s * 0.85 * u, 0, 0))], [0.12 * u, 0.12 * u, 0.06 * u], 0.03), 0.05 * u)   # a drooping moustache
put('head', 'beard', surface(bd, 260))
sc = fb('scarf', [hc + up * 0.6 * u], 0.3, 0.005)                                          # the red headscarf, knotted at the back, its tails hanging
sc.add(E(hc + up * 0.25 * u - fw * 0.05 * u, (0.98 * u, 0.88 * u, 0.98 * u)), 0.0); side_clip(sc, hc + up * 0.15 * u, up)
sc.add(S(hc - fw * 0.95 * u + up * 0.2 * u, 0.2 * u), 0.08 * u)
for s in (-1, 1): sc.add(CH([hc - fw * 1.0 * u + up * 0.15 * u, hc - fw * 1.25 * u - up * 0.4 * u + np.array((s * 0.25 * u, 0, 0)), hc - fw * 1.2 * u - up * 0.9 * u + np.array((s * 0.3 * u, 0, 0))], [0.1 * u, 0.09 * u, 0.06 * u], 0.03), 0.04 * u)
put('head', 'scarf', surface(sc, 150))
nk, ch0 = Fg.J('neck'), Fg.J('chest')
n = fb('skin', [nk, hb], 0.13); n.add(C(nk, hb + up * 0.03, 0.08, 0.07)); put('neck', 'skin', surface(n, 50))

# ---- the body: a hollow old chest in a long faded coat, open on a dirty shirt; the star's gold along its seams -----
c1, c2 = Fg.at('chest', (0, 0.2, 0.03)), Fg.at('chest', (0, 0.45, -0.01))
t = fb('coat', [ch0, Fg.J('armL'), Fg.J('armR'), nk, Fg.at('chest', (0, -0.35, 0))], 0.26)
t.add(E(c2, (0.29, 0.19, 0.18)), 0.0); t.add(E(c1, (0.24, 0.24, 0.17)), 0.12)
for k in 'LR': t.add(S(Fg.J('arm' + k), 0.105), 0.07)
cfw = Fg.at('chest', (0, 0, 1)) - ch0; cfw /= np.linalg.norm(cfw)
t.sub(E(Fg.at('chest', (0, 0.15, 0.2)), (0.1, 0.45, 0.12)), 0.05)                          # open down the front
put('chest', 'coat', surface(t, 400))
sh = fb('shirt', [c1, c2], 0.22); sh.add(E(lerp(c1, c2, 0.5) + cfw * 0.02, (0.2, 0.26, 0.16)), 0.05); put('chest', 'shirt', surface(sh, 120))
st = fb('star', [c1, c2, nk], 0.36, 0.005)                                                  # the star's gold in his stitches: a seam round the collar, a cross over the back
st.add(RING(Fg.at('chest', (0, 0.58, -0.01)), Fg.at('chest', (0, 1, 0)) - ch0, 0.13, 0.02), 0.0)
bk = Fg.at('chest', (0, 0.3, -0.2)); bn = Fg.at('chest', (0, 0, -1)) - ch0; bn /= np.linalg.norm(bn)
for a in (Fg.at('chest', (-0.13, 0.43, -0.19)), Fg.at('chest', (0.13, 0.43, -0.19))):
    b = 2 * bk - a; st.add(CH([a + bn * 0.02, bk + bn * 0.03, b + bn * 0.02], [0.02, 0.02, 0.02]), 0.0)
put('chest', 'star', surface(st, 90, 2, 1))
sp = fb('trousers', [Fg.J('spin'), Fg.J('legL'), Fg.J('legR')], 0.2)
sp.add(E(Fg.J('spin') + (0, 0.02, 0.02), (0.24, 0.14, 0.19)), 0.0); put('spin', 'trousers', surface(sp, 100))
sk = fb('coat', [Fg.J('spin'), Fg.J('kneeL'), Fg.J('kneeR')], 0.24)                         # the coat's skirts, hanging to the knee, open at the front
sk.add(C(Fg.J('spin') + (0, 0.12, -0.01), Fg.J('spin') + (0, -0.4, -0.06), 0.24, 0.29), 0.0)
sk.sub(C(Fg.J('spin') + (0, 0.14, 0.02), Fg.J('spin') + (0, -0.44, -0.03), 0.19, 0.23), 0.0)   # hollow: the legs walk inside it
sk.sub(BX(Fg.J('spin') + (0, -0.2, 0.25), (0.13, 0.4, 0.2)), 0.02)
put('spin', 'coat', surface(sk, 160))
sa = fb('sash', [Fg.J('spin')], 0.3, 0.006); s0 = Fg.J('spin') + (0, 0.06, 0.02)
sa.add(RING(s0, (0, 1, 0), 0.23, 0.055), 0.0); sa.add(CH([s0 + (-0.2, 0, 0.08), s0 + (-0.24, -0.2, 0.08)], [0.05, 0.035], 0.02), 0.02)
put('spin', 'sash', surface(sa, 90))

# ---- the arms: coat sleeves, bony bare wrists, knobbly fists ----
for s, k in ((1, 'L'), (-1, 'R')):
    shp, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    a = fb('coat', [shp, el], 0.15); a.add(C(shp, el, 0.09, 0.075), 0.02); put('arm' + k, 'coat', surface(a, 70))
    cu = fb('coat', [el, lerp(el, wr, 0.7)], 0.15); cu.add(C(el, lerp(el, wr, 0.6), 0.075, 0.08), 0.02)
    cu.add(RING(lerp(el, wr, 0.6), d, 0.08, 0.03), 0.01); put('elbow' + k, 'coat', surface(cu, 70))
    fa = fb('skin', [lerp(el, wr, 0.5), wr], 0.15); fa.add(C(lerp(el, wr, 0.5), wr, 0.05, 0.045), 0.01); fa.add(E(wr + d * 0.06, (0.075, 0.08, 0.08)), 0.03)
    put('elbow' + k, 'skin', surface(fa, 90))

# ---- the legs: one booted, the right a peg below the knee ----
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('trousers', [hp, kn], 0.14); a.add(C(hp + (0, 0.04, 0), kn, 0.13, 0.1), 0.03); put('leg' + k, 'trousers', surface(a, 70))
    c = fb('trousers', [kn, an], 0.14)
    if k == 'L':
        c.add(C(kn, lerp(kn, an, 0.55), 0.1, 0.09), 0.03); put('knee' + k, 'trousers', surface(c, 60))
        bt = fb('boots', [an, an + (0, 0, 0.25)], 0.14)
        bt.add(C(lerp(kn, an, 0.5), an + (0, 0.04, 0), 0.08, 0.075), 0.02); bt.add(E(an + (0, -0.02, 0.08), (0.09, 0.065, 0.16)), 0.03)
        bt.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
        put('knee' + k, 'boots', surface(bt, 80))
    else:
        c.add(C(kn, lerp(kn, an, 0.25), 0.1, 0.085), 0.03); c.add(RING(lerp(kn, an, 0.25), kn - an, 0.085, 0.03), 0.01)   # the trouser leg tied off over the stump
        put('knee' + k, 'trousers', surface(c, 60))
        pg = fb('wood', [lerp(kn, an, 0.2), an], 0.1, 0.005)                                # the peg: turned wood, an iron-shod foot
        pg.add(C(lerp(kn, an, 0.25), an + (0, -0.04, 0), 0.06, 0.035), 0.01); pg.add(RING(lerp(kn, an, 0.6), kn - an, 0.04, 0.012), 0.005)
        put('knee' + k, 'wood', surface(pg, 70))

# ---- the cutlass (weapon bone): a broad notched blade, a brass-less wooden grip with an iron guard ----
el, wr = Fg.J('elbowR'), Fg.wrist('R'); d = (wr - el) / np.linalg.norm(wr - el)
fwd = np.cross(d, (1, 0, 0)); fwd = fwd if fwd[2] > 0 else -fwd; fwd /= np.linalg.norm(fwd)
g0 = wr + d * 0.06 - fwd * 0.1; g1 = wr + d * 0.06 + fwd * 0.06; tip = g1 + fwd * 0.82 + d * 0.06
wd = fb('wood', [g0, g1], 0.1, 0.005); wd.add(C(g0, g1, 0.028, 0.028), 0.0); wd.add(S(g0, 0.038), 0.01); put('weapon', 'wood', surface(wd, 50, 2, 1))
bl = fb('steel', [g1, tip], 0.16, 0.0045)
side = np.cross(fwd, d); side /= np.linalg.norm(side)
bl.add(CYL(g1 - side * 0.09, g1 + side * 0.09, 0.022), 0.0)                                 # the guard
bw = fb('steel', [g1, tip], 0.16, 0.0045)                                                  # the blade: a curved tapering chain, pressed flat
bw.add(CH([g1 + fwd * (0.04 + 0.78 * t) + d * (0.01 + 0.07 * t * t) for t in (0, 0.33, 0.66, 0.9, 1.0)], [0.05, 0.058, 0.06, 0.045, 0.012], 0.02), 0.0)
bw.sub(S(g1 + fwd * 0.5 + d * 0.13, 0.03), 0.005)                                           # a notch out of the edge
bw.clip(Prim(lambda x, y, z, n=G(*side), c=G(*g1): np.abs((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) - 0.01, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
put('weapon', 'steel', surface(bl, 30, 2, 1)); put('weapon', 'steel', surface(bw, 80, 2, 1))

names = Fg.bake(2900)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/wt_deckhand-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
