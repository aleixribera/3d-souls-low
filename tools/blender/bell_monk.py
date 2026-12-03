# The Bell Warden of Hushfall, the silent monastery (STORY.md 4, PLAN S4b): a giant monk who can't stand noise, the great
# bell on a frame on his back, a striker in his fists. The world card's figure (docs/story/world/04-bell_warden.png,
# toon_figures.bell_warden) made a game model by tools/blender/toon_rig.py: one rigid piece per bone of js/rig.js's
# skeleton at scale 1 (MODEL_DEFS.bellWarden), named monk:<bone>__<slot>; the game scales him 1.9x (3.8 m, the card's).
# Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# shoulders x +-.37, y 1.55, elbows y 1.25, wrists y .95; hips x +-.15, y .9, knees y .45.
# The look, the card's: a saffron robe to the ankles over a barrel of a body, huge sleeves, a rope belt, a small bald head
# with a scowl, big bare fists; on his back a wooden yoke whose two posts rise past his head to a crossbar, the great bronze
# bell hung from it over his head. The fight's two phases on him: silent, the bell and the striker's head are wrapped in
# cloth and roped (`muffle`, concealed when he wakes); woken, the bell's lip and the striker's face glow (`toll`, hidden
# until then).
# The striker (the weapon bone): a temple striker on a long haft, the bell maul's own reach (the haft along +z through the
# right fist at x -.37, y .9, from z -.5; the head from .95 to 1.46, where the maul's bell was), so every hitbox and grip
# (MODEL_DEFS `grip`) holds as before.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- bell_monk --export
import math, importlib
import numpy as np
import toon, toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon, toon_rig): importlib.reload(m)
from sdf_sculpt import Field, v3, nrm, sphere, ellipsoid, cone, chain
from toon import Body, lerp, smooth_rows
from sdf_sculpt import ellipse_loft
from toon_rig import P, Rig, surface, cut, tris, band
import toon_props as TP
import sdf_blender as SB
import bpy

SB.OPEN[0] = 0
COL = {'skin': (0.75, 0.36, 0.16), 'eye': (1, 1, 1), 'dark': (0.012, 0.007, 0.005), 'robe': (0.81, 0.24, 0.02), 'rope': (0.8, 0.69, 0.4),
       'boots': (0.14, 0.06, 0.02), 'wood': (0.2, 0.07, 0.02), 'bronze': (0.58, 0.28, 0.03), 'muffle': (0.86, 0.8, 0.66), 'toll': (1.0, 0.85, 0.4),
       'head': (0.2, 0.07, 0.02)}
R = Rig('monk:', COL)
SX, EL, WR, FY = 0.37, 1.25, 0.95, 0.9
h = 2.0
B = Body(dict(h=h, head=0.085, neck=0.03, legs=0.45, shz=0.795, sw=0.185, chest=0.15, waist=0.15, hips=0.13, depth=0.8, belly=0.55,
              hand=1.45, limb=1.2, fore=1.15, leg_r=1.25,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(0, -1, 0))},
              stance=0.0833, feet={'r': P(-0.15, 0.06, 0.0), 'l': P(0.15, 0.06, 0.0)}), extra=(0.1, 0.1, 0, 0.1, 0.1, 0))

def F(name): return B.field(name)

# ---- the head: a small bald egg, a scowl (the card's) -----------------------------------------------------------------
B.head(dict(grin=-0.3, brow=0.35, browh=1.0, eye=0.75, squint=0.8, nose=1.2, jaw=1.05, ears=1.3, gaze=(0.0, 0.0)))
R.put('head', 'skin', surface(B.F['skin'], 1100))
R.put('head', 'eye', surface(B.F['eye'], 160, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 360, 2, 1))
neck = F('neck'); neck.add(cone(P(0, 1.5, -0.01), P(0, 1.74, -0.01), 0.1, 0.085), 0.0)
R.put('neck', 'skin', surface(neck, 150))

# ---- the robe: a barrel to the ankles, cut at the waist (chest above, spin below) -------------------------------------
# one solid volume (a shell's inside doubles the triangles and its thin hem ripples under the smoothing): the torso grown by
# a pad, flaring from the hips into a bell of a skirt with a flat hem
robe = F('robe'); tr = B.torso_rows(0.02 * h); r0 = tr[1]
rows = [(0.06, r0[1] * 1.62, r0[2] * 1.7, 0.02), (0.35, r0[1] * 1.42, r0[2] * 1.45, 0.015), (0.65, r0[1] * 1.18, r0[2] * 1.18, 0.006)] + [r for r in tr if r[0] > 0.8]
robe.add(ellipse_loft(smooth_rows(rows), (P(-1.2, -0.1, 1.2), P(1.2, 2.0, -1.2))))
robe.add(ellipsoid((0, 0.004 * h, tr[-1][0] - 0.025 * h), (tr[-2][1] * 0.98, tr[-2][2] * 0.9, 0.045 * h + 0.02 * h)), 0.05 * h)   # the shoulders' dome
robe.add(ellipsoid(P(0, 1.58, -0.02), (0.2, 0.17, 0.06)), 0.03)   # the collar closed round the neck
ob = surface(robe, 2200, 12, 8)
up, down = cut(ob, P(0, 1.0, 0), (0, 0, 1))
R.put('chest', 'robe', up); R.put('spin', 'robe', down)
rope = F('rope'); rows = B.torso_rows(0.045 * h); z = 1.0     # on the waist's cut, so a bend or twist there opens nothing you see
rope.add(band(rows, z, 0.024 * h))
rope.add(chain([P(0.15, z, 0.25), P(0.17, z - 0.32, 0.29), P(0.18, z - 0.5, 0.3)], [0.022, 0.02, 0.018]), 0.01)   # the rope's end down the front
rope.add(sphere(P(0.15, z - 0.01, 0.27), 0.04), 0.02)                                                                   # its knot
R.put('spin', 'rope', surface(rope, 400))

# ---- the arms: huge sleeves cut at the elbow; bare forearms, big fists closed round a haft along +z --------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k)
    B.arm(sl, k, 0.022 * h, to=0.62)
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.02)), 0.15), 0.08)                                            # the shoulder, round under the cloth
    sl.add(cone(lerp(el, fs, 0.15), lerp(el, fs, 0.55), 0.13, 0.17), 0.02)                            # the wide sleeve's mouth
    sl.sub(cone(lerp(el, fs, 0.4), lerp(el, fs, 0.62), 0.1, 0.13), 0.01)                                # hollowed, so the forearm comes out of it
    ob = surface(sl, 850)
    up, down = cut(ob, P(side * SX, EL, 0), (0, 0, 1))
    R.put('arm' + bone, 'robe', up); R.put('elbow' + bone, 'robe', down)
    hand = F('hand' + k)
    B.arm(hand, k, 0.0, upper=False)
    B.fist(hand, k)
    R.put('elbow' + bone, 'skin', surface(hand, 650))

# ---- the legs under the robe, and big sandalled feet -------------------------------------------------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    lg = F('leg' + k); B.leg(lg, k, 0.004)
    ob = surface(lg, 340)
    up, down = cut(ob, P(side * 0.15, 0.45, 0), (0, 0, 1))
    R.put('leg' + bone, 'robe', up); R.put('knee' + bone, 'robe', down)   # robe-coloured: a leg out of the skirt in a lunge reads as cloth
    ft = F('foot' + k); B.foot(ft, k, size=1.2, pad=0.006 * h)
    R.put('knee' + bone, 'boots', surface(ft, 360))

# ---- the yoke and the great bell on his back (chest) -----------------------------------------------------------------
def pole(role, a, b, r, seg=12):
    return TP.tube(role, [tuple(lerp(a, b, t)) for t in np.linspace(0, 1, 5)], [r] * 5, seg=seg, subd=0)
BZ = -0.42                                    # the yoke's plane, behind his back: the bell behind his head, below a raised striker
yoke = []
for s in (-1, 1):
    yoke.append(pole('wood', P(s * 0.3, 1.15, BZ + 0.08), P(s * 0.34, 2.18, BZ), 0.045))                       # the posts
    yoke.append(TP.revolve('wood', [(0, 0.05), (0.06, 0.045), (0.065, 0), (0.06, -0.045), (0, -0.05)], c=tuple(P(s * 0.345, 2.2, BZ)), axis=(1, 0, 0), seg=12, subd=0))
yoke.append(pole('wood', P(-0.42, 2.16, BZ), P(0.42, 2.16, BZ), 0.055))                                        # the crossbar
yoke.append(pole('wood', P(-0.32, 1.42, BZ + 0.1), P(0.32, 1.42, BZ + 0.1), 0.045))                        # the yoke across his back
for o in yoke: R.put('chest', 'rope' if o.get('role') == 'rope' else 'wood', o)
BELL = [(0.0, 0.0), (0.05, -0.005), (0.1, -0.03), (0.13, -0.08), (0.145, -0.16), (0.16, -0.24), (0.2, -0.31), (0.235, -0.35), (0.24, -0.37)]
top = P(0, 2.12, BZ)
bell = TP.revolve('bronze', [(r, zz) for r, zz in BELL] + [(0.2, -0.36), (0.12, -0.3)], c=tuple(top), seg=24, subd=0, thick=0.014)
R.put('chest', 'bronze', bell)
R.put('chest', 'bronze', pole('bronze', P(0, 2.12, BZ), P(0, 2.19, BZ), 0.04))                                # the crown loop's stem
mf = TP.revolve('muffle', [(0.0, -0.02), (0.14, -0.08), (0.158, -0.16), (0.175, -0.24), (0.215, -0.31), (0.25, -0.35), (0.22, -0.36)],
                c=tuple(top), seg=20, subd=0, thick=0.008)                                                                    # the cloth wrapped round it
R.put('chest', 'muffle', mf)
for zz in (-0.12, -0.27):
    R.put('chest', 'rope', TP.revolve('rope', [(0.15 + (0.04 if zz < -0.2 else 0), 0.012), (0.17 + (0.04 if zz < -0.2 else 0), 0), (0.15 + (0.04 if zz < -0.2 else 0), -0.012)],
                                      c=tuple(top + np.array((0, 0, zz))), seg=24, subd=0))
R.put('chest', 'toll', TP.revolve('toll', [(0.16, -0.25), (0.205, -0.31), (0.25, -0.35), (0.255, -0.375), (0.23, -0.39), (0.19, -0.37)], c=tuple(top), seg=32, subd=0))   # the lip lit, once unwrapped

# ---- the striker (the weapon bone): a temple striker on the maul's haft ---------------------------------------------
BX, BY = -SX, FY
def W(zz): return tuple(P(BX, BY, zz))
R.put('weapon', 'wood', TP.tube('wood', [W(-0.5), W(-0.1), W(0.4), W(1.0)], [0.03, 0.033, 0.032, 0.03], seg=10, subd=0))
R.put('weapon', 'wood', TP.revolve('wood', [(0, 0), (0.035, -0.005), (0.04, -0.03), (0.036, -0.06), (0.0, -0.065)], c=W(-0.5), axis=(0, -1, 0), seg=12, subd=0))
HEAD = [(0.0, 0.0), (0.08, -0.01), (0.14, -0.05), (0.17, -0.12), (0.18, -0.25), (0.17, -0.38), (0.14, -0.45), (0.08, -0.49), (0.0, -0.5)]
R.put('weapon', 'head', TP.revolve('head', HEAD, c=W(1.46), axis=(0, -1, 0), seg=24, subd=0))                    # the head, a fat wooden drum
R.put('weapon', 'muffle', TP.revolve('muffle', [(0.17, -0.1), (0.192, -0.13), (0.195, -0.25), (0.19, -0.37), (0.17, -0.4)], c=W(1.46), axis=(0, -1, 0), seg=24, subd=0))
for zz in (1.19, 1.27):
    R.put('weapon', 'rope', TP.revolve('rope', [(0.19, 0.012), (0.205, 0), (0.19, -0.012)], c=W(zz), axis=(0, -1, 0), seg=20, subd=0))
R.put('weapon', 'toll', TP.revolve('toll', [(0.0, 0.004), (0.1, 0.0), (0.135, -0.03), (0.1, -0.02), (0.0, -0.015)], c=W(1.46), axis=(0, -1, 0), seg=24, subd=0))
R.put('weapon', 'toll', TP.revolve('toll', [(0.17, -0.14), (0.186, -0.16), (0.188, -0.34), (0.17, -0.36)], c=W(1.46), axis=(0, -1, 0), seg=24, subd=0))   # under the wraps: the head lit once they fall
R.put('weapon', 'wood', TP.tube('wood', [W(0.93), W(0.99)], [0.05, 0.06], seg=12, subd=0))                      # the collar where haft meets head

names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
