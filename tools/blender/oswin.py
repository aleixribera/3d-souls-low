# Oswin, the Carnival King (STORY.md villain 10, the Confetti Key; pass 296): a deposed king who crowned himself again on
# the island that throws the biggest carnival on the sea. Built as a parade giant gone wrong, at an Elden Ring boss's
# weight (Aleix, 2026-12-04: "make them scary like the old elden ring bosses"): a porcelain carnival mask with a fixed
# painted grin where his face should be, a crooked tin-gold crown too tall for him, a great pleated ruff, puffed and
# slashed magenta sleeves, a paunch in a quilted doublet, white mime's gloves, striped hose, curled shoes, and a royal
# mantle of magenta velvet with an ermine collar and gold tassels. His sceptre is a firework: a gold staff wound in red,
# topped by a crowned cage holding a bundle of rockets, their fuses lit.
# One rigid mesh per game bone (js/rig.js skeleton at scale 1, MODEL_DEFS.oswinFirstCrown), named oswin:<bone>__<slot>[.n].
# The game scales him 2.2x (bulk 1.3), about 4.7 m. Rest pose: upright, arms hanging. Game axes (x = his left, y up,
# z forward), through G(). Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0); arms
# at x +-.42, y 1.55, elbows y 1.25, wrists .95; hips x +-.15, y .90, knees .45. The sceptre is baked on the `weapon` bone
# (origin the right wrist, its staff along +z through the fist). Model bones: loinF (0, .93, .2), loinB (0, .93, -.2), and
# the mantle's chain capeA (0, 1.58, -.28), capeB (0, 1.14, -.32), capeC (0, .70, -.35).
# Boss budget: about 15,000.
import sys, math, random
sys.path.insert(0, r"C:/Users/Aleix/Documents/CLAUDE/3d-souls-low/tools/blender")
import importlib, snow_lib, figure_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob
from figure_lib import *
import bpy, bmesh
from mathutils import Vector

begin({'mask': (0.92, 0.9, 0.86), 'paint': (0.75, 0.05, 0.12), 'dark': (0.07, 0.04, 0.07), 'ribbon': (0.22, 0.07, 0.3),
       'gold': (0.85, 0.65, 0.2), 'robe': (0.8, 0.08, 0.42), 'doublet': (0.17, 0.07, 0.22), 'ruff': (0.9, 0.87, 0.8),
       'glove': (0.88, 0.86, 0.82), 'rocket': (0.85, 0.1, 0.1), 'spark': (1.0, 0.8, 0.3), 'grin': (1.0, 0.6, 0.15), 'burn': (1.0, 0.3, 0.7)}, prefix='oswin:')

SX, EL, WR = .42, 1.25, .95

def arcpts(c, r, a0, a1, n):
    return [(c[0] + math.sin(a0 + (a1 - a0) * k / n) * r[0], c[1], c[2] + math.cos(a0 + (a1 - a0) * k / n) * r[1]) for k in range(n + 1)]

def line(bm, pts, r=.004, sides=4):
    tube(bm, pts, [r] * len(pts), sides)

# ==== HEAD: the mask, the mane of ribbons, the crooked crown =============================================================
# The mask's face: a long ellipsoid (centre HC, radii HR) with a jutting chin; features sit on its surface (face_z).
HC, HR = (0, 1.875, .0), (.106, .138, .114)
def face_z(x, y, out=.0):
    u = 1 - (x / HR[0]) ** 2 - ((y - HC[1]) / HR[1]) ** 2
    return HC[2] + HR[2] * math.sqrt(max(u, .02)) + out
def mask(bm):
    blob(bm, HC, 1.0, (HR[0], HR[1], HR[2]), 3)
    blob(bm, (0, 1.765, .035), .062, (1.0, .95, 1.05), 3)            # the long chin, jutting
    blob(bm, (0, 1.83, .1), .018, (.75, 2.4, 1.6), 2)                # the nose, long and pointed down
    blob(bm, (0, 1.80, .122), .012, (.8, 1.2, 1.3), 1)               # its hooked tip
    for s in (-1, 1):
        blob(bm, (s * .06, 1.815, .07), .03, (1.0, .7, .7), 2)       # the cheeks, high and round
        blob(bm, (s * .045, 1.905, .085), .028, (1.2, .45, .6), 2)   # the brow, arched in a fixed surprise
    tube(bm, [(0, 1.76, -.03), (0, 1.66, -.02), (0, 1.58, -.01)], [.06, .062, .07], 10)   # the neck
soft('head__mask', mask, 1150, voxel=.005)
def grin_y(x): return 1.778 + .5 * x * x + .02 * (abs(x) / .075) ** 4
def paint(bm):   # the painted face: crimson lips round the grin, diamonds through the eyes, rouge, one tear down the left
    n = 16; pts_up, pts_dn = [], []
    for k in range(n + 1):
        x = -.078 + .156 * k / n; y = grin_y(x)
        pts_up.append((x, y + .011 - .006 * (abs(x) / .078) ** 2, face_z(x, y, .006)))
        pts_dn.append((x, y - .013 + .008 * (abs(x) / .078) ** 2, face_z(x, y - .012, .006)))
    tube(bm, pts_up, [.0045] * len(pts_up), 5); tube(bm, pts_dn, [.006] * len(pts_dn), 5)
    for s in (-1, 1):
        ex = s * .04
        blob(bm, (ex, 1.868, face_z(ex, 1.868, -.004)), 1.0, (.016, .05, .01), 1)          # the diamond through the eye
        blob(bm, (s * .066, 1.805, face_z(s * .066, 1.805, -.002)), 1.0, (.019, .016, .012), 1)   # rouge
    line(bm, [(.044, 1.84, face_z(.044, 1.84, .003)), (.048, 1.8, face_z(.048, 1.8, .004)), (.05, 1.77, face_z(.05, 1.77, .004))], .0035)
hard('head__paint', paint)
def dark(bm):    # the black: the grin cut deep, the eyes' hollows, the crack across the mask, his shaved brow lines
    n = 18; pts = []
    for k in range(n + 1):
        x = -.072 + .144 * k / n; y = grin_y(x) - .001
        pts.append((x, y, face_z(x, y, .0)))
    for s in (-1, 1):
        ex = s * .04
        blob(bm, (ex, 1.866, face_z(ex, 1.866, -.006)), 1.0, (.024, .011, .012), 2)        # almond eye holes
        line(bm, [(s * .02, 1.905, face_z(.02, 1.905, .008)), (s * .05, 1.918, face_z(.05, 1.918, .006)), (s * .075, 1.905, face_z(.075, 1.905, .002))], .0035)
    line(bm, [(-.09, 1.96, face_z(.09, 1.96, .0)), (-.06, 1.93, face_z(.06, 1.93, .002)), (-.064, 1.9, face_z(.064, 1.9, .002)),
              (-.03, 1.86, face_z(.03, 1.86, .002)), (-.034, 1.83, face_z(.034, 1.83, .002))], .0028)   # the crack
hard('head__dark', dark)
def grin(bm):    # the grin cut deep through the mask, lit from inside like a lantern: it reads from across the arena
    n = 18; pts = []
    for k in range(n + 1):
        x = -.072 + .144 * k / n; y = grin_y(x) - .001
        pts.append((x, y, face_z(x, y, .0)))
    tube(bm, pts, [.004] + [.0095 - .0045 * (abs(-.072 + .144 * k / n) / .072) ** 2 for k in range(1, n)] + [.004], 6)
hard('head__grin', grin)
def teeth(bm):   # the grin's teeth, small square pegs, painted white on the black
    for k in range(11):
        x = -.05 + .1 * k / 10; y = grin_y(x) - .001
        blob(bm, (x, y, face_z(x, y, .006)), 1.0, (.0045, .006, .004), 1)
hard('head__ruff', teeth)
def mane(bm):    # a mane of ribbons from under the crown down his back, dark violet
    for k in range(13):
        a = (k - 6) / 6 * 1.9; x = math.sin(a) * .1; z = -.02 + math.cos(a) * .08
        ln = .3 + .12 * ((k * 5) % 3) / 2
        p0 = (x, 1.95, z - .02); p1 = (x * 1.35, 1.82, z - .08); p2 = (x * 1.6, 1.95 - ln, z - .14)
        tube(bm, [p0, p1, p2], [.022, .02, .012], 5)
    shell(bm, (0, 1.89, -.02), .108, .12, .112, -.1, 1.3, 1.9, math.tau - 1.9, nu=12, nv=6)
soft('head__ribbon', mane, 560, voxel=.0055)
TILT = .17   # the crown sits crooked, down on his right
def tilt(p):
    x, y, z = p; c, s = math.cos(TILT), math.sin(TILT); y0 = 1.99
    return (x * c + (y - y0) * s, y0 - x * s + (y - y0) * c, z)
def crown(bm):   # tin and old gold, too tall for him: a band, nine uneven tines, each tipped with a bead
    rows = [(1.97, -.01, .116, .124), (2.045, -.01, .124, .132)]
    rings = [[bm.verts.new(G(*tilt((math.sin(k / 28 * math.tau) * rx, y, cz + math.cos(k / 28 * math.tau) * rz)))) for k in range(28)] for (y, cz, rx, rz) in rows]
    for k in range(28):
        j = (k + 1) % 28; bm.faces.new((rings[0][k], rings[0][j], rings[1][j], rings[1][k]))
    loft_pts = [[tilt((math.sin(k / 24 * math.tau) * (.12 + .004 * t), 1.975 + .07 * t, -.01 + math.cos(k / 24 * math.tau) * (.127 + .004 * t))) for k in range(25)] for t in (0, 1)]
    for t in range(2): tube(bm, loft_pts[t], [.009] * 25, 5)
    H = (.2, .13, .27, .16, .34, .15, .24, .12, .19)
    for k in range(9):
        a = (k - 4) / 4 * 2.6; h = H[k]; bend = .03 * ((k % 3) - 1)
        cx, cz = math.sin(a) * .125, -.01 + math.cos(a) * .132
        ox, oz = math.sin(a) * .05, math.cos(a) * .05
        pts = [tilt((cx, 2.03, cz)), tilt((cx + ox * .5 + bend, 2.04 + h * .55, cz + oz * .5)), tilt((cx + ox + bend * 2, 2.04 + h, cz + oz))]
        tube(bm, pts, [.02, .012, .003], 5)
        blob(bm, tilt((cx + ox + bend * 2, 2.04 + h + .01, cz + oz)), .014, (1, 1, 1), 1)
hard('head__gold', crown)
def jewels(bm):  # paste jewels in the band that glow like lit fuses
    for k in range(5):
        a = (k - 2) / 2 * 1.5
        blob(bm, tilt((math.sin(a) * .132, 2.005, -.01 + math.cos(a) * .14)), .016 if k != 2 else .024, (1, 1.2, .55), 1)
hard('head__spark', jewels)

# ==== CHEST: a paunch in a quilted doublet, gold buttons and a sash; the ruff; the ermine collar ==========================
TORSO = [(1.62, -.01, .09, .08), (1.58, -.01, .21, .14), (1.5, 0, .3, .19), (1.38, .02, .3, .22), (1.24, .04, .29, .24),
         (1.1, .03, .26, .22), (1.0, .01, .24, .19)]
def lerp_rows(rows, y):
    if y >= rows[0][0]: return rows[0][1:]
    for r0, r1 in zip(rows, rows[1:]):
        if r1[0] <= y <= r0[0]:
            f = (y - r0[0]) / (r1[0] - r0[0]); return tuple(a + (b - a) * f for a, b in zip(r0[1:], r1[1:]))
    return rows[-1][1:]
def body_at(a, y, out=0.0):
    cz, rx, rz = lerp_rows(TORSO, y); return (math.sin(a) * (rx + out), y, cz + math.cos(a) * (rz + out))
hard('chest__doublet', lambda bm: loft(bm, [(y, 0, cz, rx, rz) for y, cz, rx, rz in TORSO], 28, cap=False,
     push=lambda a, yy: .035 * max(0, math.cos(a * 7)) * max(0, math.sin((yy - 1.0) * 30)) ** 2 * .5))
def chest_gold(bm):   # buttons down the paunch, a sash from his left shoulder to his right hip, a sun-medallion grinning
    for k in range(5):
        y = 1.48 - k * .09; p = body_at(0, y, .012); blob(bm, p, .016, (1, 1, .6), 1)
    pts = []
    for k in range(9):
        f = k / 8; y = 1.55 - .5 * f; a = .9 - 1.8 * f + .25 * math.sin(f * math.pi)
        pts.append(body_at(a, y, .02))
    tube(bm, pts, [.03] * len(pts), 6)
    for y in (1.02,):
        p = [body_at(k / 18 * math.tau, y, .012) for k in range(19)]; tube(bm, p, [.016] * len(p), 5)
    c = body_at(-.55, 1.38, .03)
    tube(bm, [(c[0], c[1], c[2] - .02), (c[0], c[1], c[2] + .014)], [.05, .046], 16)
    for k in range(10):
        a = k / 10 * math.tau
        tube(bm, [(c[0] + math.sin(a) * .045, c[1] + math.cos(a) * .045, c[2] + .008), (c[0] + math.sin(a) * .075, c[1] + math.cos(a) * .075, c[2])], [.01, .002], 4)
hard('chest__gold', chest_gold)
def ruff(bm):    # a great pleated millstone ruff
    rows = [(1.71, 0, 0, .085, .085), (1.735, 0, .0, .2, .19), (1.72, 0, 0, .29, .27), (1.69, 0, 0, .32, .3), (1.645, 0, 0, .3, .28), (1.615, 0, 0, .2, .19), (1.61, 0, 0, .085, .085)]
    loft(bm, rows, 56, cap=False, push=lambda a, yy: (.14 if yy < 1.725 and yy > 1.62 else .05) * math.cos(a * 28))
hard('chest__ruff', ruff, smooth=False)
def ermine(bm):  # the mantle's collar of ermine over his shoulders, white, behind the ruff
    loft(bm, [(1.62, 0, -.04, .3, .23), (1.55, 0, -.05, .4, .27), (1.46, 0, -.06, .41, .28)], 26, cap=False, a0=1.15, a1=math.tau - 1.15)
hard('chest__ruff.1', ermine, thick=.03, outward=(0, 1.3, .05))
def ermine_spots(bm):
    r = random.Random(4)
    for k in range(9):
        a = 1.3 + (math.tau - 2.6) * k / 8; y = 1.5 + .06 * (k % 2)
        cz, rx, rz = 0 - .05, .4, .275
        p = (math.sin(a) * (rx + .012), y, cz + math.cos(a) * (rz + .012))
        blob(bm, p, .013, (1, 2.2, 1), 1)
hard('chest__dark', ermine_spots)
MANTLE_TOP = [(1.6, -.08, .34, .22), (1.5, -.09, .4, .26), (1.36, -.1, .37, .26)]
hard('chest__robe', lambda bm: loft(bm, [(y, 0, cz, rx, rz) for y, cz, rx, rz in MANTLE_TOP], 22, cap=False, a0=1.2, a1=math.tau - 1.2),
     thick=.014, outward=(0, 1.4, .1))
def chest_burn(bm):   # the uncrowned phase: firework fuses burning down his doublet
    for p in ([(1.5, .5), (1.42, .3), (1.34, .45), (1.25, .25), (1.15, .4)], [(1.48, -.35), (1.38, -.55), (1.3, -.3), (1.2, -.5)]):
        line(bm, [body_at(a, y, .018) for y, a in p], .005)
hard('chest__burn', chest_burn)

# ==== SPIN: the doublet's skirt, the belt; pennant tabs front and back, magenta and gold ===============================
hard('spin__doublet', lambda bm: loft(bm, [(1.05, 0, .01, .24, .19), (.9, 0, .01, .27, .21), (.76, 0, 0, .29, .22)], 22, cap=False))
hard('spin__gold', lambda bm: loft(bm, [(1.08, 0, .01, .25, .2), (1.0, 0, .01, .255, .205)], 24, cap=False), thick=.01, outward=(0, 1.04, 0))
def tab_at(s, u, v, w):
    x = (u - .5) * w * (1 + .35 * v)
    return (x, .98 - .5 * v, s * (.215 + .06 * v - .35 * x * x))
for bone, s in (('loinF', 1), ('loinB', -1)):
    def strips(bm, s=s):   # heavy magenta tabs, torn at their ends
        n = 6
        for k in range(n):
            u0, u1 = (k + .03) / n, (k + .97) / n
            ln = 1.0 + .12 * ((k * 7) % 3) / 2
            sheet(bm, 2, 4, lambda u, v, u0=u0, u1=u1, ln=ln: tab_at(s, u0 + (u1 - u0) * u, v * ln, .52), ragged=.07, seed=k + 3)
    hard(f'{bone}__robe', strips, thick=.01, outward=(0, .7, -s * .2))
    def studs(bm, s=s):    # a gold stud at the head of each tab
        for k in range(6):
            p = tab_at(s, (k + .5) / 6, .08, .52); blob(bm, (p[0], p[1], p[2] + s * .012), .016, (1, 1, .6), 1)
    hard(f'{bone}__gold', studs)

# ==== the mantle: magenta velvet to the floor, a gold hem band, tassels =================================================
TOP, HEM = 1.56, .06
def mantle_at(u, v):
    y = TOP + (HEM - TOP) * v; w = .78 + .5 * v ** .8; x = (u - .5) * w
    bow = (.22 - .03 * v) * (1 - math.cos((u - .5) * math.pi))
    return (x, y, -.3 - .2 * v ** 1.1 + bow + .11 * math.sin(u * 17 + v * 2.5) * (.2 + v ** .7))
SEGS = [('capeA', 1.58), ('capeB', 1.14), ('capeC', .70)]
def v_of(y): return (TOP - y) / (TOP - HEM)
for i, (bone, y0) in enumerate(SEGS):
    v0 = 0 if i == 0 else v_of(y0); v1 = v_of(SEGS[i + 1][1]) if i < 2 else 1.0
    hard(f'{bone}__robe', lambda bm, v0=v0, v1=v1, i=i: sheet(bm, 18, 3 if i < 2 else 4, lambda u, v: mantle_at(u, v0 + (v1 - v0) * v),
         ragged=.14 if i == 2 else 0, seed=7), thick=.012, outward=(0, .9, .2))
def hem(bm):
    pts = [mantle_at(k / 20, .955) for k in range(21)]
    tube(bm, [(x, y, z - .012) for x, y, z in pts], [.014] * len(pts), 5)
    for k in range(9):   # tassels
        x, y, z = mantle_at((k + .5) / 9, .97)
        tube(bm, [(x, y, z - .01), (x, y - .07, z - .015)], [.012, .02], 6)
    for u in (.012, .988):
        pts = [mantle_at(u, v_of(.70) + (.95 - v_of(.70)) * k / 4) for k in range(5)]
        tube(bm, [(x, y, z - .008) for x, y, z in pts], [.022] * 5, 5)
hard('capeC__gold', hem)
def edges(bm, v0, v1):   # gold borders down both edges of the mantle
    for u in (.012, .988):
        pts = [mantle_at(u, v0 + (v1 - v0) * k / 4) for k in range(5)]
        tube(bm, [(x, y, z - .008) for x, y, z in pts], [.022] * 5, 5)
for i, (bone, y0) in enumerate(SEGS):
    v0 = 0 if i == 0 else v_of(y0); v1 = v_of(SEGS[i + 1][1]) if i < 2 else .95
    if i < 2: hard(f'{bone}__gold', lambda bm, v0=v0, v1=v1: edges(bm, v0, v1))

# ==== ARMS: puffed, slashed magenta sleeves at the shoulder; the doublet's sleeve; long white gloves ======================
for s, n in ((1, 'L'), (-1, 'R')):
    x = s * SX
    def puff(bm, x=x, s=s):
        for k in range(5):   # five lobes, the slashes between them dark
            a = k / 5 * math.tau + .3
            blob(bm, (x + s * .02 + math.sin(a) * .07, 1.47, math.cos(a) * .07), .1, (1, 1.25, 1), 2)
        blob(bm, (x + s * .03, 1.5, 0), .13, (1.05, 1.0, 1.0), 2)
    soft(f'arm{n}__robe', puff, 440, voxel=.008)
    def slashes(bm, x=x, s=s):
        for k in range(5):
            a = k / 5 * math.tau + .3 + math.pi / 5
            p = lambda y, r: (x + s * .02 + math.sin(a) * r, y, math.cos(a) * r)
            tube(bm, [p(1.6, .13), p(1.5, .165), p(1.38, .12)], [.012, .016, .01], 5)
    hard(f'arm{n}__doublet', lambda bm, x=x: loft(bm, [(1.42, x, 0, .08, .08), (1.32, x, .004, .074, .074), (EL - .01, x, 0, .068, .068)], 12, cap=True))
    hard(f'arm{n}__ribbon', slashes)
    def bands(bm, x=x, s=s):
        for y in (1.36,):
            p = arcpts((x, y, .002), (.096, .094), 0, math.tau, 16); tube(bm, p, [.015] * len(p), 5)
    hard(f'arm{n}__gold', bands)
    hard(f'elbow{n}__glove', lambda bm, x=x: loft(bm, [(EL + .03, x, 0, .09, .09), (EL - .06, x, .006, .082, .082), (EL - .12, x, .006, .066, .066),
         (WR + .1, x, .004, .056, .056), (WR + .02, x, 0, .053, .05)], 14, cap=False))
    def cuff(bm, x=x):
        loft(bm, [(EL + .06, x, 0, .115, .115), (EL - .03, x, .004, .085, .085)], 16, cap=False)
    hard(f'elbow{n}__gold', cuff, thick=.008, outward=(x, EL, 0))
    def hand(bm, x=x, s=s):
        if s < 0:   # the right: a great gloved fist round the staff
            blob(bm, (x + s * .03, WR - .035, 0), .068, (.62, 1.0, 1.15), 2)
            for zf in (-.045, -.015, .015, .045):
                tube(bm, [(x + s * .045, WR - .04, zf), (x + s * .035, WR - .1, zf * 1.1), (x - s * .035, WR - .105, zf * 1.1), (x - s * .056, WR - .05, zf)],
                     [.022, .021, .02, .018], 6)
            tube(bm, [(x + s * .024, WR - .01, .066), (x - s * .02, WR, .08), (x - s * .054, WR - .02, .07)], [.021, .019, .017], 6)
        else:       # the left: long fingers spread, too long, held out as if to bless or to take hold
            blob(bm, (x, WR - .05, .006), .06, (.55, 1.1, 1.05), 2)
            for k, zf in enumerate((-.04, -.014, .012, .038)):
                ln = (.13, .15, .14, .11)[k]
                tube(bm, [(x, WR - .09, zf), (x + .012, WR - .09 - ln * .55, zf * 1.25 + .015), (x + .035, WR - .09 - ln, zf * 1.4 + .04)], [.016, .013, .008], 6)
            tube(bm, [(x - .01, WR - .045, .05), (x + .0, WR - .1, .085), (x + .02, WR - .14, .1)], [.017, .013, .008], 6)
        tube(bm, [(x, WR + .04, 0), (x, WR - .02, 0)], [.054, .056], 10)
    soft(f'elbow{n}__glove.1', hand, 480, voxel=.006)
    def seams(bm, x=x, s=s):   # the uncrowned phase: lit fuses spiralling up the gloves
        for k, ph in enumerate((0, 2.1, 4.2)):
            pts = []
            for j in range(7):
                f = j / 6; y = EL - .02 - f * (EL - WR + .08)
                a = ph + f * 2.2; r = (.088 if y > EL - .1 else .062) + .006
                pts.append((x + math.sin(a) * r, y, math.cos(a) * r))
            line(bm, pts, .0045)
    hard(f'elbow{n}__burn', seams)
    if s > 0:
        def claws(bm, x=x):   # the left glove torn at its fingertips: long black nails
            for k, zf in enumerate((-.04, -.014, .012, .038)):
                ln = (.13, .15, .14, .11)[k]; tip = (x + .035, WR - .09 - ln, zf * 1.4 + .04)
                tube(bm, [tip, (tip[0] + .012, tip[1] - .045, tip[2] + .02)], [.009, .002], 5)
            tube(bm, [(x + .02, WR - .14, .1), (x + .03, WR - .18, .115)], [.009, .002], 5)
        hard(f'elbow{n}__dark', claws)
        def drape(bm, x=x):   # (asymmetry) a torn fold of the mantle thrown over his left shoulder, down over the arm
            def at(u, v):
                a = -1.2 + 2.6 * u; r = .17 + .04 * v
                return (x + .02 + math.sin(a) * r * .9, 1.66 - .62 * v, math.cos(a) * r + .03 * math.sin(u * 9))
            sheet(bm, 10, 4, at, ragged=.12, seed=11)
        hard(f'arm{n}__robe.1', drape, thick=.012, outward=(x, 1.4, 0))

# ==== LEGS: striped hose, a gold garter, long curled shoes ==============================================================
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .15
    hard(f'leg{n}__doublet', lambda bm, hx=hx: loft(bm, [(.98, hx, -.01, .15, .14), (.74, hx * 1.05, 0, .125, .12), (.47, hx, .01, .085, .085)], 12, cap=True))
    def stripes(bm, hx=hx, s=s):   # red stripes wound round the shin
        for k in range(3):
            y = .41 - k * .1
            loft(bm, [(y + .025, hx, .006, .086 - .006 * k, .086 - .006 * k), (y - .025, hx, .006, .083 - .006 * k, .083 - .006 * k)], 10, cap=False)
    hard(f'knee{n}__robe', stripes, thick=.004, outward=lambda c, hx=hx: (hx, c.y, .004))
    hard(f'knee{n}__doublet', lambda bm, hx=hx: loft(bm, [(.5, hx, .01, .085, .085), (.3, hx, 0, .078, .078), (.12, hx, -.006, .062, .064)], 12, cap=False))
    hard(f'knee{n}__gold', lambda bm, hx=hx: [tube(bm, arcpts((hx, .47, .01), (.09, .09), 0, math.tau, 14), [.013] * 15, 5),
                                              blob(bm, (hx, .135, .285), .018, (1, 1, 1), 1)])
    def shoe(bm, hx=hx):   # long and pointed, the toe curled up and back
        blob(bm, (hx, .06, .05), .07, (.8, .65, 1.5), 2)
        tube(bm, [(hx, .05, .1), (hx, .05, .18), (hx, .07, .26), (hx, .11, .3), (hx, .13, .28)], [.05, .038, .024, .013, .006], 8)
        tube(bm, [(hx, .14, -.01), (hx, .07, .0)], [.055, .06], 10)
    soft(f'knee{n}__dark', shoe, 360, voxel=.008)

# ==== THE FIREWORK SCEPTRE (on the weapon bone): a gold staff wound in red, a crowned cage of rockets ====================
BX, BY = -SX, WR - .045
Z0, ZH = -.62, .62           # the butt; where the head's cage begins
def staff(bm):
    tube(bm, [(BX, BY, Z0 + .04), (BX, BY, .2), (BX, BY, ZH + .02)], [.028, .026, .03], 8)
    for z in (Z0 + .08, -.15, .28, ZH - .02):
        tube(bm, [(BX, BY, z - .02), (BX, BY, z + .02)], [.036, .036], 10)
    blob(bm, (BX, BY, Z0 - .01), .05, (1, 1, 1.1), 2)                 # the orb at the butt
    # the crowned cage: a ring at its foot and its top, eight curved bars swelling round the rockets, a crown on top
    for z, r in ((ZH + .02, .07), (ZH + .5, .1)):
        p = [(BX + math.sin(k / 16 * math.tau) * r, BY + math.cos(k / 16 * math.tau) * r, z) for k in range(17)]
        tube(bm, p, [.012] * len(p), 5)
    for k in range(6):
        a = k / 6 * math.tau
        tube(bm, [(BX + math.sin(a) * r, BY + math.cos(a) * r, z) for r, z in ((.07, ZH + .02), (.17, ZH + .18), (.18, ZH + .34), (.1, ZH + .5))], [.011] * 4, 5)
    for k in range(7):   # the crown's tines round the top ring
        a = k / 7 * math.tau
        tube(bm, [(BX + math.sin(a) * .1, BY + math.cos(a) * .1, ZH + .5), (BX + math.sin(a) * .13, BY + math.cos(a) * .13, ZH + .6)], [.014, .003], 5)
hard('weapon__gold', staff)
def rockets(bm):   # five rockets in the cage: one great one up the middle, four leaning out; red bodies, gold-banded
    def rocket(base, d, ln, r):
        d = Vector(d).normalized(); b = Vector(base); top = b + d * ln
        tube(bm, [tuple(b), tuple(b + d * ln * .5), tuple(top)], [r, r, r], 10)
        tube(bm, [tuple(top), tuple(top + d * r * 3.2)], [r * 1.05, .002], 10)    # the cone
        for k in range(3):   # fins at the foot
            a = k / 3 * math.tau; side = Vector((math.sin(a), math.cos(a), 0)) * r * 1.9
            tube(bm, [tuple(b + d * .06), tuple(b + side - d * .02)], [.012, .004], 4)
    rocket((BX, BY, ZH + .05), (0, 0, 1), .58, .062)
    for k in range(4):
        a = k / 4 * math.tau + math.pi / 4
        rocket((BX + math.sin(a) * .07, BY + math.cos(a) * .07, ZH + .1), (math.sin(a) * .35, math.cos(a) * .35, 1), .4, .038)
hard('weapon__rocket', rockets)
def bands(bm):   # the staff's red winding and the rockets' paper bands
    pts = [(BX + math.sin(k * .99) * .03, BY + math.cos(k * .99) * .03, Z0 + .12 + k * .05) for k in range(int((ZH - Z0 - .16) / .05))]
    tube(bm, pts, [.009] * len(pts), 4)
hard('weapon__robe', bands)
def fuses(bm):   # the lit fuses: a spark at every rocket's tail and a star over the crown
    blob(bm, (BX, BY, ZH + .86), .03, (1, 1, 1.6), 1)
    for k in range(4):
        a = k / 4 * math.tau + math.pi / 4
        d = Vector((math.sin(a) * .35, math.cos(a) * .35, 1)).normalized()
        tip = Vector((BX + math.sin(a) * .07, BY + math.cos(a) * .07, ZH + .1)) + d * (.4 + .038 * 3.4)
        blob(bm, tuple(tip), .018, (1, 1, 1), 1)
hard('weapon__spark', fuses)
def stripe(bm):  # a white spiral on the great rocket, so it reads as a firework and not a club
    pts = [(BX + math.sin(k * .7) * .066, BY + math.cos(k * .7) * .066, ZH + .1 + k * .02) for k in range(24)]
    tube(bm, pts, [.01] * len(pts), 4)
hard('weapon__ruff', stripe)

result = tally()
