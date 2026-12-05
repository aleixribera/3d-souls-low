# The Yearling, Mosshorn's miniboss on the Hanging Wreck (docs/islands/mosshorn/sheet.md "Miniboss"; pass 396): the
# Antlered Hunger's fattened calf, 2.8 m at the game's 1.5x (MODEL_DEFS.mhYearling), on four legs like its parent: a rust
# hide, a heavy belly, a shaggy moss mane over the withers and down the neck, a calf's blunt face (no skull yet) with the
# parent's yellow eyes, and young antlers with pink glow-caps growing on the tines. Built on tools/blender/hr_hound.py's
# four-legged stance (`gait: 'four'`) with tools/blender/hookrock_kit.py.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- mh_yearling --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from sdf_sculpt import noise
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'fur': (0.5, 0.26, 0.14), 'ruff': (0.3, 0.45, 0.2), 'belly': (0.75, 0.6, 0.45), 'horn': (0.86, 0.8, 0.66), 'glow': (1.0, 0.45, 0.75),
       'eye': (1.0, 0.85, 0.15), 'dark': (0.02, 0.015, 0.012), 'teeth': (0.95, 0.92, 0.8), 'nose': (0.05, 0.03, 0.03)}
SX, ARM = 0.21, 1.72
POST = {'chest': (1.38, 0, 0), 'neck': (-0.55, 0, 0), 'head': (-0.75, 0, 0), 'armL': (-1.36, 0, 0), 'armR': (-1.36, 0, 0),
        'elbowL': (0.12, 0, 0), 'elbowR': (0.12, 0, 0)}
Fg = Figure('mhyear:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0075): return fld_around(name, pts, pad, vox)
def shag(f, pts, pad, amt=0.012, fr=16, seed=1):   # a matted, lumpy coat
    p = np.array(pts, float); f.disp(lambda x, y, z: amt * noise(x, y, z, fr, seed), box(tuple(p.min(0) - pad), tuple(p.max(0) + pad)))

ch0, nk, hb = Fg.J('chest'), Fg.J('neck'), Fg.J('head')
SHL, SHR = Fg.J('armL'), Fg.J('armR')
# ---- the chest: a deep keel and heavy shoulders under a matted ruff (chest bone) --------------------------------------
c = fb('fur', [ch0 + (0, 0, -0.25), nk, SHL, SHR, (0, 0.6, 0.6)], 0.25)
c.add(E((0, 0.9, 0.35), (0.32, 0.38, 0.36)), 0.0)                        # the ribcage and a calf's fat belly, deep
c.add(E((0, 0.78, 0.55), (0.2, 0.24, 0.18)), 0.1)                      # the brisket, low between the forelegs
c.add(E((0, 0.95, 0.05), (0.27, 0.27, 0.26)), 0.12)                     # the round waist
for s in (-1, 1): c.add(E((s * 0.19, 1.05, 0.52), (0.1, 0.17, 0.14)), 0.07)   # the shoulders
shag(c, [(0, 0.7, -0.2), (0, 1.3, 0.8)], 0.1)
put('chest', 'fur', surface(c, 430))
r = fb('ruff', [(0, 1.0, 0.1), (0, 1.35, 0.85)], 0.2)
r.add(E((0, 1.2, 0.48), (0.25, 0.14, 0.32)), 0.0)                       # the matted ruff over the withers, like Bertil's hump
r.add(E((0, 1.13, 0.7), (0.24, 0.2, 0.16)), 0.08)
rg = np.random.default_rng(380)
for j in range(16):                                                     # shaggy locks standing off it
    a = rg.uniform(-1.3, 1.3); z = rg.uniform(0.2, 0.8)
    base = np.array((0.22 * math.sin(a), 1.2 + 0.1 * math.cos(a), z)); tip = base + np.array((0.16 * math.sin(a), -0.06 + 0.1 * math.cos(a), -0.08))
    r.add(C(base, tip, 0.045, 0.008), 0.03)
shag(r, [(0, 1.0, 0.1), (0, 1.35, 0.85)], 0.1, 0.015, 12, 2)
put('chest', 'ruff', surface(r, 240))
bl = fb('belly', [(0, 0.7, 0.2), (0, 0.9, 0.7)], 0.15)
bl.add(E((0, 0.8, 0.5), (0.15, 0.13, 0.17)), 0.0); bl.clip(Prim(lambda x, y, z: z - 0.86, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.02)   # a pale throat and chest underneath
put('chest', 'belly', surface(bl, 120))

# ---- the rump and tail (spin bone) --------------------------------------------------------------------------------
sp = fb('fur', [(0, 0.7, -0.4), (0, 1.15, 0.15)], 0.2)
sp.add(E((0, 0.95, -0.15), (0.21, 0.2, 0.22)), 0.0)
for s in (-1, 1): sp.add(E((s * 0.15, 0.88, -0.17), (0.1, 0.18, 0.16)), 0.08)   # the haunches' tops
shag(sp, [(0, 0.7, -0.4), (0, 1.15, 0.15)], 0.1)
put('spin', 'fur', surface(sp, 300))
tl = fb('fur', [(0, 0.95, -0.3), (0, 0.4, -0.95)], 0.12)
tl.add(CH([(0, 0.98, -0.32), (0, 0.9, -0.48), (0, 0.78, -0.55)], [0.08, 0.06, 0.04], 0.02), 0.03)   # a short calf's tail
put('spin', 'fur', surface(tl, 80))

# ---- the neck: thick, a moss mane down its back (neck bone) ----------------------------------------------------------
up = Fg.at("head", (0, 1, 0)) - hb; fw = Fg.at("head", (0, 0, 1)) - hb
n = fb("fur", [nk, hb + fw * 0.2, ch0 + (0, 0.2, 0.6)], 0.25)
n.add(C(nk + (0, -0.05, -0.08), hb + fw * 0.12, 0.2, 0.16), 0.06)
shag(n, [nk, hb], 0.15)
put('neck', 'fur', surface(n, 160))
mn = fb('ruff', [nk, hb, ch0 + (0, 0.3, 0.5)], 0.3)                    # the moss mane down the back of the neck
for t in np.linspace(0.0, 1.0, 7):
    p = lerp(ch0 + (0, 0.35, 0.55), hb - fw * 0.05, t) + up * (0.12 + 0.03 * math.sin(t * 9))
    mn.add(E(p, (0.14, 0.1, 0.1)), 0.06)
    for s2 in (-1, 1): mn.add(C(p + np.array((s2 * 0.08, 0, 0)), p + np.array((s2 * 0.16, -0.2, 0)), 0.05, 0.01), 0.03)
shag(mn, [nk, hb], 0.25, 0.02, 14, 4)
put('neck', 'ruff', surface(mn, 260))

# ---- the head: a calf's blunt face, yellow eyes, folded ears, young antlers with glow-caps (head bone) ----------------
up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
hc = hb + up * 0.08 + fw * 0.2; mz = hc + fw * 0.26 - up * 0.06
bm = fb('belly', [mz], 0.2, 0.005); bm.add(E(mz + fw * 0.05 - up * 0.05, (0.12, 0.08, 0.12)), 0.0); put('head', 'belly', surface(bm, 80))   # a pale calf's muzzle
h = fb('fur', [hc, mz + fw * 0.15], 0.25, 0.006)
h.add(E(hc, (0.21, 0.18, 0.19)), 0.0)                                   # the broad skull
h.add(C(hc + fw * 0.05 - up * 0.03, mz + fw * 0.1, 0.13, 0.1), 0.05)    # the blunt muzzle
for s in (-1, 1):
    h.add(E(hc + np.array((s * 0.1, 0, 0)) - up * 0.06 + fw * 0.08, (0.08, 0.07, 0.09)), 0.04)   # jowls
    h.add(CH([hc + np.array((s * 0.12, 0, 0)) + up * 0.1, hc + np.array((s * 0.2, 0, 0)) + up * 0.06 - fw * 0.04, hc + np.array((s * 0.22, 0, 0)) - up * 0.04 - fw * 0.02], [0.05, 0.04, 0.02], 0.02), 0.02)   # folded ears
    h.sub(S(hc + np.array((s * 0.085, 0, 0)) + up * 0.05 + fw * 0.15, 0.04), 0.02)   # deep sockets under a heavy brow
put('head', 'fur', surface(h, 300))
ey = fb('eye', [hc, mz + fw * 0.2], 0.15, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth'); ns = ey.copy('nose')
for s in (-1, 1):
    ey.add(S(hc + np.array((s * 0.09, 0, 0)) + up * 0.05 + fw * 0.15, 0.042), 0.0)
    dk.add(CH([hc + np.array((s * 0.14, 0, 0)) + up * 0.1 + fw * 0.13, hc + np.array((s * 0.04, 0, 0)) + up * 0.075 + fw * 0.16], [0.02, 0.025], 0.0), 0.0)   # a scowling brow
    for t in (0.0, 0.5):   # fangs out over the lip
        tt.add(C(mz + np.array((s * (0.06 + t * 0.02), 0, 0)) - up * 0.05 + fw * (0.08 - t * 0.08), mz + np.array((s * (0.06 + t * 0.02), 0, 0)) - up * 0.13 + fw * (0.08 - t * 0.08), 0.018, 0.003), 0.0)
ns.add(E(mz + fw * 0.12 + up * 0.02, (0.06, 0.04, 0.035)), 0.0)
dk.add(C(mz - up * 0.05 + fw * 0.1 + np.array((-0.1, 0, 0)), mz - up * 0.05 + fw * 0.1 + np.array((0.1, 0, 0)), 0.018, 0.018), 0.0)   # the mouth's line
put('head', 'eye', surface(ey, 50, 2, 1)); put('head', 'dark', surface(dk, 70, 2, 1)); put('head', 'teeth', surface(tt, 60, 2, 1)); put('head', 'nose', surface(ns, 40, 2, 1))
an = fb('horn', [hc + up * 0.15, hc + up * 0.9 - fw * 0.2 + np.array((0.6, 0, 0)), hc + up * 0.9 - fw * 0.2 - np.array((0.6, 0, 0))], 0.15, 0.006)
gw = fb('glow', [hc + up * 0.2, hc + up * 0.95], 0.7, 0.006)
for s2 in (-1, 1):                                                       # young antlers: short, forked, pink caps on the tines
    sd2 = np.array((s2 * 1.0, 0, 0))
    beam = [hc + sd2 * 0.1 + up * 0.15, hc + sd2 * 0.25 + up * 0.38 - fw * 0.06, hc + sd2 * 0.36 + up * 0.62 - fw * 0.08, hc + sd2 * 0.38 + up * 0.8 + fw * 0.02]
    an.add(CH(beam, [0.045, 0.038, 0.03, 0.016], 0.01), 0.01)
    t1 = beam[1] + sd2 * 0.05 + up * 0.2 + fw * 0.18; an.add(C(beam[1], t1, 0.026, 0.012), 0.01)
    t2 = beam[2] - sd2 * 0.1 + up * 0.16 + fw * 0.1; an.add(C(beam[2], t2, 0.022, 0.01), 0.01)
    for t, r in ((beam[-1], 0.07), (t1, 0.06), (t2, 0.055), (beam[2] + sd2 * 0.04, 0.05)):   # glow-caps, a little mushroom each
        gw.add(E(t + up * 0.02, (r, r * 0.55, r)), 0.0)
put('head', 'horn', surface(an, 260, 2, 1)); put('head', 'glow', surface(gw, 160, 2, 1))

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

names = Fg.bake(5000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/mh_yearling-stance.png')
