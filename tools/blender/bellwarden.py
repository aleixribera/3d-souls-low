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

# ==== HEAD: a small bald bronze skull sunk forward, a long brow, hollow sockets, lips stapled shut ===========================
HC = Vector((0, 1.83, .03))
def skull(bm):
    blob(bm, HC, .118, (.92, 1.08, 1.0), 2)                           # the cranium, tall
    blob(bm, HC + Vector((0, -.07, .045)), .085, (.95, .9, .9), 2)     # cheeks and jaw, heavy
    blob(bm, HC + Vector((0, -.135, .07)), .05, (1.1, .7, .8), 2)      # the chin, jutting
    blob(bm, HC + Vector((0, .02, .1)), .05, (1.9, .42, .55), 2)       # the brow ridge, a shelf over the eyes
    blob(bm, HC + Vector((0, -.04, .125)), .026, (.7, 1.3, .9), 2)     # the nose, broad and flat
    for s in (-1, 1):
        blob(bm, HC + Vector((s * .112, -.02, -.005)), .03, (.45, 1.9, .9), 1)   # the long earlobes of a temple statue
        blob(bm, HC + Vector((s * .055, -.07, .09)), .03, (1, .8, .8), 1)        # the cheekbones
def sockets(v):   # carve the sockets: pull the surface in under the brow
    d = 0.0
    for s in (-1, 1):
        q = Vector((v.x - s * .045, v.y - (HC.y - .005), v.z - (HC.z + .12)))
        d = min(d, -.03 * max(0, 1 - q.length / .045))
    return d
soft('head__skin', skull, 1500, voxel=.006, after=sockets)
def eye_void(bm):
    for s in (-1, 1): blob(bm, HC + Vector((s * .045, -.008, .098)), .026, (1.25, .8, .5), 1)
hard('head__void', eye_void)
def staples(bm):   # the vow: iron staples across the sealed mouth, and a ring through the brow
    for i in range(5):
        x = (i - 2) * .019; y = HC.y - .085; z = HC.z + .118 - abs(x) * .6
        tube(bm, [(x, y + .022, z - .008), (x, y + .025, z + .006), (x, y - .025, z + .006), (x, y - .022, z - .008)], [.0045] * 4, 4)
    tube(bm, [(-.045, HC.y - .085, HC.z + .1), (0, HC.y - .087, HC.z + .122), (.045, HC.y - .085, HC.z + .1)], [.006] * 3, 4)   # the bar
hard('head__iron', staples)
def face_crack(bm):   # from the crown down through the left eye to the jaw, lit when he wakes
    pts = [HC + Vector(p) for p in ((.01, .13, .04), (.025, .09, .1), (.04, .04, .123), (.05, -.01, .124), (.04, -.06, .118), (.05, -.11, .1))]
    tube(bm, pts, [.004, .006, .007, .006, .005, .003], 4)
hard('head__toll', face_crack)

# ==== NECK: a bull neck =====================================================================================================
soft('neck__skin', lambda bm: (blob(bm, (0, 1.66, .0), .12, (1.15, 1.0, 1.0), 2), blob(bm, (0, 1.72, .02), .095, (1, 1, 1), 2)), 300, voxel=.01)

# ==== CHEST: a statue's torso, a hump of trapezius, the kasaya over the left shoulder, beads, the frame and the bell ==========
def torso(bm):
    blob(bm, (0, 1.37, -.01), .27, (1.12, 1.0, .78), 2)        # the ribcage
    blob(bm, (0, 1.57, -.07), .2, (1.75, .62, 1.0), 2)         # the hump of the shoulders, the head sunk in it
    for s in (-1, 1):
        blob(bm, (s * .13, 1.44, .12), .13, (1.0, .72, .55), 2)   # the pectorals
        blob(bm, (s * .35, 1.56, 0), .13, (1.0, 1.0, .95), 2)     # the deltoids
        blob(bm, (s * .2, 1.25, .05), .12, (1.0, 1.3, .8), 2)     # the flanks
    blob(bm, (0, 1.15, .06), .2, (1.15, .9, .85), 2)          # the belly, a statue's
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
# the frame: two posts rising from his back past his head, a beam with upturned ends, a lower bar across his back
FZ = -.44
def frame(bm):
    for s in (-1, 1):
        tube(bm, [(s * .44, 1.0, FZ), (s * .45, 1.8, FZ - .01), (s * .46, 2.5, FZ - .02)], [.045, .042, .04], 6)
    tube(bm, [(-.72, 2.6, FZ), (-.6, 2.53, FZ), (0, 2.5, FZ), (.6, 2.53, FZ), (.72, 2.6, FZ)], [.035, .05, .055, .05, .035], 6)   # the beam
    tube(bm, [(-.5, 1.33, FZ + .02), (.5, 1.33, FZ + .02)], [.035, .035], 6)
    tube(bm, [(-.44, 2.36, FZ), (0, 2.42, FZ), (.44, 2.36, FZ)], [.025] * 3, 6)                                      # the lintel
hard('chest__wood', frame)
BELL = [(0, .07), (.03, .14), (.07, .175), (.14, .19), (.22, .2), (.3, .215), (.38, .25), (.44, .29), (.48, .315), (.5, .318)]
BT = Vector((0, 2.42, FZ))
def br(h):
    for (h0, r0), (h1, r1) in zip(BELL, BELL[1:]):
        if h0 <= h <= h1: return r0 + (r1 - r0) * (h - h0) / (h1 - h0)
    return BELL[-1][1]
def bell_at(a, h, lift=0.0):
    r = br(h) + lift; return BT + Vector((math.sin(a) * r, -h, math.cos(a) * r))
def great_bell(bm):
    lathe(bm, BT, (0, -1, 0), BELL, 24)
    for h0, h1, lift in ((.12, .16, .008), (.45, .5, .016)):
        bridge(bm, [[bm.verts.new(G(*bell_at(k / 24 * math.tau, h, lift))) for k in range(24)] for h in (h0, h1)], True, False)
    for k in range(6):   # casting bosses (the nipples of a temple bell) in rows on its shoulder
        for h in (.2, .27):
            a = k / 6 * math.tau + (.5 if h > .25 else 0); blob(bm, bell_at(a, h, .012), .016, (1, 1, 1), 1)
    tube(bm, [BT + Vector((0, .0, 0)), BT + Vector((0, .08, 0))], [.04, .04], 8)   # the crown's hanger
hard('chest__bronze', great_bell, thick=.014, outward=lambda c: (0, min(max(c.y, BT.y - .5), BT.y), FZ))
def bell_wraps(bm):   # the bell silenced: bands of cloth wound round it, rope crossing its mouth
    for h, w in ((.25, .06), (.42, .05)):
        bridge(bm, [[bm.verts.new(G(*bell_at(k / 24 * math.tau + rnd.uniform(-.02, .02), hh, .02 + rnd.uniform(0, .008)))) for k in range(24)] for hh in (h - w / 2, h + w / 2)], True, False)
    for a in (.6, .6 + math.pi / 2):
        tube(bm, [bell_at(a, .5, .02), BT + Vector((0, -.53, 0)), bell_at(a + math.pi, .5, .02)], [.016] * 3, 5)
    for a in (.4, 2.0, 3.6, 5.0):   # torn tails hanging from the wraps
        p = bell_at(a, .43, .03); strip_sheet(bm, p, .05, .28, side=(math.cos(a), 0, -math.sin(a)), sway=(0, 0, -.04))
hard('chest__muffle', bell_wraps, thick=.008)
def prayer_strips(bm):   # paper prayers hung from the beam and the posts
    for x, L in ((-.66, .36), (-.56, .26), (-.3, .2), (.3, .22), (.55, .32), (.66, .24)):
        strip_sheet(bm, (x, 2.52 - abs(x) * .05, FZ + .06), .07, L, sway=(0, 0, .03))
    for s in (-1, 1):
        for y in (2.0, 1.7): strip_sheet(bm, (s * .5, y, FZ + .03), .06, .2, side=(0, 0, 1))
hard('chest__paper', prayer_strips, thick=.004)
def bell_crack(bm):
    pts = [bell_at(1.0 + .04 * math.sin(i * 2.1), .5 - i * .055, .004) for i in range(7)]
    tube(bm, pts, [.012, .011, .01, .009, .007, .005, .003], 4)
    bridge(bm, [[bm.verts.new(G(*bell_at(k / 24 * math.tau, h, -l))) for k in range(24)] for h, l in ((.498, .012), (.48, .022))], True, False)
hard('chest__toll', bell_crack, outward=lambda c: (0, c.y, FZ))

# ==== SPIN: the robe's skirt to mid-thigh, a rope belt with its knot and tails ================================================
SK = [(1.13, .29, .24), (1.0, .31, .26), (.86, .36, .29), (.72, .41, .32), (.62, .44, .34)]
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
        rz = (.36 if y < .62 else (.26 + (1.13 - y) * .2)) + .02
        return (x, y, sz * (rz * math.sqrt(max(0.0, 1 - (x / .45) ** 2)) + .02 * v))
    hard(name, lambda bm: sheet(bm, 5, 8, at, ragged=.1, seed=seed), thick=.012, outward=(0, .7, -sz * .2))
panel('loinF__robe', 1, .3, 1.1, .2, 3)
panel('loinB__robe', -1, .42, 1.1, .17, 8)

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

# ==== LEGS: dark wrapped trousers, bound shins, bare bronze feet with long toes ================================================
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .16
    hard(f'leg{n}__dark', lambda bm, hx=hx: loft(bm, [(.98, hx, -.01, .16, .16), (.72, hx * 1.05, .0, .15, .15), (.46, hx, .01, .12, .12)], 10, cap=True))
    def shin(bm, hx=hx):
        loft(bm, [(.47, hx, .01, .115, .115), (.34, hx, .0, .1, .105), (.2, hx, .0, .078, .08), (.13, hx, .0, .072, .074)], 10, cap=True)
    hard(f'knee{n}__dark', shin)
    def wraps(bm, hx=hx):
        for i in range(3):
            y = .4 - i * .1; t = .5 - .3 * (i / 5)
            loft(bm, [(y + .015, hx, .005, .118 - i * .008, .12 - i * .008), (y - .015, hx, -.005, .122 - i * .008, .124 - i * .008)], 10, cap=False)
    hard(f'knee{n}__rope', wraps, outward=lambda c, hx=hx: (hx, c.y, 0))
    def foot(bm, hx=hx, s=s):
        blob(bm, (hx, .07, .0), .075, (1.0, .9, 1.25), 2)
        blob(bm, (hx, .045, .1), .07, (1.15, .6, 1.1), 2)
        for k in range(4):
            tx = hx + s * (-.045 + k * .03); blob(bm, (tx, .03, .19 - k * .006), .022 - k * .002, (1, .85, 1.5), 1)
    soft(f'knee{n}__skin', foot, 500, voxel=.008)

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
