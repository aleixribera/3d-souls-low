# The Stiltman, Gust Strait's special (docs/story/guststrait-progress.md "Foes"; pass 432): a customs man who wades the
# canals on stilts. Lanky, a white walrus moustache like his master's under a peaked customs cap, a long navy greatcoat
# to the knee buttoned in brass, his boots strapped on footplates high on two tarred stilts that go on down to the
# boards; a long boathook (the weapon bone), an iron hook and spike at its head, held across him in both hands. Built with
# tools/blender/gs_kit.py in his stance (MODEL_DEFS.gsStilt's posture); the game draws him 1.35x, over the crowd.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- gs_stilt --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, gs_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, gs_kit): importlib.reload(m)
from hookrock_kit import *
from gs_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.8, 0.55, 0.4), 'eye': (1, 1, 1), 'dark': (0.01, 0.01, 0.012), 'cap': (0.04, 0.06, 0.12), 'brass': (0.9, 0.62, 0.15),
       'coat': (0.05, 0.1, 0.22), 'shirt': (0.95, 0.94, 0.9), 'whisker': (0.95, 0.95, 0.92), 'trousers': (0.1, 0.1, 0.12), 'boots': (0.02, 0.015, 0.01),
       'stilt': (0.42, 0.26, 0.12), 'strap': (0.25, 0.12, 0.05), 'wood': (0.5, 0.33, 0.15), 'iron': (0.2, 0.2, 0.22)}
POST = {'chest': (0.15, 0, 0), 'head': (-0.15, 0, 0), 'armL': (-0.9, 0, -0.2), 'armR': (-0.6, 0, 0.35),
        'elbowL': (-0.9, 0, 0), 'elbowR': (-1.2, 0, 0), 'legL': (-0.1, 0, 0.08), 'legR': (0.1, 0, -0.08), 'weapon': (1.35, 0, 0)}
Fg = Figure('gsstilt:', COL, SX=0.3, arm=1.12, posture=POST)
put = Fg.put

head(Fg, u=0.16, whiskers='whisker', tall=1.1, nose=1.2)
coat(Fg, width=0.95, skirt=0.42, buttons=6)
arms(Fg, r=0.07, fist=0.075)
# ---- the legs on stilts: short trousered legs, the boots strapped on footplates at knee height, tarred poles from there
# to the boards. The game stretches the legs (MODEL_DEFS.gsStilt `stature.legs`): the hips go up, the poles grow long.
for k in ('L', 'R'):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); out = np.array((0.1 if k == 'L' else -0.1, 0, -0.02))
    plate = np.array((kn[0], 0.4, kn[2])); gr = np.array((kn[0], 0.0, kn[2]))
    a = fb('trousers', [hp, kn], 0.16); a.add(C(hp + (0, 0.04, 0), kn + (0, 0.12, 0), 0.11, 0.09), 0.03); put('leg' + k, 'trousers', surface(a, 80))
    bt = fb('boots', [plate, kn], 0.16); bt.add(C(kn + (0, 0.12, 0), plate + (0, 0.05, 0), 0.085, 0.08), 0.02); bt.add(E(plate + (0, 0.04, 0.08), (0.09, 0.06, 0.16)), 0.03)
    put('knee' + k, 'boots', surface(bt, 80))
    st = fb('stilt', [kn + out + (0, 0.25, 0), gr + out], 0.14, 0.006)
    st.add(C(kn + out + (0, 0.25, 0), gr + out, 0.045, 0.04), 0.0)
    st.add(BX(plate + (0, -0.02, 0.06), (0.09, 0.025, 0.17), 0.01), 0.01)   # the footplate under the boot
    st.add(CH([plate + out + (0, -0.12, 0), plate + (0, -0.03, 0.1)], [0.028, 0.022]), 0.01)   # its brace to the pole
    st.add(E(gr + out + (0, 0.04, 0.02), (0.075, 0.045, 0.1)), 0.02)   # a rubber-shod foot on the boards
    put('knee' + k, 'stilt', surface(st, 90))
    sp = fb('strap', [kn, plate], 0.18, 0.005)
    for y in (0.48, 0.62, 0.8): sp.add(RING(np.array((kn[0] + out[0] * 0.5, y, kn[2])), (0, 1, 0), 0.115, 0.02), 0.0)
    put('knee' + k, 'strap', surface(sp, 60, 2, 1))

# ---- the boathook (weapon bone, along its +z): a long ash pole, an iron hook and spike at its head ----
A, Bp = Fg.at('weapon', (0, 0, -0.7)), Fg.at('weapon', (0, 0, 1.75))
ax = (Bp - A) / np.linalg.norm(Bp - A); upw = Fg.at('weapon', (0, 1, 0)) - Fg.at('weapon', (0, 0, 0))
wd = fld_around('wood', [A, Bp], 0.08, 0.006); wd.add(C(A, Bp, 0.03, 0.028), 0.0); put('weapon', 'wood', surface(wd, 100, 4, 2))
ir = fld_around('iron', [Bp - ax * 0.15, Bp + ax * 0.35], 0.2, 0.005)
ir.add(C(Bp - ax * 0.12, Bp + ax * 0.05, 0.04, 0.04), 0.0)
ir.add(C(Bp, Bp + ax * 0.32, 0.03, 0.006), 0.01)   # the spike
ir.add(CH([Bp + ax * 0.04, Bp + ax * 0.06 + upw * 0.12, Bp - ax * 0.06 + upw * 0.2, Bp - ax * 0.12 + upw * 0.12], [0.03, 0.028, 0.022, 0.012], 0.01), 0.01)   # the hook
put('weapon', 'iron', surface(ir, 90, 2, 1))

names = Fg.bake(2900)
result = report(names)
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/gs_stilt-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
