# The Pillager Brute, Captain Brann's wall of a man (STORY.md "Corvel"; PLAN S4, pass 248): he carries a burning house
# door, torn off its hinges, for a shield; in the ambush he smashes through his own Torchboys to get at you (`trample`).
# Sculpted as Brann is (tools/blender/brann.py, crew_lib.py): one rigid piece per game bone at scale 1, named
# brute:<bone>__<slot>; the game scales him 1.38x.
# The look: a barrel of a body, a small bald head sunk between his shoulders under a black kerchief, a big black beard
# in one mass, huge bare arms and mitten fists; Brann's red on an open waistcoat over his bare belly, Brann's gold sash,
# dark trousers, big black boots. The door (his signature): a Corvel house door painted bright blue, planked, two black
# iron straps, a brass ring knocker, its top corner still burning from the house it came off. He grips a brace on its back
# in his left fist (a bar along z, through the fist), a rope round his forearm, so it rides upright before his left side
# (baked on elbowL; js/data/corvel-crew.js's door poses keep it upright).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- pillager_brute --export
import math, importlib
import bpy, bmesh
import numpy as np
import toon, toon_rig, toon_props, sdf_blender, crew_lib
for m in (sdf_blender, toon_props, toon, toon_rig, crew_lib): importlib.reload(m)
from sdf_sculpt import Field, v3, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim
from toon import smooth_rows, lerp, coat
from toon_rig import P, Rig, surface, cut, band, decimate
from crew_lib import body, split, below_y, above_y, EL, WR, FY, KNEE, WAIST
from mathutils import Matrix, Vector
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.2, 0.06, 0.03), 'eye': (1, 1, 1), 'dark': (0.01, 0.005, 0.004), 'beard': (0.02, 0.01, 0.006), 'cap': (0.012, 0.014, 0.02),
       'vest': (0.69, 0.05, 0.023), 'sash': (0.89, 0.55, 0.1), 'trousers': (0.07, 0.025, 0.01), 'boots': (0.02, 0.01, 0.006),
       'door': (0.03, 0.2, 0.75), 'iron': (0.02, 0.02, 0.025), 'brass': (0.85, 0.55, 0.12), 'rope': (0.32, 0.17, 0.06), 'char': (0.01, 0.008, 0.006),
       'burn': (1.0, 0.6, 0.15)}
R = Rig('brute:', COL)
SX = 0.42
h = 2.0
B = body(h, SX, head=0.086, neck=0.0, hy=0.05, chest=0.165, waist=0.165, hips=0.14, depth=0.85, belly=0.9, hand=2.1, limb=1.75, fore=1.85, leg_r=1.35,
         extra=(0.3, 0.6, 0, 0.3, 0.2, 0.1))
def F(name): return B.field(name)

# ---- the head: small, bald, angry, under a black kerchief; a big black beard in one mass --------------------------------
B.head(dict(open=0.55, brow=0.45, eye=0.95, nose=1.45, jaw=1.25, ears=1.1, gaze=(-0.04, 0.0), browh=0.8))
u = B.rh; hy = B.hy; hz = B.hz
bd = F('beard')
bd.add(ellipsoid(v3((0, hy - 0.55 * u, hz - 1.0 * u)), (1.15 * u, 0.8 * u, 0.9 * u)), 0.0)
bd.add(chain([v3((0, hy - 0.8 * u, hz - 1.3 * u)), v3((0, hy - 1.2 * u, hz - 2.0 * u)), v3((0, hy - 1.3 * u, hz - 2.6 * u))], [1.0 * u, 0.75 * u, 0.3 * u], 0.15 * u), 0.3 * u)
for sx in (-1, 1):
    bd.add(ellipsoid(v3((sx * 0.8 * u, hy - 0.3 * u, hz - 0.5 * u)), (0.32 * u, 0.42 * u, 0.6 * u)), 0.25 * u)
    bd.add(chain([v3((sx * 0.1 * u, hy - 0.98 * u, hz - 0.3 * u)), v3((sx * 0.6 * u, hy - 0.95 * u, hz - 0.5 * u)), v3((sx * 0.85 * u, hy - 0.8 * u, hz - 0.85 * u))],
                 [0.18 * u, 0.16 * u, 0.08 * u], 0.04 * u), 0.03 * u)                                       # the moustache, drooping
bd.sub(ellipsoid(v3((0, hy - 1.0 * u, hz - 0.58 * u)), (0.38 * u, 0.24 * u, 0.2 * u)), 0.05 * u)                  # room for the snarl
cap = F('cap')   # (pass 248, judges: "a bandana") a black kerchief, Brann's black headwear: a skullcap down to the brows, knotted at the back with two tails
cap.add(ellipsoid(v3((0, hy + 0.05 * u, hz + 0.2 * u)), (0.95 * u, 0.98 * u, 0.88 * u)), 0.0)
cap.clip(Prim(lambda x, y, z: (hz + 0.3 * u - 0.45 * (y - hy)) - z, P(-9, -9, 9), P(9, 9, -9)), 0.02 * u)   # lower at the back
cap.add(sphere(v3((0, hy + 0.95 * u, hz + 0.25 * u)), 0.22 * u), 0.08 * u)
for sx in (-1, 1): cap.add(chain([v3((sx * 0.1 * u, hy + 1.05 * u, hz + 0.25 * u)), v3((sx * 0.4 * u, hy + 1.45 * u, hz - 0.3 * u)), v3((sx * 0.5 * u, hy + 1.4 * u, hz - 0.9 * u))], [0.17 * u, 0.12 * u, 0.05 * u], 0.03 * u), 0.04 * u)
R.put('head', 'skin', surface(B.F['skin'], 150))
R.put('head', 'eye', surface(B.F['eye'], 40, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 80, 2, 1))
R.put('head', 'beard', surface(bd, 150)); R.put('head', 'cap', surface(cap, 110))
R.put('head', 'brass', TP.revolve('brass', [(0.3 * u, 0.06 * u), (0.38 * u, 0.0), (0.3 * u, -0.06 * u), (0.22 * u, 0.0)], c=(0.92 * u, hy - 0.1 * u, hz - 0.55 * u), axis=(0, -1, 0), seg=14, subd=0))   # a gold hoop in his left ear
neck = F('neck'); neck.add(cone(P(0, 1.45, 0.0), P(0, 1.7, -0.01), 0.17, 0.14), 0.0)
R.put('neck', 'skin', surface(neck, 50))

# ---- the body: a bare barrel of a belly in an open red waistcoat, the gold sash wound round it --------------------------
bod = F('body'); B.torso(bod, 0.0)
for s in (-1, 1): bod.add(sphere(P(s * SX * 0.88, 1.5, 0.0), 0.17), 0.1)                                            # shoulders like hams
above_y(bod, 0.86)
vest = bod.copy('vest'); vest.a -= np.float32(0.03)                                                    # the body grown by the cloth, solid
for s_ in (-1, 1): vest.sub(sphere(P(s_ * SX * 0.95, 1.47, 0.0), 0.2), 0.03)                           # no sleeves: his arms out bare
above_y(vest, 0.88); below_y(vest, 1.66)
def opening(x, y, z):   # open down the front, wide over the belly
    w = 0.06 + 0.12 * np.clip((1.5 - z) / 0.6, 0, 1) ** 0.7
    return np.maximum(np.abs(x) - w, y + 0.05)
vest.sub(Prim(opening, P(-0.5, 0.8, 0.6), P(0.5, 1.7, 0.0)), 0.01)   # (game z .6 ahead: Blender's front)
bod.clip(Prim(lambda x, y, z: opening(x, y + 0.08, z) - 0.035, P(-9, -9, 9), P(9, 9, -9)))           # the skin under it: only what the opening shows (no low-poly skin poking through the cloth)
up, down = cut(surface(bod, 170), P(0, WAIST, 0), (0, 0, 1)); R.put('chest', 'skin', up); R.put('spin', 'skin', down)
up, down = cut(surface(vest, 220), P(0, WAIST, 0), (0, 0, 1)); R.put('chest', 'vest', up); R.put('spin', 'vest', down)
sa = F('sash'); rows = B.torso_rows(0.03 * h); z = 0.95
sa.add(band(rows, z, 0.06))
rx = float(np.interp(z, [r[0] for r in rows], [r[1] for r in rows])); xt = rx * 0.78
sa.add(sphere(v3((xt, -rx * 0.5, z)), 0.075), 0.04)
sa.add(chain([v3((xt, -rx * 0.55, z)), v3((xt * 1.08, -rx * 0.58, z - 0.18)), v3((xt * 1.12, -rx * 0.5, z - 0.34))], [0.06, 0.065, 0.05], 0.04), 0.04)
R.put('spin', 'sash', surface(sa, 120))

# ---- the arms: bare, huge, mitten fists; the left closed round the door's brace --------------------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    ar = F('arm' + k); B.arm(ar, k, 0.0); B.fist(ar, k)
    ar.add(sphere(B.sh[k] - v3((0, 0, 0.03)), 0.16), 0.1)
    split(R, surface(ar, 180), EL, 'arm' + bone, 'elbow' + bone, 'skin', overlap=0.08)

# ---- the legs: dark trousers, big black boots --------------------------------------------------------------------------
seat = F('seat'); rows = B.torso_rows(0.02 * h)
seat.add(ellipse_loft(smooth_rows([(0.8, rows[0][1], rows[0][2], 0.0), (0.9, rows[1][1] * 1.02, rows[1][2] * 1.02, 0.0), (0.96, rows[1][1] * 0.98, rows[1][2] * 0.98, 0.0)]),
                      (P(-1, 0.78, 1), P(1, 0.98, -1))))
R.put('spin', 'trousers', surface(seat, 80))
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    tr = F('leg' + k); B.leg(tr, k, 0.03 * h, to=0.7)
    split(R, surface(tr, 120), KNEE, 'leg' + bone, 'knee' + bone, 'trousers', overlap=0.07)
    bt = F('boot' + k); B.boot(bt, k, top=0.7, size=1.55, cuff=0.014 * h)
    R.put('knee' + bone, 'boots', surface(bt, 100))

# ---- the door (elbowL): before his left forearm, upright, its face to the front -------------------------------------
# (pass 248, judges: "the door covers almost all of him") shorter and lower than the old door, a little out to his left, so his
# head and shoulders show over it and his body beside it; still before his left forearm, where the door poses swing it
DX, DY, DZ = SX + 0.06, 0.8, 0.36
W, H, T = 0.72, 1.2, 0.06
def D(x, y, z): return P(DX + x, DY + y, DZ + z)
# the door's own grid: it reaches past the body's
from sdf_sculpt import Grid
g = Grid(np.minimum(D(-W, -H, -0.5), D(W, H, 0.3)) - 0.05, np.maximum(D(-W, -H, -0.5), D(W, H, 0.3)) + 0.05, 0.008)
ir = Field(g, 'iron'); br = Field(g, 'brass'); ch = Field(g, 'char'); rp = Field(g, 'rope')
def slab(role, c, half, bevel=0.012):
    # a bevelled board (flat faces stay flat: a voxel slab ripples once decimated); half sizes in game axes
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((2 * half[0], 2 * half[2], 2 * half[1])), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(c), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES')
    return TP.mesh_from(bm, role, 0, 0)
for i in range(4):   # four planks side by side, the bevels their grooves; the two on his right burnt short, charred at the top
    x0 = -W / 2 + (i + 0.5) * W / 4; top = H / 2 - (0.16, 0.07, 0.0, 0.02)[i]; burnt = 0.06 if i < 2 else 0.0
    R.put('elbowL', 'door', slab('door', D(x0, (top - burnt - H / 2) / 2, 0), (W / 8, (top - burnt + H / 2) / 2, T / 2)))
    if burnt: R.put('elbowL', 'char', slab('char', D(x0, top - burnt / 2, 0), (W / 8 - 0.004, burnt / 2, T / 2 - 0.003), 0.01))
for yy in (0.38, -0.42):   # two iron straps across the front, round nail heads
    ir.add(rbox(D(0, yy, T / 2 + 0.01), (W / 2 + 0.01, 0.014, 0.045), rad=0.01), 0.0)
br.add(sphere(D(0.2, 0.06, T / 2 + 0.03), 0.04), 0.0)                                                 # the knocker's boss
pts = [D(0.2 + 0.1 * math.sin(a), -0.04 - 0.1 * math.cos(a), T / 2 + 0.035) for a in np.linspace(0, math.tau, 13)]
for a, b in zip(pts, pts[1:]): br.add(cone(a, b, 0.02, 0.02), 0.01)                                     # its ring
rp.add(rbox(D(0, 0, -T / 2 - 0.03), (W / 2 - 0.05, 0.03, 0.05), rad=0.015), 0.0)                      # the brace on its back
brace = [D(-0.02, 0.0, -T / 2 - 0.03), P(SX, FY, 0.18), P(SX, FY, -0.12)]                               # the bar his fist closes round
rp.add(chain(brace, [0.05, 0.035, 0.035], 0.02), 0.02)
for zz, yy in ((0.0, EL - 0.12),):   # the rope round his forearm, tied to the brace
    rp.add(cone(P(SX, yy + 0.025, zz), P(SX, yy - 0.025, zz), 0.165, 0.16), 0.005)
    rp.add(chain([P(SX, yy, 0.12), D(-0.02, 0.18, -T / 2 - 0.03)], [0.03, 0.03], 0.01), 0.01)
R.put('elbowL', 'iron', surface(ir, 60, 2, 1)); R.put('elbowL', 'brass', surface(br, 50, 2, 1)); R.put('elbowL', 'rope', surface(rp, 64, 4, 2))
bf = {}
for i, (x, y, s) in enumerate(((-W / 2 + 0.09, H / 2 - 0.2, 0.6), (-W / 2 + 0.29, H / 2 - 0.12, 0.45))):   # the burnt planks still burning
    TP.fire(bf, D(x, y, 0), s, seed=20 + i, n=2)
for f in bf.values(): R.put('elbowL', 'burn', surface(f, 70, 2, 1))

CAP = {'elbowL': {'burn': 120}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        each = max(40, cap // len(obs))
        for o in obs: decimate(o, each)
names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
