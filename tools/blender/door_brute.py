# Corvel's Pillager Brute (js/data/corvel-officers.js MODEL_DEFS.crewDoorBrute; pass 321): the plain Brute
# (tools/blender/pillager_brute.py, still Old Hob's and the crew yard's) grown into a special foe. The judges on pass 314
# gave him 4-5/10: a hunched orange lump the player's height, a face that does not read, the door a flat blue board.
# Sculpted as the crew are (crew_lib.py): one rigid piece per game bone at scale 1, named dbrute:<bone>__<slot>; the game
# scales him 1.62x, a head over the Harpooner.
# The look: a gorilla's frame, huge traps and shoulders with the small head sunk low between them, glaring white eyes
# under a heavy scowl and a snarl of teeth in a black beard; a black kerchief and a gold hoop; Brann's red waistcoat open
# on a bare belly, his gold sash; a black iron pauldron chained over the right shoulder; mitten fists, the right one
# wrapped in a knuckle chain. The door (his signature), bigger and meaner: a thick blue house door ringed in black iron,
# studded, with iron spikes hammered out through its face, the brass knocker, its top corner burning.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- door_brute --export
import math, importlib
import bpy, bmesh
import numpy as np
import toon, toon_rig, toon_props, sdf_blender, crew_lib
for m in (sdf_blender, toon_props, toon, toon_rig, crew_lib): importlib.reload(m)
from sdf_sculpt import Field, v3, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim
from toon import smooth_rows, lerp, coat
from toon_rig import P, Rig, surface, cut, band, decimate
from crew_lib import body, split, below_y, above_y, glare, EL, WR, FY, KNEE, WAIST
from mathutils import Matrix, Vector
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.2, 0.06, 0.03), 'eye': (1, 1, 1), 'dark': (0.01, 0.005, 0.004), 'beard': (0.02, 0.01, 0.006), 'cap': (0.012, 0.014, 0.02),
       'vest': (0.69, 0.05, 0.023), 'sash': (0.89, 0.55, 0.1), 'trousers': (0.07, 0.025, 0.01), 'boots': (0.02, 0.01, 0.006),
       'door': (0.2, 0.24, 0.27), 'door2': (0.16, 0.19, 0.2), 'iron': (0.02, 0.02, 0.025), 'brass': (0.85, 0.55, 0.12), 'rope': (0.32, 0.17, 0.06), 'char': (0.01, 0.008, 0.006),
       'burn': (1.0, 0.6, 0.15), 'stripe': (0.92, 0.88, 0.8)}
R = Rig('dbrute:', COL)
SX = 0.44
h = 2.0
B = body(h, SX, head=0.084, neck=-0.02, hy=0.07, chest=0.18, waist=0.16, hips=0.14, depth=0.88, belly=0.8, hand=2.3, limb=1.95, fore=2.05, leg_r=1.4,
         extra=(0.3, 0.6, 0, 0.3, 0.2, 0.1))
def F(name): return B.field(name)

# ---- the head: small, bald, angry, under a black kerchief; a big black beard in one mass --------------------------------
B.head(dict(open=0.75, brow=0.45, eye=1.55, nose=1.45, jaw=1.3, ears=1.1, gaze=(0.0, 0.0), browh=1.05))   # (pass 321) eyes and teeth that read at the game camera
glare(B, tilt=0.5, width=0.26, thick=0.12, lift=0.36)
u = B.rh; hy = B.hy; hz = B.hz
bd = F('beard')
bd.add(ellipsoid(v3((0, hy - 0.55 * u, hz - 1.0 * u)), (1.15 * u, 0.8 * u, 0.9 * u)), 0.0)
bd.add(chain([v3((0, hy - 0.85 * u, hz - 1.2 * u)), v3((0, hy - 1.35 * u, hz - 1.65 * u)), v3((0, hy - 1.6 * u, hz - 1.95 * u))], [0.95 * u, 0.7 * u, 0.3 * u], 0.15 * u), 0.3 * u)   # (pass 321) jutting out, not down: hung to his chest it sank into it in the game
for sx in (-1, 1):
    bd.add(ellipsoid(v3((sx * 0.8 * u, hy - 0.3 * u, hz - 0.5 * u)), (0.32 * u, 0.42 * u, 0.6 * u)), 0.25 * u)
    bd.add(chain([v3((sx * 0.1 * u, hy - 0.98 * u, hz - 0.3 * u)), v3((sx * 0.6 * u, hy - 0.95 * u, hz - 0.5 * u)), v3((sx * 0.85 * u, hy - 0.8 * u, hz - 0.85 * u))],
                 [0.18 * u, 0.16 * u, 0.08 * u], 0.04 * u), 0.03 * u)                                       # the moustache, drooping
bd.sub(ellipsoid(v3((0, hy - 1.05 * u, hz - 0.5 * u)), (0.46 * u, 0.5 * u, 0.3 * u)), 0.05 * u)                   # room for the snarl: his teeth show at the game camera (pass 321)
cap = F('cap')   # (pass 248, judges: "a bandana") a black kerchief, Brann's black headwear: a skullcap down to the brows, knotted at the back with two tails
cap.add(ellipsoid(v3((0, hy + 0.05 * u, hz + 0.2 * u)), (0.95 * u, 0.98 * u, 0.88 * u)), 0.0)
cap.clip(Prim(lambda x, y, z: (hz + 0.3 * u - 0.45 * (y - hy)) - z, P(-9, -9, 9), P(9, 9, -9)), 0.02 * u)   # lower at the back
cap.add(sphere(v3((0, hy + 0.95 * u, hz + 0.25 * u)), 0.22 * u), 0.08 * u)
for sx in (-1, 1): cap.add(chain([v3((sx * 0.1 * u, hy + 1.05 * u, hz + 0.25 * u)), v3((sx * 0.4 * u, hy + 1.45 * u, hz - 0.3 * u)), v3((sx * 0.5 * u, hy + 1.4 * u, hz - 0.9 * u))], [0.17 * u, 0.12 * u, 0.05 * u], 0.03 * u), 0.04 * u)
R.put('head', 'skin', surface(B.F['skin'], 150))
R.put('head', 'eye', surface(B.F['eye'], 70, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 130, 2, 1))
R.put('head', 'beard', surface(bd, 150)); R.put('head', 'cap', surface(cap, 110))
R.put('head', 'brass', TP.revolve('brass', [(0.3 * u, 0.06 * u), (0.38 * u, 0.0), (0.3 * u, -0.06 * u), (0.22 * u, 0.0)], c=(0.92 * u, hy - 0.1 * u, hz - 0.55 * u), axis=(0, -1, 0), seg=14, subd=0))   # a gold hoop in his left ear
neck = F('neck'); neck.add(cone(P(0, 1.45, 0.0), P(0, 1.7, -0.01), 0.17, 0.14), 0.0)
R.put('neck', 'skin', surface(neck, 50))

# ---- the body: a bare barrel of a belly in an open red waistcoat, the gold sash wound round it --------------------------
bod = F('body'); B.torso(bod, 0.0)
for s in (-1, 1): bod.add(sphere(P(s * SX * 0.88, 1.5, 0.0), 0.19), 0.1)                                            # shoulders like hams
for s in (-1, 1): bod.add(ellipsoid(P(s * 0.17, 1.6, -0.05), (0.17, 0.12, 0.15)), 0.12)                             # (pass 321) the traps, a hump the head sinks into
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
vob = surface(vest, 220)
# (pass 334, the judges on pass 330: "a red mass behind a flat door") broad white bands round the red waistcoat, Brann's
# sailors' stripes: his body breaks into stripes at the game camera instead of one red lump beside the door. Cut from the
# waistcoat's own surface (its faces in each band, lifted 12 mm along their normals), so they lie on it exactly.
sob = crew_lib.dup(vob); sob.name = 'stripe'; bm = bmesh.new(); bm.from_mesh(sob.data); bm.normal_update()
inb = lambda zz: any(abs(zz - zc) < 0.05 for zc in (1.12, 1.32, 1.52))
for zc in (1.12, 1.32, 1.52):   # clean edges: the waistcoat's faces split along each band's top and bottom first
    for zz in (zc - 0.05, zc + 0.05):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6, plane_co=Vector((0, 0, zz)), plane_no=Vector((0, 0, 1)))
bm.normal_update()
bmesh.ops.delete(bm, geom=[f for f in bm.faces if not inb(f.calc_center_median().z)], context='FACES')
for v in bm.verts: v.co += v.normal * 0.012
bm.to_mesh(sob.data); bm.free()
mat = bpy.data.materials.get('stripe') or bpy.data.materials.new('stripe'); sob.data.materials.clear(); sob.data.materials.append(mat)
up, down = cut(vob, P(0, WAIST, 0), (0, 0, 1)); R.put('chest', 'vest', up); R.put('spin', 'vest', down)
up, down = cut(sob, P(0, WAIST, 0), (0, 0, 1)); R.put('chest', 'stripe', up); R.put('spin', 'stripe', down)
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

# (pass 321) a black iron pauldron over the right shoulder, three spikes up off it, a strap under the arm: his
# silhouette's top line, opposite the door
pa = F('pauldron'); c = B.sh['r'] + v3((-0.03, 0.0, 0.07))
pa.add(ellipsoid(c, (0.21, 0.22, 0.15)), 0.0)
pa.clip(Prim(lambda x, y, z: (c[2] - 0.09) - z, P(-9, -9, 9), P(9, 9, -9)), 0.02)
for dx, dy in ((-0.06, -0.1), (-0.1, 0.0), (-0.06, 0.1)):
    b0 = c + v3((dx, dy, 0.08)); pa.add(cone(b0, b0 + v3((dx * 0.9, dy * 0.4, 0.17)), 0.05, 0.006), 0.015)
R.put('armR', 'iron', surface(pa, 120))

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
DX, DY, DZ = SX + 0.06, 0.82, 0.3   # (pass 337) back 0.08 for the thicker door: tools/door-probe.cjs stays at 0 m into the player
W, H, T = 0.84, 1.3, 0.14   # (pass 337, the judges on pass 334: no thickness) a thick old door, its edge seen from the camera's angle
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
# (pass 334, the judges on pass 330: "a flat door", "a flat blue board") a house door with a shape: five painted planks with
# dark gaps between them over a black backing, an arched top, three broad iron bands studded with big rivets, a small
# barred window high up, the knocker, and four iron spikes hammered out through it. Each part big enough to read at the
# game camera's ~150 px door.
NP = 5; GAP = 0.02; PW = (W - GAP * (NP - 1)) / NP
def top_of(x): return H / 2 - 0.16 * (2 * x / W) ** 2          # the arch: the middle plank tallest
ir.add(rbox(D(0, -0.04, -0.012), (W / 2 - 0.02, 0.028, H / 2 - 0.1), rad=0.01), 0.0)   # the dark backing the gaps show
for i in range(NP):
    x0 = -W / 2 + PW / 2 + i * (PW + GAP); top = top_of(x0) - (0.09 if i == 0 else 0.0)   # the plank on his right burnt short
    # (pass 337, the judges on pass 334: "a flat, overly bright blue") weathered planks in two worn greys (MODEL_DEFS
    # crewDoorBrute's door and door2, on the grained wood), each a little proud or sunk of the next, split and knotted
    dz = (0.012, -0.008, 0.006, -0.012, 0.01)[i]; top -= (0.0, 0.03, 0.0, 0.05, 0.02)[i]
    R.put('elbowL', 'door' if i % 2 == 0 else 'door2', slab('door', D(x0, (top - H / 2) / 2, dz), (PW / 2, (top + H / 2) / 2, T / 2), 0.012))
    kx, ky = ((0.2, 0.62), (-0.25, 0.3), (0.15, 0.8), (-0.1, 0.45), (0.25, 0.15))[i]
    R.put('elbowL', 'char', TP.revolve('char', [(0.0, 0.0), (0.028, 0.0), (0.02, 0.006), (0.0, 0.006)], c=tuple(D(x0 + kx * PW, -H / 2 + ky * H, dz + T / 2)), axis=tuple(P(0, 0, 1)), seg=5, subd=0))   # a knot
    if i == 0: R.put('elbowL', 'char', slab('char', D(x0, top + 0.03, 0), (PW / 2 - 0.004, 0.03, T / 2 - 0.003), 0.01))
for yy in (0.18, -0.2, -0.52):   # three broad iron bands across the front, wrapped round the edges (pass 337: wider, standing proud)
    ir.add(rbox(D(0, yy, 0.0), (W / 2 + 0.025, T / 2 + 0.03, 0.06), rad=0.014), 0.0)
    for xx in np.linspace(-W / 2 + 0.07, W / 2 - 0.07, 4): ir.add(sphere(D(xx, yy, T / 2 + 0.04), 0.034), 0.01)   # big rivets
wy = 0.43   # the barred window: a dark square in the planks, framed in iron, two bars across
R.put('elbowL', 'char', slab('char', D(0, wy, T / 2 + 0.004), (0.13, 0.11, 0.012), 0.008))
for sx in (-1, 1): ir.add(rbox(D(sx * 0.14, wy, T / 2 + 0.012), (0.02, 0.018, 0.13), rad=0.008), 0.0)
for sz in (-1, 1): ir.add(rbox(D(0, wy + sz * 0.12, T / 2 + 0.012), (0.16, 0.018, 0.02), rad=0.008), 0.0)
for xx in (-0.045, 0.045): ir.add(rbox(D(xx, wy, T / 2 + 0.02), (0.014, 0.014, 0.11), rad=0.006), 0.0)
for xx, yy in ((-0.24, -0.04), (0.24, -0.36), (-0.22, -0.36), (0.0, -0.04)):
    ir.add(cone(D(xx, yy, T / 2), D(xx, yy, T / 2 + 0.26), 0.06, 0.005), 0.012)
br.add(sphere(D(0.27, 0.0, T / 2 + 0.03), 0.045), 0.0)                                                 # the knocker's boss
pts = [D(0.27 + 0.11 * math.sin(a), -0.1 - 0.11 * math.cos(a), T / 2 + 0.04) for a in np.linspace(0, math.tau, 13)]
for a, b in zip(pts, pts[1:]): br.add(cone(a, b, 0.026, 0.026), 0.01)                                     # its ring
rp.add(rbox(D(0, 0, -T / 2 - 0.03), (W / 2 - 0.05, 0.03, 0.05), rad=0.015), 0.0)                      # the brace on its back
brace = [D(-0.02, 0.0, -T / 2 - 0.03), P(SX, FY, 0.18), P(SX, FY, -0.12)]                               # the bar his fist closes round
rp.add(chain(brace, [0.05, 0.035, 0.035], 0.02), 0.02)
for zz, yy in ((0.0, EL - 0.12),):   # the rope round his forearm, tied to the brace
    rp.add(cone(P(SX, yy + 0.025, zz), P(SX, yy - 0.025, zz), 0.165, 0.16), 0.005)
    rp.add(chain([P(SX, yy, 0.12), D(-0.02, 0.18, -T / 2 - 0.03)], [0.03, 0.03], 0.01), 0.01)
R.put('elbowL', 'iron', surface(ir, 200, 2, 1)); R.put('elbowL', 'brass', surface(br, 50, 2, 1)); R.put('elbowL', 'rope', surface(rp, 64, 4, 2))
bf = {}
for i, (x, y, s) in enumerate(((-W / 2 + 0.09, H / 2 - 0.25, 0.6), (-W / 2 + 0.26, H / 2 - 0.12, 0.4))):   # the burnt planks still burning
    TP.fire(bf, D(x, y, 0), s, seed=20 + i, n=2)
for f in bf.values(): R.put('elbowL', 'burn', surface(f, 70, 2, 1))

CAP = {'elbowL': {'burn': 90, 'rope': 48}}   # (pass 337) inside his 3,500 with the thicker door
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        each = max(40, cap // len(obs))
        for o in obs: decimate(o, each)
from toon_rig import tris as _tris
for obs in R.parts.values():   # (pass 337) a sixth off every big piece: the thicker door's planks inside his 3,500 (tests/corvel-foe-figures.cjs)
    for o in obs:
        n = _tris(o)
        if n > 100: decimate(o, int(n * 0.84))
names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
