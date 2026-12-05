# Hollis, the Gilded Governor (STORY.md 7, Aurel, the golden port; world card docs/story/world/07-hollis.png). Pass 439
# (PLAN S4b, a new model): rebuilt as a sculpted figure on tools/blender/toon_rig.py (the King's Blade's method: signed
# distance fields per colour area, smoothed and decimated), after pass 293's boxes read as "flat saturated blocks" and his
# face as "a white blob under the turban" (BACKLOG). Aurel's rule is on him: what holds still turns to gold, and he has
# held still in his court so long the gilt has climbed him from the feet: gold slippers, gilded shins, and his kaftan
# gilded solid from the hem up to an uneven line at his knees, its drips running up the cloth.
# The card kept: a white turban (wound, a gold band, a teal jewel and plume), a curled moustache, a kaftan, a teal sash and
# a kilij. As a boss: a gaunt governor three times your height, his face a gold mask grown over the skin, its smile too
# wide and its eyes two dark hollows with embers in them; the kaftan a deep indigo brocade, open to the waist on gilded
# ribs; bell sleeves; his left hand drawn out into long gold claws; a gilt pauldron with Aurel's sun on his right; and
# behind his head a fan of gold-leaf blades, the shape that reads from 20 m (his cuts are gold leaf; so is his crown).
# One rigid piece per bone of js/rig.js's skeleton at scale 1 (MODEL_DEFS.regentHollis; the game scales him 1.9x), named
# hollis:<bone>__<slot>. Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck
# (0, 1.62, 0), head (0, 1.69, 0); shoulders x +-SX, y 1.55, elbows y 1.25, wrists y .95; hips x +-.15, y .9, knees y .45.
# The kilij is on the weapon bone: its grip through the right fist along +z (forward), the edges up and down, so every key
# pose, `pitch` and hitbox holds. `burn` (drawn only while he burns, his second phase): seams of fire across the mask, the
# ribs and the fan.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hollis --export; node tools/pack-baked.cjs hollis
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon, toon_rig): importlib.reload(m)
from sdf_sculpt import Grid, Field, v3, nrm, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim, frame
from toon import Body, lerp, smooth_rows
from toon_rig import P, Rig, surface, cut, band, decimate
import toon_props as TP
import sdf_blender as SB
from mathutils import Vector

SB.OPEN[0] = 0
COL = {'mask': (1.0, 0.74, 0.2), 'eye': (1.0, 0.6, 0.15), 'dark': (0.03, 0.02, 0.02), 'turban': (0.92, 0.9, 0.84),
       'robe': (0.08, 0.1, 0.3), 'gold': (1.0, 0.76, 0.22), 'gilt': (0.95, 0.68, 0.18), 'teal': (0.05, 0.55, 0.5),
       'cloth': (0.9, 0.88, 0.82), 'blade': (0.95, 0.88, 0.62), 'grip': (0.1, 0.05, 0.03), 'burn': (1.0, 0.42, 0.12)}
R = Rig('hollis:', COL)
SX, EL, WR, FY = 0.36, 1.25, 0.95, 0.93
h = 2.0
B = Body(dict(h=h, head=0.066, neck=0.04, hy=0.0, legs=0.46, shz=0.795, sw=0.17, chest=0.13, waist=0.078, hips=0.09, depth=0.7,
              hand=1.25, limb=0.62, fore=0.7, leg_r=0.55,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(0, -1, 0))},
              stance=0.07, feet={'r': P(-0.14, 0.06, 0.0), 'l': P(0.14, 0.06, 0.0)}), roles=('mask', 'eye', 'dark'), extra=(0.2, 0.2, 0, 0.2, 0.3, 0.4))
def F(name): return B.field(name)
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
def torus(c, R0, r, axis):
    """A ring of radius R0 and thickness r round `axis` through c."""
    c = v3(c); M = frame(axis)
    def f(x, y, z):
        dx, dy, dz = x - c[0], y - c[1], z - c[2]
        lx = dx * M[0, 0] + dy * M[1, 0] + dz * M[2, 0]; ly = dx * M[0, 1] + dy * M[1, 1] + dz * M[2, 1]; lz = dx * M[0, 2] + dy * M[1, 2] + dz * M[2, 2]
        q = np.sqrt(lx * lx + ly * ly) - R0
        return np.sqrt(q * q + lz * lz) - r
    m = R0 + r; return Prim(f, c - m, c + m)
def wave(n, depth, seed=0.0):
    """An uneven line round the body (angle in, 0..depth out): the gilt's edge, a few long drips among short ones."""
    def f(x, y):
        a = np.arctan2(x, y)
        t = 0.5 + 0.5 * np.sin(a * n + seed) * np.abs(np.sin(a * n * 0.37 + 1.7 * seed))
        return depth * (t ** 2.2) + 0.25 * depth * np.sin(a * 2 + seed)
    return f

# ---- the head: a gold mask grown over a gaunt face; a smile too wide; deep hollows with embers ------------------------
u = B.rh; hz = B.hz; hy = B.hy
def H(x, y, z): return v3((x * u, y * u + hy, hz + z * u))
mk = B.F['mask']; ey = B.F['eye']; dk = B.F['dark']
mk.add(ellipsoid(H(0, 0.0, 0.1), (0.84 * u, 0.9 * u, 0.98 * u)), 0.0)                 # the skull
mk.add(ellipsoid(H(0, -0.28, -0.5), (0.62 * u, 0.62 * u, 0.82 * u)), 0.3 * u)          # a long, narrow face
mk.add(ellipsoid(H(0, -0.5, -1.12), (0.24 * u, 0.26 * u, 0.3 * u)), 0.24 * u)          # a pointed chin, a little beard of gilt
mk.add(rbox(H(0, -0.82, 0.3), (0.6 * u, 0.13 * u, 0.1 * u), frame((0, -1, 0.15)), rad=0.08 * u), 0.1 * u)   # the brow, heavy
mk.add(chain([H(0, -0.9, 0.24), H(0, -1.04, -0.08), H(0, -1.12, -0.34)], [0.09 * u, 0.11 * u, 0.12 * u]), 0.06 * u)   # a long hooked nose
for sx in (-1, 1):
    mk.add(ellipsoid(H(sx * 0.48, -0.66, -0.16), (0.22 * u, 0.14 * u, 0.13 * u)), 0.1 * u)   # high, hard cheekbones
    mk.sub(ellipsoid(H(sx * 0.52, -0.7, -0.56), (0.18 * u, 0.16 * u, 0.24 * u)), 0.14 * u)   # sunken cheeks under them
    c = H(sx * 0.34, -0.88, 0.1)
    mk.sub(ellipsoid(c, (0.2 * u, 0.24 * u, 0.17 * u), frame((0, -1, 0), (math.cos(0.25 * sx), 0, math.sin(0.25 * sx)))), 0.05 * u)   # deep hollows
    dk.add(ellipsoid(c + v3((0, 0.08 * u, 0)), (0.17 * u, 0.1 * u, 0.13 * u)), 0.0)     # black inside
    ey.add(sphere(c + v3((sx * 0.01 * u, -0.01 * u, -0.01 * u)), 0.055 * u), 0.0)        # the ember deep in it
    # the ears: long, gilded
    mk.add(ellipsoid(H(sx * 0.86, 0.02, -0.08), (0.09 * u, 0.15 * u, 0.28 * u)), 0.06 * u)
# the smile, too wide: a thin dark cut from ear to ear, curling up at the ends
smile = [H(x * 0.62, -0.84 + 0.36 * abs(x) ** 1.6, -0.6 + 0.22 * x * x) for x in np.linspace(-1, 1, 9)]
mk.sub(chain(smile, [0.05 * u] * 9, 0.03 * u), 0.03 * u)
dk.add(chain([s + v3((0, 0.03 * u, 0)) for s in smile], [0.038 * u] * 9, 0.02 * u), 0.0)
for x in np.linspace(-0.8, 0.8, 9):   # teeth set in it, small gold pegs
    p = H(x * 0.62, -0.86 + 0.36 * abs(x) ** 1.6, -0.6 + 0.22 * x * x)
    mk.add(ellipsoid(p + v3((0, 0.01 * u, 0.02 * u)), (0.03 * u, 0.03 * u, 0.04 * u)), 0.005 * u)
R.put('head', 'mask', surface(mk, 1100, 8, 5))
R.put('head', 'eye', surface(ey, 80, 2, 1))
R.put('head', 'dark', surface(dk, 260, 3, 2))
# the moustache: two long gold curls off the upper lip, turned up and round
for sx in (-1, 1):
    pts = [H(sx * 0.06, -1.1, -0.42), H(sx * 0.3, -1.02, -0.5), H(sx * 0.62, -0.84, -0.42), H(sx * 0.86, -0.66, -0.18), H(sx * 0.82, -0.62, 0.04), H(sx * 0.68, -0.7, 0.06)]
    R.put('head', 'gold', TP.tube('gold', [Wv(p) for p in pts], [0.05 * u, 0.075 * u, 0.065 * u, 0.045 * u, 0.03 * u, 0.012 * u], seg=10, subd=1))
# the turban: wound cloth, bands of it rolling round the head and swelling to a dome; a gold band, a teal jewel and plume
tb = Field(Grid(v3((-0.34, -0.36, hz + 0.05 * u)), v3((0.34, 0.32, hz + 2.4 * u)), 0.0042), 'turban')
tb.add(ellipsoid(H(0, 0.06, 0.98), (1.14 * u, 1.12 * u, 0.95 * u)), 0.0)                         # the dome
tb.add(ellipsoid(H(0, 0.04, 1.55), (0.78 * u, 0.74 * u, 0.6 * u)), 0.25 * u)                   # swelling to a crown
for i, (z, tilt, rr) in enumerate([(0.52, 0.18, 1.0), (0.82, -0.14, 1.03), (1.12, 0.2, 0.96), (1.42, -0.16, 0.8)]):   # the winds
    tb.add(torus(H(0, 0.05, z), rr * 1.02 * u, 0.2 * u, (math.sin(tilt) * 0.6, math.sin(tilt) * 0.5, 1)), 0.08 * u)
    tb.sub(torus(H(0, 0.05, z + 0.15), rr * 1.16 * u, 0.04 * u, (math.sin(tilt) * 0.6, math.sin(tilt) * 0.5, 1)), 0.03 * u)   # the fold between
tb.clip(Prim(lambda x, y, z: (hz + 0.38 * u) - z + 0.18 * u * np.clip(-y / u, 0, 1), v3((-9, -9, -9)), v3((9, 9, 9))), 0.03 * u)   # sat on the brow, higher at the front
R.put('head', 'turban', surface(tb, 1300, 8, 5))
gb = []
for t in np.linspace(-math.pi, math.pi, 33):   # the gold band round its lowest wind
    o = H(1.6 * math.sin(t), 0.05 - 1.6 * math.cos(t), 0.58 + 0.1 * math.sin(t) * 0.6)
    hp = hit(R.parts[('head', 'turban')], o, Wv(H(0, 0.05, 0.6) - o))
    if hp: gb.append(Wv(np.array(hp[0])))
if len(gb) > 8: R.put('head', 'gold', TP.tube('gold', gb + [gb[0]], [0.022] * (len(gb) + 1), seg=8, subd=0))
front = hit(R.parts[('head', 'turban')], H(0, -2.0, 0.95), (0, 1, 0)); jw = np.array(front[0]) + np.array((0, -0.01, 0))
R.put('head', 'gold', TP.revolve('gold', [(0.0, 0.016), (0.06, 0.012), (0.075, 0.0), (0.06, -0.01), (0.0, -0.012)], c=Wv(jw), axis=(0, -1, 0.1), seg=18, subd=1))   # the jewel's setting
jl = Field(Grid(jw - 0.08, jw + 0.08, 0.003), 'jewel'); jl.add(ellipsoid(jw + v3((0, -0.02, 0.0)), (0.042, 0.03, 0.056)), 0.0)
R.put('head', 'teal', surface(jl, 120, 2, 1))
for k, (dx, ln, r0) in enumerate([(0.0, 0.62, 0.05), (-0.14, 0.5, 0.04), (0.14, 0.5, 0.04)]):   # the plume, up off the jewel and back
    p0 = jw + v3((0, 0.02, 0.06)); d = nrm(v3((dx, 0.35, 1.0)))
    pts = [p0 + d * ln * t + v3((dx * 0.1 * t * t, 0.12 * t * t, 0)) for t in np.linspace(0, 1, 7)]
    R.put('head', 'teal', TP.tube('teal', [Wv(p) for p in pts], [r0 * 0.5, r0, r0 * 1.1, r0 * 1.0, r0 * 0.8, r0 * 0.5, 0.004], seg=8, subd=1))
# the fan: gold-leaf blades standing behind his head, each a long curved leaf with a raised rib, the middle ones longest
fc = H(0, 0.95, 0.5)
fan = Field(Grid(fc + v3((-1.0, -0.06, -0.12)), fc + v3((1.0, 0.1, 1.05)), 0.0045), 'fan')
N = 11
for i in range(N):
    t = (i / (N - 1)) * 2 - 1; ang = t * 1.38
    d = v3((math.sin(ang), 0.06 * (1 - abs(t)), math.cos(ang))); ln = 0.6 * (1.0 - 0.28 * t * t)
    side = nrm(np.cross(d, v3((0, 1, 0))))
    base = fc + d * 0.12
    leaf = [base + d * ln * s + side * 0.03 * math.sin(s * math.pi) * (1 if t >= 0 else -1) for s in np.linspace(0, 1, 7)]
    fan.add(chain(leaf, [0.014, 0.05, 0.072, 0.075, 0.066, 0.045, 0.016], 0.0), 0.01)
fan.a = np.maximum(fan.a, np.abs((fan.g.coords(tuple(slice(0, n) for n in fan.g.n))[1] - fc[1])) - 0.014).astype(np.float32)   # leaves, thin
for i in range(N):   # a rib down each
    t = (i / (N - 1)) * 2 - 1; ang = t * 1.38; d = v3((math.sin(ang), 0, math.cos(ang))); ln = 0.6 * (1.0 - 0.28 * t * t)
    fan.add(chain([fc + d * 0.12 + v3((0, -0.012, 0)), fc + d * (0.12 + ln * 0.85) + v3((0, -0.012, 0))], [0.012, 0.004]), 0.006)
fan.add(ellipsoid(fc + v3((0, -0.0, 0.02)), (0.16, 0.035, 0.12)), 0.03)   # the boss they spring from
R.put('head', 'gold', surface(fan, 1500, 4, 3))

# ---- the neck: gilded skin, long and thin, cords standing out ------------------------------------------------------
nk = F('neck'); nk.add(cone(P(0, 1.5, -0.005), P(0, 1.74, 0.01), 0.07, 0.058), 0.0)
for sx in (-1, 1): nk.add(chain([P(sx * 0.03, 1.56, 0.04), P(sx * 0.02, 1.72, 0.035)], [0.014, 0.012]), 0.02)
R.put('neck', 'gold', surface(nk, 160))

# ---- the body: gilded ribs where the kaftan lies open --------------------------------------------------------------
BELT = 1.0
sk = F('ribs'); B.torso(sk, 0.0)
sk.clip(Prim(lambda x, y, z: (BELT - 0.04) - z, v3((-9, -9, -9)), v3((9, 9, 9))))
for i in range(5):   # ribs, arcs across his front, standing proud
    z = 1.44 - i * 0.075; w = 0.12 - 0.006 * i
    pts = [P(sx * w * math.sin(a), z - 0.06 * (1 - math.cos(a)), 0.13 * math.cos(a) * 0.9 + 0.005) for a in np.linspace(-1.3, 1.3, 9) for sx in (1,)]
    sk.add(chain(pts, [0.016] * 9, 0.006), 0.012)
sk.add(chain([P(0, 1.5, 0.12), P(0, 1.2, 0.125), P(0, 1.06, 0.1)], [0.02, 0.022, 0.018]), 0.02)   # the breastbone
sk.sub(ellipsoid(P(0, 1.02, 0.1), (0.06, 0.08, 0.04)), 0.04)   # the hollow belly
ribs = surface(sk, 900, 8, 5)
R.put('chest', 'gold', ribs)

# ---- the kaftan: deep indigo, open to the waist, long to the ankle, parted over white trousers in front --------------
kf = F('kaftan'); tr = B.torso_rows(0.02 * h); r0 = tr[1]
HEM = 0.1
rows = [(HEM, r0[1] * 1.85, r0[2] * 1.7, -0.012), (0.42, r0[1] * 1.7, r0[2] * 1.55, -0.008), (0.75, r0[1] * 1.3, r0[2] * 1.25, -0.004), (0.95, r0[1] * 1.05, r0[2] * 1.05, 0.0)] + [r for r in tr if r[0] > 1.0]
kf.add(ellipse_loft(smooth_rows(rows), (P(-1.3, HEM - 0.02, 1.3), P(1.3, 2.0, -1.3))))
kf.add(ellipsoid((0, 0.004 * h, tr[-1][0] - 0.025 * h), (tr[-2][1] * 0.98, tr[-2][2] * 0.9, 0.05 * h)), 0.05 * h)
for s in (-1, 1): kf.add(sphere(P(s * SX * 0.93, 1.5, 0.0), 0.1), 0.08)
def folds(x, y, z):   # deep cloth folds: ridges and troughs round the skirts, wider and deeper toward the hem, a few on the chest
    a = np.arctan2(x, y)
    low = np.clip((BELT - z) / (BELT - HEM), 0, 1); up = np.clip((z - BELT) / 0.5, 0, 1) * np.clip((1.5 - z) / 0.2, 0, 1)
    ph = 7 * a + 1.3 * np.sin(3 * a + 0.7) + 2.2 * low ** 1.5 * np.sin(2 * a)   # folds fan and wander as they fall
    wave = np.sin(ph); wave = np.sign(wave) * np.abs(wave) ** 0.6      # sharper troughs, rounder ridges
    return (0.034 * low ** 0.8 + 0.008 * up) * wave
kf.disp(folds, (P(-1.3, HEM - 0.05, 1.3), P(1.3, 1.6, -1.3)))
def front_open(x, y, z):   # Blender space (z up, front at -y): a V from the neck to the belt, the skirts parted below it
    top = np.clip((z - BELT) / (1.55 - BELT), 0, 1); w_up = 0.03 + 0.1 * top
    w_dn = 0.03 + 0.14 * np.clip((BELT - z) / (BELT - HEM), 0, 1) ** 0.8
    w = np.where(z > BELT, w_up, w_dn)
    return np.maximum(np.abs(x) - w, y + 0.04)
kf.sub(Prim(front_open, P(-0.4, HEM - 0.1, 0.7), P(0.4, 1.72, -0.04)), 0.012)
toon.shell(kf, 0.012)   # a cloth shell, not a solid
kf.clip(Prim(lambda x, y, z: HEM - z, v3((-9, -9, -9)), v3((9, 9, 9))))
# the gilt climbs him: below its uneven line the kaftan is solid gold
gw = wave(4, 0.22, 0.9)
GL = 0.16
gilt = kf.copy('gilt'); gilt.clip(Prim(lambda x, y, z: z - (GL + gw(x, y)), v3((-9, -9, -9)), v3((9, 9, 9))))
kf.clip(Prim(lambda x, y, z: (GL + gw(x, y)) - z, v3((-9, -9, -9)), v3((9, 9, 9))))
ob = surface(kf, 2200, 10, 6)
up, down = cut(ob, P(0, BELT, 0), (0, 0, 1))
R.put('chest', 'robe', up); R.put('spin', 'robe', down)
R.put('spin', 'gilt', surface(gilt, 700, 8, 4))
# the collar: a stiff standing collar behind his neck, teal edged in gold
col = F('collar'); col.add(cone(P(0, 1.52, -0.02), P(0, 1.68, -0.04), 0.12, 0.13), 0.0); col.sub(cone(P(0, 1.48, -0.02), P(0, 1.72, -0.04), 0.095, 0.108), 0.0)
col.clip(Prim(lambda x, y, z: -y - 0.015 + 0.12 * np.abs(x), v3((-9, -9, -9)), v3((9, 9, 9))), 0.01)   # behind and to the sides
R.put('chest', 'teal', surface(col, 320))
# the sash: teal, wound at the waist, knotted at his left, two tails
sh = F('sash'); srows = B.torso_rows(0.045 * h); sh.add(band(srows, BELT, 0.05))
sx_, sy_ = (float(np.interp(BELT, [r[0] for r in srows], [r[i] for r in srows])) for i in (1, 2))
kn = v3((sx_ * 0.75, -sy_ * 0.7, BELT)); sh.add(sphere(kn, 0.05), 0.02)
for dx, ln in ((0.0, 0.42), (0.06, 0.34)):
    sh.add(chain([kn, kn + v3((0.02 + dx, -0.015, -ln * 0.5)), kn + v3((0.03 + dx * 1.5, -0.005, -ln))], [0.04, 0.045, 0.035], 0.02), 0.02)
R.put('spin', 'teal', surface(sh, 520))
pan = F('panel')   # white trousers between the skirts
pan.add(ellipse_loft(smooth_rows([(HEM + 0.04, r0[1] * 1.2, r0[2] * 1.15, -0.006), (0.6, r0[1] * 1.1, r0[2] * 1.05, -0.004), (0.98, r0[1] * 0.95, r0[2] * 0.95, 0.0)]),
                     (P(-1, HEM, 1), P(1, 1.0, -1))))
pan.clip(Prim(lambda x, y, z: y + 0.03, P(-1, 0, 1), P(1, 2, -1)))
R.put('spin', 'cloth', surface(pan, 260))

# ---- the arms: indigo bell sleeves flaring to gilt cuffs; the right fist on the kilij, the left a hand of claws -------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k); B.arm(sl, k, 0.02 * h, to=0.6)
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.035)), 0.095), 0.06)
    sl.add(cone(lerp(el, fs, 0.0), lerp(el, fs, 0.66), 0.075, 0.15), 0.05)       # the bell, swelling from the elbow
    fx, fy = float(fs[0]), float(fs[1]); ztop = float(el[2]); zlow = float(lerp(el, fs, 0.66)[2])
    def sfold(x, y, z, fx=fx, fy=fy, ztop=ztop, zlow=zlow):   # folds hanging down the bell, deeper toward its mouth
        t = np.clip((ztop - z) / (ztop - zlow), 0, 1); ang = np.arctan2(x - fx, y - fy)
        return 0.014 * t ** 1.2 * np.sin(6 * ang + 1.5 * t + 0.6)
    sl.disp(sfold, (fs - 0.3, fs + v3((0.3, 0.3, 0.6))))
    # the mouth: cut on a slant, the cloth hanging longer behind and outside the arm than in front, a hand's depth deep
    sl.clip(Prim(lambda x, y, z, fx=fx, fy=fy, zl=zlow: (zl + 0.03 - 0.07 * np.clip((y - fy) / 0.15, -1, 1) - 0.03 * np.clip(side * (x - fx) / 0.15, -1, 1)) - z, v3((-9, -9, -9)), v3((9, 9, 9))), 0.01)
    sl.sub(cone(lerp(el, fs, 0.42), lerp(el, fs, 0.9), 0.02, 0.105), 0.03)          # the sleeve open below, the hand inside it
    ob = surface(sl, 760)
    ob2 = ob.copy(); ob2.data = ob.data.copy(); bpy.context.scene.collection.objects.link(ob2)
    upo, _ = cut(ob, P(side * SX, EL, 0), (0, 0, 1)); _, downo = cut(ob2, P(side * SX, EL + 0.07, 0), (0, 0, 1))
    R.put('arm' + bone, 'robe', upo); R.put('elbow' + bone, 'robe', downo)
    cf = F('cuff' + k)   # the gilt: a band laid on the cloth along the mouth's slant, following its folds
    cf.merge(sl.copy('band'), 0.0); cf.a = (cf.a - 0.005).astype(np.float32)
    cf.clip(Prim(lambda x, y, z, fx=fx, fy=fy, zl=zlow: (z - (zl + 0.11 - 0.07 * np.clip((y - fy) / 0.15, -1, 1) - 0.03 * np.clip(side * (x - fx) / 0.15, -1, 1))), v3((-9, -9, -9)), v3((9, 9, 9))), 0.006)
    R.put('elbow' + bone, 'gold', surface(cf, 380, 4, 2))
    hand = F('hand' + k); B.arm(hand, k, 0.0, upper=False)
    if k == 'r': B.fist(hand, k)
    else:
        c, a, fd, palm = B.mitten(hand, k, spread=0.03)
        s = B.hs[k]
        for j, o in enumerate((-0.03, -0.01, 0.01, 0.03)):   # four long gold claws, curled in at the tips
            base = c + fd * 0.07 * s + a * o * s * 1.2
            pts = [base, base + fd * 0.09 + palm * 0.005, base + fd * 0.17 + palm * 0.03, base + fd * 0.22 + palm * 0.07]
            hand.add(chain(pts, [0.017 * s, 0.014 * s, 0.009 * s, 0.003], 0.004), 0.01)
    hand.clip(Prim(lambda x, y, z: z - (EL - 0.2), P(-1, 0, 1), P(1, 3, -1)))
    R.put('elbow' + bone, 'gold', surface(hand, 520 if k == 'l' else 300))

# the right shoulder: a gilt pauldron in three lames, Aurel's sun raised on it
top = hit(R.parts[('chest', 'robe')] + R.parts[('armR', 'robe')], P(-(SX - 0.02), 2.2, -0.01), (0, 0, -1))
c0 = np.array(top[0]) + np.array((0, 0, -0.035))
pa = small('pa', (-SX - 0.3, 1.2, -0.3), (-SX + 0.3, 1.95, 0.3), 0.0035)
shc = P(-SX, 1.5, 0.0)   # the shoulder's round: one gilt dome over it, a second lame below stepping down the arm
for i, (dz, rr, lo) in enumerate([(0.0, 1.0, -0.05), (-0.11, 0.92, -0.02)]):
    cc = shc + v3((-0.06 - 0.02 * i, 0, dz))
    lame = Field(pa.g, 'lame'); lame.add(ellipsoid(cc, (0.16 * rr, 0.155 * rr, 0.15 * rr)), 0.0); toon.shell(lame, 0.012)
    lame.clip(Prim(lambda x, y, z, cz=cc[2] + lo: cz - z, v3((-9, -9, -9)), v3((9, 9, 9))), 0.006)
    pa.merge(lame, 0.004)
    rim = Field(pa.g, 'rim'); rz = cc[2] + lo + 0.005
    rim.add(Prim(lambda x, y, z, c=cc, rz=rz, rr=rr: np.sqrt((np.sqrt(((x - c[0]) / (0.162 * rr)) ** 2 + ((y - c[1]) / (0.157 * rr)) ** 2) * 0.16 - 0.16) ** 2 + (z - rz) ** 2) - 0.012, cc - 0.25, cc + 0.25))
    pa.merge(rim, 0.004)
sun = shc + v3((-0.11, -0.06, 0.09))
pa.add(ellipsoid(sun, (0.05, 0.03, 0.05), frame((-0.5, -0.8, 0.5))), 0.01)
for k in range(8):
    an = math.tau * k / 8; dd = v3((math.cos(an) * 0.8, -0.15, math.sin(an)))
    pa.add(chain([sun + dd * 0.04, sun + dd * 0.085], [0.014, 0.003]), 0.006)
R.put('chest', 'gold', surface(pa, 900, 6, 3))

# ---- legs: white trousers under the kaftan, gilded from the shin down, curled gold slippers --------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    th = F('thigh' + k); B.leg(th, k, 0.012 * h, to=0.6)
    R.put('leg' + bone, 'cloth', surface(th, 220))
    bo = F('boot' + k); B.leg(bo, k, 0.012 * h, frm=0.45)
    an = B.ank[k]
    bo.add(ellipsoid(an + v3((0, -0.1, -0.015)), (0.055, 0.15, 0.045)), 0.04)   # the slipper, long
    toe = [an + v3((0, -0.2, -0.02)), an + v3((0, -0.3, 0.0)), an + v3((0, -0.34, 0.05)), an + v3((0, -0.3, 0.085))]
    bo.add(chain(toe, [0.045, 0.032, 0.022, 0.012], 0.015), 0.03)   # its toe drawn out and curled up
    bo.clip(Prim(lambda x, y, z: -z, v3((-9, -9, -9)), v3((9, 9, 9))), 0.0)
    bo.clip(Prim(lambda x, y, z: z - 0.5, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'gilt', surface(bo, 420))

# ---- the kilij (weapon bone): broad, curved, swelling near its point; a gold hilt, a teal grip ------------------------
c, a, fd, palm = B.grip['r']; s = B.hs['r']
R.put('weapon', 'grip', TP.tube('grip', [Wv(c - a * 0.09 * s), Wv(c + a * 0.08 * s)], [0.019 * s, 0.018 * s], seg=10, subd=1))
pom = c - a * 0.11 * s
R.put('weapon', 'gold', TP.tube('gold', [Wv(pom + a * 0.01), Wv(pom - a * 0.02 + fd * 0.02), Wv(pom - a * 0.03 + fd * 0.05)], [0.022 * s, 0.026 * s, 0.03 * s], seg=12, subd=1))   # the pistol pommel bent down
g0 = c + a * 0.095 * s
R.put('weapon', 'gold', TP.tube('gold', [Wv(g0 + fd * 0.12 + a * 0.04), Wv(g0 + fd * 0.06), Wv(g0), Wv(g0 - fd * 0.06), Wv(g0 - fd * 0.12 + a * 0.04)], [0.012, 0.018, 0.026, 0.018, 0.012], seg=10, subd=1))   # quillons, drooping to the blade
for sd in (-1, 1): R.put('weapon', 'gold', TP.revolve('gold', [(0, 0.02), (0.018, 0.012), (0.022, 0), (0.018, -0.012), (0, -0.02)], c=Wv(g0 + fd * sd * 0.125 + a * 0.045), axis=Wv(a), seg=12, subd=1))
L = 1.02   # (pass 439) the weapon check: a 1.25 m blade sank its point into the floor in every low pose
pts, wid = [], []
for i in range(17):
    t = i / 16
    pts.append(Wv(g0 + a * (0.015 + L * t) - fd * 0.17 * t ** 2.2))         # curving back toward the spine near the point
    yel = math.exp(-((t - 0.78) / 0.12) ** 2) * 0.035                       # the yelman: the swell near the point
    wid.append((0.052 + yel) * (1 - t ** 8) + 0.003)
def kblade(pts, widths, side, thick):
    """A single-edged curved blade: a wedge section, the edge on `side`, the spine thick; closed at both ends."""
    import bmesh
    bm = bmesh.new(); rows = []; side = Vector(side).normalized()
    for i, p in enumerate(pts):
        p = Vector(p); t = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
        sv = (side - t * side.dot(t)).normalized(); nv = t.cross(sv).normalized(); w = widths[i]; th = thick * min(1.0, w / 0.02)
        rows.append([bm.verts.new(p + sv * w), bm.verts.new(p + nv * th * 0.5 - sv * w * 0.3), bm.verts.new(p - sv * w), bm.verts.new(p - nv * th * 0.5 - sv * w * 0.3)])
    for r0, r1 in zip(rows, rows[1:]):
        for k in range(4): bm.faces.new((r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]))
    bm.faces.new(list(reversed(rows[0]))); bm.faces.new(rows[-1])
    return TP.mesh_from(bm, 'blade', 0, 1)
R.put('weapon', 'blade', kblade(pts, wid, Wv(fd), 0.02))
# a gold line along the spine, its fuller's fire under it (burn, hidden till he burns)
spine = [Wv(Vector(p) - Vector(Wv(fd)) * (w * 0.98)) for p, w in zip(pts[:14], wid[:14])]
R.put('weapon', 'gold', TP.tube('gold', spine, [0.007] * len(spine), seg=6, subd=0))

# ---- the burn: seams of fire across the mask, the ribs and the fan (shown only while he burns) ------------------------
def seam(obs, pts2, r=0.008):
    out = []
    for o, d in pts2:
        hp = hit(obs, Wv(o), d)
        if hp: out.append(Wv(np.array(hp[0]) - np.array(d) * 0.004))
    if len(out) > 2: return TP.tube('burn', out, [r] * len(out), seg=6, subd=0)
for crack in ([(-0.5, 0.5), (-0.3, 0.2), (-0.15, -0.1), (0.05, -0.3), (0.0, -0.75)], [(0.55, 0.55), (0.4, 0.1), (0.5, -0.3)]):
    o = [(H(x, -2.5, z), (0, 1, 0)) for x, z in crack]
    R.put('head', 'burn', seam(R.parts[('head', 'mask')], o))
for z in (1.4, 1.25, 1.1):
    o = [(P(x, z - 0.02 * abs(x) * 10, 1.0), (0, 1, 0)) for x in np.linspace(-0.09, 0.09, 6)]
    R.put('chest', 'burn', seam(R.parts[('chest', 'gold')], o, 0.007))
for i in range(0, N, 2):
    t = (i / (N - 1)) * 2 - 1; ang = t * 1.38; d = v3((math.sin(ang), 0, math.cos(ang))); ln = 0.6 * (1.0 - 0.28 * t * t)
    o = [(fc + d * (0.15 + ln * q) + v3((0, -0.5, 0)), (0, 1, 0)) for q in (0.1, 0.35, 0.6, 0.8)]
    R.put('head', 'burn', seam(R.parts[('head', 'gold')], o, 0.007))

# ---- the budget: a boss's 14000 triangles ---------------------------------------------------------------------------
CAP = {'weapon': {'grip': 100, 'gold': 700, 'blade': 300}, 'head': {'gold': 1900, 'teal': 500, 'burn': 300}, 'chest': {'gold': 1700, 'burn': 200}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        tot = sum(toon_rig.tris(o) for o in obs)
        if tot > cap:
            for o in obs: decimate(o, max(16, int(cap * toon_rig.tris(o) / tot)))
total = sum(toon_rig.tris(o) for obs in R.parts.values() for o in obs)
if total > 13600:
    k = 13600 / total
    for obs in R.parts.values():
        for o in obs:
            t = toon_rig.tris(o)
            if t > 200: decimate(o, int(t * k * 0.97))
names = R.bake()
result = toon_rig.report(names)
result['slots'] = {n.split(':')[1]: toon_rig.tris(bpy.data.objects[n]) for n in names}
result['head_top'] = round(float(hz + 2.4 * u), 3)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
