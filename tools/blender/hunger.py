# The Antlered Hunger of Mosshorn (STORY.md 2, PLAN S4b): the world card's moss stag (docs/story/world/02-antlered_hunger.png)
# made the game's model, one rigid piece per bone of js/rig.js's skeleton at scale 1 (MODEL_DEFS.antleredHunger), named
# hunger:<bone>__<slot>; the game draws it 2.3x (scale 2.3, bulk 1): 5 m to the antler tips.
#
# Pass 288 rebuilt the look below (see the pass-288 block): the old beast's menace on the card's stag.
# The look (pass 257), the card's: a starving stag on four long legs, a brown hide with its ribs showing down each flank, a bright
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
from sdf_sculpt import Grid, Field, v3, sphere, ellipsoid, cone, chain, noise, Prim, ell_along
from toon_rig import P, Rig, surface, decimate
from mathutils import Matrix, Vector
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'hide': (0.36, 0.22, 0.13), 'shank': (0.3, 0.12, 0.06), 'rib': (0.72, 0.55, 0.36), 'moss': (0.3, 0.72, 0.16), 'bone': (0.93, 0.9, 0.82), 'hoof': (0.06, 0.04, 0.03),
       'mane': (0.12, 0.09, 0.07), 'antler': (0.9, 0.86, 0.76), 'maw': (0.5, 0.08, 0.06),
       'eye': (1.0, 0.92, 0.3), 'dark': (0.02, 0.012, 0.01), 'hatRed': (0.85, 0.2, 0.1), 'hatBlue': (0.12, 0.32, 0.85), 'trim': (0.95, 0.78, 0.3)}
for i in range(1, 7): COL[f'mark{i}'] = (0.8, 1.0, 0.3)
R = Rig('hunger:', COL)

# ---- the skeleton, posed as the game poses it (js/bodykit.js boneSpec; MODEL_DEFS.antleredHunger) ------------------------
SXH, ARM = 0.40, 1.35
SPEC = [('spin', 'tip', (0, 0.95, 0)), ('chest', 'spin', (0, 0.05, 0)), ('neck', 'chest', (0, 0.62, 0)), ('head', 'neck', (0, 0.07, 0)),
        ('legL', 'spin', (0.15, -0.05, 0)), ('legR', 'spin', (-0.15, -0.05, 0)), ('kneeL', 'legL', (0, -0.45, 0)), ('kneeR', 'legR', (0, -0.45, 0)),
        ('armL', 'chest', (SXH, 0.55, 0)), ('armR', 'chest', (-SXH, 0.55, 0)), ('elbowL', 'armL', (0, -0.3 * ARM, 0)), ('elbowR', 'armR', (0, -0.3 * ARM, 0))]
# (pass 379) Two stances. The barrel, rump, neck and skull are sculpted in pass 288's hunch (POSTURE, chest .72) and carried
# into their bones' rest frames from it; the game stands them in the four-legged stance (FOUR: the barrel pitched level,
# the neck and skull turned back up as much, so the face looks where it did). The forelegs are sculpted in FOUR itself:
# straight columns from the lower shoulders to the floor. FOUR must equal MODEL_DEFS.antleredHunger.posture.
POSTURE = {'chest': (0.72, 0, 0), 'neck': (0.1, 0, 0), 'head': (-0.62, 0, 0), 'armL': (-0.6, 0, -0.26), 'armR': (-0.6, 0, 0.26), 'elbowL': (-0.42, 0, 0), 'elbowR': (-0.42, 0, 0)}
FOUR = {'chest': (1.17, 0, 0), 'neck': (-0.25, 0, 0), 'head': (-0.82, 0, 0), 'armL': (-1.05, 0, -0.1), 'armR': (-1.05, 0, 0.1), 'elbowL': (-0.22, 0, 0), 'elbowR': (-0.22, 0, 0)}
FORE = ('armL', 'armR', 'elbowL', 'elbowR')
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
posed, posed4, rest = {'tip': np.eye(4)}, {'tip': np.eye(4)}, {'tip': np.eye(4)}
for name, parent, at in SPEC:
    posed[name] = posed[parent] @ T(at, euler(POSTURE.get(name, (0, 0, 0))))
    posed4[name] = posed4[parent] @ T(at, euler(FOUR.get(name, (0, 0, 0))))
    rest[name] = rest[parent] @ T(at)
def stance(bone): return posed4 if bone in FORE else posed   # the forelegs are shaped standing on four legs
def J(b): return stance(b)[b][:3, 3]   # a joint's place in the stance (game x left, y up, z forward)
C4 = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], dtype=float)   # game to Blender (x, -z, y)
def home(bone, ob):
    """A piece shaped in the stance, carried into its bone's rest frame."""
    if ob is None: return None
    M = C4 @ rest[bone] @ np.linalg.inv(stance(bone)[bone]) @ np.linalg.inv(C4)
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
WR = {s: posed4['elbow' + s] @ np.array([0, -0.3 * ARM, 0, 1]) for s in 'LR'}
HIP = {s: J('leg' + s) for s in 'LR'}; KN = {s: J('knee' + s) for s in 'LR'}
NECK, HEAD, CHEST = J('neck'), J('head'), J('chest')
# ==== pass 288: the boss rework (Aleix: "used to be so cool and scary, now it looks chopped") ===========================
# The old hunched beast's menace (antlered_beast.py: a mass of quills, a skull with deep sockets, long claws, a crown of
# tines) on the card's stag: a high hunched withers under a matted mane of quill-locks, a starved barrel with its ribs
# through the hide, bony hips, a long low neck, a long bare skull with heavy brows, burning eyes deep in the sockets and a
# jaw hung open on its fangs, a great crown of gnarled antlers with moss hanging off them and the hats speared on tines.
RNG = np.random.default_rng(288)
def E(c, r, k=None): return ellipsoid(G(*c), (r[0], r[2], r[1]))   # game half-sizes (x, y, z)
def B(lo, hi): a, b = P(*lo), P(*hi); return (np.minimum(a, b), np.maximum(a, b))
def gnarl(f, lo, hi, amt, freq, seed=3): f.disp(lambda x, y, z: amt * noise(x, y, z, freq, seed), B(lo, hi))
def quills(f, spine, n, L, r0, wide, up=0.35, back=1.0, seed=0, jit=0.1):
    """(pass 375) Bold quills: few, long, straight cones rooted along a back, swept back and splayed, so the
    silhouette reads as a saw of spikes at the game camera (the sheet's board) instead of a fuzz of locks."""
    rg = np.random.default_rng(seed)
    for j in range(n):
        t = (j + rg.uniform(0.1, 0.9)) / n * (len(spine) - 1.001); i = int(t); u = t - i
        p = np.array(spine[i][0]) * (1 - u) + np.array(spine[i + 1][0]) * u; w = spine[i][1] * (1 - u) + spine[i + 1][1] * u
        a = rg.uniform(-wide, wide)
        base = p + np.array([w * math.sin(a), -w * 0.5 * (1 - math.cos(a)), 0])
        d = np.array([math.sin(a) * 1.1, up + 0.55 * math.cos(a), -back]) + rg.normal(0, jit, 3); d /= np.linalg.norm(d)
        l = L * rg.uniform(0.75, 1.2) * (0.6 + 0.4 * math.cos(a)); tip = base + d * l
        f.add(cone(G(*base), G(*tip), r0, 0.006), 0.03)
def grow(ob, pivot, k):
    """(pass 375) Scale a stance piece about a game-space pivot (the skull made bigger, to read at the camera)."""
    c = Vector(G(*pivot)); ob.data.transform(Matrix.Translation(c) @ Matrix.Scale(k, 4) @ Matrix.Translation(-c)); ob.data.update(); return ob
def locks(f, spine, n, L, r0, wide, up=0.5, back=1.0, seed=0):
    """Matted quill-locks rooted on a back (spine: [(point, half-width)]), swept back and up, splayed to the sides."""
    rg = np.random.default_rng(seed)
    for _ in range(n):
        t = rg.uniform(0, len(spine) - 1.001); i = int(t); u = t - i
        p = np.array(spine[i][0]) * (1 - u) + np.array(spine[i + 1][0]) * u; w = spine[i][1] * (1 - u) + spine[i + 1][1] * u
        a = rg.uniform(-wide, wide)
        base = p + np.array([w * math.sin(a), -w * 0.6 * (1 - math.cos(a)), 0])
        d = np.array([math.sin(a) * 0.9, up + 0.3 * math.cos(a), -back]) + rg.normal(0, 0.18, 3); d /= np.linalg.norm(d)
        l = L * rg.uniform(0.6, 1.3); tip = base + d * l; mid = (base + tip) / 2 + np.array([0, 0.03 * l, 0])
        f.add(chain([G(*base), G(*mid), G(*tip)], [r0, r0 * 0.55, 0.004], 0.01), 0.035)

# ---- the barrel: a high hunched withers, a deep starved ribcage, a tucked waist (chest bone) --------------------------------
lo, hi = (-0.5, 0.8, -0.3), (0.5, 1.95, 0.85)
f = field('hideChest', lo, hi)
f.add(E((0, 1.25, 0.26), (0.26, 0.29, 0.36)), 0.0)                    # the ribcage
f.add(E((0, 1.56, 0.3), (0.23, 0.18, 0.3)), 0.12)                     # the withers' hump, high over the shoulders
f.add(E((0, 1.1, 0.52), (0.2, 0.22, 0.2)), 0.12)                      # the brisket, carried high and deep (pass 375)
for s in (-1, 1):
    f.add(E((s * 0.24, 1.45, 0.4), (0.07, 0.2, 0.13)), 0.05)          # shoulder blades standing out of the hide
    f.add(sphere(G(s * 0.34, 1.4, 0.37), 0.09), 0.07)                 # the shoulder ball
f.add(cone(G(0, 1.26, 0.04), G(0, 1.22, -0.14), 0.19, 0.17), 0.1)      # the starved waist
f.add(sphere(G(*NECK), 0.17), 0.1)
for i in range(7):                                                     # the spine's knuckles along the top
    f.add(sphere(G(0, 1.72 - i * 0.04, 0.42 - i * 0.07), 0.04), 0.03)
f.sub(E((0, 0.93, -0.02), (0.32, 0.13, 0.24)), 0.07)                  # the belly tucked up under the ribs
for s in (-1, 1):                                                      # grooves between the ribs
    for zz in (0.45, 0.35, 0.25, 0.15, 0.05):
        q = math.sqrt(max(0.0, 1 - ((zz - 0.26) / 0.4) ** 2)); pts = []
        for kk in range(5):
            th = math.radians(55 + kk * 22); pts.append(G(s * 0.27 * q * math.sin(th), 1.25 + 0.3 * q * math.cos(th), zz - 0.045 - 0.02 * kk))
        f.sub(chain(pts, [0.018] * 5, 0.0), 0.02)
gnarl(f, lo, hi, 0.006, 14)
put('chest', 'hide', surface(f, 930))
rb = field('rib', (-0.5, 0.85, -0.2), (0.5, 1.55, 0.7), 0.006)          # bare rib bone through torn hide, mid-flank
for s in (-1, 1):
    for zz in (0.4, 0.3, 0.2, 0.1):
        q = math.sqrt(max(0.0, 1 - ((zz - 0.26) / 0.4) ** 2)); pts = []
        for kk in range(4):
            th = math.radians(62 + kk * 22); pts.append(G(s * 0.275 * q * math.sin(th), 1.25 + 0.3 * q * math.cos(th), zz - 0.02 * kk))
        rb.add(chain(pts, [0.024, 0.028, 0.026, 0.014], 0.02), 0.0)
put('chest', 'rib', surface(rb, 400))
lo, hi = (-0.7, 1.3, -0.6), (0.7, 2.4, 0.85)   # (pass 375) room for the long quills' tips
m = field('maneChest', lo, hi)
m.add(E((0, 1.68, 0.32), (0.25, 0.13, 0.32)), 0.0)                   # a thick matted pelt over the hump
for s in (-1, 1): m.add(E((s * 0.22, 1.55, 0.42), (0.1, 0.16, 0.16)), 0.06)   # down over the shoulders
quills(m, [((0, 1.8, 0.6), 0.2), ((0, 1.82, 0.38), 0.24), ((0, 1.74, 0.16), 0.2), ((0, 1.62, -0.04), 0.12)], 26, 0.62, 0.06, 1.1, seed=1)
gnarl(m, lo, hi, 0.01, 11)
put('chest', 'mane', surface(m, 980))
m = field('mossChest', (-0.5, 1.1, -0.2), (0.5, 1.8, 0.75))
for s in (-1, 1):   # moss hanging over the shoulders, in long tatters
    for z0 in (0.5, 0.36):
        base = (s * 0.2, 1.62, z0); m.add(chain([G(*base), G(s * 0.31, 1.45, z0 + 0.02), G(s * 0.34, 1.18, z0 - 0.03)], [0.07, 0.05, 0.016], 0.02), 0.03)
m.add(E((0, 1.7, 0.56), (0.27, 0.07, 0.16)), 0.05)                    # (pass 375) a lime mantle over the withers, before the quills
for s in (-1, 1): m.add(E((s * 0.25, 1.56, 0.56), (0.07, 0.14, 0.15)), 0.06)
gnarl(m, (-0.5, 1.1, -0.2), (0.5, 1.8, 0.75), 0.012, 12)
put('chest', 'moss', surface(m, 420))

# ---- the rump: bony hips standing up through the hide, a ragged tail (spin bone) --------------------------------------------
lo, hi = (-0.5, 0.6, -0.7), (0.5, 1.6, 0.32)
f = field('hideSpin', lo, hi)
f.add(E((0, 1.13, -0.16), (0.24, 0.25, 0.25)), 0.0)
f.add(sphere(G(*CHEST), 0.2), 0.12)
for s in (-1, 1):
    f.add(E((s * 0.16, 0.98, -0.1), (0.13, 0.2, 0.22)), 0.1)
    f.add(sphere(G(s * 0.2, 1.33, -0.06), 0.055), 0.04)               # the hip points
    f.add(sphere(G(s * 0.12, 1.26, -0.36), 0.045), 0.04)              # the pin bones
f.add(chain([G(0, 1.3, -0.02), G(0, 1.32, -0.2), G(0, 1.27, -0.38)], [0.06, 0.05, 0.04], 0.03), 0.04)   # the sacrum's ridge
f.add(chain([G(0, 1.24, -0.4), G(0, 1.12, -0.55), G(0, 0.92, -0.6)], [0.06, 0.04, 0.02], 0.02), 0.04)   # the tail
gnarl(f, lo, hi, 0.006, 14)
put('spin', 'hide', surface(f, 600))
lo, hi = (-0.5, 0.8, -0.75), (0.5, 1.8, 0.3)
m = field('maneSpin', lo, hi)
quills(m, [((0, 1.58, 0.02), 0.08), ((0, 1.42, -0.2), 0.07), ((0, 1.32, -0.38), 0.05)], 9, 0.34, 0.045, 0.8, up=0.45, seed=2)
m.add(chain([G(0, 1.22, -0.45), G(0, 1.05, -0.62), G(0, 0.84, -0.66)], [0.05, 0.05, 0.01], 0.03), 0.03)   # the tail's tuft
gnarl(m, lo, hi, 0.01, 11)
put('spin', 'mane', surface(m, 360))
m = field('mossSpin', (-0.45, 1.0, -0.55), (0.45, 1.5, 0.2))
m.add(E((0.04, 1.33, -0.22), (0.16, 0.06, 0.13)), 0.0); m.add(sphere(G(-0.1, 1.33, -0.12), 0.07), 0.04)
for s in (-1, 1): m.add(chain([G(s * 0.14, 1.32, -0.24), G(s * 0.22, 1.18, -0.26), G(s * 0.24, 1.06, -0.3)], [0.04, 0.03, 0.01], 0.02), 0.03)
gnarl(m, (-0.45, 1.0, -0.55), (0.45, 1.5, 0.2), 0.014, 12)
put('spin', 'moss', surface(m, 180))

# ---- the forelegs: gaunt, knobbly, long hooked bone talons (arm and elbow bones) ---------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = SH[k], EL[k], WR[k][:3]
    x0 = s * 0.38   # (pass 379) columns under the shoulders, set wide: it stands planted, not hanging
    f = field('upper' + k, (x0 - 0.32, 0.5, -0.15), (x0 + 0.32, 1.6, 0.95))
    f.add(sphere(G(*sh), 0.15), 0.0)
    f.add(cone(G(*sh), G(*el), 0.15, 0.095), 0.05)
    f.add(ell_along(G(*sh), G(*el), 0.32, 0.14, 0.22), 0.06)            # (pass 375) a stag's heavy shoulder, read at the camera
    f.add(sphere(G(*el), 0.095), 0.04)
    gnarl(f, (x0 - 0.32, 0.5, -0.15), (x0 + 0.32, 1.6, 0.95), 0.005, 14)
    put('arm' + k, 'shank', surface(f, 380))
    fet = np.array([wr[0], 0.14, wr[2] + 0.02])
    f = field('fore' + k, (x0 - 0.32, -0.05, -0.15), (x0 + 0.32, 1.2, 0.95))
    f.add(sphere(G(*el), 0.095), 0.0)
    f.add(sphere(G(*(el + np.array([0, -0.02, -0.08]))), 0.075), 0.02)  # the elbow's point
    f.add(cone(G(*el), G(*wr), 0.095, 0.062), 0.04)
    f.add(ell_along(G(*el), G(*wr), 0.3, 0.085, 0.16), 0.04)            # (pass 375) the forearm's muscle
    f.add(sphere(G(*wr), 0.08), 0.03)                                  # the knobbly knee
    f.add(cone(G(*wr), G(*fet), 0.062, 0.055), 0.03)
    f.add(sphere(G(*fet), 0.068), 0.03)
    gnarl(f, (x0 - 0.32, -0.05, -0.15), (x0 + 0.32, 1.2, 0.95), 0.005, 16)
    put('elbow' + k, 'shank', surface(f, 380))
    c = field('claw' + k, (wr[0] - 0.3, -0.06, wr[2] - 0.15), (wr[0] + 0.3, 0.35, wr[2] + 0.55), 0.005)
    c.add(E((fet[0], 0.08, fet[2] + 0.02), (0.09, 0.08, 0.08)), 0.0)
    for t, L in ((-1, 0.36), (0, 0.44), (1, 0.36)):                       # three long hooked talons, splayed
        b = np.array([fet[0] + t * 0.05, 0.08, fet[2] + 0.05])
        c.add(chain([G(*b), G(b[0] + t * 0.04, 0.1, b[2] + L * 0.4), G(b[0] + t * 0.06, 0.06, b[2] + L * 0.8), G(b[0] + t * 0.065, -0.01, b[2] + L)],
                    [0.05, 0.04, 0.022, 0.004], 0.02), 0.03)
    c.add(chain([G(fet[0], 0.16, fet[2] - 0.04), G(fet[0], 0.08, fet[2] - 0.14)], [0.025, 0.005]), 0.01)   # the dewclaw spur
    put('elbow' + k, 'bone', surface(c, 300, 4, 2))

# ---- the hind legs: a starved ham, a hock with a spur, a long thin cannon, a dark split hoof (leg and knee bones) -------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = HIP[k], KN[k]
    x = s * 0.17
    stifle = np.array([x, 0.5, 0.08]); hock = np.array([x, 0.33, -0.17]); fet = np.array([x, 0.12, -0.1]); toe = np.array([x, 0.0, -0.04])
    f = field('thigh' + k, (x - 0.3, 0.3, -0.45), (x + 0.3, 1.2, 0.35))
    f.add(E((x, 0.84, -0.07), (0.15, 0.24, 0.24)), 0.0)
    f.add(cone(G(x, 0.9, -0.04), G(*stifle), 0.13, 0.085), 0.08)
    f.add(sphere(G(*kn), 0.09), 0.05)
    put('leg' + k, 'shank', surface(f, 320))
    # (pass 379) a ragged fringe of quills down the back of the ham, so the hind legs read as a beast's, not smooth tights
    m = field('ham' + k, (x - 0.35, 0.35, -0.75), (x + 0.35, 1.25, 0.2))
    rg = np.random.default_rng(20 + s)
    for j in range(6):
        u = j / 5; b = np.array([x + s * 0.09, 1.0 - u * 0.38, -0.2 + u * 0.04])
        d = np.array([s * 0.35, -0.35 - 0.3 * u, -1.0]) + rg.normal(0, 0.08, 3); d /= np.linalg.norm(d); t = b + d * (0.24 - 0.08 * u)
        m.add(cone(G(*b), G(*t), 0.045, 0.005), 0.03)
    put('leg' + k, 'mane', surface(m, 80))
    f = field('shin' + k, (x - 0.25, -0.05, -0.4), (x + 0.25, 0.65, 0.3))
    f.add(sphere(G(*kn), 0.09), 0.0)
    f.add(cone(G(*kn), G(*hock), 0.095, 0.055), 0.04)
    f.add(chain([G(*hock), G(x, 0.37, -0.26)], [0.05, 0.012]), 0.03)    # the hock's spur
    f.add(cone(G(*hock), G(*fet), 0.045, 0.038), 0.03)
    f.add(sphere(G(*fet), 0.05), 0.03)
    gnarl(f, (x - 0.25, -0.05, -0.4), (x + 0.25, 0.65, 0.3), 0.005, 16)
    put('knee' + k, 'shank', surface(f, 320))
    hf = field('hoof' + k, (x - 0.2, -0.05, -0.3), (x + 0.2, 0.25, 0.25), 0.005)
    for t in (-1, 1): hf.add(cone(G(fet[0] + t * 0.025, 0.11, fet[2]), G(toe[0] + t * 0.035, 0.025, toe[2] + 0.08), 0.035, 0.035), 0.01)
    hf.clip(Prim(lambda xx, yy, zz: -zz - 0.0, P(-1, -1, -0.2), P(1, 1, 1)))
    put('knee' + k, 'hoof', surface(hf, 140, 4, 2))

# ---- the neck: long and low, tendons standing in it, a mane down its crest (neck and head bones) -----------------------------
f = field('collar', (-0.35, 1.15, 0.15), (0.35, 1.8, 0.8))
f.add(sphere(G(*NECK), 0.17), 0.0); f.add(sphere(G(*HEAD), 0.15), 0.08)
put('neck', 'hide', surface(f, 200))
SK = np.array([0.0, 1.5, 0.9])
lo, hi = (-0.5, 1.1, 0.2), (0.5, 1.9, 1.0)
f = field('neckHide', lo, hi)
f.add(sphere(G(*HEAD), 0.15), 0.0)
f.add(cone(G(*HEAD), G(0, 1.52, 0.78), 0.15, 0.1), 0.08)
f.add(E((0, 1.4, 0.62), (0.09, 0.08, 0.14)), 0.06)                     # the hanging throat
for s in (-1, 1):
    f.add(chain([G(s * 0.08, 1.42, 0.5), G(s * 0.06, 1.45, 0.78)], [0.03, 0.02]), 0.03)   # tendons
    f.add(chain([G(s * 0.1, 1.62, 0.8), G(s * 0.24, 1.66, 0.74), G(s * 0.32, 1.64, 0.68)], [0.035, 0.04, 0.01], 0.02), 0.03)   # torn ears
gnarl(f, lo, hi, 0.006, 14)
put('head', 'hide', surface(f, 480))
lo, hi = (-0.6, 1.3, 0.1), (0.6, 2.25, 1.0)
m = field('maneNeck', lo, hi)
quills(m, [((0, 1.7, 0.82), 0.07), ((0, 1.7, 0.66), 0.12), ((0, 1.68, 0.5), 0.16)], 13, 0.5, 0.055, 1.0, up=0.7, back=0.8, seed=3)
rg = np.random.default_rng(4)
for _ in range(12):   # a ragged ruff hanging under the throat
    z = rg.uniform(0.5, 0.78); x = rg.uniform(-0.08, 0.08); b = np.array([x, 1.36 + (z - 0.5) * 0.1, z]); L = rg.uniform(0.16, 0.28)
    t = b + np.array([x * 0.8, -L, rg.uniform(-0.04, 0.06)]); m.add(chain([G(*b), G(*((b + t) / 2)), G(*t)], [0.04, 0.025, 0.004], 0.01), 0.03)
gnarl(m, lo, hi, 0.01, 11)
put('head', 'mane', surface(m, 560))

# ---- the skull: long and bare, heavy brows over deep sockets, the jaw hung open on its fangs (head bone) ---------------------
SKULL_PIVOT, SKULL_K = (0, 1.5, 0.78), 1.32   # (pass 375) the bare skull 1.32x, the face that reads at the camera
lo, hi = (-0.32, 1.2, 0.6), (0.32, 1.85, 1.45)
sk = field('skull', lo, hi, 0.0045)
sk.add(E((0, 1.56, 0.84), (0.13, 0.12, 0.14)), 0.0)                    # the cranium
sk.add(cone(G(0, 1.52, 0.95), G(0, 1.42, 1.3), 0.1, 0.055), 0.06)       # the long muzzle
for s in (-1, 1):
    sk.add(E((s * 0.095, 1.63, 0.95), (0.065, 0.035, 0.06)), 0.03)    # the heavy brows
    sk.add(chain([G(s * 0.03, 1.585, 1.02), G(s * 0.1, 1.62, 1.0), G(s * 0.15, 1.645, 0.95)], [0.03, 0.032, 0.02], 0.02), 0.02)   # (pass 379) slanted down to the snout: a scowl
    sk.add(E((s * 0.115, 1.5, 0.93), (0.045, 0.04, 0.08)), 0.03)       # the cheekbones
    sk.add(chain([G(s * 0.1, 1.46, 0.86), G(s * 0.07, 1.4, 1.05)], [0.03, 0.025]), 0.03)   # the upper jaw's ridge
SOCK = [np.array([s * 0.083, 1.565, 0.985]) for s in (-1, 1)]
for c in SOCK: sk.sub(sphere(G(*c), 0.05), 0.012)
sk.sub(E((0, 1.47, 1.22), (0.03, 0.04, 0.07)), 0.01)                   # the nose's cavity
for s in (-1, 1):                                                       # fangs down the upper jaw
    for zz, L in ((1.26, 0.1), (1.18, 0.06), (1.1, 0.05), (1.02, 0.045), (0.95, 0.04)):
        xx = s * (0.03 + (1.3 - zz) * 0.13); y0 = 1.42 - (zz - 0.95) * 0.12
        sk.add(cone(G(xx, y0, zz), G(xx * 1.05, y0 - L, zz + 0.012), 0.016, 0.003), 0.008)
put('head', 'bone', grow(surface(sk, 1100), SKULL_PIVOT, SKULL_K))
jw = field('jaw', (-0.25, 1.1, 0.7), (0.25, 1.55, 1.4), 0.0045)       # the lower jaw, hung open
for s in (-1, 1):
    jw.add(chain([G(s * 0.11, 1.46, 0.84), G(s * 0.085, 1.385, 0.95), G(s * 0.04, 1.33, 1.17)], [0.034, 0.028, 0.024], 0.02), 0.0)
    for zz, L in ((1.15, 0.09), (1.07, 0.06), (0.99, 0.05)):   # (pass 379) shut to a snarl, the fangs crossing: it gaped like a grin
        t = (zz - 0.95) / 0.22; xx = s * (0.085 - t * 0.045); y0 = 1.385 - t * 0.055
        jw.add(cone(G(xx, y0, zz), G(xx, y0 + L, zz - 0.01), 0.014, 0.003), 0.006)
jw.add(sphere(G(0, 1.33, 1.18), 0.032), 0.02)
put('head', 'bone', grow(surface(jw, 480), SKULL_PIVOT, SKULL_K))
mw = field('maw', (-0.2, 1.2, 0.75), (0.2, 1.5, 1.35), 0.005)          # the red throat between the jaws
mw.add(chain([G(0, 1.41, 0.86), G(0, 1.385, 1.08)], [0.05, 0.022], 0.02), 0.0)   # (pass 379) a dark slit, no red ball
put('head', 'maw', grow(surface(mw, 160), SKULL_PIVOT, SKULL_K))
ey = field('eyes', (-0.2, 1.4, 0.85), (0.2, 1.7, 1.1), 0.004)
for c in SOCK: ey.add(ellipsoid(G(*(c + np.array([0, -0.004, 0.004]))), (0.036, 0.024, 0.017)))   # (pass 379) narrow coals deep in the sockets: round discs read cute
put('head', 'eye', grow(surface(ey, 120, 2, 1), SKULL_PIVOT, SKULL_K))
dk = field('dark', (-0.2, 1.3, 0.85), (0.2, 1.7, 1.3), 0.004)
for c in SOCK: dk.add(sphere(G(*(c + np.array([0, 0, -0.03]))), 0.048))
dk.add(E((0, 1.47, 1.215), (0.026, 0.034, 0.06)), 0.0)
put('head', 'dark', grow(surface(dk, 160, 2, 1), SKULL_PIVOT, SKULL_K))

# ---- the crown: two great gnarled antlers, a forest of tines, moss hanging off them, the hats speared on (head bone) ----------
ANT, TINES = {}, {}
for s in (-1, 1):
    beam = [np.array(p) for p in ((s * 0.08, 1.64, 0.8), (s * 0.24, 1.82, 0.74), (s * 0.44, 2.0, 0.62), (s * 0.64, 2.2, 0.56),
                                  (s * 0.82, 2.42, 0.6), (s * 0.95, 2.62, 0.7), (s * 1.0, 2.78, 0.84))]
    ANT[s] = beam
    tines = [(1, (s * 0.2, 1.84, 1.1)), (2, (s * 0.5, 2.12, 0.98)), (3, (s * 0.48, 2.58, 0.6)), (3, (s * 0.84, 2.3, 0.28)),
             (4, (s * 0.74, 2.86, 0.52)), (4, (s * 0.98, 2.5, 0.98)), (5, (s * 1.24, 2.78, 0.7))]
    TINES[s] = tines
    lo = np.minimum.reduce([*beam, *[np.array(t) for _, t in tines]]) - 0.1; hi = np.maximum.reduce([*beam, *[np.array(t) for _, t in tines]]) + 0.1
    a = field('antler' + str(s), lo, hi, 0.0065)
    a.add(chain([G(*p) for p in beam], [0.07, 0.058, 0.05, 0.044, 0.036, 0.024, 0.008], 0.02), 0.0)
    a.add(sphere(G(*beam[0]), 0.085), 0.02)                              # the burr
    for i, t in tines:
        b = beam[i]; t = np.array(t); mid = b + (t - b) * 0.5 + np.array([0, 0.05, 0])
        a.add(chain([G(*b), G(*mid), G(*t)], [0.036, 0.024, 0.005], 0.015), 0.03)
    gnarl(a, lo, hi, 0.008, 9, seed=5 + s)
    put('head', 'antler', surface(a, 600))
    # moss hanging off the crown in beards
    hm = field('beard' + str(s), lo - np.array([0, 0.5, 0]), hi, 0.006)
    for i, dz in ((2, 0.0), (3, 0.02), (4, 0.0), (5, -0.02)):
        p = beam[i]; L = 0.16 + 0.04 * i
        hm.add(chain([G(*p), G(p[0] + s * 0.03, p[1] - L * 0.5, p[2] + dz), G(p[0] - s * 0.02, p[1] - L, p[2] + dz + 0.03)], [0.05, 0.04, 0.012], 0.02), 0.02)
    for i0 in (1, 3):                                                    # (pass 375) lime moss wrapped round the beam
        hm.add(chain([G(*beam[i0]), G(*((beam[i0] + beam[i0 + 1]) / 2)), G(*beam[i0 + 1])], [0.055, 0.06, 0.04], 0.02), 0.02)
    gnarl(hm, lo - np.array([0, 0.5, 0]), hi, 0.012, 13, seed=9)
    put('head', 'moss', surface(hm, 260))
def hat(slot, at, tilt, turn):
    ob = TP.tricorn({'hz': 0.0, 'hu': 0.1, 's': 4.0, 'hy': 0.0}, slot, scale=1.05, tilt=0.0, lift=0.0)   # (pass 379) smaller, a thick stiff brim: it read as a cloth bag
    M = Matrix.Translation(Vector(G(*at))) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Rotation(0.5, 4, 'X') @ Matrix.Rotation(tilt, 4, 'Y')
    ob.data.transform(M); ob.data.update(); decimate(ob, 380); return ob   # (pass 379) 380: at 300 the brim crumpled like cloth
put('head', 'hatRed', hat('hatRed', np.array(TINES[1][2][1]) + np.array([0.0, -0.14, 0.0]), -0.25, 0.5))
put('head', 'hatBlue', hat('hatBlue', np.array(TINES[-1][4][1]) + np.array([0.0, -0.14, 0.0]), 0.25, -0.5))
MARK_AT = [(0, 0.6), (1, 0.5), (2, 0.5), (3, 0.5), (4, 0.5), (5, 0.4)]
for i, (seg, ff) in enumerate(MARK_AT, 1):
    for s in (-1, 1):
        a, b = ANT[s][seg], ANT[s][seg + 1]; p = a + (b - a) * ff + np.array([0, 0.045, 0.03])
        mu = field(f'mark{i}{s}', p - 0.09, p + 0.09, 0.004)
        mu.add(ellipsoid(G(*(p + np.array([0, 0.03, 0]))), (0.05, 0.05, 0.028)), 0.0)
        mu.add(cone(G(*(p - np.array([0, 0.03, 0.0]))), G(*(p + np.array([0, 0.03, 0]))), 0.016, 0.02), 0.01)
        put('head', f'mark{i}', surface(mu, 44, 2, 1))

names = R.bake()
result = toon_rig.report(names)
result['joints'] = {k: [round(float(c), 3) for c in J(k)] for k in ('neck', 'head', 'armL', 'elbowL', 'legL', 'kneeL')}
result['wristL'] = [round(float(c), 3) for c in WR['L'][:3]]
result['antlerTip'] = [round(float(c), 3) for c in ANT[1][6]]
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
import os
if os.environ.get('HUNGER_POSED'):
    for n in names:
        ob = bpy.data.objects[n]; bone = n.split(':')[1].split('__')[0]
        ob.data.transform(Matrix((C4 @ posed4[bone] @ np.linalg.inv(rest[bone]) @ np.linalg.inv(C4)).tolist())); ob.data.update()
