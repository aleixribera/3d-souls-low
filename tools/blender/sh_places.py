# Stormhold's places (pass 441, docs/story/stormhold-progress.md "What it does"): the whaling village the player walks
# through, placed by the level's harbour.pieces (js/sea-dress.js) beside the stilt-walks, never on them (no collision).
#   sh-house   a steep-roofed house on stilts over the surf: a timber box of weathered grey planks, a black tarred roof
#              steeper than any other island's, a lamp-lit window either side of the door, its stilts down into the sea
#   sh-rack    a drying rack: two A-frames, poles across, strips of whale meat and split fish hung from them
#   sh-light   the lighthouse: a tapering white tower banded red, a gallery, the lantern room lit, a black cap
# Modelled in game space (x along the ridge, y up, z across; the door on +z), round each piece's base centre (the house's
# floor at y 0, its stilts below). Flat facets for the cel bands and ink. Budget: under 2,500 triangles for the three.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, snow_lib; importlib.reload(snow_lib)
from snow_lib import G, new_obj, tinted, tube
import bmesh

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

def prism(bm, pts, y0, y1):
    """A closed prism over a convex outline [(x, z)] from y0 to y1."""
    lo = [bm.verts.new(G(x, y0, z)) for x, z in pts]; hi = [bm.verts.new(G(x, y1, z)) for x, z in pts]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    n = len(pts)
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))

# ---- the house on stilts ----
W, D, WALL, PITCH = 5.2, 4.2, 2.8, 3.4          # walls (x, z), wall height, ridge over the walls (steep: the storm's snow and rain)
bm = bmesh.new()
x0, x1, z0, z1 = -W / 2, W / 2, -D / 2, D / 2
v = {k: bm.verts.new(G(*p)) for k, p in {'a': (x0, 0, z0), 'b': (x1, 0, z0), 'c': (x1, 0, z1), 'd': (x0, 0, z1), 'A': (x0, WALL, z0), 'B': (x1, WALL, z0),
     'C': (x1, WALL, z1), 'Dd': (x0, WALL, z1), 'r0': (x0, WALL + PITCH * 0.95, 0), 'r1': (x1, WALL + PITCH * 0.95, 0)}.items()}
for f in (('a', 'd', 'c', 'b'), ('a', 'b', 'B', 'A'), ('c', 'd', 'Dd', 'C'), ('b', 'c', 'C', 'r1', 'B'), ('d', 'a', 'A', 'r0', 'Dd'), ('A', 'B', 'r1', 'r0'), ('C', 'Dd', 'r0', 'r1')):
    bm.faces.new([v[k] for k in f])
finish('sh-house:walls__plank', bm, 'plank', (0.42, 0.38, 0.34))
bm = bmesh.new()   # the stilts and the deck under the house, the beams at its corners and the door frame
for sx in (-1, 0, 1):
    for sz in (-1, 1):
        box(bm, sx * (W / 2 - 0.1) - 0.18, sx * (W / 2 - 0.1) + 0.18, -9, 0.05, sz * (D / 2 + 0.3) - 0.18, sz * (D / 2 + 0.3) + 0.18)
box(bm, -W / 2 - 0.4, W / 2 + 0.4, -0.35, 0, -D / 2 - 0.6, D / 2 + 1.2)        # the deck, a porch at the door
for sx in (-1, 1):
    for sz in (-1, 1): box(bm, sx * W / 2 - 0.14, sx * W / 2 + 0.14, 0, WALL, sz * D / 2 - 0.14, sz * D / 2 + 0.14)
box(bm, -0.7, -0.52, 0, 2.1, D / 2, D / 2 + 0.1); box(bm, 0.52, 0.7, 0, 2.1, D / 2, D / 2 + 0.1); box(bm, -0.8, 0.8, 2.05, 2.25, D / 2, D / 2 + 0.12)
finish('sh-house:frame__post', bm, 'post', (0.16, 0.12, 0.09))
bm = bmesh.new()   # the door, dark
box(bm, -0.52, 0.52, 0, 2.05, D / 2, D / 2 + 0.05)
finish('sh-house:door__dark', bm, 'dark', (0.06, 0.05, 0.05))
bm = bmesh.new()   # the lamp-lit windows, front and back
for sx in (-1, 1):
    box(bm, sx * 1.6 - 0.4, sx * 1.6 + 0.4, 1.0, 1.9, D / 2, D / 2 + 0.06)
    box(bm, sx * 1.4 - 0.35, sx * 1.4 + 0.35, 1.1, 1.8, -D / 2 - 0.06, -D / 2)
finish('sh-house:windows__window', bm, 'window', (1.0, 0.78, 0.36))
bm = bmesh.new()   # the roof: a tarred slab, steep, its eaves out over the walls
OX, OZ, T = 0.5, 0.7, 0.18
for sz in (-1, 1):
    ez = sz * (D / 2 + OZ); ey = WALL - OZ * PITCH / (D / 2)
    pts = [(-W / 2 - OX, WALL + PITCH, 0), (W / 2 + OX, WALL + PITCH, 0), (W / 2 + OX, ey, ez), (-W / 2 - OX, ey, ez)]
    top = [bm.verts.new(G(x, y, z)) for x, y, z in pts]; bot = [bm.verts.new(G(x, y - T, z)) for x, y, z in pts]
    f = [top, bot[::-1]] if sz > 0 else [top[::-1], bot]
    bm.faces.new(f[0]); bm.faces.new(f[1])
    for i in range(4): bm.faces.new((top[i], top[(i + 1) % 4], bot[(i + 1) % 4], bot[i]) if sz < 0 else (top[(i + 1) % 4], top[i], bot[i], bot[(i + 1) % 4]))
finish('sh-house:roof__roof', bm, 'roof', (0.07, 0.07, 0.08))
bm = bmesh.new()   # a chimney
box(bm, 1.2, 1.8, WALL + 1.0, WALL + PITCH + 1.0, -1.0, -0.4)
finish('sh-house:chimney__stone', bm, 'stone', (0.3, 0.3, 0.32))

# ---- the drying rack ----
bm = bmesh.new()
L_, H_ = 6.0, 2.6
for sx in (-1, 1):
    x = sx * L_ / 2
    for sz in (-1, 1): tube(bm, [G(x, 0, sz * 0.9), G(x, H_, 0)], [0.08, 0.07], sides=5)
for y in (H_ - 0.05, H_ - 0.9):
    tube(bm, [G(-L_ / 2 - 0.3, y, 0), G(L_ / 2 + 0.3, y, 0)], [0.06, 0.06], sides=5)
finish('sh-rack:frame__post', bm, 'post', (0.3, 0.22, 0.15))
bm = bmesh.new()
for i in range(9):
    x = -L_ / 2 + 0.5 + i * (L_ - 1) / 8
    # the two strips on one post overlap in y, so each gets its own width and thickness: no two faces share a plane
    for y, ln, hw, hz in ((H_ - 0.05, 1.1 + 0.3 * (i % 3), 0.14, 0.05), (H_ - 0.9, 0.7 + 0.2 * ((i + 1) % 3), 0.12, 0.04)):
        box(bm, x - hw, x + hw, y - ln, y - 0.12, -hz, hz)
finish('sh-rack:meat__meat', bm, 'meat', (0.55, 0.16, 0.12))

# ---- the lighthouse ----
bm = bmesh.new()
N, H = 10, 20.0
def ring(y, r): return [(r * math.cos(i / N * math.tau), r * math.sin(i / N * math.tau)) for i in range(N)]
def frustum(bm, y0, r0, y1, r1):
    lo = [bm.verts.new(G(x, y0, z)) for x, z in ring(y0, r0)]; hi = [bm.verts.new(G(x, y1, z)) for x, z in ring(y1, r1)]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    for i in range(N): bm.faces.new((lo[i], lo[(i + 1) % N], hi[(i + 1) % N], hi[i]))
rr = lambda y: 3.2 - 1.2 * y / H
for k, (a, b) in enumerate(((0, 5), (5, 10), (10, 15), (15, 20))):
    if k % 2 == 0: frustum(bm, a, rr(a), b, rr(b))
finish('sh-light:white__wall', bm, 'wall', (0.88, 0.86, 0.82))
bm = bmesh.new()
for k, (a, b) in enumerate(((0, 5), (5, 10), (10, 15), (15, 20))):
    if k % 2 == 1: frustum(bm, a, rr(a) + 0.01, b, rr(b) + 0.01)
frustum(bm, H + 2.8, 2.0, H + 3.6, 2.0)            # the cap's red rim
finish('sh-light:bands__band', bm, 'band', (0.62, 0.1, 0.08))
bm = bmesh.new()
frustum(bm, H, 3.0, H + 0.35, 3.0)                  # the gallery
for i in range(N):
    a = i / N * math.tau; box(bm, 2.8 * math.cos(a) - 0.06, 2.8 * math.cos(a) + 0.06, H + 0.35, H + 1.3, 2.8 * math.sin(a) - 0.06, 2.8 * math.sin(a) + 0.06)
frustum(bm, H + 1.2, 3.0, H + 1.35, 3.0)            # its rail
frustum(bm, H + 3.6, 2.2, H + 5.6, 0.2)             # the black cap
finish('sh-light:iron__iron', bm, 'iron', (0.06, 0.06, 0.07))
bm = bmesh.new()
frustum(bm, H + 0.35, 1.7, H + 2.8, 1.7)            # the lantern room, lit
finish('sh-light:lamp__window', bm, 'window', (1.0, 0.85, 0.45))
bm = bmesh.new()
box(bm, -0.6, 0.6, 0, 2.2, rr(0) - 0.2, rr(0) + 0.1)   # its door
finish('sh-light:door__dark', bm, 'dark', (0.06, 0.05, 0.05))

import bpy
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
result = {'triangles': tris}
