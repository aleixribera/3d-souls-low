# The young pirate (STORY.md, PLAN S4): the player in Story and Boss Rush. The world card's figure
# (docs/story/world/00-player.png, tools/blender/toon_figures.player) made the game's model by tools/blender/toon_rig.py:
# one rigid piece per bone of js/rig.js's skeleton at scale 1 (MODEL_DEFS.youngPirate, the wanderer's bones), named
# pirate:<bone>__<slot>, softened across the joints by the model's `softJoints` and its coat's `skirt`.
# Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# shoulders x +-.30, y 1.55, elbows y 1.25, wrists y .95; hips x +-.15, y .9, knees y .45.
# The look, the card's in earth tones (Aleix turned down the blue: docs/rejected.csv 202): his dad's coat, too big for
# him, to the shins, with wide shoulders, sleeves and cuffs, a split back vent and a standing collar, with dark turned-back cuffs; a cream shirt in its open front; a broad belt with a big gold buckle; a
# black-brown tricorn too big for him over a mop of brown hair; a young face with big eyes; knee boots.
# The cutlass (the weapon bone, MODEL_DEFS `weapon: pirateCutlass`, js/baked.js): the grip through the right fist along
# +z (forward), the knuckle bow round the fingers, the edge on the knuckle side (-y at rest), the blade curving back to
# the spine; reach about the old longsword's. The left hand is empty (pass 363, Aleix: "Remove the shield from the player"):
# the pot-lid he carried until then is gone; his animations give the free hand its places (js/data/animations.js `offHand`).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- young_pirate --export; node tools/pack-baked.cjs young-pirate
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon, toon_rig): importlib.reload(m)
from sdf_sculpt import v3, nrm, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim
from toon import Body, lerp, smooth_rows
from toon_rig import P, Rig, surface, cut, band, decimate
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.8, 0.52, 0.36), 'eye': (1, 1, 1), 'dark': (0.02, 0.012, 0.01), 'hair': (0.16, 0.07, 0.03), 'hat': (0.05, 0.03, 0.02),
       'coat': (0.62, 0.36, 0.12), 'trim': (0.2, 0.09, 0.04), 'shirt': (0.86, 0.8, 0.66), 'trousers': (0.26, 0.15, 0.08),
       'belt': (0.08, 0.04, 0.02), 'gold': (0.95, 0.68, 0.18), 'boots': (0.12, 0.06, 0.03),
       'blade': (0.9, 0.92, 0.95), 'brass': (0.85, 0.6, 0.2), 'grip': (0.2, 0.1, 0.05)}
R = Rig('pirate:', COL)
SX, EL, WR, FY = 0.30, 1.25, 0.95, 0.93
h = 2.0
B = Body(dict(h=h, head=0.09,   # (pass 253) a bigger head: the card's young, cartoon proportions
              neck=0.02, hy=0.0, legs=0.45, shz=0.795, sw=0.15, chest=0.118, waist=0.09, hips=0.09, depth=0.74,
              hand=1.05, limb=0.62,   # (pass 428, the combo's judges: "mitten hands") a fist of a person's size, was 1.3
              fore=0.82, leg_r=0.62,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(0, -1, 0))},
              stance=0.075, feet={'r': P(-0.15, 0.06, 0.0), 'l': P(0.15, 0.06, 0.0)}), extra=(0.1, 0.1, 0, 0.1, 0.1, 0.1))
def F(name): return B.field(name)

# ---- the head: the card's young face, big eyes, a crooked grin; a mop of hair; the big tricorn --------------------------
B.head(dict(open=0.0, grin=0.75, brow=0.0, browh=1.45, eye=1.2, nose=0.8, gaze=(0.0, 0.0), jaw=0.9, ears=1.0))   # (pass 253) the card's clean, friendly face: a plain grin, big eyes
u = B.rh
hair = F('hair')
for az, zz, out in [(-95, 0.05, 1.0), (95, 0.05, 1.0), (-60, -0.1, 0.9), (60, -0.1, 0.9), (0, -0.2, 0.7), (-25, -0.15, 0.8), (25, -0.15, 0.8)]:
    # (pass 253) tufts at the sides and back only (az 180 is his face): the fringe's lumps hid his face like a mask
    a = math.radians(az); base = v3((math.sin(a) * 0.8 * u, math.cos(a) * 0.8 * u, B.hz + zz * u))
    d = nrm(v3((math.sin(a), math.cos(a), 0)) * out + v3((0, 0, -0.4 + 0.3 * zz)))
    hair.add(chain([base, base + d * 0.7 * u * 0.6, base + d * 0.7 * u + v3((0, 0, 0.1 * u))], [0.27 * u, 0.27 * u * 0.6, 0.02 * u], 0.05 * u), 0.08 * u)
hair.add(ellipsoid(v3((0, 0.3 * u, B.hz + 0.5 * u)), (0.88 * u, 0.75 * u, 0.55 * u)), 0.1 * u)   # the cap of hair under the hat, back off his brow (pass 253)
R.put('head', 'skin', surface(B.F['skin'], 620))
R.put('head', 'eye', surface(B.F['eye'], 140, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 260, 2, 1))
R.put('head', 'hair', surface(hair, 380))
J = dict(hz=B.hz, hu=u, s=h / 1.7, hy=B.hy)
R.put('head', 'hat', TP.tricorn(J, 'hat', scale=1.0, tilt=-0.2, lift=0.25))   # (pass 259, Aleix: "the pirate hat is too big and obnoxious") modest, sat down on his head; the card's big hat overruled
neck = F('neck'); neck.add(cone(P(0, 1.5, -0.005), P(0, 1.7, 0.0), 0.06, 0.052), 0.0)
R.put('neck', 'skin', surface(neck, 120))

# ---- the coat: one ochre mass from the shoulders to the shins, open down the front (shirt above the belt, trousers
# below), cut at the waist (chest above, spin below); solid, as Brann's (a shell's inside doubles the triangles)
coat = F('coat'); tr = B.torso_rows(0.016 * h); r0 = tr[1]
HEM = 0.1   # (pass 253) to the ankles, the card's
rows = [(HEM, r0[1] * 1.85, r0[2] * 1.6, -0.01), (0.55, r0[1] * 1.5, r0[2] * 1.36, -0.006), (0.8, r0[1] * 1.14, r0[2] * 1.14, 0.0)] + [r for r in tr if r[0] > 0.9]
coat.add(ellipse_loft(smooth_rows(rows), (P(-1.2, HEM - 0.02, 1.2), P(1.2, 2.0, -1.2))))
coat.add(ellipsoid((0, 0.004 * h, tr[-1][0] - 0.025 * h), (tr[-2][1] * 0.98, tr[-2][2] * 0.9, 0.05 * h)), 0.05 * h)
for s in (-1, 1): coat.add(sphere(P(s * SX * 1.1, 1.5, 0.0), 0.11), 0.08)   # (pass 428) his dad's shoulders, narrower: the arms read apart from the coat   # (pass 253) wider still: his dad's                                       # his dad's shoulders, wider than his                                      # round shoulders under the cloth
coat.add(ellipsoid(P(0, 1.58, -0.015), (0.13, 0.09, 0.11)), 0.04)                                                # the collar round the neck
TOPV, BELT = 1.56, 1.0
def opening(x, y, z):   # Blender space (z up, front at -y): a V from the collar to the belt, a slit widening to the hem
    upper = 0.03 + 0.09 * np.clip((TOPV - z) / (TOPV - BELT), 0, 1) ** 0.8
    lower = 0.03 + 0.11 * np.clip((BELT - z) / (BELT - HEM), 0, 1) ** 0.8
    w = np.where(z > BELT, upper, lower)
    return np.maximum(np.abs(x) - w, np.maximum(y + 0.07, z - TOPV))
coat.sub(Prim(opening, P(-0.3, HEM - 0.05, 0.6), P(0.3, TOPV + 0.02, -0.07)), 0.012)
# a vent up the back from the hem, the tails split (the back view is what a player sees most)
coat.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - (0.012 + 0.03 * np.clip((0.72 - z) / (0.72 - HEM), 0, 1)), np.maximum(0.05 - y, z - 0.72)), P(-0.2, HEM - 0.05, -0.05), P(0.2, 0.74, -0.6)), 0.01)
# dark lapels down the opening and a dark band at the hem: the coat's big mass in two bold colours (the cuffs' trim)
lap = F('lapel'); lap.a = (coat.a - 0.007).astype(np.float32)
lap.clip(Prim(lambda x, y, z: np.maximum(opening(x, y, z) - 0.045, y + 0.02), P(-1, 0, 1), P(1, 3, -1)))
col = F('collar'); col.add(cone(P(0, 1.54, -0.02), P(0, 1.68, -0.035), 0.115, 0.13), 0.0); col.sub(cone(P(0, 1.5, -0.02), P(0, 1.72, -0.035), 0.075, 0.095), 0.0)
col.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - 0.05, y + 0.06), P(-0.2, 1.4, 0.4), P(0.2, 1.8, 0.0)), 0.01)   # a standing collar, open at the throat
lap.merge(col, 0.01)
hb = F('hemband'); hb.a = (coat.a - 0.007).astype(np.float32)
hb.clip(Prim(lambda x, y, z: z - (HEM + 0.05), P(-1, 0, 1), P(1, 3, -1)))
ob = surface(coat, 2000, 12, 8)
up, down = cut(ob, P(0, BELT, 0), (0, 0, 1))
R.put('chest', 'coat', up); R.put('spin', 'coat', down)
ob = surface(lap, 500, 8, 6); up, down = cut(ob, P(0, BELT, 0), (0, 0, 1))
R.put('chest', 'trim', up); R.put('spin', 'trim', down)
R.put('spin', 'trim', surface(hb, 360, 8, 6))
shirt = F('shirt')   # the cream shirt in the V: the torso itself, a little under the coat
shirt.add(ellipse_loft(smooth_rows([r for r in B.torso_rows(0.006 * h) if r[0] > 0.9]), (P(-1, 0.95, 1), P(1, 1.7, -1))))
shirt.clip(Prim(lambda x, y, z: y + 0.03, P(-1, 0, 1), P(1, 2, -1)))
R.put('chest', 'shirt', surface(shirt, 260))
pan = F('panel')   # the trousers seen in the slit below the belt
pan.add(ellipse_loft(smooth_rows([(HEM + 0.02, r0[1] * 1.55, r0[2] * 1.38, -0.008), (0.65, r0[1] * 1.15, r0[2] * 1.1, -0.004), (0.98, r0[1] * 0.95, r0[2] * 0.95, 0.0)]),
                     (P(-1, HEM, 1), P(1, 1.0, -1))))
pan.clip(Prim(lambda x, y, z: y + 0.05, P(-1, 0, 1), P(1, 2, -1)))
R.put('spin', 'trousers', surface(pan, 260))
# the broad belt over the coat at the cut, with the big gold buckle in front
bt = F('belt'); brow = B.torso_rows(0.03 * h); bt.add(band(brow, BELT, 0.035))
R.put('spin', 'belt', surface(bt, 280))
rx, ry = (float(np.interp(BELT, [r[0] for r in brow], [r[i] for r in brow])) for i in (1, 2))
bk = F('buckle'); bk.add(rbox(v3((0, -ry - 0.006, BELT)), (0.055, 0.016, 0.042), rad=0.012))
bk.sub(rbox(v3((0, -ry - 0.025, BELT)), (0.03, 0.02, 0.02), rad=0.006), 0.004)
R.put('spin', 'gold', surface(bk, 120, 2, 1))

# ---- the arms: the coat's sleeves cut at the elbow, dark cuffs turned back, big mitten fists -----------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    # (pass 428, the combo's judges: "one hunched mass" at the game camera) the sleeves cut close, so an arm thrown out reads as
    # an arm; still his dad's coat (pass 253 had them baggy at 0.055 h)
    sl = F('sleeve' + k); B.arm(sl, k, 0.022 * h, to=0.7)
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.03)) + v3((side * 0.02, 0, 0)), 0.1), 0.06)   # (pass 253, a judge) puffed shoulders past his own
    ob = surface(sl, 520)
    ob2 = ob.copy(); ob2.data = ob.data.copy(); bpy.context.scene.collection.objects.link(ob2)
    upo, _ = cut(ob, P(side * SX, EL, 0), (0, 0, 1)); _, downo = cut(ob2, P(side * SX, EL + 0.07, 0), (0, 0, 1))
    R.put('arm' + bone, 'coat', upo); R.put('elbow' + bone, 'coat', downo)
    cf = F('cuff' + k); cf.add(cone(lerp(el, fs, 0.42), lerp(el, fs, 0.78), 0.075, 0.1), 0.01)   # (pass 428) turned back, not bells   # bell cuffs                        # big cuffs
    cf.sub(cone(lerp(el, fs, 0.6), lerp(el, fs, 0.8), 0.035, 0.045), 0.0)
    R.put('elbow' + bone, 'trim', surface(cf, 180))
    hand = F('hand' + k); B.arm(hand, k, 0.0, upper=False); B.fist(hand, k)
    hand.clip(Prim(lambda x, y, z: z - (EL - 0.15), P(-1, 0, 1), P(1, 3, -1)))
    R.put('elbow' + bone, 'skin', surface(hand, 380))

# ---- legs: trousers on the thighs (hips' bones), knee boots with a turned cuff (knees' bones) ----------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    th = F('thigh' + k); B.leg(th, k, 0.004 * h, to=0.55)
    R.put('leg' + bone, 'trousers', surface(th, 220))
    bo = F('boot' + k); B.boot(bo, k, top=0.95, size=1.25, cuff=0.012 * h)
    bo.clip(Prim(lambda x, y, z: z - 0.47, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'boots', surface(bo, 380))

# ---- the cutlass (weapon bone), on the right fist's frame -------------------------------------------------------------
c, a, fd, palm = B.grip['r']; s = B.hs['r']
def Wv(p): return tuple(float(x) for x in p)
R.put('weapon', 'grip', TP.tube('grip', [Wv(c - a * 0.075 * s), Wv(c + a * 0.07 * s)], [0.017 * s, 0.016 * s], seg=12, subd=1))
R.put('weapon', 'brass', TP.revolve('brass', [(0, 0.018 * s), (0.018 * s, 0.013 * s), (0.022 * s, 0), (0.016 * s, -0.013 * s), (0, -0.018 * s)], c=Wv(c - a * 0.09 * s), axis=Wv(a), seg=16, subd=1))
b0 = c + a * 0.08 * s
R.put('weapon', 'brass', TP.revolve('brass', [(0, 0.009 * s), (0.042 * s, 0.007 * s), (0.054 * s, 0), (0.042 * s, -0.007 * s), (0, -0.009 * s)], c=Wv(b0), axis=Wv(a), seg=24, subd=1,
                                  deform=lambda ang, r, z: (r * 0.3 * math.cos(ang), 0)))   # the shell guard, an oval cup
bow = [b0 + fd * 0.03 * s]
for t in np.linspace(0.12, 0.88, 7):
    ang = math.pi * t; bow.append(c + a * math.cos(ang) * 0.08 * s + fd * (0.04 + 0.05 * math.sin(ang)) * s)
bow.append(c - a * 0.085 * s + fd * 0.015 * s)
R.put('weapon', 'brass', TP.tube('brass', [Wv(p) for p in bow], [0.01 * s] * len(bow), seg=8, subd=1))   # the knuckle bow round his fingers
L, wB, CURVE = 0.98, 0.08, 0.1   # (pass 259) broader and lighter: a thin blade read as a dark line; (pass 428, the judges: "the cutlass a short streak") longer, was 0.86
pts, wid = [], []
for i in range(14):
    t = i / 13; pts.append(Wv(b0 + a * L * t + fd * 0.004 - fd * CURVE * t * t))
    wid.append(wB * (0.85 + 0.35 * t) * (1 - t ** 6) + 0.003)   # (broad: a thin blade read as a wire at the game camera)
bl = TP.blade('blade', pts, wid, Wv(fd), thick=0.007, subd=1)
# (pass 428) turned outward by its own signed volume: the bake's normal recalc read the longer blade, a thin lens open at
# the tip, inside-out (tests/pirate-mesh.cjs)
import bmesh
bm = bmesh.new(); bm.from_mesh(bl.data)
if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
bm.to_mesh(bl.data); bm.free(); bl.data.update()
R.put('weapon', 'blade', bl, outward=False)

CAP = {'weapon': {'grip': 120, 'brass': 380, 'blade': 300}, 'head': {'hat': 560}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        each = max(60, cap // len(obs))
        for o in obs: decimate(o, each)
names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
