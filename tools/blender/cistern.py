"""The Cistern: basins spilling into each other, in a forest of columns that stands in one black lake."""
import math
import random

from mathutils import Vector

from kit import TAU, Ring, hexa, mix, noise, save_scene
from stone import Model, Point, Polygon, at, candles, column, edges, height, load, parts, paved, rubble, slab, stairs, unary_union, wedges

STONE, PALE, ROCK, WALL = hexa('#4c6260'), hexa('#7f958a'), hexa('#24332f'), hexa('#3c5250')
WET, WEED, WEED_DARK = hexa('#22302e'), hexa('#2f5a3a'), hexa('#152c22')
WOOD, IRON, BRASS, NET = hexa('#4b4232'), hexa('#39464a'), hexa('#8d8a4a'), hexa('#6f7455')
WAX, FLAME, CORE, GLASS, GLASS_DARK = hexa('#cfd8bd'), hexa('#5dff9e'), hexa('#e6ffd0'), hexa('#49d98a'), hexa('#1c6b4a')
PAVING = (STONE, PALE, ROCK)
# How high the lake stands over the nave's floor, and the film on the basins above.
LAKE, FILM = 0.1, 0.035
HALL = 9.6


def build(look=False):
    level = load('cistern')
    floors = [Polygon(f['points']) for f in level['floors']]
    ground = unary_union([f.buffer(0.1) for f in floors])
    still, water, marks = Model('still'), Model('water'), {}

    def lamp(x, y, z, count=7, seed=0, **k):
        candles(still, x, y, z, count, seed, WAX, FLAME, CORE, **k)
        marks[f'lamp_{len(marks)}'] = at(x, y + 0.7, z)

    for i, (floor, poly) in enumerate(zip(level['floors'], floors)):
        if 'sx' in floor or 'sz' in floor:
            stairs(still, floor, poly, PAVING, i + 1)
        elif i < len(floors) - 1:
            paved(still, floor, poly, PAVING, i + 1, turn=(0.15, 0, -0.1, 0)[i], under=floor['y0'] + 1.2, size=1.15)
            slab(water, poly.buffer(-0.12), lambda x, z, f=floor: f['y0'] + FILM, 0.01, WET)
    pieces = []
    for i, wedge in enumerate(wedges(floors[-1], (0.0, 24.0))):
        m = Model(f'fall_{i}')
        for j, q in enumerate(parts(wedge)):
            paved(m, level['floors'][-1], q, PAVING, 60 + i * 3 + j, size=1.25, turn=0.05, under=2.0)
        pieces.append(m)
    lake = Point(0, 5).buffer(75, 10)
    slab(water, lake, lambda x, z: LAKE, 0.01, WET)
    spill(water, level)

    for i, p in enumerate(level['posts']):
        y = next(height(f, p['x'], p['z']) for f, g in zip(level['floors'], floors) if g.contains(Point(p['x'], p['z'])))
        whole = p['r'] >= 1
        column(still, p['x'], y, p['z'], p['r'] * 0.76, HALL + 3 if whole else (3.0, 1.6, 4.2, 2.2, 0, 0, 1.3, 1.7)[i], WALL, i + 5, broken=not whole)
        rubble(still, p['x'], y, p['z'], p['r'] * 1.9, 4, STONE, i, 0.26)
        if whole:
            weeds(still, p['x'], HALL + 1, p['z'], p['r'], i)
    for i in (6, 7):
        p = level['posts'][i]
        lamp(p['x'], (1.3, 1.7)[i - 6] + 0.05, p['z'], 9, 30 + i, spread=0.45)

    forest(still, ground)
    window(still, marks)
    for x, y, z, n, s in ((19.6, 6, -28.8, 8, 1), (27.0, 6, -25.0, 7, 2), (16.6, 6, -20.6, 8, 3), (14.6, 3, -7.8, 7, 4), (25.2, 3, -3.4, 9, 5), (12.0, 3, 3.6, 7, 6), (-1.2, 3, -3.0, 8, 7), (2.0, 3, -5.6, 6, 8)):
        lamp(x, y, z, n, s)
    for i, (x, z) in enumerate(((-7.6, 10.9), (7.9, 10.4), (12.2, 20.0), (12.4, 29.6), (4.2, 35.4), (-6.0, 34.4), (-12.0, 24.0))):
        lamp(x, 0.12, z, 11, 20 + i, spread=0.5, tall=0.5)
        rubble(still, x, 0, z, 0.8, 4, STONE, 80 + i, 0.3)
    edges(still, level, floors, WALL, PALE)
    boats(still)
    save_scene('cistern', [still, water] + pieces, marks, reach=2.0)


def spill(m, level):
    """Sheets of water over the lips of the basins; the game makes them run."""
    def sheet(line, top, low, out):
        prev = None
        for x, z in line:
            row = [m.vert(at(x + out[0] * d, y, z + out[1] * d), WET, {}) for y, d in ((top + 0.03, -0.25), (top + 0.02, 0.05), (top - 0.35, 0.3), ((top + low) / 2, 0.52), (low - 0.1, 0.7))]
            if prev:
                for a in range(4):
                    m.face(prev[a], row[a], row[a + 1], prev[a + 1])
            prev = row
    line = lambda a, b, n: [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]
    sheet(line((23.8, -17.2), (26.0, -17.5), 4), 6, 3.0, (0.1, 1))
    sheet(line((27.6, -21.0), (28.8, -23.8), 4), 6, LAKE, (1, 0.35))
    sheet(line((5.2, 3.8), (9.6, 4.5), 6), 3, LAKE, (-0.12, 1))
    sheet(line((22.6, 2.8), (25.6, -1.0), 5), 3, LAKE, (0.8, 0.6))
    sheet(line((-2.4, -3.0), (0.2, -6.2), 5), 3, LAKE, (-0.8, -0.6))


def weeds(m, x, y, z, r, seed):
    for i in range(7):
        a = TAU * i / 7 + seed
        long = 1.2 + 2.4 * abs(noise(i * 1.3 + seed, 2))
        p = at(x + math.cos(a) * r, y, z + math.sin(a) * r)
        m.rope([p + Vector((0.1 * noise(j + i, 4), 0.1 * noise(j + i, 6), -long * j / 4)) for j in range(5)], 0.05, {}, WEED if i % 2 else WEED_DARK, seg=4, twist=False)


def forest(m, ground):
    """Columns in rows as far as the dark, each pair joined by a pointed arch."""
    step, rnd = 10.5, random.Random(7)
    spots = {}
    for i in range(-4, 6):
        for j in range(-5, 6):
            x, z = i * step + 5.2, j * step + 3.4
            if math.hypot(x - 2, z - 3) > 52 or ground.buffer(1.6).contains(Point(x, z)) or (abs(x) < 9 and z > 40):
                continue
            spots[i, j] = (x, z)
    for (i, j), (x, z) in spots.items():
        whole = noise(i * 2.3 + j * 1.7, 5) > -0.62
        tall = HALL if whole else rnd.uniform(1.5, 6)
        k = rnd.uniform(0, 0.35)
        paint = mix(WALL, (0, 0, 0), k)
        r = 0.85
        rings = [Ring(at(x, y, z), w, w, {}) for y, w in ((-1.2, r * 1.5), (0.5, r * 1.5), (0.75, r * 1.05), (0.9, r), (tall * 0.55, r * 0.97))]
        if whole:
            rings += [Ring(at(x, y, z), w, w, {}) for y, w in ((HALL - 0.9, r * 0.92), (HALL - 0.75, r * 1.12), (HALL - 0.55, r), (HALL, r * 1.7), (HALL + 0.35, r * 1.75))]
        else:
            rings += [Ring(at(x, tall, z), r * 0.95, r * 0.95, {}, lift=lambda a, s=i + j: 0.8 * noise(a * 2.1, s))]
        m.loft(rings, paint, 9)
        # The line old floods have left.
        m.loft([Ring(at(x, y, z), r * 1.02, r * 1.02, {}) for y in (1.5, 1.62)], mix(PALE, WEED, 0.5), 9, caps=(False, False))
        if whole and rnd.random() < 0.4:
            weeds(m, x, HALL - 0.5, z, r * 1.2, i * 5 + j)
        if not whole:
            continue
        for di, dj in ((1, 0), (0, 1)):
            other = spots.get((i + di, j + dj))
            if other and noise((i + di) * 2.3 + (j + dj) * 1.7, 5) > -0.62:
                rib(m, (x, z), other, paint, i * 7 + j * 3 + di)


def rib(m, a, b, color, seed):
    """One arch between two capitals, sometimes with its middle gone."""
    rnd = random.Random(seed)
    n, broken = 10, rnd.random() < 0.22
    d = Vector((b[0] - a[0], b[1] - a[1]))
    long = d.length
    side = Vector((-d[1], d[0])) / long
    pts = []
    for i in range(n + 1):
        k = i / n
        up = 4.6 * (1 - (abs(k - 0.5) * 2) ** 1.8) + 0.4 * (1 - abs(k - 0.5) * 2)
        pts.append((a[0] + d[0] * k, HALL + 0.3 + up, a[1] + d[1] * k))
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        if broken and i in (4, 5, 6):
            continue
        u, w = at(*p), at(*q)
        axis = (w - u).normalized()
        across = Vector((side[0], -side[1], 0))
        m.box((u + w) / 2, ((w - u).length * 1.03, 1.0, 0.75), {}, mix(color, (0, 0, 0), rnd.uniform(0, 0.25)), axes=(axis, across, axis.cross(across)))


def window(m, marks):
    """The great rose at the nave's end, half under the lake. What is behind it nobody has asked."""
    c, r = at(0, 5.4, 49), 8.2
    X, Z, out = Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0))
    ring = lambda rad, fat, paint: m.rope([c + X * (math.cos(TAU * i / 40) * rad) + Z * (math.sin(TAU * i / 40) * rad) for i in range(41)], fat, {}, paint, seg=6, twist=False)
    ring(r + 0.5, 0.75, WALL)
    ring(r * 0.62, 0.22, WALL)
    ring(r * 0.24, 0.26, WALL)
    for i in range(12):
        a = TAU * i / 12
        d = X * math.cos(a) + Z * math.sin(a)
        m.limb(c + d * r * 0.24, c + d * r, [0.2, 0.15, 0.2], {}, WALL, seg=6)
        for k, (r0, r1, half) in enumerate(((0.29, 0.57, 0.17), (0.67, 0.95, 0.205))):
            if (i * 5 + k * 3) % 11 in (0, 7):
                continue
            mid = a + TAU / 24
            ids = [m.vert(c - out * -0.06 + (X * math.cos(mid + s * half * w) + Z * math.sin(mid + s * half * w)) * r * q, GLASS if (i + k) % 3 else GLASS_DARK, {}, 1) for s, q, w in ((-1, r0, 0.7), (1, r0, 0.7), (1, r1, 1), (0, r1 + 0.02, 1), (-1, r1, 1))]
            m.face(*ids)
            m.face(*reversed(ids))
    # The wall it sits in, torn away above.
    rnd = random.Random(3)
    for i in range(26):
        a = -0.35 + (math.pi + 0.7) * i / 25
        d = X * math.cos(a) + Z * math.sin(a)
        size = rnd.uniform(1.6, 3.2)
        m.box(c + d * (r + 1.2 + size / 2) + out * rnd.uniform(-0.3, 0.3), (size, 2.2, 2.5), {}, mix(WALL, (0, 0, 0), rnd.uniform(0, 0.35)), axes=(d, out, d.cross(out)))
    marks['lamp_window'] = at(0, 5.0, 45.5)


def boats(m):
    """The Eelers' own, tied up long ago; one of them stands on its end."""
    for x, z, yaw, dip, tilt in ((15.6, 13.4, 0.5, 0.0, 0.0), (-15.5, 20.0, 2.6, -0.1, 0.25), (-7.0, 1.6, 1.2, 0.05, 0.0), (17.6, 27.5, 1.9, 0.9, 1.15)):
        d = Vector((math.cos(yaw) * math.cos(tilt), math.sin(yaw) * math.cos(tilt), math.sin(tilt)))
        side = Vector((-math.sin(yaw), math.cos(yaw), 0))
        up = d.cross(side)
        c = at(x, 0.28 + dip, z)
        hull, inside = [], []
        for k, w, h in ((-1, 0.12, 0.35), (-0.75, 0.5, 0.18), (0, 0.72, 0.1), (0.7, 0.52, 0.18), (1, 0.05, 0.42)):
            o = c + d * (k * 2.1)
            hull.append([m.vert(o + side * (s * w * q) + up * (h + y), mix(WOOD, (0, 0, 0), 0.2 + 0.2 * (q < 1)), {}) for s, q, y in ((-1, 1, 0.3), (-1, 0.7, 0), (0, 0, -0.14), (1, 0.7, 0), (1, 1, 0.3))])
            inside.append([m.vert(o + side * (s * w * q * 0.86) + up * (h + y + 0.03), mix(WOOD, (0, 0, 0), 0.6), {}) for s, q, y in ((-1, 1, 0.27), (-1, 0.7, 0.03), (0, 0, -0.08), (1, 0.7, 0.03), (1, 1, 0.27))])
        for a, b in zip(hull, hull[1:]):
            for i in range(4):
                m.face(a[i], a[i + 1], b[i + 1], b[i])
        for a, b in zip(inside, inside[1:]):
            for i in range(4):
                m.face(b[i], b[i + 1], a[i + 1], a[i])
        for rows in (0, 4):
            for i in range(4):
                q = (hull[i][rows], hull[i + 1][rows], inside[i + 1][rows], inside[i][rows])
                m.face(*(q if rows else reversed(q)))
        for k in (-0.4, 0.35):
            m.box(c + d * (k * 2.1) + up * 0.32, (0.26, 1.24, 0.05), {}, WOOD, axes=(d, side, up))
        m.limb(c + d * 1.9 + up * 0.6, c + d * 2.0 + up * 1.5, [0.035, 0.03], {}, IRON, seg=5)
