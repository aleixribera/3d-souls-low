# The Torchboy, the smallest of Captain Brann's crew (STORY.md "Corvel"; PLAN S4, pass 248): a little comic arsonist.
# Parry one and his own torch sets his trousers alight; he runs off screaming, into his friends (`panic`).
# Sculpted as Brann is (tools/blender/brann.py, crew_lib.py): one rigid piece per game bone at scale 1, named
# torchboy:<bone>__<slot>; the game scales him .74x, so what sells him is big: a head too large for him under an upturned
# black cooking pot with its long handle out over his left ear (his signature, with the torch), a wide grin, Brann's red
# on his shirt and Brann's gold sash at his waist (he is his), huge teal balloon trousers (what catches fire), big black
# boots. In his right fist a torch as long as his arm: a stick, a pitch-wrapped head and a big flame (the `burn` glow).
# The torch is baked on the `weapon` bone, along +z through the right fist (its origin the right wrist).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- torchboy --export
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender, crew_lib
for m in (sdf_blender, toon_props, toon, toon_rig, crew_lib): importlib.reload(m)
from sdf_sculpt import Field, v3, sphere, ellipsoid, cone, chain, ellipse_loft, Prim
from toon import smooth_rows, lerp
from toon_rig import P, Rig, surface, cut, band, decimate
from crew_lib import body, split, below_y, above_y, EL, WR, FY, KNEE, WAIST
from mathutils import Matrix, Vector
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.75, 0.38, 0.22), 'eye': (1, 1, 1), 'dark': (0.01, 0.005, 0.004), 'pot': (0.02, 0.02, 0.025), 'shirt': (0.69, 0.05, 0.023), 'stripe': (0.9, 0.86, 0.78),
       'sash': (0.89, 0.55, 0.1), 'trousers': (0.02, 0.4, 0.45), 'boots': (0.02, 0.01, 0.006), 'wood': (0.3, 0.13, 0.04), 'pitch': (0.03, 0.02, 0.015),
       'burn': (1.0, 0.6, 0.15)}
R = Rig('torchboy:', COL)
SX = 0.29
h = 2.0
B = body(h, SX, head=0.13, chest=0.095, waist=0.085, hips=0.095, depth=0.8, belly=0.25, hand=1.55, limb=0.72, fore=0.78, leg_r=0.72)
def F(name): return B.field(name)

# ---- the head: a wide cheeky grin under the pot ------------------------------------------------------------------------
B.head(dict(open=0.75, brow=-0.15, eye=1.25, nose=1.2, jaw=0.95, ears=1.25, gaze=(-0.05, -0.02), browh=0.85))
u = B.rh; hy = B.hy; hz = B.hz
R.put('head', 'skin', surface(B.F['skin'], 240))
R.put('head', 'eye', surface(B.F['eye'], 60, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 110, 2, 1))
# the pot, upturned: a deep round body down to his brows, a rolled rim, tipped back a little; the long handle out over
# his left ear and up (it reads from every side, at the game's camera)
c = (0, hy + 0.05 * u, hz + 0.28 * u); PR = 1.05 * u; PH = 0.95 * u
prof = [(0, PH), (PR * 0.82, PH), (PR * 0.95, PH * 0.9), (PR, PH * 0.5), (PR * 1.02, 0.08 * u), (PR * 1.14, 0.02 * u), (PR * 1.14, -0.07 * u), (PR * 0.98, -0.07 * u)]
pot = TP.revolve('pot', prof, c=c, seg=28, thick=0.014, subd=1)
pot.data.transform(Matrix.Translation(Vector(c)) @ Matrix.Rotation(math.radians(-10), 4, 'X') @ Matrix.Translation(-Vector(c))); pot.data.update()
R.put('head', 'pot', pot)
hp = [v3((PR * 0.9, c[1], c[2] + 0.45 * u)), v3((PR * 1.5, c[1], c[2] + 0.62 * u)), v3((PR * 2.05, c[1], c[2] + 0.85 * u)), v3((PR * 2.35, c[1], c[2] + 0.98 * u))]
R.put('head', 'pot', TP.tube('pot', hp, [0.17 * u, 0.15 * u, 0.14 * u, 0.16 * u], seg=10, subd=1))
neck = F('neck'); neck.add(cone(P(0, 1.5, 0.0), P(0, 1.74, -0.01), 0.075, 0.07), 0.0)
R.put('neck', 'skin', surface(neck, 60))

# ---- the shirt: Brann's red, round over a little belly, cut at the waist; the gold sash knotted on his left hip ---------
sh = F('shirt'); B.torso(sh, 0.014 * h); below_y(above_y(sh, 0.86), 1.7)
ob = surface(sh, 250, 10, 6)
up, down = cut(ob, P(0, WAIST, 0), (0, 0, 1)); R.put('chest', 'shirt', up); R.put('spin', 'shirt', down)
st = F('stripe'); rows = B.torso_rows(0.03 * h)   # (pass 248, judges: "nothing says pirate") a sailor's white stripes round the red
for z in (1.12, 1.26, 1.4): st.add(band(rows, z, 0.032))
R.put('chest', 'stripe', surface(st, 150, 4, 2))
sa = F('sash'); rows = B.torso_rows(0.034 * h); z = 0.95
sa.add(band(rows, z, 0.055))
rx = float(np.interp(z, [r[0] for r in rows], [r[1] for r in rows])); xt = rx * 0.75
sa.add(sphere(v3((xt, -rx * 0.55, z)), 0.06), 0.03)
for dx, L in ((0.0, 0.34), (0.06, 0.26)):   # two tails, flying loose at his hip
    sa.add(chain([v3((xt + dx, -rx * 0.6, z)), v3((xt * 1.15 + dx, -rx * 0.62, z - L * 0.5)), v3((xt * 1.25 + dx, -rx * 0.5, z - L))], [0.045, 0.05, 0.035], 0.03), 0.03)
R.put('spin', 'sash', surface(sa, 160))

# ---- the arms: short red sleeves, skinny bare forearms, big mitten fists ------------------------------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k); B.arm(sl, k, 0.016 * h, to=0.12)
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.02)), 0.085), 0.05)
    sl.add(cone(lerp(B.arms[k]['el'], B.arms[k]['fist'], -0.1), lerp(B.arms[k]['el'], B.arms[k]['fist'], 0.08), 0.07, 0.078), 0.01)   # the rolled cuff
    split(R, surface(sl, 120), EL, 'arm' + bone, 'elbow' + bone, 'shirt', overlap=0.07)
    hand = F('hand' + k); B.arm(hand, k, 0.0, upper=False); B.fist(hand, k)
    below_y(hand, EL - 0.04)
    R.put('elbow' + bone, 'skin', surface(hand, 125))

# ---- the balloon trousers: a seat on the hips, each leg a big round puff to below the knee, tied into the boots ---------
seat = F('seat'); rows = B.torso_rows(0.022 * h)
seat.add(ellipse_loft(smooth_rows([(0.8, rows[0][1] * 1.0, rows[0][2] * 1.0, 0.0), (0.9, rows[1][1] * 1.02, rows[1][2] * 1.02, 0.0), (0.95, rows[1][1] * 0.98, rows[1][2] * 0.98, 0.0)]),
                      (P(-1, 0.76, 1), P(1, 1.02, -1))))
R.put('spin', 'trousers', surface(seat, 110))
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    tr = F('leg' + k); hip, kn, an = B.hipj[k], B.knee[k], B.ank[k]
    tr.add(chain([hip + v3((0, 0, 0.04)), lerp(hip, kn, 0.6), lerp(kn, an, 0.35)], [0.13, 0.2, 0.1], 0.05))    # the puff, widest at the knee
    tr.add(ellipsoid(lerp(hip, kn, 0.65) + v3((side * 0.03, 0, 0)), (0.2, 0.19, 0.24)), 0.06)
    tr.add(cone(lerp(kn, an, 0.3), lerp(kn, an, 0.5), 0.085, 0.06), 0.03)                                       # tied in under the knee
    split(R, surface(tr, 165), KNEE, 'leg' + bone, 'knee' + bone, 'trousers', overlap=0.08)
    bt = F('boot' + k); B.boot(bt, k, top=0.62, size=1.45, cuff=0.012 * h)
    R.put('knee' + bone, 'boots', surface(bt, 130))

# ---- the torch (the weapon bone): along +z through the right fist ------------------------------------------------------
BX, BY = -SX, FY
def W(zz, dy=0.0): return tuple(P(BX, BY + dy, zz))
R.put('weapon', 'wood', TP.tube('wood', [W(z) for z in np.linspace(-0.2, 0.5, 5)], [0.032, 0.034, 0.036, 0.038, 0.04], seg=10, subd=1))
R.put('weapon', 'pitch', TP.revolve('pitch', [(0.0, 0.2), (0.05, 0.19), (0.075, 0.12), (0.08, 0.04), (0.06, -0.02), (0.042, -0.04)], c=W(0.48), axis=tuple(P(0, 0, 1)), seg=14, subd=1))
bf = {}
TP.fire(bf, P(BX, BY, 0.6), 0.85, seed=3, n=4)
for f in bf.values():   # sculpted rising up (Blender +z); turned to rise along the torch (game +z)
    ob = surface(f, 260, 2, 1); cc = Vector(P(BX, BY, 0.6))
    ob.data.transform(Matrix.Translation(cc) @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Translation(-cc)); ob.data.update()
    R.put('weapon', 'burn', ob)

CAP = {'weapon': {'wood': 70, 'pitch': 90, 'burn': 140}, 'head': {'pot': 160}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        each = max(40, cap // len(obs))
        for o in obs: decimate(o, each)
names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
