# Brassdeep's places (pass 446, docs/story/brassdeep-progress.md "The place"): the salvage town the player walks through,
# placed by the level's harbour.pieces (js/sea-dress.js) beside the rafts, never on them (no collision).
#   bd-pump       a salvage air pump on its stand: a timber case, two brass cylinders, a big iron crank wheel, red hoses
#   bd-shack      a tin shack on a raft: corrugated grey walls, a rust-red roof, a dark door, a lit window
#   bd-spire      a drowned belfry out of the water: a stone tower to below the sea, arched dark openings, a green tile spire
#   bd-crane      a salvage derrick: a lattice mast on a timber base, a raked jib, the fall of rope and the iron hook
#   bd-bell       a diving bell hung from a timber A-frame by a chain: a brass bell, portholes, verdigris bands
#   bd-greatbell  the great diving bell under the boss's deck: a brass bell as wide as the deck, down into the sea
# Modelled in game space (y up), round each piece's base centre. Flat facets for the cel bands and ink.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, snow_lib; importlib.reload(snow_lib)
from snow_lib import G, new_obj, tinted
import snow_lib, bmesh

def tube(bm, pts, radii, **k):
    # snow_lib.tube takes game-space points; ours are written through G (Blender space), so turn them back
    return snow_lib.tube(bm, [(p[0], p[2], -p[1]) for p in pts], radii, **k)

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

def frustum(bm, y0, r0, y1, r1, n=12, cx=0.0, cz=0.0):
    lo = [bm.verts.new(G(cx + r0 * math.cos(i / n * math.tau), y0, cz + r0 * math.sin(i / n * math.tau))) for i in range(n)]
    hi = [bm.verts.new(G(cx + r1 * math.cos(i / n * math.tau), y1, cz + r1 * math.sin(i / n * math.tau))) for i in range(n)]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))

def ring_tube(bm, c, R, r, axis='x', n=14, sides=6):
    pts = []
    for i in range(n + 1):
        a = i / n * math.tau
        if axis == 'x': pts.append(G(c[0], c[1] + R * math.cos(a), c[2] + R * math.sin(a)))
        else: pts.append(G(c[0] + R * math.cos(a), c[1], c[2] + R * math.sin(a)))
    tube(bm, pts, [r] * len(pts), sides=sides)

BRASS, VERD, IRON, STEEL, WOOD = (0.82, 0.55, 0.16), (0.2, 0.62, 0.52), (0.14, 0.15, 0.17), (0.4, 0.42, 0.45), (0.38, 0.28, 0.2)

# ---- the pump ----
bm = bmesh.new(); box(bm, -0.8, 0.8, 0, 1.0, -0.55, 0.55); finish('bd-pump:case__wood', bm, 'wood', WOOD)
bm = bmesh.new()
for x in (-0.4, 0.4): frustum(bm, 1.0, 0.22, 2.0, 0.22, 10, x, 0); frustum(bm, 2.0, 0.26, 2.12, 0.26, 10, x, 0)
finish('bd-pump:cylinders__brass', bm, 'brass', BRASS)
bm = bmesh.new(); ring_tube(bm, (0.95, 0.95, 0), 0.7, 0.05, 'x', 16, 6)
for a in range(4):
    t = a * math.pi / 2; tube(bm, [G(0.95, 0.95, 0), G(0.95, 0.95 + 0.7 * math.cos(t), 0.7 * math.sin(t))], [0.035, 0.035], sides=5)
tube(bm, [G(0.95, 0.95, 0), G(0.7, 0.95, 0)], [0.08, 0.08], sides=6)
finish('bd-pump:wheel__iron', bm, 'iron', IRON)
bm = bmesh.new()
for x, s in ((-0.4, -1), (0.4, 1)):
    tube(bm, [G(x, 2.05, 0), G(x + s * 0.3, 2.3, 0.4), G(x + s * 0.9, 1.0, 1.1), G(x + s * 1.3, 0.12, 1.6), G(x + s * 2.4, 0.08, 2.2)], [0.07] * 5, sides=6)
finish('bd-pump:hoses__hose', bm, 'hose', (0.9, 0.27, 0.1))

# ---- the tin shack ----
bm = bmesh.new(); box(bm, -2.2, 2.2, 0, 2.6, -1.6, 1.6); finish('bd-shack:walls__tin', bm, 'tin', (0.54, 0.6, 0.63))
bm = bmesh.new()
pts = [(-2.5, 3.3, -1.9), (2.5, 3.3, -1.9), (2.5, 2.5, 1.9), (-2.5, 2.5, 1.9)]
top = [bm.verts.new(G(*p)) for p in pts]; bot = [bm.verts.new(G(x, y - 0.15, z)) for x, y, z in pts]
bm.faces.new(top); bm.faces.new(bot[::-1])
for i in range(4): bm.faces.new((top[(i + 1) % 4], top[i], bot[i], bot[(i + 1) % 4]))
box(bm, -2.2, 2.2, 2.6, 3.3, -1.6, -1.4)   # the gable wall under the high side
finish('bd-shack:roof__roof', bm, 'roof', (0.6, 0.28, 0.16))
bm = bmesh.new(); box(bm, -0.5, 0.5, 0, 2.0, 1.6, 1.66); finish('bd-shack:door__dark', bm, 'dark', (0.08, 0.07, 0.06))
bm = bmesh.new(); box(bm, 0.9, 1.7, 1.1, 1.8, 1.6, 1.66); finish('bd-shack:window__window', bm, 'window', (1.0, 0.92, 0.7))

# ---- the drowned spire ----
bm = bmesh.new(); box(bm, -2.6, 2.6, -8, 7, -2.6, 2.6); box(bm, -2.9, 2.9, 6.6, 7.2, -2.9, 2.9); finish('bd-spire:tower__stone', bm, 'stone', (0.55, 0.55, 0.5))
bm = bmesh.new()
for s in (-1, 1):
    box(bm, -0.8, 0.8, 3.0, 5.8, s * 2.6 - 0.03, s * 2.6 + 0.03); box(bm, s * 2.6 - 0.03, s * 2.6 + 0.03, 3.0, 5.8, -0.8, 0.8)
finish('bd-spire:openings__dark', bm, 'dark', (0.06, 0.07, 0.07))
bm = bmesh.new(); frustum(bm, 7.2, 3.0, 13.5, 0.15, 4); finish('bd-spire:roof__tile', bm, 'tile', (0.22, 0.48, 0.4))

# ---- the salvage crane ----
bm = bmesh.new(); box(bm, -1.8, 1.8, 0, 1.2, -1.8, 1.8); finish('bd-crane:base__wood', bm, 'wood', WOOD)
bm = bmesh.new(); H = 13.0
for sx in (-0.7, 0.7):
    for sz in (-0.7, 0.7): tube(bm, [G(sx, 1.2, sz), G(sx * 0.6, H, sz * 0.6)], [0.09, 0.08], sides=5)
for k in range(6):   # cross braces up the mast
    y0, y1 = 1.2 + k * (H - 1.2) / 6, 1.2 + (k + 1) * (H - 1.2) / 6; f0, f1 = 0.7 - 0.28 * k / 6, 0.7 - 0.28 * (k + 1) / 6
    for (ax, az, bx, bz) in ((-1, -1, 1, -1), (1, -1, 1, 1), (1, 1, -1, 1), (-1, 1, -1, -1)):
        tube(bm, [G(ax * f0, y0, az * f0), G(bx * f1, y1, bz * f1)], [0.05, 0.05], sides=4)
jx, jy = 15.0, 21.0   # the jib: from the mast's foot raked out over the water
for sz in (-0.5, 0.5): tube(bm, [G(0.6, 2.0, sz), G(jx, jy, sz * 0.3)], [0.11, 0.08], sides=5)
for k in range(8):
    t0, t1 = k / 8, (k + 1) / 8
    tube(bm, [G(0.6 + (jx - 0.6) * t0, 2 + (jy - 2) * t0, -0.5 + 0.35 * t0), G(0.6 + (jx - 0.6) * t1, 2 + (jy - 2) * t1, 0.5 - 0.35 * t1)], [0.05, 0.05], sides=4)
tube(bm, [G(0, H, 0), G(jx, jy, 0)], [0.04, 0.04], sides=4)   # the stay from mast head to jib tip
finish('bd-crane:lattice__roof', bm, 'roof', (0.6, 0.28, 0.16))
bm = bmesh.new(); tube(bm, [G(jx, jy, 0), G(jx, 6.5, 0)], [0.05, 0.05], sides=5); finish('bd-crane:fall__rope', bm, 'rope', (0.72, 0.6, 0.4))
bm = bmesh.new(); tube(bm, [G(jx, 6.6, 0), G(jx, 5.9, 0), G(jx + 0.35, 5.5, 0), G(jx + 0.6, 5.8, 0)], [0.14, 0.12, 0.1, 0.06], sides=6)
box(bm, jx - 0.4, jx + 0.4, 6.5, 7.1, -0.25, 0.25); finish('bd-crane:hook__iron', bm, 'iron', IRON)

# ---- the diving bell on its frame ----
bm = bmesh.new()
for sx in (-2.2, 2.2):
    tube(bm, [G(sx, 0, -1.6), G(0.0 + sx * 0.12, 5.0, 0)], [0.14, 0.12], sides=5); tube(bm, [G(sx, 0, 1.6), G(sx * 0.12, 5.0, 0)], [0.14, 0.12], sides=5)
tube(bm, [G(-0.4, 5.0, 0), G(0.4, 5.0, 0)], [0.16, 0.16], sides=6)
finish('bd-bell:frame__wood', bm, 'wood', WOOD)
bm = bmesh.new(); tube(bm, [G(0, 5.0, 0), G(0, 3.75, 0)], [0.05, 0.05], sides=4); finish('bd-bell:chain__iron', bm, 'iron', IRON)
bm = bmesh.new(); frustum(bm, 0.6, 1.3, 3.0, 0.9, 12); frustum(bm, 3.0, 0.9, 3.7, 0.35, 12); finish('bd-bell:bell__brass', bm, 'brass', BRASS)
bm = bmesh.new(); frustum(bm, 0.55, 1.36, 0.85, 1.32, 12); frustum(bm, 2.2, 1.04, 2.4, 1.0, 12); finish('bd-bell:bands__verd', bm, 'verd', VERD)
bm = bmesh.new()
for i in range(4):
    a = i / 4 * math.tau + 0.4; c = (1.12 * math.cos(a), 1.65, 1.12 * math.sin(a))
    box(bm, c[0] - 0.22, c[0] + 0.22, c[1] - 0.22, c[1] + 0.22, c[2] - 0.22, c[2] + 0.22)
finish('bd-bell:ports__glass', bm, 'glass', (0.08, 0.2, 0.18))

# ---- the great bell under the boss's deck ----
bm = bmesh.new(); frustum(bm, -14, 24.5, -0.5, 21.4, 28); finish('bd-greatbell:body__brass', bm, 'brass', BRASS)
bm = bmesh.new(); frustum(bm, -4.2, 22.4, -3.0, 22.2, 28); frustum(bm, -1.6, 21.9, -0.6, 21.75, 28); finish('bd-greatbell:bands__verd', bm, 'verd', VERD)
bm = bmesh.new()
for i in range(12):
    a = i / 12 * math.tau; r = 22.15; c = (r * math.cos(a), -2.3, r * math.sin(a))
    frustum(bm, c[1] - 0.6, 0.6, c[1] + 0.6, 0.6, 8, c[0], c[2]) if False else box(bm, c[0] - 0.55, c[0] + 0.55, c[1] - 0.55, c[1] + 0.55, c[2] - 0.55, c[2] + 0.55)
finish('bd-greatbell:ports__glass', bm, 'glass', (0.08, 0.2, 0.18))

import bpy
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
result = {'triangles': tris}
