# The Dock Thug, Corvel's crowd foe under freeflow (docs/story/corvel-foes-freeflow.md; pass 413): one of Brann's dock
# hands turned looter, quick to beat and met five and ten at a time. Short and stocky, a head under the Harpooner's
# shoulder: Brann's red-and-white sailor's jersey with its sleeves pushed up over thick bare forearms, his gold sash, a
# black knit watch cap (Brann's black) rolled at the brow, a flattened nose and a stubbled jaw, canvas trousers rolled at the shin over
# black boots, and a fat wooden belaying pin off the ship's rail in his right fist, his left fist up. Built with
# tools/blender/hookrock_kit.py in his stance (MODEL_DEFS.cvThug's posture); the game draws him 1.4x, about 2.85 m: a grown bruiser over the player (1.95), under the Harpooner (3.05).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- cv_thug --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.74, 0.44, 0.28), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'teeth': (0.95, 0.92, 0.8), 'stubble': (0.16, 0.1, 0.07),
       'red': (0.69, 0.05, 0.023), 'stripe': (0.92, 0.88, 0.8), 'sash': (0.89, 0.55, 0.1), 'cap': (0.012, 0.014, 0.02), 'canvas': (0.42, 0.34, 0.22),
       'boots': (0.02, 0.012, 0.008), 'wood': (0.55, 0.32, 0.13), 'rope': (0.32, 0.17, 0.06)}
SX, ARM = 0.33, 1.0
POST = {'chest': (0.22, 0, 0), 'neck': (0.05, 0, 0), 'head': (-0.22, 0, 0), 'armL': (-0.75, 0, -0.35), 'armR': (-0.35, 0, 0.3),
        'elbowL': (-1.35, 0, 0), 'elbowR': (-1.0, 0, 0), 'legL': (-0.35, 0, 0.16), 'legR': (-0.1, 0, -0.16), 'kneeL': (0.45, 0, 0), 'kneeR': (0.3, 0, 0)}
Fg = Figure('cvthug:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0065): return fld_around(name, pts, pad, vox)

def stripes(f, zs, hw=0.045, out=0.01):
    """Brann's sailors' white bands round the red, standing `out` proud of it so no flat face of the red shows through
    once both are decimated (the clipped sine bands of hookrock_kit.bands broke into blotches here)."""
    w = f.copy('stripe'); w.a = w.a - np.float32(out)
    w.clip(Prim(lambda x, y, z: np.min(np.stack([np.abs(z - zc) for zc in zs]), axis=0) - hw, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
    return w

# ---- the head: round and blunt, a flattened nose, a stubbled jaw, glaring; the green watch cap rolled at the brow ----
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
u = 0.18; hc = hb + up * 0.13 + fw * 0.02
f = fb('skin', [hc], 0.22); ey = fb('eye', [hc], 0.22, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth')
f.add(S(hc, 0.92 * u)); f.add(E(hc + fw * 0.25 * u - up * 0.5 * u, (0.85 * u, 0.55 * u, 0.7 * u)), 0.3 * u)   # a wide square jaw
for s in (-1, 1): f.add(E(hc + np.array((s * 0.9 * u, 0, 0)), (0.13 * u, 0.22 * u, 0.15 * u)), 0.05 * u)        # cauliflower ears
f.add(E(hc + fw * 0.92 * u - up * 0.08 * u, (0.3 * u, 0.2 * u, 0.18 * u)), 0.08 * u)                            # a flattened nose
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.4, size=1.6, brow=0.7, browk=1.7, teeth=tt, grin=1.4)   # (pass 413, judges: "blank faces") big enough for the game camera
put('head', 'skin', surface(f, 230)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 110, 2, 1)); put('head', 'teeth', surface(tt, 36, 2, 1))
sb = fb('stubble', [hc], 0.24, 0.005)                                                       # a stubble jaw: a dark shell round the chin
sb.add(E(hc + fw * 0.28 * u - up * 0.55 * u, (0.88 * u, 0.5 * u, 0.7 * u)), 0.3 * u)
sb.sub(E(hc + fw * 0.85 * u - up * 0.45 * u, (0.4 * u, 0.2 * u, 0.4 * u)), 0.05 * u)         # the mouth shows
sb.clip(Prim(lambda x, y, z, n=G(*up), c=G(*(hc - up * 0.3 * u)): ((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
sb.clip(Prim(lambda x, y, z, n=G(*fw), c=G(*(hc - fw * 0.1 * u)): -((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
put('head', 'stubble', surface(sb, 90))
cp = fb('cap', [hc + up * 0.6 * u], 0.25, 0.005)                                           # the watch cap: a dome, a thick rolled cuff, a stub on top
cp.add(E(hc + up * 0.28 * u - fw * 0.06 * u, (0.98 * u, 0.85 * u, 0.98 * u)), 0.0)
cp.clip(Prim(lambda x, y, z, n=G(*up), c=G(*(hc + up * 0.3 * u)): -((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
cp.add(RING(hc + up * 0.36 * u - fw * 0.05 * u, up, 0.97 * u, 0.12 * u), 0.03 * u)
cp.add(S(hc + up * 1.08 * u - fw * 0.15 * u, 0.15 * u), 0.08 * u)
put('head', 'cap', surface(cp, 150))
nk, ch0 = Fg.J('neck'), Fg.J('chest')
n = fb('skin', [nk, hb], 0.14); n.add(C(nk, hb + up * 0.03, 0.09, 0.08)); put('neck', 'skin', surface(n, 60))

# ---- the body: a barrel chest in Brann's striped jersey, a belly over the gold sash -------------------------------------
c1, c2 = Fg.at('chest', (0, 0.2, 0.03)), Fg.at('chest', (0, 0.45, -0.01))
t = fb('red', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.26)
t.add(E(c2, (0.33, 0.2, 0.21)), 0.0); t.add(E(c1, (0.27, 0.24, 0.22)), 0.12)                 # a barrel chest, a belly
for s, k in ((1, 'L'), (-1, 'R')): t.add(S(Fg.J('arm' + k), 0.12), 0.08)
t.add(RING(Fg.at('chest', (0, 0.6, 0)), Fg.at('chest', (0, 1, 0)) - ch0, 0.11, 0.03), 0.02)   # a round collar
w = stripes(t, (1.1, 1.28, 1.46))   # game heights (P maps game y to Blender z)
put('chest', 'stripe', surface(w, 420, 3, 2)); put('chest', 'red', surface(t, 380))
sp = fb('canvas', [Fg.J('spin'), Fg.J('legL'), Fg.J('legR')], 0.22)
sp.add(E(Fg.J('spin') + (0, 0.02, 0.02), (0.28, 0.16, 0.22)), 0.0)
put('spin', 'canvas', surface(sp, 120))
sa = fb('sash', [Fg.J('spin')], 0.34, 0.006)                                                # the gold sash, knotted at the left hip, its tail hanging
s0 = Fg.J('spin') + (0, 0.02, 0.02)   # (pass 413, judges: "no sash") below the jersey's hem, where it shows
sa.add(RING(s0, (0, 1, 0), 0.27, 0.07), 0.0)
sa.add(S(s0 + (0.22, 0, 0.06), 0.08), 0.03)
sa.add(CH([s0 + (0.24, 0, 0.06), s0 + (0.27, -0.14, 0.05), s0 + (0.28, -0.28, 0.02)], [0.07, 0.06, 0.04], 0.02), 0.02)
put('spin', 'sash', surface(sa, 110))

# ---- the arms: jersey sleeves pushed up past the elbow, thick bare forearms, big fists ----------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    a = fb('red', [sh, el], 0.16); a.add(C(sh, el, 0.1, 0.085), 0.02)
    w = stripes(a, (1.33, 1.53), hw=0.04)
    put('arm' + k, 'stripe', surface(w, 90, 3, 2)); put('arm' + k, 'red', surface(a, 70))
    rl = fb('red', [el], 0.16, 0.005); rl.add(RING(el + d * 0.02, d, 0.085, 0.035), 0.0)      # the pushed-up sleeve, rolled
    put('elbow' + k, 'red', surface(rl, 50, 2, 1))
    fa = fb('skin', [el, wr], 0.18); fa.add(C(el, wr, 0.085, 0.07), 0.02); fa.add(E(lerp(el, wr, 0.35), (0.1, 0.13, 0.1)), 0.03)   # thick forearms
    fa.add(E(wr + d * 0.07, (0.1, 0.1, 0.105)), 0.03)                                         # a big fist
    put('elbow' + k, 'skin', surface(fa, 140))

# ---- the legs: canvas trousers rolled at the shin, black boots ----------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('canvas', [hp, kn], 0.15); a.add(C(hp + (0, 0.04, 0), kn, 0.15, 0.12), 0.03); put('leg' + k, 'canvas', surface(a, 80))
    c = fb('canvas', [kn, an], 0.15); c.add(C(kn, lerp(kn, an, 0.6), 0.12, 0.11), 0.03)
    c.add(RING(lerp(kn, an, 0.6), kn - an, 0.11, 0.035), 0.01)                               # the rolled cuff
    put('knee' + k, 'canvas', surface(c, 80))
    bt = fb('boots', [an, an + (0, 0, 0.25)], 0.14)
    bt.add(C(lerp(kn, an, 0.6), an + (0, 0.04, 0), 0.09, 0.085), 0.02); bt.add(E(an + (0, -0.02, 0.08), (0.1, 0.07, 0.17)), 0.03)
    bt.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'boots', surface(bt, 90))

# ---- the belaying pin (weapon bone): a fat turned club off the ship's rail, held up and forward ------------------------
el, wr = Fg.J('elbowR'), Fg.wrist('R'); d = (wr - el) / np.linalg.norm(wr - el)
fwd = np.cross(d, (1, 0, 0)); fwd = fwd if fwd[2] > 0 else -fwd; fwd /= np.linalg.norm(fwd)
g0 = wr + d * 0.07 - fwd * 0.14; g1 = wr + d * 0.07 + fwd * 0.08; tip = g1 + fwd * 0.72
wd = fb('wood', [g0, tip], 0.16, 0.005)
wd.add(C(g0, g1, 0.032, 0.032), 0.0); wd.add(S(g0, 0.045), 0.01)                             # the handle, a knob at its end
wd.add(C(g1, g1 + fwd * 0.07, 0.04, 0.05), 0.01)                                          # the collar
wd.add(CH([g1 + fwd * 0.07, g1 + fwd * 0.38, tip], [0.065, 0.1, 0.085], 0.03), 0.02)      # the fat barrel of the pin
put('weapon', 'wood', surface(wd, 110, 2, 1))
rp = fb('rope', [g1 + fwd * 0.3], 0.14, 0.004)                                             # a tarred lashing round its barrel
for t0 in (0.26, 0.5): rp.add(RING(g1 + fwd * t0, fwd, 0.1, 0.018), 0.0)
put('weapon', 'rope', surface(rp, 50, 2, 1))

names = Fg.bake(2900)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/cv_thug-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
