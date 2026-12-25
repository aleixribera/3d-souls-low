"""The masters of the long floors who wear no one else's shape: drawn at a man's size from the rabble's parts, then grown."""
import math

from mathutils import Vector

import player
from kit import TAU, Model, Ring, hexa, mix, noise
from rabble import along, arms, bell_shape, grip, legs, skirt, torso
from rig import Proportions

BLACK, SKIN, IRON, STEEL = hexa('#14151a'), hexa('#8f867a'), hexa('#59616c'), hexa('#a4adb6')
WOOD, WOOD_DARK, ROPE, BRONZE, BONE = hexa('#5f4331'), hexa('#33251e'), hexa('#a9925f'), hexa('#9a7436'), hexa('#cbbd9c')
HOT, CORE = hexa('#ff7a2e'), hexa('#ffe08a')
H = {'head': 1}


def arc(middle, rx, rz, a0, a1, count, ):
    """Points along an arc that stands upright, as one looks at the figure."""
    return [Vector(middle) + Vector((math.cos(a) * rx, 0, math.sin(a) * rz)) for a in [a0 + (a1 - a0) * i / (count - 1) for i in range(count)]]


def carillonneur(m):
    """The whole instrument is on his back, and he has run under it for so long that he moves in time."""
    coat, dark, lining = hexa('#3c3040'), hexa('#17131c'), hexa('#8a3a22')
    legs(m, dark, dark, BLACK, thick=0.86, wraps=BRONZE)
    arms(m, coat, coat, BLACK, thick=0.9, cuff=BRONZE, wide=0.02)
    torso(m, coat, wide=0.92, belt=BRONZE)
    skirt(m, coat, dark, m.head('shinL').z * 0.55, flare=0.1, torn=0.1, folds=6, hem=lining)
    z = lambda b: m.head(b).z
    chest = {'chest': 1}
    # A stiff collar that stands up behind the head.
    n = z('neck')
    m.loft([Ring((0, 0.02, n + h), r, r * 0.9, {'chest': 0.8, 'neck': 0.2}) for h, r in ((-0.05, 0.13), (0.05, 0.19), (0.17, 0.25))], lining, 18, caps=(False, False), open_from=(-0.6, math.pi + 0.6))
    m.loft([Ring((0, 0.02, n + h), r, r * 0.9, {'chest': 0.8, 'neck': 0.2}) for h, r in ((0.17, 0.262), (0.05, 0.202), (-0.05, 0.142))], coat, 18, caps=(False, False), open_from=(-0.6, math.pi + 0.6))
    # The frame: a wheel of oak standing on his shoulders, a bell under every spoke of its upper half.
    hub = Vector((0, 0.27, z('chest') + 0.16))
    m.rope(arc(hub, 0.68, 0.68, -0.35, math.pi + 0.35, 20), 0.032, chest, WOOD, seg=6)
    m.rope(arc(hub, 0.36, 0.36, -0.1, math.pi + 0.1, 12), 0.022, chest, WOOD_DARK, seg=5)
    m.limb(hub + Vector((-0.2, -0.13, 0)), hub + Vector((0.2, -0.13, 0)), [0.03, 0.03], chest, WOOD_DARK, seg=5)
    for i in range(7):
        a = -0.05 + (math.pi + 0.1) * i / 6
        d = Vector((math.cos(a), 0, math.sin(a)))
        m.limb(hub + d * 0.05, hub + d * 0.7, [0.026, 0.02], chest, WOOD, seg=5)
        big = 0.085 + 0.045 * math.sin(a)
        at = hub + d * 0.79 + Vector((0, 0, 0.02))
        m.limb(at + Vector((0, 0, 0.0)), hub + d * 0.67, [0.013, 0.013], chest, IRON, seg=4)
        bell_shape(m, at, big, big * 1.75, chest, mix(BRONZE, BLACK, 0.12 * (i % 2)), rim=mix(BRONZE, CORE, 0.25), seg=12, up=(d.x * 0.25, 0, 1))
        m.limb(at - Vector((d.x * 0.03, 0, big * 1.45)), at - Vector((d.x * 0.05, 0, big * 2.05)), [0.012, 0.026, 0.014], chest, HOT, seg=6, glow=1)
    # Its head: a closed bronze face, singing, under a tall cap of three bells.
    c = m.head('head') + Vector((0, -0.02, 0.08))
    m.limb(m.head('neck'), c - Vector((0, 0, 0.08)), [0.055, 0.05], {'neck': 1}, dark, seg=7)
    m.loft([Ring((0, c.y + dy, c.z + h), rx, ry, H) for h, rx, ry, dy in ((-0.16, 0.035, 0.045, -0.035), (-0.12, 0.07, 0.09, -0.02), (-0.04, 0.1, 0.12, 0), (0.05, 0.11, 0.128, 0), (0.12, 0.1, 0.115, 0.005))], mix(BRONZE, BONE, 0.3), 12)
    m.loft([Ring((0, c.y - 0.112 - d, c.z - 0.062), r, r * 1.35, H, (1, 0, 0), (0, 0, 1)) for d, r in ((-0.02, 0.03), (0.022, 0.034))], BLACK, 9)
    for x in (1, -1):
        m.box((x * 0.045, c.y - 0.118, c.z + 0.025), (0.052, 0.025, 0.016), H, HOT, axes=((1, x * 0.35, x * 0.3), (0, 1, 0), (-x * 0.3, 0, 1)), glow=1)
        m.box((x * 0.045, c.y - 0.126, c.z + 0.05), (0.07, 0.03, 0.014), H, BRONZE, axes=((1, x * 0.35, x * 0.3), (0, 1, 0), (-x * 0.3, 0, 1)))
    for i, (h, r) in enumerate(((0.28, 0.155), (0.41, 0.112), (0.51, 0.074))):
        bell_shape(m, Vector((0.012 * i, c.y + 0.012 * i, c.z + h)), r, r * 1.35, H, mix(BRONZE, BLACK, 0.1 + 0.12 * (i % 2)), rim=mix(BRONZE, CORE, 0.3), seg=14, up=(0.05 * i, 0.03 * i, 1))
    # Two rows of small bells down the coat.
    for x in (1, -1):
        for i in range(4):
            p = Vector((x * (0.05 + 0.012 * i), -0.135 - 0.01 * i, z('chest') + 0.08 - 0.095 * i))
            bell_shape(m, p, 0.026, 0.045, {'chest': 1} if i < 2 else {'spine2': 1}, BRONZE, seg=7)
    # The long mallet he plays them with.
    g, W = grip(m)
    m.limb(along(g, -0.5), along(g, 1.08), [0.02, 0.023, 0.025, 0.024], W, WOOD, seg=7)
    m.limb(along(g, -0.5), along(g, -0.58), [0.034, 0.02], W, BRONZE, seg=7)
    m.limb(along(g, 1.12, 0, -0.2), along(g, 1.12, 0, 0.2), [0.085, 0.1, 0.082, 0.082, 0.1, 0.085], W, WOOD_DARK, seg=10)
    for s in (-1, 1):
        m.limb(along(g, 1.12, 0, 0.13 * s), along(g, 1.12, 0, 0.17 * s), [0.106, 0.106], W, BRONZE, seg=10)
    m.limb(along(g, 1.0), along(g, 1.26), [0.034, 0.04, 0.03], W, BRONZE, seg=7)


def ferryman(m):
    """He kept the front of the last boat. He wears it as others wear a hood."""
    cloak, dark, wet = hexa('#33424a'), hexa('#11171b'), hexa('#1f2a2c')
    legs(m, dark, dark, BLACK, thick=0.82, wraps=ROPE)
    arms(m, cloak, cloak, SKIN, thick=0.84, wide=0.05, cuff=wet)
    torso(m, wet, wide=0.88, belt=ROPE)
    skirt(m, cloak, dark, 0.12, flare=0.17, torn=0.22, folds=8, hem=wet)
    z = lambda b: m.head(b).z
    # A cape of wet nets over the shoulders.
    n = z('neck')
    m.loft([Ring((0, 0.02, n + h), rx, ry, lambda a, k=k: {'chest': 1 - 0.55 * k * abs(math.cos(a)), ('armL' if math.cos(a) > 0 else 'armR'): 0.55 * k * abs(math.cos(a)) + 1e-4},
                 shape=lambda a, k=k: 1 + 0.07 * k * math.sin(a * 9), lift=(lambda a: 0.11 * abs(noise(a * 6, 4))) if k == 1 else None, color=lambda a, k=k: mix(cloak, dark, 0.7 * k))
            for k, h, rx, ry in ((0, 0.03, 0.075, 0.075), (0.3, -0.03, 0.17, 0.13), (0.65, -0.14, 0.25, 0.17), (1, -0.32, 0.27, 0.19))], cloak, 24, caps=(False, False))
    # The prow: a keel that rises from the small of his back, over his head and curls forward; planks fall from it to both sides.
    chest = {'chest': 1}
    keel = [Vector(p) for p in ((0, 0.27, z('hips') - 0.02), (0, 0.37, z('spine2')), (0, 0.4, z('chest') + 0.12), (0, 0.34, n + 0.28), (0, 0.17, n + 0.5), (0, -0.1, n + 0.63), (0, -0.33, n + 0.68), (0, -0.45, n + 0.8), (0, -0.4, n + 0.92), (0, -0.31, n + 0.9))]
    m.rope(keel, 0.034, chest, WOOD_DARK, seg=6, twist=False)
    wide = (0.2, 0.31, 0.36, 0.34, 0.26, 0.13, 0.03)
    for s in (1, -1):
        prev = None
        for i, w in enumerate(wide):
            # From the keel out and forwards, as a hull bends.
            ahead = Vector((0, -0.1, 0)) if i < 3 else Vector((0, -0.05, -0.12))
            row = [keel[i] + Vector((s * w * k, 0, 0)) + ahead * (k * k * 1.7) for k in (0, 0.35, 0.7, 1)]
            if prev:
                for q in range(3):
                    paint = mix(WOOD, BLACK, 0.18 + 0.34 * abs(noise(i * 2.3 + q * 5, 7)))
                    quad = [prev[q], prev[q + 1], row[q + 1], row[q]]
                    out = (quad[1] - quad[0]).cross(quad[3] - quad[0]).normalized() * 0.016 * s
                    f = [m.vert(p + out, paint, chest) for p in quad]
                    b = [m.vert(p - out, mix(paint, BLACK, 0.45), chest) for p in quad]
                    m.face(*(f if s > 0 else reversed(f)))
                    m.face(*(reversed(b) if s > 0 else b))
                    for e in range(4):
                        m.face(f[e], b[e], b[(e + 1) % 4], f[(e + 1) % 4]) if s > 0 else m.face(f[(e + 1) % 4], b[(e + 1) % 4], b[e], f[e])
            prev = row
        for i in (1, 3):
            pts = [keel[i] + Vector((s * wide[i] * k, 0, 0)) + (Vector((0, -0.1, 0)) if i < 3 else Vector((0, -0.05, -0.12))) * (k * k * 1.7) + Vector((0, -0.03, 0)) for k in (0, 0.35, 0.7, 1.04)]
            m.rope(pts, 0.022, chest, WOOD_DARK, seg=5, twist=False)
    # The lantern that hangs from the curl.
    hook = keel[7] + Vector((0, 0.0, -0.03))
    m.limb(hook, hook - Vector((0, 0, 0.1)), [0.007, 0.007], chest, IRON, seg=4)
    q = hook - Vector((0, 0, 0.1))
    m.loft([Ring(q - Vector((0, 0, h)), r, r, chest) for h, r in ((0, 0.015), (0.03, 0.06), (0.04, 0.05))], IRON, 6)
    m.loft([Ring(q - Vector((0, 0, h)), r, r, chest) for h, r in ((0.04, 0.036), (0.09, 0.044), (0.14, 0.034))], CORE, 6, glow=1)
    m.loft([Ring(q - Vector((0, 0, h)), r, r, chest) for h, r in ((0.135, 0.052), (0.155, 0.055), (0.17, 0.02))], IRON, 6)
    for i in range(6):
        a = TAU * i / 6
        d = Vector((math.cos(a), math.sin(a), 0)) * 0.05
        m.limb(q + d - Vector((0, 0, 0.03)), q + d - Vector((0, 0, 0.145)), [0.006, 0.006], chest, IRON, seg=3)
    # A long skull with a coin over each eye.
    c = m.head('head') + Vector((0, -0.03, 0.06))
    m.limb(m.head('neck'), c, [0.045, 0.045], {'neck': 1}, SKIN, seg=6)
    m.loft([Ring((0, c.y + dy, c.z + h), rx, ry, H) for h, rx, ry, dy in ((-0.17, 0.034, 0.03, -0.075), (-0.12, 0.052, 0.062, -0.05), (-0.04, 0.078, 0.095, -0.015), (0.05, 0.092, 0.12, 0), (0.12, 0.08, 0.11, 0.01), (0.17, 0.03, 0.05, 0.02))], BONE, 11)
    for x in (1, -1):
        e = Vector((x * 0.041, c.y - 0.105, c.z + 0.02))
        m.limb(e + Vector((0, 0.03, 0)), e + Vector((x * 0.006, -0.012, 0)), [0.034, 0.034], H, hexa('#d8a840'), seg=10)
        m.limb(e + Vector((x * 0.005, -0.01, 0)), e + Vector((x * 0.007, -0.018, 0)), [0.022, 0.02], H, CORE, seg=8, glow=1)
    for i in range(5):
        m.box((-0.03 + i * 0.015, c.y - 0.105 + 0.35 * abs(i - 2) * 0.01, c.z - 0.115), (0.008, 0.014, 0.036), H, BLACK)
    m.limb((0, c.y - 0.113, c.z - 0.03), (0, c.y - 0.1, c.z - 0.055), [0.008, 0.016], H, BLACK, seg=4)
    # Strips of beard, like weed.
    for i in range(7):
        x = -0.045 + 0.015 * i
        long = 0.24 + 0.1 * noise(i * 1.9, 3)
        m.limb((x, c.y - 0.1, c.z - 0.15), (x * 1.6, c.y - 0.13, c.z - 0.15 - long), [0.012, 0.01, 0.003], {'head': 0.6, 'chest': 0.4}, wet, seg=4)
    # Four metres of pole, shod with iron at the end that finds the bottom.
    g, W = grip(m)
    pts = [along(g, y, 0.012 * noise(y * 2, 5), 0.012 * noise(y * 2, 8)) for y in [-1.25 + 0.28 * i for i in range(14)]]
    m.rope(pts, 0.024, W, WOOD, seg=7, twist=False)
    for y in (0.9, 1.45, 2.0):
        m.limb(along(g, y), along(g, y + 0.09), [0.03, 0.032, 0.03], W, ROPE, seg=7)
    m.limb(along(g, 2.3), along(g, 2.42), [0.036, 0.04], W, IRON, seg=8)
    m.limb(along(g, 2.4), along(g, 2.78), [0.04, 0.034, 0.002], W, STEEL, seg=5)
    hookpts = [along(g, 2.42, 0.03), along(g, 2.5, 0.12), along(g, 2.44, 0.2), along(g, 2.32, 0.21), along(g, 2.24, 0.16)]
    m.rope(hookpts, 0.017, W, IRON, seg=5, twist=False)
    for i in range(6):
        p = along(g, 2.28 - 0.03 * (i % 3), -0.02 + 0.01 * i)
        m.limb(p, p + Vector((0, 0.03 * i, -0.22 - 0.05 * (i % 3))), [0.008, 0.007, 0.002], W, wet, seg=3)


def hammer(m):
    """A smith: all arms and apron, with a crucible for a head."""
    skin, soot, hide, dark = hexa('#7e6457'), hexa('#3a2f2d'), hexa('#6a4028'), hexa('#1d1717')
    legs(m, dark, soot, BLACK, thick=1.35)
    arms(m, skin, mix(skin, soot, 0.45), hide, thick=1.72, cuff=IRON)
    torso(m, skin, wide=1.55, deep=1.42, belt=hide)
    z = lambda b: m.head(b).z
    # The apron: bib, straps, and a front that swings.
    top = z('hips') + 0.1
    m.cloth_bones('front', 'hips', [(0, -0.24 - 0.05 * k, top - 0.62 * k) for k in (0, 0.5, 1)])
    for j, (off, paint) in enumerate(((0.0, hide), (0.014, mix(hide, BLACK, 0.5)))):
        prev = None
        for h, w, y, b in ((z('chest') + 0.12, 0.15, -0.2, {'chest': 1}), (z('spine2') + 0.03, 0.22, -0.215, {'spine2': 1}), (top, 0.27, -0.225, {'hips': 1}), (top - 0.3, 0.27, -0.25, {'cloth_front_0': 1}), (top - 0.62, 0.25, -0.29, {'cloth_front_1': 1})):
            row = [m.vert((x * w, y + off + 0.09 * x * x, h - (0.03 * abs(noise(x * 9, 2)) if b.get('cloth_front_1') else 0)), mix(paint, soot, 0.35 * abs(noise(x * 3 + h * 5, 6))), b) for x in (-1, -0.5, 0, 0.5, 1)]
            if prev:
                for q in range(4):
                    ids = (prev[q], prev[q + 1], row[q + 1], row[q])
                    m.face(*(reversed(ids) if j == 0 else ids))
            prev = row
    for x in (1, -1):
        m.rope([(x * 0.12, -0.18, z('chest') + 0.11), (x * 0.13, -0.08, z('neck') + 0.01), (x * 0.09, 0.09, z('neck') - 0.02), (-x * 0.08, 0.19, z('spine2') + 0.05), (-x * 0.16, 0.1, top + 0.02)], 0.02, [{'chest': 1}, {'chest': 1}, {'chest': 1}, {'spine2': 1}, {'hips': 1}], dark, seg=5, twist=False)
    # Tongs and a cold chisel in the belt.
    for x in (0.2, 0.235):
        m.limb((x, -0.09, top + 0.05), (x + 0.03, -0.04, top - 0.34), [0.011, 0.013, 0.008], {'hips': 1}, IRON, seg=5)
    # One iron shoulder.
    sh = m.head('armL')
    for k in range(4):
        m.box(sh + Vector((-0.03 + k * 0.062, 0, 0.115 - k * 0.032)), (0.13, 0.27 - k * 0.018, 0.03), {'chest': 0.55 - k * 0.17, 'armL': 0.45 + k * 0.17}, mix(IRON, soot, 0.2 + 0.15 * k), axes=((1, 0, -0.45), (0, 1, 0), (0.45, 0, 1)))
    for i in range(4):
        m.limb(sh + Vector((0.0 + 0.05 * i, -0.1, 0.12 - 0.03 * i)), sh + Vector((0.01 + 0.05 * i, -0.1, 0.15 - 0.03 * i)), [0.013, 0.005], {'chest': 0.4, 'armL': 0.6}, STEEL, seg=5)
    # The head: a pot of heavy iron, its lip poured over, and what is in it shines through the crack.
    c = m.head('head') + Vector((0, -0.02, 0.06))
    m.limb(m.head('neck'), c - Vector((0, 0, 0.04)), [0.1, 0.09], {'neck': 1}, skin, seg=9)
    m.loft([Ring((0, c.y, c.z + h), r, r * 1.06, H, shape=lambda a, h=h: 1 + 0.025 * noise(a * 4 + h * 9, 3)) for h, r in ((-0.13, 0.1), (-0.1, 0.13), (0.02, 0.15), (0.13, 0.142), (0.15, 0.165), (0.185, 0.165), (0.19, 0.135))], mix(IRON, BLACK, 0.35), 14)
    m.loft([Ring((0, c.y, c.z + h), r, r, H, shape=lambda a: 1 + 0.06 * noise(a * 3, 8)) for h, r in ((0.17, 0.13), (0.2, 0.125), (0.215, 0.04))], HOT, 12, glow=1)
    m.box((0, c.y - 0.153, c.z + 0.035), (0.17, 0.03, 0.026), H, HOT, axes=((1, 0, 0.06), (0, 1, 0), (-0.06, 0, 1)), glow=1)
    m.box((0.02, c.y - 0.157, c.z - 0.03), (0.018, 0.026, 0.12), H, HOT, axes=((1, 0, 0.3), (0, 1, 0), (-0.3, 0, 1)), taper=0.4, glow=1)
    m.box((0, c.y - 0.165, c.z + 0.068), (0.21, 0.04, 0.026), H, IRON)
    for x, long in ((0.09, 0.13), (-0.05, 0.08), (0.02, 0.05)):
        m.limb((x, c.y - math.sqrt(0.162 ** 2 - x * x) - 0.006, c.z + 0.185), (x, c.y - math.sqrt(0.162 ** 2 - x * x) - 0.012, c.z + 0.185 - long), [0.016, 0.013, 0.018], H, CORE, seg=5, glow=1)
    for x in (1, -1):
        m.rope([(x * 0.155, c.y, c.z + 0.1), (x * 0.21, c.y, c.z + 0.09), (x * 0.215, c.y, c.z + 0.02), (x * 0.155, c.y, c.z - 0.0)], 0.016, H, IRON, seg=5, twist=False)
    # The sledge.
    g, W = grip(m)
    m.limb(along(g, -0.36), along(g, 1.08), [0.027, 0.025, 0.026, 0.03], W, WOOD, seg=7)
    for y in (-0.1, 0.24):
        m.limb(along(g, y), along(g, y + 0.16), [0.032, 0.033, 0.032], W, hide, seg=7)
    m.box(along(g, 1.06), (0.2, 0.24, 0.42), W, mix(IRON, BLACK, 0.25))
    for s in (-1, 1):
        m.box(along(g, 1.06, 0, 0.235 * s), (0.23, 0.27, 0.07), W, STEEL, taper=0.92)
        m.box(along(g, 1.06, 0, 0.274 * s), (0.17, 0.2, 0.014), W, mix(STEEL, BLACK, 0.4))
    m.limb(along(g, 1.16), along(g, 1.21), [0.04, 0.03], W, IRON, seg=6)


def shotfirer(m):
    """It carries the day's powder on its back, and the light for it on its head."""
    canvas, dark, oil = hexa('#6b6246'), hexa('#1b1a17'), hexa('#3a3528')
    legs(m, canvas, oil, BLACK, thick=1.12, wraps=dark)
    arms(m, canvas, canvas, dark, thick=1.12, cuff=IRON)
    torso(m, canvas, wide=1.12, deep=1.12, belt=dark)
    skirt(m, oil, dark, m.head('shinL').z * 1.0, flare=0.09, torn=0.14, folds=6, start=0.185)
    z = lambda b: m.head(b).z
    chest = {'chest': 1}
    # Three kegs in a rack, and the cord that runs from them over the shoulder.
    for i, (x, h, r, tall) in enumerate(((0.17, z('chest') - 0.02, 0.15, 0.5), (-0.17, z('chest') + 0.0, 0.15, 0.46), (0, z('chest') + 0.36, 0.17, 0.42))):
        mid = Vector((x, 0.33, h))
        up = Vector((0, 0.06, 1)).normalized() if i < 2 else Vector((1, 0.0, 0.08)).normalized()
        u = Vector((0, 1, 0)).cross(up).normalized()
        v = up.cross(u)
        m.loft([Ring(mid + up * tall * (k - 0.5), r * w, r * w, chest, u, v, color=IRON if k in (0.15, 0.25, 0.75, 0.85) else None) for k, w in ((0, 0.8), (0.145, 0.94), (0.15, 0.99), (0.25, 1.02), (0.255, 0.98), (0.5, 1.04), (0.745, 0.98), (0.75, 1.02), (0.85, 0.99), (0.855, 0.94), (1, 0.8))], mix(WOOD, hexa('#8a2a1c'), 0.45), 12)
        m.limb(mid + up * tall * 0.5, mid + up * (tall * 0.5 + 0.05), [0.026, 0.02], chest, IRON, seg=6)
    for x in (0.29, -0.29):
        m.limb((x * 1.05, 0.22, z('hips') + 0.2), (x * 1.05, 0.26, z('neck') + 0.3), [0.02, 0.02], chest, WOOD_DARK, seg=5)
    for h in (z('chest') - 0.24, z('chest') + 0.2):
        m.limb((-0.32, 0.2, h), (0.32, 0.2, h), [0.02, 0.02], chest, WOOD_DARK, seg=5)
    fuse = [Vector(p) for p in ((0.25, 0.3, z('chest') + 0.36), (0.33, 0.2, z('chest') + 0.45), (0.25, 0.02, z('neck') + 0.12), (0.17, -0.14, z('neck') - 0.06), (0.14, -0.19, z('chest') - 0.02), (0.17, -0.2, z('spine2') - 0.02))]
    m.rope(fuse, 0.013, chest, BONE, seg=5)
    m.limb(fuse[-1], fuse[-1] - Vector((-0.01, 0.01, 0.06)), [0.02, 0.028, 0.004], chest, CORE, seg=6, glow=1)
    # Sticks across the front.
    for i in range(6):
        k = i / 5
        p = Vector((-0.17 + 0.3 * k, -0.17 - 0.03 * math.sin(k * math.pi), z('chest') + 0.1 - 0.32 * k))
        b = {'chest': 1 - k, 'spine2': k + 1e-4}
        m.limb(p - Vector((0.05, 0, 0.075)), p + Vector((0.05, 0, 0.075)), [0.026, 0.026], b, hexa('#9a2c1e'), seg=7)
        m.limb(p + Vector((0.05, 0, 0.075)), p + Vector((0.065, -0.005, 0.11)), [0.006, 0.004], b, BONE, seg=3)
    m.rope([(-0.2, -0.13, z('chest') + 0.15), (-0.02, -0.22, z('chest') - 0.06), (0.17, -0.17, z('spine2') - 0.12)], 0.018, [chest, chest, {'spine2': 1}], dark, seg=5, twist=False)
    # A snout with two round panes, under a tin hat full of candles.
    c = m.head('head') + Vector((0, -0.02, 0.07))
    m.limb(m.head('neck'), c - Vector((0, 0, 0.06)), [0.08, 0.075], {'neck': 1}, oil, seg=8)
    m.loft([Ring((0, c.y + dy, c.z + h), rx, ry, H) for h, rx, ry, dy in ((-0.14, 0.07, 0.08, -0.01), (-0.06, 0.11, 0.125, 0), (0.04, 0.12, 0.135, 0), (0.12, 0.1, 0.12, 0.01))], oil, 12)
    m.limb((0, c.y - 0.1, c.z - 0.05), (0, c.y - 0.27, c.z - 0.115), [0.062, 0.058, 0.066, 0.066], H, dark, seg=9)
    m.limb((0, c.y - 0.262, c.z - 0.112), (0, c.y - 0.285, c.z - 0.12), [0.054, 0.05], H, IRON, seg=9)
    m.rope([(0.05, c.y - 0.2, c.z - 0.12), (0.12, c.y - 0.19, c.z - 0.22), (0.13, -0.17, z('chest') + 0.12), (0.12, 0.1, z('chest') + 0.12)], 0.024, [H, {'neck': 1}, chest, chest], dark, seg=7)
    for x in (1, -1):
        e = Vector((x * 0.056, c.y - 0.115, c.z + 0.022))
        d = Vector((x * 0.28, -1, 0)).normalized()
        m.limb(e - d * 0.02, e + d * 0.035, [0.046, 0.048], H, BRONZE, seg=10)
        m.limb(e + d * 0.03, e + d * 0.043, [0.034, 0.031], H, CORE, seg=9, glow=1)
    m.loft([Ring((0, c.y + 0.0, c.z + h), r, r * 1.08, H, lift=lambda a: 0.012 * math.sin(a * 2)) for h, r in ((0.075, 0.215), (0.095, 0.215), (0.105, 0.14), (0.17, 0.125), (0.215, 0.07), (0.225, 0.01))], IRON, 16)
    for i in range(9):
        a = TAU * i / 9
        tall = 0.075 + 0.05 * abs(noise(i * 2.1, 5))
        p = Vector((math.cos(a) * 0.172, c.y + math.sin(a) * 0.185, c.z + 0.09))
        m.limb(p, p + Vector((0, 0, tall)), [0.02, 0.016, 0.014], H, BONE, seg=6)
        m.limb(p + Vector((0, 0, tall)), p + Vector((0, 0, tall + 0.055)), [0.006, 0.013, 0.001], H, CORE, seg=5, glow=1)
    # A rock drill: a long steel with a star for a point.
    g, W = grip(m)
    m.limb(along(g, -0.62), along(g, 1.3), [0.026, 0.024, 0.026], W, STEEL, seg=6)
    m.box(along(g, -0.6), (0.1, 0.1, 0.1), W, IRON)
    m.limb(along(g, -0.66), along(g, -0.72), [0.045, 0.05], W, mix(STEEL, BLACK, 0.3), seg=8)
    for y in (-0.12, 0.38):
        m.limb(along(g, y), along(g, y + 0.2), [0.034, 0.035, 0.034], W, dark, seg=7)
    m.limb(along(g, 0.72), along(g, 0.86), [0.05, 0.055, 0.05], W, BRONZE, seg=8)
    for i in range(4):
        a = TAU * i / 4 + 0.4
        d = Vector((math.cos(a), 0, math.sin(a)))
        m.box(along(g, 1.33) + d * 0.045, (0.09, 0.22, 0.026), W, STEEL, axes=(d, (0, -1, 0), d.cross(Vector((0, -1, 0)))), taper=0.75)
    m.limb(along(g, 1.36), along(g, 1.48), [0.036, 0.002], W, STEEL, seg=5)


def forerunner(m):
    """The player's own shape, many years further down: the same coat gone to ash, the mask split, the scarf white."""
    ash = dict(COAT=hexa('#6d6c72'), LINING=hexa('#2a2a30'), LEATHER=hexa('#37333a'), WRAP=hexa('#8f8d92'), BONE=hexa('#33343c'), RED=hexa('#d9dbe4'), RED_DARK=hexa('#6f7488'), BRONZE=hexa('#6a7a86'), STEEL=hexa('#e8ecf4'), BLACK=hexa('#17171c'))
    kept = {k: getattr(player, k) for k in ash}
    for k, v in ash.items():
        setattr(player, k, v)
    try:
        for side in ('L', 'R'):
            player.leg(m, side)
            player.arm(m, side)
        for part in (player.torso, player.coat, player.mantle, player.hood, player.scarf, player.sword):
            part(m)
    finally:
        for k, v in kept.items():
            setattr(player, k, v)
    light = hexa('#bcd2ff')
    c = m.head('head') + Vector((0, -0.015, 0.075))
    f = c.y - 0.098
    # One eye still burns; from it the mask has cracked down to the chin.
    m.box((-0.034, f - 0.034, c.z + 0.006), (0.034, 0.016, 0.012), H, light, axes=((1, -0.35, 0.28), (0, 1, 0), (-0.28, 0, 1)), glow=1)
    crack = [(-0.03, f - 0.032, c.z + 0.0), (-0.022, f - 0.046, c.z - 0.03), (-0.032, f - 0.03, c.z - 0.055), (-0.018, f - 0.03, c.z - 0.085), (-0.022, f - 0.02, c.z - 0.115)]
    for a, b in zip(crack, crack[1:]):
        m.limb(a, b, [0.004, 0.0035], H, light, seg=4, glow=1)
    # What others left in it on the way down.
    n = m.head('chest')
    for i, (x, h, lean, long, paint) in enumerate(((0.11, 0.1, 0.35, 0.62, hexa('#5a4030')), (-0.07, 0.03, -0.25, 0.5, hexa('#5a4030')), (-0.15, 0.14, -0.55, 0.56, hexa('#59616c')))):
        root = Vector((x, 0.12, n.z + h))
        d = Vector((lean, 1.0, 0.55 + 0.2 * i)).normalized()
        m.limb(root - d * 0.05, root + d * long, [0.013, 0.014, 0.012], {'chest': 1}, paint, seg=5)
        if i < 2:
            m.limb(root + d * (long * 0.72), root + d * (long * 0.75), [0.02, 0.02], {'chest': 1}, BRONZE, seg=6)
        else:
            m.box(root + d * long * 0.72, (0.16, 0.026, 0.026), {'chest': 1}, BRONZE, axes=(d.cross(Vector((0, 0, 1))).normalized(), d, d.cross(d.cross(Vector((0, 0, 1)))).normalized()))
    # A ring of nails driven in where a crown would sit.
    for i in range(7):
        a = math.pi * (0.06 + 0.88 * i / 6)
        p = Vector((math.cos(a) * 0.118, c.y + 0.02 + math.sin(a) * 0.02, c.z + 0.085 + math.sin(a) * 0.075))
        out = Vector((math.cos(a), 0.12, math.sin(a))).normalized()
        m.limb(p, p + out * (0.1 + 0.05 * math.sin(a)), [0.011, 0.009, 0.001], H, hexa('#e8ecf4'), seg=4)


# Each at a man's size, and how many times that it stands. The one who went before is no bigger than the player.
KINDS = {
    'carillonneur': (carillonneur, dict(leg=1.12, torso=1.0, shoulder=0.95, arm=1.1, forearm=1.12, neck=1.0), 1.72),
    'ferryman': (ferryman, dict(leg=1.18, torso=1.08, shoulder=0.92, arm=1.14, forearm=1.18, neck=1.15), 1.86),
    'hammer': (hammer, dict(leg=0.86, torso=1.04, shoulder=1.32, arm=1.08, forearm=1.1, hip=1.3, foot=1.15), 1.64),
    'shotfirer': (shotfirer, dict(leg=0.92, torso=1.04, shoulder=1.12, arm=1.06, forearm=1.08, hip=1.12), 1.76),
    'forerunner': (forerunner, dict(leg=1.08, torso=0.97, head=0.95, shoulder=0.98), 1.02),
}


def build(name, look=False):
    make, prop, grown = KINDS[name]
    size = 1.02 if name == 'forerunner' else 1.0
    m = Model(name, Proportions(size=size, **prop))
    make(m)
    if name != 'forerunner':
        m.grow(grown, Proportions(size=grown, **prop))
    m.save(look, reach=0.4 * grown, view=2.7 * grown)
