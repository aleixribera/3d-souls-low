# Hollis, the Gilded Governor (STORY.md 7, Aurel; world card docs/story/world/07-hollis.png). Pass 293, the boss rework
# (Aleix, 2026-12-04: "make them scary like the old elden ring bosses"): the card's gilded sultan kept (white turban, a
# teal plume, a curled moustache, a golden kaftan, a teal sash, a scimitar), drawn as a governor who wanted to be gold
# and got it: his face is a gold mask grown over the skin with a smile too wide and two dark hollows for eyes, his chest
# laid open to gilded ribs, his left hand long gold claws, and a fan of gold-leaf blades standing behind his head like a
# peacock's tail, the shape that reads from 20 m.
# One rigid mesh per game bone (js/rig.js skeleton at scale 1), named hollis:<bone>__<slot>[.n]; the game scales him
# 1.9x (about 4 m to the plume). Rest pose: upright, arms hanging. Game axes (x = the figure's left, y up, z forward).
# Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0); arms at x +-.38, y 1.55,
# elbows y 1.25, wrists .95; hips x +-.15, y .90, knees .45. The scimitar is baked on the `weapon` bone (origin the right
# wrist, its blade along +z through the fist, the edges up and down, as the old Sword of State, so every pose holds).
# Model bones: loinF (0, .93, .2), loinB (0, .93, -.2), the train's chain capeA (0, 1.58, -.26), capeB (0, 1.14, -.3),
# capeC (0, .70, -.33). `burn` (drawn only while he burns): seams of fire across the mask, the ribs and the fan.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- hollis --export; node tools/pack-baked.cjs hollis
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, snow_lib, figure_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob
from figure_lib import *
import bpy, bmesh
from mathutils import Vector

begin({'gold': (1.0, 0.76, 0.2), 'robe': (0.05, 0.16, 0.18), 'cloth': (0.95, 0.94, 0.9), 'teal': (0.05, 0.55, 0.5),
       'dark': (0.03, 0.02, 0.02), 'blade': (0.95, 0.86, 0.6), 'burn': (1.0, 0.42, 0.12)}, prefix='hollis:')

SX, EL, WR = .38, 1.25, .95

def arcpts(c, r, a0, a1, n, plane):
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
            f = (y - r0[0]) / (r1[0] - r0[0]); return tuple(a + (b - a) * f for a, b in zip(r0[1:], r1[1:]))
    return rows[-1][1:]

# ==== HEAD: the gold mask grown over his face, the smile too wide, the hollows; the turban, its jewel and plume =========
HY = 1.8   # the eyes' height
def face(bm):
    blob(bm, (0, 1.86, -.02), .092, (.86, 1.1, 1.05), 3)            # the skull, long
    blob(bm, (0, 1.74, .025), .062, (.82, 1.0, 1.0), 3)             # the jaw, long and narrow
    blob(bm, (0, 1.675, .06), .024, (1.0, 1.2, .9), 2)              # the chin, drawn to a point
    for s in (-1, 1):
        blob(bm, (s * .056, 1.785, .055), .03, (1.0, .7, .8), 2)        # cheekbones, high and sharp
        blob(bm, (s * .036, 1.836, .078), .022, (1.5, .5, .6), 2)       # a heavy brow ridge, drawn down to the nose
        blob(bm, (s * .088, 1.8, -.015), .022, (.4, 1.4, .8), 1)        # the ears, long
        blob(bm, (s * .045, 1.735, .062), .018, (1.0, 1.6, .7), 1)      # the hollow cheeks' lower edge
    blob(bm, (0, 1.79, .092), .016, (.75, 2.1, 1.3), 2)              # the nose, long, hooked
    blob(bm, (0, 1.76, .1), .012, (1.0, 1.0, 1.0), 1)
    tube(bm, [(0, 1.74, -.02), (0, 1.64, -.016), (0, 1.56, -.01)], [.05, .044, .05], 10)   # the neck, gaunt
    for s in (-1, 1):   # cords of the neck, standing out
        tube(bm, [(s * .028, 1.73, .02), (s * .03, 1.64, .026), (s * .04, 1.57, .03)], [.012, .013, .011], 6)
soft('head__gold', face, 1150, voxel=.0045)
def hollows(bm):   # the eyes: two deep dark hollows slanting up at the outside; the smile, thin, ear to ear
    for s in (-1, 1):
        tube(bm, [(s * .016, HY + .004, .09), (s * .032, HY + .008, .088), (s * .05, HY + .02, .078)], [.011, .015, .009], 8)
    sm = [(-.07, 1.758, .045), (-.055, 1.742, .068), (-.03, 1.734, .087), (0, 1.732, .093), (.03, 1.734, .087), (.055, 1.742, .068), (.07, 1.758, .045)]
    tube(bm, sm, [.002, .004, .0055, .006, .0055, .004, .002], 6)
    for x in (-.04, -.02, 0, .02, .04):   # teeth gaps: the slit broken into a row of small dark notches
        tube(bm, [(x, 1.734 - abs(x) * .05, .09 - abs(x) * .35), (x, 1.724 - abs(x) * .05, .089 - abs(x) * .35)], [.0035, .0015], 5)
hard('head__dark', hollows)
def moustache(bm):   # the card's moustache, gilded stiff: out from under the nose and curled up past the cheeks to points
    for s in (-1, 1):
        pts = [(s * .006, 1.752, .1), (s * .035, 1.748, .095), (s * .07, 1.752, .07), (s * .095, 1.775, .055), (s * .1, 1.805, .06), (s * .088, 1.82, .07)]
        tube(bm, pts, [.009, .011, .009, .006, .004, .0015], 7)
    tube(bm, [(0, 1.69, .07), (0, 1.66, .08), (0, 1.62, .085)], [.012, .008, .0015], 6)   # the goatee, a gold spike
hard('head__gold.1', moustache)
TURB = 1.9   # the turban's band
def turban(bm):   # the card's white turban, grown: wrap over wrap, swelling to an onion, the crown's knot on top
    for k in range(7):
        y = TURB + .028 * k; r = .108 + .026 * math.sin(math.pi * (k + 1) / 8.5) + .004 * k
        tilt = .03 * (1 if k % 2 else -1)
        p = [(math.sin(t) * r, y + tilt * math.sin(t + k), -.02 + math.cos(t) * r * 1.02) for t in [i / 26 * math.tau for i in range(27)]]
        tube(bm, p, [.026] * len(p), 8)
    blob(bm, (0, TURB + .13, -.02), .12, (1.05, .85, 1.05), 3)
    blob(bm, (0, TURB + .22, -.03), .05, (1.0, 1.1, 1.0), 2)          # the knot on the crown
    blob(bm, (0, TURB + .06, -.02), .115, (1.0, .9, 1.0), 2)
soft('head__cloth', turban, 650, voxel=.007)
def turban_gold(bm):   # a gold band at its brow, the jewel's setting, and the aigrette's three spikes
    p = arcpts((0, TURB - .01, -.02), (.112, .116), 0, math.tau, 30, 'xz'); tube(bm, p, [.008] * len(p), 6)
    tube(bm, [(0, TURB + .02, .13), (0, TURB + .02, .145)], [.042, .042], 14)          # the setting
    for k in range(10):
        t = k / 10 * math.tau
        tube(bm, [(math.sin(t) * .04, TURB + .02 + math.cos(t) * .04, .14), (math.sin(t) * .058, TURB + .02 + math.cos(t) * .058, .13)], [.007, .002], 4)
    for a, ln in ((-0.32, .2), (0, .3), (0.32, .2)):
        tube(bm, [(0, TURB + .06, .13), (math.sin(a) * ln, TURB + .06 + math.cos(a) * ln, .14 - .03 * ln)], [.009, .001], 5)
hard('head__gold.2', turban_gold)
def plume(bm):   # the teal jewel and the card's plume, tall and swept back
    blob(bm, (0, TURB + .02, .15), .03, (1, 1.15, .55), 2)
    tube(bm, [(.01, TURB + .08, .11), (.02, TURB + .2, .07), (.02, TURB + .34, .0), (.0, TURB + .46, -.09), (-.03, TURB + .52, -.17)],
         [.028, .034, .03, .02, .002], 8)
soft('head__teal', plume, 300, voxel=.006)
def mask_cracks(bm):   # where the gilt splits when the hunger shows: brow to jaw, under each hollow
    for pts in ([(.012, 1.9, .07), (.02, 1.86, .086), (.042, 1.82, .086), (.06, 1.79, .07), (.066, 1.76, .05), (.06, 1.71, .03)],
                [(-.03, 1.88, .076), (-.044, 1.85, .082), (-.06, 1.8, .07), (-.062, 1.76, .05)], [(-.01, 1.72, .08), (-.024, 1.69, .066)]):
        tube(bm, pts, [.003] * len(pts), 4)
hard('head__burn', mask_cracks)

# ==== CHEST: the kaftan open to his gilded ribs; the chain of office; the fan of gold leaf behind his head ==============
ROBE = [(1.6, -.02, .12, .095), (1.545, -.012, .27, .17), (1.45, .006, .262, .182), (1.33, .01, .232, .175), (1.2, 0, .2, .152), (1.06, 0, .21, .158)]
def kaftan_top(bm):   # gold brocade over the shoulders and the back, the front cut open in a deep V to the sash
    loft(bm, [(y, 0, cz, rx, rz) for y, cz, rx, rz in ROBE], 26, cap=False, a0=.42, a1=math.tau - .42)
hard('chest__robe', kaftan_top, thick=.014, outward=(0, 1.3, .02))
def torso(bm):   # the body under it: gaunt, gilded, every rib showing
    blob(bm, (0, 1.36, .0), .17, (1.05, 1.35, .8), 3)
    blob(bm, (0, 1.12, -.01), .14, (1.1, 1.0, .85), 2)
    for k in range(6):   # the ribs, arching round from the breastbone
        y = 1.46 - .056 * k
        for s in (-1, 1):
            tube(bm, [(s * .012, y, .13), (s * .06, y - .012, .127), (s * .11, y - .035, .095), (s * .15, y - .07, .04)], [.011, .013, .012, .008], 6)
    tube(bm, [(0, 1.5, .135), (0, 1.3, .14), (0, 1.18, .125)], [.016, .014, .01], 6)   # the breastbone
    for s in (-1, 1): tube(bm, [(s * .02, 1.535, .1), (s * .12, 1.555, .06), (s * .22, 1.56, .0)], [.016, .014, .012], 6)   # collarbones
soft('chest__gold', torso, 800, voxel=.007)
def rib_cracks(bm):
    for pts in ([(.03, 1.44, .14), (.07, 1.38, .14), (.05, 1.3, .145), (.09, 1.22, .13)], [(-.04, 1.4, .14), (-.08, 1.33, .135), (-.06, 1.25, .14)]):
        tube(bm, pts, [.004] * len(pts), 4)
hard('chest__burn', rib_cracks)
def chain_and_trim(bm):   # gold bands down the robe's V, the chain of office slung from shoulder to shoulder, its sun
    for s in (-1, 1):
        a = s * .42; pts = []
        for y in (1.6, 1.545, 1.45, 1.33, 1.2, 1.06):
            cz, rx, rz = lerp_rows(ROBE, y); pts.append((math.sin(a) * (rx + .008), y, cz + math.cos(a) * (rz + .008)))
        tube(bm, pts, [.016] * len(pts), 6)
        for k in range(9):
            f = k / 8; x = s * (.2 - .19 * f); y = 1.54 - .2 * math.sin(f * math.pi / 2) ** 1.4
            blob(bm, (x, y, .16 - .03 * (1 - f)), .016 if k % 2 else .011, (1.2, 1.0, .5), 1)
    tube(bm, [(0, 1.33, .155), (0, 1.33, .18)], [.05, .05], 18)
    for k in range(14):
        t = k / 14 * math.tau; r1 = .085 if k % 2 == 0 else .068
        tube(bm, [(math.sin(t) * .05, 1.33 + math.cos(t) * .05, .175), (math.sin(t) * r1, 1.33 + math.cos(t) * r1, .17)], [.009, .002], 4)
hard('chest__gold.2', chain_and_trim)
def sun_eye(bm): blob(bm, (0, 1.33, .185), .022, (1, 1, .6), 2)
hard('chest__teal', sun_eye)
FANC = (0, 1.62, -.2)   # the fan's root, behind his neck
def fan(bm):   # eleven blades of gold leaf, long at the top, short at the sides: his signature drawn round his head
    for k in range(11):
        a = -1.45 + 2.9 * k / 10; ln = .34 + .3 * math.cos(a * .95) ** 2 + (.04 if k % 2 else 0)
        tip = (FANC[0] + math.sin(a) * ln, FANC[1] + math.cos(a) * ln * 1.05, FANC[2] - .1 - .06 * math.cos(a))
        mid = Vector(FANC) + (Vector(tip) - Vector(FANC)) * .45
        side = Vector((math.cos(a), -math.sin(a), 0))
        # a flat blade: two rows of points either side of its spine, bridged (thick enough not to vanish edge-on)
        n = 8; w0 = .055
        top, bot = [], []
        for i in range(n + 1):
            f = i / n; p = Vector(FANC) + (Vector(tip) - Vector(FANC)) * f + Vector((0, 0, -.03 * math.sin(math.pi * f)))
            w = w0 * (.3 + 1.4 * math.sin(math.pi * min(1, f * 1.4)) ** .7) * (1 - f ** 2.5) + .003
            for row, d in ((top, .012), (bot, -.012)):
                row.append([bm.verts.new(G(*(p + side * w))), bm.verts.new(G(*(p + Vector((0, 0, d)) * (1 - f * .8)))), bm.verts.new(G(*(p - side * w)))])
        for r in (top, bot):
            for r0, r1 in zip(r, r[1:]):
                bm.faces.new((r0[0], r0[1], r1[1], r1[0])); bm.faces.new((r0[1], r0[2], r1[2], r1[1]))
        for i in range(n):   # close the edges between the two faces
            bm.faces.new((top[i][0], top[i + 1][0], bot[i + 1][0], bot[i][0])); bm.faces.new((top[i][2], bot[i][2], bot[i + 1][2], top[i + 1][2]))
    blob(bm, FANC, .07, (1.6, 1.0, .7), 2)
hard('chest__gold.1', fan, smooth=False)
def fan_veins(bm):   # a dark spine down each blade, so the fan reads as leaves and not a plate
    for k in range(11):
        a = -1.45 + 2.9 * k / 10; ln = .34 + .3 * math.cos(a * .95) ** 2 + (.04 if k % 2 else 0)
        tip = Vector((FANC[0] + math.sin(a) * ln, FANC[1] + math.cos(a) * ln * 1.05, FANC[2] - .1 - .06 * math.cos(a)))
        b = Vector(FANC) + (tip - Vector(FANC)) * .12; e = Vector(FANC) + (tip - Vector(FANC)) * .85
        tube(bm, [tuple(b + Vector((0, 0, .016))), tuple(e + Vector((0, 0, .006)))], [.005, .002], 4)
        tube(bm, [tuple(b + Vector((0, 0, -.016))), tuple(e + Vector((0, 0, -.006)))], [.005, .002], 4)
hard('chest__dark', fan_veins)

# ==== SPIN: the kaftan over the hips; the teal sash, knotted on his left ==============================================
hard('spin__robe', lambda bm: loft(bm, [(1.07, 0, 0, .215, .162), (.9, 0, .004, .25, .185), (.74, 0, 0, .27, .2)], 20, cap=False,
     a0=.7, a1=math.tau - .7), thick=.012, outward=(0, .9, .05))
def sash(bm):
    loft(bm, [(1.11, 0, .004, .225, .17), (1.06, 0, .006, .232, .176), (1.0, 0, .006, .232, .176), (.95, 0, .004, .222, .168)], 24, cap=True)
    blob(bm, (.15, 1.02, .15), .05, (1.1, 1.0, .8), 2)
soft('spin__teal', sash, 400, voxel=.008)

# ---- the kaftan's skirts, front and back, to the floor, split up the front over the white trousers; hems in gold leaf
def skirt_at(s, w, u, v):
    x = (u - .5) * w * (1 + .7 * v)
    return (x, .92 - .88 * v, s * (.2 + .08 * v - .45 * x * x) + .03 * math.sin(u * 15 + v * 4) * v ** .6)
for bone, s, w, rag in (('loinF', 1, .34, .05), ('loinB', -1, .42, .07)):
    hard(f'{bone}__robe', lambda bm, s=s, w=w, rag=rag: sheet(bm, 14, 8, lambda u, v: skirt_at(s, w, u, v * .95), ragged=rag, seed=3 + s),
         thick=.01, outward=(0, .5, -s * .3))
    hard(f'{bone}__gold', lambda bm, s=s, w=w: sheet(bm, 14, 1, lambda u, v: Vector(skirt_at(s, w, u, .72 + .04 * v)) + Vector((0, 0, s * .012))),
         thick=.006, outward=(0, .5, -s * .3))
def sash_tails(bm):   # the sash's two tails down his left front, to the knee
    for dx, ln in ((0, .5), (.05, .38)):
        pts = [(.15 + dx, 1.0, .19), (.16 + dx, .85, .22), (.15 + dx, .7, .235), (.16 + dx, 1.0 - ln, .24)]
        tube(bm, pts, [.04, .045, .045, .04], 8)
soft('loinF__teal', sash_tails, 340, voxel=.008)

# ==== the train: gilt brocade, narrow, to the floor, its hem torn into leaf =========================================
TOP, HEM = 1.56, .05
def train_at(u, v):
    y = TOP + (HEM - TOP) * v; w = .36 + .3 * v ** .8
    x = (u - .5) * w
    bow = (.12 - .02 * v) * (1 - math.cos((u - .5) * math.pi))
    return (x, y, -.24 - .12 * v ** 1.1 + bow + .035 * math.sin(u * 13 + v * 2) * v ** .7)
SEGS = [('capeA', 1.58), ('capeB', 1.14), ('capeC', .70)]
def v_of(y): return (TOP - y) / (TOP - HEM)
for i, (bone, y0) in enumerate(SEGS):
    v0 = 0 if i == 0 else v_of(y0); v1 = v_of(SEGS[i + 1][1]) if i < 2 else 1.0
    last = i == 2
    hard(f'{bone}__robe', lambda bm, v0=v0, v1=v1, last=last: sheet(bm, 12, 3, lambda u, v: train_at(u, v0 + (v1 - v0) * v), ragged=.09 if last else 0, seed=7),
         thick=.01, outward=(0, .9, .2))
hard('capeA__teal', lambda bm: sheet(bm, 12, 2, lambda u, v: Vector(train_at(u, v * .12)) + Vector((0, 0, .006))), thick=.006, outward=(0, .9, .4))

# ==== ARMS: bell sleeves of gold brocade; the right a gilt pauldron with the sun; the left hand long gold claws =========
for s, n in ((1, 'L'), (-1, 'R')):
    x = s * SX
    def upper(bm, x=x, s=s):
        blob(bm, (x - s * .01, 1.48, 0), .085, (1.0, 1.0, 1.05), 2)
        tube(bm, [(x - s * .01, 1.52, 0), (x, 1.38, .004), (x, EL + .02, 0)], [.075, .066, .06], 10)
    soft(f'arm{n}__robe', upper, 380, voxel=.008)
    def bell(bm, x=x):   # the sleeve flares to a wide bell over the wrist
        loft(bm, [(EL + .04, x, 0, .064, .064), (EL - .1, x, .01, .078, .078), (WR + .1, x, .025, .11, .105), (WR + .02, x, .035, .135, .125)], 16, cap=False)
    hard(f'elbow{n}__robe', bell, thick=.012, outward=(x, 1.12, 0))
    def cuff(bm, x=x):
        loft(bm, [(WR + .045, x, .033, .133, .123), (WR + .015, x, .036, .14, .13)], 16, cap=False)
    hard(f'elbow{n}__teal', cuff, thick=.014, outward=(x, 1.0, 0))
def lames(bm, x, s, big):   # a domed cop over the shoulder, then lames falling down the upper arm, each over the next
    k0 = 1.1 if big else 1.0
    shell(bm, (x - s * .01, 1.5, 0), .13 * k0, .11 * k0, .14 * k0, -.15, 1.45, -math.pi, math.pi, nu=16, nv=6)
    for k in range(3 if big else 2):
        y = 1.47 - .055 * k
        shell(bm, (x + s * .004 * k, y, 0), (.13 + .006 * k) * k0, .15, (.14 + .006 * k) * k0, -.62, -.28, -math.pi, math.pi, nu=16, nv=2)
def pauldron(bm): lames(bm, -SX, -1, True)
hard('armR__gold', pauldron, thick=.01, outward=(-SX, 1.42, 0))
def pauldron_sun(bm):
    c = (-SX - .155, 1.55, 0)
    tube(bm, [(c[0] + .01, c[1], c[2]), (c[0] - .015, c[1] + .006, c[2])], [.045, .04], 14)
    for k in range(10):
        t = k / 10 * math.tau
        tube(bm, [(c[0] - .01, c[1] + math.cos(t) * .045, math.sin(t) * .045), (c[0] - .005, c[1] + math.cos(t) * .075, math.sin(t) * .075)], [.008, .002], 4)
hard('armR__gold.1', pauldron_sun)
def left_lames(bm): lames(bm, SX, 1, False)
hard('armL__gold', left_lames, thick=.01, outward=(SX, 1.42, 0))
# the hands: the right a gold fist round the hilt; the left open, the fingers drawn into long claws, rings on them
def fist(bm):
    x, s = -SX, -1
    blob(bm, (x + s * .03, WR - .04, 0), .062, (.64, 1.0, 1.15), 2)
    for zf in (-.042, -.014, .014, .042):
        tube(bm, [(x + s * .042, WR - .045, zf), (x + s * .03, WR - .1, zf * 1.1), (x - s * .032, WR - .106, zf * 1.1), (x - s * .052, WR - .05, zf)], [.019, .018, .017, .016], 6)
    tube(bm, [(x + s * .022, WR - .01, .06), (x - s * .018, WR - .004, .074), (x - s * .05, WR - .018, .066)], [.018, .017, .015], 6)
    tube(bm, [(x, WR + .04, 0), (x, WR - .02, 0)], [.045, .05], 10)
soft('elbowR__gold', fist, 420, voxel=.0055)
def claws(bm):
    x = SX
    blob(bm, (x, WR - .05, .006), .055, (.5, 1.15, 1.05), 2)
    tube(bm, [(x, WR + .04, 0), (x, WR - .02, 0)], [.042, .048], 10)
    for k, zf in enumerate((-.036, -.012, .012, .036)):
        ln = (.13, .16, .155, .12)[k]
        tube(bm, [(x, WR - .09, zf), (x + .006, WR - .09 - ln * .45, zf * 1.15 + .01), (x + .018, WR - .09 - ln * .8, zf * 1.2 + .03), (x + .03, WR - .09 - ln, zf * 1.2 + .055)],
             [.014, .012, .009, .0015], 6)
    tube(bm, [(x - .008, WR - .045, .048), (x + .004, WR - .1, .08), (x + .02, WR - .14, .1)], [.015, .011, .0015], 6)
soft('elbowL__gold', claws, 520, voxel=.004)
def rings(bm):
    for k, zf in enumerate((-.036, -.012, .012)):
        blob(bm, (SX + .004, WR - .13, zf * 1.15 + .012), .013, (1.1, .6, 1.1), 1)
hard('elbowL__teal', rings)

# ==== LEGS: the white trousers, full, gathered at the ankle; gold slippers, their toes curled up to a point ============
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .14
    soft(f'leg{n}__cloth', lambda bm, hx=hx: tube(bm, [(hx, .97, -.01), (hx * 1.05, .72, 0), (hx, .46, .01)], [.105, .1, .085], 10), 220, voxel=.01)
    soft(f'knee{n}__cloth', lambda bm, hx=hx: tube(bm, [(hx, .5, .01), (hx * 1.02, .3, .01), (hx, .14, 0), (hx, .1, 0)], [.088, .085, .07, .05], 10), 200, voxel=.01)
    def slipper(bm, hx=hx):
        blob(bm, (hx, .05, .03), .06, (.85, .7, 1.6), 2)
        tube(bm, [(hx, .05, .1), (hx, .055, .16), (hx, .08, .21), (hx, .12, .22), (hx, .14, .19)], [.04, .03, .018, .008, .003], 7)
    soft(f'knee{n}__gold', slipper, 300, voxel=.006)

# ==== THE SCIMITAR (weapon bone): a broad gilt kilij, curved back, swelling to a false edge near the point ==============
BX, BY = -SX, WR - .045
def blade(bm):   # edges up (back) and down (cutting), along +z; the blade rises as it runs (the curve), widest at the yelman
    rows = []
    for i in range(16):
        f = i / 15; z = .17 + 1.12 * f
        rise = .2 * f ** 1.8                       # the curve, back toward the sky at the point
        w = .062 + .03 * math.sin(math.pi * min(1, f / .82)) ** 2 if f < .82 else .092 * max(0.0, 1 - (f - .82) / .18) ** .8 + .004
        t = .013 * (1 - .6 * f) + .002
        cy = BY + rise
        rows.append([bm.verts.new(G(BX + dx, cy + dy, z)) for dx, dy in ((0, w * .42), (t, -w * .05), (0, -w * .58), (-t, -w * .05))])
    figure_lib.bridge(bm, rows, True, True)
hard('weapon__blade', blade, smooth=False)
def hilt(bm):   # a gold guard with its quillons drooping to the blade, langets, the pistol-grip pommel bent down
    tube(bm, [(BX, BY + .15, .21), (BX, BY + .12, .17), (BX, BY + .05, .15), (BX, BY, .148), (BX, BY - .05, .15), (BX, BY - .12, .17), (BX, BY - .15, .21)],
         [.012, .015, .018, .022, .018, .015, .012], 8)
    for s in (-1, 1): blob(bm, (BX, BY + s * .155, .22), .02, (1, 1, 1.1), 1)
    tube(bm, [(BX, BY, .14), (BX, BY, .26)], [.024, .014], 8)
    tube(bm, [(BX, BY, .13), (BX, BY, .118)], [.032, .032], 10)
    tube(bm, [(BX, BY, -.115), (BX, BY - .01, -.15), (BX, BY - .05, -.19)], [.026, .03, .034], 10)
hard('weapon__gold', hilt)
hard('weapon__teal', lambda bm: (tube(bm, [(BX, BY, -.115), (BX, BY, .0), (BX, BY, .12)], [.022, .024, .022], 8),
                                 blob(bm, (BX, BY, .15), .018, (1.6, 1, 1), 1)))
def fuller(bm):
    for s in (-1, 1):
        tube(bm, [(BX + s * .011, BY, .26), (BX + s * .011, BY + .03, .7), (BX + s * .008, BY + .11, 1.05)], [.006, .005, .003], 4)
hard('weapon__burn', fuller)

# the boss budget (14,000, tests/hollis-mesh.cjs): what is still over comes off the biggest hard pieces, evenly
_t = tally()
if _t['tris'] > 13900:
    big = [o for o in pieces if _t['by'][o.name] > 400 and 'blade' not in o.name]
    over = _t['tris'] - 13900; pool = sum(_t['by'][o.name] for o in big)
    for o in big: keep_tris(o, int(_t['by'][o.name] * (1 - over / pool)))
result = tally()
