# The Anchor Hauler, the door Brute's replacement under freeflow (docs/story/corvel-foes-freeflow.md; pass 413; Aleix,
# 2026-12-05: "especially the door shield, I hate that enemy"). No shield, nothing to hit for ages: a giant of the
# Captain's crew who swings a ship's anchor on its chain. His front is open; his swings are big and slow (red: jump the
# sweep, vault the drop), and the drop buries the anchor's flukes in the planks, pinning him while he hauls it free.
# Built with tools/blender/hookrock_kit.py in his stance (MODEL_DEFS.cvHauler's posture). The look, apart from every other
# Corvel foe: shaved head under Brann's red kerchief, a huge ginger beard in two iron-ringed plaits, bare arms like hams,
# a bare barrel chest (no apron: a slab before him read as the door again), the anchor's chain slung across it, a black belt,
# Brann's gold sash; the anchor (weapon bone) black iron with a red-painted stock, gripped by the shank, flukes forward.
# The game draws him 1.6x, about 3.2 m.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- cv_hauler --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.62, 0.34, 0.2), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'teeth': (0.95, 0.92, 0.8), 'beard': (0.78, 0.3, 0.06),
       'red': (0.69, 0.05, 0.023), 'sash': (0.89, 0.55, 0.1), 'apron': (0.03, 0.035, 0.04), 'trousers': (0.2, 0.12, 0.07), 'boots': (0.02, 0.012, 0.008),
       'iron': (0.06, 0.065, 0.075), 'brass': (0.85, 0.55, 0.12), 'stock': (0.6, 0.06, 0.03)}
SX, ARM = 0.5, 1.12
POST = {'chest': (0.3, 0, 0), 'neck': (0.1, 0, 0), 'head': (-0.35, 0, 0), 'armL': (-0.15, 0, -0.18), 'armR': (-0.3, 0, 0.3),
        'elbowL': (-0.35, 0, 0), 'elbowR': (-0.3, 0, 0), 'legL': (-0.2, 0, 0.12), 'legR': (0.05, 0, -0.12), 'kneeL': (0.3, 0, 0), 'kneeR': (0.15, 0, 0)}
Fg = Figure('cvhaul:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.008): return fld_around(name, pts, pad, vox)

def links(f, pts, r=0.03):
    """A chain along a polyline: links alternating flat and edge-on."""
    for i in range(len(pts) - 1):
        p, q = np.array(pts[i], float), np.array(pts[i + 1], float); d = (q - p) / np.linalg.norm(q - p)
        a = np.cross(d, (0, 1, 0)) if abs(d[1]) < 0.9 else np.cross(d, (1, 0, 0)); a /= np.linalg.norm(a)
        if i % 2: a = np.cross(d, a)
        f.add(RING(lerp(p, q, 0.5), a, np.linalg.norm(q - p) * 0.55, r * 0.45), 0.0)
def along(a, b, n): return [lerp(a, b, i / n) for i in range(n + 1)]

# ---- the head: small on the huge frame, shaved, Brann's red kerchief, a scowl, a great ginger beard in two plaits -----
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb; sd = np.cross(up, fw)
u = 0.17; hc = hb + up * 0.12 + fw * 0.03
f = fb('skin', [hc], 0.24); ey = fb('eye', [hc], 0.24, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth')
f.add(S(hc, 0.9 * u)); f.add(E(hc + fw * 0.2 * u - up * 0.45 * u, (0.85 * u, 0.55 * u, 0.7 * u)), 0.3 * u)
for s in (-1, 1): f.add(E(hc + sd * s * 0.88 * u, (0.13 * u, 0.22 * u, 0.15 * u)), 0.05 * u)
f.add(S(hc + fw * 0.95 * u - up * 0.05 * u, 0.22 * u), 0.08 * u)                                     # a big red nose
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.36, size=1.25, brow=0.75, browk=1.5, teeth=tt, grin=1.2)
put('head', 'skin', surface(f, 220)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 110, 2, 1)); put('head', 'teeth', surface(tt, 36, 2, 1))
kf = fb('red', [hc + up * 0.5 * u, hc - fw * 1.3 * u], 0.25, 0.006)                                  # the kerchief, tight over the skull, knotted behind, two tails
kf.add(E(hc + up * 0.15 * u - fw * 0.05 * u, (0.98 * u, 0.95 * u, 0.99 * u)), 0.0)
kf.clip(Prim(lambda x, y, z, n=G(*(up * 0.85 + fw * 0.5)), c=G(*(hc + up * 0.25 * u)): -((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
k0 = hc - fw * 0.92 * u + up * 0.2 * u
kf.add(S(k0, 0.2 * u), 0.05 * u)
for s in (-1, 1): kf.add(CH([k0, k0 - fw * 0.12 + sd * s * 0.06 - up * 0.08, k0 - fw * 0.18 + sd * s * 0.1 - up * 0.22], [0.04, 0.035, 0.015], 0.02), 0.02)
put('head', 'red', surface(kf, 140))
br = fb('beard', [hc - up * 0.8 * u, hc - up * 3.5 * u + fw * 0.6 * u], 0.3, 0.007)                 # the beard: a great mass from ear to ear, two plaits down the chest
br.add(E(hc + fw * 0.45 * u - up * 0.7 * u, (1.0 * u, 0.7 * u, 0.75 * u)), 0.0)
for s in (-1, 1): br.add(E(hc + sd * s * 0.75 * u - up * 0.25 * u + fw * 0.1 * u, (0.3 * u, 0.5 * u, 0.55 * u)), 0.2 * u)
br.sub(E(hc + fw * 0.95 * u - up * 0.45 * u, (0.42 * u, 0.18 * u, 0.35 * u)), 0.04 * u)              # the snarl shows
br.add(CH([hc + fw * 0.6 * u - up * 0.3 * u + sd * 0.35 * u, hc + fw * 1.0 * u - up * 0.3 * u + sd * 0.8 * u], [0.12 * u, 0.06 * u], 0.03 * u), 0.03 * u)   # a moustache, curled out
br.add(CH([hc + fw * 0.6 * u - up * 0.3 * u - sd * 0.35 * u, hc + fw * 1.0 * u - up * 0.3 * u - sd * 0.8 * u], [0.12 * u, 0.06 * u], 0.03 * u), 0.03 * u)
rr = fb('brass', [hc - up * 2.2 * u + fw * 0.7 * u], 0.4, 0.005)
for s in (-1, 1):
    top = hc - up * 1.15 * u + fw * 0.6 * u + sd * s * 0.35 * u
    pts = [top, top - up * 0.13 + fw * 0.05 + sd * s * 0.02, top - up * 0.26 + fw * 0.06 + sd * s * 0.03, top - up * 0.36 + fw * 0.04 + sd * s * 0.03]
    br.add(CH(pts, [0.075, 0.06, 0.05, 0.03], 0.02), 0.03)                                             # a thick plait
    for t in (0.12, 0.27): rr.add(RING(top - up * t + fw * (0.05 * t / 0.27), up, 0.06, 0.018), 0.0)   # iron... brass rings binding it
put('head', 'beard', surface(br, 260)); put('head', 'brass', surface(rr, 70, 2, 1))
nk, ch0 = Fg.J('neck'), Fg.J('chest')
n = fb('skin', [nk, hb], 0.16); n.add(C(nk, hb + up * 0.03, 0.13, 0.11)); put('neck', 'skin', surface(n, 50))

# ---- the body: a bare barrel chest and belly, the chain slung across, belt and sash --------------------
c1, c2 = Fg.at('chest', (0, 0.2, 0.05)), Fg.at('chest', (0, 0.45, -0.02))
t = fb('skin', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.3)
t.add(E(c2, (0.45, 0.24, 0.27)), 0.0); t.add(E(c1, (0.36, 0.3, 0.3)), 0.12)                        # a huge chest, a huge belly
for k in ('L', 'R'): t.add(S(Fg.J('arm' + k), 0.17), 0.1)                                             # shoulders like hams
for s in (-1, 1): t.add(E(Fg.at('chest', (s * 0.2, 0.6, -0.06)), (0.18, 0.12, 0.16)), 0.12)          # the traps the head sinks into
put('chest', 'skin', surface(t, 330))
ch = fb('iron', [Fg.J('armL'), Fg.at('chest', (-0.3, 0.05, 0.3))], 0.3, 0.007)                      # the anchor's chain slung over the left shoulder, across to the right hip
pts = [Fg.at('chest', (0.38, 0.62, -0.05)), Fg.at('chest', (0.3, 0.6, 0.27)), Fg.at('chest', (0.05, 0.36, 0.38)), Fg.at('chest', (-0.22, 0.12, 0.35)), Fg.at('chest', (-0.38, -0.02, 0.15))]
P2 = []
for a, b in zip(pts, pts[1:]): P2 += along(a, b, 3)[:-1]
P2.append(pts[-1]); links(ch, P2, r=0.07)
put('chest', 'iron', surface(ch, 330, 2, 1))
sp0 = Fg.J('spin')
tr = fb('trousers', [sp0, Fg.J('legL'), Fg.J('legR')], 0.45); tr.add(E(sp0 + (0, 0.0, 0.03), (0.34, 0.16, 0.23)), 0.0); put('spin', 'trousers', surface(tr, 100))
def girdle(name, y, hw, out):   # a band round his middle at game height y: the belly and seat's own surface, grown `out`
    g = fb(name, [sp0, c1], 0.45, 0.007); g.add(E(sp0 + (0, 0.0, 0.03), (0.35, 0.17, 0.24)), 0.0); g.add(E(c1, (0.34, 0.3, 0.27)), 0.12)
    g.clip(Prim(lambda x, yy, z: np.abs(x) - 0.42, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)
    g.a = g.a - np.float32(out); g.clip(Prim(lambda x, yy, z: np.abs(z - y) - hw, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0); return g
bl = girdle('apron', sp0[1] + 0.02, 0.06, 0.025); put('spin', 'apron', surface(bl, 110, 2, 1))   # a broad black belt, a big brass buckle
bb = fb('brass', [sp0 + (0, 0, 0.42)], 0.2, 0.005); bb.add(BX(sp0 + (0, 0.02, 0.35), (0.1, 0.08, 0.04), 0.015), 0.0); bb.sub(BX(sp0 + (0, 0.02, 0.39), (0.055, 0.04, 0.03)), 0.0)
put('spin', 'brass', surface(bb, 50, 2, 1))
sa = girdle('sash', sp0[1] + 0.15, 0.05, 0.02)
sa.add(S(sp0 + (-0.3, 0.12, 0.2), 0.08), 0.04)
sa.add(CH([sp0 + (-0.31, 0.12, 0.21), sp0 + (-0.36, -0.05, 0.22), sp0 + (-0.37, -0.25, 0.19)], [0.07, 0.06, 0.04], 0.02), 0.02)
put('spin', 'sash', surface(sa, 110))

# ---- the arms: bare and huge, iron cuffs, mitten fists ---------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    a = fb('skin', [sh, el], 0.22); a.add(C(sh, el, 0.15, 0.12), 0.03); a.add(E(lerp(sh, el, 0.35), (0.16, 0.2, 0.16)), 0.05)
    put('arm' + k, 'skin', surface(a, 120))
    b = fb('skin', [el, wr], 0.22); b.add(C(el, wr, 0.12, 0.1), 0.03); b.add(E(lerp(el, wr, 0.3), (0.14, 0.17, 0.14)), 0.04)
    b.add(E(wr + d * 0.08, (0.13, 0.13, 0.135)), 0.03)
    put('elbow' + k, 'skin', surface(b, 140))
    cf = fb('iron', [wr], 0.2, 0.006); cf.add(RING(wr - d * 0.08, d, 0.105, 0.035), 0.0); put('elbow' + k, 'iron', surface(cf, 50, 2, 1))

# ---- the legs: dark trousers, big black boots --------------------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('trousers', [hp, kn], 0.2); a.add(C(hp + (0, 0.04, 0), kn, 0.19, 0.14), 0.03); put('leg' + k, 'trousers', surface(a, 70))
    c = fb('trousers', [kn, an], 0.2); c.add(C(kn, lerp(kn, an, 0.6), 0.14, 0.12), 0.03); put('knee' + k, 'trousers', surface(c, 60))
    bt = fb('boots', [an, an + (0, 0, 0.3)], 0.18)
    bt.add(C(lerp(kn, an, 0.55), an + (0, 0.05, 0), 0.13, 0.12), 0.02); bt.add(E(an + (0, -0.02, 0.1), (0.13, 0.08, 0.2)), 0.03)
    bt.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'boots', surface(bt, 100))

# ---- the anchor (weapon bone): gripped by the shank below its ring, the stock at his fist, the flukes forward ------------
el, wr = Fg.J('elbowR'), Fg.wrist('R'); d = (wr - el) / np.linalg.norm(wr - el)
fwd = np.cross(d, (1, 0, 0)); fwd = fwd if fwd[2] > 0 else -fwd; fwd /= np.linalg.norm(fwd)
side = np.cross(fwd, d); side /= np.linalg.norm(side)
# hung down along his forearm's line: the ring and stock at his fist, the shank down to the crown near the floor, the two
# arms curving up from it in a U facing front, a spade fluke on each: the shape everyone knows as an anchor
g = wr + d * 0.08; ring = g - d * 0.16; crown = g + d * 0.84
ir = fb('iron', [ring, crown, crown + side * 0.5 - d * 0.5, crown - side * 0.5 - d * 0.5], 0.25, 0.008)
ir.add(C(ring, crown, 0.055, 0.075), 0.0)                                                             # the shank
ir.add(RING(ring - d * 0.07, fwd, 0.1, 0.032), 0.0)                                                   # the ring
for s in (-1, 1):
    pts = [crown, crown + side * s * 0.22 + d * 0.04, crown + side * s * 0.4 - d * 0.1, crown + side * s * 0.48 - d * 0.34]
    ir.add(CH(pts, [0.08, 0.07, 0.06, 0.04], 0.03), 0.03)                                             # an arm, curving up
    tip = pts[-1]; fl = lerp(pts[2], tip, 0.6)
    ir.add(BX(fl, (0.03, 0.03, 0.03)), 0.0)
    ir.add(CH([pts[2], fl + side * s * 0.05, tip - d * 0.1 + side * s * 0.03], [0.05, 0.14, 0.02], 0.02), 0.03)   # the spade fluke, broad, a point at its end
ir.add(S(crown + d * 0.03, 0.1), 0.03)
put('weapon', 'iron', surface(ir, 440, 2, 1))
st = fb('stock', [ring + d * 0.07], 0.6, 0.006)                                                       # the stock across the shank under the ring, red-painted, iron-capped (front to back: it shows edge-on in the U's plane)
st.add(C(ring + d * 0.06 - fwd * 0.45, ring + d * 0.06 + fwd * 0.45, 0.05, 0.05), 0.0)
put('weapon', 'stock', surface(st, 60, 2, 1))
cp = fb('iron', [ring + d * 0.06], 0.6, 0.006)
for s in (-1, 1): cp.add(S(ring + d * 0.06 + fwd * s * 0.46, 0.065), 0.0)
put('weapon', 'iron', surface(cp, 50, 2, 1))
lk = fb('iron', [ring, el], 0.3, 0.006)                                                               # a few links of chain from the ring, up round his forearm
links(lk, along(ring - d * 0.1, lerp(el, wr, 0.5) + side * 0.13, 4), r=0.06)
put('weapon', 'iron', surface(lk, 100, 2, 1))

names = Fg.bake(2950)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/cv_hauler-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
