# The Antlered Hunger of Mosshorn (STORY.md 2, PLAN S4b): the world card's moss stag (docs/story/world/02-antlered_hunger.png)
# made the game's model, one rigid piece per bone of js/rig.js's skeleton at scale 1 (MODEL_DEFS.antleredHunger), named
# hunger:<bone>__<slot>; the game draws it 2.3x (scale 2.3, bulk 1): 5 m to the antler tips.
#
# The look, the card's: a starving stag on four long legs, a brown hide with its ribs showing down each flank, a bright
# moss mantle over its back and rump, a bare white skull for a face with big yellow eyes, two long white antlers spread
# wide, a red and a blue pirate hat hung on their tines (the crews it ate). Its weapons, kept from the old fight: the
# forefeet are bone-white cloven claw-hooves (the rakes, the pound), and the antlers (the hook, the charge).
#
# Sculpted in its STANCE: the model's `posture` (chest pitched .72 forward, the forelegs reaching down before it, the neck
# and skull carried forward) applied to the bones here as the game applies it, every piece shaped where the card puts it,
# then carried back into its bone's rest frame (rest @ posed^-1), so the game's posture puts it back. A key pose turns
# each piece about its own joint: the neck and skull ride the head bone (the hook dips them, the charge levels the antlers),
# the barrel the chest (the rear lifts it), the rump the hips. Each joint is a ball both pieces share, so no turn opens it.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hunger --export
import math, importlib
import bpy
import numpy as np
import toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon_rig): importlib.reload(m)
from sdf_sculpt import Grid, Field, v3, sphere, ellipsoid, cone, chain, noise, Prim
from toon_rig import P, Rig, surface, decimate
from mathutils import Matrix, Vector
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'hide': (0.36, 0.22, 0.13), 'rib': (0.72, 0.55, 0.36), 'moss': (0.3, 0.72, 0.16), 'bone': (0.93, 0.9, 0.82), 'hoof': (0.06, 0.04, 0.03),
       'eye': (1.0, 0.92, 0.3), 'dark': (0.02, 0.012, 0.01), 'hatRed': (0.85, 0.2, 0.1), 'hatBlue': (0.12, 0.32, 0.85), 'trim': (0.95, 0.78, 0.3)}
for i in range(1, 7): COL[f'mark{i}'] = (0.8, 1.0, 0.3)
R = Rig('hunger:', COL)

# ---- the skeleton, posed as the game poses it (js/bodykit.js boneSpec; MODEL_DEFS.antleredHunger) ------------------------
SXH, ARM = 0.40, 1.35
SPEC = [('spin', 'tip', (0, 0.95, 0)), ('chest', 'spin', (0, 0.05, 0)), ('neck', 'chest', (0, 0.62, 0)), ('head', 'neck', (0, 0.07, 0)),
        ('legL', 'spin', (0.15, -0.05, 0)), ('legR', 'spin', (-0.15, -0.05, 0)), ('kneeL', 'legL', (0, -0.45, 0)), ('kneeR', 'legR', (0, -0.45, 0)),
        ('armL', 'chest', (SXH, 0.55, 0)), ('armR', 'chest', (-SXH, 0.55, 0)), ('elbowL', 'armL', (0, -0.3 * ARM, 0)), ('elbowR', 'armR', (0, -0.3 * ARM, 0))]
POSTURE = {'chest': (0.72, 0, 0), 'neck': (0.1, 0, 0), 'head': (-0.62, 0, 0), 'armL': (-0.6, 0, -0.26), 'armR': (-0.6, 0, 0.26), 'elbowL': (-0.42, 0, 0), 'elbowR': (-0.42, 0, 0)}
def euler(r):   # three.js Euler XYZ: Rx @ Ry @ Rz
    a, b, c = r
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return X @ Y @ Z
def T(at, rot=None):
    M = np.eye(4); M[:3, 3] = at
    if rot is not None: M[:3, :3] = rot
    return M
posed, rest = {'tip': np.eye(4)}, {'tip': np.eye(4)}
for name, parent, at in SPEC:
    posed[name] = posed[parent] @ T(at, euler(POSTURE.get(name, (0, 0, 0))))
    rest[name] = rest[parent] @ T(at)
def J(b): return posed[b][:3, 3]   # a joint's place in the stance (game x left, y up, z forward)
C4 = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], dtype=float)   # game to Blender (x, -z, y)
def home(bone, ob):
    """A piece shaped in the stance, carried into its bone's rest frame."""
    if ob is None: return None
    M = C4 @ rest[bone] @ np.linalg.inv(posed[bone]) @ np.linalg.inv(C4)
    ob.data.transform(Matrix(M.tolist())); ob.data.update(); return ob
def put(bone, slot, ob): R.put(bone, slot, home(bone, ob))
def G(x, y, z): return P(x, y, z)   # a game point in Blender space

def field(name, lo, hi, vox=0.0075):
    """A field on its own small grid (game-space box lo..hi), so pieces never fuse and memory stays small."""
    a, b = P(*lo), P(*hi)
    return Field(Grid(np.minimum(a, b), np.maximum(a, b), vox), name)
def rot_y(deg): return math.radians(deg)

# Joints in the stance (printed in the result for the model's tells)
SH = {s: J('arm' + s) for s in 'LR'}; EL = {s: J('elbow' + s) for s in 'LR'}
WR = {s: posed['elbow' + s] @ np.array([0, -0.3 * ARM, 0, 1]) for s in 'LR'}
HIP = {s: J('leg' + s) for s in 'LR'}; KN = {s: J('knee' + s) for s in 'LR'}
NECK, HEAD, CHEST = J('neck'), J('head'), J('chest')

# ---- the barrel: a deep starved ribcage, ribs down each flank, a tucked waist (chest bone) -------------------------------
f = field('hideChest', (-0.5, 0.78, -0.35), (0.5, 1.72, 0.9))
f.add(ellipsoid(G(0, 1.24, 0.26), (0.28, 0.38, 0.27)), 0.0)        # Blender radii: (x, game z, game y)
f.add(ellipsoid(G(0, 1.42, 0.32), (0.2, 0.24, 0.13)), 0.1)          # the withers' hump
f.add(ellipsoid(G(0, 1.13, 0.54), (0.16, 0.14, 0.18)), 0.12)          # the brisket, before the forelegs
for s in (-1, 1):
    f.add(ellipsoid(G(s * 0.26, 1.3, 0.38), (0.09, 0.15, 0.18)), 0.1)   # the shoulder blades the forelegs hang from
    f.add(sphere(G(s * 0.33, 1.38, 0.36), 0.08), 0.08)                   # the shoulder the foreleg comes out of
f.add(cone(G(0, 1.22, 0.08), G(0, 1.2, -0.12), 0.21, 0.19), 0.12)       # the starved waist, into the rump's ball
f.add(sphere(G(*NECK) + G(0, -0.03, 0.0) - G(0, 0, 0), 0.16), 0.1)     # the neck's root, a ball round its joint
put('chest', 'hide', surface(f, 1100))
# the ribs: five pale ridges down each flank, from under the moss to the belly, arched round the barrel
rb = field('rib', (-0.5, 0.85, -0.2), (0.5, 1.55, 0.7), 0.006)
for s in (-1, 1):
    for i, zz in enumerate((0.5, 0.4, 0.3, 0.2, 0.1)):
        pts = []
        q = math.sqrt(max(0.0, 1 - ((zz - 0.26) / 0.38) ** 2))  # the barrel's section there
        for k in range(6):
            th = math.radians(42 + k * 21)                          # from high on the side to under the belly
            pts.append(G(s * 0.28 * q * math.sin(th) * 1.06, 1.24 + 0.27 * q * math.cos(th) * 1.06, zz - 0.025 * k))
        rb.add(chain(pts, [0.03, 0.038, 0.038, 0.034, 0.026, 0.012], 0.02), 0.0)
put('chest', 'rib', surface(rb, 600))

# ---- the rump: a big round haunch round the hips' joint (spin bone), a short tail ---------------------------------------
f = field('hideSpin', (-0.5, 0.62, -0.62), (0.5, 1.55, 0.32))
f.add(ellipsoid(G(0, 1.13, -0.16), (0.27, 0.29, 0.25)), 0.0)
f.add(sphere(G(*CHEST), 0.2), 0.12)                                  # the joint ball the barrel turns in
for s in (-1, 1):
    f.add(ellipsoid(G(s * 0.17, 0.98, -0.1), (0.14, 0.2, 0.24)), 0.1)   # the haunches over the hind legs
f.add(chain([G(0, 1.25, -0.4), G(0, 1.16, -0.5), G(0, 1.02, -0.52)], [0.07, 0.06, 0.03], 0.03), 0.05)   # the tail
put('spin', 'hide', surface(f, 800))

# ---- the moss: one bright mantle over the back, tufted on the rump as the card (chest and spin bones) --------------------
def mantle(name, centres, lo, hi, tufts):
    m = field(name, lo, hi)
    for c, r in centres: m.add(ellipsoid(G(*c), r), 0.08)
    for c, r in tufts: m.add(sphere(G(*c), r), 0.05)
    m.disp(lambda x, y, z: -0.018 * noise(x, y, z, 9.0, 3), (np.minimum(P(*lo), P(*hi)), np.maximum(P(*lo), P(*hi))))
    return m
m = mantle('mossChest', [((0, 1.44, 0.24), (0.24, 0.3, 0.13)), ((0, 1.49, 0.36), (0.17, 0.17, 0.1))], (-0.45, 1.2, -0.25), (0.45, 1.7, 0.7),
           [((0.1, 1.54, 0.3), 0.07), ((-0.08, 1.55, 0.18), 0.075), ((0.0, 1.53, 0.05), 0.07), ((-0.12, 1.5, 0.42), 0.06), ((0.13, 1.5, 0.12), 0.06)])
m.clip(Prim(lambda x, y, z: (1.33 - z), P(-1, -1, 0), P(1, 1, 3)), 0.03)   # only over the back
put('chest', 'moss', surface(m, 600))
m = mantle('mossSpin', [((0, 1.3, -0.17), (0.25, 0.27, 0.13))], (-0.45, 1.05, -0.6), (0.45, 1.62, 0.25),
           [((0.06, 1.44, -0.16), 0.12), ((-0.1, 1.41, -0.04), 0.08), ((0.12, 1.38, -0.32), 0.07), ((-0.06, 1.4, -0.33), 0.075)])
m.clip(Prim(lambda x, y, z: (1.2 - z), P(-1, -1, 0), P(1, 1, 3)), 0.03)
put('spin', 'moss', surface(m, 550))

# ---- the forelegs: shoulder to elbow (arm bones); elbow, knee, cannon and the claw-hoof (elbow bones) --------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = SH[k], EL[k], WR[k][:3]
    x0 = s * 0.31
    f = field('upper' + k, (x0 - 0.3, 0.75, -0.05), (x0 + 0.3, 1.6, 0.75))
    f.add(sphere(G(*sh), 0.085), 0.0)                                                         # the shoulder ball
    f.add(cone(G(*sh), G(*el), 0.085, 0.07), 0.05)
    f.add(sphere(G(*el), 0.075), 0.04)                                                        # the elbow ball it turns in
    put('arm' + k, 'hide', surface(f, 380))
    fet = np.array([wr[0], 0.14, wr[2] + 0.02])
    f = field('fore' + k, (x0 - 0.3, -0.05, -0.05), (x0 + 0.3, 1.2, 0.85))
    f.add(sphere(G(*el), 0.075), 0.0)
    f.add(cone(G(*el), G(*wr), 0.072, 0.056), 0.05)
    f.add(sphere(G(*wr), 0.07), 0.03)                                                         # the knobbly knee
    f.add(cone(G(*wr), G(*fet), 0.054, 0.044), 0.03)
    f.add(sphere(G(*fet), 0.056), 0.03)                                                       # the fetlock
    put('elbow' + k, 'hide', surface(f, 500))
    # the claw-hoof: two long curved bone-white talons, split, hooked forward and down (its weapon: the rakes, the pound)
    c = field('claw' + k, (wr[0] - 0.25, -0.05, wr[2] - 0.15), (wr[0] + 0.25, 0.35, wr[2] + 0.45), 0.005)
    c.add(ellipsoid(G(fet[0], 0.07, fet[2] + 0.02), (0.085, 0.08, 0.07)), 0.0)             # the hoof's heel
    for t in (-1, 1):
        b = np.array([fet[0] + t * 0.045, 0.07, fet[2] + 0.05])
        c.add(chain([G(*b), G(b[0] + t * 0.02, 0.07, b[2] + 0.1), G(b[0] + t * 0.03, 0.03, b[2] + 0.2), G(b[0] + t * 0.03, -0.01, b[2] + 0.27)],
                    [0.055, 0.045, 0.026, 0.006], 0.03), 0.04)
    for t in (-1, 1):   # the dewclaws behind
        b = np.array([fet[0] + t * 0.04, 0.17, fet[2] - 0.04])
        c.add(chain([G(*b), G(b[0], 0.1, b[2] - 0.07)], [0.025, 0.006]), 0.01)
    put('elbow' + k, 'bone', surface(c, 360, 4, 2))

# ---- the hind legs: a thick thigh (leg bones); the hock back, the long cannon, a dark hoof (knee bones) ------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = HIP[k], KN[k]
    x = s * 0.17
    stifle = np.array([x, 0.5, 0.08]); hock = np.array([x, 0.33, -0.16]); fet = np.array([x, 0.12, -0.1]); toe = np.array([x, 0.0, -0.04])
    f = field('thigh' + k, (x - 0.3, 0.3, -0.45), (x + 0.3, 1.2, 0.35))
    f.add(ellipsoid(G(x, 0.84, -0.06), (0.14, 0.2, 0.22)), 0.0)                              # the ham
    f.add(cone(G(x, 0.9, -0.04), G(*stifle), 0.15, 0.09), 0.1)
    f.add(sphere(G(*kn), 0.095), 0.05)                                                         # the stifle's ball round the knee joint
    put('leg' + k, 'hide', surface(f, 420))
    f = field('shin' + k, (x - 0.25, -0.05, -0.4), (x + 0.25, 0.65, 0.3))
    f.add(sphere(G(*kn), 0.095), 0.0)
    f.add(cone(G(*kn), G(*hock), 0.09, 0.06), 0.04)
    f.add(sphere(G(*hock), 0.066), 0.03)                                                       # the hock's point
    f.add(cone(G(*hock), G(*fet), 0.058, 0.048), 0.03)
    f.add(sphere(G(*fet), 0.058), 0.03)
    put('knee' + k, 'hide', surface(f, 420))
    hf = field('hoof' + k, (x - 0.2, -0.05, -0.3), (x + 0.2, 0.25, 0.25), 0.005)
    hf.add(cone(G(fet[0], 0.11, fet[2]), G(toe[0], 0.025, toe[2] + 0.06), 0.06, 0.07), 0.0)
    hf.clip(Prim(lambda xx, yy, zz: -zz - 0.0, P(-1, -1, -0.2), P(1, 1, 1)))               # flat on the floor
    put('knee' + k, 'hoof', surface(hf, 260, 4, 2))

# ---- the neck and the skull, carried forward (head bone); a collar round the neck's joint (neck bone) --------------------
f = field('collar', (-0.35, 1.15, 0.15), (0.35, 1.8, 0.8))
f.add(sphere(G(*NECK), 0.17), 0.0)
f.add(sphere(G(*HEAD), 0.15), 0.08)
put('neck', 'hide', surface(f, 300))
SK = np.array([0.0, 1.5, 0.86])   # the skull's centre
f = field('neckHide', (-0.5, 1.1, 0.2), (0.5, 1.9, 1.0))
f.add(sphere(G(*HEAD), 0.15), 0.0)
f.add(cone(G(*HEAD), G(0, 1.5, 0.73), 0.15, 0.115), 0.08)
for s in (-1, 1):   # the ears, out sideways behind the skull
    f.add(chain([G(s * 0.12, 1.57, 0.74), G(s * 0.27, 1.63, 0.7), G(s * 0.38, 1.64, 0.66)], [0.04, 0.05, 0.014], 0.02), 0.03)
put('head', 'hide', surface(f, 650))
sk = field('skull', (-0.3, 1.25, 0.6), (0.3, 1.8, 1.25), 0.0045)
sk.add(ellipsoid(G(*SK), (0.125, 0.13, 0.12)), 0.0)                                 # the cranium
sk.add(cone(G(0, 1.49, 0.9), G(0, 1.41, 1.1), 0.09, 0.05), 0.06)                     # the muzzle, forward and a little down
for s in (-1, 1):
    sk.add(ellipsoid(G(s * 0.085, 1.51, 0.93), (0.055, 0.05, 0.05)), 0.03)          # the cheekbones round the sockets
SOCK = [np.array([s * 0.07, 1.535, 0.965]) for s in (-1, 1)]
for c in SOCK: sk.sub(sphere(G(*c), 0.052), 0.012)
sk.sub(ellipsoid(G(0, 1.405, 1.13), (0.03, 0.03, 0.022)), 0.01)                      # the nose hole
def big(ob):   # the skull is the face a player knows it by: drawn larger than life about its centre
    ob.data.transform(Matrix.Translation(Vector(G(*SK))) @ Matrix.Scale(1.6, 4) @ Matrix.Translation(-Vector(G(*SK)))); ob.data.update(); return ob
put('head', 'bone', big(surface(sk, 1100)))
ey = field('eyes', (-0.2, 1.4, 0.85), (0.2, 1.65, 1.05), 0.004)
for c in SOCK: ey.add(sphere(G(*(c + np.array([0, 0, -0.006]))), 0.045))
put('head', 'eye', big(surface(ey, 240, 2, 1)))
dk = field('dark', (-0.2, 1.3, 0.85), (0.2, 1.6, 1.2), 0.004)
for c in SOCK: dk.add(sphere(G(*(c + np.array([0, 0, -0.024]))), 0.048))          # the dark round each eye in its socket
dk.add(ellipsoid(G(0, 1.405, 1.125), (0.03, 0.022, 0.022)), 0.0)
put('head', 'dark', big(surface(dk, 200, 2, 1)))

# ---- the antlers: two long white beams spread wide, tines near the top, a hat hung on each --------------------------------
ANT = {}
for s in (-1, 1):
    beam = [np.array(p) for p in ((s * 0.07, 1.64, 0.84), (s * 0.22, 1.86, 0.8), (s * 0.42, 2.08, 0.74), (s * 0.62, 2.28, 0.68), (s * 0.8, 2.45, 0.64))]
    ANT[s] = beam
    put('head', 'bone', TP.tube('bone', [G(*p) for p in beam], [0.062, 0.052, 0.042, 0.03, 0.01], seg=14, subd=1))
    for i, d, L in ((1, (s * 0.05, 0.3, 0.35), 0.18), (3, (-s * 0.25, 0.75, 0.1), 0.24), (3, (s * 0.3, 0.55, 0.45), 0.17)):
        b = beam[i]; t = b + np.array(d) / np.linalg.norm(d) * L; mid = (b + t) / 2 + np.array([0, 0.02, 0])
        put('head', 'bone', TP.tube('bone', [G(*b), G(*mid), G(*t)], [0.032, 0.02, 0.006], seg=10, subd=1))
# The hats (STORY.md 2: "pirates are what it eats, their hats hang on its antlers"): a red tricorn on one, a blue on the
# other, big enough to read at the game's camera, each pushed down a beam so its tine pokes through the crown.
def hat(slot, at, tilt, turn):
    ob = TP.tricorn({'hz': 0.0, 'hu': 0.12, 's': 2.6, 'hy': 0.0}, slot, scale=1.3, tilt=0.0, lift=0.0)
    M = Matrix.Translation(Vector(G(*at))) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Rotation(0.55, 4, 'X') @ Matrix.Rotation(tilt, 4, 'Y')   # the crown tipped toward you
    ob.data.transform(M); ob.data.update(); return ob
put('head', 'hatRed', hat('hatRed', ANT[1][2] + np.array([0.0, -0.08, 0.0]), -0.2, 0.5))
put('head', 'hatBlue', hat('hatBlue', ANT[-1][3] + np.array([0.0, -0.08, 0.0]), 0.2, -0.5))
# The marks (pass 77, the learning): a glowing mushroom sprouts on each antler for each move it has learned, from the skull
# out to the tips (the def's `marks`, js/finale.js), each its own glow slot, hidden until lit.
MARK_AT = [(0, 0.6), (1, 0.4), (1, 0.85), (2, 0.35), (2, 0.8), (3, 0.5)]
for i, (seg, ff) in enumerate(MARK_AT, 1):
    for s in (-1, 1):
        a, b = ANT[s][seg], ANT[s][seg + 1]; p = a + (b - a) * ff + np.array([0, 0.03, 0.035])
        mu = field(f'mark{i}{s}', p - 0.09, p + 0.09, 0.004)
        mu.add(ellipsoid(G(*(p + np.array([0, 0.03, 0]))), (0.05, 0.05, 0.028)), 0.0)
        mu.add(cone(G(*(p - np.array([0, 0.02, 0.0]))), G(*(p + np.array([0, 0.03, 0]))), 0.016, 0.02), 0.01)
        put('head', f'mark{i}', surface(mu, 120, 2, 1))

CAP = {'head': {'bone': 2000, 'hatRed': 500, 'hatBlue': 500, 'hide': 600}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        each = max(60, cap // len(obs))
        for o in obs: decimate(o, each)
names = R.bake()
result = toon_rig.report(names)
result['joints'] = {k: [round(float(c), 3) for c in J(k)] for k in ('neck', 'head', 'armL', 'elbowL', 'legL', 'kneeL')}
result['wristL'] = [round(float(c), 3) for c in WR['L'][:3]]
result['antlerTip'] = [round(float(c), 3) for c in ANT[1][4]]
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
# HUNGER_POSED=1 (a preview only, never exported): every piece put back in the stance, as the game's posture shows it.
import os
if os.environ.get('HUNGER_POSED'):
    for n in names:
        ob = bpy.data.objects[n]; bone = n.split(':')[1].split('__')[0]
        ob.data.transform(Matrix((C4 @ posed[bone] @ np.linalg.inv(rest[bone]) @ np.linalg.inv(C4)).tolist())); ob.data.update()
