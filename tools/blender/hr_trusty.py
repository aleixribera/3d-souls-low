# The Trusty, Hook Rock's miniboss (docs/islands/hookrock/sheet.md "Miniboss"; pass 380): Bertil's favourite prisoner,
# 2.9 m, a huge soft pear of a man in the convicts' stripes, a small round head under the tiny gaoler's cap Bertil put on
# him, short thick legs, long heavy arms; in his right fist (the weapon bone) his own little iron cage on a chain, a rag
# doll inside sewn from a prisoner's shirt: the cage is the Lullaby Swing's flail and the thing he guards.
# Built with tools/blender/hookrock_kit.py; the game draws him 1.6x (MODEL_DEFS.hrTrusty).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hr_trusty --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.75, 0.55, 0.45), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'teeth': (0.95, 0.92, 0.8), 'stripe': (0.92, 0.9, 0.84),
       'black': (0.04, 0.04, 0.05), 'iron': (0.2, 0.21, 0.24), 'cap': (0.16, 0.2, 0.3), 'brass': (0.85, 0.6, 0.2), 'doll': (0.85, 0.82, 0.72),
       'dollStripe': (0.05, 0.05, 0.06), 'thread': (0.7, 0.1, 0.08), 'belt': (0.3, 0.15, 0.06)}
SX, ARM = 0.4, 1.25
Fg = Figure('hrtrusty:', COL, SX=SX, arm=ARM, posture={'chest': (0.12, 0, 0), 'head': (-0.15, 0, 0), 'elbowL': (-0.25, 0, 0), 'elbowR': (-0.4, 0, 0)})
put = Fg.put
def fb(name, pts, pad, vox=0.0075): return fld_around(name, pts, pad, vox)
def striped(bone, f, keep, period=0.16):
    w, b = bands(f, period, 0.0, pad=0.016); put(bone, 'stripe', surface(w, keep, 3, 2)); put(bone, 'black', surface(b, keep, 3, 2))

ch0 = Fg.J('chest')
# ---- a huge soft pear: narrow sloping shoulders over a vast belly (chest), wide hips (spin) ---------------------------
t = fb('shirt', [Fg.at('chest', (-0.5, 0.0, -0.4)), Fg.at('chest', (0.5, 0.7, 0.5))], 0.05)
t.add(E(Fg.at('chest', (0, 0.18, 0.08)), (0.42, 0.34, 0.38)), 0.0)                 # the belly
t.add(E(Fg.at('chest', (0, 0.45, 0.0)), (0.33, 0.2, 0.26)), 0.12)
for s in (-1, 1): t.add(S(Fg.at('chest', (s * SX * 0.9, 0.52, 0)), 0.12), 0.1)
striped('chest', t, 420)
hp = fb('shirt', [(-0.5, 0.75, -0.4), (0.5, 1.1, 0.45)], 0.05)
hp.add(E((0, 0.93, 0.02), (0.4, 0.17, 0.34)), 0.0)
striped('spin', hp, 180)
# ---- a small round head with a big baby face, the tiny gaoler's cap perched on top --------------------------------------
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
u = 0.17; hc = hb + up * 0.12 + fw * 0.04
h = fb('skin', [hc, Fg.J('neck')], 0.25); ey = fb('eye', [hc], 0.25, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth')
h.add(S(hc, 0.95 * u)); h.add(E(hc - up * 0.4 * u + fw * 0.15 * u, (0.95 * u, 0.6 * u, 0.75 * u)), 0.3 * u)   # round cheeks, a double chin
h.add(E(hc - up * 0.85 * u + fw * 0.2 * u, (0.65 * u, 0.3 * u, 0.55 * u)), 0.25 * u)
h.add(C(Fg.J('neck') - up * 0.05, hc - up * 0.5 * u, 0.17, 0.14), 0.06)
for s in (-1, 1): h.add(E(hc + np.array((s * 0.92 * u, 0, 0)), (0.13 * u, 0.25 * u, 0.16 * u)), 0.05 * u)
face(ey, dk, hc + up * 0.05 * u, u, fwd=fw, up=up, spread=0.32, size=1.0, brow=-0.3, browk=0.9, pupil=1.3, teeth=tt, grin=1.3)   # wide sad eyes, a gappy grin
put('head', 'skin', surface(h, 260)); put('head', 'eye', surface(ey, 50, 2, 1)); put('head', 'dark', surface(dk, 90, 2, 1)); put('head', 'teeth', surface(tt, 40, 2, 1))
cp = fb('cap', [hc + up * u], 0.15, 0.004)   # a gaoler's cap far too small for him, a brass badge on it
cp.add(CYL(hc + up * 0.82 * u + fw * 0.05 * u, hc + up * 1.3 * u, 0.62 * u), 0.03 * u)
cp.add(CYL(hc + up * 0.8 * u + fw * 0.4 * u, hc + up * 0.86 * u + fw * 0.4 * u, 0.45 * u), 0.01 * u)
put('head', 'cap', surface(cp, 90, 2, 1))
bd = fb('brass', [hc + up * 1.05 * u + fw * 0.62 * u], 0.08, 0.003); bd.add(S(hc + up * 1.05 * u + fw * 0.62 * u, 0.16 * u)); put('head', 'brass', surface(bd, 40, 2, 1))
nc = fb('cap', [Fg.J('neck')], 0.42)                                                  # a warder's blue neckerchief Bertil tied on him, its knot at the front
nc.add(RING(Fg.at('chest', (0, 0.6, 0.0)), Fg.at('chest', (0, 1, 0)) - ch0, 0.2, 0.06), 0.0)
nc.add(E(Fg.at('chest', (0, 0.56, 0.24)), (0.09, 0.07, 0.06)), 0.03)
nc.add(C(Fg.at('chest', (0, 0.54, 0.26)), Fg.at('chest', (0.06, 0.36, 0.34)), 0.06, 0.03), 0.02)
put('chest', 'cap', surface(nc, 120))
bt = fb('belt', [Fg.J('spin')], 0.5)                                                  # a broad leather belt under the belly, a big brass buckle
bt.add(CYL((0, 0.96, 0.02), (0, 1.08, 0.02), 0.43), 0.0); bt.sub(CYL((0, 0.9, 0.02), (0, 1.14, 0.02), 0.36), 0.0)
put('spin', 'belt', surface(bt, 120, 3, 2))
bk = fb('brass', [(0, 1.02, 0.45)], 0.1, 0.004); bk.add(BX((0, 1.02, 0.44), (0.08, 0.065, 0.025), 0.012), 0.0)
put('spin', 'brass', surface(bk, 40, 2, 1))

# ---- long heavy arms, bare to the shoulder, big soft hands ----------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb('skin', [sh, el], 0.18); a.add(C(sh, el, 0.12, 0.1), 0.03); a.add(E(lerp(sh, el, 0.4), (0.12, 0.17, 0.12)), 0.05); put('arm' + k, 'skin', surface(a, 140))
    b = fb('skin', [el, wr], 0.18); b.add(C(el, wr, 0.1, 0.085), 0.02); b.add(E(wr + (wr - el) / np.linalg.norm(wr - el) * 0.07, (0.1, 0.1, 0.1)), 0.03)
    put('elbow' + k, 'skin', surface(b, 150))
# ---- short thick legs, striped, bare feet --------------------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hpj = np.array((s * 0.2, 0.92, 0.0)); kn = np.array((s * 0.22, 0.46, 0.04)); an = np.array((s * 0.23, 0.08, 0.0))
    a = fb('trouser', [hpj, kn], 0.18); a.add(C(hpj + (0, 0.05, 0), kn, 0.17, 0.12), 0.03); striped('leg' + k, a, 110)
    c = fb('trouser', [kn, an], 0.16); c.add(C(kn + (0, 0.04, 0), an + (0, 0.12, 0), 0.12, 0.1), 0.02); striped('knee' + k, c, 90)
    ft = fb('skin', [an, an + (0, 0, 0.22)], 0.14)
    ft.add(C(an + (0, 0.12, 0), an, 0.09, 0.08), 0.01); ft.add(E(an + (0, -0.03, 0.09), (0.1, 0.05, 0.16)), 0.03)
    ft.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'skin', surface(ft, 90))

# ---- his little cage on its chain (weapon bone): an iron birdcage, a rag doll sewn from a prisoner's shirt inside -----
wr = Fg.wrist('R'); top = wr + (0, -0.04, 0.12); cc = wr + (0, -0.44, 0.2); K = 1.2   # (pass 383) bigger, hung shorter: at rest it clears the floor
ir = fb('iron', [top, cc - (0, 0.4, 0), cc + (0, 0.45, 0)], 0.4, 0.005)
for i in range(3): ir.add(C(lerp(top, cc + (0, 0.36 * K, 0), i / 3), lerp(top, cc + (0, 0.36 * K, 0), (i + 1) / 3), 0.02, 0.02), 0.0)   # the chain
ir.add(CYL(cc - (0, 0.24 * K, 0), cc - (0, 0.2 * K, 0), 0.2 * K), 0.0)                                                                      # base
ir.add(RING(cc + (0, 0.05 * K, 0), (0, 1, 0), 0.19 * K, 0.016), 0.0)
for i in range(10):                                                                                                         # bars, domed at the top
    a = i / 10 * math.tau; p0 = cc + (0.19 * K * math.cos(a), -0.2 * K, 0.19 * K * math.sin(a)); p1 = cc + (0.19 * K * math.cos(a), 0.14 * K, 0.19 * K * math.sin(a))
    ir.add(CH([p0, p1, cc + (0.06 * K * math.cos(a), 0.3 * K, 0.06 * K * math.sin(a))], [0.016, 0.016, 0.016], 0.0), 0.0)
ir.add(RING(cc + (0, 0.34 * K, 0), (0, 1, 0), 0.04, 0.016), 0.0)
put('weapon', 'iron', surface(ir, 420, 2, 1))
dl = fb('doll', [cc], 0.2, 0.004)
dl.add(S(cc + (0, 0.06, 0), 0.055)); dl.add(E(cc + (0, -0.06, 0), (0.05, 0.08, 0.04)), 0.02)
for s in (-1, 1): dl.add(C(cc + (s * 0.04, -0.03, 0), cc + (s * 0.1, -0.1, 0.02), 0.02, 0.018), 0.01); dl.add(C(cc + (s * 0.025, -0.12, 0), cc + (s * 0.03, -0.19, 0.01), 0.022, 0.02), 0.01)
w, b = bands(dl, 0.04, 0.0, name='dollStripe', pad=0.004)
put('weapon', 'doll', surface(b, 150, 2, 1)); put('weapon', 'dollStripe', surface(w, 100, 2, 1))
th = fb('thread', [cc + (0, 0.08, 0.05)], 0.06, 0.003)
for s in (-1, 1): th.add(C(cc + (s * 0.03, 0.09, 0.052), cc + (s * 0.012, 0.07, 0.054), 0.007, 0.007), 0.0)   # stitched-on eyes, red thread
put('weapon', 'thread', surface(th, 30, 2, 1))

names = Fg.bake()
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/hr_trusty-stance.png')
