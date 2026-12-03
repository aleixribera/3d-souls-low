# Captain Brann, the Pillager of Corvel (STORY.md 1, PLAN S4): the world card's figure (docs/story/world/01-captain.png,
# toon_figures.captain) made the game's model by tools/blender/toon_rig.py: one rigid piece per bone of js/rig.js's
# skeleton at scale 1 (MODEL_DEFS.pillagerCaptain), named brann:<bone>__<slot>; the game scales him 1.6x (3.1 m, the card's,
# twice the young pirate).
# Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# shoulders x +-SX, y 1.55, elbows y 1.25, wrists y .95; hips x +-.15, y .9, knees y .45.
# The look, the card's: a laughing giant of a raider, a red coat over a barrel of a belly to the knees, a gold sash with
# its tail on his left hip, a small head under a big black tricorn, a black beard in one mass with a curled moustache and
# lit fuses in it, big boots; a hook for a left hand, his right fist round the bill.
# The bill (the weapon bone): the old bill's reach in the world (the game's 1.45x before, 1.6x now: every length along it
# x .906), so every hitbox, grip (MODEL_DEFS `grip`) and key pose holds as before: the haft along +z through the right
# fist (x -SX, y .905), from z -.83; the cleaver's edge on the head's +y, the back hook on -y, the spike on top, a cloth
# wrap under the head. The lit phase's `burn` (hidden until then): the edge red-hot and fire in the wrap and on the head.
# The left hook (elbowL): its crook round the point Rig.holdHaft brings to the haft (.36 below the elbow), opening up,
# curled round a line along z, so the haft lies in it whenever the left hand takes hold.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- brann --export
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon, toon_rig): importlib.reload(m)
from sdf_sculpt import Field, v3, nrm, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim
from toon import Body, lerp, smooth_rows
from toon_rig import P, Rig, surface, cut, tris, band, decimate
from mathutils import Matrix, Vector
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.75, 0.33, 0.16), 'eye': (1, 1, 1), 'dark': (0.01, 0.005, 0.004), 'beard': (0.013, 0.007, 0.005), 'coat': (0.69, 0.05, 0.023),
       'sash': (0.89, 0.55, 0.1), 'trousers': (0.07, 0.025, 0.01), 'boots': (0.023, 0.01, 0.006), 'hat': (0.01, 0.006, 0.004),
       'leather': (0.1, 0.035, 0.012), 'metal': (0.58, 0.6, 0.66), 'hook': (0.75, 0.77, 0.82), 'blade': (0.7, 0.72, 0.78), 'wood': (0.19, 0.07, 0.022), 'wrap': (0.9, 0.85, 0.7),
       'fuse': (0.02, 0.01, 0.006), 'flame': (1.0, 0.75, 0.2), 'burn': (1.0, 0.4, 0.1)}
R = Rig('brann:', COL)
SX, EL, WR, FY = 0.46, 1.25, 0.95, 0.9
h = 2.0
B = Body(dict(h=h, head=0.088, neck=0.02, hy=0.03, legs=0.45, shz=0.795, sw=0.23, chest=0.15, waist=0.13, hips=0.13, depth=0.85, belly=0.75,
              hand=1.6, limb=1.25, fore=1.35, leg_r=1.3,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(0, -1, 0))},
              stance=0.0833, feet={'r': P(-0.15, 0.07, 0.0), 'l': P(0.15, 0.07, 0.0)}), extra=(0.15, 0.15, 0, 0.15, 0.15, 0.1))

def F(name): return B.field(name)

# ---- the head: the card's laugh, a big nose, a black beard in one mass, lit fuses -------------------------------------
B.head(dict(open=0.9, brow=0.35, eye=1.0, nose=1.35, jaw=1.15, gaze=(-0.05, 0.0), ears=1.0, patch=False))
u = B.rh; hy = B.hy; hz = B.hz
bd = F('beard')
# (pass 243, the judges: "the beard is thin") one big black mass from ear to ear, down over his chest to a point, as the
# card's: it must read at the game's camera distance
bd.add(ellipsoid(v3((0, hy - 0.6 * u, hz - 1.0 * u)), (1.1 * u, 0.75 * u, 0.85 * u)), 0.0)
bd.add(chain([v3((0, hy - 0.8 * u, hz - 1.3 * u)), v3((0, hy - 1.15 * u, hz - 2.1 * u)), v3((0, hy - 1.25 * u, hz - 2.9 * u))], [0.95 * u, 0.7 * u, 0.2 * u], 0.15 * u), 0.3 * u)
for sx in (-1, 1):
    bd.add(chain([v3((sx * 0.12 * u, hy - 0.98 * u, hz - 0.3 * u)), v3((sx * 0.6 * u, hy - 0.88 * u, hz - 0.42 * u)), v3((sx * 0.95 * u, hy - 0.65 * u, hz - 0.15 * u))],
                 [0.16 * u, 0.15 * u, 0.06 * u], 0.04 * u), 0.03 * u)                                            # the moustache, curled up
    bd.add(ellipsoid(v3((sx * 0.8 * u, hy - 0.3 * u, hz - 0.5 * u)), (0.32 * u, 0.42 * u, 0.6 * u)), 0.25 * u)  # the sideburns into the mass
bd.sub(ellipsoid(v3((0, hy - 1.0 * u, hz - 0.55 * u)), (0.36 * u, 0.22 * u, 0.2 * u)), 0.05 * u)                    # room for the laugh
fuse = F('fuse'); tips = []
for x, zz, yy in ((-0.75, -1.3, 1.0), (0.75, -1.35, 1.0), (-0.5, -2.1, 1.35), (0.5, -2.05, 1.35), (0.0, -2.6, 1.45), (-0.95, -0.7, 0.6), (0.95, -0.75, 0.6)):
    b = v3((x * u, hy - yy * u, hz + zz * u)); tip = b + v3((x * 0.3 * u, -0.35 * u, 0.15 * u))
    fuse.add(chain([b, tip], [0.07 * u, 0.06 * u])); tips.append(tip)
fl = {}
for i, t in enumerate(tips): TP.fire(fl, t + v3((0, 0, 0.05 * u)), 0.24, seed=i, n=1)
R.put('head', 'skin', surface(B.F['skin'], 880))
R.put('head', 'eye', surface(B.F['eye'], 160, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 300, 2, 1))
R.put('head', 'beard', surface(bd, 1000))
R.put('head', 'fuse', surface(fuse, 160, 2, 1))
for f in fl.values(): R.put('head', 'flame', surface(f, 80, 2, 1))
J = dict(hz=hz, hu=u, s=h / 1.7, hy=hy)
R.put('head', 'hat', TP.tricorn(J, 'hat', scale=1.3, tilt=-0.06, lift=0.3))                                     # the big black tricorn
neck = F('neck'); neck.add(cone(P(0, 1.5, -0.01), P(0, 1.72, -0.02), 0.12, 0.1), 0.0)
R.put('neck', 'skin', surface(neck, 150))

# ---- the coat: one solid red barrel from the shoulders to the knees, cut at the waist (chest above, spin below) -------
# solid, not a shell (a shell's inside doubles the triangles and its thin hem ripples under the smoothing); its front
# opens below the sash on the dark trousers (a panel set in the slit)
coat = F('coat'); tr = B.torso_rows(0.022 * h); r0 = tr[1]
HEM = 0.46
rows = [(HEM, r0[1] * 1.45, r0[2] * 1.35, -0.01), (0.62, r0[1] * 1.3, r0[2] * 1.25, -0.005), (0.82, r0[1] * 1.12, r0[2] * 1.12, 0.0)] + [r for r in tr if r[0] > 0.9]
coat.add(ellipse_loft(smooth_rows(rows), (P(-1.2, HEM - 0.02, 1.2), P(1.2, 2.0, -1.2))))
coat.add(ellipsoid((0, 0.004 * h, tr[-1][0] - 0.025 * h), (tr[-2][1] * 0.98, tr[-2][2] * 0.9, 0.05 * h)), 0.05 * h)   # the shoulders' dome
for s in (-1, 1): coat.add(sphere(P(s * SX * 0.92, 1.5, 0.0), 0.16), 0.1)                                          # round shoulders under the cloth
coat.add(ellipsoid(P(0, 1.6, -0.02), (0.2, 0.14, 0.16)), 0.04)                                                       # the collar round the neck
def slit(x, y, z):   # the coat's front parts below the sash: a V that widens to the hem (Blender: z up, front at -y)
    top = 0.98; w = 0.025 + 0.085 * np.clip((top - z) / (top - HEM), 0, 1) ** 0.7
    return np.maximum(np.abs(x) - w, np.maximum(y + 0.12, z - top))
coat.sub(Prim(slit, P(-0.3, HEM - 0.05, 0.7), P(0.3, 1.0, 0.0)), 0.01)
ob = surface(coat, 2450, 12, 8)
up, down = cut(ob, P(0, 1.0, 0), (0, 0, 1))
R.put('chest', 'coat', up); R.put('spin', 'coat', down)
pan = F('panel')   # the dark trousers seen in the slit
pan.add(ellipse_loft(smooth_rows([(HEM + 0.02, r0[1] * 1.2, r0[2] * 1.12, -0.005), (0.7, r0[1] * 1.12, r0[2] * 1.08, 0.0), (0.97, r0[1] * 1.0, r0[2] * 1.0, 0.0)]),
                     (P(-1, HEM, 1), P(1, 1.0, -1))))
pan.clip(Prim(lambda x, y, z: y + 0.05, P(-1, 0, 1), P(1, 2, -1)))   # only its front
R.put('spin', 'trousers', surface(pan, 350))
# the gold sash, on the waist's cut (a bend or twist there opens nothing you see), its tail hanging on his left hip
sash = F('sash'); rows = B.torso_rows(0.05 * h); z = 1.0
sash.add(band(rows, z, 0.06))
rx = float(np.interp(z, [r[0] for r in rows], [r[1] for r in rows])); xt = rx * 0.8
sash.add(sphere(v3((xt, -rx * 0.5, z)), 0.075), 0.04)
sash.add(chain([v3((xt, -rx * 0.55, z)), v3((xt * 1.08, -rx * 0.58, z - 0.2)), v3((xt * 1.14, -rx * 0.5, z - 0.4))], [0.06, 0.07, 0.055], 0.04), 0.04)
R.put('spin', 'sash', surface(sash, 500))

# ---- the arms: big red sleeves cut at the elbow; the right fist closed round the haft, a hook for the left ------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k)
    cf = 0.8 if k == 'r' else 0.5   # (the left sleeve ends higher: the hook below it shows, the card's signature)
    B.arm(sl, k, 0.02 * h, to=cf + 0.06)
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.02)), 0.15), 0.08)                                                 # the shoulder, round under the cloth
    sl.add(cone(lerp(el, fs, cf - 0.25), lerp(el, fs, cf), 0.12, 0.135), 0.015)                                   # the cuff
    ob = surface(sl, 640)
    # the forearm's half reaches up past the elbow under the upper arm's, so a bent elbow shows sleeve, not the cut's hole
    ob2 = ob.copy(); ob2.data = ob.data.copy(); bpy.context.scene.collection.objects.link(ob2)
    up, _ = cut(ob, P(side * SX, EL, 0), (0, 0, 1)); _, down = cut(ob2, P(side * SX, EL + 0.08, 0), (0, 0, 1))
    R.put('arm' + bone, 'coat', up); R.put('elbow' + bone, 'coat', down)
hand = F('handr'); B.arm(hand, 'r', 0.0, upper=False); B.fist(hand, 'r')
hand.clip(Prim(lambda x, y, z: z - (EL - 0.12), P(-1, 0, 1), P(1, 3, -1)))   # only what shows out of the cuff
R.put('elbowR', 'skin', surface(hand, 550))
# the hook: a leather cup over the stump in the cuff, an iron shank down, a bold J curled round a line along z through
# the hand's place (x SX, y FY + .01): it opens upward, so a haft lies in its crook
c0 = P(SX, 1.09, 0.0)
R.put('elbowL', 'leather', TP.revolve('leather', [(0, 0.03), (0.075, 0.028), (0.095, 0.0), (0.09, -0.08), (0.065, -0.14), (0, -0.14)], c=tuple(c0), seg=24, subd=1))
R.put('elbowL', 'metal', TP.revolve('metal', [(0.096, 0.012), (0.102, 0.0), (0.096, -0.012)], c=tuple(c0 + v3((0, 0, -0.02))), seg=24, subd=1))
cx, cy, rr = SX, 0.965, 0.11   # (pass 243, the judges: "the hook is small") a bold J: the crook's inside bottom still at the hand's place (y .855)
pts = [P(SX - 0.005, 1.03, 0.0), P(cx - rr * 0.95, cy + 0.03, 0.0)]   # the shank down the inner side, out of the cup
for i in range(0, 11):
    a = math.pi * (1 + i / 10); pts.append(P(cx + rr * math.cos(a), cy + rr * math.sin(a), 0.0))
pts += [P(cx + rr + 0.02, cy + 0.09, 0.0), P(cx + rr + 0.05, cy + 0.2, 0.0), P(cx + rr + 0.1, cy + 0.28, 0.0), P(cx + rr + 0.16, cy + 0.3, 0.0)]   # the point flares up and out, as the card's
rad = [0.055 * (1 - 0.8 * (i / (len(pts) - 1)) ** 1.6) + 0.005 for i in range(len(pts))]
R.put('elbowL', 'hook', TP.tube('hook', pts, rad, seg=14, subd=1))

# ---- legs: dark trousers under the coat (thighs on the hips' bones), big boots to the knee (the knees' bones) ---------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    th = F('thigh' + k); B.leg(th, k, 0.03 * h, to=0.52)
    R.put('leg' + bone, 'trousers', surface(th, 260))
    bt = F('boot' + k); B.boot(bt, k, top=0.98, size=1.45, cuff=0.014 * h)
    bt.clip(Prim(lambda x, y, z: z - 0.47, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'boots', surface(bt, 500))

# ---- the bill (the weapon bone) ----------------------------------------------------------------------------------------
K = 1.45 / 1.6
BX, BY = -SX, WR - 0.045
HEAD = 1.3 * K
def W(zz, dy=0.0, dx=0.0): return tuple(P(BX + dx, BY + dy, zz))
R.put('weapon', 'wood', TP.tube('wood', [W(z) for z in np.linspace(-0.83, HEAD - 0.05, 6)], [0.03] * 6, seg=14, subd=1))
R.put('weapon', 'metal', TP.revolve('metal', [(0, 0.0), (0.032, -0.01), (0.03, -0.08), (0.0, -0.12)], c=W(-0.82), axis=tuple(P(0, 0, 1)), seg=12, subd=1))   # the iron shoe
# the cleaver, edge up (+y), a broad lens-section blade along the haft; the spike on top; the back hook (-y)
bl = []; wd = []
for t in np.linspace(0, 1, 12):
    bl.append(W(HEAD - 0.17 * K + 0.55 * K * t, dy=0.0))
    wd.append((0.06 + 0.25 * math.sin(math.pi * (0.1 + 0.85 * t)) ** 0.8) * K)
R.put('weapon', 'blade', TP.blade('metal', bl, wd, tuple(P(0, 1, 0)), thick=0.018, subd=2))
R.put('weapon', 'blade', TP.blade('metal', [W(HEAD + 0.3 * K + 0.065 * K * i) for i in range(6)], [0.06, 0.075, 0.068, 0.05, 0.03, 0.003], tuple(P(0, 1, 0)), thick=0.018))
hk = [W(HEAD), W(HEAD + 0.03, dy=-0.12 * K), W(HEAD - 0.02, dy=-0.25 * K), W(HEAD - 0.12 * K, dy=-0.32 * K), W(HEAD - 0.22 * K, dy=-0.3 * K)]
R.put('weapon', 'blade', TP.tube('metal', hk, [0.04, 0.032, 0.025, 0.016, 0.006], seg=12, subd=2))
for zz in (HEAD - 0.2 * K, HEAD - 0.12 * K):
    R.put('weapon', 'metal', TP.revolve('metal', [(0.042, 0.022), (0.048, 0), (0.042, -0.022)], c=W(zz), axis=tuple(P(0, 0, 1)), seg=18, subd=1))
wrap = TP.revolve('wrap', [(0.05, 0.11), (0.058, 0.07), (0.06, 0.0), (0.058, -0.07), (0.05, -0.11)], c=W(HEAD - 0.42 * K), axis=tuple(P(0, 0, 1)), seg=18, subd=1)
R.put('weapon', 'wrap', wrap)                                                                                     # the cloth wound under the head
# lit (hidden until then): the edge red-hot, and fire in the wrap and over the head
def bw(t): return (0.06 + 0.25 * math.sin(math.pi * (0.1 + 0.85 * t)) ** 0.8) * K
edge = [W(HEAD - 0.17 * K + 0.55 * K * t, dy=bw(t) * 0.72) for t in np.linspace(0.12, 0.9, 9)]
R.put('weapon', 'burn', TP.tube('burn', edge, [0.022] * 9, seg=8, subd=1))
bf = {}
TP.fire(bf, P(BX, BY + 0.0, HEAD - 0.42 * K), 0.38, seed=9, n=3)
for f in bf.values():   # sculpted rising up (Blender +z); turned to rise along the haft (game +z), past the head
    ob = surface(f, 500, 2, 1); c = Vector(P(BX, BY, HEAD - 0.42 * K))
    ob.data.transform(Matrix.Translation(c) @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Translation(-c)); ob.data.update()
    R.put('weapon', 'burn', ob)

CAP = {'weapon': {'wood': 260, 'metal': 500, 'blade': 700, 'wrap': 160, 'burn': 700}, 'elbowL': {'leather': 200, 'metal': 120, 'hook': 500}, 'head': {'hat': 600, 'fuse': 200}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        each = max(60, cap // len(obs))
        for o in obs: decimate(o, each)
names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
