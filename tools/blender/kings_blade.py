# The King's Blade, the navy's finest (STORY.md 5): Frostgate's champion. Pass 291 (the boss rework, Aleix 2026-12-04:
# "make them scary like the old elden ring bosses"): the navy ace kept (royal-blue coat, gold, bicorne, sword and round
# shield) and drawn as a duellist you fear: a pale steel duelling mask with a fixed calm face and ice-blue eye slits, a
# tall bicorne with a white plume, a steel cuirass over the coat, a great layered pauldron on the shield shoulder (the
# right keeps a gold epaulette: he is lopsided on purpose), a torn red cape from that shoulder, a long coat torn at the
# hem, a steel vambrace and black gloves, steel knee cops, a long sword with a swept gold hilt, a big shield with a gold
# seven-pointed star. Made the game's model by tools/blender/toon_rig.py: one rigid piece per bone of js/rig.js's
# skeleton at scale 1 (MODEL_DEFS.kingsBlade), named kingsBlade:<bone>__<slot>.
# Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# shoulders x +-SX, y 1.55, elbows y 1.25, wrists y .95; hips x +-.15, y .9, knees y .45.
# The sword (the weapon bone): its grip through the right fist along +z (forward), the edges up and down (every key pose
# and hitbox holds). The shield (elbowL): held by its centre grip, its face along the forearm away from the elbow.
# The rime (`frost`, hidden until his second phase reveals it): ice over the shield, the pauldron and the bicorne.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- kings_blade --export; node tools/pack-baked.cjs kings-blade
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon, toon_rig): importlib.reload(m)
from sdf_sculpt import Grid, Field, v3, nrm, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim, frame, noise
from toon import Body, lerp, smooth_rows
from toon_rig import P, Rig, surface, cut, band, decimate
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'mask': (0.36, 0.4, 0.47), 'eye': (0.6, 0.95, 1.0), 'dark': (0.01, 0.012, 0.02), 'hair': (0.03, 0.025, 0.03), 'hat': (0.02, 0.02, 0.025),
       'coat': (0.04, 0.07, 0.26), 'trim': (0.55, 0.05, 0.05), 'gold': (1.0, 0.72, 0.12), 'trousers': (0.03, 0.035, 0.1),
       'boots': (0.015, 0.012, 0.012), 'steel': (0.32, 0.36, 0.43), 'plume': (0.9, 0.94, 1.0), 'shield': (0.06, 0.12, 0.42),
       'back': (0.08, 0.06, 0.05), 'blade': (0.9, 0.95, 1.0), 'grip': (0.1, 0.05, 0.03), 'frost': (0.5, 0.78, 0.98), 'fur': (0.16, 0.14, 0.13)}
R = Rig('kingsBlade:', COL)
SX, EL, WR, FY = 0.39, 1.25, 0.95, 0.93
h = 2.0
B = Body(dict(h=h, head=0.07, neck=0.026, hy=0.0, legs=0.46, shz=0.795, sw=0.185, chest=0.16, waist=0.085, hips=0.095, depth=0.74,
              hand=1.4, limb=0.92, fore=1.0, leg_r=0.74, belly=0.0,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(0, -1, 0))},
              stance=0.08, feet={'r': P(-0.16, 0.06, 0.0), 'l': P(0.16, 0.06, 0.0)}), roles=('mask', 'eye', 'dark'), extra=(0.24, 0.2, 0, 0.24, 0.2, 0.2))
def F(name): return B.field(name)
from mathutils import Vector
def hit(obs, origin, direction):
    """Where a ray from `origin` (Blender space) first meets any of the objects, or None."""
    best = None
    for o in obs:
        if o is None: continue
        ok, loc, nor, _ = o.ray_cast(Vector(origin), Vector(direction))
        if ok and (best is None or (loc - Vector(origin)).length < (best[0] - Vector(origin)).length): best = (loc, nor)
    return best
def small(name, lo, hi, vox=0.004):
    """A field on its own small grid (game-space box lo..hi), so a prop never costs a whole-body grid."""
    a, b = P(*lo), P(*hi)
    return Field(Grid(np.minimum(a, b), np.maximum(a, b), vox), name)
def Wv(p): return tuple(float(x) for x in p)
def torn(n, depth, seed=0.0):
    """A ragged hem's height offset round the body: a few deep tears among small ones (angle in, 0..depth out)."""
    def f(x, y):
        a = np.arctan2(x, y)
        t = 0.5 + 0.5 * np.sin(a * n + seed) * np.abs(np.sin(a * n * 0.5 + 1.3 * seed))
        return depth * (np.abs(((a * n * 1.7 + seed) % 2.0) - 1.0) * 0.6 + t * 0.4)
    return f

# ---- the head: a pale steel duelling mask, a calm fixed face with deep sockets and ice-blue slits; black hair in a queue
u = B.rh; hz = B.hz; hy = B.hy
def H(x, y, z): return v3((x * u, y * u + hy, hz + z * u))
mk = B.F['mask']; ey = B.F['eye']; so = F('sockets')
mk.add(ellipsoid(H(0, -0.05, 0.12), (0.84 * u, 0.88 * u, 1.0 * u)), 0.0)            # the skull under the mask
mk.add(ellipsoid(H(0, -0.3, -0.45), (0.66 * u, 0.66 * u, 0.78 * u)), 0.3 * u)        # a long face, one mass
mk.add(ellipsoid(H(0, -0.55, -1.02), (0.3 * u, 0.3 * u, 0.26 * u)), 0.22 * u)        # a narrow pointed chin
mk.add(rbox(H(0, -0.82, 0.36), (0.62 * u, 0.14 * u, 0.1 * u), frame((0, -1, 0.1)), rad=0.07 * u), 0.08 * u)   # a heavy straight brow
mk.add(chain([H(0, -0.92, 0.3), H(0, -1.02, -0.05), H(0, -1.06, -0.3)], [0.1 * u, 0.12 * u, 0.1 * u]), 0.05 * u)   # a long hard nose
for sx in (-1, 1):
    mk.add(ellipsoid(H(sx * 0.46, -0.72, -0.12), (0.2 * u, 0.12 * u, 0.12 * u)), 0.1 * u)    # high cheekbones
    mk.sub(ellipsoid(H(sx * 0.5, -0.72, -0.48), (0.18 * u, 0.16 * u, 0.2 * u)), 0.12 * u)    # hollow cheeks under them
    c = H(sx * 0.33, -0.86, 0.14)
    mk.sub(ellipsoid(c, (0.22 * u, 0.2 * u, 0.15 * u), frame((0, -1, 0), (math.cos(0.3 * sx), 0, -math.sin(0.3 * sx)))), 0.04 * u)   # deep sockets, slanted down to the nose
    ey.add(ellipsoid(c + v3((0, -0.05 * u, 0.0)), (0.2 * u, 0.08 * u, 0.065 * u), frame((0, -1, 0), (math.cos(0.32 * sx), 0, -math.sin(0.32 * sx)))), 0.0)   # the slit, cold light
    so.add(ellipsoid(c + v3((0, 0.05 * u, 0.0)), (0.24 * u, 0.12 * u, 0.17 * u), frame((0, -1, 0), (math.cos(0.3 * sx), 0, -math.sin(0.3 * sx)))), 0.03 * u)   # (pass 434) the socket black round it, so the eye reads at the game camera
mk.sub(rbox(H(0, -0.9, -0.62), (0.24 * u, 0.12 * u, 0.012 * u), frame((0, -1, 0)), rad=0.01 * u), 0.01 * u)   # a thin closed mouth
mk.sub(chain([H(0.12, -0.84, -0.95), H(0.2, -0.9, -0.3), H(0.36, -0.86, 0.25)], [0.018 * u] * 3), 0.01 * u)   # an old cut across the mask, his left cheek
R.put('head', 'mask', surface(mk, 760, 10, 6))
R.put('head', 'eye', surface(ey, 120, 2, 1))
R.put('head', 'dark', surface(so, 160, 2, 1))
hair = F('hair')
hair.add(ellipsoid(H(0, 0.28, 0.25), (0.92 * u, 0.82 * u, 0.9 * u)), 0.1 * u)        # black hair close behind the mask
hair.add(chain([H(0, 0.75, -0.2), H(0, 0.95, -0.8), H(0, 0.98, -1.5)], [0.22 * u, 0.18 * u, 0.12 * u]), 0.12 * u)   # the queue, tied
hair.clip(Prim(lambda x, y, z: (-0.62 * u - hy) - y + 0.0 * x, v3((-9, -9, -9)), v3((9, 9, 9))), 0.03 * u)   # nothing over the mask's face
R.put('head', 'hair', surface(hair, 280))
R.put('head', 'trim', TP.tube('trim', [Wv(H(-0.14, 0.92, -0.72)), Wv(H(0, 0.98, -0.75)), Wv(H(0.14, 0.92, -0.72))], [0.05 * u] * 3, seg=8, subd=0))   # the queue's red ribbon
# the bicorne, worn athwart, tall and wide: a half-lens across his head, both flaps standing up, a gold edge, a white plume
HC = v3((0, hy + 0.08 * u, hz + 0.36 * u)); RX, RY, RZ = 2.0 * u, 1.05 * u, 1.45 * u
hat = small('hat', (-RX * 1.1, hz + 0.2 * u - 0.12, -RY * 1.3), (RX * 1.1, hz + 1.7 * u, RY * 1.3), 0.004)
def bicorne(x, y, z):
    xx, yy, zz = (x - HC[0]) / RX, (y - HC[1]) / (RY * (1 - 0.6 * np.clip(((x - HC[0]) / RX) ** 2, 0, 1))), (z - HC[2]) / RZ
    shell = (np.sqrt(xx * xx + yy * yy + zz * zz) - 1) * min(RX, RY, RZ)
    return np.maximum(shell, HC[2] - z)
hat.add(Prim(bicorne, HC - v3((RX, RY, 0.02)), HC + v3((RX, RY, RZ))))
hat.sub(ellipsoid(HC + v3((0, 0, RZ * 1.02)), (RX * 0.5, RY * 0.12, RZ * 0.14)), 0.03 * u)   # the dip along its crest
R.put('head', 'hat', surface(hat, 520))
crest = [HC + v3((RX * math.sin(t) * 0.985, 0, RZ * math.cos(t) * 0.97 - 0.02 * u * (1 - abs(math.sin(t))))) for t in np.linspace(-1.35, 1.35, 15)]
for side in (-1, 1):   # the gold edge down each flap's rim, front and back
    pts = [tuple(p + v3((0, side * RY * 0.18 * math.sqrt(max(0.0, 1 - (p[0] / RX) ** 2)), 0))) for p in crest]
    R.put('head', 'gold', TP.tube('gold', pts, [0.013] * len(pts), seg=6, subd=0))
ck = HC + v3((0.45 * u, -RY * 0.6, RZ * 0.45))
R.put('head', 'gold', TP.revolve('gold', [(0.0, 0.014), (0.075, 0.01), (0.085, 0.0), (0.0, -0.004)], c=tuple(ck), axis=(0, -1, 0.3), seg=14, subd=1))   # the cockade
for k, (dx, dz, ln) in enumerate([(0.2, 0.0, 1.0), (0.32, 0.1, 0.85), (0.08, 0.05, 0.9), (0.42, 0.22, 0.7)]):   # the white plume, swept back off the cockade
    p0 = ck + v3((0, 0.02, 0.02)); d = nrm(v3((dx, 0.55, 0.85 + dz)))
    pts = [p0 + d * ln * 0.34 * t + v3((0, 0.05 * t * t, -0.04 * t * t)) for t in np.linspace(0, 1, 6)]
    R.put('head', 'plume', TP.tube('plume', [Wv(p) for p in pts], [0.026, 0.045, 0.05, 0.042, 0.028, 0.006], seg=7, subd=0))
for k in range(5):   # rime along the hat's crest (his second phase)
    p = crest[2 + k * 2]; R.put('head', 'frost', TP.tube('frost', [Wv(p), Wv(p + v3((0, 0.01, 0.05)))], [0.016, 0.002], seg=5, subd=0))
neck = F('neckd'); neck.add(cone(P(0, 1.5, -0.005), P(0, 1.72, 0.0), 0.062, 0.054), 0.0)
R.put('neck', 'dark', surface(neck, 100))

# ---- the coat: royal blue, close over the chest, its skirts to the shin and torn at the hem, open in front --------------
coat = F('coat'); tr = B.torso_rows(0.016 * h); r0 = tr[1]
HEM, BELT = 0.15, 1.0   # (pass 434) a winter greatcoat to the ankle (was 0.34, to the shin)
rows = [(HEM - 0.06, r0[1] * 1.95, r0[2] * 1.75, -0.006), (0.4, r0[1] * 1.6, r0[2] * 1.45, -0.006), (0.66, r0[1] * 1.32, r0[2] * 1.25, -0.006), (0.92, r0[1] * 1.04, r0[2] * 1.04, 0.0)] + [r for r in tr if r[0] > 1.0]
coat.add(ellipse_loft(smooth_rows(rows), (P(-1.3, HEM - 0.08, 1.3), P(1.3, 2.0, -1.3))))
coat.add(ellipsoid((0, 0.004 * h, tr[-1][0] - 0.025 * h), (tr[-2][1] * 0.98, tr[-2][2] * 0.9, 0.05 * h)), 0.05 * h)
for s in (-1, 1): coat.add(sphere(P(s * SX * 0.95, 1.5, 0.0), 0.11), 0.08)
coat.add(ellipsoid(P(0, 1.3, 0.03), (0.2, 0.17, 0.14)), 0.08)
tear = torn(7, 0.13, 0.7)
coat.clip(Prim(lambda x, y, z: (HEM + tear(x, y)) - z, v3((-9, -9, -9)), v3((9, 9, 9))), 0.01)   # the ragged hem
def skirt_open(x, y, z):   # Blender space (z up, front at -y): the skirts part in front below the waist, wider to the hem
    w = 0.03 + 0.17 * np.clip((BELT - z) / (BELT - HEM), 0, 1) ** 0.7
    return np.maximum(np.abs(x) - w, np.maximum(y + 0.05, z - BELT))
coat.sub(Prim(skirt_open, P(-0.4, HEM - 0.1, 0.7), P(0.4, BELT + 0.02, -0.05)), 0.012)
coat.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - (0.01 + 0.05 * np.clip((0.78 - z) / (0.78 - HEM), 0, 1)), np.maximum(0.05 - y, z - 0.78)), P(-0.2, HEM - 0.1, -0.05), P(0.2, 0.8, -0.7)), 0.01)   # the back vent
ob = surface(coat, 2000, 12, 8)
up, down = cut(ob, P(0, BELT, 0), (0, 0, 1))
R.put('chest', 'coat', up); R.put('spin', 'coat', down)
col = F('collar'); col.add(cone(P(0, 1.53, -0.015), P(0, 1.7, -0.02), 0.11, 0.095), 0.0); col.sub(cone(P(0, 1.48, -0.015), P(0, 1.74, -0.02), 0.064, 0.064), 0.0)
col.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - 0.03, y + 0.05), P(-0.2, 1.4, 0.4), P(0.2, 1.8, 0.0)), 0.006)
R.put('chest', 'trim', surface(col, 200))
# (pass 434) a heavy fur mantle round his shoulders and back, open over the cuirass: the winter fortress, and a broad
# shape against the ice (the pass 291 judges: small and slim at the game camera)
fu = small('fur', (-SX - 0.3, 1.25, -0.5), (SX + 0.3, 1.95, 0.4), 0.006)
for k in range(26):
    a_ = math.tau * k / 26; sa, ca_ = math.sin(a_), math.cos(a_)
    if sa > 0.45: continue   # open in front, over the breastplate
    rr = 0.13 + 0.025 * math.sin(k * 2.7) + 0.03 * max(0.0, -sa)
    fu.add(sphere(P(ca_ * SX * 0.92, 1.58 + 0.02 * math.cos(k * 1.9) - 0.04 * abs(ca_), sa * 0.27 - 0.02), rr), 0.06)
fu.sub(cone(P(0, 1.4, -0.015), P(0, 1.9, -0.02), 0.1, 0.12), 0.02)   # the neck through it
fu.disp(lambda x, y, z: 0.022 * noise(x, y, z, 18.0, 5) + 0.01 * noise(x, y, z, 40.0, 9), (P(-1, 1.2, 0.5), P(1, 1.9, -0.5)))
R.put('chest', 'fur', surface(fu, 900, 6, 3))
# the steel cuirass over the coat's chest: a breastplate with a keel down its middle, gold-edged, belted at the waist
cu = F('cuirass'); cr = [(z, rx, ry, cy) for z, rx, ry, cy in B.torso_rows(0.03 * h) if z > 0.9]
cu.add(ellipse_loft(smooth_rows(cr), (P(-1, 0.98, 1), P(1, 1.62, -1))))
cu.add(ellipsoid(P(0, 1.3, 0.045), (0.21, 0.2, 0.16)), 0.06)   # the plate's swell over the deep chest
for sx_ in (-1, 1): cu.add(ellipsoid(P(sx_ * 0.1, 1.36, 0.1), (0.13, 0.1, 0.1)), 0.04)   # (pass 434) two pectoral swells, the plate sculpted like a chest
cu.add(ellipsoid(P(0, 1.08, 0.07), (0.15, 0.09, 0.1)), 0.05)   # a narrower belly plate under them: a V, not a box
cu.add(chain([P(0, 1.42, 0.17), P(0, 1.28, 0.2), P(0, 1.08, 0.17)], [0.025, 0.03, 0.022]), 0.05)   # the keel down its middle
cu.clip(Prim(lambda x, y, z: np.maximum(y + 0.0, np.maximum(1.0 - z, z - (1.47 - 0.25 * np.abs(x)))), v3((-9, -9, -9)), v3((9, 9, 9))), 0.01)   # front half, a V at the neck
R.put('chest', 'steel', surface(cu, 520, 8, 4))
edge = []
for t in np.linspace(-1.2, 1.2, 15):   # the gold edge along the breastplate's V
    x = 0.2 * math.sin(t); z = 1.47 - 0.25 * abs(x); hp = hit(R.parts[('chest', 'steel')], v3((x, -0.6, z - 0.012)), (0, 1, 0))
    if hp: edge.append(Wv(np.array(hp[0]) + np.array((0, -0.004, 0))))
if len(edge) > 3: R.put('chest', 'gold', TP.tube('gold', edge, [0.012] * len(edge), seg=6, subd=0))
sh = F('sash'); srows = B.torso_rows(0.04 * h); sh.add(band(srows, BELT, 0.045))
sx_, sy_ = (float(np.interp(BELT, [r[0] for r in srows], [r[i] for r in srows])) for i in (1, 2))
kn = v3((sx_ * 0.8, -sy_ * 0.6, BELT)); sh.add(sphere(kn, 0.04), 0.02)
sh.add(chain([kn, kn + v3((0.02, -0.01, -0.14)), kn + v3((0.04, 0.0, -0.3))], [0.035, 0.04, 0.03], 0.02), 0.02)
R.put('spin', 'trim', surface(sh, 380))
pan = F('panel')   # the trousers seen between the skirts
pan.add(ellipse_loft(smooth_rows([(HEM + 0.12, r0[1] * 1.3, r0[2] * 1.25, -0.006), (0.75, r0[1] * 1.12, r0[2] * 1.08, -0.004), (0.98, r0[1] * 0.95, r0[2] * 0.95, 0.0)]),
                     (P(-1, HEM + 0.1, 1), P(1, 1.0, -1))))
pan.clip(Prim(lambda x, y, z: y + 0.04, P(-1, 0, 1), P(1, 2, -1)))
R.put('spin', 'trousers', surface(pan, 200))

# ---- the cape: torn red cloth from the shield shoulder across his back, longest on that side ---------------------------
ca = F('cape'); crow = [(z, rx * 1.28 + 0.05, ry * 1.4 + 0.06, cy + 0.01) for z, rx, ry, cy in B.torso_rows(0.03 * h)]
ca.add(ellipse_loft(smooth_rows([(0.08, crow[0][1] * 1.7, crow[0][2] * 1.6, 0.03), (0.42, crow[0][1] * 1.3, crow[0][2] * 1.35, 0.02)] + crow), (P(-1, 0.05, 1), P(1, 1.75, -1))))
ca.add(sphere(P(SX * 0.95, 1.52, 0.0), 0.15), 0.08)
ca.disp(lambda x, y, z: 0.018 * np.sin(np.arctan2(x, y) * 11.0) * np.clip((1.5 - z) / 1.0, 0, 1), (P(-1, 0.0, 1), P(1, 1.8, -1)))   # (pass 434) folds down the cape, deeper to the hem
toon.shell(ca, 0.012)
tc = torn(9, 0.12, 2.1)
ca.clip(Prim(lambda x, y, z: np.maximum(-y + 0.03 - 0.25 * np.clip(x, 0, 1),                     # the back, and round his left shoulder
                                         np.maximum((0.14 + 0.45 * np.clip(-x / 0.3, 0, 1) + tc(x, y)) - z, z - (1.62 - 0.3 * np.clip(-x / 0.3, 0, 1)))),
             v3((-9, -9, -9)), v3((9, 9, 9))), 0.01)
cape = surface(ca, 900, 10, 6)
cu_, cd_ = cut(cape, P(0, BELT, 0), (0, 0, 1))
R.put('chest', 'trim', cu_); R.put('spin', 'trim', cd_)

# ---- the arms: sleeves cut at the elbow; the right a red cuff, the left a steel vambrace; black gloves ----------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k); B.arm(sl, k, 0.016 * h, to=0.72)
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.035)), 0.1), 0.06)
    ob = surface(sl, 420)
    ob2 = ob.copy(); ob2.data = ob.data.copy(); bpy.context.scene.collection.objects.link(ob2)
    upo, _ = cut(ob, P(side * SX, EL, 0), (0, 0, 1)); _, downo = cut(ob2, P(side * SX, EL + 0.07, 0), (0, 0, 1))
    R.put('arm' + bone, 'coat', upo); R.put('elbow' + bone, 'coat', downo)
    cf = F('cuff' + k)
    if k == 'r':
        cf.add(cone(lerp(el, fs, 0.5), lerp(el, fs, 0.74), 0.085, 0.105), 0.01); cf.sub(cone(lerp(el, fs, 0.6), lerp(el, fs, 0.76), 0.04, 0.05), 0.0)
        R.put('elbow' + bone, 'trim', surface(cf, 160))
    else:
        cf.add(cone(lerp(el, fs, 0.18), lerp(el, fs, 0.78), 0.075, 0.09), 0.01)
        for t in (0.35, 0.55): cf.add(cone(lerp(el, fs, t - 0.02), lerp(el, fs, t + 0.02), 0.095, 0.095), 0.008)   # two raised ribs
        cf.add(ellipsoid(lerp(el, fs, 0.05) + v3((0.02, 0.02, 0)), (0.075, 0.07, 0.06)), 0.03)   # the elbow cop
        R.put('elbow' + bone, 'steel', surface(cf, 260))
    hand = F('hand' + k); B.arm(hand, k, 0.0, upper=False); B.fist(hand, k)
    hand.clip(Prim(lambda x, y, z: z - (EL - 0.15), P(-1, 0, 1), P(1, 3, -1)))
    R.put('elbow' + bone, 'boots', surface(hand, 300))

# the shield shoulder: a great pauldron of three steel lames and a raised neck guard, gold-edged (his left, x > 0)
s = 1
top = hit(R.parts[('chest', 'coat')] + R.parts[('armL', 'coat')], P(SX - 0.02, 2.2, -0.01), (0, 0, -1))
c0 = np.array(top[0]) + np.array((0, 0, 0.02))
pa = small('pa', (SX - 0.3, 1.2, -0.3), (SX + 0.3, 1.95, 0.3), 0.0035)
for i, (dz, rr) in enumerate([(0.05, 1.0), (-0.05, 0.96), (-0.14, 0.9)]):   # three lames, each lower one further out, overlapping like scales
    cc = c0 + v3((0.035 + 0.045 * i, 0, dz))
    lame = Field(pa.g, 'lame'); lame.add(ellipsoid(cc, (0.18 * rr, 0.175 * rr, 0.11)), 0.0); toon.shell(lame, 0.014)
    lame.clip(Prim(lambda x, y, z, cz=cc[2]: (cz - 0.01) - z, v3((-9, -9, -9)), v3((9, 9, 9))), 0.004)
    pa.merge(lame, 0.0)
ng = Field(pa.g, 'neckguard'); ng.add(ellipsoid(c0 + v3((-0.07, 0, 0.1)), (0.05, 0.16, 0.15)), 0.0); toon.shell(ng, 0.012)
ng.clip(Prim(lambda x, y, z: np.maximum((c0[0] - 0.07) - x, (c0[2] + 0.05) - z), v3((-9, -9, -9)), v3((9, 9, 9))), 0.004)   # a curved plate standing up beside his jaw
pa.merge(ng, 0.006)
R.put('chest', 'steel', surface(pa, 760, 6, 3))
for i, (dz, rr) in enumerate([(0.05, 1.0), (-0.05, 0.96), (-0.14, 0.9)]):   # gold along each lame's lower edge
    cc = c0 + v3((0.035 + 0.045 * i, 0, dz - 0.004))
    pts = [Wv(cc + v3((0.185 * rr * math.cos(t), 0.18 * rr * math.sin(t), 0))) for t in np.linspace(-1.9, 1.9, 13)]
    R.put('chest', 'gold', TP.tube('gold', pts, [0.011] * len(pts), seg=6, subd=0))
for k in range(7):   # rime on the pauldron (his second phase)
    a = -1.2 + 2.4 * k / 6; q = c0 + v3((0.06 + 0.1 * math.cos(a), 0.12 * math.sin(a), 0.06))
    R.put('chest', 'frost', TP.tube('frost', [Wv(q), Wv(q + v3((0.03 * math.cos(a), 0.03 * math.sin(a), 0.06)))], [0.02, 0.002], seg=5, subd=0))
# the sword shoulder: a gold epaulette, a heavy fringe round its outer edge
s = -1
hp = hit(R.parts[('chest', 'coat')] + R.parts[('armR', 'coat')], P(-(SX - 0.03), 2.2, -0.01), (0, 0, -1))
c1 = np.array(hp[0]) + np.array((0, 0, 0.012))
ep = small('ep', (-SX - 0.16, 1.45, -0.16), (-SX + 0.16, 1.85, 0.16), 0.003)
ep.add(ellipsoid(c1, (0.105, 0.09, 0.028)), 0.0); ep.add(ellipsoid(c1 + v3((0.07, 0, 0.0)), (0.04, 0.035, 0.022)), 0.02)
R.put('chest', 'gold', surface(ep, 140, 4, 2))
fr = []
for i in range(11):
    t = -1.6 + 3.2 * i / 10; d = v3((s * math.cos(t), math.sin(t), 0))
    p0 = c1 + v3((d[0] * 0.095, d[1] * 0.082, -0.01)); fr.append(p0)
    R.put('chest', 'gold', TP.tube('gold', [Wv(p0), Wv(p0 + v3((d[0] * 0.02, d[1] * 0.012, -0.08)))], [0.013, 0.011], seg=5, subd=0))
R.put('chest', 'gold', TP.tube('gold', [Wv(p) for p in fr], [0.014] * len(fr), seg=6, subd=0))

# ---- legs: dark navy trousers, black knee boots with steel knee cops -------------------------------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    th = F('thigh' + k); B.leg(th, k, 0.006 * h, to=0.55)
    R.put('leg' + bone, 'trousers', surface(th, 200))
    bo = F('boot' + k); B.boot(bo, k, top=1.0, size=1.32, cuff=0.03 * h)   # (pass 434) bigger, a folded cuff: the judges read stumps
    bo.clip(Prim(lambda x, y, z: z - 0.5, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'boots', surface(bo, 360))
    kc = F('cop' + k); kp = B.knee[k] + v3((0, -0.055, 0.01))
    kc.add(ellipsoid(kp, (0.065, 0.04, 0.075)), 0.0); kc.add(cone(kp + v3((0, 0.0, -0.02)), kp + v3((0, -0.03, -0.01)), 0.02, 0.004), 0.01)
    R.put('knee' + bone, 'steel', surface(kc, 110, 4, 2))

# ---- the sword (weapon bone): long and straight, a swept gold hilt with a knuckle bow ---------------------------------
c, a, fd, palm = B.grip['r']; s = B.hs['r']
R.put('weapon', 'grip', TP.tube('grip', [Wv(c - a * 0.085 * s), Wv(c + a * 0.075 * s)], [0.018 * s, 0.017 * s], seg=10, subd=1))
pom = c - a * 0.105 * s
R.put('weapon', 'gold', TP.revolve('gold', [(0, 0.022 * s), (0.022 * s, 0.014 * s), (0.028 * s, 0), (0.018 * s, -0.016 * s), (0, -0.022 * s)], c=Wv(pom), axis=Wv(a), seg=14, subd=1))   # the pommel
g0 = c + a * 0.09 * s
R.put('weapon', 'gold', TP.tube('gold', [Wv(g0 + fd * 0.15 - a * 0.03), Wv(g0 + fd * 0.07), Wv(g0), Wv(g0 - fd * 0.07), Wv(g0 - fd * 0.15 + a * 0.04)], [0.013, 0.017, 0.022, 0.017, 0.012], seg=10, subd=1))   # the swept cross-guard
bow = [g0 - fd * 0.02 - palm * 0.02, g0 - a * 0.03 - palm * 0.075, c - palm * 0.085, pom + a * 0.02 - palm * 0.05, pom + a * 0.01]
R.put('weapon', 'gold', TP.tube('gold', [Wv(p) for p in bow], [0.012, 0.011, 0.011, 0.011, 0.012], seg=8, subd=1))   # the knuckle bow
L, wB = 1.18, 0.07
pts, wid = [], []
for i in range(13):
    t = i / 12; pts.append(Wv(g0 + a * (0.012 + L * t)))
    wid.append(wB * (1.0 - 0.5 * t) * (1 - t ** 6) + 0.003)
def dblade(pts, widths, side, thick):
    """A straight double-edged blade along points: a diamond section (both edges along `side`), closed at both ends."""
    import bmesh
    bm = bmesh.new(); rows = []; side = Vector(side).normalized()
    for i, p in enumerate(pts):
        p = Vector(p); t = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
        sv = (side - t * side.dot(t)).normalized(); nv = t.cross(sv).normalized(); w = widths[i]; th = thick * min(1.0, w / 0.02)
        rows.append([bm.verts.new(p + sv * w), bm.verts.new(p + nv * th), bm.verts.new(p - sv * w), bm.verts.new(p - nv * th)])
    for r0, r1 in zip(rows, rows[1:]):
        for k in range(4): bm.faces.new((r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]))
    bm.faces.new(list(reversed(rows[0]))); bm.faces.new(rows[-1])
    return TP.mesh_from(bm, 'blade', 0, 1)
R.put('weapon', 'blade', dblade(pts, wid, Wv(fd), 0.009))

# ---- the shield (elbowL): big, round, gold-rimmed, a gold seven-pointed star round a spiked boss ----------------------
c, a, fd, palm = B.grip['l']; s = B.hs['l']
n = fd; RS = 0.37; disc = c + n * 0.07
DOME = [(0, 0.115), (RS * 0.25, 0.104), (RS * 0.45, 0.084), (RS * 0.62, 0.06), (RS * 0.78, 0.034), (RS * 0.86, 0.018)]   # (pass 434) a deep dome, not a flat disc (the figure judges)
def dome(r): return float(np.interp(r, [q[0] for q in DOME], [q[1] for q in DOME]))
R.put('elbowL', 'shield', TP.revolve('shield', DOME + [(RS * 0.86, 0.0), (0, 0.0)], c=Wv(disc), axis=Wv(n), seg=36, subd=1))
R.put('elbowL', 'gold', TP.revolve('gold', [(RS * 0.8, 0.026), (RS * 0.9, 0.042), (RS * 1.02, 0.03), (RS * 1.07, 0.004), (RS * 1.03, -0.018), (RS * 0.84, -0.014), (RS * 0.8, 0.026)], c=Wv(disc), axis=Wv(n), seg=36, subd=1))   # the broad gold rim
R.put('elbowL', 'steel', TP.revolve('steel', [(0, 0.23), (0.012, 0.22), (0.03, 0.18), (0.06, 0.15), (0.085, 0.13), (0.09, 0.1), (0, 0.1)], c=Wv(disc), axis=Wv(n), seg=20, subd=1))   # the spiked boss
oth = nrm(np.cross(n, a))
for k in range(7):   # the seven-pointed star, gold, out from the boss
    ang = math.tau * k / 7 + 0.1; d = a * math.cos(ang) + oth * math.sin(ang); dn = a * math.cos(ang + math.pi / 7) + oth * math.sin(ang + math.pi / 7)
    p0 = disc + n * (dome(0.09) + 0.004) + d * 0.09; p1 = disc + n * (dome(RS * 0.74) + 0.004) + d * (RS * 0.74)
    rm_ = 0.5 * (0.09 + RS * 0.74); pm = disc + n * (dome(rm_) + 0.006) + d * rm_
    R.put('elbowL', 'gold', TP.tube('gold', [Wv(p0), Wv(pm), Wv(p1)], [0.026, 0.017, 0.004], seg=6, subd=0))
    q0 = disc + n * (dome(0.12) + 0.004) + dn * 0.12
    R.put('elbowL', 'gold', TP.tube('gold', [Wv(q0), Wv(disc + n * (dome(0.16) + 0.004) + dn * 0.16)], [0.012, 0.003], seg=5, subd=0))
R.put('elbowL', 'back', TP.revolve('back', [(0, 0.0), (RS * 0.9, 0.0), (RS * 0.88, -0.012), (0, -0.012)], c=Wv(disc), axis=Wv(n), seg=28, subd=1))
e = 0.07 * s; back = disc - n * 0.012
R.put('elbowL', 'back', TP.tube('back', [Wv(back - a * e), Wv(c - a * e * 0.9), Wv(c), Wv(c + a * e * 0.9), Wv(back + a * e)], [0.015] * 5, seg=8, subd=1))
for k in range(8):   # rime on the shield's face (his second phase)
    ang = math.tau * k / 8 + 0.3; d = a * math.cos(ang) + oth * math.sin(ang)
    p0 = disc + n * (dome(0.11) + 0.002) + d * 0.11; p1 = disc + n * (dome(RS * 0.84) + 0.002) + d * (RS * 0.84)
    R.put('elbowL', 'frost', TP.tube('frost', [Wv(p0), Wv(lerp(p0, p1, 0.5) + n * 0.014), Wv(p1)], [0.024, 0.017, 0.004], seg=6, subd=0))
    q = lerp(p0, p1, 0.55); side = nrm(np.cross(n, d))
    for sd in (-1, 1): R.put('elbowL', 'frost', TP.tube('frost', [Wv(q + n * 0.012), Wv(q + n * 0.014 + side * sd * 0.05 + d * 0.03)], [0.01, 0.002], seg=5, subd=0))

# ---- the budget: a boss's 14000 triangles, cut evenly over the big pieces ---------------------------------------------
CAP = {'weapon': {'grip': 100, 'gold': 600, 'blade': 320}, 'elbowL': {'shield': 420, 'gold': 1100, 'back': 240, 'frost': 420, 'steel': 420},
       'head': {'hat': 480, 'gold': 360, 'plume': 420, 'frost': 80, 'trim': 60}, 'chest': {'gold': 1100, 'frost': 160, 'steel': 1250}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        tot = sum(toon_rig.tris(o) for o in obs)
        if tot > cap:
            for o in obs: decimate(o, max(16, int(cap * toon_rig.tris(o) / tot)))
total = sum(toon_rig.tris(o) for obs in R.parts.values() for o in obs)
if total > 12900:
    k = 12900 / total
    for obs in R.parts.values():
        for o in obs:
            t = toon_rig.tris(o)
            if t > 200: decimate(o, int(t * k * 0.98))
names = R.bake()
result = toon_rig.report(names)
result['slots'] = {n.split(':')[1]: toon_rig.tris(bpy.data.objects[n]) for n in names}
result['head_top'] = round(float(hz + 0.95 * u), 3); result['hat_top'] = round(float(HC[2] + RZ), 3)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
