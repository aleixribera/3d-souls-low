# First Mate Odo's boarding axe (js/data/corvel-officers.js MODEL_DEFS.crewMate; pass 314, BACKLOG pass 311: "his one-
# handed grip at the haft's end reads weightless"). A long-hafted bearded axe held in both hands: the right fist low on
# the haft, the left up it (the model's `grip`, Rig.holdHaft). Only the weapon bone's pieces, named mateaxe:weapon__<slot>,
# worn by the executioner's figure (tools/blender/executioner.py), so they sit at its rest pose: the right wrist at
# (-.37, .938, 0) (js/bodykit.js boneSpec: shoulderX .37, the right arm's length 1.02), the haft along +z through the
# fist .045 below it. The edge on +y (as Brann's bill: his key poses' haft roll turns it), a square poll on -y.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- mate_axe --export
import math, importlib
import bpy, bmesh
import numpy as np
import toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon_rig): importlib.reload(m)
from sdf_sculpt import Field, Grid, v3, sphere, ellipsoid, chain
from toon_rig import P, Rig, surface, decimate
from mathutils import Vector
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'blade': (0.55, 0.56, 0.6), 'haft': (0.3, 0.16, 0.07), 'iron': (0.05, 0.05, 0.06), 'leather': (0.06, 0.03, 0.015), 'sash': (0.69, 0.05, 0.023)}
R = Rig('mateaxe:', COL)
BX, BY = -0.37, 0.938 - 0.045
HEAD = 0.84
def W(z, dy=0.0, dx=0.0): return tuple(P(BX + dx, BY + dy, z))

R.put('weapon', 'haft', TP.tube('haft', [W(z) for z in np.linspace(-0.3, HEAD + 0.16, 7)], [0.028, 0.029, 0.029, 0.028, 0.027, 0.027, 0.026], seg=10, subd=1))
R.put('weapon', 'iron', TP.revolve('iron', [(0.0, 0.0), (0.04, 0.012), (0.042, 0.05), (0.032, 0.08), (0.0, 0.085)], c=W(-0.36), axis=tuple(P(0, 0, 1)), seg=10, subd=1))   # the butt's knob
R.put('weapon', 'iron', TP.revolve('iron', [(0.0, 0.0), (0.034, 0.0), (0.03, 0.04), (0.0, 0.05)], c=W(HEAD + 0.15), axis=tuple(P(0, 0, 1)), seg=10, subd=1))      # the cap over the head
for z in (HEAD - 0.2, HEAD - 0.32):   # iron bands under the head
    R.put('weapon', 'iron', TP.revolve('iron', [(0.032, 0.02), (0.036, 0.0), (0.032, -0.02)], c=W(z), axis=tuple(P(0, 0, 1)), seg=10, subd=1))
for z0, z1 in ((-0.12, 0.1), (0.3, 0.5)):   # leather wraps where his fists go
    R.put('weapon', 'leather', TP.revolve('leather', [(0.03, (z1 - z0) / 2), (0.035, (z1 - z0) / 2 - 0.02), (0.036, 0.0), (0.035, -(z1 - z0) / 2 + 0.02), (0.03, -(z1 - z0) / 2)],
                                          c=W((z0 + z1) / 2), axis=tuple(P(0, 0, 1)), seg=10, subd=1))

# the head: a broad bearded blade, its crescent edge on +y, the beard hooked down along the haft (a boarding axe's)
OUT = [(0.02, 0.11), (0.09, 0.12), (0.17, 0.17), (0.27, 0.21), (0.32, 0.13), (0.345, 0.0), (0.33, -0.12), (0.28, -0.22), (0.19, -0.31),
       (0.13, -0.23), (0.08, -0.11), (0.02, -0.07)]
def thick(dy): return 0.004 + 0.022 * (1 - min(1, max(0, (dy - 0.05) / 0.27))) ** 1.3
bm = bmesh.new(); a = []; b = []
for dy, dz in OUT:
    t = thick(dy)
    a.append(bm.verts.new(W(HEAD + dz, dy=dy, dx=-t))); b.append(bm.verts.new(W(HEAD + dz, dy=dy, dx=t)))
bm.faces.new(a); bm.faces.new(list(reversed(b)))
n = len(OUT)
for i in range(n): bm.faces.new((a[(i + 1) % n], a[i], b[i], b[(i + 1) % n]))
bmesh.ops.triangulate(bm, faces=bm.faces[:])
R.put('weapon', 'blade', TP.mesh_from(bm, 'blade', 0, 0))
# the eye round the haft and a square poll behind it
R.put('weapon', 'iron', TP.revolve('iron', [(0.036, 0.13), (0.046, 0.1), (0.048, 0.0), (0.046, -0.1), (0.036, -0.12)], c=W(HEAD), axis=tuple(P(0, 0, 1)), seg=12, subd=1))
R.put('weapon', 'iron', TP.tube('iron', [W(HEAD, dy=-0.03), W(HEAD, dy=-0.09), W(HEAD, dy=-0.13)], [0.042, 0.036, 0.03], seg=4, subd=0))
# a red rag knotted under the head, its ends hanging
rg = Field(Grid(np.minimum(P(BX - 0.12, BY - 0.25, HEAD - 0.6), P(BX + 0.12, BY + 0.1, HEAD - 0.15)) - 0.03,
                np.maximum(P(BX - 0.12, BY - 0.25, HEAD - 0.6), P(BX + 0.12, BY + 0.1, HEAD - 0.15)) + 0.03, 0.006), 'sash')
rg.add(ellipsoid(v3(W(HEAD - 0.26)), (0.05, 0.05, 0.045)), 0.0)
rg.add(chain([v3(W(HEAD - 0.26)), v3(W(HEAD - 0.36, dy=-0.1)), v3(W(HEAD - 0.5, dy=-0.15, dx=0.03))], [0.04, 0.032, 0.014], 0.01), 0.02)
rg.add(chain([v3(W(HEAD - 0.26)), v3(W(HEAD - 0.38, dy=-0.05, dx=-0.04)), v3(W(HEAD - 0.52, dy=-0.06, dx=-0.06))], [0.035, 0.028, 0.012], 0.01), 0.02)
R.put('weapon', 'sash', surface(rg, 90, 2, 1))

CAP = {'weapon': {'iron': 200, 'haft': 90, 'leather': 80}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        each = max(24, cap // len(obs))
        for o in obs: decimate(o, each)
names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
