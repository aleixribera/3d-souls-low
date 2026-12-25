"""The Quiet: under everything, ash as white as bone, and in it every bell that ever came down the shaft."""
import math
import random

from mathutils import Vector
from shapely.geometry import box

from kit import TAU, Ring, hexa, mix, noise, save_scene
from stone import Model, Point, Polygon, affinity, at, beam, bed, bell, height, load, parts, unary_union, wedges

ASH, ASH_PALE, ASH_SHADE, ASH_DEEP = hexa('#d3cfc6'), hexa('#efece4'), hexa('#8f8f98'), hexa('#545662')
IRON, PATINA, BRONZE, DARK, STONE, STONE_DARK = hexa('#3c434c'), hexa('#47625f'), hexa('#5d5647'), hexa('#14161d'), hexa('#6d6e79'), hexa('#2f313b')
ROPE, WOOD, BONE = hexa('#6e6353'), hexa('#3f3733'), hexa('#c9bfa9')
BLUE, PALE, CORE = hexa('#1a9dff'), hexa('#7fd0ff'), hexa('#eefaff')
HEART = (0.0, 25.0)
UP = Vector((0, 0, 1))


def build(look=False):
    level = load('quiet')
    floors = [Polygon(f['points']) for f in level['floors']]
    still, marks = Model('still'), {}

    def lamp(x, y, z):
        marks[f'lamp_{len(marks)}'] = at(x, y, z)

    # A way down is only drawn between the heights it joins, and level ground only where no way down is.
    ways = []
    for i, (floor, poly) in enumerate(zip(level['floors'], floors)):
        if 'sz' in floor:
            high, low = (level['floors'][j]['y0'] for j in (i - 1, i + 1))
            ways.append(poly.intersection(box(-60, (high - floor['y0']) / floor['sz'], 60, (low - floor['y0']) / floor['sz'])))
    for i, floor in enumerate(level['floors'][:-1]):
        for q in parts(ways[i // 2] if 'sz' in floor else floors[i].difference(unary_union(ways))):
            drift(still, floor, q, i + 1)
            bed(still, floor, q, ASH_SHADE, i + 1, 2.2)
    pieces, wedged = round_(level, floors[-1], unary_union(ways))

    solids = [p for p in level['posts'] if 'phase' not in p]
    for i, p in enumerate(solids):
        x, z, r = p['x'], p['z'], p['r']
        y = next(height(f, x, z) for f, g in zip(level['floors'], floors) if g.contains(Point(x, z)))
        m = still if i < 5 else min(wedged, key=lambda w: w[0].distance(Point(x, z)))[1]
        sunken(m, x, y, z, r * 1.12, i, lit=i in (1, 2, 5, 6))
        if i in (1, 2, 5, 6):
            lamp(x, y + 1.0, z)
    # Bells beyond the ground, from as big as a head to as big as a house: nothing here can be walked into.
    for i, (x, y, z, r, light) in enumerate((
            (-12.5, 3.4, -31.0, 1.8, 0), (11.6, 3.6, -36.0, 2.3, 1), (9.4, 2.4, -22.5, 1.5, 0), (-9.4, 2.6, -23.0, 2.1, 1), (20.6, 1.0, -14.0, 2.2, 0), (-20.4, 0.8, -12.4, 2.6, 1), (19.4, 0.6, -2.2, 1.9, 1),
            (-16.4, 0.6, 1.2, 1.7, 0), (10.8, -0.4, 4.8, 1.6, 0), (-10.0, -0.6, 5.4, 1.9, 1), (21.6, -1.4, 13.0, 2.4, 0), (22.6, -1.4, 26.8, 2.9, 1), (-22.2, -1.6, 20.4, 3.0, 1), (-18.0, -1.4, 34.2, 2.2, 0),
            (15.4, -1.4, 40.4, 2.5, 1), (-5.8, -1.6, 43.6, 3.2, 1))):
        mound(still, x, y - 0.3, z, r * 1.7, i)
        sunken(still, x, y, z, r, 20 + i, lit=light == 1)
        if light:
            lamp(x, y + r * 0.8, z)
    rim(still, level, floors, wedged)
    stones(still)
    far = Model('far')
    giants(far)
    ropes(far)
    plain(far)
    save_scene('quiet', [still, far] + pieces, marks, reach=2.0)


def drift(m, floor, poly, seed):
    """Wind-laid ash: one clean sheet, with the long low ripples drawn on it as light and shade."""
    top = lambda x, z: height(floor, x, z)
    rnd = random.Random(seed * 11)
    x0, z0, x1, z1 = poly.bounds
    # In small pieces, so that the shade baked at its edges stays at its edges.
    step = 1.6
    for i in range(int((x1 - x0) / step) + 1):
        for j in range(int((z1 - z0) / step) + 1):
            for q in parts(poly.intersection(box(x0 + i * step, z0 + j * step, x0 + (i + 1) * step, z0 + (j + 1) * step))):
                flat(m, q, top, ASH)
    flow = 0.35
    inner = poly.buffer(-0.35)
    for _ in range(int(poly.area / 7.5)):
        c = Point(rnd.uniform(x0, x1), rnd.uniform(z0, z1))
        long, wide = rnd.uniform(1.2, 4.2), rnd.uniform(0.12, 0.3)
        n = 9
        bend = rnd.uniform(-0.5, 0.5)
        crest = [(long * (k / n - 0.5), bend * math.sin(math.pi * k / n)) for k in range(n + 1)]
        def lens(a, b):
            pts = [(x, z + a * wide * math.sin(math.pi * k / n)) for k, (x, z) in enumerate(crest)] + [(x, z + b * wide * math.sin(math.pi * k / n)) for k, (x, z) in reversed(list(enumerate(crest)))][1:-1]
            return affinity.translate(affinity.rotate(Polygon(pts), flow + 0.25 * noise(c.x * 0.1 + c.y * 0.13, 5), origin=(0, 0), use_radians=True), c.x, c.y).buffer(0)
        # The lee side in shade, the crest beside it catching the light.
        for a, b, paint, lift in ((0.0, 1.0, mix(ASH, ASH_SHADE, 0.55), 0.012), (-0.45, 0.0, ASH_PALE, 0.02)):
            for q in parts(lens(a, b).intersection(inner)):
                flat(m, q, lambda x, z, l=lift: top(x, z) + l, paint)


def flat(m, poly, top, paint, glow=0):
    ring = list(poly.exterior.coords)[:-1]
    if poly.exterior.is_ccw:
        ring.reverse()
    c = poly.representative_point()
    mid = m.vert(at(c.x, top(c.x, c.y), c.y), paint, {}, glow)
    ids = [m.vert(at(x, top(x, z), z), paint, {}, glow) for x, z in ring]
    for i in range(len(ids)):
        m.face(ids[i], ids[(i + 1) % len(ids)], mid)


def round_(level, ground, ways):
    """The round. It is laid over something: when it goes, it goes in wedges, and what it digs up comes up through it."""
    last, pieces, wedged = level['floors'][-1], [], []
    for i, wedge in enumerate(wedges(ground, HEART, 10)):
        m = Model(f'fall_{i}')
        for j, q in enumerate(parts(wedge.difference(ways))):
            drift(m, last, q, 60 + i * 3 + j)
            bed(m, last, q, ASH_SHADE, 60 + i, 2.4)
        pieces.append(m)
        wedged.append((wedge, m))
    # Strokes scored round the middle in fives: its count.
    for i in range(60):
        a = TAU * i / 60
        if noise(i * 1.3, 4) < -0.35:
            continue
        r0, r1 = 10.4, 11.3 + 0.2 * noise(i, 2)
        t, w = (0.055 if i % 5 == 4 else 0), 0.05
        p = Polygon([(HEART[0] + math.cos(a + s * w / r + (t if r > 11 else -t)) * r, HEART[1] + math.sin(a + s * w / r + (t if r > 11 else -t)) * r) for s, r in ((-1, r0), (1, r0), (1, r1), (-1, r1))])
        if ground.buffer(-0.4).contains(p):
            m = min(wedged, key=lambda q: q[0].distance(p.centroid))[1]
            flat(m, p, lambda x, z: 0.028, ASH_DEEP)
    for i, p in enumerate(q for q in level['posts'] if 'phase' in q):
        m = Model(f'rise_{p["phase"]}_{i}')
        x, z, r = p['x'], p['z'], p['r']
        big = r * (1.25 if p['phase'] == 1 else 1.5)
        lean = Vector((0.34 * (1 if i % 2 else -1), 0.22, 1))
        c = at(x, 0, z)
        bell(m, c + lean.normalized() * big * 1.75, big, big * 2.1, mix(PATINA, IRON, 0.3 + 0.3 * i), tilt=lean, seg=20, gap=(0.9 + i, 1.5 + i), glow_inside=BLUE)
        crown(m, c + lean.normalized() * big * 1.75, lean.normalized(), big)
        # The ash it threw up round itself.
        for j in range(11):
            a = TAU * j / 11
            out, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
            tall = 0.5 + 0.3 * noise(j * 1.3, i)
            q = c + out * big * 1.04
            m.loft([Ring(q + UP * h, w * 0.62, w * 0.34, {}, side, out, color=paint) for h, w, paint in ((-0.4, 1.0, ASH_SHADE), (0.0, 0.95, ASH_SHADE), (tall * 0.6, 0.62, ASH), (tall, 0.12, ASH_PALE))], ASH, 6)
        pieces.append(m)
    return pieces, wedged


def crown(m, top, axis, r, small=False):
    """The loops a bell hangs by."""
    u = axis.cross(Vector((0, 1, 0.01))).normalized()
    v = axis.cross(u)
    for i in range(1 if small else 3):
        a = TAU * i / 6
        d = (u * math.cos(a) + v * math.sin(a)) * r * 0.24
        m.rope([top - d, top - d * 1.1 + axis * r * 0.2, top + axis * r * 0.32, top + d * 1.1 + axis * r * 0.2, top + d], r * 0.075, {}, IRON, seg=4 if small else 6, twist=False)


def sunken(m, x, y, z, r, seed, lit=False):
    """A bell where it came down: tipped over, half under, ash heaped on its weather side. In some the light has not gone out."""
    # There are hundreds of the small ones.
    rnd, small = random.Random(seed * 17), r < 0.75
    turn, tip = rnd.uniform(0, TAU), rnd.uniform(0.25, 1.15)
    axis = Vector((math.cos(turn) * math.sin(tip), math.sin(turn) * math.sin(tip), math.cos(tip)))
    tall = r * 1.55
    paint = mix((PATINA, IRON, BRONZE)[seed % 3], DARK, rnd.uniform(0, 0.25))
    top = at(x, y - r * 0.25, z) + axis * tall * 0.86
    bell(m, top, r, tall, paint, tilt=axis, seg=9 if small else 14, gap=(turn + 2.6, turn + 3.3) if lit else None, glow_inside=BLUE if lit else None)
    crown(m, top, axis, r, small)
    for i in range(5):
        if small and i % 2:
            continue
        a = turn + math.pi + (i - 2) * 0.5
        c = at(x, y - 0.1, z) + Vector((math.cos(a), math.sin(a), 0)) * r * 0.92
        w = r * rnd.uniform(0.38, 0.56)
        m.loft([Ring(c + UP * h * r, w * k, w * k * 0.8, {}, color=q) for h, k, q in ((-0.2, 1.1, ASH_SHADE), (0.02, 1.0, ASH), (0.2, 0.62, ASH), (0.29, 0.14, ASH_PALE))], ASH, 6 if small else 8)


def mound(m, x, y, z, r, seed):
    """A bank of ash standing in the dark, for what lies beyond the ground to lie on."""
    c = at(x, y, z)
    m.loft([Ring(c + UP * h * r, r * k, r * k * 0.86, {}, shape=lambda a, h=h: 1 + 0.16 * noise(a * 1.4 + h, seed), color=q) for h, k, q in
            ((-2.6, 0.05, ASH_DEEP), (-1.6, 0.42, ASH_DEEP), (-0.7, 0.8, ASH_SHADE), (-0.1, 1.0, ASH), (0.12, 0.84, ASH), (0.2, 0.3, ASH_PALE), (0.21, 0.02, ASH_PALE))], ASH, 14)


def rim(still, level, floors, wedged):
    """The ash is banked up where the ground stops, with small bells and stumps of rope in the bank."""
    whole, rnd = unary_union([f.buffer(0.02) for f in floors]), random.Random(6)
    for poly, floor in zip(floors, level['floors']):
        d, line = 0.0, poly.exterior
        while d < line.length:
            p, step = line.interpolate(d), rnd.uniform(1.8, 3.4)
            d += step
            q = line.interpolate(d % line.length)
            n = Vector((q.y - p.y, p.x - q.x)).normalized()
            s = -1 if poly.contains(Point(p.x + n[0] * 0.3, p.y + n[1] * 0.3)) else 1
            x, z = p.x + n[0] * 0.3 * s, p.y + n[1] * 0.3 * s
            if whole.contains(Point(p.x + n[0] * 0.6 * s, p.y + n[1] * 0.6 * s)):
                continue
            m = min(wedged, key=lambda w: w[0].distance(p))[1] if floor is level['floors'][-1] else still
            y, tall = height(floor, p.x, p.y), rnd.uniform(0.18, 0.5)
            u = Vector((q.x - p.x, -(q.y - p.y), 0)).normalized()
            v = UP.cross(u)
            c = at(x, y, z)
            m.loft([Ring(c + UP * h, step * 0.85 * k, 0.8 * k, {}, u, v, color=w) for h, k, w in ((-0.5, 0.9, ASH_SHADE), (-0.05, 1.0, ASH), (tall * 0.6, 0.72, ASH), (tall * 0.92, 0.4, ASH_PALE), (tall, 0.08, ASH_PALE))], ASH, 12)
            k = rnd.random()
            if k < 0.3:
                sunken(m, x, y + tall * 0.5, z, rnd.uniform(0.26, 0.5), int(d * 13))
            elif k < 0.42:
                r = rnd.uniform(0.9, 1.8)
                m.rope([c + Vector((0.1 * noise(j, d), 0.1 * noise(j + 9, d), r * j / 4)) for j in range(5)], 0.045, {}, ROPE, seg=5)


def stones(m):
    """What came down with the last bell: a corner of the tower, on its side."""
    rnd = random.Random(3)
    for i in range(26):
        a, d = rnd.uniform(0, TAU), rnd.uniform(6.8, 12)
        x, z = math.cos(a) * d * 0.95, -33 + math.sin(a) * d * 0.8
        if -26 < z < -20 and abs(x) < 6 or z > -24:
            continue
        s, t = rnd.uniform(0.5, 1.5), rnd.uniform(0, 3)
        ax = Vector((math.cos(t), math.sin(t), rnd.uniform(-0.5, 0.5))).normalized()
        ay = ax.cross(UP).normalized()
        m.box(at(x, 3.2 + s * 0.4, z), (s * 1.6, s, s * 0.9), {}, mix(STONE, STONE_DARK, rnd.random()), axes=(ax, ay, ax.cross(ay)), taper=rnd.uniform(0.85, 1))
    beam(m, (-9.5, 2.6, -37.5), (-6.4, 9.4, -30.8), 0.62, WOOD, 3, bands=(0.4, 0.8))
    beam(m, (12.0, 2.8, -30.4), (8.6, 7.8, -26.0), 0.5, WOOD, 5, bands=(0.6,))


def giants(m):
    """The first ones that fell. The ground is what has gathered on them since."""
    for i, (x, y, z, r, turn, tip, lit) in enumerate(((-44, -9, 48, 15, 0.7, 0.62, 1), (47, -11, 36, 17, 2.7, 0.5, 1), (6, -13, 78, 21, 1.3, 0.4, 1), (-52, -10, -4, 14, 5.9, 0.85, 0), (50, -9, -28, 13, 3.5, 0.75, 1), (-32, -8, -54, 12, 1.0, 0.7, 0), (24, -8, -62, 11, 2.2, 0.9, 0))):
        axis = Vector((math.cos(turn) * math.sin(tip), math.sin(turn) * math.sin(tip), math.cos(tip)))
        top = at(x, y, z) + axis * r * 1.7
        bell(m, top, r, r * 1.8, mix(IRON, DARK, 0.45), tilt=axis, seg=22, gap=(turn + 2.7, turn + 3.05) if lit else None, glow_inside=BLUE if lit else None)
        crown(m, top, axis, r)


def ropes(m):
    """Out of the dark above, the ends of all the ropes."""
    rnd = random.Random(8)
    for i in range(64):
        a, d = rnd.uniform(0, TAU), 8 + 30 * math.sqrt(rnd.random())
        x, z = math.cos(a) * d, 18 + math.sin(a) * d
        low, sway = rnd.uniform(5.4, 15), rnd.uniform(-1.2, 1.2)
        # Not where a camera goes.
        if low < 9 and math.hypot(x, z - 24) < 17:
            low += 6
        pts = [at(x + sway * (1 - k) ** 2, low + (44 - low) * k, z + sway * 0.6 * (1 - k)) for k in (0, 0.12, 0.3, 0.6, 1)]
        m.rope(pts, 0.05 + 0.03 * rnd.random(), {}, mix(ROPE, DARK, rnd.uniform(0.1, 0.7)), seg=4, twist=False)
        if i % 3 == 0:
            r = rnd.uniform(0.2, 0.55)
            bell(m, pts[0] + UP * 0.05, r, r * 1.5, mix(PATINA, IRON, rnd.random()), seg=9, glow_inside=PALE if i % 6 == 0 else None)
        else:
            m.limb(pts[0] + UP * 0.1, pts[0] - UP * 0.35, [0.06, 0.13, 0.09], {}, ROPE, seg=5)


def plain(m):
    """Ash to the end of sight, lower than the ground, in long swells."""
    n, rows = 56, (26, 34, 44, 58, 76, 100)
    def on(i, j):
        a, r = TAU * (i % n) / n, rows[j] * (1 + 0.1 * noise((i % n) * 0.7, j))
        return at(1 + math.sin(a) * r * 0.86, -8.5 + 2.2 * noise((i % n) * 0.55 + j * 1.9, 6) + 0.02 * r, 3 + math.cos(a) * r * 1.12)
    for i in range(n):
        for j in range(len(rows) - 1):
            k = 0.5 + 0.5 * noise(i * 0.55 + j * 2.7, 8)
            m.face(*[m.vert(p, mix(ASH_SHADE, ASH, k), {}) for p in (on(i, j), on(i, j + 1), on(i + 1, j + 1), on(i + 1, j))])
