# Confetti Key's foes, the shared carnival costume (docs/story/confettikey-progress.md "Foes"; pass 440): Oswin's
# islanders at dusk, in his firework palette (magenta, gold, pink, yellow, cyan, lime), each kind with its own dominant
# colour so they read apart at the game camera (heads ~20 px: big shapes and colour blocks, not fine detail). Each figure
# script (ck_reveller, ck_tumbler, ck_stilt, ck_giant) builds its body from these bits, then its own gear and weapon.
# Built on tools/blender/hookrock_kit.py (one rigid piece per bone, sculpted in the stance). Every bit works from the
# posed bones (Fg.J / Fg.at), so a crouched figure wears it as well as an upright one.
import math
import numpy as np
from hookrock_kit import *
from toon_rig import surface

COL = {'skin': (0.92, 0.7, 0.55), 'eye': (1, 1, 1), 'dark': (0.01, 0.008, 0.015), 'gold': (0.95, 0.72, 0.2),
       'magenta': (0.78, 0.05, 0.4), 'pink': (1.0, 0.24, 0.63), 'yellow': (1.0, 0.8, 0.22), 'cyan': (0.22, 0.82, 1.0),
       'lime': (0.6, 1.0, 0.35), 'white': (0.96, 0.95, 0.92), 'red': (0.85, 0.08, 0.1), 'purple': (0.24, 0.07, 0.38),
       'wood': (0.45, 0.27, 0.12), 'mask': (0.03, 0.02, 0.04), 'boots': (0.05, 0.03, 0.04)}

def unit(v): v = np.array(v, float); return v / np.linalg.norm(v)
def fb(name, pts, pad, vox=0.0065): return fld_around(name, pts, pad, vox)
def above(h):   # keep what is above game height h (a clip prim: Blender z is up)
    return Prim(lambda x, y, z: h - z, np.array((-9, -9, -9)), np.array((9, 9, 9)))
def below(h): return Prim(lambda x, y, z: z - h, np.array((-9, -9, -9)), np.array((9, 9, 9)))
def halfspace(c, n):   # keep the side of the plane through game point c that game normal n points to
    cc, nn = G(*c), unit(G(*n))
    return Prim(lambda x, y, z: -((x - cc[0]) * nn[0] + (y - cc[1]) * nn[1] + (z - cc[2]) * nn[2]), np.array((-9, -9, -9)), np.array((9, 9, 9)))

def frame(Fg, bone):
    o = Fg.J(bone); up = unit(Fg.at(bone, (0, 1, 0)) - o); fw = unit(Fg.at(bone, (0, 0, 1)) - o); side = np.cross(up, fw)
    return o, up, fw, side

def head(Fg, u=0.13, lift=0.13, fwd=0.02, cheeks=1.0, nose=1.0, scowl=0.4, grin=1.2, size=1.2, slot='skin', ears=True, neck=True, teeth=None, keep=240):
    """A round face, big readable eyes under ink brows, a nose, a grin; on the posed head bone. Returns (centre, up, fw, side)."""
    hb, up, fw, side = frame(Fg, 'head'); hc = hb + up * lift + fw * fwd
    k = max(1.0, u / 0.13); pad = 0.26 * k   # a parade giant's head: the grid grows with it, its voxels too
    f = fb(slot, [hc], pad, 0.0065 * k); ey = fb('eye', [hc], pad, 0.004 * k); dk = ey.copy('dark')
    f.add(E(hc, (0.9 * u, 1.0 * u, 0.92 * u)))
    f.add(E(hc - up * 0.45 * u + fw * 0.18 * u, (0.62 * u * cheeks, 0.55 * u, 0.62 * u)), 0.3 * u)
    f.add(E(hc + fw * 0.95 * u - up * 0.05 * u, (0.16 * u * nose, 0.2 * u * nose, 0.16 * u * nose)), 0.06 * u)
    if ears:
        for s in (-1, 1): f.add(E(hc + side * s * 0.9 * u - up * 0.05 * u, (0.12 * u, 0.2 * u, 0.12 * u)), 0.05 * u)
    th = ey.copy(teeth) if teeth else None
    face(ey, dk, hc, u, fwd=fw, up=up, spread=0.36, size=size, brow=scowl, browk=1.2, grin=grin, teeth=th)
    if th is not None: Fg.put('head', teeth, surface(th, 80, 2, 1))
    Fg.put('head', slot, surface(f, keep)); Fg.put('head', 'eye', surface(ey, 60, 2, 1)); Fg.put('head', 'dark', surface(dk, 110, 2, 1))
    if neck:
        nk = Fg.J('neck'); n = fb(slot, [nk, hb], 0.12); n.add(C(nk - up * 0.02, hb + up * 0.03, 0.07, 0.065)); Fg.put('neck', slot, surface(n, 50))
    return hc, up, fw, side

def half_mask(Fg, hc, u, up, fw, side, slot='mask', trim='gold', feather='pink', feather2=None, tall=1.0):
    """A carnival half mask over the eyes (eye holes cut through, cat-eye wings), a gold brow trim, two tall feathers."""
    m = fb(slot, [hc], 0.3, 0.004)
    m.add(E(hc + up * 0.16 * u + fw * 0.1 * u, (1.0 * u, 0.38 * u, 0.97 * u)), 0.0)
    for s in (-1, 1): m.add(E(hc + side * s * 0.78 * u + up * 0.42 * u + fw * 0.35 * u, (0.3 * u, 0.22 * u, 0.5 * u)), 0.12 * u)   # the wings
    m.clip(halfspace(hc + fw * 0.25 * u, fw), 0.02 * u)
    for s in (-1, 1): m.sub(S(hc + side * s * 0.36 * u + fw * 0.8 * u + up * 0.12 * u, 0.26 * u), 0.03 * u)   # eye holes
    Fg.put('head', slot, surface(m, 140, 2, 1))
    g = fb(trim, [hc], 0.32, 0.004)
    pts = [hc + side * s * 0.95 * u + up * (0.55 + 0.1 * abs(s)) * u + fw * (0.95 - 0.55 * abs(s)) * u for s in (-1, -0.5, 0, 0.5, 1)]
    g.add(CH(pts, [0.07 * u] * 5, 0.0), 0.0)
    for s in (-1, 1): g.add(S(hc + side * s * 0.98 * u + up * 0.62 * u + fw * 0.4 * u, 0.12 * u), 0.0)   # jewels at the wing tips
    Fg.put('head', trim, surface(g, 90, 2, 1))
    # two plumes sprung from the left wing, fanned up and back like a Venetian mask's (a pair, one each side, read as ears)
    b = hc + side * 0.85 * u + up * 0.6 * u + fw * 0.35 * u
    for i, sl in enumerate((feather, feather2 or feather)):
        o = (1.0, 0.35)[i]; t = tall * (1.0, 0.8)[i]
        pts = [b, b + (up * 1.0 + side * 0.25 * o - fw * 0.2) * u * t, b + (up * 2.0 + side * 0.9 * o - fw * 0.7) * u * t,
               b + (up * 2.7 + side * 1.6 * o - fw * 1.4) * u * t, b + (up * 2.75 + side * 2.2 * o - fw * 2.1) * u * t]
        p = fb(sl, pts, 0.16, 0.0045); p.add(CH(pts, [0.16 * u, 0.32 * u, 0.36 * u, 0.26 * u, 0.08 * u], 0.03), 0.02)
        Fg.put('head', sl, surface(p, 90))

def ruff(Fg, bone, c, axis, R, r, n=14, slot='white', flat=0.55, keep=150):
    """A pleated ruff: a ring of puffed folds round point c about axis (a neck, a wrist)."""
    ax = unit(axis); e1 = unit(np.cross(ax, (0, 0, 1) if abs(ax[2]) < 0.9 else (1, 0, 0))); e2 = np.cross(ax, e1)
    f = fb(slot, [c - R - r, c + R + r], 0.04, 0.005)
    f.add(CYL(c - ax * r * flat * 0.6, c + ax * r * flat * 0.6, R * 0.9), 0.0)
    for i in range(n):
        a = i / n * math.tau; p = c + (e1 * math.cos(a) + e2 * math.sin(a)) * R
        f.add(CH([p - ax * r * flat * 0.5, p + ax * r * flat * 0.5], [r * 0.75, r * 0.75], 0.0), r * 0.25)
    Fg.put(bone, slot, surface(f, keep))

def harlequin(Fg, bone, f, cols=('magenta', 'yellow'), wide=0.2, high=0.28, pad=0.03, axis=None, keep=(180, 180, 240)):
    """The harlequin's diamonds, as geometry so they read in any light: f's body split into big diamonds wrapped round
    the vertical axis through game point `axis` (default the bone's origin): cols[0] and cols[1] alternate on one
    diagonal, the body's own colour (f.name) between them, sunk `pad` under them."""
    a = G(*(axis if axis is not None else Fg.J(bone)))
    kw, kh = 0.2 / max(1, round(0.2 * math.pi / wide)), high / math.pi   # a whole number of diamonds round, so the seam at the back meets
    def uv(x, y, z):
        arc = np.arctan2(x - a[0], -(y - a[1])) * 0.2
        return arc / kw + (z - a[2]) / kh, arc / kw - (z - a[2]) / kh
    s = min(kw, kh) * 0.8
    def d0(x, y, z): u, v = uv(x, y, z); return s * np.maximum(-np.sin(u), -np.sin(v))
    def d1(x, y, z): u, v = uv(x, y, z); return s * np.maximum(np.sin(u), np.sin(v))
    box = (np.array((-9, -9, -9)), np.array((9, 9, 9)))
    A = f.copy(cols[0]); A.clip(Prim(d0, *box)); B = f.copy(cols[1]); B.clip(Prim(d1, *box))
    base = f.copy(f.name); base.a = base.a + np.float32(pad)
    # little smoothing: a diamond's corners would melt away under the usual passes and sink into the body
    Fg.put(bone, cols[0], surface(A, keep[0], 3, 2)); Fg.put(bone, cols[1], surface(B, keep[1], 3, 2)); Fg.put(bone, f.name, surface(base, keep[2], 4, 2))

def stripes(Fg, bone, f, col, period, vertical=False, pad=0.025, axis=None, n=None, keep=(200, 200)):
    """Bands of `col` over f's colour: horizontal (a period apart up the body) or vertical (n round the axis through
    game point `axis`)."""
    box = (np.array((-9, -9, -9)), np.array((9, 9, 9)))
    if vertical:
        a = G(*(axis if axis is not None else Fg.J(bone)))
        d = lambda x, y, z: -0.03 * np.sin(np.arctan2(x - a[0], -(y - a[1])) * n)
    else:
        k = period / (2 * math.pi); d = lambda x, y, z: -k * (np.sin(z / k) + 0.2) * 0.8   # the light bands a little the wider: they shrink most
    A = f.copy(col); A.clip(Prim(d, *box))
    base = f.copy(f.name); base.a = base.a + np.float32(pad)
    Fg.put(bone, col, surface(A, keep[0], 3, 2)); Fg.put(bone, f.name, surface(base, keep[1], 4, 2))

def puff(Fg, k, slot, R=0.12, keep=90):
    """A puffed, slashed sleeve cap at the shoulder (on the arm bone)."""
    sh, el = Fg.J('arm' + k), Fg.J('elbow' + k)
    f = fb(slot, [sh, el], R + 0.05); f.add(E(lerp(sh, el, 0.22), (R, R * 1.05, R)), 0.0)
    for i in range(6):
        a = i / 6 * math.tau; f.add(S(lerp(sh, el, 0.25) + np.array((math.cos(a), 0.0, math.sin(a))) * R * 0.75, R * 0.45), R * 0.3)
    Fg.put('arm' + k, slot, surface(f, keep))

def sleeve(Fg, k, slot, r1=0.07, r2=0.06, fore=None, cuff=None, upto=0.85):
    """Arm (shoulder to elbow) and forearm sleeves; `fore` the forearm's slot (default the same), `cuff` a cuff's slot."""
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb(slot, [sh, el], r1 + 0.08); a.add(C(sh, el, r1, r2), 0.02); Fg.put('arm' + k, slot, surface(a, 80))
    b = fb(fore or slot, [el, wr], r1 + 0.08); b.add(C(el, lerp(el, wr, upto), r2, r2 * 0.92), 0.02); Fg.put('elbow' + k, fore or slot, surface(b, 70))
    if cuff:
        c = fb(cuff, [el, wr], r2 + 0.08, 0.005); c.add(C(lerp(el, wr, upto - 0.12), lerp(el, wr, upto + 0.02), r2 * 1.15, r2 * 1.3), 0.01)
        Fg.put('elbow' + k, cuff, surface(c, 50))

def hand(Fg, k, slot='skin', size=1.0):
    wr, el = Fg.wrist(k), Fg.J('elbow' + k); d = unit(wr - el)
    h = fb(slot, [wr], 0.14 * size, 0.005); h.add(E(wr + d * 0.04 * size, (0.055 * size, 0.07 * size, 0.065 * size)), 0.0)
    h.add(E(wr + d * 0.02 * size + np.array((0, 0, 0.05 * size)), (0.03 * size, 0.04 * size, 0.035 * size)), 0.02)   # the thumb
    Fg.put('elbow' + k, slot, surface(h, 60))

def hose(Fg, k, slot, thigh=0.095, calf=0.075, shin_slot=None):
    """Tight hose: thigh (leg bone) and calf to the ankle (knee bone). Returns the ankle point."""
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.38, 0))
    a = fb(slot, [hp, kn], thigh + 0.06); a.add(C(hp + (0, 0.05, 0), kn, thigh, calf * 1.1), 0.02); a.add(E(lerp(hp, kn, 0.35), (thigh * 1.05, 0.14, thigh * 1.05)), 0.04); Fg.put('leg' + k, slot, surface(a, 70))
    b = fb(shin_slot or slot, [kn, an], calf + 0.06); b.add(C(kn, an + (0, 0.04, 0), calf, calf * 0.62), 0.02); b.add(S(kn + (0, 0.01, 0), calf * 1.08), 0.03); b.add(E(lerp(kn, an, 0.3) + (0, 0, -0.02), (calf * 1.05, 0.1, calf * 1.05)), 0.03)
    Fg.put('knee' + k, shin_slot or slot, surface(b, 70))
    return an

def slipper(Fg, k, an, slot, curl=0.06, size=1.0, bell=None):
    """A soft pointed slipper, its toe curled up (a bell on it with `bell`)."""
    fwd = unit(Fg.at('knee' + k, (0, 0, 1)) - Fg.J('knee' + k)); fwd = unit((fwd[0], 0, fwd[2]))
    sl = fb(slot, [an + (0, -0.08, 0), an + fwd * 0.34 * size], 0.1, 0.005)
    sl.add(E(an + (0, -0.02, 0) + fwd * 0.06 * size, (0.07 * size, 0.065, 0.13 * size)), 0.0)
    sl.add(C(an + (0, 0.1, 0), an + (0, -0.02, 0), 0.05 * size, 0.06 * size), 0.03)   # the ankle, so the slipper meets the hose
    tip = an + fwd * 0.3 * size + (0, curl, 0)
    sl.add(CH([an + (0, -0.03, 0) + fwd * 0.12 * size, an + (0, -0.03, 0) + fwd * 0.22 * size, tip], [0.055 * size, 0.042 * size, 0.032], 0.02), 0.02)
    sl.clip(above(an[1] - 0.075))
    Fg.put('knee' + k, slot, surface(sl, 70))
    if bell:
        b = fb(bell, [tip], 0.07, 0.004); b.add(S(tip + (0, 0.01, 0) - fwd * 0.015, 0.034), 0.0); Fg.put('knee' + k, bell, surface(b, 30, 2, 1))

def jester_cap(Fg, hc, u, up, fw, side, cols=('lime', 'yellow'), bell='gold', reach=1.0):
    """A two-pointed jester's cap: a skull cap split down the middle in two colours, a floppy point off each side, a
    bell at each tip."""
    for s, sl in ((1, cols[0]), (-1, cols[1])):
        c = fb(sl, [hc], 0.34 * reach + 0.25, 0.0055)
        c.add(E(hc + up * 0.3 * u - fw * 0.05 * u, (1.04 * u, 0.85 * u, 1.04 * u)), 0.0)
        c.clip(halfspace(hc + up * 0.05 * u, up), 0.01)
        c.add(CYL(hc + up * 0.02 * u - fw * 0.05 * u, hc + up * 0.22 * u - fw * 0.05 * u, 1.08 * u), 0.03 * u)   # the band round the brow
        c.clip(halfspace(hc, side * s), 0.0)
        r0 = hc + up * 0.7 * u + side * s * 0.55 * u
        pts = [r0, r0 + side * s * 0.9 * u * reach + up * 1.0 * u, r0 + side * s * 1.9 * u * reach + up * 0.9 * u, r0 + side * s * 2.5 * u * reach - up * 0.15 * u]
        c.add(CH(pts, [0.55 * u, 0.38 * u, 0.25 * u, 0.2 * u], 0.05), 0.1 * u)
        c.clip(halfspace(hc + up * 0.0 * u, up), 0.0)
        Fg.put('head', sl, surface(c, 150))
        b = fb(bell, [pts[-1]], 0.12, 0.004); b.add(S(pts[-1] - up * 0.05 * u, 0.24 * u), 0.0); Fg.put('head', bell, surface(b, 40, 2, 1))
