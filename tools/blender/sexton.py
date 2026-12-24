"""The Sexton: half of the great bell still on his back, a small one burning where his heart was, and its clapper on a chain."""
import math
import random

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

SKIN, SKIN_DARK, ROBE, BLACK = hexa('#a79f92'), hexa('#6d6660'), hexa('#2b2a33'), hexa('#131419')
WOOD, WOOD_DARK, IRON, ROPE, CLOTH = hexa('#6b4a32'), hexa('#3b2a20'), hexa('#454b55'), hexa('#a08a5e'), hexa('#c9c0a8')
EMBER, HOT = hexa('#ff5a1e'), hexa('#ffc25a')
BRONZE, BRONZE_DARK, BONE = hexa('#4f7d6e'), hexa('#1f2f2e'), hexa('#cfc4ab')
LINKS = 16
# Drawn at one size, then grown: a trunk too big for the legs that carry it.
SIZE, GROWN = 2.25, 1.22


def shape(size):
    return Proportions(size=size, leg=0.72, torso=1.14, neck=1.0, head=1.0, shoulder=1.25, arm=1.24, forearm=1.3, hip=1.25, foot=1.1)


def build(look=False):
    m = Model('sexton', shape(SIZE))
    for s in ('L', 'R'):
        leg(m, s)
        arm(m, s)
    torso(m)
    heart(m)
    robe(m)
    head(m)
    yoke(m)
    bell(m)
    clapper(m)
    m.grow(GROWN, shape(SIZE * GROWN))
    m.save(look, reach=1.0, view=7.4)


def leg(m, s):
    hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
    m.limb(hip, knee, [0.24, 0.23, 0.18, 0.15], {f'thigh{s}': 1}, ROBE, seg=9)
    m.limb(knee, ankle, [0.15, 0.17, 0.12, 0.09], lambda k: {f'thigh{s}': max(0, 0.5 - k * 3), f'shin{s}': 1 - max(0, 0.5 - k * 3)}, SKIN_DARK, seg=8)
    for i in range(6):
        k = 0.35 + i * 0.1
        m.limb(knee.lerp(ankle, k), knee.lerp(ankle, k + 0.075), [0.165 - i * 0.008, 0.17 - i * 0.01, 0.16 - i * 0.01], {f'shin{s}': 1}, CLOTH if i % 2 else mix(CLOTH, BLACK, 0.35), seg=8)
    heel, tip = ankle + Vector((0, 0.14, 0)), toe + Vector((0, -0.34, 0))
    m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h), w, h, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1))
            for k, w, h in ((0, 0.09, 0.1), (0.3, 0.13, 0.15), (0.6, 0.15, 0.11), (0.9, 0.15, 0.075), (1, 0.09, 0.05))], SKIN_DARK, 8)


def arm(m, s):
    """Too long, roped with muscle, hands like shovels."""
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    x = 1 if s == 'L' else -1
    m.limb(sh + Vector((-0.1 * x, 0, 0)), el, [0.2, 0.25, 0.2, 0.16, 0.13], lambda k: {'chest': max(0, 0.6 - k * 3), f'arm{s}': 1 - max(0, 0.6 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, SKIN, seg=9)
    m.limb(el, wr, [0.13, 0.185, 0.165, 0.115, 0.085], lambda k: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, SKIN, seg=9)
    for i in range(7):
        k = 0.42 + i * 0.08
        m.limb(el.lerp(wr, k), el.lerp(wr, k + 0.065), [0.165 - i * 0.009, 0.175 - i * 0.01, 0.16 - i * 0.01], {f'forearm{s}': 1}, CLOTH if i % 2 else mix(CLOTH, BLACK, 0.3), seg=9)
    H = {f'hand{s}': 1}
    m.box(wr + Vector((x * 0.13, 0, 0)), (0.24, 0.25, 0.15), H, SKIN, taper=0.85)
    for i in range(4):
        m.box(wr + Vector((x * 0.27, -0.095 + i * 0.063, -0.03)), (0.13, 0.054, 0.1), H, mix(SKIN, SKIN_DARK, 0.3))
        m.box(wr + Vector((x * 0.27, -0.095 + i * 0.063, -0.115)), (0.075, 0.052, 0.12), H, mix(SKIN, SKIN_DARK, 0.6))
    m.box(wr + Vector((x * 0.13, -0.16, -0.05)), (0.17, 0.07, 0.08), H, mix(SKIN, SKIN_DARK, 0.4))


def torso(m):
    z = lambda b: m.head(b).z
    c0, c1 = z('chest'), z('neck')
    rows = [(z('hips') - 0.1, 0.33, 0.25, 0, {'hips': 1}), (z('spine1'), 0.28, 0.2, 0.02, {'hips': 0.4, 'spine1': 0.6}), (z('spine2') - 0.08, 0.26, 0.19, 0.03, {'spine1': 0.7, 'spine2': 0.3})]
    for i in range(7):
        k = i / 6
        rows.append((z('spine2') + 0.04 + (c0 - z('spine2') + 0.14) * k, 0.31 + 0.15 * k, 0.235 + 0.085 * k, 0.02, {'spine2': 1 - k, 'chest': k}))
    rows += [(c0 + 0.3, 0.53, 0.32, 0.04, {'chest': 1}), (c1 - 0.02, 0.4, 0.28, 0.06, {'chest': 1}), (c1 + 0.1, 0.16, 0.16, 0.03, {'chest': 0.4, 'neck': 0.6})]

    # The front of the chest is a hole: black inside, with the ribs bent across it.
    def ahead(a):
        return abs((a + math.pi / 2 + math.pi) % TAU - math.pi)
    def open_(i):
        return 0.0 if i < 3 or i > 9 else [0.45, 0.9, 1, 1, 1, 0.8, 0.35][i - 3]
    m.loft([Ring((0, dy, h), rx, ry, b,
                 shape=lambda a, o=open_(i): 1 - 0.72 * o * max(0, 1 - (ahead(a) / 0.95) ** 4),
                 color=lambda a, i=i, o=open_(i): mix(mix(SKIN, SKIN_DARK, 0.2 + 0.3 * max(0, math.sin(a))), BLACK, 1.0 if o and ahead(a) < 0.8 else 0))
            for i, (h, rx, ry, dy, b) in enumerate(rows)], SKIN, 28)
    for x in (1, -1):
        m.limb((0.04 * x, -0.255, c1 - 0.05), (0.46 * x, -0.13, c1 + 0.0), [0.036, 0.05, 0.036], {'chest': 1}, SKIN, seg=6)
        for i in range(6):
            k = i / 5
            h, w, d = z('spine2') + 0.03 + (c0 + 0.24 - z('spine2')) * k, 0.33 + 0.15 * k, 0.26 + 0.09 * k
            end = 0.42 if i in (0, 3) and x > 0 else 0.13
            pts = [(x * math.sin(a) * w, -math.cos(a) * d + 0.01, h - 0.1 * math.cos(a)) for a in [1.35 + (end - 1.35) * j / 6 for j in range(7)]]
            m.rope(pts, 0.03, {'spine2': 1 - k, 'chest': k}, BONE, seg=5, twist=False)
    for i in range(8):
        k = i / 7
        m.box((0, 0.24 + 0.1 * math.sin(k * 2.6), z('spine1') + (c1 - z('spine1')) * k), (0.07, 0.12, 0.09), {'spine1': 1 - k, 'chest': k}, SKIN, taper=0.6)


def heart(m):
    """The smallest bell of the tower, hung behind his ribs and red hot: he only stops when it does."""
    c = m.head('chest') + Vector((0, -0.1, 0.02))
    B = {'spine2': 0.4, 'chest': 0.6}
    m.rope([c + Vector((0, 0, 0.3)), c + Vector((0, 0, 0.16))], 0.02, B, ROPE, seg=4)
    m.loft([Ring(c + Vector((0, 0, h)), r, r, B, color=p) for h, r, p in
            ((-0.18, 0.15, HOT), (-0.13, 0.135, EMBER), (-0.02, 0.1, HOT), (0.08, 0.09, EMBER), (0.14, 0.06, EMBER), (0.17, 0.02, EMBER))], EMBER, 10, glow=1)


def robe(m):
    """A sexton's long skirt, tied with bell rope, torn where he has dragged it down the stairs."""
    top, low = m.head('spine1').z + 0.05, 0.16
    columns = {'front': -math.pi / 2, 'left': 0.0, 'back': math.pi / 2, 'right': math.pi}
    for name, a in columns.items():
        m.cloth_bones(name, 'hips', [(math.cos(a) * (0.32 + 0.24 * k), math.sin(a) * (0.26 + 0.24 * k), top + (low - top) * k) for k in (0, 0.4, 0.72, 1)])

    def carry(k):
        def at(a):
            if k < 0.12:
                return {'hips': 1}
            out = {}
            for name, c in columns.items():
                w = max(0, 1.7 - abs((a - c + math.pi) % TAU - math.pi)) ** 2
                if w:
                    out[f'cloth_{name}_{min(2, int(k * 3))}'] = w
            side = math.cos(a)
            leg_ = 0.45 * abs(side) * (1 - k * 0.5)
            total = sum(out.values())
            out = {b: w / total * (1 - leg_) for b, w in out.items()}
            out['thighL' if side > 0 else 'thighR'] = leg_
            return out
        return at
    m.loft([Ring((0, 0.0, top + (low - top) * k), 0.34 + 0.34 * k ** 0.8, 0.27 + 0.32 * k ** 0.8, carry(k),
                 shape=lambda a, k=k: 1 + 0.11 * k * math.sin(a * 10) + 0.07 * k * noise(a * 6, 2),
                 lift=(lambda a: 0.26 * abs(noise(a * 8, 5)) + 0.1 * abs(math.sin(a * 8))) if k == 1 else None,
                 color=lambda a, k=k: mix(ROBE, BLACK, 0.6 * k)) for k in (0, 0.1, 0.25, 0.45, 0.65, 0.84, 1)], ROBE, 34, caps=(False, False))
    for j in range(3):
        pts = [(math.cos(a) * 0.37, math.sin(a) * 0.3, top - 0.03 + j * 0.055 + 0.03 * math.sin(a + j)) for a in [TAU * i / 20 for i in range(21)]]
        m.rope(pts, 0.036, {'hips': 0.7, 'spine1': 0.3}, ROPE, seg=5)
    # The rope's two ends hang in front; keys to doors that are gone.
    for name, x, length in (('ropeA', 0.1, 1.0), ('ropeB', -0.03, 0.72)):
        pts = [(x, -0.33 - 0.03 * i, top - 0.02 - length * i / 4) for i in range(5)]
        m.cloth_bones(name, 'hips', pts)
        m.rope(pts, 0.034, [{'hips': 1}] + [{f'cloth_{name}_{i}': 1} for i in range(4)], ROPE, seg=5)
        m.limb(pts[-1], Vector(pts[-1]) - Vector((0, 0, 0.2)), [0.05, 0.075, 0.06, 0.03], {f'cloth_{name}_3': 1}, IRON if name == 'ropeA' else ROPE, seg=6)


def head(m):
    """Wrapped blind-tight round the ears; only a mouth is left."""
    c = m.head('head') + Vector((0, -0.05, 0.17))
    H = {'head': 1}
    m.limb(m.head('neck') + Vector((0, 0.03, -0.06)), c + Vector((0, 0.03, -0.12)), [0.14, 0.12, 0.12], lambda k: {'neck': 1 - k, 'head': k}, SKIN, seg=9)
    rows = [(-0.26, 0.07, 0.09, -0.1), (-0.19, 0.115, 0.14, -0.06), (-0.08, 0.15, 0.185, -0.02), (0.05, 0.172, 0.21, 0.0), (0.16, 0.155, 0.19, 0.015), (0.25, 0.09, 0.11, 0.03), (0.275, 0.02, 0.03, 0.03)]
    m.loft([Ring((0, c.y + dy, c.z + z), rx, ry, H) for z, rx, ry, dy in rows], SKIN, 12)
    for i, (z, r, tilt) in enumerate(((-0.02, 1.0, 0.05), (0.045, 1.07, -0.04), (0.11, 1.03, 0.06), (0.17, 0.95, -0.05), (0.21, 0.8, 0.04))):
        m.loft([Ring((0, c.y + 0.005, c.z + z + dz), 0.176 * r * g, 0.213 * r * g, H, lift=lambda a, t=tilt: math.cos(a) * t)
                for dz, g in ((-0.045, 1.0), (-0.035, 1.05), (0.03, 1.05), (0.045, 0.98))], CLOTH if i % 2 else mix(CLOTH, BLACK, 0.22), 14, caps=(False, False))
    for x in (1, -1):
        m.limb((x * 0.165, c.y + 0.01, c.z + 0.02), (x * 0.26, c.y + 0.01, c.z + 0.02), [0.075, 0.1, 0.075, 0.03], H, IRON, seg=8)
    # A mouth held open: he can't hear himself.
    m.box((0, c.y - 0.2, c.z - 0.15), (0.1, 0.06, 0.09), H, (0, 0, 0), taper=0.7)
    m.box((0, c.y - 0.215, c.z - 0.112), (0.085, 0.03, 0.02), H, CLOTH)
    # A crown of the nails that held the bell, driven in through the bandage.
    m.loft([Ring((0, c.y + 0.01, c.z + z), 0.178 * g, 0.21 * g, H) for z, g in ((0.16, 1.0), (0.165, 1.08), (0.225, 1.02), (0.23, 0.9))], IRON, 14, caps=(False, False))
    for i, h in enumerate((0.34, 0.2, 0.42, 0.24, 0.3, 0.46, 0.22, 0.36, 0.26)):
        a = TAU * i / 9 - 0.4
        base = Vector((math.cos(a) * 0.165, c.y + 0.01 + math.sin(a) * 0.195, c.z + 0.17))
        m.limb(base, base + Vector((math.cos(a) * h * 0.42, math.sin(a) * h * 0.42, h)), [0.034, 0.028, 0.004], H, IRON, seg=4)
    # The bell ropes he has chewed through hang from his jaw.
    pts = [Vector((0, c.y - 0.19 - 0.015 * i, c.z - 0.2 - 0.16 * i)) for i in range(5)]
    m.cloth_bones('beard', 'head', pts)
    for i, (x, length) in enumerate(((-0.1, 0.55), (-0.055, 0.85), (0.0, 1.0), (0.05, 0.75), (0.095, 0.9))):
        line = [Vector((x * (1 + 0.25 * j), p.y + 0.03 * abs(x) * 10, pts[0].z + (p.z - pts[0].z) * length + 0.02)) for j, p in enumerate(pts)]
        m.rope(line, 0.026, [H] + [{f'cloth_beard_{j}': 1} for j in range(4)], ROPE if i % 2 else mix(ROPE, BLACK, 0.3), seg=5)
    # A rag tail from the bandage.
    pts = [(0.05, c.y + 0.22, c.z + 0.06), (0.08, c.y + 0.3, c.z - 0.15), (0.1, c.y + 0.33, c.z - 0.42), (0.1, c.y + 0.35, c.z - 0.7)]
    m.cloth_bones('rag', 'head', pts)
    prev = None
    for i, p in enumerate(pts):
        b = {'head': 1} if i == 0 else {f'cloth_rag_{i - 1}': 1}
        w = 0.05 + 0.012 * i
        row = [m.vert(Vector(p) + Vector((dx, dy, 0)), mix(CLOTH, BLACK, 0.12 * i), b) for dx, dy in ((-w, 0), (0, 0.015), (w, 0), (0, -0.015))]
        if prev:
            for q in range(4):
                m.face(prev[q], prev[(q + 1) % 4], row[(q + 1) % 4], row[q])
        prev = row


def yoke(m):
    """The bell's headstock, still strapped to him: a timber wider than he is tall is long, with its iron and cut ropes."""
    z, y = m.head('neck').z + 0.12, 0.33
    C = {'chest': 1}
    half = 1.42
    rings = []
    for k in (-1, -0.92, -0.6, -0.25, 0, 0.25, 0.6, 0.92, 1):
        fat = 1 + 0.35 * (1 - abs(k)) ** 0.7
        rings.append(Ring((half * k, y - 0.1 * (1 - abs(k)), z + 0.12 * (1 - abs(k)) ** 0.5 - 0.06 * abs(k)), 0.14 * fat, 0.17 * fat, C, (0, 1, 0), (0, 0, 1),
                          shape=lambda a: 1 / max(abs(math.cos(a)), abs(math.sin(a))) ** 0.75, color=lambda a, k=k: mix(WOOD, WOOD_DARK, 0.35 + 0.35 * noise(a * 3 + k * 5, 1))))
    m.loft(rings, WOOD, 12)
    for k in (-0.84, -0.42, 0.42, 0.84):
        f = 1 + 0.35 * (1 - abs(k)) ** 0.7
        m.loft([Ring((half * k + dx, y - 0.1 * (1 - abs(k)), z + 0.12 * (1 - abs(k)) ** 0.5 - 0.06 * abs(k)), 0.165 * f, 0.195 * f, C, (0, 1, 0), (0, 0, 1),
                     shape=lambda a: 1 / max(abs(math.cos(a)), abs(math.sin(a))) ** 0.75) for dx in (-0.05, 0.05)], IRON, 12)
    # Straps under the arms, and ropes that end where the bell was cut away.
    for x in (1, -1):
        m.rope([(x * 0.3, y - 0.14, z), (x * 0.4, 0.05, z + 0.12), (x * 0.36, -0.26, z - 0.12), (x * 0.38, -0.27, z - 0.42), (x * 0.42, -0.05, z - 0.62), (x * 0.36, 0.26, z - 0.42), (x * 0.3, y - 0.06, z - 0.1)], 0.045, C, ROPE, seg=6)
        for i, (px, length) in enumerate(((1.28, 1.35), (0.98, 0.8), (1.12, 1.0))):
            name = f'cut{"L" if x > 0 else "R"}{i}'
            pts = [(x * px, y + 0.03 * i, z - 0.18 - length * j / 4) for j in range(5)]
            m.cloth_bones(name, 'chest', pts)
            m.rope(pts, 0.036, [C] + [{f'cloth_{name}_{j}': 1} for j in range(4)], ROPE, seg=5)
            if i == 0:
                end = Vector(pts[-1])
                m.limb(end, end - Vector((0, 0, 0.24)), [0.05, 0.13, 0.16, 0.17], {f'cloth_{name}_3': 1}, IRON, seg=8)


def bell(m):
    """The half of the great bell that did not fall, hung from the yoke behind his head: its cracks still burn."""
    z, C, rnd = m.head('neck').z, {'chest': 1}, random.Random(4)
    centre = 0.36
    profile = [(-1.42, 1.06), (-1.34, 1.05), (-1.2, 0.95), (-0.95, 0.85), (-0.6, 0.78), (-0.2, 0.735), (0.2, 0.7), (0.52, 0.66), (0.76, 0.56), (0.92, 0.4), (0.98, 0.2)]
    steps = 15
    # Where the metal tore: how far round the back each height still reaches, left and right.
    torn = [(0.62, 2.7), (0.5, 2.62), (0.3, 2.78), (0.12, 2.95), (0.22, 3.1), (0.02, 2.88), (0.12, 3.12), (0.3, 2.9), (0.16, 3.0), (0.4, 2.7), (0.5, 2.6)]

    def on(row, k, r=0.0):
        """A point on the bell: `row` may be between two rows, `k` runs from the left tear to the right one."""
        i = min(len(profile) - 2, int(row))
        f = row - i
        h, w = [profile[i][n] + (profile[i + 1][n] - profile[i][n]) * f for n in (0, 1)]
        a0, a1 = [torn[i][n] + (torn[i + 1][n] - torn[i][n]) * f for n in (0, 1)]
        a = a0 + (a1 - a0) * k
        return Vector((math.cos(a) * (w + r), centre + math.sin(a) * (w + r) * 0.78, z + 0.1 + h))
    rows = {}
    for side, r in (('out', 0.0), ('in', -0.075)):
        rows[side] = [[m.vert(on(i, j / steps, r), mix(BRONZE if side == 'out' else BRONZE_DARK, BRONZE_DARK, 0.5 + 0.5 * noise(i * 0.7 + j * 0.45, 3)), C) for j in range(steps + 1)] for i in range(len(profile))]
    out, inn = rows['out'], rows['in']
    for i in range(len(profile) - 1):
        for j in range(steps):
            m.face(out[i][j], out[i][j + 1], out[i + 1][j + 1], out[i + 1][j])
            m.face(inn[i + 1][j], inn[i + 1][j + 1], inn[i][j + 1], inn[i][j])
        m.face(inn[i][0], out[i][0], out[i + 1][0], inn[i + 1][0])
        m.face(out[i][steps], inn[i][steps], inn[i + 1][steps], out[i + 1][steps])
    for i, flip in ((0, False), (len(profile) - 1, True)):
        for j in range(steps):
            q = (out[i][j], inn[i][j], inn[i][j + 1], out[i][j + 1])
            m.face(*(reversed(q) if flip else q))
    # Raised bands, and the letters nobody can read any more.
    for row, r in ((1.6, 0.05), (2.3, 0.035), (6.2, 0.04), (6.8, 0.04)):
        m.rope([on(row, j / 18, 0.01) for j in range(19)], r, C, mix(BRONZE, BONE, 0.12), seg=4, twist=False)
    for j in range(13):
        at = on(6.5, 0.08 + j * 0.07, 0.02)
        m.box(at, (0.05 + 0.03 * rnd.random(), 0.05, 0.1), C, BRONZE)
    # The cracks: seen from the front inside the bell, and from behind on its back.
    def crack(row, k, dr, dk, n, fat):
        for _ in range(n):
            nr, nk = row + dr * rnd.uniform(0.6, 1.3), k + dk * rnd.uniform(-1.2, 1.6)
            if not (0 < nr < len(profile) - 1 and 0.02 < nk < 0.98):
                return
            for r in (0.004, -0.08):
                m.limb(on(row, k, r), on(nr, nk, r), [fat, fat * 0.8], C, EMBER, seg=4, glow=1)
            if fat > 0.018 and rnd.random() < 0.6:
                crack(nr, nk, dr * 0.5, dk * -2.2, 3, fat * 0.55)
            row, k, fat = nr, nk, fat * 0.92
    crack(9.7, 0.42, -0.75, 0.045, 12, 0.034)
    crack(9.0, 0.7, -0.7, -0.05, 9, 0.028)
    crack(0.2, 0.2, 0.7, 0.05, 8, 0.03)
    crack(0.2, 0.83, 0.75, -0.03, 6, 0.026)
    # Its iron loops, bent over the yoke.
    for x in (-0.3, 0.0, 0.3):
        m.rope([(x, centre + 0.1, z + 1.05), (x * 1.1, centre - 0.05, z + 1.28), (x * 1.2, centre - 0.22, z + 1.12)], 0.055, C, IRON, seg=5, twist=False)


def ball(m, c, bones):
    """Iron plates over a core that never cools: the light comes out between them."""
    def at(u, v, r):
        return c + Vector((math.cos(u) * math.cos(v) * r, -math.sin(v) * r * 1.12, math.sin(u) * math.cos(v) * r))
    m.loft([Ring(c + Vector((0, -math.sin(v) * 0.4, 0)), math.cos(v) * 0.36, math.cos(v) * 0.36, bones, (1, 0, 0), (0, 0, 1), color=HOT if i % 2 else EMBER)
            for i, v in enumerate((-1.4, -0.9, -0.4, 0, 0.4, 0.9, 1.4))], EMBER, 12, glow=1)
    rnd = random.Random(2)
    bands = ((-1.45, -0.72, 5), (-0.66, -0.1, 7), (-0.02, 0.52, 7), (0.6, 1.2, 5))
    for i, (v0, v1, n) in enumerate(bands):
        for j in range(n):
            u0, u1 = TAU * (j + 0.09 + i * 0.4) / n, TAU * (j + 0.91 + i * 0.4) / n
            r = 0.415 + rnd.uniform(-0.015, 0.02)
            corners = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            jig = [(u + rnd.uniform(-0.05, 0.05), v + rnd.uniform(-0.05, 0.05)) for u, v in corners]
            low = [m.vert(at(u, v, 0.34), BLACK, bones) for u, v in jig]
            top = [m.vert(at(u + (mu - u) * 0.12, v + (mv - v) * 0.12, r), IRON, bones) for (u, v), (mu, mv) in zip(jig, [((u0 + u1) / 2, (v0 + v1) / 2)] * 4)]
            mid = m.vert(at((u0 + u1) / 2, (v0 + v1) / 2, r * 1.05), mix(IRON, BONE, 0.12), bones)
            for q in range(4):
                p = (q + 1) % 4
                m.face(low[p], low[q], top[q], top[p])
                m.face(top[p], top[q], mid)


def clapper(m):
    """The bell's iron tongue, struck so often that its ball never cools. The game places it and each link itself."""
    wr = m.head('handR')
    grip = wr + Vector((-0.13, 0, -0.06))
    m.extra['weapon'] = ('handR', grip, grip + Vector((0, -0.4, 0)))
    W = {'weapon': 1}
    m.limb(grip + Vector((0, 0.42, 0)), grip + Vector((0, -0.42, 0)), [0.05, 0.062, 0.055, 0.055, 0.062, 0.05], W, WOOD, seg=7)
    m.limb(grip + Vector((0, -0.4, 0)), grip + Vector((0, -0.52, 0)), [0.075, 0.085, 0.06], W, IRON, seg=8)
    at = grip + Vector((0, -3.0, 0))
    m.extra['clapper'] = ('hips', at, at + Vector((0, -0.4, 0)))
    C = {'clapper': 1}
    m.limb(at + Vector((0, 0.42, 0)), at + Vector((0, 0, 0)), [0.09, 0.07, 0.085, 0.12], C, IRON, seg=8)
    ball(m, at + Vector((0, -0.42, 0)), C)
    for i in range(LINKS):
        y = grip.y - 0.55 - i * 0.12
        p = Vector((grip.x, y, grip.z))
        name = f'chain_{i}'
        m.extra[name] = ('hips', p, p + Vector((0, -0.12, 0)))
        flat = i % 2
        ring = []
        for j in range(7):
            a = TAU * j / 6
            s, c = math.sin(a) * 0.052, math.cos(a) * 0.1
            ring.append(p + Vector((s if flat else 0, c, 0 if flat else s)))
        m.rope(ring, 0.021, {name: 1}, IRON, seg=4, twist=False)
