# The Weathervane, Gust Strait's miniboss (docs/story/guststrait-progress.md "Foes"; pass 432): Ostrey's customs captain,
# who calls the wind. Broad and heavy, a white walrus moustache and an officer's tall cap, a long navy greatcoat to the
# shin with brass buttons and gold epaulettes, a wide red sash; on his back a great weathervane on an iron pole (a gilt
# cockerel over the four arms of the compass); a brass horn in his left fist; his weapon a vane-pole with a gilt arrow
# head (the weapon bone). Built with tools/blender/gs_kit.py in his stance; the game draws him 1.6x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- gs_vane --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, gs_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, gs_kit): importlib.reload(m)
from hookrock_kit import *
from gs_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.82, 0.55, 0.42), 'eye': (1, 1, 1), 'dark': (0.01, 0.01, 0.012), 'cap': (0.03, 0.05, 0.11), 'brass': (0.9, 0.62, 0.15),
       'coat': (0.04, 0.08, 0.2), 'shirt': (0.95, 0.94, 0.9), 'whisker': (0.96, 0.96, 0.93), 'trousers': (0.08, 0.08, 0.1), 'boots': (0.02, 0.015, 0.01),
       'sash': (0.72, 0.07, 0.05), 'gilt': (0.95, 0.7, 0.18), 'iron': (0.18, 0.19, 0.22)}
POST = {'chest': (0.12, 0, 0), 'head': (-0.12, 0, 0), 'armL': (-0.7, 0, -0.35), 'armR': (-0.45, 0, 0.3),
        'elbowL': (-1.2, 0, 0), 'elbowR': (-1.1, 0, 0), 'legL': (-0.15, 0, 0.15), 'legR': (0.1, 0, -0.15), 'kneeL': (0.15, 0, 0), 'weapon': (1.3, 0, 0)}
Fg = Figure('gsvane:', COL, SX=0.38, arm=1.1, posture=POST)
put = Fg.put

hc, up, fw = head(Fg, u=0.165, whiskers='whisker', tall=1.0, nose=1.2)
coat(Fg, width=1.25, belly=1.25, skirt=0.62, buttons=6)
arms(Fg, r=0.09, fist=0.095)
legs(Fg, r=0.11)
ch0 = Fg.J('chest'); upc = Fg.at('chest', (0, 1, 0)) - ch0; bk = Fg.at('chest', (0, 0, -1)) - ch0
# ---- epaulettes and the sash ----
ep = fb('gilt', [Fg.J('armL'), Fg.J('armR')], 0.2, 0.005)
for k in ('L', 'R'):
    a = Fg.J('arm' + k) + upc * 0.06
    ep.add(E(a, (0.13, 0.04, 0.12)), 0.0)
    for i in range(5): ep.add(CH([a + np.array(((i - 2) * 0.045, -0.02, 0.08)), a + np.array(((i - 2) * 0.05, -0.12, 0.1))], [0.015, 0.012]), 0.0)
put('chest', 'gilt', surface(ep, 120, 2, 1))
sa = fb('sash', [Fg.J('spin')], 0.4, 0.006); s0 = Fg.J('spin')
sa.add(RING(s0 + (0, 0.1, 0.02), (0, 1, 0), 0.33, 0.06), 0.0); sa.add(S(s0 + (-0.28, 0.08, 0.12), 0.08), 0.03)
sa.add(CH([s0 + (-0.29, 0.06, 0.14), s0 + (-0.32, -0.15, 0.15), s0 + (-0.33, -0.35, 0.12)], [0.07, 0.06, 0.05], 0.02), 0.02)
put('spin', 'sash', surface(sa, 110))
# ---- the weathervane on his back (chest bone): an iron pole, the compass arms, a gilt cockerel on an arrow ----
base = Fg.at('chest', (0, 0.2, -0.3)); top = base + upc * 1.6 + bk * 0.05
ir = fb('iron', [base, top], 0.5, 0.007)
ir.add(C(base, top, 0.035, 0.03), 0.0)
ir.add(CH([base + upc * 0.1, Fg.at('chest', (0.25, 0.5, -0.18)), Fg.J('armL') + bk * 0.1], [0.025, 0.025, 0.025]), 0.01)   # strapped on
ir.add(CH([base + upc * 0.1, Fg.at('chest', (-0.25, 0.5, -0.18)), Fg.J('armR') + bk * 0.1], [0.025, 0.025, 0.025]), 0.01)
x0 = base + upc * 1.15
for v in (np.array((1, 0, 0)), fw * np.array((1, 0, 1))):
    v = v / np.linalg.norm(v); ir.add(C(x0 - v * 0.45, x0 + v * 0.45, 0.018, 0.018), 0.0)
put('chest', 'iron', surface(ir, 320))
gl = fb('gilt', [top, x0], 0.6, 0.006)
for v in (np.array((1, 0, 0)), np.array((-1, 0, 0)), fw * np.array((1, 0, 1)), -fw * np.array((1, 0, 1))):
    v = v / np.linalg.norm(v); gl.add(S(x0 + v * 0.47, 0.06), 0.0)   # the four knobs
ar0 = top - upc * 0.12; side = np.array((1.0, 0, 0))
gl.add(C(ar0 - side * 0.55, ar0 + side * 0.5, 0.02, 0.02), 0.0)
gl.add(CH([ar0 + side * 0.5, ar0 + side * 0.68, ar0 + side * 0.5 + upc * 0.08], [0.06, 0.005, 0.005]), 0.0)   # the arrow's head
gl.add(BX(ar0 - side * 0.55, (0.06, 0.12, 0.01), 0.005), 0.0)   # its tail fin
ck = top + upc * 0.08   # the cockerel: a body, a tail fan, a crested head
gl.add(E(ck, (0.18, 0.11, 0.05)), 0.0); gl.add(E(ck + side * 0.16 + upc * 0.12, (0.06, 0.08, 0.04)), 0.03)
gl.add(CH([ck + side * 0.2 + upc * 0.2, ck + side * 0.24 + upc * 0.26], [0.02, 0.012]), 0.01)
for i in range(3): gl.add(CH([ck - side * 0.12, ck - side * (0.3 - i * 0.04) + upc * (0.08 + i * 0.07)], [0.04, 0.02]), 0.02)
gl.add(CH([ck - upc * 0.08, ck - upc * 0.14], [0.015, 0.015]), 0.0)
put('chest', 'gilt', surface(gl, 360))
# ---- the horn in his left fist: a brass trumpet, its bell wide ----
wr = Fg.wrist('L'); el = Fg.J('elbowL'); d = (wr - el) / np.linalg.norm(wr - el); hf = np.cross(d, (1, 0, 0)); hf = hf if hf[2] > 0 else -hf; hf /= np.linalg.norm(hf)
h0, h1 = wr + d * 0.06 - hf * 0.2, wr + d * 0.06 + hf * 0.4
hn = fb('brass', [h0, h1], 0.25, 0.005)
hn.add(C(h0, h1, 0.025, 0.09), 0.0); hn.sub(C(h1 - hf * 0.12, h1 + hf * 0.05, 0.05, 0.08), 0.0); hn.add(RING(h1, hf, 0.09, 0.015), 0.0)
put('elbowL', 'brass', surface(hn, 90))
# ---- the vane-pole (weapon bone, along +z): iron shaft, a gilt arrow head ----
A, Bp = Fg.at('weapon', (0, 0, -0.6)), Fg.at('weapon', (0, 0, 1.6))
ax = (Bp - A) / np.linalg.norm(Bp - A); sd = Fg.at('weapon', (1, 0, 0)) - Fg.at('weapon', (0, 0, 0))
sh = fld_around('iron', [A, Bp], 0.08, 0.006); sh.add(C(A, Bp, 0.032, 0.03), 0.0); put('weapon', 'iron', surface(sh, 90, 4, 2))
hd = fld_around('gilt', [Bp, Bp + ax * 0.6], 0.35, 0.006)
hd.add(CH([Bp, Bp + ax * 0.6], [0.05, 0.005]), 0.0)
for s in (-1, 1): hd.add(CH([Bp + ax * 0.05, Bp - ax * 0.1 + sd * s * 0.22], [0.035, 0.01]), 0.0)   # the barbs
hd.clip(Prim(lambda x, y, z, n=G(*np.cross(ax, sd)), c=G(*Bp): np.abs((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) - 0.02, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
put('weapon', 'gilt', surface(hd, 70))

names = Fg.bake(6000)
result = report(names)
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/gs_vane-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
