# The Stilt-walker, a special of Confetti Key's parade (docs/story/confettikey-progress.md "Foes"; pass 440): a tall
# thin man on stilts. The skeleton's legs are the same as everyone's, so the stilts are read by costume: very long, slim
# trousers striped cyan and white from the hip right to the floor, ending in wooden peg tips instead of feet; a short slim
# body in a deep purple tailcoat (its tails to the knee), a white shirtfront, a tall striped top hat, a white-painted
# face with a red nose and a painted grin, and a long pole held out before him with streamers at its top end (the weapon
# bone, along +z). Thin and tall in silhouette. The game draws him 1.9x (MODEL_DEFS.ckStilt).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- ck_stilt --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, confettikey_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, confettikey_kit): importlib.reload(m)
from hookrock_kit import *
from confettikey_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.23, 1.05
POST = {'head': (-0.06, 0, 0), 'armL': (-0.15, 0, 0.12), 'elbowL': (-0.45, 0, 0), 'armR': (-0.55, 0, -0.12), 'elbowR': (-0.35, 0, 0)}   # the pole held out before him
Fg = Figure('ckstilt:', COL, SX=SX, arm=ARM, posture=POST)

# ---- the head: white face paint, a red nose, a painted grin, a tall striped top hat ----
u = 0.12
hc, up, fw, side = head(Fg, u=u, slot='white', nose=0.6, scowl=0.3, grin=1.9, size=1.25)
rn = fb('red', [hc], 0.2, 0.004); rn.add(S(hc + fw * 1.0 * u - up * 0.05 * u, 0.22 * u), 0.0)
for s in (-1, 1): rn.add(S(hc + side * s * 0.5 * u - up * 0.35 * u + fw * 0.72 * u, 0.2 * u), 0.0)   # painted cheeks
Fg.put('head', 'red', surface(rn, 60, 2, 1))
h0 = hc + up * 0.55 * u
hat = fb('magenta', [h0, h0 + up * 3.6 * u], 0.16, 0.005)
hat.add(CYL(h0, h0 + up * 3.4 * u, 0.82 * u), 0.02); hat.add(CYL(h0 + up * 2.9 * u, h0 + up * 3.5 * u, 0.9 * u), 0.03)   # flared to its crown
stripes(Fg, 'head', hat, 'white', 0, vertical=True, axis=h0, n=8, keep=(160, 120))
br = fb('purple', [h0], 0.2, 0.005); br.add(CYL(h0 - up * 0.02, h0 + up * 0.14 * u, 1.45 * u), 0.02); Fg.put('head', 'purple', surface(br, 80, 2, 1))   # the brim
bd = fb('gold', [h0, h0 + up * 0.8 * u], 0.16, 0.004); bd.add(CYL(h0 + up * 0.15 * u, h0 + up * 0.65 * u, 0.86 * u), 0.0); Fg.put('head', 'gold', surface(bd, 70, 2, 1))

# ---- the body: short and slim, a purple tailcoat over a white shirtfront, gold buttons ----
ch = Fg.J('chest'); at = lambda p: Fg.at('chest', p)
t = fb('purple', [ch, at((0, 0.62, 0))], 0.26)
t.add(CH([at((0, 0.02, 0)), at((0, 0.3, 0.0)), at((0, 0.46, 0.0))], [0.13, 0.15, 0.17], 0.05), 0.05)
for s in (-1, 1): t.add(S(at((s * SX * 0.88, 0.52, 0)), 0.068), 0.06)
t.add(C(at((0, 0.5, 0)), at((0, 0.64, 0)), 0.09, 0.055), 0.03)
Fg.put('chest', 'purple', surface(t, 260))
sf = fb('white', [ch, at((0, 0.62, 0.2))], 0.2, 0.005)   # the shirtfront and a big floppy bow
sf.add(E(at((0, 0.36, 0.1)), (0.09, 0.2, 0.08)), 0.0); sf.clip(halfspace(at((0, 0, 0.06)), (0, 0, 1)), 0.0)
Fg.put('chest', 'white', surface(sf, 70, 2, 1))
bw = fb('yellow', [at((0, 0.58, 0.16))], 0.16, 0.004)
for s in (-1, 1): bw.add(E(at((s * 0.08, 0.56, 0.15)), (0.075, 0.05, 0.03)), 0.01)
bw.add(S(at((0, 0.56, 0.16)), 0.035), 0.01)
Fg.put('chest', 'yellow', surface(bw, 60, 2, 1))
bt = fb('gold', [ch, at((0, 0.5, 0.2))], 0.12, 0.004)
for y in (0.12, 0.24): bt.add(S(at((0, y, 0.15)), 0.022), 0.0)
Fg.put('chest', 'gold', surface(bt, 30, 2, 1))
sp = Fg.J('spin')
tl = fb('purple', [sp, sp + (0, -0.55, -0.2)], 0.25)   # the coat's waist and its two long tails behind, to the knee
tl.add(E(sp + (0, 0.02, 0), (0.15, 0.12, 0.12)), 0.0)
for s in (-1, 1): tl.add(CH([sp + (s * 0.07, 0.04, -0.08), sp + (s * 0.09, -0.25, -0.13), sp + (s * 0.08, -0.48, -0.15)], [0.075, 0.07, 0.05], 0.03), 0.03)
Fg.put('spin', 'purple', surface(tl, 160))

# ---- the arms: slim purple sleeves, white cuffs and gloves ----
for k in 'LR':
    sleeve(Fg, k, 'purple', 0.058, 0.05, cuff='white')
    hand(Fg, k, 'white')

# ---- the stilts: long slim cyan-and-white striped trousers to the floor, wooden peg tips ----
for k in 'LR':
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.38, 0))
    a = fb('cyan', [hp, kn], 0.13); a.add(C(hp + (0, 0.05, 0), kn, 0.075, 0.058), 0.02)
    stripes(Fg, 'leg' + k, a, 'white', 0, vertical=True, axis=lerp(hp, kn, 0.5), n=4, keep=(70, 60))
    b = fb('cyan', [kn, an], 0.13); b.add(C(kn + (0, 0.02, 0), an + (0, 0.06, 0), 0.058, 0.062), 0.02); b.add(S(kn + (0, 0.01, 0), 0.066), 0.03)   # a touch of flare at the hem
    stripes(Fg, 'knee' + k, b, 'white', 0, vertical=True, axis=lerp(kn, an, 0.5), n=4, keep=(70, 60))
    pg = fb('wood', [an + (0, 0.1, 0), an + (0, -0.08, 0)], 0.08, 0.004)
    pg.add(C(an + (0, 0.08, 0), an + (0, -0.04, 0), 0.042, 0.026), 0.0); pg.add(CYL(an + (0, 0.02, 0), an + (0, 0.035, 0), 0.05), 0.005)
    pg.clip(above(an[1] - 0.07))
    Fg.put('knee' + k, 'wood', surface(pg, 50, 2, 1))

# ---- the pole (weapon bone): a long painted pole held out before him, streamers and a gold knob at its top end ----
wr = Fg.wrist('R'); g = wr + (0, -0.04, 0); d = unit((0, 0.45, 1.0))
p0, p1 = g - d * 0.5, g + d * 1.55
pl = fb('wood', [p0, p1], 0.06, 0.005); pl.add(C(p0, p1, 0.026, 0.022), 0.0); Fg.put('weapon', 'wood', surface(pl, 60, 2, 1))
kb = fb('gold', [p0, p1], 0.08, 0.005); kb.add(S(p1, 0.05), 0.0); kb.add(S(p0, 0.035), 0.0)
for t0 in (0.35, 0.6, 0.85): kb.add(RING(lerp(p0, p1, t0), d, 0.026, 0.01), 0.0)   # gilt bands up the pole
Fg.put('weapon', 'gold', surface(kb, 90, 2, 1))
for i, sl in enumerate(('pink', 'yellow', 'lime', 'cyan')):
    a = i / 4 * math.tau + 0.4; off = np.array((math.cos(a), math.sin(a) * 0.5, 0.0))
    tip = p1 - d * 0.04
    pts = [tip, tip + off * 0.1 + (0, -0.12, -0.04), tip + off * 0.16 + (0, -0.3, -0.1), tip + off * 0.2 + (0, -0.48, -0.14)]
    r = fb(sl, pts, 0.06, 0.004); r.add(CH(pts, [0.018, 0.034, 0.03, 0.014], 0.0), 0.0)
    Fg.put('weapon', sl, surface(r, 45, 2, 1))

names = Fg.bake(3000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/ck_stilt-stance.png')
