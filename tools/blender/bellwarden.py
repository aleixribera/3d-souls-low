# The Bell Warden of Hushfall (STORY.md 4): the bronze monk. A temple statue of a monk, cast hollow in bronze, that walks:
# he keeps the monastery's one great bell, wrapped silent in a timber frame on his back, and cannot stand noise. Pass 290
# (the boss rework, Aleix 2026-12-04: "scary like the old elden ring bosses", "I like the new ideas"): the world card's
# monk (saffron robe, the bell in a frame on his back, a striker in his fist) built with the old bronze warden's craft.
# One rigid mesh per game bone (js/rig.js skeleton at scale 1, MODEL_DEFS.bellWarden), named bell:<bone>__<slot>[.n]; the
# game scales him 1.9x (3.8 m to his crown, the frame's beam near 4.7 m). Rest pose: upright, arms hanging (the model's
# posture hunches him and bends the elbows in the game). Game axes (x = the figure's left, y up, z forward), via G().
# Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0); arms at x +-.37, y 1.55,
# elbows y 1.25, wrists y .95; hips x +-.15, y .90, knees .45. Cloth bones: loinF (0, .93, .2), loinB (0, .93, -.2).
# The look: verdigris bronze skin (a statue's), a small bald head sunk between a hump of shoulders, a long brow, hollow
# sockets with two cold lights, the lips stapled shut with iron (his vow); a crack down his face that lights when he
# wakes. A saffron kasaya over his left shoulder, his right arm bare and roped; a mala of big dark beads; a rope belt; the
# robe's long panels to his shins, torn. On his back two posts and a beam, the great bell hung under it above his head,
# wrapped in cloth and rope (`muffle`, gone when he wakes) and hung with paper prayer strips; its crack lights (`toll`).
# His weapon (the weapon bone): a temple striker, a log on a roped haft, iron-shod, its face capped in bright bronze (the
# `bell` slot: his reach and the wind-up tell), wrapped silent until he wakes. Same reach as the old bell maul (haft along
# +z through the right fist, head from z .95 to 1.5), so every grip, hitbox and key pose holds.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- bellwarden --export
import math, random
import importlib, snow_lib, figure_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob
from figure_lib import *
import bpy, bmesh
from mathutils import Vector

begin({'skin': (0.3, 0.42, 0.36), 'robe': (0.86, 0.36, 0.05), 'dark': (0.12, 0.09, 0.1), 'rope': (0.76, 0.66, 0.44),
       'wood': (0.3, 0.18, 0.1), 'bronze': (0.78, 0.58, 0.22), 'bell': (0.8, 0.62, 0.25), 'muffle': (0.86, 0.8, 0.68),
       'paper': (0.92, 0.9, 0.8), 'beads': (0.36, 0.08, 0.06), 'iron': (0.22, 0.23, 0.25), 'void': (0.02, 0.02, 0.02),
       'toll': (0.7, 1.0, 0.82)}, prefix='bell:')

SX, EL, WR = .37, 1.25, .95
rnd = random.Random(290)

def lathe(bm, top, axis, prof, sides=16, cap_top=True):
    """A turned shape (a bell) from `top` along `axis`: prof is (distance, radius) from the crown to the mouth."""
    top, ax = Vector(top), Vector(axis).normalized()
    a = ax.cross(Vector((0, 0, 1)) if abs(ax.z) < .9 else Vector((1, 0, 0))).normalized(); b = ax.cross(a)
    rings = [[bm.verts.new(G(*(top + ax * h + (a * math.cos(k / sides * math.tau) + b * math.sin(k / sides * math.tau)) * r)))
              for k in range(sides)] for h, r in prof]
    bridge(bm, rings, True, False)
    if cap_top: bm.faces.new(list(reversed(rings[0])))
    return rings

def strip_sheet(bm, top, w, L, dirn=(0, -1, 0), side=(1, 0, 0), sway=(0, 0, 0), rows=4):
    """A hanging strip (paper, a cloth tail): top centre, width w, length L, drifting by sway at its end."""
    top, d, s, sw = Vector(top), Vector(dirn), Vector(side), Vector(sway)
    sheet(bm, 1, rows, lambda u, v: top + s * (u - .5) * w + d * L * v + sw * v * v, ragged=.02, seed=rnd.randint(0, 99))

# ==== HEAD (pass 320): a big bronze death-mask of a skull, a crown of iron nails, the jaw torn open on fangs ================
# Pass 290's small bald head read as a little man from the game camera (judge 4/10): now 1.35x, the sockets deep and wide
# with big cold lights, the stapled lips torn open (the staples hang broken) on long teeth, and seven iron nails driven
# into the crown like a halo. Read from 8 m: two lights over a pale row of fangs, framed by the bell's black mouth.
HC = Vector((0, 1.84, .05)); K = 1.42
def skull(bm):
    blob(bm, HC, .118 * K, (.92, 1.04, 1.0), 2)                           # the cranium
    blob(bm, HC + Vector((0, -.08, .05)) * K, .085 * K, (1.0, .9, .9), 2)  # cheeks and jaw, heavy
    blob(bm, HC + Vector((0, -.15, .06)) * 1.25, .052 * K, (1.15, .7, .8), 2)   # the dropped chin
    blob(bm, HC + Vector((0, .025, .105)) * 1.0 + Vector((0, 0, .03)), .055 * K, (1.9, .42, .55), 2)   # the brow ridge, a shelf
    blob(bm, HC + Vector((0, -.045, .16)), .028 * K, (.8, 1.1, .8), 2)    # the nose, a broken stub
    for s in (-1, 1):
        blob(bm, HC + Vector((s * .15, -.03, -.005)), .035, (.45, 2.1, .9), 1)   # the long earlobes of a temple statue
        blob(bm, HC + Vector((s * .08, -.075, .12)), .04, (1, .8, .8), 1)        # the cheekbones, gaunt
def sockets(v):   # carve the sockets and the open mouth deep
    d = 0.0
    for s in (-1, 1):
        q = Vector((v.x - s * .062, v.y - (HC.y + .0), v.z - (HC.z + .165)))
        d = min(d, -.05 * max(0, 1 - q.length / .065))
    q = Vector((v.x, (v.y - (HC.y - .125)) * 1.3, v.z - (HC.z + .15)))
    return min(d, -.045 * max(0, 1 - q.length / .07))
soft('head__skin', skull, 1800, voxel=.006, after=sockets)
def eye_void(bm):
    for s in (-1, 1): blob(bm, HC + Vector((s * .062, -.004, .132)), .04, (1.25, .85, .5), 1)
    blob(bm, HC + Vector((0, -.125, .125)), .055, (1.2, .75, .45), 1)    # the black of the open mouth
hard('head__void', eye_void)
def fangs(bm):   # long teeth, top and bottom, crooked
    for i in range(7):
        x = (i - 3) * .021; z = HC.z + .158 - abs(x) * .55; L = .045 if i in (1, 5) else .03
        tube(bm, [(x, HC.y - .088, z), (x + .003, HC.y - .088 - L, z + .004)], [.0085, .001], 4)
        L2 = .04 if i in (2, 4) else .026
        tube(bm, [(x * .9, HC.y - .17, z - .01), (x * .9 - .002, HC.y - .17 + L2, z - .006)], [.008, .001], 4)
soft('head__paper', fangs, 400, voxel=.004)
def nails(bm):   # the vow broken: staples hanging off the torn lips, and iron nails driven into his crown
    for i, x in enumerate((-.05, -.02, .03, .055)):
        y = HC.y - .1 - (i % 2) * .05; z = HC.z + .165 - abs(x) * .5
        tube(bm, [(x, y + .03, z), (x + .006, y, z + .012), (x + .01, y - .03, z + .004)], [.005] * 3, 4)
    for k in range(7):
        a = (k - 3) * .38
        root = HC + Vector((math.sin(a) * .12, .1 + math.cos(a) * .04, -.02 + math.cos(a) * .03))
        tip = root + Vector((math.sin(a) * .1, .2 - abs(a) * .03, -.04))
        tube(bm, [root - (tip - root) * .15, root, tip], [.016, .013, .002], 5)
        blob(bm, root - (tip - root) * .15, .022, (1, .5, 1), 1)          # its flat head where it was struck in
hard('head__iron', nails)
def face_crack(bm):   # from the crown down through the left eye to the jaw, lit when he wakes
    pts = [HC + Vector(p) for p in ((.01, .17, .05), (.03, .12, .13), (.05, .05, .16), (.065, -.01, .165), (.05, -.08, .155), (.065, -.15, .13))]
    tube(bm, pts, [.005, .008, .009, .008, .006, .004], 4)
hard('head__toll', face_crack)

# ==== NECK: a bull neck =====================================================================================================
# (pass 332) a neck that shows (judges 328: "no neck"): a column with the two cords of the throat to the breastbone
def neck(bm):
    tube(bm, [(0, 1.56, -.02), (0, 1.67, .0), (0, 1.77, .02)], [.13, .112, .1], 10)
    for s in (-1, 1): tube(bm, [(s * .075, 1.78, .0), (s * .05, 1.68, .06), (s * .02, 1.59, .1)], [.03, .032, .028], 6)
soft('neck__skin', neck, 360, voxel=.009)

# ==== CHEST: a statue's torso, a hump of trapezius, the kasaya over the left shoulder, beads, the frame and the bell ==========
def torso(bm):
    blob(bm, (0, 1.4, -.01), .27, (1.05, 1.0, .74), 2)         # the ribcage (pass 320: a deeper V to the waist)
    blob(bm, (0, 1.5, -.12), .22, (1.65, .5, .9), 2)          # the hump of the shoulders (pass 332: lowered, so the neck shows)
    for s in (-1, 1):
        blob(bm, (s * .13, 1.44, .12), .13, (1.0, .72, .55), 2)   # the pectorals
        blob(bm, (s * .37, 1.53, 0), .145, (1.0, 1.0, .95), 2)    # the deltoids, massive (pass 332: lower, a slope of shoulder to the neck)
        blob(bm, (s * .16, 1.25, .04), .1, (1.0, 1.3, .8), 2)     # the flanks, drawn in
        blob(bm, (s * .17, 1.6, -.05), .1, (1.5, .65, .9), 2)     # (pass 332) the trapezius, a slope from the neck to the shoulder
    blob(bm, (0, 1.14, .04), .17, (1.0, .95, .8), 2)          # the belly, gaunt
soft('chest__skin', torso, 1500, voxel=.012)
TOR = [(1.62, .3, .2), (1.55, .43, .27), (1.45, .38, .28), (1.3, .34, .26), (1.15, .3, .25), (1.05, .28, .24)]
def kasaya(bm):   # a shell over the torso, cut on the diagonal from under his right arm to over his left shoulder
    rows = [(y, 0, .0, rx + .025, rz + .03) for y, rx, rz in TOR]
    loft(bm, rows, 28, cap=False)
    dead = [v for v in bm.verts if (lambda g: g.y > 1.3 + .42 * (.25 - g.x) and not (g.x > .18 and g.y < 1.66))(Vector((v.co.x, v.co.z, -v.co.y)))]
    bmesh.ops.delete(bm, geom=dead, context='VERTS')
    tube(bm, [(.08, 1.62, .16), (.24, 1.64, .1), (.3, 1.65, -.05), (.24, 1.6, -.2), (.06, 1.48, -.27)], [.035, .04, .04, .04, .035], 8)   # its fold over the shoulder
hard('chest__robe', kasaya, thick=.012, outward=lambda c: (0, c.y, 0))
def mala(bm):   # big dark beads round his neck, down to the breastbone, a heavy guru bead and tassel
    n = 26
    for k in range(n):
        a = k / n * math.tau
        x, z = math.sin(a) * .27, math.cos(a) * .22
        y = 1.6 - .2 * max(0, math.cos(a)) ** 2
        z += .07 * max(0, math.cos(a)) ** 2
        blob(bm, (x, y, z + .02), .036 if k else .055, (1, 1, 1), 1)
soft('chest__beads', mala, 700, voxel=.007)
def straps(bm):   # the frame's ropes: over each shoulder and under the arm, crossed at the breast like the old chains
    for s in (-1, 1):
        tube(bm, [(s * .2, 1.66, -.3), (s * .22, 1.68, -.05), (s * .16, 1.55, .25), (-s * .05, 1.3, .3), (-s * .3, 1.12, .18), (-s * .33, 1.1, -.15), (-s * .25, 1.15, -.33)],
             [.022] * 7, 6)
    tube(bm, [(-.48, 1.32, -.38), (0, 1.3, -.34), (.48, 1.32, -.38)], [.024] * 3, 6)   # lashed to the lower bar
soft('chest__rope', straps, 600, voxel=.008)
# the frame (pass 320): two posts rising from his back past his head and a beam; the great bell hung between them turned
# MOUTH FORWARD behind his head, so its black mouth rings his face like a halo (the silhouette from 20 m), its rim the one
# bright bronze on his back
FZ = -.5
def frame(bm):
    for s in (-1, 1):
        tube(bm, [(s * .55, 1.0, FZ), (s * .58, 2.0, FZ - .02), (s * .6, 2.8, FZ - .04)], [.05, .047, .045], 6)
        tube(bm, [(s * .6, 2.82, FZ - .04), (s * .52, 3.02, FZ - .05)], [.045, .015], 6)   # the posts' tops, cut to points
    tube(bm, [(-.85, 2.92, FZ), (-.7, 2.82, FZ), (0, 2.78, FZ), (.7, 2.82, FZ), (.85, 2.92, FZ)], [.035, .055, .06, .055, .035], 6)   # the beam
    tube(bm, [(-.58, 1.33, FZ + .02), (.58, 1.33, FZ + .02)], [.04, .04], 6)
hard('chest__wood', frame)
BS = 1.3    # the bell 1.3x pass 290's (judge: at 1.55 it dwarfed him)
BELL = [(h * BS, r * BS) for h, r in [(0, .07), (.03, .14), (.07, .175), (.14, .19), (.22, .2), (.3, .215), (.38, .25), (.44, .29), (.48, .315), (.5, .318)]]
BL = BELL[-1][0]
BAX = Vector((0, -.22, 1)).normalized()          # its axis: forward and a little down
BT = Vector((0, 2.2, -.32)) - BAX * BL   # (pass 320, judge: sit the bell crown higher)          # its crown, behind; the mouth's centre sits just behind his head
_A = BAX.cross(Vector((1, 0, 0))).normalized(); _B = BAX.cross(_A)
def br(h):
    for (h0, r0), (h1, r1) in zip(BELL, BELL[1:]):
        if h0 <= h <= h1: return r0 + (r1 - r0) * (h - h0) / (h1 - h0)
    return BELL[-1][1]
def bell_at(a, h, lift=0.0):
    r = br(h) + lift; return BT + BAX * h + (_A * math.cos(a) + _B * math.sin(a)) * r
def great_bell(bm):
    lathe(bm, BT, BAX, BELL, 28)
    for h0, h1, lift in ((.12 * BS, .16 * BS, .012), (.44 * BS, .5 * BS, .022)):
        bridge(bm, [[bm.verts.new(G(*bell_at(k / 28 * math.tau, h, lift))) for k in range(28)] for h in (h0, h1)], True, False)
    for k in range(8):   # casting bosses (the nipples of a temple bell) in rows on its shoulder
        for h in (.2 * BS, .27 * BS):
            a = k / 8 * math.tau + (.4 if h > .35 else 0); blob(bm, bell_at(a, h, .015), .022, (1, 1, 1), 1)
    tube(bm, [BT, BT - BAX * .12, Vector((0, 2.78, FZ))], [.05, .05, .03], 8)   # the crown's hanger, roped up to the beam
hard('chest__bronze', great_bell, thick=.016, outward=lambda c: BT + BAX * min(max((Vector(c) - BT).dot(BAX), 0), BL))
def bell_mouth(bm):   # its throat: black, so the mouth reads as a hole behind his head
    lathe(bm, BT + BAX * .1, BAX, [(0, .05), (.3, br(.4) - .03), (BL - .14, br(BL - .1) - .035)], 24)
hard('chest__void', bell_mouth)
def bell_wraps(bm):   # the bell silenced: bands of cloth wound round it, rope crossing its mouth
    for h, w in ((.25 * BS, .07), (.4 * BS, .06)):
        bridge(bm, [[bm.verts.new(G(*bell_at(k / 28 * math.tau + rnd.uniform(-.02, .02), hh, .025 + rnd.uniform(0, .01)))) for k in range(28)] for hh in (h - w / 2, h + w / 2)], True, False)
    for a in (.6, .6 + math.pi / 2):
        tube(bm, [bell_at(a, BL, .02), BT + BAX * (BL + .02), bell_at(a + math.pi, BL, .02)], [.02] * 3, 5)
    for a in (2.0, 3.0, 3.6, 4.4):   # torn tails hanging from the wraps
        p = bell_at(a, .4 * BS, .035); strip_sheet(bm, p, .06, .34, side=(math.cos(a), 0, -math.sin(a)), sway=(0, 0, -.04))
hard('chest__muffle', bell_wraps, thick=.008)
def prayer_strips(bm):   # paper prayers hung from the beam and the posts
    for x, L in ((-.8, .44), (-.7, .3), (.68, .36), (.8, .28)):
        strip_sheet(bm, (x, 2.86 - abs(x) * .05, FZ + .06), .08, L, sway=(0, 0, .03))
    for s in (-1, 1):
        for y in (2.3, 1.7): strip_sheet(bm, (s * .62, y, FZ + .03), .07, .26, side=(0, 0, 1))
hard('chest__paper', prayer_strips, thick=.004)
def bell_crack(bm):
    pts = [bell_at(1.9 + .05 * math.sin(i * 2.1), BL - i * .075, .006) for i in range(8)]
    tube(bm, pts, [.016, .014, .012, .011, .009, .007, .005, .003], 4)
    bridge(bm, [[bm.verts.new(G(*bell_at(k / 28 * math.tau, h, -l))) for k in range(28)] for h, l in ((BL - .003, .016), (BL - .03, .03))], True, False)
hard('chest__toll', bell_crack, outward=lambda c: BT + BAX * min(max((Vector(c) - BT).dot(BAX), 0), BL))

# ==== SPIN: the robe's skirt to mid-thigh, a rope belt with its knot and tails ================================================
SK = [(1.13, .27, .23), (1.0, .28, .24), (.86, .3, .26), (.72, .32, .27), (.62, .33, .28)]   # (pass 320) a narrow column, not a flared skirt
def skirt(bm):
    loft(bm, [(y, 0, .0, rx, rz) for y, rx, rz in SK], 32, cap=False, push=lambda a, y: .025 * math.cos(a * 9) * (1.1 - y))
    for v in bm.verts:   # a torn hem
        g = Vector((v.co.x, v.co.z, -v.co.y))
        if g.y < .63: v.co.z += rnd.uniform(0, .06)
hard('spin__robe', skirt, thick=.016, outward=(0, .9, 0))
def belt(bm):
    loft(bm, [(1.16, 0, .0, .305, .255), (1.08, 0, .0, .315, .265)], 24, cap=True)
    blob(bm, (.12, 1.12, .27), .045, (1.2, 1, .7), 1)   # the knot
    for dx, L in ((.1, .4), (.15, .32)):
        tube(bm, [(dx, 1.1, .28), (dx + .02, 1.1 - L * .5, .3), (dx + .01, 1.1 - L, .29)], [.02, .018, .016], 6)
soft('spin__rope', belt, 500, voxel=.008)

# ==== the robe's long panels, front and back, to the shins ===================================================================
def panel(name, sz, w, top, hem, seed):
    def at(u, v):
        x = (u - .5) * w; y = top + (hem - top) * v
        rz = (.3 if y < .62 else (.25 + (1.13 - y) * .1)) + .02
        return (x, y, sz * (rz * math.sqrt(max(0.0, 1 - (x / .45) ** 2)) + .02 * v))
    hard(name, lambda bm: sheet(bm, 5, 8, at, ragged=.1, seed=seed), thick=.012, outward=(0, .7, -sz * .2))
panel('loinF__robe', 1, .26, 1.1, .1, 3)
panel('loinB__robe', -1, .4, 1.1, .05, 8)   # (pass 320) to the ankles: a long column reads tall

# ==== ARMS: the right bare and roped, the left in the kasaya's great sleeve ====================================================
HS = 1.3
def fist(bm, x, s):   # a big fist closed round the grip (along z through the wrist)
    blob(bm, (x + s * .028 * HS, WR - .02 * HS, 0), .06 * HS, (.62, 1.0, 1.15), 1)
    for zf in (-.04, -.013, .013, .04):
        tube(bm, [(x + s * .04 * HS, WR - .026 * HS, zf * HS), (x + s * .029 * HS, WR - .081 * HS, zf * 1.1 * HS),
                  (x - s * .026 * HS, WR - .087 * HS, zf * 1.1 * HS), (x - s * .047 * HS, WR - .04 * HS, zf * HS)],
             [.02 * HS, .019 * HS, .017 * HS, .015 * HS], 5)
    tube(bm, [(x + s * .02 * HS, WR - .007 * HS, .06 * HS), (x - s * .015 * HS, WR, .073 * HS), (x - s * .047 * HS, WR - .011 * HS, .065 * HS)],
         [.019 * HS, .017 * HS, .014 * HS], 5)
    if s > 0: blob(bm, (x - s * .006 * HS, WR - .055 * HS, 0), .036 * HS, (1.0, .9, 1.45), 1)
x = -SX
soft('armR__skin', lambda bm: (tube(bm, [(x, 1.62, 0), (x - .01, 1.45, .01), (x, EL + .02, 0)], [.1, .11, .085], 10),
                               blob(bm, (x - .01, 1.42, .05), .08, (1, 1.4, .8), 2)), 600, voxel=.01)
soft('elbowR__skin', lambda bm: (tube(bm, [(x, EL + .03, 0), (x, EL - .12, .01), (x, WR + .05, 0)], [.085, .09, .068], 10), fist(bm, x, -1)), 900, voxel=.007)
def bindings(bm):   # rope wound round the bare forearm and the upper arm
    for y0, n in ((WR + .2, 5), (1.45, 3)):
        for i in range(n):
            y = y0 - i * .03; r = .095 if y0 > 1.3 else .082
            loft(bm, [(y + .012, x, 0, r, r), (y - .012, x, 0, r + .004, r + .004)], 10, cap=False)
hard('elbowR__rope', bindings, outward=lambda c: (x, c.y, 0))
x = SX
hard('armL__robe', lambda bm: loft(bm, [(1.66, x - .03, -.01, .12, .13), (1.45, x + .01, -.01, .13, .14), (EL, x + .02, -.02, .145, .155)], 14, cap=False), thick=.014, outward=lambda c: (SX, c.y, 0))
def sleeve(bm):   # the great sleeve, its mouth hanging past the wrist, deep at the back
    loft(bm, [(EL + .02, x + .02, -.02, .145, .155), (1.08, x + .03, -.04, .17, .19), (.92, x + .03, -.07, .19, .22)], 14, cap=False)
    for v in bm.verts:
        g = Vector((v.co.x, v.co.z, -v.co.y))
        if g.y < .92: v.co.z -= max(0, -(g.z + .07)) * .9 + rnd.uniform(0, .03)
hard('elbowL__robe', sleeve, thick=.014, outward=lambda c: (SX, c.y, -.05))
soft('elbowL__skin', lambda bm: (tube(bm, [(x, EL, 0), (x, WR + .05, 0)], [.07, .06], 8), fist(bm, x, 1)), 700, voxel=.007)

# ==== LEGS (pass 332): shaped legs, not tubes (judges 328: "plain tube legs"): dark trousers full at the thigh, gathered
# tight under the knee by a rope; below it the bare bronze shin, a calf bellied at the back, a slim ankle bound in rope, so
# the knee breaks the leg in two at the game camera. Rows (y, x off the hip line, z, rx, rz); `stature` stretches them 1.4x.
THIGH = [(.98, 1.0, -.01, .165, .16), (.86, 1.07, .0, .178, .172), (.74, 1.05, .02, .155, .16), (.63, 1.0, .02, .122, .128),
         (.53, .97, .01, .09, .096), (.45, .96, .01, .082, .088)]
SHIN = [(.47, .96, .015, .078, .084), (.42, .97, .01, .084, .094), (.35, .99, -.03, .118, .142), (.27, .99, -.018, .096, .11),
        (.19, .99, .0, .056, .06), (.12, .99, .005, .05, .056)]
def prof(rows, y):
    for r0, r1 in zip(rows, rows[1:]):
        if r1[0] <= y <= r0[0]:
            f = (y - r0[0]) / (r1[0] - r0[0]); return tuple(a + (b - a) * f for a, b in zip(r0, r1))
    return rows[0] if y > rows[0][0] else rows[-1]
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .16
    hard(f'leg{n}__dark', lambda bm, hx=hx: loft(bm, [(y, hx * k, z, rx, rz) for y, k, z, rx, rz in THIGH], 14, cap=True))
    def wraps(bm, hx=hx):   # a rope gathering the trousers under the knee, two at the ankle
        for y, w in ((.455, .02), (.2, .015), (.165, .015)):
            _, k, z, rx, rz = prof(SHIN if y < .45 else THIGH, y)
            loft(bm, [(y + w, hx * k, z, rx + .014, rz + .014), (y - w, hx * k, z, rx + .018, rz + .018)], 12, cap=False)
    hard(f'knee{n}__rope', wraps, outward=lambda c, hx=hx: (hx, c.y, 0))
    def shin_foot(bm, hx=hx, s=s):   # the bare bronze shin and calf, fused with the foot
        loft(bm, [(y, hx * k, z, rx, rz) for y, k, z, rx, rz in SHIN], 14, cap=True)
        blob(bm, (hx * .97, .465, .07), .048, (1.1, 1.0, .65), 1)            # the knee cap
        blob(bm, (hx * .99 - s * .012, .34, -.05), .07, (.9, 1.5, .8), 1)    # the calf's inner head, bulging
        blob(bm, (hx, .07, .0), .07, (1.0, .9, 1.25), 2)
        blob(bm, (hx, .045, .1), .07, (1.15, .6, 1.1), 2)
        for k in range(4):
            tx = hx + s * (-.045 + k * .03); blob(bm, (tx, .03, .19 - k * .006), .022 - k * .002, (1, .85, 1.5), 1)
    soft(f'knee{n}__skin', shin_foot, 900, voxel=.008)

# ==== THE STRIKER (the weapon bone): a temple striker, a log on a roped haft ===================================================
BX, BY = -SX, WR - .05
H0, H1 = .92, 1.5
def haft(bm):
    tube(bm, [(BX, BY, -.5), (BX, BY, 0), (BX, BY, .5), (BX, BY, H0 + .05)], [.03, .033, .033, .035], 8)
    loft_log = [(z, .13 + .015 * math.sin(z * 17)) for z in (H0, H0 + .04, 1.1, 1.25, 1.4, H1 - .06)]
    lathe(bm, (BX, BY, H0), (0, 0, 1), [(z - H0, r) for z, r in loft_log], 14)
hard('weapon__wood', haft)
def cap(bm):   # the striking face, capped in bronze: a cup over the log's end
    lathe(bm, (BX, BY, H1 - .09), (0, 0, 1), [(0, .145), (.05, .152), (.08, .15), (.1, .12), (.105, .02)], 18, cap_top=False)
hard('weapon__bronze', cap, thick=.01, outward=lambda c: (BX, BY, H1 - .2))
def bands(bm):
    for z in (H0 + .02, 1.18, 1.36):
        tube(bm, [(BX, BY, z), (BX, BY, z + .035)], [.142, .142], 14)
        for k in range(6): stud(bm, (BX + math.sin(k) * .15, BY + math.cos(k) * .15, z + .018), .012)
    tube(bm, [(BX, BY, -.47), (BX, BY, -.56), (BX, BY, -.62)], [.04, .034, .014], 8)   # the iron butt
    tube(bm, [(BX, BY, H0 - .1), (BX, BY, H0 + .01)], [.04, .05], 8)                    # the socket
hard('weapon__iron', bands)
def grip_rope(bm):
    for i in range(8):
        z = -.35 + i * .1
        tube(bm, [(BX, BY, z), (BX, BY, z + .05)], [.04, .04], 8)
    for a in (0, math.pi):   # rope lashing the head to the haft
        tube(bm, [(BX + math.sin(a) * .04, BY + math.cos(a) * .04, H0 - .25), (BX + math.sin(a) * .13, BY + math.cos(a) * .13, H0 + .02)], [.016, .016], 5)
soft('weapon__rope', grip_rope, 500, voxel=.008)
def head_wrap(bm):   # the striker silenced: cloth wound over its face and middle
    for z0, z1 in ((1.22, 1.33), (1.44, 1.52)):
        rings = [[bm.verts.new(G(BX + math.sin(k / 16 * math.tau) * (.168 + rnd.uniform(0, .01)), BY + math.cos(k / 16 * math.tau) * (.168 + rnd.uniform(0, .01)), z)) for k in range(16)] for z in (z0, z1)]
        bridge(bm, rings, True, False)
    rings = [[bm.verts.new(G(BX + math.sin(k / 16 * math.tau) * r, BY + math.cos(k / 16 * math.tau) * r, H1 + .025)) for k in range(16)] for r in (.168, .0)]
    bridge(bm, rings, True, False)
    strip_sheet(bm, (BX, BY - .17, 1.3), .06, .3, side=(0, 0, 1), sway=(0, 0, -.05))
hard('weapon__muffle', head_wrap, thick=.006)
def face_cracks(bm):   # the face lit when he wakes: cracks across the bronze cap
    for a in (0, 2.1, 4.2):
        tube(bm, [(BX, BY, H1 + .02), (BX + math.sin(a) * .07, BY + math.cos(a) * .07, H1 + .018), (BX + math.sin(a + .3) * .14, BY + math.cos(a + .3) * .14, H1 - .02)], [.008, .007, .005], 4)
hard('weapon__toll', face_cracks)

result = tally()
