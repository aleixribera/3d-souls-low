# The Roof Rat, Captain Brann's sling-thrower on Corvel's ridges (STORY.md "Corvel"; PLAN S4, pass 248): he slings live
# coals from the burning roofs and runs off along them when you close in (the def's `flee`).
# Sculpted as Brann is (tools/blender/brann.py, crew_lib.py): one rigid piece per game bone at scale 1, named
# roofrat:<bone>__<slot>; the game scales him .86x and hunches him (posture).
# The look: a lanky thief in a violet hooded coat whose hood has two big round ears sewn on, pink inside (the crew's joke,
# his signature with the sling); brass goggles; a long pointed nose over Brann's red scarf tied across his mouth; Brann's
# gold sash; the coat's tails to mid-thigh, open in front (cloth over the legs: the model's `skirt`); a rope tail from his
# belt to his heels; dark green breeches, shins and feet bound in rags. In his right fist a sling: two cords down to a
# leather cradle holding a live coal (the `burn` glow), baked on the `weapon` bone (its origin the right wrist).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- roof_rat --export
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender, crew_lib
for m in (sdf_blender, toon_props, toon, toon_rig, crew_lib): importlib.reload(m)
from sdf_sculpt import Field, v3, nrm, frame, sphere, ellipsoid, cone, chain, ellipse_loft, Prim
from toon import smooth_rows, lerp
from toon_rig import P, Rig, surface, cut, band, decimate
from crew_lib import body, split, below_y, above_y, EL, WR, FY, KNEE, WAIST
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.75, 0.4, 0.25), 'eye': (1, 1, 1), 'dark': (0.01, 0.005, 0.004), 'coat': (0.012, 0.01, 0.012), 'shirt': (0.9, 0.86, 0.78), 'stripe': (0.69, 0.05, 0.023), 'cord': (0.85, 0.75, 0.5),
       'brass': (0.85, 0.55, 0.12), 'glass': (0.02, 0.03, 0.04), 'scarf': (0.69, 0.05, 0.023), 'sash': (0.89, 0.55, 0.1),
       'breeches': (0.05, 0.2, 0.06), 'rags': (0.42, 0.32, 0.2), 'rope': (0.5, 0.33, 0.14), 'leather': (0.12, 0.05, 0.02), 'burn': (1.0, 0.45, 0.1)}
R = Rig('roofrat:', COL)
SX = 0.28
h = 2.0
B = body(h, SX, head=0.1, chest=0.095, waist=0.08, hips=0.085, depth=0.75, belly=0.0, hand=1.45, limb=0.75, fore=0.8, leg_r=0.72)
def F(name): return B.field(name)

# ---- the head: a long nose and brass goggles under Brann's red, a pirate's bandana knotted behind ---------------------
B.head(dict(open=0.0, grin=0.35, brow=0.3, eye=0.9, nose=1.5, jaw=0.85, ears=1.3))
u = B.rh; hy = B.hy; hz = B.hz
def H(x, y, z): return v3((x * u, y * u + hy, hz + z * u))
B.F['skin'].add(chain([H(0, -0.9, -0.1), H(0, -1.25, -0.2), H(0, -1.5, -0.3)], [0.2 * u, 0.13 * u, 0.07 * u], 0.05 * u), 0.08 * u)   # the long pointed nose
bn = F('scarf')   # (pass 248, judges: "a generic imp") the bandana, down to the brows, lower behind, a big knot and two tails
bn.add(ellipsoid(H(0, 0.06, 0.18), (0.98 * u, 1.0 * u, 0.92 * u)), 0.0)
bn.clip(Prim(lambda x, y, z: (hz + 0.32 * u - 0.5 * (y - hy)) - z, P(-9, -9, 9), P(9, 9, -9)), 0.02 * u)
bn.add(sphere(H(0, 1.0, 0.15), 0.28 * u), 0.08 * u)
for sx in (-1, 1): bn.add(chain([H(sx * 0.12, 1.1, 0.05), H(sx * 0.35, 1.3, -0.7), H(sx * 0.45, 1.25, -1.5)], [0.18 * u, 0.13 * u, 0.06 * u], 0.03 * u), 0.05 * u)
gl = F('glass')
for sx in (-1, 1):   # the goggles: a brass rim round dark glass over each eye
    c = H(sx * 0.36, -0.86, 0.14)
    gl.add(ellipsoid(c, (0.26 * u, 0.1 * u, 0.26 * u)), 0.0)
br = TP.revolve('brass', [(0.24 * u, 0.06 * u), (0.31 * u, 0.06 * u), (0.31 * u, -0.06 * u), (0.24 * u, -0.06 * u)], c=tuple(H(-0.36, -0.9, 0.14)), axis=(0, -1, 0), seg=16, subd=1)
bl = TP.revolve('brass', [(0.24 * u, 0.06 * u), (0.31 * u, 0.06 * u), (0.31 * u, -0.06 * u), (0.24 * u, -0.06 * u)], c=tuple(H(0.36, -0.9, 0.14)), axis=(0, -1, 0), seg=16, subd=1)
R.put('head', 'skin', surface(B.F['skin'], 190))
R.put('head', 'eye', surface(B.F['eye'], 30, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 60, 2, 1))
R.put('head', 'scarf', surface(bn, 190))
R.put('head', 'glass', surface(gl, 40, 2, 1)); R.put('head', 'brass', br); R.put('head', 'brass', bl)
neck = F('neck'); neck.add(cone(P(0, 1.5, 0.0), P(0, 1.72, -0.01), 0.07, 0.065), 0.0)
R.put('neck', 'skin', surface(neck, 40))

# ---- a sailor's striped shirt (white, Brann's red stripes) under a long black coat open down the front --------------------
sh = F('shirt'); B.torso(sh, 0.012 * h); above_y(sh, 0.9); below_y(sh, 1.56)
st = F('stripe'); rows = B.torso_rows(0.022 * h)
for z in (1.1, 1.22, 1.34, 1.46): st.add(band(rows, z, 0.03))
for f in (sh, st): f.clip(Prim(lambda x, y, z: np.abs(x) - 0.17, P(-9, -9, 9), P(9, 9, -9)))   # only the front strip the coat shows
for f, slot, keep in ((sh, 'shirt', 140), (st, 'stripe', 150)):
    up, down = cut(surface(f, keep, 4, 2), P(0, WAIST, 0), (0, 0, 1)); R.put('chest', slot, up); R.put('spin', slot, down)
coat = F('coat'); tr = B.torso_rows(0.03 * h); r0 = tr[1]
HEM = 0.6
rows = [(HEM, r0[1] * 1.45, r0[2] * 1.4, 0.0), (0.75, r0[1] * 1.28, r0[2] * 1.25, 0.0), (0.88, r0[1] * 1.1, r0[2] * 1.1, 0.0)] + [r for r in tr if r[0] > 0.95]
coat.add(ellipse_loft(smooth_rows(rows), (P(-1.2, HEM - 0.02, 1.2), P(1.2, 2.0, -1.2))))
for s in (-1, 1): coat.add(sphere(P(s * SX * 0.92, 1.5, 0.0), 0.09), 0.06)
coat.add(cone(P(0, 1.52, -0.02), P(0, 1.64, -0.04), 0.15, 0.13), 0.03)                                         # a turned-up collar
def slit(x, y, z):   # open down the front from the collar, a V widening to the hem
    w = 0.05 + 0.12 * np.clip((1.6 - z) / (1.6 - HEM), 0, 1) ** 0.8
    return np.maximum(np.abs(x) - w, y + 0.03)
coat.sub(Prim(slit, P(-0.4, HEM - 0.05, 0.6), P(0.4, 1.75, 0.0)), 0.01)
up, down = cut(surface(coat, 320), P(0, WAIST, 0), (0, 0, 1)); R.put('chest', 'coat', up); R.put('spin', 'coat', down)
sa = F('sash'); rows = B.torso_rows(0.05 * h); z = 1.0
sa.add(band(rows, z, 0.05))
rx = float(np.interp(z, [r[0] for r in rows], [r[1] for r in rows])); xt = -rx * 0.75   # the knot on his right hip
sa.add(sphere(v3((xt, -rx * 0.6, z)), 0.055), 0.03)
sa.add(chain([v3((xt, -rx * 0.65, z)), v3((xt * 1.12, -rx * 0.68, z - 0.15)), v3((xt * 1.2, -rx * 0.6, z - 0.3))], [0.045, 0.05, 0.035], 0.03), 0.03)
R.put('spin', 'sash', surface(sa, 100))
rt = F('rope')   # the rope tail, from his belt behind to his heels, curling up at the end
rt.add(chain([P(0, 0.95, -0.17), P(0, 0.7, -0.3), P(0.05, 0.35, -0.35), P(0.1, 0.1, -0.3), P(0.2, 0.12, -0.15)], [0.035, 0.032, 0.028, 0.022, 0.015], 0.02))
R.put('spin', 'rope', surface(rt, 80))

# ---- the arms: violet sleeves to the wrist, big mitten fists ------------------------------------------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k); B.arm(sl, k, 0.014 * h, to=0.75)
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.02)), 0.08), 0.05)
    sl.add(cone(lerp(B.arms[k]['el'], B.arms[k]['fist'], 0.5), lerp(B.arms[k]['el'], B.arms[k]['fist'], 0.68), 0.065, 0.078), 0.008)   # a wide cuff
    split(R, surface(sl, 130), EL, 'arm' + bone, 'elbow' + bone, 'coat', overlap=0.07)
    hand = F('hand' + k); B.arm(hand, k, 0.0, upper=False); B.fist(hand, k)
    below_y(hand, 1.0)
    R.put('elbow' + bone, 'skin', surface(hand, 100))

# ---- the legs: breeches to the knee, shins and feet bound in rags ------------------------------------------------------
seat = F('seat'); rows = B.torso_rows(0.018 * h)
seat.add(ellipse_loft(smooth_rows([(0.8, rows[0][1], rows[0][2], 0.0), (0.9, rows[1][1] * 1.02, rows[1][2] * 1.02, 0.0), (0.98, rows[1][1] * 0.98, rows[1][2] * 0.98, 0.0)]),
                      (P(-1, 0.78, 1), P(1, 1.0, -1))))
R.put('spin', 'breeches', surface(seat, 70))
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    tr = F('leg' + k); B.leg(tr, k, 0.02 * h, to=0.56)
    tr.add(cone(lerp(B.hipj[k], B.ank[k], 0.45), lerp(B.hipj[k], B.ank[k], 0.56), 0.1, 0.085), 0.02)   # the breeches' cuff
    split(R, surface(tr, 120), KNEE, 'leg' + bone, 'knee' + bone, 'breeches', overlap=0.07)
    rg = F('rags' + k); B.leg(rg, k, 0.006 * h, frm=0.5, to=1.0); B.boot(rg, k, top=0.3, size=1.25)
    for t in (0.62, 0.74, 0.86): rg.add(cone(lerp(B.hipj[k], B.ank[k], t - 0.02), lerp(B.hipj[k], B.ank[k], t + 0.02), 0.07, 0.068), 0.01)   # the bindings
    R.put('knee' + bone, 'rags', surface(rg, 120))

# ---- the sling (the weapon bone): two long cords from the right fist down to a leather cradle holding a live coal ----
# (pass 256, BACKLOG pass 248: "the sling doesn't read at the game's camera"; the judge's fix: "a long bright cord whirled
# wide, the pouch glowing with the coal") The cords run 0.72 m, to his shins at rest, so his wind-up (js/data/corvel-crew.js
# slingWhirl) can whirl them out wide round his raised fist; a big coal sits proud of a shallow cradle, so it glows from
# any side.
BX, BY = -SX, FY
cy = BY - 0.72
for dz in (-0.05, 0.05):
    R.put('weapon', 'cord', TP.tube('cord', [tuple(P(BX, BY - 0.02, 0.0)), tuple(P(BX, BY - 0.36, dz * 0.8)), tuple(P(BX, cy + 0.04, dz * 1.5))], [0.05, 0.048, 0.045], seg=6, subd=0))
cr = F('cradle'); cr.add(ellipsoid(P(BX, cy, 0.0), (0.15, 0.08, 0.16)), 0.0)
cr.sub(ellipsoid(P(BX, cy + 0.06, 0.0), (0.11, 0.07, 0.12)), 0.01)                                                        # a shallow cup
R.put('weapon', 'leather', surface(cr, 70, 2, 1))
co = F('coal'); co.add(ellipsoid(P(BX, cy + 0.08, 0.0), (0.17, 0.15, 0.17)), 0.0)                                         # proud of the cup
R.put('weapon', 'burn', surface(co, 50, 2, 1))

CAP = {'head': {'brass': 80}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        each = max(30, cap // len(obs))
        for o in obs: decimate(o, each)
names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
