# The Rending Brother, Stormhold's miniboss (docs/story/stormhold-progress.md "Foes"; pass 441): the eldest of Mother
# Agathe's sons, bigger than his brothers, bald and bearded, bare thick forearms, a stained leather flensing apron over
# her storm-yellow oilskin, black sea boots; a long-handled flensing hook in his right fist (the weapon bone, along +z:
# an ash shaft, a great black iron hook). The game draws him 1.9x (MODEL_DEFS.shBrother).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- sh_brother --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, stormhold_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, stormhold_kit): importlib.reload(m)
from hookrock_kit import *
from stormhold_kit import COL, head, souwester, oilskin, legs, pole, flat_blade
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.46, 1.2
POST = {'armL': (-0.25, 0, -0.45), 'elbowL': (-0.9, 0, 0), 'armR': (-0.25, 0, 0.3), 'elbowR': (-0.6, 0, 0)}
Fg = Figure('shbro:', dict(COL, apron=(0.3, 0.18, 0.1), stain=(0.35, 0.06, 0.05)), SX=SX, arm=ARM, posture=POST)
u = 0.145
hc = head(Fg, u=u, hc=(0, 1.84, 0.03), cheeks=1.35, nose=1.4, scowl=0.6, grin=1.0)
bd = fld('beard', tuple(hc + (-0.25, -0.45, -0.05)), tuple(hc + (0.25, 0.0, 0.3)))   # a great spade beard
bd.add(E(hc + (0, -0.8 * u, 0.5 * u), (0.85 * u, 0.95 * u, 0.55 * u)), 0.04); bd.sub(E(hc + (0, -0.32 * u, 1.05 * u), (0.32 * u, 0.12 * u, 0.3 * u)), 0.01)
Fg.put('head', 'beard', surface(bd, 110))
oilskin(Fg, SX, chest=1.5, skirt=0.6, belly=1.35)
ap = fld('apron', (-0.5, 0.3, 0.2), (0.5, 1.6, 0.65))   # the leather apron, chest to shin, over the coat
ap.add(BX((0, 0.92, 0.37), (0.3, 0.52, 0.03), 0.02), 0.0); ap.add(BX((0, 1.42, 0.28), (0.2, 0.12, 0.03), 0.02), 0.03)
Fg.put('chest', 'apron', surface(ap, 160))
stn = fld('stain', (-0.3, 0.5, 0.35), (0.3, 1.3, 0.6), 0.005); stn.add(E((0.08, 0.85, 0.403), (0.12, 0.2, 0.012)), 0.02); stn.add(E((-0.12, 1.1, 0.403), (0.08, 0.1, 0.012)), 0.02)
Fg.put('chest', 'stain', surface(stn, 60, 2, 1))
legs(Fg, thick=1.5, boot=1.25)
g, tip = pole(Fg, 1.7, back=0.45, r=0.045)
hk = fld_around('iron', [tip + (-0.1, -0.1, -0.1), tip + (0.1, 0.6, 0.55)], 0.05, 0.006)
hk.add(CH([tip + (0, 0, -0.1), tip + (0, 0.05, 0.25), tip + (0, 0.3, 0.45), tip + (0, 0.55, 0.32), tip + (0, 0.5, 0.12)], [0.05, 0.05, 0.045, 0.03, 0.01], 0.0), 0.0)
Fg.put('weapon', 'iron', surface(hk, 120, 2, 1))
names = Fg.bake(5000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/sh_brother-stance.png')
