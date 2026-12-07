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
import toon, toon_rig, toon_props, sdf_blender, figure_kit as FK
for m in (sdf_blender, toon_props, toon, toon_rig, FK): importlib.reload(m)
from sdf_sculpt import Grid, Field, v3, nrm, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim, frame, noise
from toon import Body, lerp, smooth_rows
from toon_rig import P, cut, band, decimate
surface = FK.surface   # (pass 442) every sculpted piece keeps its smooth source for its normals
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'mask': (0.36, 0.4, 0.47), 'skin': (0.72, 0.52, 0.44), 'eye': (0.6, 0.95, 1.0), 'dark': (0.01, 0.012, 0.02), 'hair': (0.03, 0.025, 0.03), 'hat': (0.02, 0.02, 0.025),
       'coat': (0.04, 0.07, 0.26), 'trim': (0.55, 0.05, 0.05), 'gold': (1.0, 0.72, 0.12), 'trousers': (0.03, 0.035, 0.1),
       'boots': (0.015, 0.012, 0.012), 'steel': (0.32, 0.36, 0.43), 'plume': (0.9, 0.94, 1.0), 'shield': (0.06, 0.12, 0.42),
       'back': (0.08, 0.06, 0.05), 'blade': (0.9, 0.95, 1.0), 'grip': (0.1, 0.05, 0.03), 'frost': (0.5, 0.78, 0.98), 'fur': (0.16, 0.14, 0.13)}
R = FK.FigureRig('kingsBlade:', COL)
SX, EL, WR, FY = 0.31, 1.25, 0.95, 0.93   # (pass 461) narrower: with the arms at .35 his chest stood as a box between them
h = 2.0
B = Body(dict(h=h, head=0.07, neck=0.026, hy=0.0, legs=0.46, shz=0.795, sw=0.155, chest=0.135, waist=0.076, hips=0.09, depth=0.74,
              hand=1.4, limb=0.92, fore=1.0, leg_r=0.74, belly=0.0,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(0, -1, 0))},
              stance=0.08, feet={'r': P(-0.16, 0.06, 0.0), 'l': P(0.16, 0.06, 0.0)}), roles=('mask', 'eye', 'dark'), extra=(0.24, 0.2, 0, 0.24, 0.2, 0.2))
FK.doll(B, R)   # FIGURE_BODY=1: his bare body alone, then stop (figure-method.md "Body first")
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
mk.add(chain([H(0, -0.92, 0.3), H(0, -1.06, -0.05), H(0, -1.14, -0.34)], [0.11 * u, 0.13 * u, 0.12 * u]), 0.05 * u)   # a long hard nose (pass 442: a step prouder, so its side falls into the shadow band)
for sx in (-1, 1):
    mk.add(ellipsoid(H(sx * 0.46, -0.72, -0.12), (0.2 * u, 0.12 * u, 0.12 * u)), 0.1 * u)    # high cheekbones
    c = H(sx * 0.33, -0.86, 0.14)
    mk.sub(ellipsoid(c, (0.22 * u, 0.2 * u, 0.15 * u), frame((0, -1, 0), (math.cos(0.3 * sx), 0, -math.sin(0.3 * sx)))), 0.04 * u)   # deep sockets, slanted down to the nose
    ey.add(ellipsoid(c + v3((0, -0.05 * u, 0.0)), (0.2 * u, 0.08 * u, 0.065 * u), frame((0, -1, 0), (math.cos(0.32 * sx), 0, -math.sin(0.32 * sx)))), 0.0)   # the slit, cold light
    so.add(ellipsoid(c + v3((0, 0.05 * u, 0.0)), (0.24 * u, 0.12 * u, 0.17 * u), frame((0, -1, 0), (math.cos(0.3 * sx), 0, -math.sin(0.3 * sx)))), 0.03 * u)   # (pass 434) the socket black round it, so the eye reads at the game camera
for sx in (-1, 1):
    mk.add(chain([H(sx * 0.5, -0.5, -0.5), H(sx * 0.3, -0.66, -0.9), H(0, -0.72, -1.05)], [0.07 * u, 0.06 * u, 0.06 * u]), 0.08 * u)   # (pass 442) the mask's jaw edge, a ridge from cheek to chin
# (pass 442) no hollow cheeks and no cut: the cel bands broke them into blotches the figure judges read as a crude face
# (pass 452) a domino mask: steel over the brow and round the eyes only; under it his own face, the sculpt the mask had
# (cheekbones, the long nose, the jaw's ridge, the chin) in skin, a hard mouth, a cleft chin and a thin dark moustache
# (the judges, six rounds of pass 442 and pass 452's first: any mask over the lower face read as "a flat featureless slab")
full = mk.copy('skin')
ZM = H(0, 0, -0.08)[2]
def under(x, y, z): return (ZM + 0.12 * (x / u) ** 2 * u + 0.18 * u * np.exp(-(x / (0.16 * u)) ** 2)) - z   # the edge rises over the nose's bridge
mk.clip(Prim(under, v3((-9, -9, -9)), v3((9, 9, 9))), 0.02 * u)
sk = full
for sx in (-1, 1):
    sk.add(chain([H(sx * 0.62, -0.05, -0.3), H(sx * 0.5, -0.38, -0.82), H(sx * 0.16, -0.64, -1.02)], [0.1 * u, 0.1 * u, 0.09 * u]), 0.12 * u)   # the jaw's line, ear to chin
    sk.add(ellipsoid(H(sx * 0.22, -0.96, -0.36), (0.1 * u, 0.06 * u, 0.06 * u)), 0.06 * u)   # a nostril's wing
sk.add(rbox(H(0, -0.6, -1.0), (0.26 * u, 0.2 * u, 0.18 * u), frame((0, -1, 0.25)), rad=0.14 * u), 0.18 * u)      # a square chin, set forward
sk.sub(ellipsoid(H(0, -0.86, -1.08), (0.04 * u, 0.1 * u, 0.1 * u)), 0.03 * u)                                  # the chin's cleft
sk.merge(mk, 0.01 * u, op='sub')
mo = Field(sk.g, 'mouth'); mo.add(rbox(H(0, -0.86, -0.68), (0.24 * u, 0.1 * u, 0.026 * u), frame((0, -1, 0)), rad=0.02 * u)); sk.merge(mo, 0.012 * u, op='sub')
so.add(rbox(H(0, -0.8, -0.68), (0.22 * u, 0.06 * u, 0.02 * u), frame((0, -1, 0)), rad=0.014 * u), 0.0)       # the mouth, one dark line
for sx in (-1, 1):   # a thin moustache, black as his hair: a line across the lip that survives the cel bands
    so.add(chain([H(sx * 0.03, -0.98, -0.52), H(sx * 0.2, -0.96, -0.56), H(sx * 0.34, -0.86, -0.66)], [0.035 * u, 0.04 * u, 0.02 * u], 0.01 * u), 0.01 * u)
R.put('head', 'skin', surface(sk, 900, 4, 2))
R.put('head', 'mask', surface(mk, 600, 5, 2))   # (pass 442) lighter smoothing: the heavy pass melted brow, nose and jaw into one blank
R.put('head', 'eye', surface(ey, 120, 2, 1))
R.put('head', 'dark', surface(so, 260, 2, 1))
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

# ---- the coat (pass 442, docs/bosses/figure-method.md): the body's own masses grown by a pad (figure_kit.torso: traps,
# a chest, a cinched waist), its skirts hanging from the belt in uneven folds to a waving, torn hem at mid-calf, open in
# front over the trousers and boots (pass 434's ankle-length coat hid the legs: the judges read stump feet)
coat = F('coat'); pad = 0.016 * h
HEM, BELT = 0.3, 1.0
FK.torso(B, coat, pad, bottom=BELT - 0.1)
for s_ in (-1, 1): coat.add(sphere(P(s_ * SX * 0.93, 1.5, 0.0), 0.075), 0.06)   # the coat's shoulder seam over the arm's top ((pass 452) smaller: the judges' slab shoulders)
sk = F('skirt')   # (pass 461) fitted over his hips and legs and widening to the hem (FK.skirt), not a lofted bell
FK.skirt(B, sk, BELT + 0.06, HEM - 0.06, pad + 0.01 * h, flare=0.13, bridge=0.08)
FK.drape(sk, BELT - 0.02, HEM, n=10, depth=0.06, seed=0.7, lip=0.01)
FK.hem(sk, HEM, n=12, amp=0.05, seed=0.7, tear=(6, 0.035))   # (pass 511) a cleaner hem: shallower waves, shallower rips (the judges: "thick jagged coat hem")
coat.merge(sk, 0.06)
def skirt_open(x, y, z):   # Blender space (z up, front at -y): the skirts part in front below the waist, wider to the hem
    w = 0.02 + 0.09 * np.clip((BELT - z) / (BELT - HEM), 0, 1) ** 0.75
    return np.maximum(np.abs(x) - w, np.maximum(y + 0.05, z - BELT))
coat.sub(Prim(skirt_open, P(-0.4, HEM - 0.12, 0.7), P(0.4, BELT + 0.02, -0.05)), 0.014)
coat.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - (0.008 + 0.05 * np.clip((0.78 - z) / (0.78 - HEM), 0, 1)), np.maximum(0.05 - y, z - 0.78)), P(-0.2, HEM - 0.12, -0.05), P(0.2, 0.8, -0.7)), 0.01)   # the back vent
ob = surface(coat, 2300, 3, 1)
up, down = cut(ob, P(0, BELT, 0), (0, 0, 1))
R.put('chest', 'coat', up); R.put('spin', 'coat', down)
col = F('collar'); col.add(cone(P(0, 1.53, -0.015), P(0, 1.7, -0.02), 0.1, 0.086), 0.0); col.sub(cone(P(0, 1.48, -0.015), P(0, 1.74, -0.02), 0.058, 0.058), 0.0)   # (pass 511) a slimmer standing collar, so the neck shows above it
col.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - 0.03, y + 0.05), P(-0.2, 1.4, 0.4), P(0.2, 1.8, 0.0)), 0.006)
R.put('chest', 'trim', surface(col, 200))
# (pass 434) a heavy fur mantle round his shoulders and back, open over the cuirass: the winter fortress, and a broad
# shape against the ice (the pass 291 judges: small and slim at the game camera)
fu = small('fur', (-SX - 0.3, 1.25, -0.5), (SX + 0.3, 1.95, 0.4), 0.006)
ring = []
for k in range(15):   # (pass 442) one roll round his shoulders and back, open over the breastplate, hanging in locks
    a_ = 0.82 * math.pi + 1.36 * math.pi * k / 14; sa, ca_ = math.sin(a_), math.cos(a_)   # from the right front round the back to the left front
    ring.append(P(ca_ * SX * 0.9, 1.6 - 0.05 * abs(ca_) + 0.03 * max(0.0, sa), sa * 0.25 - 0.03))
ring = [q for q in ring if q[1] > -0.1]   # Blender y: front is -y; keep it off the chest
FK.fur(fu, ring, [0.12 + 0.015 * math.sin(i * 1.7) for i in range(len(ring))], clumps=16, depth=0.03, seed=1.3, k=0.06, grain=0.0)
fu.sub(cone(P(0, 1.4, -0.015), P(0, 1.9, -0.02), 0.1, 0.12), 0.02)   # the neck through it
R.put('chest', 'fur', surface(fu, 1100, 4, 1))
# (pass 442) no breastplate: the judges read pass 434's steel cuirass as "a flat slab torso". A navy officer's coat
# closed over the chest instead: red revers turned back from the collar, gold frogging across the chest between
# button rows (a duellist's dolman), and a small steel gorget at the throat
lp = F('lapels'); FK.torso(B, lp, pad + 0.006 * h)
def revers(x, y, z):   # Blender space: two turned-back flaps either side of the closing, widening up to the collar
    t = np.clip((z - 1.2) / 0.32, 0, 1); w0 = 0.02 + 0.05 * t; w1 = w0 + 0.05 + 0.07 * t
    return np.maximum(np.maximum(w0 - np.abs(x), np.abs(x) - w1), np.maximum(np.maximum(1.2 - z, z - 1.53), y + 0.04))
lp.clip(Prim(revers, v3((-9, -9, -9)), v3((9, 9, 9))), 0.01)
R.put('chest', 'trim', surface(lp, 260, 2, 1))
obs_ = R.parts[('chest', 'coat')] + R.parts[('chest', 'trim')]
for k_, zz in enumerate((1.07, 1.13, 1.19, 1.25)):   # frogging: a gold cord across, a button at each end
    pts = []
    for x in np.linspace(-0.12 + 0.01 * k_, 0.12 - 0.01 * k_, 9):
        hp = hit(obs_, v3((x, -0.7, zz)), (0, 1, 0))
        if hp: pts.append(np.array(hp[0]) + np.array((0, -0.006, 0)))
    if len(pts) > 3:
        R.put('chest', 'gold', TP.tube('gold', [Wv(q) for q in pts], [0.008] * len(pts), seg=5, subd=0))
        for q in (pts[0], pts[-1]): R.put('chest', 'gold', TP.revolve('gold', [(0, 0.016), (0.012, 0.012), (0.017, 0.0), (0, -0.004)], c=Wv(q), axis=(0, -1, 0), seg=10, subd=0))
gg = small('gorget', (-0.2, 1.4, -0.2), (0.2, 1.7, 0.25), 0.004)
gg.add(ellipsoid(P(0, 1.56, 0.04), (0.12, 0.05, 0.12)), 0.0); toon.shell(gg, 0.012)
gg.clip(Prim(lambda x, y, z: np.maximum(y + 0.03, (1.535 - 0.0 * x) - z), v3((-9, -9, -9)), v3((9, 9, 9))), 0.006)   # its front, a crescent under the chin
R.put('chest', 'steel', surface(gg, 160, 2, 1))
sh = F('sash'); FK.torso(B, sh, pad + 0.03 * h, top=BELT + 0.04, bottom=BELT - 0.04)
sash_ob = surface(sh, 340, 3, 1)
kp = hit([sash_ob], v3((0.13, -0.6, BELT)), (0, 1, 0))
kn = np.array(kp[0]) if kp else v3((0.13, -0.17, BELT))
kf = F('sashknot'); kf.add(sphere(kn, 0.038), 0.0)
kf.add(chain([kn, kn + v3((0.02, -0.012, -0.14)), kn + v3((0.045, -0.004, -0.3))], [0.034, 0.038, 0.028], 0.02), 0.02)
FK.limb_folds(kf, kn, kn + v3((0.045, -0.004, -0.3)), n=3, depth=0.006, seed=1.0)
R.put('spin', 'trim', sash_ob); R.put('spin', 'trim', surface(kf, 160, 2, 1))
pan = F('panel'); FK.torso(B, pan, 0.008 * h, top=BELT + 0.02, bottom=B.hip - 0.1)   # the breeches' seat, seen between the skirts
R.put('spin', 'trousers', surface(pan, 240, 3, 1))

# ---- the cape: torn red cloth from the shield shoulder across his back, longest on that side, hanging in deep folds -----
ca = F('cape'); crow = [(z, rx * 1.1 + 0.03, ry * 1.18 + 0.03, cy + 0.01) for z, rx, ry, cy in B.torso_rows(0.03 * h)]   # (pass 511) fitted: the back panel stood off the body
ca.add(ellipse_loft(smooth_rows([(0.08, crow[0][1] * 1.5, crow[0][2] * 1.45, 0.03), (0.42, crow[0][1] * 1.2, crow[0][2] * 1.25, 0.02)] + crow), (P(-1, 0.05, 1), P(1, 1.75, -1))))
ca.add(sphere(P(SX * 0.95, 1.52, 0.0), 0.15), 0.08)
FK.drape(ca, 1.55, 0.1, n=9, depth=0.065, seed=2.1)
toon.shell(ca, 0.012)
tc = torn(9, 0.12, 2.1)
ca.clip(Prim(lambda x, y, z: np.maximum(-y + 0.03 - 0.25 * np.clip(x, 0, 1),                     # the back, and round his left shoulder
                                         np.maximum((0.14 + 0.45 * np.clip(-x / 0.3, 0, 1) + tc(x, y)) - z, z - (1.62 - 0.3 * np.clip(-x / 0.3, 0, 1)))),
             v3((-9, -9, -9)), v3((9, 9, 9))), 0.01)
cape = surface(ca, 1000, 3, 1)
cu_, cd_ = cut(cape, P(0, BELT, 0), (0, 0, 1))
R.put('chest', 'trim', cu_); R.put('spin', 'trim', cd_)

# ---- the arms (pass 442): sleeves over muscled arms (figure_kit.arm), creased along their length and bunched at the
# elbow, cut there; the right a red cuff, the left a steel vambrace; black gloved hands closed round the grips
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k); FK.arm(B, sl, k, 0.02 * h, to=0.72, bulk=1.0)
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.035)), 0.1), 0.06)
    end = lerp(el, fs, 0.6)
    FK.limb_folds(sl, B.sh[k], end, n=4, depth=0.013, seed=1.3 + side, joint=float((B.sh[k][2] - el[2]) / (B.sh[k][2] - end[2])), rings=3, ring_depth=0.016, ring_w=0.06)
    ob = surface(sl, 520, 3, 1)
    ob2 = ob.copy(); ob2.data = ob.data.copy(); bpy.context.scene.collection.objects.link(ob2)
    upo, _ = cut(ob, P(side * SX, EL, 0), (0, 0, 1)); _, downo = cut(ob2, P(side * SX, EL + 0.07, 0), (0, 0, 1))
    R.put('arm' + bone, 'coat', upo); R.put('elbow' + bone, 'coat', downo)
    cf = F('cuff' + k)
    if k == 'r':   # a turned-back cuff, its edge rolled
        cf.add(cone(lerp(el, fs, 0.5), lerp(el, fs, 0.74), 0.085, 0.105), 0.01); cf.sub(cone(lerp(el, fs, 0.6), lerp(el, fs, 0.76), 0.04, 0.05), 0.0)
        cf.add(cone(lerp(el, fs, 0.72), lerp(el, fs, 0.75), 0.106, 0.106), 0.006)
        R.put('elbow' + bone, 'trim', surface(cf, 220, 2, 1))
    else:
        cf.add(cone(lerp(el, fs, 0.18), lerp(el, fs, 0.78), 0.075, 0.09), 0.01)
        for t in (0.35, 0.55): cf.add(cone(lerp(el, fs, t - 0.02), lerp(el, fs, t + 0.02), 0.095, 0.095), 0.008)   # two raised ribs
        cf.add(ellipsoid(lerp(el, fs, 0.05) + v3((0.02, 0.02, 0)), (0.075, 0.07, 0.06)), 0.03)   # the elbow cop
        R.put('elbow' + bone, 'steel', surface(cf, 280, 2, 1))
    hand = F('hand' + k); FK.arm(B, hand, k, 0.004 * h, upper=False); FK.grip_hand(B, hand, k, cuff=0.01 if k == 'l' else 0.0)
    hand.clip(Prim(lambda x, y, z: z - (EL - 0.15), P(-1, 0, 1), P(1, 3, -1)))
    R.put('elbow' + bone, 'boots', surface(hand, 420, 2, 1))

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

# ---- legs (pass 442): navy breeches over muscled legs (figure_kit.leg), creased at the knee; riding boots that follow
# the calf to a folded cuff below the knee, with a heel, an arch and a narrowing toe on a sole; steel knee cops
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    th = F('thigh' + k); FK.leg(B, th, k, 0.01 * h, to=0.6)
    FK.limb_folds(th, B.hipj[k], lerp(B.hipj[k], B.ank[k], 0.6), n=3, depth=0.006, seed=0.4 + side, joint=0.83, rings=2, ring_depth=0.006)
    R.put('leg' + bone, 'trousers', surface(th, 300, 3, 1))
    bo = F('boot' + k); FK.boot(B, bo, k, top=0.92, pad=0.005 * h, size=0.94, cuff=0.01 * h, point=1.3)
    bo.clip(Prim(lambda x, y, z: z - 0.5, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'boots', surface(bo, 520, 2, 1))
    kc = F('cop' + k); kp = B.knee[k] + v3((0, -0.06, 0.012))
    kc.add(ellipsoid(kp, (0.062, 0.035, 0.07)), 0.0); kc.add(cone(kp + v3((0, 0.0, -0.02)), kp + v3((0, -0.03, -0.01)), 0.02, 0.004), 0.01)
    R.put('knee' + bone, 'steel', surface(kc, 140, 2, 1))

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

# ---- the shield (elbowL, pass 442): a navy heater, its face bowed like a real shield's, a raised gold rim, the gold
# seven-pointed star on its upper field round a steel boss, a wooden back with a strap (pass 434's deep disc still
# read as a plain disc). In the rest pose the forearm hangs: the face looks down its axis `fd`; in a fight the forearm
# comes up and the shield's long axis (`a`, the thumb) stands upright, the point down.
c, a, fd, palm = B.grip['l']; s = B.hs['l']
n = fd; up = nrm(a - n * float(a @ n)); sd = nrm(np.cross(n, up))
W_, TOP, BOT = 0.3, 0.31, -0.47   # half width; the top edge and the point along `up` from the centre
HH = TOP - BOT; RR = (W_ ** 2 + HH ** 2) / (2 * W_); BOW = 0.07; ctr = c + n * 0.075
def outline(u, v):
    au = np.abs(u); return np.maximum(np.maximum(v - TOP, au - W_), np.sqrt((au + RR - W_) ** 2 + (v - TOP) ** 2) - RR)
def face(u, v): return BOW * (1 - np.clip((u / W_) ** 2, 0, 1)) + 0.03 * (1 - np.clip(((v - 0.5 * (TOP + BOT)) / (0.5 * HH)) ** 2, 0, 1))
def uvw(x, y, z):
    dx, dy, dz = x - ctr[0], y - ctr[1], z - ctr[2]
    return dx * sd[0] + dy * sd[1] + dz * sd[2], dx * up[0] + dy * up[1] + dz * up[2], dx * n[0] + dy * n[1] + dz * n[2]
def plate(lo, hi, grow=0.0):
    def f(x, y, z):
        u, v, w = uvw(x, y, z); w0 = face(u, v); mid, half = w0 + 0.5 * (lo + hi), 0.5 * (hi - lo)
        return np.maximum(outline(u, v) - grow, np.abs(w - mid) - half)
    return f
sbox = (ctr - 0.6, ctr + 0.6)
def gfield(name):
    lo_, hi_ = ctr - 0.56, ctr + 0.56
    return Field(Grid(lo_, hi_, 0.0045), name)
sf = gfield('shield'); sf.add(Prim(plate(-0.002, 0.016), *sbox))
R.put('elbowL', 'shield', surface(sf, 520, 2, 1))
bf = gfield('shback'); bf.add(Prim(plate(-0.02, 0.0, 0.004), *sbox))
R.put('elbowL', 'back', surface(bf, 260, 2, 1))
def rim(x, y, z):
    u, v, w = uvw(x, y, z); o = outline(u, v); w0 = face(u, v)
    return np.maximum(np.maximum(o - 0.008, -o - 0.04), np.abs(w - w0 - 0.008) - 0.022)
rf = gfield('rim'); rf.add(Prim(rim, *sbox))
R.put('elbowL', 'gold', surface(rf, 640, 2, 1))
def onface(u, v, lift=0.0):
    w = float(face(np.float64(u), np.float64(v))) + 0.016 + lift
    return ctr + sd * u + up * v + n * w
SC = (0.0, 0.05)   # the star's centre on the face
R.put('elbowL', 'steel', TP.revolve('steel', [(0, 0.12), (0.012, 0.11), (0.03, 0.08), (0.055, 0.05), (0.075, 0.03), (0.08, 0.0), (0, 0.0)], c=Wv(onface(*SC, -0.004)), axis=Wv(n), seg=20, subd=1))   # the spiked boss
for k in range(7):   # the seven-pointed star, gold, out from the boss
    ang = math.tau * k / 7 + math.pi / 2; du, dv = math.cos(ang), math.sin(ang); ang2 = ang + math.pi / 7
    L_ = 0.2 if dv < 0.5 else 0.22
    p0 = onface(SC[0] + du * 0.08, SC[1] + dv * 0.08); pm = onface(SC[0] + du * (0.08 + L_) * 0.55, SC[1] + dv * (0.08 + L_) * 0.55, 0.003)
    p1 = onface(SC[0] + du * (0.08 + L_), SC[1] + dv * (0.08 + L_))
    R.put('elbowL', 'gold', TP.tube('gold', [Wv(p0), Wv(pm), Wv(p1)], [0.024, 0.016, 0.004], seg=6, subd=0))
    q0 = onface(SC[0] + math.cos(ang2) * 0.09, SC[1] + math.sin(ang2) * 0.09); q1 = onface(SC[0] + math.cos(ang2) * 0.15, SC[1] + math.sin(ang2) * 0.15)
    R.put('elbowL', 'gold', TP.tube('gold', [Wv(q0), Wv(q1)], [0.011, 0.003], seg=5, subd=0))
e = 0.07 * s; bk = ctr - n * 0.02
R.put('elbowL', 'back', TP.tube('back', [Wv(bk - a * e), Wv(c - a * e * 0.9), Wv(c), Wv(c + a * e * 0.9), Wv(bk + a * e)], [0.015] * 5, seg=8, subd=1))
for k in range(8):   # rime on the shield's face (his second phase)
    ang = math.tau * k / 8 + 0.3; du, dv = math.cos(ang), math.sin(ang); r1 = 0.1
    while r1 < 0.6 and float(outline(np.float64(SC[0] + du * (r1 + 0.01)), np.float64(SC[1] + dv * (r1 + 0.01)))) < -0.05: r1 += 0.01
    p0 = onface(SC[0] + du * 0.1, SC[1] + dv * 0.1, -0.002); p1 = onface(SC[0] + du * r1, SC[1] + dv * r1, -0.002)
    R.put('elbowL', 'frost', TP.tube('frost', [Wv(p0), Wv(lerp(p0, p1, 0.5) + n * 0.012), Wv(p1)], [0.022, 0.016, 0.004], seg=6, subd=0))
    q = lerp(p0, p1, 0.55); side_ = nrm(np.cross(n, nrm(p1 - p0)))
    for sdg in (-1, 1): R.put('elbowL', 'frost', TP.tube('frost', [Wv(q + n * 0.01), Wv(q + n * 0.012 + side_ * sdg * 0.045 + nrm(p1 - p0) * 0.03)], [0.009, 0.002], seg=5, subd=0))

# ---- the budget: a boss's 14000 triangles, cut evenly over the big pieces ---------------------------------------------
# (pass 442) the body takes the triangles: trim, rime and plume pieces are capped hard, since a decimated tube gains no
# shape at the camera while the coat, boots and hands lose theirs
CAP = {'weapon': {'grip': 100, 'gold': 420, 'blade': 260}, 'elbowL': {'shield': 520, 'gold': 640, 'back': 260, 'frost': 220, 'steel': 260},
       'head': {'hat': 420, 'gold': 260, 'plume': 260, 'frost': 60, 'trim': 44}, 'chest': {'gold': 640, 'frost': 100, 'steel': 900}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        tot = sum(toon_rig.tris(o) for o in obs)
        if tot > cap:
            for o in obs: decimate(o, max(16, int(cap * toon_rig.tris(o) / tot)))
for _ in range(4):   # the decimator falls short of a ratio on small pieces: repeat until the whole is inside the budget
    total = sum(toon_rig.tris(o) for obs in R.parts.values() for o in obs)
    if total <= 13800: break
    big = sum(toon_rig.tris(o) for obs in R.parts.values() for o in obs if toon_rig.tris(o) > 200)
    k = max(0.5, 1 - (total - 13700) / max(big, 1))
    for obs in R.parts.values():
        for o in obs:
            t = toon_rig.tris(o)
            if t > 200: decimate(o, int(t * k))
names = R.bake()
result = toon_rig.report(names)
result['slots'] = {n.split(':')[1]: toon_rig.tris(bpy.data.objects[n]) for n in names}
result['head_top'] = round(float(hz + 0.95 * u), 3); result['hat_top'] = round(float(HC[2] + RZ), 3)
assert result['tris'] <= 14000, f'{result["tris"]} triangles: over a boss budget (tests/kings-blade-mesh.cjs)'
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
