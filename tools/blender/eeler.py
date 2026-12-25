"""An Eeler: a drowned fisher with the wicker trap still over the head, eels for a belt, and a gaff with two barbs."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

SKIN, SKIN_DARK, OIL, OIL_DARK = hexa('#8fa899'), hexa('#4a6058'), hexa('#3d5148'), hexa('#18241f')
WICKER, WICKER_DARK, BLACK, EEL, EEL_BELLY = hexa('#a08f5c'), hexa('#51472c'), hexa('#0b1012'), hexa('#22342f'), hexa('#7d9a7a')
WOOD, IRON, GLOW, ROPE = hexa('#4b4232'), hexa('#6b7a7a'), hexa('#5dff9e'), hexa('#8c8a63')


def build(look=False):
    m = Model('eeler', Proportions(size=1.18, leg=1.08, torso=0.98, neck=0.9, shoulder=0.95, arm=1.16, forearm=1.2))
    for s in ('L', 'R'):
        limbs(m, s)
    coat(m)
    trap(m)
    eels(m)
    gaff(m)
    m.save(look, reach=0.4)


def limbs(m, s):
    x = 1 if s == 'L' else -1
    hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
    m.limb(hip, knee, [0.095, 0.09, 0.08, 0.075], {f'thigh{s}': 1}, OIL_DARK)
    # Waders: wide, folded over at the knee.
    m.limb(knee + Vector((0, 0, 0.1)), ankle, [0.115, 0.12, 0.085, 0.08, 0.075], lambda k: {f'thigh{s}': max(0, 0.6 - k * 3), f'shin{s}': 1 - max(0, 0.6 - k * 3)}, OIL, seg=10)
    m.limb(knee + Vector((0, 0, 0.13)), knee + Vector((0, 0, 0.03)), [0.118, 0.135, 0.13], {f'thigh{s}': 0.6, f'shin{s}': 0.4}, mix(OIL, BLACK, 0.4), seg=10)
    heel, tip = ankle + Vector((0, 0.07, 0)), toe + Vector((0, -0.2, 0))
    m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h), w, h, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1))
            for k, w, h in ((0, 0.055, 0.07), (0.35, 0.07, 0.085), (0.75, 0.075, 0.05), (1, 0.035, 0.025))], OIL_DARK, 8)
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    m.limb(sh + Vector((-x * 0.07, 0, 0)), el, [0.095, 0.105, 0.09, 0.085], lambda k: {'chest': max(0, 0.5 - k * 3), f'arm{s}': 1 - max(0, 0.5 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, OIL)
    m.limb(el, wr, [0.046, 0.056, 0.045, 0.032], lambda k: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, SKIN)
    for i in range(3):
        p = el.lerp(wr, 0.35 + 0.2 * i)
        m.limb(p + Vector((0, 0.02, 0.03)), p + Vector((-x * 0.02, 0.06, 0.13 - 0.02 * i)), [0.022, 0.003], {f'forearm{s}': 1}, EEL_BELLY, seg=4, flat=0.3)
    m.box(wr + Vector((x * 0.055, 0, -0.005)), (0.1, 0.1, 0.06), {f'hand{s}': 1}, SKIN, taper=0.8)
    m.box(wr + Vector((x * 0.08, -0.02, -0.045)), (0.07, 0.1, 0.045), {f'hand{s}': 1}, SKIN_DARK)


def coat(m):
    """Oilskin, split behind, that never dried."""
    z = lambda b: m.head(b).z
    rows = [(z('hips') - 0.02, 0.17, 0.135, {'hips': 1}), (z('spine1'), 0.145, 0.115, {'spine1': 1}), (z('spine2') + 0.03, 0.16, 0.125, {'spine2': 1}), (z('chest') + 0.06, 0.2, 0.14, {'chest': 1}), (z('chest') + 0.17, 0.18, 0.125, {'chest': 1}), (z('neck') + 0.02, 0.075, 0.075, {'chest': 0.5, 'neck': 0.5})]
    m.loft([Ring((0, 0.01, h), rx, ry, b, shape=lambda a: 1 + 0.03 * math.sin(a * 7)) for h, rx, ry, b in rows], OIL, 14)
    top, low = z('hips') + 0.05, m.head('shinL').z * 0.82
    for name, y in (('front', -1), ('back', 1)):
        m.cloth_bones(name, 'hips', [(0, y * (0.13 + 0.1 * k), top + (low - top) * k) for k in (0, 0.5, 1)])

    def carry(k):
        def at(a):
            if k < 0.2:
                return {'hips': 1}
            leg = 0.5 * abs(math.cos(a))
            return {f'cloth_{"back" if math.sin(a) > 0 else "front"}_{0 if k < 0.6 else 1}': 1 - leg, ('thighL' if math.cos(a) > 0 else 'thighR'): leg}
        return at
    m.loft([Ring((0, 0, top + (low - top) * k), 0.172 + 0.11 * k, 0.14 + 0.11 * k, carry(k), shape=lambda a, k=k: 1 + 0.1 * k * math.sin(a * 6) + 0.06 * k * noise(a * 5, 8),
                 lift=(lambda a: 0.1 * abs(noise(a * 6, 2))) if k == 1 else None, color=lambda a, k=k: mix(OIL, OIL_DARK, 0.9 * k)) for k in (0, 0.25, 0.5, 0.75, 1)], OIL, 22, caps=(False, False), open_from=(math.pi / 2 + 0.14, math.pi / 2 + TAU - 0.14))
    # The cape's short shoulder flap.
    m.loft([Ring((0, 0.01, z('neck') + 0.03), 0.09, 0.09, {'chest': 1}), Ring((0, 0.01, z('neck') - 0.05), 0.2, 0.16, {'chest': 1}),
            Ring((0, 0.01, z('chest') + 0.06), 0.27, 0.2, {'chest': 1}, lift=lambda a: 0.05 * noise(a * 5, 3))], mix(OIL, BLACK, 0.3), 16, caps=(False, False))


def trap(m):
    """The trap: a long basket, its wide end down over the shoulders, tied at the thin end. Something in it glows."""
    c = m.head('head') + Vector((0, -0.01, -0.13))
    H = {'head': 1}
    lean = Vector((0, 0.16, 0.6))
    spine = [(0.0, 0.25), (0.12, 0.21), (0.3, 0.165), (0.5, 0.12), (0.72, 0.07), (0.86, 0.035), (0.9, 0.06), (1.0, 0.085)]
    at = lambda k, a, r: c + lean * k + Vector((math.cos(a) * r, math.sin(a) * r, 0)) + Vector((0, 0.06 * k * k, 0))
    rad = lambda k: next(r0 + (r1 - r0) * (k - k0) / (k1 - k0) for (k0, r0), (k1, r1) in zip(spine, spine[1:]) if k0 <= k <= k1)
    m.loft([Ring(c + lean * k + Vector((0, 0.06 * k * k, 0)), r * 0.86, r * 0.86, H) for k, r in spine[:6]], BLACK, 12)
    for i in range(12):
        a = TAU * i / 12
        m.rope([at(k, a, r) for k, r in spine], 0.013, H, WICKER if i % 2 else WICKER_DARK, seg=4, twist=False)
    for j in range(11):
        k = 0.02 + j * 0.078
        r = rad(k)
        m.rope([at(k, TAU * i / 14, r * (1.05 if (i + j) % 2 else 0.97)) for i in range(15)], 0.014, H, mix(WICKER, WICKER_DARK, 0.5 * (j % 2)), seg=4, twist=False)
    k = 0.87
    m.rope([at(k, TAU * i / 8, rad(k) + 0.012) for i in range(9)], 0.02, H, ROPE, seg=5)
    for x in (0.062, -0.05):
        p = c + Vector((x, -0.165, 0.17 + x * 0.2))
        m.limb(p, p + Vector((0, -0.032, 0.002)), [0.034, 0.03, 0.012], H, GLOW, seg=8, glow=1)


def eels(m):
    """Strung through the gills on a cord round the waist."""
    z = m.head('spine1').z - 0.02
    m.rope([(math.cos(a) * 0.185, 0.0 + math.sin(a) * 0.15, z + 0.03 * math.sin(a)) for a in [TAU * i / 16 for i in range(17)]], 0.018, {'hips': 0.6, 'spine1': 0.4}, ROPE, seg=5)
    for i, (a, long) in enumerate(((-2.35, 0.62), (-1.95, 0.44), (-0.85, 0.56), (2.5, 0.5), (0.3, 0.4))):
        p = Vector((math.cos(a) * 0.2, math.sin(a) * 0.165, z))
        out = Vector((math.cos(a), math.sin(a), 0))
        pts = [p + out * (0.03 + 0.03 * math.sin(j * 1.4)) - Vector((0, 0, long * j / 4)) for j in range(5)]
        name = f'tail{i}'
        m.cloth_bones(name, 'hips', pts)
        prev = None
        for j, q in enumerate(pts):
            r = (0.03, 0.04, 0.036, 0.026, 0.006)[j]
            b = {'hips': 1} if j == 0 else {f'cloth_{name}_{j - 1}': 1}
            row = [m.vert(q + Vector((math.cos(t) * r, math.sin(t) * r, 0)), EEL_BELLY if 3 <= n <= 4 else EEL, b) for n, t in enumerate([TAU * n / 6 for n in range(6)])]
            if prev:
                for n in range(6):
                    m.face(prev[(n + 1) % 6], prev[n], row[n], row[(n + 1) % 6])
            prev = row
        m.limb(pts[0], pts[0] + Vector((0, 0, 0.07)) + out * 0.02, [0.032, 0.026, 0.008], {'hips': 1}, EEL, seg=6)


def gaff(m):
    wr = m.head('handR')
    g = wr + Vector((-0.065, 0, -0.03))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.3, 0)))
    W = {'weapon': 1}
    m.limb(g + Vector((0, 0.8, 0)), g + Vector((0, -1.3, 0)), [0.02, 0.024, 0.022, 0.024, 0.022], W, WOOD, seg=6)
    m.limb(g + Vector((0, -1.2, 0)), g + Vector((0, -1.36, 0)), [0.034, 0.038, 0.03], W, IRON, seg=6)
    for x in (1, -1):
        pts = [g + Vector((0, -1.34, 0)), g + Vector((0, -1.42, x * 0.09)), g + Vector((0, -1.56, x * 0.12)), g + Vector((0, -1.74, x * 0.09))]
        for i, (p, q) in enumerate(zip(pts, pts[1:])):
            m.limb(p, q, [0.026 - 0.004 * i, 0.022 - 0.006 * i], W, IRON, seg=5)
        m.limb(pts[3], pts[3] + Vector((0, -0.1, -x * 0.015)), [0.012, 0.002], W, GLOW, seg=4, glow=1)
        m.limb(pts[3], pts[3] + Vector((0, 0.11, -x * 0.06)), [0.014, 0.002], W, IRON, seg=4)
    m.rope([g + Vector((math.cos(i * 1.5) * 0.028, -0.9 - 0.022 * i, math.sin(i * 1.5) * 0.028)) for i in range(14)], 0.01, W, ROPE, seg=4)
