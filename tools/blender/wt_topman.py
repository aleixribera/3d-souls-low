# The Topman, the Wreck Throne's mover (docs/story/wreckthrone-progress.md; pass 436): an old rigger who never stays
# put. Wiry and bare-chested, ribs and stringy arms, a long grey queue tied with tarred cord, a grizzled chin beard, a
# coil of tarred rope across his chest, white sailcloth trousers with a navy stripe, bare feet, a boat hook in his right
# fist. The star's gold runs in the stitches of an old wound across his chest. Crouched to spring (his posture).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- wt_topman --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.42, 0.24, 0.14), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'hair': (0.5, 0.48, 0.45), 'beard': (0.88, 0.86, 0.82),
       'star': (1.0, 0.75, 0.3), 'rope': (0.32, 0.22, 0.1), 'trousers': (0.78, 0.7, 0.55), 'stripe': (0.03, 0.06, 0.15),
       'sash': (0.05, 0.3, 0.26), 'wood': (0.3, 0.17, 0.08), 'iron': (0.18, 0.14, 0.12)}
SX, ARM = 0.27, 1.15
POST = {'chest': (0.25, 0, 0), 'neck': (0.05, 0, 0), 'head': (-0.25, 0, 0), 'armL': (-0.9, 0, -0.5), 'armR': (-0.6, 0, 0.4),
        'elbowL': (-0.8, 0, 0), 'elbowR': (-1.1, 0, 0), 'legL': (-0.55, 0, 0.2), 'legR': (0.1, 0, -0.2), 'kneeL': (0.8, 0, 0), 'kneeR': (0.6, 0, 0)}
Fg = Figure('wttop:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0065): return fld_around(name, pts, pad, vox)
def plane(c, n, s=1):
    return Prim(lambda x, y, z, n=G(*n), c=G(*c): s * ((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), np.array((-9, -9, -9)), np.array((9, 9, 9)))

# ---- the head: lean and sharp, a grey queue down his back, a short white chin beard, a wild grin ----
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
u = 0.15; hc = hb + up * 0.13 + fw * 0.02
f = fb('skin', [hc], 0.22); ey = fb('eye', [hc], 0.22, 0.004); dk = ey.copy('dark')
f.add(E(hc, (0.85 * u, 0.95 * u, 0.9 * u))); f.add(E(hc + fw * 0.25 * u - up * 0.5 * u, (0.6 * u, 0.45 * u, 0.55 * u)), 0.2 * u)
for s in (-1, 1): f.add(E(hc + np.array((s * 0.85 * u, 0, 0)), (0.12 * u, 0.22 * u, 0.13 * u)), 0.05 * u)
f.add(E(hc + fw * 0.9 * u - up * 0.05 * u, (0.15 * u, 0.25 * u, 0.2 * u)), 0.06 * u)               # a long thin nose
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.4, size=1.6, brow=0.6, browk=1.4, grin=1.6)
put('head', 'skin', surface(f, 210)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 120, 2, 1))
hr = fb('hair', [hc, hc - fw * 1.5 * u - up * 2.5 * u], 0.22, 0.006)                              # thin grey hair swept back into a long queue
hr.add(E(hc + up * 0.2 * u - fw * 0.15 * u, (0.9 * u, 0.85 * u, 0.92 * u)), 0.0); hr.clip(plane(hc + up * 0.05 * u - fw * 0.2 * u, up + fw * 0.6, -1), 0.0)
hr.add(CH([hc - fw * 0.9 * u, hc - fw * 1.3 * u - up * 0.9 * u, hc - fw * 1.45 * u - up * 2.2 * u, hc - fw * 1.4 * u - up * 3.0 * u], [0.22 * u, 0.18 * u, 0.15 * u, 0.06 * u], 0.03), 0.05 * u)
put('head', 'hair', surface(hr, 150))
bd = fb('beard', [hc - up * u], 0.2, 0.005)
bd.add(CH([hc + fw * 0.55 * u - up * 0.75 * u, hc + fw * 0.6 * u - up * 1.3 * u], [0.25 * u, 0.08 * u], 0.03), 0.05 * u)
put('head', 'beard', surface(bd, 70))
nk, ch0 = Fg.J('neck'), Fg.J('chest')
n = fb('skin', [nk, hb], 0.12); n.add(C(nk, hb + up * 0.03, 0.065, 0.06)); put('neck', 'skin', surface(n, 50))

# ---- the body: a lean bare torso, ribs showing, a coil of tarred rope over one shoulder, the gold-stitched scar ----
c1, c2 = Fg.at('chest', (0, 0.2, 0.02)), Fg.at('chest', (0, 0.45, -0.01))
t = fb('skin', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.24)
t.add(E(c2, (0.25, 0.17, 0.15)), 0.0); t.add(E(c1, (0.17, 0.22, 0.12)), 0.1)
for k in 'LR': t.add(S(Fg.J('arm' + k), 0.075), 0.06)
cfw = Fg.at('chest', (0, 0, 1)) - ch0; cfw /= np.linalg.norm(cfw)
for i, yy in enumerate((0.28, 0.35, 0.42)):                                                  # ribs, stood a little proud
    for s in (-1, 1): t.add(CH([Fg.at('chest', (s * 0.06, yy, 0.13)), Fg.at('chest', (s * 0.17, yy - 0.04, 0.08))], [0.018, 0.015]), 0.01)
put('chest', 'skin', surface(t, 330))
st = fb('star', [c1, c2], 0.3, 0.005)                                                         # the old wound across his chest, stitched with the star's gold
a, b = Fg.at('chest', (0.16, 0.5, 0.12)), Fg.at('chest', (-0.12, 0.22, 0.14))
st.add(CH([a, lerp(a, b, 0.5) + cfw * 0.035, b], [0.016, 0.016, 0.016]), 0.0)
for t0 in (0.15, 0.35, 0.55, 0.75, 0.92):
    p = lerp(a, b, t0) + cfw * (0.03 if 0.3 < t0 < 0.7 else 0.015); q = np.cross(b - a, cfw); q /= np.linalg.norm(q)
    st.add(CH([p - q * 0.035, p + q * 0.035], [0.013, 0.013]), 0.0)
put('chest', 'star', surface(st, 90, 2, 1))
rp = fb('rope', [Fg.J('armL'), Fg.at('chest', (-0.15, 0.1, 0))], 0.3, 0.006)                  # a coil of tarred rope worn bandolier-wise, shoulder to hip
for zz, k in ((1, 0.0), (-1, 0.0)):   # front and back, over the left shoulder to the right hip, two turns of it
    for off in (0.0, 0.045):
        rp.add(CH([Fg.at('chest', (0.2, 0.6 - off, 0.0)), Fg.at('chest', (0.12, 0.5 - off, zz * 0.15)), Fg.at('chest', (-0.02, 0.32 - off, zz * 0.17)),
                   Fg.at('chest', (-0.16, 0.12 - off, zz * 0.13)), Fg.at('chest', (-0.2, 0.0 - off, 0.0))], [0.03] * 5, 0.01), 0.01)
put('chest', 'rope', surface(rp, 180))
sp = fb('trousers', [Fg.J('spin'), Fg.J('legL'), Fg.J('legR')], 0.2)
sp.add(E(Fg.J('spin') + (0, 0.02, 0.0), (0.2, 0.13, 0.15)), 0.0); put('spin', 'trousers', surface(sp, 90))
sa = fb('sash', [Fg.J('spin')], 0.3, 0.006); s0 = Fg.J('spin') + (0, 0.07, 0.0)
sa.add(RING(s0, (0, 1, 0), 0.19, 0.045), 0.0); sa.add(CH([s0 + (0.17, 0, 0.06), s0 + (0.2, -0.22, 0.08)], [0.045, 0.03], 0.02), 0.02)
put('spin', 'sash', surface(sa, 90))

# ---- the arms: bare, stringy, long; big knuckled hands ----
for s, k in ((1, 'L'), (-1, 'R')):
    shp, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    a = fb('skin', [shp, el], 0.13); a.add(C(shp, el, 0.065, 0.05), 0.02); a.add(E(lerp(shp, el, 0.35), (0.065, 0.1, 0.065)), 0.03)
    put('arm' + k, 'skin', surface(a, 80))
    fa = fb('skin', [el, wr], 0.15); fa.add(C(el, wr, 0.05, 0.04), 0.01); fa.add(E(wr + d * 0.065, (0.065, 0.085, 0.07)), 0.03)
    for i in range(3): fa.add(S(wr + d * 0.11 + np.array((0.02 * (i - 1), 0, 0)), 0.022), 0.01)   # knuckles
    put('elbow' + k, 'skin', surface(fa, 110))

# ---- the legs: loose sailcloth trousers striped down the side, rolled to the calf; bare feet ----
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('trousers', [hp, kn], 0.14); a.add(C(hp + (0, 0.04, 0), kn, 0.11, 0.09), 0.03); put('leg' + k, 'trousers', surface(a, 70))
    sd = fb('stripe', [hp, kn], 0.16, 0.005); sd.add(C(lerp(hp, Fg.at('leg' + k, (s * 0.075, 0, 0)), 1) + (0, 0.02, 0), Fg.at('leg' + k, (s * 0.055, -0.43, 0)), 0.03, 0.025), 0.0)
    put('leg' + k, 'stripe', surface(sd, 50, 2, 1))
    c = fb('trousers', [kn, an], 0.14); c.add(C(kn, lerp(kn, an, 0.5), 0.09, 0.085), 0.03); c.add(RING(lerp(kn, an, 0.5), kn - an, 0.085, 0.03), 0.01)
    put('knee' + k, 'trousers', surface(c, 60))
    ft = fb('skin', [lerp(kn, an, 0.4), an + (0, 0, 0.25)], 0.12)
    ft.add(C(lerp(kn, an, 0.45), an + (0, 0.03, 0), 0.05, 0.045), 0.01); ft.add(E(an + (0, -0.03, 0.08), (0.07, 0.045, 0.15)), 0.03)
    for i in range(4): ft.add(S(an + (0.03 * (i - 1.5), -0.04, 0.22), 0.022), 0.01)               # toes
    ft.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'skin', surface(ft, 90))

# ---- the boat hook (weapon bone): a long ash pole, an iron hook and spike at its head ----
el, wr = Fg.J('elbowR'), Fg.wrist('R'); d = (wr - el) / np.linalg.norm(wr - el)
fwd = np.cross(d, (1, 0, 0)); fwd = fwd if fwd[2] > 0 else -fwd; fwd /= np.linalg.norm(fwd)
g0 = wr + d * 0.06 - fwd * 0.35; head = wr + d * 0.06 + fwd * 1.1
wd = fb('wood', [g0, head], 0.08, 0.005); wd.add(C(g0, head, 0.026, 0.028), 0.0); put('weapon', 'wood', surface(wd, 60, 2, 1))
ir = fb('iron', [head, head + fwd * 0.3], 0.2, 0.004)
ir.add(C(head - fwd * 0.08, head + fwd * 0.05, 0.036, 0.034), 0.0)                             # the socket
ir.add(C(head, head + fwd * 0.26, 0.026, 0.006), 0.0)                                         # the spike
ir.add(CH([head + fwd * 0.05, head + fwd * 0.1 - d * 0.1, head + fwd * 0.02 - d * 0.18, head - fwd * 0.06 - d * 0.13], [0.024, 0.022, 0.018, 0.008], 0.01), 0.01)   # the hook, curling back
put('weapon', 'iron', surface(ir, 80, 2, 1))

names = Fg.bake(2900)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/wt_topman-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
