# The Ship's Surgeon, the Wreck Throne's miniboss (docs/story/wreckthrone-progress.md; pass 436): tall and gaunt in a
# long black surgeon's coat, a stained leather apron over it, round spectacles that catch the lamp, a tall battered hat,
# thin white hair. His left hand holds up a brass ship's lantern (he walks the decks raising the fallen by its light);
# his right a long bone saw, the blade's teeth down, a dark wooden grip (MODEL_DEFS.wtSurgeon, js/data/wreckthrone-kinds.js).
#   blender -b --factory-startup -P tools/blender/run_asset.py -- wt_surgeon --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.62, 0.52, 0.45), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'hair': (0.85, 0.83, 0.8), 'glass': (1.0, 0.94, 0.7),
       'hat': (0.02, 0.018, 0.022), 'coat': (0.035, 0.032, 0.045), 'apron': (0.6, 0.48, 0.3), 'stain': (0.32, 0.05, 0.04),
       'trousers': (0.07, 0.06, 0.07), 'boots': (0.02, 0.012, 0.008), 'brass': (0.8, 0.55, 0.18), 'lamp': (1.0, 0.7, 0.3),
       'steel': (0.6, 0.6, 0.62), 'wood': (0.25, 0.14, 0.08)}
SX, ARM = 0.3, 1.2
POST = {'chest': (0.2, 0, 0), 'neck': (0.1, 0, 0), 'head': (-0.2, 0, 0), 'armL': (-0.35, 0, -0.25), 'armR': (-0.5, 0, 0.25),
        'elbowL': (-0.7, 0, 0), 'elbowR': (-0.9, 0, 0)}
Fg = Figure('wtsurg:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0065): return fld_around(name, pts, pad, vox)

# ---- the head: long and narrow, hollow cheeks, a sharp nose, spectacles, thin white hair, a tall hat ----
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
side = np.cross(up, fw)
u = 0.14; hc = hb + up * 0.14 + fw * 0.02
f = fb('skin', [hc], 0.22); ey = fb('eye', [hc], 0.22, 0.004); dk = ey.copy('dark')
f.add(E(hc, (0.85 * u, 1.05 * u, 0.9 * u)))
f.add(E(hc + fw * 0.25 * u - up * 0.7 * u, (0.5 * u, 0.45 * u, 0.55 * u)), 0.25 * u)            # a long jaw
for s in (-1, 1): f.add(E(hc + side * s * 0.85 * u, (0.14 * u, 0.26 * u, 0.14 * u)), 0.05 * u)
f.add(CH([hc + fw * 0.85 * u + up * 0.1 * u, hc + fw * 1.25 * u - up * 0.25 * u], [0.12 * u, 0.08 * u], 0.03), 0.06 * u)   # a sharp nose
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.4, size=1.1, brow=0.7, browk=0.6, mouth=True)
put('head', 'skin', surface(f, 200)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 110, 2, 1))
hr = fb('hair', [hc], 0.28, 0.006)                                                              # thin white hair hanging from under the hat
for s in (-1, 1):
    hr.add(CH([hc + side * s * 0.8 * u + up * 0.35 * u - fw * 0.1 * u, hc + side * s * 0.95 * u - up * 0.3 * u - fw * 0.3 * u, hc + side * s * 0.8 * u - up * 0.85 * u - fw * 0.4 * u], [0.2 * u, 0.16 * u, 0.06 * u], 0.03), 0.08 * u)
hr.add(E(hc - fw * 0.55 * u - up * 0.15 * u, (0.75 * u, 0.6 * u, 0.4 * u)), 0.1 * u)
put('head', 'hair', surface(hr, 120))
gl = fb('glass', [hc + fw * 0.9 * u], 0.12, 0.004)                                              # the round lenses, lit by his lamp
for s in (-1, 1): gl.add(C(hc + fw * 0.9 * u + side * s * 0.38 * u + up * 0.15 * u, hc + fw * 0.97 * u + side * s * 0.38 * u + up * 0.15 * u, 0.3 * u, 0.3 * u))
put('head', 'glass', surface(gl, 60, 2, 1))
ht = fb('hat', [hc + up * 1.6 * u], 0.36, 0.006)                                                # a tall stovepipe hat, a little crushed
ht.add(E(hc + up * 0.72 * u, (1.45 * u, 0.1 * u, 1.45 * u)), 0.05 * u)
ht.add(C(hc + up * 0.7 * u, hc + up * 2.3 * u + fw * 0.12 * u, 0.85 * u, 0.95 * u), 0.08 * u)
put('head', 'hat', surface(ht, 160))
nk = Fg.J('neck')
n = fb('skin', [nk, hb], 0.13); n.add(C(nk, hb + up * 0.03, 0.06, 0.055)); put('neck', 'skin', surface(n, 50))

# ---- the body: a long black coat, a leather apron over its front, dark blood down the apron ----
ch0 = Fg.J('chest')
c1, c2 = Fg.at('chest', (0, 0.2, 0.0)), Fg.at('chest', (0, 0.45, -0.01))
t = fb('coat', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.28)
t.add(E(c2, (0.27, 0.17, 0.16)), 0.0); t.add(E(c1, (0.2, 0.24, 0.15)), 0.12)
for k in 'LR': t.add(S(Fg.J('arm' + k), 0.085), 0.07)
t.add(RING(Fg.at('chest', (0, 0.6, 0.0)), Fg.at('chest', (0, 1, 0)) - ch0, 0.1, 0.035), 0.02)   # a high collar
put('chest', 'coat', surface(t, 360))
ap = fb('apron', [c1, c2], 0.3, 0.006)                                                          # the apron's bib, strapped round his neck
ap.add(BX(Fg.at('chest', (0, 0.3, 0.165)), (0.15, 0.24, 0.018)), 0.02)
for s in (-1, 1): ap.add(CH([Fg.at('chest', (s * 0.13, 0.52, 0.15)), Fg.at('chest', (s * 0.08, 0.66, 0.06))], [0.014, 0.014]))
put('chest', 'apron', surface(ap, 90))
sn = fb('stain', [c1], 0.3, 0.005)                                                              # old blood, splashed and run down
sn.add(E(Fg.at('chest', (0.04, 0.22, 0.188)), (0.07, 0.09, 0.012)), 0.02)
sn.add(E(Fg.at('chest', (-0.06, 0.38, 0.188)), (0.04, 0.05, 0.01)), 0.015)
put('chest', 'stain', surface(sn, 60, 2, 1))
sp = Fg.J('spin')
sk = fb('coat', [sp, Fg.J('kneeL'), Fg.J('kneeR')], 0.3)                                        # the coat's long skirts, open at the front
sk.add(C(sp + (0, 0.12, -0.01), sp + (0, -0.72, -0.06), 0.22, 0.31), 0.0)
sk.sub(C(sp + (0, 0.14, 0.0), sp + (0, -0.74, -0.04), 0.18, 0.27), 0.0)
sk.sub(BX(sp + (0, -0.35, 0.27), (0.1, 0.5, 0.2)), 0.02)
put('spin', 'coat', surface(sk, 200))
sa = fb('apron', [sp], 0.5, 0.006)                                                              # the apron's long skirt, to the shin
sa.add(BX(sp + (0, -0.32, 0.2), (0.17, 0.42, 0.016)), 0.03)
sa.add(BX(sp + (0, 0.05, 0.0), (0.2, 0.025, 0.17)), 0.01)
sa.sub(BX(sp + (0, 0.05, 0.0), (0.17, 0.05, 0.145)), 0.0)
put('spin', 'apron', surface(sa, 110))

# ---- the arms: long black sleeves, bony hands; the left holds up the lantern ----
for s, k in ((1, 'L'), (-1, 'R')):
    shp, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    a = fb('coat', [shp, el], 0.15); a.add(C(shp, el, 0.07, 0.06), 0.02); put('arm' + k, 'coat', surface(a, 70))
    cu = fb('coat', [el, wr], 0.16); cu.add(C(el, lerp(el, wr, 0.72), 0.06, 0.062), 0.02); cu.add(RING(lerp(el, wr, 0.7), d, 0.068, 0.018), 0.01)
    put('elbow' + k, 'coat', surface(cu, 80))
    fa = fb('skin', [lerp(el, wr, 0.7), wr], 0.14); fa.add(C(lerp(el, wr, 0.7), wr, 0.035, 0.033), 0.01); fa.add(E(wr + d * 0.055, (0.055, 0.07, 0.065)), 0.03)
    for i in (-1, 0, 1): fa.add(CH([wr + d * 0.08, wr + d * 0.14 + side * i * 0.0 + np.array((i * 0.02, 0, 0))], [0.015, 0.012]), 0.01)   # long fingers
    put('elbow' + k, 'skin', surface(fa, 90))

wl = Fg.wrist('L'); dL = wl - Fg.J('elbowL'); dL /= np.linalg.norm(dL)
gL = wl + dL * 0.07; dn = np.array((0.0, -1.0, 0.0))
lt = gL + dn * 0.2                                                                              # the lantern hangs under his fist by a ring
br = fb('brass', [gL, lt + dn * 0.15], 0.16, 0.005)
br.add(RING(gL + dn * 0.02, np.array((1.0, 0, 0)), 0.04, 0.008), 0.0)                           # the carry ring
br.add(CYL(lt + dn * -0.1, lt + dn * -0.05, 0.075), 0.01); br.add(C(lt + dn * -0.13, lt + dn * -0.1, 0.03, 0.06), 0.01)   # the cap
br.add(CYL(lt + dn * 0.1, lt + dn * 0.14, 0.08), 0.01)                                         # the base
for a in range(4):
    v = np.array((math.cos(a * math.pi / 2 + 0.4), 0, math.sin(a * math.pi / 2 + 0.4)))
    br.add(C(lt + dn * -0.06 + v * 0.065, lt + dn * 0.1 + v * 0.065, 0.009, 0.009), 0.0)       # the cage bars
br.add(C(gL + dn * 0.04, lt + dn * -0.13, 0.008, 0.008), 0.0)
put('elbowL', 'brass', surface(br, 120, 2, 1))
lm = fb('lamp', [lt], 0.14, 0.005)
lm.add(C(lt + dn * -0.06, lt + dn * 0.1, 0.058, 0.058), 0.01)
put('elbowL', 'lamp', surface(lm, 60, 2, 1))

# ---- the legs: thin dark trousers, buckled black shoes with gaiters ----
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('trousers', [hp, kn], 0.13); a.add(C(hp + (0, 0.04, 0), kn, 0.09, 0.07), 0.03); put('leg' + k, 'trousers', surface(a, 60))
    c = fb('trousers', [kn, an], 0.13); c.add(C(kn, lerp(kn, an, 0.55), 0.07, 0.06), 0.03); put('knee' + k, 'trousers', surface(c, 50))
    bt = fb('boots', [lerp(kn, an, 0.45), an + (0, 0, 0.25)], 0.15)
    bt.add(C(lerp(kn, an, 0.45), an + (0, 0.04, 0), 0.075, 0.07), 0.02); bt.add(E(an + (0, -0.02, 0.09), (0.08, 0.065, 0.18)), 0.03)
    bt.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'boots', surface(bt, 90))

# ---- the bone saw (weapon bone, right hand): a wooden pistol grip, a long tapering blade, teeth along its lower edge ----
el, wr = Fg.J('elbowR'), Fg.wrist('R'); d = (wr - el) / np.linalg.norm(wr - el)
fwd = np.cross(d, (1, 0, 0)); fwd = fwd if fwd[2] > 0 else -fwd; fwd /= np.linalg.norm(fwd)
g0 = wr + d * 0.06 - fwd * 0.1; g1 = wr + d * 0.06 + fwd * 0.05; tip = g1 + fwd * 0.7
wd = fb('wood', [g0, g1], 0.1, 0.005); wd.add(C(g0, g1, 0.03, 0.028), 0.0); wd.add(S(g0 - d * 0.01, 0.04), 0.01); put('weapon', 'wood', surface(wd, 60, 2, 1))
wside = np.cross(fwd, d); wside /= np.linalg.norm(wside)
bw = fb('steel', [g1, tip], 0.18, 0.0045)                                                  # the blade: deep at the grip, tapering, pressed flat
bw.add(CH([g1 + fwd * 0.02 + d * 0.02, g1 + fwd * 0.35 + d * 0.035, tip + d * 0.03], [0.06, 0.05, 0.03], 0.0), 0.0)
for i in range(11):                                                                        # the teeth along the lower edge
    t = 0.06 + i * 0.085; r = 0.06 - 0.03 * t
    bw.add(S(g1 + fwd * (0.02 + 0.66 * t) + d * (0.02 + r + 0.012), 0.016), 0.0)
bw.add(CYL(g1 - wside * 0.0 - d * 0.04, g1 + d * 0.06, 0.028), 0.005)                      # the ferrule over the grip
bw.clip(Prim(lambda x, y, z, n=G(*wside), c=G(*g1): np.abs((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) - 0.011, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
put('weapon', 'steel', surface(bw, 170, 2, 1))

names = Fg.bake(3800)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/wt_surgeon-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
