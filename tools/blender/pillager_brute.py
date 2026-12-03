# The Pillager Brute, the Captain's wall of a man (STORY.md "The first level: Corvel, burning"; PLAN S4): he carries a
# house door, torn off its hinges, for a shield. In the ambush he smashes through his own Torchboys to get at you
# (an attack's `trample`). One rigid mesh per game bone (js/rig.js skeleton at scale 1, MODEL_DEFS.pillagerBrute), named
# brute:<bone>__<slot>[.n]. The game scales him 1.38x.
# The look: a barrel of a body on short legs, a small head sunk between shoulders like hams, a jaw like a anvil under a
# bristling ginger beard and a tiny iron skullcap; bare, sunburnt arms as thick as his thighs; a leather harness crossed
# over a bare chest, the Captain's red sash wound round his belly; brown breeches, iron-shod boots; leather bracers. The
# door: a Corvel house door painted bright blue (look C), planked, iron strap hinges, a ring knocker, a little barred
# window, its hinge side splintered where he tore it off; he holds it on his left forearm (baked on elbowL).
# Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# arms at x +-.42, y 1.5; elbows y 1.2, wrists y .9; hips x +-.15, y .90, knees y .45, soles y 0.
# Enemy budget about 3,000 triangles.
import math, random
import importlib, snow_lib, figure_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob, box
from figure_lib import *
import bpy, bmesh
from mathutils import Vector

begin({'skin': (0.85, 0.5, 0.36), 'beard': (0.85, 0.36, 0.1), 'iron': (0.25, 0.25, 0.27), 'leather': (0.3, 0.18, 0.1),
       'sash': (0.78, 0.18, 0.1), 'breeches': (0.42, 0.3, 0.2), 'boot': (0.16, 0.11, 0.08), 'door': (0.15, 0.4, 0.8),
       'wood': (0.62, 0.45, 0.28), 'void': (0.04, 0.03, 0.03), 'white': (0.97, 0.95, 0.9)}, prefix='brute:')
SX, EL, WR = .42, 1.2, .9

# ---- spin: the breeches' seat, the sash wound round the belly, a belt --------------------------------------------------
soft('spin__breeches', lambda bm: loft(bm, [(1.02, 0, 0, .25, .2), (.92, 0, -.01, .27, .2), (.82, 0, -.01, .25, .18)], 12), 110)
def sash(bm):
    loft(bm, [(1.14, 0, .01, .29, .25), (1.06, 0, .005, .3, .25), (.98, 0, 0, .28, .22)], 14, cap=False)
hard('spin__sash', sash, thick=.02)
def tail(bm):
    sheet(bm, 1, 3, lambda u, v: (-.2 + (u - .5) * .07, 1.02 - .3 * v, .2 + .03 * v), ragged=.03, seed=2)
hard('spin__sash.1', tail, thick=.01)

# ---- chest: a barrel of a chest and belly, bare, a harness crossed over it, shoulders like hams ----------------------------
TORSO = [(1.0, 0, .02, .27, .24), (1.14, 0, .04, .3, .26), (1.3, 0, .03, .31, .24), (1.45, 0, .01, .33, .21), (1.55, 0, -.01, .3, .18),
         (1.62, 0, -.02, .2, .14)]
def torso(bm):
    loft(bm, TORSO, 14)
    for s in (-1, 1):
        blob(bm, (s * .3, 1.52, -.01), .13, (1.1, .85, 1), 1)          # the shoulders
        blob(bm, (s * .12, 1.42, .17), .1, (1.15, .7, .55), 1)          # the pecs
        blob(bm, (s * .13, 1.62, -.04), .09, (1.3, .6, 1), 1)           # the traps, up to the ears
soft('chest__skin', torso, 300)
def harness(bm):   # two straps crossed over the chest and back, a ring where they cross
    for sign in (1, -1):
        for sx in (-1, 1):
            pts = []
            for i in range(5):
                t = i / 4; y = 1.58 - .42 * t; x = sx * (-.22 + .44 * t)
                rz = .2 + .07 * math.sin(t * math.pi) + .02
                z = .02 + sign * rz * math.sqrt(max(.05, 1 - (x / .34) ** 2))
                pts.append((x, y, z))
            sheet(bm, 1, 4, lambda u, v, p=pts: (p[round(v * 4)][0] + (u - .5) * .06, p[round(v * 4)][1] + (u - .5) * .04, p[round(v * 4)][2]))
hard('chest__leather', harness, thick=.012)
hard('chest__iron', lambda bm: tube(bm, [(0, 1.37, .27), (0, 1.37, .29)], [.04, .04], 10))

# ---- neck and head: sunk between the shoulders, an anvil jaw, a ginger beard, a tiny skullcap ----------------------------
soft('neck__skin', lambda bm: loft(bm, [(1.74, 0, 0, .09, .085), (1.6, 0, -.01, .11, .1)], 8), 50)
def face(bm):
    blob(bm, (0, 1.8, -.01), .1, (1.0, 1.0, 1.05), 2)
    blob(bm, (0, 1.72, .05), .085, (1.35, .8, 1.0), 2)                # the jaw, wider than the skull
    blob(bm, (0, 1.82, .1), .03, (1.2, .8, 1.0), 1)                   # a broken nose
    blob(bm, (0, 1.86, .08), .05, (2.0, .4, .6), 1)                   # one brow across both eyes
soft('head__skin', face, 180, voxel=.007)
def eyes(bm):   # small mean eyes under the brow
    for s in (-1, 1): blob(bm, (s * .04, 1.835, .093), .013, (1.2, .7, .5), 1)
hard('head__void', eyes)
def beard(bm):   # a bristling ginger spade from ear to ear, the mouth a gap in it
    shell(bm, (0, 1.74, .02), .125, .11, .1, -1.2, .1, -1.6, 1.6, nu=10, nv=4,
          warp=lambda p, a, e: (p[0], p[1] - .05 * max(0, -e) * math.cos(a) ** 2, p[2] + .04 * max(0, -e)))
hard('head__beard', beard, thick=.03, outward=(0, 1.76, -.02))
def cap(bm):
    shell(bm, (0, 1.85, -.02), .1, .075, .105, .25, 1.5, 0, math.tau, nu=10, nv=3)
    tube(bm, [(0, 1.93, -.02), (0, 1.95, -.02)], [.015, .004], 6)
hard('head__iron', cap)

# ---- arms: bare, sunburnt, as thick as thighs, leather bracers, fists like hams ------------------------------------------
for s, n in ((1, 'L'), (-1, 'R')):
    x = s * SX
    def upper(bm, x=x, s=s):
        loft(bm, [(1.56, x - s * .05, -.01, .08, .09), (1.46, x, 0, .11, .11), (1.33, x + s * .01, 0, .105, .1), (EL + .02, x, 0, .08, .08)], 10)
    soft(f'arm{n}__skin', upper, 100)
    def fore(bm, x=x, s=s):
        loft(bm, [(EL + .02, x, 0, .08, .08), (EL - .1, x, .01, .095, .09), (WR + .08, x, .01, .07, .07)], 10)
        blob(bm, (x, WR - .03, .03), .085, (1.0, 1.0, 1.1), 2)            # the fist
        blob(bm, (x - s * .06, WR, .08), .032, (1, 1.3, 1), 1)
    soft(f'elbow{n}__skin', fore, 110, voxel=.008)
    def bracer(bm, x=x):
        loft(bm, [(WR + .24, x, .01, .1, .097), (WR + .06, x, .01, .083, .081)], 10, cap=False)
        for y in (WR + .2, WR + .1): loft(bm, [(y + .012, x, .01, .102, .099), (y - .012, x, .01, .102, .099)], 10, cap=False)
    hard(f'elbow{n}__leather', bracer, thick=.01)

# ---- legs: short, thick, breeches gathered at the knee, iron-shod boots ------------------------------------------------
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .16
    soft(f'leg{n}__breeches', lambda bm, hx=hx: loft(bm, [(.98, hx * .8, -.01, .14, .14), (.8, hx, 0, .14, .14), (.55, hx, .01, .11, .11), (.45, hx, .01, .1, .1)], 10), 110)
    def boot(bm, hx=hx):
        loft(bm, [(.5, hx, 0, .11, .11), (.3, hx, -.005, .095, .1), (.12, hx, 0, .095, .105)], 10)
        loft(bm, [(.14, hx, .05, .09, .14), (.06, hx, .09, .095, .17), (.0, hx, .09, .1, .18)], 10)
        loft(bm, [(.52, hx, 0, .125, .125), (.44, hx, 0, .12, .12)], 10)   # the boot's turned top
    soft(f'knee{n}__boot', boot, 120, voxel=.01)
    hard(f'knee{n}__iron', lambda bm, hx=hx: shell(bm, (hx, .05, .19), .1, .07, .09, 0, 1.4, -1.3, 1.3, nu=6, nv=3))

# ---- the door, on his left forearm: planks, strap hinges, a ring knocker, a barred window, its torn hinge side ------------
DX, DY, DZ = SX + .02, .98, .36   # its centre: before his left forearm
W, H, T = .76, 1.5, .05
def door(bm):
    r = random.Random(9)
    for k in range(5):   # five planks, the hinge side (his right, the -x edge) splintered
        x0 = DX - W / 2 + k * W / 5; x1 = x0 + W / 5 - .006
        top = DY + H / 2 - (r.uniform(.0, .03) if k else .0); bot = DY - H / 2 + (r.uniform(.0, .05) if k == 0 else 0)
        box(bm, x0, x1, bot, top, DZ - T / 2, DZ + T / 2)
    for i in range(3):   # splinters off the torn side
        y = DY + (i - 1) * .45
        bm_s = [bm.verts.new(G(DX - W / 2, y + dy, DZ + dz)) for dy, dz in ((-.03, -.02), (.03, -.02), (0, .02))]
        tip = bm.verts.new(G(DX - W / 2 - .09 - .04 * i, y + .02, DZ))
        for a, b in ((0, 1), (1, 2), (2, 0)): bm.faces.new((bm_s[a], bm_s[b], tip))
hard('elbowL__door', door, smooth=False)
def ledges(bm):   # the back's ledge and brace (a Z of raw wood), behind, toward him
    for y in (DY + .5, DY - .5): box(bm, DX - W / 2 + .03, DX + W / 2 - .03, y - .06, y + .06, DZ - T / 2 - .035, DZ - T / 2)
    p0, p1 = Vector((DX + W / 2 - .08, DY - .45, DZ - T / 2 - .018)), Vector((DX - W / 2 + .08, DY + .45, DZ - T / 2 - .018))
    tube(bm, [p0, p1], [.04, .04], 4)
hard('elbowL__wood', ledges, smooth=False)
def hinges(bm):   # two long iron straps from the torn side, a ring knocker, studs
    for y in (DY + .48, DY - .48):
        box(bm, DX - W / 2 - .01, DX + W * .25, y - .03, y + .03, DZ + T / 2, DZ + T / 2 + .012)
        for k in range(4): blob(bm, (DX - W / 2 + .06 + k * .14, y, DZ + T / 2 + .016), .012, (1, 1, .6), 1)
    tube(bm, [(DX + .22 + .07 * math.sin(a), DY - .02 - .07 * math.cos(a), DZ + T / 2 + .03) for a in [k / 10 * math.tau for k in range(11)]], [.012] * 11, 6)   # the knocker
    blob(bm, (DX + .22, DY + .05, DZ + T / 2 + .02), .025, (1, 1, .7), 1)
    for k in range(3): box(bm, DX - .1 + k * .1 - .008, DX - .1 + k * .1 + .008, DY + .26, DY + .48, DZ + T / 2, DZ + T / 2 + .016)   # the window's bars
hard('elbowL__iron', hinges, smooth=False)
def window(bm):   # the dark of the little window behind its bars
    box(bm, DX - .16, DX + .16, DY + .25, DY + .49, DZ + T / 2 - .002, DZ + T / 2 + .006)
hard('elbowL__void', window, smooth=False)

result = tally()
