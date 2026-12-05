# Hushfall's monastery hut (pass 427, PLAN S5 island places): the style board's red-roofed huts on the pillar tops
# (docs/islands/hushfall/style-board.jpg). Whitewashed walls on a basalt plinth, dark timber posts and a beam band, a
# dark door, and a rust-red roof whose eaves sag between the ridge and the corners and curl up at the tips, the monks'
# own colour. Cut for the cel bands and ink: flat facets, every eave a clean silhouette the ink draws.
# Modelled in game space (x along the ridge, y up, z across; the door on +z), round the hut's own base centre; the level
# places it (`harbour.pieces`, js/sea-dress.js); on a walked top a room's unseen pillar is its collision.
#   hf-hut:walls__plaster   the four walls and the two gable ends
#   hf-hut:plinth__stone    the stone step it stands on
#   hf-hut:timber__timber   corner posts, the beam band under the eaves, the door frame, the ridge beam
#   hf-hut:door__dark       the door and the two window slits
#   hf-hut:roof__roof       the roof, a slab with a thickness (seen from below at its eaves)
# Budget: under 1,200 triangles for the five.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, snow_lib; importlib.reload(snow_lib)
from snow_lib import G, new_obj, tinted
import bmesh

W, D, WALL, PL = 3.3, 3.0, 2.3, 0.3          # wall footprint (x, z), wall height over the plinth, plinth height
STEP = 3.6                                    # the plinth's square side: the level's unseen pillar under the hut (HUT, js/levels/hushfall.js)
OX, OZ, RIDGE, THICK = 0.75, 0.9, 1.35, 0.16  # eave overhang along x and z, ridge height over the wall tops, roof thickness

def finish(name, bm, slot, rgb):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new_obj(name, bm); tinted(ob, slot, rgb)
    for p in ob.data.polygons: p.use_smooth = False
    return ob

def box(bm, x0, x1, y0, y1, z0, z1):
    v = [bm.verts.new(G(x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        bm.faces.new([v[i] for i in f])

# ---- the plinth: a square step of stone a little wider than the walls, the size of the hut's collision ----
bm = bmesh.new()
box(bm, -STEP / 2, STEP / 2, 0, PL, -STEP / 2, STEP / 2)
finish('hf-hut:plinth__stone', bm, 'stone', (0.30, 0.30, 0.31))

# ---- the walls and the gable ends (one closed solid: a box with a gabled top along x) ----
y0, y1, top = PL, PL + WALL, PL + WALL + RIDGE * 0.92
bm = bmesh.new()
x0, x1, z0, z1 = -W / 2, W / 2, -D / 2, D / 2
v = {k: bm.verts.new(G(*p)) for k, p in {
    'a': (x0, y0, z0), 'b': (x1, y0, z0), 'c': (x1, y0, z1), 'd': (x0, y0, z1),
    'A': (x0, y1, z0), 'B': (x1, y1, z0), 'C': (x1, y1, z1), 'Dd': (x0, y1, z1),
    'r0': (x0, top, 0), 'r1': (x1, top, 0)}.items()}
for f in (('a', 'd', 'c', 'b'), ('a', 'b', 'B', 'A'), ('c', 'd', 'Dd', 'C'), ('b', 'c', 'C', 'r1', 'B'), ('d', 'a', 'A', 'r0', 'Dd'),
          ('A', 'B', 'r1', 'r0'), ('C', 'Dd', 'r0', 'r1')):
    bm.faces.new([v[k] for k in f])
finish('hf-hut:walls__plaster', bm, 'plaster', (0.86, 0.82, 0.73))

# ---- timber: corner posts, the beam band at the wall tops, the door frame, the ridge beam ----
bm = bmesh.new()
p = 0.13
for sx in (-1, 1):
    for sz in (-1, 1):
        box(bm, sx * W / 2 - p, sx * W / 2 + p, PL, y1, sz * D / 2 - p, sz * D / 2 + p)
box(bm, -W / 2 - p, W / 2 + p, y1 - 0.22, y1, D / 2 - 0.02, D / 2 + 0.1)     # the band, front and back
box(bm, -W / 2 - p, W / 2 + p, y1 - 0.22, y1, -D / 2 - 0.1, -D / 2 + 0.02)
box(bm, -W / 2 - 0.1, -W / 2 + 0.02, y1 - 0.22, y1, -D / 2 - p, D / 2 + p)  # and the ends
box(bm, W / 2 - 0.02, W / 2 + 0.1, y1 - 0.22, y1, -D / 2 - p, D / 2 + p)
dw, dh = 0.95, 1.75                                                          # the door frame
box(bm, -dw / 2 - 0.14, -dw / 2, PL, PL + dh + 0.14, D / 2 - 0.02, D / 2 + 0.08)
box(bm, dw / 2, dw / 2 + 0.14, PL, PL + dh + 0.14, D / 2 - 0.02, D / 2 + 0.08)
box(bm, -dw / 2 - 0.22, dw / 2 + 0.22, PL + dh, PL + dh + 0.16, D / 2 - 0.02, D / 2 + 0.1)
rt = PL + WALL + RIDGE                                                       # the ridge beam, ends sticking out
box(bm, -W / 2 - OX - 0.12, W / 2 + OX + 0.12, rt - 0.02, rt + 0.2, -0.12, 0.12)
finish('hf-hut:timber__timber', bm, 'timber', (0.24, 0.15, 0.09))

# ---- the door and two window slits, dark, a hair proud of the walls ----
bm = bmesh.new()
box(bm, -dw / 2, dw / 2, PL, PL + dh, D / 2, D / 2 + 0.04)
for sx in (-1, 1):
    box(bm, sx * 1.25 - 0.14, sx * 1.25 + 0.14, PL + 1.0, PL + 1.75, D / 2, D / 2 + 0.04)
    xa, xb = sorted((sx * W / 2, sx * (W / 2 + 0.04)))   # a slit in each gable end
    box(bm, xa, xb, PL + 1.0, PL + 1.75, -0.16, 0.16)
finish('hf-hut:door__dark', bm, 'dark', (0.07, 0.05, 0.05))

# ---- the roof: a slab whose surface sags from the ridge to the eaves and curls up at the four tips ----
NX, NZ = 10, 6                                  # strips along the ridge, rows down each slope
A, B = W / 2 + OX, D / 2 + OZ
def surf(u, s, lift):
    """u in -1..1 along the ridge, s in 0..1 from the ridge to the eave, on the slope side sz; lift: the slab's top."""
    sag = 1 - (1 - s) ** 1.6                    # concave: steep by the ridge, flatter at the eave
    curl = 0.32 * abs(u) ** 5 * s ** 2          # the tips lift
    return A * u, PL + WALL + RIDGE - (RIDGE + 0.25) * sag + curl + lift
bm = bmesh.new()
for sz in (-1, 1):
    top = [[bm.verts.new(G(surf(i / NX * 2 - 1, j / NZ, 0)[0], surf(i / NX * 2 - 1, j / NZ, 0)[1], sz * B * j / NZ)) for j in range(NZ + 1)] for i in range(NX + 1)]
    bot = [[bm.verts.new(G(surf(i / NX * 2 - 1, j / NZ, 0)[0], surf(i / NX * 2 - 1, j / NZ, 0)[1] - THICK, sz * B * j / NZ)) for j in range(NZ + 1)] for i in range(NX + 1)]
    for i in range(NX):
        for j in range(NZ):
            bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
            bm.faces.new((bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j]))
    for i in range(NX):                         # the eave's edge
        bm.faces.new((top[i][NZ], top[i + 1][NZ], bot[i + 1][NZ], bot[i][NZ]))
    for i in (0, NX):                           # the two gable edges
        for j in range(NZ):
            bm.faces.new((top[i][j], top[i][j + 1], bot[i][j + 1], bot[i][j]))
    for i in range(NX):                         # closed along the ridge (the other half meets it there)
        bm.faces.new((top[i][0], bot[i][0], bot[i + 1][0], top[i + 1][0]))
finish('hf-hut:roof__roof', bm, 'roof', (0.56, 0.13, 0.09))

import bpy
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
RESULT = {'triangles': tris}
