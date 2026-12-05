# The Toll Clerk, Gust Strait's crowd (docs/story/guststrait-progress.md "Foes"; pass 432): Ostrey's clerk, who charges
# for everything. Slight and stooped, round spectacles under a peaked customs cap with a brass badge, a navy coat
# buttoned in brass over a white collar, black sleeve-guards, a great ledger clutched in his left hand and a rubber
# toll stamp, its block red with ink, raised in his right (the weapon bone). Built with tools/blender/gs_kit.py in his
# stance (MODEL_DEFS.gsClerk's posture); the game draws him 1.25x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- gs_clerk --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, gs_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, gs_kit): importlib.reload(m)
from hookrock_kit import *
from gs_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.85, 0.62, 0.48), 'eye': (1, 1, 1), 'dark': (0.01, 0.01, 0.012), 'cap': (0.05, 0.08, 0.16), 'brass': (0.9, 0.62, 0.15),
       'coat': (0.07, 0.15, 0.35), 'shirt': (0.95, 0.94, 0.9), 'guard': (0.02, 0.02, 0.03), 'trousers': (0.12, 0.12, 0.14), 'boots': (0.02, 0.015, 0.01),
       'ledger': (0.5, 0.08, 0.05), 'paper': (0.96, 0.92, 0.8), 'wood': (0.5, 0.3, 0.12), 'ink': (0.75, 0.05, 0.05)}
POST = {'chest': (0.3, 0, 0), 'neck': (0.05, 0, 0), 'head': (-0.3, 0, 0), 'armL': (-0.55, 0, -0.25), 'armR': (-0.5, 0, 0.25),
        'elbowL': (-1.3, 0, 0), 'elbowR': (-1.4, 0, 0), 'legL': (-0.2, 0, 0.1), 'legR': (0.05, 0, -0.1), 'kneeL': (0.3, 0, 0), 'kneeR': (0.2, 0, 0)}
Fg = Figure('gsclerk:', COL, SX=0.27, arm=1.0, posture=POST)
put = Fg.put

head(Fg, u=0.17, glasses=True, nose=1.3)
coat(Fg, belly=0.9, width=0.85, skirt=0.22, buttons=4)
arms(Fg, sleeve='coat', cuff='shirt', r=0.065, fist=0.07)
for k in ('L', 'R'):   # black sleeve-guards over the forearms: the clerk's
    el, wr = Fg.J('elbow' + k), Fg.wrist(k)
    g = fb('guard', [el, wr], 0.14); g.add(C(lerp(el, wr, 0.25), lerp(el, wr, 0.85), 0.08, 0.075), 0.02); put('elbow' + k, 'guard', surface(g, 60))
legs(Fg, r=0.085)

# ---- the ledger in his left hand: a fat red book, its pages cream at the edge ----
wr = Fg.wrist('L'); el = Fg.J('elbowL'); d = (wr - el) / np.linalg.norm(wr - el)
c = wr + d * 0.1 + np.array((0.05, 0, 0.05))
lg = fb('ledger', [c], 0.3, 0.005); lg.add(BX(c, (0.06, 0.24, 0.17), 0.015), 0.0); put('elbowL', 'ledger', surface(lg, 60))
pg = fb('paper', [c], 0.3, 0.005); pg.add(BX(c + (0.0, 0, 0.01), (0.05, 0.23, 0.165), 0.005), 0.0); half(pg, (0, 0, 1), c + (0, 0, 0.02)); put('elbowL', 'paper', surface(pg, 40))

# ---- the toll stamp (weapon bone): a turned wooden handle, a big block, its face red with ink ----
el, wr = Fg.J('elbowR'), Fg.wrist('R'); d = (wr - el) / np.linalg.norm(wr - el)
g0 = wr - d * 0.02; g1 = wr + d * 0.2
wd = fb('wood', [g0, g1], 0.25, 0.005)
wd.add(S(g0, 0.05), 0.0); wd.add(C(g0, g1, 0.035, 0.035), 0.0)
wd.add(BX(g1 + d * 0.06, (0.12, 0.07, 0.1), 0.015), 0.01)   # the block
put('weapon', 'wood', surface(wd, 80))
ik = fb('ink', [g1], 0.25, 0.004); ik.add(BX(g1 + d * 0.135, (0.115, 0.012, 0.095), 0.01), 0.0); put('weapon', 'ink', surface(ik, 30, 2, 1))

names = Fg.bake(2600)
result = report(names)
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/gs_clerk-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
