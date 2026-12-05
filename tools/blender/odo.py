# First Mate Odo's head (js/data/corvel-officers.js MODEL_DEFS.crewMate; pass 321, the judges on pass 314: the faces are
# the giveaway; he wore the executioner's patched face, its one glowing eye a speck at the game camera). Only the head
# bone's pieces, named odo:head__<slot>, worn on the executioner's figure (tools/blender/executioner.py) in place of its
# head: the skull centred at game (0, 1.8, -.012), about .12 across, as that one is.
# The look: a big bald bosun's dome, a heavy brow, big white eyes glaring under thick black brows, a broad flat nose, a
# black spade beard in two thick braids bound in gold rings, a gold hoop in each ear. Nothing of his Captain's hat.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- odo --export
import importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender, crew_lib
for m in (sdf_blender, toon_props, toon, toon_rig, crew_lib): importlib.reload(m)
from sdf_sculpt import v3, sphere, ellipsoid, chain
from toon import lerp
from toon_rig import P, Rig, surface
from crew_lib import body, glare
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.55, 0.26, 0.14), 'eye': (1, 1, 1), 'dark': (0.01, 0.005, 0.004), 'hair': (0.012, 0.01, 0.01), 'trim': (0.85, 0.55, 0.12)}
R = Rig('odo:', COL)
B = body(2.0, 0.37, head=0.072, neck=0.04, hy=-0.006)   # a size over the executioner's skull: at his 1.6x and the game camera a .12 head read as "an orange ball" (pass 321's judge)
def F(name): return B.field(name)

B.head(dict(open=0.55, grin=0.1, brow=0.5, eye=1.45, nose=1.5, jaw=1.3, ears=1.1, chin=0.8, gaze=(0.0, 0.0), browh=1.2))
glare(B, tilt=0.42, width=0.25, thick=0.11, lift=0.44, depth=-0.84)
u = B.rh; hy = B.hy; hz = B.hz
def H(x, y, z): return v3((x * u, y * u + hy, hz + z * u))
sk = B.F['skin']
sk.add(ellipsoid(H(0, 0.1, 0.2), (0.98 * u, 0.95 * u, 0.78 * u)), 0.25 * u)                 # the bald dome, broad
sk.add(ellipsoid(H(0, -0.78, 0.42), (0.7 * u, 0.2 * u, 0.12 * u)), 0.12 * u)                  # the heavy brow ridge
bd = F('hair')   # the spade beard from ear to ear, under the snarl, and two thick braids down his chest
bd.add(ellipsoid(H(0, -0.45, -1.0), (0.95 * u, 0.55 * u, 0.55 * u)), 0.0)
for sx in (-1, 1):
    bd.add(ellipsoid(H(sx * 0.78, -0.25, -0.45), (0.25 * u, 0.4 * u, 0.55 * u)), 0.25 * u)
    bd.add(chain([H(sx * 0.2, -0.98, -0.3), H(sx * 0.55, -0.92, -0.38), H(sx * 0.75, -0.75, -0.75)], [0.16 * u, 0.14 * u, 0.08 * u], 0.03 * u), 0.03 * u)   # the moustache
    braid = [H(sx * 0.3, -0.7, -1.2), H(sx * 0.34, -0.75, -1.7), H(sx * 0.3, -0.7, -2.3)]
    bd.add(chain(braid, [0.26 * u, 0.22 * u, 0.15 * u], 0.04 * u), 0.08 * u)
    for t in (0.3, 0.65): bd.add(sphere(lerp(braid[0], braid[2], t), 0.22 * u), 0.04 * u)
bd.sub(ellipsoid(H(0, -0.95, -0.52), (0.42 * u, 0.4 * u, 0.26 * u)), 0.05 * u)                  # room for the snarl
R.put('head', 'skin', surface(sk, 170))
R.put('head', 'eye', surface(B.F['eye'], 64, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 120, 2, 1))
R.put('head', 'hair', surface(bd, 160))
for sx in (-1, 1):
    for t in (0.47, 0.85): R.put('head', 'trim', TP.revolve('trim', [(0.2 * u, 0.07 * u), (0.26 * u, 0.0), (0.2 * u, -0.07 * u), (0.14 * u, 0.0)],
                                                         c=tuple(lerp(H(sx * 0.3, -0.7, -1.2), H(sx * 0.3, -0.7, -2.3), t)), axis=(0, 0, 1), seg=7, subd=0))   # gold rings on the braids
    R.put('head', 'trim', TP.revolve('trim', [(0.24 * u, 0.05 * u), (0.3 * u, 0.0), (0.24 * u, -0.05 * u), (0.18 * u, 0.0)], c=tuple(H(sx * 0.95, -0.1, -0.5)), axis=(0, -1, 0), seg=9, subd=0))   # a hoop in each ear
names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
