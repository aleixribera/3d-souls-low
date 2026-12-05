# The Harpooner, Corvel's first foe type (docs/level1-rebuild.md; js/data/corvel-officers.js, pass 314: BACKLOG pass 311,
# the judge: "a stick-figure mannequin" on the duelist's frame). One of Captain Brann's whalers, sculpted as his crew are
# (tools/blender/crew_lib.py, pillager_brute.py): one rigid piece per game bone at scale 1, named harp:<bone>__<slot>;
# the game scales him 1.32x.
# The look: lanky and long-armed, a gaunt long face with a hooked nose and a black moustache drooping past his jaw, a
# black whaler's knit cap with a rolled brim and a long black queue down his back; a sailor's white shirt in Brann's red
# stripes under a short open red jacket with gold buttons, Brann's gold sash, wide sea-green sailor's trousers to the
# shin, black boots; a coil of harpoon line slung across his chest from his left shoulder. The harpoon (his signature):
# a long ash shaft, a red rag knotted under a long iron shank and a barbed head, the line tied on at the socket. It runs
# along +z through the right fist (the weapon bone, its origin the right wrist), the butt behind him, so both hands hold
# it (MODEL_DEFS.crewHarpooner's `grip`, Rig.holdHaft).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- harpooner --export
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender, crew_lib
for m in (sdf_blender, toon_props, toon, toon_rig, crew_lib): importlib.reload(m)
from sdf_sculpt import Field, v3, sphere, ellipsoid, cone, chain, ellipse_loft, Prim, rbox
from toon import smooth_rows, lerp
from toon_rig import P, Rig, surface, cut, band, decimate
from crew_lib import body, split, below_y, above_y, glare, EL, WR, FY, KNEE, WAIST
from mathutils import Vector
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
# (pass 334, the judges on pass 330: "placeholder", "a stiff mannequin the player's size") rebuilt as a whaler in oilskins:
# a long yellow oilskin coat and sou'wester (his colour block, apart from the red Brute and navy Odo), a dark jersey, Brann's
# red as a kerchief and a sash, a lean frame on long legs (MODEL_DEFS.crewHarpooner's `stature`), a longer harpoon.
COL = {'skin': (0.55, 0.3, 0.18), 'eye': (1, 1, 1), 'dark': (0.01, 0.005, 0.004), 'cap': (0.05, 0.04, 0.035), 'hair': (0.012, 0.01, 0.01),
       'jacket': (0.85, 0.58, 0.04), 'shirt': (0.03, 0.04, 0.07), 'stripe': (0.69, 0.05, 0.023), 'sash': (0.69, 0.05, 0.023), 'brass': (0.85, 0.55, 0.12),
       'trousers': (0.04, 0.05, 0.07), 'boots': (0.02, 0.01, 0.006), 'rope': (0.36, 0.2, 0.08),
       'wood': (0.42, 0.24, 0.1), 'iron': (0.5, 0.52, 0.56), 'rag': (0.69, 0.05, 0.023), 'belt': (0.12, 0.06, 0.03), 'collar': (0.85, 0.82, 0.74)}
R = Rig('harp:', COL)
SX = 0.3
h = 2.0
B = body(h, SX, head=0.09, chest=0.096, waist=0.066, hips=0.076, depth=0.7, belly=0.0, hand=1.45, limb=0.7, fore=0.74, leg_r=0.66)
def F(name): return B.field(name)

# ---- the head: long and gaunt, a hooked nose, a drooping black moustache; a black knit cap and a long queue -------------
B.head(dict(open=0.45, grin=0.15, brow=0.55, eye=1.5, nose=1.6, jaw=1.15, ears=1.05, gaze=(-0.04, 0.0), browh=1.2))   # (pass 321) eyes and a snarl that read at the game camera
glare(B, tilt=0.45, lift=0.44)   # the cap's brim raised over them (pass 321: it sat on the eyes)
u = B.rh; hy = B.hy; hz = B.hz
def H(x, y, z): return v3((x * u, y * u + hy, hz + z * u))
sk = B.F['skin']
sk.add(chain([H(0, -0.92, 0.15), H(0, -1.22, -0.05), H(0, -1.22, -0.28)], [0.17 * u, 0.13 * u, 0.06 * u], 0.05 * u), 0.07 * u)   # the hooked nose
sk.add(ellipsoid(H(0, -0.55, -0.95), (0.6 * u, 0.55 * u, 0.42 * u)), 0.2 * u)                                                       # a long jaw
hr = F('hair')
for sx in (-1, 1):   # the moustache, drooping long past his jaw
    hr.add(chain([H(sx * 0.08, -1.02, -0.38), H(sx * 0.45, -0.98, -0.5), H(sx * 0.62, -0.85, -0.95), H(sx * 0.6, -0.78, -1.4)],
                 [0.15 * u, 0.13 * u, 0.09 * u, 0.04 * u], 0.03 * u), 0.03 * u)
hr.add(chain([H(0, 0.85, 0.1), H(0, 1.05, -0.7), H(0, 1.25, -1.8), H(0, 1.45, -3.0)], [0.3 * u, 0.22 * u, 0.17 * u, 0.1 * u], 0.04 * u), 0.08 * u)   # the queue
for t in (0.35, 0.6, 0.85): hr.add(sphere(lerp(H(0, 1.05, -0.7), H(0, 1.45, -3.0), t), 0.2 * u), 0.03 * u)                               # bound in knots
cap = F('cap')   # (pass 330, the judges on pass 321: "barely taller than the player") a whaler's sou'wester: a tall dented crown and a
# wide brim that drops long over his neck and queue behind and turns up short over his brows, so his head is a hat's shape
cap.add(ellipsoid(H(0, 0.06, 0.35), (1.02 * u, 1.04 * u, 0.95 * u)), 0.0)
cap.add(ellipsoid(H(0, 0.1, 0.95), (0.9 * u, 0.92 * u, 0.62 * u)), 0.25 * u)                                                     # the tall round crown
cap.sub(ellipsoid(H(0, -0.1, 1.7), (0.25 * u, 0.8 * u, 0.2 * u)), 0.1 * u)                                                      # its dent
cap.clip(Prim(lambda x, y, z: (hz + 0.38 * u - 0.3 * (y - hy)) - z, P(-9, -9, 9), P(9, 9, -9)), 0.02 * u)
def brim(x, y, z):   # a disc round the crown, wide at the back and the sides, its back edge drooping
    yy = (y - hy) / u; xx = x / u; rr = np.sqrt(xx * xx + yy * yy)
    R0 = 1.7 + 0.7 * np.clip(yy / 1.4, 0, 1) - 0.25 * np.clip(-yy / 1.2, 0, 1)
    zc = hz + u * (0.35 - 0.3 * yy - 0.3 * np.clip(rr - 1.0, 0, 2) * np.clip(yy + 0.6, 0, 2) + 0.12 * np.clip(-yy - 0.8, 0, 1))
    return np.maximum((rr - R0) * u, np.abs(z - zc) - 0.07 * u)
cap.add(Prim(brim, H(-2.6, -2.2, -1.4), H(2.6, 2.6, 1.2)), 0.08 * u)
R.put('head', 'skin', surface(sk, 150))
R.put('head', 'eye', surface(B.F['eye'], 64, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 120, 2, 1))
R.put('head', 'hair', surface(hr, 140)); R.put('head', 'cap', surface(cap, 110))
R.put('head', 'brass', TP.revolve('brass', [(0.3 * u, 0.06 * u), (0.38 * u, 0.0), (0.3 * u, -0.06 * u), (0.22 * u, 0.0)], c=tuple(H(-0.95, -0.1, -0.6)), axis=(0, -1, 0), seg=12, subd=0))   # a gold hoop
neck = F('neck'); neck.add(cone(P(0, 1.48, 0.0), P(0, 1.72, -0.01), 0.075, 0.068), 0.0)
R.put('neck', 'skin', surface(neck, 40))

# ---- the body: a striped sailor's shirt under a short open red jacket, the gold sash, a coil of line across him ----------
sh = F('shirt'); B.torso(sh, 0.012 * h); above_y(sh, 0.86); below_y(sh, 1.58)
for f in (sh,): f.clip(Prim(lambda x, y, z: np.abs(x) - 0.13, P(-9, -9, 9), P(9, 9, -9)))   # the strip the coat shows: a dark jersey
for f, slot, keep in ((sh, 'shirt', 110),):
    up, down = cut(surface(f, keep, 4, 2), P(0, WAIST, 0), (0, 0, 1)); R.put('chest', slot, up); R.put('spin', slot, down)
jk = F('jacket'); tr = B.torso_rows(0.03 * h)
# (pass 330) the jacket grown into a long whaler's coat to the shin, flared and open down the front: his silhouette a
# coat's, longer and heavier than the player's (the tails ride his hips, `skirt` in MODEL_DEFS.crewHarpooner)
jk.add(ellipse_loft(smooth_rows([(0.3, tr[1][1] * 1.9, tr[1][2] * 1.75, -0.03), (0.6, tr[1][1] * 1.42, tr[1][2] * 1.35, 0.0), (0.88, tr[1][1] * 1.12, tr[1][2] * 1.12, 0.0),
                                 (1.02, tr[1][1] * 1.08, tr[1][2] * 1.08, 0.0)] + [r for r in tr if r[0] > 1.06]), (P(-1, 0.26, 1), P(1, 2.0, -1))))
for s in (-1, 1): jk.add(sphere(P(s * SX * 0.92, 1.5, 0.0), 0.085), 0.06)
jk.add(cone(P(0, 1.48, -0.02), P(0, 1.68, -0.02), 0.13, 0.15), 0.03)                                     # a tall turned-up collar
def vent(x, y, z):   # (pass 334) the coat split up the back from the hem: two tails that swing apart
    return np.maximum(np.abs(x) - 0.03 * np.clip((0.78 - z) / 0.48, 0, 1) - 0.004, np.maximum(-y - 0.02, z - 0.78))
jk.sub(Prim(vent, P(-0.5, 0.2, 0.0), P(0.5, 0.8, -0.6)), 0.008)
def slit(x, y, z):
    w = 0.045 + 0.13 * np.clip((1.62 - z) / 0.9, 0, 1) ** 0.8
    return np.maximum(np.abs(x) - w, y + 0.03)
jk.sub(Prim(slit, P(-0.5, 0.35, 0.7), P(0.5, 1.75, 0.0)), 0.01)
up, down = cut(surface(jk, 170), P(0, WAIST + 0.06, 0), (0, 0, 1)); R.put('chest', 'jacket', up); R.put('spin', 'jacket', down)
# (pass 337, the judges on pass 334: "one flat yellow, no coat layers") the coat in layers that read at the game camera: its
# fronts turned back and faced in Brann's red down to the belt, a wide dark belt over it closing it at the waist with a big
# brass buckle, a pale shirt collar standing up inside the coat's, dark leather cuffs, and a quiver of spare irons on his back
def facing(x, y, z):
    w = 0.045 + 0.13 * np.clip((1.62 - z) / 0.9, 0, 1) ** 0.8
    return np.maximum(np.maximum(np.abs(np.abs(x) - (w + 0.04)) - 0.045, y + 0.02), np.maximum(1.08 - z, z - 1.6))
lp = jk.copy('stripe'); lp.a = lp.a - np.float32(0.01); lp.clip(Prim(facing, P(-0.6, 0.9, 0.6), P(0.6, 1.8, -0.6)), 0.004)
R.put('chest', 'stripe', surface(lp, 120))
bl = F('belt'); brows = B.torso_rows(0.05 * h); zb = WAIST + 0.02
bl.add(Prim(lambda x, y, z, base=ellipse_loft([(r[0], r[1] * 1.12, r[2] * 1.12, r[3]) for r in brows], (P(-1, 0.7, 1), P(1, 1.3, -1))):
            np.maximum(base(x, y, z), np.abs(z - zb) - 0.045), P(-0.6, zb - 0.1, 0.6), P(0.6, zb + 0.1, -0.6)), 0.0)
bl.sub(Prim(lambda x, y, z, base=ellipse_loft([(r[0], r[1] * 1.12 - 0.03, r[2] * 1.12 - 0.03, r[3]) for r in brows], (P(-1, 0.7, 1), P(1, 1.3, -1))):
            base(x, y, z), P(-0.6, zb - 0.12, 0.6), P(0.6, zb + 0.12, -0.6)), 0.0)
R.put('spin', 'belt', surface(bl, 90, 4, 2))
bzf = float(np.interp(zb, [r[0] for r in brows], [r[2] for r in brows])) * 1.12
bk = F('buckle'); bk.add(rbox(v3(P(0, zb, bzf + 0.01)), (0.065, 0.02, 0.06), rad=0.012), 0.0); bk.sub(rbox(v3(P(0, zb, bzf + 0.01)), (0.035, 0.05, 0.03), rad=0.006), 0.0)
R.put('spin', 'brass', surface(bk, 50, 2, 1))
cl = F('collar'); cl.add(cone(P(0, 1.5, 0.0), P(0, 1.63, -0.01), 0.105, 0.098), 0.02); cl.sub(cone(P(0, 1.46, 0.0), P(0, 1.68, -0.01), 0.08, 0.074), 0.0)
cl.clip(Prim(lambda x, y, z: y - 0.02, P(-1, 1.3, 1), P(1, 1.8, -1)), 0.0)   # the front half: the coat's own collar stands behind it
R.put('chest', 'collar', surface(cl, 60, 2, 1))
qv = F('quiver')   # a leather quiver slung across his back, mouth over his right shoulder, two spare irons standing out of it
q0, q1 = P(0.16, 0.95, -0.2), P(-0.2, 1.72, -0.2)
qv.add(cone(q0, q1, 0.055, 0.065), 0.0); qv.add(cone(lerp(q0, q1, 0.96), lerp(q0, q1, 1.02), 0.075, 0.075), 0.01)
qv.add(Prim(lambda x, y, z, base=ellipse_loft(B.torso_rows(0.05 * h), (P(-1, 0.8, 1), P(1, 1.7, -1))):
            np.maximum(base(x, y, z), np.abs(z - (1.32 - 0.62 * x)) - 0.028), P(-0.6, 0.85, 0.5), P(0.6, 1.75, -0.5)), 0.0)   # its strap round him
qv.sub(Prim(lambda x, y, z, base=ellipse_loft(B.torso_rows(0.03 * h), (P(-1, 0.8, 1), P(1, 1.7, -1))): base(x, y, z), P(-0.6, 0.8, 0.5), P(0.6, 1.8, -0.5)), 0.0)
R.put('chest', 'belt', surface(qv, 110, 4, 2))
for dx, dz in ((0.0, 0.0), (0.05, 0.03)):
    a = lerp(q0, q1, 0.8) + np.array((dx, 0, 0)); b = q1 + (q1 - q0) * 0.12 + np.array((dx + 0.02, 0, dz))   # the tips stay under his hat's crown (tests/corvel-foe-figures.cjs: the Brute a head over him)
    R.put('chest', 'wood', TP.tube('wood', [tuple(a), tuple(b)], [0.022, 0.02], seg=6, subd=0))
    d = (b - a) / np.linalg.norm(b - a); side = np.cross(d, (0, 0, 1)); side = side / (np.linalg.norm(side) or 1)
    R.put('chest', 'iron', TP.blade('iron', [tuple(b + d * 0.035 * i) for i in range(6)], [0.015, 0.06, 0.07, 0.05, 0.025, 0.002], tuple(side), thick=0.02))
bt = F('brass')
for s in (-1, 1):
    for z in (1.18, 1.32, 1.46):
        ry = float(np.interp(z, [r[0] for r in tr], [r[2] for r in tr]))
        bt.add(sphere(P(s * 0.075 * (1 + (1.6 - z)), z, ry * 0.97), 0.018), 0.0)                        # gold buttons down each lapel
R.put('chest', 'brass', surface(bt, 60, 2, 1))
sa = F('sash'); srows = B.torso_rows(0.04 * h); z = 0.95
sa.add(band(srows, z, 0.055))
rx = float(np.interp(z, [r[0] for r in srows], [r[1] for r in srows])); xt = rx * 0.78    # the knot on his left hip
sa.add(sphere(v3((xt, -rx * 0.5, z)), 0.05), 0.03)
sa.add(chain([v3((xt, -rx * 0.55, z)), v3((xt * 1.1, -rx * 0.58, z - 0.17)), v3((xt * 1.14, -rx * 0.5, z - 0.32))], [0.045, 0.05, 0.035], 0.03), 0.03)
R.put('spin', 'sash', surface(sa, 110))
# (pass 334) Brann's red at his throat: a kerchief knotted under the jaw, its two ends flying over the coat's front
sc = F('rag'); nrows = B.torso_rows(0.03 * h)
sc.add(cone(P(0, 1.5, -0.01), P(0, 1.6, -0.015), 0.1, 0.085), 0.02)
sc.add(sphere(P(0.02, 1.5, 0.1), 0.045), 0.02)
sc.add(ellipsoid(P(0, 1.43, 0.115), (0.085, 0.035, 0.085)), 0.03)   # the kerchief's bib over the jersey
sc.add(chain([v3(P(0.02, 1.5, 0.1)), v3(P(0.06, 1.38, 0.16)), v3(P(0.1, 1.24, 0.17))], [0.04, 0.035, 0.015], 0.01), 0.02)
sc.add(chain([v3(P(0.0, 1.5, 0.1)), v3(P(-0.04, 1.4, 0.15)), v3(P(-0.05, 1.3, 0.16))], [0.035, 0.03, 0.012], 0.01), 0.02)
R.put('chest', 'rag', surface(sc, 90))
# the harpoon line, coiled and slung from his left shoulder to his right hip: a thick hoop round him and the coil's turns at his hip
rp = F('rope'); lrows = B.torso_rows(0.05 * h)
loft = ellipse_loft(lrows, (P(-1, 0.8, 1), P(1, 1.7, -1)))
rp.add(Prim(lambda x, y, z: np.maximum(loft(x, y, z), np.abs(z - (1.22 + 0.55 * x)) - 0.032), P(-0.6, 0.85, 0.5), P(0.6, 1.7, -0.5)), 0.0)
rp.sub(Prim(lambda x, y, z: ellipse_loft(B.torso_rows(0.022 * h), (P(-1, 0.8, 1), P(1, 1.7, -1)))(x, y, z), P(-0.6, 0.8, 0.5), P(0.6, 1.7, -0.5)), 0.0)
for i, a in enumerate((0.0, 0.5, 1.0)):   # the coil hanging at his right hip
    c = P(-0.2 - 0.01 * i, 0.9 - 0.02 * i, 0.06 + 0.01 * i)
    ring = [Vector(c) + Vector((0.0, 0.0, 0.0)) + Vector((0, math.sin(t) * 0.09, math.cos(t) * 0.12)) for t in np.linspace(0, math.tau, 13)]
    for p0, p1 in zip(ring, ring[1:]): rp.add(cone(tuple(p0), tuple(p1), 0.022, 0.022), 0.01)
R.put('chest', 'rope', surface(rp, 190, 4, 2))

# the harpoon line's reel at his left hip, on the sash: a wooden drum wound thick with line between iron cheeks, a crank
R.put('spin', 'wood', TP.revolve('wood', [(0.0, -0.09), (0.06, -0.09), (0.06, 0.09), (0.0, 0.09)], c=tuple(P(0.33, 0.86, 0.0)), axis=(1, 0, 0), seg=10, subd=0))
R.put('spin', 'rope', TP.revolve('rope', [(0.06, -0.075), (0.115, -0.07), (0.125, 0.0), (0.115, 0.07), (0.06, 0.075)], c=tuple(P(0.33, 0.86, 0.0)), axis=(1, 0, 0), seg=12, subd=0))
for dx in (-0.09, 0.09):
    R.put('spin', 'iron', TP.revolve('iron', [(0.0, -0.012), (0.15, -0.012), (0.15, 0.012), (0.0, 0.012)], c=tuple(P(0.33 + dx, 0.86, 0.0)), axis=(1, 0, 0), seg=10, subd=0))
R.put('spin', 'iron', TP.tube('iron', [P(0.43, 0.86, 0.0), P(0.46, 0.86, 0.0), P(0.46, 0.76, 0.06), P(0.5, 0.76, 0.06)], [0.016, 0.016, 0.016, 0.02], seg=6, subd=1))   # the crank

# ---- the arms: long red sleeves to bare forearms, big knuckled fists closed round the haft -------------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k); B.arm(sl, k, 0.014 * h, to=0.58)
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.02)), 0.085), 0.05)
    split(R, surface(sl, 140), EL, 'arm' + bone, 'elbow' + bone, 'jacket', overlap=0.07)
    cf = F('cuff' + k); cf.add(cone(lerp(B.arms[k]['el'], B.arms[k]['fist'], 0.28), lerp(B.arms[k]['el'], B.arms[k]['fist'], 0.46), 0.072, 0.082), 0.01)   # (pass 337) a dark leather cuff
    R.put('elbow' + bone, 'belt', surface(cf, 60, 2, 1))
    hand = F('hand' + k); B.arm(hand, k, 0.0, upper=False); B.fist(hand, k)
    below_y(hand, 1.14)
    R.put('elbow' + bone, 'skin', surface(hand, 100))

# ---- the legs: wide sea-green sailor's trousers to the shin, black boots --------------------------------------------------
seat = F('seat'); rows = B.torso_rows(0.02 * h)
seat.add(ellipse_loft(smooth_rows([(0.8, rows[0][1] * 1.05, rows[0][2] * 1.05, 0.0), (0.9, rows[1][1] * 1.04, rows[1][2] * 1.04, 0.0), (0.98, rows[1][1], rows[1][2], 0.0)]),
                      (P(-1, 0.78, 1), P(1, 1.0, -1))))
R.put('spin', 'trousers', surface(seat, 80))
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    tl = F('leg' + k); B.leg(tl, k, 0.022 * h, to=0.62)
    tl.add(cone(lerp(B.hipj[k], B.ank[k], 0.42), lerp(B.hipj[k], B.ank[k], 0.66), 0.085, 0.115), 0.03)   # wide bells to the shin
    split(R, surface(tl, 140), KNEE, 'leg' + bone, 'knee' + bone, 'trousers', overlap=0.07)
    bo = F('boot' + k); B.boot(bo, k, top=0.6, size=1.35, cuff=0.012 * h)
    R.put('knee' + bone, 'boots', surface(bo, 100))

# ---- the harpoon (the weapon bone): along +z through the right fist ------------------------------------------------------
BX, BY = -SX, WR - 0.045
def W(z, dy=0.0, dx=0.0): return tuple(P(BX + dx, BY + dy, z))
BUTT, SOCK, TIP = -0.8, 1.42, 1.95   # (pass 334) longer: past his hat when he holds it up
R.put('weapon', 'wood', TP.tube('wood', [W(z) for z in np.linspace(BUTT, SOCK + 0.02, 7)], [0.04, 0.042, 0.043, 0.043, 0.042, 0.04, 0.038], seg=10, subd=1))
R.put('weapon', 'iron', TP.revolve('iron', [(0.0, 0.0), (0.03, 0.01), (0.03, 0.07), (0.0, 0.08)], c=W(BUTT - 0.06), axis=tuple(P(0, 0, 1)), seg=10, subd=1))   # the butt's iron cap
R.put('weapon', 'iron', TP.revolve('iron', [(0.042, 0.0), (0.046, 0.03), (0.034, 0.12), (0.02, 0.2), (0.017, 0.32)], c=W(SOCK - 0.08), axis=tuple(P(0, 0, 1)), seg=10, subd=1))   # socket and shank
R.put('weapon', 'iron', TP.blade('iron', [W(SOCK + 0.22 + 0.045 * i) for i in range(9)], [0.02, 0.09, 0.13, 0.12, 0.1, 0.075, 0.05, 0.025, 0.003], tuple(P(0, 1, 0)), thick=0.026))   # the head
for s in (-1, 1):   # two barbs swept back from the head's base
    R.put('weapon', 'iron', TP.tube('iron', [W(SOCK + 0.3, dy=0.0), W(SOCK + 0.22, dy=0.11 * s), W(SOCK + 0.08, dy=0.2 * s)], [0.032, 0.022, 0.006], seg=6, subd=1))
from sdf_sculpt import Grid
lo, hi = np.array(P(BX - 0.12, BY - 0.25, SOCK - 0.5)), np.array(P(BX + 0.12, BY + 0.1, SOCK))
rg = Field(Grid(np.minimum(lo, hi) - 0.03, np.maximum(lo, hi) + 0.03, 0.006), 'rag')   # a red rag knotted under the socket, its ends flying (its own grid: out past the body's)
rg.add(ellipsoid(v3(W(SOCK - 0.12)), (0.05, 0.05, 0.05)), 0.0)
rg.add(chain([v3(W(SOCK - 0.12)), v3(W(SOCK - 0.25, dy=-0.1)), v3(W(SOCK - 0.38, dy=-0.12, dx=0.03))], [0.04, 0.03, 0.012], 0.01), 0.02)
R.put('weapon', 'rag', surface(rg, 70, 2, 1))
R.put('weapon', 'rope', TP.tube('rope', [W(SOCK - 0.05), W(SOCK - 0.3, dy=-0.06), W(SOCK - 0.7, dy=-0.1), W(0.15, dy=-0.06)], [0.012, 0.012, 0.012, 0.012], seg=6, subd=1))   # the line tied on at the socket
for z in (0.0, 0.55):   # wraps where his hands go
    R.put('weapon', 'rope', TP.revolve('rope', [(0.04, 0.06), (0.044, 0.03), (0.045, 0.0), (0.044, -0.03), (0.04, -0.06)], c=W(z), axis=tuple(P(0, 0, 1)), seg=10, subd=1))

CAP = {'head': {'brass': 60}, 'spin': {'wood': 40, 'iron': 70, 'belt': 50, 'brass': 24}, 'weapon': {'iron': 120, 'wood': 90, 'rope': 80},
       'chest': {'stripe': 60, 'collar': 30, 'belt': 60, 'iron': 40, 'wood': 20, 'rope': 140}, 'elbowL': {'belt': 24}, 'elbowR': {'belt': 24}}   # (pass 337) the new layers inside his 3,800
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        each = max(30, cap // len(obs))
        for o in obs: decimate(o, each)
for obs in R.parts.values():   # (pass 337) a little off every big piece: the new layers inside his 3,800 (tests/corvel-foe-figures.cjs)
    for o in obs:
        n = toon_rig.tris(o)
        if n > 120: decimate(o, int(n * 0.9))
names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
