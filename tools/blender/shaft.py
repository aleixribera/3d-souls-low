"""The shaft between floors: one ring of the tower's throat. The game stacks it and lets it rush past."""
import math
import random

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise, save_scene
from stone import arch, at, banner, bell, beam, candles

WALL, DARK, PALE = hexa('#4a5261'), hexa('#171b25'), hexa('#7d8592')
WOOD, IRON, BRONZE, VERDIGRIS, ROPE = hexa('#5b4030'), hexa('#3d444f'), hexa('#8a6431'), hexa('#4d6a62'), hexa('#9b8558')
RED, RED_DARK, BONE = hexa('#a8261a'), hexa('#5d130e'), hexa('#c9b48c')
WAX, FLAME, CORE = hexa('#d9cba6'), hexa('#ff8a2a'), hexa('#ffe08a')
# One ring's height is known to the game: see RING in src/view/descent.ts.
HIGH, SIDES, RADIUS = 26.0, 11, 15.5


def build(look=False):
    m, rnd = Model('ring'), random.Random(3)
    m.loft([Ring((0, 0, HIGH * k), RADIUS + 3.0, RADIUS + 3.0, {}, color=lambda a, k=k: mix(DARK, (0, 0, 0), 0.4 + 0.4 * noise(a * 9 + k * 20, 1))) for k in (0, 0.25, 0.5, 0.75, 1)], DARK, 22, caps=(False, False))
    for i in range(SIDES):
        a = TAU * i / SIDES
        s, c = math.sin(a), math.cos(a)
        x, z = s * RADIUS, c * RADIUS
        side, out = Vector((c, s, 0)), Vector((s, -c, 0))
        axes = (side, out, (0, 0, 1))
        broken = max(0.0, noise(i * 1.3, 4)) * 1.2
        arch(m, x, z, a, 6.6, 13 + 2 * noise(i, 2), 5.0, 1.8, WALL, 3.2, i, broken=min(0.75, broken), thick=1.15)
        # Two courses that run right round, with teeth missing.
        for y, h, d in ((0.8, 1.5, 2.8), (2.4, 0.8, 2.2), (22.6, 1.2, 2.5)):
            for j in range(4):
                if rnd.random() < 0.12:
                    continue
                m.box(at(x, y, z) + side * ((j - 1.5) * 2.25), (2.18, d * rnd.uniform(0.9, 1.1), h), {}, mix(WALL, PALE, rnd.uniform(0, 0.4)), axes=axes)
        if i % 3 == 0:
            candles(m, x * 0.95, 3.0, z * 0.95, 12, i, WAX, FLAME, CORE, spread=0.8, tall=0.9)
        if i % 4 == 1:
            banner(m, at(x * 0.93, 21.5, z * 0.93), side, -out, 12, 3.2, RED, RED_DARK, BONE, i)
    # Timbers jammed across it, off the line of the fall, and what still hangs from them.
    beam(m, (-13, 9, 6), (4, 11, 13), 0.9, WOOD, 1, bands=(0.3, 0.7))
    beam(m, (13, 19, 3), (5, 17, -13), 0.8, WOOD, 2, bands=(0.4,))
    top = at(10, 17.6, -3)
    m.rope([top + Vector((0, 0, 0.8)), top], 0.07, {}, ROPE, seg=4)
    bell(m, top, 1.1, 1.7, VERDIGRIS, (0.12, 0.05, 1), gap=(0.4, 1.2))
    for x, z in ((-9.5, -8), (-6, 11.5), (11.5, 7)):
        m.rope([at(x + 0.15 * noise(j, 3), HIGH * j / 8, z + 0.15 * noise(j, 5)) for j in range(9)], 0.09, {}, ROPE if x > 0 else IRON, seg=4)
    save_scene('shaft', [m], {}, reach=2.0)
