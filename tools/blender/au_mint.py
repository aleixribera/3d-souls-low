# The Mint-Master, Aurel's miniboss (js/data/aurel-kinds.js MINT; pass 433): the Governor's giant coiner, who strikes
# the island's gold. Huge shoulders and arms, the forearms and fists blackened to the elbow from the furnace, a bare
# scarred chest under a heavy bronze collar, a bald head with smith's goggles pushed up on the brow, a great black beard
# bound in gold rings, a thick leather apron split for the stride with the mint's gold coins stuck all over it, dark
# trousers, heavy boots. He leans on the mint's stamping die (weapon bone): a bronze block with a gold coin-face on a thick
# iron-bound pole, both fists high on the pole, the die on the floor before him. Brutal and heavy, the biggest of the
# island's foes. Built with tools/blender/hookrock_kit.py in his stance (MODEL_DEFS.auMintMaster's posture); the game
# draws him 1.75x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- au_mint --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.6, 0.34, 0.2), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.008), 'teeth': (0.95, 0.92, 0.8), 'beard': (0.05, 0.035, 0.03),
       'scar': (0.86, 0.55, 0.45), 'soot': (0.06, 0.05, 0.05), 'leather': (0.33, 0.17, 0.07), 'gold': (0.95, 0.66, 0.14), 'bronze': (0.42, 0.22, 0.07),
       'iron': (0.06, 0.065, 0.075), 'wood': (0.3, 0.17, 0.08), 'trousers': (0.16, 0.12, 0.1), 'boots': (0.02, 0.012, 0.008), 'glass': (0.1, 0.45, 0.42)}
SX, ARM = 0.52, 1.15
POST = {'chest': (0.3, 0, 0), 'neck': (0.1, 0, 0), 'head': (-0.35, 0, 0), 'armL': (-0.65, 0, -0.8), 'armR': (-0.35, 0.3, 0.6),
        'elbowL': (-0.35, 0, 0), 'elbowR': (-1.65, 0, 0), 'legL': (-0.15, 0, 0.16), 'legR': (0.1, 0, -0.16), 'kneeL': (0.25, 0, 0), 'kneeR': (0.2, 0, 0)}
Fg = Figure('aumint:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.008): return fld_around(name, pts, pad, vox)
BIGBOX = (np.array((-9, -9, -9)), np.array((9, 9, 9)))
def half(c, n):   # keep the side of game point c that game direction n points away from (for clip)
    Cb, nb = G(*c), G(*n); nb = nb / np.linalg.norm(nb)
    return Prim(lambda x, y, z: (x - Cb[0]) * nb[0] + (y - Cb[1]) * nb[1] + (z - Cb[2]) * nb[2], *BIGBOX)
def coin(f, c, nrm, r=0.045):   # a gold coin stuck flat on a surface
    f.add(CYL(c - nrm * 0.01, c + nrm * 0.02, r), 0.0); f.add(RING(c + nrm * 0.02, nrm, r * 0.85, 0.01), 0.0)   # a raised rim: a coin, not a blob

# ---- the head: small on the huge frame, bald, a heavy brow, goggles on the brow, a great black beard in gold rings ------
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb; sd = np.cross(up, fw)
u = 0.19; hc = hb + up * 0.13 + fw * 0.03
f = fb('skin', [hc], 0.24, 0.006); ey = fb('eye', [hc], 0.24, 0.004); dk = ey.copy('dark'); tt = ey.copy('teeth')
f.add(S(hc, 0.92 * u)); f.add(E(hc + fw * 0.2 * u - up * 0.45 * u, (0.85 * u, 0.55 * u, 0.7 * u)), 0.3 * u)
f.add(E(hc + fw * 0.7 * u + up * 0.28 * u, (0.75 * u, 0.16 * u, 0.25 * u)), 0.12 * u)                  # a heavy brow ridge
for s in (-1, 1): f.add(E(hc + sd * s * 0.9 * u, (0.13 * u, 0.22 * u, 0.15 * u)), 0.05 * u)
f.add(E(hc + fw * 0.95 * u - up * 0.08 * u, (0.22 * u, 0.25 * u, 0.2 * u)), 0.08 * u)                   # a broad broken nose
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.36, size=1.2, brow=0.85, browk=1.8, teeth=tt, grin=1.1)
put('head', 'skin', surface(f, 300)); put('head', 'eye', surface(ey, 70, 2, 1)); put('head', 'dark', surface(dk, 130, 2, 1)); put('head', 'teeth', surface(tt, 40, 2, 1))
br = fb('beard', [hc - up * 0.8 * u, hc - up * 3.4 * u + fw * 0.7 * u], 0.32, 0.007)               # the beard: a great black mass, ear to ear, to the breastbone
br.add(E(hc + fw * 0.45 * u - up * 0.75 * u, (1.0 * u, 0.75 * u, 0.78 * u)), 0.0)
for s in (-1, 1): br.add(E(hc + sd * s * 0.75 * u - up * 0.25 * u + fw * 0.1 * u, (0.3 * u, 0.5 * u, 0.55 * u)), 0.2 * u)
br.add(CH([hc + fw * 0.6 * u - up * 1.1 * u, hc + fw * 0.85 * u - up * 2.2 * u, hc + fw * 0.85 * u - up * 3.1 * u], [0.75 * u, 0.5 * u, 0.22 * u], 0.1 * u), 0.15 * u)   # a spade beard down the chest
br.sub(E(hc + fw * 0.95 * u - up * 0.45 * u, (0.4 * u, 0.17 * u, 0.35 * u)), 0.04 * u)                  # the snarl shows
for s in (-1, 1):
    br.add(CH([hc + fw * 0.75 * u - up * 0.28 * u + sd * s * 0.2 * u, hc + fw * 0.85 * u - up * 0.4 * u + sd * s * 0.65 * u, hc + fw * 0.7 * u - up * 0.8 * u + sd * s * 0.85 * u],
              [0.13 * u, 0.1 * u, 0.05 * u], 0.03 * u), 0.03 * u)                                           # a heavy drooping moustache
put('head', 'beard', surface(br, 300))
gr = fb('gold', [hc - up * 2.6 * u + fw * 0.85 * u], 0.3, 0.005)                                       # gold rings binding the beard
bd = (hc + fw * 0.85 * u - up * 3.1 * u) - (hc + fw * 0.6 * u - up * 1.1 * u); bd /= np.linalg.norm(bd)
for t0, r0 in ((2.25, 0.5), (2.75, 0.36)): gr.add(RING(hc + fw * 0.82 * u - up * t0 * u, bd, r0 * u, 0.1 * u), 0.0)
put('head', 'gold', surface(gr, 90, 2, 1))
gg = fb('dark', [hc + up * 0.6 * u], 0.3, 0.005)                                                       # the goggles' strap round the bald head
gg.add(RING(hc + up * 0.5 * u - fw * 0.02 * u, up * 0.9 + fw * 0.35, 0.95 * u, 0.07 * u), 0.0)
put('head', 'dark', surface(gg, 80, 2, 1))
gb = fb('bronze', [hc + up * 0.6 * u + fw * u], 0.2, 0.004); gl = fb('glass', [hc + up * 0.6 * u + fw * u], 0.2, 0.004)
for s in (-1, 1):   # two brass eye-cups pushed up on the brow, green glass in them
    c0 = hc + up * 0.62 * u + fw * 0.82 * u + sd * s * 0.35 * u; n0 = fw * 0.85 + up * 0.5; n0 /= np.linalg.norm(n0)
    gb.add(C(c0 - n0 * 0.02, c0 + n0 * 0.05, 0.065, 0.06), 0.0); gb.sub(C(c0 + n0 * 0.03, c0 + n0 * 0.08, 0.042, 0.042), 0.0)
    gl.add(CYL(c0 + n0 * 0.01, c0 + n0 * 0.045, 0.045), 0.0)
gb.add(CH([hc + up * 0.62 * u + fw * 0.85 * u + sd * 0.2 * u, hc + up * 0.66 * u + fw * 0.95 * u, hc + up * 0.62 * u + fw * 0.85 * u - sd * 0.2 * u], [0.015, 0.015, 0.015], 0.0), 0.0)
put('head', 'bronze', surface(gb, 120, 2, 1)); put('head', 'glass', surface(gl, 40, 2, 1))
nk, ch0 = Fg.J('neck'), Fg.J('chest')
n = fb('skin', [nk, hb], 0.18); n.add(C(nk, hb + up * 0.03, 0.15, 0.12)); put('neck', 'skin', surface(n, 60))
cl = fb('bronze', [nk], 0.36, 0.006)                                                                     # the heavy bronze collar on the shoulders, gold-studded
nu = Fg.at('neck', (0, 1, 0)) - nk
cl.add(RING(nk + nu * 0.0, nu, 0.19, 0.06), 0.0); cl.add(RING(nk - nu * 0.05, nu, 0.25, 0.04), 0.03)
put('neck', 'bronze', surface(cl, 160, 2, 1))
cs = fb('gold', [nk], 0.36, 0.005)
nf = Fg.at('neck', (0, 0, 1)) - nk; ns = np.cross(nu, nf)
for a in np.linspace(-1.6, 1.6, 7): cs.add(S(nk + (nf * math.cos(a) + ns * math.sin(a)) * 0.245 + nu * 0.02, 0.03), 0.0)
put('neck', 'gold', surface(cs, 80, 2, 1))

# ---- the body: a bare scarred barrel of a chest, shoulders like boulders, a belly; the apron's strap ------------------
c1, c2 = Fg.at('chest', (0, 0.2, 0.05)), Fg.at('chest', (0, 0.45, -0.02))
t = fb('skin', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.32)
t.add(E(c2, (0.45, 0.25, 0.28)), 0.0); t.add(E(c1, (0.38, 0.3, 0.31)), 0.12)                           # a huge chest, a huge belly
for k in ('L', 'R'): t.add(S(Fg.J('arm' + k), 0.165), 0.1)                                              # shoulders like boulders
for s in (-1, 1):
    t.add(E(Fg.at('chest', (s * 0.24, 0.62, -0.06)), (0.2, 0.13, 0.17)), 0.12)                          # the traps the head sinks into
    t.add(E(Fg.at('chest', (s * 0.2, 0.42, 0.18)), (0.2, 0.14, 0.12)), 0.08)                            # the slabs of the chest
put('chest', 'skin', surface(t, 420))
scars = t.copy('scar'); scars.a = scars.a - np.float32(0.012)                              # the scars: pale weals raised on the chest's own surface
cuts = [chain([G(*Fg.at('chest', a)), G(*Fg.at('chest', b))], [0.018, 0.012], 0.0) for a, b in
        (((0.32, 0.56, 0.3), (0.0, 0.34, 0.36)), ((0.22, 0.28, 0.36), (-0.2, 0.5, 0.32)), ((-0.12, 0.18, 0.4), (-0.34, 0.1, 0.33)), ((-0.3, 0.5, 0.25), (-0.4, 0.3, 0.2)),
         ((0.3, 0.55, -0.3), (-0.2, 0.25, -0.32)), ((0.15, 0.6, -0.3), (-0.35, 0.4, -0.28)), ((0.35, 0.3, -0.3), (0.0, 0.1, -0.32)))]   # and old lash weals across the back
scars.clip(Prim(lambda x, y, z: np.min(np.stack([cu(x, y, z) for cu in cuts]), axis=0), *BIGBOX), 0.0)
put('chest', 'scar', surface(scars, 200, 2, 1))

# ---- the middle: trousers, a broad belt, the leather apron split for the stride, gold coins stuck all over it ------
sp0 = Fg.J('spin'); su = Fg.at('spin', (0, 1, 0)) - sp0; Ls = lambda p: Fg.at('spin', p)
tr = fb('trousers', [sp0, Fg.J('legL'), Fg.J('legR')], 0.45); tr.add(E(sp0 + (0, 0.0, 0.03), (0.36, 0.17, 0.25)), 0.0); put('spin', 'trousers', surface(tr, 110))
bl = fb('leather', [sp0], 0.5, 0.007)
bl.add(E(sp0 + (0, 0.04, 0.04), (0.39, 0.13, 0.29)), 0.0); bl.clip(Prim(lambda x, y, z, c=G(*sp0): np.abs(z - c[2] - 0.06) - 0.065, *BIGBOX), 0.0)   # the belt
put('spin', 'leather', surface(bl, 120, 2, 1))
ap = fb('leather', [Ls((0, 0.05, 0.3)), Ls((0, -0.62, 0.36)), Ls((0, -0.3, -0.36))], 0.45, 0.007)
for s in (-1, 1):   # the apron: two thick flaps, one before each thigh, to the knee, a gap between them
    ap.add(BX(Ls((s * 0.2, -0.27, 0.3)), (0.15, 0.33, 0.035), 0.03), 0.0)
    ap.add(BX(Ls((s * 0.2, -0.58, 0.31)), (0.14, 0.03, 0.045), 0.02), 0.03)                            # a thick rolled hem
ap.add(BX(Ls((0, 0.0, 0.29)), (0.36, 0.08, 0.04), 0.03), 0.03)
ap.add(S(Ls((0.0, 0.03, -0.33)), 0.06), 0.02)                                                           # the apron's tie at his back
for s_ in (-1, 1): ap.add(CH([Ls((0, 0.03, -0.34)), Ls((s_ * 0.07, -0.12, -0.36)), Ls((s_ * 0.1, -0.3, -0.34))], [0.04, 0.035, 0.025], 0.01), 0.02)
put('spin', 'leather', surface(ap, 260))
gc = fb('gold', [Ls((0, -0.25, 0.36))], 0.45, 0.005)
rng = np.random.default_rng(7)
for i in range(11):   # the coins stuck to it, struck and spilt: thicker on the belly, scattered down the flaps
    s = 1 if i % 2 else -1; y0 = -0.08 - rng.random() * 0.45; x0 = s * (0.1 + rng.random() * 0.18)
    coin(gc, Ls((x0, y0, 0.335)), Fg.at('spin', (0, 0, 1)) - sp0, 0.05 + rng.random() * 0.015)
bk = Ls((0, 0.05, 0.34)); gc.add(CYL(bk - (Ls((0, 0, 1)) - sp0) * 0.01, bk + (Ls((0, 0, 1)) - sp0) * 0.035, 0.09), 0.01)   # a big struck coin for a buckle
put('spin', 'gold', surface(gc, 600, 1, 0))

# ---- the arms: huge, bare, the forearms and fists blackened from the furnace, iron cuffs -----------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
    a = fb('skin', [sh, el], 0.24); a.add(C(sh, el, 0.16, 0.13), 0.03); a.add(E(lerp(sh, el, 0.35), (0.17, 0.21, 0.17)), 0.05)
    put('arm' + k, 'skin', surface(a, 130))
    b = fb('soot', [el, wr], 0.24); b.add(C(el, wr, 0.13, 0.11), 0.03); b.add(E(lerp(el, wr, 0.3), (0.15, 0.18, 0.15)), 0.04)
    b.add(E(wr + d * 0.09, (0.14, 0.14, 0.145)), 0.03)                                                   # a fist like a hammerhead
    put('elbow' + k, 'soot', surface(b, 150))
    sm = fb('skin', [el], 0.2, 0.006); sm.add(S(el - d * 0.01, 0.135), 0.0); sm.clip(half(el + d * 0.02, d), 0.03)   # the soot ends ragged at the elbow
    put('elbow' + k, 'skin', surface(sm, 60))
    cf = fb('iron', [wr], 0.22, 0.006); cf.add(RING(wr - d * 0.07, d, 0.115, 0.035), 0.0); put('elbow' + k, 'iron', surface(cf, 60, 2, 1))

# ---- the legs: dark trousers, heavy black boots ------------------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0))
    a = fb('trousers', [hp, kn], 0.22); a.add(C(hp + (0, 0.04, 0), kn - (hp - kn) * 0.08, 0.22, 0.17), 0.03); put('leg' + k, 'trousers', surface(a, 80))
    c = fb('trousers', [kn, an], 0.22); c.add(C(kn + (kn - an) * 0.1, lerp(kn, an, 0.6), 0.17, 0.145), 0.03); put('knee' + k, 'trousers', surface(c, 70))
    bt = fb('boots', [an, an + (0, 0, 0.32)], 0.2)
    bt.add(C(lerp(kn, an, 0.55), an + (0, 0.05, 0), 0.14, 0.13), 0.02); bt.add(E(an + (0, -0.02, 0.11), (0.14, 0.085, 0.22)), 0.03)
    bt.add(RING(lerp(kn, an, 0.55), kn - an, 0.14, 0.03), 0.01)                                         # a turned-down top
    bt.clip(Prim(lambda x, y, z: -z, *BIGBOX))
    put('knee' + k, 'boots', surface(bt, 110))

# ---- the die (weapon bone): a thick iron-bound pole through both fists, the die on the floor before him ---------------
el, wr = Fg.J('elbowR'), Fg.wrist('R'); d = (wr - el) / np.linalg.norm(wr - el)
g = wr + d * 0.09
wl = Fg.wrist('L'); gL = wl + (wl - Fg.J('elbowL')) / np.linalg.norm(wl - Fg.J('elbowL')) * 0.09
x_ = np.array((1.0, 0, 0)); down = np.cross(d, x_); down = down if down[1] < 0 else -down; down /= np.linalg.norm(down)
toL = gL - g; toL = toL - d * np.dot(toL, d); toL /= np.linalg.norm(toL)
pd = down + toL * 0.4; pd = pd - d * np.dot(pd, d); pd /= np.linalg.norm(pd)                              # the pole: square to the forearm, down past the left fist
sd_ = np.cross(pd, d); sd_ /= np.linalg.norm(sd_)
top, dh = g - pd * 0.28, g + pd * ((g[1] - 0.02) / -pd[1] - 0.46)                                                                  # the pole's butt above his fist, the die's neck
wd = fb('wood', [top, dh], 0.12)
wd.add(C(top, dh, 0.05, 0.055), 0.0)
put('weapon', 'wood', surface(wd, 120, 2, 1))
ir = fb('iron', [top, dh], 0.16, 0.006)
for t0 in (-0.27, 0.3, 0.62, 0.95): ir.add(RING(g + pd * t0, pd, 0.06, 0.02), 0.0)                       # iron bands up the pole
ir.add(CH([g + pd * 0.66, g + pd * 0.9], [0.01, 0.01]), 0.0)
ir.add(S(top - pd * 0.02, 0.065), 0.01)                                                                  # an iron knob on its butt
ir.add(C(dh - pd * 0.1, dh + pd * 0.04, 0.085, 0.09), 0.02)                                              # the iron socket into the die
put('weapon', 'iron', surface(ir, 160, 2, 1))
c0 = dh + pd * 0.25; H = 0.21
bz = fb('bronze', [c0], 0.4, 0.007)
Rm = np.stack([sd_, pd, np.cross(sd_, pd)], 1)                                                           # the die's own frame: x across, y down the pole, z out
def dbox(cen, half_, rad=0.0):   # a box in the die's frame, game centre and half sizes (across, along the pole, out)
    from sdf_sculpt import rbox as _rbox
    Rb = np.stack([G(*Rm[:, 0]), G(*Rm[:, 1]), G(*Rm[:, 2])], 1)
    return _rbox(G(*cen), half_, R=Rb, rad=rad)
for k_ in range(6):   # the die block, flaring from the pole down to its broad striking face
    tk = k_ / 5; w_ = 0.19 + 0.07 * tk
    bz.add(dbox(c0 + pd * (-H + 0.06 + tk * (2 * H - 0.1)), (w_, 0.05, w_), 0.02), 0.07)
bz.add(dbox(c0 - pd * (H - 0.02), (0.22, 0.035, 0.22), 0.015), 0.02)                                     # a collar where the pole goes in
put('weapon', 'bronze', surface(bz, 200, 2, 1))
gf = fb('gold', [c0], 0.45, 0.005)                                                                       # the gold coin-face on its foot, a gold rim round it
fc = c0 + pd * H; out = np.cross(sd_, pd)
gf.add(dbox(fc + pd * 0.015, (0.275, 0.03, 0.275), 0.02), 0.0)
def sun(f, cen, n, a1, a2, R):   # Hollis's sun struck in gold: a raised disc, a rim, rays
    f.add(CYL(cen - n * 0.01, cen + n * 0.035, R), 0.005); f.add(RING(cen + n * 0.035, n, R * 0.92, 0.018), 0.0)
    f.add(S(cen + n * 0.03, R * 0.38), 0.0)
    for a in np.linspace(0, 2 * math.pi, 9)[:-1]:
        v = a1 * math.cos(a) + a2 * math.sin(a); f.add(CH([cen + n * 0.04 + v * R * 0.45, cen + n * 0.04 + v * R * 0.78], [0.022, 0.01], 0.0), 0.0)
sun(gf, c0 + out * 0.24 + pd * 0.03, out, sd_, pd, 0.16)                                                 # the die's mark on its front, where the player sees it
sun(gf, c0 - out * 0.24 + pd * 0.03, -out, sd_, pd, 0.16)
put('weapon', 'gold', surface(gf, 520, 2, 1))

names = Fg.bake(6000)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/au_mint-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
