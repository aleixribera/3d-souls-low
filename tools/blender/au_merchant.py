# The Coin Merchant, Aurel's thrower (js/data/aurel-kinds.js MERCHANT; pass 433): a fat rich merchant of Hollis's port
# who keeps his stall and throws fistfuls of gold coin at where you stand. Comic but menacing, and round where the Guard is
# square: a great belly in a purple silk robe striped in gold all round, a rolled red turban with a gold brooch and a
# green jewel, a big black curled moustache and a pointed beard, fat ringed fingers, baggy cream trousers and red slippers
# with curled toes. His left fist is full of coin, held up to throw; his right swings a fat coin purse (weapon bone),
# gold spilling at its neck. Built with tools/blender/hookrock_kit.py in his stance (MODEL_DEFS.auMerchant's posture).
# The game draws him 1.45x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- au_merchant --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
from sdf_sculpt import ellipsoid, rbox
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.72, 0.45, 0.28), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'teeth': (0.95, 0.92, 0.8), 'hair': (0.03, 0.02, 0.02),
       'robe': (0.36, 0.08, 0.42), 'stripe': (0.95, 0.68, 0.16), 'red': (0.69, 0.05, 0.023), 'gold': (0.95, 0.7, 0.18), 'gem': (0.05, 0.55, 0.3),
       'cream': (0.9, 0.84, 0.7), 'sack': (0.45, 0.2, 0.1)}
SX, ARM = 0.42, 1.0
POST = {'chest': (-0.1, 0, 0), 'neck': (0.05, 0, 0), 'head': (0.08, 0, 0), 'armL': (-1.33, 0, -0.04), 'armR': (0.05, 0, -0.32),
        'elbowL': (-0.94, 0, 0), 'elbowR': (-0.3, 0, 0), 'legL': (-0.05, 0, 0.2), 'legR': (0.05, 0, -0.2), 'kneeL': (0.1, 0, 0), 'kneeR': (0.05, 0, 0)}
Fg = Figure('aumerch:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0075): return fld_around(name, pts, pad, vox)
def unit(v): v = np.array(v, float); return v / np.linalg.norm(v)
def R3(*axes): return np.stack([G(*a) for a in axes], 1)
def OE(c, axes, half): return ellipsoid(G(*c), half, R3(*axes))
EVERY = (np.array((-9, -9, -9)), np.array((9, 9, 9)))
def keep_below(c, n):   # keep the side of the plane through c that n points away from (game)
    c, n = G(*c), G(*n); return Prim(lambda x, y, z: (x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2], *EVERY)
def vstripes(f, N, hw, cz=0.05, out=0.026):
    """The robe's gold stripes, running up and down all round him: the piece's own surface grown `out`, kept in N
    vertical bands evenly round the spine's line (game x 0, z cz), each about 2*hw wide."""
    w = f.copy('stripe'); w.a = w.a - np.float32(out); per = 2 * math.pi / N
    def band(x, y, z):   # Blender coords: game x = x, game z = -y
        gx, gz = x, -y - cz; r = np.sqrt(gx * gx + gz * gz); a = np.arctan2(gx, gz) / per + 0.5
        return np.abs((a % 1.0) - 0.5) * per * r - hw
    w.clip(Prim(band, *EVERY), 0.0)
    return w
def coin(f, c, n, r=0.055, t=0.012): f.add(CYL(c - n * t, c + n * t, r), 0.0)

# ---- the head: fat cheeks, a big nose, a gloating scowl, a curled black moustache and a pointed beard; the red turban ----
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb; sd = np.cross(up, fw)
u = 0.17; hc = hb + up * 0.12 + fw * 0.03
f = fb('skin', [hc], 0.26); ey = fb('eye', [hc], 0.24, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth')
f.add(S(hc, 0.9 * u)); f.add(E(hc + fw * 0.15 * u - up * 0.45 * u, (1.0 * u, 0.62 * u, 0.82 * u)), 0.3 * u)   # jowls
for s in (-1, 1): f.add(S(hc + sd * s * 0.5 * u + fw * 0.45 * u - up * 0.3 * u, 0.42 * u), 0.15 * u)          # fat cheeks
for s in (-1, 1): f.add(E(hc + sd * s * 0.9 * u, (0.13 * u, 0.22 * u, 0.15 * u)), 0.05 * u)
f.add(E(hc + fw * 1.0 * u - up * 0.1 * u, (0.2 * u, 0.26 * u, 0.24 * u)), 0.08 * u)                            # a big hooked nose
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.38, size=1.4, brow=0.6, browk=1.6, teeth=tt, grin=1.3)
put('head', 'skin', surface(f, 240)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 110, 2, 1)); put('head', 'teeth', surface(tt, 36, 2, 1))
hr = fb('hair', [hc - up * 1.2 * u, hc - up * 2.8 * u + fw * 0.9 * u], 0.36, 0.006)
for s in (-1, 1):                                                                                                # the moustache: two fat curls out and up
    m0 = hc + fw * 1.0 * u - up * 0.32 * u
    pts = [m0 + sd * s * 0.1 * u, m0 + sd * s * 0.5 * u - up * 0.1 * u, m0 + sd * s * 0.95 * u - fw * 0.1 * u + up * 0.0 * u,
           m0 + sd * s * 1.2 * u - fw * 0.15 * u + up * 0.3 * u, m0 + sd * s * 1.05 * u - fw * 0.15 * u + up * 0.5 * u]
    hr.add(CH(pts, [0.2 * u, 0.24 * u, 0.19 * u, 0.13 * u, 0.1 * u], 0.03 * u), 0.03 * u)
bd = [hc + fw * 0.8 * u - up * 0.9 * u, hc + fw * 1.05 * u - up * 1.4 * u, hc + fw * 1.25 * u - up * 2.0 * u]   # the pointed beard under the chin
hr.add(CH(bd, [0.42 * u, 0.3 * u, 0.07 * u], 0.05 * u), 0.05 * u)
for s in (-1, 1): hr.add(E(hc + sd * s * 0.82 * u - up * 0.25 * u + fw * 0.1 * u, (0.12 * u, 0.32 * u, 0.25 * u)), 0.05 * u)   # sideburns
put('head', 'hair', surface(hr, 150))
tb = fb('red', [hc + up * 1.0 * u], 0.36, 0.006)                                                               # the turban: a tall rolled crown
tb.add(E(hc + up * 0.55 * u - fw * 0.05 * u, (1.08 * u, 0.75 * u, 1.08 * u)), 0.0)
tb.add(E(hc + up * 1.05 * u - fw * 0.1 * u, (0.95 * u, 0.7 * u, 0.95 * u)), 0.2 * u)
tb.add(S(hc + up * 1.65 * u - fw * 0.15 * u, 0.35 * u), 0.25 * u)
tb.clip(keep_below(hc + up * 0.18 * u, -up), 0.03 * u)
for k, y in enumerate((0.35, 0.72, 1.08)):                                                                     # its rolls
    tb.add(RING(hc + up * y * u - fw * 0.07 * u, up, (1.05 - 0.1 * k) * u, 0.17 * u), 0.08 * u)
put('head', 'red', surface(tb, 160))
br = fb('gold', [hc + fw * 1.0 * u + up * 0.8 * u], 0.3, 0.005)                                                # the gold brooch, a white plume
bc = hc + fw * 1.07 * u + up * 0.72 * u
br.add(OE(bc, (sd, up, fw), (0.3 * u, 0.36 * u, 0.12 * u)), 0.0)
put('head', 'gold', surface(br, 60, 2, 1))
gm = fb('gem', [bc], 0.2, 0.004); gm.add(OE(bc + fw * 0.1 * u, (sd, up, fw), (0.17 * u, 0.22 * u, 0.1 * u)), 0.0); put('head', 'gem', surface(gm, 40, 2, 1))
pm = fb('cream', [bc + up * 1.2 * u], 0.3, 0.005)
pm.add(CH([bc + up * 0.2 * u, bc + up * 0.9 * u - fw * 0.1 * u, bc + up * 1.5 * u - fw * 0.45 * u], [0.08 * u, 0.15 * u, 0.04 * u], 0.03 * u), 0.0)
put('head', 'cream', surface(pm, 50, 2, 1))
nk, ch0 = Fg.J('neck'), Fg.J('chest')
n = fb('skin', [nk, hb], 0.18); n.add(C(nk, hb + up * 0.03, 0.15, 0.13)); put('neck', 'skin', surface(n, 50))

# ---- the body: a great round belly in the striped robe, a gold collar -------------------------------
cu, cf = Fg.at('chest', (0, 1, 0)) - ch0, Fg.at('chest', (0, 0, 1)) - ch0
bel, br2 = Fg.at('chest', (0, 0.14, 0.16)), Fg.at('chest', (0, 0.46, 0.0))
t = fb('robe', [ch0, Fg.J('armL'), Fg.J('armR'), nk, bel + cf * 0.5], 0.3)
t.add(E(br2, (0.34, 0.22, 0.25)), 0.0); t.add(E(bel - cu * 0.04, (0.52, 0.5, 0.5)), 0.15)                                                 # chest, and the great belly
for k in ('L', 'R'): t.add(S(Fg.J('arm' + k), 0.13), 0.1)
put('chest', 'robe', surface(t, 320))
put('chest', 'stripe', surface(vstripes(t, 14, 0.04), 560, 3, 2))
cl = fb('gold', [Fg.at('chest', (0, 0.6, 0))], 0.3, 0.006); cl.add(RING(Fg.at('chest', (0, 0.6, 0.02)), cu, 0.15, 0.04), 0.0)
put('chest', 'gold', surface(cl, 60, 2, 1))
sp0 = Fg.J('spin')
rb = fb('robe', [sp0, sp0 - (0, 0.72, 0)], 0.55)                                                                 # the robe's skirt, to the shin
rb.add(C(sp0 + (0, 0.06, 0.06), sp0 + (0, -0.6, 0.05), 0.33, 0.37), 0.0)
rb.clip(keep_below(sp0 + (0, -0.6, 0), (0, -1, 0)), 0.03)
put('spin', 'robe', surface(rb, 140))
put('spin', 'stripe', surface(vstripes(rb, 14, 0.04), 300, 3, 2))

# ---- the arms: wide silk sleeves with gold cuffs, fat ringed hands; the left fist heaped with coin ------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = unit(wr - el)
    a = fb('robe', [sh, el], 0.2); a.add(C(sh, el, 0.14, 0.13), 0.03)
    put('arm' + k, 'robe', surface(a, 80))
    b = fb('robe', [el, wr], 0.24); b.add(C(el, wr - d * 0.04, 0.13, 0.17), 0.03)                                # the sleeve widening to a bell
    b.sub(C(wr - d * 0.06, wr + d * 0.1, 0.12, 0.12), 0.01)
    put('elbow' + k, 'robe', surface(b, 100))
    cf2 = fb('gold', [wr], 0.25, 0.006); cf2.add(RING(wr - d * 0.05, d, 0.16, 0.03), 0.0)
    put('elbow' + k, 'gold', surface(cf2, 60, 2, 1))
    h = fb('skin', [wr], 0.22); h.add(C(wr - d * 0.08, wr + d * 0.02, 0.06, 0.07), 0.02); h.add(E(wr + d * 0.1, (0.115, 0.11, 0.12)), 0.03)   # a fat fist
    put('elbow' + k, 'skin', surface(h, 90))
    rg = fb('gold', [wr + d * 0.1], 0.2, 0.004)
    side = unit(np.cross(d, (0, 0, 1)) if abs(d[2]) < 0.9 else np.cross(d, (1, 0, 0)))
    for j, o in enumerate((-0.05, 0.0, 0.05)):                                                                  # rings on three fat fingers
        rg.add(RING(wr + d * (0.14 + 0.01 * j) + side * o * 1.2 + np.cross(d, side) * 0.06, side, 0.035, 0.014), 0.0)
    put('elbow' + k, 'gold', surface(rg, 70, 2, 1))
el, wr = Fg.J('elbowL'), Fg.wrist('L'); d = unit(wr - el)
cn = fb('gold', [wr + d * 0.2], 0.2, 0.004)                                                                     # coin heaped in the left fist, spilling over
top = wr + d * 0.18
for j, (o, n) in enumerate([((0, 0, 0), (0, 1, 0)), ((0.06, 0.02, 0.02), (0.3, 1, 0.2)), ((-0.06, 0.01, 0.03), (-0.3, 1, 0.1)),
                            ((0.01, 0.05, 0.05), (0.1, 1, 0.5)), ((0.02, 0.04, -0.05), (0.4, 1, -0.3)), ((-0.04, 0.07, 0.0), (-0.2, 1, 0.3)),
                            ((0.09, -0.04, 0.05), (1, 0.4, 0.3)), ((-0.08, -0.05, 0.04), (-1, 0.5, 0.2))]):
    coin(cn, top + np.array(o) * 1.3, unit(n), 0.07, 0.014)
put('elbowL', 'gold', surface(cn, 160, 2, 1))

# ---- the legs: baggy cream trousers under the robe, red slippers with curled toes -----------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('cream', [hp, kn], 0.2); a.add(C(hp + (0, 0.04, 0), kn, 0.17, 0.15), 0.03); put('leg' + k, 'cream', surface(a, 60))
    c = fb('cream', [kn, an], 0.22); c.add(C(kn, lerp(kn, an, 0.7), 0.15, 0.16), 0.03); c.add(S(lerp(kn, an, 0.62), 0.15), 0.05)   # gathered at the ankle
    put('knee' + k, 'cream', surface(c, 80))
    sl = fb('red', [an, an + (0, 0.25, 0.4)], 0.16, 0.006)
    sl.add(C(lerp(kn, an, 0.82), an + (0, 0.03, 0), 0.085, 0.09), 0.02); sl.add(E(an + (0, -0.02, 0.1), (0.1, 0.065, 0.19)), 0.03)
    sl.add(CH([an + (0, 0.0, 0.24), an + (0, 0.04, 0.33), an + (0, 0.13, 0.36), an + (0, 0.16, 0.3)], [0.05, 0.035, 0.025, 0.02], 0.02), 0.02)   # the toe curling up and back
    sl.clip(Prim(lambda x, y, z: -z, *EVERY))
    put('knee' + k, 'red', surface(sl, 100))
    gt = fb('gold', [an + (0, 0.16, 0.3)], 0.1, 0.004); gt.add(S(an + (0, 0.17, 0.29), 0.032), 0.0); put('knee' + k, 'gold', surface(gt, 24, 2, 1))   # a gold bobble on the toe

# ---- the coin purse (weapon bone): a fat sack hung from his right fist by its neck, gold spilling at the mouth -------------
el, wr = Fg.J('elbowR'), Fg.wrist('R'); d = unit(wr - el)
g = wr + d * 0.1                                                                                                # the fist's middle
sk = fb('sack', [g, g + (0, -0.6, 0.1)], 0.35)
nk2 = g - np.array((0, 0.09, 0)); body = g + np.array((0, -0.36, 0.05))
sk.add(C(g + np.array((0, 0.06, 0)), nk2, 0.05, 0.06), 0.0)                                                       # the gathered neck in his fist
sk.add(S(body, 0.24), 0.08); sk.add(E(body - np.array((0, 0.08, 0)), (0.26, 0.18, 0.25)), 0.08)                  # the bulging sack
sk.add(C(nk2, body, 0.07, 0.15), 0.06)
for o in ((0.12, -0.02, 0.17), (-0.13, 0.05, 0.15), (0.17, -0.12, -0.08)): sk.add(S(body + np.array(o), 0.08), 0.05)   # coin lumps through the cloth
put('weapon', 'sack', surface(sk, 200))
cd = fb('gold', [g], 0.3, 0.005)                                                                                # its gold drawstring, a ring of coin at the mouth
cd.add(RING(nk2 - np.array((0, 0.02, 0)), (0, 1, 0), 0.07, 0.018), 0.0)
cd.add(CH([nk2 + (0.05, -0.02, 0.03), nk2 + (0.1, -0.12, 0.06), nk2 + (0.11, -0.2, 0.05)], [0.016, 0.014, 0.012], 0.01), 0.0)
cd.add(S(nk2 + (0.11, -0.22, 0.05), 0.03), 0.01)
for o, n in (((0.05, 0.12, 0.06), (0.3, 1, 0.6)), ((-0.06, 0.13, 0.03), (-0.5, 1, 0.2)), ((0.0, 0.16, -0.04), (0.1, 1, -0.6))):
    coin(cd, g + np.array(o), unit(n), 0.05, 0.011)                                                              # coins over his knuckles
put('weapon', 'gold', surface(cd, 130, 2, 1))

names = Fg.bake(2950)
result = report(names)
import os, bpy
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/au_merchant-stance.png')
def posed_z(n):   # the piece's highest and lowest points in the stance (Blender z, game up)
    bone = n.split(':')[-1].split('__')[0]; M = C4 @ Fg.posed[bone] @ np.linalg.inv(Fg.rest[bone]) @ np.linalg.inv(C4)
    v = np.array([(*p.co, 1.0) for p in bpy.data.objects[n].data.vertices]) @ M.T; return v[:, 2].max(), v[:, 2].min()
zs = [posed_z(n) for n in names]; result['height'] = round(max(z[0] for z in zs), 3); result['floor'] = round(min(z[1] for z in zs), 3)
result['body_height'] = round(max(z[0] for n, z in zip(names, zs) if ':weapon__' not in n), 3)
assert result['open'] == 0, f'{result["open"]} open edges'
