# The Gilt Dancer, Aurel's mover (js/data/aurel-kinds.js DANCER; pass 433): one of Hollis's court dancers, slim and
# long-limbed, never still. Black hair drawn up into a long tail under a gold circlet hung with coins, kohl-dark eyes over
# a crimson veil edged in gold, a cropped crimson top with gold hems and a bare midriff, a gold hip scarf with a coin
# fringe over full crimson harem trousers gathered at the ankle in gold, gold bangles and armbands, bare feet with gold
# anklets. A gilded fan blade open like a half-moon in each hand (the right one on the weapon bone, the left on her left
# forearm), one raised high, one low behind: a poised, light stance, nothing like a soldier's. Built with
# tools/blender/hookrock_kit.py in her stance (MODEL_DEFS.auDancer's posture); the game draws her 1.35x.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- au_dancer --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'skin': (0.72, 0.44, 0.29), 'eye': (1, 1, 1), 'dark': (0.012, 0.008, 0.01), 'hair': (0.03, 0.02, 0.025),
       'red': (0.62, 0.03, 0.05), 'veil': (0.85, 0.12, 0.1), 'gold': (0.95, 0.66, 0.14), 'fan': (1.0, 0.78, 0.25)}
SX, ARM = 0.235, 1.12
POST = {'spin': (0, -0.15, 0), 'chest': (0.02, 0.3, 0.04), 'neck': (0, -0.15, 0), 'head': (-0.08, -0.15, 0.06),
        'armL': (-0.35, 0, 1.05), 'armR': (-2.5, 0, -0.45), 'elbowL': (-0.7, 0, 0), 'elbowR': (-0.55, 0, 0),
        'legL': (-0.45, 0, 0.12), 'legR': (0.2, 0, -0.14), 'kneeL': (0.55, 0, 0), 'kneeR': (0.45, 0, 0)}
Fg = Figure('audance:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.005): return fld_around(name, pts, pad, vox)
BIGBOX = (np.array((-9, -9, -9)), np.array((9, 9, 9)))
def slab(c, n, lo, hi):
    """Keep between lo and hi along game direction n from game point c (for clip)."""
    Cb = G(*c); nb = G(*n); nb = nb / np.linalg.norm(nb)
    return Prim(lambda x, y, z: np.maximum(lo - ((x - Cb[0]) * nb[0] + (y - Cb[1]) * nb[1] + (z - Cb[2]) * nb[2]),
                                           ((x - Cb[0]) * nb[0] + (y - Cb[1]) * nb[1] + (z - Cb[2]) * nb[2]) - hi), *BIGBOX)

def fan_leaf(c, spine, normal, r0, r1, th, scallop=0):
    """A half-moon: the annulus r0..r1 round game point c, thickness 2*th across `normal`, on the `spine` side of c;
    with `scallop` bites out of its rim."""
    Cb = G(*c); n = G(*normal); n = n / np.linalg.norm(n); s = G(*spine); s = s - n * np.dot(s, n); s = s / np.linalg.norm(s)
    t = np.cross(n, s)
    def f(x, y, z):
        px, py, pz = x - Cb[0], y - Cb[1], z - Cb[2]; h = px * n[0] + py * n[1] + pz * n[2]
        rx, ry, rz = px - h * n[0], py - h * n[1], pz - h * n[2]; rho = np.sqrt(rx * rx + ry * ry + rz * rz)
        d = np.maximum(np.maximum(rho - r1, r0 - rho), np.abs(h) - th)
        d = np.maximum(d, -(rx * s[0] + ry * s[1] + rz * s[2]) + 0.004)
        if scallop:
            ang = np.arctan2(rx * t[0] + ry * t[1] + rz * t[2], rx * s[0] + ry * s[1] + rz * s[2])
            d = np.maximum(d, (rho - r1) + 0.03 * (0.5 - 0.5 * np.cos(ang * scallop)))   # a scalloped rim, its points out
        return d
    m = r1 + th; return Prim(f, Cb - m, Cb + m)

def fan(el, wr, k, bone):
    """A gilded fan in the fist at wr (forearm el->wr): the sticks, a crimson silk band, a broad gold blade with a
    scalloped edge, a pivot rivet and a short crimson tassel. Opens round the forearm's line, its face to the front."""
    d = (wr - el) / np.linalg.norm(wr - el)
    nrm = np.array((k * 0.35, 0.0, 1.0)); nrm = nrm - d * np.dot(nrm, d); nrm /= np.linalg.norm(nrm)   # its face turned to the front
    pv = wr + d * 0.06
    R0, R1, R2 = 0.13, 0.22, 0.42
    g = fb('fan', [pv], R2 + 0.04, 0.0045)
    g.add(fan_leaf(pv, d, nrm, R1, R2, 0.011, scallop=9), 0.0)                     # the gold blade
    sp = d - nrm * np.dot(d, nrm); sp /= np.linalg.norm(sp); tt = np.cross(nrm, sp)
    for a in np.linspace(-math.pi / 2 + 0.08, math.pi / 2 - 0.08, 9):                 # the sticks, pivot to blade
        e = pv + (sp * math.cos(a) + tt * math.sin(a)) * (R1 + 0.02)
        g.add(CH([pv, e], [0.012, 0.009], 0.0), 0.0)
    g.add(S(pv, 0.028), 0.0)
    put(bone, 'fan', surface(g, 300, 2, 1))
    r = fb('red', [pv], R1 + 0.06, 0.0045)
    r.add(fan_leaf(pv, d, nrm, R0, R1 + 0.01, 0.007), 0.0)                       # the crimson silk band under the blade
    r.add(CH([pv - d * 0.01, pv - d * 0.06 - tt * 0.02, pv - d * 0.13 - tt * 0.03], [0.012, 0.02, 0.012], 0.01), 0.01)   # a short tassel
    put(bone, 'red', surface(r, 110, 2, 1))

# ---- the head: small, an oval face, kohl-dark eyes over a crimson veil; black hair up in a long tail; a gold circlet ----
hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb; sd = np.cross(up, fw)
u = 0.12; hc = hb + up * 0.12 + fw * 0.02
f = fb('skin', [hc], 0.2); ey = fb('eye', [hc], 0.2, 0.0035); dk = ey.copy('dark')
f.add(E(hc, (0.84 * u, 1.0 * u, 0.92 * u)), 0.0)
f.add(E(hc - up * 0.45 * u + fw * 0.2 * u, (0.6 * u, 0.55 * u, 0.65 * u)), 0.25 * u)          # a narrow chin
f.add(CH([hc + fw * 0.82 * u + up * 0.15 * u, hc + fw * 0.98 * u - up * 0.15 * u], [0.08 * u, 0.12 * u], 0.0), 0.05 * u)   # a fine nose
face(ey, dk, hc, u, fwd=fw, up=up, spread=0.38, size=1.45, brow=0.15, browk=1.1, pupil=1.15, mouth=False)
for s in (-1, 1):   # kohl: a dark sweep from each eye's outer corner, back toward the temple
    e = hc + sd * s * 0.38 * u + fw * 0.8 * u + up * 0.12 * u
    dk.add(CH([e + sd * s * 0.16 * u + fw * 0.02 * u, e + sd * s * 0.36 * u - fw * 0.12 * u + up * 0.08 * u], [0.06 * u, 0.025 * u], 0.0), 0.0)
    dk.add(CH([e + sd * s * 0.2 * u - up * 0.16 * u + fw * 0.05 * u, e - sd * s * 0.12 * u - up * 0.19 * u + fw * 0.11 * u], [0.035 * u, 0.03 * u], 0.0), 0.0)   # the lower lid lined
put('head', 'skin', surface(f, 200)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 120, 2, 1))
hr = fb('hair', [hc - fw * 3 * u - up * 4 * u, hc + up * 2.5 * u], 0.3)                 # the hair: a smooth cap, a high knot, a long tail
hr.add(E(hc + up * 0.18 * u - fw * 0.1 * u, (0.92 * u, 0.95 * u, 0.95 * u)), 0.0)
hr.clip(Prim(lambda x, y, z, n=G(*(up * 0.6 + fw * 0.8)), c=G(*(hc + up * 0.3 * u + fw * 0.3 * u)): -((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), *BIGBOX), 0.0)
kt = hc + up * 0.95 * u - fw * 0.55 * u
hr.add(S(kt, 0.38 * u), 0.15 * u)
tail = [kt, kt - fw * 0.12 + up * 0.04, kt - fw * 0.22 - up * 0.12, kt - fw * 0.26 - up * 0.35 + sd * 0.03, kt - fw * 0.24 - up * 0.55 + sd * 0.06]
hr.add(CH(tail, [0.05, 0.055, 0.05, 0.04, 0.012], 0.03), 0.04)
put('head', 'hair', surface(hr, 230))
gd = fb('gold', [hc + up * 0.5 * u, hc - up * 1.2 * u], 0.3, 0.0035)               # the circlet, a coin at the brow, coins along it; hoops in the ears
gd.add(RING(hc + up * 0.42 * u - fw * 0.05 * u, up * 0.9 + fw * 0.25, 0.93 * u, 0.06 * u), 0.0)
gd.add(CYL(hc + up * 0.55 * u + fw * 0.92 * u, hc + up * 0.55 * u + fw * 0.98 * u, 0.17 * u), 0.01 * u)
for j in (-2, -1, 1, 2):
    p = hc + up * (0.38 - 0.03 * abs(j)) * u + fw * 0.88 * u + sd * j * 0.3 * u - fw * 0.06 * abs(j) * u
    gd.add(S(p, 0.08 * u), 0.0)
gd.add(RING(kt, up * 0.5 - fw * 0.8, 0.22 * u, 0.06 * u), 0.0)                   # a gold band round the knot
for s in (-1, 1): gd.add(RING(hc + sd * s * 0.9 * u - up * 0.45 * u, sd, 0.14 * u, 0.04 * u), 0.0)
put('head', 'gold', surface(gd, 200, 2, 1))
vl = fb('veil', [hc - up * 1.5 * u, hc + fw * u], 0.22, 0.004)                    # the veil: from under the eyes over nose and chin, to a point
vl.add(E(hc - up * 0.2 * u + fw * 0.12 * u, (0.95 * u, 0.85 * u, 0.98 * u)), 0.0)
vl.add(CH([hc - up * 0.45 * u + fw * 0.7 * u, hc - up * 1.25 * u + fw * 0.95 * u, hc - up * 1.85 * u + fw * 1.0 * u], [0.6 * u, 0.35 * u, 0.05 * u], 0.0), 0.2 * u)   # hanging free below the chin
vl.clip(Prim(lambda x, y, z, n=G(*up), c=G(*(hc - up * 0.12 * u)): ((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), *BIGBOX), 0.0)
vl.clip(Prim(lambda x, y, z, n=G(*fw), c=G(*(hc + fw * 0.05 * u)): -((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), *BIGBOX), 0.0)
put('head', 'veil', surface(vl, 140))
vg = fb('gold', [hc - up * 1.9 * u + fw * 1.0 * u], 0.3, 0.0035)                    # its gold edge and a coin at the point
for s in (-1, 1):
    vg.add(CH([hc - up * 0.1 * u + sd * s * 0.93 * u + fw * 0.12 * u, hc - up * 0.12 * u + sd * s * 0.55 * u + fw * 0.82 * u, hc - up * 0.12 * u + fw * 1.05 * u],
              [0.05 * u, 0.05 * u, 0.05 * u], 0.02 * u), 0.02 * u)
vg.add(CYL(hc - up * 1.92 * u + fw * 0.98 * u, hc - up * 1.92 * u + fw * 1.04 * u, 0.15 * u), 0.0)
put('head', 'gold', surface(vg, 70, 2, 1))
nk, ch0 = Fg.J('neck'), Fg.J('chest')
n = fb('skin', [nk, hb], 0.1); n.add(C(nk, hb + up * 0.04, 0.055, 0.048)); put('neck', 'skin', surface(n, 60))
gn = fb('gold', [nk], 0.16, 0.0035); gn.add(RING(nk + (Fg.at('neck', (0, 0.03, 0)) - nk), Fg.at('neck', (0, 1, 0)) - nk, 0.065, 0.014), 0.0)   # a gold collar
for i in range(7):   # coins hung from it on the breastbone
    a = (i - 3) * 0.32; p = Fg.at('chest', (0.085 * math.sin(a), 0.56 - 0.02 * math.cos(a) ** 2 - 0.02 * (3 - abs(i - 3)), 0.07 + 0.03 * math.cos(a)))
    gn.add(S(p, 0.017), 0.0)
put('neck', 'gold', surface(gn, 90, 2, 1))

# ---- the body: a slim torso, a bare midriff, a cropped crimson top with gold hems (chest bone) -----------------------
cu = Fg.at('chest', (0, 1, 0)) - ch0
L = lambda p: Fg.at('chest', p)
t = fb('skin', [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.2)
t.add(E(L((0, 0.37, -0.01)), (0.15, 0.2, 0.1)), 0.0)                                # the ribs
t.add(E(L((0, 0.08, 0)), (0.11, 0.14, 0.085)), 0.1)                                 # a narrow waist
for s in (-1, 1):
    t.add(S(L((s * 0.075, 0.35, 0.07)), 0.068), 0.04)                               # the bust
    t.add(CH([L((0, 0.55, -0.02)), L((s * 0.13, 0.555, -0.02)), L((s * SX, 0.53, -0.01))], [0.06, 0.05, 0.055], 0.03), 0.05)   # collarbones out to round shoulders
    t.add(S(L((s * (SX + 0.005), 0.515, -0.005)), 0.06), 0.04)
t.add(C(L((0, 0.5, -0.01)), L((0, 0.62, 0)), 0.07, 0.055), 0.04)
put('chest', 'skin', surface(t, 260))
tp = t.copy('red'); tp.a = tp.a - np.float32(0.012)                                  # the top: the body's own surface, grown, cut to a band
tp.clip(slab(L((0, 0, 0)), cu, 0.26, 0.47), 0.0)
for s in (-1, 1): tp.add(CH([L((s * 0.07, 0.44, 0.09)), L((s * 0.15, 0.53, 0.0)), L((s * 0.1, 0.5, -0.1))], [0.014, 0.014, 0.014], 0.0), 0.01)   # its straps
put('chest', 'red', surface(tp, 220))
hm = t.copy('gold'); hm.a = hm.a - np.float32(0.02)                                  # its gold hems, top and bottom, and a gold medallion
hm.clip(Prim(lambda x, y, z, c=G(*L((0, 0, 0))), n=G(*cu) / np.linalg.norm(G(*cu)): np.minimum(
    np.abs(((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) - 0.27), np.abs(((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]) - 0.455)) - 0.018, *BIGBOX), 0.0)
hm.add(CYL(L((0, 0.33, 0.115)), L((0, 0.33, 0.16)), 0.03), 0.0)
put('chest', 'gold', surface(hm, 200, 2, 1))

# ---- the hips: the trousers' top, a gold hip scarf, a coin fringe, two short panels front and back (spin bone) --------
sp0 = Fg.J('spin'); su = Fg.at('spin', (0, 1, 0)) - sp0; Ls = lambda p: Fg.at('spin', p)
hp = fb('red', [sp0, Fg.J('legL'), Fg.J('legR')], 0.22)
hp.add(E(Ls((0, 0.0, -0.01)), (0.17, 0.13, 0.12)), 0.0); hp.add(E(Ls((0, -0.08, -0.02)), (0.18, 0.1, 0.12)), 0.05)
put('spin', 'red', surface(hp, 140))
bl = fb('gold', [sp0], 0.3, 0.0045)
bl.add(E(Ls((0, 0.04, -0.01)), (0.185, 0.075, 0.135)), 0.0)
bl.clip(slab(Ls((0, 0, 0)), su, 0.0, 0.075), 0.0)
bl.add(CH([Ls((-0.15, 0.04, 0.09)), Ls((0, -0.07, 0.15)), Ls((0.15, 0.04, 0.09))], [0.018, 0.018, 0.018], 0.01), 0.01)   # the scarf's dip in front
for j in range(-5, 6):   # the coin fringe along its lower edge, round the front and sides
    a = j * 0.26; p = Ls((0.19 * math.sin(a), -0.02 - 0.06 * math.cos(a) ** 4, 0.135 * math.cos(a) - 0.01 + 0.03 * math.cos(a) ** 4))
    bl.add(S(p, 0.019), 0.0)
put('spin', 'gold', surface(bl, 200, 2, 1))
tl = fb('veil', [Ls((0.2, 0.0, 0.06)), Ls((0.26, -0.6, -0.12))], 0.15, 0.0045)        # the scarf's knot at her left hip, two long tails swept back
k0 = Ls((0.19, 0.0, 0.07)); tl.add(S(k0, 0.045), 0.0)
for dz, dx, L_ in ((0.0, 0.0, 1.0), (-0.07, 0.03, 0.8)):
    pts = [k0, Ls((0.21 + dx * 0.3, -0.15, 0.05 + dz)), Ls((0.23 + dx * 0.6, -0.33 * L_, -0.0 + dz)), Ls((0.25 + dx, -0.55 * L_, -0.1 + dz))]
    tl.add(CH(pts, [0.04, 0.045, 0.04, 0.03], 0.02), 0.02)
put('spin', 'veil', surface(tl, 160))
tg = fb('gold', [Ls((0.25, -0.5, -0.1))], 0.18, 0.004)
for dz, dx, L_ in ((0.0, 0.0, 1.0), (-0.07, 0.03, 0.8)):
    tg.add(S(Ls((0.25 + dx, -0.58 * L_, -0.11 + dz)), 0.032), 0.0)                  # a gold weight on each tail
put('spin', 'gold', surface(tg, 50, 2, 1))

# ---- the arms: long and slim, gold armbands and stacked bangles, fine hands; a fan in each ----------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el); du = (el - sh) / np.linalg.norm(el - sh)
    a = fb('skin', [sh, el], 0.1); a.add(C(sh, el, 0.06, 0.046), 0.02); a.add(E(lerp(sh, el, 0.3), (0.06, 0.09, 0.06)), 0.03); put('arm' + k, 'skin', surface(a, 80))
    ab = fb('gold', [lerp(sh, el, 0.4)], 0.1, 0.0035); ab.add(RING(lerp(sh, el, 0.42), du, 0.062, 0.012), 0.0); ab.add(RING(lerp(sh, el, 0.5), du, 0.058, 0.01), 0.0)
    put('arm' + k, 'gold', surface(ab, 60, 2, 1))
    fa = fb('skin', [el, wr], 0.1); fa.add(C(el, wr, 0.046, 0.034), 0.01); fa.add(E(lerp(el, wr, 0.3), (0.05, 0.08, 0.05)), 0.03)
    fa.add(E(wr + d * 0.055, (0.04, 0.065, 0.05)), 0.02)                               # the hand, closed on the fan's sticks
    put('elbow' + k, 'skin', surface(fa, 90))
    bg = fb('gold', [wr], 0.12, 0.0035)
    for i, tt_ in enumerate((-0.03, -0.065, -0.1)): bg.add(RING(wr + d * tt_, d, 0.041 + 0.003 * i, 0.012), 0.0)
    put('elbow' + k, 'gold', surface(bg, 90, 2, 1))
    fan(el, wr, s, 'weapon' if k == 'R' else 'elbowL')

# ---- the legs: full crimson harem trousers, gathered at the ankle in gold; bare feet, gold anklets ------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp_, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.42, 0)); dn = (an - kn) / np.linalg.norm(an - kn)
    a = fb('red', [hp_, kn], 0.17); a.add(C(hp_ + (0, 0.03, 0), kn + (kn - hp_) * 0.08, 0.12, 0.105), 0.03); a.add(E(lerp(hp_, kn, 0.55), (0.13, 0.15, 0.13)), 0.06); put('leg' + k, 'red', surface(a, 100))
    c = fb('red', [kn, an], 0.17)
    c.add(C(kn - (an - kn) * 0.12, an + (an - kn) * -0.1, 0.105, 0.07), 0.03); c.add(E(lerp(kn, an, 0.55), (0.12, 0.14, 0.12)), 0.08)   # the trousers balloon over the shin
    put('knee' + k, 'red', surface(c, 120))
    cf = fb('gold', [an], 0.14, 0.004); cf.add(RING(an - dn * 0.075, dn, 0.066, 0.026), 0.0)             # the gold cuff
    cf.add(RING(an + dn * 0.01, dn, 0.045, 0.01), 0.0)                                                  # an anklet
    put('knee' + k, 'gold', surface(cf, 80, 2, 1))
    ft = fb('skin', [an, an + (0, 0, 0.2)], 0.12)
    ft.add(C(an - dn * 0.06, an + dn * 0.02, 0.04, 0.038), 0.0)
    ft.add(CH([an + dn * 0.03, an + dn * 0.04 + (0, 0, 0.09), an + (0, -0.03, 0.17)], [0.042, 0.04, 0.03], 0.03), 0.03)   # a slim bare foot, the heel lifted
    ft.clip(Prim(lambda x, y, z: -z, *BIGBOX))
    put('knee' + k, 'skin', surface(ft, 80))

names = Fg.bake(3000)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/au_dancer-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
