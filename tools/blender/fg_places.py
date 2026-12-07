# Frostgate's places (pass 459, docs/story/frostgate-progress.md "Log": the readers saw the yard and the parade ground as
# plain walled boxes). A star fort's kit in snow, cut for the cel bands and the ink, placed by the level's
# harbour.pieces (js/sea-dress.js). Built in game axes (x east, y up, z north) round each piece's base:
#   fg-barracks   a bay of the barracks block that walls the yard and the parade ground: pale stone over a dark rusticated
#                 base, two storeys of tall white-framed windows with navy shutters (two of them lit), a cornice, a slate
#                 roof with snow on it and a chimney. Its face in the plane z = 0, facing +z (into the court); SPAN m wide
#                 along x, so a level lays bays end to end along a wall (each stretched a little to fit).
#   fg-barracksdoor  the same bay with a door: steps, a navy door under a white pediment, a lamp each side.
#   fg-parapet    a bay of the fort's parapet: a snow-capped stone breastwork with one embrasure, its inner face at z = 0
#                 (the rail's outer side), SPAN_P m along x; stands outside a wall walk's rail.
#   fg-scarp      a bay of the fort's outer wall seen from the ice: a battered stone face with a gun port and a muzzle in
#                 it, a string course and a snowy parapet on top; face at z = 0 facing +z, its foot at y 0, SCARP_H tall.
#   fg-sentry     a sentry turret (bartizan) for a point of the fort: corbels under a round stone box, a slit window,
#                 a conical slate roof with snow and a ball finial. Its centre at the origin, its floor at y 0.
#   fg-gatehouse  the parade gate: two great pylons with a high entablature, a pediment and the navy's crest (an anchor
#                 on a navy shield) between them; the way through along z, GATE_W m clear between the pylons.
#   fg-cannon     a fort gun on its wooden truck carriage with a stack of shot, its muzzle toward +z.
#   fg-flag       a flagpole on a stone plinth, the navy ensign stiff in the wind along +x.
#   fg-ice        a pressure ridge of broken pack ice: blue-white shards heaved up at angles, about 4 m across.
#   fg-stores     a heap of stores under snow: barrels, crates and a lashed tarpaulin, about 3 m across.
# Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- fg_places --export; node tools/pack-baked.cjs frostgate-places
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, snow_lib; importlib.reload(snow_lib)
from snow_lib import G, new_obj, tinted, tube, box
import bmesh

SPAN, SPAN_P, SCARP_W, SCARP_H, GATE_W = 10.0, 6.0, 10.0, 9.0, 12.0
STONE, BASE, TRIM, GLASS, LIT, SLATE, SNOW = (0.74, 0.74, 0.76), (0.42, 0.43, 0.48), (0.95, 0.95, 0.93), (0.1, 0.14, 0.26), (1.0, 0.86, 0.52), (0.3, 0.34, 0.42), (0.95, 0.97, 1.0)
NAVY, RED, GOLD, IRON, WOOD, ICE, ICE2, TARP = (0.1, 0.16, 0.42), (0.6, 0.1, 0.1), (0.85, 0.66, 0.2), (0.1, 0.1, 0.12), (0.42, 0.3, 0.2), (0.72, 0.86, 0.95), (0.5, 0.72, 0.88), (0.5, 0.48, 0.36)

def finish(name, bm, slot, rgb):
    # (no remove_doubles: stacked frustums share a ring, and welding it leaves an inside-out solid)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new_obj(name, bm); tinted(ob, slot, rgb)
    for p in ob.data.polygons: p.use_smooth = False
    return ob

def prism(bm, pts, y0, y1):
    """A vertical prism over a game-space outline [(x, z)], y0 to y1."""
    lo = [bm.verts.new(G(x, y0, z)) for x, z in pts]; hi = [bm.verts.new(G(x, y1, z)) for x, z in pts]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    n = len(pts)
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))

def hull(bm, P):
    """A closed solid from 8 game-space corners: bottom 4 then top 4, each ring in the same order."""
    v = [bm.verts.new(G(*p)) for p in P]
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): bm.faces.new([v[i] for i in f])

def frustum(bm, y0, r0, y1, r1, n=12, cx=0.0, cz=0.0):
    lo = [bm.verts.new(G(cx + r0 * math.cos(i / n * math.tau), y0, cz + r0 * math.sin(i / n * math.tau))) for i in range(n)]
    hi = [bm.verts.new(G(cx + r1 * math.cos(i / n * math.tau), y1, cz + r1 * math.sin(i / n * math.tau))) for i in range(n)]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))

def gable(bm, x0, x1, y0, y1, z0, z1, over=0.0):
    """A roof prism, its ridge along x over z's middle, eaves at y0 (overhanging z0..z1 by `over`), ridge at y1."""
    zm = (z0 + z1) / 2
    a = [bm.verts.new(G(x, y0, z)) for x, z in ((x0, z0 - over), (x0, z1 + over))] + [bm.verts.new(G(x0, y1, zm))]
    b = [bm.verts.new(G(x, y0, z)) for x, z in ((x1, z0 - over), (x1, z1 + over))] + [bm.verts.new(G(x1, y1, zm))]
    bm.faces.new((a[0], a[2], a[1])); bm.faces.new((b[0], b[1], b[2]))
    for i, j in ((0, 1), (1, 2), (2, 0)): bm.faces.new((a[i], b[i], b[j], a[j]))

def snowcap(bm, x0, x1, y0, y1, z0, z1, over, t=0.12):
    """Snow lying on both slopes of a gable() roof, from the ridge most of the way down."""
    zm = (z0 + z1) / 2
    for zs in (z0 - over, z1 + over):
        k = 0.62; ye = y1 + (y0 - y1) * k; ze = zm + (zs - zm) * k
        hull(bm, [(x0 + 0.1, y1 - 0.02, zm), (x1 - 0.1, y1 - 0.02, zm), (x1 - 0.1, ye, ze), (x0 + 0.1, ye, ze),
                  (x0 + 0.1, y1 + t, zm), (x1 - 0.1, y1 + t, zm), (x1 - 0.1, ye + t, ze), (x0 + 0.1, ye + t, ze)])

# ---------------------------------------------------------------------------------------------------------------------
# The barracks bay (and its door variant)
DEEP, EAVE, RIDGE = 7.0, 9.6, 13.0
WX = (-3.3, 0.0, 3.3)                 # the windows' centres along the bay
def barracks(name, door):
    bm = bmesh.new()
    box(bm, -SPAN / 2, SPAN / 2, 1.3, EAVE, -DEEP, 0)                                   # the body, pale stone
    for x in (-SPAN / 2, SPAN / 2): box(bm, x - 0.35, x + 0.35, 1.3, EAVE, -0.1, 0.22)  # pilasters at the bay's ends (hide the joins)
    box(bm, 3.4, 4.2, EAVE, RIDGE + 1.4, -4.2, -2.6)                                     # the chimney
    finish(f'{name}:body__stone', bm, 'stone', STONE)
    bm = bmesh.new()
    box(bm, -SPAN / 2 - 0.02, SPAN / 2 + 0.02, -0.4, 1.3, -DEEP, 0.12)                  # the rusticated base
    for x in [-SPAN / 2 + 0.9 * i for i in range(12)]:                                   # its block joints (thin dark ribs)
        if -SPAN / 2 < x < SPAN / 2: box(bm, x - 0.03, x + 0.03, -0.2, 1.25, 0.12, 0.15)
    finish(f'{name}:base__base', bm, 'base', BASE)
    bm = bmesh.new()
    box(bm, -SPAN / 2 - 0.05, SPAN / 2 + 0.05, 4.9, 5.15, -0.1, 0.3)                    # the string course between the storeys
    box(bm, -SPAN / 2 - 0.05, SPAN / 2 + 0.05, EAVE - 0.35, EAVE, -0.1, 0.45)           # the cornice
    box(bm, -SPAN / 2 - 0.05, SPAN / 2 + 0.05, EAVE, EAVE + 0.15, -0.3, 0.6)
    for lvl, (y0, y1) in enumerate(((2.0, 4.2), (5.8, 8.3))):
        for x in WX:
            if door and lvl == 0 and abs(x) < 1: continue
            box(bm, x - 0.85, x + 0.85, y0 - 0.25, y0, 0, 0.3)                             # the sill
            box(bm, x - 0.75, x - 0.6, y0, y1, 0, 0.14); box(bm, x + 0.6, x + 0.75, y0, y1, 0, 0.14)
            box(bm, x - 0.75, x + 0.75, y1, y1 + 0.2, 0, 0.18)                             # the frame's head
            box(bm, x - 0.6, x + 0.6, (y0 + y1) / 2 - 0.04, (y0 + y1) / 2 + 0.04, 0, 0.1)  # the glazing bar
            box(bm, x - 0.03, x + 0.03, y0, y1, 0, 0.1)
    if door:
        box(bm, -1.3, 1.3, 3.6, 3.85, 0, 0.35)                                            # the pediment's base
        hull(bm, [(-1.5, 3.85, 0), (1.5, 3.85, 0), (1.5, 3.85, 0.35), (-1.5, 3.85, 0.35), (-0.02, 4.6, 0), (0.02, 4.6, 0), (0.02, 4.6, 0.35), (-0.02, 4.6, 0.35)])
        for x in (-1.15, 0.95): box(bm, x, x + 0.2, 0, 3.6, 0, 0.25)                      # the door's pilasters
        for k, w in enumerate((1.9, 1.6, 1.3)): box(bm, -w, w, -0.4 + 0.15 * k, -0.25 + 0.15 * k, 0, 1.6 - 0.45 * k)   # the steps
    finish(f'{name}:trim__trim', bm, 'trim', TRIM)
    bm = bmesh.new(); lit = bmesh.new()
    for lvl, (y0, y1) in enumerate(((2.0, 4.2), (5.8, 8.3))):
        for i, x in enumerate(WX):
            if door and lvl == 0 and abs(x) < 1: continue
            box(lit if (lvl + i) % 3 == 1 else bm, x - 0.6, x + 0.6, y0, y1, -0.05, 0.03)
    finish(f'{name}:glass__glass', bm, 'glass', GLASS)
    finish(f'{name}:lit__lit', lit, 'lit', LIT)
    bm = bmesh.new()
    for lvl, (y0, y1) in enumerate(((2.0, 4.2), (5.8, 8.3))):
        for x in WX:
            if door and lvl == 0 and abs(x) < 1: continue
            for s in (-1, 1): box(bm, x + s * 0.78 if s > 0 else x - 1.38, x + 1.38 if s > 0 else x - 0.78, y0, y1, 0, 0.08)
    if door: box(bm, -0.9, 0.9, 0, 3.4, -0.05, 0.06)                                     # the door
    finish(f'{name}:shutters__navy', bm, 'navy', NAVY)
    bm = bmesh.new(); gable(bm, -SPAN / 2 - 0.02, SPAN / 2 + 0.02, EAVE + 0.1, RIDGE, -DEEP, 0, over=0.7); finish(f'{name}:roof__slate', bm, 'slate', SLATE)
    bm = bmesh.new(); snowcap(bm, -SPAN / 2, SPAN / 2, EAVE + 0.1, RIDGE, -DEEP, 0, 0.7)
    box(bm, 3.3, 4.3, RIDGE + 1.4, RIDGE + 1.6, -4.3, -2.5)                              # snow on the chimney
    box(bm, -SPAN / 2 - 0.05, SPAN / 2 + 0.05, EAVE + 0.15, EAVE + 0.27, 0.0, 0.62)      # snow along the cornice
    finish(f'{name}:snow__snow', bm, 'snow', SNOW)
    if door:
        bm = bmesh.new()
        for x in (-1.75, 1.75): box(bm, x - 0.18, x + 0.18, 2.6, 3.1, 0.1, 0.45)
        finish(f'{name}:lamps__lit', bm, 'lit', LIT)

barracks('fg-barracks', False)
barracks('fg-barracksdoor', True)

# ---------------------------------------------------------------------------------------------------------------------
# The parapet bay: a breastwork outside the rail, an embrasure in its middle, snow on its merlons
PH, PT = 1.7, 1.1
bm = bmesh.new()
box(bm, -SPAN_P / 2, -0.55, -2.5, PH, -PT, 0); box(bm, 0.55, SPAN_P / 2, -2.5, PH, -PT, 0)
box(bm, -0.55, 0.55, -2.5, 0.85, -PT, 0)                                                 # the embrasure's sill
finish('fg-parapet:wall__stone', bm, 'stone', STONE)
bm = bmesh.new()
for x0, x1 in ((-SPAN_P / 2, -0.55), (0.55, SPAN_P / 2)): box(bm, x0 - 0.0, x1, PH, PH + 0.16, -PT - 0.08, 0.08)
box(bm, -SPAN_P / 2, SPAN_P / 2, -2.6, -2.35, -PT - 0.1, 0.1)                            # the cordon at the floor's edge
finish('fg-parapet:coping__trim', bm, 'trim', TRIM)
bm = bmesh.new()
for x0, x1 in ((-SPAN_P / 2, -0.55), (0.55, SPAN_P / 2)):
    hull(bm, [(x0 + 0.05, PH + 0.16, -PT), (x1 - 0.05, PH + 0.16, -PT), (x1 - 0.05, PH + 0.16, 0), (x0 + 0.05, PH + 0.16, 0),
              (x0 + 0.2, PH + 0.42, -PT + 0.3), (x1 - 0.2, PH + 0.42, -PT + 0.3), (x1 - 0.2, PH + 0.42, -0.25), (x0 + 0.2, PH + 0.42, -0.25)])
box(bm, -0.5, 0.5, 0.85, 0.97, -PT + 0.1, -0.05)
finish('fg-parapet:snow__snow', bm, 'snow', SNOW)

# ---------------------------------------------------------------------------------------------------------------------
# The scarp bay: the fort's stone face, from its foot (y 0) to its top (SCARP_H): a dark plinth, coursed masonry, a
# buttress at each end (they hide where two bays meet), a gun port framed in white with its muzzle out, a white cordon
# and snow along the top. Face at z = 0 facing +z, the body back to z = -3. A level stretches it to its height.
D3 = 3.0
bm = bmesh.new(); box(bm, -SCARP_W / 2, SCARP_W / 2, 0, SCARP_H, -D3, 0); finish('fg-scarp:wall__stone', bm, 'stone', STONE)
bm = bmesh.new()
box(bm, -SCARP_W / 2 - 0.05, SCARP_W / 2 + 0.05, 0, 1.6, -D3, 0.18)                       # the plinth
for k in range(6): y = 2.6 + k * 1.05; box(bm, -SCARP_W / 2, SCARP_W / 2, y, y + 0.07, -D3, 0.04)   # the courses
for x in (-SCARP_W / 2 + 0.45, SCARP_W / 2 - 0.45): box(bm, x - 0.45, x + 0.45, 0, SCARP_H - 0.5, -D3, 0.4)   # buttresses
finish('fg-scarp:courses__base', bm, 'base', BASE)
bm = bmesh.new()
box(bm, -1.15, 1.15, 2.4, 2.6, -0.2, 0.2); box(bm, -1.15, 1.15, 4.0, 4.25, -0.2, 0.2)       # the port's sill and head
box(bm, -1.15, -0.9, 2.6, 4.0, -0.2, 0.2); box(bm, 0.9, 1.15, 2.6, 4.0, -0.2, 0.2)
box(bm, -SCARP_W / 2 - 0.08, SCARP_W / 2 + 0.08, SCARP_H - 0.5, SCARP_H - 0.2, -D3, 0.25)   # the cordon
finish('fg-scarp:trim__trim', bm, 'trim', TRIM)
bm = bmesh.new(); box(bm, -0.9, 0.9, 2.6, 4.0, -0.5, 0.03); finish('fg-scarp:port__glass', bm, 'glass', (0.05, 0.06, 0.1))
bm = bmesh.new(); tube(bm, [(0, 3.2, -0.4), (0, 3.2, 0.6), (0, 3.2, 0.75)], [0.34, 0.27, 0.31], sides=10); finish('fg-scarp:muzzle__iron', bm, 'iron', IRON)
bm = bmesh.new()
box(bm, -SCARP_W / 2 - 0.05, SCARP_W / 2 + 0.05, SCARP_H - 0.2, SCARP_H + 0.15, -D3, 0.3)
box(bm, -1.2, 1.2, 4.25, 4.4, -0.2, 0.25)
for x in (-SCARP_W / 2 + 0.45, SCARP_W / 2 - 0.45): box(bm, x - 0.5, x + 0.5, 1.6, 1.75, 0.15, 0.45)
finish('fg-scarp:snow__snow', bm, 'snow', SNOW)

# ---------------------------------------------------------------------------------------------------------------------
# The sentry turret: corbels, a round box with a slit, a cone roof with snow, a ball
bm = bmesh.new()
frustum(bm, -2.2, 0.35, 0.0, 1.35, 12)                                                   # the corbelled cone under it
frustum(bm, 0.0, 1.35, 2.6, 1.35, 12)
finish('fg-sentry:body__stone', bm, 'stone', STONE)
bm = bmesh.new()
frustum(bm, -0.25, 1.45, 0.0, 1.45, 12); frustum(bm, 2.6, 1.5, 2.85, 1.5, 12)
finish('fg-sentry:rings__trim', bm, 'trim', TRIM)
bm = bmesh.new()
for a in (0.0, math.pi * 2 / 3, -math.pi * 2 / 3):
    cx, cz = 1.37 * math.sin(a), 1.37 * math.cos(a)
    hull(bm, [(cx - 0.12 * math.cos(a), 0.9, cz + 0.12 * math.sin(a)), (cx + 0.12 * math.cos(a), 0.9, cz - 0.12 * math.sin(a)),
              (cx + 0.12 * math.cos(a) + 0.06 * math.sin(a), 0.9, cz - 0.12 * math.sin(a) + 0.06 * math.cos(a)), (cx - 0.12 * math.cos(a) + 0.06 * math.sin(a), 0.9, cz + 0.12 * math.sin(a) + 0.06 * math.cos(a)),
              (cx - 0.12 * math.cos(a), 2.1, cz + 0.12 * math.sin(a)), (cx + 0.12 * math.cos(a), 2.1, cz - 0.12 * math.sin(a)),
              (cx + 0.12 * math.cos(a) + 0.06 * math.sin(a), 2.1, cz - 0.12 * math.sin(a) + 0.06 * math.cos(a)), (cx - 0.12 * math.cos(a) + 0.06 * math.sin(a), 2.1, cz + 0.12 * math.sin(a) + 0.06 * math.cos(a))])
finish('fg-sentry:slits__glass', bm, 'glass', (0.05, 0.06, 0.1))
bm = bmesh.new(); frustum(bm, 2.85, 1.75, 5.2, 0.12, 12); finish('fg-sentry:roof__slate', bm, 'slate', SLATE)
bm = bmesh.new(); frustum(bm, 3.6, 1.32, 4.75, 0.5, 12); finish('fg-sentry:snow__snow', bm, 'snow', SNOW)
bm = bmesh.new(); frustum(bm, 5.1, 0.12, 5.4, 0.22, 8); frustum(bm, 5.4, 0.22, 5.75, 0.02, 8); finish('fg-sentry:ball__gold', bm, 'gold', GOLD)

# ---------------------------------------------------------------------------------------------------------------------
# The gatehouse: two pylons, a high entablature, a pediment with the crest
GH, GD = 9.5, 2.2                     # the entablature's underside; the pylons' half depth along the way (inside the gate's own floor)
half = GATE_W / 2
bm = bmesh.new()
for s in (-1, 1):
    box(bm, s * half if s > 0 else -half - 3.6, half + 3.6 if s > 0 else -half, -0.4, GH + 2.6, -GD, GD)   # a pylon
box(bm, -half, half, GH, GH + 2.6, -GD, GD)                                              # the entablature across
hull(bm, [(-half - 3.2, GH + 2.9, -1.8), (half + 3.2, GH + 2.9, -1.8), (half + 3.2, GH + 2.9, 1.8), (-half - 3.2, GH + 2.9, 1.8),
          (-0.1, GH + 5.6, -1.8), (0.1, GH + 5.6, -1.8), (0.1, GH + 5.6, 1.8), (-0.1, GH + 5.6, 1.8)])   # the pediment
finish('fg-gatehouse:body__stone', bm, 'stone', STONE)
bm = bmesh.new()
for s in (-1, 1):
    x0, x1 = (half, half + 3.6) if s > 0 else (-half - 3.6, -half)
    box(bm, x0 - 0.15, x1 + 0.15, -0.4, 1.6, -GD - 0.15, GD + 0.15)                      # the pylon's plinth
    for k in range(4): box(bm, x0 - 0.06, x1 + 0.06, 2.6 + k * 2.0, 2.75 + k * 2.0, -GD - 0.06, GD + 0.06)   # bands of rustication
box(bm, -half - 3.8, half + 3.8, GH + 2.6, GH + 2.9, -2.2, 2.2)                          # the cornice
box(bm, -half, half, GH - 0.1, GH + 0.35, -2.1, 2.1)                                     # the architrave
finish('fg-gatehouse:trim__trim', bm, 'trim', TRIM)
bm = bmesh.new()
for z in (GD, -GD):                                                                     # the crest on both faces: a shield
    sz = 1 if z > 0 else -1
    hull(bm, [(-1.3, GH + 0.5, z), (1.3, GH + 0.5, z), (1.3, GH + 0.5, z + sz * 0.25), (-1.3, GH + 0.5, z + sz * 0.25),
              (-1.3, GH + 2.4, z), (1.3, GH + 2.4, z), (1.3, GH + 2.4, z + sz * 0.25), (-1.3, GH + 2.4, z + sz * 0.25)])
finish('fg-gatehouse:shield__navy', bm, 'navy', NAVY)
bm = bmesh.new()
for z in (GD + 0.3, -GD - 0.3):
    sz = 1 if z > 0 else -1
    box(bm, -0.09, 0.09, GH + 0.8, GH + 2.15, z - 0.04, z + 0.04)                          # the anchor's shank
    box(bm, -0.5, 0.5, GH + 1.85, GH + 1.97, z - 0.04, z + 0.04)                           # its stock
    hull(bm, [(-0.7, GH + 1.0, z - 0.04), (-0.55, GH + 0.8, z - 0.04), (-0.55, GH + 0.8, z + 0.04), (-0.7, GH + 1.0, z + 0.04),
              (0.7, GH + 1.0, z - 0.04), (0.55, GH + 0.8, z - 0.04), (0.55, GH + 0.8, z + 0.04), (0.7, GH + 1.0, z + 0.04)])   # its arms
    frustum(bm, GH + 2.15, 0.16, GH + 2.35, 0.16, 8, 0, z)
for s in (-1, 1): frustum(bm, GH + 2.9, 0.3, GH + 3.6, 0.05, 8, s * (half + 1.8), 0)   # gilt finials on the pylons
finish('fg-gatehouse:anchor__gold', bm, 'gold', GOLD)
bm = bmesh.new()
for s in (-1, 1): box(bm, (half if s > 0 else -half - 3.6) - 0.1, (half + 3.6 if s > 0 else -half) + 0.1, GH + 2.6, GH + 2.82, -GD - 0.1, GD + 0.1)
hull(bm, [(-half - 3.0, GH + 2.95, -1.9), (half + 3.0, GH + 2.95, -1.9), (half + 3.0, GH + 2.95, 1.9), (-half - 3.0, GH + 2.95, 1.9),
          (-half - 2.0, GH + 3.45, -1.7), (half + 2.0, GH + 3.45, -1.7), (half + 2.0, GH + 3.45, 1.7), (-half - 2.0, GH + 3.45, 1.7)])
finish('fg-gatehouse:snow__snow', bm, 'snow', SNOW)

# ---------------------------------------------------------------------------------------------------------------------
# The fort gun on its truck carriage, muzzle +z
bm = bmesh.new()
box(bm, -0.55, -0.35, 0.3, 0.95, -1.0, 0.7); box(bm, 0.35, 0.55, 0.3, 0.95, -1.0, 0.7)   # the cheeks
box(bm, -0.55, 0.55, 0.25, 0.4, -1.0, 0.7)                                                # the bed
finish('fg-cannon:carriage__wood', bm, 'wood', WOOD)
bm = bmesh.new()
for z in (-0.7, 0.45):
    for x in (-0.62, 0.62): tube(bm, [(x - 0.06, 0.28, z), (x + 0.06, 0.28, z)], [0.28, 0.28], sides=10)
tube(bm, [(0, 0.95, -1.35), (0, 0.98, -1.1), (0, 1.0, 0.0), (0, 1.0, 1.4), (0, 1.0, 1.55), (0, 1.0, 1.7)], [0.18, 0.34, 0.3, 0.22, 0.27, 0.25], sides=12)
for k, (x, z) in enumerate(((-0.3, 1.5), (0.0, 1.5), (0.3, 1.5), (-0.15, 1.5), (0.15, 1.5))):
    y = 0.15 if k < 3 else 0.4
    frustum(bm, y - 0.13, 0.09, y, 0.15, 8, x + 1.3, z - 2.6); frustum(bm, y, 0.15, y + 0.13, 0.09, 8, x + 1.3, z - 2.6)
finish('fg-cannon:iron__iron', bm, 'iron', IRON)
bm = bmesh.new(); box(bm, -0.58, 0.58, 0.95, 1.05, -1.0, 0.3); box(bm, 0.95, 1.65, 0.53, 0.62, -1.25, -0.95); finish('fg-cannon:snow__snow', bm, 'snow', SNOW)

# ---------------------------------------------------------------------------------------------------------------------
# The flagpole and the ensign
bm = bmesh.new(); box(bm, -0.9, 0.9, 0, 1.0, -0.9, 0.9); box(bm, -0.6, 0.6, 1.0, 1.5, -0.6, 0.6); finish('fg-flag:plinth__stone', bm, 'stone', STONE)
bm = bmesh.new(); box(bm, -1.0, 1.0, 1.0, 1.12, -1.0, 1.0); finish('fg-flag:snow__snow', bm, 'snow', SNOW)
bm = bmesh.new(); tube(bm, [(0, 1.5, 0), (0, 14.5, 0)], [0.13, 0.07], sides=8); tube(bm, [(0, 14.5, 0), (0, 14.9, 0)], [0.2, 0.01], sides=8); finish('fg-flag:pole__gold', bm, 'gold', GOLD)
def flag(bm, y0, y1, x1, wave=0.4, n=6, t=0.04, z0=0.0):
    pts = [(x1 * i / n, y0 + (y1 - y0) * 0, z0 + wave * math.sin(i / n * math.pi * 1.5)) for i in range(n + 1)]
    for i in range(n):
        (xa, _, za), (xb, _, zb) = pts[i], pts[i + 1]
        dy = -0.25 * i / n
        hull(bm, [(xa, y0 + dy, za - t), (xb, y0 + dy - 0.04, zb - t), (xb, y0 + dy - 0.04, zb + t), (xa, y0 + dy, za + t),
                  (xa, y1 + dy, za - t), (xb, y1 + dy - 0.04, zb - t), (xb, y1 + dy - 0.04, zb + t), (xa, y1 + dy, za + t)])
bm = bmesh.new(); flag(bm, 11.3, 14.2, 5.0); finish('fg-flag:ensign__navy', bm, 'navy', NAVY)
bm = bmesh.new(); flag(bm, 12.5, 13.0, 5.0, t=0.05); flag(bm, 11.3, 11.6, 5.0, t=0.05); finish('fg-flag:stripe__red', bm, 'red', RED)

# ---------------------------------------------------------------------------------------------------------------------
# A pressure ridge of pack ice: shards heaved up at angles
import random
rnd = random.Random(7)
bm = bmesh.new(); bm2 = bmesh.new()
for k in range(9):
    a = k / 9 * math.tau + rnd.uniform(-0.3, 0.3); r = rnd.uniform(0.3, 1.9)
    cx, cz = r * math.cos(a), r * math.sin(a)
    w, h, d = rnd.uniform(0.9, 1.8), rnd.uniform(1.0, 3.2), rnd.uniform(0.25, 0.5)
    tilt = rnd.uniform(-0.6, 0.6); yaw = rnd.uniform(0, math.pi)
    c, s = math.cos(yaw), math.sin(yaw)
    def P(lx, ly, lz):
        lx2 = lx + ly * tilt
        return (cx + lx2 * c - lz * s, ly - 0.8, cz + lx2 * s + lz * c)
    hull(bm if k % 3 else bm2, [P(-w / 2, 0, -d), P(w / 2, 0, -d), P(w / 2, 0, d), P(-w / 2, 0, d),
                                P(-w * 0.35, h, -d * 0.6), P(w * 0.15, h * 1.05, -d * 0.5), P(w * 0.2, h * 0.9, d * 0.5), P(-w * 0.3, h * 0.95, d * 0.6)])
finish('fg-ice:shards__ice', bm, 'ice', ICE)
finish('fg-ice:deep__ice2', bm2, 'ice2', ICE2)
bm = bmesh.new(); frustum(bm, -0.8, 2.6, 0.25, 2.1, 10); finish('fg-ice:snow__snow', bm, 'snow', SNOW)

# ---------------------------------------------------------------------------------------------------------------------
# Stores under snow: barrels, crates, a lashed tarpaulin
bm = bmesh.new()
for (x, z) in ((-1.0, 0.4), (-0.3, 0.9), (-1.2, -0.4)):
    frustum(bm, 0, 0.36, 0.5, 0.42, 10, x, z); frustum(bm, 0.5, 0.42, 1.0, 0.36, 10, x, z)
box(bm, 0.2, 1.3, 0, 0.9, -0.9, 0.1); box(bm, 0.4, 1.2, 0.9, 1.6, -0.7, 0.0)
finish('fg-stores:wood__wood', bm, 'wood', WOOD)
bm = bmesh.new()
for (x, z) in ((-1.0, 0.4), (-0.3, 0.9), (-1.2, -0.4)):
    for y in (0.15, 0.85): frustum(bm, y - 0.04, 0.4, y + 0.04, 0.4, 10, x, z)
finish('fg-stores:hoops__iron', bm, 'iron', IRON)
bm = bmesh.new()
hull(bm, [(0.9, 0, 0.3), (2.2, 0, 0.3), (2.2, 0, 1.4), (0.9, 0, 1.4), (1.1, 1.2, 0.5), (2.0, 1.1, 0.6), (2.0, 0.9, 1.2), (1.1, 1.1, 1.2)])
finish('fg-stores:tarp__tarp', bm, 'tarp', TARP)
bm = bmesh.new()
for (x, z) in ((-1.0, 0.4), (-0.3, 0.9), (-1.2, -0.4)): frustum(bm, 1.0, 0.38, 1.12, 0.3, 10, x, z)
box(bm, 0.38, 1.22, 1.6, 1.72, -0.72, 0.02); box(bm, 1.15, 1.95, 1.12, 1.25, 0.55, 1.15)
finish('fg-stores:snow__snow', bm, 'snow', SNOW)

import bpy
tris = {}
for o in bpy.data.objects:
    if o.type == 'MESH': m = o.name.split(':')[0]; tris[m] = tris.get(m, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
result = {'triangles': tris}
