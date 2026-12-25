"""Hush: the founder's daughter, cast in what was left of the ore. A bell of raw rock for a skirt, a miner's shroud with
one split of light in it, a broken ring of crystal behind her head, and the tuning fork the bell was tried against."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

ORE, ORE_DARK, ORE_PALE, PIT = hexa('#40384f'), hexa('#1a1624'), hexa('#6d6288'), hexa('#08070c')
SHROUD, SHROUD_DARK = hexa('#857d9c'), hexa('#3b3549')
VEIN, PALE, CORE, HAFT = hexa('#8a5cff'), hexa('#cbb8ff'), hexa('#f4eeff'), hexa('#574c70')
SIZE, GROWN = 2.1, 1.24
FRONT = -math.pi / 2
C, HEAD = {'chest': 1}, {'head': 1}
UP = Vector((0, 0, 1))
# The skirt's outline from the waist (0) to the floor (1): long and narrow, and then the lip of a bell.
OUTLINE = ((0.0, 0.2), (0.06, 0.255), (0.2, 0.3), (0.4, 0.345), (0.58, 0.4), (0.74, 0.5), (0.86, 0.64), (0.94, 0.79), (1.0, 0.84))
COLUMNS = 7


def shape(size):
    return Proportions(size=size, leg=1.0, torso=1.0, neck=1.05, head=0.95, shoulder=1.0, arm=1.42, forearm=1.5, hip=0.9)


def build(look=False):
    m = Model('hush', shape(SIZE))
    skirt(m)
    trunk(m)
    for s in ('L', 'R'):
        arm(m, s)
    shroud(m)
    ring(m)
    growth(m)
    fork(m)
    m.grow(GROWN, shape(SIZE * GROWN))
    m.save(look, reach=0.8, view=7)


def crystal(m, a, d, long, fat, bones, tip=True, paint=ORE):
    """A column of ore with a hard point, lit at its end where it is still growing."""
    a, d = Vector(a), Vector(d).normalized()
    u = d.cross(UP if abs(d.z) < 0.9 else Vector((0, 1, 0))).normalized()
    v = d.cross(u)
    row = lambda k, r, p: Ring(a + d * long * k, fat * r, fat * r * 0.8, bones, u, v, color=p)
    m.loft([row(0, 0.75, ORE_DARK), row(0.35, 1, paint), row(0.72, 0.8, mix(paint, ORE_PALE, 0.6))], paint, 5)
    m.loft([row(0.72, 0.78, VEIN if tip else ORE_PALE), row(0.86, 0.5, PALE if tip else ORE_PALE), row(1, 0.02, CORE if tip else ORE_PALE)], paint, 5, glow=1 if tip else 0)


class Bell:
    """The skirt's surface, and which hanging bones carry each part of it."""

    def __init__(self, m):
        self.top, self.low = m.head('hips').z + 0.2, 0.03

    def radius(self, k):
        for (a, r), (b, s) in zip(OUTLINE, OUTLINE[1:]):
            if k <= b:
                return r + (s - r) * (k - a) / (b - a)
        return OUTLINE[-1][1]

    def on(self, a, k, out=0.0):
        r = self.radius(k) * (1 + 0.05 * noise(a * 3.4, int(k * 9))) + out
        return Vector((math.cos(a) * r, math.sin(a) * r * 0.92, self.top + (self.low - self.top) * k))

    def carry(self, a, k):
        if k < 0.2:
            return {'hips': 1}
        row, out = min(2, int((k - 0.2) / 0.8 * 3)), {}
        for i in range(COLUMNS):
            w = max(0, 1.3 - abs((a - FRONT - TAU * i / COLUMNS + math.pi) % TAU - math.pi)) ** 2
            if w:
                out[f'cloth_bell{i}_{row}'] = w
        total = sum(out.values())
        return {b: w / total for b, w in out.items()}


def skirt(m):
    b = Bell(m)
    z = lambda k: b.top + (b.low - b.top) * k
    for i in range(COLUMNS):
        a = FRONT + TAU * i / COLUMNS
        m.cloth_bones(f'bell{i}', 'hips', [(math.cos(a) * b.radius(k), math.sin(a) * b.radius(k) * 0.92, z(k)) for k in (0.2, 0.46, 0.73, 1.0)])
    ks = (0, 0.06, 0.13, 0.2, 0.3, 0.4, 0.5, 0.58, 0.66, 0.74, 0.8, 0.86, 0.9, 0.94, 1.0)
    seg = 30

    def paint(a, k):
        c = mix(ORE, ORE_DARK, min(1, max(0, 0.45 + 0.6 * noise(a * 4 + k * 5, 7))))
        return mix(c, ORE_PALE, 0.75 if 0.88 < k < 0.96 else 0.35 * max(0, noise(a * 9, int(k * 13))))

    def sheet(w, color, order):
        rows = []
        for k in order:
            line = []
            for i in range(seg):
                a = TAU * i / seg + 0.5 * TAU / seg * (order.index(k) % 2)
                p = b.on(a, k)
                hem = 0.17 * abs(noise(a * 7, 5)) if k == 1.0 else 0
                line.append(m.vert((p.x * w, p.y * w, p.z + hem), color(a, k), b.carry(a, k)))
            rows.append(line)
        for r0, r1 in zip(rows, rows[1:]):
            for i in range(seg):
                m.face(r0[i], r1[i], r1[(i + 1) % seg], r0[(i + 1) % seg])
    sheet(1, paint, ks)
    # Nothing under it but the dark: a second skin, turned inwards.
    sheet(0.9, lambda a, k: PIT, tuple(reversed(ks)))
    # Seams that never cooled. They fork like rivers on the way down.
    for i in range(9):
        a, k, pts = TAU * i / 9 + 0.25, 0.16 + 0.2 * abs(noise(i * 1.7, 3)), []
        while k < 0.9:
            pts.append((a, k))
            a += 0.2 * noise(i * 5 + k * 21, 9)
            k += 0.085
        strand(m, b, pts, 0.016)
        if i % 2 and len(pts) > 4:
            a, k = pts[3]
            strand(m, b, [(a, k), (a + 0.13, k + 0.07), (a + 0.17, k + 0.15), (a + 0.3, k + 0.2)], 0.011)
    # Her name, round the lip, in the letters he used on the bell.
    for i in range(34):
        a = TAU * i / 34
        u, n = Vector((-math.sin(a), math.cos(a), 0)), Vector((math.cos(a), math.sin(a), 0.35)).normalized()
        for x, tall, wide in (((-1, 0.1, 0), (1, 0.1, 0), (0, 0, 1)), ((-1, 0.1, 0), (0.4, 0, 1)), ((0, 0.1, 0),), ((0, 0.1, 0), (0.6, 0.06, 0)))[(i * 7) % 4]:
            m.box(b.on(a, 0.915, 0.014) + u * x * 0.03, (0.07 if wide else 0.018, 0.02, tall or 0.018), b.carry(a, 0.915), VEIN, axes=(u, n, u.cross(n)), glow=1)
    # Ore that has broken out through the lip.
    for i in range(15):
        a = TAU * i / 15 + 0.2 * noise(i * 2.3, 2)
        k = 0.83 + 0.1 * abs(noise(i * 3.1, 8))
        out = Vector((math.cos(a), math.sin(a), 0.2 + 0.75 * abs(noise(i * 1.3, 4))))
        crystal(m, b.on(a, k, -0.05), out, 0.17 + 0.3 * abs(noise(i * 2.7, 6)), 0.055 + 0.03 * abs(noise(i, 5)), b.carry(a, k), tip=i % 3 == 0)


def strand(m, b, pts, r):
    first = len(m.v)
    m.rope([b.on(a, k, 0.006) for a, k in pts], r, [b.carry(a, k) for a, k in pts], VEIN, seg=4, twist=False)
    for i in range(first, len(m.v)):
        m.glow[i] = 1


def trunk(m):
    """Starved to the ribs, and the ribs are rock; what is lit is the hollow between them."""
    z = lambda bone: m.head(bone).z
    c0, c1 = z('chest'), z('neck')
    rows = [(z('hips') + 0.1, 0.2, 0.17, {'hips': 1}), (z('spine1') + 0.04, 0.155, 0.135, {'hips': 0.4, 'spine1': 0.6}), (z('spine2') + 0.02, 0.17, 0.14, {'spine1': 0.4, 'spine2': 0.6}),
            (c0 - 0.02, 0.225, 0.165, {'spine2': 0.4, 'chest': 0.6}), (c0 + 0.17, 0.26, 0.175, C), (c1 - 0.06, 0.2, 0.15, C), (c1 + 0.04, 0.09, 0.09, {'chest': 0.4, 'neck': 0.6}), (c1 + 0.2, 0.08, 0.085, {'neck': 1})]
    m.loft([Ring((0, 0.02, h), rx, ry, b, color=lambda a, i=i: mix(ORE_DARK, ORE, 0.5 + 0.5 * noise(a * 3 + i, 2))) for i, (h, rx, ry, b) in enumerate(rows)], ORE, 12)
    lit = len(m.v)
    m.limb((0, -0.125, z('spine2') - 0.02), (0, -0.15, c0 + 0.17), [0.01, 0.045, 0.06, 0.045, 0.01], {'spine2': 0.4, 'chest': 0.6}, VEIN, seg=6, glow=1)
    assert lit < len(m.v)
    for i in range(6):
        k = i / 5
        h, w, d = z('spine2') + 0.0 + (c0 + 0.17 - z('spine2')) * k, 0.18 + 0.08 * k, 0.16 + 0.025 * k
        for x in (1, -1):
            m.rope([(x * math.sin(a) * w, 0.015 - math.cos(a) * d, h - 0.08 * math.cos(a)) for a in [0.22 + 1.2 * j / 4 for j in range(5)]], 0.02, {'spine2': 1 - k, 'chest': k}, ORE_PALE, seg=4, twist=False)
    # The waist is bound with a miner's rope: it is what they let her down on.
    for j in range(3):
        m.rope([(math.cos(a) * (0.215 + 0.01 * j), math.sin(a) * 0.195, z('hips') + 0.16 + j * 0.045 + 0.03 * math.sin(a + 2 * j)) for a in [TAU * i / 14 for i in range(15)]], 0.026, {'hips': 0.8, 'spine1': 0.2}, SHROUD, seg=5)
    for i, (x, long) in enumerate(((0.1, 0.75), (0.17, 0.5))):
        pts = [(x, -0.23 - 0.09 * j, z('hips') + 0.14 - long * j / 3) for j in range(4)]
        m.cloth_bones(f'rope{i}', 'hips', pts)
        m.rope(pts, 0.022, [{'hips': 1}] + [{f'cloth_rope{i}_{j}': 1} for j in range(3)], SHROUD, seg=5)


def arm(m, s):
    """Long, thin, jointed like something grown and not born, and torn linen on the upper half."""
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    x = 1 if s == 'L' else -1
    A, F, H = {f'arm{s}': 1}, {f'forearm{s}': 1}, {f'hand{s}': 1}
    m.limb(sh + Vector((-0.14 * x, 0, -0.02)), el, [0.1, 0.105, 0.075, 0.062, 0.05], lambda k: {'chest': max(0, 0.7 - k * 3), f'arm{s}': 1 - max(0, 0.7 - k * 3)}, ORE, seg=7)
    m.limb(el - Vector((0.07 * x, 0, 0)), el + Vector((0.08 * x, 0, 0)), [0.03, 0.085, 0.03], {f'arm{s}': 0.5, f'forearm{s}': 0.5}, ORE_PALE, seg=6)
    m.limb(el, wr, [0.05, 0.075, 0.062, 0.045, 0.04], F, ORE, seg=7)
    crystal(m, el + Vector((0, 0.03, 0)), Vector((-0.55 * x, 0.8, 0.25)), 0.34, 0.05, F)
    lit = len(m.v)
    m.rope([el.lerp(wr, k) + Vector((0, -0.05 - 0.02 * math.sin(k * 3), 0.03 * noise(k * 7, 3))) for k in (0.1, 0.3, 0.5, 0.7, 0.92)], 0.012, F, VEIN, seg=4, twist=False)
    for i in range(lit, len(m.v)):
        m.glow[i] = 1
    # The sleeve: a tube of old linen ending in strips.
    m.limb(sh + Vector((-0.1 * x, 0, 0)), sh.lerp(el, 0.66), [0.14, 0.15, 0.13, 0.15], A, SHROUD, seg=9, caps=(False, False))
    for i in range(5):
        a = TAU * i / 5 + 0.4
        p = sh.lerp(el, 0.63) + Vector((0, math.cos(a) * 0.135, math.sin(a) * 0.135))
        m.limb(p, p + Vector((0.05 * x, 0, -0.16 - 0.16 * abs(noise(i * 1.9, 5 + x)))), [0.05, 0.04, 0.004], A, SHROUD_DARK if i % 2 else SHROUD, seg=4, flat=0.35)
    m.box(wr + Vector((x * 0.08, 0, 0)), (0.17, 0.15, 0.075), H, ORE_PALE, taper=0.8)
    for i in range(4):
        y = -0.06 + i * 0.042
        a, b, c = wr + Vector((x * 0.15, y, 0)), wr + Vector((x * 0.28, y * 1.1, -0.03)), wr + Vector((x * 0.29, y * 1.1, -0.15))
        m.limb(a, b, [0.022, 0.019, 0.023], H, ORE_PALE, seg=5)
        m.limb(b, c, [0.023, 0.018, 0.004], H, ORE_PALE, seg=5)
    m.limb(wr + Vector((x * 0.05, -0.07, -0.01)), wr + Vector((x * 0.17, -0.12, -0.08)), [0.026, 0.02, 0.006], H, ORE_PALE, seg=5)


def shroud(m):
    """The cloth they lay over the dead of the mine. It falls to a point, and light comes through where a face would be."""
    h, c1 = m.head('head'), m.head('neck').z
    y = h.y
    fold = lambda deep: (lambda a: 1 + deep * math.sin(a * 9 + 1))
    paint = lambda k: (lambda a: mix(SHROUD, SHROUD_DARK, min(1, max(0, k + 0.5 * math.sin(a * 9 + 1) * 0.7))))
    near = {'head': 0.4, 'neck': 0.2, 'chest': 0.4}
    rows = [(0.46, 0.012, 0.012, 0.08, HEAD, 0, 0.1), (0.38, 0.07, 0.085, 0.06, HEAD, 0, 0.1), (0.27, 0.145, 0.175, 0.03, HEAD, 0.02, 0.15), (0.13, 0.172, 0.21, 0.0, HEAD, 0.03, 0.2), (0.0, 0.165, 0.205, -0.01, HEAD, 0.05, 0.3),
            (-0.12, 0.17, 0.2, 0.0, near, 0.06, 0.35), (-0.24, 0.245, 0.225, 0.02, C, 0.06, 0.4), (-0.36, 0.33, 0.25, 0.03, C, 0.07, 0.5), (-0.5, 0.36, 0.27, 0.03, C, 0.09, 0.7)]
    m.loft([Ring((0, y + dy, h.z + d), rx, ry, b, shape=fold(f), lift=(lambda a: 0.12 * noise(a * 4, 6) + (0.16 if math.sin(a) < 0 else 0)) if d < -0.45 else None, color=paint(k)) for d, rx, ry, dy, b, f, k in reversed(rows)], SHROUD, 27, caps=(False, True))
    # The split: brow to breast, with the cloth's two edges curled back from it.
    front = [(0.3, 0.15), (0.2, 0.197), (0.08, 0.216), (-0.04, 0.214), (-0.14, 0.205), (-0.2, 0.208)]
    for k, w in enumerate((1.0, 0.45)):
        m.loft([Ring((0, y - d - 0.004 - 0.012 * k, h.z + z), r * w, 0.02, HEAD, (1, 0, 0), (0, 1, 0)) for (z, d), r in zip(front, (0.004, 0.034, 0.05, 0.042, 0.022, 0.003))][::-1], CORE if k else PALE, 6, glow=1)
    for x in (1, -1):
        m.rope([(x * (r + 0.018), y - d - 0.012, h.z + z) for (z, d), r in zip(front, (0.0, 0.036, 0.052, 0.044, 0.024, 0.0))], 0.02, HEAD, SHROUD, seg=5, twist=False)
    # The rest of it trails behind her, nearly to the floor, in three torn lengths.
    for i, x in enumerate((-0.2, 0.0, 0.2)):
        long = (1.75, 2.25, 1.5)[i]
        top = c1 - 0.03
        pts = [Vector((x * (1 + 0.5 * k), 0.26 + 0.5 * k * k + 0.1 * k, top - long * k)) for k in (0, 0.34, 0.67, 1)]
        m.cloth_bones(f'veil{i}', 'chest', pts)
        rows = []
        for j in range(8):
            k = j / 7
            q = min(2, int(k * 3))
            p = pts[q].lerp(pts[q + 1], k * 3 - q)
            w = 0.15 * (1 - 0.35 * k) * (1 if j < 7 else 0.25)
            tear = 0.05 * noise(j * 1.7, 3 + i)
            bones = C if j == 0 else {f'cloth_veil{i}_{q}': 1}
            c = mix(SHROUD, SHROUD_DARK, 0.25 + 0.75 * k)
            rows.append([m.vert(p + Vector((e * w + tear, 0.035 * (1 - abs(e)), 0)), mix(c, SHROUD, 0.4 * abs(e)), bones) for e in (-1, -0.35, 0.35, 1)])
        for r0, r1 in zip(rows, rows[1:]):
            for j in range(3):
                m.face(r0[j], r0[j + 1], r1[j + 1], r1[j])


def ring(m):
    """What is left of a lip of a bell, set behind her head and gone to crystal."""
    c = m.head('head') + Vector((0, 0.24, 0.12))
    at = lambda a, r: c + Vector((math.sin(a) * r, 0, math.cos(a) * r))
    B = {'head': 0.5, 'chest': 0.5}
    arc = [-2.25 + 4.1 * i / 18 for i in range(19)]
    m.rope([at(a, 0.42) for a in arc], 0.034, B, ORE_PALE, seg=6)
    lit = len(m.v)
    m.rope([at(a, 0.42) + Vector((0, -0.035, 0)) for a in arc[1:-1]], 0.012, B, VEIN, seg=4, twist=False)
    for i in range(lit, len(m.v)):
        m.glow[i] = 1
    for i in range(13):
        a = -2.15 + 3.9 * i / 12
        long = 0.2 + 0.34 * abs(math.cos(a * 0.62)) * (0.55 + 0.45 * abs(noise(i * 2.9, 1))) + (0.2 if i in (4, 7) else 0)
        crystal(m, at(a, 0.4), at(a + 0.1 * noise(i * 1.1, 8), 1) - c + Vector((0, 0.18, 0)), long, 0.05, B, tip=i % 2 == 0)
    for x in (1, -1):
        m.limb(at(x * 1.75, 0.42), Vector((x * 0.16, 0.12, m.head('neck').z)), [0.02, 0.026, 0.02], B, ORE, seg=5)


def growth(m):
    """The left shoulder has gone to ore altogether; the right has only begun."""
    for s, x, n in (('L', 1, 8), ('R', -1, 3)):
        p = m.head(f'arm{s}') + Vector((-0.06 * x, 0.02, 0.05))
        B = {'chest': 0.5, f'shoulder{s}': 0.5}
        for i in range(n):
            a = 0.5 + i * 2.4
            d = Vector((x * (0.35 + 0.5 * abs(noise(i * 1.6, 2))), 0.55 * math.cos(a) + 0.15, 0.85 + 0.3 * math.sin(a)))
            crystal(m, p + Vector((x * 0.05 * math.sin(a * 2), 0.09 * math.cos(a), 0)), d, (0.22 + 0.42 * abs(noise(i * 2.2, 7))) * (1 if x > 0 else 0.7), 0.075 if i < 3 else 0.05, B, tip=i % 2 == 0)


def fork(m):
    """Two tines as long as a man, white the whole way round. It is always the brightest thing in the room."""
    g = m.head('handR') + Vector((-0.12, 0, -0.06))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.4, 0)))
    W = {'weapon': 1}
    at = lambda y, x=0.0, z=0.0: g + Vector((x, -y, z))
    m.limb(at(-1.05), at(1.0), [0.034, 0.038, 0.036, 0.038, 0.045], W, HAFT, seg=7)
    for y in (-0.95, -0.5, 0.3, 0.62, 0.92):
        m.limb(at(y - 0.05), at(y + 0.05), [0.045, 0.062, 0.045], W, ORE_PALE, seg=6)
    m.limb(at(-1.04), at(-1.34), [0.03, 0.075, 0.05, 0.004], W, PALE, seg=5, glow=1)
    # The yoke, bent in one piece, then the tines: square bars, with a dark collar here and there to give them edges.
    w = 0.25
    yoke = [at(1.42, w), at(1.24, w * 0.98), at(1.1, w * 0.7), at(1.03, 0), at(1.1, -w * 0.7), at(1.24, -w * 0.98), at(1.42, -w)]
    lit = len(m.v)
    m.rope(yoke, 0.075, W, PALE, seg=6, twist=False)
    for i in range(lit, len(m.v)):
        m.glow[i] = 1
    for x in (w, -w):
        m.box(at(1.96, x), (0.13, 1.16, 0.15), W, CORE, glow=1)
        m.box(at(2.58, x), (0.13, 0.15, 0.1), W, PALE, axes=((1, 0, 0), (0, 0, 1), (0, -1, 0)), taper=0.55, glow=1)
        for y in (1.44, 1.72, 2.36):
            m.box(at(y, x), (0.155, 0.045, 0.175), W, HAFT)
    m.limb(at(0.94), at(1.08), [0.06, 0.095, 0.07], W, ORE_PALE, seg=7)
    crystal(m, at(1.06), Vector((0, -1, 0)), 0.34, 0.05, W)
