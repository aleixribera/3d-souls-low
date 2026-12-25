"""The Lode: a mine under everything, where ore grows in beams as thick as towers, and the split geode at its heart."""
import math
import random

from mathutils import Vector
from shapely.geometry import MultiPoint
from shapely.ops import voronoi_diagram

from kit import TAU, Ring, hexa, mix, noise, save_scene
from stone import Model, Point, Polygon, at, beam, bed, height, load, parts, rubble, slab, stairs, unary_union, wedges

ROCK, ROCK_PALE, ROCK_DARK, WALL = hexa('#48434f'), hexa('#746d7c'), hexa('#15131a'), hexa('#24212b')
WOOD, WOOD_PALE, IRON, IRON_PALE, SOOT, BAND = hexa('#4d4340'), hexa('#7a6c64'), hexa('#2d2c35'), hexa('#676874'), hexa('#0b0a0e'), hexa('#8f83ad')
ABYSS, DEEP, VIOLET, PALE, CORE = hexa('#1b0c47'), hexa('#34187e'), hexa('#5a2cc4'), hexa('#8b5cf0'), hexa('#cdb6ff')
HEART = (-2.6, 21.0)
UP = Vector((0, 0, 1))
# Where the ore's own light seems to come from: it cuts every crystal into the same three tones.
SIDE = Vector((-0.55, -0.35, 0.75)).normalized()


def build(look=False):
    level = load('lode')
    floors = [Polygon(f['points']) for f in level['floors']]
    still, marks = Model('still'), {}

    def lamp(x, y, z):
        marks[f'lamp_{len(marks)}'] = at(x, y, z)

    for i, (floor, poly) in enumerate(zip(level['floors'], floors)):
        if 'sx' in floor:
            stairs(still, floor, poly, (ROCK, ROCK_PALE, ROCK_DARK), i + 1)
        elif i < len(floors) - 1:
            cracked(still, floor, poly, i + 1, 1.15 if 'sz' in floor else 1.45, 1.6)
    pieces, wedged = hollow(level, floors[-1])

    line = [(30.4, 7, -9.4), (20.5, 7, -9.2)], [(10.6, 4, -6.4), (-3.4, 4, -6.6)], [(-3.6, 4, -2.2), (-3.4, 0, 8.4)]
    for a, b in line:
        rail(still, a, b)
    for x, y, z, w, n in ((21.2, 7, -8.6, 11.6, 1), (8.4, 4, -8.9, 13.0, 2), (-1.8, 4, -8.8, 15.4, 3)):
        frame(still, x, y, z, w, n)
    ladder(still, (29.6, 6.6, -14.4), (31.0, 17.5, -17.2))
    ladder(still, (11.9, 4.2, -14.6), (12.4, -9.0, -15.0))
    ladder(still, (-15.2, 0.2, 9.0), (-17.4, 12.0, 6.6))

    solids = [p for p in level['posts'] if 'phase' not in p]
    for i, p in enumerate(solids):
        x, z, r = p['x'], p['z'], p['r']
        y = next(height(f, x, z) for f, g in zip(level['floors'], floors) if g.contains(Point(x, z)))
        if i == 2:
            cart(still, x, y, z, r)
        elif i == 3:
            prop(still, x, y, z, r)
        else:
            cluster(still, at(x, y - 0.15, z), r * 0.92, (2.2, 1.9, 0, 0, 5.4, 4.6)[i], 6, 10 + i)
            lamp(x, y + (2.0 if i < 4 else 2.6), z)
        rubble(still, x, y, z, r * 1.7, 4, ROCK, i, 0.24)

    # Ore along the way: outside the ground, so nothing here can be walked into.
    for i, (x, y, z, r, tall, light) in enumerate((
            (32.2, 6.2, -12.2, 1.0, 3.2, 1), (19.0, 6.0, -14.4, 0.9, 2.8, 1), (24.0, 6.4, -2.4, 0.7, 1.8, 0), (13.0, 3.0, -2.2, 1.0, 3.0, 1), (6.0, 2.8, -17.2, 1.3, 4.2, 1),
            (-4.2, 3.2, -16.0, 0.9, 2.6, 0), (-12.0, 3.0, -10.6, 1.2, 3.8, 1), (-9.6, 3.2, -2.0, 1.0, 2.6, 1), (1.6, 0.6, 5.2, 1.0, 3.0, 1), (-8.6, 0.0, 6.4, 0.9, 2.6, 0),
            (11.8, -0.6, 10.2, 1.1, 3.0, 1), (14.6, -0.6, 21.6, 1.2, 3.4, 1), (6.8, -0.6, 34.0, 1.2, 3.2, 1), (-7.0, -0.6, 35.4, 1.0, 2.6, 1), (-17.6, -0.6, 29.0, 1.3, 3.8, 1), (-19.8, -0.6, 19.4, 1.1, 3.0, 1))):
        cluster(still, at(x, y, z), r, tall, 7, 30 + i, lean=0.4)
        if light:
            lamp(x, y + tall * 0.6, z)
    rim(still, level, floors, wedged)
    # Too far up and out to throw a shade on the ground.
    far = Model('far')
    beams(far)
    shell(far)
    walls(far)
    save_scene('lode', [still, far] + pieces, marks, reach=2.0)


def crystal(m, base, axis, r, long, seed, tones=(DEEP, VIOLET, PALE), sides=6, foot=0.85, shine=1.0):
    """One prism of ore with a crooked point. It is its own light, so its facets are painted, not lit."""
    axis = Vector(axis).normalized()
    u = axis.cross(UP if abs(axis.z) < 0.9 else Vector((0, 1, 0))).normalized()
    v = axis.cross(u)
    rnd = random.Random(seed)
    turn = rnd.random() * TAU
    rays = [(u * math.cos(a) + v * math.sin(a)) * r * rnd.uniform(0.82, 1.12) for a in [turn + TAU * i / sides for i in range(sides)]]
    neck = [long * rnd.uniform(0.74, 0.9) for _ in range(sides)]
    tip = base + axis * long + (u * rnd.uniform(-0.4, 0.4) + v * rnd.uniform(-0.4, 0.4)) * r
    for i in range(sides):
        j = (i + 1) % sides
        a, b = base + rays[i] * foot, base + rays[j] * foot
        c, d = base + axis * neck[j] + rays[j], base + axis * neck[i] + rays[i]
        k = (rays[i] + rays[j]).normalized().dot(SIDE) + 0.18 * math.sin(seed * 2.3 + i * 1.9)
        paint = tones[0] if k < -0.2 else tones[1] if k < 0.45 else tones[2]
        low = mix(paint, ABYSS, 0.6)
        m.face(m.vert(a, low, {}, 1), m.vert(b, low, {}, 1), m.vert(c, paint, {}, 1), m.vert(d, paint, {}, 1))
        cap = mix(paint, CORE, (0.45 if k > 0.1 else 0.12) * shine)
        m.face(m.vert(d, cap, {}, 1), m.vert(c, cap, {}, 1), m.vert(tip, cap, {}, 1))


def lump(m, c, r, seed, paint, squash=0.8):
    """A faceted boulder."""
    m.loft([Ring(c + UP * h * r * squash, w * r, w * r, {}, shape=lambda a, h=h: 1 + 0.24 * noise(a * 1.4 + h * 3, seed), color=mix(paint, ROCK_DARK, 0.5 if h < 0 else 0.0)) for h, w in ((-0.9, 0.5), (-0.3, 1.0), (0.4, 0.85), (0.8, 0.35))], paint, 7)


def cluster(m, c, r, tall, count, seed, lean=0.28):
    """A growth of ore out of broken rock: one great crystal, and the rest crowding out from under it."""
    rnd = random.Random(seed)
    for i in range(4):
        a = TAU * i / 4 + rnd.random()
        lump(m, c + Vector((math.cos(a), math.sin(a), 0)) * r * 0.62, r * rnd.uniform(0.34, 0.5), seed + i, ROCK)
    crystal(m, c - UP * 0.2, (rnd.uniform(-0.18, 0.18), rnd.uniform(-0.18, 0.18), 1), r * 0.44, tall, seed)
    for i in range(count - 1):
        a = TAU * i / (count - 1) + rnd.uniform(-0.3, 0.3)
        out = Vector((math.cos(a), math.sin(a), 0))
        crystal(m, c + out * r * 0.35 - UP * 0.15, out * rnd.uniform(lean * 0.7, lean * 1.6) + UP, r * rnd.uniform(0.16, 0.3), tall * rnd.uniform(0.26, 0.62), seed * 7 + i, sides=5 if i % 2 else 6)


def cells(poly, size, seed):
    """A floor as cooled rock cracks: many-sided plates, none alike."""
    rnd = random.Random(seed)
    x0, z0, x1, z1 = poly.bounds
    pts, z, row = [], z0 - size, 0
    while z < z1 + size:
        x = x0 - size + (size * 0.5 if row % 2 else 0)
        while x < x1 + size:
            pts.append((x + rnd.uniform(-0.34, 0.34) * size, z + rnd.uniform(-0.34, 0.34) * size))
            x += size
        z += size * 0.86
        row += 1
    return [q for cell in voronoi_diagram(MultiPoint(pts), envelope=poly.buffer(size * 2)).geoms for q in parts(cell.intersection(poly).buffer(-0.036, join_style=2))]


def plates(m, floor, poly, seed, size, bright=0.0):
    rnd = random.Random(seed)
    for p in cells(poly, size, seed):
        c, lift = p.centroid, rnd.uniform(-0.035, 0.012)
        tilt = (rnd.uniform(-0.014, 0.014), rnd.uniform(-0.014, 0.014))
        paint = mix(mix(ROCK, ROCK_PALE, rnd.random() ** 2 * 0.8), ROCK_DARK, 0.45 if rnd.random() < 0.1 else 0)
        slab(m, p, lambda x, z, c=c, t=tilt, l=lift: height(floor, x, z) + l + (x - c.x) * t[0] + (z - c.y) * t[1], 0.17, paint, mix(paint, SOOT, 0.5))


def cracked(m, floor, poly, seed, size, under):
    plates(m, floor, poly, seed, size)
    bed(m, floor, poly, ROCK_DARK, seed, under)


def hollow(level, ground):
    """The heart's floor. Light shows in its cracks; two growths of ore come up through it, and all of it falls in the end.
    Gives the pieces, and the ground each falling one covers."""
    last, pieces, wedged = level['floors'][-1], [], []
    posts = [p for p in level['posts'] if 'phase' in p]
    veins = unary_union([Polygon(vein(x0, z0, x1, z1, w, i)).buffer(0) for i, (x0, z0, x1, z1, w) in enumerate((
        (posts[0]['x'], posts[0]['z'], -4.0, 20.0, 0.9), (posts[1]['x'], posts[1]['z'], -4.0, 20.0, 0.9), (-4.0, 20.0, 1.5, 33.0, 0.6), (-4.0, 20.0, -16.0, 17.0, 0.5), (-4.0, 20.0, 11.0, 23.0, 0.5)))])
    for i, wedge in enumerate(wedges(ground, HEART, 10)):
        m = Model(f'fall_{i}')
        for j, q in enumerate(parts(wedge)):
            plates(m, last, q, 60 + i * 3 + j, 1.7)
            bed(m, last, q, ROCK_DARK, 60 + i, 2.0)
            for v in parts(q.buffer(-0.02).intersection(veins)):
                start = len(m.v)
                slab(m, v, lambda x, z: -0.075, 0.01, PALE)
                for n in range(start, len(m.v)):
                    m.glow[n] = 1
        pieces.append(m)
        wedged.append((wedge, m))
    for i, p in enumerate(posts):
        m = Model(f'rise_{p["phase"]}_{i}')
        c = at(p['x'], -0.2, p['z'])
        cluster(m, c, p['r'], 5.6 - i * 0.8, 9, 90 + i, lean=0.42)
        # The floor it came through, thrown up on edge round it.
        for j in range(8):
            a = TAU * j / 8 + 0.3 * noise(j, i)
            out, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
            lean = (out * 0.75 + UP).normalized()
            m.box(c + out * p['r'] * 1.02 + UP * 0.36, (p['r'] * 0.66, 0.2, 0.9 + 0.35 * noise(j * 1.3, 4)), {}, mix(ROCK, ROCK_PALE, 0.4 * (j % 3)), axes=(side, side.cross(lean), lean), taper=0.7)
        pieces.append(m)
    return pieces, wedged


def vein(x0, z0, x1, z1, w, seed):
    """A crooked line of ore under the floor, as a thin outline."""
    n, dx, dz = 9, x1 - x0, z1 - z0
    long = math.hypot(dx, dz)
    mid = [(x0 + dx * k / n + -dz / long * 1.3 * noise(k * 0.9, seed), z0 + dz * k / n + dx / long * 1.3 * noise(k * 0.9, seed)) for k in range(n + 1)]
    half = [w * 0.5 * (1 - 0.6 * k / n) * (1 + 0.5 * noise(k * 1.7, seed + 5)) for k in range(n + 1)]
    return [(x - dz / long * h, z + dx / long * h) for (x, z), h in zip(mid, half)] + [(x + dz / long * h, z - dx / long * h) for (x, z), h in reversed(list(zip(mid, half)))]


def rail(m, a, b):
    """The ore's way out: sleepers and two rails, a tie missing here and there."""
    p, q = at(*a), at(*b)
    axis = (q - p).normalized()
    side = axis.cross(UP).normalized()
    up = side.cross(axis)
    n = int((q - p).length / 0.95)
    for i in range(n):
        c = p.lerp(q, (i + 0.5) / n) + up * 0.02
        if noise(i * 1.9 + a[0], 3) > -0.5:
            m.box(c, (0.24, 1.4 + 0.2 * noise(i, 8), 0.08), {}, mix(WOOD, SOOT, 0.3 + 0.3 * noise(i, 2)), axes=(axis, side, up))
    for s in (-0.45, 0.45):
        m.box(p.lerp(q, 0.5) + side * s + up * 0.1, ((q - p).length, 0.07, 0.08), {}, IRON_PALE, axes=(axis, side, up))


def lantern(m, p, k=1.0):
    """A miner's lamp, long out."""
    m.rope([p, p - UP * 0.5 * k], 0.02 * k, {}, IRON, seg=4)
    c = p - UP * 0.86 * k
    m.loft([Ring(c + UP * h * k, r * k, r * k, {}, color=q) for h, r, q in ((-0.02, 0.17, IRON), (0.05, 0.17, IRON), (0.06, 0.12, SOOT), (0.28, 0.12, SOOT), (0.29, 0.18, IRON), (0.4, 0.05, IRON_PALE))], IRON, 7)
    for i in range(4):
        a = TAU * i / 4
        o = Vector((math.cos(a), math.sin(a), 0)) * 0.15 * k
        m.limb(c + o, c + o + UP * 0.3 * k, [0.014 * k, 0.014 * k], {}, IRON_PALE, seg=4)


def frame(m, x, y, z, w, seed):
    """Pit props across the way: two legs outside the ground, a cap, braces; the mountain has leaned on every one."""
    tall = 5.6 + 0.4 * noise(seed, 1)
    a, b = z - w / 2, z + w / 2
    skew = 0.5 * noise(seed * 1.7, 2)
    beam(m, (x + skew, y - 1.6, a), (x, y + tall, a + 0.3), 0.55, WOOD, seed, bands=(0.35, 0.86))
    beam(m, (x - skew, y - 1.6, b), (x, y + tall - 0.3, b - 0.3), 0.55, WOOD_PALE, seed + 1, bands=(0.35, 0.86))
    if seed == 2:
        # Snapped: one half still up, the other hangs.
        beam(m, (x, y + tall + 0.2, a - 0.6), (x + 0.2, y + tall - 0.1, a + w * 0.5), 0.6, WOOD, 5, bands=(0.1,))
        beam(m, (x, y + tall - 0.2, b + 0.5), (x + 0.6, y + tall - 1.5, b - w * 0.33), 0.6, WOOD, 6, bands=(0.15,))
    else:
        beam(m, (x, y + tall + 0.25, a - 0.8), (x, y + tall - 0.05, b + 0.8), 0.6, WOOD, seed + 2, bands=(0.08, 0.5, 0.92))
    for s, end in ((1, a), (-1, b)):
        beam(m, (x, y + tall - 2.0, end + s * 0.2), (x, y + tall - 0.1, end + s * 2.2), 0.32, WOOD_PALE, seed + 3)
    lantern(m, at(x, y + tall - 0.3, a + 2.7), 1.3)
    lantern(m, at(x + 0.1, y + tall - (1.0 if seed == 2 else 0.4), b - 3.2), 1.1)


def ladder(m, a, b):
    p, q = at(*a), at(*b)
    axis = (q - p).normalized()
    side = axis.cross(Vector((0, 1, 0.2))).normalized()
    for s in (-0.38, 0.38):
        m.limb(p + side * s, q + side * s, [0.07, 0.06, 0.065], {}, WOOD_PALE, seg=5)
    for i in range(1, int((q - p).length / 0.5)):
        if noise(i * 2.3 + a[0], 6) > -0.6:
            c = p + axis * i * 0.5
            m.limb(c - side * 0.45, c + side * 0.45, [0.045, 0.045], {}, WOOD, seg=4)


def cart(m, x, y, z, r):
    """The last load, tipped over where it stood."""
    c, tip = at(x - 0.1, y + 0.62, z - 0.1), -0.9
    u, v, w = Vector((math.cos(tip), 0, math.sin(tip))), Vector((0, 1, 0)), Vector((-math.sin(tip), 0, math.cos(tip)))
    for s in (-1, 1):
        m.box(c + v * s * 0.62, (1.15, 0.09, 0.95), {}, IRON, axes=(u, v, w))
        m.box(c + u * s * 0.56, (0.09, 1.2, 0.95), {}, mix(IRON, IRON_PALE, 0.3), axes=(u, v, w))
        m.box(c + v * s * 0.68 + w * 0.46, (1.3, 0.1, 0.12), {}, IRON_PALE, axes=(u, v, w))
        for e in (-0.36, 0.36):
            h = c - w * 0.6 + u * e + v * s * 0.5
            m.loft([Ring(h + v * d, 0.24, 0.24, {}, u, w) for d in (-0.05, 0.05)], IRON_PALE, 9)
    m.box(c - w * 0.44, (1.15, 1.2, 0.1), {}, IRON, axes=(u, v, w))
    for i in range(7):
        a = i * 1.7
        p = at(x + 0.75 + 0.35 * noise(i, 1), y + 0.1, z + 0.55 * noise(i, 2))
        crystal(m, p, (math.cos(a), math.sin(a), 0.5 + 0.4 * noise(i, 3)), 0.14, 0.62 + 0.2 * noise(i, 4), 200 + i, sides=5)


def prop(m, x, y, z, r):
    """A lone pit prop on a crib of sleepers."""
    for j in range(3):
        for s in (-0.38, 0.38):
            axes = ((1, 0, 0), (0, 1, 0), UP) if j % 2 else ((0, 1, 0), (-1, 0, 0), UP)
            off = Vector((0, s, 0)) if j % 2 else Vector((s, 0, 0))
            m.box(at(x, y + 0.12 + j * 0.24, z) + off * r * 1.1, (r * 1.7, 0.26, 0.23), {}, mix(WOOD, WOOD_PALE, 0.3 * j), axes=axes)
    beam(m, (x, y + 0.6, z), (x + 0.3, y + 6.4, z + 0.2), 0.62, WOOD, 40, bands=(0.12, 0.5))
    beam(m, (x - 1.7, y + 6.3, z - 0.3), (x + 2.2, y + 6.7, z + 0.5), 0.5, WOOD_PALE, 41)
    lantern(m, at(x - 1.2, y + 6.2, z - 0.2), 1.4)


def rim(still, level, floors, wedged):
    """Boulders and stunted ore where the ground stops. Those round the hollow go down with the piece they lie on."""
    whole, rnd = unary_union([f.buffer(0.02) for f in floors]), random.Random(4)
    for poly, floor in zip(floors, level['floors']):
        d, line = 0.0, poly.exterior
        while d < line.length:
            p, step = line.interpolate(d), rnd.uniform(0.9, 1.7)
            d += step
            q = line.interpolate(d % line.length)
            n = Vector((q.y - p.y, p.x - q.x)).normalized()
            s = -1 if poly.contains(Point(p.x + n[0] * 0.3, p.y + n[1] * 0.3)) else 1
            x, z = p.x + n[0] * 0.38 * s, p.y + n[1] * 0.38 * s
            if whole.contains(Point(p.x + n[0] * 0.6 * s, p.y + n[1] * 0.6 * s)) or noise(p.x * 0.45 + p.y * 0.3, 7) < -0.2:
                continue
            m = min(wedged, key=lambda w: w[0].distance(p))[1] if floor is level['floors'][-1] else still
            y, r = height(floor, p.x, p.y), rnd.uniform(0.36, 0.62)
            lump(m, at(x, y + 0.04, z), r, int(d * 10), mix(WALL, ROCK_PALE, rnd.uniform(0, 0.4)), 0.95)
            if rnd.random() < 0.2:
                crystal(m, at(x, y + 0.2, z), (n[0] * s * 0.5, -n[1] * s * 0.5, 1), 0.13, rnd.uniform(0.6, 1.1), int(d * 31), sides=5)


def beams(m):
    """Ore grown right across the dark, as thick as a tower."""
    far = (ABYSS, DEEP, mix(DEEP, VIOLET, 0.75))
    for i, (a, b, r) in enumerate((
            ((-36, -20, 8), (-15, 27, 42), 1.9), ((27, -24, 38), (17.5, 22, 13), 1.6), ((-30, 15, 12), (24, 25, 36), 1.7), ((14, -22, 52), (-10, 24, 41), 2.1), ((-24, -16, -22), (-13, 24, 1), 1.5),
            ((16, -18, -28), (-6, 20, -21), 1.7), ((40, -12, -24), (25, 25, -17.5), 1.4), ((40, -16, 8), (21, 18, 3), 1.7), ((18, 14.5, -24), (0, 19, 8), 1.2), ((-38, -26, 30), (-22, 8, 24), 1.3), ((22, -30, 16), (19, 3, 30), 1.1), ((-14, -28, 2), (-21, 5, 6), 1.2))):
        p, q = at(*a), at(*b)
        crystal(m, p, q - p, r, (q - p).length, 300 + i, far)
        # Lesser ones grown from its side.
        axis = (q - p).normalized()
        for j in range(3):
            k = 0.35 + 0.17 * j + 0.05 * noise(i + j, 2)
            out = axis.cross(Vector((noise(i * 3 + j, 1), noise(i * 3 + j, 2), 0.4))).normalized()
            crystal(m, p.lerp(q, k) + out * r * 0.4, axis * 0.7 + out, r * 0.34, r * (2.0 + 0.8 * noise(j + i, 5)), 340 + i * 4 + j, far, 5)


def shell(m):
    """The split geode the hollow lies in: thick rock outside, a pale band, and teeth of ore all over the inside."""
    c, radius = at(HEART[0], 1.0, HEART[1]), 24.0
    def on(a, h, r):
        return c + Vector((math.sin(a) * math.cos(h), -math.cos(a) * math.cos(h), math.sin(h))) * r
    # Angles from straight ahead (away from the slide); what lies between them has broken off.
    for s, (a0, a1, low, top) in enumerate(((-2.45, -1.5, -0.75, 0.5), (-1.28, -0.5, -0.8, 0.95), (-0.32, 0.5, -0.7, 0.62), (0.72, 1.3, -0.85, 1.05), (1.52, 2.2, -0.7, 0.42))):
        nu, nv = max(5, int((a1 - a0) / 0.13)), 8
        roof = lambda i, s=s, top=top: top * (1 + 0.3 * noise(i * 0.9, 20 + s))
        inner = lambda i, j: on(a0 + (a1 - a0) * i / nu + 0.05 * noise(j * 1.1, s) * (1 if i in (0, nu) else 0), low + (roof(i) - low) * j / nv, radius * (1 + 0.012 * noise(i * 0.5 + j * 0.4, s)))
        outer = lambda i, j: c + (inner(i, j) - c) * (1.15 + 0.05 * noise(i * 0.8 + j * 1.7, 30 + s))
        for i in range(nu):
            for j in range(nv):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                tone = mix(WALL, DEEP, 0.36 + 0.14 * noise(i * 0.5 + j * 0.35, s))
                m.face(*[m.vert(inner(*p), tone, {}) for p in q])
                m.face(*[m.vert(outer(*p), mix(WALL, ROCK_DARK, 0.5 + 0.4 * noise(i + j * 1.3, 9)), {}) for p in reversed(q)])
        # The broken edge shows how it is made: ore, a pale skin, rock.
        ring = [(i, nv) for i in range(nu + 1)] + [(nu, j) for j in range(nv - 1, -1, -1)] + [(i, 0) for i in range(nu - 1, -1, -1)] + [(0, j) for j in range(1, nv + 1)]
        for p, q in zip(ring, ring[1:]):
            for k0, k1, paint, glow in ((0, 0.22, VIOLET, 1), (0.22, 0.4, BAND, 0), (0.4, 1, ROCK, 0)):
                quad = [inner(*p).lerp(outer(*p), k0), inner(*q).lerp(outer(*q), k0), inner(*q).lerp(outer(*q), k1), inner(*p).lerp(outer(*p), k1)]
                m.face(*[m.vert(v, paint, {}, glow) for v in quad])
        rnd = random.Random(50 + s)
        for n in range(int((a1 - a0) * 15)):
            i, j = rnd.randrange(nu), rnd.randrange(nv)
            p = (inner(i, j) + inner(i + 1, j + 1)) * 0.5
            to, big = (c - p).normalized(), rnd.uniform(0.7, 1.7) ** 1.5
            u = to.cross(UP).normalized()
            v = to.cross(u)
            # They grow in fans, out of one root, and never straight at whoever stands in the middle.
            crystal(m, p - to * 0.6, to + UP * 0.55, 0.42 * big, 3.0 * big, 500 + s * 60 + n, (DEEP, mix(DEEP, VIOLET, 0.6), VIOLET), 6, shine=0.4)
            for q in range(5):
                a = TAU * q / 5 + rnd.random()
                out = u * math.cos(a) + v * math.sin(a)
                crystal(m, p - to * 0.4 + out * 0.4 * big, to * 0.5 + out, 0.24 * big * rnd.uniform(0.7, 1.2), 1.5 * big * rnd.uniform(0.7, 1.3), 900 + s * 400 + n * 6 + q, (ABYSS, DEEP, VIOLET), 5, shine=0.3)


def walls(m, ore=True):
    """The mountain itself, far off on every side, in folds, with ore in the folds."""
    n, rows = 52, ((-34, 0.96), (-14, 1.0), (0, 1.04), (11, 1.0), (21, 0.86), (30, 0.6), (35, 0.3))
    def on(i, j):
        a, (y, k) = TAU * i / n, rows[j]
        r = 52 * k * (1 + 0.13 * noise((i % n) * 0.75, 3) + 0.06 * noise((i % n) * 2.1 + j * 3, 5))
        return at(5 + math.sin(a) * r, y + 2.5 * noise((i % n) * 0.8 + j, 6), 9 + math.cos(a) * r)
    for i in range(n):
        for j in range(len(rows) - 1):
            paint = mix(WALL, ROCK_DARK, 0.35 + 0.35 * noise(i * 1.3 + j * 2.7, 8))
            m.face(*[m.vert(p, paint, {}) for p in (on(i + 1, j), on(i, j), on(i, j + 1), on(i + 1, j + 1))])
        if ore and i % 3 == 0:
            p = on(i, 1 + (i // 3) % 3)
            to = at(5, 6, 9) - p
            for q in range(3):
                crystal(m, p, to.normalized() + Vector((0.6 * noise(i + q, 1), 0.6 * noise(i + q, 2), 0.7 * noise(i + q, 3) + 0.3)), 0.8 + 0.4 * noise(i, q), 6 + 3 * noise(i + q, 4), 700 + i * 3 + q, (ABYSS, DEEP, DEEP), 5)
