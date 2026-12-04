# The Ringer, champion of Bellbrawl (STORY.md villain 12; pass 298, the boss rework). A ring fighter chained inside the
# champion's ring for ringing its bell without leave; her chain broke long ago and she hasn't noticed. One rigid mesh per
# game bone (js/rig.js skeleton at scale 1), named ringer:<bone>__<piece>[.n]. The game scales her 1.85x (about 3.8 m to
# the horns). Rest pose: upright, arms hanging. Game axes (x = the figure's left, y up, z forward), through G().
# Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0); arms at x +-.38, y 1.55, elbows
# y 1.25, wrists .95; hips x +-.14, y .90, knees .45. The clapper is on the `weapon` bone (origin the right wrist, its
# shaft along +z through the fist). Model bones: loinF (0, .93, .2), loinB (0, .93, -.2); chainL (.45, 1.03, 0), the
# broken chain trailing from her left fetter (anim.hang).
# The look (the old Thrale prisoner's bridle and clapper, grown into a champion): her head shut inside the ring's cracked
# bronze bell, worn as a helm, its two iron hanger loops standing up like horns (the right one snapped short), one eye slit
# cut across it, a jagged crack down from the crown, long black hair spilling out under its lip and her bared teeth below
# it. A heavy fighter's body: huge shoulders and arms, a bound chest, scars, the ring's red-and-white rope wound over her
# shoulder as a bandolier, a bell-lip shard chained on her left shoulder as a pauldron, a champion's belt with a bronze
# bell plate, a red waist cloth, wide indigo trousers bound at the shins, bare feet, fetters at wrists and ankles, wraps
# on the forearms and knuckles. Her weapon is still the bell's clapper on its chain. Boss budget: 14,000 triangles.
import sys, math, random
sys.path.insert(0, r"C:/Users/Aleix/Documents/CLAUDE/3d-souls-low/tools/blender")
import importlib, snow_lib, figure_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob
from figure_lib import *
import bpy, bmesh
from mathutils import Vector

begin({'skin': (0.78, 0.5, 0.34), 'iron': (0.16, 0.15, 0.16), 'bronze': (0.85, 0.6, 0.22), 'struck': (0.9, 0.88, 0.8),
       'dark': (0.05, 0.03, 0.03), 'hair': (0.06, 0.05, 0.06), 'teeth': (0.92, 0.88, 0.76), 'scar': (0.9, 0.62, 0.55),
       'wrap': (0.88, 0.84, 0.74), 'rope': (0.8, 0.1, 0.08), 'ropew': (0.95, 0.92, 0.85), 'cloth': (0.16, 0.18, 0.42),
       'sash': (0.75, 0.08, 0.06), 'belt': (0.22, 0.13, 0.08)}, prefix='ringer:')

SX, EL, WR = .38, 1.25, .95

def link(bm, c, axis, r=.024, w=.012, along=(0, -1, 0), segs=8):
    c, a, b = Vector(c), Vector(along).normalized(), Vector(axis).normalized()
    pts = [c + a * math.cos(t) * r * 1.5 + b * math.sin(t) * r for t in [k / segs * math.tau for k in range(segs)]]
    pts.append(pts[0])
    tube(bm, [tuple(p) for p in pts], [w] * len(pts), 5)

def chain(bm, p0, p1, n, r=.024, w=.011, broken=False):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; a = d.normalized()
    side = a.cross(Vector((0, 0, 1)) if abs(a.z) < .9 else Vector((1, 0, 0))).normalized(); up = a.cross(side).normalized()
    for k in range(n):
        c = p0 + d * ((k + .5) / n); ax = side if k % 2 == 0 else up
        if broken and k == n - 1:
            pts = [c + a * math.cos(t) * r * 1.5 + ax * math.sin(t) * r for t in [j / 8 * math.tau * .72 for j in range(7)]]
            tube(bm, [tuple(p) for p in pts], [w] * len(pts), 5)
        else:
            link(bm, c, ax, r, w, a)

def arc(c, r, a0, a1, n, plane):
    out = []
    for k in range(n + 1):
        t = a0 + (a1 - a0) * k / n
        if plane == 'xy': out.append((c[0] + math.sin(t) * r[0], c[1] + math.cos(t) * r[1], c[2]))
        elif plane == 'zy': out.append((c[0], c[1] + math.cos(t) * r[1], c[2] + math.sin(t) * r[0]))
        else: out.append((c[0] + math.sin(t) * r[0], c[1], c[2] + math.cos(t) * r[1]))
    return out

# ==== HEAD: the ring's cracked bell worn as a helm ==========================================================================
# The bell's profile (y, radius), crown to lip: a real bell's waist and flared lip, far wider than her skull.
BELL = [(2.1, .0), (2.1, .085), (2.08, .125), (2.02, .14), (1.94, .146), (1.86, .154), (1.8, .17), (1.76, .2), (1.735, .222), (1.72, .23)]
SLIT = (1.815, 1.848)   # the eye slit cut across the front, between these heights
def bell_r(y):
    for (y0, r0), (y1, r1) in zip(BELL, BELL[1:]):
        if y1 <= y <= y0: return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return BELL[-1][1]
def helm(bm):
    # above the slit: the crown and the waist, whole
    top = [(y, 0, -.01, r, r * 1.04) for y, r in BELL if y >= SLIT[1]] + [(SLIT[1], 0, -.01, bell_r(SLIT[1]), bell_r(SLIT[1]) * 1.04)]
    rs = [ring(bm, y, cx, cz, max(rx, .004), max(rz, .004), 16) for (y, cx, cz, rx, rz) in top]
    bridge(bm, rs, True, False)
    # the slit: a band open at the front (the eye slit), from a little left of centre to a little right
    gap = .62
    rs2 = [ring(bm, y, 0, -.01, bell_r(y), bell_r(y) * 1.04, 16, gap, math.tau - gap, False) for y in (SLIT[1], SLIT[0])]
    bridge(bm, rs2, False, False)
    # below the slit: the sound bow down to the lip, the lip rolled thick
    low = [(y, r) for y, r in BELL if y <= SLIT[0]]
    rows = [(SLIT[0], bell_r(SLIT[0]))] + low + [(1.712, .222), (1.72, .21)]
    rs3 = [ring(bm, y, 0, -.01, r, r * 1.04, 16) for y, r in rows]
    bridge(bm, rs3, True, False)
hard('head__bronze', helm, thick=.012, outward=(0, 1.86, -.01))
def helm_iron(bm):
    # the crack: a jagged black line from the crown down her left brow to the slit
    pts = [(.05, 2.04, .06), (.075, 1.99, .115), (.06, 1.95, .128), (.085, 1.9, .118), (.07, 1.86, .128)]
    pts = [(x, y, math.sqrt(max(bell_r(y) ** 2 - x * x, 0)) * 1.04 - .01 + .006) for x, y, _ in pts]
    tube(bm, pts, [.006, .008, .009, .008, .006], 5)
    # the hanger loops on the crown, risen into horns: the left whole and swept back, the right snapped short
    for s, n, length in ((1, 7, 1.0), (-1, 4, .55)):
        p = []
        for k in range(n):
            t = k / 6
            p.append((s * (.07 + .2 * t + .04 * t * t), 2.07 + .22 * t - .06 * t * t * t, -.03 - .3 * t * t))
        tube(bm, p, [.05 * (1 - .8 * k / 6) for k in range(n)], 7)
        if length < 1: blob(bm, p[-1], .028, (1.2, .6, 1.1), 1)   # the snapped end, ragged
    # rivets round the lip
    for k in range(8):
        a = k / 8 * math.tau + .3
        stud(bm, (math.sin(a) * .23, 1.73, -.01 + math.cos(a) * .24), .013)
hard('head__iron', helm_iron)
hard('head__dark', lambda bm: blob(bm, (0, 1.83, .0), .125, (1.05, .9, 1.0), 2))
soft('head__skin', lambda bm: [blob(bm, (0, 1.69, .045), .075, (1.05, .72, .95), 2),
     tube(bm, [(0, 1.72, -.02), (0, 1.62, -.015), (0, 1.55, -.01)], [.08, .09, .105], 10),
     [blob(bm, (s * .07, 1.62, -.0), .05, (.7, 1.8, .8), 1) for s in (-1, 1)]], 380, voxel=.006)
def teeth(bm):   # a row of bared teeth just under the lip, the upper over the lower
    for k in range(7):
        a = (k - 3) * .21
        x, z = math.sin(a) * .066, .045 + math.cos(a) * .058
        blob(bm, (x, 1.705, z), .011, (.8, 1.25, .6), 1)
        blob(bm, (x * .95, 1.678, z - .004), .01, (.8, 1.1, .6), 1)
hard('head__teeth', teeth)
def hair(bm):   # long black hair spilling from under the bell, a heavy mane down her back and over her shoulders, in matted locks
    r = random.Random(7)
    blob(bm, (0, 1.6, -.17), .2, (1.25, 1.0, .5), 2)                    # the mass at her nape
    for k in range(9):
        a = math.pi * (.4 + 1.2 * k / 8)
        x0, z0 = math.sin(a) * .2, math.cos(a) * .2 - .02
        L = .42 + .16 * r.random()
        tube(bm, [(x0, 1.74, z0), (x0 * 1.25, 1.64, z0 * 1.25 - .03), (x0 * 1.3, 1.74 - L * .7, z0 * 1.3 - .06), (x0 * 1.2, 1.74 - L, z0 * 1.25 - .07)],
             [.06, .055, .04, .012], 6)
soft('head__hair', hair, 520, voxel=.009)

# ==== CHEST: a fighter's torso, bound, scarred, the ring rope across it, the bell shard on her left shoulder ==================
TORSO = [(1.62, 0, .1, .08), (1.58, -.005, .2, .12), (1.53, 0, .3, .16), (1.46, .01, .31, .175), (1.36, .012, .28, .17),
         (1.24, .008, .235, .15), (1.12, 0, .205, .135), (1.0, 0, .21, .14)]
def torso(bm):
    loft(bm, [(y, 0, cz, rx, rz) for y, cz, rx, rz in TORSO], 20, cap=True)
    for s in (-1, 1):
        blob(bm, (s * .11, 1.43, .12), .1, (1.15, .75, .55), 2)          # the pectorals, heavy
        blob(bm, (s * .13, 1.57, -.04), .1, (1.2, .55, .9), 2)            # the trapezius, rising to the neck
        blob(bm, (s * .2, 1.3, -.06), .1, (.6, 1.4, .8), 2)               # the lats, flaring
        for k in range(3): blob(bm, (s * .05, 1.27 - .07 * k, .13), .042, (1.1, .8, .55), 1)   # the belly's blocks
    blob(bm, (0, 1.42, -.13), .12, (1.5, 1.4, .5), 2)                      # the back
soft('chest__skin', torso, 1000, voxel=.0075)
def band(bm):   # her chest bound in a wide wrap, wound round twice, an end hanging
    loft(bm, [(1.49, 0, .012, .33, .2), (1.43, 0, .012, .325, .2), (1.37, 0, .012, .3, .19)], 20, cap=False,
         push=lambda a, y: .035 * abs(math.sin(a * 3 + y * 40)) ** 4)
    tube(bm, [(-.2, 1.4, .17), (-.23, 1.32, .16), (-.22, 1.24, .17)], [.022, .02, .014], 5)
hard('chest__wrap', band, thick=.008, outward=(0, 1.43, 0))
def scars(bm):   # old cuts across the belly and up her right side, pale and raised
    for a, b in (((.1, 1.3, .16), (-.12, 1.2, .16)), ((-.18, 1.33, .14), (-.24, 1.18, .1)), ((.16, 1.18, .15), (.05, 1.11, .16))):
        a, b = Vector(a), Vector(b); m = (a + b) / 2 + Vector((0, 0, .012))
        tube(bm, [tuple(a), tuple(m), tuple(b)], [.004, .009, .004], 5)
hard('chest__scar', scars)
def rope_path(t):   # the ring rope over her left shoulder and down across her to the right hip, on the torso's surface
    p0, p1, p2, p3 = Vector((.2, 1.62, -.06)), Vector((.15, 1.5, .23)), Vector((-.15, 1.2, .2)), Vector((-.26, 1.03, .1))
    u = 1 - t
    return p0 * u ** 3 + p1 * 3 * u * u * t + p2 * 3 * u * t * t + p3 * t ** 3
def ring_rope(bm, part):   # the stripes: red for part 0, white for part 1, a hand's length each
    n = 12
    for k in range(n):
        if k % 2 != part: continue
        t0, t1 = k / n, (k + 1) / n
        tube(bm, [tuple(rope_path(t0 + (t1 - t0) * j / 2)) for j in range(3)], [.03] * 3, 6)
    if part == 0:   # and round her back to close the loop
        tube(bm, [(-.26, 1.03, .1), (-.29, 1.1, -.08), (-.1, 1.35, -.21), (.12, 1.55, -.17), (.2, 1.62, -.06)], [.028] * 5, 6)
hard('chest__rope', lambda bm: ring_rope(bm, 0))
hard('chest__ropew', lambda bm: ring_rope(bm, 1))
def shard_chain(bm):   # the chain that holds the bell shard on: over the shoulder and under the arm
    chain(bm, (.2, 1.62, .08), (.3, 1.66, .02), 2, r=.02, w=.009)
    chain(bm, (.36, 1.4, .1), (.25, 1.38, .17), 2, r=.02, w=.009)
hard('chest__iron', shard_chain)

# ==== SPIN: the wide trousers' waist, the champion's belt and its bronze bell plate ===========================================
hard('spin__cloth', lambda bm: loft(bm, [(1.04, 0, 0, .215, .15), (.9, 0, .005, .25, .18), (.72, 0, 0, .27, .19)], 16, cap=False), thick=.01)
def champ_belt(bm):
    loft(bm, [(1.08, 0, 0, .23, .165), (1.03, 0, .002, .236, .17), (.97, 0, .002, .24, .172), (.93, 0, 0, .236, .168)], 16, cap=False)
hard('spin__belt', champ_belt, thick=.012, outward=(0, 1.0, 0))
def bell_plate(bm):   # the champion's plate: a small bronze bell on the belt's front, rivets each side
    loft(bm, [(1.11, 0, .19, .02, .012), (1.09, 0, .19, .055, .02), (1.03, 0, .195, .06, .022), (.97, 0, .2, .08, .026), (.95, 0, .2, .086, .028)], 12, cap=True)
    for s in (-1, 1): stud(bm, (s * .15, 1.005, .14), .014)
hard('spin__bronze', bell_plate)

# ---- the red waist cloth, front and back, long and frayed ------------------------------------------------------------------
for bone, s, w, seed in (('loinF', 1, .3, 3), ('loinB', -1, .4, 6)):
    hard(f'{bone}__sash', lambda bm, s=s, w=w, seed=seed: sheet(bm, 5, 7, lambda u, v: (
        (u - .5) * w * (1 + .25 * v), .95 - .62 * v, s * (.2 + .06 * v - .25 * ((u - .5) * w) ** 2) + .01 * math.sin(u * 12)), ragged=.1, seed=seed),
        thick=.008, outward=(0, .6, -s * .3))
def tails(bm):   # the belt's knot behind and its two hanging tails
    blob(bm, (0, 1.0, -.19), .035, (1.4, .9, .7), 1)
    for s_ in (-1, 1):
        tube(bm, [(s_ * .02, .99, -.2), (s_ * .07, .86, -.22), (s_ * .09, .7, -.23), (s_ * .085, .58, -.22)], [.02, .018, .014, .008], 5)
hard('loinB__belt', tails)

# ==== ARMS: huge, bare; scarred; forearms and knuckles wrapped; iron fetters at the wrists; the bell shard on the left =========
for s, n in ((1, 'L'), (-1, 'R')):
    x = s * SX
    def upper(bm, x=x, s=s):
        blob(bm, (x + s * .02, 1.53, 0), .12, (1.1, .95, 1.05), 2)                  # the deltoid, round and big
        tube(bm, [(x, 1.55, 0), (x, 1.42, .004), (x, EL + .03, 0)], [.1, .095, .072], 10)
        blob(bm, (x, 1.39, .045), .068, (.85, 1.6, .8), 2)                       # the biceps
        blob(bm, (x + s * .015, 1.4, -.045), .07, (.9, 1.7, .8), 2)              # the triceps
    soft(f'arm{n}__skin', upper, 560, voxel=.0065)
    def fore(bm, x=x, s=s):
        tube(bm, [(x, EL + .03, 0), (x, EL - .09, .01), (x, WR + .1, .004), (x, WR + .02, 0)], [.08, .084, .06, .052], 10)
        blob(bm, (x - s * .01, EL - .08, .02), .062, (.95, 1.7, .85), 2)         # the forearm's swell
        # the fist, big as a bell's mouth: knuckles, four fingers rolled under, the thumb across
        blob(bm, (x + s * .03, WR - .035, 0), .075, (.66, 1.0, 1.15), 2)
        for zf in (-.05, -.017, .017, .05):
            tube(bm, [(x + s * .045, WR - .04, zf), (x + s * .035, WR - .108, zf * 1.1), (x - s * .035, WR - .114, zf * 1.1), (x - s * .06, WR - .05, zf)],
                 [.023, .022, .021, .02], 6)
        tube(bm, [(x + s * .026, WR - .01, .072), (x - s * .02, WR - .002, .086), (x - s * .058, WR - .018, .076)], [.022, .021, .019], 6)
    soft(f'elbow{n}__skin', fore, 600, voxel=.0058)
    def wraps(bm, x=x, s=s):   # the fighter's wraps from mid-forearm over the knuckles
        loft(bm, [(EL - .14, x, .008, .07, .07), (WR + .14, x, .004, .062, .062), (WR + .05, x, 0, .056, .056)], 10, cap=False,
             push=lambda a, y: .07 * abs(math.sin(a * 2 + y * 55)) ** 6)
        loft(bm, [(WR - .06, x + s * .0, 0, .076, .094), (WR - .11, x - s * .005, 0, .07, .09)], 10, cap=False)
    hard(f'elbow{n}__wrap', wraps, thick=.006, outward=lambda c, x=x: Vector((x, c.y, 0)))
    def fetter(bm, x=x, s=s):
        loft(bm, [(WR + .13, x, .002, .078, .078), (WR + .115, x, .002, .086, .086), (WR + .06, x, .002, .086, .086), (WR + .045, x, .002, .078, .078)], 12, cap=False)
        loft(bm, [(WR + .115, x, .002, .07, .07), (WR + .06, x, .002, .07, .07)], 12, cap=False)
        for k in range(4):
            a = k / 4 * math.tau + .4
            stud(bm, (x + math.sin(a) * .088, WR + .088, .002 + math.cos(a) * .088), .012)
        if s < 0:
            chain(bm, (x + .07, WR + .08, -.02), (x + .11, WR + .0, -.05), 2, broken=True)
    hard(f'elbow{n}__iron', fetter)
def shard(bm):   # a piece of the old bell's lip as her left pauldron: a curved bronze plate, cracked at its edge
    shell(bm, (SX + .02, 1.5, 0), .16, .15, .16, -.15, 1.3, math.pi / 2 - 1.55, math.pi / 2 + 1.55, nu=12, nv=6,
          warp=lambda p, a, e: (p.x, p.y + (.025 * math.sin(a * 7) if e < 0 else 0), p.z))
hard('armL__bronze', shard, thick=.014, outward=(SX, 1.45, 0))
hard('armR__scar', lambda bm: [tube(bm, [(-SX - .07, 1.47, .02), (-SX - .07, 1.4, .05), (-SX - .05, 1.33, .07)], [.004, .009, .004], 5),
     tube(bm, [(-SX - .03, 1.5, .08), (-SX + .02, 1.46, .085)], [.006, .004], 5)])

# ---- the broken chain trailing from her left fetter (its own bone, chainL at (.45, 1.03, 0)) -----------------------------------
hard('chainL__iron', lambda bm: chain(bm, (.45, 1.03, 0), (.45, .25, 0), 8, r=.033, w=.015, broken=True))

# ==== LEGS: wide indigo trousers to the shin, bound with wraps; bare feet; fetters at the ankles =================================
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .14
    def thigh(bm, hx=hx, s=s):
        loft(bm, [(1.0, hx * .9, 0, .15, .16), (.82, hx * 1.05, .01, .16, .165), (.62, hx * 1.08, .015, .15, .15), (.47, hx * 1.02, .02, .13, .13)], 12, cap=False,
             push=lambda a, y: .06 * math.sin(a * 4 + y * 18) * (1 - y))
    hard(f'leg{n}__cloth', thigh, thick=.01, outward=(hx, .7, 0))
    def shin_cloth(bm, hx=hx, s=s):   # the trousers billowing over the knee, gathered at the wraps
        loft(bm, [(.5, hx, .02, .13, .135), (.4, hx, .01, .14, .14), (.3, hx, 0, .11, .11), (.24, hx, -.005, .075, .075)], 12, cap=False,
             push=lambda a, y: .05 * math.sin(a * 5 + y * 30))
    hard(f'knee{n}__cloth', shin_cloth, thick=.01, outward=(hx, .38, 0))
    def foot(bm, hx=hx, s=s):
        tube(bm, [(hx, .26, -.005), (hx, .16, -.008), (hx, .09, -.01)], [.06, .052, .046], 8)
        blob(bm, (hx, .05, .07), .075, (.95, .55, 1.8), 2)                                # the foot, broad
        blob(bm, (hx, .06, -.04), .062, (.85, .9, .9), 2)                             # the heel
        for k in range(5):
            tz = .2 - .006 * abs(k - 1); tx = hx - s * (-.044 + .022 * k)
            blob(bm, (tx, .03, tz), .019 - .002 * k, (1.0, .8, 1.3), 1)
    soft(f'knee{n}__skin', foot, 520, voxel=.0065)
    def rags(bm, hx=hx, s=s):
        loft(bm, [(.27, hx, -.004, .078, .078), (.2, hx, -.006, .066, .066), (.15, hx, -.008, .06, .06)], 10, cap=False,
             push=lambda a, y: .08 * abs(math.sin(a * 2 + y * 60)) ** 6)
        loft(bm, [(.085, hx, .04, .066, .07), (.055, hx, .045, .066, .072)], 9, cap=False)
    hard(f'knee{n}__wrap', rags, thick=.006, outward=lambda c, hx=hx: Vector((hx, c.y, 0)))
    def anklet(bm, hx=hx, s=s):
        loft(bm, [(.15, hx, -.008, .066, .066), (.135, hx, -.008, .074, .074), (.105, hx, -.008, .074, .074), (.09, hx, -.008, .066, .066)], 12, cap=False)
        loft(bm, [(.135, hx, -.008, .06, .06), (.105, hx, -.008, .06, .06)], 12, cap=False)
        chain(bm, (hx + s * .07, .11, -.01), (hx + s * .12, .03, -.07), 2, r=.024, w=.011, broken=True)
    hard(f'knee{n}__iron', anklet)

# ==== THE CLAPPER (on the weapon bone): the long iron shaft, the heavy ball worn bright, its eye on a chain to her wrist ============
BX, BY = -SX, WR - .045
def shaft(bm):
    tube(bm, [(BX, BY, -.14), (BX, BY, .2), (BX, BY, .6), (BX, BY, .86)], [.03, .032, .038, .046], 8)
    p = arc((BX, BY, -.2), (.06, .05), 0, math.tau, 14, 'zy'); tube(bm, p, [.016] * len(p), 6)
    rows = [(.86, .046), (.92, .088), (.99, .128), (1.03, .14)]
    rings = [[bm.verts.new(G(BX + math.sin(k / 14 * math.tau) * r, BY + math.cos(k / 14 * math.tau) * r, z)) for k in range(14)] for z, r in rows]
    figure_lib.bridge(bm, rings, True, False)
    rows2 = [(1.12, .14), (1.18, .118), (1.24, .076), (1.3, .05), (1.4, .044), (1.44, .058), (1.47, .032)]
    rings2 = [[bm.verts.new(G(BX + math.sin(k / 14 * math.tau) * r, BY + math.cos(k / 14 * math.tau) * r, z)) for k in range(14)] for z, r in rows2]
    figure_lib.bridge(bm, rings2, True, False)
    bm.faces.new(rings[0]); bm.faces.new(list(reversed(rings2[-1])))
    for z in (.34, .7):
        tube(bm, [(BX, BY, z - .016), (BX, BY, z + .016)], [.048, .048], 8)
    for k in range(6):   # iron studs hammered round the ball's shoulder
        a = k / 6 * math.tau
        stud(bm, (BX + math.sin(a) * .118, BY + math.cos(a) * .118, .96), .02)
hard('weapon__iron', shaft)
def struck(bm):
    rows = [(1.03, .142), (1.07, .15), (1.12, .142)]
    rings = [[bm.verts.new(G(BX + math.sin(k / 14 * math.tau) * r, BY + math.cos(k / 14 * math.tau) * r, z)) for k in range(14)] for z, r in rows]
    figure_lib.bridge(bm, rings, True, False)
hard('weapon__struck', struck)
def eye_chain(bm):
    chain(bm, (BX, BY - .03, -.24), (BX - .02, BY - .1, -.12), 2)
    chain(bm, (BX - .02, BY - .1, -.12), (BX - .03, BY + .02, -.04), 2)
hard('weapon__iron.1', eye_chain)
hard('weapon__wrap', lambda bm: tube(bm, [(BX, BY, -.1), (BX, BY, .3)], [.04, .04], 8))

result = tally()
