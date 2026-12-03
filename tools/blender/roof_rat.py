# The Roof Rat, the Captain's sling-thrower on Corvel's ridges (STORY.md "The first level: Corvel, burning"; PLAN S4):
# he slings stones from the roofs and runs off along them when you close in (the def's `flee`). One rigid mesh per game
# bone (js/rig.js skeleton at scale 1, MODEL_DEFS.roofRat), named roofrat:<bone>__<slot>[.n]. The game scales him 0.86x
# and hunches him (posture).
# The look: a wiry thief in a violet hooded jacket whose hood has two round felt ears sewn on (the crew's joke), round
# goggles of dark glass pushed down over his eyes, a yellow scarf over his mouth and a long pointed nose poking out
# above it; a rope tail hanging from his belt to his heels; a bag of stones on his hip; the Captain's red rag tied
# round his left arm; short green breeches, shins and feet bound in rags (for the tiles). In his right hand a sling:
# two cords from the fist to a leather cradle with a stone in it.
# Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# arms at x +-.28, y 1.5; elbows y 1.22, wrists y .93; hips x +-.14, y .90, knees y .45, soles y 0.
# Look C, bright and bold: violet mass, yellow accent, red mark. Enemy budget about 3,000 triangles.
import math, random
import importlib, snow_lib, figure_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob
from figure_lib import *
import bpy, bmesh
from mathutils import Vector

begin({'jacket': (0.42, 0.3, 0.62), 'felt': (0.92, 0.62, 0.62), 'scarf': (0.95, 0.76, 0.12), 'skin': (0.8, 0.58, 0.45),
       'glass': (0.08, 0.1, 0.12), 'brass': (0.8, 0.6, 0.25), 'breeches': (0.25, 0.4, 0.22), 'rags': (0.82, 0.76, 0.62),
       'rope': (0.6, 0.48, 0.3), 'leather': (0.32, 0.2, 0.12), 'sash': (0.78, 0.18, 0.1), 'stone': (0.6, 0.6, 0.62)}, prefix='roofrat:')
SX, EL, WR = .28, 1.22, .93

# ---- spin: the breeches' seat, the jacket's tails, a belt, the stone bag, the rope tail -----------------------------------
soft('spin__breeches', lambda bm: loft(bm, [(1.04, 0, 0, .16, .12), (.94, 0, -.01, .18, .13), (.84, 0, -.01, .16, .12)], 12), 100)
def tails(bm):   # the jacket's skirt, split at the front
    sheet(bm, 8, 2, lambda u, v: (math.sin(.35 + (math.tau - .7) * u) * (.19 + .05 * v), 1.06 - .26 * v, -.005 + math.cos(.35 + (math.tau - .7) * u) * (.15 + .04 * v)), ragged=.04, seed=4)
hard('spin__jacket', tails, thick=.016, outward=lambda g: (0, g.y, 0))
hard('spin__leather', lambda bm: loft(bm, [(1.06, 0, 0, .185, .14), (1.02, 0, 0, .185, .14)], 12, cap=False), thick=.01)
def bag(bm):
    blob(bm, (-.2, .95, .03), .075, (.8, 1.0, .9), 2)
    tube(bm, [(-.2, 1.02, .03), (-.2, 1.05, .03)], [.035, .03], 6)
soft('spin__leather.1', bag, 90, voxel=.008)
def tail(bm):   # a rope tail from the back of the belt, curling at the heels
    pts = [(0, 1.0, -.15), (.03, .8, -.22), (-.02, .55, -.26), (.04, .3, -.25), (.12, .12, -.2), (.18, .1, -.08)]
    tube(bm, pts, [.022, .02, .018, .016, .013, .008], 6)
hard('spin__rope', tail)

# ---- chest: the violet jacket, its hood thrown up, a yellow scarf -------------------------------------------------------
def body(bm):
    loft(bm, [(1.02, 0, 0, .17, .125), (1.2, 0, .0, .175, .125), (1.38, 0, .0, .19, .13), (1.5, 0, -.01, .185, .125),
              (1.57, 0, -.02, .14, .105)], 12)
    for s in (-1, 1): blob(bm, (s * .2, 1.48, -.01), .068, (1.1, .8, 1), 1)
soft('chest__jacket', body, 200, after=lambda g: .004 * math.sin(g.y * 40))
def scarf(bm):   # wound round the neck, up over the mouth
    loft(bm, [(1.56, 0, .0, .11, .1), (1.64, 0, .02, .1, .1), (1.72, 0, .05, .095, .09), (1.77, 0, .06, .09, .085)], 10, cap=False)
    sheet(bm, 1, 3, lambda u, v: (-.06 + (u - .5) * .06, 1.58 - .24 * v, .1 + .02 * v), ragged=.03, seed=6)   # its end hanging down the front
hard('chest__scarf', scarf, thick=.02)

# ---- head: a long nose out of the scarf, goggles, the hood with its two round ears -------------------------------------
soft('neck__skin', lambda bm: loft(bm, [(1.72, 0, 0, .05, .05), (1.6, 0, -.01, .055, .055)], 8), 40)
def face(bm):
    blob(bm, (0, 1.82, 0), .1, (.95, 1.05, 1.05), 2)
    tube(bm, [(0, 1.8, .08), (0, 1.79, .15), (0, 1.775, .21)], [.03, .022, .008], 6)   # a long pointed nose
soft('head__skin', face, 160, voxel=.006)
def goggles(bm):
    for s in (-1, 1): loft(bm, [(1.865, s * .045, .095, .035, .02), (1.835, s * .045, .1, .04, .02), (1.805, s * .045, .095, .035, .02)], 8)
hard('head__brass', goggles)
def lenses(bm):
    for s in (-1, 1): blob(bm, (s * .045, 1.835, .113), .03, (1, 1, .35), 1)
hard('head__glass', lenses)
def hood(bm):
    shell(bm, (0, 1.82, -.01), .125, .135, .13, -.7, 1.5, .9, math.tau - .9, nu=10, nv=4)   # open at the face
hard('head__jacket', hood, thick=.012, outward=(0, 1.82, -.01))
def ears(bm):   # two big round felt ears sewn on the hood, cupped forward
    for s in (-1, 1):
        shell(bm, (s * .11, 1.99, -.03), .085, .085, .03, -1.3, 1.3, -1.3, 1.3, nu=6, nv=4)
hard('head__felt', ears, thick=.014, outward=(0, 1.99, -.15))

# ---- arms: jacket sleeves, bare wrists, a red rag on the left arm, and the sling in the right hand -------------------------
for s, n in ((1, 'L'), (-1, 'R')):
    x = s * SX
    soft(f'arm{n}__jacket', lambda bm, x=x, s=s: loft(bm, [(1.54, x - s * .04, -.01, .05, .055), (1.45, x, 0, .062, .062), (EL + .02, x, 0, .052, .052)], 10), 80)
    def fore(bm, x=x, s=s):
        loft(bm, [(EL + .02, x, 0, .05, .05), (WR + .08, x, .005, .04, .04), (WR + .01, x, .01, .036, .036)], 8)
        blob(bm, (x, WR - .02, .02), .045, (.9, 1.0, 1.1), 2)
    soft(f'elbow{n}__jacket', fore, 90, voxel=.007)
hard('armL__sash', lambda bm: loft(bm, [(1.36, SX, 0, .068, .068), (1.31, SX, 0, .068, .068)], 10, cap=False), thick=.01)
hard('armL__sash.1', lambda bm: sheet(bm, 1, 2, lambda u, v: (SX + .065, 1.34 - .14 * v, (u - .5) * .04 + .02 * v), ragged=.02, seed=1), thick=.006)
SLX, SLY = -SX, WR - .02
def cords(bm):   # two cords from the fist down to the cradle
    for dx in (-.012, .012): tube(bm, [(SLX + dx, SLY, .02), (SLX + dx * 2, SLY - .2, .04), (SLX + dx * 3, SLY - .38, .05)], [.006, .006, .006], 4)
hard('weapon__rope', cords)
hard('weapon__leather', lambda bm: shell(bm, (SLX, SLY - .42, .05), .05, .04, .035, -1.4, .2, 0, math.tau, nu=8, nv=3), thick=.008)
soft('weapon__stone', lambda bm: blob(bm, (SLX, SLY - .42, .05), .035, (1, .9, 1), 2), 40)

# ---- legs: short breeches, shins and feet bound in rags -------------------------------------------------------------------
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .14
    soft(f'leg{n}__breeches', lambda bm, hx=hx: loft(bm, [(.98, hx * .8, -.01, .095, .095), (.8, hx, 0, .095, .095), (.58, hx, .01, .08, .08), (.5, hx, .01, .078, .078)], 10), 90)
    def shin(bm, hx=hx):
        loft(bm, [(.5, hx, .01, .055, .055), (.25, hx, 0, .045, .045), (.1, hx, 0, .045, .05)], 8)
        loft(bm, [(.11, hx, .04, .05, .11), (.04, hx, .07, .05, .14), (.0, hx, .07, .05, .14)], 8)
    soft(f'knee{n}__rags', shin, 120, voxel=.008, after=lambda g: .006 * abs(math.sin(g.y * 45)))

result = tally()
