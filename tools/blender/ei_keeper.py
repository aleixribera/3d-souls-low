# The Firekeeper, Ember Isle's miniboss (docs/story/emberisle-progress.md "Foes"; pass 437): the fire-walkers' elder, a
# towering old woman. The fire-walkers' look grown old and grand: dark skin in bands of white ash, the white mask across
# her eyes, long white hair bound up high in a knot through a ring of red cloth; a long red robe to her ankles over the
# ochre wrap, a shawl of ash-white across her shoulders, a necklace of coals; in her right hand a long chain and on its
# end a round iron censer, burning, its lid pierced so the fire shows. Built with tools/blender/hookrock_kit.py in her
# stance (MODEL_DEFS.eiKeeper's posture), from tools/blender/ei_walker.py.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- ei_keeper --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.22, 0.12, 0.07), 'ash': (0.92, 0.9, 0.86), 'eye': (1, 0.95, 0.85), 'dark': (0.01, 0.008, 0.008), 'cloth': (0.75, 0.08, 0.03),
       'wrap': (0.85, 0.5, 0.1), 'rope': (0.35, 0.22, 0.1), 'wood': (0.3, 0.18, 0.09), 'iron': (0.08, 0.08, 0.09), 'coal': (1.0, 0.45, 0.1), 'robe': (0.55, 0.07, 0.04), 'hair': (0.93, 0.92, 0.9)}
SX, ARM = 0.3, 1.12
POST = {'chest': (0.05, 0, 0), 'head': (-0.05, 0, 0), 'armL': (-0.3, 0, -0.35), 'armR': (-0.25, 0, 0.3), 'elbowL': (-0.9, 0, 0), 'elbowR': (-0.4, 0, 0),
        'legL': (-0.05, 0, 0.08), 'legR': (0.05, 0, -0.08), 'kneeL': (0.1, 0, 0), 'kneeR': (0.05, 0, 0)}
Fg = Figure('eikeep:', COL, SX=SX, arm=ARM, posture=POST)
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
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.38, size=1.3, brow=0.5, browk=1.2, grin=0.4)
put('head', 'skin', surface(f, 220)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 100, 2, 1))
mk = fb('ash', [hc], 0.24, 0.005)   # the ash mask: a band round the head at the eyes, the face's white
mk.add(E(hc + up * 0.1 * u, (0.82 * u, 0.98 * u, 0.9 * u)), 0.0); mk.a = mk.a - np.float32(0.006)
mk.clip(plane(up, hc + up * 0.4 * u), 0.0); mk.clip(plane(up, hc - up * 0.12 * u, -1), 0.0)
mk.sub(E(hc + fw * 0.85 * u + up * 0.12 * u + np.array((0.36 * u, 0, 0)), (0.2 * u, 0.2 * u, 0.2 * u)), 0.0)   # the eyes show through
mk.sub(E(hc + fw * 0.85 * u + up * 0.12 * u + np.array((-0.36 * u, 0, 0)), (0.2 * u, 0.2 * u, 0.2 * u)), 0.0)
put('head', 'ash', surface(mk, 120))
hr = fb('hair', [hc + up * 1.4 * u, hc - fw * 0.5 * u], 0.35, 0.005)   # white hair swept up and back into a tall knot
hr.add(E(hc + up * 0.35 * u - fw * 0.12 * u, (0.86 * u, 0.8 * u, 0.9 * u)), 0.0); hr.sub(E(hc + fw * 0.5 * u - up * 0.1 * u, (0.85 * u, 0.85 * u, 0.7 * u)), 0.04 * u)
hr.add(E(hc + up * 1.35 * u - fw * 0.25 * u, (0.38 * u, 0.6 * u, 0.38 * u)), 0.15 * u)
put('head', 'hair', surface(hr, 200))
cl = fb('cloth', [hc + up * 1.0 * u], 0.3, 0.005); cl.add(RING(hc + up * 0.98 * u - fw * 0.2 * u, up, 0.33 * u, 0.09 * u), 0.0)   # the red ring binding the knot
put('head', 'cloth', surface(cl, 130))
nk = Fg.J('neck'); n = fb('skin', [nk, hb], 0.14); n.add(C(nk, hb + up * 0.03, 0.08, 0.07)); put('neck', 'skin', surface(n, 50))

# ---- the body: lean and bare, ribs of white ash across the chest; the rope belt and the ochre wrap ---------------------
ch0 = Fg.J('chest'); c1, c2 = Fg.at('chest', (0, 0.18, 0.02)), Fg.at('chest', (0, 0.44, 0))
t = fb('skin', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.24)
t.add(E(c2, (0.25, 0.17, 0.16)), 0.0); t.add(E(c1, (0.17, 0.24, 0.14)), 0.12); t.add(E(Fg.at('chest', (0, -0.02, 0.01)), (0.15, 0.12, 0.13)), 0.08)   # chest, belly, a waist into the wrap   # a wide chest over a narrow waist
for k in ('L', 'R'): t.add(S(Fg.J('arm' + k), 0.095), 0.07)
put('chest', 'skin', surface(t, 300))
sh_ = fb('ash', [Fg.J('armL'), Fg.J('armR'), nk, c1], 0.25)   # the ash-white shawl round her shoulders, a point down the back
sh_.add(E(lerp(c2, nk, 0.3) - (0, 0.02, 0.02), (0.36, 0.13, 0.22)), 0.0); sh_.add(E(c2 - (0, 0.2, 0.15), (0.2, 0.22, 0.06)), 0.08)
sh_.sub(C(nk + (0, -0.1, 0), nk + (0, 0.3, 0), 0.085, 0.085), 0.02)
put('chest', 'ash', surface(sh_, 160))
nc = fb('coal', [c2], 0.35, 0.004)
for kk in range(7):   # a necklace of glowing coals on the breast
    a = (kk / 6 - 0.5) * 2.2; nc.add(S(c2 + np.array((math.sin(a) * 0.18, -0.08 - 0.06 * math.cos(a), 0.2 + 0.04 * math.cos(a))), 0.03), 0.0)
put('chest', 'coal', surface(nc, 80, 2, 1))
sp = Fg.J('spin')
wr_ = fb('wrap', [sp, Fg.J('legL'), Fg.J('legR')], 0.4)
wr_.add(C(sp + (0, 0.06, 0), sp + (0, -0.42, 0.02), 0.2, 0.3), 0.03)
wr_.sub(C(sp + (0, -0.05, 0), sp + (0, -0.5, 0.02), 0.16, 0.27), 0.0)
for kk in range(7):   # its folds, and the wrap's overlap down the front
    a = kk / 7 * 2 * math.pi + 0.3
    wr_.sub(CH([sp + (math.sin(a) * 0.17, -0.05, math.cos(a) * 0.17), sp + (math.sin(a) * 0.3, -0.44, math.cos(a) * 0.3)], [0.01, 0.035], 0.0), 0.015)
wr_.add(CH([sp + (0.12, 0.04, 0.19), sp + (0.16, -0.42, 0.29)], [0.02, 0.025], 0.0), 0.01)
hem = float(sp[1]) - 0.1   # the robe falls from the hips to a hand above the floor (its fold cuts reach a little lower)
rb = fb('robe', [sp, Fg.J('kneeL'), Fg.J('kneeR'), sp + (0, -hem, 0)], 0.45)   # the long red robe, belled out to her ankles
rb.add(C(sp + (0, 0.1, 0), sp + (0, -hem, 0.03), 0.22, 0.4), 0.05)
rb.sub(C(sp + (0, -0.2, 0), sp + (0, -hem - 0.1, 0.03), 0.17, 0.36), 0.0)
for kk in range(9):
    a = kk / 9 * 2 * math.pi
    rb.sub(CH([sp + (math.sin(a) * 0.2, -0.1, math.cos(a) * 0.2), sp + (math.sin(a) * 0.4, -hem, math.cos(a) * 0.41)], [0.01, 0.045], 0.0), 0.02)
put('spin', 'robe', surface(rb, 380))
put('spin', 'wrap', surface(wr_, 160))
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

# ---- the censer (weapon bone): a chain hanging from her right hand, a round iron censer on its end, burning ----------
wr = Fg.wrist('R'); top = wr + np.array((0, -0.06, 0.04)); pc = top + np.array((0, -0.62, 0.05))
ir = fb('iron', [top, pc], 0.4, 0.005)
for k in range(9):   # the chain: links down to the censer's lid
    a, b = lerp(top, pc + (0, 0.2, 0), k / 9), lerp(top, pc + (0, 0.2, 0), (k + 1) / 9)
    ir.add(RING(lerp(a, b, 0.5), (1, 0, 0) if k % 2 else (0, 0, 1), 0.025, 0.007), 0.0)
ir.add(E(pc, (0.2, 0.17, 0.2)), 0.0); ir.sub(E(pc + (0, 0.02, 0), (0.17, 0.14, 0.17)), 0.0)   # the round censer, hollow
for k in range(8): a = k / 8 * math.tau; ir.sub(E(pc + np.array((math.cos(a) * 0.19, 0.04, math.sin(a) * 0.19)), (0.065, 0.06, 0.065)), 0.0)   # pierced holes the fire shows through
ir.add(C(pc + (0, 0.16, 0), pc + (0, 0.22, 0), 0.05, 0.03), 0.02); ir.add(C(pc - (0, 0.16, 0), pc - (0, 0.22, 0), 0.08, 0.06), 0.02)
put('weapon', 'iron', surface(ir, 260, 2, 1))
co = fb('coal', [pc], 0.3, 0.004); co.add(S(pc + (0, 0.02, 0), 0.175), 0.0)   # the fire inside
put('weapon', 'coal', surface(co, 60, 2, 1))

names = Fg.bake(5200)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/ei_keeper-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
