"""A Bearer: broad, blind and bent, with roots grown through its back, and for a weapon the lid of somebody's coffin."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

CLOTH, CLOTH_DARK, HIDE, HIDE_DARK, PIT = hexa('#3b3f4e'), hexa('#151720'), hexa('#8b8b93'), hexa('#55565f'), hexa('#050609')
ASH, BONE, LINEN = hexa('#cfcabd'), hexa('#d2c8b2'), hexa('#a39c90')
WOOD, WOOD_DARK, WOOD_PALE, IRON, IRON_PALE = hexa('#4b3d38'), hexa('#241d1c'), hexa('#7b6a5e'), hexa('#363d45'), hexa('#7b8791')
BLUE, PALE, CORE = hexa('#1a9dff'), hexa('#7fd0ff'), hexa('#eefaff')
C, UP = {'chest': 1}, Vector((0, 0, 1))


def build(look=False):
    m = Model('bearer', Proportions(size=1.32, leg=0.84, torso=1.08, neck=0.75, shoulder=1.6, arm=1.2, forearm=1.22, hip=1.4, hand=1.2))
    for s in ('L', 'R'):
        limbs(m, s)
    body(m)
    head(m)
    roots(m)
    lid(m)
    m.save(look, reach=0.5)


def limbs(m, s):
    x = 1 if s == 'L' else -1
    hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
    m.limb(hip, knee, [0.18, 0.17, 0.125], {f'thigh{s}': 1}, CLOTH_DARK, seg=8)
    m.limb(knee, ankle, [0.115, 0.135, 0.1, 0.085], {f'shin{s}': 1}, HIDE_DARK, seg=8)
    m.rope([knee.lerp(ankle, 0.3 + 0.07 * i) + Vector((math.cos(i * 1.5) * 0.115, math.sin(i * 1.5) * 0.115, 0)) for i in range(11)], 0.026, {f'shin{s}': 1}, LINEN, seg=4)
    heel, tip = ankle + Vector((0, 0.1, 0)), toe + Vector((0, -0.16, 0))
    m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h), w, h, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1)) for k, w, h in ((0, 0.08, 0.08), (0.4, 0.11, 0.1), (0.8, 0.125, 0.06), (1, 0.08, 0.035))], ASH, 8)
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    m.limb(sh + Vector((-x * 0.22, 0, 0)), el, [0.17, 0.21, 0.165, 0.12], lambda k: {'chest': max(0, 0.7 - k * 3), f'arm{s}': 1 - max(0, 0.7 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, HIDE, seg=9)
    m.limb(el, wr, [0.11, 0.15, 0.125, 0.09], lambda k: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, HIDE, seg=9)
    m.rope([el.lerp(wr, 0.45 + 0.05 * i) + Vector((0, math.cos(i * 1.5) * 0.12, math.sin(i * 1.5) * 0.12)) for i in range(11)], 0.028, {f'forearm{s}': 1}, LINEN, seg=4)
    m.box(wr + Vector((x * 0.09, 0, -0.01)), (0.2, 0.2, 0.13), {f'hand{s}': 1}, HIDE_DARK, taper=0.85)
    m.box(wr + Vector((x * 0.13, -0.02, -0.09)), (0.13, 0.18, 0.08), {f'hand{s}': 1}, HIDE_DARK)
    # A plank of the coffin strapped on each shoulder.
    for i, (dy, lift, tilt) in enumerate(((0.0, 0.17, 0.35), (-0.05, 0.225, 0.12))):
        t = Vector((x * math.cos(tilt), 0, -math.sin(tilt)))
        m.box(sh + Vector((x * 0.02, dy, lift)), (0.36 - 0.06 * i, 0.34, 0.045), {f'arm{s}': 0.6, 'chest': 0.4}, WOOD_PALE if i else WOOD, axes=(t, (0, 1, 0), t.cross(Vector((0, 1, 0)))), taper=0.92)


def body(m):
    z = lambda b: m.head(b).z
    rows = [(z('hips') - 0.05, 0.29, 0.24, {'hips': 1}), (z('spine1') + 0.02, 0.3, 0.26, {'spine1': 1}), (z('spine2') + 0.04, 0.34, 0.28, {'spine2': 0.5, 'chest': 0.5}), (z('chest') + 0.08, 0.4, 0.3, C), (z('neck') - 0.04, 0.32, 0.26, C), (z('neck') + 0.05, 0.14, 0.14, C)]
    m.loft([Ring((0, 0.04, h), rx, ry, b, color=lambda a, h=h: mix(HIDE, HIDE_DARK, 0.4 + 0.5 * noise(a * 3 + h * 4, 3))) for h, rx, ry, b in rows], HIDE, 14)
    # Ribs that show through one side, and the slow light behind them.
    m.limb((0.14, -0.2, z('spine2') + 0.02), (0.15, -0.24, z('chest') + 0.12), [0.01, 0.07, 0.085, 0.01], {'spine2': 0.4, 'chest': 0.6}, BLUE, seg=6, glow=1)
    for i in range(5):
        h = z('spine2') - 0.02 + 0.075 * i
        m.rope([(0.02 + 0.075 * j, -0.27 - 0.03 * (i / 4) + 0.028 * j * j * 0.6, h - 0.012 * j) for j in range(5)], 0.024, {'spine2': 0.5, 'chest': 0.5}, BONE, seg=4, twist=False)
    # Bearing straps, crossed, and a skirt of sacking.
    for x in (1, -1):
        m.rope([(x * 0.3, -0.12, z('hips') + 0.1), (x * 0.12, -0.3, z('spine2') + 0.02), (-x * 0.12, -0.34, z('chest') + 0.08), (-x * 0.28, -0.16, z('neck') + 0.0), (-x * 0.24, 0.24, z('chest') + 0.06), (x * 0.1, 0.32, z('spine2'))], 0.05, {'chest': 0.6, 'spine2': 0.4}, CLOTH_DARK, seg=5, twist=False)
    hip, low = z('spine1'), 0.2
    for name, y in (('front', -1), ('back', 1)):
        m.cloth_bones(name, 'hips', [(0, y * (0.26 + 0.1 * k), hip + (low - hip) * k) for k in (0, 0.5, 1)])

    def carry(k):
        def at(a):
            if k < 0.2:
                return {'hips': 1}
            side, leg = math.cos(a), 0.45 * abs(math.cos(a))
            return {f'cloth_{"back" if math.sin(a) > 0 else "front"}_{0 if k < 0.6 else 1}': 1 - leg, ('thighL' if side > 0 else 'thighR'): leg}
        return at
    m.loft([Ring((0, 0.02, hip + (low - hip) * k), 0.31 + 0.12 * k, 0.27 + 0.13 * k, carry(k), shape=lambda a, k=k: 1 + 0.08 * k * math.sin(a * 6), lift=(lambda a: 0.17 * abs(noise(a * 6, 5))) if k == 1 else None,
                 color=lambda a, k=k: mix(mix(CLOTH, CLOTH_DARK, 0.5 - 0.5 * math.sin(a * 6)), ASH, max(0, min(1, (k - 0.55) * 2)))) for k in (0, 0.25, 0.5, 0.75, 1)], CLOTH, 24, caps=(False, False))
    for j in range(3):
        m.rope([(math.cos(a) * 0.325, 0.02 + math.sin(a) * 0.285, hip - 0.03 + 0.05 * j) for a in [TAU * i / 14 for i in range(15)]], 0.032, {'hips': 0.6, 'spine1': 0.4}, LINEN, seg=5)


def head(m):
    """Low between the shoulders, and wound shut. Two coins are sewn on where it had eyes."""
    c, H = m.head('head') + Vector((0, -0.08, 0.06)), {'head': 1}
    m.loft([Ring(c + Vector((0, dy, h)), rx, ry, H if h > -0.1 else {'neck': 0.5, 'head': 0.5}) for h, rx, ry, dy in ((-0.19, 0.12, 0.12, 0.05), (-0.08, 0.15, 0.17, 0.0), (0.03, 0.16, 0.175, 0.0), (0.12, 0.14, 0.155, 0.015), (0.19, 0.07, 0.08, 0.03))], LINEN, 11)
    for i in range(6):
        h = -0.12 + 0.055 * i
        r = 0.165 if h < 0.08 else 0.145
        m.rope([c + Vector((math.cos(a) * r, math.sin(a) * r * 1.1, h + 0.03 * math.sin(a * (1 if i % 2 else -1) + i))) for a in [TAU * j / 12 for j in range(13)]], 0.022, H, ASH if i % 2 else LINEN, seg=4, twist=False)
    for x in (-0.066, 0.066):
        m.loft([Ring(c + Vector((x, -0.182 - d, 0.035)), r, r, H, (1, 0, 0), (0, 0, 1)) for d, r in ((0, 0.042), (0.014, 0.042))], CORE, 8, glow=1)


def roots(m):
    """Something has been growing on it, down here where nothing grows."""
    base = m.head('chest')
    for i in range(9):
        a = math.radians(20 + 140 * i / 8)
        x = math.cos(a) * 0.26
        p = Vector((x, 0.27 + 0.03 * math.sin(a), base.z - 0.1 + 0.2 * noise(i * 2.1, 3)))
        q = p + Vector((x * 0.9, 0.24 + 0.1 * noise(i, 5), 0.32 + 0.22 * noise(i * 1.3, 6)))
        r = q + Vector((x * 0.5, -0.04 + 0.1 * noise(i, 7), 0.32 + 0.18 * noise(i * 1.9, 8)))
        m.limb(p, q, [0.065, 0.05, 0.036], C, WOOD_DARK, seg=5, bow=(0, 0.06, 0))
        m.limb(q, r, [0.036, 0.024, 0.004], C, WOOD, seg=5)
        t = q + Vector((-x * 0.35 + 0.1, 0.1, 0.2))
        m.limb(q, t, [0.026, 0.004], C, WOOD, seg=4)
    # They hold up what is left of the box: four boards, one hanging.
    for i, (x, h, turn) in enumerate(((-0.17, 0.2, 0.1), (0.04, 0.26, -0.06), (0.25, 0.12, -0.24))):
        u = Vector((math.cos(turn), 0, math.sin(turn)))
        m.box((x, 0.4, base.z + h), (0.19, 0.045, 0.98 - 0.12 * i), C, (WOOD, WOOD_PALE, WOOD)[i], axes=(u, (0, 1, 0), Vector((0, 1, 0)).cross(u) * -1), taper=0.86)
    for h in (0.02, 0.44):
        m.box((0.03, 0.44, base.z + h), (0.66, 0.05, 0.08), C, IRON)


def lid(m):
    """Six sides of oak on a pole, bound in iron, with the nails still white."""
    g = m.head('handR') + Vector((-0.09, 0, -0.045))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.3, 0)))
    W = {'weapon': 1}
    m.limb(g + Vector((0, 0.7, 0)), g + Vector((0, -0.62, 0)), [0.034, 0.038, 0.036, 0.044], W, WOOD_PALE, seg=7)
    outline = [(-0.17, -0.5), (0.17, -0.5), (0.36, -1.45), (0.2, -1.98), (-0.2, -1.98), (-0.36, -1.45)]
    grow = lambda k: [(x * k, -1.25 + (y + 1.25) * (1 - (1 - k) * 0.5)) for x, y in outline]
    def plate(points, z0, z1, top, side, glow=0):
        a = [m.vert(g + Vector((x, y, z0)), side, W, glow) for x, y in points]
        b = [m.vert(g + Vector((x, y, z1)), top, W, glow) for x, y in points]
        m.face(*a)
        m.face(*reversed(b))
        for i in range(6):
            j = (i + 1) % 6
            m.face(a[i], b[i], b[j], a[j])
    plate(grow(1.0), -0.045, 0.045, WOOD, WOOD_DARK)
    for s in (1, -1):
        # A raised panel on each face, and a cross of iron on that.
        plate(grow(0.74), min(s * 0.045, s * 0.085), max(s * 0.045, s * 0.085), WOOD_PALE, WOOD)
        m.box(g + Vector((0, -1.26, s * 0.1)), (0.075, 1.05, 0.03), W, IRON_PALE)
        m.box(g + Vector((0, -1.44, s * 0.1)), (0.44, 0.075, 0.03), W, IRON_PALE)
        for x, y in grow(0.88):
            m.limb(g + Vector((x, y, s * 0.04)), g + Vector((x, y, s * 0.075)), [0.032, 0.02], W, CORE, seg=6, glow=1)
    # The far end has been used to dig with.
    edge = [(0.36, -1.45), (0.2, -1.98), (-0.2, -1.98), (-0.36, -1.45)]
    m.rope([g + Vector((x, y - 0.012, 0)) for x, y in edge], 0.05, W, PALE, seg=5, twist=False)
    first = len(m.v)
    m.rope([g + Vector((x * 1.03, y - 0.03, 0)) for x, y in edge], 0.036, W, CORE, seg=4, twist=False)
    for i in range(first, len(m.v)):
        m.glow[i] = 1
