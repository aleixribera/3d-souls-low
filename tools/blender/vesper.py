# Vesper, the Pale Meridian (Boss Rush / Practice): watcher of the glass observatory who measured the sky long after the
# stars went out. One rigid mesh per game bone (js/rig.js skeleton at scale 1), named vesper:<bone>__<piece>[.n]. The
# game scales her 2.4x (pass 355). Rest pose: upright, arms hanging. Game axes (x = figure's left, y up, z forward), through G().
# Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0); arms at x +-.36, y 1.55,
# elbows y 1.25, wrists .95; hips x +-.15, y .90, knees .45. Weapon (the Meridian Glaive) on `weapon` (origin right wrist,
# haft along +z at y = WR - .045 for Rig.holdHaft). Extra bones: loinB (0, .93, -.2), capeA/B/C
# (0, 1.58, -.24 -> 1.14 -> .70), and haloA / haloB (0, 1.72, -.25): two counter-rotating silver astrolabe rings behind
# her shoulders and head. `eclipse` slots are hidden in Phase 1 and revealed in Phase 2 (Vesper, the Eclipsed).
# Boss budget: <= 14,000 tris.
import sys, math, random
sys.path.insert(0, r"C:/Users/Aleix/Documents/CLAUDE/3d-souls-low/tools/blender")
import importlib, snow_lib, figure_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob, bent_spike
from figure_lib import *
import bpy, bmesh
from mathutils import Vector

begin({
    'silver':  (0.92, 0.93, 0.96),
    'steel':   (0.22, 0.24, 0.32),
    'trim':    (0.95, 0.76, 0.32),
    'hair':    (0.94, 0.95, 1.00),
    'light':   (1.00, 0.92, 0.62),
    'indigo':  (0.06, 0.07, 0.18),     # (pass 355) a deep midnight, so her pale face, vellum front and gold carry the read
    'vellum':  (0.80, 0.80, 0.86),     # (pass 355) the pale star-chart tabard down her front: a value break in the robe
    'silk':    (0.24, 0.28, 0.44),
    'dark':    (0.07, 0.08, 0.13),
    'blade':   (0.88, 0.93, 0.98),
    'crystal': (0.52, 0.88, 1.00),
    'eclipse': (0.72, 0.38, 1.00),
}, prefix='vesper:')

SX, EL, WR = .36, 1.25, .95
HALO_C = (0.0, 1.84, -0.27)

def arcpts(c, r, a0, a1, n, plane='xz'):
    out = []
    for k in range(n + 1):
        t = a0 + (a1 - a0) * k / n
        if plane == 'xz': out.append((c[0] + math.sin(t) * r[0], c[1], c[2] + math.cos(t) * r[1]))
        elif plane == 'xy': out.append((c[0] + math.sin(t) * r[0], c[1] + math.cos(t) * r[1], c[2]))
        else: out.append((c[0], c[1] + math.cos(t) * r[1], c[2] + math.sin(t) * r[0]))
    return out

def lerp_rows(rows, y):
    if y >= rows[0][0]: return rows[0][1:]
    for r0, r1 in zip(rows, rows[1:]):
        if r1[0] <= y <= r0[0]:
            f = (y - r0[0]) / (r1[0] - r0[0])
            return tuple(a + (b - a) * f for a, b in zip(r0[1:], r1[1:]))
    return rows[-1][1:]

def diamond(bm, center, rx, ry, rz):
    """A sharp 8-face crystal octahedron at center."""
    cx, cy, cz = center
    top = bm.verts.new(G(cx, cy + ry, cz))
    bot = bm.verts.new(G(cx, cy - ry, cz))
    mid = [
        bm.verts.new(G(cx + rx, cy, cz)),
        bm.verts.new(G(cx, cy, cz + rz)),
        bm.verts.new(G(cx - rx, cy, cz)),
        bm.verts.new(G(cx, cy, cz - rz)),
    ]
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((top, mid[i], mid[j]))
        bm.faces.new((bot, mid[j], mid[i]))

# ==== HEAD (pass 300): a long, gaunt porcelain face with no mouth, hollow sockets, a lens in the brow, white hair and a
# broken crown of gold rays: the Lightkeeper, otherworldly, read from across the gallery ====================================
def mask_head(bm):
    blob(bm, (0, 1.835, -.020), .090, (.86, 1.16, 1.06), 3)        # tall cranium, swept back
    blob(bm, (0, 1.760, .028), .060, (.74, 1.08, .92), 3)          # long narrow face
    blob(bm, (0, 1.672, .050), .022, (.80, 1.10, .90), 2)          # pointed chin, low
    for s in (-1, 1):
        blob(bm, (s * .046, 1.800, .058), .024, (1.05, .70, .70), 2)   # high cheekbones
        blob(bm, (s * .030, 1.838, .074), .020, (1.55, .45, .55), 2)   # heavy brow ridge
    blob(bm, (0, 1.784, .084), .011, (.75, 2.0, 1.0), 2)           # long thin nose
    tube(bm, [(0, 1.70, -.02), (0, 1.62, -.012), (0, 1.55, -.005)], [.046, .044, .056], 10)   # long neck
soft('head__silver', mask_head, 700, voxel=.0055)

def sockets(bm):
    for s in (-1, 1):
        blob(bm, (s * .030, 1.806, .076), .019, (1.25, .80, .55), 2)   # hollow sockets, ink-dark round the glowing eyes
        tube(bm, [(s * .022, 1.786, .080), (s * .036, 1.752, .070), (s * .040, 1.712, .056)], [.004, .003, .0015], 4)   # tear-tracks of soot
    blob(bm, (0, 1.718, .080), .016, (1.4, .35, .45), 2)           # a sealed seam where a mouth should be
hard('head__dark', sockets)

def brow_lens(bm):
    diamond(bm, (0, 1.868, .072), .016, .030, .014)                  # the third eye: a lens set in her brow
hard('head__crystal', brow_lens, smooth=False)

def hair(bm):
    # long white hair from a high crown, falling past the shoulders in heavy locks
    for k in range(11):
        t = (k / 10 - .5) * 2.7
        x0, z0 = math.sin(t) * .088, math.cos(t) * .080 - .03
        fall = .62 + .10 * math.cos(k * 1.7)
        pts = [(x0, 1.90, z0), (x0 * 1.45, 1.80, z0 - .04 - .03 * abs(math.cos(t))),
               (x0 * 1.75, 1.60, -.11 - .03 * abs(math.sin(t))), (x0 * 1.95, 1.90 - fall, -.16)]
        if math.cos(t) > .55: continue                                  # the face stays clear
        tube(bm, pts, [.036, .040, .034, .006], 7)
    blob(bm, (0, 1.885, -.040), .090, (1.0, .55, 1.0), 2)          # the parting, over the crown
soft('head__hair', hair, 440, voxel=.010)

def crown_rays(bm):
    # a gold circlet and eleven rays, the right three snapped short: a crown that was once whole
    band = arcpts((0, 1.905, -.018), (.094, .094), -2.4, 2.4, 22, 'xz')
    tube(bm, band, [.008] * len(band), 6)
    for k in range(11):
        t = (k / 10 - .5) * 2.3
        L = (.30 if k % 2 == 0 else .20) * (1 - .25 * abs(t))
        if k >= 8: L *= .35                                             # broken on her right
        base = (math.sin(t) * .094, 1.915, math.cos(t) * .094 - .018)
        tip = (math.sin(t) * (.094 + L * .55), 1.915 + L, math.cos(t) * (.094 + L * .25) - .05)
        tube(bm, [base, tip], [.014, .0015], 5)
hard('head__trim', crown_rays)

def mask_eclipse(bm):
    tube(bm, [(0, 1.880, .074), (.006, 1.830, .086), (-.004, 1.770, .090), (.008, 1.700, .074)], [.0035, .0045, .0038, .0025], 4)
    for s in (-1, 1):
        tube(bm, [(s * .034, 1.806, .080), (s * .056, 1.770, .070), (s * .060, 1.720, .050)], [.0032, .0038, .0022], 4)
hard('head__eclipse', mask_eclipse)

# (pass 355, judges: "the face too small to read at the camera") the whole head, mask, veil and crown, grown about the
# head bone, so the porcelain face is the brightest, biggest shape a player sees on her. The eyes in js/data/bosses/vesper.js
# move with it (HEAD_K).
HEAD_K = 1.32
def grow_head():
    piv = G(0, 1.69, 0)
    for ob in pieces:
        if ob.name.startswith('vesper:head__'):
            for v in ob.data.vertices: v.co = piv + (v.co - piv) * HEAD_K
grow_head()

# ==== CHEST: fitted silver cuirass, sculpted gorget, sternum astrolabe dial, winged high collar, indigo coat ================
CUI = [
    (1.63, -.008, .078, .072), (1.58, -.006, .165, .112), (1.50, .004, .240, .142),
    (1.42, .014, .225, .154), (1.30, .016, .190, .142), (1.18, .006, .158, .118), (1.06, 0, .172, .126)
]
def cui_ridge(a, y):
    return .058 * math.exp(-(a / .24) ** 2) * max(0.0, min(1.0, (1.52 - y) / .10))
def chest_plate(bm):
    loft(bm, [(y, 0, cz, rx, rz) for y, cz, rx, rz in CUI], 24, cap=True, push=cui_ridge)
    # Sculpted silver gorget collar covering the neck transition cleanly
    loft(bm, [(1.66, 0, -.004, .074, .070), (1.60, 0, -.002, .118, .096), (1.54, 0, .006, .175, .126)], 18, cap=True)
hard('chest__steel', chest_plate)

def cui_at(a, y, out=0.0):
    cz, rx, rz = lerp_rows(CUI, y)
    r = 1 + cui_ridge(a, y)
    return Vector((math.sin(a) * (rx * r + out), y, cz + math.cos(a) * (rz * r + out)))

def chest_dial(bm):
    c = cui_at(0, 1.36, .008)
    p = arcpts((0, 1.36, c.z + .004), (.064, .064), 0, math.tau, 14, 'xy')
    tube(bm, p, [.0075] * len(p), 4)
    p2 = arcpts((0, 1.36, c.z + .005), (.038, .038), 0, math.tau, 10, 'xy')
    tube(bm, p2, [.0045] * len(p2), 4)
    for k in range(8):
        t = k / 8 * math.tau
        r0, r1 = .040, .088 if k % 2 == 0 else .070
        tube(bm, [(math.sin(t) * r0, 1.36 + math.cos(t) * r0, c.z + .004),
                  (math.sin(t) * r1, 1.36 + math.cos(t) * r1, c.z + .002)], [.006, .002], 4)
    # Gorget rim & shoulder filigree ribs
    g = arcpts((0, 1.655, -.004), (.078, .074), 0, math.tau, 14, 'xz')
    tube(bm, g, [.007] * len(g), 4)
    for s in (-1, 1):
        pts = [tuple(cui_at(s * (.78 - .48 * k / 5), 1.53 - .40 * k / 5, .008)) for k in range(6)]
        tube(bm, pts, [.008, .007, .006, .006, .005, .005], 5)
hard('chest__trim', chest_dial)

def chest_gem(bm):
    c = cui_at(0, 1.36, .016)
    diamond(bm, (0, 1.36, c.z), .024, .036, .018)
hard('chest__crystal', chest_gem, smooth=False)

def chest_eclipse(bm):
    for s in (-1, 1):
        pts = [tuple(cui_at(s * (.20 + .42 * k / 4), 1.48 - .38 * k / 4, .012)) for k in range(5)]
        tube(bm, pts, [.009, .012, .012, .010, .005], 5)
        pts2 = [tuple(cui_at(s * (.52 - .22 * k / 3), 1.54 - .22 * k / 3, .012)) for k in range(4)]
        tube(bm, pts2, [.007, .010, .009, .005], 4)
    c = cui_at(0, 1.36, .026)
    diamond(bm, (0, 1.36, c.z), .038, .058, .024)
hard('chest__eclipse', chest_eclipse, smooth=False)

COAT = [
    (1.58, -.018, .125, .098), (1.53, -.01, .262, .162), (1.43, .005, .250, .174),
    (1.30, .008, .214, .162), (1.18, 0, .184, .140), (1.05, 0, .202, .150)
]
def coat_top(bm):
    loft(bm, [(y, 0, cz, rx, rz) for y, cz, rx, rz in COAT], 20, cap=False, a0=.62, a1=math.tau - .62)
hard('chest__indigo', coat_top, thick=.011, outward=(0, 1.3, .02))

def standing_collar(bm):
    # Swept-back crescent astronomer's cowl-mantle: dips low by the jaw, sweeps wide and curved behind the shoulders
    def at(u, v):
        a = math.pi + (u - .5) * 2.65
        edge = abs(u - .5) * 2.0
        flare = .125 + .150 * (v ** 1.1) + .045 * edge * v
        h = .06 + .30 * (1.0 - edge ** 1.5) * v + .07 * math.sin(edge * math.pi) * v
        return (math.sin(a) * flare * 1.32, 1.54 + h, math.cos(a) * flare - .038 - .045 * v)
    sheet(bm, 18, 4, at)
hard('chest__silk', standing_collar, thick=.011, outward=(0, 1.66, .16))

def collar_trim(bm):
    top = []
    for k in range(25):
        u = k / 24; a = math.pi + (u - .5) * 2.65
        edge = abs(u - .5) * 2.0
        flare = .275 + .045 * edge
        h = .06 + .30 * (1.0 - edge ** 1.5) + .07 * math.sin(edge * math.pi)
        top.append((math.sin(a) * flare * 1.32, 1.54 + h, math.cos(a) * flare - .083))
    tube(bm, top, [.0085] * len(top), 5)
    for s in (-1, 1):
        a = s * .62; pts = []
        for y in (1.57, 1.52, 1.43, 1.30, 1.18, 1.05):
            cz, rx, rz = lerp_rows(COAT, y)
            pts.append((math.sin(a) * (rx + .007), y, cz + math.cos(a) * (rz + .007)))
        tube(bm, pts, [.009] * len(pts), 5)
hard('chest__trim.1', collar_trim)

# ==== THE CROWN OF LIGHT (pass 300; haloA turns slowly, haloB against it): a great sunburst behind her, rays of light
# round a broken gold ring, and the lens where she keeps the stars, a ring of seven caught stars ===========================
def sun_ring(bm):
    cx, cy, cz = HALO_C
    p = arcpts((cx, cy, cz), (.50, .50), -2.85, 2.85, 30, 'xy')        # broken at the bottom, behind her neck
    tube(bm, p, [.022] * len(p), 4)
    p2 = arcpts((cx, cy, cz - .02), (.56, .56), -2.6, 2.2, 20, 'xy')   # an outer ring, snapped on her right
    tube(bm, p2, [.010] * len(p2), 4)
hard('haloA__trim', sun_ring)

def sun_rays(bm):
    cx, cy, cz = HALO_C
    for k in range(22):
        a = k / 22 * math.tau
        if abs(((a + math.pi) % math.tau) - math.pi) > 2.55: continue  # none below her shoulders
        L = (1.18 if k % 2 == 0 else .82) + (.12 if k % 4 == 0 else 0)
        if 4 <= k <= 6: L *= .62                                        # her right side guttered
        r0, w = .50, (.030 if k % 2 == 0 else .020)
        tube(bm, [(cx + math.sin(a) * r0, cy + math.cos(a) * r0, cz - .01),
                  (cx + math.sin(a) * (r0 + (L - r0) * .45), cy + math.cos(a) * (r0 + (L - r0) * .45), cz - .03),
                  (cx + math.sin(a) * L, cy + math.cos(a) * L, cz - .05)], [w, w * .55, .002], 4)
hard('haloA__light', sun_rays, smooth=False)

def sun_eclipse(bm):
    cx, cy, cz = HALO_C
    p = arcpts((cx, cy, cz + .02), (.47, .47), -2.8, 2.8, 30, 'xy')
    tube(bm, p, [.016] * len(p), 4)
    for k in range(11):
        a = (k + .5) / 11 * math.tau
        if abs(((a + math.pi) % math.tau) - math.pi) > 2.5: continue
        tube(bm, [(cx + math.sin(a) * .52, cy + math.cos(a) * .52, cz + .01),
                  (cx + math.sin(a) * .98, cy + math.cos(a) * .98, cz - .02)], [.018, .002], 3)
hard('haloA__eclipse', sun_eclipse)

def lens_ring(bm):
    cx, cy, cz = HALO_C
    p = arcpts((cx, cy, cz + .03), (.34, .34), 0, math.tau, 32, 'xy')
    tube(bm, p, [.014] * len(p), 4)
    for s in (-1, 1):                                                   # the lens's cross-wires
        tube(bm, [(cx - .32 * s, cy + .04, cz + .03), (cx + .32 * s, cy - .04, cz + .03)], [.005, .005], 4)
hard('haloB__trim', lens_ring)

def lens_stars(bm):
    cx, cy, cz = HALO_C
    for k in range(7):
        a = k / 7 * math.tau + .2
        r = .34 if k % 2 == 0 else .25
        diamond(bm, (cx + math.sin(a) * r, cy + math.cos(a) * r, cz + .045), .026, .044, .022)
hard('haloB__crystal', lens_stars, smooth=False)

def lens_eclipse(bm):
    cx, cy, cz = HALO_C
    p = arcpts((cx, cy, cz + .05), (.38, .38), 0, math.tau, 24, 'xy')
    tube(bm, p, [.009] * len(p), 4)
hard('haloB__eclipse', lens_eclipse)

# ==== SPIN: pointed gothic V-chevron hip plate, diagonal meridian sash, flowing split observatory coat ========================
hard('spin__indigo', lambda bm: loft(bm, [(1.06, 0, 0, .202, .150), (.88, 0, .005, .248, .185), (.66, 0, .002, .290, .218), (.40, 0, -.008, .330, .246), (.14, 0, -.012, .372, .276), (.03, 0, -.014, .388, .288)], 22, cap=False,
     a0=.52, a1=math.tau - .52), thick=.011, outward=(0, .82, .05))
def faulds(bm):
    # Sculpted gothic V-chevron hip cuirass + smooth curved side tasset plates (no horizontal stacked hoops!)
    def chevron_at(u, v):
        a = (u - .5) * 2.15
        tip = (1.0 - abs(u - .5) * 2.0) ** 1.35
        y = 1.055 - (.12 + .145 * tip) * v
        r = .186 + .042 * v
        return (math.sin(a) * r, y, .008 + math.cos(a) * (r * .78))
    sheet(bm, 14, 4, chevron_at)
hard('spin__steel', faulds, thick=.009, outward=(0, .94, -.12))
def belt(bm):
    # Diagonal meridian sash + sculpted crescent waist clasp
    pts = []
    for k in range(25):
        t = k / 24 * math.tau
        y = 1.075 + .032 * math.sin(t - .5)
        pts.append((math.sin(t) * .194, y, .008 + math.cos(t) * .152))
    tube(bm, pts, [.013] * len(pts), 5)
    c = arcpts((0, 1.03, .165), (.042, .042), 1.85, 4.43, 12, 'xy')
    tube(bm, c, [.010] * len(c), 5)
hard('spin__trim', belt)

# ---- rich draped pleated front observatory coat-panel & long back skirt (grounds lower silhouette gracefully) ----------------
def front_tabard_at(u, v):
    # Sweeping pleated front coat-panel framing her armored greaves cleanly down to the ankles
    w = .33 + .11 * (v ** 1.1)
    x = (u - .5) * w
    point = (1.0 - abs(u - .5) * 2.0) * .11 * (v ** 1.4)
    y = .90 - .69 * v - point
    fold = .018 * math.sin(u * 15) * (v ** .75)
    z = .192 + .062 * v - .40 * x * x + fold
    return (x, y, z)
# (pass 357) Split down the middle into two flaps, each on its own thigh (legL is her left, x > 0), so a striding shin
# carries its flap ahead of it instead of breaking through one panel hung from the hips. The flaps overlap a little at the
# centre (the left one in front) so she reads as one tabard at rest, and their tops tuck up behind the faulds, so a thigh
# swung back doesn't open a gap under the belt. The game drapes them (`flaps` in js/data/bosses/vesper.js): their tops
# go with the hips and below the knee with the shin, so the gold hem band is baked on the shin (kneeL/R trim.2).
TAB_TUCK = .12
def flap_at(side, u, v):
    ug = .5 + side * (-.02 + .52 * u)
    vt = -TAB_TUCK + (TAB_TUCK + .95) * v
    x, y, z = front_tabard_at(ug, max(vt, 0.0))
    if vt < 0:
        t = -vt / TAB_TUCK
        y += .69 * -vt
        z -= .045 * t
    return (x, y, z + (.005 if side > 0 else 0.0))
for side, n in ((1, 'L'), (-1, 'R')):
    hard(f'leg{n}__vellum', lambda bm, side=side: sheet(bm, 7, 8, lambda u, v: flap_at(side, u, v)), outward=(0, .5, -.3))
    hard(f'knee{n}__trim.2', lambda bm, side=side: sheet(bm, 7, 1, lambda u, v: Vector(flap_at(side, u, (TAB_TUCK + .89 + .06 * v) / (TAB_TUCK + .95))) + Vector((0, 0, .009))), thick=.005, outward=(0, .5, -.3))   # a solid band: a half-width strip alone reads inside-out to the mesh test

def back_skirt_at(u, v):
    x = (u - .5) * .38 * (1 + .50 * v)
    return (x, .90 - .82 * v, -(.185 + .08 * v - .40 * x * x) + .022 * math.sin(u * 14 + v * 3) * v ** .6)
hard('loinB__indigo', lambda bm: sheet(bm, 12, 7, lambda u, v: back_skirt_at(u, v * .96)), outward=(0, .5, .3))
hard('loinB__trim', lambda bm: sheet(bm, 12, 1, lambda u, v: Vector(back_skirt_at(u, .90 + .06 * v)) - Vector((0, 0, .006))), outward=(0, .5, .3))

# ==== THE MANTLE: deeply draped midnight-indigo astronomer's cloak with sculpted pipe folds & swallow-tail hem ================
TOP, HEM = 1.56, .015
def mantle_at(u, v):
    y = TOP + (HEM - TOP) * v
    w = .50 + .72 * v ** .85
    x = (u - .5) * w
    a = (u - .5) * math.pi
    bow = (.15 - .02 * v) * (1 - math.cos(a))
    grow = min(1.0, .25 + v * 1.2)
    pipes = .5 + .5 * math.sin(u * 15.5 + .6 + .8 * v) + .35 * math.sin(u * 31 + 1.6 + v * 3)
    fold = (.025 + .075 * v ** .85) * grow * pipes * (1 - .35 * abs(u - .5) * 2)
    z = -.22 - .15 * v ** 1.1 + bow - fold * math.cos(a)
    x += fold * math.sin(a) * .65
    if v > 0.84:
        notch = (1.0 - abs(u - 0.5) * 2.0) ** 1.6 * 0.14 * ((v - 0.84) / 0.16)
        y += notch
    return (x, y, z)
SEGS = [('capeA', 1.58), ('capeB', 1.14), ('capeC', .70)]
def v_of(y): return (TOP - y) / (TOP - HEM)
for i, (bone, y0) in enumerate(SEGS):
    v0 = 0 if i == 0 else v_of(y0)
    v1 = v_of(SEGS[i + 1][1]) if i < 2 else .96
    hard(f'{bone}__indigo', lambda bm, v0=v0, v1=v1: sheet(bm, 20, 4, lambda u, v: mantle_at(u, v0 + (v1 - v0) * v)), outward=(0, .9, .2))
hard('capeC__trim', lambda bm: sheet(bm, 20, 1, lambda u, v: Vector(mantle_at(u, .96 + .04 * v)) - Vector((0, 0, .003))), outward=(0, .9, .2))

# ==== ARMS: broad sculpted crescent-wing layered pauldron on left, sleek duelist shoulder on right, closed fists ==============
for s, n in ((1, 'L'), (-1, 'R')):
    x = s * SX
    def sleeve(bm, x=x, s=s):
        blob(bm, (x - s * .01, 1.48, 0), .068, (1.0, 1.05, 1.05), 2)
        tube(bm, [(x - s * .01, 1.52, 0), (x, 1.39, .004), (x, EL + .01, 0)], [.060, .054, .046], 8)
    soft(f'arm{n}__indigo', sleeve, 200, voxel=.0085)

    def pauldron(bm, x=x, s=s):
        # Smooth, sweeping gothic-celestial crescent shoulder mantle (distinct from ribbed knight pauldrons!)
        a0, a1 = (-.30, math.pi + .30) if s > 0 else (-math.pi - .30, .30)
        # Single sculpted elongated dome sweeping gracefully down the upper arm with a sharp outer crescent ridge
        shell(bm, (x - s * .018, 1.515, 0), .128, .118, .132, -.55, 1.40, a0, a1, nu=11, nv=5,
              warp=lambda p, a, e: (p[0] + s * .038 * math.exp(-((e - .2) / .45) ** 2),
                                    p[1] - .035 * max(0, -math.sin(e)),
                                    p[2]))
        if s > 0:
            # Left shoulder: soaring swept-back lunar crescent wing crest
            shell(bm, (x + .078, 1.625, -.028), .118, .165, .096, -.25, 1.30, .35, 2.75, nu=10, nv=4,
                  warp=lambda p, a, e: (p[0] + .055 * max(0, math.sin(e)),
                                        p[1] + .048 * max(0, math.sin(e)),
                                        p[2] - .042 * max(0, math.sin(e))))
        else:
            # Right shoulder: sleek lower swept lunar wing fin (leaves full clearance for two-handed Meridian Glaive swings)
            shell(bm, (x - .055, 1.565, -.022), .088, .105, .082, -.15, 1.15, -2.65, -.45, nu=10, nv=4,
                  warp=lambda p, a, e: (p[0] - .032 * max(0, math.sin(e)),
                                        p[1] + .022 * max(0, math.sin(e)),
                                        p[2] - .028 * max(0, math.sin(e))))
    hard(f'arm{n}__steel', pauldron, thick=.008, outward=(x - s * .02, 1.42, 0))

    def vambrace(bm, x=x, s=s):
        loft(bm, [(EL + .02, x, 0, .056, .056), (EL - .10, x, .004, .054, .054), (WR + .07, x, .002, .044, .044), (WR + .015, x, 0, .048, .048)], 10, cap=False)
    hard(f'elbow{n}__steel', vambrace, thick=.006, outward=(x, 1.1, 0))
    hard(f'elbow{n}__silver.1', lambda bm, x=x, s=s: bent_spike(bm, (x + s * .02, EL + .01, -.04), (x + s * .065, EL + .055, -.10), .022, (0, .02, -.02), 5))

    def bell_sleeve(bm, x=x, s=s):
        loft(bm, [(EL + .04, x, 0, .066, .066), (EL - .12, x, .004, .080, .082), (WR + .04, x + s * .010, .010, .118, .122), (WR - .11, x + s * .024, .020, .158, .162)], 14, cap=False)
    hard(f'elbow{n}__indigo', bell_sleeve, thick=.010, outward=(x, 1.0, 0))
    hard(f'elbow{n}__trim', lambda bm, x=x, s=s: loft(bm, [(WR - .085, x + s * .020, .018, .152, .156), (WR - .11, x + s * .024, .020, .160, .164)], 14, cap=False), thick=.010, outward=(x, 1.0, 0))

    def claws(bm, x=x, s=s):
        blob(bm, (x + s * .012, WR - .040, 0), .046, (.55, 1.05, 1.0), 2)
        for zf, ln in ((-.030, .15), (-.010, .18), (.010, .19), (.030, .16)):   # four long jointed fingers, curling
            tube(bm, [(x + s * .018, WR - .070, zf), (x + s * .016, WR - .070 - ln * .45, zf * 1.25),
                      (x - s * .006, WR - .070 - ln * .85, zf * 1.35 + .010), (x - s * .030, WR - .060 - ln, zf * 1.3 + .022)],
                 [.0115, .0095, .0070, .0015], 5)
        tube(bm, [(x - s * .004, WR - .040, .036), (x - s * .030, WR - .080, .062), (x - s * .050, WR - .110, .060)], [.011, .008, .0015], 5)
    soft(f'elbow{n}__silver.2', claws, 320, voxel=.0048)

# ==== LEGS: sturdy armored thigh cuisses, sculpted fluted silver greaves, winged knee cops, grounded gothic sabaton boots =====
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .14
    soft(f'leg{n}__dark', lambda bm, hx=hx: tube(bm, [(hx, .98, -.01), (hx * 1.02, .72, .005), (hx, .47, .01)], [.102, .084, .064], 10), 160, voxel=.010)
    def greave(bm, hx=hx, s=s):
        loft(bm, [(.52, hx, .008, .068, .066), (.42, hx, .012, .065, .064), (.28, hx, .002, .058, .056), (.14, hx, -.004, .052, .052), (.08, hx, -.005, .055, .055)], 8, cap=False)
        shell(bm, (hx, .47, .034), .060, .068, .055, -.9, .95, -1.35, 1.35, nu=8, nv=4)
    hard(f'knee{n}__steel', greave, thick=.007, outward=(hx, .3, 0))
    hard(f'knee{n}__silver.1', lambda bm, hx=hx, s=s: bent_spike(bm, (hx + s * .040, .47, .01), (hx + s * .092, .52, -.03), .018, (0, .01, 0), 5))
    def sabaton(bm, hx=hx):
        # Grounded gothic armored boot with flat sole, structured ankle collar, sculpted instep & rounded armored toe-cap
        rows = [(-.085, .052, .058), (-.03, .058, .068), (.05, .060, .062), (.13, .054, .048), (.20, .040, .032), (.25, .018, .018)]
        rings = []
        for z, rx, ry in rows:
            ring = []
            for k in range(12):
                t = k / 12 * math.tau
                py = .008 + (math.cos(t) * ry if math.cos(t) > 0 else 0.0)
                ring.append(bm.verts.new(G(hx + math.sin(t) * rx, py, z)))
            rings.append(ring)
        figure_lib.bridge(bm, rings, True, True)
    hard(f'knee{n}__trim', sabaton)

# ==== THE MERIDIAN GLAIVE (on weapon bone): midnight haft + open silver astrolabe eye + bold sweeping lunar crescent =========
BX, BY = -SX, WR - .045
HEAD = 1.18
hard('weapon__dark', lambda bm: tube(bm, [(BX, BY, -.66), (BX, BY, .0), (BX, BY, .55), (BX, BY, HEAD - .06)], [.024, .026, .025, .024], 8))

BLADE_SPINE = [
    (.02, HEAD + .02), (.14, HEAD + .12), (.25, HEAD + .28), (.29, HEAD + .46),
    (.26, HEAD + .66), (.16, HEAD + .84), (.03, HEAD + .98), (-.07, HEAD + 1.07)
]
BLADE_W = [.062, .105, .142, .156, .142, .112, .062, .005]
def glaive_frames():
    out = []
    for i, (dy, z) in enumerate(BLADE_SPINE):
        a = BLADE_SPINE[max(0, i - 1)]; b = BLADE_SPINE[min(len(BLADE_SPINE) - 1, i + 1)]
        t = Vector((0, b[0] - a[0], b[1] - a[1])).normalized()
        n = Vector((0, t.z, -t.y))
        if n.y < 0 and i < len(BLADE_SPINE) - 2: n = -n
        out.append((Vector((BX, BY + dy, z)), n, BLADE_W[i]))
    return out

def glaive_blade(bm):
    rings = []
    for p, n, w in glaive_frames():
        th = .016 if w > .02 else .004
        rings.append([bm.verts.new(G(*(p + Vector(o)))) for o in (
            (0, 0, 0),
            tuple(n * w * .42 + Vector((th, 0, 0)))[:3],
            tuple(n * w),
            tuple(n * w * .42 - Vector((th, 0, 0)))[:3],
        )])
    figure_lib.bridge(bm, rings, True, True)
    back_pts = [(-.02, HEAD + .02), (-.11, HEAD + .10), (-.16, HEAD + .24), (-.12, HEAD + .38), (-.04, HEAD + .44)]
    back_w = [.032, .055, .062, .042, .004]
    rings2 = []
    for i, (dy, z) in enumerate(back_pts):
        p = Vector((BX, BY + dy, z)); w = back_w[i]; n = Vector((0, -1, .2)).normalized(); th = .011 if w > .01 else .003
        rings2.append([bm.verts.new(G(*(p + Vector(o)))) for o in (
            (0, 0, 0), tuple(n * w * .45 + Vector((th, 0, 0)))[:3], tuple(n * w), tuple(n * w * .45 - Vector((th, 0, 0)))[:3]
        )])
    figure_lib.bridge(bm, rings2, True, True)
    tube(bm, [(BX, BY, -.66), (BX, BY, -.76), (BX, BY, -.90)], [.022, .016, .003], 6)
hard('weapon__blade', glaive_blade, smooth=False)

def glaive_fittings(bm):
    eye = arcpts((BX, BY + .02, HEAD + .05), (.085, .085), 0, math.tau, 18, 'zy')
    tube(bm, eye, [.013] * len(eye), 5)
    tube(bm, [(BX, BY, HEAD - .14), (BX, BY, HEAD - .03)], [.028, .034], 8)
    for s in (-1, 1):
        tube(bm, [(BX + s * .022, BY, HEAD - .12), (BX + s * .022, BY, HEAD - .36)], [.007, .0035], 4)
    for z in (-.62, -.28, .22, .68):
        tube(bm, [(BX, BY, z - .015), (BX, BY, z + .015)], [.025, .025], 8)
hard('weapon__trim', glaive_fittings)

def glaive_crystal(bm):
    diamond(bm, (BX, BY + .02, HEAD + .05), .022, .034, .034)
hard('weapon__crystal', glaive_crystal, smooth=False)

def glaive_eclipse(bm):
    pts = [tuple(p + n * w * .88) for p, n, w in glaive_frames()[1:-1]]
    tube(bm, pts, [.0075] * len(pts), 4)
    eye = arcpts((BX, BY + .02, HEAD + .05), (.102, .102), 0, math.tau, 16, 'zy')
    tube(bm, eye, [.006] * len(eye), 4)
hard('weapon__eclipse', glaive_eclipse)

result = tally()
