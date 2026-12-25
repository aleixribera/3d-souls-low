"""The long ways down: ten levels from one builder. The rules give the rooms, the links and the traps; each act has its own
floor, rim, piers, columns, lights, things that hang in the dark and walls far off, and each level its own colours."""
import math
import random

from mathutils import Matrix, Vector
from shapely.geometry import LineString
from shapely.prepared import prep

import belfry
import cistern
import foundry
import lode
import quiet
from kit import TAU, Ring, hexa, mix, noise, save_scene
from stone import Model, Point, Polygon, arch, at, banner, beam, bed, bell, candles, column, height, load, parts, paved, rubble, slab, stairs, unary_union, wedges

UP = Vector((0, 0, 1))
DOWN = -UP


class Way:
    """What an act is asked to draw: a mesh to draw into, and the level around it."""

    def __init__(self, level):
        self.level = level
        self.floors = [Polygon(f['points']) for f in level['floors']]
        self.whole = unary_union([p.buffer(0.03) for p in self.floors])
        self.rooms = level['rooms']
        self.arena = self.rooms[-1]
        self.centre = (self.arena['x'], self.arena['z'])
        self.top = self.rooms[0]['y']
        self.far = max(math.hypot(r['x'] - self.centre[0], r['z'] - self.centre[1]) + r['r'] for r in self.rooms)
        self.marks = {}
        self.taken = [(prep(p.buffer(0.6)), f) for p, f in zip(self.floors, level['floors'])]

    def lamp(self, x, y, z):
        self.marks[f'lamp_{len(self.marks)}'] = at(x, y, z)

    def clear(self, x, z, r):
        """Nothing to stand on lies nearer than r."""
        return not self.whole.intersects(Point(x, z).buffer(r, 4))

    def blocks(self, p):
        """Is this where someone walks, or where their camera goes?"""
        x, y, z = p[0], p[2], -p[1]
        here = Point(x, z)
        return any(-1.2 < y - height(f, x, z) < 8 and g.contains(here) for g, f in self.taken)

    def put(self, m, draw, shift=(0, 0, 0), scale=1.0, turn=0.0, about=(0, 0)):
        """Draws something made for elsewhere, moved here; what would stand in the way is left out."""
        tmp = Model('tmp')
        draw(tmp)
        spin, mid = Matrix.Rotation(turn, 3, 'Z'), at(about[0], 0, about[1])
        start = len(m.v)
        for p, c, g in zip(tmp.v, tmp.c, tmp.glow):
            m.vert(spin @ ((p - mid) * scale) + at(*shift), c, {}, g)
        bad = [self.blocks(p) for p in m.v[start:]]
        for f in tmp.f:
            if not any(bad[i] for i in f):
                m.face(*[i + start for i in f])

    def turned(self, points, about):
        """The turn that keeps these points (of something about to be put down) furthest from every floor."""
        def room(t):
            c, s = math.cos(t), math.sin(t)
            out = []
            for x, z in points:
                dx, dz = x - about[0], -(z - about[1])
                out.append(self.whole.distance(Point(self.centre[0] + dx * c - dz * s, self.centre[1] - (dx * s + dz * c))))
            return min(out)
        return max((TAU * i / 48 for i in range(48)), key=room)


def rim(way, poly, floor, step, seed, gaps=-0.12):
    """Walks along an edge where nothing lies beyond: gives (x, z, y, outward, along, length, n)."""
    rnd, line, d, n = random.Random(seed), poly.exterior, 0.0, 0
    while d < line.length:
        long = min(rnd.uniform(*step), line.length - d)
        p, q = line.interpolate(d), line.interpolate(d + long)
        d += long
        n += 1
        if long < 0.3:
            continue
        mid = Point((p.x + q.x) / 2, (p.y + q.y) / 2)
        side = Vector((q.x - p.x, -(q.y - p.y), 0)).normalized()
        out = Vector((-side.y, side.x, 0))
        if poly.contains(Point(mid.x + out.x * 0.3, mid.y - out.y * 0.3)):
            out = -out
        if way.whole.contains(Point(mid.x + out.x * 0.5, mid.y - out.y * 0.5)) or noise(mid.x * 0.45 + mid.y * 0.3, 7) < gaps:
            continue
        yield mid.x, mid.y, height(floor, mid.x, mid.y), out, side, long, n


def spots(way, room, count, out, seed):
    """Places just outside a room, away from the ways into it."""
    rnd, start = random.Random(seed), 0
    start = rnd.uniform(0, TAU)
    got = []
    for i in range(count * 4):
        a = start + TAU * i / (count * 4) * 1.0
        for r in [room['r'] * k for k in (0.7, 0.8, 0.9, 1.0, 1.1)]:
            x, z = room['x'] + math.sin(a) * (r + out), room['z'] + math.cos(a) * (r + out)
            if way.clear(x, z, out * 0.8):
                if all(math.hypot(x - q[0], z - q[1]) > room['r'] * 5 / count for q in got):
                    got.append((x, z, a))
                break
    return got[:count]


def inside(way, room, count, seed):
    """Places just inside a room's edge, for small things nobody trips over."""
    poly = way.floors[room['floor']]
    ring = poly.buffer(-0.55).exterior
    links = [way.floors[w['floor']] for w in way.level['ways'] if abs(w['floor'] - room['floor']) == 1]
    out = []
    for i in range(count):
        p = ring.interpolate((i + 0.35 + 0.3 * noise(i * 1.7, seed)) / count, normalized=True)
        if all(l.distance(p) > 1.3 for l in links) and all(math.hypot(q['x'] - p.x, q['z'] - p.y) > q['r'] + 0.6 for q in way.level['posts']):
            out.append((p.x, p.y))
    return out


class Act:
    """How the parts of a level look. The tower's own stone, unless an act has something else."""
    STONE, PALE, ROCK, WALL = belfry.STONE, belfry.PALE, belfry.ROCK, belfry.WALL
    WOOD, IRON, BRONZE, ROPE = belfry.WOOD, belfry.IRON, belfry.BRONZE, belfry.ROPE
    WAX, FLAME, CORE = belfry.WAX, belfry.FLAME, belfry.CORE
    SIZE = 1.15

    def __init__(self, way, **look):
        self.way = way
        for k, v in look.items():
            setattr(self, k, v)

    @property
    def paving(self):
        return self.STONE, self.PALE, self.ROCK

    def floor(self, m, floor, poly, seed, under=1.8):
        paved(m, floor, poly, self.paving, seed, size=self.SIZE, turn=0.35 * noise(seed * 1.3, 2), under=under)

    def link(self, m, floor, poly, seed):
        stairs(m, floor, poly, self.paving, seed, rise=0.22)

    def edge(self, m, floor, poly, seed):
        for x, z, y, out, side, long, n in rim(self.way, poly, floor, (0.8, 1.7), seed):
            tall = 0.55 + 0.4 * noise(n * 0.8, seed)
            m.box(at(x, y + tall / 2 - 0.25, z) + out * 0.18, (long - 0.05, 0.4, tall + 0.5), {}, mix(self.WALL, self.PALE, 0.18 + 0.18 * noise(n * 1.9, 3)), axes=(side, UP.cross(side), UP), taper=0.92)

    def post(self, m, x, y, z, r, seed):
        column(m, x, y, z, r * 0.76, (3.4, 1.7, 4.6, 2.1)[seed % 4], self.WALL, seed + 5)
        rubble(m, x, y, z, r * 1.8, 4, self.STONE, seed, 0.26)

    def light(self, m, x, y, z, seed):
        candles(m, x, y, z, 7, seed, self.WAX, self.FLAME, self.CORE, spread=0.42, tall=0.4)
        self.way.lamp(x, y + 0.7, z)

    def pier(self, m, x, y, z, r, seed):
        """What a room stands on: a round tower of drums, wider where it carries, going down out of sight."""
        rings, h = [], y - 1.6
        for k, w in ((0, 0.86), (1.6, 0.8), (2.6, 0.62), (4.6, 0.5)):
            rings.append(Ring(at(x, h - k, z), r * w, r * w, {}))
        h -= 4.6
        while h > -42:
            rings += [Ring(at(x, h - 0.5, z), r * 0.53, r * 0.53, {}), Ring(at(x, h - 0.9, z), r * 0.46, r * 0.46, {}), Ring(at(x, h - 7.4, z), r * 0.47, r * 0.47, {}), Ring(at(x, h - 7.8, z), r * 0.53, r * 0.53, {})]
            h -= 7.8
        m.loft(list(reversed(rings)), mix(self.WALL, (0, 0, 0), 0.25), 12, caps=(False, False))
        # Blind windows, tall and narrow, in the drum the room above stands on.
        for i in range(6):
            a = TAU * i / 6 + seed
            out, side = Vector((math.sin(a), -math.cos(a), 0)), Vector((math.cos(a), math.sin(a), 0))
            c = at(x, y - 10.2, z) + out * r * 0.45
            m.box(c, (r * 0.12, 0.3, 3.6), {}, mix(self.WALL, (0, 0, 0), 0.8), axes=(side, out, UP))
            m.box(c + UP * 1.95, (r * 0.2, 0.5, 0.3), {}, self.WALL, axes=(side, out, UP))

    def shrine(self, m, x, y, z, yaw, seed):
        """A bell to rest at: small, whole, and hung low enough to touch."""
        side = Vector((math.cos(yaw), math.sin(yaw), 0))
        c = at(x, y, z)
        for s in (-1, 1):
            foot = c + side * s * 0.62
            m.limb(foot, foot + UP * 2.15 - side * s * 0.12, [0.13, 0.09, 0.1], {}, self.WOOD, seg=6)
            m.box(foot + UP * 0.08, (0.42, 0.42, 0.2), {}, self.STONE)
        m.limb(c + UP * 2.1 - side * 0.85, c + UP * 2.1 + side * 0.85, [0.07, 0.11, 0.07], {}, self.WOOD, seg=6, bow=(0, 0, 0.14))
        bell(m, c + UP * 2.02, 0.46, 0.78, self.BRONZE, seg=16, glow_inside=self.CORE)
        m.rope([c + UP * 1.5, c + UP * 1.0, c + UP * 0.62], 0.03, {}, self.ROPE, seg=5)
        for i in range(3):
            a = yaw + 0.6 + i * 1.2
            candles(m, x + math.cos(a) * 0.95, y, z + math.sin(a) * 0.95, 4, seed + i, self.WAX, self.FLAME, self.CORE, spread=0.22)
        self.way.lamp(x, y + 1.3, z)

    def gallows(self, m, trap, tall):
        """What a swinging bell hangs from: a beam over the room, on legs that stand outside it."""
        d = Vector((math.sin(trap['yaw']), -math.cos(trap['yaw']), 0))
        reach = trap['reach'] / 0.86 + 2.2
        x, y, z = trap['x'], trap['y'] + tall, trap['z']
        p = lambda s, h: (x + d.x * s, h, z - d.y * s)
        beam(m, p(-reach - 1.2, y + 0.45), p(reach + 1.2, y + 0.45), 0.8, self.WOOD, int(x), bands=(0.12, 0.42, 0.58, 0.88))
        for s in (-1, 1):
            beam(m, p(s * reach, y + 0.1), p(s * (reach + 0.9), y - tall - 16), 0.8, self.WOOD, int(z) + s, bands=(0.1, 0.4, 0.6))
            beam(m, p(s * (reach - 2.4), y + 0.1), p(s * (reach + 0.1), y - 2.8), 0.45, self.WOOD, 3)

    def props(self, m, room, seed): ...
    def dark(self, far, water): ...
    def crown(self, far): ...

    def arena(self, m, floor, poly, seed):
        self.floor(m, floor, poly, seed, under=2.4)


class Tower(Act):
    """Act one: stone and candles, bells and red cloth."""

    def props(self, m, room, seed):
        for i, (x, z) in enumerate(inside(self.way, room, 6, seed)):
            if i % 2 == 0:
                self.light(m, x, room['y'], z, seed * 10 + i)
            else:
                rubble(m, x, room['y'], z, 0.5, 3, self.STONE, seed + i, 0.24)
        if room['encounter'] >= 0 and seed % 2 == 0:
            for x, z, a in spots(self.way, room, 3, 1.5, seed):
                # Poles with the tower's cloth, standing out of the pier.
                out = Vector((-math.sin(a), math.cos(a), 0))
                m.limb(at(x, room['y'] - 3.4, z) + out * 0.7, at(x, room['y'] + 6.4, z), [0.13, 0.11, 0.09], {}, self.WOOD, seg=6)
                banner(m, at(x, room['y'] + 6.2, z), Vector((math.cos(a), math.sin(a), 0)), out, 5.2, 1.7, belfry.RED, belfry.RED_DARK, belfry.BONE, seed + int(x))

    def dark(self, far, water):
        way, count = self.way, 20
        radius = way.far + 15
        for i in range(count):
            a = TAU * (i + 0.4) / count
            x, z = way.centre[0] + math.sin(a) * radius, way.centre[1] + math.cos(a) * radius
            wide = TAU * radius / count
            torn = max(0.0, noise(i * 0.7, 4 + len(way.level['id']))) * 1.4
            base, spring = way.top - 10, way.top + 7 + 5 * noise(i * 0.55, 8)
            arch(far, x, z, a, wide * 0.78, spring, 13, 4.4, self.WALL, base, i, broken=min(1.0, torn), thick=wide * 0.17)
            side = Vector((math.cos(a), math.sin(a), 0))
            for y in (way.top - 11, way.top - 27, way.top - 43):
                far.box(at(x, y, z), (wide * 1.02, 6.0, 2.2), {}, mix(self.WALL, (0, 0, 0), 0.12), axes=(side, UP.cross(side), UP))
                for s in (-1, 1):
                    far.box(at(x, y - 8, z) + side * s * wide * 0.44, (wide * 0.16, 4.0, 14.4), {}, mix(self.WALL, (0, 0, 0), 0.2 + 0.1 * (i % 3)), axes=(side, UP.cross(side), UP))
                # The wall behind each opening of the lower courses.
                far.box(at(x * 1.0, y - 8, z) - UP.cross(side) * -1.6, (wide * 0.74, 0.6, 14.4), {}, mix(self.WALL, (0, 0, 0), 0.62), axes=(side, UP.cross(side), UP))
            if i % 3 == 1:
                inward = Vector((-math.sin(a), math.cos(a), 0))
                banner(far, at(x, way.top + 4 + 3 * noise(i, 2), z) + side * wide * 0.44 + inward * 2.6, side, inward, 24 + 6 * noise(i, 3), 5.4, belfry.RED, belfry.RED_DARK, belfry.BONE, i)
        self.hung(far, 34)

    def hung(self, far, count):
        """Bells at every height of the shaft, each on its own rope out of the dark."""
        way, rnd, done = self.way, random.Random(len(self.way.level['id']) * 7), 0
        for _ in range(count * 6):
            a, d = rnd.uniform(0, TAU), (way.far + 6) * math.sqrt(rnd.random())
            x, z, r = way.centre[0] + math.sin(a) * d, way.centre[1] + math.cos(a) * d, rnd.choice((0.8, 1.1, 1.5, 2.2, 3.2))
            if done >= count or not way.clear(x, z, r + 2.6):
                continue
            done += 1
            y = rnd.uniform(0.15, 1.15) * way.top
            top = at(x, y, z)
            far.rope([top + UP * (way.top + 60 - y), top + UP * 6, top], 0.07 + r * 0.03, {}, self.ROPE, seg=5)
            bell(far, top, r, r * 1.55, self.BRONZE if done % 3 else belfry.VERDIGRIS, (0.05 * noise(done, 1), 0.05 * noise(done, 2), 1), seg=14, gap=(0.4 + done, 1.2 + done) if done % 5 == 0 else None)
            far.limb(top - UP * r * 0.4, top - UP * r * 1.75, [r * 0.04, r * 0.05, r * 0.15, r * 0.05], {}, self.IRON, seg=6)

    def crown(self, far):
        way = self.way
        turn = way.turned([(x, z) for x in (2.5, 24.5) for z in (-3.5, 34.5)], (13.5, 17.5))
        way.put(far, lambda m: belfry.frame(m, {}), (way.centre[0], 0, way.centre[1]), turn=turn, about=(13.5, 17.5))


class Water(Act):
    """Act two: wet stone in a forest of columns, over one black lake."""
    STONE, PALE, ROCK, WALL = cistern.STONE, cistern.PALE, cistern.ROCK, cistern.WALL
    WOOD, IRON, BRONZE = cistern.WOOD, cistern.IRON, cistern.BRASS
    WAX, FLAME, CORE = cistern.WAX, cistern.FLAME, cistern.CORE
    SIZE, LAKE = 1.3, -1.4

    def post(self, m, x, y, z, r, seed):
        super().post(m, x, y, z, r, seed)
        if seed % 4 in (0, 2):
            cistern.weeds(m, x, y + (3.3, 1.7, 4.5, 2)[seed % 4], z, r * 0.8, seed)

    def pier(self, m, x, y, z, r, seed):
        super().pier(m, x, y, z, r, seed)
        cistern.weeds(m, x, y - 1.4, z, r * 0.8, seed)
        cistern.weeds(m, x, y - 1.2, z, r * 0.86, seed + 0.4)
        far = 0.3 * r
        # The line old floods have left on it.
        if y > 12:
            m.loft([Ring(at(x, h, z), r * 0.485, r * 0.485, {}) for h in (4.0, 4.3)], mix(self.PALE, cistern.WEED, 0.5), 12, caps=(False, False))

    def props(self, m, room, seed):
        for i, (x, z) in enumerate(inside(self.way, room, 6, seed)):
            if i % 2 == 0:
                self.light(m, x, room['y'], z, seed * 10 + i)
            else:
                rubble(m, x, room['y'], z, 0.5, 3, self.STONE, seed + i, 0.24)

    def dark(self, far, water):
        way, rnd = self.way, random.Random(5)
        x0, z0 = way.centre
        slab(water, Point(x0, z0).buffer(way.far + 60, 12), lambda x, z: self.LAKE, 0.01, cistern.WET)
        cistern.HALL = hall = way.top + 10
        step, cells = 17.5, {}
        for i in range(-6, 7):
            for j in range(-6, 7):
                x, z = x0 + (i + 0.5) * step + 1.6 * noise(i * 3 + j, 1), z0 + (j + 0.5) * step + 1.6 * noise(i + j * 3, 2)
                if math.hypot(x - x0, z - z0) > way.far + 18 or not way.clear(x, z, 3.6):
                    continue
                whole = noise(i * 2.3 + j * 1.7, 5) > -0.6
                tall = hall if whole else rnd.uniform(4, way.top)
                r, paint = 1.35, mix(self.WALL, (0, 0, 0), rnd.uniform(0, 0.35))
                rings = [Ring(at(x, y, z), w, w, {}) for y, w in ((-3, r * 1.5), (0.5, r * 1.5), (0.9, r * 1.08), (1.2, r), (tall * 0.33, r), (tall * 0.33 + 0.1, r * 1.12), (tall * 0.33 + 0.8, r * 1.12), (tall * 0.33 + 0.9, r * 0.97), (tall * 0.66, r * 0.95))]
                rings += [Ring(at(x, y, z), w, w, {}) for y, w in ((hall - 1.4, r * 0.9), (hall - 1.1, r * 1.15), (hall - 0.8, r), (hall, r * 1.7), (hall + 0.35, r * 1.75))] if whole else [Ring(at(x, tall, z), r * 0.93, r * 0.93, {}, lift=lambda a, s=i + j: 1.4 * noise(a * 2.1, s))]
                far.loft(rings, paint, 10)
                if whole:
                    cells[i, j] = (x, z)
                    if rnd.random() < 0.5:
                        cistern.weeds(far, x, tall * 0.66, z, r, i * 5 + j)
        for (i, j), a in cells.items():
            for di, dj in ((1, 0), (0, 1)):
                b = cells.get((i + di, j + dj))
                if b:
                    cistern.rib(far, a, b, mix(self.WALL, (0, 0, 0), 0.2), i * 7 + j * 3 + di)
        self.falls(far, water)

    def falls(self, far, water):
        """Broken channels out of the dark, still running."""
        way, rnd, done = self.way, random.Random(9), []
        for _ in range(400):
            a, d = rnd.uniform(0, TAU), rnd.uniform(18, way.far * 0.95)
            x, z = way.centre[0] + math.sin(a) * d, way.centre[1] + math.cos(a) * d
            out = Vector((-math.sin(a), math.cos(a), 0))
            line = LineString([(x, z), (x - out.x * 14, z + out.y * 14)])
            if len(done) >= 11 or way.whole.distance(line) < 3.0 or any(math.hypot(x - p, z - q) < 13 for p, q in done):
                continue
            done.append((x, z))
            y, side = rnd.uniform(0.35, 0.95) * way.top + 2, Vector((math.cos(a), math.sin(a), 0))
            back = at(x, y, z) - out * 7
            far.box(back - UP * 0.5, (3.4, 14, 0.7), {}, self.WALL, axes=(side, out, UP))
            for s in (-1, 1):
                far.box(back + side * s * 1.55 + UP * 0.1, (0.5, 14 - 1.2 * (s > 0), 1.0), {}, mix(self.WALL, self.PALE, 0.2), axes=(side, out, UP))
            for k in (4, 11):
                far.loft([Ring(back + out * (7 - k) - UP * (y + 6 - h), w, w, {}) for h, w in ((0, 0.9), (y + 4, 0.8), (y + 5.2, 1.5))], mix(self.WALL, (0, 0, 0), 0.25), 8)
            prev = None
            for i in range(5):
                s = -1.25 + 2.5 * i / 4
                p = at(x, 0, z) + side * s
                row = [water.vert(p + out * e + UP * h, cistern.WET, {}) for h, e in ((y + 0.05, -8), (y + 0.02, 0.05), (y - 0.5, 0.4), ((y + self.LAKE) * 0.5, 0.75), (self.LAKE - 0.2, 1.0))]
                if prev:
                    for k in range(4):
                        water.face(prev[k], row[k], row[k + 1], prev[k + 1])
                prev = row


class Works(Act):
    """Act three: brick and black iron, with the fires still in."""
    STONE, PALE, ROCK, WALL = foundry.BRICK, foundry.PALE, foundry.ROCK, foundry.WALL
    WOOD, IRON, BRONZE, ROPE = foundry.IRON, foundry.IRON, foundry.BRONZE, foundry.IRON_PALE
    WAX, FLAME, CORE = hexa('#b59a78'), foundry.HOT, foundry.CORE
    SIZE = 0.98

    def edge(self, m, floor, poly, seed):
        """A kerb, and an iron rail that is mostly still there."""
        for x, z, y, out, side, long, n in rim(self.way, poly, floor, (1.7, 2.3), seed, gaps=-0.3):
            m.box(at(x, y + 0.02, z) + out * 0.16, (long, 0.36, 0.5), {}, self.WALL, axes=(side, UP.cross(side), UP))
            lean = out * 0.12 * noise(n * 1.3, seed)
            foot = at(x, y, z) + out * 0.2 - side * long / 2
            m.limb(foot, foot + UP * 1.1 + lean, [0.055, 0.05], {}, self.IRON, seg=5)
            for h in (0.55, 1.05):
                if noise(n * 2.1 + h, seed + 4) > -0.45:
                    m.limb(foot + UP * h + lean * h, foot + side * long + UP * h + out * 0.12 * noise((n + 1) * 1.3, seed) * h, [0.035, 0.035], {}, foundry.IRON_PALE, seg=4)

    def post(self, m, x, y, z, r, seed):
        if seed % 3 == 0:
            foundry.stack(m, x, y, z, r * 0.8, 3.2 if seed % 2 else 2.1, seed)
        elif seed % 3 == 1:
            foundry.mould(m, x, y, z, r * 0.95, 2 + seed % 2)
        else:
            column(m, x, y, z, r * 0.76, 3.8, self.WALL, seed + 5)
        rubble(m, x, y, z, r * 1.8, 4, self.STONE, seed, 0.24)

    def light(self, m, x, y, z, seed):
        """A ladle on three legs, still full."""
        k = 1.05
        for i in range(3):
            a = TAU * i / 3 + seed
            m.limb(at(x + math.cos(a) * 0.42 * k, y, z + math.sin(a) * 0.42 * k), at(x + math.cos(a) * 0.2 * k, y + 0.62 * k, z + math.sin(a) * 0.2 * k), [0.045 * k, 0.05 * k], {}, self.IRON, seg=5)
        c = at(x, y + 0.5 * k, z)
        m.loft([Ring(c + UP * h * k, r * k, r * k, {}, color=p) for h, r, p in ((0, 0.16, foundry.IRON_DARK), (0.08, 0.27, self.IRON), (0.36, 0.34, self.IRON), (0.37, 0.39, foundry.IRON_PALE), (0.45, 0.39, foundry.IRON_PALE), (0.45, 0.31, foundry.SOOT))], self.IRON, 10, caps=(True, False))
        m.loft([Ring(c + UP * h * k, r * k, r * k, {}, color=p) for h, r, p in ((0.42, 0.32, foundry.GOLD), (0.43, 0.2, self.CORE))], foundry.GOLD, 10, caps=(False, True), glow=1)
        foundry.flames(m, c + UP * 0.4 * k, 0.17 * k, 4, seed)
        self.way.lamp(x, y + 1.35 * k, z)

    def pier(self, m, x, y, z, r, seed):
        """Four riveted legs, braced, down to where the light comes from."""
        w, low = r * 0.55, -40
        leg = lambda i, h: at(x, h, z) + Vector((math.cos(TAU * (i + 0.5) / 4 + seed), math.sin(TAU * (i + 0.5) / 4 + seed), 0)) * w * (1 + (y - h) * 0.008)
        m.loft([Ring(at(x, y - h, z), r * k, r * k, {}) for h, k in ((3.0, 0.72), (2.4, 0.8), (1.5, 0.82))], foundry.IRON_DARK, 8)
        square = lambda a: 1 / max(abs(math.cos(a)), abs(math.sin(a))) ** 0.85
        h, n = y - 2.4, 0
        for i in range(4):
            a, b = leg(i, h), leg(i, low)
            m.loft([Ring(b, 0.5, 0.5, {}, shape=square), Ring(a, 0.5, 0.5, {}, shape=square)], self.IRON, 6, caps=(False, False))
        while h > low + 8:
            for i in range(4):
                p, q, s = leg(i, h), leg((i + 1) % 4, h - 7), leg((i + 1) % 4, h)
                m.limb(p, q, [0.17, 0.17], {}, foundry.IRON_DARK, seg=4)
                m.limb(p, s, [0.24, 0.24], {}, foundry.IRON_PALE if n % 2 else self.IRON, seg=4)
            h -= 7
            n += 1

    def props(self, m, room, seed):
        for i, (x, z) in enumerate(inside(self.way, room, 5, seed)):
            if i % 2 == 0:
                self.light(m, x, room['y'], z, seed * 10 + i)
        for i, (x, z, a) in enumerate(spots(self.way, room, 2, 1.7, seed)):
            y = room['y']
            if (seed + i) % 3 == 0:
                bell(m, at(x, y + 2.4, z), 1.25, 2.0, self.BRONZE, (0.08, 0.03, 1), gap=(a, a + 0.8) if i else None)
                beam(m, (x, y - 4, z), (x, y + 0.5, z), 1.5, self.IRON, seed, bands=(0.7, 0.95))
                m.limb(at(x, y + 2.3, z), at(x, y + 4.4, z), [0.09, 0.09], {}, self.IRON, seg=5)
            elif (seed + i) % 3 == 1:
                foundry.stack(m, x, y - 5, z, 0.8, 9.5, seed)

    def dark(self, far, water):
        way = self.way
        k = (way.far + 17) / 44
        way.put(far, foundry.furnaces, (way.centre[0], -2, way.centre[1]), scale=k, turn=len(way.level['id']) * 0.7, about=(2, 6))
        rnd, done = random.Random(len(way.level['id'])), 0
        for _ in range(260):
            a, d = rnd.uniform(0, TAU), 16 + way.far * 0.9 * math.sqrt(rnd.random())
            x, z = way.centre[0] + math.sin(a) * d, way.centre[1] + math.cos(a) * d
            if done >= 22 or not way.clear(x, z, 4.4):
                continue
            done += 1
            y = rnd.uniform(0.2, 1.1) * way.top
            if done % 3 == 0:
                foundry.ladle(far, x, y, z, 1.6, 0.5 if done % 2 else -0.5, done)
                far.rope([at(x, way.top + 50, z), at(x, y + 1.6, z)], 0.12, {}, self.IRON, seg=5)
            elif done % 3 == 1:
                self.chain(far, x, y, z, way.top + 34)
            else:
                bell(far, at(x, y, z), 1.9, 2.9, self.BRONZE, (0.06, 0.02, 1), seg=14, gap=(done, done + 0.9) if done % 2 else None)
                far.rope([at(x, way.top + 50, z), at(x, y - 0.1, z)], 0.1, {}, self.IRON, seg=5)

    def chain(self, m, x, y, z, top):
        n = int(min(top - y, 30) / 1.1)
        for j in range(n):
            c = at(x, y + 1.6 + j * 1.1, z)
            w, h = (Vector((0.32, 0, 0)) if j % 2 else Vector((0, 0.32, 0))), UP * 0.66
            m.rope([c + w + h, c + w - h, c - w - h, c - w + h, c + w + h], 0.11, {}, foundry.IRON_PALE if j % 2 else self.IRON, seg=4, twist=False)
        m.rope([at(x, y + 0.6, z) + Vector((math.sin(b) * 1.0, 0, math.cos(b) * 1.0)) for b in [-0.2 + 4.2 * q / 8 for q in range(9)]], 0.24, {}, foundry.IRON_PALE, seg=6, twist=False)

    def crown(self, far):
        way = self.way
        turn = way.turned([(x, z) for x in (-16.5, 24.5) for z in (15, 22, 29)], (6, 22))
        way.put(far, foundry.bridge, (way.centre[0], 1.5, way.centre[1]), turn=turn, about=(6, 22))
        # What it was all built to pour.
        for i in range(3):
            a = turn + TAU * i / 3
            foundry.ladle(far, way.centre[0] + math.sin(a) * 17.5, 10, way.centre[1] + math.cos(a) * 17.5, 2.2, 0.55 if math.sin(a) > 0 else -0.55, i)


class Mine(Act):
    """Act four: raw rock, pit props, and ore that is its own light."""
    STONE, PALE, ROCK, WALL = lode.ROCK, lode.ROCK_PALE, lode.ROCK_DARK, lode.WALL
    WOOD, IRON, BRONZE = lode.WOOD, lode.IRON, lode.IRON_PALE
    WAX, FLAME, CORE = lode.ROCK_PALE, lode.PALE, lode.CORE

    def floor(self, m, floor, poly, seed, under=1.8):
        lode.cracked(m, floor, poly, seed, 1.75, under)

    def edge(self, m, floor, poly, seed):
        for x, z, y, out, side, long, n in rim(self.way, poly, floor, (1.0, 1.9), seed, gaps=-0.25):
            r = 0.38 + 0.2 * abs(noise(n * 1.7, seed))
            lode.lump(m, at(x, y + 0.04, z) + out * 0.36, r * (long ** 0.4), seed * 31 + n, mix(self.WALL, self.PALE, 0.2 + 0.2 * noise(n, 6)), 0.95)
            if n % 7 == 3:
                lode.crystal(m, at(x, y + 0.2, z) + out * 0.4, out * 0.5 + UP, 0.14, 0.9, seed + n * 31, sides=5)

    def post(self, m, x, y, z, r, seed):
        if seed % 3 == 1:
            lode.prop(m, x, y, z, r)
        else:
            lode.cluster(m, at(x, y - 0.15, z), r * 0.92, 2.2 if seed % 2 else 3.6, 6, 10 + seed)
            self.way.lamp(x, y + 2, z)

    def light(self, m, x, y, z, seed):
        lode.cluster(m, at(x, y - 0.1, z), 0.42, 1.0 + 0.4 * noise(seed, 3), 4, seed, lean=0.4)
        self.way.lamp(x, y + 0.8, z)

    def pier(self, m, x, y, z, r, seed):
        """A stalk of rock, thinner than it should be, with ore bursting out of its side."""
        rings = []
        for i, (h, k) in enumerate(((1.5, 0.84), (3.4, 0.6), (6.5, 0.36), (11, 0.3), (18, 0.38), (28, 0.52), (y + 42, 0.7))):
            if h > y + 42:
                break
            rings.append(Ring(at(x + r * 0.16 * noise(h * 0.2, seed), y - h, z + r * 0.16 * noise(h * 0.2, seed + 9)), r * k, r * k, {}, shape=lambda a, i=i: 1 + 0.26 * noise(a * 1.4 + i * 2.7, seed)))
        m.loft(list(reversed(rings)), mix(self.WALL, self.ROCK, 0.3), 12, caps=(False, False))
        for i in range(3):
            a = seed * 1.7 + TAU * i / 3
            out = Vector((math.cos(a), math.sin(a), 0))
            # Close under the floor: further down the rock is lost in the dark, and they would hang from nothing.
            c = at(x, y - 1.9 - i * 0.3, z) + out * r * 0.66
            for j in range(3):
                lode.crystal(m, c, out + UP * (0.5 - 0.5 * j) + Vector((-out.y, out.x, 0)) * 0.5 * (j - 1), 0.34 - 0.07 * j, 1.9 - 0.4 * j, seed * 9 + i * 3 + j, sides=5)

    def props(self, m, room, seed):
        for i, (x, z) in enumerate(inside(self.way, room, 5, seed)):
            if i % 2 == 0:
                self.light(m, x, room['y'], z, seed * 10 + i)
        for i, (x, z, a) in enumerate(spots(self.way, room, 3, 1.5, seed)):
            y = room['y']
            lode.lump(m, at(x, y - 1.2, z), 1.5, seed + i, self.STONE)
            lode.cluster(m, at(x, y - 0.4, z), 1.0, 3.4 - 0.6 * i, 7, seed * 3 + i, lean=0.4)
            self.way.lamp(x, y + 1.6, z)
        # Pit props over the way in of every other room.
        if seed % 2:
            yaw = room['yaw']
            side = Vector((math.cos(yaw), math.sin(yaw), 0))
            back = room['r'] * 0.96
            cx, cz, y = room['x'] - math.sin(yaw) * back, room['z'] - math.cos(yaw) * back, room['y']
            foot = lambda s, h, w=3.7: (cx + side.x * s * w, y + h, cz - side.y * s * w)
            for s in (-1, 1):
                beam(m, foot(s, -2.5, 4.0), foot(s, 5.3), 0.5, self.WOOD, seed + s, bands=(0.35, 0.9))
            beam(m, foot(-1, 5.5, 4.5), foot(1, 5.3, 4.5), 0.56, self.WOOD, seed, bands=(0.1, 0.5, 0.9))
            lode.lantern(m, at(*foot(-0.45, 5.2)), 1.2)

    def dark(self, far, water):
        way = self.way
        k = (way.far + 16) / 52
        way.put(far, lambda m: lode.walls(m, ore=False), (way.centre[0], way.top * 0.35, way.centre[1]), scale=k, turn=len(way.level['id']), about=(5, 9))
        rnd, done, tones = random.Random(len(way.level['id']) * 3), 0, (lode.ABYSS, lode.DEEP, mix(lode.DEEP, lode.VIOLET, 0.75))
        # Ore grown right across the dark, wherever nobody walks.
        for _ in range(500):
            if done >= 20:
                break
            a, b = rnd.uniform(0, TAU), rnd.uniform(0, TAU)
            p = at(way.centre[0] + math.sin(a) * way.far * 0.95, rnd.uniform(-30, way.top * 0.6), way.centre[1] + math.cos(a) * way.far * 0.95)
            q = at(way.centre[0] + math.sin(b) * way.far * rnd.random(), way.top + rnd.uniform(8, 26), way.centre[1] + math.cos(b) * way.far * rnd.random())
            r = rnd.uniform(1.2, 2.5)
            if any(way.blocks(p.lerp(q, i / 30) + Vector((dx, dy, 0))) for i in range(31) for dx, dy in ((0, 0), (r + 2, 0), (-r - 2, 0), (0, r + 2), (0, -r - 2))):
                continue
            done += 1
            lode.crystal(far, p, q - p, r, (q - p).length, 300 + done, tones)
            axis = (q - p).normalized()
            for j in range(3):
                out = axis.cross(Vector((noise(done * 3 + j, 1), noise(done * 3 + j, 2), 0.4))).normalized()
                lode.crystal(far, p.lerp(q, 0.35 + 0.17 * j) + out * r * 0.4, axis * 0.7 + out, r * 0.34, r * 2.2, 340 + done * 4 + j, tones, 5)

    def crown(self, far):
        """Over the last room the ore grows down."""
        x, z = self.way.centre
        lode.lump(far, at(x, 30, z), 8, 3, self.WALL, 0.6)
        for i in range(17):
            a, d = i * 2.4, 1.25 * math.sqrt(i)
            out = Vector((math.cos(a), math.sin(a), 0))
            lode.crystal(far, at(x, 28, z) + out * d, DOWN + out * 0.07 * d, 1.5 - 0.055 * i, 14 - 0.5 * i, 800 + i, (lode.DEEP, lode.VIOLET, lode.PALE))


class Ash(Act):
    """Act five: ash as white as bone, on the shoulders of what fell."""
    STONE, PALE, ROCK, WALL = quiet.ASH, quiet.ASH_PALE, quiet.ASH_SHADE, quiet.STONE
    WOOD, IRON, BRONZE, ROPE = quiet.WOOD, quiet.IRON, quiet.PATINA, quiet.ROPE
    WAX, FLAME, CORE = quiet.BONE, quiet.BLUE, quiet.CORE
    GLOW = quiet.BLUE

    def floor(self, m, floor, poly, seed, under=2.0):
        quiet.drift(m, floor, poly, seed)
        bed(m, floor, poly, quiet.ASH_SHADE, seed, under)

    def link(self, m, floor, poly, seed):
        """Timbers laid down the slope, with ash in the joints."""
        yaw = math.atan2(floor['sx'], floor['sz'])
        d, side = Vector((math.sin(yaw), -math.cos(yaw), 0)), Vector((math.cos(yaw), math.sin(yaw), 0))
        c = poly.centroid
        pts = [((x - c.x) * d.x - (z - c.y) * d.y) for x, z in poly.exterior.coords]
        a, b = min(pts), max(pts)
        n = max(1, round((b - a) / 0.62))
        slope = math.hypot(floor['sx'], floor['sz'])
        run = (d + UP * slope).normalized()
        for i in range(n):
            s = a + (b - a) * (i + 0.5) / n
            x, z = c.x + d.x * s, c.y - d.y * s
            m.box(at(x, height(floor, x, z) - 0.08, z) + side * 0.12 * noise(i * 1.9, seed), ((b - a) / n * 0.93, 4.5 + 0.3 * noise(i, seed), 0.16), {}, mix(quiet.WOOD, quiet.ASH_SHADE, 0.35 + 0.3 * noise(i * 1.3, seed + 1)), axes=(run, side, run.cross(side)))
        for s in (-1.6, 1.6):
            p, q = c.x + d.x * a, c.y - d.y * a
            e, f = c.x + d.x * b, c.y - d.y * b
            beam(m, (p + side.x * s, height(floor, p, q) - 0.36, q - side.y * s), (e + side.x * s, height(floor, e, f) - 0.36, f - side.y * s), 0.4, quiet.WOOD, seed)

    def edge(self, m, floor, poly, seed):
        rnd = random.Random(seed)
        for x, z, y, out, side, long, n in rim(self.way, poly, floor, (1.8, 3.2), seed, gaps=-9):
            c, tall = at(x, y, z) + out * 0.3, rnd.uniform(0.18, 0.5)
            m.loft([Ring(c + UP * h, long * 0.85 * k, 0.8 * k, {}, side, UP.cross(side), color=w) for h, k, w in ((-0.5, 0.9, quiet.ASH_SHADE), (-0.05, 1.0, quiet.ASH), (tall * 0.6, 0.72, quiet.ASH), (tall * 0.92, 0.4, quiet.ASH_PALE), (tall, 0.08, quiet.ASH_PALE))], quiet.ASH, 8)
            if n % 5 == 2:
                quiet.sunken(m, x + out.x * 0.4, y + tall * 0.5, z - out.y * 0.4, rnd.uniform(0.26, 0.5), seed * 7 + n)

    def post(self, m, x, y, z, r, seed):
        lit = seed % 2 == 0
        quiet.sunken(m, x, y, z, r * 1.12, seed, lit=lit)
        if lit:
            self.way.lamp(x, y + 1, z)

    def light(self, m, x, y, z, seed):
        quiet.sunken(m, x, y, z, 0.4, seed, lit=True)
        self.way.lamp(x, y + 0.6, z)

    def pier(self, m, x, y, z, r, seed):
        """A bell as big as the room, standing on a drift that never stops falling."""
        c = at(x, y - 1.5, z)
        if seed % 2:
            tall = r * 1.7
            bell(m, c + UP * 0.2, r * 0.95, tall, mix((quiet.PATINA, quiet.IRON, quiet.BRONZE)[seed % 3], quiet.DARK, 0.2), (0.06 * noise(seed, 1), 0.06 * noise(seed, 2), 1), seg=18, gap=(seed, seed + 0.7) if seed % 4 == 1 else None, glow_inside=self.GLOW if seed % 4 == 1 else None)
            c = c - UP * (tall - 1.0)
            k0 = 1.05
        else:
            k0 = 0.86
        low = c.z + 12
        m.loft([Ring(c - UP * h, r * k, r * k * 0.92, {}, shape=lambda a, h=h: 1 + 0.16 * noise(a * 1.4 + h, seed), color=q) for h, k, q in ((max(low, 9), 1.5, quiet.ASH_DEEP), (max(low * 0.55, 6), 0.95, quiet.ASH_DEEP), (4, k0 * 0.75, quiet.ASH_SHADE), (0.6, k0, quiet.ASH), (0, k0 * 0.9, quiet.ASH))], quiet.ASH, 14, caps=(False, True))

    def props(self, m, room, seed):
        y = room['y']
        for i, (x, z) in enumerate(inside(self.way, room, 6, seed)):
            if i % 2 == 0:
                self.light(m, x, y, z, seed * 10 + i)
        for i, (x, z, a) in enumerate(spots(self.way, room, 3, 1.9, seed)):
            if self.STANDARDS:
                # They carried these all the way down.
                out = Vector((-math.sin(a), math.cos(a), 0))
                m.limb(at(x, y - 3, z), at(x, y + 7.2, z) + out * 0.3, [0.12, 0.1, 0.07], {}, quiet.WOOD, seg=6)
                banner(m, at(x, y + 7, z) + out * 0.3, Vector((math.cos(a), math.sin(a), 0)), out, 5.4, 1.6, self.CLOTH, quiet.DARK, quiet.BONE, seed + i)
            else:
                quiet.mound(m, x, y - 0.4, z, 2.6, seed + i)
                quiet.sunken(m, x, y - 0.1, z, 1.3 + 0.3 * i, seed * 5 + i, lit=i == 0)
                if i == 0:
                    self.way.lamp(x, y + 1.2, z)

    STANDARDS, CLOTH = False, hexa('#2b3a5c')

    def dark(self, far, water):
        way = self.way
        way.put(far, quiet.plain, (way.centre[0], -6, way.centre[1]), scale=1.25, about=(1, 3))
        rnd, got = random.Random(len(way.level['id']) * 5), []
        for _ in range(500):
            a, d, r = rnd.uniform(0, TAU), rnd.uniform(way.far * 0.4, way.far + 30), rnd.uniform(7, 19)
            x, z = way.centre[0] + math.sin(a) * d, way.centre[1] + math.cos(a) * d
            if len(got) >= 12 or not way.clear(x, z, r * 1.5 + 2) or any(math.hypot(x - p, z - q) < r + s + 6 for p, q, s in got):
                continue
            got.append((x, z, r))
            turn, tip = rnd.uniform(0, TAU), rnd.uniform(0.35, 0.85)
            axis = Vector((math.cos(turn) * math.sin(tip), math.sin(turn) * math.sin(tip), math.cos(tip)))
            top, lit = at(x, -15 - r * 0.2, z) + axis * r * 1.8, len(got) % 2
            bell(far, top, r, r * 1.8, mix(quiet.IRON, quiet.DARK, 0.45), tilt=axis, seg=22, gap=(turn + 2.7, turn + 3.05) if lit else None, glow_inside=self.GLOW if lit else None)
            quiet.crown(far, top, axis, r)
        done = 0
        for _ in range(500):
            a, d = rnd.uniform(0, TAU), way.far * math.sqrt(rnd.random())
            x, z = way.centre[0] + math.sin(a) * d, way.centre[1] + math.cos(a) * d
            if done >= 60 or not way.clear(x, z, 2.2):
                continue
            done += 1
            low, sway = rnd.uniform(0.2, 1.3) * way.top + 3, rnd.uniform(-1.2, 1.2)
            pts = [at(x + sway * (1 - k) ** 2, low + (way.top + 60 - low) * k, z + sway * 0.6 * (1 - k)) for k in (0, 0.12, 0.3, 0.6, 1)]
            far.rope(pts, 0.09, {}, mix(quiet.ROPE, quiet.DARK, rnd.uniform(0.1, 0.7)), seg=4, twist=False)
            if done % 3 == 0:
                r = rnd.uniform(0.5, 1.4)
                bell(far, pts[0] + UP * 0.05, r, r * 1.5, mix(quiet.PATINA, quiet.IRON, rnd.random()), seg=11, glow_inside=quiet.PALE if done % 6 == 0 else None)

    def crown(self, far):
        """One of the great ones that has not come down yet."""
        x, z = self.way.centre
        top = at(x, 32, z)
        bell(far, top, 8.5, 15, mix(quiet.PATINA, quiet.DARK, 0.35), (0.05, 0.03, 1), seg=26, gap=(1.0, 2.1) if not self.STANDARDS else None, glow_inside=self.GLOW)
        quiet.crown(far, top, UP, 8.5)
        for i in range(5):
            a = TAU * i / 5
            far.rope([top + Vector((math.cos(a) * 2, math.sin(a) * 2, 1.5)), top + Vector((math.cos(a) * 1.2, math.sin(a) * 1.2, 60))], 0.32, {}, quiet.ROPE, seg=6)


LOOKS = {
    # The top of the tower still gets the last sun: warm, pale stone.
    'spire': (Tower, dict(STONE=hexa('#7d7470'), PALE=hexa('#b3a596'), ROCK=hexa('#4a4148'), WALL=hexa('#6a605f'))),
    'loft': (Tower, dict(STONE=hexa('#54586c'), PALE=hexa('#83879a'), WALL=hexa('#454a5e'), WOOD=hexa('#6b4a34'), SIZE=1.25)),
    'carillon': (Tower, dict(STONE=hexa('#6f675f'), PALE=hexa('#a4967c'), ROCK=hexa('#3a363e'), WALL=hexa('#5a524c'), WOOD=hexa('#7a5334'), SIZE=1.1)),
    'sluices': (Water, dict(STONE=hexa('#4a6068'), PALE=hexa('#7f959b'), WALL=hexa('#3a505a'))),
    'crypts': (Water, dict(STONE=hexa('#555c4c'), PALE=hexa('#8c917a'), ROCK=hexa('#262d23'), WALL=hexa('#454c3d'), FLAME=hexa('#a8ff5a'), LAKE=-1.0)),
    'landing': (Water, dict(STONE=hexa('#46505c'), PALE=hexa('#7b8792'), ROCK=hexa('#1c222b'), WALL=hexa('#343d49'), FLAME=hexa('#ffd07a'), LAKE=-0.7)),
    'yards': (Works, dict(STONE=hexa('#54403e'), PALE=hexa('#7f6a62'), ROCK=hexa('#221618'), WALL=hexa('#3c2b2e'))),
    'moulds': (Works, dict(STONE=hexa('#5a4c40'), PALE=hexa('#8b7a64'), ROCK=hexa('#211c18'), WALL=hexa('#40362f'))),
    'hammers': (Works, dict(STONE=hexa('#4c3c3c'), PALE=hexa('#7c5e54'), ROCK=hexa('#1c1214'), WALL=hexa('#3f2826'))),
    'seam': (Mine, dict()),
    'galleries': (Mine, dict()),
    'shotworks': (Mine, dict()),
    'ashes': (Ash, dict(GLOW=hexa('#ff8a30'))),
    'procession': (Ash, dict(STANDARDS=True)),
    'camp': (Ash, dict(GLOW=hexa('#ff9a4a'), STANDARDS=True)),
}
# The ore, and what is lit from inside a fallen bell, take another colour on one of an act's levels.
TINTS = {
    'seam': (lode, dict(ABYSS=hexa('#3a0c3a'), DEEP=hexa('#74206a'), VIOLET=hexa('#c43c9c'), PALE=hexa('#f07cc4'), CORE=hexa('#ffd0ee'))),
    'galleries': (lode, dict(ABYSS=hexa('#0a1450'), DEEP=hexa('#142a92'), VIOLET=hexa('#2a56e0'), PALE=hexa('#5c96ff'), CORE=hexa('#c8e2ff'))),
    'shotworks': (lode, dict(ABYSS=hexa('#3a2a0a'), DEEP=hexa('#7a5a16'), VIOLET=hexa('#c89a2c'), PALE=hexa('#f0cc66'), CORE=hexa('#fff4c8'))),
    'camp': (quiet, dict(BLUE=hexa('#ff8c3a'), PALE=hexa('#ffbe78'), CORE=hexa('#fff2d8'))),
    'ashes': (quiet, dict(BLUE=hexa('#ff7a22'), PALE=hexa('#ffb060'), CORE=hexa('#fff0d0'))),
}
# How high above the floor a swinging bell hangs from its beam. The game turns it about that point: see `Place`.
TALL = 13.0


def build(name, look=False):
    module, tint = TINTS.get(name, (None, {}))
    kept = {k: getattr(module, k) for k in tint}
    for k, v in tint.items():
        setattr(module, k, v)
    if module is lode:
        # Its functions took their colours when they were made.
        lode.crystal.__defaults__ = ((lode.DEEP, lode.VIOLET, lode.PALE), *lode.crystal.__defaults__[1:])
    level = load(name)
    way = Way(level)
    kind, colours = LOOKS[name]
    act = kind(way, **colours)
    models, far, water = [], Model('far'), Model('water')
    links = {w['floor']: w for w in level['ways']}
    for i, room in enumerate(way.rooms[:-1]):
        m, n = Model(f'room_{i}'), room['floor']
        floor, poly = level['floors'][n], way.floors[n]
        act.floor(m, floor, poly, i + 1)
        act.edge(m, floor, poly, i + 1)
        act.pier(m, room['x'], room['y'], room['z'], room['r'] / 1.04, i)
        bells = [e['rest'] for e in level['encounters'] if 'rest' in e]
        for j, p in enumerate(level['posts']):
            if not poly.contains(Point(p['x'], p['z'])):
                continue
            if any(math.hypot(b['x'] - p['x'], b['z'] - p['z']) < 0.1 for b in bells):
                act.shrine(m, p['x'], room['y'], p['z'], room['yaw'], i)
            else:
                act.post(m, p['x'], room['y'], p['z'], p['r'], j)
        act.props(m, room, i)
        link = links.get(n + 1)
        if link:
            floor, poly = level['floors'][n + 1], way.floors[n + 1]
            if link['encounter'] < 0:
                act.link(m, floor, poly, i + 60)
                act.edge(m, floor, poly, i + 60)
            else:
                pieces = cut(floor, poly, 4)
                for k, q in enumerate(pieces):
                    piece = Model(f'way_{link["encounter"]}_{k}')
                    act.link(piece, floor, q, i * 4 + k)
                    models.append(piece)
        models.append(m)
    for i, trap in enumerate(level.get('traps', [])):
        if trap['kind'] != 'swing':
            continue
        room = next(k for k, r in enumerate(way.rooms) if r['encounter'] == trap['encounter'])
        # Those of the arena stand clear of it, and stay when it falls.
        act.gallows(next((m for m in models if m.name == f'room_{room}'), far), trap, TALL)
        models.append(clapper(act, trap, i))
    # The arena comes apart under whoever has won it.
    last, poly = level['floors'][-1], way.floors[-1]
    pieces = []
    for i, wedge in enumerate(wedges(poly, way.centre, 10)):
        m = Model(f'fall_{i}')
        for j, q in enumerate(parts(wedge)):
            act.arena(m, last, q, 60 + i * 3 + j)
        pieces.append((wedge, m))
    rimmed = Model('rim')
    act.edge(rimmed, last, poly, 99)
    # Its rim, its lights and its columns go down with the piece they are on.
    share(rimmed, pieces)
    for i, (x, z) in enumerate(inside(way, way.arena, 9, 5)):
        m = min(pieces, key=lambda w: w[0].distance(Point(x, z)))[1]
        act.light(m, x, 0, z, 90 + i)
    for j, p in enumerate(level['posts']):
        if poly.contains(Point(p['x'], p['z'])):
            act.post(min(pieces, key=lambda w: w[0].distance(Point(p['x'], p['z'])))[1], p['x'], 0, p['z'], p['r'], j)
    act.dark(far, water)
    act.crown(far)
    if water.f:
        models.append(water)
    save_scene(name, models + [far] + [m for _, m in pieces], way.marks, reach=2.0)
    for k, v in kept.items():
        setattr(module, k, v)


def cut(floor, poly, count):
    """A link in so many lengths, the first at its upper end."""
    yaw = math.atan2(-floor['sx'], -floor['sz'])
    d, c = (math.sin(yaw), math.cos(yaw)), poly.centroid
    pts = [(x - c.x) * d[0] + (z - c.y) * d[1] for x, z in poly.exterior.coords]
    a, b = min(pts), max(pts)
    out = []
    for k in range(count):
        s, e = a + (b - a) * k / count, a + (b - a) * (k + 1) / count
        band = Polygon([(c.x + d[0] * t + d[1] * w, c.y + d[1] * t - d[0] * w) for t, w in ((s, -9), (s, 9), (e, 9), (e, -9))])
        out += parts(poly.intersection(band))
    return out


def share(m, pieces):
    """Gives each separate part of a mesh to the piece of floor nearest to it."""
    parent = list(range(len(m.v)))
    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for f in m.f:
        for i in f[1:]:
            parent[root(i)] = root(f[0])
    owner, new = {}, {}
    for f in m.f:
        r = root(f[0])
        if r not in owner:
            p = m.v[f[0]]
            owner[r] = min(pieces, key=lambda w: w[0].distance(Point(p.x, -p.y)))[1]
        to = owner[r]
        ids = []
        for i in f:
            if i not in new:
                new[i] = to.vert(m.v[i], m.c[i], {}, m.glow[i])
            ids.append(new[i])
        to.face(*ids)


def clapper(act, trap, i):
    """A swinging bell and its rope, hanging straight down."""
    m = Model(f'swing_{i}')
    x, z, top = trap['x'], trap['z'], trap['y'] + TALL
    r = trap['r'] * 1.05
    p = at(x, trap['y'] + 0.45 + r * 1.75, z)
    m.rope([at(x, top, z), at(x, (top + trap['y']) / 2, z), p], 0.09, {}, act.ROPE, seg=6)
    bell(m, p, r, r * 1.7, act.BRONZE, seg=20)
    m.limb(p - UP * r * 0.4, p - UP * r * 1.95, [0.05, 0.06, 0.2, 0.08], {}, act.IRON, seg=7)
    # A red cloth round its waist: whoever hung it there wanted it seen.
    m.loft([Ring(p - UP * r * h, r * w, r * w, {}) for h, w in ((0.72, 0.68), (0.95, 0.74))], belfry.RED, 20, caps=(False, False))
    return m
