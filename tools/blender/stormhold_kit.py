# Stormhold's foes, the shared body (pass 441; docs/story/stormhold-progress.md "Foes"): Mother Agathe's whaling village
# in its endless storm. Her own storm-yellow oilskins on the men (long coats to the shin, toggles, a high collar), a
# sou'wester with its long back brim, black sea boots to the knee, weathered faces under the hat. Each figure script
# (sh_flenser, sh_whaler, sh_gull, sh_stormwife, sh_brother) builds its body here, then its own gear and weapon.
# Built on tools/blender/hookrock_kit.py (one rigid piece per bone, sculpted in the stance).
import math
import numpy as np
from hookrock_kit import *
from toon_rig import surface

COL = {'skin': (0.78, 0.55, 0.42), 'eye': (1, 1, 1), 'dark': (0.01, 0.01, 0.015), 'oil': (0.92, 0.68, 0.08), 'toggle': (0.12, 0.08, 0.05),
       'trousers': (0.08, 0.09, 0.12), 'boots': (0.02, 0.02, 0.022), 'hat': (0.88, 0.62, 0.07), 'steel': (0.6, 0.64, 0.68),
       'wood': (0.42, 0.28, 0.16), 'iron': (0.16, 0.16, 0.18), 'hair': (0.35, 0.3, 0.26), 'beard': (0.4, 0.3, 0.2), 'rope': (0.62, 0.5, 0.3)}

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

def souwester(Fg, hc, u, slot='hat', big=1.0):
    """The sou'wester: a round crown, a narrow front brim and a long sloping back brim over the neck."""
    s = fld(slot, tuple(hc + (-0.3, -0.1, -0.35)), tuple(hc + (0.3, 0.4, 0.3)))
    s.add(E(hc + (0, 0.55 * u, -0.08 * u), (1.0 * u * big, 0.8 * u, 1.0 * u * big)), 0.03)
    s.sub(E(hc + (0, 0.05 * u, -0.08 * u), (0.95 * u * big, 0.75 * u, 0.95 * u * big)), 0.01)
    s.add(E(hc + (0, 0.45 * u, -0.6 * u), (1.5 * u * big, 0.07, 1.25 * u * big)), 0.03)    # the brim, long behind
    s.sub(E(hc + (0, 0.42 * u, 1.05 * u), (1.6 * u, 0.12, 0.5 * u)), 0.02)                   # cut short over the face
    s.clip(Prim(lambda x, y, z: (hc[1] + 0.12 * u) - z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    Fg.put('head', slot, surface(s, 200))

def oilskin(Fg, SX, chest=1.0, skirt=0.62, belly=1.0, slot='oil', collar=True):
    """The oilskin coat: deep chest, dark toggles down its front, a high collar, long skirts to the shins, sleeves, hands."""
    ch = fld(slot, (-0.7, 0.8, -0.5), (0.7, 1.82, 0.5))
    ch.add(E((0, 1.33, 0.01), (0.27 * chest, 0.31, 0.2 * chest)))
    ch.add(E((0, 1.08, 0.03 * belly), (0.25 * chest, 0.2, 0.2 * chest * belly)), 0.08)
    for s in (-1, 1): ch.add(S((s * SX * 0.95, 1.52, 0), 0.11 * chest), 0.08)
    if collar: ch.add(C((0, 1.55, -0.02), (0, 1.7, -0.03), 0.13 * chest, 0.12 * chest), 0.04)
    Fg.put('chest', slot, surface(ch, 300))
    tg = fld('toggle', (-0.2, 0.9, 0.0), (0.2, 1.65, 0.4), 0.004)
    for y in (1.02, 1.16, 1.3, 1.44): tg.add(C((-0.03, y, 0.205 * chest * (belly if y < 1.15 else 1)), (0.03, y, 0.205 * chest * (belly if y < 1.15 else 1)), 0.018, 0.018), 0.0)
    Fg.put('chest', 'toggle', surface(tg, 70, 2, 1))
    sk = fld(slot, (-0.55, 0.15, -0.5), (0.55, 1.1, 0.5))
    sk.add(C((0, 1.04, 0), (0, 1.04 - skirt, -0.03), 0.24 * chest, 0.33 * chest), 0.04); sk.sub(C((0, 0.98, 0), (0, 0.98 - skirt - 0.06, -0.03), 0.195 * chest, 0.285 * chest), 0.0)
    sk.sub(BX((0, 0.6, 0.36), (0.045, 0.5, 0.15)), 0.03)   # the front opening
    Fg.put('spin', slot, surface(sk, 260))
    for s, k in ((1, 'L'), (-1, 'R')):
        sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
        a = fld_around(slot, [sh, el], 0.15); a.add(C(sh, el, 0.095 * chest, 0.08 * chest), 0.02); Fg.put('arm' + k, slot, surface(a, 80))
        b = fld_around(slot, [el, wr], 0.15); b.add(C(el, lerp(el, wr, 0.85), 0.08 * chest, 0.085 * chest), 0.02); Fg.put('elbow' + k, slot, surface(b, 70))
        h = fld_around('skin', [wr], 0.13, 0.005); h.add(E(wr + (0, -0.04, 0.0), (0.06 * chest, 0.08, 0.075)), 0.0); Fg.put('elbow' + k, 'skin', surface(h, 60))

def legs(Fg, thick=1.0, boot=1.0):
    """Dark trousers, black sea boots to the knee with a turned-down top."""
    for s, k in ((1, 'L'), (-1, 'R')):
        hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = kn + (0, -0.38, 0)
        a = fld_around('trousers', [hp, kn], 0.16); a.add(C(hp + (0, 0.05, 0), kn, 0.105 * thick, 0.085 * thick), 0.02); Fg.put('leg' + k, 'trousers', surface(a, 70))
        bo = fld_around('boots', [kn + (0, 0.1, 0), an + (0, -0.1, 0.3)], 0.17, 0.006)
        bo.add(C(kn + (0, 0.06, 0), an + (0, 0.05, 0), 0.1 * thick * boot, 0.08 * thick * boot), 0.02)
        bo.add(C(kn + (0, 0.02, 0), kn + (0, 0.1, 0), 0.115 * thick * boot, 0.12 * thick * boot), 0.01)   # the turned-down top
        bo.add(E(an + (0, -0.03, 0.08), (0.085 * boot, 0.06, 0.16 * boot)), 0.03)
        bo.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
        Fg.put('knee' + k, 'boots', surface(bo, 90))

def pole(Fg, length, back=0.4, r=0.03, slot='wood', hand='R'):
    """A long pole through a fist along +z (the weapon bone); returns (grip, tip)."""
    g = Fg.wrist(hand) + (0, -0.05, 0)
    p = fld_around(slot, [g + (0, 0, -back - 0.05), g + (0, 0, length + 0.05)], 0.06, 0.006)
    p.add(C(g + (0, 0, -back), g + (0, 0, length), r, r * 0.85), 0.0)
    Fg.put('weapon', slot, surface(p, 80, 2, 1))
    return g, g + (0, 0, length)

def flat_blade(Fg, at, half, slot='steel', k=0.0):
    """A flat blade (a spade, a hook's bill) at `at`, half sizes (x, y, z): thin across x."""
    b = fld_around(slot, [at - np.array(half) - 0.03, at + np.array(half) + 0.03], 0.03, 0.004)
    b.add(BX(at, half, min(half) * 0.8), k)
    Fg.put('weapon', slot, surface(b, 80, 2, 1))
