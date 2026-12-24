"""The Sexton: bent under the yoke the bell hung from, bandaged ears, and the bell's clapper on its chain."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

SKIN, SKIN_DARK, ROBE, BLACK = hexa('#a79f92'), hexa('#6d6660'), hexa('#2b2a33'), hexa('#131419')
WOOD, WOOD_DARK, IRON, ROPE, CLOTH = hexa('#6b4a32'), hexa('#3b2a20'), hexa('#454b55'), hexa('#a08a5e'), hexa('#c9c0a8')
EMBER, HOT = hexa('#ff5a1e'), hexa('#ffc25a')
LINKS = 16


def build(look=False):
    m = Model('sexton', Proportions(size=2.25, leg=0.86, torso=1.12, neck=1.0, head=1.0, shoulder=1.2, arm=1.18, forearm=1.22, hip=1.25, foot=1.1))
    for s in ('L', 'R'):
        leg(m, s)
        arm(m, s)
    torso(m)
    robe(m)
    head(m)
    yoke(m)
    clapper(m)
    m.save(look, reach=0.9, view=6.4)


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
    ribs = lambda a, k: 1 + 0.03 * math.sin(k * 34) * max(0, -math.sin(a) + 0.3)
    rows = [(z('hips') - 0.1, 0.33, 0.25, 0, {'hips': 1}), (z('spine1'), 0.29, 0.21, 0.02, {'hips': 0.4, 'spine1': 0.6}), (z('spine2') - 0.08, 0.27, 0.2, 0.03, {'spine1': 0.7, 'spine2': 0.3})]
    for i in range(7):
        k = i / 6
        rows.append((z('spine2') + 0.04 + (c0 - z('spine2') + 0.1) * k, 0.31 + 0.13 * k + (0.02 if i % 2 else 0), 0.235 + 0.075 * k + (0.02 if i % 2 else 0), 0.02, {'spine2': 1 - k, 'chest': k}))
    rows += [(c0 + 0.27, 0.5, 0.31, 0.04, {'chest': 1}), (c1 - 0.02, 0.38, 0.27, 0.06, {'chest': 1}), (c1 + 0.1, 0.15, 0.16, 0.03, {'chest': 0.4, 'neck': 0.6})]
    m.loft([Ring((0, dy, h), rx, ry, b, color=(lambda a, i=i: mix(SKIN, SKIN_DARK, (0.55 if i % 2 == 0 and 2 < i < 10 else 0.0) + 0.25 * max(0, math.sin(a)))))
            for i, (h, rx, ry, dy, b) in enumerate(rows)], SKIN, 16)
    # Collar bones, and a spine you can count.
    for x in (1, -1):
        m.limb((0.04 * x, -0.235, c1 - 0.05), (0.42 * x, -0.13, c1 - 0.01), [0.03, 0.04, 0.03], {'chest': 1}, SKIN, seg=6)
    for i in range(8):
        k = i / 7
        h = z('spine1') + (c1 - z('spine1')) * k
        m.box((0, 0.24 + 0.1 * math.sin(k * 2.6), h), (0.07, 0.12, 0.09), {'spine1': 1 - k, 'chest': k}, SKIN, taper=0.6)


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
    # The torn iron cradle that held the bell, standing up like a broken crown.
    for x, h, lean in ((-0.34, 0.62, -0.14), (-0.12, 0.34, 0.05), (0.14, 0.78, 0.02), (0.36, 0.45, 0.18)):
        m.limb((x, y - 0.06, z + 0.2), (x + lean, y - 0.02, z + 0.28 + h), [0.065, 0.055, 0.05, 0.02], C, IRON, seg=5, bow=(lean * 0.6, 0.05, 0))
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
    profile = [(0.0, 0.12, IRON, 0), (0.1, 0.25, IRON, 0), (0.24, 0.36, mix(IRON, EMBER, 0.4), 0), (0.4, 0.42, EMBER, 1), (0.56, 0.4, HOT, 1), (0.7, 0.3, EMBER, 1), (0.8, 0.16, HOT, 1)]
    rows = []
    for d, r, paint, glow in profile:
        rows.append([m.vert(at + Vector((math.cos(a) * r, -d, math.sin(a) * r)), paint, C, glow) for a in [TAU * i / 12 for i in range(12)]])
    for a, b in zip(rows, rows[1:]):
        for i in range(12):
            m.face(a[i], b[i], b[(i + 1) % 12], a[(i + 1) % 12])
    m.face(*rows[-1])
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
