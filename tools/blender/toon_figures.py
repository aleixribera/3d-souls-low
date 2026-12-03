# The world sheet's characters (PLAN S4a) to the simple bar (VISION "Exceptional models", 2026-12-03): a clear
# silhouette, a few big bold shapes and colour areas, one or two signature details, stylised faces and fists; bosses
# big almost always. Each weapon is placed first and the arm follows it: a fist closed round its handle
# (tools/blender/toon.py), the handle running through the fingers, a two-handed weapon in both fists.
#
#   blender -b --factory-startup -P tools/blender/toon_figures.py -- [--only player,captain]
#
# Writes tools/blender/out/world/<subject>-look.png (the card's figure, Bright and Bold colour, ink outlines) and
# <subject>-hand<i>.png (a close-up of each hand that holds something, for the weapon check), and cast.json;
# `python tools/world_cards.py` turns the looks into docs/story/world/<nn>-<subject>.png.
import bpy, math, os, sys, json
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from sdf_sculpt import Field, Prim, v3, nrm, frame, sphere, ellipsoid, cone, rbox, chain
from toon import Body, coat, shirt, trousers, belt, sash, shell, below, above, lerp
import toon_props as TP
import sdf_blender as SB
import sdf_look as LK

ROOT = os.path.dirname(os.path.dirname(HERE)); OUT = os.path.join(ROOT, 'tools', 'blender', 'out', 'world')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default=None): return argv[argv.index(name) + 1] if name in argv else default
ONLY = set(filter(None, (arg('--only') or '').split(',')))
V = lambda *a: Vector(a)
def W(p): return Vector(tuple(float(x) for x in p))

# ---- weapons, built on a fist's frame (centre c, thumb axis a, knuckles fd, palm) ----------------------------------
def grip_tube(g, s, role='leather', below_=0.075, above_=0.07, r=0.016):
    c, a, fd, palm = g
    TP.tube(role, [W(c - a * below_ * s), W(c + a * above_ * s)], [r * s, r * s * 0.95], seg=14)

def cutlass(g, s, L=0.62, w=0.05, curve=0.08):
    """A cutlass: the grip through the fist, a knuckle bow round the fingers, a broad curved blade with its edge on
    the knuckle side, as a sabre is held."""
    c, a, fd, palm = g
    grip_tube(g, s, 'leather', 0.07, 0.07, 0.015)
    TP.revolve('metal', [(0, 0.016 * s), (0.016 * s, 0.012 * s), (0.02 * s, 0), (0.014 * s, -0.012 * s), (0, -0.016 * s)], c=W(c - a * 0.085 * s), axis=W(a), seg=20, subd=1)  # pommel
    b0 = c + a * 0.075 * s
    TP.revolve('metal', [(0, 0.008 * s), (0.04 * s, 0.006 * s), (0.05 * s, 0), (0.04 * s, -0.006 * s), (0, -0.008 * s)], c=W(b0), axis=W(a), seg=32, subd=1,
               deform=lambda ang, r, z: (r * 0.35 * math.cos(ang), 0))   # the shell guard, an oval cup
    bow = [b0 + fd * 0.02 * s]
    for t in np.linspace(0.15, 0.85, 7):
        ang = math.pi * t; bow.append(c + a * math.cos(ang) * 0.075 * s + fd * (0.03 + 0.055 * math.sin(ang)) * s)
    bow.append(c - a * 0.08 * s + fd * 0.012 * s)
    TP.tube('metal', [W(p) for p in bow], [0.009 * s] * len(bow), seg=10, subd=2)                      # the knuckle bow
    pts, wid = [], []
    for i in range(16):
        t = i / 15; pts.append(W(b0 + a * L * t + fd * 0.004 - fd * curve * t * t))
        wid.append(w * (0.85 + 0.3 * t) * (1 - t ** 5) + 0.003)
    TP.blade('metal', pts, wid, W(fd), thick=0.006, subd=1)

def pot_lid(g, s, R=0.2):
    """A dented pot-lid buckler gripped by its handle loop: the fist round the bar, the dome toward the fist."""
    c, a, fd, palm = g
    n = fd; disc = c + n * 0.08 * s
    TP.revolve('metal', [(0, 0.05 * s), (R * 0.4, 0.042 * s), (R * 0.85, 0.016 * s), (R, 0.0), (R * 1.05, -0.004 * s), (R * 1.02, -0.012 * s)], c=W(disc), axis=W(n),
               deform=lambda ang, r, z: (0, 0.012 * s * math.exp(-((ang - 2.2) ** 2) * 4) * (r / R)), seg=56)
    TP.revolve('metal', [(0, 0.08 * s), (0.03 * s, 0.076 * s), (0.04 * s, 0.06 * s), (0.03 * s, 0.045 * s)], c=W(disc), axis=W(n), seg=24)   # the knob, out front
    e = 0.065 * s; back = disc - n * 0.035 * s
    TP.tube('leather', [W(back - a * e), W(c - a * e * 0.8), W(c), W(c + a * e * 0.8), W(back + a * e)], [0.014 * s] * 5, seg=12, subd=2)   # the handle loop

def bill(g, s, L, head=1.0, foot_z=0.0, out=(-1, 0, 0)):
    """A boarding bill held upright in the fist: the haft through the fist from the ground up, a cleaver head with a
    forward hook and a top spike. Returns the head's centre."""
    c, a, fd, palm = g
    d = a if a[2] > 0 else -a; foot = c - d * ((c[2] - foot_z) / d[2]); top = foot + d * L
    TP.tube('wood', [W(foot + (top - foot) * t) for t in np.linspace(0, 1, 6)], [0.03 * s] * 6, seg=14)
    side = nrm(np.cross(d, v3((0, 0, 1))) if abs(d[2]) < 0.99 else fd); out = v3(out); side = nrm(out - d * float(out @ d))
    hs = head * s; base = top - d * 0.5 * hs
    pts = [base + d * 0.5 * hs * t for t in np.linspace(0, 1, 10)]
    wid = [hs * (0.06 + 0.16 * math.sin(math.pi * (0.1 + 0.85 * t)) ** 0.8) for t in np.linspace(0, 1, 10)]
    TP.blade('metal', [W(p) for p in pts], wid, W(side), thick=0.012 * s, subd=2)                       # the cleaver, edge forward
    TP.blade('metal', [W(top + d * 0.14 * hs * t) for t in (0, 0.5, 1, 1.5, 2)], [0.05 * s, 0.07 * s, 0.06 * s, 0.035 * s, 0.003 * s], W(side), thick=0.012 * s)
    q = base + d * 0.15 * hs
    TP.tube('metal', [W(q), W(q - side * 0.1 * hs + d * 0.02 * hs), W(q - side * 0.17 * hs - d * 0.04 * hs), W(q - side * 0.16 * hs - d * 0.11 * hs)],
            [0.022 * s, 0.017 * s, 0.01 * s, 0.003 * s], subd=2)                                        # the back hook
    for t in (0.0, 0.06):
        TP.revolve('metal', [(0.036 * s, 0.02 * s), (0.04 * s, 0), (0.036 * s, -0.02 * s)], c=W(base - d * t * hs), axis=W(d), seg=20, subd=1)
    return base + d * 0.3 * hs + side * 0.1 * hs

def hook(B, k, s, size=1.0):
    """A hook for a hand: a leather cup over the stump, an iron shank on along the forearm, a bold J curling up."""
    el, fs = B.arms[k]['el'], B.arms[k]['fist']; f = nrm(fs - el); up = nrm(v3((0, 0, 1)) - f * f[2]); z = size * s
    cup = fs - f * 0.05 * z
    TP.revolve('leather', [(0, 0.02 * z), (0.034 * z, 0.02 * z), (0.042 * z, 0.0), (0.04 * z, -0.05 * z), (0.03 * z, -0.08 * z), (0, -0.08 * z)], c=W(cup), axis=W(-f), seg=28)
    TP.revolve('metal', [(0.044 * z, 0.01 * z), (0.047 * z, 0), (0.044 * z, -0.01 * z)], c=W(cup + f * 0.012 * z), axis=W(f), seg=28, subd=1)
    b = cup + f * 0.02 * z; pts = [b, b + f * 0.1 * z]
    r = 0.09 * z
    for i in range(1, 11):
        ang = math.pi * 1.15 * i / 10; pts.append(b + f * (0.1 * z + math.sin(ang) * r) + up * (1 - math.cos(ang)) * r)
    TP.tube('metal', [W(p) for p in pts], [0.022 * z * (1 - 0.8 * (i / (len(pts) - 1)) ** 1.5) + 0.003 * z for i in range(len(pts))], seg=14, subd=2)

def J(B): return dict(hz=B.hz, hu=B.rh, s=B.h / 1.7, hy=B.hy)

def tufts(B, f, spots, L=0.6, r=0.3):
    """Hair as a few big tufts: (azimuth, height, out) on the head, each a tapered lock."""
    u = B.rh
    for az, zz, out in spots:
        a = math.radians(az); base = v3((math.sin(a) * 0.8 * u, math.cos(a) * 0.8 * u, B.hz + zz * u))
        d = nrm(v3((math.sin(a), math.cos(a), 0)) * out + v3((0, 0, -0.4 + 0.3 * zz)))
        f.add(chain([base, base + d * L * u * 0.6, base + d * L * u + v3((0, 0, 0.1 * u))], [r * u, r * u * 0.6, 0.02 * u], 0.05 * u), 0.08 * u)

# ---- the cast ------------------------------------------------------------------------------------------------------
def player():
    h = 1.55
    B = Body(dict(h=h, head=0.105, legs=0.41, shz=0.78, sw=0.115, chest=0.1, waist=0.09, hips=0.095, depth=0.75, hand=1.7, limb=1.05,
                  arms={'r': dict(el=(-0.26, -0.04, 0.97), fist=(-0.45, 0.05, 0.9), a=(-0.2, -0.55, 0.8)),
                        'l': dict(el=(0.27, -0.02, 0.98), fist=(0.2, -0.24, 1.05), a=(0, 0, 1))}, stance=0.065,
                  feet={'r': (-0.11, -0.04, 0.09), 'l': (0.1, 0.06, 0.09)}))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    gr = B.fist(sk, 'r'); gl = B.fist(sk, 'l')
    B.head(dict(open=0.35, brow=-0.1, eye=1.15, nose=1.0, gaze=(-0.04, 0.0), jaw=0.92))
    tufts(B, B.field('hair'), [(-95, 0.05, 1.0), (95, 0.05, 1.0), (-60, -0.1, 0.9), (60, -0.1, 0.9), (0, -0.2, 0.7), (-25, -0.15, 0.8), (25, -0.15, 0.8), (160, 0.55, 0.5), (-165, 0.5, 0.55)], L=0.7, r=0.26)
    shirt(B, pad=0.008, sleeves=0.55); trousers(B, pad=0.012, to=0.78, baggy=0.006)
    for k in 'rl': B.boot(B.field('boots'), k, top=0.5, size=1.2, cuff=0.006 * h)
    belt(B, z=B.hip + 0.03 * h, w=0.035, pad=0.016)
    coat(B, hem=0.07, pad=0.03, th=0.01, flare=1.45, open_w=0.07, sleeve_pad=0.02, cuff=0.02)
    B.meshes(SB, ROLES)
    s = h / 1.7
    TP.tricorn(J(B), 'hat', scale=1.45, tilt=-0.1, lift=0.45)
    cutlass(gr, B.hs['r'], L=0.62, w=0.062, curve=0.07); pot_lid(gl, B.hs['l'], R=0.21)
    return B, ['r', 'l']

def captain():
    h = 3.1; s = h / 1.7
    B = Body(dict(h=h, head=0.088, legs=0.3, shz=0.72, sw=0.19, chest=0.18, waist=0.17, hips=0.15, depth=0.8, belly=0.8, neck=0.02, hy=0.075, hand=2.0,
                  limb=1.3, fore=1.5, leg_r=1.25, stance=0.075,
                  arms={'r': dict(el=(-0.9, 0.12, 1.62), fist=(-0.92, -0.42, 1.62), a=(0.06, 0.04, 1)),
                        'l': dict(el=(0.86, 0.06, 1.6), fist=(0.82, -0.5, 1.84), a=(0, 0, 1))}), extra=(0.3, 0.5, 0, 0.3, 0.3, 0))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    gr = B.fist(sk, 'r')
    B.head(dict(open=0.9, brow=0.35, eye=1.0, nose=1.35, jaw=1.15, gaze=(-0.05, 0.0), ears=1.0, patch=False))
    u = B.rh; bd = B.field('beard')
    hy = B.hy
    bd.add(ellipsoid(v3((0, hy - 0.5 * u, B.hz - 0.95 * u)), (0.85 * u, 0.6 * u, 0.7 * u)), 0.0)                  # a big black beard, one mass
    bd.add(chain([v3((0, hy - 0.62 * u, B.hz - 1.1 * u)), v3((0, hy - 0.8 * u, B.hz - 1.65 * u)), v3((0, hy - 0.7 * u, B.hz - 2.15 * u))], [0.62 * u, 0.42 * u, 0.12 * u], 0.1 * u), 0.2 * u)
    for sx in (-1, 1):
        bd.add(chain([v3((sx * 0.12 * u, hy - 0.95 * u, B.hz - 0.3 * u)), v3((sx * 0.55 * u, hy - 0.82 * u, B.hz - 0.42 * u)), v3((sx * 0.85 * u, hy - 0.6 * u, B.hz - 0.2 * u))],
                     [0.13 * u, 0.13 * u, 0.05 * u], 0.04 * u), 0.03 * u)                                         # the moustache, curled up
        bd.add(ellipsoid(v3((sx * 0.7 * u, hy - 0.25 * u, B.hz - 0.45 * u)), (0.25 * u, 0.35 * u, 0.5 * u)), 0.2 * u)
    bd.sub(ellipsoid(v3((0, hy - 0.92 * u, B.hz - 0.5 * u)), (0.34 * u, 0.2 * u, 0.2 * u)), 0.05 * u)                 # room for the laugh
    trousers(B, pad=0.014, to=0.7, baggy=0.01)
    for k in 'rl': B.boot(B.field('boots'), k, top=0.75, size=1.35, cuff=0.012 * h)
    sash(B, z=B.hip + 0.07 * h, w=0.06, pad=0.042, tail=1)
    coat(B, hem=0.17, pad=0.02, th=0.01, flare=1.3, open_w=0.06, open_top=B.hip / h + 0.03, sleeve_pad=0.014, cuff=0.012, collar=False)
    fuse_tips = []
    for i, (x, zz) in enumerate(((-0.55, -1.25), (0.55, -1.3), (-0.3, -1.85), (0.3, -1.8))):
        b = v3((x * u, hy - 1.0 * u, B.hz + zz * u)); tip = b + v3((x * 0.35 * u, -0.25 * u, 0.12 * u))
        B.field('fuse').add(chain([b, tip], [0.05 * u, 0.04 * u])); fuse_tips.append(tip)
    for i, t in enumerate(fuse_tips): TP.fire(B.F, t, 0.12 * s, seed=i, n=1)
    hf = bill(gr, B.hs['r'], L=3.25, head=1.15 * s / B.hs['r'])
    TP.fire(B.F, hf + v3((0, 0, 0.05)), 0.45 * s, seed=9)
    B.meshes(SB, ROLES)
    TP.tricorn(J(B), 'hat', scale=1.25, tilt=-0.06, lift=0.2)
    hook(B, 'l', s, 2.2)
    return B, ['r', 'l']

# ---- more props ----------------------------------------------------------------------------------------------------
def sword(g, s, L=0.8, w=0.045):
    """A straight sword: the grip through the fist, a cross-guard over the thumb, a double-edged blade."""
    c, a, fd, palm = g
    grip_tube(g, s, 'leather', 0.065, 0.07, 0.015)
    TP.revolve('metal', [(0, 0.02 * s), (0.018 * s, 0.014 * s), (0.022 * s, 0), (0.016 * s, -0.014 * s), (0, -0.02 * s)], c=W(c - a * 0.085 * s), axis=W(a), seg=20, subd=1)
    b0 = c + a * 0.075 * s
    TP.tube('metal', [W(b0 - fd * 0.11 * s), W(b0 - fd * 0.05 * s), W(b0 + fd * 0.05 * s), W(b0 + fd * 0.11 * s)], [0.012 * s, 0.014 * s, 0.014 * s, 0.012 * s], subd=2)
    pts = [W(b0 + a * L * t) for t in np.linspace(0, 1, 12)]; wid = [w * (1 - 0.35 * t) * (1 - t ** 6) + 0.002 for t in np.linspace(0, 1, 12)]
    TP.blade('metal', pts, wid, W(fd), thick=0.007, subd=1); TP.blade('metal', pts, wid, W(-fd), thick=0.007, subd=1)

def round_shield(g, s, R=0.3, role='shield'):
    """A round shield gripped at its centre bar: the fist behind the boss, the face toward the knuckles."""
    c, a, fd, palm = g; n = fd; disc = c + n * 0.075 * s
    TP.revolve(role, [(0, 0.03 * s), (R * 0.6, 0.022 * s), (R, 0.0), (R, -0.02 * s), (0, -0.02 * s)], c=W(disc), axis=W(n), seg=64)
    TP.revolve('trim', [(R * 0.9, 0.012 * s), (R * 1.04, 0.006 * s), (R * 1.04, -0.022 * s), (R * 0.9, -0.022 * s)], c=W(disc), axis=W(n), seg=64)
    TP.revolve('trim', [(0, 0.08 * s), (R * 0.12, 0.07 * s), (R * 0.2, 0.035 * s), (R * 0.22, 0.02 * s)], c=W(disc), axis=W(n), seg=32)
    e = 0.065 * s; back = disc - n * 0.02 * s
    TP.tube('leather', [W(back - a * e), W(c - a * e * 0.8), W(c), W(c + a * e * 0.8), W(back + a * e)], [0.014 * s] * 5, seg=12, subd=2)

def pole(role, p0, p1, r, seg=14):
    TP.tube(role, [W(lerp(p0, p1, t)) for t in np.linspace(0, 1, 6)], [r] * 6, seg=seg)

def giant_key(g, s, L):
    """A key the size of a club, held by its shaft above the bow; the bit at the far end."""
    c, a, fd, palm = g
    bow = c - a * 0.14 * s; top = c + a * L
    pole('metal', bow + a * 0.05 * s, top, 0.03 * s)
    TP.revolve('metal', [(0.07 * s, 0.025 * s), (0.1 * s, 0.03 * s), (0.12 * s, 0), (0.1 * s, -0.03 * s), (0.07 * s, -0.025 * s), (0.06 * s, 0)], c=W(bow - a * 0.08 * s), axis=W(palm), seg=40)
    side = nrm(np.cross(a, palm))
    for t, d in ((0.0, 0.16), (0.09, 0.11), (0.18, 0.16)):
        q = top - a * (t + 0.03) * s
        TP.tube('metal', [W(q), W(q + side * d * s)], [0.04 * s, 0.04 * s], seg=12, subd=1)
    TP.revolve('metal', [(0.045 * s, 0.03 * s), (0.05 * s, 0), (0.045 * s, -0.03 * s)], c=W(c + a * 0.12 * s), axis=W(a), seg=24, subd=1)

def cage(g, s, R, H):
    """A round birdcage sitting on an open palm: base, bars, a dome and a ring."""
    c, a, fd, palm = g; up = palm; base = c + up * 0.03 * s
    TP.revolve('cage', [(0, 0.0), (R, 0.0), (R * 1.04, 0.03 * s), (R, 0.06 * s), (0, 0.06 * s)], c=W(base), axis=W(up), seg=40)
    t = nrm(a); u = np.cross(up, t)
    for i in range(12):
        ang = math.tau * i / 12; d = t * math.cos(ang) + u * math.sin(ang)
        TP.tube('cage', [W(base + up * 0.05 * s + d * R * 0.96), W(base + up * H + d * R * 0.96), W(base + up * (H + R * 0.5) + d * R * 0.55), W(base + up * (H + R * 0.7))],
                [0.012 * s] * 4, seg=8, subd=2)
    TP.revolve('cage', [(R * 0.96, 0.02 * s), (R, 0), (R * 0.96, -0.02 * s)], c=W(base + up * H), axis=W(up), seg=40, subd=1)
    TP.revolve('cage', [(0.05 * s, 0.015 * s), (0.07 * s, 0), (0.05 * s, -0.015 * s)], c=W(base + up * (H + R * 0.82)), axis=W(t), seg=24, subd=1)
    return base + up * 0.06 * s

def crowbar(g, s, L):
    """An iron bar hanging from the fist: one straight rod, a round knob at each end (a bent claw read as a broken
    umbrella at the game's distance, pass 232's judges)."""
    c, a, fd, palm = g; end = c - a * L; r = 0.03 * s
    pole('iron', c + a * 0.1 * s, end, r, seg=16)
    for p, d in ((c + a * 0.1 * s, a), (end, -a)):
        TP.revolve('iron', [(0, r * 1.2), (r * 0.9, r * 1.1), (r * 1.35, r * 0.5), (r * 1.35, -r * 0.2), (r * 0.9, -r * 0.6), (0, -r * 0.6)], c=W(p), axis=W(d), seg=20)

def lantern(B, g, s, size=1.0):
    """A lantern hanging from the fist: the bail's top bar runs through the closed fingers, its two legs down to the
    cap; a glowing glass body inside four bars."""
    c, a, fd, palm = g; z = s * size; dn = v3((0, 0, -1)); top = c + dn * 0.16 * z; bot = top + dn * 0.32 * z
    TP.tube('iron', [W(top - a * 0.06 * z), W(c - a * 0.08 * z + dn * 0.05 * z), W(c - a * 0.075 * z), W(c), W(c + a * 0.075 * z), W(c + a * 0.08 * z + dn * 0.05 * z), W(top + a * 0.06 * z)], [0.014 * z] * 7, subd=2)
    TP.revolve('iron', [(0, 0.06 * z), (0.03 * z, 0.05 * z), (0.11 * z, 0.0), (0.11 * z, -0.02 * z), (0, -0.02 * z)], c=W(top), seg=32)
    TP.revolve('iron', [(0, 0.02 * z), (0.11 * z, 0.02 * z), (0.12 * z, -0.02 * z), (0.09 * z, -0.04 * z), (0, -0.04 * z)], c=W(bot), seg=32)
    TP.revolve('fire_glass', [(0, -0.01 * z), (0.07 * z, -0.02 * z), (0.095 * z, -0.12 * z), (0.095 * z, -0.24 * z), (0.07 * z, -0.31 * z), (0, -0.31 * z)], c=W(top), seg=32)
    for i in range(4):
        ang = math.tau * (i + 0.5) / 4; d = v3((math.cos(ang), math.sin(ang), 0))
        TP.tube('iron', [W(top + d * 0.1 * z + dn * 0.01 * z), W(bot + d * 0.1 * z - dn * 0.01 * z)], [0.012 * z] * 2, seg=8)

def gaff(p0, p1, s, hook_r=0.22):
    d = nrm(p1 - p0); pole('wood', p0, p1, 0.032 * s)
    side = nrm(np.cross(d, v3((1, 0, 0))) if abs(d[0]) < 0.9 else np.cross(d, v3((0, 1, 0))))
    if side[1] > 0: side = -side
    pts = [p1 - d * 0.05 * s, p1 + d * 0.12 * s]
    for i in range(1, 10):
        ang = math.pi * 1.1 * i / 9; pts.append(p1 + d * (0.12 * s + math.sin(ang) * hook_r * s) + side * (1 - math.cos(ang)) * hook_r * s)
    TP.tube('iron', [W(p) for p in pts], [0.03 * s * (1 - 0.85 * (i / (len(pts) - 1)) ** 1.6) + 0.003 * s for i in range(len(pts))], seg=14, subd=2)
    TP.revolve('iron', [(0.036 * s, 0.05 * s), (0.04 * s, 0), (0.036 * s, -0.05 * s)], c=W(p1 - d * 0.04 * s), axis=W(d), seg=20, subd=1)

def great_cutlass(g, s, L, w):
    c, a, fd, palm = g
    grip_tube(g, s, 'leather', 0.07, 0.075, 0.016)
    TP.revolve('trim', [(0, 0.022 * s), (0.02 * s, 0.016 * s), (0.025 * s, 0), (0.018 * s, -0.016 * s), (0, -0.022 * s)], c=W(c - a * 0.09 * s), axis=W(a), seg=20, subd=1)
    b0 = c + a * 0.08 * s
    TP.tube('trim', [W(b0 - fd * 0.1 * s + a * 0.02 * s), W(b0 - fd * 0.05 * s), W(b0 + fd * 0.05 * s), W(b0 + fd * 0.1 * s + a * 0.02 * s)], [0.012 * s, 0.015 * s, 0.015 * s, 0.012 * s], subd=2)
    pts, wid = [], []
    for i in range(16):
        t = i / 15; pts.append(W(b0 + a * L * t - fd * 0.1 * L * t * t)); wid.append(w * (0.8 + 0.5 * t) * (1 - t ** 5) + 0.004)
    TP.blade('metal', pts, wid, W(fd), thick=0.012 * s, subd=1)

def hat_revolve(B, role, prof, lift=0.0, tilt=0.0, deform=None):
    u = B.rh
    return TP.revolve(role, [(r * u, z * u) for r, z in prof], c=(0, B.hy, B.hz + lift * u),
                      deform=(lambda ang, r, z: deform(ang, r / u, z / u, u)) if deform else (lambda ang, r, z: (0, -tilt * r * math.cos(ang))), thick=0, subd=2)

def bicorne(B, role='hat', w=2.0):
    hz, hr, s = B.hz, B.rh, B.h / 1.7; bm = TP.bmesh.new(); grid = []
    for j in range(7):
        v = j / 6; line = []
        for i in range(21):
            u = (i / 20) * 2 - 1; x = u * hr * w; zt = hr * (1.3 - 0.9 * u * u)
            line.append(bm.verts.new((x, B.hy + 0.01 * s * math.sin(v * math.pi), hz + hr * 0.5 + zt * v)))
        grid.append(line)
    for j in range(6):
        for i in range(20): bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    TP.mesh_from(bm, role, thick=0.06 * hr, subd=2)
    TP.revolve(role, [(0, hr * 1.15), (hr * 0.7, hr * 1.08), (hr * 0.95, hr * 0.8), (hr * 1.0, hr * 0.4), (hr * 1.0, hr * 0.25)], c=(0, B.hy, hz + 0.04 * hr), subd=2)

def crown(B, role='gold', r=0.8, hgt=0.6, points=7, lift=0.75):
    u = B.rh
    def spikes(ang, rr, z, u_):
        t = max(0.0, (z - 0.15)) / max(hgt - 0.15, 1e-3); k = (0.5 + 0.5 * math.cos(points * ang)) ** 3
        return (0.0, -(1 - k) * t * hgt * 0.85)
    TP.revolve(role, [(r * u, 0), (r * 1.06 * u, 0.06 * u), (r * 1.02 * u, 0.15 * u), (r * 1.12 * u, hgt * u)], c=(0, B.hy, B.hz + lift * u),
               deform=lambda ang, rr, z: spikes(ang, rr / u, z / u, u), thick=0.06 * u, subd=2, seg=points * 12)
    for i in range(points):
        ang = math.tau * i / points; p = v3((math.sin(ang) * r * 1.13 * u, B.hy - math.cos(ang) * r * 1.13 * u, B.hz + (lift + hgt) * u + 0.04 * u))
        TP.revolve(role, [(0, 0.08 * u), (0.08 * u, 0), (0, -0.08 * u)], c=W(p), seg=16, subd=1)

def crown_field(B, f, r=0.8, hgt=0.6, points=6, lift=0.5):
    """A crown as one smooth mass: a band round the head and rounded points with a ball on each."""
    u = B.rh; c = v3((0, B.hy, B.hz + lift * u))
    band = Field(f.g, 'tmp'); band.add(cone(c, c + v3((0, 0, 0.3 * u)), r * u, r * 1.08 * u)); band.a = np.maximum(band.a, -band.a - 0.1 * u).astype(np.float32)
    band.clip(Prim(lambda x, y, z: np.maximum(c[2] - 0.02 * u - z, z - c[2] - 0.32 * u), v3((-9, -9, -9)), v3((9, 9, 9))))
    f.merge(band, 0.0)
    for i in range(points):
        ang = math.tau * (i + 0.5) / points; d = v3((math.sin(ang), -math.cos(ang), 0))
        b = c + d * r * 1.02 * u + v3((0, 0, 0.2 * u)); tip = c + d * r * 1.12 * u + v3((0, 0, hgt * u))
        f.add(cone(b, tip, 0.16 * u, 0.05 * u), 0.05 * u); f.add(sphere(tip, 0.08 * u), 0.03 * u)

def peaked_cap(B, role='hat', badge='gold', crown_r=1.02, top=0.65, peak=0.9, lift=0.45):
    u = B.rh
    TP.revolve(role, [(0, top * u), (crown_r * 1.12 * u, top * u * 0.92), (crown_r * 1.1 * u, top * u * 0.6), (crown_r * 0.96 * u, 0.0), (0, 0.0)], c=(0, B.hy, B.hz + lift * u), seg=48)
    bm = TP.bmesh.new(); rows = []
    for j in range(5):
        v = j / 4; row = []
        for i in range(13):
            ang = math.pi * (i / 12 - 0.5) * 0.9; r = crown_r * 0.9 + v * peak * 0.55 * math.cos(ang * 0.8)
            row.append(bm.verts.new((math.sin(ang) * r * u, B.hy - math.cos(ang) * r * u, B.hz + lift * u + 0.04 * u - v * v * 0.18 * u)))
        rows.append(row)
    for j in range(4):
        for i in range(12): bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    TP.mesh_from(bm, 'dark', thick=0.05 * u, subd=2)
    if badge: TP.revolve(badge, [(0, 0.03 * u), (0.16 * u, 0.02 * u), (0.18 * u, 0), (0, -0.01 * u)], c=(0, B.hy - crown_r * 1.08 * u, B.hz + (lift + top * 0.55) * u), axis=(0, -1, 0.2), seg=24)

def souwester(B, role='hat', lift=0.3):
    def d(ang, r, z, u):
        t = max(0.0, r - 1.0); back = 0.5 - 0.5 * math.cos(ang)
        return (t * (0.4 * back - 0.25 * (1 - back)) * u, t * (0.15 * (1 - back) - 0.55 * back) * u)
    hat_revolve(B, role, [(0, 0.95), (0.6, 0.9), (0.95, 0.55), (1.02, 0.1), (1.6, -0.05), (1.75, -0.1)], lift=lift, deform=d)

# ---- the bosses ----------------------------------------------------------------------------------------------------
def q_(h): return lambda x, y, z: (x * h, y * h, z * h)

def kings_blade():
    h = 1.85; q = q_(h)
    B = Body(dict(h=h, head=0.085, legs=0.47, shz=0.81, sw=0.12, chest=0.105, waist=0.08, hips=0.085, depth=0.72, hand=1.45, limb=1.0,
                  arms={'r': dict(el=q(-0.16, -0.04, 0.6), fist=q(-0.27, 0.01, 0.55), a=(-0.3, -0.6, 0.75)),
                        'l': dict(el=q(0.16, -0.03, 0.6), fist=q(0.12, -0.17, 0.65), a=(0, 0, 1))}, stance=0.06,
                  feet={'r': q(-0.07, 0.04, 0.05), 'l': q(0.06, -0.07, 0.05)}))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    gr = B.fist(sk, 'r'); gl = B.fist(sk, 'l')
    B.head(dict(grin=0.15, brow=0.12, eye=0.85, squint=0.6, nose=0.85, jaw=0.95, chin=1.0, gaze=(-0.05, 0.0)))
    tufts(B, B.field('hair'), [(0, 0.3, 0.6), (-40, 0.4, 0.6), (40, 0.4, 0.6), (-90, 0.1, 0.8), (90, 0.1, 0.8)], L=0.6, r=0.3)
    trousers(B, pad=0.01, to=0.6)
    for k in 'rl': B.boot(B.field('boots'), k, top=0.8, size=1.05)
    coat(B, hem=0.2, pad=0.016, th=0.009, flare=1.25, open_w=0.04, open_top=0.5, sleeve_pad=0.01, cuff=0.014, collar=False)
    sash(B, z=B.hip + 0.04 * h, w=0.04, pad=0.03, tail=0)
    for sx in (-1, 1):   # epaulettes: the rank you read from across the yard
        B.field('trim').add(ellipsoid(v3((sx * 0.13 * h, 0, B.sh_z + 0.005 * h)), (0.06 * h, 0.05 * h, 0.025 * h)), 0.0)
    B.meshes(SB, ROLES); bicorne(B, 'hat', 2.2)
    sword(gr, B.hs['r'], L=0.82, w=0.055); round_shield(gl, B.hs['l'], R=0.3)
    return B, ['r', 'l']

def bertil():
    h = 5.0; q = q_(h)
    B = Body(dict(h=h, head=0.12, legs=0.3, shz=0.68, sw=0.17, chest=0.15, waist=0.16, hips=0.15, depth=0.85, belly=0.6, hand=1.5, limb=1.25, fore=1.25, leg_r=1.3,
                  arms={'r': dict(el=q(-0.26, 0.06, 0.48), fist=q(-0.25, -0.08, 0.6), a=(0.15, 0.45, 0.88)),
                        'l': dict(el=q(0.26, 0.02, 0.46), fist=q(0.3, -0.16, 0.5), a=(1, 0, 0))}, stance=0.07), extra=(0, 0, 0, 0, 0, 0))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    gr = B.fist(sk, 'r'); gl = B.mitten(sk, 'l')
    B.head(dict(open=0.5, brow=-0.2, browh=1.1, eye=0.7, nose=0.8, jaw=1.1, ears=1.3, gaze=(-0.04, 0.0)))
    trousers(B, pad=0.012, to=0.7, baggy=0.01)
    for k in 'rl': B.boot(B.field('boots'), k, top=0.6, size=1.3)
    coat(B, hem=0.26, pad=0.016, th=0.008, flare=1.15, open_w=0.0, open_top=0.0, sleeve_pad=0.012, cuff=0.01, collar=False)
    belt(B, z=B.hip + 0.05 * h, w=0.035, pad=0.03, bw=0.04)
    s = B.h / 1.7
    for i, z in enumerate((0.4, 0.5, 0.6)):   # buttons down the tunic
        B.field('buckle').add(sphere(v3((0, -(0.16 * 0.85 + 0.02) * h - 0.005 * h - 0.05 * h * (0.6 if z < 0.5 else 0), z * h)), 0.018 * h))
    B.meshes(SB, ROLES)
    peaked_cap(B, 'hat', 'gold', crown_r=1.0, top=0.55, peak=0.8, lift=0.4)
    giant_key(gr, B.hs['r'], L=0.42 * h); cage(gl, B.hs['l'], R=0.11 * h, H=0.15 * h)
    return B, ['r', 'l']

def ostrey():
    h = 3.2; q = q_(h)
    B = Body(dict(h=h, head=0.088, neck=0.04, hy=0.05, legs=0.36, shz=0.72, sw=0.16, chest=0.15, waist=0.14, hips=0.14, depth=0.8, belly=0.5, hand=1.7, limb=1.05, fore=1.2,
                  arms={'r': dict(el=q(-0.23, 0.03, 0.5), fist=q(-0.26, -0.07, 0.38), a=(0.05, -0.12, 1)),
                        'l': dict(el=q(0.23, -0.0, 0.53), fist=q(0.21, -0.2, 0.62), a=(1, 0, 0))}, stance=0.06), extra=(0, 0, 0, 0, 0, 0))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    gr = B.fist(sk, 'r'); gl = B.fist(sk, 'l')
    B.head(dict(grin=-0.6, brow=0.45, browh=0.9, eye=0.7, squint=0.7, nose=1.5, jaw=1.0, gaze=(-0.06, 0.0)))
    u = B.rh; hy = B.hy; wk = B.field('whiskers')
    for sx in (-1, 1):   # a walrus moustache and bushy grey brows: the grump you read from the quay
        wk.add(chain([v3((0, hy - 1.0 * u, B.hz - 0.3 * u)), v3((sx * 0.5 * u, hy - 0.95 * u, B.hz - 0.5 * u)), v3((sx * 0.85 * u, hy - 0.7 * u, B.hz - 0.95 * u))], [0.2 * u, 0.2 * u, 0.06 * u], 0.1 * u), 0.08 * u)
        wk.add(ellipsoid(v3((sx * 0.38 * u, hy - 0.9 * u, B.hz + 0.42 * u)), (0.3 * u, 0.14 * u, 0.12 * u)), 0.0)
        wk.add(ellipsoid(v3((sx * 0.85 * u, hy - 0.1 * u, B.hz - 0.1 * u)), (0.2 * u, 0.35 * u, 0.35 * u)), 0.0)
    trousers(B, pad=0.012, to=0.7)
    for k in 'rl': B.boot(B.field('boots'), k, top=0.6, size=1.25)
    coat(B, hem=0.1, pad=0.016, th=0.009, flare=1.3, open_w=0.03, open_top=0.42, sleeve_pad=0.008, cuff=0.016, collar=False)
    crowbar(gr, B.hs['r'], L=0.3 * h); lantern(B, gl, B.hs['l'], 1.1)
    B.meshes(SB, ROLES)
    peaked_cap(B, 'hat', 'gold', crown_r=1.02, top=0.5, peak=0.85, lift=0.4)
    return B, ['r', 'l']

def agathe():
    h = 3.4; q = q_(h)
    p0, p1 = v3(q(-0.34, -0.12, 0.12)), v3(q(0.3, -0.42, 0.98)); d = nrm(p1 - p0)
    def on(z): t = (z * h - p0[2]) / d[2]; return tuple(p0 + d * t)
    B = Body(dict(h=h, head=0.092, neck=0.065, legs=0.36, shz=0.7, sw=0.17, chest=0.16, waist=0.15, hips=0.16, depth=0.8, belly=0.3, hand=1.4, limb=1.25, fore=1.4,
                  arms={'r': dict(el=q(-0.26, -0.02, 0.46), fist=on(0.4), a=tuple(d)),
                        'l': dict(el=q(0.25, -0.06, 0.52), fist=on(0.6), a=tuple(d))}, stance=0.065), extra=(0, 0, 0, 0, 0, 0))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    B.fist(sk, 'r'); B.fist(sk, 'l')
    B.head(dict(grin=0.35, brow=0.25, eye=0.8, squint=0.5, nose=1.3, jaw=1.05, chin=0.8, gaze=(0.05, 0.0)))
    hair = B.field('hair'); u = B.rh
    for sx in (-1, 1): hair.add(ellipsoid(v3((sx * 0.75 * u, B.hy + 0.1 * u, B.hz - 0.1 * u)), (0.3 * u, 0.5 * u, 0.55 * u)), 0.1 * u)   # grey hair under the hat
    trousers(B, pad=0.012, to=0.7)
    for k in 'rl': B.boot(B.field('boots'), k, top=0.8, size=1.25, cuff=0.01 * h)
    coat(B, hem=0.2, pad=0.02, th=0.01, flare=1.35, open_w=0.0, open_top=0.0, sleeve_pad=0.01, cuff=0.02, collar=False)
    for z in (0.62, 0.52, 0.42):
        B.field('buckle').add(rbox(v3((0.03 * h, -(0.16 * 0.8 + 0.035) * h - 0.008 * h, z * h)), (0.03 * h, 0.01 * h, 0.008 * h), rad=0.006 * h))
    B.meshes(SB, ROLES); souwester(B, 'hat', lift=0.5)
    gaff(p0, p1, B.hs['r'], hook_r=0.2)
    return B, ['r', 'l']

def aldric():
    h = 3.4; q = q_(h)
    B = Body(dict(h=h, head=0.085, legs=0.4, shz=0.74, sw=0.16, chest=0.15, waist=0.13, hips=0.13, depth=0.78, belly=0.3, hand=1.65, limb=1.05, fore=1.1,
                  arms={'r': dict(el=q(-0.21, -0.04, 0.52), fist=q(-0.33, 0.015, 0.48), a=(-0.25, -0.5, 0.8)),
                        'l': dict(el=q(0.23, 0.02, 0.48), fist=q(0.26, -0.08, 0.4), a=(0, -0.3, -1))}, stance=0.07), extra=(0, 0, 0, 0, 0, 0))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    g1 = B.fist(sk, 'r'); B.mitten(sk, 'l')
    B.head(dict(grin=-0.2, brow=-0.25, browh=1.05, eye=1.0, nose=1.2, jaw=0.9, gaze=(0.0, 0.05)))
    u = B.rh; hy = B.hy; bd = B.field('beard')
    bd.add(chain([v3((0, hy - 0.6 * u, B.hz - 0.7 * u)), v3((0, hy - 0.95 * u, B.hz - 1.5 * u)), v3((0, hy - 1.0 * u, B.hz - 2.4 * u))], [0.7 * u, 0.5 * u, 0.1 * u], 0.1 * u), 0.2 * u)
    for sx in (-1, 1):
        bd.add(chain([v3((sx * 0.1 * u, hy - 0.98 * u, B.hz - 0.32 * u)), v3((sx * 0.6 * u, hy - 0.85 * u, B.hz - 0.5 * u)), v3((sx * 0.75 * u, hy - 0.8 * u, B.hz - 0.95 * u))], [0.14 * u, 0.13 * u, 0.06 * u], 0.04 * u), 0.03 * u)
        bd.add(ellipsoid(v3((sx * 0.72 * u, hy - 0.2 * u, B.hz - 0.2 * u)), (0.3 * u, 0.45 * u, 0.55 * u)), 0.2 * u)
    trousers(B, pad=0.012, to=0.7)
    for k in 'rl': B.boot(B.field('boots'), k, top=0.75, size=1.2, cuff=0.01 * h)
    coat(B, hem=0.05, pad=0.02, th=0.01, flare=1.5, open_w=0.05, open_top=0.36, sleeve_pad=0.008, cuff=0.008, collar=False, wide=1.1)
    crown_field(B, B.field('gold'), r=0.82, hgt=0.6, points=6, lift=0.45)
    sash(B, z=B.hip + 0.06 * h, w=0.05, pad=0.04, tail=1)
    great_cutlass(g1, B.hs['r'], L=0.42 * h, w=0.2)
    B.meshes(SB, ROLES)
    return B, ['r', 'l']

def torus(role, c, axis, R, r, seg=24):
    TP.revolve(role, [(R + r * math.cos(t), r * math.sin(t)) for t in np.linspace(-math.pi, math.pi, 13)], c=W(c), axis=W(axis), seg=seg, subd=1)

def chain_links(role, pts, s, link=0.05):
    """A chain along points: links alternating flat and edge-on."""
    P = [v3(p) for p in pts]; out = []; n = 0
    for p, q in zip(P, P[1:]):
        L = float(np.linalg.norm(q - p)); d = (q - p) / L; k = max(1, int(L / (link * 1.6 * s)))
        for i in range(k):
            c = p + d * (i + 0.5) * L / k; side = nrm(np.cross(d, v3((0, 0, 1)) if abs(d[2]) < 0.9 else v3((1, 0, 0))))
            ax = side if n % 2 else nrm(np.cross(d, side)); n += 1
            TP.revolve(role, [((link * 0.55 + 0.012 * math.cos(t)) * s, 0.012 * s * math.sin(t)) for t in np.linspace(-math.pi, math.pi, 9)], c=W(c), axis=W(ax), seg=16, subd=1,
                       deform=None)
    return P[-1]

def scimitar(g, s, L, w):
    c, a, fd, palm = g
    grip_tube(g, s, 'trim', 0.07, 0.07, 0.015)
    TP.revolve('trim', [(0, 0.02 * s), (0.02 * s, 0.01 * s), (0.03 * s, -0.02 * s), (0, -0.03 * s)], c=W(c - a * 0.08 * s), axis=W(a), seg=20, subd=1)
    b0 = c + a * 0.075 * s
    TP.tube('trim', [W(b0 - fd * 0.09 * s - a * 0.02 * s), W(b0), W(b0 + fd * 0.09 * s - a * 0.02 * s)], [0.012 * s, 0.016 * s, 0.012 * s], subd=2)
    pts, wid = [], []
    for i in range(16):
        t = i / 15; pts.append(W(b0 + a * L * t - fd * 0.22 * L * t * t)); wid.append(w * (0.7 + 0.9 * t * t) * (1 - t ** 4) + 0.003)
    TP.blade('gilt', pts, wid, W(fd), thick=0.008 * s, subd=1)

def rocket_sceptre(B, g, s, L):
    c, a, fd, palm = g; top = c + a * L
    pole('gold', c - a * 0.12 * s, top, 0.022 * s)
    TP.revolve('gold', [(0, 0.03 * s), (0.04 * s, 0), (0, -0.03 * s)], c=W(c - a * 0.14 * s), axis=W(a), seg=20, subd=1)
    TP.revolve('rocket', [(0, 0), (0.07 * s, 0.02 * s), (0.075 * s, 0.25 * s), (0, 0.25 * s)], c=W(top), axis=W(a), seg=24)
    TP.revolve('rocket2', [(0, 0.25 * s), (0.08 * s, 0.25 * s), (0, 0.42 * s)], c=W(top), axis=W(a), seg=24)
    for i in range(3):   # the fins
        ang = math.tau * i / 3; d = nrm(np.cross(a, fd)) * math.cos(ang) + fd * math.sin(ang)
        TP.blade('rocket2', [W(top + a * 0.02 * s + d * 0.06 * s), W(top + a * 0.08 * s + d * 0.07 * s), W(top + a * 0.14 * s + d * 0.065 * s)], [0.06 * s, 0.05 * s, 0.01 * s], W(d), thick=0.008 * s)
    TP.fire(B.F, top + a * 0.44 * s, 0.25 * s, seed=12, n=2)

def prism(role, c, r, hgt, tw=0.0):
    TP.revolve(role, [(0, hgt), (r, 0), (0, -hgt)], c=W(c), axis=(math.sin(tw), 0, math.cos(tw)), seg=6, subd=0)

def axe(g, s, L):
    c, a, fd, palm = g; top = c + a * L
    pole('wood', c - a * 0.12 * s, top + a * 0.05 * s, 0.022 * s)
    hd = top - a * 0.06 * s
    pts = [W(hd + fd * 0.04 * s * t) for t in range(5)]
    o = -nrm(palm)
    TP.blade('metal', [W(hd - a * 0.13 * s + o * 0.02 * s), W(hd + o * 0.06 * s), W(hd + o * 0.12 * s), W(hd + o * 0.17 * s)],
             [0.05 * s, 0.1 * s, 0.16 * s, 0.18 * s], W(a), thick=0.02 * s, subd=2)
    TP.revolve('metal', [(0.03 * s, 0.07 * s), (0.034 * s, 0), (0.03 * s, -0.07 * s)], c=W(hd), axis=W(a), seg=16, subd=1)

def hollis():
    h = 3.5; q = q_(h)
    B = Body(dict(h=h, head=0.08, neck=0.04, legs=0.44, shz=0.76, sw=0.14, chest=0.12, waist=0.09, hips=0.1, depth=0.75, hand=1.55, limb=0.95, fore=1.0,
                  arms={'r': dict(el=q(-0.17, -0.03, 0.58), fist=q(-0.29, 0.02, 0.55), a=(-0.3, -0.5, 0.8)),
                        'l': dict(el=q(0.17, -0.03, 0.56), fist=q(0.1, -0.16, 0.6), a=(1, 0, 0))}, stance=0.05))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    gr = B.fist(sk, 'r'); B.mitten(sk, 'l')
    B.head(dict(grin=0.7, brow=-0.3, browh=1.1, eye=0.8, squint=0.65, nose=1.2, jaw=0.85, chin=1.3, gaze=(-0.08, 0.0)))
    u = B.rh; hy = B.hy; mo = B.field('beard')
    for sx in (-1, 1):
        mo.add(chain([v3((sx * 0.08 * u, hy - 0.98 * u, B.hz - 0.3 * u)), v3((sx * 0.5 * u, hy - 0.9 * u, B.hz - 0.36 * u)), v3((sx * 0.78 * u, hy - 0.75 * u, B.hz - 0.1 * u)), v3((sx * 0.7 * u, hy - 0.7 * u, B.hz + 0.06 * u))],
                     [0.07 * u, 0.06 * u, 0.04 * u, 0.02 * u], 0.02 * u), 0.02 * u)
    mo.add(chain([v3((0, hy - 0.8 * u, B.hz - 0.95 * u)), v3((0, hy - 0.85 * u, B.hz - 1.5 * u))], [0.14 * u, 0.04 * u]), 0.05 * u)
    tb = B.field('turban')
    for i in range(5):
        z = B.hz + (0.45 + 0.17 * i) * u; r = (1.08 - 0.1 * i * i * 0.18) * u
        tb.add(ellipsoid(v3((0, hy + 0.05 * u, z)), (r, r * 1.02, 0.24 * u), frame((0.1 * (i % 2 - 0.5), 0, 1))), 0.12 * u)
    tb.add(ellipsoid(v3((0, hy, B.hz + 1.35 * u)), (0.55 * u, 0.55 * u, 0.4 * u)), 0.2 * u)
    B.field('gold').add(ellipsoid(v3((0, hy - 1.05 * u, B.hz + 0.85 * u)), (0.17 * u, 0.1 * u, 0.22 * u)), 0.0)
    B.field('plume').add(chain([v3((0, hy - 0.9 * u, B.hz + 1.0 * u)), v3((0.15 * u, hy - 0.8 * u, B.hz + 1.8 * u)), v3((0.5 * u, hy - 0.5 * u, B.hz + 2.4 * u))], [0.12 * u, 0.16 * u, 0.04 * u], 0.05 * u))
    trousers(B, pad=0.01, to=0.8, baggy=0.01)
    for k in 'rl': B.foot(B.field('boots'), k, size=1.15, pad=0.01 * h)
    coat(B, hem=0.03, pad=0.014, th=0.008, flare=1.7, open_w=0.03, open_top=0.42, sleeve_pad=0.008, cuff=0.006, collar=False)
    sash(B, z=B.hip + 0.06 * h, w=0.05, pad=0.03, tail=-1)
    scimitar(gr, B.hs['r'], L=0.3 * h, w=0.1)
    B.meshes(SB, ROLES)
    return B, ['r']

def oswin():
    h = 3.6; q = q_(h)
    B = Body(dict(h=h, head=0.09, neck=0.035, legs=0.3, shz=0.7, sw=0.17, chest=0.16, waist=0.18, hips=0.16, depth=0.85, belly=1.0, hand=1.4, limb=1.15, fore=1.2, leg_r=1.2,
                  arms={'r': dict(el=q(-0.27, 0.0, 0.52), fist=q(-0.3, -0.12, 0.62), a=(-0.1, -0.1, 1)),
                        'l': dict(el=q(0.27, 0.04, 0.6), fist=q(0.33, -0.02, 0.76), a=(0, -0.2, 1))}, stance=0.07))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    gr = B.fist(sk, 'r'); B.mitten(sk, 'l', spread=0.02)
    B.head(dict(open=1.0, brow=-0.35, browh=1.15, eye=0.85, nose=1.4, jaw=1.1, chin=0.6, gaze=(-0.05, 0.08)))
    u = B.rh; hy = B.hy; mo = B.field('beard')
    for sx in (-1, 1):   # a huge curled moustache
        mo.add(chain([v3((sx * 0.1 * u, hy - 1.0 * u, B.hz - 0.3 * u)), v3((sx * 0.6 * u, hy - 0.92 * u, B.hz - 0.32 * u)), v3((sx * 1.05 * u, hy - 0.7 * u, B.hz - 0.0 * u)), v3((sx * 0.95 * u, hy - 0.6 * u, B.hz + 0.22 * u))],
                     [0.16 * u, 0.14 * u, 0.08 * u, 0.03 * u], 0.03 * u), 0.03 * u)
    crown_field(B, B.field('gold'), r=0.8, hgt=0.75, points=5, lift=0.5)
    trousers(B, pad=0.014, to=0.75, baggy=0.012)
    for k in 'rl': B.boot(B.field('boots'), k, top=0.4, size=1.3)
    coat(B, hem=0.03, pad=0.02, th=0.01, flare=1.7, open_w=0.07, open_top=0.36, sleeve_pad=0.01, cuff=0.012, collar=False, wide=1.15)
    shirt(B, pad=0.012, sleeves=0, neck=0.0)
    for k in 'rl': B.field('trim').add(sphere(B.sh[k] + v3((0, 0, 0.03 * h)), 0.05 * h), 0.0)   # ermine shoulder rolls
    rocket_sceptre(B, gr, B.hs['r'], L=0.28 * h)
    B.meshes(SB, ROLES)
    return B, ['r']

def ringer():
    h = 3.0; q = q_(h)
    B = Body(dict(h=h, head=0.085, neck=0.04, legs=0.44, shz=0.76, sw=0.16, chest=0.13, waist=0.095, hips=0.11, depth=0.7, hand=1.6, limb=1.35, fore=1.55, leg_r=1.2,
                  arms={'r': dict(el=q(-0.22, -0.02, 0.6), fist=q(-0.14, -0.18, 0.74), a=(0.3, 0, 1)),
                        'l': dict(el=q(0.22, 0.0, 0.62), fist=q(0.16, -0.22, 0.7), a=(-0.3, 0, 1))}, stance=0.08,
                  feet={'r': q(-0.11, 0.06, 0.05), 'l': q(0.1, -0.08, 0.05)}))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    gr = B.fist(sk, 'r'); gl = B.fist(sk, 'l')
    B.head(dict(grin=0.8, brow=0.3, eye=0.95, squint=0.3, nose=0.9, jaw=0.95, gaze=(-0.06, 0.0)))
    u = B.rh; hr = B.field('hair')
    hr.add(ellipsoid(v3((0, B.hy + 0.15 * u, B.hz + 0.25 * u)), (0.95 * u, 0.95 * u, 0.85 * u)), 0.0)
    hr.sub(ellipsoid(v3((0, B.hy - 0.9 * u, B.hz - 0.2 * u)), (0.85 * u, 0.6 * u, 0.62 * u)), 0.15 * u)
    hr.add(sphere(v3((0, B.hy + 0.25 * u, B.hz + 1.15 * u)), 0.5 * u), 0.15 * u)              # the topknot
    shirt(B, pad=0.008, sleeves=0, neck=0.04); trousers(B, pad=0.014, to=0.35, baggy=0.012)
    for k in 'rl':
        B.boot(B.field('boots'), k, top=0.55, size=1.15)
        c, a, fd, palm = B.grip[k]; s = B.hs[k]
        B.field('wraps').add(cone(c - fd * 0.1 * s, c - fd * 0.005 * s, 0.04 * s, 0.05 * s), 0.0)   # wraps on the wrist and the back of the hand; the knuckles bare
    sash(B, z=B.hip + 0.06 * h, w=0.05, pad=0.03, tail=1)
    el, fs = B.arms['r']['el'], B.arms['r']['fist']; d = nrm(fs - el); wr = fs - d * 0.08 * B.hs['r']
    torus('iron', wr, d, 0.05 * B.hs['r'] * 1.4, 0.022 * B.hs['r'])       # the shackle
    chain_links('iron', [wr + v3((0, 0.02 * h, -0.03 * h)), wr + v3((-0.05 * h, 0.05 * h, -0.25 * h)), v3((-0.3 * h, 0.12 * h, 0.01 * h)), v3((-0.12 * h, 0.3 * h, 0.01 * h))], B.hs['r'], 0.05)
    B.meshes(SB, ROLES)
    return B, ['r', 'l']

def gemini():
    h = 3.2; q = q_(h)
    B = Body(dict(h=h, head=0.08, neck=0.04, legs=0.46, shz=0.78, sw=0.125, chest=0.105, waist=0.075, hips=0.1, depth=0.72, hand=1.3, limb=0.95,
                  arms={'r': dict(el=q(-0.17, 0.03, 0.58), fist=q(-0.2, -0.04, 0.45), a=(0, -1, 0)),
                        'l': dict(el=q(0.19, 0.0, 0.56), fist=q(0.21, -0.17, 0.6), a=(1, 0, 0))}, stance=0.045))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    B.mitten(sk, 'r'); gl = B.mitten(sk, 'l')
    B.head(dict(grin=0.5, brow=-0.15, eye=0.95, squint=0.35, nose=0.75, jaw=0.85, chin=0.8, gaze=(-0.1, 0.0)))
    u = B.rh; hy = B.hy; hr = B.field('hair')
    hr.add(ellipsoid(v3((0, hy + 0.15 * u, B.hz + 0.2 * u)), (0.98 * u, 0.98 * u, 0.92 * u)), 0.0)
    hr.sub(ellipsoid(v3((0, hy - 0.95 * u, B.hz - 0.2 * u)), (0.8 * u, 0.6 * u, 0.62 * u)), 0.15 * u)
    hr.add(chain([v3((0, hy + 0.5 * u, B.hz)), v3((0, hy + 0.9 * u, B.hz - 1.8 * u)), v3((0, hy + 1.0 * u, B.hz - 3.6 * u))], [0.8 * u, 0.65 * u, 0.2 * u], 0.2 * u), 0.2 * u)
    for i in range(9):   # a crown of light: rays fanning behind her head, read from across the gallery
        ang = math.pi * (0.1 + 0.8 * i / 8); d = v3((math.cos(ang), 0, math.sin(ang)))
        B.field('halo').add(cone(v3((0, hy + 0.6 * u, B.hz + 0.2 * u)) + d * 1.0 * u, v3((0, hy + 0.6 * u, B.hz + 0.2 * u)) + d * (2.0 + 0.5 * (i % 2)) * u, 0.12 * u, 0.02 * u), 0.04 * u)
    for k in 'rl': B.foot(B.field('boots'), k, size=1.1, pad=0.01 * h)
    coat(B, hem=0.015, pad=0.014, th=0.008, flare=1.9, open_w=0.035, open_top=0.5, sleeve_pad=0.01, cuff=0.014, collar=False)
    trousers(B, pad=0.008, to=0.9)
    c, a, fd, palm = gl; top = c + palm * 0.05 * B.hs['l'] + v3((0, 0, 0.11 * h))   # her prism, glowing, a hand's breadth over the open palm
    B.meshes(SB, ROLES)
    prism('fire_prism', top, 0.05 * h, 0.09 * h)
    return B, ['l']

def bell_warden():
    h = 3.8; q = q_(h)
    B = Body(dict(h=h, head=0.08, neck=0.04, legs=0.38, shz=0.72, sw=0.17, chest=0.15, waist=0.14, hips=0.15, depth=0.8, belly=0.5, hand=1.4, limb=1.2, fore=1.25,
                  arms={'r': dict(el=q(-0.25, 0.02, 0.48), fist=q(-0.27, -0.1, 0.4), a=(0, -0.2, 1)),
                        'l': dict(el=q(0.21, -0.1, 0.6), fist=q(0.07, -0.2, 0.75), a=(0, -0.3, 1))}, stance=0.07))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    gr = B.fist(sk, 'r'); B.mitten(sk, 'l')
    B.head(dict(grin=-0.3, brow=0.35, browh=1.0, eye=0.75, squint=0.8, nose=1.2, jaw=1.05, ears=1.3, gaze=(0.0, 0.0)))
    for k in 'rl': B.foot(B.field('boots'), k, size=1.15, pad=0.008 * h)
    coat(B, hem=0.02, pad=0.018, th=0.009, flare=1.6, open_w=0.0, open_top=0.0, sleeve_pad=0.014, cuff=0.016, collar=False, wide=1.05)
    rope = B.field('rope'); rows = B.torso_rows(0.03 * h); z = B.hip + 0.05 * h
    rope.add(ellipse_loft_band(rows, z, 0.018 * h))
    rope.add(chain([v3((0.08 * h, -0.14 * h, z)), v3((0.1 * h, -0.17 * h, z - 0.15 * h))], [0.012 * h, 0.012 * h]), 0.01 * h)
    c, a, fd, palm = gr; s = B.hs['r']; top = c + a * 0.35 * h
    pole('wood', c - a * 0.12 * s, top, 0.03 * s)                          # the bell striker: a beam on a handle
    TP.revolve('wood', [(0, 0.12 * s), (0.08 * s, 0.11 * s), (0.1 * s, 0), (0.08 * s, -0.11 * s), (0, -0.12 * s)], c=W(top), axis=(1, 0, 0), seg=24)
    bc = v3((0, 0.12 * h, B.sh_z + 0.25 * h))                               # the great bell on a yoke behind him, framing his head
    for sx in (-1, 1): pole('wood', v3((sx * 0.16 * h, 0.08 * h, B.sh_z - 0.02 * h)), v3((sx * 0.2 * h, 0.12 * h, B.sh_z + 0.33 * h)), 0.025 * h)
    pole('wood', v3((-0.24 * h, 0.12 * h, B.sh_z + 0.32 * h)), v3((0.24 * h, 0.12 * h, B.sh_z + 0.32 * h)), 0.03 * h)
    pole('wood', v3((-0.17 * h, 0.08 * h, B.sh_z - 0.0 * h)), v3((0.17 * h, 0.08 * h, B.sh_z - 0.0 * h)), 0.028 * h)
    TP.revolve('bronze', [(0, 0.1 * h), (0.05 * h, 0.095 * h), (0.075 * h, 0.06 * h), (0.085 * h, -0.02 * h), (0.11 * h, -0.07 * h), (0.12 * h, -0.08 * h), (0.105 * h, -0.08 * h)],
               c=W(bc + v3((0, 0, 0.07 * h))), seg=48, thick=0.006 * h)
    B.meshes(SB, ROLES)
    return B, ['r']

def ellipse_loft_band(rows, z, w):
    lo = v3((-9, -9, z - w)); hi = v3((9, 9, z + w))
    from sdf_sculpt import ellipse_loft as EL
    base = EL(rows, (lo, hi))
    return Prim(lambda x, y, zz: np.maximum(base(x, y, zz), np.abs(zz - z) - w), lo, hi)

def diver(h, helmet, weapon):
    q = q_(h)
    B = Body(dict(h=h, head=0.1, neck=0.03, legs=0.36, shz=0.72, sw=0.16, chest=0.15, waist=0.14, hips=0.14, depth=0.8, belly=0.4, hand=1.5, limb=1.3, fore=1.35, leg_r=1.3,
                  arms={'r': dict(el=q(-0.24, 0.02, 0.5), fist=q(-0.26, -0.12, 0.58), a=(-0.1, -0.2, 1)),
                        'l': dict(el=q(0.24, 0.02, 0.5), fist=q(0.26, -0.08, 0.42), a=(0, -0.3, 1))}, stance=0.075))
    sk = B.F['skin']; B.torso(sk)
    for k in 'rl': B.arm(sk, k); B.leg(sk, k)
    gr = B.fist(sk, 'r') if weapon else B.mitten(sk, 'r'); B.fist(sk, 'l')
    if helmet:   # the suit is split: Hale wears it, Harrow only its lead boots over her own clothes
        suit = B.field('suit'); B.torso(suit, 0.02 * h)
        for k in 'rl': B.arm(suit, k, 0.022 * h, to=0.9); B.leg(suit, k, 0.022 * h, to=0.85)
    else:
        shirt(B, pad=0.014, sleeves=0.75); trousers(B, pad=0.014, to=0.6)
    for k in ('rl' if weapon else 'l'):
        gc = B.F.setdefault('gloves', Field(B.g, 'gloves')); c, a, fd, palm = B.grip[k]; s = B.hs[k]
        gc.add(rbox(c + fd * 0.006 * s - palm * 0.004 * s, (0.058 * s, 0.05 * s, 0.047 * s), np.stack([a, fd, palm], 1), rad=0.032 * s), 0.0)
        gc.add(cone(c - fd * 0.14 * s, c - fd * 0.03 * s, 0.06 * s, 0.045 * s), 0.02 * s)
    u = B.rh
    if helmet:   # the brass helmet: a big dome, a round window, bolts on its collar
        hm = B.field('brass'); hc = v3((0, B.hy, B.hz))
        hm.add(sphere(hc + v3((0, 0, 0.1 * u)), 1.35 * u)); hm.add(cone(hc - v3((0, 0, 0.9 * u)), hc - v3((0, 0, 1.5 * u)), 1.25 * u, 1.65 * u), 0.2 * u)
        hm.sub(cylinder_prim(hc + v3((0, -2.0 * u, 0.1 * u)), v3((0, 1, 0)), 0.62 * u, 0.75 * u), 0.03 * u)
        B.field('glass').add(sphere(hc + v3((0, -0.2 * u, 0.1 * u)), 1.25 * u))
        rim = hc + v3((0, -1.27 * u, 0.1 * u))
        for sx in (-1, 1): hm.add(sphere(hc + v3((sx * 1.2 * u, -0.5 * u, -1.2 * u)), 0.14 * u), 0.03 * u)
        B.F['skin'].sub(sphere(hc, 0.0001), 0.0)
        for k in 'rl': B.boot(B.field('boots'), k, top=0.4, size=1.25)
        B.head(dict(grin=0.4, brow=0.4, eye=0.9, nose=1.2, gaze=(-0.05, 0)))
    else:
        B.head(dict(open=0.6, brow=-0.3, eye=0.95, nose=1.0, gaze=(0.06, 0)))
        hr = B.field('hair')
        for sx in (-1, 1): hr.add(chain([v3((sx * 0.7 * u, B.hy + 0.2 * u, B.hz + 0.4 * u)), v3((sx * 1.3 * u, B.hy + 0.2 * u, B.hz - 0.2 * u)), v3((sx * 1.4 * u, B.hy + 0.3 * u, B.hz - 0.9 * u))], [0.35 * u, 0.3 * u, 0.12 * u], 0.1 * u), 0.1 * u)
        hr.add(ellipsoid(v3((0, B.hy + 0.15 * u, B.hz + 0.35 * u)), (0.95 * u, 0.95 * u, 0.8 * u)), 0.1 * u)
        hr.sub(ellipsoid(v3((0, B.hy - 0.95 * u, B.hz - 0.1 * u)), (0.8 * u, 0.6 * u, 0.6 * u)), 0.12 * u)
        lead = B.field('lead')   # the lead boots: huge, the half of the suit she got
        for k in 'rl':
            an, kn = B.ank[k], B.knee[k]
            lead.add(chain([an - v3((0, 0, 0.03 * h)), lerp(an, kn, 0.7)], [0.075 * h, 0.07 * h]), 0.0)
            lead.add(ellipsoid(an + v3((0, -0.06 * h, -0.02 * h)), (0.08 * h, 0.12 * h, 0.06 * h)), 0.04 * h)
            lead.add(cone(lerp(an, kn, 0.6), lerp(an, kn, 0.75), 0.075 * h, 0.08 * h), 0.004 * h)
        lead.clip(Prim(lambda x, y, z: -z, v3((-9, -9, -9)), v3((9, 9, 9))))
    belt(B, z=B.hip + 0.05 * h, w=0.03, pad=0.04, bw=0.04)
    if weapon: weapon(gr, B.hs['r'], 0.32 * h)
    B.meshes(SB, ROLES)
    return B

def cylinder_prim(p, d, r, L):
    from toon import cylinder
    return cylinder(p, d, r, L)

def hale_harrow():
    def shift(obs0, dx):
        for o in bpy.context.scene.collection.objects:
            if o.name not in obs0: o.location.x += dx
    names = set(o.name for o in bpy.context.scene.collection.objects)
    A = diver(3.3, True, axe); shift(names, -0.85)
    names = set(o.name for o in bpy.context.scene.collection.objects)
    Bh = diver(3.1, False, None); shift(names, 0.95)
    for k in A.grip: A.grip[k] = (A.grip[k][0] + v3((-0.85, 0, 0)),) + tuple(A.grip[k][1:])
    for k in Bh.grip: Bh.grip[k] = (Bh.grip[k][0] + v3((0.85, 0, 0)),) + tuple(Bh.grip[k][1:])
    A.grip = {'r': A.grip['r']}
    return A, ['r']

# ---- the two that aren't people -------------------------------------------------------------------------------------
class Free:
    """A figure without a human body: fields on a grid of the given box."""
    def __init__(self, lo, hi, vox):
        from sdf_sculpt import Grid
        self.g = Grid(lo, hi, vox); self.F = {}; self.grip = {}; self.h = hi[2]; self.hy = 0.0
    def field(self, n):
        if n not in self.F: self.F[n] = Field(self.g, n)
        return self.F[n]
    def meshes(self, SB, roles):
        for n, f in self.F.items():
            if n != 'tmp': SB.to_object(f, roles.get(n, n))

def antlered_hunger():
    s = 2.6   # shoulder height in m
    G = Free(v3((-2.4, -3.3, -0.01)), v3((2.4, 2.1, 5.6)), 0.024)
    body, legs, hoof, ant, moss, ey, dk, bone = (G.field(n) for n in ('fur', 'legs', 'hoof', 'antler', 'moss', 'eye', 'dark', 'skull'))
    body.add(ellipsoid((0, 0.1, s * 0.84), (0.62, 1.2, 0.55)), 0.0)                               # the barrel
    body.add(ellipsoid((0, -0.75, s * 0.95), (0.72, 0.68, 0.72)), 0.35)                           # the chest and withers, a hump
    body.add(ellipsoid((0, 0.95, s * 0.86), (0.6, 0.58, 0.58)), 0.3)                              # the haunch
    body.sub(ellipsoid((0, 0.2, s * 0.5), (0.9, 0.7, 0.24)), 0.3)                                 # the starved tuck
    for sx in (-1, 1):
        for i in range(4):   # ribs standing out of the flank: the starving you read from across the clearing
            y = -0.45 + i * 0.22; top = v3((sx * 0.5, y, s * 0.84 + 0.38)); mid = v3((sx * 0.66, y + 0.04, s * 0.84)); bot = v3((sx * 0.5, y + 0.1, s * 0.84 - 0.36))
            body.add(chain([top, mid, bot], [0.07, 0.09, 0.06], 0.04), 0.12)
    neck = [v3((0, -0.9, s * 1.08)), v3((0, -1.45, s * 1.18)), v3((0, -1.9, s * 1.16))]
    body.add(chain(neck, [0.58, 0.42, 0.32], 0.1), 0.25)
    hd = v3((0, -2.05, s * 1.15))
    bone.add(ellipsoid(hd, (0.36, 0.42, 0.34)), 0.0)                                              # a bare skull for a face
    bone.add(chain([hd, hd + v3((0, -0.6, -0.32))], [0.27, 0.15], 0.0), 0.14)
    for sx in (-1, 1):
        bone.sub(ellipsoid(hd + v3((sx * 0.22, -0.26, 0.06)), (0.15, 0.16, 0.15)), 0.06)            # deep eye sockets
        ey.add(ellipsoid(hd + v3((sx * 0.2, -0.2, 0.06)), (0.09, 0.1, 0.1)), 0.0)                    # small pale eyes deep inside
        bone.sub(ellipsoid(hd + v3((sx * 0.06, -0.78, -0.36)), (0.04, 0.06, 0.05)), 0.02)
        body.add(chain([hd + v3((sx * 0.2, 0.15, 0.2)), hd + v3((sx * 0.6, 0.25, 0.32))], [0.09, 0.04]), 0.05)   # ears
    dk.add(ellipsoid(hd + v3((0, -0.6, -0.48)), (0.16, 0.1, 0.03)), 0.0)                         # the mouth line
    for sx in (-1, 1):
        # legs with real joints: the front bends forward at the knee, the hind back at the hock
        for pts in (((sx * 0.42, -0.85, s * 0.84), (sx * 0.44, -0.92, s * 0.5), (sx * 0.44, -0.86, s * 0.28), (sx * 0.45, -0.95, 0.12)),
                    ((sx * 0.42, 0.95, s * 0.84), (sx * 0.44, 0.72, s * 0.52), (sx * 0.44, 1.12, s * 0.3), (sx * 0.45, 1.02, 0.12))):
            P = [v3(p) for p in pts]; legs.add(chain(P, [0.34, 0.2, 0.16, 0.13], 0.04), 0.14)
            for j in P[1:3]: legs.add(sphere(j, 0.19), 0.08)
            hoof.add(ellipsoid(P[3] + v3((0, -0.05, -0.05)), (0.15, 0.18, 0.1)), 0.03)
        base = hd + v3((sx * 0.2, 0.08, 0.3)); p1 = base + v3((sx * 0.6, 0.2, 0.55)); p2 = p1 + v3((sx * 0.6, 0.05, 0.6)); p3 = p2 + v3((sx * 0.25, -0.15, 0.6))
        ant.add(chain([base, p1, p2, p3], [0.13, 0.1, 0.075, 0.03], 0.03), 0.04)
        for a0, d in ((p1, v3((sx * 0.05, -0.35, 0.35))), (p2, v3((sx * 0.25, -0.3, 0.3))), (lerp(p2, p3, 0.5), v3((-sx * 0.15, -0.1, 0.45)))):
            ant.add(chain([a0, a0 + d * 0.75, a0 + d * 1.3 + v3((0, 0, 0.15))], [0.075, 0.05, 0.016], 0.02), 0.04)
    for i in range(7):   # moss along the spine: round mounds with a few hanging strands
        y = -0.9 + i * 0.3; z = s * 0.84 + 0.55 + 0.1 * math.sin(i * 1.3) + (0.15 if i < 3 else 0)
        moss.add(sphere((0.05 * math.sin(i * 2.1), y, z), 0.24 + 0.05 * (i % 2)), 0.12)
        if i % 2: moss.add(chain([v3((0.45 * (1 if i % 4 == 1 else -1), y, z - 0.2)), v3((0.6 * (1 if i % 4 == 1 else -1), y, z - 0.6))], [0.08, 0.03]), 0.08)
    body.add(chain([v3((0, 1.35, s * 0.98)), v3((0, 1.5, s * 0.88))], [0.1, 0.04]), 0.05)
    G.meshes(SB, ROLES)
    for sx, k, role in ((-1, 0, 'hat'), (1, 1, 'hat2')):   # the eaten crews' hats, in their crews' colours, on the tines
        base = hd + v3((sx * 0.2, 0.08, 0.3)); p1 = base + v3((sx * 0.6, 0.2, 0.55)); p2 = p1 + v3((sx * 0.6, 0.05, 0.6))
        tip = (p1 + v3((sx * 0.05, -0.35, 0.35))) if k == 0 else (p2 + v3((sx * 0.25, -0.3, 0.3)))
        before = set(o.name for o in bpy.context.scene.collection.objects)
        TP.tricorn(dict(hz=tip[2] - 0.3, hu=0.3, s=1.0), role, scale=0.95, tilt=0.35, lift=0.0)
        for o in bpy.context.scene.collection.objects:
            if o.name not in before: o.location.x += tip[0]; o.location.y += tip[1]
    G.h = 5.0
    return G, []

def kindling_tree():
    G = Free(v3((-2.6, -2.6, -0.01)), v3((2.6, 2.6, 5.8)), 0.026)
    bark, root, ember, ey, dk = (G.field(n) for n in ('bark', 'root', 'leaves', 'eye', 'dark'))
    trunk = [v3((0, 0, 0)), v3((0.1, 0.05, 1.5)), v3((-0.05, 0, 3.0)), v3((0.05, -0.05, 4.3))]
    bark.add(chain(trunk, [1.05, 0.8, 0.72, 0.6], 0.3))
    for i in range(7):   # roots splaying over the ground
        a = math.tau * i / 7 + 0.3; d = v3((math.sin(a), -math.cos(a), 0))
        root.add(chain([d * 0.5 + v3((0, 0, 0.6)), d * 1.4 + v3((0, 0, 0.25)), d * 2.3 + v3((0, 0, 0.05)), d * 2.5 + v3((0, 0, -0.1))], [0.4, 0.28, 0.14, 0.05], 0.1), 0.15)
    for sx in (-1, 1):   # two branch arms reaching for you
        sh = v3((sx * 0.45, -0.1, 3.7)); el = v3((sx * 1.4, -0.6, 3.6)); hd = v3((sx * 1.8, -1.4, 3.0))
        bark.add(chain([sh, el, hd], [0.35, 0.22, 0.13], 0.08), 0.25)
        for j, d in enumerate((v3((0.1, -0.4, -0.35)), v3((sx * 0.3, -0.35, -0.2)), v3((-sx * 0.1, -0.45, -0.05)))):
            bark.add(chain([hd, hd + d, hd + d * 1.5 + v3((0, 0, -0.15))], [0.09, 0.06, 0.02], 0.03), 0.06)
    for i in range(7):   # branches spreading up into the fire
        a = math.tau * i / 7 + 0.2; d = v3((math.sin(a), math.cos(a) * 0.8, 0))
        bark.add(chain([v3((0, 0, 4.2)), d * 0.8 + v3((0, 0, 4.9)), d * 1.5 + v3((0, 0, 5.3))], [0.3, 0.16, 0.06], 0.05), 0.15)
    bark.add(chain([v3((0, 0, 4.0)), v3((0, 0.1, 4.8))], [0.55, 0.4]), 0.3)
    fc = v3((0, -0.72, 2.6))   # the face in the bark: deep eye hollows that glow, a long mouth
    for sx in (-1, 1):
        bark.sub(ellipsoid(fc + v3((sx * 0.3, -0.05, 0.35)), (0.2, 0.2, 0.15)), 0.06)
        G.field('glow_eyes').add(ellipsoid(fc + v3((sx * 0.3, 0.06, 0.33)), (0.13, 0.08, 0.1)), 0.0)
        bark.add(ellipsoid(fc + v3((sx * 0.32, -0.1, 0.56)), (0.26, 0.12, 0.08), frame((0, -1, 0.2), (1, 0, 0.35 * sx))), 0.06)
    bark.sub(ellipsoid(fc + v3((0, -0.1, -0.35)), (0.42, 0.25, 0.14)), 0.05)
    dk.add(ellipsoid(fc + v3((0, 0.02, -0.35)), (0.38, 0.12, 0.12)), 0.0)
    bark.add(ellipsoid(fc + v3((0, -0.12, 0.1)), (0.12, 0.14, 0.22)), 0.08)
    for i in range(8):   # its crown is fire: big tongues off every bough
        a = math.tau * i / 7 + 0.2; d = v3((math.sin(a), math.cos(a) * 0.8, 0))
        at = v3((0, 0.1, 5.1)) if i == 7 else d * 1.5 + v3((0, 0.1, 5.35))
        TP.fire(G.F, at - v3((0, 0, 0.15)), 2.6 if i == 7 else 1.6, seed=30 + i, n=3)
    for f in list(G.F):
        if f.startswith('glow'): G.F['fire_' + f] = G.F.pop(f)
    G.meshes(SB, ROLES); G.h = 7.0
    return G, []

ROLES = dict(skin='skin', eye='eye', dark='dark', hair='hair', beard='hair', shirt='cloth2', trousers='cloth', coat='cloth', boots='leather',
             belt='leather', buckle='metal', sash='cloth', fuse='dark', trim='metal', whiskers='hair', turban='cloth2', plume='cloth', wraps='cloth2', suit='cloth', gloves='leather', brass='metal', glass='eye', lead='dark', halo='metal', rope='cloth2', skull='cloth2', fur='cloth', legs='cloth', hoof='dark', antler='cloth2', moss='cloth', bark='wood', root='wood', leaves='cloth')

# name: (card number, build, one line for the card, palette by field or prop role, the game's scale height in m)
CAST = {
  'player': (0, player, "The young pirate: his dad's coat to the ankles, a hat too big, a cutlass and a dented pot-lid.",
             dict(skin=0xf0b88e, eye=0xffffff, dark=0x1e140e, hair=0x4a2a16, shirt=0xf4ecd8, trousers=0xb07a44, coat=0x2a62c0,
                  boots=0x5a321c, belt=0x3a2014, buckle=0xf2c45a, metal=0xd4d8e0, leather=0x6a3a1e, hat=0x2a1a12, ground=0xc88a4a)),
  'captain': (1, captain, 'Captain Brann, the Pillager: a laughing giant of a raider, fuses lit in his beard, a hook for a hand and a burning bill.',
              dict(skin=0xe09a70, eye=0xffffff, dark=0x1a100c, beard=0x1e1410, shirt=0xf4ecd8, trousers=0x4a2a18, coat=0xd8402a,
                   sash=0xf2c45a, boots=0x2a1a12, fuse=0x2a1a12, metal=0xc8ccd4, wood=0x7a4a28, leather=0x5a321c, hat=0x1a120c,
                   ground=0xc88a4a)),
  'kings_blade': (5, kings_blade, "The King's Blade: the navy's finest, human-size, sword and round shield, waiting for your move.",
              dict(skin=0xf0c09a, eye=0xffffff, dark=0x1a1420, hair=0x2a1e18, shirt=0xf4f0e8, trousers=0x2a3050, coat=0x1e3a8a,
                   boots=0x16121a, sash=0xd8402a, trim=0xf2c45a, hat=0x16141e, metal=0xdce2ea, leather=0x5a321c, shield=0x2a5ac0, ground=0xd8e4ee)),
  'bertil': (3, bertil, 'Big Bertil, the Gaoler: a gentle giant with a key for a club and his prisoners in a cage on his hand.',
             dict(skin=0xf2b48a, eye=0xffffff, dark=0x1e140e, trousers=0x3a4a6a, coat=0x6a8ac0, boots=0x2a2420, belt=0x3a2014,
                  buckle=0xf2c45a, hat=0x2a3a6a, gold=0xf2c45a, metal=0x8a8e98, cage=0x5a5e68, leather=0x5a321c, ground=0xd8d0c0)),
  'ostrey': (6, ostrey, 'Old Ostrey, the Harbourmaster: charges you for breathing, an iron bar in one fist and his star burning in his lantern.',
             dict(skin=0xe8a88a, eye=0xffffff, dark=0x1e140e, whiskers=0xe8e4dc, trousers=0x3a3028, coat=0x2a6a4a, boots=0x2a1a12,
                  hat=0x1e2a3a, gold=0xf2c45a, iron=0x4a4e58, fire=0xffc23a, ground=0x9ab8c8)),
  'agathe': (11, agathe, 'Mother Agathe: the whalers\' matriarch in her oilskins, hauling with a gaff hook that never lets go.',
             dict(skin=0xe8a884, eye=0xffffff, dark=0x1e140e, hair=0xd8d4d0, trousers=0x2a2a30, coat=0xf2c42a, boots=0x1a1a20, buckle=0x2a2a30,
                  hat=0xf2c42a, wood=0x8a5c36, iron=0x4a4e58, ground=0x8aa0b0)),
  'aldric': (8, aldric, 'Aldric, the Wreck King: an old pirate king in a crown, the great cutlass of his youth in his fist, wounds that close.',
             dict(skin=0xe0a88a, eye=0xffffff, dark=0x1e140e, beard=0xf0ece4, trousers=0x3a2a3a, coat=0x5a2a8a, boots=0x2a1a12, sash=0xd8402a,
                  gold=0xf2c45a, trim=0xf2c45a, metal=0xd4d8e0, ground=0xa88a6a)),
  'antlered_hunger': (2, antlered_hunger, 'The Antlered Hunger: a starving stag the size of a house, the hats of the crews it ate hung on its antlers.',
             dict(fur=0x7a5a42, legs=0x6a4c38, hoof=0x2a1a12, antler=0xf0e4c8, skull=0xf4ecd8, moss=0x5aa83a, eye=0xfff4a8, dark=0x1a1210, hat=0xd8402a, hat2=0x2a62c0, ground=0x4a8a3a)),
  'bell_warden': (4, bell_warden, 'The Bell Warden: a giant monk who hates noise, the great bell on his back and a striker in his fist.',
             dict(skin=0xe0a070, eye=0xffffff, dark=0x1e140e, coat=0xe8862a, rope=0xe8d8a8, boots=0x6a4428, wood=0x7a4a28, bronze=0xc8902a, ground=0xb8c0c8)),
  'hollis': (7, hollis, 'Hollis, the Gilded Governor: tall, gracious and gilded, his golden cuts hang in the air and cut again.',
             dict(skin=0xc88a5a, eye=0xffffff, dark=0x1a1210, beard=0x1a1210, turban=0xf8f4ec, plume=0x2ab8a8, gold=0xf2c45a, trousers=0xf8f4ec,
                  boots=0xd8a82a, coat=0xf2c45a, sash=0x2a9a8a, trim=0xd8a82a, gilt=0xffd84a, ground=0xf0d8a0)),
  'kindling_tree': (9, kindling_tree, 'The Kindling Tree: a burning tree older than the sea, it reaches for you through the floor.',
             dict(bark=0x5a3a2a, root=0x4a2e22, leaves=0xa8321a, fire=0xffa62a, dark=0x1a0e0a, ground=0x3a3a3a)),
  'oswin': (10, oswin, 'Oswin, the Carnival King: crowned himself again, a firework for a sceptre, "Long live the king!"',
             dict(skin=0xf0b08a, eye=0xffffff, dark=0x1e140e, beard=0x6a3a1a, gold=0xf2c45a, trousers=0xf8f4ec, boots=0x2a1a12, coat=0xe83a8a,
                  shirt=0xf2c45a, trim=0xf8f4ec, rocket=0xd8402a, rocket2=0x2a62c0, ground=0x9a5ad8)),
  'ringer': (12, ringer, 'The Ringer: a ring fighter still dragging the chain she broke long ago, fists up.',
             dict(skin=0xc8865a, eye=0xffffff, dark=0x1a1210, hair=0x1a1414, shirt=0xd8402a, trousers=0x2a2a40, boots=0x2a2a40, wraps=0xf4ecd8,
                  sash=0xf2c45a, iron=0x5a5e68, ground=0xc8a870)),
  'hale_harrow': (13, hale_harrow, 'Hale and Harrow: twin sisters splitting one diving suit, Hale with the helmet and the axe, Harrow in the lead boots.',
             dict(skin=0xf0b08a, eye=0xffffff, dark=0x1e140e, hair=0xd8602a, suit=0xe8902a, gloves=0x5a3a22, brass=0xd8a03a, shirt=0x2a9a9a, trousers=0x2a2a40, glass=0x9ad8e8,
                  boots=0x3a2a1e, lead=0x4a4e5a, belt=0x3a2014, buckle=0xd8a03a, wood=0x7a4a28, metal=0xd4d8e0, iron=0x5a5e68, ground=0x6a8a9a)),
  'gemini': (14, gemini, 'Gemini, the Lightkeeper: the one who stole the sky, a crown of light, a prism floating over her palm.',
             dict(skin=0xf0c8b0, eye=0xffffff, dark=0x1a1430, hair=0xeef2fa, mask=0xd8dce8, boots=0x1a1a3a, coat=0x2a3c9a, trousers=0x1a1a3a,
                  fire=0x9af0ff, halo=0xffe27a, ground=0x8a9ad8)),
}

# ---- render --------------------------------------------------------------------------------------------------------
def ground(obs):
    lo, hi = SB.bbox(obs); r = max(hi.x - lo.x, hi.y - lo.y) * 0.6 + 0.25
    TP.revolve('ground', [(0, 0), (r * 0.98, 0), (r, -0.01), (r, -0.04)], c=((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, 0), seg=64, subd=0)

def render_one(name, size=(900, 1200)):
    n, fn, line, pal, = CAST[name][:4]
    SB.clear(); SB.OPEN[0] = 0; LK._mats.clear()
    B, hands = fn()
    assert SB.OPEN[0] == 0, f'{name}: {SB.OPEN[0]} open or mis-wound edges'
    obs = [o for o in bpy.context.scene.collection.objects if o.type == 'MESH']; ground(obs)
    LK.scene(*size); LK.apply(pal, 0.005 * B.h / 1.7 * (1.0 if B.h < 2.2 else 0.8)); bpy.context.scene.render.film_transparent = True
    SB.frame_cam(obs, *size, yaw=25)
    SB.render(os.path.join(OUT, f'{name}-look.png'))
    # the hands that hold something, close: the camera framed on the grips
    pts = [B.grip[k][0] for k in hands if k in B.grip] + [B.arms[k]['fist'] for k in hands if k not in B.grip]
    for i, p in enumerate(pts):
        r = 0.32 * B.h / 1.7
        lo, hi = Vector(tuple(p - r)), Vector(tuple(p + r))
        SB.frame_cam(obs, 600, 600, yaw=25, lo=lo, hi=hi, margin=1.0); bpy.context.scene.render.resolution_x = bpy.context.scene.render.resolution_y = 600
        SB.render(os.path.join(OUT, f'{name}-hand{i}.png'))
        bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y = size
    print('RENDERED', name, 'faces', sum(len(o.data.polygons) for o in obs), 'h', B.h, flush=True)
    return dict(name=name, n=n, line=line, h=B.h)

def main():
    os.makedirs(OUT, exist_ok=True)
    man_f = os.path.join(OUT, 'cast.json'); man = json.load(open(man_f)) if os.path.exists(man_f) else {}
    for name in CAST:
        if ONLY and name not in ONLY: continue
        man[name] = render_one(name)
    json.dump(dict(sorted(man.items(), key=lambda kv: kv[1]['n'])), open(man_f, 'w'), indent=1)

main()
