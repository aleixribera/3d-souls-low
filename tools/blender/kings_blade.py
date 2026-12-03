# The King's Blade, the navy's finest (STORY.md 5, PLAN S4b): the world card's figure (docs/story/world/05-kings_blade.png)
# made the game's model by tools/blender/toon_rig.py: one rigid piece per bone of js/rig.js's skeleton at scale 1
# (MODEL_DEFS.kingsBlade), named kingsBlade:<bone>__<slot>. The game draws him at the player's size: the one boss your
# size, on purpose (a duel of equals).
# Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# shoulders x +-SX, y 1.55, elbows y 1.25, wrists y .95; hips x +-.15, y .9, knees y .45.
# The look, the card's: a navy ace in a royal-blue coat cut close over a deep chest, its skirts to the knee, a red sash,
# dark navy trousers, black knee boots; a black bicorne worn athwart, modest (Aleix on the pirate's: "the hat is too big
# and obnoxious"), brown curls under it, a long nose and a level look. What makes him an officer and not the player
# recoloured: the bicorne (the player wears a tricorn), gold epaulettes on both shoulders, a red standing collar and red
# cuffs, two rows of gold buttons, and the round shield (the player's is a pot-lid).
# The sword (the weapon bone): a straight, slim officer's sword, its grip through the right fist along +z (forward), the
# edges up and down (the old blade's convention, so every key pose and hitbox holds), a brass cross-guard and pommel.
# The shield (elbowL): a big round shield held by its centre grip, as the old one was: its face points along the forearm
# away from the elbow (MODEL_DEFS's `face` angles are worked out for that), royal blue, a broad gold rim, a gold boss.
# The rime (`frost`, hidden until his second phase reveals it): Frostgate's ice grown over the shield's face and his
# shoulders.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- kings_blade --export; node tools/pack-baked.cjs kings-blade
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon, toon_rig): importlib.reload(m)
from sdf_sculpt import Grid, Field, v3, nrm, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim
from toon import Body, lerp, smooth_rows
from toon_rig import P, Rig, surface, cut, band, decimate
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.86, 0.56, 0.4), 'eye': (1, 1, 1), 'dark': (0.02, 0.012, 0.01), 'hair': (0.18, 0.08, 0.03), 'hat': (0.02, 0.02, 0.025),
       'coat': (0.1, 0.2, 0.7), 'trim': (0.75, 0.1, 0.06), 'gold': (1.0, 0.72, 0.12), 'trousers': (0.04, 0.05, 0.16),
       'boots': (0.015, 0.012, 0.012), 'shield': (0.12, 0.3, 0.85), 'back': (0.08, 0.06, 0.05),
       'blade': (0.9, 0.92, 0.95), 'grip': (0.1, 0.05, 0.03), 'frost': (0.75, 0.92, 1.0)}
R = Rig('kingsBlade:', COL)
SX, EL, WR, FY = 0.34, 1.25, 0.95, 0.93
h = 2.0
B = Body(dict(h=h, head=0.074, neck=0.024, hy=0.0, legs=0.46, shz=0.795, sw=0.16, chest=0.13, waist=0.095, hips=0.095, depth=0.72,
              hand=1.25, limb=0.7, fore=0.82, leg_r=0.66,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(0, -1, 0))},
              stance=0.075, feet={'r': P(-0.15, 0.06, 0.0), 'l': P(0.15, 0.06, 0.0)}), extra=(0.12, 0.12, 0, 0.12, 0.12, 0.14))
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

# ---- the head: a grown man's face, a long nose, a level look; brown curls; the bicorne ---------------------------------
B.head(dict(open=0.0, grin=0.1, brow=0.18, browh=1.2, eye=0.95, nose=1.35, gaze=(0.0, 0.0), jaw=0.92, ears=1.0, chin=0.6))
u = B.rh; hz = B.hz; hy = B.hy
hair = F('hair')
for az, zz, out in [(-100, 0.1, 1.0), (100, 0.1, 1.0), (-130, -0.05, 0.9), (130, -0.05, 0.9), (-160, 0.05, 0.8), (160, 0.05, 0.8), (180, 0.0, 0.7)]:
    # curls at the sides and the back, under the hat's brim (az 0 is his face: nothing over it)
    a = math.radians(az); base = v3((math.sin(a) * 0.82 * u, -math.cos(a) * 0.82 * u + hy, hz + zz * u))
    d = nrm(v3((math.sin(a), -math.cos(a), 0)) * out + v3((0, 0, -0.5)))
    hair.add(chain([base, base + d * 0.4 * u, base + d * 0.6 * u - v3((0, 0, 0.12 * u))], [0.3 * u, 0.24 * u, 0.12 * u], 0.05 * u), 0.08 * u)
hair.add(ellipsoid(v3((0, 0.25 * u + hy, hz + 0.45 * u)), (0.9 * u, 0.8 * u, 0.55 * u)), 0.1 * u)   # under the hat, off his brow
R.put('head', 'skin', surface(B.F['skin'], 620))
R.put('head', 'eye', surface(B.F['eye'], 140, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 260, 2, 1))
R.put('head', 'hair', surface(hair, 380))
# the bicorne, worn athwart: a half-lens across his head, the two flaps standing up front and back and meeting at its
# corners over each ear; black, a thin gold edge along its crest and a gold cockade loop on its front
HC = v3((0, hy + 0.05 * u, hz + 0.32 * u)); RX, RY, RZ = 1.62 * u, 0.98 * u, 1.18 * u   # (pass 269's first judge: the head read as a blob) a clear bicorne, still narrower than his shoulders
hat = small('hat', (-RX * 1.1, hz + 0.2 * u - 0.1, -RY * 1.2), (RX * 1.1, hz + 1.4 * u, RY * 1.2), 0.004)
def bicorne(x, y, z):
    xx, yy, zz = (x - HC[0]) / RX, (y - HC[1]) / (RY * (1 - 0.55 * np.clip(((x - HC[0]) / RX) ** 2, 0, 1))), (z - HC[2]) / RZ
    shell = (np.sqrt(xx * xx + yy * yy + zz * zz) - 1) * min(RX, RY, RZ)
    return np.maximum(shell, HC[2] - z)
hat.add(Prim(bicorne, HC - v3((RX, RY, 0.02)), HC + v3((RX, RY, RZ))))
hat.sub(ellipsoid(HC + v3((0, 0, RZ * 1.02)), (RX * 0.5, RY * 0.12, RZ * 0.14)), 0.03 * u)   # the dip along its crest
R.put('head', 'hat', surface(hat, 520))
crest = [HC + v3((RX * math.sin(t) * 0.985, 0, RZ * math.cos(t) * 0.97 - 0.02 * u * (1 - abs(math.sin(t))))) for t in np.linspace(-1.35, 1.35, 15)]
for side in (-1, 1):   # the gold edge down each flap's rim, front and back
    pts = [tuple(p + v3((0, side * RY * 0.18 * math.sqrt(max(0.0, 1 - (p[0] / RX) ** 2)), 0))) for p in crest]
    R.put('head', 'gold', TP.tube('gold', pts, [0.012] * len(pts), seg=6, subd=0))
ck = HC + v3((0.35 * u, -RY * 0.62, RZ * 0.42))
R.put('head', 'gold', TP.revolve('gold', [(0.0, 0.012), (0.05 * u * 2.4, 0.01), (0.06 * u * 2.4, 0.0), (0.0, -0.004)], c=tuple(ck), axis=(0, -1, 0.3), seg=14, subd=1))
neck = F('neck'); neck.add(cone(P(0, 1.5, -0.005), P(0, 1.7, 0.0), 0.06, 0.052), 0.0)
R.put('neck', 'skin', surface(neck, 120))

# ---- the coat: royal blue, close over the chest, cut at the waist, its skirts to the knee and open in front ------------
coat = F('coat'); tr = B.torso_rows(0.016 * h); r0 = tr[1]
HEM, BELT = 0.5, 1.0
rows = [(HEM, r0[1] * 1.42, r0[2] * 1.35, -0.006), (0.75, r0[1] * 1.22, r0[2] * 1.18, -0.004), (0.92, r0[1] * 1.04, r0[2] * 1.04, 0.0)] + [r for r in tr if r[0] > 1.0]
coat.add(ellipse_loft(smooth_rows(rows), (P(-1.2, HEM - 0.02, 1.2), P(1.2, 2.0, -1.2))))
coat.add(ellipsoid((0, 0.004 * h, tr[-1][0] - 0.025 * h), (tr[-2][1] * 0.98, tr[-2][2] * 0.9, 0.05 * h)), 0.05 * h)
for s in (-1, 1): coat.add(sphere(P(s * SX * 0.95, 1.5, 0.0), 0.11), 0.08)   # big round shoulders under the cloth (the card's)
coat.add(ellipsoid(P(0, 1.3, 0.03), (0.2, 0.17, 0.14)), 0.08)                  # a deep chest
def skirt_open(x, y, z):   # Blender space (z up, front at -y): the skirts part in front below the sash, wider to the hem
    w = 0.02 + 0.13 * np.clip((BELT - z) / (BELT - HEM), 0, 1) ** 0.7
    return np.maximum(np.abs(x) - w, np.maximum(y + 0.05, z - BELT))
coat.sub(Prim(skirt_open, P(-0.3, HEM - 0.05, 0.6), P(0.3, BELT + 0.02, -0.05)), 0.012)
coat.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - (0.01 + 0.025 * np.clip((0.78 - z) / (0.78 - HEM), 0, 1)), np.maximum(0.05 - y, z - 0.78)), P(-0.2, HEM - 0.05, -0.05), P(0.2, 0.8, -0.6)), 0.01)   # the back vent
ob = surface(coat, 1900, 12, 8)
up, down = cut(ob, P(0, BELT, 0), (0, 0, 1))
R.put('chest', 'coat', up); R.put('spin', 'coat', down)
# the red standing collar
col = F('collar'); col.add(cone(P(0, 1.55, -0.015), P(0, 1.66, -0.02), 0.1, 0.085), 0.0); col.sub(cone(P(0, 1.5, -0.015), P(0, 1.7, -0.02), 0.06, 0.06), 0.0)
col.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - 0.025, y + 0.05), P(-0.2, 1.4, 0.4), P(0.2, 1.8, 0.0)), 0.006)
R.put('chest', 'trim', surface(col, 220))
# two rows of gold buttons down the chest, each set on the coat's surface (a ray from in front)
for yy in (1.48, 1.38, 1.28, 1.18, 1.08):
    for sx in (-1, 1):
        x = sx * (0.07 - 0.012 * (1.48 - yy)); hp = hit([up], P(x, yy, 0.6), (0, 1, 0))
        if hp is None: continue
        R.put('chest', 'gold', TP.revolve('gold', [(0.0, 0.012), (0.017, 0.009), (0.02, 0.0), (0.0, -0.006)], c=tuple(hp[0]), axis=tuple(hp[1]), seg=10, subd=0))
# the red sash at the waist, its knot and tails on his left hip
sh = F('sash'); srows = B.torso_rows(0.03 * h); sh.add(band(srows, BELT, 0.05))
sx_, sy_ = (float(np.interp(BELT, [r[0] for r in srows], [r[i] for r in srows])) for i in (1, 2))
kn = v3((sx_ * 0.8, -sy_ * 0.6, BELT))
sh.add(sphere(kn, 0.04), 0.02)
sh.add(chain([kn, kn + v3((0.02, -0.01, -0.12)), kn + v3((0.035, 0.0, -0.24))], [0.035, 0.04, 0.034], 0.02), 0.02)
R.put('spin', 'trim', surface(sh, 420))
pan = F('panel')   # the trousers seen between the skirts
pan.add(ellipse_loft(smooth_rows([(HEM + 0.02, r0[1] * 1.3, r0[2] * 1.25, -0.006), (0.75, r0[1] * 1.12, r0[2] * 1.08, -0.004), (0.98, r0[1] * 0.95, r0[2] * 0.95, 0.0)]),
                     (P(-1, HEM, 1), P(1, 1.0, -1))))
pan.clip(Prim(lambda x, y, z: y + 0.04, P(-1, 0, 1), P(1, 2, -1)))
R.put('spin', 'trousers', surface(pan, 240))

# ---- the arms: the coat's sleeves cut at the elbow, red cuffs, the fists ------------------------------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k); B.arm(sl, k, 0.016 * h, to=0.72)
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.035)), 0.1), 0.06)
    ob = surface(sl, 500)
    ob2 = ob.copy(); ob2.data = ob.data.copy(); bpy.context.scene.collection.objects.link(ob2)
    upo, _ = cut(ob, P(side * SX, EL, 0), (0, 0, 1)); _, downo = cut(ob2, P(side * SX, EL + 0.07, 0), (0, 0, 1))
    R.put('arm' + bone, 'coat', upo); R.put('elbow' + bone, 'coat', downo)
    cf = F('cuff' + k); cf.add(cone(lerp(el, fs, 0.5), lerp(el, fs, 0.74), 0.085, 0.1), 0.01)
    cf.sub(cone(lerp(el, fs, 0.6), lerp(el, fs, 0.76), 0.04, 0.05), 0.0)
    R.put('elbow' + bone, 'trim', surface(cf, 180))
    hand = F('hand' + k); B.arm(hand, k, 0.0, upper=False); B.fist(hand, k)
    hand.clip(Prim(lambda x, y, z: z - (EL - 0.15), P(-1, 0, 1), P(1, 3, -1)))
    R.put('elbow' + bone, 'skin', surface(hand, 380))

# the gold epaulettes: a pad on each shoulder, a heavy fringe hanging round its outer edge
for s in (-1, 1):
    hp = hit(R.parts[('chest', 'coat')] + R.parts[('arm' + ('L' if s > 0 else 'R'), 'coat')], P(s * (SX - 0.03), 2.2, -0.01), (0, 0, -1))
    c0 = np.array(hp[0]) + np.array((0, 0, 0.012))   # on the top of the shoulder
    ep = small('ep', (s * SX - 0.16, 1.45, -0.16), (s * SX + 0.16, 1.85, 0.16), 0.003)
    ep.add(ellipsoid(c0, (0.105, 0.09, 0.028)), 0.0)
    ep.add(ellipsoid(c0 + v3((-s * 0.07, 0, 0.0)), (0.04, 0.035, 0.022)), 0.02)   # the strap toward the collar
    R.put('chest', 'gold', surface(ep, 160, 4, 2))
    fr = []
    for i in range(13):   # the fringe: short gold cords round the pad's outer half
        t = -1.6 + 3.2 * i / 12; d = v3((s * math.cos(t), math.sin(t), 0))
        p0 = c0 + v3((d[0] * 0.095, d[1] * 0.082, -0.01)); fr.append(p0)
        R.put('chest', 'gold', TP.tube('gold', [tuple(p0), tuple(p0 + v3((d[0] * 0.02, d[1] * 0.012, -0.075)))], [0.013, 0.011], seg=6, subd=0))
    R.put('chest', 'gold', TP.tube('gold', [tuple(p) for p in fr], [0.014] * len(fr), seg=6, subd=0))
    # rime on the epaulettes (his second phase): a crust of ice over each pad
    fz = small('fz', (s * SX - 0.16, 1.45, -0.16), (s * SX + 0.16, 1.9, 0.16), 0.003)
    for k in range(6):
        a = math.tau * k / 6 + 0.3; q = c0 + v3((math.cos(a) * 0.06, math.sin(a) * 0.05, 0.03))
        fz.add(cone(q, q + v3((math.cos(a) * 0.035, math.sin(a) * 0.03, 0.05)), 0.018, 0.002), 0.008)
    fz.add(ellipsoid(c0 + v3((0, 0, 0.022)), (0.09, 0.075, 0.016)), 0.01)
    R.put('chest', 'frost', surface(fz, 140, 3, 2))

# ---- legs: dark navy trousers (the hips' bones), black knee boots (the knees' bones) ------------------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    th = F('thigh' + k); B.leg(th, k, 0.006 * h, to=0.55)
    R.put('leg' + bone, 'trousers', surface(th, 240))
    bo = F('boot' + k); B.boot(bo, k, top=1.0, size=1.2, cuff=0.014 * h)
    bo.clip(Prim(lambda x, y, z: z - 0.5, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'boots', surface(bo, 400))

# ---- the sword (weapon bone), on the right fist's frame: grip along a (forward), the edges along fd (up and down) -------
c, a, fd, palm = B.grip['r']; s = B.hs['r']
def Wv(p): return tuple(float(x) for x in p)
R.put('weapon', 'grip', TP.tube('grip', [Wv(c - a * 0.075 * s), Wv(c + a * 0.07 * s)], [0.018 * s, 0.017 * s], seg=12, subd=1))
R.put('weapon', 'gold', TP.revolve('gold', [(0, 0.02 * s), (0.02 * s, 0.014 * s), (0.026 * s, 0), (0.018 * s, -0.014 * s), (0, -0.02 * s)], c=Wv(c - a * 0.095 * s), axis=Wv(a), seg=16, subd=1))   # the pommel
g0 = c + a * 0.085 * s
R.put('weapon', 'gold', TP.tube('gold', [Wv(g0 + fd * 0.13 + a * 0.012), Wv(g0 + fd * 0.06), Wv(g0), Wv(g0 - fd * 0.06), Wv(g0 - fd * 0.13 + a * 0.012)], [0.014, 0.017, 0.02, 0.017, 0.014], seg=10, subd=1))   # the straight cross-guard
for sd in (-1, 1): R.put('weapon', 'gold', TP.revolve('gold', [(0, 0.018), (0.02, 0.0), (0, -0.018)], c=Wv(g0 + sd * fd * 0.14 + a * 0.014), axis=Wv(a), seg=10, subd=1))
L, wB = 1.02, 0.075   # (pass 269's first judge: a thin dark line) broad enough to read as steel at the game camera (the pirate's thin blade read as a wire, pass 259)
pts, wid = [], []
for i in range(12):
    t = i / 11; pts.append(Wv(g0 + a * (0.01 + L * t)))
    wid.append(wB * (1.0 - 0.55 * t) * (1 - t ** 5) + 0.003)
def dblade(pts, widths, side, thick):
    """A straight double-edged blade along points: a diamond section (both edges along `side`), closed at both ends."""
    import bmesh
    from mathutils import Vector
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

# ---- the shield (elbowL): its centre grip in the left fist, its face along the forearm (away from the elbow) ------------
c, a, fd, palm = B.grip['l']; s = B.hs['l']
n = fd; RS = 0.31; disc = c + n * 0.07
R.put('elbowL', 'shield', TP.revolve('shield', [(0, 0.04), (RS * 0.45, 0.034), (RS * 0.78, 0.019), (RS * 0.86, 0.012), (RS * 0.86, 0.0), (0, 0.0)], c=Wv(disc), axis=Wv(n), seg=40, subd=1))
R.put('elbowL', 'gold', TP.revolve('gold', [(RS * 0.8, 0.022), (RS * 0.9, 0.038), (RS * 1.02, 0.028), (RS * 1.07, 0.004), (RS * 1.03, -0.018), (RS * 0.84, -0.014), (RS * 0.8, 0.022)], c=Wv(disc), axis=Wv(n), seg=40, subd=1))   # the broad gold rim
R.put('elbowL', 'gold', TP.revolve('gold', [(0, 0.11), (0.03, 0.105), (0.055, 0.085), (0.07, 0.055), (0.075, 0.035), (0, 0.035)], c=Wv(disc), axis=Wv(n), seg=24, subd=1))   # the boss
R.put('elbowL', 'back', TP.revolve('back', [(0, 0.0), (RS * 0.9, 0.0), (RS * 0.88, -0.012), (0, -0.012)], c=Wv(disc), axis=Wv(n), seg=32, subd=1))   # its back, dark wood
e = 0.07 * s; back = disc - n * 0.012
R.put('elbowL', 'back', TP.tube('back', [Wv(back - a * e), Wv(c - a * e * 0.9), Wv(c), Wv(c + a * e * 0.9), Wv(back + a * e)], [0.015] * 5, seg=10, subd=1))   # the grip bar
# rime on the shield's face (his second phase): spikes of ice out from the boss to the rim
oth = nrm(np.cross(n, a))
for k in range(8):
    ang = math.tau * k / 8 + 0.2; d = a * math.cos(ang) + oth * math.sin(ang)
    p0 = disc + n * 0.04 + d * 0.07; p1 = disc + n * 0.026 + d * (RS * 0.84)
    R.put('elbowL', 'frost', TP.tube('frost', [Wv(p0), Wv(lerp(p0, p1, 0.5) + n * 0.012), Wv(p1)], [0.022, 0.016, 0.004], seg=6, subd=0))
    q = lerp(p0, p1, 0.55); side = nrm(np.cross(n, d))
    for sd in (-1, 1): R.put('elbowL', 'frost', TP.tube('frost', [Wv(q + n * 0.01), Wv(q + n * 0.012 + side * sd * 0.05 + d * 0.03)], [0.01, 0.002], seg=5, subd=0))

CAP = {'weapon': {'grip': 120, 'gold': 500, 'blade': 360}, 'elbowL': {'shield': 560, 'gold': 800, 'back': 320, 'frost': 400}, 'head': {'hat': 520, 'gold': 380}, 'chest': {'gold': 1250, 'frost': 300}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        tot = sum(toon_rig.tris(o) for o in obs)
        if tot > cap:
            for o in obs: decimate(o, max(16, int(cap * toon_rig.tris(o) / tot)))
names = R.bake()
result = toon_rig.report(names)
result['slots'] = {n.split(':')[1]: toon_rig.tris(bpy.data.objects[n]) for n in names}
result['head_top'] = round(float(hz + 0.95 * u), 3); result['hat_top'] = round(float(HC[2] + RZ), 3)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
