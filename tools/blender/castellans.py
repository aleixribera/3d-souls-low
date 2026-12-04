# Hale and Harrow, the salvage sisters of Brassdeep (STORY.md 13; the boss rework, pass 299): twin sisters who split one
# diving suit. Hale wears the suit: a hulking, corroded brass helmet with one barred porthole and two eyes burning in its
# dark, a bolted corselet hung with lead weights, patched orange canvas, an air hose looped to her back, barnacles; she
# swings a salvage axe (a broad crescent blade, a gaff hook on its back, a lead weight on its butt). Harrow wears her own
# clothes and the suit's lead boots: a wild red mane and braid, a manic grin, a torn teal shirt, patched navy canvas,
# a belt of diving weights, chain wound round her fists and lead knuckle blocks, and the huge lead boots.
# When one falls the other puts on the whole suit: Hale carries the lead boots hidden (`pairLead`, `pairBrass`); Harrow
# carries the helmet, corselet and axe hidden (`helm*`, `haft`, `axe`). Both from this one script, one Rig:
# pieces named castellans:<sister>_<bone>__<slot> (js/data/bosses/castellans.js picks them per model).
# Built at rig scale 1 (game draws them at 1.75x); rest pose upright, arms hanging; bones as js/rig.js at scale 1:
# spin y .95, chest 1.0, neck 1.62, head 1.69; shoulders x +-.38 y 1.55, elbows 1.25, wrists .95; hips +-.15 y .9.
# The axe on the weapon bone: its haft through the right fist along +z (forward), the blade on its -y side (down at
# rest), as the old castellan axe, so every key pose and hitbox holds.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- castellans --export; node tools/pack-baked.cjs castellans
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon, toon_rig): importlib.reload(m)
from sdf_sculpt import Grid, Field, v3, nrm, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim
from toon import Body, lerp, smooth_rows
from toon_rig import P, Rig, surface, cut, band, decimate
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
BRASS = (0.95, 0.62, 0.12); VERD = (0.18, 0.72, 0.62); LEAD = (0.22, 0.24, 0.28)
COL = {'brass': BRASS, 'verd': VERD, 'glass': (0.02, 0.06, 0.06), 'glow': (0.7, 1.0, 0.55), 'shell': (0.92, 0.9, 0.82),
       'canvas': (0.95, 0.45, 0.08), 'patch': (0.62, 0.22, 0.05), 'lead': LEAD, 'hose': (0.08, 0.07, 0.07), 'glove': (0.2, 0.1, 0.05),
       'boots': (0.12, 0.07, 0.04), 'steel': (0.88, 0.9, 0.92), 'haft': (0.3, 0.16, 0.07), 'chain': (0.4, 0.42, 0.46),
       'face': (0.96, 0.74, 0.6), 'skin': (0.96, 0.74, 0.6), 'eye': (1, 1, 1), 'dark': (0.03, 0.01, 0.01), 'hair': (0.95, 0.3, 0.06),
       'shirt': (0.1, 0.62, 0.62), 'trousers': (0.1, 0.12, 0.3),
       'pairLead': LEAD, 'pairBrass': BRASS, 'helmBrass': BRASS, 'helmVerd': VERD, 'helmGlass': (0.02, 0.06, 0.06), 'helmGlow': (0.7, 1.0, 0.55),
       'helmLead': LEAD, 'helmShell': (0.92, 0.9, 0.82), 'helmAxe': (0.88, 0.9, 0.92)}
R = Rig('castellans:', COL)
SX, EL, FY = 0.38, 1.25, 0.93
FWD = (0, -1, 0)   # Blender's forward (game +z)
def Wv(p): return tuple(float(x) for x in p)
def small(name, lo, hi, vox=0.004):
    a, b = P(*lo), P(*hi)
    return Field(Grid(np.minimum(a, b), np.maximum(a, b), vox), name)

def body(hand, stance, arms_out=0.0):
    return Body(dict(h=1.95, head=0.075, neck=0.03, hy=0.0, legs=0.46, shz=0.795, sw=0.17, chest=0.15, waist=0.11, hips=0.11, depth=0.75,
                     hand=hand, limb=0.95, fore=1.05, leg_r=0.85,
                     arms={'r': dict(el=P(-SX - arms_out, EL, 0.0), fist=P(-SX - arms_out * 1.4, FY, 0.0), a=FWD),
                           'l': dict(el=P(SX + arms_out, EL, 0.0), fist=P(SX + arms_out * 1.4, FY, 0.0), a=FWD)},
                     stance=stance, feet={'r': P(-0.16, 0.06, 0.0), 'l': P(0.16, 0.06, 0.0)}), extra=(0.2, 0.2, 0, 0.2, 0.2, 0.25))

def put(sis, bone, slot, ob): R.put(f'{sis}_{bone}', slot, ob)

# ==== the helmet and corselet (Hale's, and Harrow's hidden copy) ==========================================================
HC = P(0, 1.73, 0.03); HR = 0.255
def helmet(sis, B, pre=''):
    S = lambda n: (pre + n[0].upper() + n[1:]) if pre else n
    g = small('helm', (-0.42, 1.38, -0.42), (0.42, 2.12, 0.42), 0.0045)
    g.add(sphere(HC, HR))
    g.add(ellipsoid(HC + v3((0, 0, -0.1)), (HR * 0.9, HR * 0.95, HR * 0.6)), 0.05)   # it widens into the neck ring
    for sx in (-1, 1): g.add(ellipsoid(HC + v3((sx * 0.1, 0.05, -0.02)), (0.12, 0.17, 0.16)), 0.06)   # a lumpy, beaten dome, not a ball
    g.sub(sphere(HC + v3((0, -HR - 0.02, 0.0)), 0.12), 0.015)   # the front port's socket
    for sx in (-1, 1): g.sub(sphere(HC + v3((sx * (HR + 0.02), -0.02, 0.0)), 0.075), 0.01)
    put(sis, 'head', S('brass'), surface(g, 1500))
    # the front port: a heavy ring, dark glass, three bars, and the two eyes in the dark
    c = HC + v3((0, -HR + 0.045, 0.0))
    put(sis, 'head', S('brass'), TP.revolve(S('brass'), [(0.095, -0.02), (0.13, -0.01), (0.135, 0.025), (0.12, 0.045), (0.095, 0.04), (0.095, -0.02)], c=Wv(c), axis=FWD, seg=32, subd=1))
    put(sis, 'head', S('glass'), TP.revolve(S('glass'), [(0.0, 0.012), (0.06, 0.01), (0.1, 0.0), (0.1, -0.03), (0.0, -0.03)], c=Wv(c), axis=FWD, seg=28, subd=1))
    for xo in (-0.05, 0.0, 0.05):
        put(sis, 'head', S('brass'), TP.tube(S('brass'), [Wv(c + v3((xo, -0.03, 0.105))), Wv(c + v3((xo, -0.05, 0.0))), Wv(c + v3((xo, -0.03, -0.105)))], [0.014, 0.016, 0.014], seg=8, subd=0))
    for sx in (-1, 1):   # the eyes: two hard slits burning low in the dark glass, angled down to the middle
        e = small('eye', (-0.15, 1.6, 0.2), (0.15, 1.85, 0.4), 0.0025)
        e.add(ellipsoid(c + v3((sx * 0.032, -0.016, 0.01)), (0.026, 0.008, 0.011), None), 0.0)
        put(sis, 'head', S('glow'), surface(e, 80, 2, 1))
    for sx in (-1, 1):   # side ports, smaller, barred with a cross
        cs = HC + v3((sx * (HR - 0.03), -0.02, 0.0)); ax = (sx, 0, 0)
        put(sis, 'head', S('brass'), TP.revolve(S('brass'), [(0.06, -0.01), (0.085, 0.0), (0.085, 0.03), (0.06, 0.03), (0.06, -0.01)], c=Wv(cs), axis=ax, seg=24, subd=1))
        put(sis, 'head', S('glass'), TP.revolve(S('glass'), [(0.0, 0.0), (0.062, 0.0), (0.062, -0.02), (0.0, -0.02)], c=Wv(cs), axis=ax, seg=20, subd=0))
        put(sis, 'head', S('brass'), TP.tube(S('brass'), [Wv(cs + v3((sx * 0.03, 0, 0.065))), Wv(cs + v3((sx * 0.035, 0, -0.065)))], [0.011, 0.011], seg=6, subd=0))
    # the valve on top and the air hose's elbow at the back
    put(sis, 'head', S('brass'), TP.tube(S('brass'), [Wv(HC + v3((0, 0.02, HR - 0.02))), Wv(HC + v3((0, 0.03, HR + 0.06)))], [0.04, 0.035], seg=12, subd=1))
    put(sis, 'head', S('brass'), TP.revolve(S('brass'), [(0.0, 0.0), (0.07, 0.0), (0.075, 0.02), (0.0, 0.025)], c=Wv(HC + v3((0, 0.03, HR + 0.06))), axis=(0, 0, 1), seg=8, subd=0))
    put(sis, 'head', S('brass'), TP.tube(S('brass'), [Wv(HC + v3((0, HR - 0.03, 0.06))), Wv(HC + v3((0, HR + 0.07, 0.04))), Wv(HC + v3((0, HR + 0.1, -0.04)))], [0.042, 0.04, 0.038], seg=12, subd=1))
    # corrosion: verdigris crusts and barnacles over the dome
    vg = small('verd', (-0.42, 1.38, -0.42), (0.42, 2.12, 0.42), 0.0045)
    rng = np.random.default_rng(13 if not pre else 31)
    for _ in range(11):
        th, ph = rng.uniform(0.2, 2.3), rng.uniform(0, math.tau)
        d = v3((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)))
        if d[1] < -0.55 and abs(d[2]) < 0.5: continue   # keep the face port clear
        vg.add(ellipsoid(HC + d * (HR - 0.004), (rng.uniform(0.045, 0.08),) * 2 + (0.018,), None), 0.02)
    put(sis, 'head', S('verd'), surface(vg, 500))
    for _ in range(9):
        th, ph = rng.uniform(0.3, 2.0), rng.uniform(0, math.tau)
        d = v3((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)))
        if d[1] < -0.5: continue
        p0 = HC + d * (HR - 0.005); r0 = rng.uniform(0.016, 0.026)
        put(sis, 'head', S('shell'), TP.revolve(S('shell'), [(0.0, 0.0), (r0, 0.0), (r0 * 0.7, r0 * 1.1), (r0 * 0.35, r0 * 1.3), (0.0, r0 * 1.0)], c=Wv(p0), axis=Wv(d), seg=8, subd=0))
    # the corselet over the shoulders: a broad bolted breastplate, the helmet's collar, lead weights front and back
    cr = small('cors', (-0.62, 1.15, -0.45), (0.62, 1.78, 0.45), 0.005)
    cr.add(ellipsoid(P(0, 1.47, 0.0), (0.44, 0.3, 0.21)))   # a domed yoke that drops over the shoulders, not a flat brim
    for sx in (-1, 1): cr.add(ellipsoid(P(sx * 0.34, 1.48, 0.0), (0.16, 0.16, 0.2)), 0.08)   # shoulder pauldrons
    cr.add(cone(P(0, 1.55, 0.0), P(0, 1.68, 0.0), 0.2, 0.19), 0.03)
    cr.clip(Prim(lambda x, y, z: (1.3 + 0.12 * (np.abs(x) / 0.5) ** 2) - z, P(-1, 1.0, 1), P(1, 2, -1)), 0.02)
    put(sis, 'chest', S('brass'), surface(cr, 1100))
    for i in range(14):   # the bolt ring round its rim
        a = math.tau * i / 14; p0 = P(0.4 * math.sin(a), 1.34 + 0.1 * math.sin(a) ** 2, 0.29 * math.cos(a))
        put(sis, 'chest', S('brass'), TP.revolve(S('brass'), [(0.0, 0.0), (0.028, 0.0), (0.024, 0.02), (0.0, 0.026)], c=Wv(p0), axis=(math.sin(a), -math.cos(a), 0.4), seg=6, subd=0))
    for zf in (1, -1):   # lead weights: a big heart-shaped slab on the chest and on the back
        wl = small('wt', (-0.3, 0.95, -0.5), (0.3, 1.5, 0.5), 0.004)
        z0 = 0.27 * zf
        wl.add(rbox(P(0, 1.2, z0), (0.17, 0.12, 0.035), None, rad=0.03))
        for sx in (-1, 1): wl.add(sphere(P(sx * 0.09, 1.3, z0), 0.1), 0.03)
        wl.clip(Prim(lambda x, y, z, zf=zf: np.abs(y + zf * 0.27) - 0.045, P(-1, 0.9, 1), P(1, 1.6, -1)), 0.01)
        put(sis, 'chest', S('lead'), surface(wl, 420))
        for sx in (-1, 1):
            put(sis, 'chest', S('brass'), TP.tube(S('brass'), [Wv(P(sx * 0.12, 1.4, z0 * 1.12)), Wv(P(sx * 0.14, 1.48, z0 * 1.15))], [0.02, 0.02], seg=6, subd=0))
    for _ in range(5):   # barnacles on the shoulders
        sx = rng.choice((-1, 1)); p0 = P(sx * rng.uniform(0.25, 0.42), 1.56, rng.uniform(-0.15, 0.1)); r0 = rng.uniform(0.02, 0.03)
        put(sis, 'chest', S('shell'), TP.revolve(S('shell'), [(0.0, 0.0), (r0, 0.0), (r0 * 0.7, r0 * 1.1), (r0 * 0.35, r0 * 1.3), (0.0, r0 * 1.0)], c=Wv(p0), axis=(sx * 0.4, 0, 1), seg=8, subd=0))

# ==== the axe (Hale's, and Harrow's hidden copy) ==========================================================================
def axe(sis, B, pre=''):
    S = lambda n: (pre + n[0].upper() + n[1:]) if pre else n
    c, a, fd, palm = B.grip['r']; c = v3(c); a = v3(a); dn = v3((0, 0, -1))
    hs, he = c - a * 0.32, c + a * 1.5
    put(sis, 'weapon', 'haft', TP.tube('haft', [Wv(hs), Wv(c), Wv(c + a * 0.8), Wv(he)], [0.028, 0.027, 0.026, 0.026], seg=10, subd=1))
    for t in (-0.15, 0.55, 1.12):   # brass bands
        put(sis, 'weapon', S('brass'), TP.tube(S('brass'), [Wv(c + a * (t - 0.02)), Wv(c + a * (t + 0.02))], [0.034, 0.034], seg=10, subd=0))
    put(sis, 'weapon', S('lead'), TP.revolve(S('lead'), [(0.0, 0.0), (0.05, 0.0), (0.062, 0.05), (0.05, 0.1), (0.0, 0.1)], c=Wv(hs - a * 0.07), axis=Wv(a), seg=12, subd=1))   # the butt weight
    # the head: a broad crescent blade under the haft, its beard hooked back toward the hand; a gaff hook above
    import bmesh
    bm = bmesh.new(); x0 = c + a * 1.28
    outline = [(0.02, -0.04), (0.14, -0.1), (0.3, -0.2), (0.46, -0.24), (0.56, -0.16), (0.6, 0.0), (0.6, 0.18), (0.56, 0.34), (0.48, 0.5),
               (0.4, 0.46), (0.34, 0.33), (0.26, 0.22), (0.14, 0.17), (0.02, 0.15)]   # (down, along) from the socket: a crescent, its beard hooked back to a point
    vs = [bm.verts.new(Wv(x0 + dn * d + a * (t - 0.15))) for d, t in outline]
    bm.faces.new(vs)
    sl_ = S('axe') if pre else 'steel'
    put(sis, 'weapon', sl_, TP.mesh_from(bm, sl_, thick=0.024, subd=0))
    put(sis, 'weapon', S('lead'), TP.tube(S('lead'), [Wv(x0 - a * 0.16), Wv(x0 + a * 0.22)], [0.05, 0.05], seg=10, subd=1))   # the socket
    hk = [x0 + a * 0.02 - dn * 0.04, x0 + a * 0.0 - dn * 0.2, x0 - a * 0.1 - dn * 0.3, x0 - a * 0.22 - dn * 0.27, x0 - a * 0.25 - dn * 0.2]
    put(sis, 'weapon', S('lead'), TP.tube(S('lead'), [Wv(p) for p in hk], [0.032, 0.028, 0.022, 0.015, 0.004], seg=8, subd=1))   # the gaff hook on its back
    put(sis, 'weapon', S('lead'), TP.tube(S('lead'), [Wv(he - a * 0.02), Wv(he + a * 0.16)], [0.03, 0.004], seg=8, subd=1))   # the top spike

# ==== HALE: the suit ======================================================================================================
B = body(1.45, 0.08, 0.02)
h = B.h
BELT = 0.98
tor = B.field('torsoC'); B.torso(tor, 0.05); tor.add(ellipsoid(P(0, 1.1, -0.04), (0.3, 0.25, 0.24)), 0.12)
tor.add(ellipse_loft(smooth_rows([(0.68, 0.24, 0.2, 0.0), (0.82, 0.25, 0.21, 0.0), (0.95, 0.24, 0.2, 0.0)]), (P(-1, 0.66, 1), P(1, 1.0, -1))), 0.04)   # the canvas skirt over the hips
tob = surface(tor, 2600, 12, 8); up, down = cut(tob, P(0, BELT, 0), (0, 0, 1))
put('hale', 'chest', 'canvas', up); put('hale', 'spin', 'canvas', down)
# patches: darker canvas squares stitched over the belly, a hip and a shoulder
pt2 = small('patch', (-0.5, 0.6, -0.5), (0.5, 1.6, 0.5), 0.004)
# a patch is the suit's own surface, a hair proud, inside a square
pts_ = [(0.1, 1.05, 1, 0.09, 0.08), (-0.14, 0.8, 1, 0.08, 0.07), (0.16, 1.3, -1, 0.1, 0.1), (-0.22, 0.9, -1, 0.07, 0.09)]
for (x, y, zf, w, hh) in pts_:
    hp = None
    from mathutils import Vector
    for o in (R.parts.get(('hale_chest', 'canvas'), []) + R.parts.get(('hale_spin', 'canvas'), [])):
        ok, loc, nor, _ = o.ray_cast(Vector(Wv(P(x, y, zf * 0.8))), Vector((0, zf, 0)))
        if ok: hp = (np.array(loc), np.array(nor)); break
    if hp is None: continue
    pt2.add(rbox(hp[0], (w, 0.012, hh), None, rad=0.012))
put('hale', 'chest', 'patch', surface(pt2, 300, 4, 2))
for k, side, bn in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = B.field('sleeve' + k); B.arm(sl, k, 0.04, to=0.7)
    sl.add(sphere(B.sh[k] - v3((0, 0, 0.03)), 0.13), 0.06)
    so = surface(sl, 700); so2 = so.copy(); so2.data = so.data.copy(); bpy.context.scene.collection.objects.link(so2)
    upo, _ = cut(so, P(side * SX, EL, 0), (0, 0, 1)); _, dno = cut(so2, P(side * SX, EL + 0.06, 0), (0, 0, 1))
    put('hale', 'arm' + bn, 'canvas', upo); put('hale', 'elbow' + bn, 'canvas', dno)
    gl = B.field('glove' + k); B.arm(gl, k, 0.0, upper=False); B.fist(gl, k)
    gl.clip(Prim(lambda x, y, z: z - (EL - 0.17), P(-1, 0, 1), P(1, 3, -1)))
    put('hale', 'elbow' + bn, 'glove', surface(gl, 500))
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    cf = B.field('cuff' + k); cf.add(cone(lerp(el, fs, 0.55), lerp(el, fs, 0.72), 0.07, 0.078), 0.01)   # a brass wrist ring
    put('hale', 'elbow' + bn, 'brass', surface(cf, 220))
    th = B.field('thigh' + k); B.leg(th, k, 0.035, to=0.55)
    put('hale', 'leg' + bn, 'canvas', surface(th, 500))
    bo = B.field('boot' + k); B.boot(bo, k, top=0.9, size=1.35, cuff=0.02)
    put('hale', 'knee' + bn, 'boots', surface(bo, 520))
    # hidden: Harrow's lead boots, put on in the whole phase
    lb = B.field('lead' + k); B.boot(lb, k, top=1.0, size=1.45, cuff=0.03)
    an = B.ank[k]; lb.add(rbox(an + v3((0, -0.05, -0.08)), (0.11, 0.2, 0.05), None, rad=0.03), 0.02)   # the thick lead sole
    lb.clip(Prim(lambda x, y, z: -z, v3((-9, -9, -9)), v3((9, 9, 9))))
    put('hale', 'knee' + bn, 'pairLead', surface(lb, 700))
    tc = B.field('toe' + k); tc.add(ellipsoid(an + v3((0, -0.17, -0.06)), (0.1, 0.08, 0.06)), 0.0); tc.clip(Prim(lambda x, y, z: -z, v3((-9, -9, -9)), v3((9, 9, 9))))
    put('hale', 'knee' + bn, 'pairBrass', surface(tc, 200))
helmet('hale', B)
# the air hose: from the helmet's back down over the left shoulder to the back weight, brass bands along it
hose = [P(0, 1.96, -0.25), P(0.1, 1.82, -0.36), P(0.25, 1.5, -0.38), P(0.3, 1.25, -0.36), P(0.18, 1.05, -0.33), P(0.05, 1.2, -0.31)]
put('hale', 'chest', 'hose', TP.tube('hose', [Wv(p) for p in hose], [0.04] * len(hose), seg=10, subd=1))
for i in (1, 3):
    q = lerp(hose[i], hose[i + 1], 0.5); put('hale', 'chest', 'brass', TP.tube('brass', [Wv(q - v3((0, 0, 0.02))), Wv(q + v3((0, 0, 0.02)))], [0.05, 0.05], seg=10, subd=0))
# a salvage belt: a heavy strap, a hook and a coil of chain hanging at her hip
bl = B.field('belt'); brows = B.torso_rows(0.07); bl.add(band(brows, BELT - 0.02, 0.04))
put('hale', 'spin', 'glove', surface(bl, 500))
ch = []
for i in range(9):
    t = i / 8; ch.append(P(-0.3 - 0.03 * math.sin(t * 6), 0.9 - 0.42 * t, 0.05 + 0.08 * math.sin(t * 3.1)))
for i in range(len(ch) - 1):
    q = lerp(ch[i], ch[i + 1], 0.5)
    put('hale', 'spin', 'lead', TP.revolve('lead', [(0.03, -0.01), (0.04, 0.0), (0.03, 0.01), (0.02, 0.0), (0.03, -0.01)], c=Wv(q), axis=Wv(nrm(ch[i + 1] - ch[i]) + v3((0.6 * (i % 2), 0, 0))), seg=8, subd=0))
put('hale', 'spin', 'lead', TP.tube('lead', [Wv(ch[-1]), Wv(ch[-1] + v3((0, 0, -0.08))), Wv(ch[-1] + v3((0, -0.06, -0.12))), Wv(ch[-1] + v3((0, -0.08, -0.06)))], [0.025, 0.022, 0.016, 0.004], seg=8, subd=1))
axe('hale', B)

# ==== HARROW: her own clothes and the lead boots ==========================================================================
B = body(1.6, 0.085, 0.04)
B.head(dict(open=0.75, grin=0.9, brow=0.55, browh=1.0, eye=0.9, nose=1.05, gaze=(0.0, -0.02), jaw=0.95, ears=0.7, chin=0.5, squint=0.4))
u = B.rh; hz = B.hz; hy = B.hy
put('harrow', 'head', 'face', surface(B.F['skin'], 700))
put('harrow', 'head', 'eye', surface(B.F['eye'], 140, 2, 1)); put('harrow', 'head', 'dark', surface(B.F['dark'], 300, 2, 1))
hair = B.field('hair')
hair.add(ellipsoid(v3((0, 0.16 * u + hy, hz + 0.25 * u)), (1.0 * u, 0.95 * u, 0.85 * u)), 0.1 * u)
hair.sub(ellipsoid(v3((0, -1.05 * u + hy, hz - 0.35 * u)), (0.85 * u, 0.6 * u, 0.95 * u)), 0.12 * u)   # her face clear
rng = np.random.default_rng(7)
for i in range(14):   # a wild mane: thick locks swept back and out, wet and heavy
    az = -150 + 300 * i / 13; a_ = math.radians(az + rng.uniform(-8, 8))
    base = v3((math.sin(a_) * 0.75 * u, math.cos(a_) * 0.55 * u + hy + 0.15 * u, hz + 0.55 * u))
    d = nrm(v3((math.sin(a_) * 0.9, abs(math.cos(a_)) * 0.8 + 0.4, -0.5)))
    L = rng.uniform(1.4, 2.2) * u
    hair.add(chain([base, base + d * L * 0.5 + v3((0, 0, -0.2 * u)), base + d * L - v3((0, 0, 0.7 * u))], [0.32 * u, 0.24 * u, 0.06 * u], 0.08 * u), 0.12 * u)
hair.clip(Prim(lambda x, y, z: (1.55 - z), P(-1, 1.5, 1), P(1, 3, -1)), 0.02)
put('harrow', 'head', 'hair', surface(hair, 1200))
bd = small('braid', (-0.2, 0.9, -0.5), (0.2, 1.9, 0.0), 0.004)   # one heavy braid down her back to the waist
for i in range(8):
    t = i / 7; bd.add(ellipsoid(P(0.02 * math.sin(i * 1.7), 1.72 - 0.66 * t, -0.2 - 0.06 * t), (0.05 * (1 - 0.4 * t), 0.05 * (1 - 0.4 * t), 0.065)), 0.02)
put('harrow', 'braid', 'hair', surface(bd, 400))
put('harrow', 'braid', 'lead', TP.revolve('lead', [(0.0, 0.0), (0.04, 0.0), (0.045, 0.06), (0.0, 0.07)], c=Wv(P(0.0, 1.0, -0.26)), axis=(0, 0, -1), seg=10, subd=1))   # a lead sinker tied in its end
nk = B.field('neck'); nk.add(cone(P(0, 1.45, -0.005), P(0, 1.72, 0.0), 0.075, 0.065))
put('harrow', 'neck', 'skin', surface(nk, 160))
# the torn teal shirt, open at the throat, sleeves torn off above the elbow
sh = B.field('shirtF'); B.torso(sh, 0.025); sh.add(ellipsoid(P(0, 1.3, 0.04), (0.27, 0.18, 0.16)), 0.08)
for k in 'rl': B.arm(sh, k, 0.022, fore=False); sh.add(sphere(B.sh[k] - v3((0, 0, 0.02)), 0.12), 0.06)
sh.sub(ellipsoid(P(0, 1.48, 0.24), (0.08, 0.17, 0.1)), 0.02)
sh.clip(Prim(lambda x, y, z: (0.86 - z) + 0.03 * np.sin(x * 40), P(-1, 0.8, 1), P(1, 2, -1)), 0.01)   # a ragged hem
so = surface(sh, 2600, 12, 8)
up, down = cut(so, P(0, BELT, 0), (0, 0, 1))
upc = up.copy(); upc.data = up.data.copy(); bpy.context.scene.collection.objects.link(upc)
# the sleeves: cut each off at the shoulder line so the arm bones carry them
mid, rside = cut(up, P(-0.3, 1.2, 0), (1, 0, 0))     # x > -0.3 stays on the chest
torso_, lside = cut(mid, P(0.3, 1.2, 0), (-1, 0, 0))
put('harrow', 'chest', 'shirt', torso_); put('harrow', 'armR', 'shirt', rside); put('harrow', 'armL', 'shirt', lside)
bpy.data.objects.remove(upc)
if down: put('harrow', 'spin', 'shirt', down)
for k, side, bn in (('r', -1, 'R'), ('l', 1, 'L')):
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    ua = B.field('upper' + k); B.arm(ua, k, 0.0, fore=False)
    ua.clip(Prim(lambda x, y, z: (z - 1.42), P(-1, 0, 1), P(1, 3, -1)))
    put('harrow', 'arm' + bn, 'skin', surface(ua, 300))
    fa = B.field('fore' + k); B.arm(fa, k, 0.008, upper=False); B.fist(fa, k)
    put('harrow', 'elbow' + bn, 'skin', surface(fa, 600))
    # chain wound round the forearm, a lead block over the knuckles
    a_, fd, palm = B.fist_frame(k)
    for i in range(6):
        q = lerp(el, fs, 0.3 + 0.07 * i) ; ax = nrm(fd + v3((0.0, 0.0, 0.0)))
        put('harrow', 'elbow' + bn, 'chain', TP.revolve('chain', [(0.055, -0.012), (0.068, 0.0), (0.055, 0.012), (0.045, 0.0), (0.055, -0.012)], c=Wv(q), axis=Wv(ax + a_ * (0.35 if i % 2 else -0.35)), seg=12, subd=0))
    c0 = B.arms[k]['fist']
    kb = small('kb', (-0.7, 0.75, -0.25), (0.7, 1.1, 0.25), 0.004)
    kb.add(rbox(v3(c0) + fd * 0.05 * 1.6 * 1.95 / 1.7 - palm * 0.02, (0.075, 0.035, 0.065), np.stack([a_, fd, palm], 1), rad=0.018))
    put('harrow', 'elbow' + bn, 'lead', surface(kb, 260))
    for o in (-0.04, 0.0, 0.04):   # studs on the knuckle block
        put('harrow', 'elbow' + bn, 'brass', TP.revolve('brass', [(0.0, 0.0), (0.016, 0.0), (0.0, 0.02)], c=Wv(v3(c0) + fd * 0.135 + a_ * o - palm * 0.02), axis=Wv(fd), seg=6, subd=0))
    tr = B.field('trou' + k); B.leg(tr, k, 0.03, to=0.6)
    put('harrow', 'leg' + bn, 'trousers', surface(tr, 500))
    lb = B.field('leadb' + k); B.boot(lb, k, top=1.0, size=1.45, cuff=0.03)
    an = B.ank[k]; lb.add(rbox(an + v3((0, -0.05, -0.08)), (0.11, 0.2, 0.05), None, rad=0.03), 0.02)
    lb.clip(Prim(lambda x, y, z: -z, v3((-9, -9, -9)), v3((9, 9, 9))))
    put('harrow', 'knee' + bn, 'lead', surface(lb, 700))
    tc = B.field('toeb' + k); tc.add(ellipsoid(an + v3((0, -0.17, -0.06)), (0.1, 0.08, 0.06)), 0.0); tc.clip(Prim(lambda x, y, z: -z, v3((-9, -9, -9)), v3((9, 9, 9))))
    put('harrow', 'knee' + bn, 'brass', surface(tc, 200))
    kn = B.knee[k]
    for t in (0.35, 0.7):   # brass straps round the lead boots
        q = lerp(an, kn, t); put('harrow', 'knee' + bn, 'brass', TP.revolve('brass', [(0.085, -0.015), (0.098, 0.0), (0.085, 0.015), (0.075, 0.0), (0.085, -0.015)], c=Wv(q), axis=Wv(nrm(kn - an)), seg=14, subd=0))
# the pelvis: patched navy canvas trousers and a belt of diving weights
tp = B.field('trouP'); rows = B.torso_rows(0.03)
tp.add(ellipse_loft([r for r in rows if r[0] <= B.hip + 0.2] , (P(-1, 0.6, 1), P(1, 1.0, -1))))
tp.clip(Prim(lambda x, y, z: z - BELT, P(-1, 0, 1), P(1, 3, -1)))
put('harrow', 'spin', 'trousers', surface(tp, 500))
bl = B.field('beltW'); brows = B.torso_rows(0.04); bl.add(band(brows, BELT - 0.04, 0.03))
put('harrow', 'spin', 'hose', surface(bl, 400))
for i in range(7):   # lead blocks round her waist
    a_ = math.radians(-120 + 240 * i / 6)
    rx, ry = 0.22, 0.17; p0 = P(math.sin(a_) * rx, BELT - 0.04, math.cos(a_) * ry)
    wb = small('wb', (-0.4, 0.8, -0.4), (0.4, 1.2, 0.4), 0.004)
    wb.add(rbox(p0, (0.055, 0.03, 0.06), np.stack([v3((math.cos(a_), -math.sin(a_) * 0, -math.sin(a_))) * 0 + v3((math.cos(a_), math.sin(a_), 0)), v3((-math.sin(a_), math.cos(a_), 0)), v3((0, 0, 1))], 1), rad=0.012))
    put('harrow', 'spin', 'lead', surface(wb, 120))
# hidden: the helmet, corselet and axe for the whole phase
helmet('harrow', B, pre='helm')
axe('harrow', B, pre='helm')

# each sister inside a boss's 14000 triangles, hidden pieces counted: the big surfaces give way, small hard parts stay
for sis in ('hale', 'harrow'):
    obs = [o for (b, sl), lst in R.parts.items() if b.startswith(sis + '_') for o in lst]
    tot = sum(toon_rig.tris(o) for o in obs); big = [o for o in obs if toon_rig.tris(o) > 150]
    fixed = tot - sum(toon_rig.tris(o) for o in big); keep = (13400 - fixed) / max(1, tot - fixed)
    if keep < 1:
        for o in big: decimate(o, max(60, int(toon_rig.tris(o) * keep)))
names = R.bake()
result = toon_rig.report(names)
result['slots'] = len(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
