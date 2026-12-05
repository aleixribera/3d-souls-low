# Gust Strait's foes (pass 432; docs/story/guststrait-progress.md "Foes"): the shared body of Ostrey's customs men, on
# tools/blender/hookrock_kit.py. A head with a face big enough for the game camera under a peaked customs cap with a
# brass badge, a buttoned coat with brass buttons and a turned-up collar, arms in sleeves with white cuffs, trousers and
# boots. Each figure (gs_clerk, gs_stilt, gs_kite, gs_vane) calls these and adds what is its own.
import math
import numpy as np
from hookrock_kit import *
from toon_rig import surface

def fb(name, pts, pad, vox=0.0065): return fld_around(name, pts, pad, vox)

def half(f, n, c, keep=1):
    """Keep the side of the plane through c with normal n (game) where keep * dot > 0."""
    f.clip(Prim(lambda x, y, z, n=G(*n), c=G(*c): -keep * ((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2]), np.array((-9, -9, -9)), np.array((9, 9, 9))), 0.0)

def head(Fg, u=0.17, cap='cap', brim='dark', badge='brass', nose=1.0, glasses=False, whiskers=None, tall=1.0):
    """The head, a face (eyes, scowl, mouth) and a peaked customs cap: crown, a black brim over the eyes, a brass badge."""
    put = Fg.put
    hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb
    hc = hb + up * 0.13 + fw * 0.02
    f = fb('skin', [hc], 0.24); ey = fb('eye', [hc], 0.24, 0.004); dk = ey.copy('dark')
    f.add(E(hc, (0.86 * u, 1.0 * u * tall, 0.9 * u))); f.add(E(hc + fw * 0.2 * u - up * 0.5 * u, (0.7 * u, 0.5 * u, 0.65 * u)), 0.3 * u)
    for s in (-1, 1): f.add(E(hc + np.array((s * 0.86 * u, 0, 0)), (0.12 * u, 0.22 * u, 0.14 * u)), 0.05 * u)
    f.add(E(hc + fw * 0.92 * u - up * 0.05 * u, (0.18 * u * nose, 0.26 * u, 0.3 * u * nose)), 0.06 * u)   # the nose
    face(ey, dk, hc, u, fwd=fw, up=up, spread=0.4, size=1.5, brow=0.7, browk=1.6, grin=1.0)
    if glasses:   # round spectacles, a clerk's
        for sx in (-1, 1): dk.add(RING(hc + np.array((sx * 0.4 * u, 0.12 * u, 0)) + fw * 0.98 * u, fw, 0.26 * u, 0.035 * u), 0.0)
        dk.add(CH([hc + np.array((-0.14 * u, 0.14 * u, 0)) + fw * 1.0 * u, hc + np.array((0.14 * u, 0.14 * u, 0)) + fw * 1.0 * u], [0.03 * u, 0.03 * u]), 0.0)
    put('head', 'skin', surface(f, 220)); put('head', 'eye', surface(ey, 60, 2, 1)); put('head', 'dark', surface(dk, 110, 2, 1))
    if whiskers:   # a white walrus moustache, the harbourmaster's men copying their master
        w = fb(whiskers, [hc], 0.26, 0.005)
        m = hc + fw * 0.88 * u - up * 0.32 * u
        for s in (-1, 1): w.add(CH([m, m + np.array((s * 0.35 * u, -0.12 * u, -0.05 * u)), m + np.array((s * 0.5 * u, -0.45 * u, -0.12 * u))], [0.1 * u, 0.1 * u, 0.05 * u], 0.02), 0.03)
        put('head', whiskers, surface(w, 80))
    c = fb(cap, [hc + up * 0.8 * u], 0.3, 0.005)   # the crown: a flat-topped drum, wider at the top
    c.add(CYL(hc + up * 0.45 * u - fw * 0.05 * u, hc + up * 1.05 * u - fw * 0.08 * u, 0.98 * u), 0.04 * u)
    c.add(E(hc + up * 1.02 * u - fw * 0.06 * u, (1.08 * u, 0.18 * u, 1.1 * u)), 0.08 * u)
    put('head', cap, surface(c, 140))
    b = fb(brim, [hc + fw * u], 0.3, 0.005)   # the black brim, out over the eyes
    b.add(E(hc + up * 0.45 * u + fw * 0.75 * u, (0.85 * u, 0.06 * u, 0.55 * u)), 0.0)
    half(b, fw, hc + fw * 0.35 * u)
    b.add(RING(hc + up * 0.47 * u - fw * 0.05 * u, up, 0.97 * u, 0.06 * u), 0.02 * u)   # the band
    put('head', brim, surface(b, 90))
    g = fb(badge, [hc + fw * u], 0.2, 0.004)
    g.add(E(hc + up * 0.78 * u + fw * 0.98 * u, (0.22 * u, 0.2 * u, 0.06 * u)), 0.0)
    put('head', badge, surface(g, 40, 2, 1))
    nk = Fg.J('neck'); n = fb('skin', [nk, hb], 0.14); n.add(C(nk, hb + up * 0.03, 0.075, 0.07)); put('neck', 'skin', surface(n, 50))
    return hc, up, fw

def coat(Fg, coat='coat', trim='brass', collar=None, shirt='shirt', belly=1.0, width=1.0, skirt=0.0, buttons=5):
    """A buttoned coat: chest, a turned-up collar, brass buttons down the front, its skirts to the thigh (`skirt` m below the hips)."""
    put = Fg.put
    ch0, nk = Fg.J('chest'), Fg.J('neck')
    c1, c2 = Fg.at('chest', (0, 0.2, 0.03)), Fg.at('chest', (0, 0.45, -0.01))
    t = fb(coat, [ch0, Fg.J('armL'), Fg.J('armR'), nk], 0.26)
    t.add(E(c2, (0.27 * width, 0.2, 0.18)), 0.0); t.add(E(c1, (0.23 * width, 0.22, 0.19 * belly)), 0.1)
    for k in ('L', 'R'): t.add(S(Fg.J('arm' + k), 0.1), 0.08)
    fw = Fg.at('chest', (0, 0, 1)) - ch0; up = Fg.at('chest', (0, 1, 0)) - ch0
    put('chest', coat, surface(t, 360))
    cl = fb(collar or coat, [nk], 0.2, 0.005)   # a high collar turned up round the neck
    cl.add(CYL(nk - up * 0.05, nk + up * 0.1, 0.11), 0.02); cl.sub(CYL(nk - up * 0.2, nk + up * 0.3, 0.075), 0.0)
    half(cl, fw, nk + fw * 0.06, -1)
    put('chest', collar or coat, surface(cl, 70))
    sh = fb(shirt, [nk], 0.2, 0.005)   # the white shirt front in the collar's V
    sh.add(E(nk - up * 0.1 + fw * 0.09, (0.06, 0.08, 0.04)), 0.0)
    put('chest', shirt, surface(sh, 40))
    br = fb(trim, [ch0, nk], 0.3, 0.004)
    for i in range(buttons):
        p = Fg.at('chest', (0, 0.12 + 0.42 * i / max(1, buttons - 1), 0.2 * belly - 0.03 * i / max(1, buttons - 1)))
        br.add(S(p, 0.025), 0.0)
    put('chest', trim, surface(br, 70, 2, 1))
    sp = fb(coat, [Fg.J('spin'), Fg.J('legL'), Fg.J('legR')], 0.3 + skirt)
    s0 = Fg.J('spin')
    sp.add(E(s0 + (0, 0.04, 0.02), (0.25 * width, 0.16, 0.2 * belly)), 0.0)
    if skirt > 0:   # the coat's tails: a flat-hemmed flare, split up the front over the legs
        sp.add(CYL(s0 + (0, -skirt, -0.02), s0 + (0, 0.02, 0), 0.27 * width), 0.06)
        sp.sub(BX(s0 + (0, -skirt - 0.02, 0.2), (0.07, skirt * 0.75, 0.16), 0.02), 0.02)
        sp.sub(CYL(s0 + (0, -skirt - 0.1, -0.02), s0 + (0, 0.0, 0), 0.2 * width), 0.02)
    put('spin', coat, surface(sp, 150))
    bl = fb('dark', [s0], 0.3 * max(width, belly) + 0.08, 0.005); bl.add(RING(s0 + (0, 0.08, 0.02), (0, 1, 0), 0.25 * width, 0.03), 0.0)   # the belt
    bl.add(BX(s0 + (0, 0.08, 0.25 * belly), (0.05, 0.04, 0.02)), 0.0)
    put('spin', 'dark', surface(bl, 60))

def arms(Fg, sleeve='coat', cuff='shirt', skin='skin', r=0.075, fist=0.08):
    put = Fg.put
    for k in ('L', 'R'):
        sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k); d = (wr - el) / np.linalg.norm(wr - el)
        a = fb(sleeve, [sh, el], 0.15); a.add(C(sh, el, r * 1.15, r), 0.02); put('arm' + k, sleeve, surface(a, 70))
        b = fb(sleeve, [el, wr], 0.15); b.add(C(el, wr - d * 0.03, r, r * 0.95), 0.02); put('elbow' + k, sleeve, surface(b, 70))
        c = fb(cuff, [wr], 0.12, 0.005); c.add(RING(wr - d * 0.03, d, r * 0.95, 0.022), 0.0); put('elbow' + k, cuff, surface(c, 40, 2, 1))
        h = fb(skin, [wr], 0.14); h.add(E(wr + d * 0.06, (fist, fist, fist * 1.05)), 0.0); put('elbow' + k, skin, surface(h, 60))

def legs(Fg, trousers='trousers', boots='boots', r=0.1, stilts=None, boot_to=0.42):
    """Trousers to tall boots; with `stilts` (a slot), a long wooden stilt strapped along each shin to a block foot far
    below the boot (the game's leg bones carry it: the figure stands on the stilts)."""
    put = Fg.put
    for k in ('L', 'R'):
        hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -boot_to, 0))
        a = fb(trousers, [hp, kn], 0.16); a.add(C(hp + (0, 0.04, 0), kn, r * 1.4, r * 1.1), 0.03); put('leg' + k, trousers, surface(a, 80))
        c = fb(trousers, [kn, an], 0.15); c.add(C(kn, lerp(kn, an, 0.5), r * 1.1, r), 0.03); put('knee' + k, trousers, surface(c, 60))
        bt = fb(boots, [an, an + (0, 0, 0.25), lerp(kn, an, 0.5)], 0.14)
        bt.add(C(lerp(kn, an, 0.45), an + (0, 0.04, 0), r * 1.05, r * 0.95), 0.02); bt.add(E(an + (0, -0.02, 0.08), (0.095, 0.07, 0.17)), 0.03)
        bt.clip(Prim(lambda x, y, z, a=G(*an)[2] - 0.07: a - z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
        put('knee' + k, boots, surface(bt, 80))
