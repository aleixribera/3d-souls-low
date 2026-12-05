# The Fire-walker, Ember Isle's crowd foe (docs/story/emberisle-progress.md "Foes"; pass 437): one of the villagers who
# walk on the Kindling Tree's coals. Lean and long-limbed, dark skin painted in bands of white ash (across the chest and
# arms, a white band across the eyes like a mask), a red cloth tied round the brow with its tails down the back, a
# knee-length ochre wrap skirt on a twisted rope belt, bare legs ash-striped at the shins, bare feet; a long coal rake
# in the right hand, an iron head with hooked tines and a live coal caught in it. Built with tools/blender/hookrock_kit.py
# in his stance (MODEL_DEFS.eiWalker's posture); the game draws him 1.35x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- ei_walker --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.22, 0.12, 0.07), 'ash': (0.92, 0.9, 0.86), 'eye': (1, 0.95, 0.85), 'dark': (0.01, 0.008, 0.008), 'cloth': (0.75, 0.08, 0.03),
       'wrap': (0.85, 0.5, 0.1), 'rope': (0.35, 0.22, 0.1), 'wood': (0.3, 0.18, 0.09), 'iron': (0.08, 0.08, 0.09), 'coal': (1.0, 0.45, 0.1)}
SX, ARM = 0.27, 1.08
POST = {'chest': (0.15, 0, 0), 'head': (-0.15, 0, 0), 'armL': (-0.5, 0, -0.3), 'armR': (-0.3, 0, 0.25), 'elbowL': (-1.1, 0, 0), 'elbowR': (-0.9, 0, 0),
        'legL': (-0.3, 0, 0.12), 'legR': (-0.05, 0, -0.12), 'kneeL': (0.4, 0, 0), 'kneeR': (0.25, 0, 0)}
Fg = Figure('eiwalk:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0065): return fld_around(name, pts, pad, vox)
def plane(n, c, keep=1):
    n = np.array(n, float); c = np.array(c, float)
    return Prim(lambda x, y, z, n=G(*n), c=G(*c): keep * ((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), np.array((-9, -9, -9)), np.array((9, 9, 9)))
def ash_bands(f, axis_pts, zs, hw=0.03, out=0.008):
    """White ash bands round a limb or the chest, standing proud so they read in any light: game heights `zs`."""
    w = f.copy('ash'); w.a = w.a - np.float32(out)
    w.clip(Prim(lambda x, y, z: np.min(np.stack([np.abs(z - zc) for zc in zs]), axis=0) - hw, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
    return w

# ---- the head: a lean face, a white ash mask band across the eyes, the red cloth round the brow -------------------------
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
u = 0.15; hc = hb + up * 0.13 + fw * 0.02
f = fb('skin', [hc], 0.22); ey = fb('eye', [hc], 0.22, 0.004); dk = ey.copy('dark')
f.add(E(hc, (0.78 * u, 0.95 * u, 0.85 * u))); f.add(E(hc + fw * 0.3 * u - up * 0.55 * u, (0.6 * u, 0.45 * u, 0.6 * u)), 0.3 * u)   # a long jaw
f.add(E(hc + fw * 0.88 * u - up * 0.12 * u, (0.17 * u, 0.25 * u, 0.15 * u)), 0.08 * u)   # the nose
for s in (-1, 1): f.add(E(hc + np.array((s * 0.78 * u, 0, 0)), (0.11 * u, 0.2 * u, 0.13 * u)), 0.05 * u)
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.38, size=1.5, brow=0.6, browk=1.4, grin=1.2)
put('head', 'skin', surface(f, 220)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 100, 2, 1))
mk = fb('ash', [hc], 0.24, 0.005)   # the ash mask: a band round the head at the eyes, the face's white
mk.add(E(hc + up * 0.1 * u, (0.82 * u, 0.98 * u, 0.9 * u)), 0.0); mk.a = mk.a - np.float32(0.006)
mk.clip(plane(up, hc + up * 0.4 * u), 0.0); mk.clip(plane(up, hc - up * 0.12 * u, -1), 0.0)
mk.sub(E(hc + fw * 0.85 * u + up * 0.12 * u + np.array((0.36 * u, 0, 0)), (0.2 * u, 0.2 * u, 0.2 * u)), 0.0)   # the eyes show through
mk.sub(E(hc + fw * 0.85 * u + up * 0.12 * u + np.array((-0.36 * u, 0, 0)), (0.2 * u, 0.2 * u, 0.2 * u)), 0.0)
put('head', 'ash', surface(mk, 120))
cl = fb('cloth', [hc + up * 0.5 * u, hc - fw * 1.2 * u], 0.3, 0.005)   # the red brow cloth, knotted behind, two tails down the neck
cl.add(RING(hc + up * 0.5 * u - fw * 0.02 * u, up, 0.84 * u, 0.12 * u), 0.03 * u)
k0 = hc + up * 0.45 * u - fw * 0.85 * u; cl.add(S(k0, 0.12 * u), 0.03 * u)
for s in (-1, 1): cl.add(CH([k0, k0 - fw * 0.25 * u - up * 0.8 * u + np.array((s * 0.2 * u, 0, 0)), k0 - fw * 0.35 * u - up * 1.6 * u + np.array((s * 0.3 * u, 0, 0))], [0.1 * u, 0.09 * u, 0.06 * u], 0.0), 0.02 * u)
put('head', 'cloth', surface(cl, 130))
nk = Fg.J('neck'); n = fb('skin', [nk, hb], 0.14); n.add(C(nk, hb + up * 0.03, 0.08, 0.07)); put('neck', 'skin', surface(n, 50))

# ---- the body: lean and bare, ribs of white ash across the chest; the rope belt and the ochre wrap ---------------------
ch0 = Fg.J('chest'); c1, c2 = Fg.at('chest', (0, 0.18, 0.02)), Fg.at('chest', (0, 0.44, 0))
t = fb('skin', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.24)
t.add(E(c2, (0.25, 0.17, 0.16)), 0.0); t.add(E(c1, (0.17, 0.24, 0.14)), 0.12); t.add(E(Fg.at('chest', (0, -0.02, 0.01)), (0.15, 0.12, 0.13)), 0.08)   # chest, belly, a waist into the wrap   # a wide chest over a narrow waist
for k in ('L', 'R'): t.add(S(Fg.J('arm' + k), 0.095), 0.07)
w = ash_bands(t, None, (1.18, 1.3, 1.42, 1.54), hw=0.022)
put('chest', 'ash', surface(w, 300, 3, 2)); put('chest', 'skin', surface(t, 300))
sp = Fg.J('spin')
wr_ = fb('wrap', [sp, Fg.J('legL'), Fg.J('legR')], 0.4)
wr_.add(C(sp + (0, 0.06, 0), sp + (0, -0.42, 0.02), 0.2, 0.3), 0.03)
wr_.sub(C(sp + (0, -0.05, 0), sp + (0, -0.5, 0.02), 0.16, 0.27), 0.0)
for kk in range(7):   # its folds, and the wrap's overlap down the front
    a = kk / 7 * 2 * math.pi + 0.3
    wr_.sub(CH([sp + (math.sin(a) * 0.17, -0.05, math.cos(a) * 0.17), sp + (math.sin(a) * 0.3, -0.44, math.cos(a) * 0.3)], [0.01, 0.035], 0.0), 0.015)
wr_.add(CH([sp + (0.12, 0.04, 0.19), sp + (0.16, -0.42, 0.29)], [0.02, 0.025], 0.0), 0.01)
put('spin', 'wrap', surface(wr_, 260))
rp = fb('rope', [sp], 0.36, 0.005)
rp.add(RING(sp + (0, 0.05, 0.01), (0, 1, 0), 0.21, 0.035), 0.0)
rp.add(CH([sp + (-0.16, 0.04, 0.14), sp + (-0.2, -0.18, 0.2), sp + (-0.21, -0.36, 0.2)], [0.03, 0.025, 0.02], 0.0), 0.0)   # the belt's end hanging
put('spin', 'rope', surface(rp, 90))

# ---- the arms: long and sinewy, ash bands round them, big hands ----------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    a = fb('skin', [sh, el], 0.15); a.add(C(sh, el, 0.075, 0.06), 0.02); a.add(E(lerp(sh, el, 0.4), (0.075, 0.1, 0.075)), 0.03)
    put('arm' + k, 'skin', surface(a, 70))
    zs = [float(lerp(sh, el, 0.55)[1])]
    put('arm' + k, 'ash', surface(ash_bands(a, None, zs, hw=0.025), 50, 3, 2))
    fa = fb('skin', [el, wr], 0.16); fa.add(C(el, wr, 0.06, 0.05), 0.02); fa.add(E(wr + d * 0.07, (0.07, 0.08, 0.085)), 0.03)
    put('elbow' + k, 'skin', surface(fa, 110))
    put('elbow' + k, 'ash', surface(ash_bands(fa, None, [float(lerp(el, wr, 0.5)[1])], hw=0.022), 40, 3, 2))

# ---- the legs: bare, ash bands at the shins, bare feet ------------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('skin', [hp, kn], 0.14); a.add(C(hp + (0, 0.03, 0), kn, 0.1, 0.075), 0.03); put('leg' + k, 'skin', surface(a, 70))
    c = fb('skin', [kn, an], 0.16, 0.005); c.add(C(kn, an + (0, 0.04, 0), 0.075, 0.05), 0.02); c.add(E(lerp(kn, an, 0.3) - (0, 0, 0.02), (0.07, 0.11, 0.075)), 0.03)   # the calf
    c.add(E(an + (0, -0.02, 0.09), (0.07, 0.05, 0.15)), 0.03)   # the bare foot
    c.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'skin', surface(c, 130))
    put('knee' + k, 'ash', surface(ash_bands(c, None, [float(lerp(kn, an, 0.45)[1]), float(lerp(kn, an, 0.65)[1])], hw=0.02), 60, 3, 2))

# ---- the coal rake (weapon bone): a long pole held across him, an iron head with hooked tines, a live coal in it --------
el, wr = Fg.J('elbowR'), Fg.wrist('R'); d = (wr - el) / np.linalg.norm(wr - el)
fwd = np.cross(d, (1, 0, 0)); fwd = fwd if fwd[2] > 0 else -fwd; fwd /= np.linalg.norm(fwd)
g0 = wr + d * 0.06 - fwd * 0.55; tip = wr + d * 0.06 + fwd * 1.25
wd = fb('wood', [g0, tip], 0.12, 0.006); wd.add(C(g0, tip, 0.03, 0.028), 0.0); wd.add(S(g0, 0.04), 0.01)
put('weapon', 'wood', surface(wd, 110, 4, 2))
ir = fb('iron', [tip], 0.35, 0.005)
side = np.cross(fwd, (0, 1, 0)); side /= np.linalg.norm(side); dn = np.cross(side, fwd); dn = dn if dn[1] < 0 else -dn
bar0, bar1 = tip - side * 0.2, tip + side * 0.2
ir.add(C(tip - fwd * 0.1, tip, 0.04, 0.035), 0.01); ir.add(C(bar0, bar1, 0.03, 0.03), 0.01)   # the socket and the crossbar
for j in range(5):   # hooked tines down and forward
    b = lerp(bar0, bar1, j / 4); ir.add(CH([b, b + dn * 0.14, b + dn * 0.2 + fwd * 0.08], [0.018, 0.016, 0.01], 0.0), 0.005)
put('weapon', 'iron', surface(ir, 150, 2, 1))
co = fb('coal', [tip], 0.2, 0.004); co.add(E(tip + dn * 0.1 + fwd * 0.03, (0.08, 0.065, 0.07)), 0.0)   # the live coal in the tines
put('weapon', 'coal', surface(co, 50, 2, 1))

names = Fg.bake(2900)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/ei_walker-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
