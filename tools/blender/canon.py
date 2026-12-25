"""The Drowned Canon: a bishop as big as a boat. His mitre has become a fish that swallows upwards, a fan of fin-spines
stands where his collar was, and the lamp in his crozier is the lure."""
import math
import random

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

SKIN, SKIN_DARK = hexa('#93aea0'), hexa('#4c655e')
COPE, COPE_DARK, BLACK, ALB = hexa('#1f3a3a'), hexa('#0d1a1d'), hexa('#0a1013'), hexa('#a9b8a4')
BRASS, BRASS_DARK, BONE, WEED, WEED_DARK = hexa('#8d8a4a'), hexa('#47502f'), hexa('#d3d8bd'), hexa('#2f5a3a'), hexa('#152c22')
FIN, GLOW, CORE, IRON = hexa('#3f7a6a'), hexa('#5dff9e'), hexa('#e6ffd0'), hexa('#39464a')
SIZE, GROWN = 2.25, 1.26
FRONT = -math.pi / 2


def shape(size):
    return Proportions(size=size, leg=0.78, torso=1.2, neck=1.35, head=1.0, shoulder=1.3, arm=1.3, forearm=1.32, hip=1.2)


def build(look=False):
    m = Model('canon', shape(SIZE))
    for s in ('L', 'R'):
        arm(m, s)
    body(m)
    cope(m)
    bigger(m, fan, m.head('neck'), 1.22)
    head(m)
    bigger(m, mitre, m.head('head') + Vector((0, -0.03, 0.18)), 1.34)
    crozier(m)
    m.grow(GROWN, shape(SIZE * GROWN))
    m.save(look, reach=1.0, view=8.2)


def bigger(m, part, about, k):
    """Builds a part and swells it about a point, its loose bones with it."""
    points, bones = len(m.v), set(m.extra)
    part(m)
    m.v[points:] = [about + (p - about) * k for p in m.v[points:]]
    for name in set(m.extra) - bones:
        parent, a, b = m.extra[name]
        m.extra[name] = (parent, about + (a - about) * k, about + (b - about) * k)


def ahead(a):
    """How far an angle is from the front."""
    return abs((a - FRONT + math.pi) % TAU - math.pi)


def arm(m, s):
    """Swollen sleeves, and hands that have grown webs."""
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    x = 1 if s == 'L' else -1
    m.limb(sh + Vector((-0.12 * x, 0, 0)), el, [0.27, 0.27, 0.22, 0.17], lambda k: {'chest': max(0, 0.6 - k * 3), f'arm{s}': 1 - max(0, 0.6 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, COPE, seg=11)
    # The sleeve's mouth hangs open and wet; the arm in it is only bone and skin.
    m.limb(el + Vector((-0.05 * x, 0, 0)), el.lerp(wr, 0.55), [0.17, 0.21, 0.27, 0.34], lambda k: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, COPE, seg=12, caps=(False, False))
    m.limb(el.lerp(wr, 0.55), el.lerp(wr, 0.2), [0.33, 0.2, 0.1], {f'forearm{s}': 1}, BLACK, seg=12, caps=(False, False))
    m.limb(el.lerp(wr, 0.5), el.lerp(wr, 0.57), [0.345, 0.355, 0.345], {f'forearm{s}': 1}, BRASS, seg=12, caps=(False, False))
    for i in range(7):
        a = TAU * i / 7 + 0.3
        p = el.lerp(wr, 0.55) + Vector((0, math.cos(a) * 0.33, math.sin(a) * 0.33))
        if math.sin(a) < 0.35:
            m.limb(p, p - Vector((x * -0.02, 0, 0.16 + 0.2 * abs(noise(i, 3)))), [0.022, 0.018, 0.004], {f'forearm{s}': 1}, WEED if i % 2 else WEED_DARK, seg=4)
    m.limb(el, wr, [0.1, 0.125, 0.1, 0.075], {f'forearm{s}': 1}, SKIN, seg=8)
    H = {f'hand{s}': 1}
    m.box(wr + Vector((x * 0.12, 0, 0)), (0.24, 0.26, 0.11), H, SKIN, taper=0.85)
    for i in range(4):
        y = -0.11 + i * 0.073
        a, b, c = wr + Vector((x * 0.22, y, 0)), wr + Vector((x * 0.42, y * 1.35, -0.05)), wr + Vector((x * 0.5, y * 1.45, -0.21))
        m.limb(a, b, [0.036, 0.03, 0.034], H, SKIN, seg=6)
        m.limb(b, c, [0.034, 0.026, 0.006], H, SKIN_DARK, seg=6)
        if i < 3:
            y2 = y + 0.073
            web = [m.vert(p, FIN, H) for p in (a, b, wr + Vector((x * 0.36, (y + y2) * 0.67, -0.03)), wr + Vector((x * 0.42, y2 * 1.35, -0.05)), wr + Vector((x * 0.22, y2, 0)))]
            m.face(*web)
    m.limb(wr + Vector((x * 0.08, -0.12, -0.02)), wr + Vector((x * 0.24, -0.25, -0.08)), [0.042, 0.034, 0.012], H, SKIN, seg=6)
    if s == 'L':
        m.limb(wr + Vector((0.3, -0.05, -0.02)), wr + Vector((0.335, -0.05, -0.03)), [0.052, 0.052], H, BRASS, seg=8)
        m.box(wr + Vector((0.32, -0.05, 0.05)), (0.06, 0.07, 0.05), H, GLOW, taper=0.5, glow=1)


def body(m):
    """The alb under the cope: a drowned man's belly, with the ribs showing through wet linen."""
    z = lambda b: m.head(b).z
    c0, c1 = z('chest'), z('neck')
    rows = [(z('hips') - 0.1, 0.36, 0.3, 0, {'hips': 1}), (z('spine1'), 0.37, 0.32, -0.02, {'hips': 0.4, 'spine1': 0.6}), (z('spine2'), 0.38, 0.32, -0.01, {'spine1': 0.4, 'spine2': 0.6}),
            (c0 - 0.05, 0.42, 0.3, 0.02, {'spine2': 0.4, 'chest': 0.6}), (c0 + 0.22, 0.48, 0.31, 0.04, {'chest': 1}), (c1 - 0.04, 0.36, 0.26, 0.05, {'chest': 1}), (c1 + 0.08, 0.15, 0.15, 0.03, {'chest': 0.4, 'neck': 0.6})]
    m.loft([Ring((0, dy, h), rx, ry, b, shape=lambda a, i=i: 1 + 0.035 * math.sin(a * 14 + i)) for i, (h, rx, ry, dy, b) in enumerate(rows)], ALB, 28)
    for i in range(5):
        k = i / 4
        h, w, d = z('spine2') + 0.06 + (c0 + 0.12 - z('spine2')) * k, 0.4 + 0.06 * k, 0.335 - 0.01 * k
        for x in (1, -1):
            m.rope([(x * math.sin(a) * w, -math.cos(a) * d + 0.005, h - 0.09 * math.cos(a)) for a in [0.12 + 0.95 * j / 5 for j in range(6)]], 0.024, {'spine2': 1 - k, 'chest': k}, mix(ALB, SKIN_DARK, 0.45), seg=4, twist=False)
    # A rope of little brass weights: what they sank him with.
    for j in range(2):
        pts = [(math.cos(a) * (0.4 + 0.02 * j), math.sin(a) * 0.35, z('spine1') + 0.02 + j * 0.07 + 0.05 * math.sin(a + 2 * j)) for a in [TAU * i / 20 for i in range(21)]]
        m.rope(pts, 0.03, {'hips': 0.5, 'spine1': 0.5}, IRON, seg=5)
    for i, (x, length) in enumerate(((-0.2, 0.5), (0.03, 0.75), (0.24, 0.42))):
        pts = [(x, -0.36 - 0.02 * j, z('spine1') - length * j / 3) for j in range(4)]
        m.cloth_bones(f'rope{i}', 'hips', pts)
        m.rope(pts, 0.024, [{'hips': 1}] + [{f'cloth_rope{i}_{j}': 1} for j in range(3)], IRON, seg=4)
        end = Vector(pts[-1])
        m.limb(end + Vector((0, 0, 0.03)), end - Vector((0, 0, 0.24)), [0.035, 0.085, 0.09, 0.075], {f'cloth_rope{i}_2': 1}, BRASS_DARK, seg=7)


def cope(m):
    """A cloak stiff with gold once, now with barnacles: open in front from the clasp down, and as wide as a boat."""
    c0, c1, low = m.head('chest').z, m.head('neck').z, 0.05
    columns = {'left': -0.35, 'backL': 0.75, 'back': math.pi / 2, 'backR': math.pi - 0.75, 'right': math.pi + 0.35}
    top = c0 - 0.05
    for name, a in columns.items():
        m.cloth_bones(name, 'chest', [(math.cos(a) * (0.62 + 0.32 * k), math.sin(a) * (0.42 + 0.36 * k), top + (low - top) * k) for k in (0, 0.35, 0.7, 1)])

    def carry(k):
        def at(a):
            if k <= 0:
                return {'chest': 1}
            out = {}
            for name, c in columns.items():
                w = max(0, 1.15 - abs((a - c + math.pi) % TAU - math.pi)) ** 2
                if w:
                    out[f'cloth_{name}_{min(2, int(k * 3))}'] = w
            total = sum(out.values()) or 1
            return {b: w / total for b, w in out.items()} or {'chest': 1}
        return at
    paint = lambda k: (lambda a: BRASS if ahead(a) < 0.62 or 0.9 < k < 0.97 else mix(COPE, COPE_DARK, min(1, k * 0.9 + 0.3 * abs(noise(a * 5, 2)))))
    rings = [Ring((0, 0.07, c1 + 0.03), 0.24, 0.21, {'chest': 1}, color=paint(0)), Ring((0, 0.06, c1 - 0.06), 0.45, 0.31, {'chest': 1}, color=paint(0)),
             Ring((0, 0.05, c0 + 0.27), 0.62, 0.39, {'chest': 1}, color=paint(0)), Ring((0, 0.04, c0 + 0.06), 0.65, 0.42, {'chest': 1}, color=paint(0))]
    for k in (0.12, 0.3, 0.5, 0.7, 0.88, 0.92, 0.96, 1):
        rings.append(Ring((0, 0.04, top + (low - top) * k), 0.64 + 0.34 * k, 0.44 + 0.38 * k, carry(k), shape=lambda a, k=k: 1 + 0.09 * k * math.sin(a * 13) + 0.06 * k * noise(a * 5, 4),
                          lift=(lambda a: 0.3 * abs(noise(a * 9, 8))) if k == 1 else None, color=paint(k)))
    gap = 0.5
    m.loft(rings, COPE, 40, caps=(False, False), open_from=(FRONT + gap, FRONT + TAU - gap))
    # The clasp: a brass grating, with the dark behind it.
    at = Vector((0, -0.33, c0 + 0.24))
    m.loft([Ring(at + Vector((0, dy, 0)), r, r, {'chest': 1}, (1, 0, 0), (0, 0, 1)) for dy, r in ((0.06, 0.2), (-0.04, 0.2), (-0.06, 0.16))], BRASS, 14)
    for i in range(4):
        w = 0.14 * math.sqrt(max(0, 1 - ((i - 1.5) / 2.2) ** 2))
        m.box(at + Vector((0, -0.066, (i - 1.5) * 0.07)), (w * 2, 0.02, 0.035), {'chest': 1}, GLOW if i in (1, 2) else BLACK, glow=1 if i in (1, 2) else 0)
    for x in (1, -1):
        m.rope([at + Vector((x * 0.17, 0, 0.02)), at + Vector((x * 0.3, 0.02, 0.06)), at + Vector((x * 0.44, 0.13, 0.08))], 0.045, {'chest': 1}, BRASS, seg=6, twist=False)
        # The stole, two pale strips down to the water.
        pts = [(x * 0.24, -0.3, c0 + 0.12), (x * 0.25, -0.4, m.head('spine2').z), (x * 0.25, -0.46, m.head('hips').z), (x * 0.27, -0.54, m.head('hips').z - 0.5), (x * 0.28, -0.6, 0.15)]
        name = f'stole{"L" if x > 0 else "R"}'
        m.cloth_bones(name, 'chest', pts)
        prev = None
        for i, p in enumerate(pts):
            b = {'chest': 1} if i == 0 else {f'cloth_{name}_{i - 1}': 1}
            row = [m.vert(Vector(p) + Vector(d), mix(BONE, WEED_DARK, 0.18 * i), b) for d in ((-0.085, 0, 0), (0.085, 0, 0), (0.085, 0.02, 0), (-0.085, 0.02, 0))]
            if prev:
                for q in range(4):
                    m.face(prev[(q + 1) % 4], prev[q], row[q], row[(q + 1) % 4])
            prev = row
    # Barnacles, thick on the shoulders, thinning downwards.
    rnd = random.Random(5)
    for i in range(46):
        x = rnd.choice((1, -1))
        a = rnd.uniform(-0.75, 1.1)
        h = c0 + 0.3 - 0.45 * rnd.random() ** 1.6
        r = 0.56 if h > c0 + 0.18 else 0.61
        p = Vector((x * math.cos(a) * r, 0.05 + math.sin(a) * (r - 0.21), h))
        n = Vector((x * math.cos(a), math.sin(a), 0.5)).normalized()
        s = rnd.uniform(0.022, 0.055)
        m.limb(p - n * 0.02, p + n * s * 1.3, [s, s * 0.85, s * 0.5], {'chest': 1}, mix(BONE, SKIN_DARK, rnd.uniform(0.1, 0.6)), seg=6)


def fan(m):
    """His collar: a sail of spines, like the fin of something that lives where there is no light."""
    base = Vector((0, 0.2, m.head('neck').z - 0.02))
    C, n = {'chest': 0.8, 'neck': 0.2}, 11
    tips, roots, mids = [], [], []
    for i in range(n):
        a = math.radians(-78 + 156 * i / (n - 1))
        long = 0.98 + 0.2 * math.cos(a) + (0.1 if i % 2 else -0.03)
        d = Vector((math.sin(a), 0.22, math.cos(a)))
        roots.append(base + d * 0.12)
        mids.append(base + d * long * 0.6 + Vector((0, 0.1, 0)))
        tips.append(base + d * long + Vector((0, 0.02, 0)))
        m.limb(roots[-1], mids[-1], [0.036, 0.028], C, BONE, seg=5)
        m.limb(mids[-1], tips[-1], [0.028, 0.02, 0.003], C, BONE, seg=5)
    for i in range(n - 1):
        dip = (tips[i] + tips[i + 1]) / 2 * 0.72 + base * 0.28 + Vector((0, 0.05, 0))
        torn = i in (2, 7)
        for off, flip in ((0.0, False), (0.014, True)):
            o = Vector((0, off, 0))
            ids = [m.vert(p + o, c, C) for p, c in ((roots[i], COPE_DARK), (mids[i], FIN), (tips[i].lerp(mids[i], 0.25), mix(FIN, BONE, 0.3)), (dip if not torn else mids[i].lerp(mids[i + 1], 0.5), FIN), (tips[i + 1].lerp(mids[i + 1], 0.25), mix(FIN, BONE, 0.3)), (mids[i + 1], FIN), (roots[i + 1], COPE_DARK))]
            m.face(*(reversed(ids) if flip else ids))


def head(m):
    """Of the man, only the lower face: a slack mouth the weed grows out of."""
    c = m.head('head') + Vector((0, -0.05, 0.15))
    H = {'head': 1}
    m.limb(m.head('neck') + Vector((0, 0.03, -0.08)), c + Vector((0, 0.03, -0.1)), [0.15, 0.12, 0.115, 0.125], lambda k: {'neck': 1 - k, 'head': k}, SKIN, seg=9)
    for i in range(3):
        for x in (1, -1):
            p = m.head('neck').lerp(c, 0.25 + i * 0.14) + Vector((x * 0.1, -0.04, -0.03))
            m.box(p, (0.03, 0.12, 0.022), {'neck': 0.5, 'head': 0.5}, BLACK, axes=((1, 0, 0), (0, 0.9, 0.4), (0, -0.4, 0.9)))
    rows = [(-0.25, 0.07, 0.08, -0.1), (-0.18, 0.12, 0.14, -0.06), (-0.07, 0.155, 0.185, -0.02), (0.06, 0.175, 0.2, 0.0), (0.16, 0.17, 0.19, 0.01)]
    m.loft([Ring((0, c.y + dy, c.z + z), rx, ry, H) for z, rx, ry, dy in rows], SKIN, 12)
    m.box((0, c.y - 0.195, c.z - 0.13), (0.13, 0.05, 0.09), H, (0, 0, 0), taper=0.8)
    pts = [Vector((0, c.y - 0.2 - 0.02 * i, c.z - 0.15 - 0.21 * i)) for i in range(5)]
    m.cloth_bones('beard', 'head', pts)
    for i, (x, length, dy) in enumerate(((-0.13, 0.6, 0.05), (-0.08, 0.95, 0.0), (-0.03, 0.75, -0.02), (0.02, 1.1, 0.0), (0.07, 0.8, -0.02), (0.12, 1.0, 0.04), (0.0, 0.55, -0.04), (-0.1, 0.8, 0.03))):
        line = [Vector((x * (0.7 + 0.35 * j) + 0.03 * noise(j + i, 4), p.y + dy, pts[0].z + (p.z - pts[0].z) * length + 0.02)) for j, p in enumerate(pts)]
        prev = None
        for j, p in enumerate(line):
            w = (0.03, 0.045, 0.05, 0.036, 0.008)[j]
            b = H if j == 0 else {f'cloth_beard_{j - 1}': 1}
            row = [m.vert(p + Vector(d), mix(WEED, WEED_DARK, 0.2 * j if i % 2 else 0.9 - 0.2 * j), b) for d in ((-w, 0, 0), (0, -0.018, 0), (w, 0, 0), (0, 0.018, 0))]
            if prev:
                for q in range(4):
                    m.face(prev[(q + 1) % 4], prev[q], row[q], row[(q + 1) % 4])
            prev = row


def mitre(m):
    """Split from side to side, and it opens: a mouth that points up, ringed with teeth, with an eye on either cheek."""
    c = m.head('head') + Vector((0, -0.03, 0.2))
    H, lean = {'head': 1}, lambda k: Vector((0, 0.02 + 0.05 * k, 0))
    # The two horns stand left and right; the gape faces the player.
    edge = lambda a: 0.52 * abs(math.cos(a)) ** 1.3
    outer = [(0.0, 0.19, 0.215, 0), (0.05, 0.215, 0.24, 0), (0.09, 0.215, 0.24, 0), (0.2, 0.275, 0.27, 0), (0.36, 0.31, 0.27, 0.35), (0.42, 0.26, 0.235, 1)]
    m.loft([Ring(c + lean(z) + Vector((0, 0, z)), rx, ry, H, lift=(lambda a, l=l: edge(a) * l) if l else None,
                 shape=(lambda a, l=l: 1 - 0.42 * l * abs(math.cos(a)) ** 3) if l == 1 else None,
                 color=lambda a, z=z: BRASS if 0.04 < z < 0.1 or abs(math.cos(a)) > 0.985 else mix(ALB, FIN, 0.35 + 0.5 * abs(noise(a * 4 + z * 8, 6)))) for z, rx, ry, l in outer], ALB, 32, caps=(False, False))
    inner = [(0.41, 0.235, 0.21, 1), (0.34, 0.27, 0.23, 0.35), (0.2, 0.2, 0.19, 0), (0.1, 0.05, 0.05, 0)]
    m.loft([Ring(c + lean(z) + Vector((0, 0, z)), rx, ry, H, lift=(lambda a, l=l: edge(a) * l) if l else None, shape=(lambda a, l=l: 1 - 0.42 * l * abs(math.cos(a)) ** 3) if l == 1 else None,
                 color=lambda a, z=z: GLOW if z < 0.15 else BLACK) for z, rx, ry, l in inner], BLACK, 32, caps=(False, True))
    for i in range(26):
        a = TAU * (i + 0.5) / 26
        if abs(math.cos(a)) > 0.93:
            continue
        k = 1 - 0.42 * abs(math.cos(a)) ** 3
        p = c + lean(0.42) + Vector((math.cos(a) * 0.255 * k, math.sin(a) * 0.23 * k, 0.4 + edge(a)))
        long = 0.1 + 0.11 * abs(noise(i * 1.7, 2)) + (0.07 if i % 3 == 0 else 0)
        m.limb(p, p + Vector((-math.cos(a) * 0.06, -math.sin(a) * 0.07, long)), [0.025, 0.017, 0.002], H, BONE, seg=5)
    for x in (1, -1):
        a = FRONT + x * 0.92
        e = c + lean(0.24) + Vector((math.cos(a) * 0.285, math.sin(a) * 0.26, 0.25))
        n = Vector((math.cos(a), math.sin(a), 0.1)).normalized()
        u = n.cross(Vector((0, 0, 1))).normalized()
        for d, r, paint, glow in ((0.0, 0.105, BRASS_DARK, 0), (0.035, 0.078, GLOW, 1), (0.062, 0.05, CORE, 1)):
            m.loft([Ring(e + n * (d - 0.03), r, r, H, u, n.cross(u)), Ring(e + n * d, r * 0.96, r * 0.96, H, u, n.cross(u)), Ring(e + n * (d + 0.02), r * 0.5, r * 0.5, H, u, n.cross(u))], paint, 12, glow=glow)
        m.box(e + n * 0.082, (0.022, 0.02, 0.075), H, BLACK, axes=(u, n, (0, 0, 1)))
        # The two ribbons that hang from every mitre.
        pts = [c + Vector((x * 0.09, 0.22 + 0.05 * i, 0.03 - 0.3 * i)) for i in range(4)]
        name = f'rag{"L" if x > 0 else "R"}'
        m.cloth_bones(name, 'head', pts)
        prev = None
        for i, p in enumerate(pts):
            b = H if i == 0 else {f'cloth_{name}_{i - 1}': 1}
            row = [m.vert(p + Vector(d), BRASS if i == 3 else mix(ALB, WEED_DARK, 0.2 * i), b) for d in ((-0.05, 0, 0), (0.05, 0, 0), (0.05, 0.015, 0), (-0.05, 0.015, 0))]
            if prev:
                for q in range(4):
                    m.face(prev[(q + 1) % 4], prev[q], row[q], row[(q + 1) % 4])
            prev = row


def crozier(m):
    """Taller than he is, and the crook holds the one light of this floor in a cage."""
    wr = m.head('handR')
    g = wr + Vector((-0.13, 0, -0.06))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.4, 0)))
    W = {'weapon': 1}
    m.limb(g + Vector((0, 1.25, 0)), g + Vector((0, -1.6, 0)), [0.02, 0.045, 0.05, 0.045, 0.05, 0.05], W, IRON, seg=8)
    for y in (1.0, 0.36, -0.36, -1.05, -1.5):
        m.limb(g + Vector((0, y + 0.05, 0)), g + Vector((0, y - 0.05, 0)), [0.06, 0.078, 0.06], W, BRASS, seg=8)
    # The crook curls down in the plane of the swing: a snail of brass with thorns on its back.
    mid, pts = g + Vector((0, -2.02, 0.0)), []
    for i in range(19):
        k = i / 18
        a = -math.pi * 0.62 + k * math.pi * 1.95
        r = 0.46 * (1 - 0.42 * k)
        pts.append(mid + Vector((0, -math.sin(a) * r, math.cos(a) * r - 0.0)))
    pts = [g + Vector((0, -1.55, 0)), g + Vector((0, -1.68, 0.03))] + pts[2:]
    m.rope(pts, 0.062, W, BRASS, seg=7, twist=False)
    for i in range(4, 15, 2):
        out = (pts[i] - mid).normalized()
        m.limb(pts[i], pts[i] + out * (0.2 - 0.008 * i), [0.04, 0.028, 0.002], W, BONE, seg=5)
    # The lamp in its cage.
    at = mid + Vector((0, 0.0, -0.04))
    m.loft([Ring(at + Vector((0, 0, h)), r, r, W, color=p) for h, r, p in ((-0.17, 0.03, GLOW), (-0.1, 0.12, GLOW), (0, 0.155, CORE), (0.1, 0.12, GLOW), (0.17, 0.03, GLOW))], GLOW, 10, glow=1)
    for i in range(6):
        a = TAU * i / 6
        m.rope([at + Vector((math.cos(a) * r, math.sin(a) * r, h)) for h, r in ((-0.24, 0.02), (-0.13, 0.17), (0, 0.205), (0.13, 0.17), (0.24, 0.02))], 0.017, W, IRON, seg=4, twist=False)
    m.limb(at + Vector((0, 0, 0.22)), at + Vector((0, 0, 0.34)), [0.05, 0.02], W, BRASS, seg=6)
