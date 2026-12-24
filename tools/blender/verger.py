"""A Verger: a bell of heavy cloth walking under a crown of lit candles, with the great snuffer that puts people out."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

CLOTH, DARK, BLACK, WAX = hexa('#4a2c33'), hexa('#241a22'), hexa('#111116'), hexa('#d9cba6')
GOLD, IRON, WOOD, FLAME, CORE = hexa('#a8802f'), hexa('#4b525e'), hexa('#4b3527'), hexa('#ff8a2a'), hexa('#ffe08a')


def build(look=False):
    m = Model('verger', Proportions(size=1.36, leg=0.82, torso=1.05, shoulder=1.15, arm=1.02, forearm=1.05, hip=1.3))
    for s in ('L', 'R'):
        x = 1 if s == 'L' else -1
        hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
        m.limb(hip, knee, [0.15, 0.13, 0.11], {f'thigh{s}': 1}, DARK)
        m.limb(knee, ankle, [0.11, 0.1, 0.08], {f'shin{s}': 1}, DARK)
        heel, tip = ankle + Vector((0, 0.08, 0)), toe + Vector((0, -0.18, 0))
        m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h), w, h, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1))
                for k, w, h in ((0, 0.07, 0.09), (0.4, 0.09, 0.1), (0.8, 0.09, 0.07), (1, 0.05, 0.04))], BLACK, 8)
        sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
        m.limb(sh + Vector((-x * 0.1, 0, -0.02)), el, [0.15, 0.15, 0.12, 0.11], lambda k: {f'arm{s}': 1 - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, CLOTH, seg=9)
        # Wide sleeves.
        m.limb(el, wr + Vector((x * -0.02, 0, 0)), [0.11, 0.12, 0.14, 0.17], lambda k: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, CLOTH, seg=10)
        m.limb(wr + Vector((x * -0.05, 0, 0)), wr + Vector((x * -0.015, 0, 0)), [0.175, 0.178], {f'forearm{s}': 1}, GOLD, seg=10)
        m.box(wr + Vector((x * 0.07, 0, -0.01)), (0.15, 0.13, 0.1), {f'hand{s}': 1}, BLACK, taper=0.8)
        m.box(wr + Vector((x * 0.09, -0.02, -0.06)), (0.09, 0.12, 0.06), {f'hand{s}': 1}, BLACK)
    body(m)
    crown(m)
    snuffer(m)
    m.save(look, reach=0.5)


def body(m):
    """One bell-shaped mass from the crown to the floor."""
    z = lambda b: m.head(b).z
    top, waist, low = z('neck') + 0.02, z('spine1'), 0.07
    columns = {'front': -math.pi / 2, 'left': 0.0, 'back': math.pi / 2, 'right': math.pi}
    for name, a in columns.items():
        m.cloth_bones(name, 'hips', [(math.cos(a) * (0.33 + 0.2 * k), math.sin(a) * (0.3 + 0.2 * k), waist + (low - waist) * k) for k in (0, 0.5, 1)])

    def skirt(k):
        def at(a):
            if k < 0.15:
                return {'hips': 0.6, 'spine1': 0.4}
            out = {}
            for name, c in columns.items():
                w = max(0, 1.7 - abs((a - c + math.pi) % TAU - math.pi)) ** 2
                if w:
                    out[f'cloth_{name}_{0 if k < 0.55 else 1}'] = w
            total = sum(out.values())
            return {b: w / total for b, w in out.items()}
        return at
    rings = [Ring((0, 0.02, top + 0.03), 0.13, 0.13, {'chest': 0.6, 'neck': 0.4}), Ring((0, 0.02, top - 0.05), 0.24, 0.2, {'chest': 1}), Ring((0, 0.02, z('chest') + 0.1), 0.33, 0.26, {'chest': 1}),
             Ring((0, 0.0, z('spine2') + 0.05), 0.35, 0.3, {'spine2': 1}), Ring((0, -0.01, waist), 0.345, 0.31, {'spine1': 1})]
    m.loft(rings, CLOTH, 20, caps=(True, False))
    m.loft([Ring((0, 0, waist + (low - waist) * k), 0.345 + 0.27 * k ** 1.5, 0.31 + 0.27 * k ** 1.5, skirt(k), shape=lambda a, k=k: 1 + 0.07 * k * math.sin(a * 12) + 0.03 * k * noise(a * 6, 1),
                 lift=(lambda a: 0.05 * abs(noise(a * 9, 4))) if k == 1 else None, color=lambda a, k=k: GOLD if 0.8 < k < 0.95 and math.sin(a * 12) > -2 else mix(CLOTH, DARK, k)) for k in (0, 0.2, 0.4, 0.62, 0.8, 0.86, 1)], CLOTH, 30, caps=(False, False))
    # A stole with two gold ends.
    for x in (1, -1):
        pts = [(x * 0.12, 0.05, top + 0.03), (x * 0.17, -0.2, top - 0.08), (x * 0.15, -0.29, z('spine2')), (x * 0.14, -0.33, waist - 0.1), (x * 0.14, -0.38, waist - 0.45)]
        bones = [{'chest': 1}, {'chest': 1}, {'spine2': 1}, {'hips': 1}, {'cloth_front_0': 1}]
        prev = None
        for i, (p, b) in enumerate(zip(pts, bones)):
            row = [m.vert(Vector(p) + Vector(d), GOLD if i == 4 else WAX, b) for d in ((-0.05, 0, 0), (0.05, 0, 0), (0.05, -0.02, 0), (-0.05, -0.02, 0))]
            if prev:
                for q in range(4):
                    m.face(prev[q], prev[(q + 1) % 4], row[(q + 1) % 4], row[q])
            prev = row
        m.face(*reversed(prev))


def crown(m):
    """No face: a cowl, black inside, with candles melted onto it."""
    c = m.head('head') + Vector((0, -0.02, 0.08))
    H = {'head': 1}
    front = -math.pi / 2
    for grow, paint in ((0.92, BLACK), (1.0, CLOTH)):
        m.loft([Ring((0, c.y + dy, c.z + z), rx * grow, ry * grow, H if z > -0.1 else {'neck': 0.6, 'head': 0.4}) for z, rx, ry, dy in
                ((-0.2, 0.17, 0.17, 0.02), (-0.08, 0.175, 0.19, 0.0), (0.05, 0.17, 0.19, 0.0), (0.16, 0.12, 0.14, 0.02), (0.2, 0.03, 0.03, 0.03))], paint, 16, open_from=(front + 0.55, front + TAU - 0.55))
    m.loft([Ring((0, c.y + 0.01, c.z + z), r, r, H, shape=lambda a: 1 + 0.12 * noise(a * 3, 7), lift=(lambda a: -0.12 * abs(noise(a * 4, 3))) if i == 0 else None)
            for i, (z, r) in enumerate(((0.1, 0.185), (0.16, 0.18), (0.205, 0.13), (0.215, 0.04)))], WAX, 16, caps=(False, True))
    for i, (x, y, h, r) in enumerate(((0, 0.01, 0.34, 0.042), (0.09, -0.04, 0.2, 0.034), (-0.1, -0.02, 0.26, 0.036), (0.06, 0.09, 0.24, 0.03), (-0.05, 0.1, 0.15, 0.034), (0.0, -0.1, 0.13, 0.03))):
        base = Vector((x, c.y + y, c.z + 0.18))
        m.limb(base, base + Vector((x * 0.2, 0, h)), [r * 1.25, r, r, r * 0.9], H, WAX, seg=7)
        tip = base + Vector((x * 0.2, 0, h))
        m.limb(tip, tip + Vector((0, 0, 0.14)), [0.008, 0.03, 0.022, 0.002], H, FLAME, seg=6, glow=1)
        m.limb(tip + Vector((0, 0, 0.01)), tip + Vector((0, 0, 0.07)), [0.004, 0.033, 0.004], H, CORE, seg=5, glow=1)
    for x in (0.05, -0.05):
        m.box((x, c.y - 0.12, c.z + 0.02), (0.03, 0.02, 0.012), H, CORE, glow=1)


def snuffer(m):
    wr = m.head('handR')
    g = wr + Vector((-0.09, 0, -0.04))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.3, 0)))
    W = {'weapon': 1}
    m.limb(g + Vector((0, 0.8, 0)), g + Vector((0, -1.35, 0)), [0.03, 0.034, 0.032, 0.034, 0.03], W, WOOD, seg=7)
    for y in (0.78, 0.3, -0.5):
        m.limb(g + Vector((0, y + 0.03, 0)), g + Vector((0, y - 0.03, 0)), [0.045, 0.045], W, GOLD, seg=8)
    # The cone hangs across the pole's end like a hammer's head, its mouth still hot.
    at = g + Vector((0, -1.42, 0))
    rows = [(-0.36, 0.02, IRON, 0), (-0.28, 0.06, IRON, 0), (-0.05, 0.13, IRON, 0), (0.2, 0.2, IRON, 0), (0.3, 0.25, GOLD, 0), (0.34, 0.24, GOLD, 0), (0.3, 0.2, FLAME, 1), (0.12, 0.1, CORE, 1)]
    prev = None
    for d, r, paint, glow in rows:
        row = [m.vert(at + Vector((d, math.cos(a) * r, math.sin(a) * r)), paint, W, glow) for a in [TAU * i / 12 for i in range(12)]]
        if prev:
            for i in range(12):
                m.face(prev[i], prev[(i + 1) % 12], row[(i + 1) % 12], row[i])
        prev = row
    m.face(*prev)
