"""The rabble of the tower: six small bodies made from the same few parts, told apart by what they wear on their heads
and carry in their hands."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

BLACK, SKIN, IRON, RUST = hexa('#14151a'), hexa('#8f867a'), hexa('#59616c'), hexa('#6b4331')
WOOD, ROPE, BRONZE, BONE = hexa('#5a4030'), hexa('#a9925f'), hexa('#8a6a38'), hexa('#cbbd9c')
HOT, CORE = hexa('#ff7a2e'), hexa('#ffe08a')


def legs(m, thigh, shin, shoe, thick=1.0, wraps=None):
    for s in ('L', 'R'):
        hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
        m.limb(hip, knee, [r * thick for r in (0.1, 0.09, 0.072, 0.062)], {f'thigh{s}': 1}, thigh, seg=7)
        m.limb(knee, ankle, [r * thick for r in (0.062, 0.07, 0.054, 0.046)], lambda k, s=s: {f'thigh{s}': max(0, 0.5 - k * 3), f'shin{s}': 1 - max(0, 0.5 - k * 3)}, shin, seg=7)
        if wraps:
            m.rope([knee.lerp(ankle, 0.3 + 0.07 * i) + Vector((math.cos(i * 1.6), math.sin(i * 1.6), 0)) * 0.064 * thick for i in range(10)], 0.013, {f'shin{s}': 1}, wraps, seg=4)
        heel, tip = ankle + Vector((0, 0.07, 0)), toe + Vector((0, -0.16, 0))
        m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h * thick), w * thick, h * thick, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1))
                for k, w, h in ((0, 0.045, 0.06), (0.35, 0.06, 0.075), (0.7, 0.065, 0.05), (1, 0.03, 0.025))], shoe, 7)


def arms(m, upper, lower, hand, thick=1.0, cuff=None, wide=0.0):
    """`wide` opens the sleeves towards the hand."""
    for s in ('L', 'R'):
        x = 1 if s == 'L' else -1
        sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
        m.limb(sh + Vector((-x * 0.07, 0, -0.01)), el, [r * thick for r in (0.09, 0.1, 0.075, 0.06)], lambda k, s=s: {'chest': max(0, 0.5 - k * 3), f'arm{s}': 1 - max(0, 0.5 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, upper, seg=8)
        m.limb(el, wr, [0.06 * thick, 0.064 * thick, 0.05 * thick + wide * 0.5, 0.04 * thick + wide], lambda k, s=s: {f'arm{s}': max(0, 0.5 - k * 3), f'forearm{s}': 1 - max(0, 0.5 - k * 3)}, lower, seg=8)
        if cuff:
            at = el.lerp(wr, 0.9)
            m.limb(at - Vector((x * 0.03, 0, 0)), at + Vector((x * 0.03, 0, 0)), [0.05 * thick + wide, 0.052 * thick + wide], {f'forearm{s}': 1}, cuff, seg=8)
        m.box(wr + Vector((x * 0.055, 0, -0.005)), (0.105, 0.095, 0.068), {f'hand{s}': 1}, hand, taper=0.8)
        m.box(wr + Vector((x * 0.075, -0.02, -0.045)), (0.065, 0.09, 0.045), {f'hand{s}': 1}, mix(hand, BLACK, 0.4))


def torso(m, paint, wide=1.0, deep=1.0, belt=None):
    z = lambda b: m.head(b).z
    rows = [(z('hips') - 0.03, 0.165, 0.125, {'hips': 1}), (z('spine1'), 0.15, 0.115, {'spine1': 1}), (z('spine2') + 0.03, 0.165, 0.125, {'spine2': 1}), (z('chest') + 0.06, 0.195, 0.14, {'chest': 1}), (z('chest') + 0.17, 0.165, 0.12, {'chest': 1}), (z('neck') + 0.02, 0.07, 0.07, {'chest': 0.5, 'neck': 0.5})]
    m.loft([Ring((0, 0.01, h), rx * wide, ry * deep, b, shape=lambda a: 1 + 0.03 * math.sin(a * 7)) for h, rx, ry, b in rows], paint, 12)
    if belt:
        h = z('hips') + 0.07
        m.rope([(math.cos(a) * 0.172 * wide, 0.01 + math.sin(a) * 0.137 * deep, h + 0.012 * math.sin(a * 3)) for a in [TAU * i / 14 for i in range(15)]], 0.022, {'hips': 1}, belt, seg=5)


def skirt(m, paint, dark, low, flare=0.12, torn=0.12, folds=7, start=0.165, hem=None):
    """Cloth from the waist down to `low`, that the game swings."""
    top = m.head('hips').z + 0.07
    for name, y in (('front', -1), ('back', 1)):
        m.cloth_bones(name, 'hips', [(0, y * (0.13 + flare * 0.8 * k), top + (low - top) * k) for k in (0, 0.5, 1)])

    def carry(k):
        def at(a):
            s, side = math.sin(a), math.cos(a)
            if k < 0.2:
                return {'hips': 1}
            leg = 0.5 * abs(side)
            return {f'cloth_{"back" if s > 0 else "front"}_{0 if k < 0.6 else 1}': 1 - leg, ('thighL' if side > 0 else 'thighR'): leg}
        return at
    m.loft([Ring((0, 0.0, top + (low - top) * k), start + flare * k, start * 0.8 + flare * k, carry(k), shape=lambda a, k=k: 1 + 0.11 * k * math.sin(a * folds) + 0.07 * k * noise(a * 5, 3),
                 lift=(lambda a: torn * abs(noise(a * 7, 9))) if k == 1 else None, color=lambda a, k=k: hem if hem and k > 0.85 else mix(paint, dark, 0.8 * k)) for k in (0, 0.25, 0.5, 0.75, 1)], paint, 22, caps=(False, False))


def grip(m):
    """Where the weapon is held; the bone it is on runs towards its point."""
    g = m.head('handR') + Vector((-0.065, 0, -0.03))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.3, 0)))
    return g, {'weapon': 1}


def along(g, y, x=0.0, z=0.0):
    """A point `y` metres along the weapon."""
    return g + Vector((x, -y, z))


def bell_shape(m, at, r, h, bones, paint, seg=14, rim=None, dents=0.0, seed=1, up=(0, 0, 1), inside=None):
    """A bell, mouth down, its top at `at`."""
    axis = Vector(up).normalized()
    u = axis.cross(Vector((0, 1, 0.01))).normalized()
    v = axis.cross(u)
    profile = ((0, 0.15), (0.04, 0.42), (0.14, 0.6), (0.4, 0.7), (0.7, 0.82), (0.88, 0.95), (1.0, 1.04))
    m.loft([Ring(at - axis * h * k, r * w, r * w, bones, u, v, shape=lambda a, k=k: 1 + dents * noise(a * 2.4 + k * 6, seed), color=(rim if rim and k > 0.85 else None)) for k, w in profile], paint, seg, caps=(True, False))
    m.loft([Ring(at - axis * h * k, r * w * 0.9, r * w * 0.9, bones, u, v, shape=lambda a, k=k: 1 + dents * noise(a * 2.4 + k * 6, seed)) for k, w in reversed(profile[2:])], inside or BLACK, seg, caps=(False, True))


# --- the six

def novice(m):
    """A child's bell for a helmet: it hears nothing else."""
    habit, dark = hexa('#6a7280'), hexa('#363b48')
    legs(m, dark, SKIN, BLACK, wraps=ROPE)
    arms(m, habit, habit, SKIN, wide=0.03, cuff=dark)
    torso(m, habit, belt=ROPE)
    skirt(m, habit, dark, m.head('shinL').z * 0.8, flare=0.13)
    c = m.head('head')
    H = {'head': 1}
    # The neck, and a chin that sticks out under the rim.
    m.limb(m.head('neck'), c + Vector((0, 0, 0.02)), [0.06, 0.06], {'neck': 1}, SKIN, seg=7)
    m.loft([Ring((0, c.y - 0.02, c.z + h), rx, ry, H) for h, rx, ry in ((-0.03, 0.05, 0.06), (0.03, 0.085, 0.1), (0.12, 0.09, 0.11))], SKIN, 9)
    m.box((0, c.y - 0.115, c.z + 0.035), (0.07, 0.02, 0.014), H, BLACK)
    bell_shape(m, Vector((0, c.y, c.z + 0.36)), 0.2, 0.3, H, BRONZE, rim=mix(BRONZE, CORE, 0.18), dents=0.07, seed=4, up=(0.06, -0.08, 1))
    # The loop it hung by.
    top = Vector((0.02, c.y - 0.03, c.z + 0.35))
    m.rope([top + Vector((math.cos(a) * 0.045, 0, math.sin(a) * 0.07)) for a in [math.pi * i / 6 for i in range(7)]], 0.016, H, BRONZE, seg=5)
    # A hole knocked in it to see through.
    m.box((0.055, c.y - 0.172, c.z + 0.16), (0.06, 0.02, 0.035), H, (0, 0, 0), axes=((1, 0.25, 0.1), (0, 1, 0.2), (-0.1, 0, 1)))
    m.box((0.055, c.y - 0.183, c.z + 0.16), (0.018, 0.012, 0.016), H, HOT, glow=1)
    g, W = grip(m)
    m.limb(along(g, -0.35), along(g, 1.0), [0.022, 0.026, 0.028, 0.04, 0.058, 0.062], W, WOOD, seg=7)
    for y in (0.72, 0.92):
        m.limb(along(g, y - 0.03), along(g, y + 0.03), [0.066, 0.068], W, IRON, seg=8)
    for i in range(5):
        a = TAU * i / 5
        d = Vector((math.cos(a), 0, math.sin(a)))
        m.limb(along(g, 0.83) + d * 0.045, along(g, 0.83) + d * 0.11, [0.013, 0.002], W, IRON, seg=4)


def feathers(m, at, out, count, long, wide, bones, paint, dark, seed):
    """One row of long feathers hanging from an arc."""
    for i in range(count):
        a = at + (i / (count - 1) - 0.5) * 2 * out[0]
        d = Vector((math.sin(a), math.cos(a), 0))
        k = 1 + 0.25 * noise(i * 1.3, seed)
        p = Vector((0, 0.01, out[1])) + Vector((d.x * out[2], d.y * out[3], 0))
        tip = p + d * long * 0.35 + Vector((0, 0, -long * k))
        side = Vector((d.y, -d.x, 0)) * wide
        b = bones(a) if callable(bones) else bones
        paint2 = mix(paint, dark, 0.35 + 0.35 * noise(i * 2.1, seed + 2))
        lift = d * 0.02
        ids = [m.vert(q, c, b) for q, c in ((p - side * 0.5, paint2), (p + side * 0.5, paint2), (p.lerp(tip, 0.65) + side * 0.6 + lift, paint2), (tip + lift, dark), (p.lerp(tip, 0.65) - side * 0.6 + lift, paint2))]
        m.face(*ids)
        m.face(*reversed([m.vert(m.v[q] - d * 0.012, dark, b) for q in ids]))


def fowler(m):
    """Keeper of the loft, in the feathers of what he kept, under a long beak of leather."""
    coat, dark, plume = hexa('#584a3e'), hexa('#2a241f'), hexa('#39404f')
    legs(m, dark, mix(BONE, dark, 0.4), BLACK, thick=0.88, wraps=ROPE)
    arms(m, coat, coat, SKIN, thick=0.9, cuff=dark)
    torso(m, coat, wide=0.92, belt=dark)
    skirt(m, coat, dark, m.head('shinL').z * 1.15, flare=0.08, folds=5)
    z = lambda b: m.head(b).z
    for j, (h, rx, ry, long) in enumerate(((z('chest') + 0.02, 0.22, 0.17, 0.42), (z('chest') + 0.12, 0.2, 0.15, 0.34), (z('neck') + 0.0, 0.13, 0.11, 0.28))):
        feathers(m, 0.0, (2.5, h, rx, ry), 19 - j * 2, long, 0.085, lambda a: {'chest': 1} if abs(a) < 2 else {'chest': 0.6, ('armL' if a > 0 else 'armR'): 0.4}, plume, BLACK, 3 + j)
    c = m.head('head') + Vector((0, -0.01, 0.08))
    H = {'head': 1}
    m.loft([Ring((0, c.y + dy, c.z + h), rx, ry, H if h > -0.1 else {'neck': 0.5, 'head': 0.5}) for h, rx, ry, dy in ((-0.17, 0.1, 0.1, 0.02), (-0.08, 0.115, 0.13, 0), (0.03, 0.12, 0.14, 0), (0.11, 0.09, 0.11, 0.015), (0.15, 0.03, 0.04, 0.03))], dark, 12)
    # The beak, and two round panes above it.
    base = Vector((0, c.y - 0.11, c.z - 0.0))
    m.limb(base, base + Vector((0, -0.34, -0.13)), [0.07, 0.052, 0.034, 0.004], H, mix(BONE, coat, 0.35), seg=7, bow=(0, -0.0, 0.035))
    for x in (0.062, -0.062):
        e = Vector((x, c.y - 0.115, c.z + 0.055))
        m.limb(e + Vector((0, 0.02, 0)), e + Vector((x * 0.15, -0.02, 0)), [0.036, 0.036], H, BRONZE, seg=8)
        m.limb(e + Vector((x * 0.1, -0.015, 0)), e + Vector((x * 0.18, -0.028, 0)), [0.024, 0.022], H, CORE, seg=7, glow=1)
    # A wide flat hat with a bite out of it.
    m.loft([Ring((0, c.y + 0.01, c.z + h), r, r, H, shape=lambda a: 1 + 0.1 * noise(a * 3, 8), lift=lambda a: 0.03 * math.sin(a * 2 + 1)) for h, r in ((0.09, 0.26), (0.115, 0.255), (0.12, 0.125), (0.22, 0.105), (0.225, 0.02))], BLACK, 16)
    # Clappers on a strap.
    for i in range(5):
        p = Vector((-0.14 + 0.07 * i, -0.15 - 0.012 * (2 - abs(i - 2)), z('chest') + 0.12 - 0.065 * i))
        m.limb(p, p + Vector((0, -0.01, -0.09)), [0.01, 0.012, 0.03, 0.012], {'chest': 0.5, 'spine2': 0.5}, BRONZE, seg=6)
    g, W = grip(m)
    m.limb(along(g, -0.12), along(g, 0.5), [0.016, 0.016], W, IRON, seg=6)
    m.limb(along(g, 0.46), along(g, 0.74), [0.02, 0.075, 0.082, 0.05, 0.01], W, BRONZE, seg=9)


def pavise(m):
    """The doorkeepers took their doors with them."""
    mail, dark, oak = hexa('#4c535f'), hexa('#23262e'), hexa('#6a452c')
    legs(m, dark, IRON, BLACK, thick=1.25)
    arms(m, mail, dark, BLACK, thick=1.2, cuff=IRON)
    torso(m, mail, wide=1.25, deep=1.25, belt=RUST)
    skirt(m, dark, BLACK, m.head('shinL').z * 0.95, flare=0.1, start=0.2, torn=0.06)
    c = m.head('head') + Vector((0, 0, 0.08))
    H = {'head': 1}
    # A lantern-shaped helm: six flat sides, one slit all the way round.
    m.loft([Ring((0, c.y, c.z + h), r, r, H if h > -0.12 else {'chest': 0.5, 'neck': 0.5}) for h, r in ((-0.2, 0.17), (-0.13, 0.155), (0.02, 0.15))], IRON, 6)
    m.loft([Ring((0, c.y, c.z + h), r, r, H) for h, r in ((0.015, 0.125), (0.055, 0.125))], HOT, 6, glow=1)
    m.loft([Ring((0, c.y, c.z + h), r, r, H) for h, r in ((0.05, 0.152), (0.09, 0.16), (0.12, 0.13), (0.25, 0.035), (0.29, 0.03))], IRON, 6)
    for i in range(6):
        a = TAU * i / 6
        p = Vector((math.cos(a) * 0.145, c.y + math.sin(a) * 0.145, c.z))
        m.limb(p, p + Vector((0, 0, 0.08)), [0.014, 0.014], H, IRON, seg=4)
    for x in (1, -1):
        s = 'L' if x > 0 else 'R'
        sh = m.head(f'arm{s}')
        m.loft([Ring(sh + Vector((x * dx, 0, dz)), r, r * 1.1, {'chest': 0.4, f'arm{s}': 0.6}, (0, 1, 0), (0.0, 0, 1)) for dx, dz, r in ((-0.09, 0.05, 0.1), (0.0, 0.05, 0.15), (0.09, 0.0, 0.14), (0.14, -0.04, 0.09))], IRON, 9)
    # The door: half of a pointed church door, its iron still on it, strapped to the left hand.
    wr = m.head('handL')
    L = {'handL': 1}
    # In the rest pose the arm lies along +x and the palm looks down: the door faces outwards past the fist.
    o = wr + Vector((0.12, -0.02, -0.02))
    wide, tall = 0.46, 0.86
    P = lambda a, b, d: o + Vector((d, a, b))
    # Planks.
    for i in range(5):
        a0, a1 = -wide + i * wide * 2 / 5 + 0.006, -wide + (i + 1) * wide * 2 / 5 - 0.006
        top = lambda a: 1.06 - abs(a) / wide * 0.62 if abs(a) > 0.02 else 1.06
        paint = mix(oak, BLACK, 0.12 + 0.28 * abs(noise(i * 1.9, 5)))
        front = [P(a0, -tall + 0.05 * noise(i, 2), 0.05), P(a1, -tall + 0.05 * noise(i + 9, 2), 0.05), P(a1, top(a1), 0.05), P(a0, top(a0), 0.05)]
        back = [p - Vector((0.07, 0, 0)) for p in front]
        f, b = [m.vert(p, paint, L) for p in front], [m.vert(p, mix(paint, BLACK, 0.4), L) for p in back]
        m.face(*f)
        m.face(*reversed(b))
        for q in range(4):
            m.face(f[q], b[q], b[(q + 1) % 4], f[(q + 1) % 4])
    for h in (-0.55, 0.25):
        m.box(P(0, h, 0.065), (0.03, wide * 2.04, 0.09), L, IRON)
        for i in range(5):
            m.box(P(-wide + 0.09 + i * (wide * 2 - 0.18) / 4, h, 0.085), (0.03, 0.04, 0.04), L, mix(IRON, BONE, 0.3))
    # Its ring.
    m.rope([P(math.cos(a) * 0.12, -0.12 + math.sin(a) * 0.13, 0.085) for a in [TAU * i / 12 for i in range(13)]], 0.02, L, BRONZE, seg=5)
    g, W = grip(m)
    m.limb(along(g, -0.2), along(g, 0.62), [0.024, 0.026, 0.026], W, WOOD, seg=6)
    m.limb(along(g, 0.55), along(g, 1.0), [0.05, 0.085, 0.092, 0.085, 0.04], W, IRON, seg=6)
    for i in range(6):
        a = TAU * (i + 0.5) / 6
        d = Vector((math.cos(a), 0, math.sin(a)))
        m.box(along(g, 0.78) + d * 0.1, (0.05, 0.3, 0.018), W, mix(IRON, BONE, 0.2), axes=(d, (0, 1, 0), d.cross(Vector((0, 1, 0)))), taper=0.7)


def censer(m):
    """It has swallowed what it was given to carry."""
    rag, ash, dark = hexa('#4d2c28'), hexa('#2b2624'), hexa('#171314')
    legs(m, ash, ash, BLACK, thick=0.82, wraps=rag)
    arms(m, ash, ash, dark, thick=0.8)
    torso(m, rag, wide=0.95, deep=1.0, belt=IRON)
    skirt(m, rag, dark, m.head('shinL').z * 1.0, flare=0.12, torn=0.3, folds=9)
    z = lambda b: m.head(b).z
    # Where it burns through.
    for i in range(9):
        a = -math.pi / 2 + (i - 4) * 0.33
        h = z('spine1') + 0.05 + 0.3 * abs(noise(i * 1.7, 6))
        k = 0.158 + 0.02 * noise(i, 4)
        p = Vector((math.cos(a) * k, 0.01 + math.sin(a) * k * 0.86, h))
        n = Vector((math.cos(a), math.sin(a), 0))
        m.box(p, (0.03, 0.02, 0.12 + 0.06 * noise(i * 2, 3)), {'spine2': 0.7, 'spine1': 0.3}, HOT, axes=(n.cross(Vector((0, 0, 1))), n, Vector((0.25 * noise(i, 8), 0, 1)).normalized()), taper=0.3, glow=1)
    c = m.head('head') + Vector((0, -0.01, 0.1))
    H = {'head': 1}
    m.limb(m.head('neck') - Vector((0, 0, 0.03)), c - Vector((0, 0, 0.12)), [0.07, 0.05], {'neck': 1}, ash, seg=7)
    # The thurible where its face was: a bowl, bars, a lid with a chimney, and the fire in it.
    m.loft([Ring((0, c.y, c.z + h), r, r, H) for h, r in ((-0.16, 0.05), (-0.13, 0.09), (-0.06, 0.15), (-0.02, 0.165), (0.0, 0.16))], BRONZE, 12)
    m.loft([Ring((0, c.y, c.z + h), r, r, H, shape=lambda a: 1 + 0.12 * noise(a * 3, 2)) for h, r in ((-0.03, 0.12), (0.05, 0.125), (0.13, 0.09), (0.19, 0.03))], HOT, 9, glow=1)
    m.limb((0, c.y - 0.03, c.z - 0.02), (0, c.y - 0.03, c.z + 0.13), [0.07, 0.1, 0.03], H, CORE, seg=7, glow=1)
    for i in range(8):
        a = TAU * i / 8
        d = Vector((math.cos(a) * 0.152, math.sin(a) * 0.152, 0))
        m.limb(Vector((0, c.y, c.z - 0.02)) + d, Vector((0, c.y, c.z + 0.14)) + d * 0.95, [0.014, 0.012], H, BRONZE, seg=4)
    m.loft([Ring((0, c.y, c.z + h), r, r, H) for h, r in ((0.12, 0.165), (0.15, 0.17), (0.2, 0.13), (0.24, 0.07), (0.31, 0.055), (0.33, 0.08), (0.36, 0.02))], BRONZE, 12)
    g, W = grip(m)
    m.limb(along(g, -0.3), along(g, 0.95), [0.02, 0.022, 0.02], W, IRON, seg=6)
    at = along(g, 1.12)
    m.loft([Ring(at + Vector((0, 0.17 - k * 0.34, 0)), r, r, W, (1, 0, 0), (0, 0, 1)) for k, r in ((0, 0.03), (0.2, 0.1), (0.42, 0.13))], BRONZE, 9)
    m.loft([Ring(at + Vector((0, 0.17 - k * 0.34, 0)), r, r, W, (1, 0, 0), (0, 0, 1)) for k, r in ((0.4, 0.1), (0.6, 0.1))], HOT, 9, glow=1)
    m.loft([Ring(at + Vector((0, 0.17 - k * 0.34, 0)), r, r, W, (1, 0, 0), (0, 0, 1)) for k, r in ((0.58, 0.13), (0.8, 0.1), (1, 0.02))], BRONZE, 9)


def cantor(m):
    """All throat. The book is chained to it so that it cannot stop."""
    robe, dark, red = hexa('#c2b9a4'), hexa('#5d5a55'), hexa('#7a2a26')
    legs(m, dark, dark, BLACK, thick=0.9)
    arms(m, robe, robe, SKIN, thick=0.95, wide=0.09, cuff=red)
    torso(m, robe, belt=red)
    skirt(m, robe, dark, 0.09, flare=0.17, torn=0.03, folds=11, hem=red)
    c = m.head('head') + Vector((0, 0.0, 0.05))
    H = {'head': 1}
    # A stiff pleated collar.
    n = m.head('neck').z + 0.05
    m.loft([Ring((0, 0.0, n + h), r, r, {'neck': 0.6, 'chest': 0.4}, shape=lambda a: 1 + 0.07 * math.sin(a * 14)) for h, r in ((-0.04, 0.09), (0.0, 0.25), (0.035, 0.25), (0.05, 0.1))], BONE, 42, caps=(False, False))
    # The head thrown open like a bell's mouth.
    up = Vector((0, -0.75, 0.66)).normalized()
    u = Vector((1, 0, 0))
    v = up.cross(u)
    base = Vector((0, c.y + 0.03, c.z - 0.03))
    m.limb(m.head('neck'), base, [0.055, 0.06], {'neck': 1}, SKIN, seg=8)
    m.loft([Ring(base + up * k, rx, ry, H, u, v) for k, rx, ry in ((-0.1, 0.05, 0.05), (-0.05, 0.1, 0.11), (0.05, 0.12, 0.135), (0.14, 0.13, 0.15), (0.2, 0.15, 0.175), (0.215, 0.14, 0.165))], SKIN, 14, caps=(True, False))
    m.loft([Ring(base + up * k, rx, ry, H, u, v) for k, rx, ry in ((0.215, 0.14, 0.165), (0.14, 0.1, 0.12), (0.06, 0.07, 0.08))], mix(red, BLACK, 0.4), 14, caps=(False, False))
    m.loft([Ring(base + up * k, r, r, H, u, v) for k, r in ((0.05, 0.075), (0.08, 0.05), (0.09, 0.01))], hexa('#9dffbe'), 9, glow=1)
    for i in range(14):
        a = TAU * i / 14
        p = base + up * 0.205 + u * math.cos(a) * 0.138 + v * math.sin(a) * 0.162
        m.limb(p, p + up * 0.05 - (u * math.cos(a) + v * math.sin(a)) * 0.015, [0.013, 0.004], H, BONE, seg=4)
    # The book on its chest.
    z = m.head('chest').z
    for x in (1, -1):
        m.box((x * 0.1, -0.21, z - 0.02), (0.19, 0.035, 0.25), {'spine2': 0.5, 'chest': 0.5}, red, axes=((1, x * 0.3, 0), (-x * 0.3, 1, 0), (0, 0.15, 1)))
        m.box((x * 0.095, -0.232, z - 0.018), (0.165, 0.03, 0.22), {'spine2': 0.5, 'chest': 0.5}, BONE, axes=((1, x * 0.3, 0), (-x * 0.3, 1, 0), (0, 0.15, 1)))
    g, W = grip(m)
    m.limb(along(g, -0.95), along(g, 1.05), [0.02, 0.022, 0.024, 0.022, 0.02], W, WOOD, seg=6)
    m.limb(along(g, 1.0) + Vector((-0.26, 0, 0)), along(g, 1.0) + Vector((0.26, 0, 0)), [0.02, 0.026, 0.02], W, BRONZE, seg=6)
    m.limb(along(g, 1.0), along(g, 1.36), [0.03, 0.05, 0.02, 0.002], W, BRONZE, seg=6)
    for x, s in ((-0.23, 0.8), (0.23, 0.8), (0, 0.0)):
        if s:
            bell_shape(m, along(g, 0.98, x), 0.085 * s, 0.17 * s, W, BRONZE, seg=10, up=(0, -1, 0))


def penitent(m):
    """The last who came down of their own will. Nothing is left of the vow but the sword."""
    leather, dark, red, steel = hexa('#33323a'), hexa('#1b1b21'), hexa('#8e2a20'), hexa('#8d97a3')
    legs(m, leather, IRON, BLACK, thick=1.0)
    arms(m, leather, IRON, BLACK, thick=0.98, cuff=BRONZE)
    torso(m, leather, wide=1.04, belt=BRONZE)
    skirt(m, red, mix(red, BLACK, 0.6), m.head('shinL').z * 0.7, flare=0.12, torn=0.2, folds=6)
    z = lambda b: m.head(b).z
    # A breastplate of small plates.
    for j in range(4):
        for i in range(5):
            a = -math.pi / 2 + (i - 2) * 0.42 + (0.2 if j % 2 else 0) - 0.1
            h = z('spine1') + 0.06 + j * 0.095
            k = 0.165 + 0.03 * math.sin(j / 3 * math.pi) + j * 0.008
            n = Vector((math.cos(a), math.sin(a), 0.1)).normalized()
            m.box((math.cos(a) * k * 1.1, 0.01 + math.sin(a) * k * 0.9, h), (0.085, 0.02, 0.1), {'spine2': 0.6, 'chest': 0.4} if j > 1 else {'spine1': 0.6, 'spine2': 0.4}, mix(IRON, BLACK, 0.3 * abs(noise(i + j * 5, 3))), axes=(n.cross(Vector((0, 0, 1))), n, (0, 0, 1)), taper=1.12)
    for x in (1, -1):
        s = 'L' if x > 0 else 'R'
        sh = m.head(f'arm{s}')
        for k in range(3):
            m.box(sh + Vector((x * (0.0 + k * 0.05), 0, 0.075 - k * 0.035)), (0.12, 0.2 - k * 0.02, 0.025), {'chest': 0.5 - k * 0.2, f'arm{s}': 0.5 + k * 0.2}, mix(IRON, BLACK, 0.15 * k), axes=((1, 0, -x * 0.4), (0, 1, 0), (x * 0.4, 0, 1)))
    c = m.head('head') + Vector((0, -0.01, 0.08))
    H = {'head': 1}
    # A close helm with one tall slit, and a comb like the crown of a bell.
    m.loft([Ring((0, c.y + dy, c.z + h), rx, ry, H if h > -0.12 else {'neck': 0.6, 'head': 0.4}) for h, rx, ry, dy in ((-0.17, 0.09, 0.1, 0.01), (-0.1, 0.1, 0.135, -0.01), (0.0, 0.112, 0.15, -0.012), (0.1, 0.105, 0.13, 0.0), (0.17, 0.06, 0.08, 0.01), (0.19, 0.01, 0.02, 0.015))], steel, 10)
    m.box((0, c.y - 0.162, c.z + 0.0), (0.02, 0.03, 0.2), H, (0, 0, 0), taper=0.6)
    m.box((0, c.y - 0.172, c.z + 0.02), (0.01, 0.02, 0.09), H, HOT, glow=1)
    for i in range(6):
        a = 0.15 + i * 0.32
        p = Vector((0, c.y - math.cos(a) * 0.12, c.z + 0.07 + math.sin(a) * 0.1))
        m.limb(p, p + Vector((0, -math.cos(a) * 0.07, 0.05 + math.sin(a) * 0.09)), [0.022, 0.018, 0.004], H, BRONZE, seg=5)
    # A long scarf, thrown behind.
    n = z('neck') + 0.02
    m.rope([(math.cos(a) * 0.12, math.sin(a) * 0.12, n + 0.02 * math.sin(a * 2)) for a in [TAU * i / 12 for i in range(13)]], 0.045, {'chest': 0.5, 'neck': 0.5}, red, seg=6, twist=False)
    pts = [(0.06, 0.13, n), (0.08, 0.25, n - 0.16), (0.1, 0.33, n - 0.42), (0.11, 0.38, n - 0.7), (0.12, 0.4, n - 0.95)]
    m.cloth_bones('scarf', 'chest', pts)
    prev = None
    for i, p in enumerate(pts):
        b = {'chest': 1} if i == 0 else {f'cloth_scarf_{i - 1}': 1}
        w = 0.07 + 0.022 * i
        row = [m.vert(Vector(p) + Vector(d), mix(red, BLACK, 0.12 * i), b) for d in ((-w, 0.0, 0), (0, 0.025, 0), (w, 0, 0), (0, -0.012, 0))]
        if prev:
            for q in range(4):
                m.face(prev[q], prev[(q + 1) % 4], row[(q + 1) % 4], row[q])
        prev = row
    m.face(*prev)
    g, W = grip(m)
    m.limb(along(g, -0.24), along(g, 0.1), [0.018, 0.021, 0.02], W, BLACK, seg=6)
    m.limb(along(g, -0.24), along(g, -0.3), [0.03, 0.02], W, BRONZE, seg=6)
    m.box(along(g, 0.12), (0.2, 0.03, 0.045), W, BRONZE)
    # Long, narrow and a little curved, ground on one side.
    prev = None
    for i in range(9):
        k = i / 8
        y, bend, w = 0.13 + 1.37 * k, 0.07 * k * k, 0.036 * (1 - 0.35 * k) * (0.05 if i == 8 else 1)
        row = [m.vert(along(g, y, d + bend, t), paint, W) for d, t, paint in ((-w, 0, mix(steel, BONE, 0.45)), (w * 0.2, 0.012, steel), (w, 0, dark), (w * 0.2, -0.012, steel))]
        if prev:
            for q in range(4):
                m.face(prev[q], prev[(q + 1) % 4], row[(q + 1) % 4], row[q])
        prev = row


KINDS = {
    'novice': (novice, Proportions(size=0.98, leg=0.94, torso=0.98, shoulder=0.96, arm=1.02, forearm=1.05, head=1.05)),
    'fowler': (fowler, Proportions(size=1.08, leg=1.12, torso=0.98, shoulder=0.9, arm=1.08, forearm=1.1)),
    'pavise': (pavise, Proportions(size=1.16, leg=0.88, torso=1.05, shoulder=1.25, arm=0.98, forearm=1.0, hip=1.3)),
    'censer': (censer, Proportions(size=1.0, leg=1.0, torso=0.95, shoulder=0.9, arm=1.15, forearm=1.15)),
    'cantor': (cantor, Proportions(size=1.08, leg=1.0, torso=1.1, shoulder=0.95, arm=1.0, forearm=1.0)),
    'penitent': (penitent, Proportions(size=1.12, leg=1.08, torso=1.02, shoulder=1.05, arm=1.02, forearm=1.02)),
}


def build(name, look=False):
    make, prop = KINDS[name]
    m = Model(name, prop)
    make(m)
    m.save(look, reach=0.4)
