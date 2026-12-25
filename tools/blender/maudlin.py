"""Maudlin: the great bell itself, worn by the founder who cast it. Two arms come through its torn sides, fire stands in
its crown, and its cracked front is two leaves that a deflect throws open: he is inside."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

BRONZE, BRONZE_DARK, BRIGHT, SOOT = hexa('#b08a4a'), hexa('#4a3522'), hexa('#e6c987'), hexa('#0f0d10')
IRON, IRON_PALE, CHAR, CHAR_PALE = hexa('#3a3a42'), hexa('#7c7f8a'), hexa('#241c1c'), hexa('#574642')
GOLD, CORE, ASH = hexa('#ffb340'), hexa('#fff0c0'), hexa('#8d857c')
SIZE, GROWN = 2.25, 1.3
FRONT = -math.pi / 2
# How far to each side the torn front reaches, and the bell's own outline from the crown (0) to the lip (1).
GAP = 0.8
OUTLINE = ((0.0, 0.34), (0.03, 0.47), (0.09, 0.57), (0.2, 0.63), (0.42, 0.68), (0.62, 0.755), (0.78, 0.86), (0.9, 1.0), (0.96, 1.09), (1.0, 1.1))
C = {'chest': 1}


def shape(size):
    return Proportions(size=size, leg=0.74, torso=1.12, neck=0.8, head=0.8, shoulder=2.1, arm=1.28, forearm=1.3, hip=1.5, foot=1.15)


def build(look=False):
    m = Model('maudlin', shape(SIZE))
    b = Bell(m)
    for s in ('L', 'R'):
        leg(m, s)
        arm(m, s)
    b.shell()
    b.leaf('L')
    b.leaf('R')
    b.crown()
    b.chains()
    founder(m)
    sledge(m)
    m.grow(GROWN, shape(SIZE * GROWN))
    m.save(look, reach=1.0, view=8.2)


def ahead(a):
    """The angle from the front, + towards his left."""
    return (a - FRONT + math.pi) % TAU - math.pi


class Bell:
    def __init__(self, m):
        self.m = m
        self.top, self.low = m.head('neck').z + 0.34, m.head('shinL').z * 0.92
        self.y = 0.02

    def radius(self, k):
        for (a, r), (b, s) in zip(OUTLINE, OUTLINE[1:]):
            if k <= b:
                return r + (s - r) * (k - a) / (b - a)
        return OUTLINE[-1][1]

    def on(self, a, k, out=0.0):
        r = self.radius(k) + out
        return Vector((math.cos(a) * r, self.y + math.sin(a) * r, self.top + (self.low - self.top) * k))

    def paint(self, a, k, seed=0):
        """Old bronze: bright where hands and blows have rubbed it, sooty upwards and in runs."""
        run = noise(a * 7, 3 + seed) * 0.5 + 0.5
        c = mix(BRONZE, BRONZE_DARK, min(1, 0.15 + 0.75 * run * (1 - k * 0.6)))
        return mix(c, BRIGHT, 0.35 if 0.88 < k < 0.97 else 0)

    def shell(self):
        """All of it but the front, with a thickness the light can catch."""
        m, a0, a1 = self.m, FRONT + GAP, FRONT + TAU - GAP
        ks = (0.03, 0.09, 0.2, 0.31, 0.42, 0.52, 0.62, 0.7, 0.78, 0.84, 0.9, 0.96, 1.0)
        ring = lambda k, w, paint: Ring((0, self.y, self.top + (self.low - self.top) * k), self.radius(k) * w, self.radius(k) * w, C, color=paint)
        m.loft([ring(k, 1, lambda a, k=k: self.paint(a, k)) for k in ks], BRONZE, 36, caps=(False, False), open_from=(a0, a1))
        m.loft([ring(k, 0.9, lambda a, k=k: mix(SOOT, GOLD, 0.1 * k)) for k in reversed(ks)], SOOT, 36, caps=(False, False), open_from=(a0, a1))
        m.loft([ring(1.0, w, None) for w in (1, 0.9)], BRIGHT, 36, caps=(False, False), open_from=(a0, a1))
        for a in (a0, a1):
            for k, q in zip(ks, ks[1:]):
                ids = [m.vert(p, mix(BRONZE, BRIGHT, 0.5), C) for p in (self.on(a, k), self.on(a, q), self.on(a, q, -0.1 * self.radius(q)), self.on(a, k, -0.1 * self.radius(k)))]
                m.face(*ids)
        self.bands(a0, a1, C)
        self.letters(a0 + 0.12, a1 - 0.12, C)
        # What the arms tore on their way out: petals of bronze bent outwards.
        for x, side in ((1, 'L'), (-1, 'R')):
            c = m.head(f'arm{side}')
            n = Vector((x, 0, 0))
            k = (c.z - self.top) / (self.low - self.top)
            mid = Vector((x * self.radius(k) * 0.97, c.y, c.z))
            m.loft([Ring(mid + n * d, r, r * 1.05, C, (0, 1, 0), (0, 0, 1), color=p) for d, r, p in ((0.0, 0.3, SOOT), (0.035, 0.28, SOOT), (0.035, 0.05, SOOT))], SOOT, 14, caps=(False, False))
            for i in range(9):
                a = TAU * i / 9 + 0.2
                d, t = Vector((0, math.cos(a), math.sin(a))), Vector((0, -math.sin(a), math.cos(a)))
                long = 0.2 + 0.1 * noise(i * 1.3, 5 + x)
                base, tip = mid + d * 0.33, mid + d * (0.36 + long * 0.55) + n * long
                q = [m.vert(p, c_, C) for p, c_ in ((base - t * 0.12 - n * 0.03, BRONZE_DARK), (base + t * 0.12 - n * 0.03, BRONZE_DARK), (tip + t * 0.03, BRIGHT), (tip - t * 0.03, BRIGHT))]
                m.face(*q)
                m.face(*reversed([m.vert(m.v[v] + d * 0.03, BRONZE, C) for v in q]))

    def bands(self, a0, a1, bones):
        for k, fat in ((0.115, 0.02), (0.235, 0.02), (0.72, 0.028), (0.76, 0.018), (0.93, 0.034)):
            n = max(4, int((a1 - a0) * 6))
            self.m.rope([self.on(a0 + (a1 - a0) * i / n, k, 0.012) for i in range(n + 1)], fat, bones, BRIGHT if k > 0.9 else BRONZE, seg=5, twist=False)

    def letters(self, a0, a1, bones):
        """The name he poured into it, over and over, still hot in the grooves."""
        k, a, i = 0.175, a0, 0
        while a < a1:
            u = Vector((-math.sin(a), math.cos(a), 0))
            n = Vector((math.cos(a), math.sin(a), 0))
            z = Vector((0, 0, 1))
            strokes = (((-1, 0, 0), (1, 0, 0), (0, 0.55, 1)), ((-1, 0, 0), (0, 0.8, 1)), ((-1, 0, 0), (1, 0, 0)), ((0, 0, 0), (0.3, 0.8, 1), (0.3, -0.8, 1)))[(i * 7) % 4]
            for x, h, flat in strokes:
                self.m.box(self.on(a, k, 0.006) + u * (x * 0.034) + z * (h * 0.05), (0.075 if flat else 0.02, 0.02, 0.02 if flat else 0.115), bones, GOLD, axes=(u, n, z), glow=1)
            a += 0.17
            i += 1

    def leaf(self, side):
        """Half of the torn front. It turns on the edge where the bell is still whole."""
        m, x = self.m, 1 if side == 'L' else -1
        hinge = FRONT + x * GAP
        low, high = self.on(hinge, 0.97), self.on(hinge, 0.1)
        name = f'leaf_{side}'
        m.extra[name] = ('chest', low, high)
        B = {name: 1}
        ks = (0.075, 0.12, 0.2, 0.28, 0.36, 0.44, 0.52, 0.6, 0.68, 0.76, 0.84, 0.92, 0.96, 1.0)
        # The crack runs like lightning, the same line for both leaves.
        crack = lambda k: 0.17 * noise(k * 9, 21) + 0.07 * noise(k * 23, 4)
        gap = lambda k: 0.035 + 0.05 * k + 0.05 * max(0, noise(k * 7, 8))
        cols, front, back = 7, [], []
        for k in ks:
            edge = FRONT + crack(k) + x * gap(k)
            line = [hinge + (edge - hinge) * j / cols for j in range(cols + 1)]
            front.append([m.vert(self.on(a, k), mix(self.paint(a, k, 7), BRIGHT, 0.45 if j == cols else 0), B) for j, a in enumerate(line)])
            back.append([m.vert(self.on(a, k, -0.085 * self.radius(k)), GOLD if j == cols else SOOT, B, 1 if j == cols else 0) for j, a in enumerate(line)])
        flip = x > 0
        def quad(*q):
            m.face(*(reversed(q) if flip else q))
        for i in range(len(ks) - 1):
            for j in range(cols):
                quad(front[i][j], front[i][j + 1], front[i + 1][j + 1], front[i + 1][j])
                quad(back[i][j + 1], back[i][j], back[i + 1][j], back[i + 1][j + 1])
            for j in (0, cols):
                quad(*((front[i][j], back[i][j], back[i + 1][j], front[i + 1][j])[::1 if j else -1]))
        for i in (0, len(ks) - 1):
            for j in range(cols):
                quad(*((front[i][j], front[i][j + 1], back[i][j + 1], back[i][j])[::-1 if i == 0 else 1]))
        near = FRONT + x * 0.26
        self.bands(min(hinge, near), max(hinge, near), B)
        self.letters(min(hinge, near) + 0.08, max(hinge, near), B)
        # Iron stitches he put across the crack himself; they did not hold.
        for k in (0.33, 0.5, 0.66, 0.83):
            a = FRONT + crack(k) + x * (gap(k) + 0.14)
            n = Vector((math.cos(a), math.sin(a), 0))
            u = Vector((-math.sin(a), math.cos(a), 0))
            m.box(self.on(a, k, 0.02), (0.24, 0.05, 0.075), B, IRON, axes=(u, n, (0, 0, 1)))
            for d in (-0.07, 0.07):
                m.box(self.on(a, k, 0.05) + u * d, (0.04, 0.04, 0.04), B, IRON_PALE, axes=(u, n, (0, 0, 1)))

    def crown(self):
        """The loops it hung by, broken open like a chimney, with the fire of the first casting still in it."""
        m = self.m
        c = Vector((0, self.y, self.top))
        m.loft([Ring(c + Vector((0, 0, h)), r, r, C, lift=(lambda a: 0.07 * noise(a * 3, 2)) if h > 0.15 else None, color=p) for h, r, p in
                ((-0.03, 0.47, BRONZE), (0.03, 0.34, BRONZE_DARK), (0.09, 0.27, BRONZE), (0.24, 0.25, BRONZE), (0.24, 0.2, GOLD), (0.05, 0.17, GOLD))], BRONZE, 16, caps=(False, False))
        m.loft([Ring(c + Vector((0, 0, h)), r, r, C, color=p) for h, r, p in ((0.06, 0.18, GOLD), (0.1, 0.17, CORE), (0.12, 0.02, CORE))], CORE, 12, glow=1)
        for i in range(6):
            a = TAU * (i + 0.5) / 6
            d = Vector((math.cos(a), math.sin(a), 0))
            broken = i in (1, 4)
            loop = [c + d * r + Vector((0, 0, h)) for r, h in ((0.36, 0.0), (0.45, 0.16), (0.42, 0.32), (0.3, 0.41), (0.19, 0.35))][:3 if broken else 5]
            m.rope(loop, 0.06, C, BRIGHT if broken else BRONZE, seg=6, twist=False)
        # Flames as flat, hard shapes; they lean like hair.
        for i in range(7):
            a = TAU * i / 7
            p = c + Vector((math.cos(a) * 0.09, math.sin(a) * 0.09, 0.08))
            tall = 0.34 + 0.22 * abs(noise(i * 1.9, 6))
            m.limb(p, p + Vector((math.cos(a) * 0.09, 0.13 + math.sin(a) * 0.05, tall)), [0.05, 0.075, 0.045, 0.002], C, GOLD if i % 3 else CORE, seg=5, glow=1)

    def chains(self):
        """What it hung from, dragged along; each ends in a lump of its own spilt metal."""
        m = self.m
        for i, (a, long) in enumerate(((FRONT + 1.15, 0.62), (FRONT - 1.25, 0.5), (0.5, 0.75), (math.pi / 2, 0.55), (math.pi - 0.45, 0.8))):
            top = self.on(a, 0.99, -0.06)
            d = Vector((math.cos(a), math.sin(a), 0))
            pts = [top + d * (0.05 * j) - Vector((0, 0, long * j / 3)) for j in range(4)]
            m.cloth_bones(f'chain{i}', 'chest', pts)
            for j in range(3):
                for q in range(2):
                    p = pts[j].lerp(pts[j + 1], (q + 0.5) / 2)
                    w = Vector((0.045, 0, 0)) if (q + j) % 2 else Vector((0, 0.045, 0))
                    h = Vector((0, 0, long / 12))
                    m.rope([p + w + h, p + w - h, p - w - h, p - w + h, p + w + h], 0.02, {f'cloth_chain{i}_{j}': 1}, IRON_PALE, seg=4, twist=False)
            m.limb(pts[-1] + Vector((0, 0, 0.04)), pts[-1] - Vector((0, 0, 0.16)), [0.04, 0.09, 0.075, 0.03], {f'cloth_chain{i}_2': 1}, BRONZE_DARK, seg=6)


def leg(m, s):
    """Short, black, thick as anvils, shod in moulds."""
    hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
    m.limb(hip + Vector((0, 0, 0.1)), knee, [0.27, 0.27, 0.22, 0.17], {f'thigh{s}': 1}, CHAR, seg=9)
    m.limb(knee, ankle, [0.17, 0.2, 0.16, 0.15], lambda k: {f'thigh{s}': max(0, 0.5 - k * 3), f'shin{s}': 1 - max(0, 0.5 - k * 3)}, CHAR, seg=9)
    m.limb(knee.lerp(ankle, 0.15) + Vector((0, -0.02, 0)), ankle, [0.2, 0.235, 0.2, 0.225], {f'shin{s}': 1}, IRON, seg=8)
    for k in (0.3, 0.75):
        p = knee.lerp(ankle, k)
        m.limb(p + Vector((0, 0, 0.03)), p - Vector((0, 0, 0.03)), [0.245, 0.245], {f'shin{s}': 1}, BRONZE, seg=8)
    heel, tip = ankle + Vector((0, 0.17, 0)), toe + Vector((0, -0.34, 0))
    m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h), w, h, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1))
            for k, w, h in ((0, 0.14, 0.13), (0.3, 0.19, 0.2), (0.65, 0.21, 0.15), (0.97, 0.2, 0.11), (1, 0.15, 0.07))], IRON, 8)


def arm(m, s):
    """Burnt to cord and muscle, the forearms cased in metal that ran over them and set."""
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    x = 1 if s == 'L' else -1
    m.limb(sh + Vector((-0.3 * x, 0, 0)), el, [0.2, 0.26, 0.28, 0.22, 0.17], lambda k: {'chest': max(0, 0.8 - k * 3), f'arm{s}': 1 - max(0, 0.8 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, CHAR, seg=10)
    # Cracks that still glow, along the grain of the muscle.
    for i in range(5):
        a = i * 1.25 + (0.4 if x > 0 else 0)
        pts = [sh.lerp(el, k) + Vector((0, math.cos(a + k) * r, math.sin(a + k) * r)) for k, r in ((0.12, 0.262), (0.3, 0.278), (0.5, 0.262), (0.66, 0.225))]
        m.rope(pts, 0.014, {f'arm{s}': 1}, GOLD, seg=4, twist=False)
        for q in range(1, 5):
            for v in range(4):
                m.glow[-(q * 4) + v] = 1
    m.limb(el, wr, [0.17, 0.22, 0.2, 0.15, 0.12], lambda k: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, CHAR, seg=9)
    m.loft([Ring(el.lerp(wr, k), r, r, {f'forearm{s}': 1}, (0, 1, 0), (0, 0, 1), shape=lambda a, k=k: 1 + 0.07 * noise(a * 2 + k * 6, 3 + x), color=p) for k, r, p in
            ((0.2, 0.225, BRONZE_DARK), (0.24, 0.27, BRONZE), (0.5, 0.265, BRONZE), (0.8, 0.215, BRONZE), (0.84, 0.235, BRIGHT), (0.93, 0.23, BRIGHT), (0.94, 0.14, BRONZE_DARK))], BRONZE, 12, caps=(False, False))
    for i in range(5):
        k, a = 0.3 + 0.11 * i, 4.2 + 0.5 * noise(i, 9)
        p = el.lerp(wr, k) + Vector((0, math.cos(a) * 0.24, math.sin(a) * 0.24))
        m.limb(p, p - Vector((0, 0, 0.1 + 0.16 * abs(noise(i * 2.1, 4)))), [0.05, 0.03, 0.035, 0.006], {f'forearm{s}': 1}, BRONZE, seg=5)
    H = {f'hand{s}': 1}
    m.box(wr + Vector((x * 0.13, 0, 0)), (0.27, 0.28, 0.18), H, CHAR_PALE, taper=0.85)
    for i in range(4):
        y = -0.105 + i * 0.07
        m.box(wr + Vector((x * 0.28, y, -0.03)), (0.15, 0.062, 0.12), H, CHAR)
        m.box(wr + Vector((x * 0.28, y, -0.13)), (0.09, 0.06, 0.14), H, CHAR_PALE)
    m.box(wr + Vector((x * 0.13, -0.18, -0.06)), (0.19, 0.08, 0.1), H, CHAR)


def founder(m):
    """A small burnt man hung in his own bell like its clapper. All that is soft in Maudlin is here."""
    z = lambda b: m.head(b).z
    c0, c1 = z('chest'), z('neck')
    y = 0.02
    rows = [(z('hips') + 0.02, 0.2, 0.17), (z('spine1') + 0.05, 0.17, 0.14), (z('spine2') + 0.04, 0.2, 0.15), (c0 + 0.02, 0.27, 0.18), (c0 + 0.2, 0.28, 0.18), (c1 - 0.06, 0.13, 0.12)]
    m.loft([Ring((0, y, h), rx, ry, C, color=lambda a, i=i: GOLD if abs(ahead(a)) < 0.75 and 0 < i < 5 else CHAR) for i, (h, rx, ry) in enumerate(rows)], CHAR, 18)
    # The front of him is open and lit from within; the ribs are black bars across it.
    for i in range(5):
        k = i / 4
        h, w, d = z('spine2') + 0.02 + (c0 + 0.2 - z('spine2')) * k, 0.225 + 0.075 * k, 0.17 + 0.03 * k
        for x in (1, -1):
            m.rope([(x * math.sin(a) * w, y - math.cos(a) * d, h - 0.07 * math.cos(a)) for a in [0.1 + 1.2 * j / 5 for j in range(6)]], 0.022, C, ASH, seg=4, twist=False)
    m.loft([Ring((0, y - 0.1 + dy, h), rx, ry, C, color=p) for h, rx, ry, dy, p in ((z('spine1') + 0.12, 0.05, 0.04, 0, GOLD), (z('spine2') + 0.1, 0.13, 0.075, -0.01, GOLD), (c0 + 0.03, 0.17, 0.085, -0.015, CORE), (c0 + 0.17, 0.14, 0.07, -0.01, GOLD), (c0 + 0.24, 0.03, 0.03, 0, GOLD))], GOLD, 10, glow=1)
    # His head hangs forward: a burnt face, asleep or crying.
    h = Vector((0, y - 0.13, c1 + 0.02))
    m.loft([Ring(h + Vector((0, dy, d)), rx, ry, C) for d, rx, ry, dy in ((-0.17, 0.05, 0.05, -0.05), (-0.1, 0.085, 0.09, -0.03), (0.0, 0.115, 0.13, 0), (0.09, 0.11, 0.13, 0.02), (0.15, 0.05, 0.06, 0.03))], CHAR_PALE, 10)
    for x in (1, -1):
        m.box(h + Vector((x * 0.048, -0.12, 0.01)), (0.05, 0.04, 0.03), C, CORE, axes=((1, 0, -0.35 * x), (0, 1, 0), (0.35 * x, 0, 1)), glow=1)
        m.rope([h + Vector((x * 0.05, -0.125, -0.005)), h + Vector((x * 0.055, -0.115, -0.08)), h + Vector((x * 0.045, -0.1, -0.15))], 0.012, C, GOLD, seg=4, twist=False)
        # The straps that hold him to the crown.
        m.rope([(x * 0.2, y, c0 + 0.16), (x * 0.3, y, c1 - 0.02), (x * 0.26, y, c1 + 0.26)], 0.035, C, IRON, seg=5, twist=False)
    m.box(h + Vector((0, -0.105, -0.095)), (0.07, 0.03, 0.045), C, (0, 0, 0))


def sledge(m):
    """An anvil on a beam of iron, white-hot at both faces and along its sides, so that it is seen however it is held."""
    g = m.head('handR') + Vector((-0.14, 0, -0.07))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.4, 0)))
    W = {'weapon': 1}
    m.limb(g + Vector((0, 1.0, 0)), g + Vector((0, -1.75, 0)), [0.05, 0.055, 0.052, 0.055, 0.06], W, IRON, seg=8)
    for y in (0.95, 0.4, -0.32, -0.95, -1.35):
        m.limb(g + Vector((0, y + 0.06, 0)), g + Vector((0, y - 0.06, 0)), [0.072, 0.085, 0.072], W, BRONZE, seg=8)
    m.limb(g + Vector((0, 1.0, 0)), g + Vector((0, 1.22, 0)), [0.09, 0.11, 0.02], W, BRONZE, seg=6)
    # The anvil lies across the end: face down to the blow, horn to one side.
    c = g + Vector((0, -1.86, 0))
    x, y, z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
    part = lambda at, size, paint, taper=1.0, glow=0, up=1: m.box(c + z * at, size, W, paint, axes=(x, y, z * up), taper=taper, glow=glow)
    part(0.38, (0.44, 0.52, 0.16), IRON, 0.85)
    part(0.2, (0.27, 0.36, 0.22), IRON, 1.25, up=-1)
    part(-0.02, (0.24, 0.32, 0.26), IRON, 1.0)
    part(-0.25, (0.36, 0.78, 0.24), IRON, 0.8)
    part(-0.41, (0.4, 0.84, 0.1), IRON_PALE)
    part(-0.475, (0.33, 0.76, 0.035), CORE, glow=1)
    part(0.475, (0.36, 0.44, 0.035), CORE, glow=1)
    part(-0.24, (0.375, 0.66, 0.075), GOLD, glow=1)
    part(-0.02, (0.265, 0.345, 0.07), GOLD, glow=1)
    m.limb(c + Vector((0, -0.38, -0.32)), c + Vector((0, -0.95, -0.27)), [0.17, 0.13, 0.075, 0.012], W, IRON_PALE, seg=8)
    m.box(c + Vector((0, 0.5, -0.33)), (0.26, 0.26, 0.17), W, IRON, taper=0.9)
    m.limb(c + Vector((0, 0.1, 0)), c + Vector((0, -0.24, 0)), [0.13, 0.13], W, BRONZE, seg=8)
