# Oswin, the Carnival King (STORY.md 10, Confetti Key; docs/bosses/oswin.md). Pass 448 (S4b): rebuilt on the shared
# figure kit (docs/bosses/figure-method.md, tools/blender/figure_kit.py) as the parade king of his island: the drum major
# at the head of the parade that never ends. A bandmaster's crimson tunic with gold frogging and a white crossbelt over a
# king's paunch, gold fringed epaulettes, puffed and slashed magenta sleeves, white gloves closed round the Firework
# Sceptre (a drum major's mace whose head is a crowned cage of rockets, fuses lit), a great pleated ruff, a magenta
# mantle to the floor with an ermine collar, white breeches and tall black boots. His face: a porcelain half mask with
# crimson diamonds through the eyes and a long nose, and under it his own face, a jaw, a laughing open mouth and a curled
# moustache ("Long live the king!"); a crooked crown too tall for him on a dark mane.
# One rigid piece per bone of js/rig.js's skeleton at scale 1 (MODEL_DEFS.oswinFirstCrown), named oswin:<bone>__<slot>;
# the mantle on the cape chain capeA (0, 1.58, -.28), capeB (0, 1.14, -.32), capeC (0, .70, -.35).
# Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# shoulders x +-SX, y 1.55, elbows y 1.25, wrists .95; hips x +-.15, y .9, knees y .45.
# The sceptre (the weapon bone): its staff through the right fist along +z (forward), the rocket head ahead.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- oswin --export; node tools/pack-baked.cjs oswin
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender, figure_kit as FK
for m in (sdf_blender, toon_props, toon, toon_rig, FK): importlib.reload(m)
from sdf_sculpt import Grid, Field, v3, nrm, sphere, ellipsoid, ell_along, cone, chain, rbox, ellipse_loft, Prim, frame, fold_profile
from toon import Body, lerp, smooth_rows
from toon_rig import P, cut, decimate
import toon_props as TP
import sdf_blender as SB
from mathutils import Vector
surface = FK.surface

SB.OPEN[0] = 0
COL = {'skin': (0.85, 0.6, 0.5), 'mask': (0.95, 0.93, 0.88), 'paint': (0.75, 0.05, 0.12), 'eye': (1.0, 0.8, 0.3), 'dark': (0.03, 0.02, 0.03),
       'hair': (0.16, 0.08, 0.14), 'gold': (1.0, 0.72, 0.15), 'spark': (1.0, 0.85, 0.4), 'coat': (0.62, 0.05, 0.1), 'puff': (0.8, 0.06, 0.45),
       'belt': (0.95, 0.93, 0.88), 'ruff': (0.95, 0.93, 0.88), 'robe': (0.75, 0.05, 0.42), 'ermine': (0.97, 0.96, 0.93), 'glove': (0.95, 0.94, 0.9),
       'breeches': (0.9, 0.86, 0.76), 'boots': (0.03, 0.025, 0.03), 'rocket': (0.85, 0.1, 0.1), 'ribbon': (0.25, 0.1, 0.5), 'burn': (1.0, 0.3, 0.7)}
R = FK.FigureRig('oswin:', COL)
SX, EL, FY = 0.4, 1.25, 0.93
h = 2.0
B = Body(dict(h=h, head=0.07, neck=0.036, hy=0.0, legs=0.46, shz=0.795, sw=0.195, chest=0.15, waist=0.085, hips=0.09, depth=0.78,
              hand=1.5, limb=0.95, fore=1.0, leg_r=0.86, belly=0.0,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(0, -1, 0))},
              stance=0.08, feet={'r': P(-0.15, 0.06, 0.0), 'l': P(0.15, 0.06, 0.0)}), roles=('skin', 'eye', 'dark'), extra=(0.3, 0.3, 0, 0.3, 0.45, 0.35))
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

# ---- the head: his own face under a porcelain half mask -----------------------------------------------------------------
# The judges' faces (figure-method.md): a few strong planes that survive the cel bands (brow, nose, jaw) and one dark
# mouth. The mask takes the brow, the eyes and a long nose; below it his own cheeks, a heavy jaw, a jutting chin with a
# tuft of beard, an open laughing mouth with a row of teeth, and a curled white moustache.
u = B.rh; hz = B.hz; hy = B.hy
def H(x, y, z): return v3((x * u, y * u + hy, hz + z * u))
hd = small('head', (-0.36, hz - 0.36, -0.36), (0.36, hz + 0.6, 0.36), 0.0032)
sk = Field(hd.g, 'skin'); mk = Field(hd.g, 'mask'); ey = Field(hd.g, 'eye'); dk = Field(hd.g, 'dark'); pt = Field(hd.g, 'paint'); hr = Field(hd.g, 'hair')
sk.add(ellipsoid(H(0, 0.02, 0.12), (0.86 * u, 0.92 * u, 0.98 * u)), 0.0)                       # the skull
sk.add(ellipsoid(H(0, -0.28, -0.45), (0.74 * u, 0.7 * u, 0.66 * u)), 0.3 * u)                   # cheeks and jaw, broad
sk.add(rbox(H(0, -0.5, -0.86), (0.42 * u, 0.3 * u, 0.24 * u), frame((0, -1, 0.3)), rad=0.18 * u), 0.22 * u)   # a heavy square chin, jutting
for sx in (-1, 1):
    sk.add(chain([H(sx * 0.7, -0.05, -0.3), H(sx * 0.55, -0.35, -0.8), H(sx * 0.2, -0.6, -1.0)], [0.16 * u, 0.15 * u, 0.13 * u]), 0.18 * u)   # the jaw's line, cheek to chin
    sk.add(ellipsoid(H(sx * 0.88, 0.05, -0.05), (0.1 * u, 0.15 * u, 0.24 * u)), 0.06 * u)       # an ear
    sk.add(ellipsoid(H(sx * 0.44, -0.72, -0.42), (0.2 * u, 0.13 * u, 0.15 * u)), 0.12 * u)     # a round cheek, pushed up by the grin
# the mouth: open in a laugh, a D flat on top and round below, a row of teeth along its top
mo = Field(hd.g, 'mouth'); mc = H(0, -0.9, -0.6)
mo.add(ellipsoid(mc, (0.36 * u, 0.4 * u, 0.2 * u))); mo.clip(Prim(lambda x, y, z: z - mc[2], v3((-9, -9, -9)), v3((9, 9, 9))), 0.02 * u)
sk.merge(mo, 0.03 * u, op='sub')
dk.add(ellipsoid(mc + v3((0, 0.06 * u, -0.02 * u)), (0.33 * u, 0.2 * u, 0.17 * u)), 0.0)
dk.clip(Prim(lambda x, y, z: z - (mc[2] - 0.005 * u), v3((-9, -9, -9)), v3((9, 9, 9))), 0.01 * u)
# a curled moustache over the grin and a tuft on the chin (its own field: the mane's clip keeps the face clear)
ms = Field(hd.g, 'moustache')
for sx in (-1, 1):
    ms.add(chain([H(sx * 0.03, -1.08, -0.38), H(sx * 0.32, -1.04, -0.44), H(sx * 0.6, -0.92, -0.38), H(sx * 0.76, -0.76, -0.18), H(sx * 0.7, -0.74, -0.02)],
                 [0.1 * u, 0.12 * u, 0.1 * u, 0.06 * u, 0.035 * u], 0.02 * u), 0.02 * u)
ms.add(chain([H(0, -0.8, -1.0), H(0, -0.88, -1.28), H(0, -0.8, -1.52)], [0.13 * u, 0.1 * u, 0.03 * u], 0.03 * u), 0.03 * u)   # the chin tuft, pointed
# a dark mane behind and over the ears, under the crown
hr.add(ellipsoid(H(0, 0.24, 0.3), (0.95 * u, 0.85 * u, 0.85 * u)), 0.1 * u)
for k in range(7):
    a = -1.3 + 2.6 * k / 6; sx = math.sin(a); cy = math.cos(a)
    hr.add(chain([H(sx * 0.85, 0.35 * cy + 0.1, 0.4), H(sx * 1.12, 0.55 * cy + 0.25, -0.15), H(sx * 1.05, 0.6 * cy + 0.35, -0.65)],
                 [0.24 * u, 0.18 * u, 0.06 * u], 0.05 * u), 0.08 * u)   # locks falling to the collar
hr.clip(Prim(lambda x, y, z: (-0.55 * u + hy) - y, v3((-9, -9, -9)), v3((9, 9, 9))), 0.03 * u)
hr.merge(ms, 0.0)
# the half mask: brow to the nose's tip, cheekbones, over the upper face; deep eye holes with lit pupils
mk.add(ellipsoid(H(0, -0.16, 0.32), (0.92 * u, 0.86 * u, 0.62 * u)), 0.0)
mk.add(rbox(H(0, -0.8, 0.42), (0.7 * u, 0.12 * u, 0.12 * u), frame((0, -1, 0.15)), rad=0.08 * u), 0.1 * u)    # a high arched brow ridge
for sx in (-1, 1):
    mk.add(ellipsoid(H(sx * 0.5, -0.68, -0.02), (0.3 * u, 0.16 * u, 0.15 * u)), 0.1 * u)       # cheekbones
    mk.add(rbox(H(sx * 0.42, -0.82, 0.55), (0.22 * u, 0.05 * u, 0.05 * u), frame((0, -1, 0), (math.cos(0.35 * sx), 0, math.sin(0.35 * sx))), rad=0.04 * u), 0.05 * u)   # brows arched in fixed surprise
mk.add(chain([H(0, -0.92, 0.3), H(0, -1.12, -0.05), H(0, -1.34, -0.3)], [0.12 * u, 0.12 * u, 0.06 * u]), 0.05 * u)   # a long nose, pointed down at you
mk.clip(Prim(lambda x, y, z: np.maximum(H(0, 0, -0.22)[2] + 0.12 * (x / u) ** 2 * u - z, y - (0.25 * u + hy)), v3((-9, -9, -9)), v3((9, 9, 9))), 0.03 * u)   # the mask's lower edge, curved up at the sides; open behind
mk.add(chain([H(0, -0.92, 0.3), H(0, -1.12, -0.05), H(0, -1.34, -0.3)], [0.12 * u, 0.12 * u, 0.06 * u]), 0.05 * u)   # (the nose runs below the edge)
for sx in (-1, 1):
    c = H(sx * 0.36, -0.82, 0.18)
    mk.sub(ellipsoid(c, (0.2 * u, 0.25 * u, 0.13 * u), frame((0, -1, 0), (math.cos(0.25 * sx), 0, math.sin(0.25 * sx)))), 0.03 * u)   # the eye holes, slanted
    dk.add(ellipsoid(c + v3((0, 0.06 * u, 0)), (0.2 * u, 0.1 * u, 0.13 * u), frame((0, -1, 0), (math.cos(0.25 * sx), 0, math.sin(0.25 * sx)))), 0.0)
    ey.add(sphere(c + v3((0, -0.02 * u, -0.01 * u)), 0.065 * u), 0.0)                             # a small gold light in each
    # crimson diamonds through the eyes, on the mask's face
    def dia(x, y, z, cx=c[0], cz=c[2], sx=sx):
        return np.maximum((np.abs(x - cx) / (0.3 * u) + np.abs(z - cz) / (0.62 * u)) - 1.0, np.abs(y - (c[1] + 0.02 * u)) - 0.16 * u)
    pd = Field(hd.g, 'dia'); pd.add(Prim(dia, c - 0.9 * u, c + 0.9 * u)); pd.a = np.maximum(pd.a, -(mk.a + np.float32(0.012 * u))).astype(np.float32)
    pd.a = np.maximum(pd.a, mk.a - np.float32(0.01 * u)).astype(np.float32)
    pt.merge(pd, 0.0)
sk.merge(mk, 0.0, op='sub')   # no skin through the mask
mk.add(rbox(mc + v3((0, 0.0, -0.045 * u)), (0.27 * u, 0.05 * u, 0.05 * u), rad=0.03 * u), 0.0)   # the teeth, a white row along the mouth's top
R.put('head', 'skin', surface(sk, 900, 4, 2))
R.put('head', 'mask', surface(mk, 700, 4, 2))
R.put('head', 'paint', surface(pt, 220, 2, 1))
R.put('head', 'eye', surface(ey, 60, 1, 1))
R.put('head', 'dark', surface(dk, 200, 2, 1))
R.put('head', 'hair', surface(hr, 700, 3, 1))
# the crown, crooked and too tall: a tin-gold band, nine uneven tines, paste jewels; tipped to his left
cr = small('crown', (-0.3, hz + 0.3 * u, -0.3), (0.3, hz + 1.0, 0.3), 0.0035)
CC = H(0, 0.1, 0.78); tilt = frame(nrm((0.18, 0.05, 1.0)))
def band_f(x, y, z):
    lx, ly, lz = [((x - CC[0]) * tilt[0, i] + (y - CC[1]) * tilt[1, i] + (z - CC[2]) * tilt[2, i]) for i in range(3)]
    r = np.sqrt(lx * lx + ly * ly)
    return np.maximum(np.abs(r - 0.8 * u) - 0.05 * u, np.abs(lz - 0.12 * u) - 0.2 * u)
cr.add(Prim(band_f, CC - 1.2 * u, CC + 1.2 * u))
up_ = tilt[:, 2]
for k in range(9):
    a = math.tau * k / 9 + 0.2; ln = (0.9 + 0.7 * ((k * 5) % 9) / 8) * u
    base = CC + tilt @ v3((0.8 * u * math.sin(a), -0.8 * u * math.cos(a), 0.3 * u)); out = tilt @ v3((math.sin(a), -math.cos(a), 0))
    cr.add(cone(base, base + up_ * ln + out * 0.18 * ln, 0.17 * u, 0.02 * u), 0.04 * u)
R.put('head', 'gold', surface(cr, 900, 3, 1))
jw = Field(cr.g, 'jewels')
for k in range(9):   # a paste jewel at each tine's foot
    a = math.tau * k / 9 + 0.2; p = CC + tilt @ v3((0.86 * u * math.sin(a), -0.86 * u * math.cos(a), 0.12 * u))
    jw.add(ellipsoid(p, (0.028, 0.028, 0.028)), 0.0)
R.put('head', 'spark', surface(jw, 120, 1, 1))
neck = F('neck'); neck.add(cone(P(0, 1.5, -0.005), P(0, 1.74, 0.01), 0.1, 0.085), 0.0)
R.put('neck', 'skin', surface(neck, 100))

# ---- the ruff: a great pleated millstone round his neck -----------------------------------------------------------------
rf = small('ruff', (-0.42, 1.48, -0.42), (0.42, 1.78, 0.42), 0.004)
RZ0 = B.sh_z + 0.055; RN = 34
def ruff_f(x, y, z):
    r = np.sqrt(x * x + (y - 0.01) ** 2); an = np.arctan2(x, -y)
    pl = np.abs(np.cos(an * RN / 2))
    rout = 0.235 + 0.022 * pl; th = 0.028 + 0.024 * pl * np.clip((r - 0.08) / 0.13, 0, 1)
    return np.maximum(np.maximum(np.abs(z - RZ0 - 0.01 * (r - 0.08) / 0.13) - th, r - rout), 0.075 - r)
rf.add(Prim(ruff_f, v3((-0.4, -0.4, RZ0 - 0.1)), v3((0.4, 0.4, RZ0 + 0.1))))
R.put('chest', 'ruff', surface(rf, 1000, 2, 1))

# ---- the tunic: a bandmaster's crimson coat over a king's paunch ---------------------------------------------------------
coat = F('coat'); pad = 0.011 * h
BELT = 0.98; HEM = 0.8
FK.torso(B, coat, pad, chest=1.0, waist=1.0, lats=1.2, bottom=BELT - 0.1)
coat.add(ellipsoid(P(0, 1.06, 0.07), (0.15, 0.13, 0.12)), 0.1)   # a king's belly, low and round                                     # the paunch, round and proud
rh_, dp_ = B.P['hips'] * h, B.P['depth']
sk2 = F('tails')
srows = [(HEM - 0.04, rh_ * 2.05, rh_ * dp_ * 2.2, 0.0), ((HEM + BELT) / 2, rh_ * 1.55, rh_ * dp_ * 1.7, -0.01), (BELT + 0.06, rh_ * 1.35 + pad, rh_ * dp_ * 1.5 + pad, -0.02)]
sk2.add(ellipse_loft(smooth_rows(srows), (P(-1.0, HEM - 0.1, 1.0), P(1.0, BELT + 0.08, -1.0))))
FK.drape(sk2, BELT - 0.02, HEM, n=7, depth=0.07, seed=0.4, lip=0.01)
FK.hem(sk2, HEM, n=7, amp=0.06, seed=0.4)
coat.merge(sk2, 0.05)
def tails_open(x, y, z):   # the tunic's skirts part in front below the belt, wider to the hem
    w = 0.03 + 0.12 * np.clip((BELT - z) / (BELT - HEM), 0, 1) ** 0.8
    return np.maximum(np.abs(x) - w, np.maximum(y + 0.02, z - BELT + 0.02))
coat.sub(Prim(tails_open, P(-0.4, HEM - 0.12, 0.7), P(0.4, BELT + 0.02, -0.05)), 0.014)
ob = surface(coat, 2400, 3, 1)
up, down = cut(ob, P(0, BELT, 0), (0, 0, 1))
R.put('chest', 'coat', up); R.put('spin', 'coat', down)
# the breeches' seat between the tails
pan = F('panel'); FK.torso(B, pan, 0.008 * h, top=BELT + 0.02, bottom=B.hip - 0.1)
R.put('spin', 'breeches', surface(pan, 260, 3, 1))
# a gold sash at the belt, a white crossbelt from his left shoulder to his right hip, gold frogging across the chest
sa = F('sash'); FK.torso(B, sa, pad + 0.022 * h, waist=1.0, top=BELT + 0.05, bottom=BELT - 0.03)
sa.add(ellipsoid(P(0, 1.06, 0.07), (0.15 + 0.03, 0.13 + 0.02, 0.12 + 0.03)), 0.1); sa.clip(Prim(lambda x, y, z: np.abs(z - (BELT + 0.01)) - 0.045, v3((-9, -9, -9)), v3((9, 9, 9))), 0.01)
R.put('spin', 'gold', surface(sa, 320, 3, 1))
cb = F('crossbelt'); FK.torso(B, cb, pad + 0.018 * h, waist=1.0, lats=1.2); cb.add(ellipsoid(P(0, 1.06, 0.07), (0.18, 0.16, 0.15)), 0.1)
nb = nrm(v3((1.0, 0, -1.15)))   # the belt's plane: from his left shoulder (x>0, high) to his right hip (x<0, low), a drum major's baldric
cb.clip(Prim(lambda x, y, z: np.abs((x - 0.0) * nb[0] + (z - 1.26) * nb[2]) - 0.045, v3((-9, -9, -9)), v3((9, 9, 9))), 0.006)
cb.clip(Prim(lambda x, y, z: z - 1.62, v3((-9, -9, -9)), v3((9, 9, 9))), 0.01)
R.put('chest', 'belt', surface(cb, 420, 2, 1))
obs_ = R.parts[('chest', 'coat')]
for k_, zz in enumerate((1.18, 1.26, 1.34, 1.42)):   # frogging: a gold cord across the chest, a button at each end
    pts = []
    for x in np.linspace(-0.15 + 0.008 * k_, 0.15 - 0.008 * k_, 9):
        hp = hit(obs_, v3((x, -0.8, zz)), (0, 1, 0))
        if hp: pts.append(np.array(hp[0]) + np.array((0, -0.006, 0)))
    if len(pts) > 3:
        R.put('chest', 'gold', TP.tube('gold', [Wv(q) for q in pts], [0.009] * len(pts), seg=4, subd=0))
        for q in (pts[0], pts[-1]): R.put('chest', 'gold', TP.revolve('gold', [(0, 0.018), (0.014, 0.013), (0.019, 0.0), (0, -0.004)], c=Wv(q), axis=(0, -1, 0), seg=6, subd=0))
# gold epaulettes with a heavy fringe, both shoulders
for s in (-1, 1):
    tp = hit(R.parts[('chest', 'coat')], P(s * (SX - 0.02), 2.2, -0.01), (0, 0, -1))
    c1 = np.array(tp[0]) + np.array((0, 0, 0.012)) if tp else P(s * SX, 1.6, 0)
    ep = small('ep', (s * SX - 0.18, 1.45, -0.18), (s * SX + 0.18, 1.85, 0.18), 0.003)
    ep.add(ellipsoid(c1, (0.12, 0.1, 0.03)), 0.0); ep.add(ellipsoid(c1 + v3((s * 0.08, 0, 0.0)), (0.05, 0.045, 0.025)), 0.02)
    R.put('chest', 'gold', surface(ep, 160, 4, 2))
    fr = []
    for i in range(11):
        t = -1.6 + 3.2 * i / 10; d = v3((s * math.cos(t), math.sin(t), 0))
        p0 = c1 + v3((d[0] * 0.11, d[1] * 0.09, -0.01)); fr.append(p0)
        R.put('chest', 'gold', TP.tube('gold', [Wv(p0), Wv(p0 + v3((d[0] * 0.025, d[1] * 0.015, -0.1)))], [0.014, 0.012], seg=4, subd=0))
    R.put('chest', 'gold', TP.tube('gold', [Wv(p) for p in fr], [0.015] * len(fr), seg=5, subd=0))

# ---- the mantle: magenta velvet off his shoulders to the floor, a train behind, an ermine collar -------------------------
MT, MH = 1.62, 0.04
ma = small('mantle', (-0.95, 0.0, -1.05), (0.95, 1.8, 0.35), 0.0065)
crow = [(z, rx * 1.32 + 0.06, ry * 1.5 + 0.08, cy + 0.02) for z, rx, ry, cy in B.torso_rows(0.03 * h)]
ma.add(ellipse_loft(smooth_rows([(-0.3, 0.7, 0.64, 0.22), (0.5, 0.55, 0.45, 0.1)] + crow), (P(-1, 0.0, 1), P(1, 1.8, -1))))
for s_ in (-1, 1): ma.add(sphere(P(s_ * SX * 0.95, 1.5, -0.02), 0.16), 0.1)
FK.drape(ma, 1.5, MH, n=11, depth=0.07, seed=1.7)
toon.shell(ma, 0.014)
def mantle_keep(x, y, z):   # Blender space: the back half and round the shoulders; the front edges fall from the shoulders' fronts
    edge = -0.06 + 0.1 * np.clip((1.45 - z) / 1.4, 0, 1)
    return np.maximum(edge - y, np.maximum(MH - z, z - MT))
ma.clip(Prim(mantle_keep, v3((-9, -9, -9)), v3((9, 9, 9))), 0.01)
FK.hem(ma, MH, n=11, amp=0.04, seed=1.7)
mob = surface(ma, 2300, 3, 1)
ca, rest = cut(mob, P(0, 1.14, 0), (0, 0, 1))
cb_, cc_ = cut(rest, P(0, 0.70, 0), (0, 0, 1))
R.put('capeA', 'robe', ca); R.put('capeB', 'robe', cb_)
# its gold hem band: the mantle's own bottom, cut off and gilded (no tube to miss the cloth)
cc_, gb_ = cut(cc_, P(0, MH + 0.075, 0), (0, 0, 1))
R.put('capeC', 'robe', cc_); gb_['thin'] = True; R.put('capeC', 'gold', gb_)
# the ermine collar: a white fur roll over the shoulders and round the back, black tails in it
er = small('ermine', (-SX - 0.32, 1.35, -0.45), (SX + 0.32, 1.85, 0.25), 0.0055)
ring = []
for k in range(15):
    a_ = 0.86 * math.pi + 1.28 * math.pi * k / 14; sa, ca2 = math.sin(a_), math.cos(a_)
    ring.append(P(ca2 * (SX - 0.04), 1.6 - 0.03 * abs(ca2) + 0.02 * max(0.0, sa), sa * 0.24 - 0.09))
FK.fur(er, ring, [0.1 + 0.012 * math.sin(i * 1.7) for i in range(len(ring))], clumps=14, depth=0.022, seed=0.8, k=0.06, grain=0.0)
er.sub(cone(P(0, 1.4, -0.015), P(0, 1.9, -0.02), 0.11, 0.13), 0.02)
eob = surface(er, 1000, 4, 1)
R.put('capeA', 'ermine', eob)
for k in range(1, 14, 2):   # ermine tails, black tips on the white
    q = ring[k]; d = nrm(v3((q[0], q[1] + 0.05, 0)))
    hp = hit([eob], v3(q) + d * 0.6 + v3((0, 0, 0.02)), -d)
    if hp: R.put('capeA', 'dark', TP.tube('dark', [Wv(np.array(hp[0])), Wv(np.array(hp[0]) + d * 0.01 + v3((0, 0, -0.05)))], [0.018, 0.008], seg=6, subd=0))

# ---- the arms: puffed, slashed magenta sleeves at the shoulder; tight crimson forearms; white gloves ---------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    shp, el, fs = B.sh[k], B.arms[k]['el'], B.arms[k]['fist']
    pf = F('puff' + k); FK.arm(B, pf, k, 0.02 * h, fore=False, bulk=1.0)
    # (pass 448, judge round 2: "boxy shoulder puffs") the puff is gored: six lobes of cloth swelling between the slashes,
    # pinched at the shoulder seam and at the band above the elbow, each lobe its own size
    ax0, ax1 = shp - v3((0, 0, 0.02)), lerp(shp, el, 0.86); mid = lerp(ax0, ax1, 0.45)
    for j in range(6):
        an = j / 6 * math.tau + 0.3; d = v3((math.cos(an), math.sin(an), 0)); sz = 1.0 + 0.12 * math.sin(j * 2.3 + side)
        pf.add(ell_along(ax0 + d * 0.03, ax1 + d * 0.03, 0.5, (0.055 * sz, 0.06 * sz), 0.15 * sz, off=tuple(d * 0.06 * sz + v3((side * 0.015, 0, 0)))), 0.03)
    pf.add(cone(ax1 - v3((0, 0, 0.01)), ax1 + v3((0, 0, 0.03)), 0.075, 0.08), 0.02)   # the band it gathers into
    pf.clip(Prim(lambda x, y, z: (EL + 0.06) - z, v3((-9, -9, -9)), v3((9, 9, 9))), 0.02)
    R.put('arm' + bone, 'puff', surface(pf, 620, 3, 1))
    for j in range(5):   # gold slashes down the puff, showing the lining
        a = -0.8 + 1.6 * j / 4 + (0 if side > 0 else math.pi)
        d = v3((side * math.cos(a), -math.sin(a), 0))
        pts = []
        for t in np.linspace(0.12, 0.78, 6):
            c0 = lerp(shp, el, t); hp = hit(R.parts[('arm' + bone, 'puff')], c0 + d * 0.5, -d)
            if hp: pts.append(np.array(hp[0]) + d * 0.004)
        if len(pts) > 3: R.put('arm' + bone, 'gold', TP.tube('gold', [Wv(q) for q in pts], [0.011] * len(pts), seg=5, subd=0))
    sl = F('sleeve' + k); FK.arm(B, sl, k, 0.012 * h, upper=False, to=0.82)
    sl.add(cone(el + v3((0, 0, 0.05)), el - v3((0, 0, 0.02)), 0.07, 0.065), 0.03)
    FK.limb_folds(sl, el + v3((0, 0, 0.05)), lerp(el, fs, 0.8), n=4, depth=0.008, seed=1.1 + side, joint=0.12, rings=2, ring_depth=0.008)
    R.put('elbow' + bone, 'coat', surface(sl, 380, 3, 1))
    cf = F('cuff' + k); cf.add(cone(lerp(el, fs, 0.62), lerp(el, fs, 0.8), 0.072, 0.09), 0.01); cf.sub(cone(lerp(el, fs, 0.6), lerp(el, fs, 0.84), 0.05, 0.06), 0.0)
    R.put('elbow' + bone, 'gold', surface(cf, 200, 2, 1))
    hand = F('hand' + k); FK.arm(B, hand, k, 0.004 * h, upper=False); FK.grip_hand(B, hand, k, cuff=0.0)
    hand.clip(Prim(lambda x, y, z: z - (EL - 0.18), P(-1, 0, 1), P(1, 3, -1)))
    R.put('elbow' + bone, 'glove', surface(hand, 480, 2, 1))
    for j in range(3):   # lit fuses wound up his gloves (shown while he burns)
        pts = [lerp(el, fs, 0.95 - 0.12 * t) + v3((side * 0.05 * math.cos(t * 3 + j * 2.1), -0.05 * math.sin(t * 3 + j * 2.1), 0)) for t in np.linspace(0, 2, 7)]
        R.put('elbow' + bone, 'burn', TP.tube('burn', [Wv(q) for q in pts], [0.007] * len(pts), seg=4, subd=0))

# ---- legs: white breeches over muscled legs, tall black boots with a gold cuff ---------------------------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    th = F('thigh' + k); FK.leg(B, th, k, 0.012 * h, to=0.62)
    FK.limb_folds(th, B.hipj[k], lerp(B.hipj[k], B.ank[k], 0.62), n=3, depth=0.007, seed=0.4 + side, joint=0.82, rings=2, ring_depth=0.007)
    R.put('leg' + bone, 'breeches', surface(th, 320, 3, 1))
    bo = F('boot' + k); FK.boot(B, bo, k, top=0.92, pad=0.004 * h, size=1.0, cuff=0.012 * h, point=1.2)
    bo.clip(Prim(lambda x, y, z: z - 0.52, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'boots', surface(bo, 560, 2, 1))
    gc = F('bcuff' + k); kn = B.knee[k]; dn = nrm(B.ank[k] - kn); top_p = lerp(B.ank[k], kn, 1.0)
    gc.add(cone(top_p + dn * 0.05, top_p - dn * 0.02, 0.085, 0.095), 0.006); gc.sub(cone(top_p + dn * 0.08, top_p - dn * 0.05, 0.06, 0.07), 0.0)
    gc.clip(Prim(lambda x, y, z: z - 0.52, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'gold', surface(gc, 180, 2, 1))

# ---- the Firework Sceptre (weapon bone): a drum major's mace, a gold staff wound in purple, its head a crowned cage of
# rockets, fuses lit ---------------------------------------------------------------------------------------------------------
c, a, fd, palm = B.grip['r']; s = B.hs['r']
Z0, ZH = -0.55, 0.62
def A(t): return c + a * t
R.put('weapon', 'gold', TP.tube('gold', [Wv(A(Z0 + 0.03)), Wv(A(0.2)), Wv(A(ZH + 0.02))], [0.026, 0.024, 0.028], seg=10, subd=0))
for t in (Z0 + 0.08, -0.12, 0.28, ZH - 0.02):
    R.put('weapon', 'gold', TP.tube('gold', [Wv(A(t - 0.02)), Wv(A(t + 0.02))], [0.036, 0.036], seg=10, subd=0))
R.put('weapon', 'gold', TP.revolve('gold', [(0, 0.06), (0.04, 0.045), (0.055, 0.0), (0.04, -0.045), (0, -0.06)], c=Wv(A(Z0 - 0.02)), axis=Wv(a), seg=14, subd=1))   # the orb at the butt
wind = [A(Z0 + 0.12 + j * 0.05) + (math.cos(j * 1.1) * fd + math.sin(j * 1.1) * palm) * 0.028 for j in range(int((ZH - Z0 - 0.16) / 0.05))]
R.put('weapon', 'ribbon', TP.tube('ribbon', [Wv(q) for q in wind], [0.01] * len(wind), seg=4, subd=0))
# the crowned cage: rings at its foot and top, six bars swelling round the rockets, seven tines on top
e1, e2 = nrm(fd), nrm(palm)
def ringp(t, r, n=16): return [Wv(A(t) + (math.cos(j / n * math.tau) * e1 + math.sin(j / n * math.tau) * e2) * r) for j in range(n + 1)]
for t, r in ((ZH + 0.02, 0.075), (ZH + 0.5, 0.11)): R.put('weapon', 'gold', TP.tube('gold', ringp(t, r), [0.013] * 17, seg=5, subd=0))
for j in range(6):
    an = j / 6 * math.tau; d = math.cos(an) * e1 + math.sin(an) * e2
    R.put('weapon', 'gold', TP.tube('gold', [Wv(A(t) + d * r) for r, t in ((0.075, ZH + 0.02), (0.18, ZH + 0.18), (0.19, ZH + 0.34), (0.11, ZH + 0.5))], [0.012] * 4, seg=5, subd=0))
for j in range(7):
    an = j / 7 * math.tau; d = math.cos(an) * e1 + math.sin(an) * e2
    R.put('weapon', 'gold', TP.tube('gold', [Wv(A(ZH + 0.5) + d * 0.11), Wv(A(ZH + 0.62) + d * 0.14)], [0.016, 0.003], seg=5, subd=0))
def rocket(base, d, ln, r):
    d = nrm(d); top = base + d * ln
    R.put('weapon', 'rocket', TP.tube('rocket', [Wv(base), Wv(base + d * ln * 0.5), Wv(top)], [r, r, r], seg=10, subd=0))
    R.put('weapon', 'rocket', TP.tube('rocket', [Wv(top), Wv(top + d * r * 3.2)], [r * 1.05, 0.002], seg=10, subd=0))
    return top + d * r * 3.4
tips = [rocket(A(ZH + 0.05), a, 0.58, 0.064)]
for j in range(4):
    an = j / 4 * math.tau + math.pi / 4; d = math.cos(an) * e1 + math.sin(an) * e2
    tips.append(rocket(A(ZH + 0.1) + d * 0.07, a + d * 0.35, 0.4, 0.04))
spiral = [A(ZH + 0.1 + j * 0.02) + (math.cos(j * 0.7) * e1 + math.sin(j * 0.7) * e2) * 0.068 for j in range(24)]
R.put('weapon', 'ruff', TP.tube('ruff', [Wv(q) for q in spiral], [0.01] * 24, seg=4, subd=0))   # a white spiral on the great rocket: a firework, not a club
for q in tips[1:]: R.put('weapon', 'spark', TP.revolve('spark', [(0, 0.025), (0.02, 0.0), (0, -0.025)], c=Wv(q), axis=Wv(a), seg=8, subd=0))
R.put('weapon', 'spark', TP.revolve('spark', [(0, 0.05), (0.03, 0.0), (0, -0.05)], c=Wv(A(ZH + 0.86)), axis=Wv(a), seg=8, subd=0))   # the star over the crown

# ---- the budget: a boss's 14000 triangles ----------------------------------------------------------------------------------
CAP = {'weapon': {'gold': 900, 'rocket': 420, 'ruff': 100, 'ribbon': 100, 'spark': 80}, 'head': {'spark': 80},
       'chest': {'gold': 700}, 'elbowL': {'burn': 60}, 'elbowR': {'burn': 60}, 'armL': {'gold': 120}, 'armR': {'gold': 120}, 'capeA': {'dark': 90}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        tot = sum(toon_rig.tris(o) for o in obs)
        if tot > cap:
            for o in obs: decimate(o, max(16, int(cap * toon_rig.tris(o) / tot)))
for _ in range(4):
    total = sum(toon_rig.tris(o) for obs in R.parts.values() for o in obs)
    if total <= 13800: break
    big = sum(toon_rig.tris(o) for obs in R.parts.values() for o in obs if toon_rig.tris(o) > 200)
    kk = max(0.5, 1 - (total - 13700) / max(big, 1))
    for obs in R.parts.values():
        for o in obs:
            t = toon_rig.tris(o)
            if t > 200 and not o.get('thin'): decimate(o, int(t * kk))   # a thin band decimated spikes across the hem
names = R.bake()
result = toon_rig.report(names)
result['slots'] = {n.split(':')[1]: toon_rig.tris(bpy.data.objects[n]) for n in names}
result['head_top'] = round(float(hz + 0.95 * u), 3)
assert result['tris'] <= 14000, f'{result["tris"]} triangles: over a boss budget (tests/oswin-mesh.cjs)'
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
