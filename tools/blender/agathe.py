# Mother Agathe of Stormhold (STORY.md 11, pass 297, the boss rework): the whalers' matriarch in her oilskins, with a
# great gaff hook that never lets go. The world card's idea (docs/story/world/11-agathe.png) drawn as a souls boss: a
# tall, stooped old woman who has held one rope through every storm. One rigid piece per bone of js/rig.js's skeleton at
# scale 1 (MODEL_DEFS.motherAgathe), named agathe:<bone>__<slot>; the game draws her 1.95x (about 3.9 m to the hat).
# Rest pose: upright, arms hanging. Bones: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# shoulders x +-.38, y 1.55, elbows y 1.25, wrists .95; hips x +-.15, y .9, knees .45; loinF (0, .93, .2), loinB
# (0, .93, -.2); the cape's chain capeA (0, 1.58, -.24), capeB (0, 1.14, -.3), capeC (0, .70, -.34).
#
# The look: a sou'wester pulled low, its brim long at the back, under it a gaunt grey face, sunken black sockets with a
# pale light deep in them (the left one larger: the right is scarred half shut), a long hooked nose, a lipless mouth a
# little open on a few teeth; long wet white hair hanging in ropes from under the hat. A hump on her upper back. Yellow
# oilskins, storm-dark: a high collar, toggles, a long coat to the shins split in front, its hem torn; over her shoulders
# a tarred black shawl, and a tarpaulin cape torn into strips down her back. A whale's shoulder blade strapped on her left
# shoulder for a pauldron, three ribs rising off it (her silhouette's asymmetry); a necklace of whale teeth; a rope coiled
# over her right shoulder and across her breast; a broad belt with two flensing knives and a ring of small iron hooks.
# Bare grey hands, big-knuckled, rope bound round the wrists. Sea boots.
# The gaff (the weapon bone, its haft along +z through the right fist, the hook rising off its head; the same reach as
# before, so every key pose and hitbox holds): a long tarred haft lashed with rope, a black iron hook as thick as a wrist
# curling over to a barbed point, an iron spike at the butt. In the storm (`storm` slots) a seam of lightning runs the
# hook's inner curve and the great tooth on her breast.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- agathe --export; node tools/pack-baked.cjs agathe
import math, importlib
import bpy
import numpy as np
import toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon_rig): importlib.reload(m)
from sdf_sculpt import Grid, Field, v3, sphere, ellipsoid, cone, chain, noise, Prim
from toon_rig import P, Rig, surface, cut, decimate
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'oil': (0.86, 0.6, 0.07), 'tar': (0.05, 0.05, 0.06), 'skin': (0.58, 0.6, 0.55), 'hair': (0.86, 0.87, 0.84), 'bone': (0.9, 0.85, 0.7),
       'dark': (0.02, 0.015, 0.015), 'eye': (0.75, 0.95, 1.0), 'iron': (0.17, 0.17, 0.19), 'steel': (0.42, 0.44, 0.48), 'rope': (0.55, 0.44, 0.27),
       'leather': (0.2, 0.12, 0.07), 'wood': (0.3, 0.21, 0.13), 'storm': (0.7, 0.82, 1.0),
       'hat': (0.12, 0.1, 0.06), 'hand': (0.5, 0.5, 0.45), 'grime': (0.15, 0.12, 0.06)}
R = Rig('agathe:', COL)
SX, EL, WR = 0.38, 1.25, 0.95
G = P

def field(name, lo, hi, vox=0.0065):
    a, b = P(*lo), P(*hi)
    return Field(Grid(np.minimum(a, b), np.maximum(a, b), vox), name)

def frustum(y0, y1, r0, r1, z0=0.0, z1=0.0, flute=0.0, n=11):
    """An elliptical frustum along game y: radii r0 = (x, z) at y0 to r1 at y1, its centre's z from z0 to z1. `flute`: stiff
    folds round it, n of them, that deep (a share of the radius) at y0, none at y1 (pass 360: the coat hung as a tube)."""
    def f(x, y, z):   # Blender space: x, y = -game z, z = game y
        t = np.clip((z - y0) / (y1 - y0), 0, 1)
        rx = r0[0] + (r1[0] - r0[0]) * t; rz = r0[1] + (r1[1] - r0[1]) * t; cz = -(z0 + (z1 - z0) * t)
        if flute:
            w = 1 + flute * (1 - t) ** 1.3 * np.cos(n * np.arctan2(y - cz, x)); rx = rx * w; rz = rz * w
        k = np.sqrt((x / rx) ** 2 + ((y - cz) / rz) ** 2)
        return np.maximum((k - 1) * np.minimum(rx, rz), np.maximum(y0 - z, z - y1))
    m = max(r0 + r1) + max(abs(z0), abs(z1))
    return Prim(f, P(-m, y0, m), P(m, y1, -m))

def ragged(f, y_hem, amp, freq, seed, lo, hi):
    """Tears the hem: the field is cut by a wavy floor amp high round y_hem."""
    f.clip(Prim(lambda x, y, z: (y_hem + amp * noise(x, y, 0, freq, seed) + amp * 0.6 * noise(x, y, 0, freq * 2.7, seed + 3)) - z, P(*lo), P(*hi)))

# ==== HEAD (head bone) ===================================================================================================
HC = np.array([0.0, 1.83, 0.035])   # the skull's centre, a little forward: her head hangs before her hump
fa = field('face', (-0.15, 1.62, -0.12), (0.15, 1.98, 0.2), 0.0035)
fa.add(ellipsoid(G(*HC), (0.082, 0.098, 0.1)), 0.0)                                   # the skull, long and narrow
fa.add(ellipsoid(G(0, 1.745, 0.07), (0.056, 0.06, 0.07)), 0.03)                         # the long jaw
fa.add(sphere(G(0, 1.69, 0.1), 0.024), 0.03)                                            # the chin, jutting
for s in (-1, 1):
    fa.add(ellipsoid(G(s * 0.055, 1.81, 0.1), (0.025, 0.02, 0.02)), 0.015)              # the cheekbones, high and sharp
    fa.sub(sphere(G(s * 0.058, 1.755, 0.125), 0.03), 0.02)                              # the cheeks hollow under them
fa.add(ellipsoid(G(0, 1.855, 0.115), (0.07, 0.02, 0.022)), 0.012)                       # the brow ridge, heavy
EYE = {1: np.array([0.034, 1.825, 0.118]), -1: np.array([-0.034, 1.822, 0.118])}
fa.sub(sphere(G(*EYE[1]), 0.025), 0.008)                                                 # the sockets, deep
fa.sub(ellipsoid(G(*EYE[-1]), (0.025, 0.02, 0.014)), 0.008)                              # the right one scarred half shut
fa.add(chain([G(0, 1.842, 0.125), G(0, 1.815, 0.148), G(0, 1.788, 0.152), G(0, 1.772, 0.138)], [0.012, 0.016, 0.014, 0.006], 0.01), 0.012)   # the hooked nose
fa.sub(ellipsoid(G(0, 1.735, 0.128), (0.036, 0.012, 0.02)), 0.006)                     # the mouth, lipless, a little open
fa.add(chain([G(-0.06, 1.88, 0.11), G(-0.03, 1.83, 0.128), G(-0.012, 1.775, 0.13)], [0.004, 0.005, 0.003]), 0.002)   # the scar down the right eye
fa.add(cone(G(0, 1.7, 0.0), G(0, 1.6, -0.01), 0.05, 0.055), 0.03)                       # the neck's top, into the collar
R.put('head', 'skin', surface(fa, 820, 6, 3))
dk = field('dark', (-0.1, 1.68, 0.05), (0.1, 1.88, 0.17), 0.003)
dk.add(sphere(G(*(EYE[1] - [0, 0, 0.01])), 0.021)); dk.add(ellipsoid(G(*(EYE[-1] - [0, 0, 0.01])), (0.02, 0.015, 0.01)))
dk.add(ellipsoid(G(0, 1.735, 0.122), (0.032, 0.012, 0.012)))
R.put('head', 'dark', surface(dk, 220, 2, 1))
ey = field('eye', (-0.08, 1.78, 0.08), (0.08, 1.87, 0.15), 0.0025)
ey.add(sphere(G(*(EYE[1] + [0, 0, 0.004])), 0.015)); ey.add(sphere(G(*(EYE[-1] + [0, -0.001, 0.006])), 0.009))   # (pass 360) bigger: the light in her sockets reads at the game camera
R.put('head', 'eye', surface(ey, 120, 2, 1))
for i, x in enumerate((-0.022, -0.006, 0.012, 0.026)):   # a few teeth, long and uneven
    y0 = 1.744 if i % 2 else 1.728
    R.put('head', 'bone', TP.tube('bone', [tuple(G(x, y0, 0.132)), tuple(G(x, y0 + (0.014 if i % 2 else -0.014) * -1, 0.134))], [0.005, 0.0015], seg=6, subd=0))
# the hair: long wet white ropes from under the hat, down her back and over her shoulders
hr = field('hair', (-0.28, 1.25, -0.3), (0.28, 1.95, 0.15), 0.0045)
rng = np.random.default_rng(11)
for k in range(13):
    a = math.radians(-120 + 240 * k / 12) + rng.uniform(-0.08, 0.08)   # round the back of the head, 0 = straight behind
    sx, sz = math.sin(a), -math.cos(a)
    b0 = np.array([sx * 0.085, 1.86, HC[2] + sz * 0.09])
    out = 0.05 + 0.04 * abs(sx); ln = rng.uniform(0.33, 0.52) * (0.75 if abs(sx) > 0.8 else 1)
    pts = [b0, b0 + [sx * out * 0.6, -0.1, sz * out * 0.6], b0 + [sx * out, -0.25, sz * out + 0.01 * sx], b0 + [sx * out * 1.1 + rng.uniform(-0.02, 0.02), -ln, sz * out * 1.2]]
    hr.add(chain([G(*p) for p in pts], [0.022, 0.024, 0.017, 0.004], 0.015), 0.012)
R.put('head', 'hair', surface(hr, 440, 6, 3))
# the sou'wester: a low crown, its brim short over her brow and long down her back, dented
hat = field('hat', (-0.42, 1.6, -0.5), (0.42, 2.08, 0.34), 0.004)
hat.add(ellipsoid(G(0, 1.91, HC[2] - 0.005), (0.108, 0.118, 0.095)), 0.0)
hat.add(ellipsoid(G(0.02, 1.97, HC[2] - 0.03), (0.08, 0.085, 0.06)), 0.03)   # the crown slumped back
hat.clip(Prim(lambda x, y, z: 1.875 - z, P(-1, 1.6, 1), P(1, 2.2, -1)))
def brim(x, y, z):
    gz = -y - HC[2]; r = np.sqrt(x * x + gz * gz) + 1e-9; back = np.clip(-gz / r, 0, 1); front = np.clip(gz / r, 0, 1)
    R0 = 0.235 + 0.15 * back ** 1.2 - 0.005 * front
    zb = 1.885 + 0.01 * front * (r / R0) - 0.17 * back * (r / R0) ** 1.6 - 0.07 * (1 - back - front) * (r / R0) ** 2 - 0.02 * (r / R0) ** 3
    return np.maximum(np.abs(z - zb) - 0.009, r - R0)
hat.add(Prim(brim, P(-0.4, 1.6, 0.32), P(0.4, 1.95, -0.48)), 0.012)
hat.sub(sphere(G(0.05, 1.99, HC[2] + 0.04), 0.035), 0.02)                               # a dent in the crown
hat.add(ellipsoid(G(0, 1.884, HC[2]), (0.112, 0.091, 0.012)), 0.006)                    # the band round the crown
R.put('head', 'hat', surface(hat, 500, 6, 3))   # (pass 360) the sou'wester tarred near black: her pale face reads under its brim
for s in (-1, 1):   # the chin strap, tarred cord from the brim's sides under the jaw
    R.put('head', 'tar', TP.tube('tar', [tuple(G(s * 0.105, 1.87, 0.02)), tuple(G(s * 0.075, 1.76, 0.05)), tuple(G(0, 1.69, 0.085))], [0.007, 0.007, 0.007], seg=6, subd=0))

# ==== THE COAT: chest (collar to the waist), spin (the waist), loinF / loinB (the skirts) =================================
WAIST = 1.0
co = field('coat', (-0.5, 0.92, -0.42), (0.5, 1.78, 0.35))
co.add(frustum(0.95, 1.38, (0.22, 0.17), (0.27, 0.2), 0.01, -0.01), 0.0)                # the body, broad and deep
co.add(ellipsoid(G(0, 1.42, -0.02), (0.29, 0.2, 0.15)), 0.06)                            # the chest under the shoulders
co.add(ellipsoid(G(0, 1.5, -0.13), (0.22, 0.17, 0.16)), 0.08)                            # the hump on her upper back
for s in (-1, 1): co.add(sphere(G(s * (SX - 0.06), 1.49, -0.02), 0.1), 0.08)            # the shoulders
co.add(cone(G(0, 1.5, 0.0), G(0, 1.74, 0.02), 0.15, 0.135), 0.03)                       # the high collar
co.sub(cone(G(0, 1.55, 0.02), G(0, 1.8, 0.04), 0.078, 0.088), 0.01)
co.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - 0.03 - 0.06 * np.clip((z - 1.6) / 0.15, 0, 1), np.maximum(y + 0.05, 1.6 - z)), P(-0.3, 1.55, 0.5), P(0.3, 1.8, 0.0)), 0.01)   # its front open at the throat
ob = surface(co, 1080, 10, 6)
up, down = cut(ob, P(0, WAIST, 0), (0, 0, 1))
R.put('chest', 'oil', up); R.put('spin', 'oil', down)
for y in (1.44, 1.3, 1.16):   # wooden toggles down the front, a little to her left (the coat wraps over)
    R.put('chest', 'wood', TP.tube('wood', [tuple(G(0.025, y, 0.205 if y < 1.4 else 0.21)), tuple(G(0.085, y + 0.01, 0.195))], [0.012, 0.012], seg=6, subd=0))
# the skirts: from the waist to the shins, flared, split in front, the hem torn; a shell, so a stride shows the boots
sk = field('skirt', (-0.6, 0.12, -0.6), (0.6, 1.02, 0.6))
sk.add(frustum(0.2, 1.0, (0.48, 0.41), (0.235, 0.18), 0.03, 0.0, 0.07), 0.0)   # (pass 360) flared wider, in stiff oilskin folds
sk.sub(frustum(0.15, 0.96, (0.455, 0.385), (0.205, 0.15), 0.03, 0.0, 0.07), 0.0)
sk.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - (0.012 + 0.12 * np.clip((0.85 - z) / 0.65, 0, 1) ** 0.8), np.maximum(y + 0.05, z - 0.85)), P(-0.3, 0.1, 0.6), P(0.3, 0.9, -0.05)), 0.01)
ragged(sk, 0.22, 0.05, 7.0, 4, (-0.6, 0.05, -0.6), (0.6, 0.5, 0.6))
sk.clip(Prim(lambda x, y, z: z - 0.985, P(-1, 0.9, 1), P(1, 1.1, -1)))
ob = surface(sk, 800, 8, 4)
# (pass 360) the hem's last hand-span black with tar and bilge, a dark band under the ochre (judges 297: "toy-yellow", grime bands)
ob, hem = cut(ob, P(0, 0.44, 0.0), (0, 0, 1))
for o, slot in ((ob, 'oil'), (hem, 'grime')):
    front, back = cut(o, P(0, 0.5, 0.0), (0, -1, 0))
    R.put('loinF', slot, front); R.put('loinB', slot, back)
# the belt, broad leather, an iron buckle; two flensing knives on her left hip, a ring of small hooks on her right
be = field('belt', (-0.32, 0.9, -0.3), (0.32, 1.08, 0.3), 0.004)
be.add(frustum(0.955, 1.025, (0.245, 0.19), (0.25, 0.195), 0.01, 0.01), 0.0)
R.put('spin', 'leather', surface(be, 500, 4, 2))
R.put('spin', 'iron', TP.revolve('iron', [(0.0, 0.012), (0.035, 0.01), (0.04, 0.0), (0.0, -0.004)], c=tuple(G(0, 0.99, 0.205)), axis=(0, -1, 0), seg=4, subd=0))
for i, (dx, tilt) in enumerate(((0.2, 0.25), (0.15, 0.1))):
    h0 = np.array([dx, 0.98, 0.14 - i * 0.05]); h1 = h0 + [0.03 + tilt * 0.1, 0.12, 0.0]
    R.put('spin', 'bone', TP.tube('bone', [tuple(G(*h0)), tuple(G(*h1))], [0.018, 0.02], seg=8, subd=0))   # the handle, whalebone
    b1 = h0 - [tilt * 0.12, 0.26, -0.01]
    R.put('spin', 'steel', TP.blade('steel', [tuple(G(*h0)), tuple(G(*((h0 + b1) / 2 + [0.02, 0, 0]))), tuple(G(*b1))], [0.035, 0.04, 0.004], (0, -1, 0), 0.006, 0))
for k in range(4):   # small iron hooks on a ring at her right hip
    a = -0.6 + k * 0.4; p0 = np.array([-0.22 + 0.04 * math.sin(a), 0.93, 0.08 + 0.05 * math.cos(a)])
    R.put('spin', 'iron', TP.tube('iron', [tuple(G(*p0)), tuple(G(*(p0 + [0, -0.12, 0]))), tuple(G(*(p0 + [0, -0.17, 0.04]))), tuple(G(*(p0 + [0, -0.14, 0.06])))], [0.008, 0.008, 0.007, 0.002], seg=6, subd=0))

# ==== over the shoulders: the tarred shawl (chest), the torn cape down her back (capeA, capeB, capeC) =====================
sh = field('shawl', (-0.6, 1.1, -0.5), (0.6, 1.75, 0.4))
sh.add(frustum(1.18, 1.66, (0.5, 0.38), (0.2, 0.17), -0.04, 0.0), 0.0)
sh.sub(frustum(1.13, 1.64, (0.475, 0.355), (0.18, 0.15), -0.04, 0.0), 0.0)
sh.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - (0.04 + 0.16 * np.clip((1.6 - z) / 0.4, 0, 1)), y + 0.02), P(-0.5, 1.1, 0.5), P(0.5, 1.7, 0.0)), 0.01)   # open in front
ragged(sh, 1.24, 0.06, 9.0, 8, (-0.6, 1.1, -0.5), (0.6, 1.45, 0.4))
R.put('chest', 'tar', surface(sh, 560, 6, 3))
ca = field('cape', (-0.6, 0.15, -0.6), (0.6, 1.66, 0.1))
ca.add(frustum(0.25, 1.6, (0.52, 0.44), (0.3, 0.27), -0.03, -0.06), 0.0)
ca.sub(frustum(0.2, 1.58, (0.495, 0.415), (0.275, 0.245), -0.03, -0.06), 0.0)
ca.clip(Prim(lambda x, y, z: 0.06 - y, P(-1, 0, 1), P(1, 2, -1)))   # only behind her (game z < -0.06)
for x0, top in ((-0.2, 0.62), (0.06, 0.5), (0.28, 0.7)):   # torn into strips up from the hem
    ca.sub(Prim(lambda x, y, z, x0=x0, top=top: np.maximum(np.abs(x - x0 - 0.02 * np.sin(z * 9)) - 0.018 * (1 + (top - z) * 2), z - top), P(x0 - 0.12, 0.6, 0.0), P(x0 + 0.12, top + 0.02, -1)), 0.006)
ragged(ca, 0.3, 0.07, 6.0, 12, (-0.6, 0.1, -0.6), (0.6, 0.6, 0.1))
ca.clip(Prim(lambda x, y, z: z - 1.58, P(-1, 1.5, 1), P(1, 1.7, -1)))
ob = surface(ca, 860, 8, 4)
a_, rest = cut(ob, P(0, 1.14, 0), (0, 0, 1))
b_, c_ = cut(rest, P(0, 0.7, 0), (0, 0, 1)) if rest is not None else (None, None)
R.put('capeA', 'tar', a_); R.put('capeB', 'tar', b_); R.put('capeC', 'tar', c_)

# ==== the whale teeth, the rope, the whalebone pauldron ====================================================================
th = field('teeth', (-0.25, 1.25, -0.05), (0.25, 1.62, 0.32), 0.0035)
for k in range(9):   # whale teeth on a cord round the collar's foot, the middle one the biggest
    a = (k - 4) * 0.27; c0 = np.array([math.sin(a) * 0.2, 1.53 - 0.04 * math.cos(a), 0.06 + math.cos(a) * 0.15])
    L = 0.09 if k == 4 else 0.055 - 0.004 * abs(k - 4)
    tip = c0 + [math.sin(a) * 0.01, -L, 0.03]
    th.add(chain([G(*c0), G(*((c0 + tip) / 2 + [0, 0, 0.012])), G(*tip)], [0.017 if k == 4 else 0.012, 0.014 if k == 4 else 0.01, 0.003], 0.004), 0.003)
R.put('chest', 'bone', surface(th, 260, 3, 2))
R.put('chest', 'storm', TP.tube('storm', [tuple(G(0, 1.52, 0.235)), tuple(G(0, 1.475, 0.25)), tuple(G(0.003, 1.44, 0.262))], [0.005, 0.005, 0.002], seg=5, subd=0))
cord = [G(math.sin((k - 6) * 0.27) * 0.2, 1.535 - 0.04 * math.cos((k - 6) * 0.27), 0.05 + math.cos((k - 6) * 0.27) * 0.15) for k in range(13)]
R.put('chest', 'rope', TP.tube('rope', [tuple(p) for p in cord], [0.007] * 13, seg=5, subd=0))
# the rope coiled over her right shoulder and across her breast to her left hip, and down her back
rp = [(-0.3, 1.62, 0.0), (-0.22, 1.52, 0.17), (-0.05, 1.33, 0.235), (0.14, 1.15, 0.24), (0.27, 1.02, 0.17), (0.3, 1.0, 0.0), (0.24, 1.1, -0.2), (0.05, 1.3, -0.28), (-0.2, 1.52, -0.22), (-0.3, 1.62, 0.0)]
for off in (0.0, 0.022):
    R.put('chest', 'rope', TP.tube('rope', [tuple(G(x * (1 + off), y + off, z * (1 + off))) for x, y, z in rp], [0.017] * len(rp), seg=7, subd=1))
# the pauldron: a whale's shoulder blade over her left shoulder, wrapped in tarred leather, strapped on (armL)
pa = field('pauldron', (0.15, 1.3, -0.35), (0.75, 2.15, 0.3), 0.005)
PC = np.array([SX + 0.02, 1.58, -0.01])
pa.add(ellipsoid(G(*PC), (0.15, 0.17, 0.08)), 0.0)
pa.sub(ellipsoid(G(*(PC - [0.0, 0.05, 0])), (0.13, 0.15, 0.08)), 0.0)
pa.clip(Prim(lambda x, y, z: 1.45 - z, P(0, 1.2, 1), P(1, 2, -1)))
R.put('armL', 'leather', surface(pa, 300, 5, 3))   # (pass 360) tarred leather over the blade: a pale disc there read as a placeholder
# (pass 360) the three ribs ride her back (chest), rising behind the left shoulder like a mast's spars: on the arm they
# swung out with every raised arm and read as a giant pale claw (judges 360)
rb = field('ribs', (-0.1, 1.35, -0.6), (0.7, 2.3, 0.1), 0.005)
for i, (dx, h, lean) in enumerate(((0.32, 0.5, 0.04), (0.2, 0.66, 0.0), (0.08, 0.5, -0.04))):
    b0 = np.array([dx, 1.56, -0.2])
    rb.add(chain([G(*b0), G(*(b0 + [lean * 0.5, h * 0.45, -0.05])), G(*(b0 + [lean, h * 0.85, -0.12])), G(*(b0 + [lean * 1.2, h, -0.24]))], [0.034, 0.026, 0.016, 0.003], 0.01), 0.015)
R.put('chest', 'bone', surface(rb, 300, 5, 3))
R.put('armL', 'leather', TP.tube('leather', [tuple(G(SX + 0.13, 1.44, 0.1)), tuple(G(SX + 0.16, 1.4, 0.0)), tuple(G(SX + 0.13, 1.44, -0.1))], [0.012] * 3, seg=6, subd=0))

# ==== ARMS: oilskin sleeves cut at the elbow, rope round the wrists, big grey hands closed as on a haft ====================
for s, k in ((1, 'L'), (-1, 'R')):
    x = s * SX
    sl = field('sleeve' + k, (x - 0.2, 0.86, -0.2), (x + 0.2, 1.68, 0.2))
    sl.add(sphere(G(x, 1.53, -0.01), 0.1), 0.0)
    sl.add(cone(G(x, 1.53, -0.01), G(x, EL, 0.0), 0.098, 0.088), 0.04)
    sl.add(sphere(G(x, EL, 0.0), 0.088), 0.03)
    sl.add(cone(G(x, EL, 0.0), G(x, 1.0, 0.01), 0.088, 0.1), 0.03)                       # the cuff flares, stiff with salt
    sl.sub(cone(G(x, 1.06, 0.01), G(x, 0.96, 0.01), 0.06, 0.075), 0.0)
    ragged(sl, 0.985, 0.012, 20.0, 20 + s, (x - 0.2, 0.9, -0.2), (x + 0.2, 1.1, 0.2))
    ob = surface(sl, 350, 6, 3)
    ob2 = ob.copy(); ob2.data = ob.data.copy(); bpy.context.scene.collection.objects.link(ob2)
    upo, _ = cut(ob, P(x, EL, 0), (0, 0, 1)); _, downo = cut(ob2, P(x, EL + 0.06, 0), (0, 0, 1))
    downo, cuff = cut(downo, P(x, 1.08, 0), (0, 0, 1))   # (pass 360) the cuffs black with tar, as the hem
    R.put('arm' + k, 'oil', upo); R.put('elbow' + k, 'oil', downo); R.put('elbow' + k, 'grime', cuff)
    # (pass 360) the hands a third bigger, long gnarled fingers apart round the haft, knuckles and dark nails: never mittens
    HK = 1.35
    def H(dx, y, z): return G(x + dx * HK, 0.905 + (y - 0.905) * HK, z * HK)
    hd = field('hand' + k, (x - 0.17, 0.66, -0.18), (x + 0.17, 1.08, 0.19), 0.003)
    hd.add(cone(H(0, 1.0, 0.0), H(0, 0.94, 0.0), 0.034 * HK, 0.042 * HK), 0.0)            # the wrist, bony
    hd.add(ellipsoid(H(0, 0.89, 0.0), (0.042 * HK, 0.05 * HK, 0.052 * HK)), 0.015)          # the palm
    for j in range(4):   # the fingers closed round the haft (it runs along z through y .905): long, apart, big knuckles
        zz = 0.042 - j * 0.028
        f0 = H(-s * 0.04, 0.915, zz); f1 = H(-s * 0.066, 0.874, zz); f2 = H(-s * 0.042, 0.852, zz); f3 = H(-s * 0.006, 0.862, zz)
        hd.add(chain([f0, f1, f2, f3], [0.0125 * HK, 0.012 * HK, 0.0105 * HK, 0.006 * HK], 0.003), 0.004)
        hd.add(sphere(H(-s * 0.066, 0.874, zz), 0.0135 * HK), 0.004)                         # the knuckle
    hd.add(chain([H(s * 0.035, 0.92, 0.035), H(s * 0.012, 0.89, 0.065), H(-s * 0.02, 0.88, 0.07)], [0.015 * HK, 0.012 * HK, 0.007 * HK], 0.004), 0.006)   # the thumb
    nl = field('nail' + k, (x - 0.17, 0.66, -0.18), (x + 0.17, 1.08, 0.19), 0.003)
    for j in range(4):
        zz = 0.042 - j * 0.028
        nl.add(chain([H(-s * 0.012, 0.858, zz), H(s * 0.004, 0.868, zz)], [0.0075 * HK, 0.002], 0.002))
    R.put('elbow' + k, 'dark', surface(nl, 60, 2, 1))
    R.put('elbow' + k, 'hand', surface(hd, 360, 4, 2))   # (pass 360) the hands their own slot: a weathered grey, a step under the face
    for j in range(3):   # rope bound round the wrist
        yy = 1.0 - j * 0.022
        R.put('elbow' + k, 'rope', TP.revolve('rope', [(0.048, 0.008), (0.056, 0.0), (0.048, -0.008)], c=tuple(G(x, yy, 0.0)), axis=(0, 0, 1), seg=12, subd=0))

# ==== LEGS: tarred trousers (leg bones), folded sea boots (knee bones) ======================================================
for s, k in ((1, 'L'), (-1, 'R')):
    x = s * 0.15
    tg = field('thigh' + k, (x - 0.2, 0.38, -0.2), (x + 0.2, 1.0, 0.2))
    tg.add(cone(G(x, 0.92, 0.0), G(x, 0.45, 0.0), 0.11, 0.082), 0.0)
    tg.add(sphere(G(x, 0.45, 0.0), 0.08), 0.02)
    R.put('leg' + k, 'tar', surface(tg, 360, 5, 3))
    bo = field('boot' + k, (x - 0.15, -0.02, -0.2), (x + 0.15, 0.6, 0.3), 0.005)
    bo.add(sphere(G(x, 0.45, 0.0), 0.08), 0.0)
    bo.add(cone(G(x, 0.45, 0.0), G(x, 0.1, -0.01), 0.088, 0.075), 0.02)
    bo.add(cone(G(x, 0.47, 0.0), G(x, 0.36, 0.0), 0.11, 0.1), 0.01)                       # the fold at the top
    bo.add(ellipsoid(G(x, 0.06, 0.06), (0.075, 0.15, 0.06)), 0.04)                          # the foot, long and heavy
    bo.clip(Prim(lambda xx, yy, zz: -zz, P(-1, -0.1, 1), P(1, 1, -1)))
    R.put('knee' + k, 'tar', surface(bo, 420, 5, 3))

# ==== THE GAFF (the weapon bone): the haft along +z through the right fist; the hook rising off its head =================
BX, BY = -SX, WR - 0.045
HEAD = 1.4
def W(dy, z, dx=0.0): return tuple(G(BX + dx, BY + dy, z))
R.put('weapon', 'wood', TP.tube('wood', [W(0, -0.82), W(0, 0.0), W(0, 0.7), W(0, HEAD)], [0.026, 0.029, 0.028, 0.027], seg=10, subd=1))
for z0 in (-0.15, 0.32, 0.86, 1.18):   # rope lashings, tarred
    R.put('weapon', 'rope', TP.revolve('rope', [(0.03, 0.03), (0.037, 0.0), (0.03, -0.03)], c=W(0, z0), axis=tuple(G(0, 0, 1) - G(0, 0, 0)), seg=10, subd=0))
# the hook: round black iron as thick as a wrist, up and forward off the socket, over, and down to a barbed point
HOOK = [(0.0, HEAD - 0.05), (0.03, HEAD + 0.12), (0.12, HEAD + 0.3), (0.28, HEAD + 0.44), (0.42, HEAD + 0.5), (0.53, HEAD + 0.43), (0.56, HEAD + 0.28),
        (0.5, HEAD + 0.14), (0.4, HEAD + 0.08), (0.3, HEAD + 0.1)]
HR = [0.05, 0.05, 0.046, 0.042, 0.038, 0.034, 0.03, 0.024, 0.016, 0.003]
# (the hook rises in game y off the haft's head: dy is up, z along the haft)
hk = field('hook', (BX - 0.1, BY - 0.15, HEAD - 0.2), (BX + 0.1, BY + 0.7, HEAD + 0.65), 0.004)
hk.add(chain([G(BX, BY + dy, z) for dy, z in HOOK], HR, 0.02), 0.0)
hk.add(chain([G(BX, BY + 0.43, HEAD + 0.12), G(BX, BY + 0.38, HEAD + 0.2), G(BX, BY + 0.4, HEAD + 0.26)], [0.018, 0.012, 0.002], 0.004), 0.01)   # the barb
hk.add(chain([G(BX, BY - 0.02, HEAD + 0.02), G(BX, BY - 0.1, HEAD + 0.06), G(BX, BY - 0.16, HEAD + 0.16)], [0.03, 0.02, 0.003], 0.01), 0.015)   # the spur behind
R.put('weapon', 'steel', surface(hk, 460, 4, 2))
inner = [HOOK[i] for i in range(2, 9)]
R.put('weapon', 'storm', TP.tube('storm', [W(dy - 0.035 * (dy - 0.3) / 0.3, z - 0.03 * (z - HEAD - 0.3) / 0.2) for dy, z in inner], [0.008] * len(inner), seg=5, subd=0))
R.put('weapon', 'iron', TP.tube('iron', [W(0, HEAD - 0.2), W(0, HEAD - 0.05), W(0, HEAD + 0.02)], [0.038, 0.042, 0.048], seg=10, subd=1))   # the socket
R.put('weapon', 'iron', TP.tube('iron', [W(0, -0.72), W(0, -0.82), W(0, -0.98)], [0.032, 0.026, 0.003], seg=8, subd=1))   # the butt spike
for j in range(3):   # a short chain hanging under the socket, a small hook on its end
    R.put('weapon', 'iron', TP.revolve('iron', [(0.014, 0.006), (0.02, 0.0), (0.014, -0.006)], c=W(-0.05 - j * 0.035, HEAD - 0.12), axis=tuple(G(0, 0, 1) - G(0, 0, 0)), seg=8, subd=0))
R.put('weapon', 'iron', TP.tube('iron', [W(-0.16, HEAD - 0.12), W(-0.21, HEAD - 0.12), W(-0.22, HEAD - 0.08), W(-0.19, HEAD - 0.06)], [0.008, 0.008, 0.006, 0.002], seg=6, subd=0))

CAP = {'weapon': {'iron': 300, 'rope': 160}, 'spin': {'iron': 200, 'steel': 60, 'bone': 60}, 'chest': {'rope': 500, 'wood': 60}, 'head': {'tar': 64, 'bone': 80}, 'elbowL': {'rope': 80}, 'elbowR': {'rope': 80}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        tot = sum(toon_rig.tris(o) for o in obs)
        if tot > cap:
            for o in obs: decimate(o, max(16, int(cap * toon_rig.tris(o) / tot)))
names = R.bake()
result = toon_rig.report(names)
result['slots'] = {n.split(':')[1]: toon_rig.tris(bpy.data.objects[n]) for n in names}
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
