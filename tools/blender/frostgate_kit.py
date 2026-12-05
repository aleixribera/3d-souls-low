# Frostgate's foes, the shared body (pass 431; docs/story/frostgate-progress.md "Foes"): the King's navy in winter, the
# King's Blade's own colours (his night navy coat, old blood red collar and cuffs, brass), white cross-belts that read at
# the game camera, dark trousers, black boots, a round face with big eyes under a hat of the figure's own. Each figure
# script (fg_marine, fg_drummer, fg_skater, fg_drummajor) builds its body here, then its own hat, gear and weapon.
# Built on tools/blender/hookrock_kit.py (one rigid piece per bone, sculpted in the stance).
import math
import numpy as np
from hookrock_kit import *
from toon_rig import surface

COL = {'skin': (0.92, 0.7, 0.55), 'eye': (1, 1, 1), 'dark': (0.01, 0.01, 0.015), 'coat': (0.07, 0.1, 0.32), 'red': (0.55, 0.06, 0.06),
       'belt': (0.95, 0.95, 0.92), 'trousers': (0.05, 0.06, 0.12), 'boots': (0.02, 0.018, 0.02), 'brass': (0.88, 0.68, 0.25),
       'hat': (0.03, 0.035, 0.06), 'steel': (0.72, 0.76, 0.82), 'wood': (0.4, 0.24, 0.12), 'shield': (0.1, 0.16, 0.5), 'hair': (0.25, 0.15, 0.08)}

def head(Fg, u=0.13, hc=(0, 1.8, 0.02), cheeks=1.0, nose=1.0, scowl=0.5, grin=1.0):
    """A round face, big readable eyes under ink brows, a small nose, a mouth; ears. Returns its centre."""
    hc = np.array(hc, float)
    f = fld('skin', tuple(hc - 0.25), tuple(hc + 0.25)); ey = fld('eye', tuple(hc - 0.25), tuple(hc + 0.25), 0.004); dk = ey.copy('dark')
    f.add(E(hc, (0.9 * u, 1.0 * u, 0.92 * u)))
    f.add(E(hc + (0, -0.45 * u, 0.18 * u), (0.62 * u * cheeks, 0.55 * u, 0.62 * u)), 0.3 * u)          # cheeks and chin
    f.add(E(hc + (0, -0.05 * u, 0.95 * u), (0.16 * u * nose, 0.2 * u * nose, 0.16 * u * nose)), 0.06 * u)   # the nose
    for s in (-1, 1): f.add(E(hc + (s * 0.9 * u, -0.05 * u, 0), (0.12 * u, 0.2 * u, 0.12 * u)), 0.05 * u)
    face(ey, dk, hc, u, spread=0.36, size=1.2, brow=scowl, browk=1.2, grin=grin)
    Fg.put('head', 'skin', surface(f, 240)); Fg.put('head', 'eye', surface(ey, 60, 2, 1)); Fg.put('head', 'dark', surface(dk, 110, 2, 1))
    n = fld('skin', tuple(hc + (-0.1, -0.35, -0.1)), tuple(hc + (0.1, -0.05, 0.1))); n.add(C(hc + (0, -0.33, -0.01), hc + (0, -0.1, 0), 0.075, 0.07))
    Fg.put('neck', 'skin', surface(n, 50))
    return hc

def coat(Fg, SX, chest=1.0, skirt=0.42, belly=1.0, collar_y=1.62, belts=True):
    """The navy coat: a deep chest, a red standing collar, two rows of brass buttons, white cross-belts over it; short
    skirts to the thigh; sleeves with red cuffs; hands."""
    ch = fld('coat', (-0.6, 0.85, -0.42), (0.6, 1.78, 0.42))
    ch.add(E((0, 1.33, 0.01), (0.26 * chest, 0.3, 0.19 * chest)))
    ch.add(E((0, 1.08, 0.02 * belly), (0.23 * chest, 0.18, 0.18 * chest * belly)), 0.08)
    for s in (-1, 1): ch.add(S((s * SX * 0.95, 1.52, 0), 0.1 * chest), 0.08)
    Fg.put('chest', 'coat', surface(ch, 300))
    rd = fld('red', (-0.3, 1.35, -0.25), (0.3, 1.8, 0.3), 0.005)
    rd.add(C((0, collar_y - 0.06, -0.02), (0, collar_y + 0.07, -0.02), 0.115, 0.12), 0.02); rd.sub(C((0, collar_y - 0.1, 0.0), (0, collar_y + 0.12, 0.0), 0.085, 0.09), 0.0)
    rd.sub(BX((0, collar_y + 0.02, 0.13), (0.045, 0.1, 0.06)), 0.01)
    Fg.put('chest', 'red', surface(rd, 90))
    bt = fld('brass', (-0.2, 0.95, 0.0), (0.2, 1.6, 0.35), 0.004)
    for y in (1.06, 1.18, 1.3, 1.42):
        for x in (-0.08, 0.08): bt.add(S((x * chest, y, (0.19 if y > 1.15 else 0.2 * belly) * chest), 0.024))
    Fg.put('chest', 'brass', surface(bt, 70, 2, 1))
    if belts:   # the white cross-belts, shoulder to opposite hip, front and back: the navy's X, read from afar
        bl = fld('belt', (-0.45, 0.85, -0.35), (0.45, 1.7, 0.35), 0.005)
        for s in (-1, 1):
            for zs in (1, -1):
                pts = [(s * SX * 0.85, 1.56, zs * 0.03), (s * 0.12, 1.36, zs * 0.2 * chest), (-s * 0.1, 1.14, zs * 0.205 * chest * (belly if zs > 0 else 1)), (-s * 0.22 * chest, 0.98, zs * 0.12)]
                bl.add(CH(pts, [0.03, 0.03, 0.03, 0.03], 0.0), 0.0)
        bl.add(CYL((0, 0.96, 0.0), (0, 1.03, 0.0), 0.245 * chest), 0.0); bl.sub(CYL((0, 0.94, 0.0), (0, 1.05, 0.0), 0.215 * chest), 0.0)   # the waist belt
        Fg.put('chest', 'belt', surface(bl, 160, 2, 1))
        pl = fld('brass', (-0.1, 1.15, 0.1), (0.1, 1.35, 0.35), 0.004); pl.add(BX((0, 1.25, 0.215 * chest), (0.05, 0.05, 0.015), 0.01))   # the crossing plate
        Fg.put('chest', 'brass', surface(pl, 30, 2, 1))
    sk = fld('coat', (-0.5, 0.3, -0.45), (0.5, 1.1, 0.45))
    sk.add(C((0, 1.04, 0), (0, 1.04 - skirt, -0.04), 0.23 * chest, 0.3 * chest), 0.04); sk.sub(C((0, 0.98, 0), (0, 0.98 - skirt - 0.06, -0.04), 0.185 * chest, 0.255 * chest), 0.0)   # walls thick enough that smoothing never folds them through each other
    sk.sub(BX((0, 0.7, 0.32), (0.07, 0.4, 0.15)), 0.03)   # cut away in front, tails behind
    Fg.put('spin', 'coat', surface(sk, 260))
    for s, k in ((1, 'L'), (-1, 'R')):
        sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
        a = fld_around('coat', [sh, el], 0.14); a.add(C(sh, el, 0.085 * chest, 0.07 * chest), 0.02); Fg.put('arm' + k, 'coat', surface(a, 80))
        b = fld_around('coat', [el, wr], 0.14); b.add(C(el, lerp(el, wr, 0.7), 0.07 * chest, 0.065 * chest), 0.02); Fg.put('elbow' + k, 'coat', surface(b, 70))
        c = fld_around('red', [lerp(el, wr, 0.6), wr], 0.12, 0.005); c.add(C(lerp(el, wr, 0.62), lerp(el, wr, 0.9), 0.08 * chest, 0.082 * chest), 0.01); Fg.put('elbow' + k, 'red', surface(c, 50))
        h = fld_around('skin', [wr], 0.12, 0.005); h.add(E(wr + (0, -0.04, 0.0), (0.055, 0.075, 0.07)), 0.0); Fg.put('elbow' + k, 'skin', surface(h, 60))

def legs(Fg, thick=1.0, boot=1.0, blades=False):
    """Dark trousers, black boots to the knee; `blades`: a skate's steel runner under each boot."""
    for s, k in ((1, 'L'), (-1, 'R')):
        hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = kn + (0, -0.38, 0)
        a = fld_around('trousers', [hp, kn], 0.15); a.add(C(hp + (0, 0.05, 0), kn, 0.1 * thick, 0.08 * thick), 0.02); Fg.put('leg' + k, 'trousers', surface(a, 70))
        bo = fld_around('boots', [kn, an + (0, -0.1, 0.3)], 0.15, 0.006)
        bo.add(C(kn + (0, 0.04, 0), an + (0, 0.05, 0), 0.085 * thick * boot, 0.07 * thick * boot), 0.02)
        bo.add(E(an + (0, -0.03, 0.08), (0.075 * boot, 0.055, 0.15 * boot)), 0.03)
        bo.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
        Fg.put('knee' + k, 'boots', surface(bo, 90))
        if blades:
            # the runner just under the sole, so the skater stands on it on the floor (its foot, not his boot, on the ice)
            bd = fld_around('steel', [an + (0, -0.15, -0.15), an + (0, 0.0, 0.4)], 0.06, 0.004)
            bd.add(BX(an + (0, -0.085, 0.08), (0.012, 0.022, 0.2), 0.008), 0.0)
            bd.add(CH([an + (0, -0.1, 0.27), an + (0, -0.07, 0.32), an + (0, -0.03, 0.31)], [0.012, 0.012, 0.012], 0.0), 0.0)   # the runner's curled toe
            for zz in (-0.04, 0.16): bd.add(C(an + (0, -0.085, zz), an + (0, -0.04, zz), 0.012, 0.012), 0.0)   # its posts to the sole
            Fg.put('knee' + k, 'steel', surface(bd, 60, 2, 1))

def cutlass(Fg, scale=1.0):
    """A navy cutlass through the right fist along +z: a brass bowl guard, a broad curved blade."""
    wr = Fg.wrist('R'); g = wr + (0, -0.05, 0)
    pts = [g + (0, 0, 0.12), g + (0, 0.02, 0.4 * scale), g + (0, 0.06, 0.65 * scale), g + (0, 0.11, 0.84 * scale)]
    blade = fld_around('steel', [g, g + (0, 0.1, 0.9 * scale)], 0.12, 0.004)
    blade.add(CH([p + (0, -0.02, 0) for p in pts], [0.05, 0.055, 0.045, 0.01], 0.0), 0.0)   # the broad blade, its edge down
    gx = float(G(*g)[0])
    blade.clip(Prim(lambda x, y, z: np.abs(x - gx) - 0.011, np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.004)   # flat: a blade, not a rod
    Fg.put('weapon', 'steel', surface(blade, 110, 2, 1))
    gd = fld_around('brass', [g + (0, 0, -0.12), g + (0, 0, 0.14)], 0.12, 0.004)
    gd.add(E(g + (0, 0.0, 0.1), (0.07, 0.07, 0.03)), 0.0); gd.sub(E(g + (0, 0.0, 0.07), (0.06, 0.06, 0.03)), 0.0)   # the bowl
    gd.add(C(g + (0, 0, 0.1), g + (0, 0, -0.12), 0.022, 0.025), 0.0)   # the grip
    gd.add(S(g + (0, 0, -0.13), 0.03), 0.0)
    Fg.put('weapon', 'brass', surface(gd, 80, 2, 1))

def round_shield(Fg, R=0.36):
    """A round navy shield on the left forearm, faced out before him: a gold rim, a brass boss, a white anchor."""
    el, wr = Fg.J('elbowL'), Fg.wrist('L'); c = lerp(el, wr, 0.55) + (0.0, 0.0, 0.12)
    ax = np.array((0, 0, 1.0))
    sh = fld_around('shield', [c + (-R, -R, -0.06), c + (R, R, 0.1)], 0.04, 0.006)
    sh.add(CYL(c, c + ax * 0.05, R), 0.01); sh.add(E(c + ax * 0.04, (R * 0.95, R * 0.95, 0.06)), 0.02)
    Fg.put('elbowL', 'shield', surface(sh, 150, 2, 1))
    rim = fld_around('brass', [c + (-R, -R, -0.05), c + (R, R, 0.15)], 0.05, 0.005)
    rim.add(RING(c + ax * 0.04, ax, R, 0.028), 0.0); rim.add(S(c + ax * 0.1, 0.075), 0.01)
    Fg.put('elbowL', 'brass', surface(rim, 140, 2, 1))
    an = fld_around('belt', [c + (-R, -R, 0.0), c + (R, R, 0.15)], 0.02, 0.004)   # a white anchor on its face
    z = 0.09; an.add(C(c + (0, 0.22 * R / 0.36, z), c + (0, -0.2 * R / 0.36, z), 0.018, 0.018), 0.0)
    an.add(C(c + (-0.1, 0.12, z), c + (0.1, 0.12, z), 0.016, 0.016), 0.0)
    an.add(CH([c + (-0.15, -0.08, z), c + (-0.08, -0.19, z), c + (0, -0.21, z), c + (0.08, -0.19, z), c + (0.15, -0.08, z)], [0.016] * 5, 0.0), 0.0)
    Fg.put('elbowL', 'belt', surface(an, 70, 2, 1))
