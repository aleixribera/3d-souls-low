# Brassdeep's foes, the shared body (pass 446; docs/story/brassdeep-progress.md "The foes"): Hale and Harrow's salvage
# town. Salvage divers in mismatched suits: patched canvas diving dress, brass bonnets and full riveted helmets with
# green-lit ports (Hale's own helmet, js/data/bosses/castellans.js), lead boots, rubber collars, yellow air hose.
# Each figure script (bd_mudlark, bd_bellhead, bd_tender, bd_craneman, bd_ironlung) builds its body here, then its own
# gear and weapon. Built on tools/blender/hookrock_kit.py (one rigid piece per bone, sculpted in the stance).
import math
import numpy as np
from hookrock_kit import *
from toon_rig import surface

COL = {'skin': (0.78, 0.55, 0.42), 'eye': (1, 1, 1), 'dark': (0.01, 0.01, 0.015), 'canvas': (0.78, 0.6, 0.3), 'patch': (0.16, 0.52, 0.48),
       'brass': (0.94, 0.62, 0.12), 'verd': (0.17, 0.75, 0.62), 'glass': (0.03, 0.12, 0.1), 'glow': (0.78, 1.0, 0.44), 'lead': (0.28, 0.31, 0.36),
       'rubber': (0.08, 0.07, 0.07), 'hose': (0.9, 0.25, 0.08), 'wood': (0.42, 0.28, 0.16), 'iron': (0.16, 0.16, 0.18), 'steel': (0.6, 0.64, 0.68),
       'glove': (0.12, 0.1, 0.09), 'rust': (0.62, 0.28, 0.12), 'cap': (0.2, 0.28, 0.32), 'hair': (0.3, 0.22, 0.16)}

def head(Fg, u=0.13, hc=(0, 1.8, 0.02), cheeks=1.0, nose=1.0, scowl=0.5, grin=1.0):
    """A weathered round face, big readable eyes under ink brows, a nose, a mouth; ears. Returns its centre."""
    hc = np.array(hc, float)
    f = fld('skin', tuple(hc - 0.25), tuple(hc + 0.25)); ey = fld('eye', tuple(hc - 0.25), tuple(hc + 0.25), 0.004); dk = ey.copy('dark')
    f.add(E(hc, (0.9 * u, 1.0 * u, 0.92 * u)))
    f.add(E(hc + (0, -0.45 * u, 0.18 * u), (0.62 * u * cheeks, 0.55 * u, 0.62 * u)), 0.3 * u)
    f.add(E(hc + (0, -0.05 * u, 0.95 * u), (0.17 * u * nose, 0.22 * u * nose, 0.18 * u * nose)), 0.06 * u)
    for s in (-1, 1): f.add(E(hc + (s * 0.9 * u, -0.05 * u, 0), (0.12 * u, 0.2 * u, 0.12 * u)), 0.05 * u)
    face(ey, dk, hc, u, spread=0.36, size=1.2, brow=scowl, browk=1.2, grin=grin)
    Fg.put('head', 'skin', surface(f, 240)); Fg.put('head', 'eye', surface(ey, 60, 2, 1)); Fg.put('head', 'dark', surface(dk, 110, 2, 1))
    n = fld('skin', tuple(hc + (-0.1, -0.35, -0.1)), tuple(hc + (0.1, -0.05, 0.1))); n.add(C(hc + (0, -0.33, -0.01), hc + (0, -0.1, 0), 0.075 * cheeks, 0.07 * cheeks))
    Fg.put('neck', 'skin', surface(n, 50))
    return hc

def bonnet(Fg, hc, u, slot='brass'):
    """Half a helmet: a brass dome over the crown and the back of the head, a riveted rim, the face left open."""
    s = fld(slot, tuple(hc + (-0.3, -0.25, -0.3)), tuple(hc + (0.3, 0.3, 0.3)))
    s.add(E(hc + (0, 0.12 * u, -0.12 * u), (1.18 * u, 1.12 * u, 1.18 * u)), 0.02)
    s.sub(E(hc + (0, 0.1 * u, -0.12 * u), (1.05 * u, 1.0 * u, 1.05 * u)), 0.01)
    s.sub(E(hc + (0, -0.25 * u, 1.05 * u), (0.85 * u, 0.95 * u, 0.9 * u)), 0.03)   # the open face
    for k in (-1, 1): s.add(S(hc + (k * 1.1 * u, 0.05 * u, -0.1 * u), 0.32 * u), 0.02)   # a side port each side
    s.add(C(hc + (0, 1.0 * u, -0.2 * u), hc + (0, 1.45 * u, -0.3 * u), 0.22 * u, 0.18 * u), 0.03)   # the air valve on top
    s.clip(Prim(lambda x, y, z: (hc[1] - 0.75 * u) - z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    Fg.put('head', slot, surface(s, 200))
    v = fld('verd', tuple(hc + (-0.3, -0.25, -0.3)), tuple(hc + (0.3, 0.3, 0.3)), 0.005)   # the verdigris rim round the face, the port glass
    v.add(RING(hc + (0, 0.02 * u, 0.72 * u), (0, 0.15, 1), 0.86 * u, 0.08 * u), 0.0)
    for k in (-1, 1): v.add(E(hc + (k * 1.38 * u, 0.05 * u, -0.1 * u), (0.05 * u, 0.2 * u, 0.2 * u)), 0.0)
    Fg.put('head', 'verd', surface(v, 90))

def helmet(Fg, hc, R=0.24, glow=True):
    """The full riveted diving helmet over the whole head: a brass ball with a verdigris bonnet seam, a barred front port
    with two green-lit eyes in its dark, two side ports, a brass breastplate (corselet) under it on the chest."""
    hc = np.array(hc, float)
    b = fld('brass', tuple(hc - R - 0.1), tuple(hc + R + 0.1))
    b.add(S(hc, R)); b.add(C(hc + (0, -0.9 * R, 0), hc + (0, -1.25 * R, 0), 0.62 * R, 0.7 * R), 0.04)
    for s in (-1, 1): b.add(RING(hc + (s * 0.93 * R, 0, 0.05 * R), (1, 0, 0), 0.32 * R, 0.07 * R), 0.01)
    b.add(RING(hc + (0, 0.02 * R, 0.93 * R), (0, 0, 1), 0.46 * R, 0.09 * R), 0.01)       # the front port's rim
    b.sub(CYL(hc + (0, 0.02 * R, 0.6 * R), hc + (0, 0.02 * R, 1.3 * R), 0.4 * R), 0.01)
    Fg.put('head', 'brass', surface(b, 260))
    v = fld('verd', tuple(hc - R - 0.05), tuple(hc + R + 0.05), 0.005)                    # the seam and the top valve
    v.add(RING(hc + (0, 0.25 * R, 0), (0, 1, 0), 0.97 * R, 0.045 * R), 0.0); v.add(C(hc + (0, 0.9 * R, -0.1 * R), hc + (0, 1.15 * R, -0.15 * R), 0.12 * R, 0.1 * R), 0.01)
    Fg.put('head', 'verd', surface(v, 120))
    g = fld('glass', tuple(hc - R), tuple(hc + R + 0.05), 0.005)
    g.add(E(hc + (0, 0.02 * R, 0.72 * R), (0.42 * R, 0.42 * R, 0.08 * R)), 0.0)
    for s in (-1, 1): g.add(E(hc + (s * 0.9 * R, 0, 0.05 * R), (0.06 * R, 0.28 * R, 0.28 * R)), 0.0)
    Fg.put('head', 'glass', surface(g, 90, 2, 1))
    if glow:
        e = fld('glow', tuple(hc - R), tuple(hc + R + 0.05), 0.004)
        for s in (-1, 1): e.add(E(hc + (s * 0.17 * R, 0.08 * R, 0.8 * R), (0.09 * R, 0.07 * R, 0.05 * R)), 0.0)
        Fg.put('head', 'glow', surface(e, 50, 2, 1))
    ir = fld('iron', tuple(hc - R), tuple(hc + R + 0.1), 0.005)                           # bars across the front port
    for x in (-0.18, 0.18): ir.add(C(hc + (x * R, 0.42 * R, 0.95 * R), hc + (x * R, -0.38 * R, 0.95 * R), 0.03 * R + 0.004, 0.03 * R + 0.004), 0.0)
    Fg.put('head', 'iron', surface(ir, 40, 2, 1))

def corselet(Fg, SX, chest=1.0, weights=True):
    """The brass breastplate the helmet sits on, its riveted edge; lead weights hung front and back."""
    c = fld('brass', (-0.6, 1.25, -0.45), (0.6, 1.8, 0.45))
    c.add(E((0, 1.58, 0.0), (0.33 * chest, 0.16, 0.26 * chest)), 0.03); c.sub(E((0, 1.42, 0.0), (0.4 * chest, 0.1, 0.32 * chest)), 0.06)
    Fg.put('chest', 'brass', surface(c, 200))
    if weights:
        w = fld('lead', (-0.4, 1.0, -0.45), (0.4, 1.5, 0.45))
        for z in (0.24, -0.24): w.add(BX((0, 1.28, z * chest), (0.13 * chest, 0.12, 0.035), 0.02), 0.0)
        Fg.put('chest', 'lead', surface(w, 80))

def dress(Fg, SX, chest=1.0, belly=1.0, slot='canvas', patch=True, gloves=True):
    """The canvas diving dress: a deep chest and belly, a rubber collar, sleeves, gloved hands; patches of other cloth."""
    ch = fld(slot, (-0.7, 0.8, -0.5), (0.7, 1.82, 0.5))
    ch.add(E((0, 1.33, 0.01), (0.27 * chest, 0.31, 0.2 * chest)))
    ch.add(E((0, 1.06, 0.03 * belly), (0.26 * chest, 0.22, 0.21 * chest * belly)), 0.08)
    for s in (-1, 1): ch.add(S((s * SX * 0.95, 1.52, 0), 0.11 * chest), 0.08)
    Fg.put('chest', slot, surface(ch, 300))
    r = fld('rubber', (-0.3, 1.5, -0.3), (0.3, 1.75, 0.3), 0.005)
    r.add(RING((0, 1.6, 0), (0, 1, 0), 0.14 * chest, 0.04), 0.0)
    Fg.put('chest', 'rubber', surface(r, 80))
    if patch:
        p = fld('patch', (-0.4, 0.85, -0.3), (0.4, 1.5, 0.4), 0.005)
        p.add(BX((0.11 * chest, 1.18, 0.2 * chest * belly + 0.005), (0.07, 0.08, 0.02), 0.01), 0.0)
        p.add(BX((-0.14 * chest, 1.36, 0.19 * chest + 0.005), (0.06, 0.06, 0.02), 0.01), 0.0)
        Fg.put('chest', 'patch', surface(p, 50, 2, 1))
    hips = fld(slot, (-0.5, 0.7, -0.4), (0.5, 1.1, 0.4))
    hips.add(E((0, 0.92, 0.0), (0.24 * chest, 0.14, 0.18 * chest)), 0.04)
    Fg.put('spin', slot, surface(hips, 160))
    for s, k in ((1, 'L'), (-1, 'R')):
        sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
        a = fld_around(slot, [sh, el], 0.15); a.add(C(sh, el, 0.1 * chest, 0.085 * chest), 0.02); Fg.put('arm' + k, slot, surface(a, 80))
        b = fld_around(slot, [el, wr], 0.15); b.add(C(el, lerp(el, wr, 0.82), 0.085 * chest, 0.08 * chest), 0.02); Fg.put('elbow' + k, slot, surface(b, 70))
        h = fld_around('glove' if gloves else 'skin', [wr], 0.14, 0.005); h.add(E(wr + (0, -0.04, 0.0), (0.065 * chest, 0.085, 0.08)), 0.0)
        Fg.put('elbow' + k, 'glove' if gloves else 'skin', surface(h, 60))

def legs(Fg, thick=1.0, slot='canvas', lead=(True, True), boot=1.0):
    """Canvas legs; each foot a lead diving boot (a brass toe cap, a thick sole) or a plain black boot."""
    for (s, k), heavy in zip(((1, 'L'), (-1, 'R')), lead):
        hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = kn + (0, -0.38, 0)
        a = fld_around(slot, [hp, kn], 0.16); a.add(C(hp + (0, 0.05, 0), kn, 0.11 * thick, 0.09 * thick), 0.02); Fg.put('leg' + k, slot, surface(a, 70))
        sh = fld_around(slot, [kn, an + (0, 0.12, 0)], 0.15); sh.add(C(kn, an + (0, 0.14, 0), 0.09 * thick, 0.08 * thick), 0.02); Fg.put('knee' + k, slot, surface(sh, 60))
        bs = 'lead' if heavy else 'rubber'; big = (1.25 if heavy else 1.0) * boot
        bo = fld_around(bs, [an + (0, 0.2, 0), an + (0, -0.1, 0.32)], 0.2, 0.006)
        bo.add(C(an + (0, 0.18, 0), an + (0, 0.02, 0), 0.1 * big, 0.11 * big), 0.02)
        bo.add(BX(an + (0, -0.02, 0.07), (0.1 * big, 0.06 * big, 0.17 * big), 0.03), 0.03)
        bo.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
        Fg.put('knee' + k, bs, surface(bo, 90))
        if heavy:
            t = fld_around('brass', [an + (0, 0.18, 0)], 0.16, 0.005)   # a brass band round the boot's top
            t.add(RING(an + (0, 0.17, 0), (0, 1, 0), 0.1 * big + 0.005, 0.025), 0.0)
            Fg.put('knee' + k, 'brass', surface(t, 50, 2, 1))

def hose(Fg, pts, r=0.045, bone='chest'):
    """A yellow air hose through `pts` (game space), on `bone`."""
    P = np.array(pts, float)
    h = fld('hose', tuple(P.min(0) - 0.1), tuple(P.max(0) + 0.1), 0.006)
    h.add(CH([tuple(p) for p in P], [r] * len(P), 0.0), 0.0)
    Fg.put(bone, 'hose', surface(h, 120))

def pole(Fg, length, back=0.4, r=0.03, slot='wood', hand='R'):
    """A long pole through a fist along +z (the weapon bone); returns (grip, tip)."""
    g = Fg.wrist(hand) + (0, -0.05, 0)
    p = fld_around(slot, [g + (0, 0, -back - 0.05), g + (0, 0, length + 0.05)], 0.06, 0.006)
    p.add(C(g + (0, 0, -back), g + (0, 0, length), r, r * 0.85), 0.0)
    Fg.put('weapon', slot, surface(p, 80, 2, 1))
    return g, g + (0, 0, length)
