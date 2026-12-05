# The Whaler, one of Mother Agathe's sons (docs/story/stormhold-progress.md "Foes"; pass 441): enormous and
# well-mannered, a barrel of a man in her storm-yellow oilskin, a sou'wester pushed back off a big clean-shaven face, a
# coil of rope over one shoulder, black sea boots; a long whaleboat oar in his right fist (the weapon bone, along +z).
# The game draws him 1.75x (MODEL_DEFS.shWhaler).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- sh_whaler --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, stormhold_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, stormhold_kit): importlib.reload(m)
from hookrock_kit import *
from stormhold_kit import COL, head, souwester, oilskin, legs, pole, flat_blade
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.42, 1.15
POST = {'armL': (-0.3, 0, -0.3), 'elbowL': (-0.7, 0, 0), 'armR': (-0.2, 0, 0.25), 'elbowR': (-0.5, 0, 0)}
Fg = Figure('shwhale:', COL, SX=SX, arm=ARM, posture=POST)
u = 0.14
hc = head(Fg, u=u, hc=(0, 1.83, 0.02), cheeks=1.3, nose=1.3, scowl=0.2, grin=1.2)   # a big polite face
souwester(Fg, hc, u, big=1.05)
oilskin(Fg, SX, chest=1.4, skirt=0.62, belly=1.25)
legs(Fg, thick=1.4, boot=1.2)
rp = fld('rope', (-0.6, 0.9, -0.4), (0.6, 1.75, 0.45), 0.006)   # a coil of whale line over his left shoulder to his right hip
pts = [(0.42, 1.6, 0.0), (0.18, 1.42, 0.3), (-0.2, 1.12, 0.3), (-0.36, 0.98, 0.0), (-0.2, 1.1, -0.3), (0.2, 1.42, -0.28), (0.42, 1.6, 0.0)]
rp.add(CH(pts, [0.05] * 7, 0.0), 0.0)
Fg.put('chest', 'rope', surface(rp, 140))
g, tip = pole(Fg, 2.2, back=0.5, r=0.04)
flat_blade(Fg, tip + (0, 0, 0.3), (0.025, 0.14, 0.4), slot='wood', k=0.0)   # the oar's loom and blade
names = Fg.bake(5000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/sh_whaler-stance.png')
