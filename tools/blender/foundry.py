"""The Foundry: a black iron works round the pit where the bell was cast, with the furnaces still lit and nobody at them."""
import math
import random

from mathutils import Vector

from kit import TAU, Ring, hexa, mix, noise, save_scene
from stone import Model, Point, Polygon, at, beam, bell, edges, height, load, parts, paved, ragged, rubble, slab, stairs, wedges

BRICK, PALE, ROCK, WALL = hexa('#443d46'), hexa('#6f6568'), hexa('#1d1a20'), hexa('#322d36')
IRON, IRON_PALE, IRON_DARK, BRONZE, CLAY = hexa('#3c3b44'), hexa('#74757f'), hexa('#1c1b21'), hexa('#a07c42'), hexa('#7d6350')
GOLD, HOT, CORE, SOOT = hexa('#ffb340'), hexa('#ff8d1c'), hexa('#fff0c0'), hexa('#0d0b0e')
PAVING = (BRICK, PALE, ROCK)
PIT = (6.0, 22.0)
UP = Vector((0, 0, 1))


def build(look=False):
    level = load('foundry')
    floors = [Polygon(f['points']) for f in level['floors']]
    still, marks = Model('still'), {}

    def brazier(x, y, z, seed=0, k=1.0):
        """A ladle on three legs, still full."""
        for i in range(3):
            a = TAU * i / 3 + seed
            still.limb(at(x + math.cos(a) * 0.42 * k, y, z + math.sin(a) * 0.42 * k), at(x + math.cos(a) * 0.2 * k, y + 0.62 * k, z + math.sin(a) * 0.2 * k), [0.045 * k, 0.05 * k], {}, IRON, seg=5)
        c = at(x, y + 0.5 * k, z)
        still.loft([Ring(c + UP * h * k, r * k, r * k, {}, color=p) for h, r, p in ((0, 0.16, IRON_DARK), (0.08, 0.27, IRON), (0.36, 0.34, IRON), (0.37, 0.39, IRON_PALE), (0.45, 0.39, IRON_PALE), (0.45, 0.31, SOOT), (0.38, 0.3, SOOT))], IRON, 10)
        still.loft([Ring(c + UP * h * k, r * k, r * k, {}, color=p) for h, r, p in ((0.39, 0.31, GOLD), (0.4, 0.2, CORE))], GOLD, 10, caps=(False, True), glow=1)
        flames(still, c + UP * 0.38 * k, 0.17 * k, 5, seed)
        marks[f'lamp_{len(marks)}'] = at(x, y + 1.35 * k, z)

    for i, (floor, poly) in enumerate(zip(level['floors'], floors)):
        if 'sx' in floor or 'sz' in floor:
            stairs(still, floor, poly, PAVING, i + 1)
        elif i < len(floors) - 1:
            paved(still, floor, poly, PAVING, i + 1, turn=(0.12, 0, -0.06, 0)[i], under=1.6, size=0.8)
    pieces = pit(level, floors[-1], still)
    for x0, z0, x1, z1, y in ((-30, -8, -18, -9.4, 8), (-8.6, -12, 12, -12.4, 5), (-8.6, -5.2, 12.4, -5.6, 5)):
        rail(still, x0, z0, x1, z1, y)

    solids = [p for p in level['posts'] if 'phase' not in p]
    for i, p in enumerate(solids):
        y = next(height(f, p['x'], p['z']) for f, g in zip(level['floors'], floors) if g.contains(Point(p['x'], p['z'])))
        if i < 2:
            stack(still, p['x'], y, p['z'], p['r'] * 0.8, (3.2, 2.1)[i], i)
        elif i < 4:
            mould(still, p['x'], y, p['z'], p['r'] * 0.95, i)
        else:
            crane(still, p['x'], p['z'], p['r'] * 0.72, i, marks)
        rubble(still, p['x'], y, p['z'], p['r'] * 1.8, 4, BRICK, i, 0.24)

    for i, (x, y, z) in enumerate(((-29.0, 8, -11.6), (-22.4, 8, -4.2), (-18.4, 8, -12.4), (-8.0, 5, -13.0), (-1.6, 5, -2.4), (7.0, 5, -14.4), (12.4, 5, -6.0), (2.8, 0, 9.6))):
        brazier(x, y, z, i)
    for i, (x, z) in enumerate(((14.8, 9.6), (21.2, 19.4), (18.8, 31.0), (6.0, 35.2), (-5.4, 31.0), (-8.6, 20.6), (-3.6, 10.8))):
        brazier(x, 0, z, 20 + i, 1.15)
        rubble(still, x, 0, z, 0.9, 3, BRICK, 80 + i, 0.26)
    edges(still, level, floors, WALL, PALE)
    furnaces(still)
    bridge(still)
    save_scene('foundry', [still] + pieces, marks, reach=2.0)


def flames(m, c, r, count, seed):
    for i in range(count):
        a = TAU * i / count + seed
        p = c + Vector((math.cos(a) * r, math.sin(a) * r, 0))
        tall = r * (1.6 + 1.9 * abs(noise(i * 1.7 + seed, 6)))
        m.limb(p, p + Vector((math.cos(a + 1) * r * 0.5, math.sin(a + 1) * r * 0.5, tall)), [r * 0.3, r * 0.52, r * 0.3, 0.004], {}, HOT if i % 2 else GOLD, seg=5, bow=(math.cos(a) * r * 0.25, math.sin(a) * r * 0.25, 0), glow=1)
    m.limb(c, c + UP * r * 1.7, [r * 0.5, r * 0.6, r * 0.3, 0.004], {}, CORE, seg=6, glow=1)


def pit(level, ground, still):
    """The casting floor. Two plates lie over live metal, and lift away in the second half; all of it goes in the end."""
    last, pieces = level['floors'][-1], []
    for i, p in enumerate(p for p in level['posts'] if 'phase' in p):
        hole = ragged(p['x'], p['z'], p['r'] * 1.02, 31 + i)
        m = Model(f'break_{p["phase"]}_{i}')
        paved(m, last, ground.intersection(hole).buffer(-0.01), PAVING, 40 + i, size=0.7, under=1.4)
        pieces.append(m)
        ground = ground.difference(hole)
        # What was under it all along.
        slab(still, hole.buffer(0.25), lambda x, z: -0.5, 0.1, HOT)
        c = at(p['x'], -0.46, p['z'])
        still.loft([Ring(c + UP * h, r, r, {}, shape=lambda a, i=i: 1 + 0.12 * noise(a * 2.5, i), color=q) for h, r, q in ((0, p['r'] * 1.05, HOT), (0.01, p['r'] * 0.85, GOLD), (0.02, p['r'] * 0.5, CORE))], GOLD, 14, caps=(False, True), glow=1)
    for i, wedge in enumerate(wedges(ground, PIT)):
        m = Model(f'fall_{i}')
        for j, q in enumerate(parts(wedge)):
            paved(m, last, q, PAVING, 60 + i * 3 + j, size=0.95, turn=0.1 + i * 0.35, under=2.0)
        pieces.append(m)
    return pieces


def rail(m, x0, z0, x1, z1, y):
    """The track the ladles ran on."""
    n = int(math.hypot(x1 - x0, z1 - z0) / 1.1)
    dx, dz = (x1 - x0) / n, (z1 - z0) / n
    long = math.hypot(dx, dz)
    axis, side = Vector((dx, -dz, 0)) / long, Vector((dz, dx, 0)) / long
    for i in range(n):
        c = at(x0 + dx * (i + 0.5), y + 0.012, z0 + dz * (i + 0.5))
        m.box(c, (0.2, 1.35, 0.05), {}, IRON_DARK, axes=(axis, side, UP))
        for s in (-0.45, 0.45):
            m.box(c + side * s + UP * 0.035, (long, 0.08, 0.06), {}, IRON_PALE, axes=(axis, side, UP))


def stack(m, x, y, z, r, h, seed):
    """A broken flue: riveted rings, torn off at the top."""
    rings = [Ring(at(x, y - 0.1, z), r * 1.3, r * 1.3, {}), Ring(at(x, y + 0.3, z), r * 1.3, r * 1.3, {}), Ring(at(x, y + 0.32, z), r, r, {}),
             Ring(at(x, y + h, z), r, r, {}, lift=lambda a: 0.5 * noise(a * 2.2, seed)), Ring(at(x, y + h - 0.4, z), r * 0.86, r * 0.86, {}, color=SOOT)]
    m.loft(rings, IRON, 12, caps=(True, False))
    for i in range(1, int(h / 0.7)):
        m.loft([Ring(at(x, y + 0.3 + i * 0.7 + d, z), r * 1.07, r * 1.07, {}) for d in (-0.06, 0.06)], IRON_PALE, 12)


def mould(m, x, y, z, r, seed):
    """The clay a smaller bell was cast in, strapped with iron; one was never opened, one has cracked and shows its bell."""
    m.box(at(x, y + 0.1, z), (r * 2.2, r * 2.2, 0.24), {}, IRON_DARK)
    out = ((0.2, 1.0), (0.32, 1.0), (0.6, 0.86), (1.2, 0.72), (1.9, 0.62), (2.15, 0.5), (2.25, 0.22), (2.5, 0.2))
    m.loft([Ring(at(x, y + h * r, z), r * w, r * w, {}, shape=lambda a: 1 + 0.03 * noise(a * 5, seed)) for h, w in out], CLAY if seed == 2 else BRONZE, 14)
    for h, w in ((0.45, 0.95), (1.0, 0.79), (1.6, 0.68)):
        m.loft([Ring(at(x, y + (h + d) * r, z), r * w, r * w, {}) for d in (-0.05, 0.05)], IRON, 14)
    for i in range(4):
        a = TAU * i / 4 + 0.6
        m.limb(at(x + math.cos(a) * r * 1.02, y + 0.25, z + math.sin(a) * r * 1.02), at(x + math.cos(a) * r * 0.66, y + 1.95 * r, z + math.sin(a) * r * 0.66), [0.05, 0.05], {}, IRON, seg=4)


def crane(m, x, z, r, seed, marks):
    """An iron mast from floor to dark, with an arm that holds a ladle out over the drop. It pours still."""
    out = 1 if x > PIT[0] else -1
    m.loft([Ring(at(x, y, z), w, w, {}) for y, w in ((-0.1, r * 1.45), (0.5, r * 1.45), (0.55, r), (13, r * 0.8))], IRON, 8)
    for y in (1.6, 3.2, 5.4, 7.6, 9.8):
        m.loft([Ring(at(x, y + d, z), r * 1.12, r * 1.12, {}) for d in (-0.1, 0.1)], IRON_PALE, 8)
    tip = (x + out * 13, 11.6, z + 2)
    beam(m, (x - out * 4, 11.6, z - 0.6), tip, 0.7, IRON_PALE, seed)
    beam(m, (x, 7.6, z), (x + out * 7, 11.3, z + 1.1), 0.45, IRON_PALE, seed + 1)
    ladle(m, x + out * 12.4, 8.4, z + 1.9, 1.5, -out * 0.55, seed)
    for s in (-1, 1):
        m.rope([at(tip[0] - out * 0.6, 11.4, tip[2]), at(x + out * 12.4, 8.6, z + 1.9 + s * 1.6)], 0.07, {}, IRON, seg=5)


def ladle(m, x, y, z, r, tip, seed):
    """A great bucket, tilted, with a rope of metal running out of it into the deep."""
    axis = Vector((math.sin(tip), 0, math.cos(tip)))
    u, v = Vector((math.cos(tip), 0, -math.sin(tip))), Vector((0, 1, 0))
    c = at(x, y, z)
    m.loft([Ring(c + axis * h * r, w * r, w * r, {}, u, v, color=p) for h, w, p in ((-0.9, 0.6, IRON), (-0.8, 0.8, IRON), (0.75, 1.0, IRON), (0.76, 1.1, IRON_PALE), (0.95, 1.1, IRON_PALE), (0.95, 0.92, SOOT), (0.7, 0.9, SOOT))], IRON, 14)
    m.loft([Ring(c + axis * h * r, w * r, w * r, {}, u, v, color=p) for h, w, p in ((0.72, 0.92, GOLD), (0.73, 0.6, CORE))], GOLD, 14, caps=(False, True), glow=1)
    side = 1 if tip > 0 else -1
    lip = c + axis * r * 0.92 + u * side * r * 0.95
    m.rope([lip + Vector((-side * 0.4, 0, 0.12)), lip + Vector((side * 0.15, 0, 0)), lip + Vector((side * 0.45, 0, -0.9)), lip + Vector((side * 0.62, 0, -4)), lip + Vector((side * 0.7, 0, -14)), lip + Vector((side * 0.7, 0, -34))], 0.26, {}, GOLD, seg=6, twist=False)
    n = 36
    for i in range(1, n + 1):
        m.glow[-i] = 1
        if i % 6 in (1, 2):
            m.c[-i] = CORE


def furnaces(m):
    """A ring of blast furnaces, tall as churches, their mouths open; pipes and gantries run between them into the dark."""
    count, radius = 11, 44
    spots = []
    for i in range(count):
        a = TAU * (i + 0.35) / count
        x, z = 2 + math.sin(a) * radius * (1 + 0.08 * noise(i, 3)), 6 + math.cos(a) * radius * (1 + 0.08 * noise(i, 5))
        spots.append((x, z, a))
        r, tall = 5.6 + 0.9 * noise(i * 1.3, 2), 22 + 6 * noise(i * 0.9, 7)
        paint = mix(WALL, IRON_DARK, 0.25 + 0.25 * (i % 3))
        inward = Vector((-math.sin(a), math.cos(a), 0))
        side = Vector((math.cos(a), math.sin(a), 0))
        m.loft([Ring(at(x, y, z), w * r, w * r, {}) for y, w in ((-34, 1.25), (-6, 1.2), (-5.6, 1.08), (4, 1.12), (4.4, 1.2), (5.2, 1.2), (5.5, 1.05), (tall - 6, 0.72), (tall - 5.7, 0.8), (tall - 5, 0.8), (tall - 4.8, 0.62), (tall, 0.6), (tall + 0.3, 0.74), (tall + 1.2, 0.74))], paint, 12)
        for y, w in ((0.5, 1.13), (8.5, 0.97), (12, 0.88)):
            m.loft([Ring(at(x, y + d, z), w * r, w * r, {}) for d in (-0.28, 0.28)], IRON, 12)
        # The mouth, an arch of light behind bars.
        c = at(x, 0, z) + inward * r * 1.13
        for grow, out, paint2, glow in ((1.35, 0.0, IRON, 0), (1.0, 0.16, HOT, 1), (0.72, 0.24, GOLD, 1), (0.4, 0.3, CORE, 1)):
            pts = [(-1.7, -3.4), (1.7, -3.4), (1.7, -0.6)] + [(1.7 * math.cos(b), -0.6 + 1.9 * math.sin(b)) for b in (0.6, 1.1, math.pi / 2, 2.04, 2.54)] + [(-1.7, -0.6)]
            ids = [m.vert(c + side * px * grow + UP * ((py + 3.4) * grow - 3.4) + inward * out, paint2, {}, glow) for px, py in pts]
            m.face(*ids)
            m.face(*reversed(ids))
        for q in range(4):
            m.limb(c + side * (-1.2 + 0.8 * q) + inward * 0.42 - UP * 3.5, c + side * (-1.2 + 0.8 * q) + inward * 0.42 + UP * 1.2, [0.13, 0.13], {}, IRON_DARK, seg=5)
        # What runs from it.
        if i % 2 == 0:
            m.rope([c + inward * 0.3 - UP * 3.3, c + inward * 1.2 - UP * 3.9, c + inward * 1.7 - UP * 8, c + inward * 1.8 - UP * 34], 0.5, {}, GOLD, seg=6, twist=False)
            for q in range(1, 25):
                m.glow[-q] = 1
    for (x0, z0, a), (x1, z1, _) in zip(spots, spots[1:] + spots[:1]):
        if noise(a * 3, 4) < -0.35:
            continue
        y = 13 + 3 * noise(a * 2, 9)
        mid = at((x0 + x1) / 2, y - 1.2, (z0 + z1) / 2)
        m.rope([at(x0, y, z0), mid, at(x1, y, z1)], 0.8, {}, IRON, seg=8, twist=False)
        beam(m, (x0, y + 4, z0), (x1, y + 4.4, z1), 0.9, IRON_DARK, int(a * 10))


def bridge(m):
    """The girders over the pit, cut through where the bell came down, and the hooks it was lifted by."""
    y = 13
    for z in (15.5, 28.5):
        beam(m, (-24, y, z), (0.5, y, z + 0.3), 1.0, IRON_PALE, int(z), bands=(0.3, 0.6, 0.9))
        beam(m, (12.4, y - 0.4, z + 0.2), (36, y + 0.2, z), 1.0, IRON_PALE, int(z) + 1, bands=(0.15, 0.5, 0.8))
        beam(m, (0.5, y, z + 0.3), (2.6, y - 4.2, z + 0.9), 0.9, IRON_PALE, int(z) + 2)
    for i in range(7):
        x = -22 + i * 3.6
        beam(m, (x, y + 0.2, 15.5), (x + 1.4, y + 0.2, 28.6), 0.45, IRON, i)
    for i, (x, z, long) in enumerate(((-1.4, 18.6, 5.2), (13.6, 26.2, 6.0), (15.6, 16.6, 4.2), (-3.0, 25.0, 3.4))):
        for j in range(int(long / 0.36)):
            c = at(x, y - 0.4 - j * 0.36, z)
            w = Vector((0.11, 0, 0)) if j % 2 else Vector((0, 0.11, 0))
            h = UP * 0.22
            m.rope([c + w + h, c + w - h, c - w - h, c - w + h, c + w + h], 0.045, {}, IRON_PALE, seg=4, twist=False)
        c = at(x, y - 0.6 - long, z)
        m.rope([c + Vector((math.sin(b) * 0.42, 0, math.cos(b) * 0.42)) for b in [-0.2 + 4.2 * q / 8 for q in range(9)]], 0.1, {}, IRON_PALE, seg=6, twist=False)
    # Two that were cast here and never left.
    bell(m, at(-16.5, y - 1.2, 20.0), 1.9, 2.9, BRONZE, (0.06, 0.02, 1))
    bell(m, at(24.5, y - 1.6, 23.5), 1.5, 2.3, BRONZE, (-0.05, 0.04, 1), gap=(0.4, 1.2))
