"""The one who goes down after the bell: a deep hood, a bone mask, a heavy mantle, and one long red scarf."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

BLACK, COAT, LINING = hexa('#1c2026'), hexa('#2f3a46'), hexa('#171a20')
LEATHER, WRAP, BONE = hexa('#4a3a30'), hexa('#8d8674'), hexa('#e9e0c8')
RED, RED_DARK = hexa('#d8321f'), hexa('#8e1c14')
BRONZE, STEEL, IRON = hexa('#a8793c'), hexa('#cfd6d8'), hexa('#3a4048')


def build(look=False):
    m = Model('player', Proportions(size=1.02, leg=1.08, torso=0.97, head=0.95, shoulder=0.98, arm=1.0, forearm=1.0))
    for side in ('L', 'R'):
        leg(m, side)
        arm(m, side)
    torso(m)
    coat(m)
    mantle(m)
    hood(m)
    scarf(m)
    sword(m)
    m.save(look, reach=0.35)


def leg(m, s):
    hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
    m.limb(hip + (knee - hip) * 0.05, knee, [0.095, 0.092, 0.075, 0.06], lambda k: {f'thigh{s}': 1 - max(0, k - 0.8) * 2.5, f'shin{s}': max(0, k - 0.8) * 2.5}, BLACK)
    # A tall boot with a folded top and three straps.
    m.limb(knee.lerp(ankle, 0.0), knee.lerp(ankle, 1.02), [0.062, 0.078, 0.076, 0.056, 0.05], lambda k: {f'thigh{s}': max(0, 0.5 - k * 3), f'shin{s}': 1 - max(0, 0.5 - k * 3)}, LEATHER)
    m.limb(knee.lerp(ankle, 0.16), knee.lerp(ankle, 0.3), [0.094, 0.1, 0.086], {f'shin{s}': 1}, mix(LEATHER, BLACK, 0.4))
    for k in (0.5, 0.66, 0.82):
        m.limb(knee.lerp(ankle, k), knee.lerp(ankle, k + 0.055), [0.078 - k * 0.02] * 2, {f'shin{s}': 1}, BLACK)
    heel = ankle + Vector((0, 0.055, -0.05))
    tip = toe + Vector((0, -0.13, -0.005))
    rings = []
    for k, w, h, z in ((0, 0.036, 0.05, 0.0), (0.25, 0.046, 0.066, 0.012), (0.55, 0.05, 0.05, 0.0), (0.82, 0.05, 0.034, -0.012), (1, 0.024, 0.02, -0.02)):
        bones = {f'foot{s}': 1} if k < 0.6 else {f'toe{s}': 1}
        p = heel.lerp(tip, k)
        rings.append(Ring((p.x, p.y, max(0.0, p.z) + h + z * 0.2), w, h, bones, (1, 0, 0), (0, 0, 1)))
    m.loft(rings, LEATHER, 8)


def arm(m, s):
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    x = 1 if s == 'L' else -1
    bend = lambda k: {f'arm{s}': 1 - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}
    m.limb(sh + Vector((-x * 0.05, 0, 0)), el, [0.075, 0.07, 0.056, 0.05], bend, COAT)
    m.limb(el, wr, [0.05, 0.058, 0.05, 0.036], lambda k: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, COAT)
    # Wrapped forearms, and an iron guard on the sword arm's outside.
    for i in range(6):
        k = 0.34 + i * 0.105
        m.limb(el.lerp(wr, k), el.lerp(wr, k + 0.085), [0.057 - i * 0.0025, 0.06 - i * 0.003, 0.054 - i * 0.003], {f'forearm{s}': 1}, WRAP if i % 2 else mix(WRAP, BLACK, 0.25), seg=8)
    if s == 'R':
        for i in range(3):
            p = el.lerp(wr, 0.3 + i * 0.22)
            m.box(p + Vector((0, 0, 0.052)), (0.085, 0.085 - i * 0.012, 0.022), {f'forearm{s}': 1}, IRON, taper=0.7)
    # A closed fist.
    m.box(wr + Vector((x * 0.052, 0, -0.004)), (0.085, 0.088, 0.062), {f'hand{s}': 1}, LEATHER, taper=0.8)
    m.box(wr + Vector((x * 0.066, -0.028, -0.036)), (0.06, 0.07, 0.04), {f'hand{s}': 1}, mix(LEATHER, BLACK, 0.35))


def torso(m):
    z = lambda bone: m.head(bone).z
    spine = [
        (z('hips') - 0.07, 0.13, 0.1, {'hips': 1}), (z('hips') + 0.06, 0.14, 0.105, {'hips': 1}),
        (z('spine1') + 0.04, 0.122, 0.095, {'spine1': 1}), (z('spine2') + 0.04, 0.135, 0.105, {'spine2': 1}),
        (z('chest') + 0.05, 0.165, 0.12, {'chest': 1}), (z('chest') + 0.13, 0.15, 0.105, {'chest': 1}), (z('neck') + 0.01, 0.06, 0.06, {'chest': 0.5, 'neck': 0.5}),
    ]
    m.loft([Ring((0, 0.01, h), rx, ry, b) for h, rx, ry, b in spine], COAT, 12)
    # A wide sash belt with an iron buckle, and a baldric across the chest.
    h = z('spine1')
    m.loft([Ring((0, 0.01, h - 0.045 + i * 0.035), 0.142 + (0.007 if i in (1, 2) else 0), 0.114, {'hips': 0.5, 'spine1': 0.5}) for i in range(4)], LEATHER, 12)
    m.box((0.02, -0.112, h + 0.006), (0.07, 0.03, 0.07), {'hips': 0.5, 'spine1': 0.5}, BRONZE, taper=0.8)
    a, b = m.head('armL') + Vector((-0.04, -0.03, 0.05)), m.head('hips') + Vector((-0.13, -0.02, 0.09))
    m.limb(a + Vector((0, -0.1, -0.03)), b + Vector((0, -0.08, 0)), [0.024] * 5, lambda k: {'chest': 1 - k, 'spine1': k}, LEATHER, seg=4, bow=(0, -0.05, 0))


def coat(m):
    """Long split tails to the calf. Four loose chains carry them: two at the back, one at each side."""
    top = m.head('spine1').z - 0.02
    low = m.head('shinL').z * 0.45
    columns = {'backL': 0.62, 'backR': math.pi - 0.62, 'sideL': -0.35, 'sideR': math.pi + 0.35}
    for name, a in columns.items():
        points = [(math.cos(a) * (0.14 + 0.1 * k), 0.02 + math.sin(a) * (0.12 + 0.12 * k), top + (low - top) * k) for k in (0, 0.35, 0.68, 1)]
        m.cloth_bones(name, 'hips', points)

    def carry(k):
        def at(a):
            total, out = 0, {}
            for name, c in columns.items():
                d = abs((a - c + math.pi) % TAU - math.pi)
                w = max(0, 1.25 - d) ** 2
                if w:
                    out[f'cloth_{name}_{min(2, int(k * 3))}'] = w
                    total += w
            out = {b: w / total for b, w in out.items()}
            if k < 0.12:
                return {'hips': 1}
            return out
        return at

    half = lambda a0, a1, seed: m.loft([
        Ring((0, 0.02, top + (low - top) * k), 0.146 + 0.13 * k ** 0.8, 0.118 + 0.15 * k ** 0.8, carry(k),
             shape=lambda a, k=k: 1 + 0.12 * k * math.sin(a * 9 + seed) + 0.05 * k * noise(a * 5, seed),
             lift=(lambda a, k=k: 0.09 * noise(a * 7, seed) - 0.05 * abs(math.sin(a * 5))) if k == 1 else None,
             color=lambda a, k=k: mix(COAT, BLACK, 0.55 * k))
        for k in (0, 0.12, 0.3, 0.5, 0.7, 0.86, 1)], COAT, 14, open_from=(a0, a1))
    # Open at the front, slit at the back.
    half(-1.05, math.pi / 2 - 0.04, 3)
    half(math.pi / 2 + 0.04, math.pi + 1.05, 8)


def mantle(m):
    """A short, heavy mantle with a torn edge: it makes the shoulders one dark shape."""
    neck, sh = m.head('neck'), m.head('armL')
    def carry(k):
        def at(a):
            side = math.cos(a)
            w = max(0, abs(side) - 0.35) / 0.65 * min(1, k * 1.5)
            s = 'L' if side > 0 else 'R'
            return {'chest': 1 - w * 0.75, f'arm{s}': w * 0.75}
        return at
    rows = [(0.0, 0.075, 0.075, 0.035), (0.25, 0.14, 0.115, 0.0), (0.55, 0.215, 0.15, -0.06), (0.8, 0.252, 0.172, -0.15), (1.0, 0.275, 0.19, -0.25)]
    for layer, (dz, grow, seed, paint) in enumerate(((-0.07, 0.98, 4, mix(COAT, BLACK, 0.5)), (0.0, 1.05, 1, COAT))):
        m.loft([Ring((0, 0.015, neck.z + z + (dz if k > 0.3 else 0)), rx * grow, ry * grow, carry(k),
                     shape=lambda a, k=k: 1 + 0.06 * k * math.sin(a * 11 + seed) + 0.04 * k * noise(a * 6, seed),
                     lift=(lambda a: 0.06 * noise(a * 8, seed) - 0.035 * abs(math.sin(a * 6.5 + seed))) if k == 1 else None)
                for k, rx, ry, z in rows], paint, 26, caps=(False, False))
    m.limb(sh * 0 + Vector((0.075, -0.115, neck.z - 0.03)), (0.075, -0.13, neck.z - 0.035), [0.028, 0.03, 0.02], {'chest': 1}, BRONZE, seg=8)


def hood(m):
    """A deep hood drawn to a point behind, over a bone mask with two black slits."""
    c = m.head('head') + Vector((0, -0.015, 0.075))
    H = {'head': 1}
    rows = [(-0.125, 0.092, 0.098, 0.03), (-0.06, 0.118, 0.128, 0.012), (0.02, 0.128, 0.145, 0.006), (0.09, 0.112, 0.14, 0.022), (0.15, 0.072, 0.105, 0.052), (0.19, 0.022, 0.045, 0.11)]
    front = -math.pi / 2
    for grow, paint in ((0.93, BLACK), (1.0, COAT)):
        shell = m.loft([Ring((0, c.y + dy, c.z + z), rx * grow, ry * grow, H if z > -0.1 else {'head': 0.4, 'neck': 0.6},
                             shape=lambda a: 1 + 0.12 * max(0, -math.sin(a)) ** 3) for z, rx, ry, dy in rows], paint, 16, open_from=(front + 0.62, front + TAU - 0.62))
    # The brim: a thick lip along the hood's own edge, pushed forward so the mask sits in shadow.
    edge = [m.v[row[0]] for row in shell] + [m.v[row[-1]] for row in reversed(shell)]
    m.rope([p + Vector((0, -0.02, 0)) for p in edge], 0.018, H, mix(COAT, BLACK, 0.2), seg=6, twist=False)
    # The mask, faceted: a brow ridge, long cheeks, a narrow chin.
    f = c.y - 0.098
    pts = {
        'top': (0, f + 0.012, c.z + 0.105), 'brow': (0, f - 0.03, c.z + 0.035), 'nose': (0, f - 0.052, c.z - 0.035), 'lip': (0, f - 0.03, c.z - 0.06), 'chin': (0, f - 0.018, c.z - 0.128),
        'templeL': (0.066, f + 0.03, c.z + 0.06), 'browL': (0.036, f - 0.018, c.z + 0.03), 'cheekL': (0.064, f + 0.022, c.z - 0.03), 'jawL': (0.036, f + 0.012, c.z - 0.105), 'sideL': (0.076, f + 0.05, c.z + 0.01),
    }
    ids = {}
    for key, p in pts.items():
        ids[key] = m.vert(p, BONE, H)
        if key.endswith('L'):
            ids[key[:-1] + 'R'] = m.vert((-p[0], p[1], p[2]), BONE, H)
    for s, flip in (('L', False), ('R', True)):
        for q in (('top', 'brow', 'browS', 'templeS'), ('templeS', 'browS', 'sideS'), ('sideS', 'browS', 'cheekS'), ('brow', 'nose', 'cheekS', 'browS'), ('nose', 'lip', 'jawS', 'cheekS'), ('lip', 'chin', 'jawS')):
            face = [ids[k[:-1] + s] if k.endswith('S') else ids[k] for k in q]
            m.face(*(face if flip else reversed(face)))
        x = 1 if s == 'L' else -1
        m.box((x * 0.034, f - 0.026, c.z + 0.006), (0.036, 0.024, 0.011), H, (0, 0, 0), axes=((1, 0.35 * x, -0.28 * x), (0, 1, 0), (0.28 * x, 0, 1)))
    for i in range(3):
        m.box((0, f - 0.026 + i * 0.002, c.z - 0.078 - i * 0.014), (0.022 - i * 0.004, 0.02, 0.004), H, (0, 0, 0))


def scarf(m):
    """The one colour he carries. Wound twice at the neck, then two long tails that tell his speed."""
    n = m.head('neck')
    for i, (z, r) in enumerate(((0.0, 0.098), (0.036, 0.09))):
        pts = [(math.cos(a) * r, 0.0 + math.sin(a) * (r + 0.012), n.z + z + 0.012 * math.sin(a * 2 + i)) for a in [TAU * j / 14 for j in range(15)]]
        m.rope(pts, 0.03, {'chest': 0.4, 'neck': 0.6}, RED if i else mix(RED, RED_DARK, 0.4), seg=6, twist=False)
    for name, x, length, seed in (('scarfL', 0.05, 0.95, 2), ('scarfR', -0.045, 0.72, 5)):
        root = (x, 0.12, n.z + 0.01)
        steps = 5
        m.cloth_bones(name, 'chest', [(x + 0.03 * k * (1 if x > 0 else -1), 0.12 + 0.05 * min(1, k * 4) + 0.04 * k, n.z + 0.01 - length * k) for k in [i / steps for i in range(steps + 1)]])
        rows = 16
        for face in (1, -1):
            prev = None
            for i in range(rows + 1):
                k = i / rows
                w = 0.05 + 0.028 * k
                y = root[1] + 0.05 * min(1, k * 4) + 0.04 * k + 0.006 * face
                z = root[2] - length * k
                j = min(steps - 1, int(k * steps))
                bones = {f'cloth_{name}_{j}': 1} if k * steps - j < 0.5 or j == steps - 1 else {f'cloth_{name}_{j}': 0.5, f'cloth_{name}_{j + 1}': 0.5}
                if i == 0:
                    bones = {'chest': 1}
                cx = x + 0.03 * k * (1 if x > 0 else -1)
                torn = 0.05 * noise(seed, seed) if i == rows else 0
                paint = mix(RED, RED_DARK, 0.5 * k + (0.25 if face < 0 else 0))
                row = [m.vert((cx - w, y, z + torn), paint, bones), m.vert((cx, y + 0.014 * face, z - (0.05 if i == rows else 0)), paint, bones), m.vert((cx + w, y, z - torn), paint, bones)]
                if prev:
                    for q in ((0, 1), (1, 2)):
                        ids = (prev[q[0]], prev[q[1]], row[q[1]], row[q[0]])
                        m.face(*(ids if face < 0 else reversed(ids)))
                prev = row


def sword(m):
    """A long, plain blade of bell bronze with a pale edge. In the fist it runs along -Y of the right hand's bone."""
    wr = m.head('handR')
    grip = wr + Vector((-0.06, 0, -0.03))
    m.extra['weapon'] = ('handR', grip, grip + Vector((0, -0.2, 0)))
    W = {'weapon': 1}
    m.limb(grip + Vector((0, 0.13, 0)), grip + Vector((0, -0.1, 0)), [0.014, 0.017, 0.015, 0.017], W, LEATHER, seg=6)
    m.limb(grip + Vector((0, 0.17, 0)), grip + Vector((0, 0.13, 0)), [0.012, 0.026, 0.016], W, BRONZE, seg=6)
    # The guard: a small bell's rim, cut through.
    m.limb(grip + Vector((0, -0.1, 0)), grip + Vector((0, -0.15, 0)), [0.022, 0.05, 0.058, 0.03], W, BRONZE, seg=8, flat=0.55)
    length = 1.08
    rows = []
    for k in (0, 0.03, 0.5, 0.86, 0.95, 1):
        w = {0: 0.028, 0.03: 0.038, 0.5: 0.034, 0.86: 0.031, 0.95: 0.02, 1: 0.001}[k]
        y = grip.y - 0.14 - length * k
        rows.append([m.vert((grip.x + dx * w, y, grip.z + dz), paint, W) for dx, dz, paint in (
            (1, 0, STEEL), (0.45, 0.0085 * (1 - k * 0.6), mix(STEEL, BRONZE, 0.4)), (-0.45, 0.0085 * (1 - k * 0.6), mix(STEEL, BRONZE, 0.4)), (-1, 0, STEEL), (-0.45, -0.0085 * (1 - k * 0.6), mix(STEEL, BRONZE, 0.4)), (0.45, -0.0085 * (1 - k * 0.6), mix(STEEL, BRONZE, 0.4)))])
    for a, b in zip(rows, rows[1:]):
        for i in range(6):
            j = (i + 1) % 6
            m.face(a[i], a[j], b[j], b[i])
