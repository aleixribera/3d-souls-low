# Starspire's places (pass 447, docs/story/starspire-progress.md "What it does"): what the climb passes, placed by the
# level's harbour.pieces (js/sea-dress.js) beside the walks, never on them (no collision).
#   ss-tower   the lighthouse on the peak: a pale moonstone tower in tiers, gold bands, the lamp room glazed and lit, the
#              great lens inside it holding the stars (a glowing crystal), an iron gallery ring, a dark dome capped by a
#              gold star; its door to the gallery (+z faces the gallery)
#   ss-dome    the observatory beside the orrery court: a round drum, a dark dome split by its slit, the telescope out of it
#   ss-arch    a moonstone arch over a stair's head: two pillars, a lintel, a gold star at its keystone
#   ss-statue  one of the place's statues: a hooded glass figure on a plinth, its hands on a glass blade point down
#   ss-prism   a cluster of glass prisms growing out of the rock
# Modelled in game space (x across, y up, z the piece's front), round each piece's base centre. Flat facets for the cel
# bands and ink. Budget: under 4,000 triangles for all.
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

def ring(r, n, ox=0.0, oz=0.0, a0=0.0): return [(ox + r * math.cos(a0 + i / n * math.tau), oz + r * math.sin(a0 + i / n * math.tau)) for i in range(n)]
def frustum(bm, y0, r0, y1, r1, n=8, ox=0.0, oz=0.0, a0=0.0):
    lo = [bm.verts.new(G(x, y0, z)) for x, z in ring(r0, n, ox, oz, a0)]; hi = [bm.verts.new(G(x, y1, z)) for x, z in ring(r1, n, ox, oz, a0)]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
def gem(bm, c, r, h, n=6, tilt=(0.0, 0.0)):
    """A crystal: a hexagonal prism with a pointed top, leaning by `tilt` (dx, dz per metre up)."""
    x, y, z = c; tx, tz = tilt
    lo = [bm.verts.new(G(x + px, y, z + pz)) for px, pz in ring(r, n)]
    mid = [bm.verts.new(G(x + px + tx * h, y + h, z + pz + tz * h)) for px, pz in ring(r, n)]
    tip = bm.verts.new(G(x + tx * h * 1.35, y + h * 1.35, z + tz * h * 1.35))
    bm.faces.new(lo[::-1])
    for i in range(n):
        bm.faces.new((lo[i], lo[(i + 1) % n], mid[(i + 1) % n], mid[i])); bm.faces.new((mid[i], mid[(i + 1) % n], tip))

STONE, GOLD, DARK, GLASS, LIT = (0.62, 0.63, 0.74), (0.95, 0.72, 0.28), (0.06, 0.06, 0.12), (0.62, 0.74, 0.98), (1.0, 0.86, 0.5)

# ---- the lighthouse ----
N = 12
bm = bmesh.new()
frustum(bm, 0, 7.0, 3.0, 6.6, N)          # the plinth
frustum(bm, 3.0, 5.6, 12.0, 4.8, N)       # the tower
frustum(bm, 12.6, 5.4, 13.4, 5.4, N)      # the gallery floor's slab
frustum(bm, 21.6, 4.6, 22.2, 4.6, N)      # the lamp room's roof ring
finish('ss-tower:stone__stone', bm, 'stone', STONE)
bm = bmesh.new()
for y in (3.0, 7.5, 12.0):   # gold bands; the lowest rises off the plinth's top (its cap sat on the plinth's plane)
    y0, y1 = (3.0, 3.35) if y == 3.0 else (y - 0.35, y - 0.02)   # the upper bands stop short of the stone's cap at 12
    frustum(bm, y0, 5.7 - (y - 3) * 0.09 + 0.06, y1, 5.7 - (y - 3) * 0.09 + 0.06, N)
frustum(bm, 22.2, 4.4, 27.0, 0.6, N)      # the dome (gold, below the star)
gem(bm, (0, 27.0, 0), 0.5, 1.6, 4)        # the star on top
finish('ss-tower:gold__gold', bm, 'gold', GOLD)
bm = bmesh.new()
frustum(bm, 13.4, 4.2, 21.6, 4.2, N)      # the lamp room, glazed and lit
finish('ss-tower:lamp__lamp', bm, 'lamp', LIT)
bm = bmesh.new()
for i in range(N):   # the lamp room's iron mullions and the gallery rail's posts
    a = i / N * math.tau
    box(bm, 4.25 * math.cos(a) - 0.12, 4.25 * math.cos(a) + 0.12, 13.4, 21.6, 4.25 * math.sin(a) - 0.12, 4.25 * math.sin(a) + 0.12)
    box(bm, 5.2 * math.cos(a) - 0.07, 5.2 * math.cos(a) + 0.07, 13.4, 14.5, 5.2 * math.sin(a) - 0.07, 5.2 * math.sin(a) + 0.07)
frustum(bm, 14.4, 5.3, 14.6, 5.3, N)      # the gallery rail
box(bm, -1.0, 1.0, 0, 3.4, 6.6, 7.1)      # the door, on the gallery's side
finish('ss-tower:iron__dark', bm, 'dark', DARK)
bm = bmesh.new()
gem(bm, (0, 14.2, 0), 1.8, 3.6, 8)        # the great lens: the stars kept in it
gem(bm, (0, 18.0, 0), 1.2, -2.6, 8)
finish('ss-tower:lens__glass', bm, 'glass', (0.95, 0.96, 1.0))

# ---- the observatory ----
bm = bmesh.new()
frustum(bm, -12, 7.6, 6.0, 7.0, 16)       # the drum, down to the rock
finish('ss-dome:drum__stone', bm, 'stone', STONE)
bm = bmesh.new()
for k in range(6):   # the dome in rings, a slit left open on its south face
    y0, y1 = 6.0 + k * 1.15, 6.0 + (k + 1) * 1.15
    r0, r1 = 7.0 * math.cos(math.asin(min(1, k / 6))), 7.0 * math.cos(math.asin(min(1, (k + 1) / 6))) + 0.2
    frustum(bm, y0, r0, y1, max(0.4, r1), 16)
finish('ss-dome:dome__dark', bm, 'dark', (0.12, 0.12, 0.26))
bm = bmesh.new()
box(bm, -0.9, 0.9, 6.0, 13.4, 6.2, 7.3)   # the slit's lit edge
tube(bm, [G(0, 9.0, 2.0), G(0, 15.0, 10.0)], [1.0, 0.8], sides=8)   # the telescope out of the slit
finish('ss-dome:scope__gold', bm, 'gold', GOLD)
bm = bmesh.new()
frustum(bm, 6.0, 7.3, 6.5, 7.3, 16)       # the gold band at the dome's foot
finish('ss-dome:band__gold', bm, 'gold', GOLD)

# ---- the arch ----
bm = bmesh.new()
for sx in (-1, 1): box(bm, sx * 6.2 - 0.8, sx * 6.2 + 0.8, -2, 7.5, -0.8, 0.8)
box(bm, -7.2, 7.2, 7.5, 8.8, -1.0, 1.0)
finish('ss-arch:stone__stone', bm, 'stone', STONE)
bm = bmesh.new()
gem(bm, (0, 8.8, 0), 0.6, 1.3, 4)
for sx in (-1, 1): box(bm, sx * 6.2 - 0.9, sx * 6.2 + 0.9, 7.2, 7.6, -0.9, 0.9)   # tucked 0.1 into the lintel: no face shares the lintel's or the pillar's plane
finish('ss-arch:gold__gold', bm, 'gold', GOLD)

# ---- a statue ----
bm = bmesh.new()
box(bm, -1.1, 1.1, -1.5, 1.2, -1.1, 1.1)  # the plinth
finish('ss-statue:plinth__stone', bm, 'stone', STONE)
bm = bmesh.new()
frustum(bm, 1.2, 0.95, 4.2, 0.55, 8)      # the cloaked body
frustum(bm, 4.2, 0.55, 5.3, 0.05, 8)      # the hood's point
finish('ss-statue:cloak__dark', bm, 'dark', (0.1, 0.1, 0.3))
bm = bmesh.new()
gem(bm, (0, 4.15, 0.42), 0.3, 0.55, 6)    # the mask
box(bm, -0.05, 0.05, 1.3, 3.6, 0.85, 0.95)   # the blade, point down before it
box(bm, -0.25, 0.25, 3.4, 3.6, 0.75, 1.05)
for sx in (-1, 1): gem(bm, (sx * 0.6, 3.6, -0.1), 0.18, 1.2, 4, (sx * 0.4, -0.2))   # shards from its shoulders
finish('ss-statue:glass__glass', bm, 'glass', GLASS)

# ---- a prism cluster ----
bm = bmesh.new()
for (x, z, r, h, tx, tz) in ((0, 0, 0.9, 4.2, 0.05, 0.0), (1.3, 0.4, 0.6, 2.8, 0.35, 0.1), (-1.1, 0.6, 0.55, 2.4, -0.4, 0.15), (0.4, -1.1, 0.5, 2.0, 0.1, -0.4), (-0.6, -0.8, 0.4, 1.4, -0.2, -0.3)):
    gem(bm, (x, -0.5, z), r, h, 6, (tx, tz))
finish('ss-prism:glass__glass', bm, 'glass', GLASS)

import bpy
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
result = {'triangles': tris}
