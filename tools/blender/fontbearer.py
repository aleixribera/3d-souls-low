"""A Fontbearer: a monk bent double under wet wool, who carries the font he was drowned in and swings it by its foot."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

WOOL, WOOL_DARK, BLACK, SKIN = hexa('#5c6a5a'), hexa('#222c28'), hexa('#0b1012'), hexa('#8fa899')
STONE, STONE_DARK, SHELL, GLOW, CORE, WEED, ROPE = hexa('#8d978c'), hexa('#454f4b'), hexa('#d6d6b8'), hexa('#5dff9e'), hexa('#e6ffd0'), hexa('#2f5a3a'), hexa('#8c8a63')
FRONT = -math.pi / 2


def build(look=False):
    m = Model('fontbearer', Proportions(size=1.42, leg=0.8, torso=1.05, shoulder=1.3, arm=1.05, forearm=1.05, hip=1.35))
    for s in ('L', 'R'):
        limbs(m, s)
    habit(m)
    cowl(m)
    font(m)
    m.save(look, reach=0.5)


def limbs(m, s):
    x = 1 if s == 'L' else -1
    hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
    m.limb(hip, knee, [0.17, 0.15, 0.12], {f'thigh{s}': 1}, WOOL_DARK)
    m.limb(knee, ankle, [0.115, 0.125, 0.1, 0.09], {f'shin{s}': 1}, SKIN)
    heel, tip = ankle + Vector((0, 0.1, 0)), toe + Vector((0, -0.2, 0))
    m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h), w, h, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1))
            for k, w, h in ((0, 0.08, 0.09), (0.4, 0.11, 0.11), (0.8, 0.12, 0.07), (1, 0.08, 0.04))], SKIN, 8)
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    m.limb(sh + Vector((-x * 0.12, 0, -0.02)), el, [0.19, 0.2, 0.17, 0.14], lambda k: {'chest': max(0, 0.5 - k * 3), f'arm{s}': 1 - max(0, 0.5 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, WOOL, seg=10)
    # The sleeve is pushed up; the forearm is as thick as a thigh.
    m.limb(el + Vector((-x * 0.03, 0, 0)), el + Vector((x * 0.08, 0, 0)), [0.15, 0.18, 0.165], {f'forearm{s}': 0.7, f'arm{s}': 0.3}, mix(WOOL, BLACK, 0.35), seg=10)
    m.limb(el, wr, [0.1, 0.135, 0.12, 0.085], lambda k: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, SKIN, seg=9)
    for i in range(3):
        k = 0.5 + 0.13 * i
        m.limb(el.lerp(wr, k), el.lerp(wr, k + 0.07), [0.125 - 0.008 * i, 0.135 - 0.008 * i, 0.122 - 0.008 * i], {f'forearm{s}': 1}, ROPE, seg=9)
    m.box(wr + Vector((x * 0.08, 0, -0.01)), (0.17, 0.16, 0.11), {f'hand{s}': 1}, SKIN, taper=0.85)
    m.box(wr + Vector((x * 0.11, -0.02, -0.075)), (0.11, 0.15, 0.07), {f'hand{s}': 1}, mix(SKIN, BLACK, 0.4))


def habit(m):
    z = lambda b: m.head(b).z
    waist, low = z('spine1'), 0.1
    columns = {'front': FRONT, 'left': 0.0, 'back': math.pi / 2, 'right': math.pi}
    for name, a in columns.items():
        m.cloth_bones(name, 'hips', [(math.cos(a) * (0.36 + 0.12 * k), math.sin(a) * (0.33 + 0.12 * k), waist + (low - waist) * k) for k in (0, 0.5, 1)])

    def skirt(k):
        def at(a):
            if k < 0.15:
                return {'hips': 0.7, 'spine1': 0.3}
            out = {}
            for name, c in columns.items():
                w = max(0, 1.7 - abs((a - c + math.pi) % TAU - math.pi)) ** 2
                if w:
                    out[f'cloth_{name}_{0 if k < 0.55 else 1}'] = w
            total = sum(out.values())
            return {b: w / total for b, w in out.items()}
        return at
    # A belly in front, and a hump behind that stands higher than the head.
    rows = [(waist, 0.37, 0.35, -0.04, {'spine1': 1}), (z('spine2'), 0.4, 0.38, -0.03, {'spine2': 1}), (z('chest'), 0.42, 0.36, 0.05, {'chest': 1}), (z('chest') + 0.2, 0.42, 0.34, 0.12, {'chest': 1}),
            (z('neck') + 0.04, 0.36, 0.28, 0.2, {'chest': 1}), (z('neck') + 0.17, 0.2, 0.17, 0.24, {'chest': 1}), (z('neck') + 0.21, 0.05, 0.05, 0.25, {'chest': 1})]
    m.loft([Ring((0, dy, h), rx, ry, b, shape=lambda a, i=i: 1 + 0.045 * noise(a * 5 + i, 3)) for i, (h, rx, ry, dy, b) in enumerate(rows)], WOOL, 20, caps=(False, True))
    m.loft([Ring((0, -0.04 + 0.03 * k, waist + (low - waist) * k), 0.375 + 0.16 * k, 0.355 + 0.13 * k, skirt(k), shape=lambda a, k=k: 1 + 0.08 * k * math.sin(a * 9) + 0.06 * k * noise(a * 6, 1),
                 lift=(lambda a: 0.14 * abs(noise(a * 7, 5))) if k == 1 else None, color=lambda a, k=k: mix(WOOL, WOOL_DARK, k)) for k in (0, 0.2, 0.45, 0.7, 0.9, 1)], WOOL, 28, caps=(False, False))
    for j in range(2):
        m.rope([(math.cos(a) * 0.4, -0.04 + math.sin(a) * 0.375, waist + 0.02 + j * 0.07 + 0.04 * math.sin(a)) for a in [TAU * i / 18 for i in range(19)]], 0.034, {'hips': 0.5, 'spine1': 0.5}, ROPE, seg=5)
    # Pilgrim's shells, sewn across the chest and hump, and weed that took root on him.
    for i in range(9):
        a = FRONT + (i - 4) * 0.33
        shell(m, Vector((math.cos(a) * 0.42, 0.03 + math.sin(a) * 0.375, z('chest') - 0.02 - 0.07 * math.cos((i - 4) * 0.4))), Vector((math.cos(a), math.sin(a), 0)), 0.075, {'chest': 0.7, 'spine2': 0.3})
    for i in range(7):
        a = math.pi / 2 + (i - 3) * 0.42
        p = Vector((math.cos(a) * 0.34, 0.16 + math.sin(a) * 0.29, z('chest') + 0.24))
        pts = [p + Vector((math.cos(a) * 0.05 * j, math.sin(a) * 0.05 * j, -0.17 * j * (0.8 + 0.4 * abs(noise(i, 2))))) for j in range(4)]
        m.rope(pts, 0.026, {'chest': 1}, WEED, seg=4)


def shell(m, at, n, r, bones):
    u = n.cross(Vector((0, 0, 1))).normalized()
    foot = m.vert(at + n * 0.01 - Vector((0, 0, r * 0.8)), mix(SHELL, BLACK, 0.3), bones)
    rim = [m.vert(at + u * (math.cos(a) * r) + Vector((0, 0, math.sin(a) * r)) + n * (0.012 + 0.03 * (j % 2)), SHELL if j % 2 else mix(SHELL, BLACK, 0.35), bones) for j, a in enumerate([-0.35 + (math.pi + 0.7) * j / 8 for j in range(9)])]
    for a, b in zip(rim, rim[1:]):
        m.face(foot, b, a)
        m.face(foot, a, b)


def cowl(m):
    """The hood hangs forward and empty; two lights a long way back in it."""
    c = m.head('head') + Vector((0, -0.1, 0.0))
    H = {'head': 1}
    for grow, paint in ((0.9, BLACK), (1.0, WOOL)):
        m.loft([Ring((0, c.y + dy, c.z + z), rx * grow, ry * grow, H if z > -0.1 else {'neck': 0.6, 'head': 0.4}) for z, rx, ry, dy in
                ((-0.24, 0.24, 0.24, 0.08), (-0.1, 0.2, 0.23, 0.02), (0.05, 0.19, 0.23, -0.01), (0.17, 0.15, 0.19, 0.0), (0.24, 0.05, 0.07, 0.05))], paint, 16, open_from=(FRONT + 0.6, FRONT + TAU - 0.6))
    m.limb((0, c.y - 0.16, c.z + 0.2), (0, c.y - 0.27, c.z + 0.12), [0.1, 0.07, 0.01], H, WOOL, seg=7, flat=0.6)
    for x in (0.055, -0.055):
        m.box((x, c.y - 0.13, c.z + 0.02), (0.034, 0.02, 0.016), H, CORE, glow=1)


def font(m):
    """Eight-sided, its water still lit; the haft is a processional cross with the arms broken off."""
    wr = m.head('handR')
    g = wr + Vector((-0.09, 0, -0.04))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.3, 0)))
    W = {'weapon': 1}
    m.limb(g + Vector((0, 0.75, 0)), g + Vector((0, -1.05, 0)), [0.034, 0.038, 0.036, 0.045], W, STONE_DARK, seg=8)
    for y in (0.6, 0.2, -0.45):
        m.limb(g + Vector((0, y + 0.04, 0)), g + Vector((0, y - 0.04, 0)), [0.05, 0.05], W, ROPE, seg=8)
    # The basin sits across the end, mouth forward.
    base = g + Vector((0, -1.0, 0))
    u, v = Vector((1, 0, 0)), Vector((0, 0, 1))
    rows = [(0.0, 0.09, STONE, 0), (0.07, 0.16, STONE, 0), (0.14, 0.12, STONE_DARK, 0), (0.24, 0.14, STONE, 0), (0.34, 0.27, STONE, 0), (0.6, 0.31, STONE, 0), (0.64, 0.34, SHELL, 0), (0.7, 0.34, SHELL, 0), (0.7, 0.26, STONE_DARK, 0), (0.62, 0.24, GLOW, 1), (0.61, 0.12, CORE, 1)]
    m.loft([Ring(base - Vector((0, d, 0)), r, r, W, u, v, color=p) for d, r, p, _ in rows[:9]], STONE, 8, caps=(True, False))
    m.loft([Ring(base - Vector((0, d, 0)), r, r, W, u, v, color=p) for d, r, p, _ in rows[9:]], GLOW, 8, caps=(False, True), glow=1)
    for i in range(8):
        a = TAU * (i + 0.5) / 8
        p = base + u * (math.cos(a) * 0.285) + v * (math.sin(a) * 0.285) - Vector((0, 0.47, 0))
        m.box(p, (0.09, 0.15, 0.025), W, STONE_DARK, axes=(u * -math.sin(a) + v * math.cos(a), (0, 1, 0), u * math.cos(a) + v * math.sin(a)))
