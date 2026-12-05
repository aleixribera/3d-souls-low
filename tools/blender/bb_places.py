# Bellbrawl's places (pass 444, docs/story/bellbrawl-progress.md "The road"): the floating fight-town round the rings,
# placed by the level's harbour.pieces (js/sea-dress.js) beside the decks, never on a walked floor (no collision; a piece
# standing on a deck has a pillar of the level's under it).
#   bb-lantern   a lantern pole on its pile: a cross-arm, three red paper lanterns lit from inside, a gold cap
#   bb-stall     a market stall on its own pontoon: a counter, a striped awning on four poles, baskets and jars
#   bb-stove     the cook boat's stoves on a pontoon: a brick range, two great woks, a chimney, a stack of steamers
#   bb-pavilion  the tea barge's pavilion on a pontoon: a lacquered red frame, a swept-up tiled roof, a low table
#   bb-drum      the drum boat's drum: a huge barrel drum on a lacquered stand, its two heads pale hide, studs round them
#   bb-gantry    the champion's bell gantry: two lacquered posts, a crossbeam with upturned ends, the great bronze bell
# Game space (x across, y up, z the front, +z toward the walk), round each piece's base centre (its floor at y 0; piles
# and pontoon hulls below). Flat facets for the cel bands and ink.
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

def frustum(bm, x, z, y0, r0, y1, r1, n=8):
    lo = [bm.verts.new(G(x + r0 * math.cos(i / n * math.tau), y0, z + r0 * math.sin(i / n * math.tau))) for i in range(n)]
    hi = [bm.verts.new(G(x + r1 * math.cos(i / n * math.tau), y1, z + r1 * math.sin(i / n * math.tau))) for i in range(n)]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))

def barrel(bm, x, y, z, r, h, axis='y', n=10, bulge=1.12, rings=4):
    """A bellied barrel/lantern: stacked frustums, widest in the middle; axis 'y' upright or 'x' lying."""
    ys = [i / rings for i in range(rings + 1)]
    rad = [r * (1 + (bulge - 1) * math.sin(math.pi * t)) for t in ys]
    pts = []
    for t, rr in zip(ys, rad):
        ring = []
        for i in range(n):
            a = i / n * math.tau; u, w = rr * math.cos(a), rr * math.sin(a); s = -h / 2 + t * h
            ring.append(bm.verts.new(G(x + u, y + s, z + w) if axis == 'y' else G(x + s, y + u, z + w)))
        pts.append(ring)
    bm.faces.new(pts[0][::-1] if axis == 'y' else pts[0]); bm.faces.new(pts[-1] if axis == 'y' else pts[-1][::-1])
    for k in range(rings):
        for i in range(n): bm.faces.new((pts[k][i], pts[k][(i + 1) % n], pts[k + 1][(i + 1) % n], pts[k + 1][i]) if axis == 'y' else (pts[k][(i + 1) % n], pts[k][i], pts[k + 1][i], pts[k + 1][(i + 1) % n]))

def pontoon(name, w, d):
    """A plank pontoon the piece stands on, floating: its deck top at y 0, its sides down into the sea."""
    bm = bmesh.new(); box(bm, -w / 2, w / 2, -2.2, 0, -d / 2, d / 2); finish(name + ':pontoon__plank', bm, 'plank', (0.36, 0.22, 0.13))

LACQ, GOLD, PAPER, WOOD, DARK = (0.55, 0.08, 0.05), (0.85, 0.62, 0.2), (1.0, 0.55, 0.2), (0.3, 0.19, 0.11), (0.06, 0.05, 0.05)

# ---- the lantern pole ----
bm = bmesh.new(); H = 6.2
tube(bm, [G(0, -6, 0), G(0, H, 0)], [0.22, 0.17], sides=6)   # down past the sea from the highest deck it stands by
tube(bm, [G(-1.5, H - 0.5, 0), G(1.5, H - 0.5, 0)], [0.1, 0.1], sides=5)
finish('bb-lantern:pole__pole', bm, 'pole', LACQ)   # lacquer red: a dark pole read as nothing at night, its lanterns floating
bm = bmesh.new()
for x, drop in ((-1.3, 0.7), (0, 0.4), (1.3, 0.7)): barrel(bm, x, H - 0.55 - drop - 0.45, 0, 0.32, 0.8, n=8, bulge=1.35)
finish('bb-lantern:paper__lamp', bm, 'lamp', PAPER)
bm = bmesh.new()
for x, drop in ((-1.3, 0.7), (0, 0.4), (1.3, 0.7)):
    box(bm, x - 0.2, x + 0.2, H - 0.55 - drop - 0.06, H - 0.55 - drop + 0.02, -0.2, 0.2); box(bm, x - 0.18, x + 0.18, H - 0.55 - drop - 0.92, H - 0.55 - drop - 0.84, -0.18, 0.18)
    tube(bm, [G(x, H - 0.5, 0), G(x, H - 0.55 - drop, 0)], [0.015, 0.015], sides=3, cap=False)
frustum(bm, 0, 0, H, 0.22, H + 0.4, 0.02, n=6)
finish('bb-lantern:cap__gold', bm, 'gold', GOLD)

# ---- the market stall ----
pontoon('bb-stall', 5.2, 4.2)
bm = bmesh.new()
box(bm, -2.1, 2.1, 0, 1.0, -0.2, 0.7)                                         # the counter
for sx in (-1, 1):
    for z in (-1.7, 0.9): box(bm, sx * 2.2 - 0.08, sx * 2.2 + 0.08, 0, 2.7 if z > 0 else 3.2, z - 0.08, z + 0.08)
finish('bb-stall:frame__post', bm, 'post', WOOD)
bm = bmesh.new()   # the awning, sloping to the front, striped: the red strips here, the pale between in 'cloth'
N_ = 6
for i in range(N_):
    x0, x1 = -2.5 + i * 5.0 / N_, -2.5 + (i + 1) * 5.0 / N_
    v = [bm.verts.new(G(x, y, z)) for x, y, z in ((x0, 3.25, -2.0), (x1, 3.25, -2.0), (x1, 2.55, 1.5), (x0, 2.55, 1.5))]
    w = [bm.verts.new(G(x, y - 0.06, z)) for x, y, z in ((x0, 3.25, -2.0), (x1, 3.25, -2.0), (x1, 2.55, 1.5), (x0, 2.55, 1.5))]
    bm.faces.new(v[::-1]); bm.faces.new(w)
    for k in range(4): bm.faces.new((v[k], v[(k + 1) % 4], w[(k + 1) % 4], w[k]))
    if i % 2 == 0: finish('bb-stall:awning%d__band' % i, bm, 'band', (0.72, 0.1, 0.07)); bm = bmesh.new()
    else: finish('bb-stall:awning%d__cloth' % i, bm, 'cloth', (0.92, 0.86, 0.72)); bm = bmesh.new()
bm = bmesh.new()   # jars and baskets on the counter and the deck
for x in (-1.5, -0.6, 0.4, 1.4): barrel(bm, x, 1.25, 0.25, 0.24, 0.5, n=7, bulge=1.3, rings=2)
for x, z in ((-1.6, 1.4), (1.7, 1.5), (0.6, 1.6)): barrel(bm, x, 0.3, z, 0.38, 0.6, n=8, bulge=1.1, rings=2)
finish('bb-stall:wares__ware', bm, 'ware', (0.62, 0.42, 0.2))

# ---- the cook boat's stoves ----
pontoon('bb-stove', 5.6, 3.6)
bm = bmesh.new()
box(bm, -2.4, 2.4, 0, 1.0, -1.0, 1.0)                                         # the brick range
box(bm, 1.4, 2.2, 1.0, 4.6, -0.9, -0.1)                                       # its chimney
finish('bb-stove:range__brick', bm, 'brick', (0.48, 0.2, 0.14))
bm = bmesh.new()
for x in (-1.3, 0.2): frustum(bm, x, 0.2, 1.0, 0.25, 1.35, 0.68, n=10)       # the woks, black iron
box(bm, 1.3, 2.3, 4.6, 4.75, -1.0, 0.0)
finish('bb-stove:iron__iron', bm, 'iron', DARK)
bm = bmesh.new()
for k in range(3): barrel(bm, -2.0 + 0.0, 1.15 + k * 0.28, -0.6, 0.36, 0.26, n=10, bulge=1.0, rings=1)   # the steamers, stacked
finish('bb-stove:steam__ware', bm, 'ware', (0.7, 0.55, 0.3))
bm = bmesh.new()
for x in (-1.3, 0.2): frustum(bm, x, 0.2, 0.6, 0.4, 1.0, 0.4, n=8)           # the fire's mouths
finish('bb-stove:fire__lamp', bm, 'lamp', (1.0, 0.45, 0.12))

# ---- the tea pavilion ----
pontoon('bb-pavilion', 6.4, 6.4)
bm = bmesh.new()
for sx in (-1, 1):
    for sz in (-1, 1): box(bm, sx * 2.6 - 0.14, sx * 2.6 + 0.14, 0, 3.0, sz * 2.6 - 0.14, sz * 2.6 + 0.14)
for sz in (-1, 1): box(bm, -2.8, 2.8, 2.8, 3.1, sz * 2.6 - 0.16, sz * 2.6 + 0.16)
for sx in (-1, 1): box(bm, sx * 2.6 - 0.16, sx * 2.6 + 0.16, 2.8, 3.1, -2.8, 2.8)
finish('bb-pavilion:frame__lacquer', bm, 'lacquer', LACQ)
bm = bmesh.new()   # the roof: four swept slopes up to a point, the eaves turned up at the corners
E, R0, Y0, Y1 = 3.9, 0.3, 3.1, 5.4
corners = [(-E, -E), (E, -E), (E, E), (-E, E)]
eav = [bm.verts.new(G(x, Y0 + 0.55, z)) for x, z in corners]                 # the upturned corners
mid = [bm.verts.new(G(x, Y0, z)) for x, z in ((0, -E * 0.96), (E * 0.96, 0), (0, E * 0.96), (-E * 0.96, 0))]
top = bm.verts.new(G(0, Y1, 0))
low = bm.verts.new(G(0, Y0 - 0.2, 0))
for i in range(4):
    a, m, b = eav[i], mid[i], eav[(i + 1) % 4]
    bm.faces.new((a, m, top)); bm.faces.new((m, b, top)); bm.faces.new((m, a, low)); bm.faces.new((b, m, low))
finish('bb-pavilion:roof__roof', bm, 'roof', (0.12, 0.22, 0.2))
bm = bmesh.new()
frustum(bm, 0, 0, Y1 - 0.1, 0.18, Y1 + 0.7, 0.02, n=6)                      # the finial
box(bm, -1.0, 1.0, 0.4, 0.55, -0.6, 0.6)                                      # the low tea table
for sx in (-1, 1):
    for sz in (-1, 1): box(bm, sx * 0.85 - 0.06, sx * 0.85 + 0.06, 0, 0.4, sz * 0.48 - 0.06, sz * 0.48 + 0.06)
finish('bb-pavilion:gilt__gold', bm, 'gold', GOLD)

# ---- the great drum ----
pontoon('bb-drum', 4.6, 3.2)
bm = bmesh.new()
for sx in (-1, 1):
    box(bm, sx * 1.7 - 0.15, sx * 1.7 + 0.15, 0, 2.6, -0.9, -0.6); box(bm, sx * 1.7 - 0.15, sx * 1.7 + 0.15, 0, 2.6, 0.6, 0.9)
    box(bm, sx * 1.7 - 0.18, sx * 1.7 + 0.18, 2.2, 2.45, -1.0, 1.0)
box(bm, -1.85, 1.85, 0, 0.25, -1.0, 1.0)
finish('bb-drum:stand__lacquer', bm, 'lacquer', LACQ)
bm = bmesh.new(); barrel(bm, 0, 2.6, 0, 1.25, 2.9, axis='x', n=14, bulge=1.18, rings=4)
finish('bb-drum:shell__lacquer2', bm, 'lacquer2', (0.7, 0.12, 0.06))
bm = bmesh.new()
for sx in (-1, 1):   # the heads, a hair proud of the shell's ends; the studs round them
    v = [bm.verts.new(G(sx * 1.47, 2.6 + 1.2 * math.cos(i / 14 * math.tau), 1.2 * math.sin(i / 14 * math.tau))) for i in range(14)]
    w = [bm.verts.new(G(sx * 1.43, 2.6 + 1.2 * math.cos(i / 14 * math.tau), 1.2 * math.sin(i / 14 * math.tau))) for i in range(14)]
    bm.faces.new(v if sx > 0 else v[::-1]); bm.faces.new(w[::-1] if sx > 0 else w)
    for i in range(14): bm.faces.new((v[i], w[i], w[(i + 1) % 14], v[(i + 1) % 14]) if sx > 0 else (v[(i + 1) % 14], w[(i + 1) % 14], w[i], v[i]))
finish('bb-drum:heads__hide', bm, 'hide', (0.9, 0.82, 0.62))
bm = bmesh.new()
for sx in (-1, 1):
    for i in range(14):
        a = i / 14 * math.tau; y, z = 2.6 + 1.28 * math.cos(a), 1.28 * math.sin(a)
        box(bm, sx * 1.4 - 0.07, sx * 1.4 + 0.07, y - 0.07, y + 0.07, z - 0.07, z + 0.07)
finish('bb-drum:studs__gold', bm, 'gold', GOLD)

# ---- the bell gantry ----
SPAN, GH = 12.0, 9.0
bm = bmesh.new()
for sx in (-1, 1):
    box(bm, sx * SPAN / 2 - 0.3, sx * SPAN / 2 + 0.3, 0, GH, -0.3, 0.3)
    box(bm, sx * SPAN / 2 - 0.5, sx * SPAN / 2 + 0.5, 0, 0.5, -0.5, 0.5)       # its foot
v = [(-SPAN / 2 - 1.6, GH + 1.0), (-SPAN / 2, GH + 0.3), (SPAN / 2, GH + 0.3), (SPAN / 2 + 1.6, GH + 1.0), (SPAN / 2 + 1.5, GH + 1.5), (SPAN / 2, GH + 0.95), (-SPAN / 2, GH + 0.95), (-SPAN / 2 - 1.5, GH + 1.5)]
lo = [bm.verts.new(G(x, y, -0.35)) for x, y in v]; hi = [bm.verts.new(G(x, y, 0.35)) for x, y in v]
bm.faces.new(lo); bm.faces.new(hi[::-1])
for i in range(len(v)): bm.faces.new((lo[(i + 1) % len(v)], lo[i], hi[i], hi[(i + 1) % len(v)]))
box(bm, -SPAN / 2, SPAN / 2, GH - 1.0, GH - 0.7, -0.25, 0.25)                 # the tie beam under it
finish('bb-gantry:frame__lacquer', bm, 'lacquer', LACQ)
bm = bmesh.new()
barrel(bm, 0, GH - 2.4, 0, 1.05, 2.4, n=14, bulge=1.0, rings=3)               # the bell: a bronze cup, flared at the lip
frustum(bm, 0, 0, GH - 3.75, 1.35, GH - 3.6, 1.35, n=14)
frustum(bm, 0, 0, GH - 1.2, 0.95, GH - 0.7, 0.5, n=14)
tube(bm, [G(0, GH - 0.75, 0), G(0, GH + 0.4, 0)], [0.08, 0.08], sides=5)
finish('bb-gantry:bell__bronze', bm, 'bronze', (0.62, 0.44, 0.18))
bm = bmesh.new()
for sx in (-1, 1): frustum(bm, sx * SPAN / 2, 0, GH + 0.95, 0.4, GH + 1.6, 0.05, n=6)
finish('bb-gantry:caps__gold', bm, 'gold', GOLD)

import bpy
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
result = {'triangles': tris}
