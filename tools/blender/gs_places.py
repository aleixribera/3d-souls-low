# Gust Strait's stone places (pass 445; docs/story/guststrait-progress.md "Next" 2: the readers saw the quay, the locks
# and the customs square as Hushfall's flat grey courts). A Dutch harbour's kit, cut for the cel bands and the ink:
#   gs-bollard   a squat cast-iron mooring bollard, black, its cap flared, a white-painted band: along the stone kerbs.
#                Its base centre at the origin.
#     gs-bollard:body__iron   gs-bollard:band__paint
#   gs-gate      one leaf of a lock gate, standing in the chamber water: a tarred timber leaf of heavy planks in a frame
#                (its hinge post at the origin, the leaf along +x for LEAF m, its top at y 0 = the wall's top, down to the
#                sea bed), iron straps across it, and over it the white balance beam lying back along -x onto the wall
#                it hangs from, a capstan post at the beam's end.
#     gs-gate:leaf__tar   gs-gate:frame__timber   gs-gate:strap__iron   gs-gate:beam__paint
#   gs-booth     a toll booth: a white sentry box with a navy pitched roof and trim, a window each side, a red and white
#                toll bar on a post beside it (lowered, pointing along +x). Its base centre at the origin, its door on +z.
#     gs-booth:walls__paint   gs-booth:roof__navy   gs-booth:trim__navy2   gs-booth:glass__dark   gs-booth:bar__red   gs-booth:barw__paint
# Placed by the level (`harbour.pieces`, js/sea-dress.js); each slot painted from `harbour.pieceColors`. Visual only:
# a gate and a booth stand where no one walks (in the chamber water, on the far walls); a bollard is under a body's knee.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- gs_places --export; node tools/pack-baked.cjs guststrait-places
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, snow_lib; importlib.reload(snow_lib)
from snow_lib import G, new_obj, tinted, tube
import bmesh

LEAF, DEPTH = 8.0, 5.5          # a gate leaf's length across the chamber, and how far it goes down from the wall top

def finish(name, bm, slot, rgb, smooth=False):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new_obj(name, bm); tinted(ob, slot, rgb)
    for p in ob.data.polygons: p.use_smooth = smooth
    return ob

def box(bm, x0, x1, y0, y1, z0, z1):
    v = [bm.verts.new(G(x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        bm.faces.new([v[i] for i in f])

# ---- the bollard: a lathe profile (radius by height), a white band round its waist ----
bm = bmesh.new()
prof = [(0.0, 0.3), (0.08, 0.3), (0.14, 0.24), (0.5, 0.2), (0.62, 0.22), (0.7, 0.32), (0.78, 0.32), (0.84, 0.22), (0.86, 0.0)]
tube(bm, [(0, h, 0) for h, _ in prof[1:-1]], [r for _, r in prof[1:-1]], sides=12)
finish('gs-bollard:body__iron', bm, 'iron', (0.05, 0.05, 0.06), smooth=True)
bm = bmesh.new()
tube(bm, [(0, 0.3, 0), (0, 0.44, 0)], [0.215, 0.205], sides=12)
finish('gs-bollard:band__paint', bm, 'paint', (0.95, 0.95, 0.92), smooth=True)

# ---- the lock gate leaf ----
T = 0.5                         # the leaf's thickness
bm = bmesh.new()
box(bm, 0.25, LEAF, -DEPTH, -0.25, -T / 2, T / 2)           # the planked leaf, between its posts and rails
finish('gs-gate:leaf__tar', bm, 'tar', (0.12, 0.09, 0.07))
bm = bmesh.new()
box(bm, -0.05, 0.35, -DEPTH, 0.15, -T / 2 - 0.06, T / 2 + 0.06)      # the heel post (the hinge)
box(bm, LEAF - 0.3, LEAF + 0.05, -DEPTH, 0.1, -T / 2 - 0.06, T / 2 + 0.06)   # the mitre post (where two leaves meet)
for y in (-0.25, -1.6, -3.0, -4.4):                         # the rails across, standing proud of the planks
    box(bm, 0.3, LEAF - 0.3, y - 0.22, y, -T / 2 - 0.05, T / 2 + 0.05)
for i in range(1, 7):                                       # plank seams: thin dark-edged ribs down the face
    x = 0.3 + (LEAF - 0.6) * i / 7
    box(bm, x - 0.03, x + 0.03, -DEPTH + 0.2, -0.3, -T / 2 - 0.02, T / 2 + 0.02)
finish('gs-gate:frame__timber', bm, 'timber', (0.32, 0.22, 0.14))
bm = bmesh.new()
for (y0, y1, x0, x1) in ((-1.0, -0.6, 0.4, LEAF - 0.4), (-3.7, -3.3, 0.4, LEAF - 0.4)):   # two iron straps, diagonal braces
    box(bm, x0, x1, y0, y1, -T / 2 - 0.09, -T / 2 - 0.05); box(bm, x0, x1, y0, y1, T / 2 + 0.05, T / 2 + 0.09)
# a sluice paddle frame in the middle, low
box(bm, LEAF / 2 - 0.6, LEAF / 2 + 0.6, -3.1, -2.0, T / 2 + 0.04, T / 2 + 0.1)
box(bm, LEAF / 2 - 0.6, LEAF / 2 + 0.6, -3.1, -2.0, -T / 2 - 0.1, -T / 2 - 0.04)
finish('gs-gate:strap__iron', bm, 'iron', (0.06, 0.06, 0.07))
bm = bmesh.new()
# the balance beam: from the leaf's mitre end along the top and back over the wall, tapering, painted white
tube(bm, [(LEAF - 0.6, 0.45, 0), (0, 0.55, 0), (-3.6, 0.72, 0), (-5.0, 0.8, 0)], [0.2, 0.26, 0.24, 0.2], sides=6)
box(bm, -5.3, -4.9, -0.1, 0.7, -0.2, 0.2)                   # its post at the end
finish('gs-gate:beam__paint', bm, 'paint', (0.95, 0.95, 0.92))

# ---- the toll booth ----
BW, BD, BH, RO = 1.7, 1.6, 2.4, 0.95                         # walls (x, z), wall height, ridge over the walls
bm = bmesh.new()
x0, x1, z0, z1 = -BW / 2, BW / 2, -BD / 2, BD / 2
v = {k: bm.verts.new(G(*p)) for k, p in {
    'a': (x0, 0, z0), 'b': (x1, 0, z0), 'c': (x1, 0, z1), 'd': (x0, 0, z1),
    'A': (x0, BH, z0), 'B': (x1, BH, z0), 'C': (x1, BH, z1), 'Dd': (x0, BH, z1),
    'r0': (x0, BH + RO, 0), 'r1': (x1, BH + RO, 0)}.items()}
for f in (('a', 'd', 'c', 'b'), ('a', 'b', 'B', 'A'), ('c', 'd', 'Dd', 'C'), ('b', 'c', 'C', 'r1', 'B'), ('d', 'a', 'A', 'r0', 'Dd'),
          ('A', 'B', 'r1', 'r0'), ('C', 'Dd', 'r0', 'r1')):
    bm.faces.new([v[k] for k in f])
finish('gs-booth:walls__paint', bm, 'paint', (0.95, 0.95, 0.92))
bm = bmesh.new()
OV, TH = 0.25, 0.12                                         # the roof: two slabs over the ridge, eaves out
for sz in (-1, 1):
    pts = [(x0 - OV, BH + RO, 0), (x1 + OV, BH + RO, 0), (x1 + OV, BH - 0.12, sz * (BD / 2 + OV)), (x0 - OV, BH - 0.12, sz * (BD / 2 + OV))]
    top = [bm.verts.new(G(x, y, z)) for x, y, z in pts]; bot = [bm.verts.new(G(x, y - TH, z)) for x, y, z in pts]
    bm.faces.new(top if sz > 0 else list(reversed(top))); bm.faces.new(list(reversed(bot)) if sz > 0 else bot)
    for i in range(4):
        j = (i + 1) % 4; bm.faces.new((top[i], top[j], bot[j], bot[i]) if sz > 0 else (top[j], top[i], bot[i], bot[j]))
finish('gs-booth:roof__navy', bm, 'navy', (0.08, 0.14, 0.3))
bm = bmesh.new()
p = 0.09
for sx in (-1, 1):
    for sz in (-1, 1): box(bm, sx * BW / 2 - p, sx * BW / 2 + p, 0, BH, sz * BD / 2 - p, sz * BD / 2 + p)
box(bm, x0 - p, x1 + p, 0, 0.35, z0 - p, z1 + p)            # a dark skirting round the foot
box(bm, -0.42, 0.42, 0, 1.9, z1, z1 + 0.05)                 # the door
finish('gs-booth:trim__navy2', bm, 'navy2', (0.06, 0.1, 0.22))
bm = bmesh.new()
for sx in (-1, 1): box(bm, sx * BW / 2 - (0.04 if sx > 0 else 0), sx * BW / 2 + (0.04 if sx < 0 else 0), 1.2, 1.9, -0.45, 0.45)
box(bm, -0.55, 0.55, 1.2, 1.9, z0 - 0.04, z0)
finish('gs-booth:glass__dark', bm, 'dark', (0.05, 0.06, 0.08))
# the toll bar: a post, and the bar lowered along +x from it, red and white in bands
PX, BL, BY = BW / 2 + 0.5, 4.2, 1.05
bm = bmesh.new()
box(bm, PX - 0.12, PX + 0.12, 0, BY + 0.2, -0.12, 0.12)
n = 6
for i in range(0, n, 2): box(bm, PX + BL * i / n, PX + BL * (i + 1) / n, BY - 0.08, BY + 0.08, -0.07, 0.07)
finish('gs-booth:bar__red', bm, 'red', (0.75, 0.1, 0.07))
bm = bmesh.new()
for i in range(1, n, 2): box(bm, PX + BL * i / n, PX + BL * (i + 1) / n, BY - 0.08, BY + 0.08, -0.07, 0.07)
finish('gs-booth:barw__paint', bm, 'paint', (0.95, 0.95, 0.92))

import bpy
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
RESULT = {'triangles': tris}
