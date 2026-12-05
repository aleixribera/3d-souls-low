# Old Ostrey, the Harbourmaster of Gust Strait (STORY.md villain 6; pass 292, the boss rework): the toll-keeper who charges
# for everything, breathing included, an iron mooring bar in his right fist and his star burning in a caged lantern in his
# left. One rigid mesh per game bone (js/rig.js skeleton at scale 1, MODEL_DEFS.oldOstrey), named
# ostrey:<bone>__<material slot>[.n], so every key pose, the walk, the cloth and the death drive it. The game scales him
# 2.4x (about 5 m). Rest pose: upright, arms hanging (the model's posture hunches him).
# Game axes (x = the figure's left, y up, z forward), written to Blender through G().
# Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0); arms at x +-.38, y 1.55,
# elbows y 1.25, wrists y .95; hips x +-.15, y .90, knees .45. The bar on the `weapon` bone (origin the right wrist, its
# length along +z through the fist); the lantern on its own bone, hung from the left fist.
# Cloth bones (they swing): loinF (0, .93, .2), loinB (0, .93, -.2), and the oilskin cape's chain capeA (0, 1.58, -.27),
# capeB (0, 1.14, -.29), capeC (0, .70, -.3).
# The look (his world card, docs/story/world/06-ostrey.png, made a giant you fear: Elden Ring's old bosses): a gaunt old
# face, long-jawed and hollow-cheeked under a harbourmaster's peaked cap whose brim drops the eyes into shadow, two embers
# in it; a walrus moustache hanging past his jaw like tusks, brows swept up like horns; a bottle-green greatcoat, its
# collar turned up behind his head, double-breasted with brass buttons, a shoulder cape of black oilskin, skirts to the
# shin split at the front and torn; the toll chain across his chest, hung with the padlocks of every boat he has held; a
# ledger chained at his hip and a ring of lock keys at the other; a dented iron cleat-plate on the bar arm only. The
# mooring bar: a square iron beam, banded, a bollard knob and a cargo hook at its head. The lantern: a big iron cage of
# four horn panes, his stolen star lit inside; opened (his second phase), fire leaps out of it (`burn`).
# (pass 435, S4b, Gust Strait) the island on him: the back cape a windmill's sail torn off its stock, canvas on a wooden
# lattice (`sail`, `wood`), its whip rising behind the cowl; an ochre muffler, one end streaming in the wind (`ochre`); the
# anchor's shank banded ochre like the strait's toll booms; deeper folds in the coat's skirts and capelet. 14,000 triangles.
import sys, math, random, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, snow_lib, figure_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob
from figure_lib import *
import bpy, bmesh
from mathutils import Vector

begin({'iron': (0.3, 0.25, 0.21), 'plate': (0.36, 0.37, 0.38), 'dark': (0.04, 0.04, 0.045), 'leather': (0.2, 0.15, 0.12),
       'coat': (0.13, 0.16, 0.16), 'oilskin': (0.07, 0.08, 0.09), 'cloth': (0.07, 0.07, 0.08), 'skin': (0.62, 0.6, 0.54),
       'whisker': (0.5, 0.5, 0.47), 'cap': (0.05, 0.05, 0.06), 'brass': (0.85, 0.65, 0.25), 'bar': (0.26, 0.24, 0.23),
       'glass': (1.0, 0.85, 0.4), 'burn': (1.0, 0.45, 0.12),
       'sail': (0.7, 0.64, 0.5), 'wood': (0.3, 0.19, 0.11), 'ochre': (0.86, 0.6, 0.12)},   # (pass 435) Gust Strait: a mill sail, its lattice, the toll's ochre
      prefix='ostrey:')

SX, EL, WR = .38, 1.25, .95

def box(bm, c, h, tw=None):
    """A box centred at c with half-sizes h; `tw` twists it about y (radians)."""
    c = Vector(c); vs = []
    for dx, dy, dz in ((-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)):
        p = Vector((dx * h[0], dy * h[1], dz * h[2]))
        if tw: p = Vector((p.x * math.cos(tw) + p.z * math.sin(tw), p.y, -p.x * math.sin(tw) + p.z * math.cos(tw)))
        vs.append(bm.verts.new(G(*(c + p))))
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (0, 4, 7, 3)):
        bm.faces.new([vs[i] for i in f])

def beam(bm, pts, hw, hh):
    """A square-sectioned beam through game points running mostly along z (half width hw, half height hh)."""
    rings = []
    for p in pts:
        p = Vector(p)
        rings.append([bm.verts.new(G(p.x + dx * hw, p.y + dy * hh, p.z)) for dx, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    bridge(bm, rings, True, True)

def lerp_rows(rows, y):
    """rows: (y, cz, rx, rz) top to bottom; the values interpolated at height y."""
    if y >= rows[0][0]: return rows[0][1:]
    for r0, r1 in zip(rows, rows[1:]):
        if r1[0] <= y <= r0[0]:
            f = (y - r0[0]) / (r1[0] - r0[0]); return tuple(a + (b - a) * f for a, b in zip(r0[1:], r1[1:]))
    return rows[-1][1:]

def loop(bm, pts, wire, sides=4):
    """A closed tube through game points (a ring, a chain link)."""
    pts = [Vector(p) for p in pts]; n = len(pts); rings = []
    for i, p in enumerate(pts):
        t = (pts[(i + 1) % n] - pts[i - 1]).normalized()
        a = t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).normalized(); b = t.cross(a)
        rings.append([bm.verts.new(G(*(p + (a * math.cos(k / sides * math.tau) + b * math.sin(k / sides * math.tau)) * wire))) for k in range(sides)])
    for i in range(n):
        r0, r1 = rings[i], rings[(i + 1) % n]
        for k in range(sides): bm.faces.new((r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k]))

def link(bm, c, t, nrm, L=.05, W=.03, wire=.007, seg=5):
    c, t = Vector(c), Vector(t).normalized(); b = t.cross(Vector(nrm)).normalized()
    loop(bm, [c + t * math.cos(k / seg * math.tau) * L / 2 + b * math.sin(k / seg * math.tau) * W / 2 for k in range(seg)], wire)

# ---- head: a gaunt long face, hollow cheeks, a hooked nose; under a peaked cap whose brim shades the eyes -------------------
def face(bm):
    blob(bm, (0, 1.835, -.005), .125, (.86, 1.12, .98), 2)          # the skull, long
    blob(bm, (0, 1.735, .045), .085, (.92, .78, 1.0), 2)            # the long jaw
    blob(bm, (0, 1.70, .085), .05, (1.1, .7, .9), 2)                # the chin, jutting
    for s in (1, -1):
        blob(bm, (s * .072, 1.805, .085), .038, (1.0, .8, .9), 2)    # cheekbones, sharp over hollow cheeks
    blob(bm, (0, 1.868, .095), .06, (1.5, .45, .7), 2)              # a heavy brow ridge
    tube(bm, [(0, 1.855, .12), (0, 1.81, .165), (0, 1.775, .175), (0, 1.765, .158)], [.024, .028, .026, .016], 6)   # the hooked nose
    for s in (1, -1):
        blob(bm, (s * .118, 1.82, -.01), .03, (.5, 1.0, .8), 1)     # ears, big and old
soft('head__skin', face, 900, voxel=.0055,
     after=lambda g: -.018 * max(0, 1 - (((abs(g.x) - .06) / .03) ** 2 + ((g.y - 1.765) / .035) ** 2)) * (g.z > .03))   # the cheeks sunk in
def sockets(bm):   # the eyes deep in shadow: the dark sockets (his lit eyes are the model's `eyes`)
    for s in (1, -1):
        blob(bm, (s * .042, 1.838, .108), .03, (1.25, .75, .55), 2)
hard('head__dark', sockets)
def whiskers(bm):   # (pass 317) a long lank beard of grey strands, wet and hanging to his chest; brows low and heavy
    r = random.Random(17)
    for k in range(9):
        u = (k / 8 - .5) * 2; x0 = u * .085; z0 = .135 - abs(u) * .05
        ln = .2 + r.uniform(0, .1) - abs(u) * .05   # (pass 332) shorter, the throat under it
        tube(bm, [(x0, 1.765, z0), (x0 * 1.15, 1.7, z0 + .02), (x0 * 1.1 + r.uniform(-.02, .02), 1.765 - ln * .6, z0 + .01),
                  (x0 * 1.05 + r.uniform(-.03, .03), 1.765 - ln, z0 - .01)], [.03, .032, .023, .004], 5)
    for s in (1, -1):
        tube(bm, [(s * .015, 1.87, .135), (s * .06, 1.862, .132), (s * .1, 1.85, .11)], [.018, .02, .008], 6)   # the brows, drawn down
        tube(bm, [(s * .12, 1.86, -.04), (s * .15, 1.76, -.06), (s * .16, 1.62, -.05)], [.03, .03, .006], 6)    # lank hair out of the hood
hard('head__whisker', whiskers)
def cap(bm):   # (pass 317) a deep black oilskin cowl, peaked and slumped back, open at the face, flared onto his shoulders
    loft(bm, [(2.09, 0, -.17, .03, .03), (2.04, 0, -.09, .11, .11), (1.99, 0, -.02, .175, .18), (1.9, 0, .0, .205, .215),
              (1.8, 0, -.01, .21, .215), (1.72, 0, -.03, .225, .222), (1.64, 0, -.05, .275, .25), (1.58, 0, -.06, .31, .27)], 16, cap=False, a0=.62, a1=math.tau - .62)   # (pass 332) draped onto the shoulders
hard('head__cap', cap, thick=.02, outward=(0, 1.85, -.02))
def brim(bm):   # the cowl's peak, jutting over his eyes so they burn out of its shadow
    loft(bm, [(1.96, 0, .0, .2, .215), (1.925, 0, .045, .18, .2), (1.905, 0, .06, .15, .17)], 12, cap=False, a0=-1.1, a1=1.1)
hard('head__dark.1', brim, thick=.016, outward=(0, 2.1, -.1))
def badge(bm):   # a tarnished ring through each ear, glinting out of the cowl's dark
    for s in (1, -1):
        loop(bm, [(s * .125, 1.79 + .022 * math.cos(k / 8 * math.tau), .0 + .022 * math.sin(k / 8 * math.tau)) for k in range(8)], .005, 4)
hard('head__brass', badge)

# ---- neck ------------------------------------------------------------------------------------------------------------------
def neck(bm):   # (pass 332) a stringy old neck, its cords standing out (judges 328: "no neck")
    tube(bm, [(0, 1.56, -.03), (0, 1.66, .0), (0, 1.75, .02)], [.08, .068, .064], 8)
    for s in (-1, 1): tube(bm, [(s * .055, 1.76, .0), (s * .035, 1.66, .05), (s * .015, 1.57, .07)], [.02, .022, .018], 6)
soft('neck__skin', neck, 220, voxel=.008)

# ---- chest: the greatcoat, broad and hunched, its collar up behind his head; brass buttons; the toll chain ------------------
COAT = [(1.66, -.03, .2, .17), (1.6, -.02, .37, .25), (1.5, .0, .4, .28), (1.36, .015, .36, .28), (1.22, .01, .3, .245), (1.08, .0, .255, .215)]   # (pass 332) drawn in to the belt, not a slab
def hump(a, y): return .09 * max(0.0, -math.cos(a)) ** 2 * max(0, 1 - abs(y - 1.48) / .18)   # the old man's hunched back
soft('chest__coat', lambda bm: loft(bm, [(y, 0, cz, rx, rz) for y, cz, rx, rz in COAT], 16, cap=True, push=hump), 760, voxel=.012)
def coat_at(a, y, out=0.0):
    cz, rx, rz = lerp_rows(COAT, y); r = 1 + hump(a, y)
    return Vector((math.sin(a) * (rx * r + out), y, cz + math.cos(a) * (rz * r + out)))
def collar(bm):   # turned up: high behind his head, open at the throat
    loft(bm, [(1.6, 0, -.06, .21, .2), (1.66, 0, -.09, .2, .18), (1.72, 0, -.12, .21, .17)], 14, cap=False, a0=1.35, a1=math.tau - 1.35)   # (pass 332) lower, the neck shows
hard('chest__coat.1', collar, thick=.022, outward=(0, 1.75, .0))
def lapels(bm):   # the double-breasted front, a darker panel, and two rows of brass buttons
    for s in (1, -1):
        sheet(bm, 2, 4, lambda u, v, s=s: (s * (.02 + .2 * u * (1 - v) ** 1.5), 1.62 - .36 * v, coat_at(s * (.05 + .55 * u * (1 - v)), 1.62 - .36 * v, .008).z))
hard('chest__oilskin', lapels, thick=.008, outward=(0, 1.35, -.2))
def buttons(bm):
    for s in (1, -1):
        for k in range(4):
            y = 1.52 - k * .105; p = coat_at(s * .3, y, .02)
            blob(bm, (s * .085, y, p.z), .019, (1, 1, .55), 1)
hard('chest__brass', buttons)
def capelet(bm):   # the black oilskin shoulder cape, open at the front, its hem cut in points
    r = random.Random(5); n = 24; a0, a1 = .55, math.tau - .55
    rows = [(1.665, -.03, .25, .21), (1.63, -.03, .37, .29), (1.56, -.04, .48, .35), (1.48, -.04, .52, .38), (1.4, -.05, .53, .39)]   # (pass 332) a shoulder cape, the arms free below it   # (pass 332) narrower, falling in: judges 328 'a boxy slab'
    rings = []
    for j, (y, cz, rx, rz) in enumerate(rows):
        line = []
        for k in range(n + 1):
            a = a0 + (a1 - a0) * k / n; yy = y - (r.uniform(.04, .16) if j == len(rows) - 1 and k % 2 else 0)
            w = 1 + hump(a, yy) * 1.2 + .06 * math.sin(a * 9) * j / (len(rows) - 1)   # (pass 435) folds falling off the shoulders
            if j: yy -= .07 * abs(math.sin(a)) ** 3   # (pass 332) sloped off the shoulders, no square corners
            line.append(bm.verts.new(G(math.sin(a) * rx * w, yy, cz + math.cos(a) * rz * w)))
        rings.append(line)
    bridge(bm, rings, False)
hard('chest__oilskin.1', capelet, thick=.014, outward=(0, 1.4, -.03))
def toll_chain(bm):   # across his chest from the left shoulder to the right hip, padlocks of held boats hung on it
    a, b = Vector((.3, 1.6, .1)), Vector((-.3, 1.1, .2)); n = 10
    for i in range(n):
        t = (i + .5) / n; p = a.lerp(b, t); z = coat_at(math.atan2(p.x, .25), p.y, .03).z
        link(bm, (p.x, p.y, z), b - a, (0, 0, 1) if i % 2 else (1, .4, 0), L=.09, W=.05, wire=.013)
    r = random.Random(9)
    for t in (.28, .52, .78):
        p = a.lerp(b, t); z = coat_at(math.atan2(p.x, .25), p.y - .07, .05).z
        box(bm, (p.x, p.y - .085, z), (.045, .04, .018), tw=r.uniform(-.3, .3))
        loop(bm, [(p.x + .02 * math.cos(k / 8 * math.pi), p.y - .045 + .028 * math.sin(k / 8 * math.pi), z) for k in range(9)], .006, 4)
hard('chest__iron', toll_chain)

# ---- spin: the belt, the coat's waist, the ring of lock keys, the ledger on its chain -----------------------------------------
soft('spin__coat', lambda bm: loft(bm, [(1.12, 0, .0, .26, .215), (1.0, 0, .0, .27, .225), (.9, 0, -.01, .31, .25)], 14, cap=True), 420, voxel=.012)   # (pass 332) a waist
hard('spin__leather', lambda bm: loft(bm, [(1.1, 0, .0, .272, .228), (1.03, 0, .0, .28, .234)], 14, cap=False), thick=.016)
hard('spin__brass', lambda bm: box(bm, (0, 1.065, .243), (.055, .045, .012)))
def keys(bm):   # a great iron ring of lock keys on the left hip
    cx, cy, cz = .3, 1.0, .04
    loop(bm, [(cx + .01 * math.cos(k / 12 * math.tau), cy + .07 * math.cos(k / 12 * math.tau), cz + .07 * math.sin(k / 12 * math.tau)) for k in range(12)], .01, 4)
    r = random.Random(4)
    for k, dz in enumerate((-.06, -.028, .006, .04, .07)):
        ln = r.uniform(.16, .27); z0 = cz + dz
        tube(bm, [(cx + .012, cy - .065, z0), (cx + .02, cy - .065 - ln, z0 + dz * .5)], [.01, .009], 4)
        box(bm, (cx + .02, cy - .06 - ln, z0 + dz * .5 + .02), (.006, .02, .018))
    for i in range(4):   # the ledger's chain, on the right hip
        link(bm, (-.3, 1.0 - i * .045, .1), (0, -1, 0), (1, 0, 0) if i % 2 else (0, 0, 1), L=.05, W=.03, wire=.008)
    for cx, cz, n in ((.2, .2, 3), (-.12, .25, 4), (-.32, -.12, 3)):   # (pass 317) the chains of boats he has held, hung off his belt
        for i in range(n):
            link(bm, (cx, 1.0 - i * .062, cz), (0, -1, 0), (1, 0, 0) if i % 2 else (0, 0, 1), L=.074, W=.042, wire=.011)
        box(bm, (cx, 1.0 - n * .062 - .05, cz), (.05, .045, .02))
hard('spin__iron', keys)
hard('spin__leather.1', lambda bm: box(bm, (-.33, .76, .1), (.035, .1, .075), tw=.25))   # the toll ledger, fat with debts
hard('spin__whisker', lambda bm: box(bm, (-.33, .76, .1), (.03, .092, .07), tw=.25))      # its pages

# ---- the coat's skirts: split at the front, long behind; the black oilskin cape down his back -------------------------------
for s in (1, -1):
    hard(f'loinF__coat.{1 if s > 0 else 2}', lambda bm, s=s: sheet(bm, 6, 7, lambda u, v: (
        s * (.035 + .07 * v + (.25 + .16 * v) * u), .99 - .68 * v, .23 + .05 * v - .5 * ((.035 + .3 * u) ** 2) * (1 + .2 * v) + (.012 + .045 * v) * math.sin(u * math.pi * 4 + s)), ragged=.06, seed=3 + s), thick=.012,   # (pass 332) an A-line, split wide over the legs, folded
        outward=lambda c: (c.x, c.y, c.z - .3))   # (pass 435) each face turned off a point just behind it: the deeper folds lean
hard('loinB__coat', lambda bm: sheet(bm, 12, 7, lambda u, v: (
    (u - .5) * (.54 + .36 * v), .99 - .74 * v, -(.22 + .07 * v - .5 * ((u - .5) * .6) ** 2 + (.012 + .05 * v) * math.sin(u * math.pi * 7))), ragged=.07, seed=6), thick=.012, outward=lambda c: (c.x, c.y, c.z + .3))   # (pass 332) flared, folded
TOP, HEM = 1.5, .2
def cape_at(u, v):   # u across (0 the figure's right), v = 0 the shoulders .. 1 the hem
    y = TOP + (HEM - TOP) * v; w = .5 + .52 * v ** .9   # (pass 332) narrow between the shoulders, flaring to the hem: no wings beside the coat
    x = (u - .5) * w
    bow = (.16 - .04 * v) * (1 - math.cos((u - .5) * math.pi))
    z = -.33 - .08 * v ** 1.2 - .03 * math.sin(v * math.pi) + bow + .02 * math.sin(u * 19)
    return (x, y, z)
SEGS = [('capeA', 1.58), ('capeB', 1.14), ('capeC', .70)]
def v_of(y): return max(0, (TOP - y) / (TOP - HEM))
# (pass 435, Gust Strait) the cape is a windmill's sail torn off its stock: weathered canvas on a wooden lattice, the whip
# rising behind his cowl like a mast, the lattice's bars showing through where the canvas is torn at the hem.
for i, (bone, y0) in enumerate(SEGS[:2]):
    v0, v1 = (0 if i == 0 else v_of(y0)), v_of(SEGS[i + 1][1])
    hard(f'{bone}__sail', lambda bm, v0=v0, v1=v1: sheet(bm, 12, 3, lambda u, v: cape_at(u, v0 + (v1 - v0) * v)), thick=.01, outward=(0, 1.0, .2))
def hem(bm):
    r = random.Random(11); n = 8; v0 = v_of(.70)
    for k in range(n):
        u0, u1 = k / n + .004, (k + 1) / n - .004; ln = r.uniform(.45, .95)
        sheet(bm, 2, 3, lambda u, v, u0=u0, u1=u1, ln=ln: cape_at(u0 + (u1 - u0) * u, v0 + (1 - v0) * ln * v), ragged=.08, seed=k + 40)
hard('capeC__sail', hem, thick=.01, outward=(0, .5, .2))
def lat(u, v, d=.03):   # a point of the lattice, just behind the canvas
    x, y, z = cape_at(u, v); return (x, y, z - d)
def lattice(v0, v1, top=False):
    def build(bm):
        n = 3
        tube(bm, [lat(.5, v0 + (v1 - v0) * k / n, .045) for k in range(n + 1)], [.04] * (n + 1), 4)   # the whip, the sail's spine
        for u in (.05, .95):   # the hemlaths, its rails
            tube(bm, [lat(u, v0 + (v1 - v0) * k / n) for k in range(n + 1)], [.022] * (n + 1), 4)
        for k in range(1, 4):   # the bars across
            v = v0 + (v1 - v0) * (k - .5) / 3
            tube(bm, [lat(u / 4, v, .038) for u in range(5)], [.02] * 5, 4)
        if top:   # the stock's stub, rising behind the cowl, iron-bound, a sheared bolt at its head
            x, y, z = lat(.5, 0, .045)
            tube(bm, [(x, y, z), (x, y + .3, z - .02), (x, y + .62, z - .05)], [.045, .042, .036], 5)
            tube(bm, [(x - .12, y + .5, z - .04), (x + .12, y + .5, z - .04)], [.022, .022], 4)
    return build
for i, (bone, y0) in enumerate(SEGS):
    v0 = 0 if i == 0 else v_of(y0); v1 = v_of(SEGS[i + 1][1]) if i < 2 else .97
    hard(f'{bone}__wood', lattice(v0, v1, top=i == 0))
# (pass 435) an ochre toll-keeper's muffler wound at his throat; one end hangs on his chest, the other streams out in the strait's wind
def muffler(bm):
    loft(bm, [(1.67, 0, -.05, .25, .24), (1.62, 0, -.045, .32, .29), (1.56, 0, -.04, .34, .3)], 16, cap=False)   # wound over the cowl's skirt
    sheet(bm, 2, 4, lambda u, v: (.1 + (u - .5) * .13 + .03 * v, 1.58 - .36 * v, .31 + .03 * v + .015 * math.sin(v * 5)), ragged=.05, seed=21)
hard('chest__ochre', muffler, thick=.016, outward=(0, 1.55, 0))
def streamer(bm):   # the windward end, flying off his left shoulder and back, rippled, frayed
    def at(u, v):
        x = .12 + .85 * u; y = 1.6 + .12 * u + .05 * math.sin(u * 7) + (v - .5) * (.13 - .05 * u)
        z = -.16 - .55 * u + .04 * math.sin(u * 9)
        return (x, y, z)
    sheet(bm, 10, 1, at)
hard('capeA__ochre', streamer, thick=.014, outward=lambda c: (c.x - 1, c.y, c.z - 1.5))

# ---- arms: thick coat sleeves with braided cuffs; on the bar arm a dented iron cleat-plate; gloved fists -----------------------
for s, n in ((1, 'L'), (-1, 'R')):
    x = s * SX
    soft(f'arm{n}__coat', lambda bm, x=x: tube(bm, [(x, 1.62, -.01), (x * 1.02, 1.45, 0), (x, EL + .02, 0)], [.12, .11, .098], 10), 340, voxel=.011)
    soft(f'elbow{n}__coat', lambda bm, x=x: tube(bm, [(x, EL + .04, 0), (x, EL - .12, .0), (x, WR + .1, .0)], [.1, .094, .098], 10), 320, voxel=.011)
    def cuff(bm, x=x):   # a turned-back cuff, two rings of gold braid
        loft(bm, [(WR + .17, x, 0, .108, .108), (WR + .07, x, 0, .112, .112)], 12, cap=False)
    hard(f'elbow{n}__oilskin', cuff, thick=.012, outward=(x, WR + .12, 0))
    def braid(bm, x=x):
        for y in (WR + .135,):
            loft(bm, [(y + .007, x, 0, .116, .116), (y - .007, x, 0, .116, .116)], 12, cap=False)
    hard(f'elbow{n}__brass', braid, thick=.005, outward=(x, WR + .13, 0))
    def fist(bm, x=x, s=s):   # a big gloved fist closed round a grip along z through the wrist
        blob(bm, (x + s * .035, WR - .026, 0), .078, (.66, 1.0, 1.15), 2)
        for zf in (-.05, -.017, .017, .05):
            tube(bm, [(x + s * .05, WR - .035, zf), (x + s * .036, WR - .1, zf * 1.1), (x - s * .035, WR - .106, zf * 1.1), (x - s * .06, WR - .048, zf)],
                 [.024, .023, .021, .019], 6)
        tube(bm, [(x + s * .026, WR - .006, .074), (x - s * .019, WR, .09), (x - s * .058, WR - .013, .08)], [.022, .02, .018], 6)
    soft(f'elbow{n}__leather', fist, 260, voxel=.0062)
def cleat(bm):   # the bar arm's iron: a dented shoulder plate like a mooring cleat, riveted, a spike of a horn off it
    x = -SX; cx = x + .03
    def slope(p, a, e):
        d = (p.x - cx) * -1
        return (p.x, p.y - .12 * max(0, d) * (1 - .5 * math.sin(e)) + .05 * max(0, -d), p.z)
    shell(bm, (cx, 1.6, -.01), .19, .15, .2, 0, math.pi / 2, 0, math.tau, nu=12, nv=4, warp=slope)
    for k in range(3):
        y = 1.55 - k * .07; r = .14 - .004 * k
        loft(bm, [(y, x - (.03 + .01 * k), -.01, r, r * 1.08), (y - .085, x - (.04 + .012 * k), -.01, r + .016, (r + .016) * 1.08)],
             8, cap=False, a0=-math.pi / 2 - 2.1, a1=-math.pi / 2 + 2.1)
hard('armR__plate', cleat, thick=.016)
def cleat_iron(bm):
    x = -SX
    for k in range(6):
        a = -math.pi / 2 + (k - 2.5) * .5; r = .19
        p = Vector((x + .03 + math.sin(a) * r, 1.6, -.01 + math.cos(a) * r * 1.05)); nn = Vector((math.sin(a), .5, math.cos(a))).normalized()
        tube(bm, [tuple(p - nn * .004), tuple(p + nn * .014)], [.014, .007], 5)
    tube(bm, [(x - .02, 1.7, -.02), (x - .1, 1.8, -.05), (x - .14, 1.9, -.09)], [.035, .02, .003], 6)   # the cleat's horn
hard('armR__iron', cleat_iron)

# ---- the lantern, hung by its ring from the left fist: a big iron cage, horn panes, the stolen star inside ---------------------
LX, LT = SX + .005, WR - .16
LW, LH = .135, .33
def lantern(bm):
    cz = 0.0; y0 = LT - .08; y1 = y0 - LH
    loop(bm, [(LX + .05 * math.sin(k / 10 * math.tau), WR - .06 + .06 * math.cos(k / 10 * math.tau), cz) for k in range(10)], .011, 5)
    tube(bm, [(LX, WR - .12, cz), (LX, LT + .005, cz)], [.011, .011], 5)
    loft(bm, [(LT, LX, cz, .025, .025), (LT - .025, LX, cz, .04, .04), (LT - .03, LX, cz, .06, .06), (y0 + .004, LX, cz, LW * 1.4, LW * 1.4),
              (y0 - .008, LX, cz, LW * 1.4, LW * 1.4)], 4, cap=True, a0=math.pi / 4, a1=math.pi / 4 + math.tau)
    for y in (y0 - .012, y1 + .014):
        loft(bm, [(y + .014, LX, cz, LW * 1.3, LW * 1.3), (y - .014, LX, cz, LW * 1.3, LW * 1.3)], 4, cap=True, a0=math.pi / 4, a1=math.pi / 4 + math.tau)
    for dx, dz in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        box(bm, (LX + dx * LW, (y0 + y1) / 2, cz + dz * LW), (.012, LH / 2, .012))
        tube(bm, [(LX + dx * LW, y0 + .02, cz + dz * LW), (LX + dx * LW * 1.3, y0 + .07, cz + dz * LW * 1.3)], [.012, .002], 4)   # spikes off the roof
    loft(bm, [(y1 - .002, LX, cz, LW * 1.15, LW * 1.15), (y1 - .04, LX, cz, LW * .85, LW * .85), (y1 - .05, LX, cz, LW * .85, LW * .85)], 4, cap=True,
         a0=math.pi / 4, a1=math.pi / 4 + math.tau)
    for k in range(4):   # two bars of the cage on each face
        a = k * math.pi / 2; nx, nz = math.sin(a), math.cos(a)
        for yy in ((y0 + y1) / 2 + .06, (y0 + y1) / 2 - .06):
            box(bm, (LX + nx * (LW + .006), yy, cz + nz * (LW + .006)), (.008 + abs(nz) * LW, .008, .008 + abs(nx) * LW))
        box(bm, (LX + nx * (LW + .008), (y0 + y1) / 2, cz + nz * (LW + .008)), (.01 + abs(nx) * .004, LH / 2 - .01, .01 + abs(nz) * .004))   # (pass 435) a mullion down each pane: no bare white slab
hard('lantern__iron', lantern)
def panes(bm):   # four horn panes, lit by the star inside
    cz = 0.0; y0 = LT - .09; y1 = y0 - LH + .02
    loft(bm, [(y0, LX, cz, LW * 1.3, LW * 1.3), (y1, LX, cz, LW * 1.3, LW * 1.3)], 4, cap=True, a0=math.pi / 4, a1=math.pi / 4 + math.tau)
hard('lantern__glass', panes)
def fire(bm):   # the lantern opened: tongues of fire out through the burst panes and the roof
    r = random.Random(7); cz = 0.0; yc = LT - .08 - LH / 2
    for k in range(4):
        a = k * math.pi / 2 + r.uniform(-.2, .2); nx, nz = math.sin(a), math.cos(a)
        base = Vector((LX + nx * LW * .9, yc - .05, cz + nz * LW * .9))
        mid = base + Vector((nx * .09, .12, nz * .09)); tip = mid + Vector((nx * .04, .18 + r.uniform(0, .08), nz * .04))
        tube(bm, [tuple(base), tuple(mid), tuple(tip)], [.07, .05, .004], 6)
    tube(bm, [(LX, LT - .02, cz), (LX + .012, LT + .15, cz), (LX - .012, LT + .34, cz)], [.06, .042, .004], 6)
hard('lantern__burn', fire)

# ---- the mooring bar, on the weapon bone: a square iron beam, banded; a bollard knob and a cargo hook at its head -----------
BX, BY = -SX, WR - .045
BZ0, BZ1 = -.32, 1.45
def bar(bm):
    beam(bm, [(BX, BY, BZ0), (BX, BY, BZ0 + .1), (BX, BY, .9), (BX, BY, BZ1 - .08)], .042, .048)
hard('weapon__bar', bar)
def bar_iron(bm):   # bands and studs along it, a butt cap
    for z in (.35, .62, .9, 1.15):
        beam(bm, [(BX, BY, z - .028), (BX, BY, z + .028)], .052, .058)
    for z in (.5, .76, 1.03):
        for dy in (1, -1):
            box(bm, (BX, BY + dy * .052, z), (.014, .007, .014))
    beam(bm, [(BX, BY, BZ0 - .025), (BX, BY, BZ0 + .045)], .055, .062)
hard('weapon__iron', bar_iron)
def bar_head(bm):   # (pass 317) the anchor's crown: a ring, and two great arms curving back to barbed flukes (the edgeTell's barHead)
    rows = [(BZ1 - .1, .06), (BZ1 - .04, .085), (BZ1 + .02, .09), (BZ1 + .06, .06)]
    rings = []
    for z, r in rows:
        rings.append([bm.verts.new(G(BX + math.cos(k / 10 * math.tau) * r, BY + math.sin(k / 10 * math.tau) * r, z)) for k in range(10)])
    bridge(bm, rings, True, True)
    loop(bm, [(BX, BY + .09 * math.cos(k / 10 * math.tau), BZ1 + .15 + .08 * math.sin(k / 10 * math.tau)) for k in range(10)], .018, 5)   # the ring
    for s in (1, -1):   # the arms in the bar's vertical plane, curving back down the shank
        arm = [(BX, BY, BZ1), (BX, BY + s * .17, BZ1 - .02), (BX, BY + s * .32, BZ1 - .13), (BX, BY + s * .4, BZ1 - .29), (BX, BY + s * .41, BZ1 - .41)]
        tube(bm, arm, [.06, .055, .05, .044, .036], 7)
        tip = Vector(arm[-1]); base = Vector(arm[-3])   # the fluke: a flat barbed blade at the arm's end
        for d in (1, -1):
            v = [bm.verts.new(G(*(base + Vector((d * .018, 0, 0))))), bm.verts.new(G(*(tip + Vector((d * .02, s * .14, .03))))),
                 bm.verts.new(G(*(tip + Vector((d * .012, s * .03, -.18))))), bm.verts.new(G(*(tip + Vector((d * .02, -s * .08, .05)))))]
            bm.faces.new(v if d > 0 else list(reversed(v)))
        tube(bm, [tuple(tip + Vector((0, s * .02, -.1))), tuple(tip + Vector((0, s * .015, -.2)))], [.025, .002], 5)   # the bill
hard('weapon__iron.1', bar_head)
def bar_paint(bm):   # (pass 435) the toll boom's ochre bands, painted between the iron, worn: the bar is the strait's gate
    for z0, z1 in ((.4, .56), (.67, .84), (.95, 1.1)):
        beam(bm, [(BX, BY, z0), (BX, BY, z1)], .046, .052)
hard('weapon__ochre', bar_paint)
def bar_grip(bm):
    for z0, z1 in ((-.29, -.09), (.09, .22)):
        beam(bm, [(BX, BY, z0), (BX, BY, z1)], .048, .054)
hard('weapon__leather', bar_grip)

# ---- legs (pass 332): shaped, not tubes: a thigh full at the top and narrowing to the knee, sea boots with a calf and an ankle --
THIGH = [(.97, 1.0, -.01, .15, .15), (.85, 1.07, .0, .162, .158), (.72, 1.04, .015, .14, .145), (.6, 1.0, .015, .108, .114),
         (.5, .97, .01, .082, .088)]
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .15
    hard(f'leg{n}__cloth', lambda bm, hx=hx: loft(bm, [(y, hx * k, z, rx, rz) for y, k, z, rx, rz in THIGH], 14, cap=True))
    def boot(bm, hx=hx):
        loft(bm, [(.5, hx * .97, .005, .088, .094), (.43, hx * .98, .0, .092, .102), (.34, hx, -.03, .112, .134), (.25, hx, -.016, .088, .102),
                  (.17, hx, .0, .064, .07), (.12, hx, .005, .064, .074)], 14, cap=True)   # the shaft round the calf, in to the ankle
        blob(bm, (hx, .075, .03), .08, (1.0, .85, 1.45), 2)
        blob(bm, (hx, .055, .15), .065, (1.1, .75, 1.2), 2)
        blob(bm, (hx, .06, -.06), .06, (1.0, .9, .8), 2)
        loft(bm, [(.03, hx, .04, .1, .19), (.0, hx, .04, .1, .19)], 12, cap=True)   # the sole
    soft(f'knee{n}__leather', boot, 380, voxel=.008)
    hard(f'knee{n}__oilskin', lambda bm, hx=hx: loft(bm, [(.55, hx * .97, .0, .108, .114), (.48, hx * .97, .0, .1, .106)], 12, cap=False), thick=.014,
         outward=(hx, .5, 0))   # the boot top folded down

result = tally()
