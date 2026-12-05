# The Tumbler, Confetti Key's mover (docs/story/confettikey-progress.md "Foes"; pass 440): a lean acrobat of the parade
# who cartwheels through its column, crouched to spring: chest and knees bent, the head up. Red-and-white striped from
# neck to ankle (short striped sleeves, bare forearms), a two-pointed jester cap in lime and yellow with a gold bell on
# each point, soft lime shoes belled at the toe, a short wooden slapstick in his right fist (the weapon bone, along +z).
# The game draws him 1.25x (MODEL_DEFS.ckTumbler).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- ck_tumbler --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, confettikey_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, confettikey_kit): importlib.reload(m)
from hookrock_kit import *
from confettikey_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.26, 1.05
POST = {'chest': (0.3, 0, 0), 'neck': (0.05, 0, 0), 'head': (-0.3, 0, 0), 'armL': (-0.7, 0, 0.45), 'armR': (-0.5, 0, -0.35),
        'elbowL': (-0.6, 0, 0), 'elbowR': (-1.0, 0, 0), 'legL': (-0.55, 0, 0.18), 'legR': (0.05, 0, -0.18), 'kneeL': (0.8, 0, 0), 'kneeR': (0.6, 0, 0)}   # crouched to spring
Fg = Figure('cktumb:', COL, SX=SX, arm=ARM, posture=POST)

# ---- the head: a cheeky grin under the jester's cap ----
u = 0.13
hc, up, fw, side = head(Fg, u=u, scowl=0.6, grin=1.6)
jester_cap(Fg, hc, u, up, fw, side, cols=('lime', 'yellow'), reach=1.0)

# ---- the body: lean, striped red and white, a gold belt ----
ch = Fg.J('chest'); at = lambda p: Fg.at('chest', p)
t = fb('red', [ch, at((0, 0.62, 0))], 0.3)
t.add(CH([at((0, 0.05, 0)), at((0, 0.3, 0.01)), at((0, 0.45, 0.0))], [0.14, 0.17, 0.19], 0.05), 0.05)
for s in (-1, 1): t.add(S(at((s * SX * 0.88, 0.52, 0)), 0.07), 0.07)
t.add(C(at((0, 0.5, 0)), at((0, 0.64, 0)), 0.1, 0.06), 0.03)
stripes(Fg, 'chest', t, 'white', 0.15, keep=(260, 200))
sp = Fg.J('spin')
tr = fb('red', [sp, Fg.J('legL'), Fg.J('legR')], 0.2)
tr.add(E(sp, (0.16, 0.13, 0.125)), 0.0)
for k in 'LR': tr.add(S(Fg.J('leg' + k), 0.09), 0.05)
stripes(Fg, 'spin', tr, 'white', 0.15, keep=(110, 90))
bl = fb('gold', [sp], 0.25, 0.005); bl.add(RING(sp + (0, 0.1, 0), (0, 1, 0), 0.145, 0.026), 0.0)
Fg.put('spin', 'gold', surface(bl, 60, 2, 1))

# ---- the arms: short striped sleeves, bare forearms ----
for k in 'LR':
    shp, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb('red', [shp, el], 0.14); a.add(C(shp, lerp(shp, el, 0.75), 0.068, 0.06), 0.02); a.add(S(shp, 0.075), 0.03)
    stripes(Fg, 'arm' + k, a, 'white', 0.15, keep=(70, 60))
    b = fb('skin', [shp, el], 0.12); b.add(C(lerp(shp, el, 0.6), el, 0.05, 0.047), 0.01); Fg.put('arm' + k, 'skin', surface(b, 40))
    f = fb('skin', [el, wr], 0.12); f.add(C(el, wr, 0.047, 0.04), 0.01); f.add(E(lerp(el, wr, 0.3), (0.055, 0.075, 0.055)), 0.03)
    Fg.put('elbow' + k, 'skin', surface(f, 60))
    hand(Fg, k, 'skin')

# ---- the legs: striped tights, soft lime shoes belled at the toe ----
for k in 'LR':
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.38, 0))
    a = fb('red', [hp, kn], 0.14); a.add(C(hp + (0, 0.04, 0), kn, 0.088, 0.07), 0.02); a.add(E(lerp(hp, kn, 0.35), (0.095, 0.13, 0.095)), 0.04)
    stripes(Fg, 'leg' + k, a, 'white', 0.15, keep=(70, 60))
    b = fb('red', [kn, an], 0.14); b.add(C(kn, an + (0, 0.04, 0), 0.07, 0.045), 0.02); b.add(S(kn, 0.075), 0.03)
    b.add(E(lerp(kn, an, 0.3), (0.075, 0.1, 0.075)), 0.03)
    stripes(Fg, 'knee' + k, b, 'white', 0.15, keep=(70, 60))
    slipper(Fg, k, an, 'lime', curl=0.05, size=0.95, bell='gold')

# ---- the slapstick (weapon bone): two flat wooden slats bound at a red grip, along +z ----
wr = Fg.wrist('R'); g = wr + (0, -0.04, 0)
wd = fb('wood', [g + (0, 0, -0.15), g + (0, 0, 0.75)], 0.1, 0.004)
for dx in (-0.018, 0.018): wd.add(BX(g + (dx, 0.0, 0.42), (0.012, 0.05, 0.3), 0.008), 0.0)   # the slats, a crack between them
wd.add(BX(g + (0, 0.0, 0.1), (0.035, 0.05, 0.04), 0.01), 0.0)
Fg.put('weapon', 'wood', surface(wd, 70, 2, 1))
gr = fb('red', [g + (0, 0, -0.15), g + (0, 0, 0.12)], 0.06, 0.004); gr.add(C(g + (0, 0, -0.12), g + (0, 0, 0.08), 0.026, 0.026), 0.0); gr.add(S(g + (0, 0, -0.13), 0.034), 0.0)
Fg.put('weapon', 'red', surface(gr, 40, 2, 1))

names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/ck_tumbler-stance.png')
