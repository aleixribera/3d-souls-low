# The Hound, Bertil's gaol mastiff and the warders' tracker (docs/islands/hookrock/sheet.md "Foes"; pass 380): the one
# body on Hook Rock that is not a man. 1.4 m at the shoulder, 2.6 m long, on four legs: a deep chest and heavy shoulders
# under a matted grey-brown ruff like Bertil's hump, a lean waist, big haunches, a whip of a tail; a broad blunt head in
# a rusted cage muzzle like his bucket helm, small burning eyes, a spiked iron collar with a broken chain lead dragging.
# On js/rig.js's skeleton as the Antlered Hunger is (`gait: 'four'`): the chest pitched forward level, the arms its
# forelegs, the legs its hind legs, the head bone its head. Sculpted in that stance with tools/blender/hookrock_kit.py;
# the game draws it 1.35x (MODEL_DEFS.hrHound).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hr_hound --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from sdf_sculpt import noise
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'collar': (0.7, 0.12, 0.08), 'fur': (0.42, 0.34, 0.24), 'ruff': (0.24, 0.19, 0.14), 'belly': (0.6, 0.52, 0.4), 'rust': (0.6, 0.3, 0.12), 'iron': (0.16, 0.17, 0.2),
       'eye': (1.0, 0.55, 0.15), 'dark': (0.02, 0.015, 0.012), 'teeth': (0.95, 0.92, 0.8), 'nose': (0.05, 0.03, 0.03)}
SX, ARM = 0.21, 1.72
POST = {'chest': (1.38, 0, 0), 'neck': (-0.55, 0, 0), 'head': (-0.75, 0, 0), 'armL': (-1.36, 0, 0), 'armR': (-1.36, 0, 0),
        'elbowL': (0.12, 0, 0), 'elbowR': (0.12, 0, 0)}
Fg = Figure('hrhound:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0075): return fld_around(name, pts, pad, vox)
def shag(f, pts, pad, amt=0.012, fr=16, seed=1):   # a matted, lumpy coat
    p = np.array(pts, float); f.disp(lambda x, y, z: amt * noise(x, y, z, fr, seed), box(tuple(p.min(0) - pad), tuple(p.max(0) + pad)))

ch0, nk, hb = Fg.J('chest'), Fg.J('neck'), Fg.J('head')
SHL, SHR = Fg.J('armL'), Fg.J('armR')
# ---- the chest: a deep keel and heavy shoulders under a matted ruff (chest bone) --------------------------------------
c = fb('fur', [ch0 + (0, 0, -0.25), nk, SHL, SHR, (0, 0.6, 0.6)], 0.25)
c.add(E((0, 0.93, 0.38), (0.26, 0.33, 0.31)), 0.0)                       # the ribcage, deep
c.add(E((0, 0.78, 0.55), (0.2, 0.24, 0.18)), 0.1)                      # the brisket, low between the forelegs
c.add(E((0, 0.98, 0.05), (0.19, 0.2, 0.22)), 0.12)                      # the lean waist
for s in (-1, 1): c.add(E((s * 0.19, 1.05, 0.52), (0.1, 0.17, 0.14)), 0.07)   # the shoulders
shag(c, [(0, 0.7, -0.2), (0, 1.3, 0.8)], 0.1)
put('chest', 'fur', surface(c, 430))
r = fb('ruff', [(0, 1.0, 0.1), (0, 1.35, 0.85)], 0.2)
r.add(E((0, 1.2, 0.48), (0.25, 0.14, 0.32)), 0.0)                       # the matted ruff over the withers, like Bertil's hump
r.add(E((0, 1.13, 0.7), (0.24, 0.2, 0.16)), 0.08)
rg = np.random.default_rng(380)
for j in range(16):                                                     # shaggy locks standing off it
    a = rg.uniform(-1.3, 1.3); z = rg.uniform(0.2, 0.8)
    base = np.array((0.22 * math.sin(a), 1.2 + 0.1 * math.cos(a), z)); tip = base + np.array((0.12 * math.sin(a), 0.1 * math.cos(a) + 0.02, -0.12))
    r.add(C(base, tip, 0.045, 0.008), 0.03)
shag(r, [(0, 1.0, 0.1), (0, 1.35, 0.85)], 0.1, 0.015, 12, 2)
put('chest', 'ruff', surface(r, 240))
bl = fb('belly', [(0, 0.7, 0.2), (0, 0.9, 0.7)], 0.15)
bl.add(E((0, 0.82, 0.55), (0.2, 0.17, 0.2)), 0.0); bl.clip(Prim(lambda x, y, z: z - 0.9, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.02)   # a pale throat and chest underneath
put('chest', 'belly', surface(bl, 120))

# ---- the rump and tail (spin bone) --------------------------------------------------------------------------------
sp = fb('fur', [(0, 0.7, -0.4), (0, 1.15, 0.15)], 0.2)
sp.add(E((0, 0.95, -0.15), (0.21, 0.2, 0.22)), 0.0)
for s in (-1, 1): sp.add(E((s * 0.15, 0.88, -0.17), (0.1, 0.18, 0.16)), 0.08)   # the haunches' tops
shag(sp, [(0, 0.7, -0.4), (0, 1.15, 0.15)], 0.1)
put('spin', 'fur', surface(sp, 300))
tl = fb('fur', [(0, 0.95, -0.3), (0, 0.4, -0.95)], 0.12)
tl.add(CH([(0, 0.98, -0.32), (0, 0.92, -0.6), (0, 0.7, -0.8), (0.05, 0.48, -0.88)], [0.085, 0.07, 0.055, 0.03], 0.02), 0.03)   # a whip of a tail, hung low
put('spin', 'ruff', surface(tl, 120))

# ---- the neck: thick, a spiked iron collar, the broken chain lead dragging (neck bone) -------------------------------
up = Fg.at("head", (0, 1, 0)) - hb; fw = Fg.at("head", (0, 0, 1)) - hb
n = fb("fur", [nk, hb + fw * 0.2, ch0 + (0, 0.2, 0.6)], 0.25)
n.add(C(nk + (0, -0.05, -0.08), hb + fw * 0.12, 0.2, 0.16), 0.06)
shag(n, [nk, hb], 0.15)
put('neck', 'fur', surface(n, 160))
cd = lerp(nk, hb, 0.45); ax = (hb - nk) / np.linalg.norm(hb - nk)
co = fb('iron', [cd], 0.5, 0.0055)
cl = fb('collar', [cd], 0.45, 0.006); cl.add(RING(cd, ax, 0.26, 0.08), 0.0); put('neck', 'collar', surface(cl, 160))   # (pass 383) a broad red leather collar
perp = np.cross(ax, (1, 0, 0)); perp /= np.linalg.norm(perp)
for i in range(8):                                                     # spikes round it
    a = i / 8 * math.tau; dv = math.cos(a) * np.array((1.0, 0, 0)) + math.sin(a) * perp
    co.add(C(cd + dv * 0.3, cd + dv * 0.5, 0.045, 0.004), 0.01)
p = cd - perp * 0.2 * np.sign(perp[1] or 1)                             # the lead's broken end, under the throat
for i in range(5):
    q = p + np.array((0.03 * (-1) ** i, -0.09, 0.02)); co.add(C(p, q, 0.016, 0.016), 0.0); p = q
put('neck', 'iron', surface(co, 200, 2, 1))

# ---- the head: broad and blunt, small burning eyes, folded ears, a rusted cage muzzle (head bone) ---------------------
up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
hc = hb + up * 0.06 + fw * 0.26; mz = hc + fw * 0.3 - up * 0.08   # (pass 401) the head bigger and thrust out ahead of the chest, so head-on it is a dog's face, not the chest's block
bm = fb('belly', [mz], 0.3, 0.005); bm.add(E(mz + fw * 0.06 - up * 0.06, (0.16, 0.11, 0.16)), 0.0); put('head', 'belly', surface(bm, 80))   # (pass 383) a pale muzzle under the cage
h = fb('fur', [hc, mz + fw * 0.15], 0.55, 0.006)
h.add(E(hc, (0.27, 0.22, 0.23)), 0.0)                                   # the broad skull
h.add(C(hc + fw * 0.05 - up * 0.03, mz + fw * 0.1, 0.17, 0.13), 0.05)    # the blunt muzzle
for s in (-1, 1):
    h.add(E(hc + np.array((s * 0.14, 0, 0)) - up * 0.08 + fw * 0.1, (0.11, 0.09, 0.11)), 0.04)   # heavy jowls
    h.add(CH([hc + np.array((s * 0.15, 0, 0)) + up * 0.14 - fw * 0.02, hc + np.array((s * 0.24, 0, 0)) + up * 0.3 - fw * 0.06, hc + np.array((s * 0.3, 0, 0)) + up * 0.42 - fw * 0.08], [0.075, 0.055, 0.015], 0.02), 0.02)   # (pass 401) ears pricked up and out: a dog's outline head-on
    h.sub(S(hc + np.array((s * 0.11, 0, 0)) + up * 0.06 + fw * 0.2, 0.05), 0.02)   # deep sockets under a heavy brow
put('head', 'fur', surface(h, 300))
ey = fb('eye', [hc, mz + fw * 0.2], 0.3, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth'); ns = ey.copy('nose')
for s in (-1, 1):
    ey.add(S(hc + np.array((s * 0.115, 0, 0)) + up * 0.06 + fw * 0.2, 0.058), 0.0)
    dk.add(CH([hc + np.array((s * 0.19, 0, 0)) + up * 0.14 + fw * 0.17, hc + np.array((s * 0.05, 0, 0)) + up * 0.1 + fw * 0.22], [0.026, 0.032], 0.0), 0.0)   # a scowling brow
    for t in (0.0, 0.5):   # fangs out over the lip
        tt.add(C(mz + np.array((s * (0.08 + t * 0.03), 0, 0)) - up * 0.06 + fw * (0.12 - t * 0.1), mz + np.array((s * (0.08 + t * 0.03), 0, 0)) - up * 0.19 + fw * (0.12 - t * 0.1), 0.026, 0.004), 0.0)
ns.add(E(mz + fw * 0.16 + up * 0.03, (0.08, 0.055, 0.045)), 0.0)
dk.add(C(mz - up * 0.06 + fw * 0.13 + np.array((-0.14, 0, 0)), mz - up * 0.06 + fw * 0.13 + np.array((0.14, 0, 0)), 0.024, 0.024), 0.0)   # the mouth's line
put('head', 'eye', surface(ey, 50, 2, 1)); put('head', 'dark', surface(dk, 70, 2, 1)); put('head', 'teeth', surface(tt, 60, 2, 1)); put('head', 'nose', surface(ns, 40, 2, 1))
cg = fb('rust', [mz, hc], 0.36, 0.0055)                                  # the cage muzzle: hoops round the snout and bars along it, like his bucket helm
for t in (0.0, 0.5, 1.0):
    cc = lerp(hc + fw * 0.14, mz + fw * 0.2, t); rr = 0.215 - 0.04 * t
    cg.add(RING(cc, fw, rr, 0.032), 0.0)   # (pass 401, judges) thick hoops, drawn light steel (MODEL_DEFS.hrHound `rust`)
for i in range(5):
    a = i / 5 * math.tau + math.pi / 2; dv = math.cos(a) * np.array((1.0, 0, 0)) + math.sin(a) * up
    cg.add(C(hc + fw * 0.14 + dv * 0.21, mz + fw * 0.21 + dv * 0.175, 0.028, 0.028), 0.0)
cg.add(C(hc + fw * 0.14 + up * 0.21, hc - fw * 0.12 + up * 0.24, 0.026, 0.026), 0.0)   # the strap over the skull
put('head', 'rust', surface(cg, 420, 2, 1))

# ---- the forelegs (arms): heavy forearms, big splayed paws -------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb('fur', [sh, el], 0.18); a.add(C(sh + (0, 0.05, 0), el, 0.14, 0.1), 0.03); a.add(E(lerp(sh, el, 0.35) + (0, 0, -0.02), (0.13, 0.2, 0.14)), 0.05)
    put('arm' + k, 'fur', surface(a, 170))
    b = fb('fur', [el, wr + (0, -0.05, 0.12)], 0.15); b.add(C(el, wr, 0.095, 0.075), 0.02)
    b.add(E(wr + (0, -0.02, 0.07), (0.1, 0.06, 0.13)), 0.04)            # the paw
    b.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('elbow' + k, 'fur', surface(b, 170))
    cl = fb('dark', [wr + (0, -0.05, 0.15)], 0.1, 0.004)
    for o in (-0.04, 0, 0.04): cl.add(C(wr + (o, 0.0, 0.14), wr + (o * 1.2, -0.05, 0.2), 0.014, 0.003), 0.0)   # claws
    put('elbow' + k, 'dark', surface(cl, 40, 2, 1))

# ---- the hind legs: big haunches, a backward hock, paws ----------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp = Fg.J('leg' + k); kn = np.array((s * 0.17, 0.5, -0.02)); hk = np.array((s * 0.17, 0.22, -0.2)); pw = np.array((s * 0.17, 0.04, -0.1))
    a = fb('fur', [hp, kn, hp + (0, 0, -0.3)], 0.2); a.add(E(lerp(hp, kn, 0.3) + (0, 0, -0.08), (0.13, 0.26, 0.2)), 0.0); a.add(C(hp, kn, 0.12, 0.085), 0.05)   # the haunch
    put('leg' + k, 'fur', surface(a, 200))
    b = fb('fur', [kn, hk, pw], 0.12); b.add(CH([kn, hk, pw], [0.08, 0.055, 0.055], 0.02), 0.02); b.add(E(pw + (0, -0.01, 0.07), (0.09, 0.055, 0.12)), 0.03)
    b.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'fur', surface(b, 160))

names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/hr_hound-stance.png')
