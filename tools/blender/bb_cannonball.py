# The Cannonball, Bellbrawl's miniboss (docs/story/bellbrawl-progress.md "The foes"; pass 444): a round giant who fights
# with the ropes. A belly like a barrel, held in by a real one: a cut-down barrel worn as a belt, iron hoops round it; a
# thick black beard, a topknot, taped fists, short trousers, cloth shoes; arms hung out wide off his round shoulders.
# The game draws him 1.9x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- bb_cannonball --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, bellbrawl_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, bellbrawl_kit): importlib.reload(m)
from hookrock_kit import *
from bellbrawl_kit import COL, head, topknot, torso, trousers, bare_legs
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.5, 1.1
POST = {'chest': (0.1, 0, 0), 'armL': (-0.4, 0, -0.75), 'elbowL': (-0.6, 0, 0), 'armR': (-0.4, 0, 0.75), 'elbowR': (-0.6, 0, 0), 'legL': (0, 0, 0.2), 'legR': (0, 0, -0.2)}
Fg = Figure('bbcannon:', dict(COL, skin=(0.75, 0.5, 0.33), barrel=(0.5, 0.33, 0.16), hoop=(0.14, 0.14, 0.16), beard=(0.12, 0.08, 0.06), pants=(0.4, 0.12, 0.1)),
            SX=SX, arm=ARM, posture=POST)
u = 0.14
hc = head(Fg, u=u, hc=(0, 1.8, 0.06), cheeks=1.3, nose=1.3, scowl=0.8, grin=1.3, jaw=1.1)
topknot(Fg, hc, u, bun=1.2)
bd = fld('beard', tuple(hc + (-0.25, -0.42, -0.05)), tuple(hc + (0.25, 0.0, 0.3)))
bd.add(E(hc + (0, -0.75 * u, 0.5 * u), (0.95 * u, 0.8 * u, 0.6 * u)), 0.04); bd.sub(E(hc + (0, -0.3 * u, 1.05 * u), (0.35 * u, 0.12 * u, 0.3 * u)), 0.01)
Fg.put('head', 'beard', surface(bd, 110))
torso(Fg, SX, chest=1.6, belly=1.7, arms=1.5)
br = fld('barrel', (-0.7, 0.6, -0.7), (0.7, 1.35, 0.75))   # the barrel round his belly: staves bulging at the middle
br.add(CYL((0, 0.68, 0.04), (0, 1.28, 0.04), 0.47), 0.0); br.add(E((0, 0.98, 0.04), (0.5, 0.26, 0.5)), 0.05)
br.sub(CYL((0, 0.6, 0.04), (0, 1.4, 0.04), 0.4), 0.0)
Fg.put('chest', 'barrel', surface(br, 260))
hp_ = fld('hoop', (-0.75, 0.6, -0.75), (0.75, 1.35, 0.8), 0.006)
for yy, rr in ((0.74, 0.5), (1.22, 0.5)): hp_.add(RING((0, yy, 0.04), (0, 1, 0), rr, 0.025), 0.0)
Fg.put('chest', 'hoop', surface(hp_, 140))
trousers(Fg, wide=1.4, thick=1.35, knot=False, sash='belt')
names = Fg.bake(5000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/bb_cannonball-stance.png')
