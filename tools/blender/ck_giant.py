# The Paper Giant, Confetti Key's miniboss (docs/story/confettikey-progress.md "Foes"; pass 440): a papier-mache
# parade giant (gigantes y cabezudos) of a jolly king, carried by a man inside it. An enormous round painted head (rosy
# cheeks, a huge toothy grin, painted brows, brown painted curls) under a gold paper crown set with pink and cyan paste
# jewels; a great white ruff; puffed gold shoulders; a wide cone skirt of painted cloth, magenta and yellow in long
# panels with a gold hem, from the chest to just above the floor, hiding its carrier, whose two black boots show under
# the hem; long limp cyan sleeves ending in big flat painted paper hands; a gilt paper sceptre topped with a sunburst in
# the right hand (the weapon bone, along +z). The game draws it 2.6x (MODEL_DEFS.ckGiant).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- ck_giant --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, confettikey_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, confettikey_kit): importlib.reload(m)
from hookrock_kit import *
from confettikey_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

SX, ARM = 0.42, 1.2
POST = {'armL': (-0.1, 0, 0.32), 'elbowL': (-0.25, 0, 0), 'armR': (-0.35, 0, -0.3), 'elbowR': (-0.55, 0, 0)}   # arms swung out from the body, limp
Fg = Figure('ckgiant:', dict(COL, skin=(0.98, 0.8, 0.66)), SX=SX, arm=ARM, posture=POST)

# ---- the head: enormous and round, painted ----
u = 0.34
hc, up, fw, side = head(Fg, u=u, lift=0.36, fwd=0.04, cheeks=1.1, nose=1.1, scowl=-0.3, grin=1.0, size=1.4, ears=True, neck=False, keep=420)
rc = fb('pink', [hc], 0.4, 0.008)
for s in (-1, 1): rc.add(E(hc + side * s * 0.5 * u - up * 0.3 * u + fw * 0.7 * u, (0.24 * u, 0.2 * u, 0.12 * u)), 0.0)   # rosy cheeks
Fg.put('head', 'pink', surface(rc, 80, 2, 1))
m = hc + fw * 0.86 * u - up * 0.42 * u   # the huge painted grin: a wide open half-moon, a row of white teeth along its top
mo = fb('dark', [m], 0.25, 0.006); mo.add(E(m, (0.5 * u, 0.26 * u, 0.16 * u)), 0.0); mo.clip(halfspace(m + up * 0.04 * u, -up), 0.03 * u)
Fg.put('head', 'dark', surface(mo, 90, 2, 1))
te = fb('white', [m], 0.25, 0.005); te.add(BX(m + fw * 0.06 * u - up * 0.03 * u, (0.38 * u, 0.055 * u, 0.12 * u), 0.03 * u), 0.0)
Fg.put('head', 'white', surface(te, 50, 2, 1))
hr = fb('wood', [hc], 0.45, 0.009)   # painted brown curls round the back and sides, under the crown
for i in range(11):
    a = math.pi * (0.25 + 1.5 * i / 10)
    p = hc + side * math.cos(a) * 0.88 * u - fw * math.sin(a) * 0.88 * u + up * 0.15 * u
    hr.add(S(p, 0.24 * u), 0.08 * u); hr.add(S(p - up * 0.35 * u, 0.2 * u), 0.08 * u)
hr.add(E(hc + up * 0.35 * u - fw * 0.15 * u, (0.95 * u, 0.6 * u, 0.95 * u)), 0.1 * u)
hr.clip(halfspace(hc + fw * 0.35 * u, -fw), 0.05 * u)
Fg.put('head', 'wood', surface(hr, 200))
c0 = hc + up * 0.62 * u
cr = fb('gold', [c0, c0 + up * 0.7 * u], 0.42, 0.007)   # the gold paper crown: a band, five points, a ball on each
cr.add(CYL(c0, c0 + up * 0.32 * u, 0.82 * u), 0.0); cr.sub(CYL(c0 - up * 0.05, c0 + up * 0.5 * u, 0.7 * u), 0.0)
for i in range(5):
    a = i / 5 * math.tau; dv = side * math.sin(a) + fw * math.cos(a)
    b = c0 + dv * 0.77 * u + up * 0.25 * u
    cr.add(C(b, b + up * 0.55 * u, 0.2 * u, 0.04 * u), 0.03 * u); cr.add(S(b + up * 0.6 * u, 0.08 * u), 0.02 * u)
Fg.put('head', 'gold', surface(cr, 260, 3, 2))
for sl, phase in (('cyan', 0), ('magenta', 1)):
    jw = fb(sl, [c0], 0.4, 0.006)
    for i in range(phase, 5, 2):
        a = i / 5 * math.tau; dv = side * math.sin(a) + fw * math.cos(a)
        jw.add(S(c0 + dv * 0.84 * u + up * 0.16 * u, 0.1 * u), 0.0)
    Fg.put('head', sl, surface(jw, 50, 2, 1))
nk = Fg.J('neck')
ruff(Fg, 'chest', nk + up * 0.02, (0, 1, 0), 0.3, 0.12, n=16, keep=220)   # the great ruff hides where the head sits on the carrier

# ---- the body: puffed gold shoulders, a magenta bodice, the cone skirt in long magenta and yellow panels ----
ch = Fg.J('chest'); at = lambda p: Fg.at('chest', p)
bd = fb('magenta', [ch, at((0, 0.62, 0))], 0.5, 0.009)
bd.add(E(at((0, 0.35, 0.0)), (0.38, 0.3, 0.3)), 0.0); bd.add(E(at((0, 0.05, 0.0)), (0.36, 0.2, 0.32)), 0.1)
Fg.put('chest', 'magenta', surface(bd, 300))
for k in 'LR': puff(Fg, k, 'gold', R=0.17, keep=140)
sp = Fg.J('spin'); hem = 0.2
sk = fld('magenta', (-0.85, hem - 0.05, -0.85), (0.85, sp[1] + 0.3, 0.85), 0.012)
sk.add(C(sp + (0, 0.2, 0), (0, hem, -0.02), 0.36, 0.74), 0.0); sk.clip(above(hem), 0.0)
stripes(Fg, 'spin', sk, 'yellow', 0, vertical=True, axis=sp, n=8, pad=0.03, keep=(700, 700))
hm = fld('gold', (-0.9, hem - 0.08, -0.9), (0.9, hem + 0.12, 0.9), 0.008)
hm.add(RING((0, hem + 0.03, -0.02), (0, 1, 0), 0.72, 0.045), 0.0)
Fg.put('spin', 'gold', surface(hm, 200, 2, 1))

# ---- the arms: long limp cyan sleeves, white cuffs, big flat painted paper hands ----
for k in 'LR':
    shp, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb('cyan', [shp, el], 0.2, 0.008); a.add(C(shp, el, 0.12, 0.11), 0.03); Fg.put('arm' + k, 'cyan', surface(a, 100))
    b = fb('cyan', [el, wr], 0.22, 0.008); b.add(C(el, lerp(el, wr, 0.85), 0.11, 0.15), 0.03); Fg.put('elbow' + k, 'cyan', surface(b, 100))
    ruff(Fg, 'elbow' + k, lerp(el, wr, 0.88), wr - el, 0.12, 0.05, n=10, keep=100)
    d = unit(wr - el); n = np.cross(d, (1, 0, 0)); n = unit(n if n[2] > 0 else -n)   # the hand's flat faces front
    s_ = np.cross(n, d)
    h = fb('skin', [wr, wr + d * 0.4], 0.22, 0.006)
    pc = wr + d * 0.12
    h.add(E(pc, (0.1, 0.1, 0.1)), 0.0)
    for j in range(4): h.add(CH([pc + s_ * (j - 1.5) * 0.045 + d * 0.05, pc + s_ * (j - 1.5) * 0.055 + d * (0.2 - 0.02 * abs(j - 1.5))], [0.026, 0.022]), 0.015)   # four fingers
    h.add(CH([pc + s_ * 0.07, pc + s_ * 0.15 - d * 0.0 + n * 0.02], [0.028, 0.022]), 0.015)   # the thumb
    h.clip(Prim(lambda x, y, z, c=G(*pc), m=G(*n): np.abs((x - c[0]) * m[0] + (y - c[1]) * m[1] + (z - c[2]) * m[2]) - 0.035, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.01)   # flat: painted paper
    Fg.put('elbow' + k, 'skin', surface(h, 110, 3, 2))

# ---- the carrier's boots under the hem ----
for k in 'LR':
    kn = Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.38, 0))
    bo = fb('boots', [an + (0, 0.25, 0), an + (0, -0.1, 0.3)], 0.12, 0.007)
    bo.add(C(an + (0, 0.28, 0), an + (0, 0.02, 0), 0.1, 0.095), 0.02); bo.add(E(an + (0, -0.02, 0.1), (0.1, 0.07, 0.19)), 0.03)
    bo.clip(above(an[1] - 0.07))
    Fg.put('knee' + k, 'boots', surface(bo, 100))

# ---- the paper sceptre (weapon bone): a gilt staff, a sunburst at its head ----
wr = Fg.wrist('R'); g = wr + (0, -0.04, 0); d = unit((0, 0.55, 1.0))
p0, p1 = g - d * 0.3, g + d * 1.1
st = fb('gold', [p0, p1 + d * 0.5], 0.4, 0.008)
st.add(C(p0, p1, 0.04, 0.035), 0.0); st.add(S(p0, 0.055), 0.0)
sc = p1 + d * 0.22; n = unit(np.cross(d, (1, 0, 0))); s_ = np.cross(n, d)   # the sunburst: rays round a disc faced along the staff, at you
for i in range(12):
    a = i / 12 * math.tau; r = s_ * math.cos(a) + n * math.sin(a)
    st.add(C(sc + r * 0.12, sc + r * 0.36, 0.06, 0.012), 0.02)
Fg.put('weapon', 'gold', surface(st, 220, 3, 2))
dk = fb('yellow', [sc], 0.25, 0.006); dk.add(CYL(sc - d * 0.04, sc + d * 0.04, 0.17), 0.01); Fg.put('weapon', 'yellow', surface(dk, 90, 2, 1))
pk = fb('pink', [sc], 0.2, 0.006); pk.add(CYL(sc - d * 0.06, sc + d * 0.06, 0.08), 0.01); Fg.put('weapon', 'pink', surface(pk, 60, 2, 1))

names = Fg.bake(6000)
result = report(names)
assert result['open'] == 0, f'{result["open"]} open edges'
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/ck_giant-stance.png')
