# The Straw Dummy of the Gull Rock yard (pass 315; js/levels/gull-rock.js, the tutorial's three dummies): a rough-hewn
# post driven into the sand and wedged with stakes and stones, a fat body of bound straw on it with three rope bands and
# straw bristling out at the neck, the waist and the left stub of its crossbar, a burlap sack for a head tied at the neck
# with a charcoal face drawn on, and on the right shoulder a wooden practice arm on a peg, its end padded and wrapped in
# red cloth (what swings at you in the block, parry and dodge steps; the red end is the blow to read).
# One rigid piece per game bone at scale 1 (MODEL_DEFS.strawDummy, js/data/models-enemies.js), named
# straw:<bone>__<slot>[.n]. Bones at rest: spin (0, .95, 0) holds the post's foot; chest (0, 1.0, 0) the body and the
# crossbar; neck (0, 1.62, 0), head (0, 1.69, 0); armR at (-.36, 1.55, 0) the practice arm (the `overhead` swing turns
# it over the top and down); `stand`, a bone of the model's own on the root, holds the wedges and stones, which stay put
# while the post rocks on its foot with the blow (the swing's `tip`).
# Game axes (x = the figure's left, y up, z forward), written to Blender through G().
#   blender -b --factory-startup -P tools/blender/run_asset.py -- straw_dummy --export
import math, random, importlib
import snow_lib, figure_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob, box
from figure_lib import *
import bpy, bmesh
from mathutils import Vector, Matrix

begin({'straw': (0.95, 0.8, 0.42), 'chaff': (0.8, 0.58, 0.24), 'rope': (0.42, 0.25, 0.12), 'wood': (0.5, 0.32, 0.17),
       'sack': (0.8, 0.7, 0.54), 'dark': (0.04, 0.03, 0.025), 'pad': (0.72, 0.16, 0.1), 'stone': (0.46, 0.45, 0.43)},
      prefix='straw:')
SX = .36   # MODEL_DEFS.strawDummy.proportions.shoulderX: the arm's peg
SH = 1.55  # the shoulders' height (armL / armR bones)
rnd = random.Random(7)

def post(bm, y0, y1, r0, r1, sides=7, wob=.006, seed=1):
    """A rough-hewn round post along y, a little out of true."""
    rr = random.Random(seed); rows = []
    for k in range(4):
        t = k / 3; y = y0 + (y1 - y0) * t; r = r0 + (r1 - r0) * t
        rows.append((y, rr.uniform(-wob, wob), rr.uniform(-wob, wob), r * rr.uniform(.95, 1.05), r * rr.uniform(.95, 1.05)))
    loft(bm, rows, sides, cap=True)

def tufts(bm, base, out, n, length, spread, seed, width=.022):
    """Straw sticking out: thin flat blades from points round `base(a)` along `out(a)`, fanned and bent."""
    rr = random.Random(seed)
    for i in range(n):
        a = math.tau * (i + rr.uniform(-.35, .35)) / n
        p = Vector(base(a)); d = Vector(out(a)).normalized()
        d = (d + Vector((rr.uniform(-spread, spread), rr.uniform(-spread, spread), rr.uniform(-spread, spread)))).normalized()
        L = length * rr.uniform(.6, 1.2)
        side = d.cross(Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((1, 0, 0))).normalized() * width * rr.uniform(.7, 1.3)
        tip = p + d * L + Vector((0, -L * .25 * rr.uniform(0, 1), 0))   # sagging
        mid = p + d * L * .5
        v = [bm.verts.new(G(*q)) for q in (p - side, p + side, mid + side * .6, tip, mid - side * .6)]
        bm.faces.new(v)

# ---- stand: three stakes hammered in round the post's foot, and stones heaped against it (on the root: it never moves) --
def stakes(bm):
    for k in range(3):
        a = .5 + math.tau * k / 3
        d = Vector((math.sin(a), 0, math.cos(a)))
        foot = d * .2; top = d * .1 + Vector((0, .16, 0))   # short and steep, low in the stones: not legs
        tube(bm, [tuple(foot + Vector((0, -.04, 0))), tuple(top)], [.032, .026], 5)
hard('stand__wood', stakes, smooth=False)
def stones(bm):
    for k in range(9):   # a cairn heaped round the foot, wider than the post's stance
        a = 1.4 + math.tau * k / 9 + rnd.uniform(-.15, .15); r = rnd.uniform(.15, .24)
        s = rnd.uniform(.07, .1)
        blob(bm, (math.sin(a) * r, s * .35, math.cos(a) * r), s, (1.2, .7, 1), 1)
hard('stand__stone', stones, smooth=False)

# ---- spin: the post's foot, from the sand to the body ------------------------------------------------------------------
hard('spin__wood', lambda bm: post(bm, -.05, 1.02, .078, .068, seed=2), smooth=False)

# ---- chest: the straw body, bound with rope; the post's upper half; the crossbar, a straw stub on its left ---------------
BANDS = (1.0, 1.26, 1.5)
def body_r(y):
    """The body's half-width and half-depth at height y: a fat sheaf, pinched by the bands."""
    t = (y - .9) / (1.64 - .9)
    base = math.sin(math.pi * min(1, max(0, t * .92 + .06))) ** .55
    pinch = sum(.13 * math.exp(-((y - b) / .03) ** 2) for b in BANDS)
    k = base * (1 - pinch)
    return .25 * k, .2 * k
def sheaf(bm):
    rows = []
    for i in range(15):
        y = .9 + (1.64 - .9) * i / 14
        rx, rz = body_r(y)
        rows.append((y, 0, .0, max(rx, .05), max(rz, .045)))
    loft(bm, rows, 16, cap=True)
soft('chest__straw', sheaf, 940, voxel=.012, noise=.006,
     after=lambda g: -.011 * (.5 + .5 * math.sin(math.atan2(g.x, g.z) * 23 + g.y * 3)) - .006 if .93 < g.y < 1.61 else 0)   # the stalks' grooves, all inward: the bands stay proud
# straw bristling out of the binding at the neck and from under the bottom band (two pieces: each fans round its own ring)
hard('chest__chaff', lambda bm: tufts(bm, lambda a: (math.sin(a) * .07, 1.62, math.cos(a) * .06), lambda a: (math.sin(a), 1.1, math.cos(a)), 16, .13, .3, 3),
     smooth=False, outward=lambda c: Vector((0, c.y, 0)))
hard('chest__chaff.2', lambda bm: tufts(bm, lambda a: (math.sin(a) * .17, .93, math.cos(a) * .135), lambda a: (math.sin(a), -1.5, math.cos(a)), 22, .17, .25, 4),
     smooth=False, outward=lambda c: Vector((0, c.y, 0)))
def bands(bm):
    for yc in BANDS:
        rx, rz = body_r(yc)
        loft(bm, [(yc + .022, 0, 0, rx + .012, rz + .012), (yc, 0, 0, rx + .02, rz + .02), (yc - .022, 0, 0, rx + .012, rz + .012)], 14, cap=False)
    # a knot and its loose ends on the front of the middle band
    blob(bm, (.06, 1.26, body_r(1.26)[1] + .03), .028, (1.2, 1, .8), 1)
    tube(bm, [(.06, 1.25, body_r(1.26)[1] + .035), (.08, 1.16, body_r(1.18)[1] + .05), (.07, 1.08, body_r(1.1)[1] + .06)], [.012, .01, .008], 4)
hard('chest__rope', bands)
def upper_post(bm):
    post(bm, 1.0, 1.86, .052, .045, seed=5)
    # the crossbar through the shoulders, its right end the practice arm's peg
    tube(bm, [(SX + .12, SH - .03, -.01), (-SX + .02, SH - .03, -.01)], [.034, .036], 6)
hard('chest__wood', upper_post, smooth=False)
def stub(bm):   # the crossbar's left end wrapped in a sheaf of straw: the dummy's other arm
    tube(bm, [(SX - .14, SH - .03, -.01), (SX + .02, SH - .05, 0), (SX + .2, SH - .1, .01)], [.075, .085, .07], 9)
soft('chest__straw.1', stub, 260, voxel=.013, noise=.008)
def stub_ends(bm):
    tufts(bm, lambda a: (SX + .2, SH - .1 + math.cos(a) * .05, .01 + math.sin(a) * .05), lambda a: (1.4, math.cos(a) * .9 - .4, math.sin(a) * .9), 10, .12, .3, 9)
hard('chest__chaff.1', stub_ends, smooth=False, outward=(SX + .1, SH - .1, .01))
def stub_band(bm):
    for x, y in ((SX + .1, SH - .07), (SX - .06, SH - .035)):
        ax = Vector((1, -.2, 0)).normalized()
        tube(bm, [tuple(Vector((x, y, -.005)) - ax * .02), tuple(Vector((x, y, -.005)) + ax * .02)], [.088, .088], 10)
hard('chest__rope.1', stub_band)

# ---- neck: the twine tying the sack shut round the post ------------------------------------------------------------------
hard('neck__rope', lambda bm: loft(bm, [(1.69, 0, 0, .055, .052), (1.67, 0, 0, .063, .06), (1.65, 0, 0, .055, .052)], 10, cap=False))

# ---- head: a burlap sack pulled over the post's top, gathered at the neck, a charcoal face --------------------------------
HC = Vector((0, 1.83, .012))
def sack(bm):
    rows = [(1.645, 0, 0, .075, .07), (1.68, 0, 0, .06, .056), (1.71, 0, .005, .11, .1), (1.76, 0, .01, .155, .145),
            (1.83, 0, .012, .17, .158), (1.9, 0, .01, .155, .145), (1.95, 0, .005, .11, .105), (1.975, 0, 0, .05, .05)]
    loft(bm, rows, 14, cap=True)
    for s, h in ((1, .035), (-1, .028)):   # the sack's corners, flopped over at the top
        blob(bm, (s * .13, 1.925, -.02), h, (1.3, .8, .9), 1)
soft('head__sack', sack, 520, voxel=.012, noise=.01)
def face(bm):
    zf = lambda x, y: HC.z + .158 * math.sqrt(max(0, 1 - (x / .17) ** 2 - ((y - HC.y) / .15) ** 2)) + .004
    def stroke(p0, p1, w=.011):
        a = Vector(p0); b = Vector(p1); d = (b - a); n = Vector((-d.y, d.x)).normalized() * w
        q = [a + n, b + n, b - n, a - n]
        bm.faces.new([bm.verts.new(G(v.x, v.y, zf(v.x, v.y))) for v in q])
    for ex in (.058, -.058):   # stitched-cross eyes
        stroke((ex - .028, 1.875), (ex + .028, 1.825)); stroke((ex - .028, 1.825), (ex + .028, 1.875))
    xs = [-.07, -.035, 0, .035, .07]   # a stitched mouth: a line with cross-stitches over it
    for x0, x1 in zip(xs, xs[1:]): stroke((x0, 1.762 + .006 * (x0 ** 2) * 100), (x1, 1.762 + .006 * (x1 ** 2) * 100), .007)
    for x in xs[1:-1]: stroke((x, 1.745), (x, 1.78), .006)
hard('head__dark', face, smooth=False, outward=tuple(HC))

# ---- armR: the practice arm on its peg, a square wooden beam, its end padded and wrapped in red cloth ---------------------
AX = -SX - .07   # the beam hangs just outside the body
END = .86        # the beam's end (the rig's wrist, its `weapon` bone, is at .95)
def arm(bm):
    tube(bm, [(-SX + .02, SH, 0), (AX - .035, SH, 0)], [.06, .06], 10)   # the hub on the peg
    hw, hd = .03, .04
    box(bm, AX - hw, AX + hw, END + .15, SH + .07, -hd, hd)
    blob(bm, (AX - .042, SH, 0), .022, (.6, 1, 1), 1)   # the peg's wedge through the hub
hard('armR__wood', arm, smooth=False)
def pad(bm):
    loft(bm, [(END + .26, AX, 0, .05, .058), (END + .2, AX, 0, .085, .092), (END + .06, AX, 0, .092, .1), (END - .03, AX, 0, .07, .075),
              (END - .06, AX, 0, .025, .025)], 10, cap=True)
soft('armR__pad', pad, 300, voxel=.012, noise=.008)
def pad_rope(bm):
    for yc in (END + .22, END + .02):
        rx = .07 if yc > END + .1 else .088
        loft(bm, [(yc + .014, AX, 0, rx + .012, rx + .018), (yc - .014, AX, 0, rx + .012, rx + .018)], 10, cap=False)
hard('armR__rope', pad_rope)

result = tally()
