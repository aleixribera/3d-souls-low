# The Elder, the Wreck Throne's special (docs/story/wreckthrone-progress.md; pass 436): the oldest of Aldric's crew, bent
# double over a walking frame made of a ship's rail. Bald under a battered black tricorn with a gold edge, a white beard
# hanging to his knees, his king's old purple coat with the star's gold in a seam down his bent back, black boots. The
# frame (the weapon bone, held in both hands before him): two uprights and a cross rail of salt-grey timber, iron-shod
# feet, an iron band at each corner. It is his guard (MODEL_DEFS.wtElder, js/data/wreckthrone-kinds.js `guard`).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- wt_elder --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.4, 0.3, 0.22), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'beard': (0.9, 0.88, 0.84), 'hat': (0.012, 0.01, 0.014),
       'gold': (0.85, 0.55, 0.12), 'coat': (0.12, 0.03, 0.2), 'star': (1.0, 0.75, 0.3), 'trousers': (0.05, 0.035, 0.06), 'boots': (0.02, 0.012, 0.008),
       'wood': (0.38, 0.3, 0.22), 'iron': (0.14, 0.11, 0.1)}
SX, ARM = 0.29, 1.0
POST = {'chest': (0.85, 0, 0), 'neck': (-0.2, 0, 0), 'head': (-0.6, 0, 0), 'armL': (-0.7, 0, -0.1), 'armR': (-0.7, 0, 0.1),
        'elbowL': (-0.3, 0, 0), 'elbowR': (-0.3, 0, 0), 'legL': (-0.15, 0, 0.1), 'legR': (-0.15, 0, -0.1), 'kneeL': (0.35, 0, 0), 'kneeR': (0.35, 0, 0)}
Fg = Figure('wtelder:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0065): return fld_around(name, pts, pad, vox)
def plane(c, n, s=1):
    return Prim(lambda x, y, z, n=G(*n), c=G(*c): s * ((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), np.array((-9, -9, -9)), np.array((9, 9, 9)))

# ---- the head: a bald dome, sunken cheeks, bushy white brows, a great beard down to his knees; the tricorn ----
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
u = 0.16; hc = hb + up * 0.13 + fw * 0.02
f = fb('skin', [hc], 0.22); ey = fb('eye', [hc], 0.22, 0.004); dk = ey.copy('dark')
f.add(S(hc, 0.92 * u)); f.add(E(hc + fw * 0.2 * u - up * 0.45 * u, (0.65 * u, 0.5 * u, 0.6 * u)), 0.25 * u)
for s in (-1, 1): f.add(E(hc + np.array((s * 0.9 * u, 0, 0)), (0.15 * u, 0.28 * u, 0.15 * u)), 0.05 * u)
f.add(E(hc + fw * 0.95 * u - up * 0.1 * u, (0.22 * u, 0.28 * u, 0.22 * u)), 0.08 * u)               # a bulb of a nose
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.42, size=1.4, brow=0.9, browk=1.0, mouth=False)
put('head', 'skin', surface(f, 210)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 110, 2, 1))
bd = fb('beard', [hc, hc - up * 1.5 * u + fw * 3 * u], 0.3, 0.007)                             # his beard: from the cheeks, hanging straight down to his knees
dn = np.array((0, -1.0, 0)); ch0 = Fg.J('chest')
b0 = hc + fw * 0.6 * u - up * 0.55 * u
bd.add(E(b0, (0.75 * u, 0.5 * u, 0.5 * u)), 0.2 * u)
bd.add(CH([b0, b0 + dn * 0.25 + fw * 0.03, b0 + dn * 0.55 + fw * 0.02, b0 + dn * 0.8], [0.7 * u, 0.62 * u, 0.45 * u, 0.12 * u], 0.05), 0.1 * u)
for s in (-1, 1): bd.add(E(hc + fw * 0.85 * u + up * 0.42 * u + np.array((s * 0.4 * u, 0, 0)), (0.3 * u, 0.12 * u, 0.15 * u)), 0.03 * u)   # bushy brows
put('head', 'beard', surface(bd, 220))
ht = fb('hat', [hc + up * 0.8 * u], 0.36, 0.006)                                               # the tricorn: a crown, the brim turned up in three
ht.add(E(hc + up * 0.62 * u, (0.85 * u, 0.5 * u, 0.85 * u)), 0.0)
for i in range(3):
    a = i * 2 * math.pi / 3; v = np.array((math.sin(a), 0, math.cos(a)))
    sv = np.array((math.cos(a), 0, -math.sin(a)))
    ht.add(CH([hc + up * 0.5 * u + v * 0.6 * u - sv * 1.0 * u, hc + up * 0.75 * u + v * 1.15 * u, hc + up * 0.5 * u + v * 0.6 * u + sv * 1.0 * u], [0.1 * u, 0.14 * u, 0.1 * u], 0.03), 0.15 * u)
ht.add(E(hc + up * 0.45 * u, (1.15 * u, 0.12 * u, 1.15 * u)), 0.1 * u)
put('head', 'hat', surface(ht, 170))
gd = fb('gold', [hc + up * 0.6 * u], 0.4, 0.005)                                               # gold braid along the brim's turned edges
for i in range(3):
    a = i * 2 * math.pi / 3; v = np.array((math.sin(a), 0, math.cos(a))); sv = np.array((math.cos(a), 0, -math.sin(a)))
    gd.add(CH([hc + up * 0.56 * u + v * 0.66 * u - sv * 1.05 * u, hc + up * 0.84 * u + v * 1.22 * u, hc + up * 0.56 * u + v * 0.66 * u + sv * 1.05 * u], [0.05 * u, 0.06 * u, 0.05 * u], 0.02), 0.0)
put('head', 'gold', surface(gd, 80, 2, 1))
nk = Fg.J('neck')
n = fb('skin', [nk, hb], 0.13); n.add(C(nk, hb + up * 0.03, 0.075, 0.065)); put('neck', 'skin', surface(n, 50))

# ---- the body: bent double, a hump of a back under the purple coat, the gold seam down his spine; beard hangs below ----
c1, c2 = Fg.at('chest', (0, 0.2, 0.0)), Fg.at('chest', (0, 0.45, -0.03))
t = fb('coat', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.28)
t.add(E(c2, (0.28, 0.2, 0.2)), 0.0); t.add(E(c1, (0.23, 0.24, 0.18)), 0.12)
t.add(E(Fg.at('chest', (0, 0.4, -0.12)), (0.24, 0.2, 0.14)), 0.1)                             # the hump
for k in 'LR': t.add(S(Fg.J('arm' + k), 0.1), 0.07)
t.add(RING(Fg.at('chest', (0, 0.58, -0.02)), Fg.at('chest', (0, 1, 0)) - ch0, 0.12, 0.04), 0.02)   # a high collar
put('chest', 'coat', surface(t, 380))
st = fb('star', [c1, c2], 0.36, 0.005)
st.add(CH([Fg.at('chest', (0, 0.6, -0.17)), Fg.at('chest', (0, 0.45, -0.29)), Fg.at('chest', (0, 0.2, -0.22)), Fg.at('chest', (0, 0.0, -0.18))], [0.02] * 4, 0.0))
for yy, zz in ((0.52, -0.25), (0.36, -0.29), (0.2, -0.23), (0.06, -0.19)): st.add(CH([Fg.at('chest', (-0.05, yy, zz)), Fg.at('chest', (0.05, yy, zz))], [0.015, 0.015]))
put('chest', 'star', surface(st, 100, 2, 1))
sk = fb('coat', [Fg.J('spin'), Fg.J('kneeL'), Fg.J('kneeR')], 0.26)                           # the coat's long skirts to the knee
sk.add(C(Fg.J('spin') + (0, 0.12, -0.02), Fg.J('spin') + (0, -0.45, -0.08), 0.24, 0.3), 0.0)
sk.sub(C(Fg.J('spin') + (0, 0.14, 0.0), Fg.J('spin') + (0, -0.47, -0.05), 0.19, 0.24), 0.0)
sk.sub(BX(Fg.J('spin') + (0, -0.2, 0.25), (0.12, 0.4, 0.2)), 0.02)
put('spin', 'coat', surface(sk, 170))

# ---- the arms: purple sleeves with wide cuffs, thin old hands gripping the frame ----
for s, k in ((1, 'L'), (-1, 'R')):
    shp, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    a = fb('coat', [shp, el], 0.15); a.add(C(shp, el, 0.085, 0.072), 0.02); put('arm' + k, 'coat', surface(a, 70))
    cu = fb('coat', [el, wr], 0.16); cu.add(C(el, lerp(el, wr, 0.55), 0.072, 0.07), 0.02); cu.add(C(lerp(el, wr, 0.45), lerp(el, wr, 0.75), 0.09, 0.1), 0.01)
    cu.sub(C(lerp(el, wr, 0.6), lerp(el, wr, 0.8), 0.075, 0.085), 0.0)
    put('elbow' + k, 'coat', surface(cu, 80))
    fa = fb('skin', [lerp(el, wr, 0.6), wr], 0.14); fa.add(C(lerp(el, wr, 0.6), wr, 0.045, 0.04), 0.01); fa.add(E(wr + d * 0.06, (0.07, 0.075, 0.075)), 0.03)
    put('elbow' + k, 'skin', surface(fa, 80))

# ---- the legs: thin black trousers, heavy black sea boots ----
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('trousers', [hp, kn], 0.13); a.add(C(hp + (0, 0.04, 0), kn, 0.11, 0.085), 0.03); put('leg' + k, 'trousers', surface(a, 60))
    c = fb('trousers', [kn, an], 0.13); c.add(C(kn, lerp(kn, an, 0.5), 0.085, 0.075), 0.03); put('knee' + k, 'trousers', surface(c, 50))
    bt = fb('boots', [lerp(kn, an, 0.4), an + (0, 0, 0.25)], 0.15)
    bt.add(C(lerp(kn, an, 0.4), an + (0, 0.04, 0), 0.1, 0.085), 0.02); bt.add(E(an + (0, -0.02, 0.08), (0.095, 0.07, 0.17)), 0.03)
    bt.add(RING(lerp(kn, an, 0.4), kn - an, 0.1, 0.025), 0.01)
    bt.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'boots', surface(bt, 90))

# ---- the walking frame (weapon bone, in his right hand, his left on its other upright): a ship's rail made a frame ----
wl, wr = Fg.wrist('L'), Fg.wrist('R'); dR = (wr - Fg.J('elbowR')); dR /= np.linalg.norm(dR)
gR = wr + dR * 0.06; gL = wl + (wl - Fg.J('elbowL')) / np.linalg.norm(wl - Fg.J('elbowL')) * 0.06
fl = np.array((0, 0.02, 0.0))                                                                   # the floor under the frame (game y 0)
feet = [np.array((gR[0], 0.02, gR[2] + 0.18)), np.array((gL[0], 0.02, gL[2] + 0.18)), np.array((gR[0], 0.02, gR[2] - 0.12)), np.array((gL[0], 0.02, gL[2] - 0.12))]
wd = fb('wood', [gR, gL] + feet, 0.12, 0.006)
top = [gR + np.array((0, 0.03, 0)), gL + np.array((0, 0.03, 0))]
wd.add(C(top[0], top[1], 0.035, 0.035), 0.0)                                                    # the hand rail across, where he grips it
for g, fA, fB in ((top[0], feet[0], feet[2]), (top[1], feet[1], feet[3])):
    wd.add(C(g, fA + (0, 0.05, 0), 0.03, 0.03), 0.01); wd.add(C(g, fB + (0, 0.05, 0), 0.028, 0.028), 0.01)   # two legs a side, splayed
    wd.add(C(lerp(g, fA, 0.6), lerp(g, fB, 0.6), 0.022, 0.022), 0.01)                           # a stretcher between them
wd.add(C(lerp(top[0], feet[0], 0.55), lerp(top[1], feet[1], 0.55), 0.025, 0.025), 0.01)          # and one across the front
put('weapon', 'wood', surface(wd, 220, 2, 1))
ir = fb('iron', [gR, gL] + feet, 0.12, 0.005)
for p in feet: ir.add(CYL(p, p + (0, 0.06, 0), 0.04), 0.0)                                       # iron-shod feet
for g in top: ir.add(RING(g, top[1] - top[0], 0.045, 0.012), 0.0)
put('weapon', 'iron', surface(ir, 90, 2, 1))

names = Fg.bake(2900)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/wt_elder-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
