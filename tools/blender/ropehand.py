"""A Ropehand: a starved bell-ringer in a sack hood, coiled in the rope he can't let go of, with a hook pole."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

SACK, SACK_DARK, BLACK, SKIN = hexa('#6f6a5c'), hexa('#3a3833'), hexa('#16171c'), hexa('#8f867a')
ROPE, WOOD, IRON, HOT = hexa('#a9925f'), hexa('#5a4030'), hexa('#59616c'), hexa('#ff7a2e')


def build(look=False):
    m = Model('ropehand', Proportions(size=1.16, leg=1.06, torso=1.05, shoulder=0.95, arm=1.1, forearm=1.15))
    for s in ('L', 'R'):
        x = 1 if s == 'L' else -1
        hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
        m.limb(hip, knee, [0.09, 0.08, 0.065, 0.058], {f'thigh{s}': 1}, SACK_DARK)
        m.limb(knee, ankle, [0.058, 0.066, 0.05, 0.04], lambda k: {f'thigh{s}': max(0, 0.5 - k * 3), f'shin{s}': 1 - max(0, 0.5 - k * 3)}, SKIN)
        m.rope([knee.lerp(ankle, 0.35 + 0.05 * i) + Vector((math.cos(i * 1.6) * 0.06, math.sin(i * 1.6) * 0.06, 0)) for i in range(12)], 0.014, {f'shin{s}': 1}, ROPE, seg=4)
        heel, tip = ankle + Vector((0, 0.06, 0)), toe + Vector((0, -0.17, 0))
        m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h), w, h, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1))
                for k, w, h in ((0, 0.04, 0.05), (0.35, 0.055, 0.07), (0.7, 0.06, 0.045), (1, 0.03, 0.02))], SACK_DARK, 7)
        sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
        m.limb(sh + Vector((-x * 0.06, 0, -0.01)), el, [0.085, 0.095, 0.07, 0.05, 0.044], lambda k: {'chest': max(0, 0.5 - k * 3), f'arm{s}': 1 - max(0, 0.5 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, SKIN)
        m.limb(el, wr, [0.044, 0.056, 0.045, 0.032], lambda k: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, SKIN)
        m.rope([el.lerp(wr, 0.4 + 0.042 * i) + Vector((0, math.cos(i * 1.7) * 0.05, math.sin(i * 1.7) * 0.05)) for i in range(13)], 0.014, {f'forearm{s}': 1}, ROPE, seg=4)
        m.box(wr + Vector((x * 0.055, 0, -0.005)), (0.1, 0.095, 0.065), {f'hand{s}': 1}, SKIN, taper=0.8)
        m.box(wr + Vector((x * 0.075, -0.02, -0.045)), (0.06, 0.09, 0.045), {f'hand{s}': 1}, mix(SKIN, BLACK, 0.4))
    tunic(m)
    hood(m)
    coils(m)
    pole(m)
    m.save(look, reach=0.4)


def tunic(m):
    z = lambda b: m.head(b).z
    rows = [(z('hips') - 0.02, 0.155, 0.12, {'hips': 1}), (z('spine1'), 0.13, 0.1, {'spine1': 1}), (z('spine2') + 0.03, 0.15, 0.115, {'spine2': 1}), (z('chest') + 0.06, 0.185, 0.13, {'chest': 1}), (z('chest') + 0.17, 0.16, 0.11, {'chest': 1}), (z('neck') + 0.02, 0.06, 0.06, {'chest': 0.5, 'neck': 0.5})]
    m.loft([Ring((0, 0.01, h), rx, ry, b, shape=lambda a: 1 + 0.03 * math.sin(a * 8)) for h, rx, ry, b in rows], SACK, 12)
    top, low = z('hips') + 0.06, m.head('shinL').z * 0.95
    for name, y in (('front', -1), ('back', 1)):
        m.cloth_bones(name, 'hips', [(0, y * (0.12 + 0.08 * k), top + (low - top) * k) for k in (0, 0.5, 1)])
    def carry(k):
        def at(a):
            s, side = math.sin(a), math.cos(a)
            if k < 0.2:
                return {'hips': 1}
            leg = 0.5 * abs(side)
            return {f'cloth_{"back" if s > 0 else "front"}_{0 if k < 0.6 else 1}': 1 - leg, ('thighL' if side > 0 else 'thighR'): leg}
        return at
    m.loft([Ring((0, 0.0, top + (low - top) * k), 0.155 + 0.1 * k, 0.125 + 0.1 * k, carry(k), shape=lambda a, k=k: 1 + 0.12 * k * math.sin(a * 7) + 0.08 * k * noise(a * 5, 3),
                 lift=(lambda a: 0.13 * abs(noise(a * 7, 9))) if k == 1 else None, color=lambda a, k=k: mix(SACK, SACK_DARK, 0.8 * k)) for k in (0, 0.25, 0.5, 0.75, 1)], SACK, 22, caps=(False, False))


def hood(m):
    """A flour sack over the head, tied at the neck, gathered in a knot on top."""
    c = m.head('head') + Vector((0, -0.01, 0.09))
    rows = [(-0.15, 0.075, 0.08, 0), (-0.1, 0.12, 0.13, -0.005), (0.0, 0.145, 0.15, -0.01), (0.09, 0.15, 0.14, 0.0), (0.16, 0.135, 0.105, 0.012), (0.195, 0.09, 0.05, 0.02)]
    m.loft([Ring((0, c.y + dy, c.z + z), rx, ry, {'head': 1} if z > -0.12 else {'neck': 0.5, 'head': 0.5}, shape=lambda a, z=z: 1 + 0.09 * noise(a * 3 + z * 9, 6)) for z, rx, ry, dy in rows], SACK, 12)
    # The sack is gathered and tied off on top, and its mouth falls over to one side.
    k = Vector((0.0, c.y + 0.02, c.z + 0.185))
    m.limb(k, k + Vector((0.01, 0.02, 0.09)), [0.075, 0.034, 0.036], {'head': 1}, SACK, seg=8)
    m.limb(k + Vector((0.005, 0.01, 0.045)), k + Vector((0.008, 0.015, 0.07)), [0.043, 0.043], {'head': 1}, ROPE, seg=8)
    pts = [k + Vector(p) for p in ((0.01, 0.02, 0.08), (0.05, 0.06, 0.16), (0.12, 0.12, 0.13), (0.17, 0.17, 0.02))]
    m.cloth_bones('sack', 'head', pts)
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        m.limb(p, q, [0.036 + 0.022 * i, 0.05 + 0.024 * i], {f'cloth_sack_{i}': 1}, SACK if i < 2 else SACK_DARK, seg=7)
    m.rope([(math.cos(a) * 0.09, math.sin(a) * 0.095, c.z - 0.13) for a in [TAU * i / 10 for i in range(11)]], 0.02, {'neck': 0.6, 'head': 0.4}, ROPE, seg=5)
    # One hole to see through, torn wide, with an ember behind it.
    m.box((0.035, c.y - 0.135, c.z + 0.03), (0.075, 0.03, 0.06), {'head': 1}, (0, 0, 0), axes=((1, 0.2, 0.25), (0, 1, 0), (-0.25, 0, 1)))
    m.box((0.04, c.y - 0.148, c.z + 0.032), (0.022, 0.02, 0.022), {'head': 1}, HOT, glow=1)


def coils(m):
    """Bell rope wound shoulder to hip, its tail dragging behind."""
    z = lambda b: m.head(b).z
    for j in range(4):
        pts = []
        for i in range(19):
            a = TAU * i / 18
            pts.append((math.cos(a) * (0.2 + 0.012 * j), 0.01 + math.sin(a) * (0.155 + 0.01 * j), z('spine2') + 0.1 + math.cos(a) * 0.2 + j * 0.036))
        m.rope(pts, 0.022, {'chest': 0.6, 'spine2': 0.4}, ROPE if j % 2 else mix(ROPE, BLACK, 0.25), seg=5)
    pts = [(-0.15, 0.16 + 0.02 * i, z('hips') + 0.12 - 0.16 * i) for i in range(6)]
    m.cloth_bones('tail', 'hips', pts)
    m.rope(pts, 0.022, [{'hips': 1}] + [{f'cloth_tail_{i}': 1} for i in range(5)], ROPE, seg=5)
    m.limb(pts[-1], Vector(pts[-1]) - Vector((0, 0, 0.12)), [0.02, 0.045, 0.03], {'cloth_tail_4': 1}, ROPE, seg=6)


def pole(m):
    wr = m.head('handR')
    g = wr + Vector((-0.065, 0, -0.03))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.3, 0)))
    W = {'weapon': 1}
    m.limb(g + Vector((0, 0.75, 0)), g + Vector((0, -1.35, 0)), [0.02, 0.024, 0.022, 0.024, 0.021], W, WOOD, seg=6)
    m.limb(g + Vector((0, -1.28, 0)), g + Vector((0, -1.42, 0)), [0.034, 0.036, 0.026], W, IRON, seg=6)
    m.limb(g + Vector((0, -1.4, 0)), g + Vector((0, -1.78, 0)), [0.022, 0.028, 0.002], W, IRON, seg=5)
    hook = [g + Vector((-math.sin(a) * 0.2, -1.36 - (1 - math.cos(a)) * 0.12, 0)) for a in [math.pi * 0.95 * i / 8 for i in range(9)]]
    for i, (p, q) in enumerate(zip(hook, hook[1:])):
        m.limb(p, q, [0.03 - i * 0.003, 0.028 - i * 0.003], W, IRON if i < 4 else HOT, seg=5, glow=1 if i >= 4 else 0)
