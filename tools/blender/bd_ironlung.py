# Old Ironlung, Brassdeep's miniboss (docs/story/brassdeep-progress.md "The foes"; pass 446): the salvage master, a
# barrel of a man in a hard-hat suit, the whole riveted helmet, a brass corselet and lead weights, both lead boots, and
# the great pump on his back: a timber case with two brass cylinders, a crank wheel, and every hose of his crew run into
# it. An anchor in his right fist (the weapon bone, along +z: an iron shank, curved arms, flukes). The game draws him 1.95x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- bd_ironlung --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, brassdeep_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, brassdeep_kit): importlib.reload(m)
from hookrock_kit import *
from brassdeep_kit import COL, head, bonnet, helmet, corselet, dress, legs, hose, pole
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.48, 1.18
POST = {'armL': (-0.25, 0, -0.45), 'elbowL': (-0.8, 0, 0), 'armR': (-0.25, 0, 0.3), 'elbowR': (-0.6, 0, 0)}
Fg = Figure('bdiron:', dict(COL, canvas=(0.5, 0.42, 0.32)), SX=SX, arm=ARM, posture=POST)
hc = np.array((0, 1.88, 0.06))
helmet(Fg, hc, R=0.3)
corselet(Fg, SX, chest=1.55)
dress(Fg, SX, chest=1.55, belly=1.35)
legs(Fg, thick=1.5, lead=(True, True), boot=1.15)
pc = fld('wood', (-0.6, 0.8, -0.95), (0.6, 1.9, -0.2))   # the pump's timber case on his back
pc.add(BX((0, 1.32, -0.56), (0.36, 0.4, 0.2), 0.04), 0.0)
Fg.put('chest', 'wood', surface(pc, 160))
cy = fld('brass', (-0.6, 0.8, -1.0), (0.6, 2.1, -0.2))   # its two brass cylinders, standing over his shoulders
for s in (-1, 1): cy.add(C((s * 0.2, 1.1, -0.62), (s * 0.2, 1.95, -0.62), 0.11, 0.11), 0.01); cy.add(S((s * 0.2, 1.97, -0.62), 0.12), 0.02)
Fg.put('chest', 'verd', surface(cy, 160))
wh = fld('iron', (-0.7, 0.9, -1.0), (0.7, 1.7, -0.3), 0.006)   # the crank wheel on its side, and its handle
wh.add(RING((0.42, 1.3, -0.56), (1, 0, 0), 0.24, 0.035), 0.0); wh.add(C((0.42, 1.3, -0.56), (0.5, 1.3, -0.56), 0.05, 0.05), 0.0)
for a in range(4): wh.add(C((0.42, 1.3, -0.56), (0.42, 1.3 + 0.22 * math.cos(a * math.pi / 2), -0.56 + 0.22 * math.sin(a * math.pi / 2)), 0.02, 0.02), 0.0)
Fg.put('chest', 'iron', surface(wh, 120))
for s in (-1, 1):   # hoses from the pump: one to his helmet, the others trailing to the deck behind him (his crew's)
    hose(Fg, [(s * 0.2, 1.75, -0.66), (s * 0.15, 2.0, -0.4), (s * 0.08, 1.95, -0.25)], r=0.045)
hose(Fg, [(-0.3, 1.1, -0.72), (-0.42, 0.9, -0.85), (-0.5, 0.6, -0.95)], r=0.05, bone='chest')
hose(Fg, [(0.28, 1.05, -0.72), (0.38, 0.85, -0.88), (0.44, 0.6, -1.0)], r=0.05, bone='chest')
g, tip = pole(Fg, 1.3, back=0.2, r=0.05, slot='iron')
an = fld_around('iron', [tip + (-0.6, -0.4, -0.5), tip + (0.6, 0.4, 0.3)], 0.06, 0.007)   # the anchor's crown, arms and flukes
an.add(CH([tip + (-0.5, 0, -0.35), tip + (-0.3, 0, -0.05), tip, tip + (0.3, 0, -0.05), tip + (0.5, 0, -0.35)], [0.05, 0.06, 0.07, 0.06, 0.05], 0.03), 0.02)
for s in (-1, 1): an.add(E(tip + (s * 0.5, 0, -0.38), (0.13, 0.04, 0.12)), 0.02)
an.add(RING(g + (0, 0, -0.25), (0, 0, 1), 0.12, 0.03), 0.0)
Fg.put('weapon', 'iron', surface(an, 160))
names = Fg.bake(7000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/bd_ironlung-stance.png')
