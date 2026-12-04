# Aldric, the Wreck King (STORY.md villain 8, the Wreck Throne): an old pirate king terrified of dying, who traded for the
# star that mends him. Rebuilt in pass 294 (the boss rework, Aleix 2026-12-04: the old, scarier boss style).
# One rigid mesh per game bone (js/rig.js skeleton at scale 1, MODEL_DEFS.varn), named aldric:<bone>__<slot>[.n]. The game
# draws him at 2.0x (pass 294): about 4.2 m to the crown's tallest tine.
# Game axes (x = the figure's left, y up, z forward), written to Blender through G(). Bones at rest: spin (0, .95, 0),
# chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0); arms at x +-.38, y 1.55, elbows y 1.25, wrists y .95 (the
# cutlass runs along z through the right fist); hips x +-.15, y .90, knees .45. Cloth bones: loinF, loinB, capeA-D.
# The look: a gaunt old face, sunken sockets the star burns in, a long white beard and hair, a heavy gold crown with
# uneven tines, two snapped, ship's nails driven between them. A deep purple admiral's greatcoat, gold-frogged, its
# collar standing up behind his head; the star sunk in his breast, cracks out from it that light while a wound is open or
# he burns (`burn`). Asymmetry: a great gold epaulette on the right, on the left a pauldron of a hull's planking, iron-
# strapped, barnacled, a broken rib off its back, an anchor chain from it round his back. A red sash knotted at the hip;
# a torn sail for a cape; big red cuffs; the right fist gloved on the hilt, the left an old open claw with talons and
# rings; a sea boot on the left, an iron-bound peg of ship's oak on the right. The great cutlass: broad, widening to a
# clipped point, nicked, sea-rusted at the back, a gold basket guard. Boss budget: 14,000 triangles.
import sys, math, random
sys.path.insert(0, r"C:/Users/Aleix/Documents/CLAUDE/3d-souls-low/tools/blender")
import importlib, snow_lib, figure_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob, bent_spike
from figure_lib import *
import bpy, bmesh
from mathutils import Vector

begin({'skin': (.72, .6, .5), 'void': (.02, .02, .02), 'beard': (.92, .9, .86), 'hair': (.9, .88, .84), 'gold': (.95, .72, .25),
       'iron': (.28, .26, .25), 'trim': (.75, .16, .12), 'burn': (1.0, .45, .12), 'coat': (.3, .14, .45), 'star': (1.0, .85, .5),
       'sail': (.62, .56, .44), 'rope': (.4, .32, .22), 'wood': (.34, .24, .16), 'shell': (.85, .82, .74), 'leather': (.2, .14, .1),
       'trousers': (.12, .1, .14), 'boots': (.1, .08, .07), 'blade': (.75, .76, .8), 'dark': (.15, .15, .17), 'fur': (.1, .08, .08)},
      prefix='aldric:')

SX, EL, WR = .38, 1.25, .95

def lerp_rows(rows, y):
    """rows: (y, *values) top to bottom; the values linearly interpolated at height y."""
    if y >= rows[0][0]: return rows[0][1:]
    for r0, r1 in zip(rows, rows[1:]):
        if r1[0] <= y <= r0[0]:
            f = (y - r0[0]) / (r1[0] - r0[0]); return tuple(a + (b - a) * f for a, b in zip(r0[1:], r1[1:]))
    return rows[-1][1:]

def loop(bm, pts, wire, sides=4):
    """A closed tube through game points (a chain link, a ring)."""
    pts = [Vector(p) for p in pts]; n = len(pts); rings = []
    for i, p in enumerate(pts):
        t = (pts[(i + 1) % n] - pts[i - 1]).normalized()
        a = t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).normalized(); b = t.cross(a)
        rings.append([bm.verts.new(G(*(p + (a * math.cos(k / sides * math.tau) + b * math.sin(k / sides * math.tau)) * wire))) for k in range(sides)])
    for i in range(n):
        r0, r1 = rings[i], rings[(i + 1) % n]
        for k in range(sides): bm.faces.new((r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k]))

def link(bm, c, t, nrm, L=.05, W=.03, wire=.008, seg=6):
    """One oval chain link centred at c, long along t, lying in the plane normal to nrm."""
    c, t = Vector(c), Vector(t).normalized(); b = t.cross(Vector(nrm)).normalized()
    loop(bm, [c + t * math.cos(k / seg * math.tau) * L / 2 + b * math.sin(k / seg * math.tau) * W / 2 for k in range(seg)], wire)

def chain(bm, at, n, normal, **kw):
    """n links along at(t), t 0..1; each link turned a quarter from the last, as a real chain hangs."""
    for i in range(n):
        t = (i + .5) / n; p = Vector(at(t)); d = Vector(at(min(1, t + .01))) - Vector(at(max(0, t - .01)))
        nr = Vector(normal(p)).normalized()
        if i % 2: nr = d.normalized().cross(nr)
        link(bm, p, d, nr, **kw)

def ribbon(bm, line, normals, width):
    """A thin strip along game points, one shared pair of vertices per point (no gaps at the bends), tapering to its end."""
    n = len(line); L, R = [], []
    for i, p in enumerate(line):
        t = (line[min(i + 1, n - 1)] - line[max(i - 1, 0)]).normalized(); side = t.cross(normals[i]).normalized()
        w = width * (1 - .75 * i / (n - 1))
        L.append(bm.verts.new(G(*(p + side * w)))); R.append(bm.verts.new(G(*(p - side * w))))
    for i in range(n - 1): bm.faces.new((L[i], L[i + 1], R[i + 1], R[i]))

def crack(bm, surf, start, heading, steps, seed, width=.01, step=.024, branch=True):
    """A jagged crack walked over a surface: surf(u, y, lift) -> game point, u an angle (surf.du radians a metre) and y a
    height. The strip's faces are turned out by hard(outward=...). One branch splits off halfway."""
    r = random.Random(seed); u, y = start; h = heading; pts = []
    for i in range(steps + 1):
        pts.append((u, y))
        h += r.uniform(-.7, .7); u += math.cos(h) * step * surf.du; y += math.sin(h) * step
    line = [Vector(surf(u, y, .02)) for u, y in pts]
    ribbon(bm, line, [Vector(surf(u, y, .2)) - p for (u, y), p in zip(pts, line)], width)
    if branch and steps >= 6:
        k = steps // 2
        crack(bm, surf, pts[k], heading + r.choice((-1, 1)) * 1.0, steps // 2, seed + 50, width * .6, step, False)


# ---- head: a gaunt old face, sunken sockets the star's light burns in, a long white beard and hair; the wreck crown -------
def face(bm):
    blob(bm, (0, 1.835, -.005), .118, (.86, 1.02, 1.0), 2)                 # the skull
    blob(bm, (0, 1.755, .03), .078, (.95, .95, 1.0), 2)                     # the jaw, long and narrow
    for s in (-1, 1):
        blob(bm, (s * .062, 1.8, .072), .032, (1.0, .8, .9), 1)            # cheekbones, high and hard
        blob(bm, (s * .05, 1.858, .085), .03, (1.2, .55, .8), 1)            # the heavy brow over each socket
        blob(bm, (s * .108, 1.83, -.0), .028, (.5, 1.1, .8), 1)            # ears flat to the skull
    tube(bm, [(0, 1.86, .1), (0, 1.82, .125), (.0, 1.785, .14), (0, 1.775, .128)], [.017, .016, .015, .01], 6)   # a hooked nose
hard_face = soft('head__skin', face, 900, voxel=.0065)
def sockets(bm):   # deep dark eye sockets, and the hollows under the cheekbones
    for s in (-1, 1):
        blob(bm, (s * .04, 1.832, .093), .026, (1.15, .72, .45), 1)
        blob(bm, (s * .055, 1.772, .077), .02, (.8, 1.2, .35), 1)
    blob(bm, (0, 1.742, .1), .02, (1.4, .35, .4), 1)                        # a thin dark mouth under the moustache
hard('head__void', sockets)
def beard(bm):   # a long white beard in heavy locks, from the jaw down over the chest, and a moustache
    r = random.Random(4)
    for i in range(9):
        x = (i - 4) * .022; ln = .3 - abs(i - 4) * .035 + r.uniform(-.02, .02)
        top = (x * 1.1, 1.755 - abs(i - 4) * .004, .085 - abs(i - 4) * .008)
        pts = [top, (x * 1.15, top[1] - ln * .35, top[2] + .035), (x * 1.0 + r.uniform(-.01, .01), top[1] - ln * .7, top[2] + .045),
               (x * .8 + r.uniform(-.015, .015), top[1] - ln, top[2] + .03)]
        tube(bm, pts, [.03, .028, .02, .006], 6)
    for s in (-1, 1):
        tube(bm, [(s * .008, 1.77, .13), (s * .045, 1.758, .118), (s * .075, 1.72, .098), (s * .085, 1.67, .09)], [.014, .014, .01, .004], 5)
        tube(bm, [(s * .09, 1.79, .06), (s * .095, 1.74, .07), (s * .08, 1.69, .085)], [.024, .026, .018], 6)   # side whiskers into the beard
soft('head__beard', beard, 900, voxel=.0075)
def hair(bm):   # long thin white hair from under the crown, down the back to the shoulders, in strands
    r = random.Random(7)
    for i in range(11):
        a = math.pi * (.42 + i / 10 * 1.16); ln = r.uniform(.2, .3)
        top = (math.sin(a) * .11, 1.9, -.01 + math.cos(a) * .11)
        mid = (math.sin(a) * .135, 1.8, -.01 + math.cos(a) * .135 - .02)
        end = (math.sin(a) * .15, 1.9 - ln, -.01 + math.cos(a) * .14 - .06)
        tube(bm, [top, mid, end], [.022, .02, .005], 5)
soft('head__hair', hair, 700, voxel=.0075)
CROWN = 1.905
def crown_band(bm):   # a heavy band of beaten gold, sat low over the brow, and its tines: tall, uneven, two of them bent
    loft(bm, [(CROWN + .045, 0, -.008, .128, .133), (CROWN, 0, -.006, .124, .13), (CROWN - .02, 0, -.004, .126, .132)], 20, cap=False)
    r = random.Random(11)
    for i in range(9):
        a = (i / 9) * math.tau; front = math.cos(a)
        h = (.2 if i == 0 else .13 + .05 * max(0, front) + r.uniform(-.03, .03))
        if i in (3, 6): h *= .55                                             # two snapped short
        b = Vector((math.sin(a) * .13, CROWN + .04, -.008 + math.cos(a) * .135)); o = Vector((math.sin(a), 0, math.cos(a)))
        bend = .05 if i == 4 else .0
        tip = b + Vector((0, h, 0)) + o * (.05 * h / .2 + bend) + Vector((r.uniform(-.015, .015), 0, 0))
        bent_spike(bm, b, tip, .024 if i else .03, (0, 0, 0), 4)
hard('head__gold', crown_band, outward=(0, 1.93, -.008))
def crown_iron(bm):   # ship's nails and a broken rib of hull driven through the crown between the tines
    r = random.Random(13)
    for i in range(9):
        a = (i + .5) / 9 * math.tau; b = Vector((math.sin(a) * .132, CROWN + .03, -.008 + math.cos(a) * .137))
        o = Vector((math.sin(a), 0, math.cos(a)))
        tube(bm, [b - o * .01, b + o * .02 + Vector((0, .06 + r.uniform(0, .05), 0))], [.009, .004], 4)
hard('head__iron', crown_iron)
def crown_gems(bm):   # red stones set in the band
    for i in range(9):
        a = i / 9 * math.tau
        blob(bm, (math.sin(a) * .137, CROWN + .022, -.008 + math.cos(a) * .142), .014, (1, 1.2, .6), 1)
hard('head__trim', crown_gems)
def face_cracks(bm):   # the star's light breaking out of him: cracks from the sockets up the brow and down a cheek
    def at(u, y, lift=.0):
        return (math.sin(u) * .108 * (1 + lift), y, -.005 + math.cos(u) * .118 * (1 + lift))
    at.du = 1 / .11
    crack(bm, at, (.35, 1.86), 1.4, 6, 3, width=.007, step=.018)
    crack(bm, at, (-.45, 1.8), -1.7, 5, 8, width=.007, step=.018)
hard('head__burn', face_cracks, outward=(0, 1.83, -.03))

# ---- neck: scrawny, roped with sinew ----------------------------------------------------------------------------------------
hard('neck__skin', lambda bm: loft(bm, [(1.76, 0, -.01, .066, .07), (1.62, 0, -.005, .078, .08)], 8, cap=False), outward=(0, 1.69, -.01))

# ---- chest: the admiral's greatcoat, gold-frogged, the high collar standing up behind his head; the star in his breast ---------
COAT = [(1.66, -.025, .15, .115), (1.6, -.01, .29, .2), (1.48, .008, .315, .215), (1.34, .016, .29, .21), (1.2, .012, .25, .186), (1.1, .006, .232, .176)]
def coat_at(a, y, lift=.0):
    cz, rx, rz = lerp_rows(COAT, y); r = 1 + lift
    return (math.sin(a) * rx * r, y, cz + math.cos(a) * rz * r)
coat_at.du = 1 / .29
def coat_x(x, y, lift=.0):
    cz, rx, rz = lerp_rows(COAT, y); return coat_at(math.asin(max(-1, min(1, x / rx))), y, lift)
def coat_normal(p):
    cz, rx, rz = lerp_rows(COAT, p.y); return Vector((p.x / rx ** 2, 0, (p.z - cz) / rz ** 2))
hard('chest__coat', lambda bm: loft(bm, [(y, 0, cz, rx, rz) for y, cz, rx, rz in COAT], 28, cap=True))
def collar(bm):   # a stiff standing collar, flared, open in front, highest behind the head
    def at(u, v):
        a = math.pi * (.3 + 1.4 * u); back = (1 - math.cos(a)) / 2                # 0 at the front edges, 1 behind
        h = .1 + .16 * back ** 1.5
        r = .17 + .1 * v + .03 * back
        return (math.sin(a) * r, 1.6 + h * v, -.03 + math.cos(a) * r * .9 - .02 * v)
    sheet(bm, 14, 3, at)
hard('chest__coat.1', collar, thick=.014)
def frogging(bm):   # gold braid across the breast in bars, a button at each end; gold edging down the front and round the collar's lip
    for k in range(3):   # three frogs across the opening
        y = 1.52 - k * .1
        tube(bm, [coat_x(-.1, y, .04), coat_x(0, y - .01, .07), coat_x(.1, y, .04)], [.01] * 3, 5)
        for s in (-1, 1): stud(bm, coat_x(s * .11, y, .045), .016)
    for s in (-1, 1):   # gold lace down the lapels' edges
        tube(bm, [coat_x(s * (.07 + .03 * t), 1.6 - .5 * t, .045) for t in (0, .33, .66, 1)], [.012] * 4, 5)
    def lip(u):
        a = math.pi * (.3 + 1.4 * u); back = (1 - math.cos(a)) / 2; h = .1 + .16 * back ** 1.5
        return (math.sin(a) * .27 * (1 + .1 * back), 1.6 + h, -.03 + math.cos(a) * .27 * .9 - .02)
    tube(bm, [lip(i / 20) for i in range(21)], [.012] * 21, 5)
hard('chest__gold', frogging)
def waistcoat(bm):   # the dark waistcoat under the open front
    def at(u, v):
        y = 1.62 - .5 * v; w = .075 + .03 * v
        return coat_x((u - .5) * 2 * w, y, .035)
    sheet(bm, 4, 4, at)
hard('chest__dark', waistcoat, outward=(0, 1.38, -.1))
def mantle(bm):   # a ragged black mantle of sealskin over his back and shoulders: the bulk of an old bear of a king
    def at(u, v):
        a = math.pi * (.32 + 1.36 * u); side = abs(math.sin(a))
        r = .2 + (.24 + .1 * side) * v ** .8
        y = 1.68 - (.18 + .14 * (1 - side)) * v - .04 * side * v
        return (math.sin(a) * r * 1.05, y, -.03 + math.cos(a) * r * .85 - .02 * v)
    sheet(bm, 18, 3, at, ragged=.12, seed=21)
hard('chest__fur', mantle, thick=.02)
STAR = (.105, 1.44)
def star(bm):   # the star he traded for, sunk in his breast: an eight-point burst of light
    c = Vector(coat_x(STAR[0], STAR[1], .06)); n = coat_normal(c).normalized(); up = Vector((0, 1, 0)); side = up.cross(n).normalized(); up = n.cross(side)
    pts = []
    for k in range(16):
        a = k / 16 * math.tau; r = (.07 if k % 2 == 0 else .025) * (1.0 if k % 4 == 0 else .7 if k % 2 == 0 else 1)
        pts.append(c + (side * math.cos(a) + up * math.sin(a)) * r)
    ring_ = [bm.verts.new(G(*p)) for p in pts]; mid = bm.verts.new(G(*(c + n * .02)))
    for k in range(16): bm.faces.new((ring_[k], ring_[(k + 1) % 16], mid))
hard('chest__star', star, outward=(STAR[0] - .1, STAR[1], -.1))
def chest_cracks(bm):   # cracks out from the star across the coat, lit while a wound is open or he burns
    a0 = math.asin(STAR[0] / .3)
    for k, (h, n) in enumerate(((.4, 9), (2.7, 9), (-.7, 8), (-2.4, 8), (1.6, 6))):
        crack(bm, coat_at, (a0, STAR[1]), h, n, 21 + k, width=.011, step=.026)
hard('chest__burn', chest_cracks, outward=(0, 1.38, -.02))
def anchor_chain(bm):   # a ship's anchor chain over the left shoulder, across the back, under the right arm
    def at(t):
        a = math.pi * (.42 + 1.25 * t); y = 1.6 - .32 * t + .04 * math.sin(math.pi * t)
        return coat_at(a, y, .1)
    chain(bm, at, 15, coat_normal, L=.075, W=.045, wire=.013)
hard('chest__iron', anchor_chain)

# ---- spin: the coat's waist, a red sash knotted at his left hip, a gold buckle ------------------------------------------------
hard('spin__coat', lambda bm: loft(bm, [(1.12, 0, .006, .232, .176), (.98, 0, .004, .245, .184), (.9, 0, .0, .25, .19)], 16, cap=False),
     outward=lambda c: (0, c.y, 0))
def sash(bm):
    loft(bm, [(1.13, 0, .008, .25, .192), (1.07, 0, .01, .255, .196), (1.0, 0, .008, .258, .198)], 18, cap=False)
    blob(bm, (.2, 1.06, .1), .05, (1.0, 1.2, .7), 1)                                                        # the knot
    tube(bm, [(.21, 1.04, .12), (.24, .9, .14), (.25, .74, .13)], [.045, .04, .03], 5)                       # its tails
    tube(bm, [(.19, 1.04, .13), (.19, .92, .17), (.21, .82, .17)], [.04, .035, .03], 5)
hard('spin__trim', sash)
hard('spin__gold', lambda bm: blob(bm, (0, 1.065, .2), .036, (1.3, 1.0, .5), 1))

# ---- the coat's skirts: two front panels split at the middle, a long back tail torn at the hem; gold hems -------------------
def skirt(name, x0, x1, z, top, hem, seed, rag):
    sz = 1 if z > 0 else -1
    def at(u, v):
        x = x0 + (x1 - x0) * u; x *= 1 + .25 * v
        a = math.asin(max(-1, min(1, x / .3)))
        return (x, top + (hem - top) * v, z * math.cos(a) + sz * (.06 * v))
    return lambda bm: sheet(bm, 4, 5, at, ragged=rag, seed=seed)
hard('loinF__coat', lambda bm: (skirt('', -.27, -.02, .2, 1.0, .36, 3, .05)(bm), skirt('', .02, .27, .2, 1.0, .38, 5, .05)(bm)))
def back_tail(u, v):
    x = (u - .5) * (.56 + .2 * v); return (x, 1.0 + (.2 - 1.0) * v, -.2 - .05 * v - .02 * math.cos((u - .5) * math.pi))
hard('loinB__coat', lambda bm: sheet(bm, 6, 6, back_tail, ragged=.09, seed=6))
def hems(bm):
    for x0, x1 in ((-.27, -.02), (.02, .27)):
        tube(bm, [((x0 + .005) * 1.25, .37, .25), ((x0 + .005) * 1.0, .7, .225), (x0 + .005, 1.0, .2)], [.012] * 3, 4)
        tube(bm, [((x1 - .005) * 1.25, .37, .25), ((x1 - .005) * 1.0, .7, .225), (x1 - .005, 1.0, .2)], [.012] * 3, 4)
hard('loinF__gold', hems)

# ---- the cape: a torn sail from a sunk ship, hung from his shoulders on a rope -------------------------------------------
TOP, HEM = 1.62, .03
def cloak_at(u, v):
    y = TOP + (HEM - TOP) * v; w = .7 + .5 * v ** .8
    x = (u - .5) * w
    bow = (.14 - .04 * v) * (1 - math.cos((u - .5) * math.pi))
    z = -.255 - .1 * v ** 1.2 - .05 * math.sin(v * math.pi) + bow
    if v < .08: z += .07 * (1 - v / .08) ** 2
    return (x, y, z)
SEGS = [('capeA', 1.58), ('capeB', 1.16), ('capeC', .74), ('capeD', .38)]
def v_of(y): return (TOP - y) / (TOP - HEM)
for i, (bone, y0) in enumerate(SEGS[:3]):
    v0, v1 = (0 if i == 0 else v_of(y0)), v_of(SEGS[i + 1][1])
    hard(f'{bone}__sail', lambda bm, v0=v0, v1=v1, rows=(3 if i == 0 else 2): sheet(bm, 10, rows, lambda u, v: cloak_at(u, v0 + (v1 - v0) * v)))
def strips(bm):
    r = random.Random(9); n = 7; v0 = v_of(.38)
    for k in range(n):
        u0, u1 = k / n + .01, (k + 1) / n - .01; ln = r.uniform(.6, 1.0)
        sheet(bm, 2, 3, lambda u, v, u0=u0, u1=u1, ln=ln: cloak_at(u0 + (u1 - u0) * u, v0 + (1 - v0) * ln * v), ragged=.08, seed=k + 30)
hard('capeD__sail', strips)
def seams(bm):   # the sail's dark seams and patches, so it reads as canvas and not a sheet
    for u in (.25, .5, .75):
        tube(bm, [Vector(cloak_at(u, v)) + Vector((0, 0, -.006)) for v in (.05, .25, .45)], [.007] * 3, 4)
    tube(bm, [Vector(cloak_at(u / 10, .02)) + Vector((0, .01, .01)) for u in range(11)], [.018] * 11, 5)   # the rope it hangs from
hard('capeA__rope', seams)

# ---- arms: coat sleeves; the right shoulder a great gold epaulette, the left a pauldron of ship's planking, barnacled --------
PY = 1.6
for s, n in ((1, 'L'), (-1, 'R')):
    x = s * SX
    hard(f'arm{n}__coat', lambda bm, x=x: loft(bm, [(1.64, x, 0, .1, .1), (1.42, x, 0, .094, .094), (EL + .03, x, 0, .084, .084)], 10, cap=True))
def epaulette(bm):
    x = -SX; shell(bm, (x - .01, PY + .01, -.005), .16, .07, .15, 0, math.pi / 2, 0, math.tau, nu=14, nv=3)
    for k in range(13):   # its fringe: heavy bullion cords hanging round the outer rim
        a = -math.pi / 2 - 1.5 + 3.0 * k / 12
        p = Vector((x - .01 + math.sin(a) * .155, PY + .0, -.005 + math.cos(a) * .145))
        tube(bm, [p, p + Vector((math.sin(a) * .02, -.11, math.cos(a) * .02))], [.012, .01], 4)
hard('armR__gold', epaulette, thick=.012)
PL = (SX + .03, PY - .04, -.01)
def planks(bm):   # four curved strakes of a hull over the shoulder, stepped like a ship's side, overhanging
    for k in range(4):   # from the top down the outside, each strake lapping out over the one below
        e1, e0 = 1.35 - k * .42, 1.35 - k * .42 - .5
        shell(bm, PL, .25 + k * .012, .24, .25 + k * .01, e0, e1, -.25, math.pi + .25, nu=10, nv=1)
hard('armL__wood', planks, thick=.03)
def bands(bm):   # iron straps over the strakes, rivets, and a broken rib standing up off the back
    for a in (.35, 1.57, 2.8):
        tube(bm, [(PL[0] + math.sin(a) * .272 * math.cos(e), PL[1] + math.sin(e) * .255, PL[2] + math.cos(a) * .27 * math.cos(e)) for e in (1.4, .9, .4, -.1, -.45)], [.013] * 5, 4)
    tube(bm, [(PL[0] - .02, PL[1] + .12, PL[2] - .12), (PL[0] + .01, PL[1] + .27, PL[2] - .2), (PL[0] + .05, PL[1] + .36, PL[2] - .19)], [.03, .022, .008], 5)
hard('armL__iron', bands)
def barnacles(bm):   # barnacles and shells crusted on the planking
    r = random.Random(17)
    for k in range(10):
        a, e = r.uniform(.3, 2.8), r.uniform(-.4, .9)
        p = (PL[0] + math.sin(a) * .29 * math.cos(e), PL[1] + math.sin(e) * .27, PL[2] + math.cos(a) * .29 * math.cos(e))
        blob(bm, p, r.uniform(.014, .024), (1, .7, 1), 1)
hard('armL__shell', barnacles)

# ---- forearms: sleeves, great turned-back cuffs in red with gold lace; the right hand gloved round the hilt, the left a claw ----
for s, n in ((1, 'L'), (-1, 'R')):
    x = s * SX
    hard(f'elbow{n}__coat', lambda bm, x=x: loft(bm, [(EL + .02, x, 0, .084, .084), (WR + .25, x, 0, .078, .078)], 10, cap=False),
         outward=lambda c, x=x: (x, c.y, 0))
    hard(f'elbow{n}__trim', lambda bm, x=x: loft(bm, [(WR + .25, x, 0, .1, .104), (WR + .2, x, 0, .098, .1), (WR + .08, x, 0, .094, .097), (WR + .06, x, 0, .07, .07)], 12, cap=False),
         outward=lambda c, x=x: (x, c.y, 0))
    hard(f'elbow{n}__gold', lambda bm, x=x: loft(bm, [(WR + .265, x, 0, .106, .11), (WR + .245, x, 0, .106, .11)], 12, cap=False),
         outward=lambda c, x=x: (x, c.y, 0))
def glove(bm):   # the right fist closed round the grip (along z through the wrist)
    x, s = -SX, -1
    blob(bm, (x + s * .028, WR - .02, 0), .06, (.62, 1.0, 1.12), 1)
    for zf in (-.04, -.013, .014, .04):
        tube(bm, [(x + s * .041, WR - .026, zf), (x + s * .03, WR - .083, zf * 1.1), (x - s * .027, WR - .089, zf * 1.1), (x - s * .048, WR - .04, zf)],
             [.021, .02, .018, .016], 5)
    tube(bm, [(x + s * .02, WR - .007, .062), (x - s * .015, WR, .075), (x - s * .048, WR - .011, .067)], [.02, .018, .015], 5)
soft('elbowR__leather', glove, 260, voxel=.006)
def claw(bm):   # the left hand: old, long-fingered, open and hooked, the nails grown into talons
    x = SX
    blob(bm, (x, WR - .04, .005), .052, (.55, 1.05, 1.0), 1)
    for k, zf in enumerate((-.036, -.012, .012, .036)):
        ln = (.1, .12, .125, .11)[k]
        tube(bm, [(x, WR - .08, zf), (x - .008, WR - .08 - ln * .5, zf * 1.25 + .012), (x - .03, WR - .08 - ln, zf * 1.35 + .03)], [.014, .012, .009], 5)
    tube(bm, [(x - .02, WR - .045, .045), (x - .045, WR - .09, .07), (x - .06, WR - .13, .065)], [.015, .012, .009], 5)
soft('elbowL__skin', claw, 400, voxel=.0055)
def talons(bm):
    for k, zf in enumerate((-.036, -.012, .012, .036)):
        ln = (.1, .12, .125, .11)[k]; b = Vector((x0 := SX - .03, WR - .08 - ln, zf * 1.35 + .03))
        tube(bm, [b, b + Vector((-.02, -.035, .02))], [.008, .002], 4)
    tube(bm, [(SX - .06, WR - .13, .065), (SX - .08, WR - .16, .08)], [.008, .002], 4)
hard('elbowL__void', talons)
def rings(bm):
    for zf in (-.012, .036):
        loft(bm, [(WR - .1, SX - .004, zf * 1.25 + .012, .017, .017), (WR - .112, SX - .005, zf * 1.25 + .013, .017, .017)], 8, cap=False)
hard('elbowL__gold.1', rings, outward=lambda c: (SX - .004, c.y, c.z))

# ---- legs: dark breeches; the left in a tall cuffed sea boot, the right ends at the knee on an iron-bound peg of ship's oak ----
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .15
    hard(f'leg{n}__trousers', lambda bm, hx=hx: loft(bm, [(.97, hx, -.01, .14, .14), (.72, hx * 1.04, .0, .12, .12), (.47, hx, .01, .1, .1)], 10, cap=True))
hard('legL__boots', lambda bm: loft(bm, [(.64, .15, .02, .14, .14), (.56, .15, .02, .128, .13), (.47, .15, .02, .108, .11)], 12, cap=False),
     outward=lambda c: (.15, c.y, .02))
def boot(bm):
    hx = .15
    loft(bm, [(.46, hx, .01, .1, .102), (.3, hx, -.004, .092, .096), (.16, hx, .0, .08, .084), (.1, hx, .005, .08, .085)], 10, cap=True)
    blob(bm, (hx, .07, .06), .085, (1.0, .75, 1.6), 1)
    blob(bm, (hx, .05, -.045), .06, (1.0, .85, .9), 1)
soft('kneeL__boots', boot, 300, voxel=.008)
def peg_strap(bm):   # leather straps holding the peg's cup to the stump
    for y in (.5, .42):
        loft(bm, [(y + .015, -.15, .01, .108, .108), (y - .015, -.15, .01, .108, .108)], 10, cap=False)
hard('legR__leather', peg_strap, outward=lambda c: (-.15, c.y, .01))
def peg(bm):
    hx = -.15
    loft(bm, [(.46, hx, .01, .095, .095), (.38, hx, .012, .07, .07), (.3, hx, .012, .05, .05), (.06, hx, .01, .04, .04), (.02, hx, .01, .035, .035)], 8, cap=True)
hard('kneeR__wood', peg)
def peg_iron(bm):
    hx = -.15
    for y0, r in ((.4, .078), (.2, .046)):
        loft(bm, [(y0 + .015, hx, .012, r, r), (y0 - .015, hx, .012, r, r)], 8, cap=False)
    loft(bm, [(.05, hx, .01, .045, .045), (0.0, hx, .01, .045, .045)], 8, cap=True)
hard('kneeR__iron', peg_iron, outward=lambda c: (-.15, c.y, .01))

# ==== THE GREAT CUTLASS (on the weapon bone): the sword of his youth, grown with him ==========================================
# Along +z through the right fist (x -SX, y WR - .05), its flat facing x, its edge down (-y) and its back up. Broad and heavy,
# widening to a clipped point and curving back; nicked along the edge, a dark fuller under the spine; a gold basket guard round
# the fist with a knuckle bow; a short grip with room under it for his left hand on the pommel's ring. 1.75x makes it 2.6 m.
BX, BY = -SX, WR - .05
L = 1.42
def spine_y(z): return BY + .16 * (max(0, z) / L) ** 2                       # the blade sweeps up as it goes
def blade(bm):
    r = random.Random(5); rings_ = []
    zs = [.1 + (L - .1) * i / 16 for i in range(17)]
    for i, z in enumerate(zs):
        t = i / 16; w = .062 + .07 * t ** 1.4                                    # widening toward the head
        if t > .82: w *= max(.05, 1 - (t - .82) / .18) ** .8                     # the clipped point
        nick = .012 if (i in (5, 9, 12)) else 0
        th = .016 * (1 - .5 * t) + .003; sy = spine_y(z)
        rings_.append([bm.verts.new(G(BX, sy + .01, z)), bm.verts.new(G(BX + th, sy - .005, z)), bm.verts.new(G(BX + th * .5, sy - w * .7, z)),
                       bm.verts.new(G(BX, sy - w * 2 + nick, z)), bm.verts.new(G(BX - th * .5, sy - w * .7, z)), bm.verts.new(G(BX - th, sy - .005, z))])
    bridge(bm, rings_, True, False)
    bm.faces.new(list(reversed(rings_[0])))
    tip = bm.verts.new(G(BX, spine_y(L + .06) - .03, L + .06)); rr = rings_[-1]
    for k in range(6): bm.faces.new((rr[k], rr[(k + 1) % 6], tip))
hard('weapon__blade', blade)
def fuller(bm):
    for s in (1, -1):
        pts = [(BX + s * .0175, spine_y(z) - .03, z) for z in (.14, .5, .9, 1.05)]
        tube(bm, pts, [.01, .01, .008, .002], 4)
hard('weapon__dark', fuller)
def guard(bm):   # a gold basket: a shell round the outside of the fist, a knuckle bow, a curled quillon
    shell(bm, (BX, BY - .02, .055), .1, .12, .05, -math.pi / 2, math.pi / 2, -math.pi / 2, math.pi / 2, nu=8, nv=6,
          warp=lambda p, a, e: (p.x, p.y, .055 - abs(p.z - .055) * 1.2 - .02 * math.cos(e)))
    tube(bm, [(BX, BY - .08, .07), (BX, BY - .135, .02), (BX, BY - .14, -.08), (BX, BY - .09, -.16), (BX, BY - .02, -.19)], [.014, .013, .013, .012, .012], 6)
    tube(bm, [(BX, BY + .0, .075), (BX, BY + .08, .085), (BX, BY + .12, .06), (BX, BY + .1, .03)], [.016, .014, .012, .01], 6)
    blob(bm, (BX, BY, -.215), .04, (1, 1, 1.1), 1)                                 # the pommel, a lion's knob worn smooth
hard('weapon__gold', guard)
hard('weapon__leather', lambda bm: tube(bm, [(BX, BY, .06 - k * .028) for k in range(10)], [.024 if k % 2 else .021 for k in range(10)], 7))
def crust(bm):   # sea-rust blooms up the blade's back near the guard
    r = random.Random(3)
    for k in range(5):
        z = r.uniform(.15, .5); blob(bm, (BX + r.choice((-1, 1)) * .014, spine_y(z) - r.uniform(.0, .04), z), r.uniform(.016, .026), (.4, 1, 1.2), 1)
hard('weapon__iron', crust)

result = tally()
