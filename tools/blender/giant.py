# Big Bertil, the Gaoler of Hook Rock (STORY.md 3, PLAN S4b): the world card's figure (docs/story/world/03-bertil.png)
# made the game's model by tools/blender/toon_rig.py: one rigid piece per bone of js/rig.js's skeleton at scale 1
# (MODEL_DEFS.bigBertil), named giant:<bone>__<slot> (the boss keeps his id, `giant`, and his file names: he was the
# Giant Skeleton, and this world has no undead). The game draws him 2.3x: 5 m to the top of his cap.
# Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# shoulders x +-SX, y 1.55, elbows y 1.25, wrists y .95; hips x +-.15, y .9, knees y .45.
# The look, the card's: a gentle giant of a gaoler, a big round head and a small proud smile under a navy peaked cap with
# a gold badge, a barrel of a body in a sky-blue tunic with one gold button, a brown belt with a gold buckle under the
# belly, navy shorts, big black boots. His right fist round a giant iron key (his club: the bow below the fist, the
# toothed bit at the far end); on his open left palm a black iron birdcage with his prisoners in stripes inside (the
# model's posture holds that forearm out, palm up, as the card does).
# The key (the weapon bone; its bow and bit flat across him, out to his right, so both read face-on): the old club's convention, so every key pose and hitbox holds: the shaft along +z through the
# right fist (x -SX, y FY), the bit at the far end. The cage and the open hand ride the left forearm (elbowL).
# The lamp (`lamp`, hidden until his second phase reveals it): the badge on his cap lit as Hook Rock's lighthouse.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- giant --export
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon, toon_rig): importlib.reload(m)
from sdf_sculpt import Grid, Field, v3, nrm, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim, frame
from toon import Body, lerp, smooth_rows
from toon_rig import P, Rig, surface, cut, band, decimate
from mathutils import Matrix, Vector
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.98, 0.62, 0.38), 'eye': (1, 1, 1), 'dark': (0.012, 0.008, 0.008), 'tunic': (0.32, 0.5, 0.92), 'navy': (0.05, 0.08, 0.3),
       'visor': (0.01, 0.01, 0.012), 'gold': (1.0, 0.72, 0.1), 'belt': (0.12, 0.04, 0.015), 'boots': (0.015, 0.012, 0.012),
       'key': (0.55, 0.58, 0.64), 'iron': (0.09, 0.1, 0.12), 'stripeW': (0.95, 0.95, 0.92), 'stripeB': (0.02, 0.02, 0.025), 'lamp': (1.0, 0.85, 0.3)}
R = Rig('giant:', COL)
SX, EL, WR, FY = 0.48, 1.25, 0.95, 0.9
h = 2.0
B = Body(dict(h=h, head=0.13, neck=-0.01, hy=0.02, legs=0.45, shz=0.795, sw=0.24, chest=0.21, waist=0.22, hips=0.19, depth=0.92, belly=1.0,
              hand=1.7, limb=1.75, fore=1.7, leg_r=1.55,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(1, 0, 0))},
              stance=0.0833, feet={'r': P(-0.16, 0.07, 0.0), 'l': P(0.16, 0.07, 0.0)}), extra=(0.25, 0.25, 0, 0.25, 0.25, 0.15))
def F(name): return B.field(name)
def small(name, lo, hi, vox=0.006):
    """A field on its own small grid (game-space box lo..hi), so a prop never costs a whole-body grid."""
    a, b = P(*lo), P(*hi)
    return Field(Grid(np.minimum(a, b), np.maximum(a, b), vox), name)

# ---- the head: big and round, a small proud smile, a bulb of a nose -----------------------------------------------------
B.head(dict(open=1.0, grin=1.0, brow=0.0, browh=0.75, eye=0.9, nose=1.25, jaw=1.12, gaze=(0.0, 0.0), ears=1.1, chin=0.3))
u = B.rh; hy = B.hy; hz = B.hz
B.F['skin'].add(ellipsoid(v3((0, hy - 0.1 * u, hz - 0.4 * u)), (0.95 * u, 0.6 * u, 0.55 * u)), 0.3 * u)   # round cheeks, a child's, behind the smile
R.put('head', 'skin', surface(B.F['skin'], 820))
R.put('head', 'eye', surface(B.F['eye'], 160, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 300, 2, 1))
# the peaked cap: a wide flat navy crown tipped a little back, a band, a black visor low over the eyes, a gold badge
cy = hy + 0.06 * u
R.put('head', 'navy', TP.revolve('navy', [(0.0, 1.0 * u), (0.9 * u, 0.98 * u), (1.18 * u, 0.9 * u), (1.2 * u, 0.78 * u), (1.0 * u, 0.62 * u),
                                          (0.93 * u, 0.55 * u), (0.94 * u, 0.3 * u), (0.0, 0.3 * u)], c=(0, cy, hz + 0.2 * u), seg=40, subd=1))
vz = hz + 0.5 * u
vs = small('visor', (-0.4, 1.7, -0.1), (0.4, 2.0, 0.6), 0.005)
def visor(x, y, z):   # a half-disc out the front, dipping toward its edge
    r = np.sqrt(x * x + (y - cy) ** 2); front = y - cy + 0.55 * u
    return np.maximum(np.maximum(r - 1.15 * u, np.abs(z - (vz - 0.12 * np.maximum(0, -(y - cy) - 0.6 * u))) - 0.035 * u), front)
vs.add(Prim(visor, v3((-1.5 * u, cy - 1.5 * u, vz - 0.4 * u)), v3((1.5 * u, cy + 0.2, vz + 0.2 * u))))
R.put('head', 'visor', surface(vs, 220, 4, 2))
bc = v3((0, cy - 0.99 * u, hz + 0.68 * u))   # the badge on the crown's front
R.put('head', 'gold', TP.revolve('gold', [(0.0, 0.05 * u), (0.2 * u, 0.04 * u), (0.24 * u, 0.0), (0.2 * u, -0.04 * u), (0.0, -0.05 * u)], c=tuple(bc), axis=(0, -1, 0.15), seg=18, subd=1))
R.put('head', 'lamp', TP.revolve('lamp', [(0.0, 0.2 * u), (0.22 * u, 0.17 * u), (0.34 * u, 0.06 * u), (0.36 * u, 0.0), (0.0, -0.01 * u)], c=tuple(bc + v3((0, -0.03 * u, 0))), axis=(0, -1, 0.15), seg=18, subd=1))   # lit: a lamp bigger than the badge, seen at the game camera
neck = F('neck'); neck.add(cone(P(0, 1.5, -0.01), P(0, 1.7, 0.0), 0.2, 0.19), 0.0)
R.put('neck', 'skin', surface(neck, 120))

# ---- the tunic: one round sky-blue barrel from the big shoulders to the hips, cut at the waist ------------------------
tun = F('tunic'); tr = B.torso_rows(0.02 * h); r0 = tr[1]
HEM = 0.7
rows = [(HEM, r0[1] * 1.12, r0[2] * 1.1, 0.0), (0.82, r0[1] * 1.15, r0[2] * 1.12, -0.01)] + [r for r in tr if r[0] > 0.95]
tun.add(ellipse_loft(smooth_rows(rows), (P(-1.2, HEM - 0.02, 1.2), P(1.2, 2.0, -1.2))))
tun.add(ellipsoid(P(0, 1.22, 0.06), (0.5, 0.4, 0.44)), 0.12)                                  # the barrel: a belly as wide as he is
tun.add(ellipsoid(P(0, 1.5, -0.02), (0.44, 0.18, 0.3)), 0.12)                                 # the shoulders' dome
for s in (-1, 1): tun.add(sphere(P(s * SX * 0.9, 1.5, -0.01), 0.2), 0.12)                      # big round shoulders under the cloth
ob = surface(tun, 2300, 12, 8)
up, down = cut(ob, P(0, 1.0, 0), (0, 0, 1))
R.put('chest', 'tunic', up); R.put('spin', 'tunic', down)
R.put('chest', 'gold', TP.revolve('gold', [(0.0, 0.035), (0.045, 0.03), (0.055, 0.0), (0.0, -0.01)], c=tuple(P(0, 1.36, 0.5)), axis=(0, -1, 0.2), seg=16, subd=1))   # the one button
# the belt under the belly, on the waist's cut (a bend there opens nothing you see), a big gold buckle
belt = tun.copy('belt'); belt.a = belt.a - 0.022   # the tunic's own surface grown a little, so the belt never sinks into the belly
belt.clip(Prim(lambda x, y, z: np.abs(z - 1.0) - 0.045, P(-1, 0.9, 1), P(1, 1.1, -1)))
rows = smooth_rows(rows)
R.put('spin', 'belt', surface(belt, 300, 16, 8))
bkc = small('buckle', (-0.2, 0.85, 0.2), (0.2, 1.15, 0.7), 0.004)
zf = float(np.interp(1.0, [r[0] for r in rows], [r[2] for r in rows])) + 0.03
bkc.add(rbox(P(0, 1.0, 0.475), (0.11, 0.025, 0.07), rad=0.016))
R.put('spin', 'gold', surface(bkc, 120, 4, 2))

# ---- the arms: thick sky-blue sleeves cut at the elbow; a fist round the key, an open palm for the cage --------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k)
    B.arm(sl, k, 0.02 * h, to=0.7)
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.03)), 0.19), 0.1)                                       # the shoulder, round under the cloth
    sl.add(cone(lerp(el, fs, 0.48), lerp(el, fs, 0.66), 0.14, 0.15), 0.02)                      # the cuff
    ob = surface(sl, 560)
    ob2 = ob.copy(); ob2.data = ob.data.copy(); bpy.context.scene.collection.objects.link(ob2)
    up, _ = cut(ob, P(side * SX, EL, 0), (0, 0, 1)); _, down = cut(ob2, P(side * SX, EL + 0.08, 0), (0, 0, 1))
    R.put('arm' + bone, 'tunic', up); R.put('elbow' + bone, 'tunic', down)
hand = F('handr'); B.arm(hand, 'r', 0.0, upper=False); B.fist(hand, 'r')
hand.clip(Prim(lambda x, y, z: z - (EL - 0.17), P(-1, 0, 1), P(1, 3, -1)))
R.put('elbowR', 'skin', surface(hand, 520))
hand = F('handl'); B.arm(hand, 'l', 0.0, upper=False); c, ha, hf, hp = B.mitten(hand, 'l', spread=0.02)
hand.clip(Prim(lambda x, y, z: z - (EL - 0.17), P(-1, 0, 1), P(1, 3, -1)))
R.put('elbowL', 'skin', surface(hand, 480))

# ---- the cage on his left palm (elbowL; sculpted in the rest pose: the palm faces forward, the cage's up is game +z) ----
U = v3((0, -1, 0)); X = v3((1, 0, 0)); Y = np.cross(U, X)   # the cage's frame: up (out of the palm), across, along the fingers
s = B.hs['l']
base = c + hf * 0.02 * s + U * 0.03 * s
def C(x, y, up): return base + X * x + Y * y + U * up
CR, CH, TOP = 0.3, 0.42, 0.58
def cring(role, at, prof): return TP.revolve(role, prof, c=tuple(C(0, 0, at)), axis=tuple(U), seg=28, subd=1)
R.put('elbowL', 'iron', cring('iron', 0.0, [(0.0, 0.06), (CR + 0.025, 0.06), (CR + 0.04, 0.03), (CR + 0.025, 0.0), (0.0, 0.0)]))     # the floor
R.put('elbowL', 'iron', cring('iron', CH, [(CR - 0.004, 0.032), (CR + 0.022, 0.028), (CR + 0.024, -0.028), (CR - 0.004, -0.032)]))    # the band at the top of the bars
NB = 14
for i in range(NB):
    a = math.tau * (i + 0.5) / NB; ca, sa = math.cos(a), math.sin(a)
    pts = [C(CR * ca, CR * sa, 0.04), C(CR * ca, CR * sa, CH), C(CR * 0.8 * ca, CR * 0.8 * sa, CH + 0.06), C(CR * 0.45 * ca, CR * 0.45 * sa, TOP - 0.02), C(0.02 * ca, 0.02 * sa, TOP)]
    R.put('elbowL', 'iron', TP.tube('iron', [tuple(p) for p in pts], [0.02, 0.02, 0.019, 0.017, 0.015], seg=6, subd=0))
ring = [tuple(C(0.1 * math.sin(t), 0.0, TOP + 0.085 - 0.1 * math.cos(t))) for t in np.linspace(0.35, math.tau - 0.35, 14)]
R.put('elbowL', 'iron', TP.tube('iron', ring, [0.03] * 14, seg=8, subd=0))                                                          # the ring on top
# his prisoners, two small figures in stripes holding the bars (the story's: "proud of his collection")
for j, (px, py, lean) in enumerate(((-0.1, -0.04, 0.15), (0.11, 0.05, -0.1))):
    o = C(px, py, 0.06)
    def at(up, dx=0.0): return tuple(o + U * up * 1.35 + X * (dx * 1.35 + lean * up * 1.35))
    for k2, (z0, z1) in enumerate(((0.0, 0.04), (0.04, 0.075), (0.075, 0.11), (0.11, 0.145), (0.145, 0.175))):
        role = 'stripeB' if k2 % 2 == 0 else 'stripeW'
        rr = 0.034 if k2 > 1 else 0.028
        R.put('elbowL', role, TP.revolve(role, [(0.0, z1), (rr, z1), (rr, z0), (0.0, z0)], c=at(0.0), axis=tuple(nrm(U + X * lean)), seg=10, subd=0))
    R.put('elbowL', 'skin', TP.revolve('skin', [(0.0, 0.062), (0.026, 0.05), (0.032, 0.03), (0.024, 0.008), (0.0, 0.0)], c=at(0.17), axis=tuple(nrm(U + X * lean)), seg=10, subd=0))
    for sd in (-1, 1):   # an arm up to the bars
        R.put('elbowL', 'stripeW', TP.tube('stripeW', [at(0.15, sd * 0.03), at(0.2, sd * 0.07), at(0.24, sd * 0.08)], [0.014, 0.012, 0.011], seg=6, subd=0))

# ---- legs: navy shorts to the knee (thighs on the hips' bones), big black boots (the knees' bones) -------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    th = F('thigh' + k); B.leg(th, k, 0.05 * h, to=0.5)
    th.add(sphere(B.hipj[k] + v3((0, 0, 0.02)), 0.2), 0.08)
    R.put('leg' + bone, 'navy', surface(th, 320))
    sh = F('shin' + k); B.leg(sh, k, 0.02 * h, frm=0.46, to=0.58)
    R.put('knee' + bone, 'skin', surface(sh, 140))
    bt = F('boot' + k); B.boot(bt, k, top=0.95, size=1.75, cuff=0.012 * h)
    bt.clip(Prim(lambda x, y, z: z - 0.43, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'boots', surface(bt, 420))
seat = F('seat')   # the shorts' seat under the tunic's hem
seat.add(ellipse_loft(smooth_rows([(0.62, r0[1] * 1.0, r0[2] * 0.95, 0.0), (0.76, r0[1] * 1.05, r0[2] * 1.0, 0.0), (0.9, r0[1] * 1.0, r0[2] * 0.98, 0.0)]),
                      (P(-1, 0.6, 1), P(1, 0.92, -1))))
R.put('spin', 'navy', surface(seat, 360))

# ---- the key (the weapon bone): the shaft along +z through the right fist, the bow behind it, the bit at the end -------
KX, KY = -SX, FY
def W(zz, dy=0.0, dx=0.0): return P(KX + dx, KY + dy, zz)
SH0, SH1 = -0.42, 1.38
R.put('weapon', 'key', TP.tube('key', [tuple(W(z)) for z in np.linspace(SH0, SH1, 8)], [0.068] * 8, seg=14, subd=1))
for zz in (1.02, 0.22, -0.32):   # collars along the shaft
    R.put('weapon', 'key', TP.revolve('key', [(0.068, 0.035), (0.095, 0.02), (0.095, -0.02), (0.068, -0.035)], c=tuple(W(zz)), axis=tuple(P(0, 0, 1)), seg=16, subd=1))
bow = [tuple(W(-0.64 - 0.22 * math.cos(t), dx=0.22 * math.sin(t))) for t in np.linspace(0, math.tau, 24)]   # the bow: a big round ring well behind the fist
R.put('weapon', 'key', TP.tube('key', bow, [0.075] * 24, seg=10, subd=1))
bit = small('bit', (KX - 0.6, KY - 0.15, 0.9), (KX + 0.15, KY + 0.15, 1.55), 0.005)
bit.add(rbox(W(1.2, dx=-0.1), (0.12, 0.05, 0.2), rad=0.03), 0.0)                        # the bit's plate off the shaft
for zz, dy in ((1.06, 0.26), (1.2, 0.3), (1.34, 0.24)):                                    # its three squared teeth, apart: a key's, not a bone's knobs
    bit.add(rbox(W(zz, dx=-dy), (0.1, 0.055, 0.05), rad=0.012), 0.006)
bit.add(cone(W(SH1 - 0.03), W(SH1 + 0.04), 0.085, 0.075), 0.01)                           # a flat collar at the tip
R.put('weapon', 'key', surface(bit, 700, 4, 2))

CAP = {'weapon': {'key': 1200}, 'elbowL': {'iron': 1700, 'stripeW': 260, 'stripeB': 220, 'skin': 600}, 'head': {'navy': 500, 'gold': 80, 'lamp': 60}, 'chest': {'gold': 140}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        tot = sum(toon_rig.tris(o) for o in obs)
        if tot > cap:
            for o in obs: decimate(o, max(16, int(cap * toon_rig.tris(o) / tot)))
names = R.bake()
result = toon_rig.report(names)
result['slots'] = {n.split(':')[1]: toon_rig.tris(bpy.data.objects[n]) for n in names}
result['head_top'] = round(float(hz + 1.0 * u + 0.2 * u), 3)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
