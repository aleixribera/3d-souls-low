# The Turnkey, Bertil's warder on his rounds (docs/islands/hookrock/sheet.md "Foes"; pass 380): the tall thin shape of
# Hook Rock's foes, 2.6 m and gaunt, in Bertil's own colours (his slate coat and rust leather apron), a stovepipe cap, a
# giant rust key in his right fist (the weapon bone, along +z through the fist), a ring of manacles at his hip and a lamp
# in his left hand. Built with tools/blender/hookrock_kit.py; the game draws him 1.3x (MODEL_DEFS.hrTurnkey).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hr_turnkey --export
import math, importlib, sys
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import toon_props as TP
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.62, 0.55, 0.42), 'eye': (1, 1, 1), 'dark': (0.01, 0.01, 0.012), 'coat': (0.16, 0.2, 0.3), 'apron': (0.5, 0.24, 0.1),
       'cap': (0.05, 0.055, 0.07), 'trousers': (0.08, 0.09, 0.12), 'boots': (0.03, 0.02, 0.015), 'brass': (0.85, 0.6, 0.2),
       'iron': (0.18, 0.19, 0.22), 'key': (0.6, 0.32, 0.12), 'lamp': (1.0, 0.6, 0.2), 'belt': (0.12, 0.06, 0.03)}
SX, ARM = 0.31, 1.15   # (pass 401) shoulders 0.26 -> 0.31 and a fuller coat: judges 383 called him thin beside Bertil
Fg = Figure('hrturn:', COL, SX=SX, arm=ARM, posture={})
put = Fg.put

# ---- the head: long and gaunt, a hooked nose, sunken eyes under a stovepipe cap -----------------------------------------
u = 0.125; hc = np.array((0, 1.82, 0.03))
f = fld('skin', (-0.2, 1.6, -0.2), (0.2, 2.05, 0.3)); ey = fld('eye', (-0.2, 1.6, -0.2), (0.2, 2.05, 0.3), 0.004); dk = ey.copy('dark')
f.add(E(hc, (0.8 * u, 0.98 * u, 0.88 * u)))
f.add(E(hc + (0, -0.55 * u, 0.12 * u), (0.55 * u, 0.6 * u, 0.62 * u)), 0.3 * u)                       # a long narrow jaw
f.add(CH([hc + (0, 0.05 * u, 0.82 * u), hc + (0, -0.25 * u, 1.12 * u), hc + (0, -0.45 * u, 1.05 * u)], [0.14 * u, 0.12 * u, 0.06 * u], 0.03 * u), 0.06 * u)   # the hooked nose
for s in (-1, 1): f.sub(S(hc + (s * 0.36 * u, 0.12 * u, 0.86 * u), 0.2 * u), 0.08 * u)                  # sunken sockets
face(ey, dk, hc + (0, 0, -0.04 * u), u, spread=0.38, size=1.15, brow=0.7, browk=1.3)
put('head', 'skin', surface(f, 260)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 120, 2, 1))
cp = fld('cap', (-0.25, 1.8, -0.25), (0.25, 2.45, 0.3))
cp.add(C(hc + (0, 0.62 * u, -0.05 * u), hc + (0, 3.4 * u, -0.05 * u), 0.84 * u, 0.92 * u), 0.02); cp.add(CYL(hc + (0, 2.6 * u, -0.05 * u), hc + (0, 3.6 * u, -0.05 * u), 0.94 * u), 0.03)                         # the stovepipe, a hand taller than his head
cp.add(CYL(hc + (0, 0.62 * u, 0.1 * u), hc + (0, 0.72 * u, 0.12 * u), 1.3 * u), 0.01)           # the brim, tipped down over his eyes
cp.sub(C(hc + (0, 3.35 * u, -0.05 * u), hc + (0, 3.9 * u, -0.05 * u), 0.7 * u, 0.7 * u), 0.0)
put('head', 'cap', surface(cp, 160))
bd = fld('brass', (-0.15, 1.85, -0.15), (0.15, 2.1, 0.2), 0.004)
bd.add(BX(hc + (0, 1.25 * u, 0.86 * u), (0.22 * u, 0.2 * u, 0.04 * u), 0.02 * u))                         # a brass badge on the cap
bd.add(CYL(hc + (0, 0.8 * u, -0.05 * u), hc + (0, 1.15 * u, -0.05 * u), 0.98 * u), 0.0); bd.sub(CYL(hc + (0, 0.7 * u, -0.05 * u), hc + (0, 1.25 * u, -0.05 * u), 0.86 * u), 0.0)   # (pass 401) a brass band round the stovepipe: his head reads from behind
put('head', 'brass', surface(bd, 110, 2, 1))
n = fld('skin', (-0.1, 1.5, -0.1), (0.1, 1.75, 0.1)); n.add(C((0, 1.5, 0), (0, 1.72, 0.0), 0.08, 0.07)); put('neck', 'skin', surface(n, 60))

# ---- the coat: Bertil's slate, narrow shoulders, a tall collar, long skirts to the shin; a rust leather apron ----------
ch = fld('coat', (-0.55, 0.9, -0.35), (0.55, 1.8, 0.35))
ch.add(E((0, 1.33, 0), (0.27, 0.3, 0.19)))                                                              # (pass 401) a barrel chest in the greatcoat
ch.add(E((0, 1.08, 0), (0.23, 0.17, 0.17)), 0.08)
for s in (-1, 1): ch.add(S((s * SX * 0.95, 1.53, 0), 0.11), 0.08)                                      # padded shoulders
ch.add(E((0, 1.5, -0.02), (0.4, 0.09, 0.24)), 0.06)                                                     # a short shoulder cape over them
ch.add(C((0, 1.5, -0.03), (0, 1.68, -0.05), 0.12, 0.145), 0.03)                                          # the collar, standing up behind his jaw
ch.sub(C((0, 1.55, 0.02), (0, 1.75, 0.04), 0.085, 0.11), 0.0)
ch.sub(BX((0, 1.66, 0.12), (0.06, 0.1, 0.08)), 0.02)
put('chest', 'coat', surface(ch, 330))
bt = fld('brass', (-0.2, 1.0, 0.0), (0.2, 1.6, 0.3), 0.004)
for y in (1.12, 1.24, 1.36, 1.48): bt.add(S((0, y, 0.19 if y > 1.2 else 0.17), 0.026))
put('chest', 'brass', surface(bt, 60, 2, 1))
sk = fld('coat', (-0.5, 0.2, -0.4), (0.5, 1.12, 0.4))
sk.add(C((0, 1.08, 0), (0, 0.32, -0.02), 0.235, 0.36), 0.04)                                              # the skirts, flaring to the shin
sk.sub(C((0, 1.0, 0), (0, 0.2, -0.02), 0.195, 0.33), 0.0)                                                 # hollow: the legs swing inside
sk.sub(BX((0, 0.6, 0.3), (0.04, 0.4, 0.15)), 0.02)                                                       # open down the front
put('spin', 'coat', surface(sk, 360))
ap = fld('apron', (-0.45, 0.12, -0.1), (0.45, 1.25, 0.5))
ap.add(C((0, 1.1, 0), (0, 0.2, -0.02), 0.26, 0.395), 0.0)                                               # the apron, a shell over the skirts' front, past their hem
ap.sub(C((0, 1.2, 0), (0, 0.1, -0.02), 0.24, 0.39), 0.0)
ap.clip(Prim(lambda x, y, z: np.maximum(np.abs(x) - 0.26, y + 0.04), np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.01)
put('spin', 'apron', surface(ap, 120, 4, 2))
bl = fld('belt', (-0.35, 0.98, -0.3), (0.35, 1.14, 0.3))
bl.add(CYL((0, 1.02, 0), (0, 1.1, 0), 0.255)); bl.sub(CYL((0, 0.98, 0), (0, 1.14, 0), 0.225))
put('spin', 'belt', surface(bl, 90, 4, 2))
mn = fld('iron', (0.1, 0.45, -0.3), (0.6, 1.05, 0.3), 0.005)                                           # the ring of manacles at his left hip
c0 = np.array((0.31, 0.95, 0.02))
for i in range(12):
    a0, a1 = i / 12 * math.tau, (i + 1) / 12 * math.tau
    mn.add(C(c0 + (0.03 * math.sin(a0), -0.14 + 0.14 * math.cos(a0), 0.14 * math.sin(a0)), c0 + (0.03 * math.sin(a1), -0.14 + 0.14 * math.cos(a1), 0.14 * math.sin(a1)), 0.018, 0.018))
for j, (dx, dz) in enumerate(((0.02, -0.06), (0.05, 0.05), (0.03, 0.0))):   # three cuffs hung on it
    cc = c0 + (dx + 0.03, -0.31 - 0.03 * j, dz)
    for i in range(10):
        a0, a1 = i / 10 * math.tau, (i + 1) / 10 * math.tau
        mn.add(C(cc + (0, 0.065 * math.cos(a0), 0.065 * math.sin(a0)), cc + (0, 0.065 * math.cos(a1), 0.065 * math.sin(a1)), 0.02, 0.02))
put('spin', 'iron', surface(mn, 220, 2, 1))

# ---- the arms: long thin coat sleeves, bony hands ---------------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fld('coat', tuple(np.minimum(sh, el) - 0.12), tuple(np.maximum(sh, el) + 0.12))
    a.add(C(sh, el + (0, -0.02, 0), 0.1, 0.08), 0.02); put('arm' + k, 'coat', surface(a, 90))
    b = fld('coat', tuple(np.minimum(el, wr) - 0.12), tuple(np.maximum(el, wr) + 0.12))
    b.add(C(el + (0, 0.03, 0), lerp(el, wr, 0.82), 0.08, 0.095), 0.02); put('elbow' + k, 'coat', surface(b, 90))   # a deep turned-back cuff
    h = fld('skin', tuple(wr - 0.12), tuple(wr + 0.12), 0.005)
    h.add(E(wr + (0, -0.04, 0.0), (0.055, 0.08, 0.07)), 0.0); h.add(C(lerp(el, wr, 0.8), wr, 0.045, 0.05), 0.02)
    put('elbow' + k, 'skin', surface(h, 70))

# ---- the legs: dark trousers, heavy black boots ------------------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = kn + (0, -0.38, 0)
    a = fld('trousers', tuple(np.minimum(hp, kn) - 0.12), tuple(np.maximum(hp, kn) + 0.12))
    a.add(C(hp + (0, 0.05, 0), kn, 0.1, 0.075), 0.02); put('leg' + k, 'trousers', surface(a, 80))
    b = fld('trousers', tuple(np.minimum(kn, an) - 0.12), tuple(np.maximum(kn, an) + 0.12))
    b.add(C(kn + (0, 0.04, 0), an + (0, 0.15, 0), 0.075, 0.06), 0.02); put('knee' + k, 'trousers', surface(b, 70))
    bo = fld('boots', tuple(an + (-0.12, -0.12, -0.15)), tuple(an + (0.12, 0.25, 0.3)))
    bo.add(C(an + (0, -0.02, 0), an + (0, 0.2, 0), 0.07, 0.075), 0.0)
    bo.add(E(an + (0, -0.03, 0.08), (0.075, 0.05, 0.15)), 0.03)
    bo.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'boots', surface(bo, 90))

# ---- the key (weapon bone): a giant rust key along +z through the right fist, its bow behind, its bit the striking end -
wr = Fg.wrist('R'); kz = wr + (0, -0.05, 0)
ky = fld('key', tuple(kz + (-0.36, -0.62, -0.82)), tuple(kz + (0.36, 0.36, 1.3)))
ky.add(C(kz + (0, 0, -0.18), kz + (0, 0, 1.05), 0.065, 0.058), 0.0)                                           # the shank
# (pass 401) the bow twice the size, in two crossed rings so it reads as a key's head from the front and the side (judges 383: "the key a pole")
cc = kz + (0, 0, -0.36)
for i in range(16):
    a0, a1 = i / 16 * math.tau, (i + 1) / 16 * math.tau
    ky.add(C(cc + (0, 0.2 * math.cos(a0), 0.2 * math.sin(a0)), cc + (0, 0.2 * math.cos(a1), 0.2 * math.sin(a1)), 0.05, 0.05), 0.01)
    ky.add(C(cc + (0.2 * math.cos(a0), 0.2 * math.sin(a0), 0), cc + (0.2 * math.cos(a1), 0.2 * math.sin(a1), 0), 0.045, 0.045), 0.01)
# (pass 401, judges: "a club or an oar") the bit, stepped teeth standing well out of the shank, in two planes so it reads
# from any side
for (dy, dx) in ((-1, 0),):   # (pass 401) one plane: teeth out sideways too swung 1.7 m past his body when parried (glitch sweep)
    for j, (ln, zz) in enumerate(((0.36, 0.98), (0.24, 0.84), (0.42, 0.7))):
        ky.add(BX(kz + (dx * ln / 2, dy * ln / 2, zz), (0.055 if dy else ln / 2, ln / 2 if dy else 0.055, 0.055), 0.01), 0.01)
ky.add(C(kz + (0, 0, 0.55), kz + (0, 0, 0.63), 0.1, 0.1), 0.01)                                             # a collar on the shank
put('weapon', 'key', surface(ky, 300, 4, 2))

# ---- the lamp in his left hand: an iron cage round a burning core, hung below the fist (pass 383: half again as big,
# so it reads at 10 m as his mark) ------------------------------------------------------------------------------------
wl = Fg.wrist('L'); L = 2.0; lc = wl + (0, -0.2 * L, 0.06)
lp = fld('iron', tuple(lc - 0.2 * L), tuple(lc + 0.22 * L), 0.005)
lp.add(C(lc + (0, 0.1 * L, 0), lc + (0, 0.14 * L, 0), 0.07 * L, 0.03 * L), 0.01); lp.add(C(lc + (0, -0.11 * L, 0), lc + (0, -0.08 * L, 0), 0.075 * L, 0.075 * L), 0.01)
for i in range(4):
    a = i / 4 * math.tau + 0.4; lp.add(C(lc + (0.075 * L * math.cos(a), -0.09 * L, 0.075 * L * math.sin(a)), lc + (0.07 * L * math.cos(a), 0.11 * L, 0.07 * L * math.sin(a)), 0.014, 0.014))
lp.add(C(lc + (0, 0.14 * L, 0), wl + (0, -0.05, 0), 0.012, 0.012), 0.0)
put('elbowL', 'iron', surface(lp, 160, 2, 1))
gl = fld('lamp', tuple(lc - 0.1 * L), tuple(lc + 0.1 * L), 0.004); gl.add(E(lc, (0.055 * L, 0.085 * L, 0.055 * L)))
put('elbowL', 'lamp', surface(gl, 60, 2, 1))

names = Fg.bake(3000)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/hr_turnkey-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
