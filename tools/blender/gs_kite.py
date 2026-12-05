# The Kite Runner, Gust Strait's mover (docs/story/guststrait-progress.md "Foes"; pass 432): a toll-runner who rides the
# gusts. Wiry, a yellow oilskin cap with a black brim, a red-and-white striped jersey, rope-belted sailcloth trousers
# and bare feet, a diamond kite-sail on a cane frame strapped on his back (red and cream panels, a tail of rag bows), a
# short hooked toll-knife in his right hand (the weapon bone). Built with tools/blender/gs_kit.py in his stance
# (MODEL_DEFS.gsKite's posture: low, leaning in); the game draws him 1.25x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- gs_kite --export
import math, importlib, os
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit, gs_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit, gs_kit): importlib.reload(m)
from hookrock_kit import *
from gs_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.7, 0.45, 0.3), 'eye': (1, 1, 1), 'dark': (0.01, 0.01, 0.012), 'cap': (0.95, 0.72, 0.08), 'brass': (0.9, 0.62, 0.15),
       'shirt': (0.95, 0.94, 0.9), 'red': (0.75, 0.08, 0.05), 'trousers': (0.72, 0.66, 0.52), 'rope': (0.5, 0.36, 0.18),
       'cane': (0.55, 0.42, 0.22), 'sail': (0.96, 0.9, 0.76), 'iron': (0.25, 0.26, 0.28), 'wood': (0.4, 0.24, 0.1)}
POST = {'chest': (0.45, 0, 0), 'neck': (-0.05, 0, 0), 'head': (-0.4, 0, 0), 'armL': (-0.4, 0, -0.5), 'armR': (-0.7, 0, 0.4),
        'elbowL': (-0.9, 0, 0), 'elbowR': (-1.1, 0, 0), 'legL': (-0.45, 0, 0.12), 'legR': (0.2, 0, -0.12), 'kneeL': (0.6, 0, 0), 'kneeR': (0.25, 0, 0)}
Fg = Figure('gskite:', COL, SX=0.27, arm=1.05, posture=POST)
put = Fg.put

head(Fg, u=0.16, cap='cap', brim='dark', badge='red', nose=1.1)
# ---- the jersey: red with white bands; a rope belt ----
ch0, nk = Fg.J('chest'), Fg.J('neck')
t = fb('red', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.26)
t.add(E(Fg.at('chest', (0, 0.42, -0.01)), (0.25, 0.18, 0.16)), 0.0); t.add(E(Fg.at('chest', (0, 0.18, 0.02)), (0.2, 0.22, 0.16)), 0.1)
for k in ('L', 'R'): t.add(S(Fg.J('arm' + k), 0.09), 0.08)
w = t.copy('shirt'); w.a = w.a - np.float32(0.01)
fwc = Fg.at('chest', (0, 0, 1)) - ch0; upc = Fg.at('chest', (0, 1, 0)) - ch0
w.clip(Prim(lambda x, y, z, n=G(*upc), c=G(*ch0): np.abs(np.sin(((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) * 18)) - 0.5, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
put('chest', 'shirt', surface(w, 360, 3, 2)); put('chest', 'red', surface(t, 320))
sp = fb('trousers', [Fg.J('spin'), Fg.J('legL'), Fg.J('legR')], 0.24); sp.add(E(Fg.J('spin') + (0, 0.02, 0.02), (0.22, 0.15, 0.18)), 0.0); put('spin', 'trousers', surface(sp, 110))
rb = fb('rope', [Fg.J('spin')], 0.3, 0.005); rb.add(RING(Fg.J('spin') + (0, 0.08, 0.02), (0, 1, 0), 0.22, 0.03), 0.0)
rb.add(CH([Fg.J('spin') + (0.18, 0.08, 0.1), Fg.J('spin') + (0.2, -0.15, 0.12)], [0.025, 0.02]), 0.01); put('spin', 'rope', surface(rb, 60))
# ---- bare arms, red sleeves to the elbow ----
for k in ('L', 'R'):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    a = fb('red', [sh, el], 0.15); a.add(C(sh, el, 0.075, 0.065), 0.02); put('arm' + k, 'red', surface(a, 60))
    h = fb('skin', [el, wr], 0.16); h.add(C(el, wr, 0.06, 0.05), 0.02); h.add(E(wr + d * 0.06, (0.065, 0.065, 0.07)), 0.02); put('elbow' + k, 'skin', surface(h, 90))
# ---- sailcloth trousers rolled to the knee, bare feet ----
for k in ('L', 'R'):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('trousers', [hp, kn], 0.16); a.add(C(hp + (0, 0.04, 0), kn, 0.11, 0.085), 0.03); put('leg' + k, 'trousers', surface(a, 70))
    c = fb('trousers', [kn], 0.14); c.add(RING(kn - (0, 0.04, 0), (0, 1, 0), 0.085, 0.03), 0.0); put('knee' + k, 'trousers', surface(c, 40, 2, 1))
    f = fb('skin', [kn, an, an + (0, 0, 0.2)], 0.14); f.add(C(kn, an + (0, 0.04, 0), 0.06, 0.045), 0.02); f.add(E(an + (0, -0.02, 0.08), (0.06, 0.04, 0.13)), 0.03)
    f.clip(Prim(lambda x, y, z, a=G(*an)[2] - 0.07: a - z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'skin', surface(f, 80))
# ---- the kite-sail on his back (chest bone): a diamond of cane, red and cream panels, a tail of rag bows ----
back = Fg.at('chest', (0, 0.35, -0.22)); bk = Fg.at('chest', (0, 0, -1)) - ch0
top, bot = back + upc * 0.75 + bk * 0.1, back - upc * 0.55 + bk * 0.05; L_, R_ = back + np.array((0.55, 0, 0)) + bk * 0.08, back - np.array((0.55, 0, 0)) + bk * 0.08
cn = fb('cane', [top, bot, L_, R_], 0.08, 0.006)
for a_, b_ in ((top, L_), (L_, bot), (bot, R_), (R_, top), (top, bot), (L_, R_)): cn.add(C(a_, b_, 0.018, 0.018), 0.0)
put('chest', 'cane', surface(cn, 120, 2, 1))
def panel(slot, pts):
    """A solid panel of sailcloth: a thin slab in the triangle's plane, cut to the triangle a little inside the cane."""
    a, b, c = (np.array(p, dtype=float) for p in pts)
    f = fb(slot, pts, 0.06, 0.005)
    n = np.cross(b - a, c - a); n /= np.linalg.norm(n); m0 = (a + b + c) / 3
    f.add(Prim(lambda x, y, z, n=G(*n), c=G(*m0): np.abs((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) - 0.012, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
    for p0, p1, o in ((a, b, c), (b, c, a), (c, a, b)):
        e = (p1 - p0) / np.linalg.norm(p1 - p0); m = (o - p0) - e * np.dot(o - p0, e); m /= np.linalg.norm(m)
        half(f, m, p0 + m * 0.012)
    return f
for slot, tri in (('red', (top, L_, back)), ('sail', (top, R_, back)), ('sail', (bot, L_, back)), ('red', (bot, R_, back))):
    put('chest', slot, surface(panel(slot, tri), 90))
tl = fb('red', [bot, bot - upc * 0.7], 0.14, 0.006)
tail = [bot + bk * 0.02 * i - upc * (0.16 * i) for i in range(5)]
tl.add(CH(tail, [0.012] * 5), 0.0)   # the tail's cord, the bows tied along it
for i in range(1, 4): tl.add(E(tail[i], (0.09, 0.035, 0.05)), 0.01)
put('chest', 'red', surface(tl, 120))
# ---- the toll-knife (weapon bone): a short cleaver with a hooked tip, a wrapped wooden grip ----
el, wr = Fg.J('elbowR'), Fg.wrist('R'); d = (wr - el) / np.linalg.norm(wr - el)
fwd = np.cross(d, (1, 0, 0)); fwd = fwd if fwd[2] > 0 else -fwd; fwd /= np.linalg.norm(fwd)
g0, g1 = wr + d * 0.07 - fwd * 0.1, wr + d * 0.07 + fwd * 0.06
wd = fb('wood', [g0, g1], 0.1, 0.005); wd.add(C(g0, g1, 0.028, 0.028), 0.0); put('weapon', 'wood', surface(wd, 40))
ir = fb('iron', [g1, g1 + fwd * 0.6], 0.14, 0.005)
ir.add(CH([g1, g1 + fwd * 0.3 + d * 0.02, g1 + fwd * 0.52 + d * 0.06, g1 + fwd * 0.5 + d * 0.14], [0.05, 0.06, 0.04, 0.012], 0.0), 0.0)
ir.clip(Prim(lambda x, y, z, n=G(*np.cross(d, fwd)), c=G(*g1): np.abs((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) - 0.012, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
put('weapon', 'iron', surface(ir, 60))

names = Fg.bake(2900)
result = report(names)
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/gs_kite-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
