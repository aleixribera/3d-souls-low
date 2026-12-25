"""A Raker: he drew the ash from under the furnace until there was more ash than man. Thin as his rake, masked, always hot."""
import math

from mathutils import Vector

from kit import TAU, Model, Ring, hexa, mix, noise
from rig import Proportions

CLOTH, CLOTH_DARK, SOOT, SKIN = hexa('#7a6f68'), hexa('#2f2829'), hexa('#0d0b0e'), hexa('#51423e')
IRON, IRON_PALE, BRONZE, GOLD, CORE = hexa('#3a3a42'), hexa('#8b8e98'), hexa('#b08a4a'), hexa('#ffb340'), hexa('#fff0c0')
FRONT = -math.pi / 2


def build(look=False):
    m = Model('raker', Proportions(size=1.24, leg=1.14, torso=1.08, neck=1.1, shoulder=0.98, arm=1.16, forearm=1.2))
    for s in ('L', 'R'):
        limbs(m, s)
    coat(m)
    mask(m)
    rake(m)
    m.save(look, reach=0.4)


def limbs(m, s):
    x = 1 if s == 'L' else -1
    hip, knee, ankle, toe = m.head(f'thigh{s}'), m.head(f'shin{s}'), m.head(f'foot{s}'), m.head(f'toe{s}')
    m.limb(hip, knee, [0.095, 0.08, 0.06], {f'thigh{s}': 1}, CLOTH_DARK)
    m.limb(knee, ankle, [0.06, 0.066, 0.045, 0.045], lambda k: {f'thigh{s}': max(0, 0.5 - k * 3), f'shin{s}': 1 - max(0, 0.5 - k * 3)}, SKIN)
    for i in range(5):
        k = 0.25 + i * 0.13
        m.limb(knee.lerp(ankle, k), knee.lerp(ankle, k + 0.1), [0.066, 0.072, 0.064], {f'shin{s}': 1}, CLOTH if i % 2 else CLOTH_DARK, seg=7)
    heel, tip = ankle + Vector((0, 0.07, 0)), toe + Vector((0, -0.14, 0))
    m.loft([Ring((heel.lerp(tip, k).x, heel.lerp(tip, k).y, h), w, h, {f'foot{s}' if k < 0.6 else f'toe{s}': 1}, (1, 0, 0), (0, 0, 1))
            for k, w, h in ((0, 0.05, 0.06), (0.4, 0.065, 0.075), (0.8, 0.065, 0.045), (1, 0.035, 0.025))], IRON, 7)
    sh, el, wr = m.head(f'arm{s}'), m.head(f'forearm{s}'), m.head(f'hand{s}')
    m.limb(sh + Vector((-x * 0.06, 0, -0.01)), el, [0.1, 0.105, 0.085, 0.075], lambda k: {'chest': max(0, 0.5 - k * 3), f'arm{s}': 1 - max(0, 0.5 - k * 3) - max(0, k - 0.8) * 2.5, f'forearm{s}': max(0, k - 0.8) * 2.5}, CLOTH)
    m.limb(el, wr, [0.05, 0.058, 0.045, 0.034], {f'forearm{s}': 1}, SKIN)
    # Founder's gauntlets, wide at the elbow, rolled from boiler plate.
    m.limb(el.lerp(wr, 0.3), wr, [0.115, 0.085, 0.065], {f'forearm{s}': 1}, IRON, seg=8, caps=(False, False))
    m.limb(el.lerp(wr, 0.28), el.lerp(wr, 0.34), [0.12, 0.12], {f'forearm{s}': 1}, BRONZE, seg=8, caps=(False, False))
    m.box(wr + Vector((x * 0.06, 0, -0.005)), (0.12, 0.11, 0.075), {f'hand{s}': 1}, IRON, taper=0.8)
    m.box(wr + Vector((x * 0.08, -0.02, -0.052)), (0.07, 0.1, 0.05), {f'hand{s}': 1}, SOOT)


def coat(m):
    z = lambda b: m.head(b).z
    rows = [(z('hips') - 0.02, 0.15, 0.12, {'hips': 1}), (z('spine1'), 0.125, 0.105, {'spine1': 1}), (z('spine2') + 0.03, 0.15, 0.125, {'spine2': 1}), (z('chest') + 0.06, 0.2, 0.145, {'chest': 1}), (z('chest') + 0.18, 0.18, 0.13, {'chest': 1}), (z('neck') + 0.02, 0.085, 0.085, {'chest': 0.6, 'neck': 0.4})]
    m.loft([Ring((0, 0.01, h), rx, ry, b) for h, rx, ry, b in rows], CLOTH, 14)
    # The heat has come through at the breast.
    for i in range(3):
        h = z('spine2') + 0.09 + i * 0.075
        m.box((0, -0.135, h), (0.15 - 0.02 * abs(i - 1), 0.03, 0.03), {'chest': 0.7, 'spine2': 0.3}, GOLD if i != 1 else CORE, glow=1)
        for x in (1, -1):
            m.box((x * 0.1, -0.128, h), (0.03, 0.04, 0.055), {'chest': 0.7, 'spine2': 0.3}, IRON)
    # Tails: long, scorched, split behind.
    top, low = z('spine1'), 0.28
    cols = {'l': 0.15, 'bl': math.pi / 2 - 0.45, 'br': math.pi / 2 + 0.45, 'r': math.pi - 0.15}
    for name, a in cols.items():
        m.cloth_bones(name, 'hips', [(math.cos(a) * (0.14 + 0.14 * k), math.sin(a) * (0.12 + 0.18 * k), top + (low - top) * k) for k in (0, 0.35, 0.7, 1)])
        for flip in (0, 1):
            prev = None
            for i, k in enumerate((0, 0.25, 0.5, 0.75, 1)):
                b = {'hips': 1} if i == 0 else {f'cloth_{name}_{min(2, int(k * 3 - 0.01))}': 1}
                w = 0.42 + 0.05 * k
                row = []
                for j, d in enumerate((-w, -w / 3, w / 3, w)):
                    r = (0.145 + 0.17 * k) * (1 - 0.03 * flip) * (1 + 0.1 * k * (j % 2))
                    tear = 0.22 * abs(noise(j * 1.9 + a * 5, 3)) if k == 1 else 0
                    row.append(m.vert((math.cos(a + d) * r, 0.01 + math.sin(a + d) * r * 0.95, top + (low - top) * k + tear), mix(CLOTH, SOOT, 0.25 + 0.75 * k), b))
                if prev:
                    for j in range(3):
                        q = (prev[j], prev[j + 1], row[j + 1], row[j])
                        m.face(*(q if flip else reversed(q)))
                prev = row
    m.rope([(math.cos(a) * 0.145, 0.01 + math.sin(a) * 0.125, z('spine1') + 0.01) for a in [TAU * i / 12 for i in range(13)]], 0.026, {'hips': 0.5, 'spine1': 0.5}, IRON, seg=5)
    for x in (-0.09, 0.07):
        m.limb((x, -0.13, z('spine1') - 0.01), (x, -0.15, z('spine1') - 0.17), [0.03, 0.045, 0.04], {'hips': 1}, BRONZE, seg=6)


def mask(m):
    """A furnace door for a face, under a hat burnt down to its brim."""
    c, H = m.head('head') + Vector((0, -0.01, 0.09)), {'head': 1}
    m.loft([Ring((0, c.y + dy, c.z + d), rx, ry, H if d > -0.12 else {'neck': 0.5, 'head': 0.5}) for d, rx, ry, dy in ((-0.18, 0.07, 0.075, 0.01), (-0.1, 0.1, 0.11, 0.0), (0.02, 0.115, 0.125, 0), (0.12, 0.1, 0.11, 0.01))], CLOTH_DARK, 10)
    m.loft([Ring(c + Vector((0, y, -0.01)), r, r * 1.25, H, (1, 0, 0), (0, 0, 1), color=p) for y, r, p in ((-0.06, 0.115, IRON), (-0.135, 0.11, IRON), (-0.15, 0.095, IRON_PALE), (-0.15, 0.07, SOOT))], IRON, 10)
    for i in range(3):
        m.box(c + Vector((0, -0.156, 0.045 - i * 0.05)), (0.1 - 0.012 * i, 0.012, 0.02), H, CORE if i == 0 else GOLD, glow=1)
    m.loft([Ring(c + Vector((0, 0.01, h)), rx, ry, H, lift=(lambda a: 0.05 * noise(a * 2.3, 8)) if rx > 0.18 else None) for h, rx, ry in ((0.075, 0.12, 0.13), (0.08, 0.27, 0.29), (0.1, 0.27, 0.29), (0.115, 0.125, 0.135), (0.25, 0.105, 0.11), (0.3, 0.05, 0.055))], SOOT, 14)
    m.loft([Ring(c + Vector((0, 0.01, h)), 0.13, 0.14, H) for h in (0.12, 0.15)], BRONZE, 12, caps=(False, False))


def rake(m):
    """A long iron rake; its teeth have never cooled."""
    g = m.head('handR') + Vector((-0.07, 0, -0.03))
    m.extra['weapon'] = ('handR', g, g + Vector((0, -0.3, 0)))
    W = {'weapon': 1}
    m.limb(g + Vector((0, 0.8, 0)), g + Vector((0, -1.5, 0)), [0.02, 0.024, 0.023, 0.022, 0.026], W, IRON, seg=6)
    for y in (0.75, 0.25, -0.3):
        m.limb(g + Vector((0, y + 0.05, 0)), g + Vector((0, y - 0.05, 0)), [0.034, 0.034], W, CLOTH, seg=6)
    m.limb(g + Vector((0, -1.42, 0)), g + Vector((0, -1.54, 0)), [0.042, 0.05, 0.035], W, BRONZE, seg=6)
    bar = g + Vector((0, -1.55, 0))
    m.box(bar, (0.05, 0.06, 0.62), W, IRON_PALE)
    for i in range(5):
        z = (i - 2) * 0.145
        a = bar + Vector((0, 0, z))
        long = 0.34 - 0.03 * abs(i - 2)
        b, tip = a + Vector((0, -long * 0.6, 0)), a + Vector((-0.07, -long, 0))
        m.limb(a, b, [0.03, 0.026], W, IRON_PALE, seg=5)
        m.limb(b, tip, [0.026, 0.018, 0.002], W, CORE if i == 2 else GOLD, seg=5, glow=1)
