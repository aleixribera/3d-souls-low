# Big Bertil, the Gaoler of Hook Rock (STORY.md 3), pass 289's rework (Aleix, 2026-12-04: "make them scary like the old
# elden ring bosses used to look"): the same gaoler, cage and key, built as a hunched prison giant. One rigid piece per bone
# of js/rig.js's skeleton at scale 1 (MODEL_DEFS.bigBertil), named giant:<bone>__<slot>; the game draws him 2.3x.
# Rest pose: arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# shoulders x +-SX, y 1.55, elbows y 1.25, wrists .95; hips x +-.15, y .9, knees y .45.
# The look: a mountain of a man in a ragged navy greatcoat, the shoulders a hump of coat and leather mantle risen above
# his head, the head sunk forward between them in a dented, rusted bucket helm with two eye slits and a child's smile
# painted wide across it in whitewash, a tiny navy gaoler's cap perched on top (the card's cap, now wrong-sized). Bare,
# pallid forearms locked in his own manacles, chains hanging; a belt with a brass padlock for a buckle, a ring of keys and
# an iron lantern at his hips; iron-shod boots, a shackle and a dragged chain on his right ankle. His right fist round a
# giant rusted key (his club: a spiked bow, a toothed bit like a jaw, a tag on a chain); on his left palm, his fingers
# curled up round it, a rusted gibbet cage of thin prisoners in stripes, one reaching out through the bars.
# The lamp (`lamp`, hidden until his second phase reveals it): his eye slits, the cap's badge and the lantern's glass lit.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- giant --export
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon, toon_rig): importlib.reload(m)
from sdf_sculpt import Grid, Field, v3, nrm, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim, frame, noise
from toon import Body, lerp, smooth_rows
from toon_rig import P, Rig, surface, cut, decimate
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.86, 0.78, 0.68), 'dark': (0.012, 0.008, 0.008), 'coat': (0.1, 0.14, 0.42), 'navy': (0.05, 0.07, 0.22),
       'helm': (0.62, 0.3, 0.13), 'paint': (0.96, 0.95, 0.86), 'brass': (1.0, 0.72, 0.18), 'leather': (0.22, 0.1, 0.045),
       'boots': (0.06, 0.045, 0.04), 'key': (0.5, 0.27, 0.13), 'iron': (0.13, 0.14, 0.16), 'stripeW': (0.95, 0.95, 0.92),
       'stripeB': (0.02, 0.02, 0.025), 'lamp': (1.0, 0.85, 0.3), 'nail': (0.3, 0.26, 0.2), 'fur': (0.45, 0.38, 0.3), 'apron': (0.55, 0.42, 0.3)}
R = Rig('giant:', COL)
SX, EL, WR, FY = 0.48, 1.25, 0.95, 0.9
h = 2.0
B = Body(dict(h=h, head=0.1, neck=-0.075, hy=0.08, legs=0.45, shz=0.795, sw=0.25, chest=0.17, waist=0.17, hips=0.16, depth=1.05, belly=1.0,
              hand=2.0, limb=1.9, fore=2.0, leg_r=1.7,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(1, 0, 0))},
              stance=0.09, feet={'r': P(-0.17, 0.07, 0.0), 'l': P(0.17, 0.07, 0.0)}), roles=('skin',), extra=(0.3, 0.3, 0, 0.3, 0.3, 0.3))
def F(name): return B.field(name)
def small(name, lo, hi, vox=0.006):
    a, b = P(*lo), P(*hi)
    return Field(Grid(np.minimum(a, b), np.maximum(a, b), vox), name)
def rough(f, amp, freq, seed, box):   # worn, dented surfaces: low noise pushed into the distance
    f.disp(lambda x, y, z: amp * noise(x, y, z, freq, seed), box)

# ---- the head: a dented bucket helm, sunk low and forward, a smile painted on it ----------------------------------------
HC = P(0, 1.63, 0.2)                       # the helm's centre (game: 1.63 up, 0.2 forward of the neck)
HR, HH = 0.19, 0.18                        # its radius and half height
hl = small('helm', (-0.35, 1.35, -0.2), (0.35, 1.95, 0.5), 0.005)
def bucket(x, y, z):                       # a barrel: round in plan, its sides bulging a little, a domed top
    lz = z - HC[2]; r = np.sqrt((x - HC[0]) ** 2 + ((y - HC[1]) / 1.05) ** 2)
    bul = HR * (1.0 + 0.06 * (1 - (lz / HH) ** 2)) - 0.012 * (lz / HH)
    side = r - bul
    top = lz - HH - 0.05 * np.maximum(0, 1 - (r / HR) ** 2)
    return np.maximum(side, np.maximum(top, -HH - lz))
hl.add(Prim(bucket, HC - 0.3, HC + 0.3))
for zz in (0.14, -0.15):                   # riveted bands, proud of the plate
    hl.add(Prim(lambda x, y, z, zz=zz: np.maximum(np.sqrt((x - HC[0]) ** 2 + ((y - HC[1]) / 1.05) ** 2) - HR * 1.06, np.abs(z - HC[2] - zz) - 0.018), HC - 0.3, HC + 0.3), 0.004)
hl.add(rbox(HC + v3((0, -HR * 0.98, 0.0)), (0.012, 0.02, HH * 0.98), rad=0.008), 0.006)   # the ridge down the faceplate
def SL(sx): return frame((0, -1, 0), (math.cos(0.18 * sx), 0, math.sin(0.18 * sx)))
for sx in (-1, 1):                         # two eye slits, narrow and a little tilted down to the middle (a frown under the smile)
    hl.sub(rbox(HC + v3((sx * 0.075, -HR, 0.06)), (0.055, 0.011, 0.06), SL(sx), rad=0.004), 0.003)
for k in range(7):                         # breathing holes under the mouth
    a = -0.5 + k / 6.0
    hl.sub(sphere(HC + v3((a * 0.16, -HR * 1.1, -0.12 - 0.01 * abs(a))), 0.011))
rough(hl, 0.004, 22.0, 3, (HC - 0.3, HC + 0.3))
hl.sub(sphere(HC + v3((0.11, -0.12, 0.1)), 0.05), 0.02)   # a dent from some prisoner's blow
R.put('head', 'helm', surface(hl, 1100, 6, 4))
riv = small('rivets', (-0.35, 1.35, -0.2), (0.35, 1.95, 0.5), 0.004)
for zz in (0.14, -0.15):
    for k in range(10):
        a = math.tau * k / 10
        riv.add(sphere(HC + v3((math.sin(a) * HR * 1.08, -math.cos(a) * HR * 1.12, zz)), 0.014))
R.put('head', 'iron', surface(riv, 500, 2, 1))
dk = small('slits', (-0.2, 1.6, 0.15), (0.2, 1.75, 0.45), 0.004)   # the dark behind the slits
for sx in (-1, 1): dk.add(rbox(HC + v3((sx * 0.075, -HR * 0.86, 0.06)), (0.055, 0.012, 0.02), SL(sx), rad=0.004))
R.put('head', 'dark', surface(dk, 120, 2, 1))
lp = small('eyesLit', (-0.2, 1.6, 0.15), (0.2, 1.75, 0.45), 0.004)
for sx in (-1, 1): lp.add(rbox(HC + v3((sx * 0.075, -HR * 0.93, 0.06)), (0.05, 0.009, 0.012), SL(sx), rad=0.004))
# the painted smile: a crescent of whitewash on the faceplate, too wide, cut into teeth
pt = small('paint', (-0.3, 1.4, 0.0), (0.3, 1.75, 0.5), 0.003)
def smile(x, y, z):
    lz = z - HC[2]; r = np.sqrt((x - HC[0]) ** 2 + ((y - HC[1]) / 1.05) ** 2)
    shell = np.abs(r - HR * 1.035) - 0.006
    front = (y - HC[1]) + HR * 0.35                        # only on the front
    cx = x - HC[0]
    lo = lz - (-0.135 + 1.9 * cx * cx)                       # above the lower lip's arc
    hi = (-0.015 + 1.2 * cx * cx) - lz                       # below the upper lip's arc
    return np.maximum(np.maximum(shell, front), np.maximum(-np.minimum(lo, hi) * 1.0, np.abs(cx) - 0.175))
pt.add(Prim(smile, HC - 0.3, HC + 0.3))
for k in range(-4, 5):                                      # the gaps between his painted teeth
    pt.sub(rbox(HC + v3((k * 0.036, -HR, -0.07 + 1.6 * (k * 0.036) ** 2)), (0.005, 0.1, 0.07)))
pt.sub(Prim(lambda x, y, z: np.abs(z - HC[2] - (-0.07 + 1.6 * (x - HC[0]) ** 2)) - 0.006, HC - 0.3, HC + 0.3), 0.0)   # the line between the jaws
R.put('head', 'paint', surface(pt, 500, 2, 1))
# the tiny peaked cap, perched askew on the helm's dome; its badge
cyc = HC + v3((0.02, 0.01, HH + 0.06))
tilt = nrm(v3((0.25, 0.12, 1)))
R.put('head', 'navy', TP.revolve('navy', [(0.0, 0.1), (0.1, 0.1), (0.125, 0.085), (0.12, 0.06), (0.095, 0.045), (0.09, 0.0), (0.0, 0.0)], c=tuple(cyc), axis=tuple(tilt), seg=24, subd=1))
R.put('head', 'iron', TP.revolve('iron', [(0.0, 0.012), (0.12, 0.012), (0.125, 0.0), (0.0, -0.002)], c=tuple(cyc + v3((0.0, -0.05, -0.003))), axis=tuple(nrm(tilt + v3((0, -0.3, 0)))), seg=20, subd=1))
bc = cyc + v3((0.0, -0.105, 0.065)) + tilt * 0.0
R.put('head', 'brass', TP.revolve('brass', [(0.0, 0.012), (0.03, 0.01), (0.036, 0.0), (0.0, -0.01)], c=tuple(bc), axis=(0, -1, 0.2), seg=12, subd=1))
lp.add(sphere(bc + v3((0, -0.012, 0)), 0.03))
# his neck: a pale roll of flesh spilling from under the helm's rim
nk = F('neck')
nk.add(ellipsoid(P(0, 1.48, 0.12), (0.22, 0.2, 0.09)), 0.0)
nk.add(ellipsoid(P(0, 1.55, 0.03), (0.16, 0.16, 0.12)), 0.06)
R.put('neck', 'skin', surface(nk, 400))

# ---- the coat: a navy greatcoat over a barrel of a body; the shoulders a hump above his head -----------------------------
coat = F('coat'); tr = B.torso_rows(0.03 * h); r0 = tr[1]
HEM = 0.56
rows = [(HEM, r0[1] * 1.22, r0[2] * 1.2, 0.02), (0.75, r0[1] * 1.12, r0[2] * 1.12, 0.0)] + [r for r in tr if r[0] > 0.95]
coat.add(ellipse_loft(smooth_rows(rows), (P(-1.2, HEM - 0.02, 1.2), P(1.2, 2.2, -1.2))))
coat.add(ellipsoid(P(0, 1.2, 0.1), (0.3, 0.36, 0.32)), 0.12)                                # the belly, hung forward (pass 358: smaller, his bulk moved up)
coat.add(ellipsoid(P(0, 1.45, 0.06), (0.46, 0.22, 0.3)), 0.12)                              # (pass 358) a broad chest under the hump: a wedge, not a pear
coat.add(ellipsoid(P(0, 1.62, -0.12), (0.5, 0.3, 0.3)), 0.16)                              # the hump of his back and shoulders
coat.add(ellipsoid(P(0, 1.84, -0.18), (0.32, 0.2, 0.18)), 0.14)                             # risen above his head's back
coat.add(ellipsoid(P(0, 1.98, -0.24), (0.26, 0.16, 0.15)), 0.12)                             # (pass 358) the hump higher still, a crag over the helm
for s in (-1, 1): coat.add(sphere(P(s * SX * 0.9, 1.6, -0.06), 0.2), 0.14)                  # the shoulders' mass, sloped into the hump
coat.sub(ellipsoid(P(0, 1.6, 0.28), (0.22, 0.2, 0.22)), 0.08)                               # the hollow his head sinks into
apron = coat.copy('apron')   # (pass 358) a shell of the unsplit coat: the gaoler's leather apron, a mid-tone panel down his front
# the coat's split down the front below the belt, and its ragged hem
coat.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - 0.03 - 0.12 * np.clip((0.95 - z) / 0.4, 0, 1), np.maximum(y + 0.2, z - 0.95)), P(-0.3, 0.4, 1), P(0.3, 1.0, 0)), 0.02)
def hemrag(x, y, z):
    a = np.arctan2(x, -y); cuts = 0.13 * np.maximum(0, np.sin(a * 9.0 + 1.3)) ** 6 + 0.07 * np.maximum(0, np.sin(a * 23.0)) ** 8   # (pass 358) torn deeper: a ragged outline
    return (HEM + cuts) - z
coat.a = np.maximum(coat.a, hemrag(*coat.g.coords(tuple(slice(0, n) for n in coat.g.n))).astype(np.float32))
coat.disp(lambda x, y, z: -0.014 * (1 - 2 * np.sqrt(np.clip(0.5 - 0.5 * np.sin(np.arctan2(x, -y) * 11.0 + 0.7 * np.sin(z * 9)), 0, 1))) * np.clip((0.98 - z) / 0.3, 0, 1),
          (P(-1, 0.4, 1), P(1, 1.0, -1)))   # heavy folds in the coat's skirt below the belt
rough(coat, 0.006, 9.0, 5, (P(-1, 0.4, 1), P(1, 2.1, -1)))
ob = surface(coat, 2200, 12, 8)
up, down = cut(ob, P(0, 1.0, 0), (0, 0, 1))
R.put('chest', 'coat', up); R.put('spin', 'coat', down)
# the apron: from the belt to below the coat's hem, a little narrower than his front, its hem torn; studded down its sides
apron.add(ellipse_loft(smooth_rows([(HEM - 0.18, r0[1] * 1.2, r0[2] * 1.2, 0.03), (HEM + 0.12, r0[1] * 1.14, r0[2] * 1.14, 0.0)]), (P(-1.2, HEM - 0.2, 1.2), P(1.2, HEM + 0.14, -1.2))), 0.05)   # hanging on past the hem
apron.a = np.maximum(apron.a - 0.035, -(apron.a - 0.012)).astype(np.float32)
def apron_cut(x, y, z):
    tear = 0.05 * np.maximum(0, np.sin(x * 31.0 + 0.4)) ** 4 + 0.03 * np.maximum(0, np.sin(x * 67.0)) ** 6
    return np.maximum(np.maximum(np.abs(x) - (0.24 + 0.05 * np.clip((0.95 - z) / 0.35, 0, 1)), y + 0.05), np.maximum(z - 0.96, (HEM - 0.15 + tear) - z))
apron.a = np.maximum(apron.a, apron_cut(*apron.g.coords(tuple(slice(0, n) for n in apron.g.n))).astype(np.float32))
rough(apron, 0.004, 12.0, 61, (P(-1, 0.4, 1), P(1, 1.0, -1)))
R.put('spin', 'apron', surface(apron, 500, 4, 3))
# the mantle over the hump: a shaggy hide of matted fur, mid-toned against the coat (pass 358; was dark leather), ragged down his back
mt = F('mantle')
mt.add(ellipsoid(P(0, 1.68, -0.1), (0.74, 0.48, 0.3)), 0.0)
mt.add(ellipsoid(P(0, 1.86, -0.19), (0.36, 0.28, 0.2)), 0.1)
mt.a = np.maximum(mt.a, -(coat.a - 0.03)).astype(np.float32)   # a shell over the coat
mt.a = np.maximum(mt.a, coat.a - 0.07).astype(np.float32)
def tatters(x, y, z):   # the mantle's lower edge, ragged; its front opened for his head and chest
    a = np.arctan2(x, -y); edge = 1.36 + 0.1 * np.sin(a * 7.0) - 0.14 * np.maximum(0, np.sin(a * 13.0 + 0.5)) ** 4 - 0.1 * np.maximum(0, np.sin(a * 23.0 + 1.1)) ** 6 - 0.16 * (np.cos(a) < -0.3)
    return np.maximum(edge - z, -(np.abs(a) - 0.9))
mt.a = np.maximum(mt.a, tatters(*mt.g.coords(tuple(slice(0, n) for n in mt.g.n))).astype(np.float32))
rough(mt, 0.006, 16.0, 9, (P(-1, 1.1, 1), P(1, 2.3, -1)))
R.put('chest', 'fur', surface(mt, 800, 4, 3))
# brass buttons, two rows, some gone
for i, yy in enumerate((1.42, 1.3, 1.17)):
    for sx in (-1, 1):
        if (i, sx) == (1, 1): continue
        R.put('chest', 'brass', TP.revolve('brass', [(0.0, 0.03), (0.035, 0.025), (0.042, 0.0), (0.0, -0.01)], c=tuple(P(sx * 0.15, yy, 0.47 + 0.05 * (1.3 - abs(yy - 1.25)) - (yy - 1.3) * 0.15)), axis=(0, -1, 0.1), seg=10, subd=0))
# a chain across his chest from the right shoulder to the left hip, hung with a padlock
def links(bone, pts, r=0.035, thick=0.011, every=0.06):
    path = [v3(p) for p in pts]; out = []
    L = [0]; [L.append(L[-1] + np.linalg.norm(path[i + 1] - path[i])) for i in range(len(path) - 1)]
    n = int(L[-1] / every)
    for k in range(n):
        s = (k + 0.5) / n * L[-1]; i = max(0, np.searchsorted(L, s) - 1); i = min(i, len(path) - 2)
        t = (s - L[i]) / (L[i + 1] - L[i]); c = path[i] + (path[i + 1] - path[i]) * t; d = nrm(path[i + 1] - path[i])
        side = nrm(np.cross(d, (0, 0, 1)) if k % 2 else np.cross(d, np.cross(d, (0, 0, 1))))
        ring = [tuple(c + d * r * 1.3 * math.cos(q) + side * r * 0.75 * math.sin(q)) for q in np.linspace(0, math.tau, 9)[:-1]]
        R.put(bone, 'iron', TP.tube('iron', ring + ring[:1], [thick] * 9, seg=5, subd=0))
links('chest', [P(-0.5, 1.68, 0.05), P(-0.3, 1.55, 0.44), P(0.0, 1.28, 0.6), P(0.28, 1.05, 0.55)], r=0.04, thick=0.013, every=0.07)
def padlock(bone, c, s=1.0, role='brass'):
    c = v3(c)
    R.put(bone, role, TP.revolve(role, [(0.0, 0.03 * s), (0.055 * s, 0.03 * s), (0.065 * s, 0.0), (0.055 * s, -0.03 * s), (0.0, -0.03 * s)], c=tuple(c), axis=(0, -1, 0), seg=12, subd=0))
    R.put(bone, 'iron', TP.tube('iron', [tuple(c + v3((s * 0.045 * math.cos(q), 0, 0.04 * s + s * 0.05 * math.sin(q)))) for q in np.linspace(0, math.pi, 7)], [0.011 * s] * 7, seg=6, subd=0))
padlock('chest', P(0.06, 1.18, 0.62), 1.2)

# ---- belt, keys, lantern ------------------------------------------------------------------------------------------------
rows_s = smooth_rows(rows)
belt = coat.copy('belt'); belt.a = belt.a - 0.03
belt.clip(Prim(lambda x, y, z: np.abs(z - 0.98) - 0.06, P(-1, 0.9, 1), P(1, 1.1, -1)))
R.put('spin', 'leather', surface(belt, 500, 12, 6))
zb = 0.98
padlock('spin', P(0, zb, 0.6), 1.9)
# the ring of keys on his right hip
kc = P(-0.5, 0.86, 0.22)
R.put('spin', 'iron', TP.tube('iron', [tuple(kc + v3((0.09 * math.cos(q), 0.09 * math.sin(q), 0))) for q in np.linspace(0, math.tau, 13)], [0.012] * 13, seg=6, subd=0))
for j, (ang, ln) in enumerate(((-0.6, 0.26), (-0.2, 0.32), (0.25, 0.28), (0.6, 0.22))):
    top = kc + v3((0.09 * math.sin(ang), -0.09 * math.cos(ang), -0.02)); d = nrm(v3((math.sin(ang) * 0.4, -0.15, -1)))
    R.put('spin', 'iron', TP.tube('iron', [tuple(top), tuple(top + d * ln)], [0.016, 0.014], seg=6, subd=0))
    R.put('spin', 'iron', TP.revolve('iron', [(0.0, 0.01), (0.035, 0.01), (0.035, -0.01), (0.0, -0.01)], c=tuple(top + d * 0.01), axis=(0, -1, 0), seg=10, subd=0))
    R.put('spin', 'iron', TP.tube('iron', [tuple(top + d * (ln - 0.05) + v3((0.0, 0, 0))), tuple(top + d * (ln - 0.05) + v3((0.05, 0, 0)))], [0.02, 0.02], seg=4, subd=0))
# an iron lantern on his left hip (its glass the lamp)
lc = P(0.56, 0.78, 0.12)
R.put('spin', 'iron', TP.tube('iron', [tuple(P(0.5, 0.98, 0.15)), tuple(lc + v3((0, 0, 0.17)))], [0.01, 0.01], seg=5, subd=0))
for zz, rr in ((0.12, 0.07), (-0.12, 0.08)):
    R.put('spin', 'iron', TP.revolve('iron', [(0.0, 0.02), (rr, 0.02), (rr, -0.02), (0.0, -0.02)], c=tuple(lc + v3((0, 0, zz))), seg=8, subd=0))
for k in range(4):
    q = math.tau * (k + 0.5) / 4
    R.put('spin', 'iron', TP.tube('iron', [tuple(lc + v3((0.07 * math.cos(q), 0.07 * math.sin(q), 0.11))), tuple(lc + v3((0.075 * math.cos(q), 0.075 * math.sin(q), -0.11)))], [0.009, 0.009], seg=4, subd=0))
R.put('spin', 'dark', TP.revolve('dark', [(0.0, 0.1), (0.055, 0.1), (0.065, 0.0), (0.055, -0.1), (0.0, -0.1)], c=tuple(lc), seg=8, subd=0))
lamp_glass = TP.revolve('lamp', [(0.0, 0.1), (0.058, 0.1), (0.068, 0.0), (0.058, -0.1), (0.0, -0.1)], c=tuple(lc), seg=8, subd=0)
R.put('spin', 'lamp', lamp_glass)
R.put('head', 'lamp', surface(lp, 160, 2, 1))

# ---- arms: coat sleeves to the elbow, pallid bare forearms in his own manacles ------------------------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k)
    B.arm(sl, k, 0.03 * h, fore=False)
    el = B.arms[k]['el']
    sl.add(sphere(B.sh[k] + v3((side * 0.03, 0.02, -0.04)), 0.17), 0.08)
    sl.add(cone(el + v3((0, 0, 0.12)), el + v3((0, 0, -0.03)), 0.14, 0.15), 0.03)            # the rolled cuff at the elbow
    rough(sl, 0.005, 10.0, 11 + side, (P(-1, 1.0, 1), P(1, 2.0, -1)))
    ob = surface(sl, 700)
    R.put('arm' + bone, 'coat', ob)
# a heavy riveted iron pauldron on his key shoulder only, a gaol door's plate, hung by a chain across his hump
pa = small('pauldron', (-0.95, 1.2, -0.45), (-0.15, 2.05, 0.45), 0.006)
shc = B.sh['r'] + v3((-0.05, 0.0, 0.04))
def pauldron(x, y, z):
    d = np.sqrt((x - shc[0]) ** 2 + (y - shc[1]) ** 2 + (z - shc[2]) ** 2)
    return np.maximum(np.abs(d - 0.27) - 0.025, (shc[2] - 0.17) - z - 0.12 * np.maximum(0, (x - shc[0]) / 0.3))
pa.add(Prim(pauldron, shc - 0.4, shc + 0.4))
for zz in (0.0, 0.1):   # two ridges
    pa.add(Prim(lambda x, y, z, zz=zz: np.maximum(np.abs(np.sqrt((x - shc[0]) ** 2 + (y - shc[1]) ** 2 + (z - shc[2]) ** 2) - 0.29) - 0.018, np.abs(z - shc[2] - zz) - 0.016), shc - 0.4, shc + 0.4), 0.004)
for k in range(5):      # spikes along its crown, uneven
    q = -0.9 + k * 0.45; tip = shc + v3((math.sin(q) * 0.16 - 0.06, -math.cos(q) * 0.1, 0.27 + 0.03 * (k % 2)))
    pa.add(cone(shc + v3((math.sin(q) * 0.14 - 0.04, -math.cos(q) * 0.08, 0.22)), tip + v3((0, 0, 0.1 + 0.04 * (k % 2))), 0.035, 0.004), 0.01)
rough(pa, 0.004, 16.0, 51, (shc - 0.5, shc + 0.5))
R.put('armR', 'iron', surface(pa, 700, 4, 2))
links('chest', [P(-0.62, 1.75, -0.05), P(-0.2, 1.92, -0.25), P(0.3, 1.85, -0.3), P(0.62, 1.62, -0.15)], r=0.04, thick=0.013, every=0.075)
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    fa = F('fore' + k); B.arm(fa, k, 0.0, upper=False)
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    fa.add(ell_c := ellipsoid(lerp(el, fs, 0.35) + v3((side * 0.02, 0.0, 0)), (0.1, 0.1, 0.13)), 0.05)   # the forearm's bulk
    if k == 'r': B.fist(fa, 'r')
    else: c, ha, hf, hp = B.mitten(fa, 'l', spread=0.04)
    fa.clip(Prim(lambda x, y, z: z - (EL - 0.06), P(-1, 0, 1), P(1, 3, -1)))
    R.put('elbow' + bone, 'skin', surface(fa, 700))
    # the manacle on his wrist, and two links of broken chain hanging from it
    mc = lerp(el, fs, 0.7)
    R.put('elbow' + bone, 'iron', TP.revolve('iron', [(0.085, 0.045), (0.11, 0.04), (0.115, 0.0), (0.11, -0.04), (0.085, -0.045)], c=tuple(mc), seg=16, subd=1))
    links('elbow' + bone, [mc + v3((side * 0.1, 0, -0.02)), mc + v3((side * 0.13, -0.02, -0.25))], r=0.03, thick=0.01, every=0.06)
# the left hand's fingers, long and curled up round the cage's floor, dark nails
s = B.hs['l']; c, ha, hf, hp = B.grip['l']
U = v3((0, -1, 0)); X = v3((1, 0, 0)); Y = np.cross(U, X)
fg = F('fingers')
for j in range(4):
    o = -0.03 + j * 0.022
    b0 = c + hf * 0.08 * s + ha * o * s
    fg.add(chain([b0, b0 + hf * 0.05 * s - U * 0.0, b0 + hf * 0.08 * s + U * 0.04 * s], [0.016 * s, 0.014 * s, 0.011 * s], 0.006 * s), 0.008 * s)
for j in range(4):                         # (pass 358) knuckles along the paddle, and a black nail on each finger: a hand, not a mitten
    o = -0.03 + j * 0.022
    fg.add(sphere(c + hf * 0.075 * s + ha * o * s - U * 0.008 * s, 0.017 * s), 0.008 * s)
R.put('elbowL', 'skin', surface(fg, 300))
for j in range(4):
    o = -0.03 + j * 0.022; b0 = c + hf * 0.08 * s + ha * o * s; tip = b0 + hf * 0.08 * s + U * 0.04 * s
    R.put('elbowL', 'iron', TP.tube('iron', [tuple(tip - U * 0.005 * s), tuple(tip + U * 0.03 * s + hf * 0.01 * s)], [0.011 * s, 0.002 * s], seg=5, subd=0))

# ---- the gibbet cage on his left palm (elbowL; its up is game +z at rest, out of the palm) --------------------------------
base = c + hf * 0.02 * s + U * 0.03 * s
def C(x, y, up): return base + X * x + Y * y + U * up
CR, CH, TOP = 0.3, 0.44, 0.62
def cring(role, at, prof): return TP.revolve(role, prof, c=tuple(C(0, 0, at)), axis=tuple(U), seg=24, subd=1)
R.put('elbowL', 'iron', cring('iron', 0.0, [(0.0, 0.05), (CR + 0.03, 0.05), (CR + 0.045, 0.02), (CR + 0.03, 0.0), (0.0, 0.0)]))
R.put('elbowL', 'iron', cring('iron', CH, [(CR - 0.004, 0.03), (CR + 0.025, 0.026), (CR + 0.027, -0.026), (CR - 0.004, -0.03)]))
R.put('elbowL', 'iron', cring('iron', CH * 0.5, [(CR - 0.004, 0.018), (CR + 0.02, 0.016), (CR + 0.02, -0.016), (CR - 0.004, -0.018)]))
NB = 12
for i in range(NB):
    a = math.tau * (i + 0.5) / NB; ca, sa = math.cos(a), math.sin(a)
    if i == 2: continue                                         # a bar torn out: the prisoner's arm comes through
    bend = 0.04 if i == 7 else 0.0
    pts = [C(CR * ca, CR * sa, 0.04), C((CR + bend) * ca, (CR + bend) * sa, CH * 0.5), C(CR * ca, CR * sa, CH), C(CR * 0.75 * ca, CR * 0.75 * sa, CH + 0.08),
           C(CR * 0.35 * ca, CR * 0.35 * sa, TOP - 0.03), C(0.02 * ca, 0.02 * sa, TOP)]
    R.put('elbowL', 'iron', TP.tube('iron', [tuple(p) for p in pts], [0.017, 0.017, 0.017, 0.016, 0.014, 0.012], seg=5, subd=0))
for i in range(0, NB, 3):                                       # spikes round the top band
    a = math.tau * i / NB; ca, sa = math.cos(a), math.sin(a)
    R.put('elbowL', 'iron', TP.tube('iron', [tuple(C(CR * ca, CR * sa, CH)), tuple(C((CR + 0.1) * ca, (CR + 0.1) * sa, CH + 0.06))], [0.02, 0.003], seg=5, subd=0))
ring = [tuple(C(0.09 * math.sin(t), 0.0, TOP + 0.08 - 0.09 * math.cos(t))) for t in np.linspace(0.35, math.tau - 0.35, 12)]
R.put('elbowL', 'iron', TP.tube('iron', ring, [0.026] * 12, seg=6, subd=0))
padlock('elbowL', C(CR * math.cos(math.tau * 2.5 / NB) * 1.1, CR * math.sin(math.tau * 2.5 / NB) * 1.1, CH * 0.75), 0.9)
# his prisoners: thin, hunched figures in stripes; one's arm out through the gap
for j, (px, py, lean, arm_out) in enumerate(((-0.1, -0.06, 0.2, True), (0.12, 0.08, -0.15, False))):
    o = C(px, py, 0.05)
    def at(up, dx=0.0, dy=0.0): return tuple(o + U * up * 1.5 + X * (dx * 1.5 + lean * up * 1.5) + Y * dy * 1.5)
    for k2, (z0, z1) in enumerate(((0.0, 0.03), (0.03, 0.06), (0.06, 0.09), (0.09, 0.12), (0.12, 0.15))):
        role = 'stripeB' if k2 % 2 == 0 else 'stripeW'
        rr = 0.03 if k2 > 1 else 0.024
        R.put('elbowL', role, TP.revolve(role, [(0.0, z1), (rr, z1), (rr, z0), (0.0, z0)], c=at(0.0), axis=tuple(nrm(U + X * lean)), seg=8, subd=0))
    R.put('elbowL', 'skin', TP.revolve('skin', [(0.0, 0.05), (0.022, 0.042), (0.026, 0.025), (0.02, 0.006), (0.0, 0.0)], c=at(0.155, 0.01), axis=tuple(nrm(U + X * (lean + 0.4))), seg=8, subd=0))
    for sd in (-1, 1):
        if arm_out and sd > 0:
            a = math.tau * 2.5 / NB
            out = base + X * (CR + 0.12) * math.cos(a) + Y * (CR + 0.12) * math.sin(a) + U * 0.24
            R.put('elbowL', 'skin', TP.tube('skin', [at(0.13, sd * 0.03), at(0.16, sd * 0.08), tuple(out)], [0.011, 0.01, 0.009], seg=5, subd=0))
        else:
            R.put('elbowL', 'stripeW', TP.tube('stripeW', [at(0.13, sd * 0.03), at(0.18, sd * 0.07), at(0.21, sd * 0.08)], [0.012, 0.011, 0.01], seg=5, subd=0))

# ---- legs: navy breeches, rag-bound knees, iron-shod boots, a shackle and a dragged chain on the right ankle -------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    th = F('thigh' + k); B.leg(th, k, 0.06 * h, to=0.52)
    th.add(sphere(B.hipj[k] + v3((side * 0.02, 0, 0.02)), 0.24), 0.08)
    rough(th, 0.004, 12.0, 21 + side, (P(-1, 0.3, 1), P(1, 1.0, -1)))
    R.put('leg' + bone, 'navy', surface(th, 420))
    sh = F('shin' + k); B.leg(sh, k, 0.04 * h, frm=0.46, to=0.62)
    sh.add(cone(lerp(B.knee[k], B.ank[k], 0.02), lerp(B.knee[k], B.ank[k], 0.18), 0.17, 0.16), 0.02)   # the rag wraps over the knee
    rough(sh, 0.006, 18.0, 31 + side, (P(-1, 0.2, 1), P(1, 0.7, -1)))
    R.put('knee' + bone, 'leather', surface(sh, 260))
    bt = F('boot' + k); B.boot(bt, k, top=0.88, size=2.0, cuff=0.016 * h)
    bt.clip(Prim(lambda x, y, z: z - 0.42, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'boots', surface(bt, 520))
    tc = F('toecap' + k); an = B.ank[k]
    tc.add(ellipsoid(an + v3((0, -0.52, -0.02)), (0.2, 0.16, 0.12)))
    tc.a = np.maximum(tc.a, -(bt.a - 0.012)).astype(np.float32); tc.a = np.maximum(tc.a, bt.a - 0.03).astype(np.float32)
    R.put('knee' + bone, 'iron', surface(tc, 200, 2, 1))
anr = B.ank['r'] + v3((0, 0, 0.11))
R.put('kneeR', 'iron', TP.revolve('iron', [(0.13, 0.04), (0.155, 0.035), (0.16, 0.0), (0.155, -0.035), (0.13, -0.04)], c=tuple(anr), seg=16, subd=1))
links('kneeR', [anr + v3((-0.14, 0.05, -0.02)), anr + v3((-0.2, 0.25, -0.1)), anr + v3((-0.18, 0.5, -0.12))], r=0.035, thick=0.012, every=0.065)
seat = F('seat')
seat.add(ellipse_loft(smooth_rows([(0.62, r0[1] * 1.0, r0[2] * 0.95, 0.0), (0.76, r0[1] * 1.08, r0[2] * 1.02, 0.0), (0.92, r0[1] * 1.04, r0[2] * 1.0, 0.0)]),
                      (P(-1, 0.6, 1), P(1, 0.94, -1))))
R.put('spin', 'navy', surface(seat, 360))

# ---- the key (the weapon bone): the shaft along +z through the right fist, the bow behind it, the bit at the far end ------
KX, KY = -SX, FY
def W(zz, dy=0.0, dx=0.0): return P(KX + dx, KY + dy, zz)
SH0, SH1 = -0.42, 1.45
kf = small('key', (KX - 0.8, KY - 0.3, -1.3), (KX + 0.62, KY + 0.3, 1.6), 0.007)
kf.add(cone(W(SH0), W(SH1), 0.07, 0.062))
for zz in (1.1, 0.3, -0.3):                                     # banded collars
    kf.add(cone(W(zz - 0.04), W(zz + 0.04), 0.095, 0.095), 0.01)
BW = -0.72                                                      # the bow: a heavy ring with spikes round it, a cross inside
def bowring(x, y, z):
    c = W(BW); dz = z - c[2]; dx = x - c[0]; dy = y - c[1]
    q = np.sqrt(dx * dx + dz * dz) - 0.3          # (pass 358) the bow bigger and heavier: a key at a glance, mid-swing too
    return np.sqrt(q * q + dy * dy) - 0.08
kf.add(Prim(bowring, W(BW) - 0.4, W(BW) + 0.4), 0.0)
def bowring2(x, y, z):   # (pass 358) a second ring across the first: the bow reads round from any side, never edge-on as a cross
    c = W(BW); dz = z - c[2]; dx = x - c[0]; dy = y - c[1]
    q = np.sqrt(dy * dy + dz * dz) - 0.3
    return np.sqrt(q * q + dx * dx) - 0.07
kf.add(Prim(bowring2, W(BW) - 0.4, W(BW) + 0.4), 0.02)
kf.add(rbox(W(BW), (0.035, 0.04, 0.3)), 0.02); kf.add(rbox(W(BW), (0.3, 0.04, 0.035)), 0.02)
for k in range(8):
    q = math.tau * k / 8 + math.pi / 8
    a0 = W(BW + 0.36 * math.cos(q), dx=0.36 * math.sin(q))
    a1 = W(BW + 0.52 * math.cos(q), dx=0.52 * math.sin(q))
    kf.add(cone(a0, a1, 0.06, 0.008), 0.02)
# the bit: a heavy plate off the shaft, cut into uneven teeth like a jaw
kf.add(rbox(W(1.2, dx=-0.13), (0.13, 0.065, 0.28), rad=0.02), 0.01)   # (pass 358) the bit: a spine off the shaft and three long teeth with clear gaps, a jaw
for zz, ln in ((0.98, 0.3), (1.2, 0.18), (1.42, 0.34)):
    kf.add(rbox(W(zz, dx=-0.26 - ln * 0.5), (ln * 0.5, 0.065, 0.06), rad=0.012), 0.01)
kf.add(cone(W(SH1 - 0.03), W(SH1 + 0.06), 0.09, 0.07), 0.01)
rough(kf, 0.005, 14.0, 41, (W(-1.2) - 0.7, W(1.6) + 0.7))
R.put('weapon', 'key', surface(kf, 2000, 6, 4))
# a tag on a short chain from the bow
links('weapon', [W(BW - 0.3, dx=0.0), W(BW - 0.42, dx=0.08), W(BW - 0.5, dx=0.12)], r=0.03, thick=0.01, every=0.06)
R.put('weapon', 'brass', TP.revolve('brass', [(0.0, 0.012), (0.06, 0.012), (0.065, 0.0), (0.06, -0.012), (0.0, -0.012)], c=tuple(W(BW - 0.6, dx=0.14)), axis=(0, -1, 0), seg=10, subd=0))

CAP = {'weapon': {'key': 1600, 'iron': 200}, 'elbowL': {'iron': 1200, 'stripeW': 220, 'stripeB': 160, 'skin': 600},
       'head': {'navy': 300, 'iron': 500, 'brass': 60, 'lamp': 160}, 'chest': {'brass': 200, 'iron': 650}, 'spin': {'iron': 500, 'brass': 150},
       'kneeR': {'iron': 350}, 'elbowR': {'iron': 250}, 'elbowL': {'iron': 1200, 'brass': 120, 'stripeW': 220, 'stripeB': 160, 'skin': 600}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        tot = sum(toon_rig.tris(o) for o in obs)
        if tot > cap:
            for o in obs: decimate(o, max(12, int(cap * toon_rig.tris(o) / tot)))
tot = sum(toon_rig.tris(o) for obs in R.parts.values() for o in obs)
if tot > 13800:   # the boss budget (tests/bertil-mesh.cjs): the big pieces give up their share, the small ones keep their shape
    big = [o for obs in R.parts.values() for o in obs if toon_rig.tris(o) > 300]
    nb = sum(toon_rig.tris(o) for o in big); k = max(0.3, (nb - (tot - 13800)) / nb)
    for o in big: decimate(o, int(toon_rig.tris(o) * k))
names = R.bake()
result = toon_rig.report(names)
result['slots'] = {n.split(':')[1]: toon_rig.tris(bpy.data.objects[n]) for n in names}
result['head_top'] = round(float(cyc[2] + 0.1), 3)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
