"""The great bell as it hung over the bell floor, for the opening, and the stones it takes with it. The game moves all of it."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise, save_scene
from stone import Polygon, at, beam, load, parts, paved, ragged, wedges

BRONZE, DARK, BRIGHT, SOOT = hexa('#a87f42'), hexa('#4a3522'), hexa('#e6c987'), hexa('#0f0d10')
WOOD, IRON, ROPE = hexa('#5b4030'), hexa('#3d444f'), hexa('#9b8558')
PAVING = (hexa('#5a6270'), hexa('#858c97'), hexa('#363c48'))
RADIUS, HIGH, SEG = 2.05, 4.1, 40
# From the crown (0) to the lip (1): how wide it is.
OUTLINE = ((0.0, 0.2), (0.02, 0.4), (0.06, 0.5), (0.14, 0.555), (0.3, 0.6), (0.46, 0.645), (0.6, 0.7), (0.72, 0.775), (0.83, 0.87), (0.92, 0.97), (0.97, 1.03), (1.0, 1.04))


def build(look=False):
    level = load('belfry')
    hole = next(p for p in level['posts'] if p['r'] > 1.4 and 'phase' not in p)
    # A hair smaller than the hole it leaves, so the two never fight for the same place.
    lid = ragged(hole['x'], hole['z'], hole['r'] * 1.02, 3).buffer(-0.01)
    stones = []
    for i, wedge in enumerate(wedges(lid, (hole['x'] + 0.2, hole['z'] - 0.3), 7)):
        m = Model(f'stone_{i}')
        for j, q in enumerate(parts(wedge)):
            paved(m, level['floors'][-1], q, PAVING, 90 + i * 3 + j, size=0.7, turn=i, under=1.2)
        stones.append(m)
    save_scene('greatbell', [great()] + stones, {}, reach=1.4)


def great():
    """Hung by its yoke from (0, 0, 0)."""
    m, top = Model('bell'), -0.75
    radius = lambda k: RADIUS * next(r + (s - r) * (k - a) / (b - a) for (a, r), (b, s) in zip(OUTLINE, OUTLINE[1:]) if k <= b)
    paint = lambda a, k: mix(mix(BRONZE, DARK, min(1, 0.1 + 0.8 * (noise(a * 6, 3) * 0.5 + 0.5) * (1 - k * 0.55))), BRIGHT, 0.4 if 0.9 < k < 0.98 else 0)
    ring = lambda k, w, c: Ring((0, 0, top - HIGH * k), radius(k) * w, radius(k) * w, {}, color=c)
    ks = [k for k, _ in OUTLINE]
    m.loft([ring(k, 1, lambda a, k=k: paint(a, k)) for k in ks], BRONZE, SEG, caps=(True, False))
    m.loft([ring(k, 0.9, None) for k in reversed(ks[1:])], SOOT, SEG, caps=(False, True))
    m.loft([ring(1.0, w, None) for w in (1, 0.9)], BRIGHT, SEG, caps=(False, False))
    for k in (0.17, 0.2, 0.52, 0.55, 0.8):
        m.loft([Ring((0, 0, top - HIGH * (k + d)), radius(k + d) + 0.05, radius(k + d) + 0.05, {}) for d in (-0.008, 0.008)], BRIGHT, SEG, caps=(False, False))
    # The words round its waist, in no letters anyone reads now.
    for i in range(30):
        a = TAU * i / 30
        out, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        for j in range(2 + i % 2):
            k = 0.33 + 0.055 * j + 0.012 * noise(i, j)
            m.box(out * (radius(k) + 0.02) + Vector((0, 0, top - HIGH * k)) + side * (0.05 * noise(i * 3, j)), (0.05 + 0.13 * abs(noise(i * 2.3, j + 7)), 0.08, 0.05 + 0.1 * abs(noise(i * 1.7, j + 3))), {}, BRIGHT, axes=(side, out, (0, 0, 1)))
    # The crown it hangs by, and the yoke.
    for i in range(6):
        a = TAU * i / 6
        d = Vector((math.cos(a), math.sin(a), 0))
        m.limb(d * 0.36 + Vector((0, 0, top - 0.02)), d * 0.17 + Vector((0, 0, -0.1)), [0.1, 0.085, 0.09], {}, DARK, seg=6)
    beam(m, (-2.3, 0.1, 0), (2.3, 0.1, 0), 0.66, WOOD, 5, bands=(0.12, 0.4, 0.6, 0.88))
    for x in (-1.9, -1.2, 1.2, 1.9):
        for s in (-1, 1):
            m.rope([at(x, 0.2, s * 0.3), at(x * 0.99, 1.2, s * 0.25), at(x * 0.98, 2.3, s * 0.2), at(x * 0.97, 3.3, s * 0.12)], 0.07, {}, ROPE, seg=6)
    return m
