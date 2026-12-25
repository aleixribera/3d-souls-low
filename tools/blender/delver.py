"""A Delver: a miner grown as broad as the seam he worked, bent under the timber frame that carries his own lamp."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

LEATHER, LEATHER_DARK, CLOTH, SKIN, SOOT = hexa('#7d655c'), hexa('#3a3038'), hexa('#8d8294'), hexa('#a8989c'), hexa('#0c0a0f')
WOOD, WOOD_PALE, IRON, IRON_PALE, STEEL = hexa('#77614f'), hexa('#a08a70'), hexa('#4b4b57'), hexa('#9a9dac'), hexa('#f2f0f8')
VIOLET, PALE, CORE = hexa('#7440e8'), hexa('#a27cff'), hexa('#ead9ff')
FRONT, C = -math.pi / 2, {'chest': 1}


def build(look=False):
    m = Model('delver', Proportions(size=1.3, leg=0.86, torso=1.04, neck=0.8, shoulder=1.55, arm=1.1, forearm=1.18, hip=1.35))
    for s in ('L', 'R'):
        limbs(m, s)
    body(m)
    head(m)
    pack(m)
    pick(m)
    m.save(look, reach=0.5)


def limbs(m, s):
    x = 1 if s == 'L' else -1
    hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
    m.limb(hip, knee, [0.17, 0.165, 0.13], {f'thigh{s}': 1}, LEATHER_DARK, seg=8)
    m.limb(knee, ankle, [0.12, 0.14, 0.11, 0.1], {f'shin{s}': 1}, CLOTH, seg=8)
    m.box(knee + Vector((0, -0.11, -0.01)), (0.19, 0.08, 0.2), {f'shin{s}': 0.6, f'thigh{s}': 0.4}, IRON, taper=0.8)
    m.limb(knee.lerp(ankle, 0.52), ankle - Vector((0, 0, 0.02)), [0.15, 0.145, 0.13], {f'shin{s}': 1}, LEATHER, seg=8)
    heel, tip = ankle + Vector((0, 0.11, 0)), toe + Vector((0, -0.2, 0))
    m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h), w, h, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1), color=IRON if k > 0.7 else LEATHER_DARK)
            for k, w, h in ((0, 0.09, 0.09), (0.4, 0.125, 0.12), (0.8, 0.13, 0.085), (1, 0.09, 0.05))], LEATHER_DARK, 8)
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    m.limb(sh + Vector((-x * 0.2, 0, 0)), el, [0.16, 0.2, 0.17, 0.13], lambda k: {'chest': max(0, 0.7 - k * 3), f'arm{s}': 1 - max(0, 0.7 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, CLOTH, seg=9)
    m.limb(el, wr, [0.115, 0.145, 0.12, 0.085], lambda k: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, SKIN, seg=9)
    m.limb(el.lerp(wr, -0.06), el.lerp(wr, 0.14), [0.155, 0.15, 0.13], {f'arm{s}': 0.4, f'forearm{s}': 0.6}, CLOTH, seg=9)
    m.limb(el.lerp(wr, 0.58), wr, [0.13, 0.12, 0.105], {f'forearm{s}': 1}, LEATHER, seg=8)
    for k in (0.64, 0.84):
        m.limb(el.lerp(wr, k), el.lerp(wr, k + 0.07), [0.137, 0.13], {f'forearm{s}': 1}, IRON, seg=8)
    m.box(wr + Vector((x * 0.08, 0, -0.01)), (0.18, 0.17, 0.12), {f'hand{s}': 1}, LEATHER, taper=0.85)
    m.box(wr + Vector((x * 0.12, -0.02, -0.08)), (0.12, 0.16, 0.08), {f'hand{s}': 1}, LEATHER_DARK)
    # Ore has taken in his shoulders.
    for i, (dx, dy, r, long, lean) in enumerate(((0.03, 0.05, 0.05, 0.3, (0.5, 0.4, 1)), (0.11, 0.0, 0.035, 0.2, (0.9, 0.1, 0.8)), (0.02, -0.07, 0.03, 0.16, (0.4, -0.5, 1)))):
        shard(m, sh + Vector((x * dx, dy, 0.13)), Vector((x * lean[0], lean[1], lean[2])), r, long * (1 if x > 0 else 0.7), {f'arm{s}': 0.6, 'chest': 0.4}, i)


def shard(m, p, axis, r, long, bones, seed):
    axis = axis.normalized()
    m.limb(p, p + axis * long, [r, r, r, 0.004], bones, VIOLET if seed % 2 else PALE, seg=5, glow=1)


def body(m):
    z = lambda b: m.head(b).z
    rows = [(z('hips') - 0.05, 0.27, 0.23, {'hips': 1}), (z('spine1') + 0.02, 0.28, 0.24, {'spine1': 1}), (z('spine2') + 0.04, 0.31, 0.25, {'spine2': 0.5, 'chest': 0.5}), (z('chest') + 0.08, 0.36, 0.26, C), (z('neck') - 0.04, 0.26, 0.21, C), (z('neck') + 0.06, 0.12, 0.12, C)]
    m.loft([Ring((0, 0.03, h), rx, ry, b) for h, rx, ry, b in rows], CLOTH, 14)
    # A leather apron, chest to knee, scarred.
    top = z('chest') + 0.12
    m.loft([Ring((0, 0.0, h), rx, ry, b, color=lambda a, h=h: mix(LEATHER, LEATHER_DARK, 0.3 + 0.4 * abs(noise(a * 5 + h * 6, 3)))) for h, rx, ry, b in ((top, 0.3, 0.26, C), (z('spine2'), 0.32, 0.26, {'spine2': 1}), (z('hips'), 0.3, 0.26, {'hips': 1}))], LEATHER, 10, caps=(False, False), open_from=(FRONT - 1.0, FRONT + 1.0))
    low, hip = 0.24, z('spine1')
    for name, y in (('front', -1), ('back', 1)):
        m.cloth_bones(name, 'hips', [(0, y * (0.24 + 0.1 * k), hip + (low - hip) * k) for k in (0, 0.5, 1)])
    def carry(k):
        def at(a):
            if k < 0.2:
                return {'hips': 1}
            side, leg = math.cos(a), 0.45 * abs(math.cos(a))
            return {f'cloth_{"back" if math.sin(a) > 0 else "front"}_{0 if k < 0.6 else 1}': 1 - leg, ('thighL' if side > 0 else 'thighR'): leg}
        return at
    m.loft([Ring((0, 0.02, hip + (low - hip) * k), 0.29 + 0.11 * k, 0.25 + 0.12 * k, carry(k), shape=lambda a, k=k: 1 + 0.07 * k * math.sin(a * 5) + 0.05 * k * noise(a * 5, 2),
                 lift=(lambda a: 0.14 * abs(noise(a * 6, 5))) if k == 1 else None, color=lambda a, k=k: mix(LEATHER, SOOT, 0.2 + 0.6 * k)) for k in (0, 0.25, 0.5, 0.75, 1)], LEATHER, 20, caps=(False, False))
    m.loft([Ring((0, 0.02, hip + h), 0.31, 0.27, {'hips': 0.6, 'spine1': 0.4}) for h in (-0.05, 0.06)], IRON, 14)
    m.box((0, -0.26, hip), (0.16, 0.05, 0.14), {'hips': 0.6, 'spine1': 0.4}, IRON_PALE)
    # Straps that hold the frame on.
    for x in (-0.19, 0.19):
        m.rope([(x, -0.2, z('spine2') - 0.02), (x * 1.05, -0.27, z('chest') + 0.04), (x, -0.2, z('neck') - 0.02), (x, 0.02, z('neck') + 0.07), (x, 0.24, z('neck') - 0.08)], 0.034, C, LEATHER_DARK, seg=5, twist=False)


def head(m):
    """Sunk between the shoulders: an iron cap, a cloth wound over nose and mouth, two small eyes."""
    c, H = m.head('head') + Vector((0, -0.05, 0.09)), {'head': 1}
    m.loft([Ring(c + Vector((0, dy, d)), rx, ry, H if d > -0.12 else {'neck': 0.5, 'head': 0.5}, color=p) for d, rx, ry, dy, p in ((-0.2, 0.12, 0.12, 0.05, CLOTH), (-0.1, 0.15, 0.16, 0, CLOTH), (-0.01, 0.145, 0.155, 0, CLOTH), (0.0, 0.13, 0.14, 0, SOOT), (0.07, 0.13, 0.14, 0, SOOT))], CLOTH, 11)
    m.loft([Ring(c + Vector((0, 0.01, h)), rx, ry, H) for h, rx, ry in ((0.05, 0.16, 0.17), (0.055, 0.22, 0.24), (0.085, 0.215, 0.235), (0.1, 0.165, 0.175), (0.2, 0.13, 0.14), (0.26, 0.05, 0.055))], IRON, 12)
    m.box(c + Vector((0, 0.01, 0.19)), (0.05, 0.31, 0.09), H, IRON_PALE, taper=0.7)
    for x in (-0.055, 0.055):
        m.box(c + Vector((x, -0.142, 0.028)), (0.05, 0.012, 0.022), H, CORE, glow=1)


def pack(m):
    """Two timbers up his back, bent over his head like a gallows, and a cage of ore hung from the end."""
    base, z = m.head('chest'), m.head('spine2').z
    for x in (-0.24, 0.24):
        foot, knee = Vector((x, 0.3, z - 0.16)), Vector((x * 0.92, 0.36, base.z + 0.72))
        top = Vector((x * 0.5, -0.34, base.z + 0.98))
        m.limb(foot, knee, [0.055, 0.06, 0.055], C, WOOD, seg=5)
        m.limb(knee, top, [0.055, 0.05, 0.045], C, WOOD, seg=5)
        m.limb(knee - Vector((0, 0, 0.3)), knee.lerp(top, 0.42), [0.032, 0.032], C, WOOD_PALE, seg=4)
        m.limb(knee + Vector((0, 0.02, 0.05)), knee - Vector((0, 0.01, 0.07)), [0.075, 0.075], C, IRON, seg=6)
    for h, w in ((z - 0.06, 0.62), (base.z + 0.3, 0.6), (base.z + 0.68, 0.62)):
        m.box((0, 0.33, h), (w, 0.07, 0.09), C, WOOD_PALE)
    m.box((0, -0.32, base.z + 0.98), (0.42, 0.08, 0.08), C, WOOD_PALE)
    # What he dug, on his back.
    for i, (x, h, r, lean) in enumerate(((-0.1, 0.12, 0.1, (-0.3, 0.6, 1)), (0.1, 0.06, 0.08, (0.4, 0.7, 0.9)), (0.02, 0.3, 0.085, (0.1, 0.5, 1)), (-0.14, 0.4, 0.06, (-0.6, 0.5, 0.8)))):
        shard(m, Vector((x, 0.3, z + h)), Vector(lean), r, 0.5 - 0.06 * i, C, i)
    m.loft([Ring((0, 0.33, z + h), r, r * 0.6, C, shape=lambda a: 1 + 0.14 * noise(a * 2, 4)) for h, r in ((-0.12, 0.16), (0.02, 0.27), (0.22, 0.27), (0.3, 0.16))], LEATHER_DARK, 9)
    hang = Vector((0, -0.36, base.z + 0.95))
    m.cloth_bones('lamp', 'chest', [hang, hang - Vector((0, 0, 0.18)), hang - Vector((0, 0, 0.44))])
    L = {'cloth_lamp_1': 1}
    m.rope([hang, hang - Vector((0, 0, 0.16))], 0.014, {'cloth_lamp_0': 1}, IRON, seg=4)
    c = hang - Vector((0, 0, 0.32))
    for h in (0.14, -0.14):
        m.loft([Ring(c + Vector((0, 0, h + d)), r, r, L) for d, r in ((-0.02, 0.12), (0.02, 0.12 if h < 0 else 0.05))], IRON, 7)
    for i in range(5):
        a = TAU * i / 5
        o = Vector((math.cos(a) * 0.11, math.sin(a) * 0.11, 0))
        m.limb(c + o - Vector((0, 0, 0.13)), c + o + Vector((0, 0, 0.13)), [0.011, 0.011], L, IRON_PALE, seg=4)
    m.limb(c - Vector((0, 0, 0.12)), c + Vector((0.01, 0, 0.13)), [0.05, 0.075, 0.06, 0.004], L, CORE, seg=5, glow=1)


def pick(m):
    """As long as he is tall, its two horns white from the rock."""
    g = m.head('handR') + Vector((-0.09, 0, -0.045))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.3, 0)))
    W = {'weapon': 1}
    m.limb(g + Vector((0, 0.72, 0)), g + Vector((0, -1.3, 0)), [0.036, 0.034, 0.036, 0.044], W, WOOD_PALE, seg=7)
    for y in (0.66, 0.15, -0.5):
        m.limb(g + Vector((0, y + 0.05, 0)), g + Vector((0, y - 0.05, 0)), [0.046, 0.046], W, LEATHER_DARK, seg=6)
    c = g + Vector((0, -1.3, 0))
    m.box(c, (0.13, 0.2, 0.26), W, IRON)
    m.box(c + Vector((0, -0.11, 0)), (0.09, 0.05, 0.2), W, IRON_PALE)
    for s in (1, -1):
        path = [(0.1, 0.0, 0.075, 0.085), (0.34, -0.02, 0.062, 0.08), (0.58, 0.06, 0.045, 0.064), (0.8, 0.2, 0.024, 0.036), (0.92, 0.31, 0.003, 0.004)]
        m.loft([Ring(c + Vector((0, y, s * h)), a, b, W, (1, 0, 0), (0, 1, 0), color=IRON_PALE if h < 0.2 else STEEL) for h, y, a, b in path], STEEL, 6)
        # White from the rock along the edge that bites.
        for (h0, y0, _, b0), (h1, y1, _, b1) in zip(path[1:], path[2:]):
            m.limb(c + Vector((0, y0 - b0 * 0.9, s * h0)), c + Vector((0, y1 - b1 * 0.9, s * h1)), [0.022, 0.018 if h1 < 0.9 else 0.004], W, CORE, seg=4, glow=1)
