# Bellbrawl's foes, the shared body (pass 444; docs/story/bellbrawl-progress.md "The foes"): the tournament's fighters,
# lit by paper lanterns. Bare-chested ring fighters: tanned skin, white tape round the fists, wide trousers bound at the
# shins, a sash at the waist, a black topknot. Each figure script (bb_challenger, bb_kicker, bb_heavy, bb_cannonball)
# builds its body here, then its own gear. Built on tools/blender/hookrock_kit.py (one rigid piece per bone, sculpted in
# the stance), as tools/blender/stormhold_kit.py is.
import math
import numpy as np
from hookrock_kit import *
from toon_rig import surface

COL = {'skin': (0.78, 0.54, 0.36), 'eye': (1, 1, 1), 'dark': (0.01, 0.01, 0.012), 'hair': (0.06, 0.05, 0.05), 'tape': (0.95, 0.93, 0.88),
       'pants': (0.13, 0.19, 0.42), 'sash': (0.8, 0.13, 0.1), 'belt': (0.23, 0.13, 0.08), 'gold': (0.85, 0.66, 0.23), 'shoe': (0.1, 0.08, 0.07)}

def head(Fg, u=0.13, hc=(0, 1.8, 0.03), cheeks=1.0, nose=1.0, scowl=0.7, grin=1.0, jaw=1.0):
    """A fighter's face: a square jaw, big readable eyes under ink brows, a flattened nose, ears. Returns its centre."""
    hc = np.array(hc, float)
    f = fld('skin', tuple(hc - 0.27), tuple(hc + 0.27)); ey = fld('eye', tuple(hc - 0.25), tuple(hc + 0.25), 0.004); dk = ey.copy('dark')
    f.add(E(hc, (0.9 * u, 1.0 * u, 0.92 * u)))
    f.add(E(hc + (0, -0.5 * u, 0.15 * u), (0.68 * u * cheeks * jaw, 0.55 * u, 0.66 * u)), 0.3 * u)   # the jaw
    f.add(E(hc + (0, -0.08 * u, 0.95 * u), (0.2 * u * nose, 0.2 * u * nose, 0.16 * u * nose)), 0.06 * u)
    for s in (-1, 1): f.add(E(hc + (s * 0.9 * u, -0.05 * u, 0), (0.12 * u, 0.2 * u, 0.12 * u)), 0.05 * u)
    face(ey, dk, hc, u, spread=0.36, size=1.15, brow=scowl, browk=1.3, grin=grin)
    Fg.put('head', 'skin', surface(f, 240)); Fg.put('head', 'eye', surface(ey, 60, 2, 1)); Fg.put('head', 'dark', surface(dk, 110, 2, 1))
    n = fld('skin', tuple(hc + (-0.14, -0.38, -0.14)), tuple(hc + (0.14, -0.05, 0.14))); n.add(C(hc + (0, -0.36, -0.01), hc + (0, -0.1, 0), 0.085 * cheeks, 0.075 * cheeks))
    Fg.put('neck', 'skin', surface(n, 50))
    return hc

def topknot(Fg, hc, u, slot='hair', bun=1.0, band=None):
    """Black hair close over the crown and a topknot bun on top; `band` a slot for a headband round the brow."""
    h = fld(slot, tuple(hc + (-0.2, -0.05, -0.2)), tuple(hc + (0.2, 0.36, 0.2)))
    h.add(E(hc + (0, 0.22 * u, -0.12 * u), (0.95 * u, 0.82 * u, 0.9 * u)), 0.02)
    h.sub(E(hc + (0, 0.0, 0.62 * u), (1.2 * u, 0.55 * u, 0.6 * u)), 0.03)                       # the brow bare
    h.add(S(hc + (0, 1.05 * u, -0.25 * u), 0.33 * u * bun), 0.04 * u)                         # the bun
    h.add(C(hc + (0, 1.0 * u, -0.25 * u), hc + (0, 1.45 * u * bun, -0.32 * u), 0.14 * u * bun, 0.05 * u), 0.02 * u)
    h.clip(Prim(lambda x, y, z: (hc[1] - 0.05 * u) - z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    Fg.put('head', slot, surface(h, 160))
    if band:
        b = fld(band, tuple(hc + (-0.2, -0.05, -0.2)), tuple(hc + (0.2, 0.2, 0.2)), 0.005)
        b.add(E(hc + (0, 0.32 * u, -0.05 * u), (0.97 * u, 0.16 * u, 0.98 * u)), 0.0); b.sub(E(hc + (0, 0.32 * u, -0.05 * u), (0.9 * u, 0.3 * u, 0.9 * u)), 0.0)
        b.add(C(hc + (0, 0.34 * u, -0.95 * u), hc + (0.1, -0.2 * u, -1.6 * u), 0.03, 0.02), 0.01)   # its tails
        Fg.put('head', band, surface(b, 90))

def torso(Fg, SX, chest=1.0, belly=1.0, arms=1.0, slot='skin'):
    """A bare fighter's torso (a deep chest, pecs, a belly), the shoulders, the arms, big fists wrapped in tape."""
    ch = fld(slot, (-0.8, 0.75, -0.55), (0.8, 1.8, 0.6))
    ch.add(E((0, 1.36, 0.0), (0.26 * chest, 0.28, 0.18 * chest)))
    for s in (-1, 1): ch.add(E((s * 0.12 * chest, 1.36, 0.13 * chest), (0.13 * chest, 0.1, 0.07 * chest)), 0.05)   # pecs
    ch.add(E((0, 1.08, 0.04 * belly), (0.23 * chest * belly, 0.22, 0.19 * chest * belly)), 0.1)
    for s in (-1, 1): ch.add(S((s * SX * 0.95, 1.53, 0), 0.1 * chest * arms), 0.08)
    ch.add(C((0, 1.5, -0.02), (0, 1.66, -0.02), 0.1 * chest, 0.085 * chest), 0.05)   # the base of the neck
    Fg.put('chest', slot, surface(ch, 320))
    for s, k in ((1, 'L'), (-1, 'R')):
        sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
        a = fld_around(slot, [sh, el], 0.16); a.add(C(sh, el, 0.1 * arms, 0.075 * arms), 0.03); a.add(E(lerp(sh, el, 0.35), (0.085 * arms, 0.1, 0.085 * arms)), 0.04)
        Fg.put('arm' + k, slot, surface(a, 90))
        b = fld_around(slot, [el, wr], 0.15); b.add(C(el, lerp(el, wr, 0.8), 0.072 * arms, 0.06 * arms), 0.02); Fg.put('elbow' + k, slot, surface(b, 70))
        d = wr - el; d = d / (np.linalg.norm(d) or 1)
        t = fld_around('tape', [lerp(el, wr, 0.6), wr + d * 0.14], 0.14, 0.005)
        t.add(C(lerp(el, wr, 0.62), wr, 0.065 * arms, 0.062 * arms), 0.01)
        t.add(E(wr + d * 0.07, (0.075 * arms, 0.085, 0.08 * arms)), 0.03)                       # the fist, wrapped
        Fg.put('elbow' + k, 'tape', surface(t, 90))

def trousers(Fg, wide=1.0, thick=1.0, slot='pants', shin='shoe', sash='sash', knot=True):
    """Wide trousers gathered at the shins (bound in `shin`: tape or a shoe's binding), a sash at the waist, its knot."""
    w = fld(slot, (-0.5, 0.75, -0.4), (0.5, 1.05, 0.4)); w.add(E((0, 0.92, 0), (0.25 * wide * thick, 0.12, 0.2 * thick)), 0.03)
    Fg.put('spin', slot, surface(w, 120))
    s = fld(sash, (-0.5, 0.82, -0.4), (0.5, 1.08, 0.45), 0.005)
    s.add(E((0, 0.97, 0.0), (0.27 * thick * wide, 0.06, 0.21 * thick)), 0.01)
    if knot: s.add(C((0.08, 0.95, 0.2 * thick), (0.14, 0.7, 0.22 * thick), 0.045, 0.03), 0.02)   # the knot's tails
    Fg.put('spin', sash, surface(s, 110))
    for k in ('L', 'R'):
        hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = kn + (0, -0.38, 0)
        a = fld_around(slot, [hp + (0, 0.08, 0), kn], 0.2); a.add(C(hp + (0, 0.05, 0), kn, 0.13 * wide * thick, 0.11 * wide * thick), 0.03); Fg.put('leg' + k, slot, surface(a, 80))
        b = fld_around(slot, [kn, an + (0, 0.12, 0)], 0.2); b.add(C(kn, an + (0, 0.14, 0), 0.11 * wide * thick, 0.09 * wide), 0.03)
        b.add(E(lerp(kn, an, 0.55), (0.11 * wide * thick, 0.12, 0.11 * wide * thick)), 0.05)     # the bag of the cloth over the binding
        Fg.put('knee' + k, slot, surface(b, 80))
        f = fld_around(shin, [an + (0, 0.16, 0), an + (0, -0.08, 0.28)], 0.12, 0.005)
        f.add(C(an + (0, 0.14, 0), an + (0, 0.02, 0), 0.055 * thick, 0.052 * thick), 0.01)       # the binding
        f.add(E(an + (0, -0.03, 0.07), (0.07 * thick, 0.055, 0.15)), 0.03)                       # the foot, in a cloth shoe
        f.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
        Fg.put('knee' + k, shin, surface(f, 80))

def bare_legs(Fg, thick=1.0, slot='skin'):
    """A wrestler's bare legs, thick at the thigh, and bare feet."""
    for k in ('L', 'R'):
        hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = kn + (0, -0.38, 0)
        a = fld_around(slot, [hp + (0, 0.08, 0), kn], 0.24); a.add(C(hp + (0, 0.04, 0), kn, 0.15 * thick, 0.1 * thick), 0.04); Fg.put('leg' + k, slot, surface(a, 90))
        b = fld_around(slot, [kn, an + (0, -0.08, 0.3)], 0.2); b.add(C(kn, an + (0, 0.04, 0), 0.1 * thick, 0.07 * thick), 0.03)
        b.add(E(lerp(kn, an, 0.3), (0.085 * thick, 0.12, 0.09 * thick)), 0.05)
        b.add(E(an + (0, -0.03, 0.07), (0.075 * thick, 0.05, 0.15)), 0.03)
        b.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
        Fg.put('knee' + k, slot, surface(b, 90))
