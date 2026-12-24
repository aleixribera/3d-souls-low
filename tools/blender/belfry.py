"""The Belfry: ledges and stairs round the shaft the bell fell down, the broken wall of arches, and the bell floor."""
import math
import random

from mathutils import Vector

from kit import TAU, hexa, mix, noise, save_scene
from stone import Model, Point, Polygon, affinity, arch, at, bell, beam, candles, column, height, load, parts, paved, ragged, rubble, stairs, unary_union

STONE, PALE, ROCK = hexa('#5a6270'), hexa('#858c97'), hexa('#363c48')
WALL = hexa('#4a5261')
WOOD, IRON, BRONZE, VERDIGRIS = hexa('#5b4030'), hexa('#3d444f'), hexa('#8a6431'), hexa('#4d6a62')
ROPE, RED, RED_DARK = hexa('#9b8558'), hexa('#a8261a'), hexa('#5d130e')
WAX, FLAME, CORE = hexa('#d9cba6'), hexa('#ff8a2a'), hexa('#ffe08a')
PAVING = (STONE, PALE, ROCK)
CENTRE = (4.0, 2.0)


def build(look=False):
    level = load('belfry')
    floors = [Polygon(f['points']) for f in level['floors']]
    still = Model('still')
    marks = {}

    def lamp(x, y, z, count=7, seed=0, **k):
        candles(still, x, y, z, count, seed, WAX, FLAME, CORE, **k)
        marks[f'lamp_{len(marks)}'] = at(x, y + 0.7, z)

    for i, (floor, poly) in enumerate(zip(level['floors'], floors)):
        if 'sx' in floor or 'sz' in floor:
            stairs(still, floor, poly, PAVING, i + 1)
        elif i < len(floors) - 1:
            paved(still, floor, poly, PAVING, i + 1, turn=(0.3, 0, -0.25, 0, 0.5, 0)[i], under=2.6)
    # The bell floor comes apart: a piece for each hole the Sexton makes, and big pieces for the end.
    last, pieces = level['floors'][-1], []
    ground = floors[-1]
    holes = [p for p in level['posts'] if p['r'] > 1.4]
    centre = next(p for p in holes if 'phase' not in p)
    ground = ground.difference(ragged(centre['x'], centre['z'], centre['r'] * 1.02, 3))
    for i, p in enumerate(x for x in holes if 'phase' in x):
        hole = ragged(p['x'], p['z'], p['r'] * 1.02, 11 + i)
        m = Model(f'break_{p["phase"]}_{i}')
        paved(m, last, ground.intersection(hole).buffer(-0.01), PAVING, 40 + i, size=0.8, under=1.6)
        pieces.append(m)
        ground = ground.difference(hole)
    for i, wedge in enumerate(wedges(ground, (centre['x'], centre['z']))):
        m = Model(f'fall_{i}')
        for j, q in enumerate(parts(wedge)):
            paved(m, last, q, PAVING, 60 + i * 3 + j, size=1.05, turn=0.2 + i * 0.5, under=2.2)
        pieces.append(m)

    # Columns stand exactly where the rules say something solid is.
    for i, p in enumerate(p for p in level['posts'] if p['r'] < 1.4):
        y = next(height(f, p['x'], p['z']) for f, g in zip(level['floors'], floors) if g.contains(Point(p['x'], p['z'])))
        column(still, p['x'], y, p['z'], p['r'] * 0.76, (3.4, 1.7, 4.6, 2.1)[i % 4], WALL, i + 5)
        rubble(still, p['x'], y, p['z'], p['r'] * 1.9, 5, STONE, i, 0.26)

    shaft(still)
    frame(still, marks)
    for x, y, z, n, s in ((-23.6, 11, -27.0, 9, 1), (-17.0, 11, -30.8, 6, 2), (-22.9, 7, -11.6, 8, 3), (-13.4, 7, -10.4, 7, 4), (-23.1, 7, -4.3, 6, 5),
                          (-22.6, 4.4, 6.0, 8, 6), (-12.0, 4.4, 9.8, 7, 7), (-14.6, 4.4, 16.8, 9, 8)):
        lamp(x, y, z, n, s)
    # Round the bell floor's rim the candles are the ringers' own: a ring of small lights, thickest by the stair.
    for i, (x, z) in enumerate(((1.4, 12.6), (1.6, 22.6), (10.2, 5.4), (23.4, 9.8), (24.8, 22.6), (17.6, 29.6), (8.0, 28.6))):
        lamp(x, 0, z, 10, 20 + i, spread=0.5)
        rubble(still, x, 0, z, 0.7, 3, STONE, 80 + i, 0.24)
    edges(still, level, floors)
    # Under everything: one still water of light, where the bell went.
    save_scene('belfry', [still] + pieces, marks, reach=2.0)


def wedges(poly, c, count=11):
    """Cuts a floor into cracked wedges about a point."""
    rnd = random.Random(9)
    cuts = sorted(TAU * i / count + rnd.uniform(-0.18, 0.18) for i in range(count))
    out = []
    for i, a in enumerate(cuts):
        b = cuts[(i + 1) % count] + (TAU if i == count - 1 else 0)
        mid = (a + b) / 2
        fan = Polygon([c, (c[0] + math.cos(a) * 40, c[1] + math.sin(a) * 40), (c[0] + math.cos(mid) * 60, c[1] + math.sin(mid) * 60), (c[0] + math.cos(b) * 40, c[1] + math.sin(b) * 40)])
        cut = poly.intersection(fan)
        ring = Point(c).buffer(rnd.uniform(5.2, 7.4))
        out += [cut.intersection(ring), cut.difference(ring)] if i % 2 else [cut]
    return [w for w in out if w.area > 0.2]


def shaft(m):
    """The tower's wall: tall arches in a ring, whole on the far side, bitten away towards the storm."""
    count, radius = 22, 43
    for i in range(count):
        a = TAU * i / count
        x, z = CENTRE[0] + math.sin(a) * radius, CENTRE[1] + math.cos(a) * radius
        torn = max(0.0, noise(i * 0.7, 4)) * 1.4
        tall = 13 + 5 * noise(i * 0.55, 8)
        arch(m, x, z, a, 9.4, tall, 6.5, 2.6, WALL, -34, i, broken=min(1.0, torn), thick=2.3)
        # The course below the arches: a gallery walked by no one.
        if i % 2:
            continue
        for y in (-9, -21):
            m.box(at(x * 0.985, y, z * 0.985), (12.4, 3.4, 1.0), {}, mix(WALL, (0, 0, 0), 0.25), axes=((math.cos(a), math.sin(a), 0), (math.sin(a), -math.cos(a), 0), (0, 0, 1)))
    # Red cloth, torn, down a few of the piers.
    for i in (1, 4, 6, 9, 13, 16, 19):
        a = TAU * (i + 0.5) / count
        x, z = CENTRE[0] + math.sin(a) * (radius - 1.7), CENTRE[1] + math.cos(a) * (radius - 1.7)
        side = Vector((math.cos(a), math.sin(a), 0))
        top, long = 12 + 2 * noise(i, 2), 13 + 5 * noise(i, 3)
        prev = None
        for j in range(8):
            k = j / 7
            c = at(x, top - long * k, z)
            w = 1.25 - 0.25 * k + 0.2 * noise(j + i, 6)
            row = [m.vert(c - side * w + Vector((0, 0, noise(j * 2 + i, 1) * (0.9 if j == 7 else 0))), mix(RED, RED_DARK, k), {}), m.vert(c + side * w, mix(RED, RED_DARK, k), {})]
            if prev:
                m.face(prev[0], prev[1], row[1], row[0])
                m.face(prev[1], prev[0], row[0], row[1])
            prev = row


def frame(m, marks):
    """The great timber frame over the bell floor, torn open by what fell through it, and the bells that stayed."""
    y = 10.5
    for x in (2.5, 24.5):
        beam(m, (x, y, -6), (x, y, 37), 1.15, WOOD, int(x), bands=(0.2, 0.42, 0.62, 0.85))
    beam(m, (-3, y + 1.1, 7.5), (30, y + 1.1, 7.0), 1.0, WOOD, 3, bands=(0.25, 0.8))
    beam(m, (-3, y + 1.1, 27.0), (9.6, y + 1.2, 27.4), 1.0, WOOD, 4, bands=(0.5,))
    beam(m, (18.2, y + 0.3, 27.6), (30, y + 1.1, 27.5), 1.0, WOOD, 5, bands=(0.6,))
    beam(m, (9.8, y + 1.0, 27.3), (11.8, y - 3.4, 25.6), 0.9, WOOD, 6)
    beam(m, (4, y + 5.4, 5), (12, y + 1.4, 16.0), 0.7, WOOD, 7)
    for x in (2.5, 24.5):
        for z in (-3.5, 34.5):
            beam(m, (x, y - 0.4, z), (x, -20, z), 1.3, WOOD, int(x + z), bands=(0.1, 0.3))
        beam(m, (x, y - 0.5, 1.5), (x, y - 5.0, -3.2), 0.7, WOOD, 11)
        beam(m, (x, y - 0.5, 30), (x, y - 5.0, 34), 0.7, WOOD, 12)
    # Lesser bells, still hung; one cracked.
    for i, (x, z, r, drop, tilt, gap) in enumerate(((5.6, 7.4, 0.95, 1.5, (0.05, 0, 1), None), (21.0, 7.2, 1.25, 1.9, (-0.09, 0.03, 1), (0.3, 1.1)), (26.6, 27.4, 1.05, 1.4, (0.06, -0.04, 1), None), (3.0, 27.2, 0.8, 2.3, (0.0, 0.08, 1), None))):
        top = at(x, y + 0.6 - drop, z)
        m.rope([at(x, y + 1.0, z), at(x, y + 0.6 - drop * 0.5, z), top], 0.07, {}, ROPE, seg=5)
        bell(m, top, r, r * 1.5, BRONZE if i % 2 else VERDIGRIS, tilt, gap=gap)
        m.limb(top - Vector((0, 0, r * 0.4)), top - Vector((0, 0, r * 1.7)), [0.04, 0.05, 0.14, 0.05], {}, IRON, seg=6)
    # Cut ropes where the great bell hung, straight over the hole.
    rnd = random.Random(2)
    for i in range(9):
        a = TAU * i / 9
        x, z = 13.4 + math.cos(a) * rnd.uniform(1.0, 3.6), 17.4 + math.sin(a) * rnd.uniform(1.0, 3.6)
        long = rnd.uniform(2.5, 5.2)
        m.rope([at(x + 0.12 * noise(j + i, 3), y + 3.5 - long * j / 6, z + 0.12 * noise(j + i, 5)) for j in range(7)], 0.055, {}, ROPE, seg=5)
    beam(m, (2.5, y + 3.3, 13.5), (24.5, y + 3.9, 13.0), 0.8, WOOD, 21, bands=(0.4, 0.6))
    beam(m, (2.5, y + 3.3, 21.4), (24.5, y + 3.6, 21.8), 0.8, WOOD, 22, bands=(0.4, 0.6))


def edges(m, level, floors):
    """Broken parapet along the outer rims: it marks where the ground stops without a wall anywhere."""
    whole = unary_union([f.buffer(0.02) for f in floors])
    rnd = random.Random(4)
    for floor, poly in zip(level['floors'], floors):
        line = poly.exterior
        d = 0.0
        while d < line.length:
            long = rnd.uniform(0.7, 1.5)
            p, q = line.interpolate(d), line.interpolate(min(line.length, d + long))
            d += long + 0.05
            mid = line.interpolate(d - long / 2)
            n = Vector((q.y - p.y, -(q.x - p.x)))
            n = Vector((n[0], n[1])).normalized()
            out = 1 if not poly.contains(Point(mid.x + n[0] * 0.3, mid.y + n[1] * 0.3)) else -1
            # Only where nothing lies beyond, and not everywhere.
            if whole.contains(Point(mid.x + n[0] * 0.5 * out, mid.y + n[1] * 0.5 * out)) or noise(mid.x * 0.45 + mid.y * 0.3, 7) < -0.12:
                continue
            y = height(floor, mid.x, mid.y)
            tall = 0.55 + 0.4 * noise(d * 0.6, 3)
            t = math.atan2(-(q.y - p.y), q.x - p.x)
            m.box(at(mid.x + n[0] * 0.18 * out, y + tall / 2 - 0.25, mid.y + n[1] * 0.18 * out), (long, 0.4, tall + 0.5), {}, mix(WALL, PALE, rnd.uniform(0, 0.35)),
                  axes=((math.cos(t), math.sin(t), 0), (-math.sin(t), math.cos(t), 0), (0, 0, 1)), taper=rnd.uniform(0.88, 0.98))
