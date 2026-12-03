# The Torchboy, the Pillager Captain's smallest crew (STORY.md "The first level: Corvel, burning"; PLAN S4): a little comic
# arsonist. Parry one and his own torch sets his trousers alight; he runs off screaming, into his friends (`panic`).
# One rigid mesh per game bone (js/rig.js skeleton at scale 1, MODEL_DEFS.torchboy), named torchboy:<bone>__<slot>[.n].
# The game scales him 0.74x, so everything that sells him is big: a head too large for him under an upturned iron cooking
# pot (its handle sticking out over his left ear, a ladle-dent in the side), a wide grin, huge balloon trousers in bright
# teal (what catches fire) patched in mustard, the Captain's red sash knotted at his waist with long tails, a mustard
# jerkin over a cream shirt with rolled sleeves, skinny bare forearms, boots two sizes too big. In his right fist a torch:
# a stick, a pitch-wrapped head, and its flame (the `burn` slot, a glow).
# Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# arms at x +-.29, y 1.5; elbows y 1.22, wrists y .93; hips x +-.15, y .90, knees y .45, soles y 0. The torch is baked on
# the `weapon` bone, along +z through the right fist (its origin the right wrist).
# Look C (bright and bold, Aleix 2026-12-03): flat saturated fills in three values, a light mass (mustard), a dark
# (boots, pot) and a hue accent (teal), so he reads at the game's camera on bright plaster. Enemy budget 3,000 tris.
import math, random
import importlib, snow_lib, figure_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob
from figure_lib import *
import bpy, bmesh
from mathutils import Vector

begin({'skin': (0.86, 0.6, 0.45), 'pot': (0.16, 0.16, 0.18), 'jerkin': (0.88, 0.66, 0.16), 'shirt': (0.92, 0.88, 0.76),
       'trousers': (0.1, 0.55, 0.6), 'patch': (0.88, 0.66, 0.16), 'sash': (0.78, 0.18, 0.1), 'boot': (0.22, 0.14, 0.1),
       'wood': (0.45, 0.3, 0.18), 'pitch': (0.1, 0.08, 0.07), 'burn': (1.0, 0.55, 0.12), 'mouth': (0.15, 0.05, 0.04), 'white': (0.97, 0.95, 0.9)},
      prefix='torchboy:')
SX, EL, WR = .29, 1.22, .93

# ---- spin: the balloon trousers' seat, the jerkin's skirt, the sash and its tails --------------------------------------
def seat(bm):
    loft(bm, [(1.04, 0, 0, .16, .12), (.96, 0, -.005, .2, .15), (.88, 0, -.01, .23, .17), (.8, 0, -.01, .2, .15)], 12)
soft('spin__trousers', seat, 110)

def sash(bm):
    loft(bm, [(1.06, 0, 0, .19, .145), (.99, 0, 0, .205, .158)], 12, cap=False)
    blob(bm, (.16, 1.02, .1), .045, (1, 1.1, .8), 1)   # the knot, on his left hip
hard('spin__sash', sash, thick=.018)
def tails(bm):   # two long tails from the knot, swinging out behind his left hip
    for k, (dz, ln) in enumerate(((.0, .36), (-.05, .3))):
        sheet(bm, 1, 4, lambda u, v, dz=dz, ln=ln: (.19 + .03 * v + (u - .5) * .05, 1.0 - ln * v, .09 + dz - .06 * v + .04 * math.sin(v * 4)), ragged=.02, seed=k + 3)
hard('spin__sash.1', tails, thick=.01)

# ---- chest: the cream shirt, the mustard jerkin laced open over it ------------------------------------------------------
def shirt(bm):
    loft(bm, [(1.0, 0, 0, .17, .12), (1.18, 0, .006, .175, .125), (1.36, 0, .01, .19, .13), (1.48, 0, 0, .19, .125),
              (1.55, 0, -.01, .15, .105), (1.6, 0, -.012, .09, .08)], 12)
    for s in (-1, 1): blob(bm, (s * .21, 1.47, -.005), .07, (1.1, .8, 1), 1)
soft('chest__shirt', shirt, 220)
def jerkin(bm):   # open at the front: a gap of shirt shows down the middle
    rows = [(1.0, .182, .132), (1.2, .188, .137), (1.38, .203, .143), (1.5, .2, .135), (1.56, .16, .114)]
    rings = []
    for y, rx, rz in rows:
        rings.append(ring(bm, y, 0, 0, rx, rz, 14, .28, math.tau - .28, closed=False))
    bridge(bm, rings, closed=False)
hard('chest__jerkin', jerkin, thick=.022, outward=lambda g: (0, g.y, 0))
def laces(bm):   # three crossed laces over the gap
    for k in range(3):
        y = 1.12 + k * .12
        for s in (-1, 1):
            tube(bm, [(s * .05, y + .03, .138), (-s * .05, y - .03, .138)], [.006, .006], 4)
hard('chest__boot', laces)

# ---- neck and the big head: a wide grin, a snub nose, ears out, under the upturned pot ----------------------------------
soft('neck__skin', lambda bm: loft(bm, [(1.72, 0, .0, .055, .052), (1.6, 0, -.005, .06, .056)], 8), 40)
def face(bm):
    blob(bm, (0, 1.82, .0), .15, (1.0, .98, 1.0), 2)            # the head, too big for him
    blob(bm, (0, 1.74, .045), .1, (1.15, .7, .95), 2)             # round cheeks and jaw
    blob(bm, (0, 1.8, .15), .035, (1.0, .8, 1.0), 1)              # snub nose
    for s in (-1, 1): blob(bm, (s * .15, 1.8, -.005), .04, (.5, 1.0, .8), 1)   # ears that stick out
def grin(g):   # the mouth pressed in, a wide crescent; eye pits under the pot's rim
    d = 0.0
    for s in (-1, 1):
        r = (g - Vector((s * .052, 1.86, .125))).length; d -= .014 * max(0, 1 - r / .03)
    return d
soft('head__skin', face, 250, voxel=.007, after=grin)
def mouth(bm):   # the grin: a dark crescent from cheek to cheek, teeth left to the eye
    pts = [(math.sin(a) * .1, 1.712 + .04 * math.sin(a) ** 2, .1 + .042 * math.cos(a)) for a in [(-1 + 2 * k / 8) * 1.0 for k in range(9)]]
    tube(bm, pts, [.008, .012, .016, .018, .018, .018, .016, .012, .008], 6)
hard('head__mouth', mouth)
def eyes(bm):   # big round eyes, wide open: whites, and the pupils (the mouth's dark) looking ahead
    for s in (-1, 1): blob(bm, (s * .055, 1.8, .128), .034, (1, 1.15, .6), 2)
soft('head__white', eyes, 120, voxel=.005)
def pupils(bm):
    for s in (-1, 1): blob(bm, (s * .05, 1.795, .148), .014, (1, 1.2, .6), 1)
hard('head__mouth.1', pupils)
def pot(bm):   # an iron cooking pot upturned for a helmet: a deep round body, a rolled rim, tipped back off his brow
    c = (0, 1.9, -.02)
    loft(bm, [(1.84, 0, -.02, .19, .19), (1.92, 0, -.025, .195, .195), (2.02, 0, -.03, .18, .18), (2.07, 0, -.03, .13, .13), (2.085, 0, -.03, .02, .02)], 12)
    loft(bm, [(1.865, 0, -.02, .205, .205), (1.83, 0, -.02, .212, .212), (1.81, 0, -.02, .2, .2)], 12, cap=False)   # the rim, rolled
    tube(bm, [(.17, 1.97, -.03), (.29, 1.99, -.03), (.36, 2.03, -.03)], [.022, .02, .017], 6)   # the handle out over his left ear
    blob(bm, (.37, 2.035, -.03), .03, (1, 1, 1), 1)
    for a in (0.6, 2.1, 3.6, 5.1): blob(bm, (math.sin(a) * .185, 2.0, -.025 + math.cos(a) * .185), .018, (1, .6, 1), 1)   # rivets
def dent(g):
    r = (g - Vector((-.15, 1.98, .08))).length; return -.025 * max(0, 1 - r / .07)
soft('head__pot', pot, 220, voxel=.008, after=dent)

# ---- arms: puffed shirt sleeves rolled to the elbow, skinny bare forearms, big fists ------------------------------------
for s, n in ((1, 'L'), (-1, 'R')):
    x = s * SX
    def upper(bm, x=x, s=s):
        loft(bm, [(1.54, x - s * .04, -.005, .05, .055), (1.47, x, 0, .07, .07), (1.36, x + s * .005, 0, .07, .068), (EL + .04, x, 0, .058, .058)], 10)
        loft(bm, [(EL + .07, x, 0, .066, .066), (EL + .02, x, 0, .068, .068), (EL - .02, x, 0, .06, .06)], 10)   # the rolled cuff
    soft(f'arm{n}__shirt', upper, 110)
    def fore(bm, x=x):
        loft(bm, [(EL + .02, x, 0, .036, .036), (EL - .12, x, .004, .04, .04), (WR + .05, x, .008, .03, .032)], 8)
        blob(bm, (x, WR - .03, .02), .052, (.95, 1.0, 1.15), 2)   # a big fist
        blob(bm, (x - s * .04, WR - .01, .055), .022, (1, 1.4, 1), 1)
    soft(f'elbow{n}__skin', fore, 110, voxel=.007)

# ---- legs: balloon trousers gathered at the shin, patched; boots two sizes too big --------------------------------------
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .15
    def thigh(bm, hx=hx):
        loft(bm, [(.98, hx * .7, -.01, .12, .12), (.82, hx * 1.1, 0, .145, .14), (.62, hx * 1.15, .01, .14, .135), (.47, hx, .01, .09, .09)], 12)
    soft(f'leg{n}__trousers', thigh, 130, after=lambda g: .006 * math.sin(math.atan2(g.x, g.z) * 7 + g.y * 9))
    def patch(bm, hx=hx, s=s):   # a square mustard patch, stitched on the outside of the thigh (front of the right)
        a = s * 1.2 if s > 0 else -.35
        cx, cz = hx * 1.12 + math.sin(a) * .148, .005 + math.cos(a) * .143
        tx, tz = math.cos(a), -math.sin(a)
        sheet(bm, 2, 2, lambda u, v: (cx + tx * (u - .5) * .11, .78 - v * .11, cz + tz * (u - .5) * .11))
    hard(f'leg{n}__patch', patch, thick=.008, outward=(hx, .72, 0))
    def shin(bm, hx=hx):
        loft(bm, [(.5, hx, .01, .085, .085), (.4, hx, 0, .1, .1), (.32, hx, 0, .075, .075)], 10)
    soft(f'knee{n}__trousers', shin, 70)
    def boot(bm, hx=hx):
        loft(bm, [(.34, hx, 0, .08, .085), (.2, hx, -.005, .074, .08), (.09, hx, 0, .078, .09)], 10)
        loft(bm, [(.12, hx, .05, .075, .14), (.06, hx, .1, .08, .17), (.0, hx, .1, .08, .18)], 10)   # the long toe
        blob(bm, (hx, .06, .25), .07, (1.05, .85, 1.0), 1)   # its round toe-cap
        loft(bm, [(.37, hx, 0, .1, .1), (.31, hx, 0, .095, .098)], 10)   # the floppy top
    soft(f'knee{n}__boot', boot, 130, voxel=.01)

# ---- the torch (weapon bone): a stick, the pitch-wrapped head, its flame --------------------------------------------------
TX, TY = -SX, WR - .03
hard('weapon__wood', lambda bm: tube(bm, [(TX, TY, -.16), (TX, TY, .2), (TX, TY, .52)], [.022, .024, .028], 7))
def pitch(bm):
    r = random.Random(4)
    for k in range(4): blob(bm, (TX, TY, .5 + k * .04), .05 + r.uniform(-.004, .006), (1, 1, .8), 1)
soft('weapon__pitch', pitch, 120, voxel=.008)
def flame(bm):   # a fat teardrop of fire off the head, three licks round it
    blob(bm, (TX, TY, .68), .085, (1.0, 1.0, 1.5), 2)
    r = random.Random(7)
    for k in range(3):
        a = k / 3 * math.tau + .4
        tube(bm, [(TX + math.sin(a) * .05, TY + math.cos(a) * .05, .64), (TX + math.sin(a) * .06, TY + math.cos(a) * .06, .76),
                  (TX + math.sin(a + .5) * .03, TY + math.cos(a + .5) * .03, .88 + r.uniform(0, .05))], [.04, .028, .004], 6)
soft('weapon__burn', flame, 140, voxel=.012)

result = tally()
