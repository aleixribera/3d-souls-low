"""Knell: the one who tolls. A cracked bell where a head was, a mane of every rope that was ever pulled, a robe that has
stood in ash for longer than the tower, and a gravedigger's spade whose blade is the lip of a bell."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

CLOTH, CLOTH_DARK, CLOTH_PALE, PIT = hexa('#262936'), hexa('#0c0d14'), hexa('#4c5166'), hexa('#040509')
ASH, BONE, BONE_DARK = hexa('#cfcabd'), hexa('#c9bfa9'), hexa('#6f675b')
IRON, IRON_PALE, PATINA = hexa('#30363d'), hexa('#6b7680'), hexa('#4d6a68')
ROPE, ROPE_DARK, WOOD = hexa('#a8987a'), hexa('#5b5142'), hexa('#3a312c')
BLUE, PALE, CORE = hexa('#1a9dff'), hexa('#7fd0ff'), hexa('#eefaff')
SIZE, GROWN = 2.15, 1.22
FRONT = -math.pi / 2
C, H = {'chest': 1}, {'head': 1}
UP = Vector((0, 0, 1))
# The robe's outline from the waist (0) to the floor (1): straight, then spilling.
OUTLINE = ((0.0, 0.25), (0.1, 0.29), (0.35, 0.33), (0.6, 0.39), (0.8, 0.5), (0.93, 0.66), (1.0, 0.78))
COLUMNS = 8
# The bell of its head, crown (0) to lip (1): how wide it is there.
PROFILE = ((0.0, 0.16), (0.04, 0.36), (0.13, 0.52), (0.34, 0.6), (0.62, 0.7), (0.84, 0.87), (0.95, 1.02), (1.0, 1.03))
# The mouth torn in the front of it, as angles.
GAP = 0.52


def shape(size):
    return Proportions(size=size, leg=1.02, torso=1.02, neck=1.1, head=1.0, shoulder=1.12, arm=1.36, forearm=1.42, hip=0.95)


def build(look=False):
    m = Model('knell', shape(SIZE))
    robe(m)
    trunk(m)
    for s in ('L', 'R'):
        arm(m, s)
    bell(m)
    mane(m)
    spade(m)
    m.grow(GROWN, shape(SIZE * GROWN))
    m.save(look, reach=0.8, view=7)


def glowing(m, first):
    for i in range(first, len(m.v)):
        m.glow[i] = 1


class Robe:
    """The surface of the robe, and which hanging bones carry each part of it."""

    def __init__(self, m):
        self.top, self.low = m.head('hips').z + 0.16, 0.02

    def radius(self, k):
        for (a, r), (b, s) in zip(OUTLINE, OUTLINE[1:]):
            if k <= b:
                return r + (s - r) * (k - a) / (b - a)
        return OUTLINE[-1][1]

    def on(self, a, k, out=0.0):
        fold = 1 + (0.03 + 0.1 * k) * math.sin(a * 9 + 0.6 * math.sin(k * 4))
        r = self.radius(k) * fold + out
        return Vector((math.cos(a) * r, math.sin(a) * r * 0.9 + 0.03 * k, self.top + (self.low - self.top) * k))

    def carry(self, a, k):
        if k < 0.18:
            return {'hips': 1}
        row, out = min(2, int((k - 0.18) / 0.82 * 3)), {}
        for i in range(COLUMNS):
            w = max(0, 1.15 - abs((a - FRONT - TAU * i / COLUMNS + math.pi) % TAU - math.pi)) ** 2
            if w:
                out[f'cloth_robe{i}_{row}'] = w
        total = sum(out.values())
        return {b: w / total for b, w in out.items()}


def robe(m):
    b = Robe(m)
    z = lambda k: b.top + (b.low - b.top) * k
    for i in range(COLUMNS):
        a = FRONT + TAU * i / COLUMNS
        m.cloth_bones(f'robe{i}', 'hips', [(math.cos(a) * b.radius(k), math.sin(a) * b.radius(k) * 0.9, z(k)) for k in (0.18, 0.45, 0.73, 1.0)])
    ks, seg = (0, 0.08, 0.18, 0.3, 0.42, 0.54, 0.66, 0.76, 0.85, 0.92, 1.0), 54

    def paint(a, k):
        c = mix(CLOTH, CLOTH_DARK, min(1, max(0, 0.4 - 0.55 * math.sin(a * 9 + 0.6 * math.sin(k * 4)))))
        c = mix(c, CLOTH_PALE, 0.4 * max(0, noise(a * 5, int(k * 9))))
        # It has been standing in the ash.
        return mix(c, ASH, min(1, max(0, (k - 0.72) * 3.2 + 0.3 * noise(a * 6, 4))))

    def sheet(w, color, order):
        rows = []
        for k in order:
            line = []
            for i in range(seg):
                a = TAU * i / seg
                p = b.on(a, k)
                hem = 0.2 * abs(noise(a * 8, 5)) if k == 1.0 else 0
                line.append(m.vert((p.x * w, p.y * w, p.z + hem), color(a, k), b.carry(a, k)))
            rows.append(line)
        for r0, r1 in zip(rows, rows[1:]):
            for i in range(seg):
                m.face(r0[i], r1[i], r1[(i + 1) % seg], r0[(i + 1) % seg])
    sheet(1, paint, ks)
    sheet(0.9, lambda a, k: PIT, tuple(reversed(ks)))
    # A stole down the front, with a stroke sewn on for everyone it has rung for.
    for x in (-1, 1):
        a, rows = FRONT + x * 0.24, []
        for j in range(9):
            k = 0.02 + 0.1 * j
            rows.append([m.vert(b.on(a + d, k, 0.03 + (0.015 if abs(d) < 0.05 else 0)), mix(BONE, ASH if j > 6 else BONE_DARK, 0.25 + 0.4 * abs(noise(j * 2.1 + x, 7))), b.carry(a, k)) for d in (-0.17, -0.04, 0.04, 0.17)])
        for r0, r1 in zip(rows, rows[1:]):
            for i in range(3):
                m.face(r0[i], r1[i], r1[i + 1], r0[i + 1])
        for j in range(16):
            k = 0.08 + 0.043 * j
            p, n = b.on(a, k, 0.055), Vector((math.cos(a), math.sin(a), 0))
            u = Vector((-n.y, n.x, 0))
            lean = 0.75 if j % 5 == 4 else 0.0
            m.box(p, (0.085 if lean else 0.02, 0.012, 0.05 if not lean else 0.016), b.carry(a, k), CLOTH_DARK, axes=(u, n, UP))
    # Ropes round the waist, and one long end.
    for j in range(4):
        m.rope([(math.cos(a) * (0.275 + 0.012 * (j % 2)), math.sin(a) * 0.25, b.top - 0.02 + j * 0.05 + 0.03 * math.sin(a + j)) for a in [TAU * i / 16 for i in range(17)]], 0.032, {'hips': 0.8, 'spine1': 0.2}, ROPE if j % 2 else ROPE_DARK, seg=5)


def trunk(m):
    z = lambda bone: m.head(bone).z
    c0, c1 = z('chest'), z('neck')
    rows = [(z('hips') + 0.08, 0.24, 0.2, {'hips': 1}), (z('spine1') + 0.04, 0.22, 0.18, {'hips': 0.4, 'spine1': 0.6}), (z('spine2') + 0.02, 0.25, 0.19, {'spine1': 0.4, 'spine2': 0.6}),
            (c0, 0.31, 0.22, {'spine2': 0.4, 'chest': 0.6}), (c0 + 0.18, 0.37, 0.23, C), (c1 - 0.05, 0.3, 0.2, C), (c1 + 0.06, 0.14, 0.13, {'chest': 0.4, 'neck': 0.6})]
    m.loft([Ring((0, 0.02, h), rx, ry, b, shape=lambda a: 1 + 0.05 * math.sin(a * 11), color=lambda a: mix(CLOTH, CLOTH_DARK, 0.5 + 0.5 * math.sin(a * 11 + 2))) for h, rx, ry, b in rows], CLOTH, 26)
    # The robe hangs open on the breast: ribs, and something lit and slow behind them.
    first = len(m.v)
    m.limb((0, -0.17, z('spine2') + 0.04), (0, -0.2, c0 + 0.2), [0.01, 0.075, 0.095, 0.07, 0.01], {'spine2': 0.3, 'chest': 0.7}, BLUE, seg=7)
    m.limb((0, -0.23, z('spine2') + 0.12), (0, -0.265, c0 + 0.14), [0.006, 0.04, 0.05, 0.006], {'spine2': 0.3, 'chest': 0.7}, CORE, seg=6)
    glowing(m, first)
    for i in range(6):
        k = i / 5
        h, w = z('spine2') + 0.02 + (c0 + 0.2 - z('spine2')) * k, 0.2 + 0.05 * k
        for x in (1, -1):
            m.rope([(x * math.sin(a) * w, 0.03 - math.cos(a) * (0.25 + 0.03 * k), h - 0.07 * math.cos(a)) for a in [0.1 + 1.1 * j / 4 for j in range(5)]], 0.026, {'spine2': 1 - k, 'chest': k}, BONE, seg=4, twist=False)
    for x in (1, -1):
        m.rope([(x * 0.19, -0.2, z('spine2') - 0.05), (x * 0.22, -0.25, c0 + 0.06), (x * 0.2, -0.22, c0 + 0.24), (x * 0.1, -0.13, c1 + 0.02)], 0.045, C, CLOTH_PALE, seg=5, twist=False)
    # Shoulders: heavy cloth thrown over, grey with ash on top.
    for x in (1, -1):
        s = 'L' if x > 0 else 'R'
        p = m.head(f'arm{s}')
        m.loft([Ring(p + Vector((-x * 0.1 + x * o, 0.02, h)), r, r * 1.05, {'chest': 0.45, f'arm{s}': 0.55}, shape=lambda a: 1 + 0.08 * math.sin(a * 7), color=c) for h, r, o, c in
                ((-0.3, 0.25, 0.06, CLOTH_DARK), (-0.16, 0.25, 0.04, CLOTH), (0.0, 0.22, 0.0, CLOTH), (0.1, 0.16, -0.03, mix(CLOTH_PALE, ASH, 0.6)), (0.15, 0.05, -0.05, ASH))], CLOTH, 14)


def arm(m, s):
    """Very long, bone to the elbow, and wound in what was left of a shroud."""
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    x = 1 if s == 'L' else -1
    A, F, N = {f'arm{s}': 1}, {f'forearm{s}': 1}, {f'hand{s}': 1}
    m.limb(sh + Vector((-0.1 * x, 0, 0)), el, [0.12, 0.125, 0.09, 0.07], lambda k: {'chest': max(0, 0.6 - k * 3), f'arm{s}': 1 - max(0, 0.6 - k * 3)}, CLOTH_DARK, seg=8)
    # A sleeve that ends wide and torn at the elbow and trails.
    m.limb(sh.lerp(el, 0.2), el + Vector((0.12 * x, 0, 0)), [0.16, 0.17, 0.2, 0.25], A, CLOTH, seg=11, caps=(False, False))
    for i in range(7):
        a = TAU * i / 7 + 0.3
        p = el + Vector((0.09 * x, math.cos(a) * 0.22, math.sin(a) * 0.22))
        m.limb(p, p + Vector((0.07 * x, 0, -0.18 - 0.24 * abs(noise(i * 1.9, 5 + x)))), [0.09, 0.07, 0.006], A, CLOTH_DARK if i % 2 else CLOTH_PALE, seg=4, flat=0.3)
    m.limb(el - Vector((0.05 * x, 0, 0)), el + Vector((0.06 * x, 0, 0)), [0.05, 0.085, 0.05], {f'arm{s}': 0.5, f'forearm{s}': 0.5}, BONE, seg=7)
    for y, r in ((0.035, 0.04), (-0.035, 0.034)):
        m.limb(el + Vector((0, y, 0)), wr + Vector((0, y * 0.6, 0)), [r * 1.2, r * 0.8, r * 0.85, r * 1.2], F, BONE, seg=6)
    m.rope([el.lerp(wr, 0.28 + 0.032 * i) + Vector((0, math.cos(i * 1.4) * 0.078, math.sin(i * 1.4) * 0.066)) for i in range(20)], 0.026, F, mix(BONE_DARK, CLOTH_PALE, 0.35), seg=4, twist=False)
    m.box(wr + Vector((x * 0.08, 0, 0)), (0.18, 0.17, 0.08), N, BONE, taper=0.8)
    for i in range(4):
        y = -0.07 + i * 0.047
        a, b, c = wr + Vector((x * 0.16, y, 0)), wr + Vector((x * 0.3, y * 1.15, -0.03)), wr + Vector((x * 0.31, y * 1.15, -0.17))
        m.limb(a, b, [0.026, 0.02, 0.027], N, BONE, seg=5)
        m.limb(b, c, [0.027, 0.02, 0.008], N, BONE, seg=5)
    m.limb(wr + Vector((x * 0.05, -0.08, -0.01)), wr + Vector((x * 0.18, -0.14, -0.09)), [0.03, 0.022, 0.008], N, BONE, seg=5)


def bell(m):
    """The head. It is torn open in front, and the light in it is what it sees with."""
    top, r, tall = m.head('head') + Vector((0, -0.05, 0.64)), 0.45, 0.86
    a0, a1 = FRONT + GAP, FRONT + TAU - GAP
    stain = lambda k: (lambda a: mix(mix(IRON, PATINA, min(1, max(0, 0.45 + 0.8 * noise(a * 2.3 + k * 5, 3)))), IRON_PALE, 0.55 if 0.8 < k < 0.97 else 0))
    # The tear widens downwards: over it the bell is whole.
    for k0, k1, whole in ((0, 0.34, True), (0.34, 1.0, False)):
        rows = [(k, w) for k, w in PROFILE if k0 <= k <= k1]
        for flip in (False, True):
            rings = [Ring(top - UP * tall * k, r * w * (0.9 if flip else 1), r * w * (0.9 if flip else 1), H, color=PIT if flip else stain(k)) for k, w in (rows if flip else rows[::-1])]
            m.loft(rings, IRON, 22, caps=(not flip and False, whole and not flip), open_from=None if whole else (a0, a1))
    # Torn edges, thick and bright where the metal broke.
    for x in (1, -1):
        edge = []
        for k, w in PROFILE[3:]:
            a = FRONT + x * (GAP + 0.07 * noise(k * 7, 4 + x))
            edge.append(top - UP * tall * k + Vector((math.cos(a), math.sin(a), 0)) * r * w * 0.96)
        m.rope(edge, 0.024, H, IRON_PALE, seg=5, twist=False)
        # Cracks that run on round it from there, with the light showing through.
        first = len(m.v)
        for j, (k, long) in enumerate(((0.4, 0.55), (0.66, 0.9), (0.86, 0.5))):
            pts = []
            for i in range(6):
                a, kk = FRONT + x * (GAP + long * i / 5), k + 0.07 * noise(i * 1.6 + j, 6) + 0.03 * i
                w = next(w0 + (w1 - w0) * (kk - q0) / (q1 - q0) for (q0, w0), (q1, w1) in zip(PROFILE, PROFILE[1:]) if kk <= q1)
                pts.append(top - UP * tall * kk + Vector((math.cos(a), math.sin(a), 0)) * (r * w + 0.004))
            m.rope(pts, 0.011, H, BLUE, seg=4, twist=False)
        glowing(m, first)
    # Two raised bands, and the crown it hung by.
    for k, w in ((0.3, 0.6), (0.78, 0.83)):
        m.loft([Ring(top - UP * tall * (k + d), r * (w + 0.035), r * (w + 0.035), H) for d in (0.022, -0.022)], IRON_PALE, 22, caps=(False, False), open_from=None if k < 0.34 else (a0 + 0.04, a1 - 0.04))
    for i in range(3):
        a = TAU * i / 6
        d = Vector((math.cos(a), math.sin(a), 0)) * 0.11
        m.rope([top - d + UP * -0.02, top - d * 1.1 + UP * 0.09, top + UP * 0.15, top + d * 1.1 + UP * 0.09, top + d + UP * -0.02], 0.03, H, IRON, seg=6, twist=False)
    # What is left of the headstock, still bolted on, snapped at one end.
    m.box(top + UP * 0.17 + Vector((0.08, 0, 0)), (0.66, 0.13, 0.13), H, WOOD, axes=((0.99, 0, 0.12), (0, 1, 0), (-0.12, 0, 0.99)), taper=0.9)
    for x in (-0.14, 0.12):
        m.box(top + UP * (0.165 + x * 0.1) + Vector((x, 0, 0)), (0.05, 0.17, 0.17), H, IRON_PALE)
    # Inside: a cold fire, and the clapper hanging in front of it like a tongue.
    first = len(m.v)
    c = top - UP * tall * 0.6 + Vector((0, 0.02, 0))
    m.loft([Ring(c + UP * h, w, w * 0.8, H, color=q) for h, w, q in ((-0.18, 0.02, BLUE), (-0.1, 0.12, BLUE), (0.02, 0.16, PALE), (0.12, 0.1, PALE), (0.2, 0.01, CORE))], BLUE, 9)
    for x in (-0.075, 0.075):
        m.loft([Ring(c + Vector((x, -0.13, h)), w, 0.03, H) for h, w in ((-0.05, 0.004), (0.0, 0.034), (0.045, 0.004))], CORE, 6)
    glowing(m, first)
    pts = [top - UP * tall * k + Vector((0, -0.12, 0)) for k in (0.55, 0.85, 1.18)]
    m.cloth_bones('tongue', 'head', pts)
    m.limb(pts[0], pts[1], [0.022, 0.022], {'cloth_tongue_0': 1}, IRON_PALE, seg=5)
    m.limb(pts[1], pts[2], [0.022, 0.05, 0.07, 0.03], {'cloth_tongue_1': 1}, IRON_PALE, seg=7)


def mane(m):
    """The bell ropes. All of them end here, down its back and over its shoulders, some with their hand bells still on."""
    n = m.head('neck')
    for i in range(13):
        k = i / 12
        a = math.radians(-28 + 236 * k)
        # Shorter towards the front; the ones behind reach the floor.
        behind = max(0, math.sin(a))
        long = 0.75 + 1.95 * behind + 0.25 * noise(i * 1.7, 2)
        root = n + Vector((math.cos(a) * 0.26, math.sin(a) * 0.2 + 0.02, 0.03))
        out = Vector((math.cos(a) * 0.13, math.sin(a) * 0.17, 0))
        pts = [root, root + out * 0.8 - UP * long * 0.24, root + out * 1.3 - UP * long * 0.5, root + out * 1.5 - UP * long * 0.76, root + out * 1.6 - UP * long]
        m.cloth_bones(f'rope{i}', 'chest', pts)
        c = mix(ROPE, ROPE_DARK, 0.5 + 0.5 * noise(i * 2.3, 6))
        fine = []
        for j in range(4):
            fine += [(pts[j].lerp(pts[j + 1], q / 3), {f'cloth_rope{i}_{j}': 1}) for q in range(3)]
        fine.append((pts[4], {f'cloth_rope{i}_3': 1}))
        m.rope([p for p, _ in fine], 0.036 if i % 3 else 0.046, [b for _, b in fine], c, seg=5)
        B, end = {f'cloth_rope{i}_3': 1}, pts[4]
        if i % 4 == 1:
            m.loft([Ring(end - UP * h, r, r, B, color=q) for h, r, q in ((0.24, 0.115, IRON_PALE), (0.2, 0.11, PATINA), (0.08, 0.065, PATINA), (0.02, 0.05, PATINA), (0.0, 0.015, PATINA))], PATINA, 9)
        else:
            m.limb(end + UP * 0.02, end - UP * 0.16, [0.04, 0.075, 0.05], B, mix(c, ASH, 0.5 if behind > 0.4 else 0.1), seg=6)
    # The knot of it all, at the neck.
    for j in range(3):
        m.rope([(math.cos(a) * (0.25 - 0.03 * j), n.y + 0.02 + math.sin(a) * (0.21 - 0.02 * j), n.z + 0.0 + 0.06 * j + 0.03 * math.sin(a * 2 + j)) for a in [TAU * i / 14 for i in range(15)]], 0.05, {'chest': 0.7, 'neck': 0.3}, ROPE_DARK if j % 2 else ROPE, seg=6)


def spade(m):
    """As tall as it is. The blade is the lip of a bell, ground white hot along both horns."""
    g = m.head('handR') + Vector((-0.12, 0, -0.06))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.4, 0)))
    W = {'weapon': 1}
    at = lambda y, x=0.0, z=0.0: g + Vector((x, -y, z))
    m.limb(at(-1.1), at(1.55), [0.04, 0.044, 0.04, 0.044, 0.05], W, WOOD, seg=7)
    m.rope([at(-0.35 + 0.05 * i, math.cos(i * 1.5) * 0.045, math.sin(i * 1.5) * 0.045) for i in range(30)], 0.02, W, ROPE, seg=4)
    for y in (-0.95, 1.25, 1.45):
        m.limb(at(y - 0.05), at(y + 0.05), [0.052, 0.072, 0.052], W, IRON_PALE, seg=7)
    # Its foot is a small bell that never rings.
    m.loft([Ring(at(-1.08 - h), r, r, W, (1, 0, 0), (0, 0, 1), color=q) for h, r, q in ((0.0, 0.03, PATINA), (0.05, 0.08, PATINA), (0.2, 0.1, PATINA), (0.3, 0.16, IRON_PALE), (0.33, 0.16, IRON_PALE))][::-1], PATINA, 10)
    # The crescent: from horn to horn, open towards the point.
    c, r, n = 2.75, 1.08, 14
    span = 1.32
    def rim(a, k):
        return at(c - math.cos(a) * k, math.sin(a) * k)
    for z0, flip in ((0.045, False), (-0.045, True)):
        rows = []
        for i in range(n + 1):
            a = -span + 2 * span * i / n
            wide = 0.36 * math.cos(a / span * 1.35) + 0.05
            row = [rim(a, r) + Vector((0, 0, z0 * 0.5)), rim(a, r - wide * 0.45) + Vector((0, 0, z0)), rim(a, r - wide * 0.8) + Vector((0, 0, z0 * 0.6)), rim(a, r - wide)]
            paint = (IRON, IRON_PALE, mix(IRON_PALE, PATINA, 0.5), IRON_PALE)
            rows.append([m.vert(p, paint[j], W) for j, p in enumerate(row)])
        for r0, r1 in zip(rows, rows[1:]):
            for j in range(3):
                q = (r0[j], r1[j], r1[j + 1], r0[j + 1])
                m.face(*(reversed(q) if flip else q))
    # The edge that cuts: the inside of the lip, and round both points.
    first = len(m.v)
    pts = []
    for i in range(n + 1):
        a = -span + 2 * span * i / n
        pts.append(rim(a, r - 0.36 * math.cos(a / span * 1.35) - 0.05))
    m.rope([rim(-span - 0.13, r - 0.02)] + pts + [rim(span + 0.13, r - 0.02)], 0.062, W, PALE, seg=5, twist=False)
    m.rope(pts[1:-1], 0.036, W, CORE, seg=4, twist=False)
    glowing(m, first)
    # A socket, and two stays that hold it.
    m.limb(at(1.5), at(1.78), [0.075, 0.1, 0.06], W, IRON, seg=7)
    for x in (1, -1):
        m.limb(at(1.32), at(1.86, x * 0.5), [0.03, 0.024], W, IRON_PALE, seg=5)
