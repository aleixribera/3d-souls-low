# The Ember Sprite, Ember Isle's mover (docs/story/emberisle-progress.md "Foes"; pass 437): a burning leaf off the
# Kindling Tree that runs. Small and lean on four thin legs like a fox, its body charred black wood split by glowing
# ember veins, a long pointed leaf of a head with two hot eyes, a crest of burning leaves down its back and a great leaf
# of a tail that burns at its edge. On js/rig.js's skeleton as Hushfall's Temple Dog stands (`gait: 'four'`;
# tools/blender/hf_dog.py is its template): the chest pitched level, the arms its forelegs. Built with
# tools/blender/hookrock_kit.py; the game draws it at MODEL_DEFS.eiSprite's scale.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- ei_sprite --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'char': (0.06, 0.04, 0.035), 'leaf': (0.85, 0.2, 0.04), 'glow': (1.0, 0.7, 0.15), 'eye': (1.0, 0.95, 0.6), 'dark': (0.01, 0.008, 0.008)}
SX, ARM = 0.18, 1.5
POST = {'chest': (1.38, 0, 0), 'neck': (-0.6, 0, 0), 'head': (-0.8, 0, 0), 'armL': (-1.36, 0, 0), 'armR': (-1.36, 0, 0),
        'elbowL': (0.12, 0, 0), 'elbowR': (0.12, 0, 0)}
Fg = Figure('eispr:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.007): return fld_around(name, pts, pad, vox)

def leaf(f, base, tip, w):
    """A solid pointed leaf from `base` to `tip`, `w` wide, in the body's midplane (its flatness: the slab clip below)."""
    base, tip = np.array(base, float), np.array(tip, float)
    f.add(CH([base, lerp(base, tip, 0.4), tip], [w * 0.18, w * 0.5, 0.008], 0.0), w * 0.1)
def thin(f, t):
    """Flatten a field of leaves in the midplane to a blade `t` thick either side."""
    f.clip(Prim(lambda x, y, z: np.abs(x) - t, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)

ch0, nk, hb = Fg.J('chest'), Fg.J('neck'), Fg.J('head')
# ---- the chest: a lean deep chest of charred wood, glowing cracks across it (chest bone) ---------------------------------
c = fb('char', [ch0 + (0, 0, -0.2), nk, Fg.J('armL'), Fg.J('armR'), (0, 0.6, 0.5)], 0.22)
c.add(E((0, 0.8, 0.3), (0.2, 0.23, 0.3)), 0.0)
c.add(E((0, 0.72, 0.48), (0.14, 0.17, 0.13)), 0.08)   # the brisket
c.add(E((0, 0.8, 0.02), (0.12, 0.12, 0.16)), 0.1)     # a thin waist
put('chest', 'char', surface(c, 260))
gv = fb('glow', [(0, 0.8, 0.3)], 0.35, 0.005)   # the ember veins: thin bright cracks standing just proud of the wood
for j, (a0, a1, z0, z1) in enumerate(((-1.2, -0.2, 0.45, 0.2), (0.3, 1.3, 0.4, 0.15), (-0.6, 0.7, 0.05, 0.3))):
    p = [(math.sin(a) * 0.185, 0.78 + math.cos(a) * 0.2, z) for a, z in ((a0, z0), ((a0 + a1) / 2, (z0 + z1) / 2 + 0.04), (a1, z1))]
    gv.add(CH(p, [0.012, 0.016, 0.01], 0.0), 0.0)
put('chest', 'glow', surface(gv, 90, 2, 1))
cr = fb('leaf', [(0, 1.0, 0.3)], 0.45, 0.006)   # the crest: burning leaves down its back, swept back
for j, z in enumerate((0.5, 0.32, 0.14, -0.04)):
    b = np.array((0, 0.94 - 0.02 * j, z)); leaf(cr, b, b + (0, 0.26 - 0.03 * j, -0.2), 0.16)
thin(cr, 0.022); put('chest', 'leaf', surface(cr, 260, 2, 1))

# ---- the rump and the great leaf of a tail, burning at its edge (spin bone) ------------------------------------------
sp = fb('char', [(0, 0.6, -0.35), (0, 0.95, 0.1)], 0.2)
sp.add(E((0, 0.78, -0.12), (0.14, 0.15, 0.17)), 0.0)
for s in (-1, 1): sp.add(E((s * 0.11, 0.73, -0.14), (0.07, 0.14, 0.12)), 0.06)
put('spin', 'char', surface(sp, 170))
tb, tt = np.array((0, 0.85, -0.28)), np.array((0, 1.45, -0.85))
tl = fb('leaf', [tb, tt], 0.3, 0.007); leaf(tl, tb, tt, 0.4); thin(tl, 0.035)
put('spin', 'leaf', surface(tl, 200, 2, 1))
te = fb('glow', [tb, tt], 0.32, 0.006)   # the burning tip of the tail: its last third glows, a size proud of the leaf
leaf(te, lerp(tb, tt, 0.62), tt + (tt - tb) * 0.04, 0.26); thin(te, 0.045)
put('spin', 'glow', surface(te, 120, 2, 1))

# ---- the neck: slender charred wood (neck bone) -------------------------------------------------------------------
n = fb('char', [nk, hb, ch0 + (0, 0.2, 0.5)], 0.2)
n.add(C(nk + (0, -0.04, -0.06), hb, 0.11, 0.08), 0.05)
put('neck', 'char', surface(n, 100))

# ---- the head: a long pointed leaf of a head, two hot slanted eyes, leaf ears swept back (head bone) -----------------
up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb; sd = np.array((1.0, 0, 0))
hc = hb + up * 0.06 + fw * 0.06; sn = hc + fw * 0.3 - up * 0.04
h = fb('char', [hc, sn + fw * 0.1], 0.25, 0.006)
h.add(E(hc, (0.12, 0.11, 0.13)), 0.0); h.add(C(hc + fw * 0.05, sn, 0.09, 0.025), 0.06)   # the skull, the long thin snout
put('head', 'char', surface(h, 200))
ey = fb('eye', [hc + fw * 0.1], 0.2, 0.004); dk = ey.copy('dark')
for s in (-1, 1):
    e = hc + sd * s * 0.075 + up * 0.04 + fw * 0.09
    ey.add(E(e, (0.045, 0.022, 0.04)), 0.0)    # hot slanted eyes
dk.add(S(sn + fw * 0.02, 0.025), 0.0)          # the nose's tip
put('head', 'eye', surface(ey, 50, 2, 1)); put('head', 'dark', surface(dk, 30, 2, 1))
el_ = fb('leaf', [hc], 0.4, 0.0055)
for s in (-1, 1):   # ears: two leaves up and back
    b = hc + sd * s * 0.07 + up * 0.07 - fw * 0.02; el_.add(C(b, b + up * 0.17 - fw * 0.12 + sd * s * 0.05, 0.04, 0.006), 0.01)
put('head', 'leaf', surface(el_, 120, 2, 1))

# ---- the forelegs (arms): thin and straight, small dark paws ---------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb('char', [sh, el], 0.14); a.add(C(sh + (0, 0.04, 0), el, 0.075, 0.05), 0.03); put('arm' + k, 'char', surface(a, 70))
    b = fb('char', [el, wr + (0, -0.04, 0.1)], 0.12); b.add(C(el, wr, 0.045, 0.035), 0.02)
    b.add(E(wr + (0, -0.01, 0.05), (0.055, 0.04, 0.08)), 0.03)
    b.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('elbow' + k, 'char', surface(b, 80))
    g = fb('glow', [el, wr], 0.12, 0.004); g.add(C(lerp(el, wr, 0.2) + (0, 0, 0.04), lerp(el, wr, 0.7) + (0, 0, 0.035), 0.01, 0.008), 0.0)   # a vein down the shin
    put('elbow' + k, 'glow', surface(g, 30, 2, 1))

# ---- the hind legs: a fox's bent hocks -------------------------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp = Fg.J('leg' + k); kn = np.array((s * 0.12, 0.42, 0.0)); hk = np.array((s * 0.12, 0.2, -0.16)); pw = np.array((s * 0.12, 0.035, -0.08))
    a = fb('char', [hp, kn, hp + (0, 0, -0.25)], 0.17); a.add(E(lerp(hp, kn, 0.3) + (0, 0, -0.06), (0.08, 0.18, 0.13)), 0.0); a.add(C(hp, kn, 0.075, 0.05), 0.04)
    put('leg' + k, 'char', surface(a, 90))
    b = fb('char', [kn, hk, pw], 0.1); b.add(CH([kn, hk, pw], [0.05, 0.035, 0.035], 0.02), 0.02); b.add(E(pw + (0, -0.005, 0.05), (0.055, 0.035, 0.08)), 0.03)
    b.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'char', surface(b, 80))

names = Fg.bake(2400)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/ei_sprite-stance.png')
