# The Antlered Crew, Mosshorn's lost pirates now hunting like the beast (docs/islands/mosshorn/sheet.md "Foes"; pass 396):
# hunched and gaunt, a stag's skull worn as a mask under a tall antler crown whose tips glow lime, a faded red coat in rags
# to the shin, a boathook in each fist held low and forward like a second pair of antlers. 2.3 m to the crown at the
# game's 1.3x (MODEL_DEFS.mhCrew). Built with tools/blender/hookrock_kit.py (the island kits share it), sculpted in its stance.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- mh_crew --export
import math, importlib
import numpy as np
import sdf_blender, toon_rig, toon_props, hookrock_kit
for m in (sdf_blender, toon_props, toon_rig, hookrock_kit): importlib.reload(m)
from hookrock_kit import *
from sdf_sculpt import noise
from toon_rig import surface
import sdf_blender as SB
SB.OPEN[0] = 0

COL = {'bone': (0.86, 0.8, 0.66), 'tip': (0.7, 1.0, 0.25), 'dark': (0.02, 0.02, 0.02), 'coat': (0.55, 0.12, 0.08), 'lining': (0.2, 0.08, 0.06),
       'skin': (0.42, 0.4, 0.36), 'trousers': (0.12, 0.11, 0.1), 'wood': (0.4, 0.27, 0.15), 'iron': (0.2, 0.21, 0.24), 'moss': (0.3, 0.45, 0.2)}
SX, ARM = 0.25, 1.2
POST = {'chest': (0.5, 0, 0), 'neck': (0.1, 0, 0), 'head': (-0.55, 0, 0), 'armL': (-0.75, 0, -0.25), 'armR': (-0.75, 0, 0.25),
        'elbowL': (-0.55, 0, 0), 'elbowR': (-0.55, 0, 0), 'legL': (-0.25, 0, 0.05), 'legR': (-0.25, 0, -0.05), 'kneeL': (0.45, 0, 0), 'kneeR': (0.45, 0, 0)}
Fg = Figure('mhcrew:', COL, SX=SX, arm=ARM, posture=POST)
put = Fg.put
def fb(name, pts, pad, vox=0.0075): return fld_around(name, pts, pad, vox)

hb = Fg.J('head'); up = Fg.at('head', (0, 1, 0)) - hb; fw = Fg.at('head', (0, 0, 1)) - hb; sd = np.cross(up, fw)
def H(x, y, z): return hb + sd * x + up * y + fw * z   # a point in the head's frame (x its left)

# ---- the skull mask: a long stag's skull, empty sockets, a jaw of teeth; the antler crown over it (head bone) --------
sk = fb('bone', [H(0, 0.1, 0), H(0, 0.0, 0.45)], 0.25, 0.005)
sk.add(E(H(0, 0.12, 0.04), (0.12, 0.12, 0.14)), 0.0)                               # the brain-pan
sk.add(C(H(0, 0.08, 0.1), H(0, -0.04, 0.42), 0.1, 0.05), 0.06)                     # the long snout
for s in (-1, 1):
    sk.sub(S(H(s * 0.075, 0.1, 0.17), 0.045), 0.015)                              # the sockets, deep
    sk.add(C(H(s * 0.06, 0.02, 0.16), H(s * 0.03, -0.06, 0.36), 0.03, 0.02), 0.02)  # cheek ridges
sk.sub(S(H(0, -0.02, 0.44), 0.025), 0.01)                                          # the nose hole
put('head', 'bone', surface(sk, 300))
dk = fb('dark', [H(0, 0.1, 0.2), H(0, -0.08, 0.42)], 0.12, 0.004)
for s in (-1, 1): dk.add(S(H(s * 0.075, 0.1, 0.165), 0.032), 0.0)                  # black in the sockets
dk.add(C(H(-0.04, -0.09, 0.3), H(0.04, -0.09, 0.3), 0.02, 0.02), 0.0)
dk.add(C(H(0, -0.1, 0.12), H(0, -0.09, 0.4), 0.03, 0.02), 0.0)                     # the gap of the jaw
put('head', 'dark', surface(dk, 80, 2, 1))
ti = fb('tip', [H(0, 0.1, 0.18)], 0.1, 0.004)
for s in (-1, 1): ti.add(S(H(s * 0.075, 0.1, 0.19), 0.014), 0.0)                   # pin-prick eyes deep in the sockets
# the crown: two great antlers, swept back and up, each with four tines; the tips glow lime
cr = fb('bone', [H(0, 0.2, 0), H(0, 0.95, -0.2), H(0.6, 0.6, -0.1), H(-0.6, 0.6, -0.1)], 0.15, 0.007)
for s in (-1, 1):
    beam = [H(s * 0.07, 0.2, 0.0), H(s * 0.22, 0.42, -0.08), H(s * 0.36, 0.66, -0.14), H(s * 0.44, 0.9, -0.12), H(s * 0.42, 1.08, -0.02)]
    cr.add(CH(beam, [0.035, 0.032, 0.028, 0.022, 0.012], 0.01), 0.01)
    for (i, d) in ((1, (s * 0.05, 0.22, 0.2)), (2, (s * 0.22, 0.12, 0.12)), (3, (-s * 0.06, 0.2, 0.14)), (2, (s * 0.06, 0.16, -0.16))):
        b = beam[i]; t = b + d[0] * sd + d[1] * up + d[2] * fw
        cr.add(C(b, t, 0.022, 0.009), 0.01)
        ti.add(S(t, 0.04), 0.0)
    ti.add(S(beam[-1], 0.045), 0.0)
put('head', 'bone', surface(cr, 360, 2, 1))   # joined with the skull: one bone slot
put('head', 'tip', surface(ti, 120, 2, 1))
ms = fb('moss', [H(0, 0.22, 0.0)], 0.2, 0.006)
ms.add(E(H(0, 0.2, -0.02), (0.13, 0.05, 0.1)), 0.0); ms.disp(lambda x, y, z: 0.012 * noise(x, y, z, 30, 3), box(tuple(H(0, 0.2, 0) - 0.25), tuple(H(0, 0.2, 0) + 0.25)))
put('head', 'moss', surface(ms, 90))

# ---- the body: gaunt, grey skin at the neck and wrists; a faded red coat, collar up, rags to the shin -------------------
ch0, nk = Fg.J('chest'), Fg.J('neck'); SL, SR = Fg.J('armL'), Fg.J('armR')
n = fb('skin', [nk, hb], 0.12); n.add(C(nk, hb - up * 0.04, 0.06, 0.05), 0.02); put('neck', 'skin', surface(n, 60))
c = fb('coat', [ch0, nk, SL, SR], 0.2)
c.add(C(ch0, lerp(ch0, nk, 0.85), 0.17, 0.2), 0.05)                                 # the chest, narrow and deep
for s, J in ((1, SL), (-1, SR)): c.add(S(J, 0.085), 0.08)                           # bony shoulders
c.add(C(lerp(ch0, nk, 0.8) - Fg.at('chest', (0, 0, 0.06)) + ch0, nk + (Fg.at('chest', (0, 0.12, -0.1)) - ch0), 0.13, 0.15), 0.03)   # the collar, turned up
c.disp(lambda x, y, z: 0.008 * noise(x, y, z, 18, 4), box(tuple(ch0 - 0.4), tuple(nk + 0.4)))
put('chest', 'coat', surface(c, 330))
cb = fb('iron', [ch0, nk], 0.2, 0.005)
for t in (0.25, 0.45, 0.65): cb.add(S(Fg.at('chest', (0.05, 0.62 * t, 0.17)), 0.018), 0.0)   # brass buttons, tarnished
put('chest', 'iron', surface(cb, 40, 2, 1))
# the skirts: from the waist to the shin, slit, the hem torn into tongues
sp0 = Fg.J('spin')
sk2 = fld('coat', (-0.45, 0.15, -0.45), (0.45, 1.05, 0.45))
sk2.add(C((0, 1.0, 0), (0, 0.3, -0.05), 0.17, 0.32), 0.04)
sk2.sub(C((0, 0.95, 0), (0, 0.15, -0.05), 0.135, 0.3), 0.0)
sk2.sub(BX((0, 0.55, 0.32), (0.05, 0.45, 0.2)), 0.02)
sk2.disp(lambda x, y, z: 0.03 * np.sin(np.arctan2(x, y) * 7) * np.clip((0.55 - z) * 4, 0, 1), box((-0.5, 0.1, -0.5), (0.5, 0.7, 0.5)))   # a ragged, rippling hem
ob = surface(sk2, 380)
# a hollow shell: recalc_face_normals turns it inside out, so its faces are set outward by its signed volume instead
import bmesh
bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
if bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
bm.to_mesh(ob.data); bm.free(); ob.data.update()
Fg.R.put('spin', 'coat', Fg.home('spin', ob), outward=False)
ln = fld('lining', (-0.3, 0.9, -0.3), (0.3, 1.1, 0.3)); ln.add(CYL((0, 0.92, 0), (0, 1.02, 0), 0.185)); ln.sub(CYL((0, 0.9, 0), (0, 1.04, 0), 0.16))
put('spin', 'lining', surface(ln, 80, 4, 2))                                       # a sash at the waist

# ---- the arms: sleeves to the wrist, grey bony hands ------------------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    sh, el, wr = Fg.J('arm' + k), Fg.J('elbow' + k), Fg.wrist(k)
    a = fb('coat', [sh, el], 0.12); a.add(C(sh, el, 0.075, 0.06), 0.02); put('arm' + k, 'coat', surface(a, 90))
    b = fb('coat', [el, wr], 0.12); b.add(C(el, lerp(el, wr, 0.75), 0.06, 0.075), 0.02); put('elbow' + k, 'coat', surface(b, 90))
    h = fb('skin', [wr], 0.12, 0.005); h.add(E(wr + (0, -0.03, 0.0), (0.045, 0.06, 0.055)), 0.0); h.add(C(lerp(el, wr, 0.75), wr, 0.035, 0.04), 0.02)
    put('elbow' + k, 'skin', surface(h, 70))

# ---- the legs: dark trousers, bare grey shins, long feet -----------------------------------------------------------
for s, k in ((1, 'L'), (-1, 'R')):
    hp, kn = Fg.J('leg' + k), Fg.J('knee' + k); an = Fg.at('knee' + k, (0, -0.45, 0))
    a = fb('trousers', [hp, kn], 0.12); a.add(C(hp + (0, 0.04, 0), kn, 0.085, 0.06), 0.02); put('leg' + k, 'trousers', surface(a, 80))
    b = fb('skin', [kn, an], 0.14); b.add(C(kn, an + (0, 0.06, 0), 0.055, 0.04), 0.02)
    b.add(E(an + (0, -0.02, 0.07), (0.05, 0.035, 0.13)), 0.03)
    b.clip(Prim(lambda x, y, z: -z, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    put('knee' + k, 'skin', surface(b, 100))

# ---- the boathooks: an ash pole through each fist, an iron hook and spike at the front end, held low like antlers -------
def boathook(bone, s):
    wr = Fg.wrist(s); f = Fg.at('elbow' + s, (0, -0.3 * ARM, 1)) - wr
    if bone == 'weapon': f = Fg.at('weapon', (0, 0, 1)) - Fg.J('weapon'); wr = Fg.J('weapon')
    f = f / np.linalg.norm(f); u2 = np.cross(f, (1, 0, 0)); u2 /= np.linalg.norm(u2)
    if u2[1] < 0: u2 = -u2
    a, b = wr - f * 0.35, wr + f * 1.05
    w = fb('wood', [a, b], 0.1, 0.006); w.add(C(a, b, 0.028, 0.024), 0.0); put(bone, 'wood', surface(w, 70, 2, 1))
    i = fb('iron', [b, b + f * 0.3, b + u2 * 0.25], 0.12, 0.005)
    i.add(C(b - f * 0.06, b + f * 0.3, 0.03, 0.006), 0.01)                          # the spike
    i.add(CH([b + f * 0.02, b + f * 0.1 + u2 * 0.14, b - f * 0.04 + u2 * 0.24, b - f * 0.14 + u2 * 0.2], [0.028, 0.024, 0.016, 0.006], 0.01), 0.01)   # the hook, curled back
    i.add(C(b - f * 0.08, b + f * 0.02, 0.035, 0.035), 0.01)                         # the ferrule
    put(bone, 'iron', surface(i, 110, 2, 1))
boathook('weapon', 'R')
boathook('elbowL', 'L')

names = Fg.bake(3000)
result = report(names)
import os
Fg.preview_posed(names, os.path.dirname(__file__) + '/out/previews/mh_crew-stance.png')
assert result['open'] == 0, f'{result["open"]} open edges'
