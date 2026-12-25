"""A Slagman: a founder's man the spill caught. The metal has set on him, thick as a wall, and split down the middle."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

SLAG, SLAG_DARK, SLAG_PALE, SOOT = hexa('#4c484d'), hexa('#1f1c21'), hexa('#8f8a88'), hexa('#0c0a0d')
CHAR, CHAR_PALE, GOLD, CORE, IRON, IRON_PALE, BRONZE = hexa('#2b2020'), hexa('#604a42'), hexa('#ffb340'), hexa('#fff0c0'), hexa('#3a3a42'), hexa('#7c7f8a'), hexa('#b08a4a')
FRONT, C = -math.pi / 2, {'chest': 1}


def build(look=False):
    m = Model('slagman', Proportions(size=1.36, leg=0.84, torso=1.08, neck=0.8, shoulder=1.6, arm=1.12, forearm=1.15, hip=1.4))
    for s in ('L', 'R'):
        limbs(m, s)
    body(m)
    crust(m)
    maul(m)
    m.save(look, reach=0.5)


def lump(m, at, size, bones, seed, paint=SLAG):
    """A boulder of cold slag, faceted."""
    m.loft([Ring(at + Vector((0, 0, h * size)), r * size, r * size * 0.9, bones, shape=lambda a, h=h: 1 + 0.2 * noise(a * 1.7 + h * 3, seed), color=lambda a, h=h: mix(paint, SLAG_PALE if h > 0.2 else SLAG_DARK, 0.5 * abs(noise(a * 2 + h, seed + 1)))) for h, r in ((-0.8, 0.3), (-0.5, 0.8), (0.1, 1.0), (0.6, 0.75), (0.85, 0.25))], paint, 7)


def limbs(m, s):
    x = 1 if s == 'L' else -1
    hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
    m.limb(hip, knee, [0.17, 0.16, 0.12], {f'thigh{s}': 1}, CHAR, seg=8)
    m.limb(knee, ankle, [0.11, 0.14, 0.13, 0.15], {f'shin{s}': 1}, SLAG_DARK, seg=7)
    lump(m, knee + Vector((0, -0.06, 0)), 0.13, {f'shin{s}': 0.6, f'thigh{s}': 0.4}, 3 + x)
    heel, tip = ankle + Vector((0, 0.12, 0)), toe + Vector((0, -0.2, 0))
    m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h), w, h, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1))
            for k, w, h in ((0, 0.1, 0.1), (0.4, 0.14, 0.13), (0.8, 0.15, 0.09), (1, 0.09, 0.05))], SLAG, 7)
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    m.limb(sh + Vector((-x * 0.2, 0, 0)), el, [0.14, 0.16, 0.16, 0.12], lambda k: {'chest': max(0, 0.7 - k * 3), f'arm{s}': 1 - max(0, 0.7 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, CHAR, seg=8)
    m.limb(el, wr, [0.11, 0.13, 0.11, 0.085], lambda k: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, CHAR_PALE, seg=8)
    lump(m, sh + Vector((x * 0.04, 0, 0.09)), 0.25 if x > 0 else 0.2, {f'arm{s}': 0.6, 'chest': 0.4}, 11 + x)
    for i, (k, r) in enumerate(((0.3, 0.15), (0.62, 0.135))):
        lump(m, el.lerp(wr, k) + Vector((0, 0.02, 0.03)), r, {f'forearm{s}': 1}, 20 + i * 3 + x)
        m.limb(el.lerp(wr, k + 0.14), el.lerp(wr, k + 0.18), [0.115, 0.115], {f'forearm{s}': 1}, GOLD, seg=8, glow=1)
    m.box(wr + Vector((x * 0.08, 0, -0.01)), (0.18, 0.17, 0.12), {f'hand{s}': 1}, CHAR_PALE, taper=0.85)
    m.box(wr + Vector((x * 0.12, -0.02, -0.08)), (0.12, 0.16, 0.08), {f'hand{s}': 1}, CHAR)


def body(m):
    """Inside: a charred man with a furnace for a chest, and a leather apron below."""
    z = lambda b: m.head(b).z
    rows = [(z('hips') - 0.04, 0.24, 0.2, {'hips': 1}), (z('spine1') + 0.02, 0.22, 0.17, {'spine1': 1}), (z('spine2') + 0.04, 0.25, 0.18, {'spine2': 0.5, 'chest': 0.5}), (z('chest') + 0.08, 0.3, 0.2, C), (z('neck') - 0.02, 0.2, 0.17, C), (z('neck') + 0.05, 0.08, 0.08, C)]
    m.loft([Ring((0, 0.02, h), rx, ry, b) for h, rx, ry, b in rows], CHAR, 14)
    m.loft([Ring((0, -0.1, h), rx, ry, C, color=p) for h, rx, ry, p in ((z('spine2') - 0.02, 0.06, 0.05, GOLD), (z('chest') - 0.02, 0.17, 0.12, GOLD), (z('chest') + 0.08, 0.19, 0.13, CORE), (z('neck') - 0.06, 0.05, 0.05, GOLD))], GOLD, 10, glow=1)
    for i in range(4):
        h = z('spine2') + 0.04 + i * 0.075
        m.rope([(math.sin(a) * 0.25, 0.02 - math.cos(a) * 0.255, h) for a in [-1.1 + 2.2 * j / 8 for j in range(9)]], 0.02, C, SOOT, seg=4, twist=False)
    low, top = 0.2, z('spine1')
    for name, y in (('front', -1), ('back', 1)):
        m.cloth_bones(name, 'hips', [(0, y * (0.22 + 0.1 * k), top + (low - top) * k) for k in (0, 0.5, 1)])
    def carry(k):
        def at(a):
            if k < 0.2:
                return {'hips': 1}
            side, leg = math.cos(a), 0.45 * abs(math.cos(a))
            return {f'cloth_{"back" if math.sin(a) > 0 else "front"}_{0 if k < 0.6 else 1}': 1 - leg, ('thighL' if side > 0 else 'thighR'): leg}
        return at
    m.loft([Ring((0, 0.01, top + (low - top) * k), 0.25 + 0.13 * k, 0.21 + 0.13 * k, carry(k), shape=lambda a, k=k: 1 + 0.09 * k * math.sin(a * 6) + 0.05 * k * noise(a * 5, 2),
                 lift=(lambda a: 0.16 * abs(noise(a * 6, 5))) if k == 1 else None, color=lambda a, k=k: mix(CHAR_PALE, SOOT, 0.3 + 0.6 * k)) for k in (0, 0.25, 0.5, 0.75, 1)], CHAR, 20, caps=(False, False))
    m.loft([Ring((0, 0.01, top + h), 0.27, 0.23, {'hips': 1}) for h in (-0.05, 0.05)], IRON, 14)


def crust(m):
    """The shell: a back like a hill, a front that opens in two slabs, and only a slit where a face should be."""
    z = lambda b: m.head(b).z
    low, high = z('spine1') + 0.02, z('neck') + 0.32
    ks = (0, 0.14, 0.32, 0.5, 0.68, 0.84, 0.95, 1)
    size = {0: 0.3, 0.14: 0.38, 0.32: 0.43, 0.5: 0.45, 0.68: 0.41, 0.84: 0.3, 0.95: 0.18, 1: 0.06}
    gap, hill = 0.95, lambda k: 0.03 + 0.07 * math.sin(k * math.pi)
    rough = lambda a, k: 1 + 0.11 * noise(a * 2.6 + k * 4, 6) + 0.05 * noise(a * 7, int(k * 20))
    on = lambda a, k, w=1.0: Vector((math.cos(a) * size[k] * rough(a, k) * w, hill(k) + math.sin(a) * size[k] * 0.92 * rough(a, k) * w, low + (high - low) * k))
    paint = lambda a, k: mix(mix(SLAG_DARK, SLAG, 0.4 + 0.6 * k), SLAG_PALE, 0.55 * max(0, noise(a * 4 + k * 9, 2)))
    def sheet(line, bones, x=0):
        """A piece of shell over the angles `line(k)`, with a dark inside and a hot edge."""
        rows = [([m.vert(on(a, k), paint(a, k), bones) for a in line(k)], [m.vert(on(a, k, 0.84), SOOT, bones) for a in line(k)]) for k in ks]
        for (f0, b0), (f1, b1) in zip(rows, rows[1:]):
            for j in range(len(f0) - 1):
                m.face(f0[j], f0[j + 1], f1[j + 1], f1[j])
                m.face(b0[j + 1], b0[j], b1[j], b1[j + 1])
            for j in (0, -1):
                q = [m.vert(m.v[i], GOLD if x else SLAG_PALE, bones, 1 if x and (j == 0) == (x > 0) else 0) for i in (f0[j], b0[j], b1[j], f1[j])]
                m.face(*(q if j else reversed(q)))
        for j in range(len(rows[0][0]) - 1):
            m.face(rows[0][0][j + 1], rows[0][0][j], rows[0][1][j], rows[0][1][j + 1])
    sheet(lambda k: [FRONT + gap + (TAU - 2 * gap) * j / 14 for j in range(15)], C)
    crack = lambda k: 0.16 * noise(k * 7, 9)
    for side, x in (('L', 1), ('R', -1)):
        hinge = FRONT + x * gap
        m.extra[f'leaf_{side}'] = ('chest', on(hinge, 0.14), on(hinge, 0.84))
        def line(k, x=x, hinge=hinge):
            edge = FRONT + crack(k) + x * (0.06 if k != 0.84 else 0.11)
            pts = [hinge + (edge - hinge) * j / 5 for j in range(6)]
            return pts if x < 0 else pts[::-1]
        sheet(line, {f'leaf_{side}': 1}, x)
    for i, (a, k, r) in enumerate(((1.0, 0.5, 0.17), (2.1, 0.68, 0.2), (1.6, 0.32, 0.15), (0.3, 0.68, 0.15), (2.9, 0.5, 0.14), (1.4, 0.84, 0.16))):
        lump(m, on(a, k, 0.97), r, C, 40 + i, mix(SLAG, SLAG_DARK, 0.3 * (i % 3)))
    # Drips that set as they ran.
    for i in range(9):
        a = 0.1 + i * 0.36
        p = on(a, 0.14 if i % 2 else 0, 1.0)
        m.limb(p, p - Vector((0, 0, 0.12 + 0.2 * abs(noise(i * 1.7, 3)))), [0.05, 0.034, 0.04, 0.006], C, SLAG, seg=5)
    # The head bone carries the lid of the shell.
    lump(m, m.head('head') + Vector((0, 0.05, 0.16)), 0.17, {'head': 1}, 60, SLAG)


def maul(m):
    """The ladle that spilled, still on its pole, with what it held gone hard in it."""
    g = m.head('handR') + Vector((-0.09, 0, -0.045))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.3, 0)))
    W, u, v = {'weapon': 1}, Vector((1, 0, 0)), Vector((0, 0, 1))
    m.limb(g + Vector((0, 0.7, 0)), g + Vector((0, -1.15, 0)), [0.03, 0.035, 0.033, 0.04], W, IRON, seg=7)
    for y in (0.62, 0.2, -0.55):
        m.limb(g + Vector((0, y + 0.03, 0)), g + Vector((0, y - 0.03, 0)), [0.05, 0.05], W, BRONZE, seg=7)
    base = g + Vector((0, -1.28, 0.2))
    m.loft([Ring(base - v * d, r, r, W, u, Vector((0, 1, 0)), color=p) for d, r, p in ((0.0, 0.2, IRON), (0.06, 0.25, IRON), (0.4, 0.29, IRON), (0.41, 0.33, IRON_PALE), (0.48, 0.33, IRON_PALE), (0.48, 0.25, SOOT), (0.44, 0.24, SLAG_DARK))], IRON, 10)
    for h in (0.14, 0.3):
        m.loft([Ring(base - v * (h + d), 0.285, 0.285, W, u, Vector((0, 1, 0))) for d in (-0.025, 0.025)], BRONZE, 10, caps=(False, False))
    m.loft([Ring(base - v * d, r, r, W, u, Vector((0, 1, 0)), shape=lambda a: 1 + 0.15 * noise(a * 2, 5), color=p) for d, r, p in ((0.46, 0.25, SLAG_DARK), (0.56, 0.2, GOLD), (0.6, 0.08, CORE))], GOLD, 9, glow=1)
    m.limb(base + Vector((0, 0.08, -0.2)), base + Vector((0, 0.34, -0.2)), [0.09, 0.05], W, IRON, seg=6)
