# Starspire's reflections, the shared body (pass 447; docs/story/starspire-progress.md "Foes"): Gemini's crew are figures
# of mirror-glass in cloaks of the stolen night. A pale blue-silver glass body cut in flat facets (the cel bands catch
# every face), a hood of deep indigo over a blank silver mask with two dark slits and a gold star-glint on the brow
# (Gemini's gold), glass shards growing from the shoulders, a blade of glass grown from the hand. Each figure script
# (ss_glassling, ss_flicker, ss_sentinel, ss_lamplighter) builds its body here, then its own gear.
# Built on tools/blender/hookrock_kit.py (one rigid piece per bone, sculpted in the stance).
import math
import numpy as np
from hookrock_kit import *
from toon_rig import surface

COL = {'glass': (0.5, 0.62, 0.9), 'shard': (0.78, 0.9, 1.0), 'cloak': (0.045, 0.045, 0.16), 'mask': (0.9, 0.92, 0.98),
       'dark': (0.01, 0.01, 0.03), 'gold': (1.0, 0.76, 0.28), 'lamp': (1.0, 0.9, 0.6)}

def facet(f, keep):
    """Glass: barely smoothed, so its faces stay flat facets."""
    return surface(f, keep, 1, 0)

def mask_head(Fg, u=0.13, hc=(0, 1.8, 0.02), hood=1.0, peak=0.0, crown=0):
    """A blank silver mask (two dark slits, a gold star on the brow) under a deep indigo hood, open at the front; `peak`
    draws the hood's tip up and back; `crown` shards stand round the hood. Returns the head's centre."""
    hc = np.array(hc, float)
    m = fld('mask', tuple(hc - 0.25), tuple(hc + 0.25), 0.005)
    m.add(E(hc + (0, -0.05 * u, 0.1 * u), (0.78 * u, 1.0 * u, 0.82 * u)))
    m.add(E(hc + (0, -0.6 * u, 0.4 * u), (0.42 * u, 0.4 * u, 0.4 * u)), 0.2 * u)   # the chin, a point
    Fg.put('head', 'mask', facet(m, 150))
    dk = fld('dark', tuple(hc + (-0.15, -0.1, 0.0)), tuple(hc + (0.15, 0.1, 0.2)), 0.004)
    for s in (-1, 1): dk.add(BX(hc + (s * 0.34 * u, 0.08 * u, 0.86 * u), (0.22 * u, 0.045 * u, 0.06 * u), 0.01 * u))
    Fg.put('head', 'dark', surface(dk, 40, 2, 1))
    gd = fld('gold', tuple(hc + (-0.08, 0.0, 0.0)), tuple(hc + (0.08, 0.15, 0.2)), 0.004)
    st = hc + (0, 0.5 * u, 0.86 * u)
    for a in range(4):   # a four-pointed star: two crossed spikes and a bead
        ang = a * math.pi / 4
        d = np.array((math.sin(ang), math.cos(ang), 0.0)) * (0.32 if a % 2 == 0 else 0.18) * u
        gd.add(CH([st - d, st + d], [0.03 * u, 0.03 * u], 0.0), 0.01 * u)
    gd.add(S(st, 0.09 * u), 0.01 * u)
    Fg.put('head', 'gold', surface(gd, 50, 2, 1))
    h = fld('cloak', tuple(hc + (-0.25, -0.2, -0.3)), tuple(hc + (0.25, 0.45, 0.25)))
    h.add(E(hc + (0, 0.12 * u, -0.12 * u), (1.12 * u * hood, 1.22 * u * hood, 1.12 * u * hood)))
    if peak: h.add(CH([hc + (0, 0.8 * u, -0.4 * u), hc + (0, (1.2 + peak) * u, -(0.9 + peak) * u)], [0.6 * u, 0.08 * u], 0.1 * u), 0.15 * u)
    h.sub(E(hc + (0, -0.05 * u, 0.55 * u), (0.88 * u, 1.08 * u, 0.95 * u)), 0.05 * u)   # open before the mask
    Fg.put('head', 'cloak', surface(h, 220, 3, 1))
    if crown:
        cr = fld('shard', tuple(hc + (-0.3, 0.0, -0.3)), tuple(hc + (0.3, 0.6, 0.3)), 0.005)
        for i in range(crown):
            a = (i - (crown - 1) / 2) * 0.5
            b = hc + (math.sin(a) * 0.9 * u, 0.9 * u, math.cos(a) * 0.1 * u - 0.2 * u)
            t = b + (math.sin(a) * 0.5 * u, (2.0 - abs(a) * 0.8) * u, -0.25 * u)
            cr.add(CH([b, t], [0.16 * u, 0.02 * u], 0.0), 0.02 * u)
        Fg.put('head', 'shard', facet(cr, 90))
    n = fld('glass', tuple(hc + (-0.1, -0.35, -0.1)), tuple(hc + (0.1, -0.05, 0.1)), 0.005)
    n.add(C(hc + (0, -0.33, -0.01), hc + (0, -0.1, 0), 0.07, 0.06))
    Fg.put('neck', 'glass', facet(n, 40))
    return hc

def body(Fg, SX, chest=1.0, cloak=0.5, shards=1.0, waist=1.0):
    """The glass chest and arms, a gold band at the waist; a short indigo cape off the shoulders and a cloak's skirts
    below the waist (`cloak` m long), open at the front; glass shards grown from the shoulders (`shards`: their size)."""
    ch = fld('glass', (-0.6, 0.85, -0.42), (0.6, 1.78, 0.42))
    ch.add(E((0, 1.35, 0.0), (0.24 * chest, 0.3, 0.17 * chest)))
    ch.add(E((0, 1.07, 0.0), (0.16 * chest * waist, 0.16, 0.12 * chest * waist)), 0.06)
    for s in (-1, 1): ch.add(S((s * SX * 0.95, 1.52, 0), 0.095 * chest), 0.06)
    Fg.put('chest', 'glass', facet(ch, 200))
    gb = fld('gold', (-0.4, 0.9, -0.35), (0.4, 1.15, 0.35), 0.005)
    gb.add(CYL((0, 0.97, 0.0), (0, 1.03, 0.0), 0.19 * chest * waist + 0.02), 0.0); gb.sub(CYL((0, 0.95, 0.0), (0, 1.05, 0.0), 0.16 * chest * waist), 0.0)
    Fg.put('chest', 'gold', surface(gb, 90, 2, 1))
    cp = fld('cloak', (-0.6, 0.9, -0.55), (0.6, 1.8, 0.4))
    cp.add(C((0, 1.64, -0.04), (0, 1.64 - 0.6, -0.1), 0.21 * chest, 0.27 * chest), 0.03)
    cp.sub(C((0, 1.7, 0.0), (0, 0.98, -0.06), 0.185 * chest, 0.245 * chest), 0.0)
    cp.sub(BX((0, 1.25, 0.3), (0.16 * chest, 0.6, 0.25)), 0.03)   # open at the front: the glass chest shows
    Fg.put('chest', 'cloak', surface(cp, 220, 3, 1))
    if cloak > 0:
        sk = fld('cloak', (-0.6, 0.0, -0.6), (0.6, 1.1, 0.5))
        sk.add(C((0, 1.02, 0), (0, 1.02 - cloak, -0.06), 0.21 * chest, 0.3 * chest), 0.03)
        sk.sub(C((0, 0.98, 0), (0, 0.96 - cloak - 0.06, -0.06), 0.18 * chest, 0.27 * chest), 0.0)
        sk.sub(BX((0, 0.6, 0.33), (0.13, 0.6, 0.18)), 0.03)
        Fg.put('spin', 'cloak', surface(sk, 240, 3, 1))
    if shards:
        sh = fld('shard', (-0.7, 1.3, -0.5), (0.7, 2.3, 0.3), 0.005)
        for s in (-1, 1):
            b = np.array((s * SX * 0.9, 1.56, -0.05))
            for k, (dx, dy, dz, r) in enumerate(((0.1, 0.38, -0.12, 0.06), (0.2, 0.24, -0.02, 0.045), (0.02, 0.3, -0.22, 0.04))):
                sh.add(CH([b, b + np.array((s * dx, dy, dz)) * shards], [r * shards, 0.008], 0.0), 0.01)
        Fg.put('chest', 'shard', facet(sh, 120))
    for s, k in ((1, 'L'), (-1, 'R')):
        sp, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
        a = fld_around('glass', [sp, el], 0.14); a.add(C(sp, el, 0.08 * chest, 0.065 * chest), 0.02); Fg.put('arm' + k, 'glass', facet(a, 60))
        b = fld_around('glass', [el, wr], 0.14); b.add(C(el, wr, 0.065 * chest, 0.05 * chest), 0.02)
        b.add(E(wr + (0, -0.05, 0.0), (0.05, 0.08, 0.065)), 0.02)
        Fg.put('elbow' + k, 'glass', facet(b, 70))

def legs(Fg, thick=1.0):
    """Glass legs to pointed feet."""
    for s, k in ((1, 'L'), (-1, 'R')):
        hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = kn + (0, -0.38, 0)
        a = fld_around('glass', [hp, kn], 0.15); a.add(C(hp + (0, 0.05, 0), kn, 0.095 * thick, 0.07 * thick), 0.02); Fg.put('leg' + k, 'glass', facet(a, 60))
        b = fld_around('glass', [kn, an + (0, -0.1, 0.3)], 0.15)
        b.add(C(kn, an + (0, 0.04, 0), 0.07 * thick, 0.05 * thick), 0.02)
        b.add(CH([an + (0, -0.02, -0.04), an + (0, -0.05, 0.2)], [0.06 * thick, 0.025], 0.02), 0.02)
        b.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
        Fg.put('knee' + k, 'glass', facet(b, 70))

def glass_blade(Fg, length=0.9, width=0.06, bone='weapon', side='R'):
    """A blade of glass grown out of the fist along +z, flat, tapering to a point; a gold grip ring."""
    wr = Fg.wrist(side); g = wr + (0, -0.05, 0)
    pts = [g + (0, 0, 0.08), g + (0, 0.02, 0.35 * length), g + (0, 0.05, 0.7 * length), g + (0, 0.08, length)]
    bl = fld_around('shard', [g, g + (0, 0.1, length + 0.05)], 0.12, 0.004)
    bl.add(CH(pts, [width * 0.8, width, width * 0.7, 0.006], 0.0), 0.0)
    gx = float(G(*g)[0])
    bl.clip(Prim(lambda x, y, z: np.abs(x - gx) - 0.016, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.004)
    Fg.put(bone, 'shard', facet(bl, 90))
    gr = fld_around('gold', [g + (0, 0, -0.08), g + (0, 0, 0.1)], 0.1, 0.004)
    gr.add(RING(g + (0, 0, 0.06), np.array((0, 0, 1.0)), 0.05, 0.018), 0.0)
    Fg.put(bone, 'gold', surface(gr, 40, 2, 1))
