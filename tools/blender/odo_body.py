# First Mate Odo's own coat and legs (js/data/corvel-officers.js MODEL_DEFS.crewMate; pass 337, the judges on pass 334:
# "his fringe looks noisy", "his legs too thin"). He wears the executioner's figure (tools/blender/executioner.py, its
# bones and game axes: x the figure's left, y up, z forward), but its feathered leaf-scales (the hauberk's rows, the
# lapels, the mantle, the peplum, the pauldrons) drew a ragged blue fringe at the game camera, and its cuisses and boots
# read thin under his 1.6x frame. These pieces stand in for them, named odob:<bone>__<slot>:
# - a bosun's cobalt coat over the chest, smooth, open in a V on the dark undertunic, its fronts edged in gold;
# - smooth round shoulder caps edged in gold, no leaves;
# - a short clean coat skirt round the waist over the old skirt's panels, a gold band at its hem;
# - thick navy breeches and heavy boots with broad turned-down cuffs: a bosun's sturdy legs.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- odo_body --export
import math, importlib
import figure_lib, snow_lib; importlib.reload(snow_lib); importlib.reload(figure_lib)
from snow_lib import G, blob
from figure_lib import begin, soft, hard, loft, shell, tube, sheet, tally
from mathutils import Vector

begin({'coat': (0.08, 0.2, 0.62), 'trim': (0.85, 0.6, 0.15), 'sleeve': (0.05, 0.08, 0.2), 'darkLeather': (0.06, 0.04, 0.03)}, prefix='odob:')

# the executioner's torso rows (y, cx, cz, rx, rz), as in executioner.py
TORSO = [(.99, 0, .0, .19, .14), (1.12, 0, .006, .2, .146), (1.27, 0, .016, .226, .16), (1.42, 0, .01, .24, .16),
         (1.52, 0, -.006, .226, .15), (1.585, 0, -.016, .17, .12), (1.635, 0, -.02, .1, .086)]
def torso_at(y):
    rows = sorted(TORSO)
    for (y0, _, c0, x0, z0), (y1, _, c1, x1, z1) in zip(rows, rows[1:]):
        if y0 <= y <= y1:
            k = (y - y0) / (y1 - y0); return (c0 + (c1 - c0) * k, x0 + (x1 - x0) * k, z0 + (z1 - z0) * k)
    return rows[0][2:] if y < rows[0][0] else rows[-1][2:]

# ---- the coat over the chest: the torso grown a cloth's thickness, open in a V at the front ----------------------------
OFF = .03
def v_half(y):   # the V's half-angle at height y: wide at the collar, closed at the belly
    return max(0.0, .55 * (y - 1.2) / .44)
def coat(bm):
    rows = []
    ys = [.97, 1.06, 1.15, 1.24, 1.33, 1.42, 1.5, 1.56, 1.6]
    for y in ys:
        cz, rx, rz = torso_at(y); h = v_half(y); r = []
        for k in range(17):
            a = h + (math.tau - 2 * h) * k / 16
            r.append(bm.verts.new(G(math.sin(a) * (rx + OFF), y, cz + math.cos(a) * (rz + OFF))))
        rows.append(r)
    for r0, r1 in zip(rows, rows[1:]):
        for i in range(16): bm.faces.new((r0[i], r0[i + 1], r1[i + 1], r1[i]))
hard('chest__coat', coat, thick=.014, outward=lambda c: Vector((0, c.y, torso_at(c.y)[0])))

def edges(bm):   # gold edging down both fronts of the V
    for s in (-1, 1):
        def at(u, v, s=s):
            y = 1.6 - .38 * v; cz, rx, rz = torso_at(y); a = s * (v_half(y) + .07 * u)
            return (math.sin(a) * (rx + OFF + .012), y, cz + math.cos(a) * (rz + OFF + .012))
        sheet(bm, 1, 6, at)
hard('chest__trim', edges, thick=.008, outward=lambda c: Vector((0, c.y, torso_at(c.y)[0])))
hard('chest__trim.1', lambda bm: loft(bm, [(1.64, 0, -.02, .13, .105), (1.6, 0, -.018, .16, .125)], 14, cap=False), thick=.012,
     outward=lambda c: Vector((0, c.y, -.02)))   # a gold-edged collar band round the neck

# ---- smooth shoulder caps, gold-edged --------------------------------------------------------------------------------------
SX = .37
for s, n in ((1, 'L'), (-1, 'R')):
    x = s * SX
    hard(f'arm{n}__coat', lambda bm, x=x, s=s: shell(bm, (x, 1.53, 0), .135, .1, .14, -.15, 1.5, -.3, math.pi + .3, nu=10, nv=5,
                                                        warp=lambda p, a, e, s=s, x=x: (x + s * (p[0] - x + .015), p[1], p[2])),
         thick=.014, outward=lambda c, x=x: Vector((x - math.copysign(.03, x), 1.5, 0)))
    hard(f'arm{n}__trim', lambda bm, x=x, s=s: loft(bm, [(1.53 - .1 * math.sin(.15) + .02, x + s * .02, 0, .14, .145), (1.49, x + s * .02, 0, .142, .147)], 12, cap=False),
         thick=.01, outward=lambda c, x=x: Vector((x, c.y, 0)))

# ---- the coat's short skirt round the waist, a gold band at its hem ---------------------------------------------------------
def skirt(bm):
    loft(bm, [(1.0, 0, 0, .215, .162), (.92, 0, 0, .245, .19), (.8, 0, 0, .27, .215)], 18, cap=False)
hard('spin__coat', skirt, thick=.014, outward=lambda c: Vector((0, c.y, 0)))
hard('spin__trim', lambda bm: loft(bm, [(.83, 0, 0, .268, .213), (.79, 0, 0, .275, .22)], 18, cap=False), thick=.01, outward=lambda c: Vector((0, c.y, 0)))

# ---- thick breeches and heavy cuffed boots -----------------------------------------------------------------------------------
for s, n in ((1, 'L'), (-1, 'R')):
    hx = s * .155
    soft(f'leg{n}__sleeve', lambda bm, hx=hx: loft(bm, [(.97, hx * .75, -.01, .13, .13), (.82, hx, 0, .135, .135), (.64, hx, .01, .118, .12),
                                                       (.47, hx, .012, .1, .102), (.42, hx, .012, .096, .098)], 12), 90, voxel=.01)
    def boot(bm, hx=hx):
        loft(bm, [(.5, hx, .006, .1, .102), (.46, hx, .006, .118, .12), (.4, hx, .004, .12, .122), (.38, hx, .002, .094, .098),
                  (.2, hx, -.004, .084, .09), (.09, hx, 0, .086, .095)], 12)                                         # the shaft under a broad cuff
        loft(bm, [(.13, hx, .03, .075, .11), (.07, hx, .085, .075, .15), (.02, hx, .1, .078, .16)], 10)                 # the foot
        blob(bm, (hx, .04, .22), .048, (1.0, .78, 1.3), 1)                                                           # the toe
        blob(bm, (hx, .05, -.05), .065, (1, 1, .9), 1)                                                               # the heel
    soft(f'knee{n}__darkLeather', boot, 140, voxel=.009)

result = tally()
