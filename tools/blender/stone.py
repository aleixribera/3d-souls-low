"""Masonry for the levels: flagged floors, stairs, broken edges, columns, arches, beams, candles.

Everything here takes the rules' coordinates (x, z on the ground, y up) and turns them with `at()`."""
import json
import math
import random

from mathutils import Vector
from shapely.geometry import Point, Polygon, box
from shapely.ops import triangulate, unary_union
from shapely import affinity

from kit import TAU, Model, Ring, mix, noise


def at(x, y, z):
    return Vector((x, -z, y))


def load(level_id):
    return next(v for v in json.load(open('out/levels.json')) if v['id'] == level_id)


def height(floor, x, z):
    return floor['y0'] + floor.get('sx', 0) * x + floor.get('sz', 0) * z


def ragged(x, z, r, seed, rough=0.16, points=18):
    """A torn round hole."""
    return Polygon([(x + math.cos(TAU * i / points) * r * (1 + rough * noise(i * 0.9, seed)), z + math.sin(TAU * i / points) * r * (1 + rough * noise(i * 0.9 + 40, seed))) for i in range(points)])


def parts(shape):
    if shape.is_empty:
        return []
    return [g for g in getattr(shape, 'geoms', [shape]) if g.geom_type == 'Polygon' and g.area > 0.004]


def slab(m, poly, top, thick, color, side=None, seed=0):
    """A flat piece of stone: `top(x, z)` gives its upper face."""
    ring = list(poly.exterior.coords)[:-1]
    if poly.exterior.is_ccw:
        ring.reverse()
    up = [m.vert(at(x, top(x, z), z), color, {}) for x, z in ring]
    side = side or color
    if not poly.interiors and poly.convex_hull.area - poly.area < 0.01:
        m.face(*up)
    else:
        for t in triangulate(poly):
            if poly.contains(t.representative_point()):
                pts = list(t.exterior.coords)[:-1]
                if t.exterior.is_ccw:
                    pts.reverse()
                m.face(*[m.vert(at(x, top(x, z), z), color, {}) for x, z in pts])
    for loop in [ring] + [list(i.coords)[:-1] for i in poly.interiors]:
        a = [m.vert(at(x, top(x, z), z), side, {}) for x, z in loop]
        b = [m.vert(at(x, top(x, z) - thick, z), side, {}) for x, z in loop]
        for i in range(len(loop)):
            j = (i + 1) % len(loop)
            m.face(a[i], b[i], b[j], a[j])


def flags(poly, size, seed, turn=0.0, row=1.6):
    """Cuts a floor into flagstones, laid in rows with broken joints."""
    rnd = random.Random(seed)
    c = poly.centroid
    flat = affinity.rotate(poly, -turn, origin=c, use_radians=True)
    x0, z0, x1, z1 = flat.bounds
    z = z0 - rnd.random() * size
    out = []
    while z < z1:
        h = size * rnd.uniform(0.75, 1.25)
        x = x0 - rnd.random() * size * row
        while x < x1:
            w = size * row * rnd.uniform(0.6, 1.35)
            for p in parts(flat.intersection(box(x, z, x + w, z + h))):
                p = p.buffer(-0.022, join_style=2)
                out += [affinity.rotate(q, turn, origin=c, use_radians=True) for q in parts(p)]
            x += w
        z += h
    return out


def paved(m, floor, poly, colors, seed, size=0.95, turn=0.0, under=1.5, wear=0.03):
    """A paved floor on a thick, broken bed."""
    rnd = random.Random(seed)
    for p in flags(poly, size, seed, turn):
        lift = rnd.uniform(-wear, wear * 0.4)
        tilt = (rnd.uniform(-0.012, 0.012), rnd.uniform(-0.012, 0.012))
        c = p.centroid
        k = rnd.random()
        paint = mix(colors[0], colors[1], k * k)
        if rnd.random() < 0.05:
            paint = mix(paint, (0, 0, 0), 0.35)
        slab(m, p, lambda x, z, c=c, t=tilt, l=lift: height(floor, x, z) + l + (x - c.x) * t[0] + (z - c.y) * t[1], 0.16, paint, mix(paint, (0, 0, 0), 0.45))
    bed(m, floor, poly, colors[2], seed, under)


def bed(m, floor, poly, color, seed, under):
    """What the paving lies on: rock that narrows downwards and ends in hanging lumps."""
    dark = mix(color, (0, 0, 0), 0.35)
    slab(m, poly.buffer(-0.01), lambda x, z: height(floor, x, z) - 0.1, 0.35, dark, color, seed)
    ring = list(poly.exterior.segmentize(0.8).coords)[:-1]
    if poly.exterior.is_ccw:
        ring.reverse()
    c = poly.centroid
    rows = []
    for k, inset in ((0, 0.0), (0.25, 0.03), (0.6, 0.16), (1.0, 0.42)):
        row = []
        for i, (x, z) in enumerate(ring):
            j = 1 + 0.35 * noise(i * 0.8 + k * 9, seed)
            px, pz = x + (c.x - x) * inset * j, z + (c.y - z) * inset * j
            y = height(floor, x, z) - 0.42 - under * k * (1 + 0.5 * noise(i * 0.6, seed + 3))
            row.append(m.vert(at(px, y, pz), mix(color, dark, k), {}))
        rows.append(row)
    n = len(ring)
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            m.face(a[i], b[i], b[j], a[j])
    middle = m.vert(at(c.x, height(floor, c.x, c.y) - 0.5 - under * 1.35, c.y), dark, {})
    for i in range(n):
        m.face(rows[-1][i], middle, rows[-1][(i + 1) % n])


def stairs(m, floor, poly, colors, seed, rise=0.2):
    """Steps cut across a sloping floor, each a worn stone."""
    rnd = random.Random(seed)
    sx, sz = floor.get('sx', 0), floor.get('sz', 0)
    slope = math.hypot(sx, sz)
    down = math.atan2(-sz, -sx)
    c = poly.centroid
    flat = affinity.rotate(poly, -down, origin=c, use_radians=True)
    x0, z0, x1, z1 = flat.bounds
    tread = rise / slope
    x = x0
    while x < x1:
        z = z0
        while z < z1:
            w = rnd.uniform(1.0, 2.2)
            for p in parts(flat.intersection(box(x, z, x + tread + 0.03, z + w - 0.02))):
                q = affinity.rotate(p, down, origin=c, use_radians=True)
                mid = affinity.rotate(Point(x + tread * 0.5, z), down, origin=c, use_radians=True)
                y = height(floor, mid.x, mid.y) + rnd.uniform(-0.02, 0.01)
                paint = mix(colors[0], colors[1], rnd.random() ** 2)
                slab(m, q, lambda *_ , y=y: y, rise + 0.12, paint, mix(paint, (0, 0, 0), 0.4))
            z += w
        x += tread
    bed(m, {**floor, 'y0': floor['y0'] - 0.25}, poly, colors[2], seed, 1.1)


def column(m, x, y, z, r, h, color, seed, broken=True, seg=10):
    """A drum column with a wide foot, snapped off at the top."""
    rnd = random.Random(seed)
    rings = [Ring(at(x, y - 0.1, z), r * 1.35, r * 1.35, {}), Ring(at(x, y + 0.28, z), r * 1.35, r * 1.35, {}), Ring(at(x, y + 0.42, z), r * 1.02, r * 1.02, {})]
    k = 0.42
    while k < h:
        d = rnd.uniform(0.7, 1.1)
        k2 = min(h, k + d)
        o = (rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03))
        rings += [Ring(at(x + o[0], y + k + 0.03, z + o[1]), r * 0.95, r * 0.95, {}), Ring(at(x + o[0], y + k2 - 0.03, z + o[1]), r * 0.95, r * 0.95, {}, lift=(lambda a: 0.45 * noise(a * 2.2, seed)) if broken and k2 == h else None),]
        if k2 < h:
            rings.append(Ring(at(x + o[0], y + k2, z + o[1]), r * 0.88, r * 0.88, {}))
        k = k2
    m.loft(rings, color, seg)


def rubble(m, x, y, z, spread, count, color, seed, size=0.35):
    rnd = random.Random(seed)
    for i in range(count):
        a, d = rnd.uniform(0, TAU), spread * rnd.random() ** 0.7
        s = size * rnd.uniform(0.4, 1.3)
        t = rnd.uniform(0, 3)
        ax = (Vector((math.cos(t), math.sin(t), rnd.uniform(-0.3, 0.3))).normalized())
        ay = Vector((-math.sin(t), math.cos(t), rnd.uniform(-0.3, 0.3))).normalized()
        m.box(at(x + math.cos(a) * d, y + s * 0.3, z + math.sin(a) * d), (s, s * rnd.uniform(0.6, 1), s * rnd.uniform(0.5, 0.9)), {}, mix(color, (0, 0, 0), rnd.uniform(0, 0.4)), axes=(ax, ay, ax.cross(ay).normalized()), taper=rnd.uniform(0.7, 1))


def beam(m, a, b, w, color, seed=0, bands=None):
    """A squared timber between two points (in the rules' coordinates), with splintered ends."""
    a, b = at(*a), at(*b)
    axis = (b - a).normalized()
    u = axis.cross(Vector((0, 0, 1))).normalized()
    v = axis.cross(u)
    square = lambda ang: 1 / max(abs(math.cos(ang)), abs(math.sin(ang))) ** 0.85
    rings = []
    for k in (0, 0.02, 0.3, 0.6, 0.98, 1):
        end = k in (0, 1)
        rings.append(Ring(a.lerp(b, k), w * 0.5 * (0.55 if end else 1), w * 0.5 * (0.55 if end else 1), {}, u, v, shape=square, color=lambda t, k=k: mix(color, (0, 0, 0), 0.25 + 0.25 * noise(t * 4 + k * 7, seed))))
    m.loft(rings, color, 8)
    for k in bands or ():
        c = a.lerp(b, k)
        m.loft([Ring(c + axis * d, w * 0.57, w * 0.57, {}, u, v, shape=square) for d in (-0.09, 0.09)], (0.03, 0.035, 0.045), 8)


def arch(m, x, z, yaw, w, spring, rise, depth, color, base, seed, broken=0.0, thick=0.9):
    """One tall opening: two piers and a pointed arch of cut stones. `broken` leaves out that share of the arch's far half."""
    c, s = math.cos(yaw), math.sin(yaw)
    def p(side, up, out):
        return at(x + side * c + out * s, up, z - side * s + out * c)
    axes = lambda t: ((p(math.cos(t), math.sin(t), 0) - p(0, 0, 0)), (p(0, 0, 1) - p(0, 0, 0)), (p(-math.sin(t), math.cos(t), 0) - p(0, 0, 0)))
    rnd = random.Random(seed)
    for side in (-1, 1):
        y = base
        top = spring if not (broken > 0.6 and side > 0) else base + (spring - base) * rnd.uniform(0.35, 0.8)
        while y < top:
            h = min(rnd.uniform(1.3, 2.4), top - y + 0.01)
            m.box(p(side * (w / 2 + thick / 2), y + h / 2, 0), (thick * rnd.uniform(0.96, 1.05), depth * rnd.uniform(0.95, 1.05), h - 0.05), {}, mix(color, (0, 0, 0), rnd.uniform(0, 0.3)), axes=axes(0))
            y += h
    n = 7
    for side in (-1, 1):
        for i in range(n):
            if side > 0 and i / n > 1 - broken:
                continue
            if side < 0 and broken > 0.8 and i / n > 0.5:
                continue
            # Each half is part of a circle centred on the other side, which makes the point.
            a = (i + 0.5) / n * math.radians(62)
            r = w * 0.95 + thick / 2
            px = -side * (w * 0.45) + side * r * math.cos(a)
            py = spring + r * math.sin(a) * (rise / (w * 0.85))
            m.box(p(px, py, 0), (thick, depth, r * math.radians(62) / n * 1.05 * max(1, rise / (w * 0.85))), {}, mix(color, (0, 0, 0), rnd.uniform(0, 0.3)), axes=axes(side * a if side > 0 else -a))


def candles(m, x, y, z, count, seed, wax, flame, core, spread=0.3, tall=0.34):
    rnd = random.Random(seed)
    for i in range(count):
        a, d = rnd.uniform(0, TAU), spread * math.sqrt(rnd.random())
        h, r = tall * rnd.uniform(0.4, 1.2), rnd.uniform(0.035, 0.06)
        p = at(x + math.cos(a) * d, y, z + math.sin(a) * d)
        m.limb(p, p + Vector((0, 0, h)), [r * 1.6, r * 1.05, r], {}, mix(wax, (0, 0, 0), rnd.uniform(0, 0.15)), seg=7)
        t = p + Vector((0, 0, h))
        m.limb(t, t + Vector((0, 0, 0.13)), [0.008, 0.028, 0.018, 0.002], {}, flame, seg=5, glow=1)
        m.limb(t + Vector((0, 0, 0.012)), t + Vector((0, 0, 0.06)), [0.004, 0.03, 0.004], {}, core, seg=5, glow=1)


def bell(m, p, r, h, color, tilt=(0, 0, 1), seg=16, gap=None, glow_inside=None):
    """A bell hanging down from `p`; `gap=(a, b)` leaves an angle torn out."""
    axis = Vector(tilt).normalized()
    u = axis.cross(Vector((0, 1, 0.01))).normalized()
    v = axis.cross(u)
    profile = ((0, 0.12), (0.03, 0.34), (0.12, 0.5), (0.35, 0.58), (0.65, 0.68), (0.85, 0.84), (0.96, 1.0), (1.0, 1.02))
    open_from = (gap[1], gap[0] + TAU) if gap else None
    m.loft([Ring(p - axis * h * k, r * w, r * w, {}, u, v) for k, w in profile], color, seg, caps=(False, False), open_from=open_from)
    inner = glow_inside or mix(color, (0, 0, 0), 0.7)
    m.loft([Ring(p - axis * h * k, r * w * 0.9, r * w * 0.9, {}, u, v) for k, w in reversed(profile[1:])], inner, seg, caps=(False, False), open_from=open_from, glow=1 if glow_inside else 0)
    lip = (p - axis * h, r * 1.02)
    m.loft([Ring(lip[0], lip[1], lip[1], {}, u, v), Ring(lip[0], lip[1] * 0.88, lip[1] * 0.88, {}, u, v)], color, seg, caps=(False, False), open_from=open_from)
    for k in (0.8, 0.3):
        w = 0.8 if k > 0.5 else 0.575
        m.loft([Ring(p - axis * h * (k + d), r * (w + 0.03), r * (w + 0.03), {}, u, v) for d in (-0.02, 0.02)], mix(color, (1, 1, 1), 0.06), seg, caps=(False, False), open_from=open_from)


def banner(m, p, side, out, long, wide, red, dark, sign, seed):
    """A long cloth hung from `p`, in folds, torn to strips below, with the bell of the tower sewn on. `out` is where it faces."""
    cols, rows = 10, 9
    def on(u, v):
        fold = 0.13 * math.sin(u * 9 + seed) * (0.3 + v) + 0.25 * noise(v * 3 + seed, 2) * v
        return p + side * (u * wide * (1 - 0.12 * v)) + out * fold - Vector((0, 0, long * v))
    ends = [1 - 0.3 * abs(noise(j * 1.7 + seed, 5)) for j in range(cols + 1)]
    for flip in (False, True):
        grid = [[m.vert(on((j / cols - 0.5), i / rows * ends[j]) + out * (-0.02 if flip else 0.02), mix(red, dark, min(1, i / rows * 1.1 + 0.25 * (j % 2))), {}) for j in range(cols + 1)] for i in range(rows + 1)]
        for i in range(rows):
            for j in range(cols):
                # The lower strips have come apart.
                if i >= rows - 3 and j % 3 == (seed % 3):
                    continue
                q = (grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j])
                m.face(*(reversed(q) if flip else q))
    m.limb(on(-0.56, 0), on(0.56, 0), [0.09, 0.09], {}, (0.05, 0.05, 0.06), seg=5)
    # The bell, cut from pale cloth.
    shape = ((0.0, 0.1), (0.08, 0.3), (0.3, 0.36), (0.6, 0.44), (0.82, 0.62), (0.9, 0.86), (1.0, 0.9))
    tall, w = wide * 0.62, wide * 0.36
    def sewn(x, y):
        return on(x / wide, (long * 0.16 + y) / long) + out * 0.06
    prev = None
    for y, r in shape:
        row = [m.vert(sewn(w * r * k, tall * y), sign, {}) for k in (-1, -0.5, 0, 0.5, 1)]
        if prev:
            for a in range(4):
                m.face(prev[a], prev[a + 1], row[a + 1], row[a])
        prev = row
    tongue = [m.vert(sewn(x, tall * y), sign, {}) for x, y in ((-w * 0.2, 1.05), (w * 0.2, 1.05), (w * 0.12, 1.22), (-w * 0.12, 1.22))]
    m.face(*tongue)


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


def edges(m, level, floors, wall, pale):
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
            m.box(at(mid.x + n[0] * 0.18 * out, y + tall / 2 - 0.25, mid.y + n[1] * 0.18 * out), (long, 0.4, tall + 0.5), {}, mix(wall, pale, rnd.uniform(0, 0.35)),
                  axes=((math.cos(t), math.sin(t), 0), (-math.sin(t), math.cos(t), 0), (0, 0, 1)), taper=rnd.uniform(0.88, 0.98))


__all__ = ['wedges', 'edges', 'banner', 'at', 'load', 'height', 'ragged', 'parts', 'paved', 'stairs', 'column', 'rubble', 'beam', 'arch', 'candles', 'bell', 'slab', 'bed', 'Model', 'Polygon', 'Point', 'unary_union', 'affinity']
