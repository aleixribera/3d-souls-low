# The Wreck Throne's places (pass 459, docs/story/wreckthrone-progress.md "Log": a reader saw the decks as one plank
# corridor reused). Each wreck's deck gets the furniture of what she was, so no two read alike: the galley's stove and
# mess table, the hold's open hatch and its cargo, the sickbay's cots, the gun deck's guns, the chapel's pews and altar,
# the stern castle's cabin and wheel, the mast yard's capstan and fallen spars, lanterns up the crown, and Aldric's throne.
# Old, salt-white and barnacled where the sea has had them, cut for the cel bands and the ink. Placed by the level's
# harbour.pieces (js/sea-dress.js); what stands on a deck collides through its room's pillars. Built in game axes
# (x across, y up, +z the way the piece faces) round each piece's foot:
#   wt-stove      the galley range: a brick hearth, an iron stove, a stovepipe with a cowl, a copper pot on the plate
#   wt-table      a mess table on trestles, two benches, tankards and a bowl
#   wt-hatch      the hold's open hatch: a raised coaming round the dark below, its grating lid propped open, sacks
#   wt-cargo      cargo lashed on deck: crates, barrels, a coil of rope
#   wt-cots       the sickbay: two cots on frames with their sheets, a table of green bottles, a bucket
#   wt-gun        a ship's gun on its truck carriage with its breeching rope, muzzle +z
#   wt-pews       two chapel pews, one behind the other, facing +z
#   wt-altar      the wreck chapel's altar: a draped chest, candles, a gilt figurehead saint behind, a cracked bell on a frame
#   wt-sternhouse the stern castle's cabin face: gallery windows lit within, carved trim, corner lanterns, its wheel before it
#   wt-capstan    a capstan with its bars
#   wt-spars      a fallen yard with its blocks, a heap of rag sail and a coil of rope, about 7 m along x
#   wt-lamp       a ship's lantern on a bent iron pole
#   wt-throne     Aldric's throne: a great chair of a ship's stern gallery and two gilt mermaid figureheads, the star on top
#   wt-ribs       a broken hull's ribs out of the surf, barnacled
#   wt-mast       the throne deck's mainmast, its yard askew, rags of sail and his pennant
#   wt-awning     old rust-red sailcloth on four spars over a deck's furniture
#   wt-derrick    the hold's cargo derrick: an A-frame, a raked boom, a net of cargo hanging
# Rebuild: blender -b --factory-startup -P tools/blender/run_asset.py -- wt_places --export; node tools/pack-baked.cjs wreckthrone-places
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, snow_lib; importlib.reload(snow_lib)
from snow_lib import G, new_obj, tinted, tube, box
import bmesh

WOOD, DARKW, IRON, BRICK, COPPER, SALT, ROPE, SAIL, LIT, GOLD, CLOTH, GLASS, BONE, BLACK = (
    (0.42, 0.3, 0.2), (0.24, 0.17, 0.12), (0.12, 0.12, 0.13), (0.55, 0.26, 0.18), (0.75, 0.4, 0.2), (0.86, 0.84, 0.78), (0.72, 0.6, 0.4),
    (0.66, 0.6, 0.48), (1.0, 0.76, 0.36), (0.86, 0.64, 0.22), (0.36, 0.14, 0.42), (0.22, 0.5, 0.3), (0.92, 0.9, 0.82), (0.04, 0.03, 0.03))

def finish(name, bm, slot, rgb):
    # (no remove_doubles: stacked frustums share a ring, and welding it leaves an inside-out solid)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new_obj(name, bm); tinted(ob, slot, rgb)
    for p in ob.data.polygons: p.use_smooth = False
    return ob

def hull(bm, P):
    v = [bm.verts.new(G(*p)) for p in P]
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): bm.faces.new([v[i] for i in f])

def frustum(bm, y0, r0, y1, r1, n=10, cx=0.0, cz=0.0):
    lo = [bm.verts.new(G(cx + r0 * math.cos(i / n * math.tau), y0, cz + r0 * math.sin(i / n * math.tau))) for i in range(n)]
    hi = [bm.verts.new(G(cx + r1 * math.cos(i / n * math.tau), y1, cz + r1 * math.sin(i / n * math.tau))) for i in range(n)]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))

def barrel(bm, hoops, x, z, y=0.0, h=1.0, r=0.4, lying=False):
    if lying:   # along x
        tube(bm, [(x - h / 2, y + r, z), (x, y + r, z), (x + h / 2, y + r, z)], [r * 0.86, r, r * 0.86], sides=10)
        for t in (-0.32, 0.32): tube(hoops, [(x + t * h - 0.04, y + r, z), (x + t * h + 0.04, y + r, z)], [r * 0.99, r * 0.99], sides=10)
        return
    frustum(bm, y, r * 0.86, y + h / 2, r, 10, x, z); frustum(bm, y + h / 2, r, y + h, r * 0.86, 10, x, z)
    for t in (0.18, 0.82): frustum(hoops, y + t * h - 0.04, r * 0.97, y + t * h + 0.04, r * 0.97, 10, x, z)

def coil(bm, x, z, y=0.0, R=0.45, r=0.09, turns=3):
    pts = [(x + (R - 0.06 * k / 12) * math.cos(k / 12 * math.tau), y + r + 0.05 * k / 12, z + (R - 0.06 * k / 12) * math.sin(k / 12 * math.tau)) for k in range(12 * turns + 1)]
    tube(bm, pts, [r] * len(pts), sides=5, cap=True)

def gun(prefix, wood, iron, rope=None):
    bm = bmesh.new()
    box(bm, -0.5, -0.32, 0.25, 0.85, -0.9, 0.6); box(bm, 0.32, 0.5, 0.25, 0.85, -0.9, 0.6); box(bm, -0.5, 0.5, 0.22, 0.36, -0.9, 0.6)
    finish(f'{prefix}:carriage__{wood}', bm, wood, DARKW if wood == 'darkwood' else WOOD)
    bm = bmesh.new()
    for z in (-0.65, 0.4):
        for x in (-0.56, 0.56): tube(bm, [(x - 0.06, 0.24, z), (x + 0.06, 0.24, z)], [0.24, 0.24], sides=10)
    tube(bm, [(0, 0.85, -1.2), (0, 0.88, -1.0), (0, 0.9, 0.0), (0, 0.9, 1.3), (0, 0.9, 1.45), (0, 0.9, 1.6)], [0.16, 0.3, 0.27, 0.2, 0.24, 0.22], sides=12)
    finish(f'{prefix}:iron__{iron}', bm, iron, IRON)
    if rope:
        bm = bmesh.new()
        tube(bm, [(-1.2, 0.5, -0.4), (-0.5, 0.7, -1.2), (0, 0.85, -1.35), (0.5, 0.7, -1.2), (1.2, 0.5, -0.4)], [0.05] * 5, sides=5)
        finish(f'{prefix}:breeching__rope', bm, 'rope', ROPE)

# ---- the galley stove ----
bm = bmesh.new(); box(bm, -1.1, 1.1, 0, 0.45, -0.75, 0.75); finish('wt-stove:hearth__brick', bm, 'brick', BRICK)
bm = bmesh.new()
box(bm, -0.9, 0.9, 0.45, 1.25, -0.6, 0.55); box(bm, -0.95, 0.95, 1.25, 1.33, -0.65, 0.6)      # the range and its plate
box(bm, -0.7, -0.15, 0.6, 1.05, 0.55, 0.6); box(bm, 0.15, 0.7, 0.6, 1.05, 0.55, 0.6)          # oven doors
tube(bm, [(0.55, 1.33, -0.35), (0.55, 2.6, -0.35), (0.6, 3.1, -0.4)], [0.14, 0.14, 0.14], sides=8)   # the stovepipe
frustum(bm, 3.1, 0.3, 3.35, 0.1, 8, 0.6, -0.4)                                                 # its cowl
finish('wt-stove:iron__iron', bm, 'iron', IRON)
bm = bmesh.new(); frustum(bm, 1.33, 0.3, 1.75, 0.34, 10, -0.35, 0.0); frustum(bm, 1.33, 0.2, 1.55, 0.22, 10, 0.25, 0.25)
tube(bm, [(-0.69, 1.7, 0), (-0.85, 1.75, 0)], [0.03, 0.03], sides=4)
finish('wt-stove:pots__copper', bm, 'copper', COPPER)
bm = bmesh.new(); box(bm, -0.68, -0.17, 0.62, 0.8, 0.56, 0.61); box(bm, 0.17, 0.68, 0.62, 0.8, 0.56, 0.61); finish('wt-stove:fire__lit', bm, 'lit', LIT)

# ---- the mess table ----
bm = bmesh.new()
box(bm, -1.7, 1.7, 0.82, 0.92, -0.48, 0.48)                                                   # the top
for x in (-1.3, 1.3): hull(bm, [(x - 0.06, 0, -0.42), (x + 0.06, 0, -0.42), (x + 0.06, 0, 0.42), (x - 0.06, 0, 0.42), (x - 0.06, 0.82, -0.12), (x + 0.06, 0.82, -0.12), (x + 0.06, 0.82, 0.12), (x - 0.06, 0.82, 0.12)])
for z in (-0.85, 0.85):
    box(bm, -1.6, 1.6, 0.42, 0.5, z - 0.17, z + 0.17)
    for x in (-1.3, 1.3): box(bm, x - 0.05, x + 0.05, 0, 0.42, z - 0.12, z + 0.12)
finish('wt-table:wood__wood', bm, 'wood', WOOD)
bm = bmesh.new()
for x, z in ((-1.0, 0.2), (-0.3, -0.25), (0.6, 0.15)): frustum(bm, 0.92, 0.08, 1.1, 0.07, 8, x, z)
frustum(bm, 0.92, 0.1, 1.0, 0.2, 10, 1.15, -0.1)
finish('wt-table:tankards__copper', bm, 'copper', COPPER)

# ---- the hold's open hatch ----
bm = bmesh.new()
for (x0, x1, z0, z1) in ((-1.6, 1.6, -1.6, -1.3), (-1.6, 1.6, 1.3, 1.6), (-1.6, -1.3, -1.3, 1.3), (1.3, 1.6, -1.3, 1.3)): box(bm, x0, x1, 0, 0.55, z0, z1)
finish('wt-hatch:coaming__wood', bm, 'wood', WOOD)
bm = bmesh.new(); box(bm, -1.3, 1.3, 0.02, 0.06, -1.3, 1.3); finish('wt-hatch:below__black', bm, 'black', BLACK)
bm = bmesh.new()
c, s = math.cos(1.1), math.sin(1.1)                                                             # the grating lid, hinged at the back edge, propped up
def lid(lx, ly, lz): return (lx, 0.55 + lz * s + ly * c, -1.6 + lz * c - ly * s)
for k in range(6):
    t = 0.2 + k * 0.5
    hull(bm, [lid(-1.5, 0, t - 0.04), lid(1.5, 0, t - 0.04), lid(1.5, 0, t + 0.04), lid(-1.5, 0, t + 0.04),
              lid(-1.5, 0.1, t - 0.04), lid(1.5, 0.1, t - 0.04), lid(1.5, 0.1, t + 0.04), lid(-1.5, 0.1, t + 0.04)])
for x in (-1.45, -0.5, 0.5, 1.45):
    hull(bm, [lid(x - 0.05, 0.1, 0), lid(x + 0.05, 0.1, 0), lid(x + 0.05, 0.1, 2.9), lid(x - 0.05, 0.1, 2.9),
              lid(x - 0.05, 0.18, 0), lid(x + 0.05, 0.18, 0), lid(x + 0.05, 0.18, 2.9), lid(x - 0.05, 0.18, 2.9)])
tube(bm, [(1.4, 0.55, 0.6), (1.4, 2.6, -0.4)], [0.06, 0.06], sides=5)                          # the prop
finish('wt-hatch:lid__darkwood', bm, 'darkwood', DARKW)
bm = bmesh.new()
for x, z in ((2.0, 0.6), (2.1, -0.3), (2.0, 0.2)):
    hull(bm, [(x - 0.3, 0, z - 0.25), (x + 0.3, 0, z - 0.25), (x + 0.3, 0, z + 0.25), (x - 0.3, 0, z + 0.25), (x - 0.22, 0.45, z - 0.18), (x + 0.22, 0.45, z - 0.18), (x + 0.22, 0.42, z + 0.18), (x - 0.22, 0.42, z + 0.18)])
finish('wt-hatch:sacks__sail', bm, 'sail', SAIL)

# ---- cargo lashed on deck ----
bm = bmesh.new(); hoops = bmesh.new()
box(bm, -1.4, -0.3, 0, 1.0, -0.6, 0.5); box(bm, -1.3, -0.5, 1.0, 1.7, -0.5, 0.3); box(bm, -0.2, 0.7, 0, 0.8, -0.9, -0.05)
barrel(bm, hoops, 0.5, 0.55); barrel(bm, hoops, 1.25, 0.2, h=1.05); barrel(bm, hoops, 0.9, -0.55, 0.8, lying=True)
finish('wt-cargo:wood__wood', bm, 'wood', WOOD); finish('wt-cargo:hoops__iron', hoops, 'iron', IRON)
bm = bmesh.new(); coil(bm, -0.9, 1.0); tube(bm, [(-1.45, 1.0, -0.65), (-1.45, 1.72, -0.2), (-0.3, 1.72, -0.2), (-0.25, 1.0, -0.65)], [0.04] * 4, sides=4)
finish('wt-cargo:rope__rope', bm, 'rope', ROPE)

# ---- the sickbay's cots ----
bm = bmesh.new()
for x in (-0.9, 0.9):
    box(bm, x - 0.5, x + 0.5, 0.45, 0.55, -1.0, 1.0)
    for dx in (-0.45, 0.45):
        for dz in (-0.95, 0.95): box(bm, x + dx - 0.04, x + dx + 0.04, 0, 0.55, dz - 0.04, dz + 0.04)
box(bm, 1.7, 2.5, 0.78, 0.84, -0.4, 0.4)
for dx in (1.75, 2.45):
    for dz in (-0.35, 0.35): box(bm, dx - 0.03, dx + 0.03, 0, 0.78, dz - 0.03, dz + 0.03)
frustum(bm, 0, 0.2, 0.35, 0.24, 8, -2.0, 0.6)
finish('wt-cots:frames__wood', bm, 'wood', WOOD)
bm = bmesh.new()
for x in (-0.9, 0.9):
    hull(bm, [(x - 0.48, 0.55, -0.95), (x + 0.48, 0.55, -0.95), (x + 0.48, 0.55, 0.95), (x - 0.48, 0.55, 0.95), (x - 0.42, 0.68, -0.6), (x + 0.42, 0.7, -0.6), (x + 0.44, 0.66, 0.9), (x - 0.44, 0.64, 0.9)])
    box(bm, x - 0.36, x + 0.36, 0.66, 0.8, -0.95, -0.62)                                         # the pillow
finish('wt-cots:sheets__bone', bm, 'bone', BONE)
bm = bmesh.new()
for k, (x, z) in enumerate(((1.85, -0.2), (2.0, 0.15), (2.2, -0.1), (2.35, 0.2))):
    h = 0.28 + 0.06 * (k % 2); frustum(bm, 0.84, 0.06, 0.84 + h, 0.06, 6, x, z); frustum(bm, 0.84 + h, 0.06, 0.84 + h + 0.1, 0.02, 6, x, z)
finish('wt-cots:bottles__glass', bm, 'glass', GLASS)

# ---- the gun deck's gun ----
gun('wt-gun', 'darkwood', 'iron', rope=True)

# ---- the chapel's pews ----
bm = bmesh.new()
for z in (-0.7, 0.7):
    box(bm, -1.3, 1.3, 0.42, 0.5, z - 0.2, z + 0.2)                                              # the seat
    box(bm, -1.3, 1.3, 0.5, 1.05, z - 0.26, z - 0.2)                                              # the back
    for x in (-1.3, 1.3): box(bm, x - 0.05, x + 0.05, 0, 1.1, z - 0.27, z + 0.22)               # the ends
finish('wt-pews:wood__darkwood', bm, 'darkwood', DARKW)

# ---- the altar and its saint ----
bm = bmesh.new(); box(bm, -1.0, 1.0, 0, 0.95, -0.45, 0.45); finish('wt-altar:chest__darkwood', bm, 'darkwood', DARKW)
bm = bmesh.new(); hull(bm, [(-1.05, 0.95, -0.5), (1.05, 0.95, -0.5), (1.05, 0.95, 0.5), (-1.05, 0.95, 0.5), (-1.05, 1.0, -0.5), (1.05, 1.0, -0.5), (1.05, 1.0, 0.5), (-1.05, 1.0, 0.5)])
box(bm, -0.5, 0.5, 0.35, 0.95, 0.48, 0.52); finish('wt-altar:cloth__cloth', bm, 'cloth', CLOTH)
bm = bmesh.new()
for k, x in enumerate((-0.8, -0.55, 0.55, 0.8)): frustum(bm, 1.0, 0.05, 1.25 + 0.12 * (k % 2), 0.05, 6, x, 0.1)
finish('wt-altar:candles__bone', bm, 'bone', BONE)
bm = bmesh.new()
for k, x in enumerate((-0.8, -0.55, 0.55, 0.8)): frustum(bm, 1.25 + 0.12 * (k % 2), 0.04, 1.38 + 0.12 * (k % 2), 0.0, 5, x, 0.1)
finish('wt-altar:flames__lit', bm, 'lit', LIT)
bm = bmesh.new()                                                                                   # the saint: a figurehead stood upright
tube(bm, [(0, 0.0, -0.9), (0, 0.6, -0.9), (0, 1.4, -0.85), (0, 2.1, -0.82), (0, 2.5, -0.85)], [0.34, 0.4, 0.3, 0.33, 0.24], sides=10, ovals=[(1, 0.8)] * 5)
frustum(bm, 2.45, 0.12, 2.6, 0.12, 8, 0, -0.85); frustum(bm, 2.6, 0.2, 3.0, 0.17, 10, 0, -0.85); frustum(bm, 3.0, 0.17, 3.12, 0.05, 10, 0, -0.85)
for sx in (-1, 1): tube(bm, [(sx * 0.34, 2.3, -0.82), (sx * 0.3, 1.95, -0.6), (-sx * 0.1, 2.05, -0.55)], [0.09, 0.08, 0.07], sides=6)   # arms crossed on the breast
finish('wt-altar:saint__gold', bm, 'gold', GOLD)
bm = bmesh.new()
for sx in (-1.4, 1.4): box(bm, sx - 0.07, sx + 0.07, 0, 2.6, -0.35, -0.21)
box(bm, -1.5, 1.5, 2.6, 2.74, -0.35, -0.21)
finish('wt-altar:frame__wood', bm, 'wood', WOOD)
bm = bmesh.new(); frustum(bm, 1.75, 0.38, 2.15, 0.26, 10, 1.05, -0.28); frustum(bm, 2.15, 0.26, 2.4, 0.12, 10, 1.05, -0.28)
tube(bm, [(1.05, 2.4, -0.28), (1.05, 2.6, -0.28)], [0.03, 0.03], sides=4)
finish('wt-altar:bell__copper', bm, 'copper', COPPER)

# ---- the stern castle's cabin face and wheel ----
SW, SH, SD = 8.0, 3.8, 3.0
bm = bmesh.new()
box(bm, -SW / 2, SW / 2, 0, SH, -SD, 0)
hull(bm, [(-SW / 2 - 0.3, SH, -SD - 0.2), (SW / 2 + 0.3, SH, -SD - 0.2), (SW / 2 + 0.3, SH, 0.4), (-SW / 2 - 0.3, SH, 0.4),
          (-SW / 2 - 0.3, SH + 0.25, -SD - 0.2), (SW / 2 + 0.3, SH + 0.25, -SD - 0.2), (SW / 2 + 0.3, SH + 0.25, 0.4), (-SW / 2 - 0.3, SH + 0.25, 0.4)])
finish('wt-sternhouse:body__darkwood', bm, 'darkwood', DARKW)
bm = bmesh.new()
box(bm, -SW / 2 - 0.1, SW / 2 + 0.1, 0.0, 0.3, -0.1, 0.12)                                       # the sill board
box(bm, -SW / 2 - 0.1, SW / 2 + 0.1, SH - 0.45, SH - 0.2, -0.1, 0.18)                             # the carved band under the eaves
for k in range(6):
    x = -SW / 2 + 0.55 + k * (SW - 1.1) / 5
    box(bm, x - 0.09, x + 0.09, 0.3, SH - 0.45, -0.05, 0.12)                                      # mullions between the gallery windows
for x in (-SW / 2 - 0.25, SW / 2 + 0.25):                                                          # the rail on the roof
    for k in range(5): box(bm, -SW / 2 + k * SW / 4 - 0.05, -SW / 2 + k * SW / 4 + 0.05, SH + 0.25, SH + 1.05, 0.2, 0.3)
box(bm, -SW / 2, SW / 2, SH + 1.0, SH + 1.1, 0.18, 0.32)
finish('wt-sternhouse:trim__gold', bm, 'gold', GOLD)
bm = bmesh.new(); lit = bmesh.new()
for k in range(5):
    x0 = -SW / 2 + 0.64 + k * (SW - 1.1) / 5; x1 = x0 + (SW - 1.1) / 5 - 0.18
    if k == 2: box(bm, x0 + 0.1, x1 - 0.1, 0.3, 2.3, -0.05, 0.03)                                  # the cabin door, dark
    else: box(lit, x0, x1, 1.0, SH - 0.6, -0.05, 0.03)
finish('wt-sternhouse:door__black', bm, 'black', BLACK)
finish('wt-sternhouse:windows__lit', lit, 'lit', LIT)
bm = bmesh.new()
for x in (-SW / 2 - 0.1, SW / 2 + 0.1): box(bm, x - 0.22, x + 0.22, 2.4, 3.0, 0.1, 0.5)
finish('wt-sternhouse:lanterns__lit', bm, 'lit', LIT)
bm = bmesh.new()                                                                                    # the wheel on its pedestal, before the cabin
box(bm, -0.25, 0.25, 0, 1.2, 1.4, 1.8)
ring = [(0.95 * math.cos(k / 16 * math.tau), 1.55 + 0.95 * math.sin(k / 16 * math.tau), 1.95) for k in range(17)]
tube(bm, ring, [0.06] * 17, sides=5, cap=False)
for k in range(8):
    a = k / 8 * math.tau; tube(bm, [(0, 1.55, 1.95), (1.25 * math.cos(a), 1.55 + 1.25 * math.sin(a), 1.95)], [0.045, 0.035], sides=4)
finish('wt-sternhouse:wheel__wood', bm, 'wood', WOOD)

# ---- the capstan ----
bm = bmesh.new(); frustum(bm, 0, 0.75, 0.25, 0.7, 12); frustum(bm, 0.25, 0.45, 1.0, 0.4, 12); frustum(bm, 1.0, 0.62, 1.25, 0.62, 12)
finish('wt-capstan:drum__wood', bm, 'wood', WOOD)
bm = bmesh.new()
for k in range(6):
    a = k / 6 * math.tau + 0.3; tube(bm, [(0, 1.12, 0), (1.7 * math.cos(a), 1.08, 1.7 * math.sin(a))], [0.07, 0.06], sides=5)
finish('wt-capstan:bars__darkwood', bm, 'darkwood', DARKW)
bm = bmesh.new(); frustum(bm, 0.5, 0.47, 0.6, 0.47, 12); frustum(bm, 0.8, 0.44, 0.9, 0.44, 12); finish('wt-capstan:bands__iron', bm, 'iron', IRON)

# ---- the fallen spars ----
bm = bmesh.new(); tube(bm, [(-3.5, 0.25, 0.1), (0, 0.3, 0), (3.5, 0.22, -0.2)], [0.16, 0.26, 0.15], sides=8)
tube(bm, [(-1.5, 0.15, -1.0), (1.6, 0.14, -1.4)], [0.11, 0.1], sides=6)
finish('wt-spars:yard__darkwood', bm, 'darkwood', DARKW)
bm = bmesh.new()
hull(bm, [(-2.6, 0, 0.3), (1.4, 0, 0.3), (1.6, 0, 1.6), (-2.2, 0, 1.5), (-2.2, 0.5, 0.5), (0.8, 0.7, 0.45), (1.0, 0.35, 1.3), (-1.8, 0.3, 1.2)])
finish('wt-spars:sail__sail', bm, 'sail', SAIL)
bm = bmesh.new(); coil(bm, 2.4, 1.0, R=0.5); tube(bm, [(3.5, 0.3, -0.2), (3.0, 0.1, 0.8), (2.4, 0.1, 1.0)], [0.05] * 3, sides=4)
finish('wt-spars:rope__rope', bm, 'rope', ROPE)
bm = bmesh.new()
for x in (-2.5, 1.2):
    hull(bm, [(x - 0.15, 0.3, -0.2), (x + 0.15, 0.3, -0.2), (x + 0.15, 0.3, 0.2), (x - 0.15, 0.3, 0.2), (x - 0.12, 0.8, -0.15), (x + 0.12, 0.8, -0.15), (x + 0.12, 0.8, 0.15), (x - 0.12, 0.8, 0.15)])
finish('wt-spars:blocks__wood', bm, 'wood', WOOD)

# ---- the lantern on its pole ----
bm = bmesh.new(); tube(bm, [(0, 0, 0), (0, 2.3, 0), (0.25, 2.65, 0), (0.6, 2.7, 0)], [0.06, 0.05, 0.045, 0.04], sides=5)
box(bm, -0.3, 0.3, 0, 0.12, -0.3, 0.3)
frustum(bm, 2.32, 0.24, 2.5, 0.04, 6, 0.6, 0)
finish('wt-lamp:pole__iron', bm, 'iron', IRON)
bm = bmesh.new(); frustum(bm, 1.85, 0.16, 2.32, 0.2, 6, 0.6, 0); finish('wt-lamp:glass__lit', bm, 'lit', LIT)

# ---- Aldric's throne ----
TW = 3.6
bm = bmesh.new()
box(bm, -TW / 2, TW / 2, 0, 0.35, -1.6, 1.2)                                                       # its plinth (a hatch cover)
box(bm, -1.3, 1.3, 0.35, 1.1, -1.2, 0.8)                                                           # the seat box
box(bm, -1.6, 1.6, 1.1, 4.6, -1.5, -1.05)                                                          # the back: a stern transom
hull(bm, [(-1.6, 4.6, -1.5), (1.6, 4.6, -1.5), (1.6, 4.6, -1.05), (-1.6, 4.6, -1.05), (-0.5, 5.4, -1.45), (0.5, 5.4, -1.45), (0.5, 5.4, -1.1), (-0.5, 5.4, -1.1)])
finish('wt-throne:body__darkwood', bm, 'darkwood', DARKW)
bm = bmesh.new(); box(bm, -1.2, 1.2, 1.1, 1.3, -1.0, 0.75); box(bm, -1.2, 1.2, 1.3, 3.0, -1.05, -0.85); finish('wt-throne:cushion__cloth', bm, 'cloth', CLOTH)
bm = bmesh.new()
for k in range(3):
    x0 = -1.35 + k * 0.95; box(bm, x0, x0 + 0.75, 3.2, 4.3, -1.06, -1.0)                          # the gallery's lit windows over his head
finish('wt-throne:windows__lit', bm, 'lit', LIT)
bm = bmesh.new()
box(bm, -1.7, 1.7, 3.05, 3.2, -1.55, -0.98); box(bm, -1.7, 1.7, 4.3, 4.45, -1.55, -0.98)
for sx in (-1, 1):                                                                                   # the arms: two mermaid figureheads, tails curling under
    tube(bm, [(sx * 1.45, 0.35, 1.4), (sx * 1.5, 0.8, 1.1), (sx * 1.5, 1.4, 0.7), (sx * 1.5, 1.9, 0.45), (sx * 1.5, 2.25, 0.5)], [0.16, 0.22, 0.24, 0.2, 0.17], sides=8)
    frustum(bm, 2.25, 0.15, 2.5, 0.15, 8, sx * 1.5, 0.52); frustum(bm, 2.5, 0.2, 2.85, 0.16, 8, sx * 1.5, 0.55)
    tube(bm, [(sx * 1.5, 1.2, -1.0), (sx * 1.5, 1.25, 0.6)], [0.13, 0.13], sides=6)                  # the arm rest
# the star on top: Aldric's, gold, eight points
cx, cy, cz = 0, 6.1, -1.28
for k in range(8):
    a = k / 8 * math.tau; L = 0.95 if k % 2 == 0 else 0.6; w = 0.16
    tip = (cx + L * math.cos(a), cy + L * math.sin(a)); l = (cx + w * math.cos(a + 1.57), cy + w * math.sin(a + 1.57)); r = (cx + w * math.cos(a - 1.57), cy + w * math.sin(a - 1.57))
    hull(bm, [(l[0], l[1], cz - 0.1), (r[0], r[1], cz - 0.1), (r[0], r[1], cz + 0.1), (l[0], l[1], cz + 0.1),
              (tip[0] - 0.02, tip[1], cz - 0.02), (tip[0] + 0.02, tip[1], cz - 0.02), (tip[0] + 0.02, tip[1], cz + 0.02), (tip[0] - 0.02, tip[1], cz + 0.02)])
frustum(bm, 5.35, 0.08, 5.6, 0.08, 6, 0, cz)
finish('wt-throne:gilt__gold', bm, 'gold', GOLD)

# ---- an awning of old sailcloth on four spars, over a deck's furniture ----
AW, AD, AH = 2.7, 2.0, 3.0
bm = bmesh.new()
for x in (-AW, AW):
    for z in (-AD, AD): tube(bm, [(x, 0, z), (x * 1.02, AH + 0.2, z * 1.02)], [0.07, 0.06], sides=5)
tube(bm, [(-AW - 0.2, AH + 0.1, AD), (AW + 0.2, AH + 0.1, AD)], [0.06, 0.06], sides=5); tube(bm, [(-AW - 0.2, AH + 0.1, -AD), (AW + 0.2, AH + 0.1, -AD)], [0.06, 0.06], sides=5)
finish('wt-awning:spars__darkwood', bm, 'darkwood', DARKW)
def sheet(bm, sag, lift=0.0, n=4, t=0.05):
    for i in range(n):
        x0, x1 = -AW - 0.3 + (2 * AW + 0.6) * i / n, -AW - 0.3 + (2 * AW + 0.6) * (i + 1) / n
        for j in range(n):
            z0, z1 = -AD - 0.3 + (2 * AD + 0.6) * j / n, -AD - 0.3 + (2 * AD + 0.6) * (j + 1) / n
            y = lambda x, z: AH + 0.15 + lift - sag * math.sin(math.pi * (z + AD + 0.3) / (2 * AD + 0.6))   # sagging between its two ridge spars
            hull(bm, [(x0, y(x0, z0), z0), (x1, y(x1, z0), z0), (x1, y(x1, z1), z1), (x0, y(x0, z1), z1),
                      (x0, y(x0, z0) + t, z0), (x1, y(x1, z0) + t, z0), (x1, y(x1, z1) + t, z1), (x0, y(x0, z1) + t, z1)])
bm = bmesh.new(); sheet(bm, 0.45); finish('wt-awning:sheet__canvas', bm, 'canvas', SAIL)
bm = bmesh.new()
for x in (-AW - 0.3, AW + 0.3):                                                                       # its torn hems hanging at the ends
    for k in range(3):
        z = -AD + k * AD; hull(bm, [(x - 0.03, AH - 0.9 - 0.2 * k, z - 0.5), (x + 0.03, AH - 0.9 - 0.2 * k, z - 0.5), (x + 0.03, AH - 0.7, z + 0.5), (x - 0.03, AH - 0.7, z + 0.5),
                                     (x - 0.03, AH + 0.15, z - 0.5), (x + 0.03, AH + 0.15, z - 0.5), (x + 0.03, AH + 0.15, z + 0.5), (x - 0.03, AH + 0.15, z + 0.5)])
finish('wt-awning:hems__canvas', bm, 'canvas', SAIL)

# ---- a cargo derrick over the hold: an A-frame, a raked boom, the fall and a net of cargo hanging from it ----
bm = bmesh.new()
for x in (-1.6, 1.6): tube(bm, [(x, 0, -1.2), (0, 6.0, -0.6)], [0.14, 0.1], sides=6)
tube(bm, [(0, 0.3, -1.0), (0, 5.2, 3.0)], [0.13, 0.09], sides=6)
finish('wt-derrick:frame__darkwood', bm, 'darkwood', DARKW)
bm = bmesh.new(); tube(bm, [(0, 6.0, -0.6), (0, 5.2, 3.0), (0, 2.6, 3.0)], [0.035, 0.035, 0.035], sides=4)
tube(bm, [(0, 6.0, -0.6), (0, 0.1, -3.0)], [0.03, 0.03], sides=4)
finish('wt-derrick:rope__rope', bm, 'rope', ROPE)
bm = bmesh.new(); hull(bm, [(-0.6, 1.4, 2.4), (0.6, 1.4, 2.4), (0.6, 1.4, 3.6), (-0.6, 1.4, 3.6), (-0.4, 2.6, 2.8), (0.4, 2.6, 2.8), (0.4, 2.6, 3.2), (-0.4, 2.6, 3.2)])
finish('wt-derrick:net__sail', bm, 'sail', SAIL)

# ---- the throne deck's mainmast, behind his seat (its room's pillar collides; this draws it) ----
bm = bmesh.new(); tube(bm, [(0, 0, 0), (0, 6, 0), (0, 9.4, 0)], [0.58, 0.5, 0.42], sides=10)
tube(bm, [(-4.2, 7.6, 0.2), (0, 7.8, 0.45), (3.6, 7.3, 0.2)], [0.14, 0.2, 0.13], sides=6)      # the yard, hanging askew
finish('wt-mast:mast__darkwood', bm, 'darkwood', DARKW)
bm = bmesh.new()
for y in (1.2, 4.0, 6.6): frustum(bm, y, 0.6, y + 0.18, 0.58, 10)
finish('wt-mast:bands__iron', bm, 'iron', IRON)
bm = bmesh.new()
hull(bm, [(-3.6, 7.6, 0.3), (-0.4, 7.75, 0.5), (-0.4, 7.75, 0.56), (-3.6, 7.6, 0.36), (-3.0, 3.4, 0.7), (-0.9, 4.8, 0.6), (-0.9, 4.8, 0.66), (-3.0, 3.4, 0.76)])
hull(bm, [(0.6, 7.75, 0.5), (3.2, 7.35, 0.3), (3.2, 7.35, 0.36), (0.6, 7.75, 0.56), (0.9, 5.6, 0.7), (2.6, 4.4, 0.6), (2.6, 4.4, 0.66), (0.9, 5.6, 0.76)])
finish('wt-mast:rags__sail', bm, 'sail', SAIL)
bm = bmesh.new(); hull(bm, [(0.05, 8.6, -0.03), (1.9, 8.3, -0.03), (1.9, 8.3, 0.03), (0.05, 8.6, 0.03), (0.05, 9.3, -0.03), (2.1, 9.2, -0.03), (2.1, 9.2, 0.03), (0.05, 9.3, 0.03)])
finish('wt-mast:flag__cloth', bm, 'cloth', CLOTH)

# ---- the broken hull's ribs out of the surf ----
bm = bmesh.new()
for k in range(6):
    z = -3 + k * 1.2; h = 3.2 - abs(k - 2.5) * 0.4
    for sx in (-1, 1): tube(bm, [(sx * 0.4, -1.0, z), (sx * 1.9, 0.2, z), (sx * 2.4, h * 0.7, z + 0.1), (sx * 2.1, h, z + 0.2)], [0.2, 0.18, 0.15, 0.1], sides=5)
tube(bm, [(0, -0.6, -3.6), (0, -0.4, 3.6)], [0.3, 0.3], sides=6)                                  # the keel
finish('wt-ribs:ribs__darkwood', bm, 'darkwood', DARKW)
bm = bmesh.new()
for k in range(6):
    z = -3 + k * 1.2
    for sx in (-1, 1): tube(bm, [(sx * 1.7, -0.1, z), (sx * 2.2, 0.5, z + 0.05)], [0.23, 0.2], sides=5)
finish('wt-ribs:barnacles__bone', bm, 'bone', SALT)

import bpy
tris = {}
for o in bpy.data.objects:
    if o.type == 'MESH': m = o.name.split(':')[0]; tris[m] = tris.get(m, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
result = {'triangles': tris}
