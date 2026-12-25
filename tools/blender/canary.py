"""A Canary: what the miners took down to warn them. It outgrew the cage, all but the head, and learned to use its claws."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

TIN, TIN_DARK, TIN_PALE, SOOT, SKIN = hexa('#aba695'), hexa('#69645f'), hexa('#e6dfc4'), hexa('#0c0a0f'), hexa('#51465a')
IRON, IRON_PALE, STEEL = hexa('#50505c'), hexa('#a6a8b6'), hexa('#f2f0f8')
VIOLET, PALE, CORE = hexa('#7440e8'), hexa('#a27cff'), hexa('#ead9ff')
C = {'chest': 1}


def build(look=False):
    m = Model('canary', Proportions(size=1.2, leg=1.2, torso=0.98, neck=1.25, shoulder=0.92, arm=1.12, forearm=1.2))
    for s in ('L', 'R'):
        limbs(m, s)
    body(m)
    cage(m)
    claw(m, 'R')
    claw(m, 'L')
    m.save(look, reach=0.4)


def feather(m, p, along, out, long, wide, bones, k):
    """One leaf of cut tin: a spine, two bevels, a notched end."""
    along, out = along.normalized(), out.normalized()
    side = along.cross(out).normalized()
    paint, dark = mix(TIN, TIN_PALE, k), mix(TIN_DARK, TIN, k * 0.6)
    a, b, t = p, p + along * long * 0.6 + out * 0.03, p + along * long
    l, r = (p + along * long * 0.5 + side * s * wide * 0.5 - out * 0.014 for s in (1, -1))
    for q, c in (((a, b, l), paint), ((b, t, l), paint), ((a, r, b), dark), ((b, r, t), dark)):
        m.face(*[m.vert(v, c, bones) for v in q])


def limbs(m, s):
    x = 1 if s == 'L' else -1
    hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
    m.limb(hip, knee, [0.1, 0.085, 0.05], {f'thigh{s}': 1}, SKIN)
    m.limb(knee, ankle, [0.05, 0.05, 0.034, 0.036], lambda k: {f'thigh{s}': max(0, 0.5 - k * 3), f'shin{s}': 1 - max(0, 0.5 - k * 3)}, IRON_PALE, seg=6)
    for i in range(6):
        p = knee.lerp(ankle, 0.1 + i * 0.14)
        m.limb(p, p - Vector((0, 0, 0.028)), [0.055, 0.052], {f'shin{s}': 1}, IRON, seg=6)
    # Bird's feet: three toes before, one behind.
    for a, long, b in ((-0.5, 0.25, 'toe'), (0.0, 0.29, 'toe'), (0.5, 0.25, 'toe'), (math.pi, 0.16, 'foot')):
        d = Vector((math.sin(a), -math.cos(a), 0))
        root = Vector((ankle.x, ankle.y - 0.02, 0.05))
        m.limb(root, root + d * long * 0.6 + Vector((0, 0, 0.02)), [0.036, 0.032, 0.028], {f'foot{s}': 1}, IRON_PALE, seg=5)
        m.limb(root + d * long * 0.6 + Vector((0, 0, 0.02)), root + d * long - Vector((0, 0, 0.04)), [0.028, 0.016, 0.003], {f'{b}{s}': 1}, STEEL, seg=5)
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    m.limb(sh + Vector((-x * 0.06, 0, -0.01)), el, [0.085, 0.08, 0.06, 0.05], lambda k: {'chest': max(0, 0.5 - k * 3), f'arm{s}': 1 - max(0, 0.5 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, SKIN)
    m.limb(el, wr, [0.045, 0.052, 0.042, 0.034], {f'forearm{s}': 1}, SKIN)
    m.limb(el.lerp(wr, 0.45), wr, [0.07, 0.06, 0.054], {f'forearm{s}': 1}, IRON, seg=7)
    # Wings, of a kind: rows of tin along the back of the arm, longest at the elbow.
    for a, b, bone, n, base in ((sh, el, f'arm{s}', 5, 0.24), (el, wr, f'forearm{s}', 5, 0.38)):
        for i in range(n):
            k = (i + 0.4) / n
            long = base + (0.14 * k if bone.startswith('arm') else -0.2 * k)
            for row, back in ((0, 0.6), (1, 0.95)):
                feather(m, a.lerp(b, k) + Vector((0, 0.03 + 0.02 * row, 0.05 - 0.05 * row)), Vector((x * 0.55, back, -0.5 - 0.3 * row)), Vector((0, 0.35, 1)), long * (1 - 0.2 * row), 0.13, {bone: 1}, abs(noise(i * 1.7 + row, 3)))
    m.box(wr + Vector((x * 0.055, 0, -0.005)), (0.11, 0.09, 0.065), {f'hand{s}': 1}, SKIN, taper=0.8)


def body(m):
    z = lambda b: m.head(b).z
    rows = [(z('hips') - 0.05, 0.125, 0.11, {'hips': 1}), (z('spine1'), 0.095, 0.085, {'spine1': 1}), (z('spine2') + 0.02, 0.115, 0.105, {'spine2': 1}), (z('chest') + 0.03, 0.17, 0.17, C), (z('chest') + 0.14, 0.165, 0.145, C), (z('neck') + 0.02, 0.07, 0.07, {'chest': 0.6, 'neck': 0.4})]
    m.loft([Ring((0, 0.0, h), rx, ry, b) for h, rx, ry, b in rows], SKIN, 12)
    # A keel of a breast, scaled in tin.
    for row in range(5):
        h, w = z('chest') + 0.17 - row * 0.075, 5 - (row % 2)
        for i in range(w):
            a = -math.pi / 2 + (i - (w - 1) / 2) * 0.44
            r = 0.175 - 0.018 * row + 0.012
            out = Vector((math.cos(a), math.sin(a), 0.1))
            feather(m, Vector((math.cos(a) * r, math.sin(a) * r, h)), Vector((out.x * 0.15, out.y * 0.15, -1)), out, 0.17, 0.12, C if row < 3 else {'spine2': 1}, abs(noise(i + row * 2.3, 6)))
    for x in (1, -1):
        for i in range(5):
            feather(m, Vector((x * (0.06 + 0.035 * i), 0.09 - 0.01 * i, z('neck') - 0.02)), Vector((x * (0.3 + 0.2 * i), 0.5, 0.25 - 0.22 * i)), Vector((0, 0.2, 1)), 0.27 - 0.015 * i, 0.12, C, 0.25 * i % 1)
    # Tail: long strips that drag and ring.
    top, low = z('hips') + 0.02, 0.32
    for n, a in enumerate((0.75, 1.15, math.pi / 2, math.pi - 1.15, math.pi - 0.75)):
        name = f'tail{n}'
        out = Vector((math.cos(a), math.sin(a), 0))
        pts = [out * (0.11 + 0.26 * k) + Vector((0, 0, top + (low + 0.12 * abs(n - 2) - top) * k)) for k in (0, 0.4, 0.75, 1)]
        m.cloth_bones(name, 'hips', pts)
        for i in range(3):
            feather(m, pts[i] + out * 0.02, pts[i + 1] - pts[i] - out * 0.02, out, (pts[i + 1] - pts[i]).length * 1.35, 0.15 - 0.02 * i, {f'cloth_{name}_{i}': 1}, 0.2 + 0.3 * ((n + i) % 3))
    for x in (1, -1):
        for i in range(3):
            feather(m, Vector((x * (0.1 + 0.012 * i), -0.06 + 0.06 * i, top + 0.02)), Vector((x * 0.35, 0.1 * i, -1)), Vector((x, -0.3, 0.2)), 0.36, 0.14, {f'thigh{"L" if x > 0 else "R"}': 0.5, 'hips': 0.5}, 0.3 * i)


def cage(m):
    """No head: a birdcage on a neck of wire, its door hanging, and a light that beats about inside."""
    c, H = m.head('head') + Vector((0, -0.02, 0.0)), {'head': 1}
    m.limb(m.head('neck') - Vector((0, 0, 0.03)), c, [0.045, 0.036, 0.05], lambda k: {'neck': 1 - k, 'head': k}, IRON_PALE, seg=7)
    wide, tall = 0.2, 0.27
    m.loft([Ring(c + Vector((0, 0, h)), r, r, H, color=p) for h, r, p in ((-0.03, 0.09, IRON), (0.0, 0.215, IRON), (0.035, 0.22, IRON_PALE), (0.04, 0.19, SOOT))], IRON, 14)
    dome = lambda k: (wide * math.cos(k * math.pi / 2) ** 0.7, tall + 0.2 * math.sin(k * math.pi / 2))
    for i in range(12):
        a = TAU * (i + 0.5) / 12
        d = Vector((math.cos(a), math.sin(a), 0))
        # The door has gone from its front.
        low = 0.18 if i in (8, 9) else 0.03
        pts = [c + d * wide + Vector((0, 0, low)), c + d * wide + Vector((0, 0, tall))] + [c + d * r + Vector((0, 0, h)) for r, h in (dome(k) for k in (0.3, 0.6, 0.85, 1))]
        m.rope(pts, 0.0105, H, IRON_PALE, seg=4, twist=False)
    for h, r in ((0.18, wide), (tall, wide + 0.004), (tall + 0.11, wide * 0.82)):
        m.rope([c + Vector((math.cos(TAU * i / 14) * r, math.sin(TAU * i / 14) * r, h)) for i in range(15)], 0.013, H, IRON, seg=4, twist=False)
    door = [c + Vector((0.055, -wide, 0.17)), c + Vector((0.09, -wide - 0.13, 0.15)), c + Vector((0.09, -wide - 0.13, 0.03)), c + Vector((0.055, -wide, 0.04))]
    m.rope(door + door[:1], 0.011, H, IRON_PALE, seg=4, twist=False)
    top = c + Vector((0, 0, tall + 0.2))
    m.rope([top + Vector((math.sin(a) * 0.055, 0, 0.055 - math.cos(a) * 0.055)) for a in [TAU * i / 9 for i in range(10)]], 0.014, H, IRON_PALE, seg=4, twist=False)
    # The bird: a beaked spark with its wings up.
    b = c + Vector((0, 0, 0.17))
    m.limb(b + Vector((0, 0.07, -0.07)), b + Vector((0, -0.05, 0.09)), [0.02, 0.078, 0.07, 0.045], H, PALE, seg=7, glow=1)
    m.limb(b + Vector((0, -0.03, 0.07)), b + Vector((0, -0.16, 0.05)), [0.04, 0.03, 0.003], H, CORE, seg=5, glow=1)
    for x in (1, -1):
        m.limb(b + Vector((x * 0.03, 0.02, 0.0)), b + Vector((x * 0.14, 0.05, 0.16)), [0.035, 0.045, 0.004], H, VIOLET, seg=4, glow=1)


def claw(m, s):
    """A sickle as long as its arm. The right one is the weapon the game follows; the left goes on from the wrist."""
    wr = m.head(f'hand{s}')
    if s == 'R':
        g = wr + Vector((-0.065, 0, -0.03))
        m.extra['weapon'] = ('handR', g, g + Vector((0, -0.3, 0)))
        W, ahead, bend = {'weapon': 1}, Vector((0, -1, 0)), Vector((0, 0, -1))
    else:
        g = wr + Vector((0.08, 0, 0))
        W, ahead, bend = {'handL': 1}, Vector((1, 0, 0)), Vector((0, -1, 0))
    flat = ahead.cross(bend)
    m.limb(g - ahead * 0.1, g + ahead * 0.2, [0.036, 0.044, 0.034], W, IRON, seg=6)
    m.limb(g + ahead * 0.14, g + ahead * 0.2, [0.056, 0.056], W, IRON_PALE, seg=6)
    path = ((0.16, 0.0, 0.05), (0.42, -0.07, 0.066), (0.7, -0.08, 0.07), (0.96, -0.01, 0.062), (1.16, 0.13, 0.044), (1.28, 0.3, 0.004))
    prev = None
    for i, (y, h, w) in enumerate(path):
        c = g + ahead * y + bend * h
        n = path[min(i + 1, 5)]
        o = path[max(i - 1, 0)]
        t = (ahead * (n[0] - o[0]) + bend * (n[1] - o[1])).normalized()
        edge = t.cross(flat).normalized()
        if edge.dot(bend) < 0:
            edge = -edge
        ring = [c + edge * w, c + flat * 0.014, c - edge * w * 0.7, c - flat * 0.014]
        if prev:
            for j in range(4):
                k = (j + 1) % 4
                paint = STEEL if j in (0, 3) else IRON_PALE
                m.face(*[m.vert(v, paint, W) for v in (prev[j], prev[k], ring[k], ring[j])])
            # The inner edge is ground bright.
            q = [prev[0], ring[0], ring[0].lerp(ring[2], 0.3), prev[0].lerp(prev[2], 0.3)]
            for lift in (0.017, -0.017):
                m.face(*[m.vert(v + flat * lift, CORE, W, 1) for v in (q if lift > 0 else reversed(q))])
        prev = ring
