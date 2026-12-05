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
from sdf_sculpt import v3, sphere, ellipsoid, chain, Prim
from toon import lerp
from toon_rig import P, Rig, surface
from crew_lib import body, glare
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.36, 0.17, 0.09), 'eye': (1, 1, 1), 'dark': (0.01, 0.005, 0.004), 'hair': (0.012, 0.01, 0.01), 'trim': (0.85, 0.55, 0.12), 'scarf': (0.35, 0.03, 0.02)}
R = Rig('odo:', COL)
B = body(2.0, 0.37, head=0.072, neck=0.04, hy=-0.006)   # a size over the executioner's skull: at his 1.6x and the game camera a .12 head read as "an orange ball" (pass 321's judge)
def F(name): return B.field(name)

# (pass 330, the judges on pass 321: "an orange ball" at the game camera) The head is carved, not an egg: a low flat
# crown under a dark knotted kerchief, a heavy brow shelf the eyes sit under, cheekbones, a broad flat nose with a bridge,
# a wide jaw, and a big black spade beard from ear to ear. The kerchief on top and the beard below leave a band of face
# between, darker skin than before (MODEL_DEFS.crewMate's skin), so the silhouette is a skull, not a ball.
B.head(dict(open=0.55, grin=0.1, brow=0.5, eye=1.35, nose=0.01, jaw=1.35, ears=1.1, chin=0.8, gaze=(0.0, 0.0), browh=0.95))
glare(B, tilt=0.42, width=0.26, thick=0.13, lift=0.36, depth=-1.1)
u = B.rh; hy = B.hy; hz = B.hz
def H(x, y, z): return v3((x * u, y * u + hy, hz + z * u))
from sdf_sculpt import rbox, frame
sk = B.F['skin']
sk.add(ellipsoid(H(0, 0.0, 0.1), (0.98 * u, 0.9 * u, 0.72 * u)), 0.12 * u)                 # a broad, low crown
sk.add(rbox(H(0, -0.82, 0.3), (0.8 * u, 0.2 * u, 0.12 * u), rad=0.1 * u), 0.14 * u)            # the brow shelf, sticking out over the eyes
for sx in (-1, 1):
    sk.add(ellipsoid(H(sx * 0.58, -0.62, -0.1), (0.3 * u, 0.25 * u, 0.2 * u)), 0.12 * u)       # cheekbones
sk.add(chain([H(0, -0.98, 0.22), H(0, -1.12, 0.0), H(0, -1.22, -0.2)], [0.13 * u, 0.16 * u, 0.2 * u], 0.04 * u), 0.06 * u)   # the nose's bridge
sk.add(ellipsoid(H(0, -1.12, -0.24), (0.32 * u, 0.2 * u, 0.15 * u)), 0.08 * u)               # broad flat nostrils
sk.add(ellipsoid(H(0, -0.32, -0.7), (1.0 * u, 0.72 * u, 0.5 * u)), 0.2 * u)                   # a wide jaw
ey, dk = B.F['eye'], B.F['dark']
for sx in (-1, 1):   # the eyes brought out to the face's new front, under the shelf
    c = H(sx * 0.36, -0.97, 0.06)
    ey.add(ellipsoid(c, (0.24 * u, 0.08 * u, 0.2 * u)), 0.0)   # (pass 334) bigger whites
    dk.add(ellipsoid(c + v3((sx * -0.02 * u, -0.06 * u, -0.01 * u)), (0.09 * u, 0.05 * u, 0.12 * u)), 0.0)
sc = sk.copy('scarf'); sc.a = sc.a - np.float32(0.13 * u)   # the kerchief: the crown's own shape grown a cloth's thickness,
sc.clip(Prim(lambda x, y, z: (hz + 0.42 * u - 0.55 * np.maximum(y - hy, 0)) - z, H(-9, -9, 9), H(9, 9, -9)), 0.03 * u)   # tied low over the brow and the back of the skull
sc.add(ellipsoid(H(0, 1.12, 0.05), (0.36 * u, 0.3 * u, 0.3 * u)), 0.06 * u)   # the knot at the back
for sx in (-1, 1):
    sc.add(chain([H(sx * 0.12, 1.2, 0.0), H(sx * 0.3, 1.32, -0.45), H(sx * 0.45, 1.3, -1.0)], [0.2 * u, 0.16 * u, 0.09 * u], 0.03 * u), 0.04 * u)
bd = F('hair')   # the spade beard from ear to ear, under the snarl, and two thick braids down his chest
bd.add(ellipsoid(H(0, -0.5, -1.0), (1.08 * u, 0.62 * u, 0.62 * u)), 0.0)
for sx in (-1, 1):
    bd.add(ellipsoid(H(sx * 0.85, -0.2, -0.4), (0.26 * u, 0.42 * u, 0.6 * u)), 0.25 * u)      # sideburns into the beard
    bd.add(chain([H(sx * 0.18, -1.16, -0.38), H(sx * 0.55, -1.02, -0.45), H(sx * 0.8, -0.8, -0.8)], [0.17 * u, 0.15 * u, 0.09 * u], 0.03 * u), 0.03 * u)   # the moustache
    braid = [H(sx * 0.3, -0.75, -1.3), H(sx * 0.34, -0.8, -1.8), H(sx * 0.3, -0.75, -2.4)]
    bd.add(chain(braid, [0.26 * u, 0.22 * u, 0.15 * u], 0.04 * u), 0.08 * u)
    for t in (0.3, 0.65): bd.add(sphere(lerp(braid[0], braid[2], t), 0.22 * u), 0.04 * u)
bd.sub(ellipsoid(H(0, -1.02, -0.6), (0.4 * u, 0.4 * u, 0.24 * u)), 0.05 * u)                  # room for the snarl
R.put('head', 'skin', surface(sk, 200))
R.put('head', 'eye', surface(B.F['eye'], 64, 2, 1)); R.put('head', 'dark', surface(B.F['dark'], 120, 2, 1))
R.put('head', 'hair', surface(bd, 180)); R.put('head', 'scarf', surface(sc, 120))
for sx in (-1, 1):
    for t in (0.47, 0.85): R.put('head', 'trim', TP.revolve('trim', [(0.2 * u, 0.07 * u), (0.26 * u, 0.0), (0.2 * u, -0.07 * u), (0.14 * u, 0.0)],
                                                         c=tuple(lerp(H(sx * 0.3, -0.75, -1.3), H(sx * 0.3, -0.75, -2.4), t)), axis=(0, 0, 1), seg=7, subd=0))   # gold rings on the braids
    R.put('head', 'trim', TP.revolve('trim', [(0.24 * u, 0.05 * u), (0.3 * u, 0.0), (0.24 * u, -0.05 * u), (0.18 * u, 0.0)], c=tuple(H(sx * 1.0, -0.1, -0.45)), axis=(0, -1, 0), seg=9, subd=0))   # a hoop in each ear
names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
