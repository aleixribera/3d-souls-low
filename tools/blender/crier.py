"""A Crier: it gave out the names of the dead until its face had grown to the horn it called them through. A stiff black
coat with ash to the knee, a hook on a pole, and a hand bell to give the time."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

COAT, COAT_DARK, COAT_PALE, PIT = hexa('#343848'), hexa('#11131b'), hexa('#666d84'), hexa('#050609')
ASH, BONE, LINEN = hexa('#cfcabd'), hexa('#c9bfa9'), hexa('#958f86')
IRON, IRON_PALE, PATINA, WOOD = hexa('#363d45'), hexa('#7b8791'), hexa('#527471'), hexa('#4a3d36')
BLUE, PALE, CORE = hexa('#1a9dff'), hexa('#7fd0ff'), hexa('#eefaff')
C, H = {'chest': 1}, {'head': 1}
UP = Vector((0, 0, 1))


def build(look=False):
    m = Model('crier', Proportions(size=1.24, leg=1.14, torso=0.98, neck=1.15, shoulder=0.9, arm=1.12, forearm=1.18))
    for s in ('L', 'R'):
        limbs(m, s)
    coat(m)
    horn(m)
    hand_bell(m)
    hook(m)
    m.save(look, reach=0.4)


def limbs(m, s):
    x = 1 if s == 'L' else -1
    hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
    m.limb(hip, knee, [0.09, 0.075, 0.055], {f'thigh{s}': 1}, COAT_DARK)
    m.limb(knee, ankle, [0.055, 0.06, 0.045, 0.036], {f'shin{s}': 1}, LINEN)
    m.rope([knee.lerp(ankle, 0.2 + 0.06 * i) + Vector((math.cos(i * 1.6) * 0.054, math.sin(i * 1.6) * 0.054, 0)) for i in range(12)], 0.014, {f'shin{s}': 1}, ASH, seg=4)
    heel, tip = ankle + Vector((0, 0.06, 0)), toe + Vector((0, -0.2, 0.02))
    m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h), w, h, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1)) for k, w, h in ((0, 0.045, 0.06), (0.35, 0.058, 0.08), (0.7, 0.055, 0.05), (1, 0.012, 0.016))], ASH, 7)
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    m.limb(sh + Vector((-x * 0.07, 0, 0)), el, [0.09, 0.1, 0.075, 0.062], lambda k: {'chest': max(0, 0.6 - k * 3), f'arm{s}': 1 - max(0, 0.6 - k * 3)}, COAT, seg=8)
    m.limb(el - Vector((0.02 * x, 0, 0)), wr, [0.064, 0.074, 0.078, 0.1], {f'forearm{s}': 1}, COAT, seg=8, caps=(True, False))
    m.limb(wr - Vector((0.07 * x, 0, 0)), wr - Vector((0.012 * x, 0, 0)), [0.108, 0.118], {f'forearm{s}': 1}, COAT_PALE, seg=8, caps=(False, False))
    m.limb(wr - Vector((0.1 * x, 0, 0)), wr + Vector((0.03 * x, 0, 0)), [0.04, 0.036], {f'hand{s}': 1}, BONE, seg=6)
    m.box(wr + Vector((x * 0.065, 0, -0.005)), (0.11, 0.1, 0.055), {f'hand{s}': 1}, BONE, taper=0.8)
    m.box(wr + Vector((x * 0.085, -0.02, -0.045)), (0.07, 0.095, 0.045), {f'hand{s}': 1}, mix(BONE, PIT, 0.35))


def coat(m):
    z = lambda b: m.head(b).z
    rows = [(z('hips') - 0.02, 0.17, 0.135, {'hips': 1}), (z('spine1') + 0.02, 0.135, 0.11, {'spine1': 1}), (z('spine2') + 0.03, 0.155, 0.12, {'spine2': 1}), (z('chest') + 0.06, 0.2, 0.14, C), (z('chest') + 0.17, 0.19, 0.12, C), (z('neck') + 0.02, 0.07, 0.07, {'chest': 0.5, 'neck': 0.5})]
    m.loft([Ring((0, 0.01, h), rx, ry, b) for h, rx, ry, b in rows], COAT, 12)
    for s, x in (('L', 1), ('R', -1)):
        p = m.head(f'arm{s}') + Vector((-x * 0.03, 0, 0.06))
        m.loft([Ring(p + UP * h, r, r * 1.1, {'chest': 0.4, f'arm{s}': 0.6}, color=c) for h, r, c in ((-0.09, 0.13, COAT_DARK), (0.0, 0.125, COAT), (0.05, 0.08, ASH), (0.075, 0.02, ASH))], COAT, 9)
    # Two rows of buttons, a high collar, and the list of names, still on its nail.
    for i in range(5):
        for x in (-0.055, 0.055):
            h = z('spine1') + 0.04 + i * 0.07
            m.box((x * (1 + 0.1 * i), -0.125 - 0.008 * i, h), (0.026, 0.02, 0.026), {'spine2': 0.5, 'chest': 0.5} if i > 1 else {'spine1': 1}, IRON_PALE)
    m.loft([Ring((0, 0.015 + 0.02 * k, z('neck') - 0.03 + 0.16 * k), 0.1 + 0.05 * k, 0.095 + 0.05 * k, {'chest': 0.7, 'neck': 0.3}, color=COAT_PALE if k else COAT) for k in (0, 1)], COAT, 12, caps=(False, False), open_from=(-math.pi / 2 + 0.6, 1.5 * math.pi - 0.6))
    top, low = z('hips') + 0.08, m.head('footL').z * 1.7
    COLS = 6
    for i in range(COLS):
        a = -math.pi / 2 + TAU * (i + 0.5) / COLS
        m.cloth_bones(f'coat{i}', 'hips', [(math.cos(a) * (0.15 + 0.15 * k), math.sin(a) * (0.12 + 0.16 * k), top + (low - top) * k) for k in (0, 0.5, 1)])

    def carry(k):
        def at(a):
            if k < 0.15:
                return {'hips': 1}
            w = {i: max(0, 1.25 - abs((a + math.pi / 2 - TAU * (i + 0.5) / COLS + math.pi) % TAU - math.pi)) ** 2 for i in range(COLS)}
            total = sum(w.values())
            return {f'cloth_coat{i}_{0 if k < 0.55 else 1}': v / total for i, v in w.items() if v}
        return at
    for flip in (False, True):
        ks = (0, 0.14, 0.3, 0.48, 0.66, 0.84, 1)
        m.loft([Ring((0, 0.0, top + (low - top) * k), (0.155 + 0.17 * k) * (0.92 if flip else 1), (0.125 + 0.18 * k) * (0.92 if flip else 1), carry(k), shape=lambda a, k=k: 1 + 0.1 * k * math.sin(a * 8),
                     lift=(lambda a: 0.17 * abs(noise(a * 6, 9))) if k == 1 else None, color=PIT if flip else (lambda a, k=k: mix(mix(COAT, COAT_DARK, 0.5 - 0.5 * math.sin(a * 8)), ASH, max(0, min(1, (k - 0.6) * 2.4 + 0.3 * noise(a * 5, 3)))))) for k in (ks if flip else ks[::-1])],
               COAT, 30, caps=(False, False), open_from=(-math.pi / 2 + 0.24, 1.5 * math.pi - 0.24))
    pts = [Vector((0.13, -0.14 - 0.03 * i, z('hips') + 0.06 - 0.2 * i)) for i in range(4)]
    m.cloth_bones('scroll', 'hips', pts)
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        m.box(p.lerp(q, 0.5), (0.15, 0.012, 0.205), {f'cloth_scroll_{i}': 1}, ASH, axes=((1, 0, 0), (0, 1, 0.1), (0, -0.1, 1)))
        for j in range(4):
            m.box(p.lerp(q, 0.14 + 0.24 * j) + Vector((-0.01, -0.012, 0)), (0.1 - 0.03 * (j % 2), 0.008, 0.012), {f'cloth_scroll_{i}': 1}, COAT_DARK)


def horn(m):
    """Bandaged head, and out of it, where the mouth was, the horn."""
    c = m.head('head') + Vector((0, 0.0, 0.1))
    m.loft([Ring(c + Vector((0, dy, h)), rx, ry, H if h > -0.1 else {'neck': 0.5, 'head': 0.5}) for h, rx, ry, dy in ((-0.18, 0.07, 0.075, 0.02), (-0.09, 0.105, 0.115, 0.0), (0.02, 0.125, 0.14, 0.0), (0.11, 0.115, 0.13, 0.01), (0.17, 0.06, 0.07, 0.02))], LINEN, 11)
    for i in range(6):
        h, t = -0.07 + 0.045 * i, 0.35 * noise(i * 1.7, 2)
        r = 0.132 if h < 0.08 else 0.12
        m.rope([c + Vector((math.cos(a) * r, math.sin(a) * r * 1.12, h + 0.06 * math.sin(a + i) * t * 3)) for a in [TAU * j / 12 for j in range(13)]], 0.017, H, ASH if i % 2 else LINEN, seg=4, twist=False)
    # The horn: straight out ahead and a little up, as wide at its lip as the head is tall.
    ax = Vector((0, -1, 0.16)).normalized()
    u, v = Vector((1, 0, 0)), Vector((0, 0.16, 1)).normalized()
    p = c + Vector((0, -0.09, -0.01))
    rows = ((0.0, 0.062, IRON_PALE), (0.05, 0.05, PATINA), (0.2, 0.064, PATINA), (0.32, 0.1, PATINA), (0.42, 0.17, PATINA), (0.47, 0.235, IRON_PALE), (0.485, 0.24, IRON_PALE))
    m.loft([Ring(p + ax * d, r, r, H, u, v, color=q) for d, r, q in rows], PATINA, 14, caps=(True, False))
    m.loft([Ring(p + ax * d, r * 0.93, r * 0.93, H, u, v) for d, r, _ in rows[::-1][:-2]], PIT, 14, caps=(False, False))
    m.loft([Ring(p + ax * d, r, r, H, u, v, color=q) for d, r, q in ((0.36, 0.1, BLUE), (0.3, 0.072, PALE), (0.26, 0.02, CORE))][::-1], BLUE, 10, glow=1)
    for d, r in ((0.12, 0.066), (0.27, 0.09)):
        m.loft([Ring(p + ax * (d + e), r, r, H, u, v) for e in (-0.012, 0.012)], IRON_PALE, 12)
    for x in (-1, 1):
        m.rope([p + ax * 0.12 + u * x * 0.06, c + Vector((x * 0.14, -0.04, 0.02)), c + Vector((x * 0.11, 0.1, 0.06))], 0.014, H, IRON, seg=4, twist=False)
    # A flat, wide hat on top of it all: from above it is a black disc.
    top = c + UP * 0.13
    m.loft([Ring(top + Vector((0, 0.01, h)), r, r * 1.05, H, color=q) for h, r, q in ((-0.02, 0.25, COAT_DARK), (0.0, 0.27, COAT_DARK), (0.018, 0.25, COAT_PALE), (0.025, 0.13, COAT), (0.16, 0.115, COAT), (0.17, 0.06, COAT_PALE))], COAT, 14)
    m.loft([Ring(top + Vector((0, 0.01, h)), r, r * 1.05, H) for h, r in ((0.028, 0.136), (0.06, 0.132))], ASH, 14)


def hand_bell(m):
    w = m.head('handL') + Vector((0.09, -0.01, -0.02))
    B = {'handL': 1}
    m.limb(w + UP * 0.09, w - UP * 0.1, [0.02, 0.024, 0.02], B, WOOD, seg=6)
    m.loft([Ring(w - UP * h, r, r, B, color=q) for h, r, q in ((0.36, 0.135, IRON_PALE), (0.33, 0.13, IRON_PALE), (0.26, 0.095, PATINA), (0.15, 0.075, PATINA), (0.09, 0.03, PATINA))], PATINA, 11, caps=(False, True))
    m.loft([Ring(w - UP * h, r, r, B) for h, r in ((0.12, 0.05), (0.26, 0.085), (0.355, 0.125))], PIT, 11, caps=(False, False))
    m.limb(w - UP * 0.2, w - UP * 0.4, [0.012, 0.034, 0.02], B, PALE, seg=6, glow=1)


def hook(m):
    g = m.head('handR') + Vector((-0.075, 0, -0.035))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.3, 0)))
    W = {'weapon': 1}
    m.limb(g + Vector((0, 0.7, 0)), g + Vector((0, -1.3, 0)), [0.022, 0.026, 0.024, 0.028], W, WOOD, seg=6)
    for y in (0.62, -0.4, -1.2):
        m.limb(g + Vector((0, y + 0.04, 0)), g + Vector((0, y - 0.04, 0)), [0.034, 0.038, 0.034], W, IRON_PALE, seg=6)
    m.limb(g + Vector((0, -1.28, 0)), g + Vector((0, -1.86, 0)), [0.034, 0.042, 0.004], W, PALE, seg=5, glow=1)
    for x in (1, -1):
        arc = [g + Vector((x * math.sin(a) * 0.23, -1.42 + (1 - math.cos(a)) * 0.2 - 0.03, 0)) for a in [math.pi * 0.78 * i / 7 for i in range(8)]]
        for i, (p, q) in enumerate(zip(arc, arc[1:])):
            m.limb(p, q, [0.034 - i * 0.004, 0.031 - i * 0.004], W, IRON_PALE if i < 2 else PALE, seg=5, glow=1 if i >= 2 else 0)
