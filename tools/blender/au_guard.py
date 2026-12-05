# The Gilded Guard, Aurel's special foe (js/data/aurel-kinds.js GUARD; pass 433): one of Hollis's palace guards, shut in
# heavy gold plate that creaks, who moves only while you stand still. Tall and broad, the heaviest of the island's foot
# soldiers: a full gilded helm with a narrow dark eye slit and a blue horsehair crest, a gold cuirass trimmed in darker
# gilt, a great round pauldron on each shoulder, a blue skirt under the plate, gilded greaves; a halberd
# (weapon bone) in both fists across his body, its broad gilt blade high at his left. Mostly solid gold: the gilt idea.
# Built with tools/blender/hookrock_kit.py in his stance (MODEL_DEFS.auGuard's posture). The game draws him 1.6x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- au_guard --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
from sdf_sculpt import ellipsoid, rbox
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'gold': (0.95, 0.68, 0.16), 'trim': (0.5, 0.26, 0.05), 'dark': (0.01, 0.008, 0.008), 'blue': (0.06, 0.2, 0.62),
       'plume': (0.08, 0.26, 0.75), 'wood': (0.32, 0.18, 0.08)}
SX, ARM = 0.46, 1.1
POST = {'chest': (0.12, 0, 0), 'neck': (0.05, 0, 0), 'head': (-0.12, 0, 0), 'armL': (-0.9, 0, -0.8), 'armR': (-0.22, 0, 0.44),
        'elbowL': (-0.68, 0, 0), 'elbowR': (-0.58, 0, 0), 'legL': (-0.12, 0, 0.13), 'legR': (0.06, 0, -0.13), 'kneeL': (0.16, 0, 0), 'kneeR': (0.08, 0, 0)}
Fg = Figure('auguard:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0075): return fld_around(name, pts, pad, vox)
def unit(v): v = np.array(v, float); return v / np.linalg.norm(v)
def R3(*axes): return np.stack([G(*a) for a in axes], 1)
def OE(c, axes, half): return ellipsoid(G(*c), half, R3(*axes))                 # an ellipsoid on game axes
def OB(c, axes, half, rad=0.0): return rbox(G(*c), half, R=R3(*axes), rad=rad)  # a box on game axes
EVERY = (np.array((-9, -9, -9)), np.array((9, 9, 9)))
def keep_below(c, n):   # keep the side of the plane through c that n points away from (game)
    c, n = G(*c), G(*n); return Prim(lambda x, y, z: (x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2], *EVERY)
def slab(c, n, hw):
    c, n = G(*c), G(*unit(n)); return Prim(lambda x, y, z: np.abs((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) - hw, *EVERY)
def bands(f, name, c, n, offs, hw, out=0.012):
    """Trim bands round a piece: the piece's own surface grown `out`, kept in slabs across `n` at offsets `offs` from c."""
    w = f.copy(name); w.a = w.a - np.float32(out); n = unit(n)
    sl = [slab(np.array(c) + n * o, n, hw) for o in offs]
    w.clip(Prim(lambda x, y, z: np.min(np.stack([s(x, y, z) for s in sl]), axis=0), *EVERY), 0.0)
    return w

# ---- the helm: a tall gilded bucket, a narrow dark eye slit and breath slit, a gold comb and the blue horsehair crest ----
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb; sd = np.cross(up, fw)
u = 0.18; hc = hb + up * 0.13 + fw * 0.02
hm = fb('gold', [hc + up * 0.6 * u, hc - up * 1.3 * u], 0.3, 0.006)
hm.add(OE(hc + up * 0.1 * u, (sd, up, fw), (1.0 * u, 1.2 * u, 1.08 * u)), 0.0)
hm.add(OE(hc - up * 0.75 * u - fw * 0.05 * u, (sd, up, fw), (1.12 * u, 0.5 * u, 1.12 * u)), 0.25 * u)      # the flared neck guard
hm.add(OE(hc + fw * 0.75 * u - up * 0.2 * u, (sd, up, fw), (0.55 * u, 0.85 * u, 0.4 * u)), 0.2 * u)         # the face plate's keel
hm.clip(keep_below(hc - up * 1.15 * u, -up), 0.03 * u)                                                     # a clean lower rim
slit = OB(hc + fw * 1.05 * u + up * 0.08 * u, (sd, up, fw), (0.72 * u, 0.085 * u, 0.42 * u), 0.02 * u)
brth = OB(hc + fw * 1.05 * u - up * 0.5 * u, (sd, up, fw), (0.07 * u, 0.42 * u, 0.42 * u), 0.02 * u)
hm.sub(slit, 0.02 * u); hm.sub(brth, 0.02 * u)
put('head', 'gold', surface(hm, 300))
dk = fb('dark', [hc + fw * 0.8 * u], 0.25, 0.005)                                                          # the dark behind the slits
dk.add(OB(hc + fw * 0.7 * u + up * 0.08 * u, (sd, up, fw), (0.74 * u, 0.1 * u, 0.25 * u)), 0.0)
dk.add(OB(hc + fw * 0.7 * u - up * 0.5 * u, (sd, up, fw), (0.09 * u, 0.44 * u, 0.25 * u)), 0.0)
put('head', 'dark', surface(dk, 60, 2, 1))
tr = fb('trim', [hc], 0.32, 0.005)                                                                         # the comb over the crown, the brow band, the rim
arc = [hc + up * (1.12 * math.cos(a)) * u + fw * (1.0 * math.sin(a)) * u for a in np.linspace(0.95, -1.2, 7)]
tr.add(CH(arc, [0.09 * u] * 7, 0.02), 0.0)
tr.clip(slab(hc, sd, 0.08 * u), 0.0)
tr.add(RING(hc - up * 1.08 * u - fw * 0.04 * u, up, 1.08 * u, 0.07 * u), 0.0)
put('head', 'trim', surface(tr, 120, 2, 1))
pl = fb('plume', [hc + up * 1.6 * u, hc - fw * 2.4 * u - up * 1.6 * u], 0.35, 0.006)                   # the horsehair crest, front to back and down behind
pts = [hc + up * 1.25 * u + fw * 0.55 * u, hc + up * 1.55 * u + fw * 0.05 * u, hc + up * 1.4 * u - fw * 0.65 * u,
       hc + up * 0.7 * u - fw * 1.45 * u, hc - up * 0.3 * u - fw * 1.85 * u, hc - up * 1.4 * u - fw * 2.0 * u]
pl.add(CH(pts, [0.28 * u, 0.42 * u, 0.45 * u, 0.4 * u, 0.3 * u, 0.12 * u], 0.1 * u), 0.0)
pl.clip(slab(hc, sd, 0.24 * u), 0.04 * u)
pl.sub(OE(hc + up * 0.1 * u, (sd, up, fw), (1.0 * u, 1.2 * u, 1.08 * u)), 0.0)                        # seated on the helm, not through it
put('head', 'plume', surface(pl, 170))
nk, ch0 = Fg.J('neck'), Fg.J('chest')
n = fb('dark', [nk, hb], 0.16); n.add(C(nk, hb + up * 0.03, 0.12, 0.11)); put('neck', 'dark', surface(n, 40))

# ---- the cuirass: a broad gold barrel with a keel down its front, a tall gorget, gilt trim bands --------------------------
c1, c2 = Fg.at('chest', (0, 0.2, 0.05)), Fg.at('chest', (0, 0.43, 0.0))
cu, cf = Fg.at('chest', (0, 1, 0)) - ch0, Fg.at('chest', (0, 0, 1)) - ch0
t = fb('gold', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.3)
t.add(E(c2, (0.43, 0.24, 0.29)), 0.0); t.add(E(c1, (0.35, 0.28, 0.28)), 0.12)
t.add(OE(Fg.at('chest', (0, 0.3, 0.2)), (np.cross(cu, cf), cu, cf), (0.08, 0.32, 0.12)), 0.1)                # the keel
for k in ('L', 'R'): t.add(S(Fg.J('arm' + k) - cu * 0.04, 0.15), 0.08)
gg = Fg.at('chest', (0, 0.6, 0))
t.add(C(gg - cu * 0.05, gg + cu * 0.1, 0.2, 0.16), 0.06)                                                    # the gorget
put('chest', 'gold', surface(t, 420))
em = fb('trim', [Fg.at('chest', (0, 0.22, 0.36)), gg], 0.25, 0.005)                                         # Hollis's sun on the breastplate
sc = Fg.at('chest', (0, 0.22, 0.37)); em.add(RING(sc, cf, 0.12, 0.028), 0.0); em.add(S(sc, 0.065), 0.0)
for a in np.linspace(0, 2 * math.pi, 8, endpoint=False):
    rd = np.cross(cu, cf) * math.cos(a) + cu * math.sin(a); em.add(C(sc + rd * 0.14, sc + rd * 0.23 - cf * 0.04, 0.028, 0.008), 0.0)
em.add(RING(gg + cu * 0.1, cu, 0.165, 0.03), 0.0)                                                       # the gorget's rolled rim
put('chest', 'trim', surface(em, 130, 2, 1))
sp0 = Fg.J('spin')
bl = fb('trim', [sp0], 0.42, 0.007); bl.add(RING(sp0 + (0, 0.1, 0.02), (0, 1, 0), 0.3, 0.06), 0.0)          # the belt, a gilt buckle
bl.add(OB(sp0 + (0, 0.1, 0.35), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (0.09, 0.08, 0.04), 0.015), 0.01)
put('spin', 'trim', surface(bl, 110, 2, 1))

# ---- the skirt: blue cloth to the knee, two gold tassets over its front --------------------------------------------------
sk = fb('blue', [sp0, sp0 - (0, 0.5, 0)], 0.48)
sk.add(C(sp0 + (0, 0.02, 0.02), sp0 + (0, -0.4, 0.04), 0.28, 0.4), 0.0)
sk.clip(keep_below(sp0 + (0, -0.42, 0), (0, -1, 0)), 0.02)
put('spin', 'blue', surface(sk, 150))
ta = fb('gold', [sp0, sp0 - (0, 0.4, -0.3)], 0.4, 0.007)
for s in (-1, 1):
    a, b = sp0 + (s * 0.17, 0.04, 0.3), sp0 + (s * 0.22, -0.3, 0.38)
    ax = unit(b - a); nn = unit(np.cross(ax, (1, 0, 0))); nn = nn if nn[2] > 0 else -nn
    ta.add(OB(lerp(a, b, 0.5), (np.cross(ax, nn), ax, nn), (0.15, 0.19, 0.03), 0.02), 0.0)
put('spin', 'gold', surface(ta, 90))

# ---- the arms: great round pauldrons, gold rerebraces, couters and vambraces, darker gilt gauntlets ----------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = unit(wr - el)
    au = unit(sh - el)                                                       # the upper arm's line, up to the shoulder
    out = unit(np.array((s, 0, 0)) - au * au[0] * s)
    pc = sh + au * 0.04 + np.array((s * 0.07, 0, 0))
    pd = fb('gold', [pc], 0.32)
    pd.add(S(pc, 0.23), 0.0)
    pd.clip(keep_below(pc - au * 0.07, -au), 0.03)                          # a dome, cut flat beneath
    pd.add(RING(pc - au * 0.07, au, 0.21, 0.045), 0.03)
    put('arm' + k, 'gold', surface(pd, 170))
    pt = fb('trim', [pc], 0.32, 0.006)
    pt.add(RING(pc - au * 0.1, au, 0.215, 0.04), 0.0); pt.add(S(pc + au * 0.2, 0.06), 0.0)   # the rim, a boss on top
    put('arm' + k, 'trim', surface(pt, 80, 2, 1))
    a = fb('gold', [sh, el], 0.2); a.add(C(lerp(sh, el, 0.3), el, 0.125, 0.11), 0.02)            # the rerebrace, under the pauldron
    put('arm' + k, 'gold', surface(a, 70))
    v = fb('gold', [el, wr], 0.22)
    v.add(S(el, 0.13), 0.0); v.add(C(el + d * 0.06, wr - d * 0.04, 0.12, 0.1), 0.03)
    put('elbow' + k, 'gold', surface(v, 130))
    g = fb('trim', [wr], 0.22, 0.006)
    g.add(C(wr - d * 0.06, wr + d * 0.01, 0.115, 0.125), 0.0)                                       # the flared cuff
    g.add(E(wr + d * 0.09, (0.11, 0.11, 0.115)), 0.03)                                               # the fist
    put('elbow' + k, 'trim', surface(g, 100))

# ---- the legs: gold cuisses, poleyns, greaves, darker gilt sabatons -------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('gold', [hp, kn], 0.2); a.add(C(hp + (0, 0.04, 0), kn, 0.17, 0.13), 0.03); put('leg' + k, 'gold', surface(a, 70))
    c = fb('gold', [kn, an], 0.2)
    c.add(S(kn + (0, 0, 0.04), 0.14), 0.0); c.add(C(kn, an + (0, 0.08, 0), 0.13, 0.1), 0.03)
    c.add(E(lerp(kn, an, 0.35) + (0, 0, 0.02), (0.13, 0.16, 0.14)), 0.05)                          # the greave's swell
    put('knee' + k, 'gold', surface(c, 110))
    bt = fb('trim', [an, an + (0, 0, 0.3)], 0.18)
    bt.add(C(an + (0, 0.12, 0), an + (0, 0.03, 0), 0.115, 0.12), 0.02); bt.add(E(an + (0, -0.02, 0.1), (0.13, 0.08, 0.21)), 0.03)
    bt.clip(Prim(lambda x, y, z: -z, *EVERY))
    put('knee' + k, 'trim', surface(bt, 90))

# ---- the halberd (weapon bone): the haft through both fists, a broad crescent gilt blade high at his left -----------------
fR = Fg.wrist('R') + unit(Fg.wrist('R') - Fg.J('elbowR')) * 0.09
fL = Fg.wrist('L') + unit(Fg.wrist('L') - Fg.J('elbowL')) * 0.09
hx = unit(fL - fR)                                                            # the haft's line, up from the right fist
butt, sock = fR - hx * 0.55, fL + hx * 0.66; top = sock + hx * 0.45
bs = unit(np.array((1.0, 0, 0)) - hx * hx[0]); bn = unit(np.cross(hx, bs))   # the blade's edge out to his left, its flat to the front
wd = fb('wood', [butt, sock], 0.08, 0.006)
wd.add(C(butt, sock, 0.032, 0.03), 0.0)
put('weapon', 'wood', surface(wd, 110, 2, 1))
bc = sock + hx * 0.06                                                         # the blade's root on the haft
bd = fb('gold', [bc + bs * 0.45, bc - bs * 0.3, top], 0.12, 0.006)
bl2 = OE(bc + bs * 0.0, (bs, hx, bn), (0.44, 0.27, 0.03))                                           # the broad axe blade, a half moon
bd.add(Prim(lambda x, y, z, c=G(*(bc + bs * 0.02)), n=G(*bs): np.maximum(bl2(x, y, z), -((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2])), *bl2.box), 0.0)
bd.sub(OE(bc + bs * 0.47, (bs, hx, bn), (0.12, 0.12, 0.1)), 0.04)                               # a bite out of its edge's middle: two horns
bd.add(CH([bc - bs * 0.02, bc - bs * 0.16 + hx * 0.02, bc - bs * 0.3 - hx * 0.06], [0.035, 0.025, 0.006], 0.01), 0.01)   # the back spike
bd.add(OE(sock + hx * 0.33, (bs, hx, bn), (0.06, 0.26, 0.02)), 0.0)                             # the top point
bd.add(C(sock - hx * 0.06, sock + hx * 0.12, 0.048, 0.045), 0.01)                                # the socket
bd.add(C(butt - hx * 0.03, butt + hx * 0.09, 0.042, 0.038), 0.0)                                # the gilt ferrule
put('weapon', 'gold', surface(bd, 300, 2, 1))
ts = fb('blue', [sock], 0.3, 0.006)                                                              # a blue tassel at the socket
ts.add(RING(sock - hx * 0.09, hx, 0.045, 0.02), 0.0)
ts.add(CH([sock - hx * 0.09 - bs * 0.03, sock - hx * 0.1 - bs * 0.05 - np.array((0, 0.14, 0)), sock - hx * 0.1 - bs * 0.06 - np.array((0, 0.26, 0))], [0.03, 0.045, 0.02], 0.02), 0.02)
put('weapon', 'blue', surface(ts, 60, 2, 1))

names = Fg.bake(2950)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/au_guard-stance.png')
import bpy
def posed_z(n):   # the piece's highest and lowest points in the stance (Blender z, game up)
    bone = n.split(':')[-1].split('__')[0]; M = C4 @ Fg.posed[bone] @ np.linalg.inv(Fg.rest[bone]) @ np.linalg.inv(C4)
    v = np.array([(*p.co, 1.0) for p in bpy.data.objects[n].data.vertices]) @ M.T; return v[:, 2].max(), v[:, 2].min()
zs = [posed_z(n) for n in names]; result['height'] = round(max(z[0] for z in zs), 3); result['floor'] = round(min(z[1] for z in zs), 3)
result['body_height'] = round(max(z[0] for n, z in zip(names, zs) if ':weapon__' not in n), 3)
assert result['open'] == 0, f'{result["open"]} open edges'
