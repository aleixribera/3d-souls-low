# Captain Brann, the Pillager of Corvel (STORY.md 1). Pass 287 (the boss rework, Aleix 2026-12-04: "make them scary like
# the old elden ring bosses used to look ... with today's improvements"): the world card's raider (red coat, black
# tricorn, burning beard, hook, bill) made a warlord: a hunched giant under a tricorn pulled low, two ember eyes in
# a scarred, shadowed face, a grin of yellow teeth in a black beard braided to his chest and studded with lit fuses; a
# battered iron cuirass under a long crimson greatcoat torn into strips at the shins; a spiked iron pauldron on his hook
# side with a strap of Corvel's stolen bells across his chest, a ragged black mantle on the other; a leather bracer and a
# barbed hook; a bill whose cleaver is notched like a saw, Corvel's gold star lashed under its head.
# Made by tools/blender/toon_rig.py: one rigid piece per bone of js/rig.js's skeleton at scale 1 (MODEL_DEFS.pillagerCaptain),
# named brann:<bone>__<slot>; the game scales him 2.25x (pass 303: 4 m, a hunched giant over the young pirate).
# Rest pose: upright, arms hanging. Bones at rest: spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# shoulders x +-SX, y 1.55, elbows y 1.25, wrists y .95; hips x +-.15, y .9, knees y .45. The hunch is the model's posture.
# The bill (the weapon bone): the old bill's reach in the world (every length along it x .906), so every hitbox, grip and
# key pose holds: the haft along +z through the right fist (x -SX, y .905), from z -.83; the cleaver's edge on +y, the
# back hook on -y, the spike on top. The lit phase's `burn` (hidden until then): the edge red-hot and fire on the head.
# The left hook (elbowL): its crook round the point Rig.holdHaft brings to the haft (.36 below the elbow), opening up.
#   blender -b --factory-startup -P tools/blender/run_asset.py -- brann --export
import math, importlib
import bpy
import numpy as np
import toon, toon_rig, toon_props, sdf_blender
for m in (sdf_blender, toon_props, toon, toon_rig): importlib.reload(m)
from sdf_sculpt import Field, v3, nrm, sphere, ellipsoid, cone, chain, rbox, ellipse_loft, Prim, noise
from toon import Body, lerp, smooth_rows
from toon_rig import P, Rig, surface, cut, tris, band, decimate
from mathutils import Matrix, Vector
import toon_props as TP
import sdf_blender as SB

SB.OPEN[0] = 0
COL = {'skin': (0.42, 0.3, 0.24), 'eye': (1, 0.5, 0.1), 'dark': (0.01, 0.005, 0.004), 'beard': (0.045, 0.022, 0.012), 'coat': (0.3, 0.03, 0.022),
       'sash': (0.7, 0.45, 0.1), 'trousers': (0.07, 0.075, 0.1), 'boots': (0.02, 0.012, 0.008), 'hat': (0.03, 0.02, 0.016), 'teeth': (0.8, 0.7, 0.45),
       'leather': (0.1, 0.035, 0.012), 'vest': (0.62, 0.46, 0.24), 'gold': (0.95, 0.66, 0.16), 'tan': (0.4, 0.22, 0.09), 'metal': (0.58, 0.6, 0.66), 'iron': (0.2, 0.2, 0.22), 'hook': (0.75, 0.77, 0.82), 'mantle': (0.03, 0.025, 0.025),
       'blade': (0.7, 0.72, 0.78), 'wood': (0.19, 0.07, 0.022), 'wrap': (0.9, 0.85, 0.7), 'star': (1.0, 0.8, 0.2),
       'fuse': (0.02, 0.01, 0.006), 'flame': (1.0, 0.75, 0.2), 'burn': (1.0, 0.4, 0.1)}
R = Rig('brann:', COL)
SX, EL, WR, FY = 0.46, 1.25, 0.95, 0.9
h = 2.0
# (pass 336) a V, not a barrel: a deep chest over a waist drawn in to the belt (judges 332: "a thin chest", "a slab"), slimmer limbs
B = Body(dict(h=h, head=0.092, neck=0.012, hy=0.05, legs=0.45, shz=0.795, sw=0.25, chest=0.188, waist=0.12, hips=0.122, depth=0.84, belly=0.22,
              hand=1.7, limb=0.85, fore=1.05, leg_r=1.2,
              arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(0, -1, 0))},
              stance=0.0833, feet={'r': P(-0.15, 0.07, 0.0), 'l': P(0.15, 0.07, 0.0)}), extra=(0.25, 0.25, 0, 0.25, 0.25, 0.15))

def F(name): return B.field(name)

# ---- the head: a shadowed, scarred face, ember eyes deep under a heavy brow, a grin of yellow teeth ------------------------
u = B.rh; hy = B.hy; hz = B.hz
def H(x, y, z): return v3((x * u, y * u + hy, hz + z * u))
sk, ey, dk = B.F['skin'], B.F['eye'], B.F['dark']
sk.add(ellipsoid(H(0, 0.06, 0.12), tuple(np.array((0.84, 0.9, 0.88)) * u)), 0.0)
sk.add(ellipsoid(H(0, -0.2, -0.45), tuple(np.array((0.82, 0.74, 0.58)) * u)), 0.3 * u)                                  # a heavy jaw
sk.add(ellipsoid(H(0, -0.84, 0.32), tuple(np.array((0.78, 0.26, 0.15)) * u)), 0.1 * u)                                   # the brow, a shelf ((pass 339) out over the eyes)
for sx in (-1, 1):
    sk.add(ellipsoid(H(sx * 0.48, -0.74, -0.12), tuple(np.array((0.28, 0.2, 0.16)) * u)), 0.06 * u)                     # cheekbones ((pass 339) forward, harder)
    sk.sub(ellipsoid(H(sx * 0.5, -0.96, -0.42), tuple(np.array((0.22, 0.14, 0.18)) * u)), 0.06 * u)                     # (pass 339) hollow cheeks under them
    sk.sub(ellipsoid(H(sx * 0.33, -0.86, 0.1), tuple(np.array((0.2, 0.2, 0.14)) * u)), 0.05 * u)                        # deep sockets
    dk.add(ellipsoid(H(sx * 0.33, -0.7, 0.1), tuple(np.array((0.19, 0.12, 0.13)) * u)), 0.0)                           # their shadow
    ey.add(ellipsoid(H(sx * 0.34, -0.84, 0.1), (0.12 * u, 0.06 * u, 0.085 * u)), 0.0)   # (pass 336) bigger embers                                        # the embers in them
    sk.add(ellipsoid(H(sx * 0.86, 0.05, -0.1), tuple(np.array((0.1, 0.16, 0.24)) * u)), 0.06 * u)                       # ears
sk.add(chain([H(0, -0.92, 0.22), H(0, -1.2, -0.08), H(0, -1.08, -0.28)], [0.1 * u, 0.15 * u, 0.09 * u], 0.04 * u), 0.04 * u)   # a hooked nose ((pass 339) bigger, a bridge off the brow)
dk.add(chain([H(-0.62, -0.68, 0.48), H(-0.36, -0.88, 0.08), H(-0.2, -0.84, -0.32)], [0.035 * u] * 3), 0.0)                    # a scar through his right eye
for sx in (-1, 1):   # brows knotted down at the middle
    dk.add(chain([H(sx * 0.12, -1.02, 0.3), H(sx * 0.62, -0.9, 0.46)], [0.05 * u, 0.03 * u], 0.0), 0.0)   # (pass 339) thinner, on the shelf's edge
bd = F('beard')
bd.add(ellipsoid(H(0, -0.62, -0.98), tuple(np.array((0.95, 0.66, 0.72)) * u)), 0.0)   # (pass 336) a tighter mass: the face over it reads
bd.add(cone(H(0, -0.7, -1.2), H(0, -0.82, -2.0), 0.7 * u, 0.06 * u), 0.2 * u)   # (pass 339) a spade's point: a beard shape, not a blob
for sx in (-1, 1): bd.add(ellipsoid(H(sx * 0.78, -0.3, -0.5), tuple(np.array((0.3, 0.42, 0.62)) * u)), 0.25 * u)          # sideburns into the mass
braids = []
for bx, yy, zz in ((-0.45, -1.0, -2.9), (0.0, -1.2, -3.3), (0.45, -1.0, -2.8)):   # three braids down his chest ((pass 336) shorter, slimmer)
    pts = [H(bx * 0.8, -0.85, -1.4), H(bx, yy, -2.1), H(bx * 1.1, yy - 0.05, zz)]
    bd.add(chain(pts, [0.34 * u, 0.2 * u, 0.1 * u], 0.08 * u), 0.16 * u); braids.append(pts[-1])
bd.sub(ellipsoid(H(0, -1.02, -0.58), tuple(np.array((0.46, 0.3, 0.2)) * u)), 0.04 * u)                                   # room for the grin
for sx in (-1, 1): bd.add(chain([H(sx * 0.08, -1.16, -0.34), H(sx * 0.5, -1.0, -0.5), H(sx * 0.72, -0.86, -0.78)], [0.11 * u, 0.1 * u, 0.04 * u], 0.0), 0.04 * u)   # (pass 339) moustache
dk.add(ellipsoid(H(0, -0.9, -0.6), tuple(np.array((0.4, 0.2, 0.15)) * u)), 0.0)                                          # the black of the mouth
tth = F('teeth')
for i, x in enumerate(np.linspace(-0.3, 0.3, 7)):                                                    # a grin of uneven teeth
    tth.add(rbox(H(x, -1.02 + 0.08 * x * x, -0.5 - 0.03 * (i % 2)), (0.045 * u, 0.04 * u, 0.07 * u + 0.02 * u * (i % 3)), rad=0.02 * u), 0.01 * u)
metal_head = F('ringsH')
for b in braids: metal_head.add(cone(b + v3((0, 0, 0.35 * u)), b + v3((0, 0, 0.12 * u)), 0.2 * u, 0.18 * u), 0.0)   # iron rings binding the braids
fuse = F('fuse'); tips = []
for x, zz, yy in ((-0.72, -1.25, 1.0), (0.72, -1.3, 1.0), (0.0, -2.5, 1.45)):   # (pass 336) three lit fuses, not five: the beard reads as a beard
    b = H(x, -yy, zz); tip = b + v3((x * 0.3 * u, -0.35 * u, 0.15 * u))
    fuse.add(chain([b, tip], [0.07 * u, 0.06 * u])); tips.append(tip)
fl = {}
for i, t in enumerate(tips): TP.fire(fl, t + v3((0, 0, 0.05 * u)), 0.2, seed=i, n=1)
R.put('head', 'skin', surface(sk, 760))
R.put('head', 'eye', surface(ey, 60, 2, 1)); R.put('head', 'dark', surface(dk, 260, 2, 1))
R.put('head', 'beard', surface(bd, 1150)); R.put('head', 'teeth', surface(tth, 110, 2, 1))
R.put('head', 'iron', surface(metal_head, 120, 2, 1))
R.put('head', 'fuse', surface(fuse, 140, 2, 1))
for f in fl.values(): R.put('head', 'flame', surface(f, 70, 2, 1))
# the tricorn: big, pulled low over the eyes, the brim drooping at its edge
# (pass 344, judges 342: "the hat reads as a spiky mass mid-swing") one clean turned shape at a resolution the budget holds
# without decimating it (the old revolve, 48 x subd 2, collapsed into spikes at 380 tris), no bitten notches, no plume
J = dict(hz=hz - 0.12 * u, hu=u * 1.08, s=h / 1.7, hy=hy)
HSEG = 36
def tricorn(J, scale, tilt, lift):
    hz_, hr = J['hz'], J['hu']; Rb = hr * 2.1 * scale
    prof = [(0.0, hr * 0.95), (hr * 0.6, hr * 0.92), (hr * 0.95, hr * 0.6), (hr * 1.04, hr * 0.15), (Rb * 0.6, hr * 0.05), (Rb * 0.82, hr * 0.015), (Rb, 0.0)]
    def up(a, r, z):
        t = max(0.0, (r - hr * 1.04) / (Rb - hr * 1.04)); corner = max(0.0, math.cos(3 * a)) ** 4
        return (t * (Rb - hr) * (0.3 * corner - 0.38 * (1 - corner)), t ** 1.2 * hr * (1.6 - 0.9 * corner))
    return TP.revolve('hat', prof, c=(0, 0.004 + J.get('hy', 0.0), hz_ + hr * lift), seg=HSEG,
                      deform=lambda a, r, z: tuple(u_ + v_ for u_, v_ in zip(up(a, r, z), (0, -tilt * r * math.cos(a)))), thick=0.01 * J['s'], subd=0)
hat = tricorn(J, scale=1.55, tilt=-0.1, lift=0.36)   # (pass 339) a wider brim: his hat over the player's view (judges 339)   # (pass 336) cocked back: the front corner up off his eyes (BACKLOG 303)
hc = Vector((0, hy, 0))
for vtx in hat.data.vertices:
    p = vtx.co; d = Vector((p.x - hc.x, p.y - hc.y, 0)); r = d.length
    if r > u * 1.2:
        a = math.atan2(d.y, d.x); t = min(1.0, (r - u * 1.2) / (u * 1.8))
        front = max(0.0, -d.y / r) ** 3                                                # (pass 336) the front corner: no droop, turned up
        p.z -= t * t * 0.03 * (1 - front)                                              # it droops at the edge, evenly
        p.z += t * front * 0.05
hat.data.update()
R.put('head', 'hat', hat)
# (pass 339) a gold braid along the brim's edge (judges 336: "one flat dark"): the outermost vertex in each slice
rim = {}
for vtx in hat.data.vertices:
    p = vtx.co; d = Vector((p.x - hc.x, p.y - hc.y)); a = int(round((math.atan2(d.y, d.x) + math.pi) / math.tau * HSEG)) % HSEG
    if a not in rim or d.length > rim[a][0]: rim[a] = (d.length, Vector(p))
rp = [rim[i][1] for i in range(HSEG) if i in rim]
assert len(rp) == HSEG, len(rp)
R.put('head', 'gold', TP.tube('gold', rp + rp[:2], [0.016] * (len(rp) + 2), seg=6, subd=0))
neck = F('neck'); neck.add(cone(P(0, 1.5, -0.01), P(0, 1.72, -0.03), 0.13, 0.11), 0.0)
R.put('neck', 'skin', surface(neck, 90))

# ---- the greatcoat: crimson, open on an iron cuirass, long to the shins and torn into strips there ----------------------
coat = F('coat'); tr = B.torso_rows(0.025 * h); r0 = tr[1]
HEM = 0.14   # (pass 336) the tails to mid-calf
rows = [(HEM, r0[1] * 1.68, r0[2] * 1.5, 0.03), (0.45, r0[1] * 1.42, r0[2] * 1.3, 0.01), (0.72, r0[1] * 1.14, r0[2] * 1.1, 0.0), (0.92, r0[1] * 1.0, r0[2] * 1.0, 0.0)] + [r for r in tr if r[0] > 0.97]   # (pass 336) tails flaring from the belt
coat.add(ellipse_loft(smooth_rows(rows), (P(-1.2, HEM - 0.02, 1.2), P(1.2, 2.0, -1.2))))
coat.add(ellipsoid((0, 0.004 * h, tr[-1][0] - 0.025 * h), (tr[-2][1] * 1.0, tr[-2][2] * 0.92, 0.05 * h)), 0.05 * h)
for s in (-1, 1): coat.add(ellipsoid(P(s * SX * 0.86, 1.52, 0.0), (0.17, 0.1, 0.15)), 0.12)   # (pass 336) shoulders that slope from the neck, not two balls
coat.add(ellipsoid(P(0, 1.62, 0.04), (0.24, 0.12, 0.17)), 0.04)                                     # a high collar standing behind the head
def opening(x, y, z):   # open down the whole front: wide on the chest (the cuirass), wider still to the hem
    # (pass 336) a frock coat cut away below the belt: the front opens wide to the hem, the tails flare at his sides and
    # back, and his long legs show through it (judges 332: a coat "slab" over short legs)
    # (pass 339) wider on the chest: the buff waistcoat reads at the game camera (judges 339)
    w = 0.12 + 0.16 * np.clip((1.0 - z) / (1.0 - HEM), 0, 1) ** 0.7 - 0.04 * np.clip((z - 1.42) / 0.15, 0, 1)
    return np.maximum(np.abs(x) - w, y + 0.1)
coat.sub(Prim(opening, P(-0.4, HEM - 0.05, 0.9), P(0.4, 1.62, 0.0)), 0.015)
coat.sub(Prim(lambda x, y, z: np.maximum(np.abs(x) - 0.03, np.maximum(y - 0.0, 0.62 - z)), P(-0.1, HEM - 0.05, 0.0), P(0.1, 0.62, -0.9)), 0.01)   # a vent at the back
def hem(x, y, z):   # the torn hem: strips of uneven length, a few cut deep
    a = np.arctan2(y, x)
    t = np.abs(np.sin(a * 9.5 + 0.6)) ** 0.35 * 0.7 + 0.3 * (0.5 + 0.5 * noise(np.cos(a), np.sin(a), 0.0, 2.6, 11))
    return HEM + 0.42 * t - z
coat.clip(Prim(hem, P(-2, -2, -1), P(2, 2, 3)), 0.006)
coat.disp(lambda x, y, z: 0.006 * noise(x, y, z, 18, 5), (P(-1.2, 0, 1.2), P(1.2, 2.0, -1.2)))   # worn, not pressed
# (pass 339) gold trim down both open edges: the coat's own loft a hair out, kept only in a strip on the edge's outer side
trim = F('trim')
trim.add(ellipse_loft(smooth_rows([(r[0], r[1] * 1.03, r[2] * 1.03, r[3]) for r in rows]), (P(-1.2, HEM - 0.02, 1.2), P(1.2, 2.0, -1.2))))
def tw(z): return 0.12 + 0.16 * np.clip((1.0 - z) / (1.0 - HEM), 0, 1) ** 0.7 - 0.04 * np.clip((z - 1.42) / 0.15, 0, 1)
trim.clip(Prim(lambda x, y, z: np.maximum(np.maximum(tw(z) - np.abs(x), np.abs(x) - tw(z) - 0.05 - 0.05 * np.clip((z - 1.0) / 0.3, 0, 1)), y + 0.08), P(-0.5, HEM - 0.05, 0.9), P(0.5, 1.6, 0.0)), 0.004)
trim.clip(Prim(hem, P(-2, -2, -1), P(2, 2, 3)), 0.004)
ob = surface(trim, 600, 4, 2)
up, down = cut(ob, P(0, 1.0, 0), (0, 0, 1))
R.put('chest', 'gold', up); R.put('spin', 'gold', down)
ob = surface(coat, 2200, 12, 8)
up, down = cut(ob, P(0, 1.0, 0), (0, 0, 1))
R.put('chest', 'coat', up); R.put('spin', 'coat', down)
# (pass 339) a buff waistcoat where the iron cuirass was (judges 336: one dark red; "a lighter waistcoat, gold buttons")
cu = F('cuirass'); trc = B.torso_rows(0.03 * h)
cu.add(ellipse_loft(smooth_rows([r for r in trc if r[0] > 0.9]), (P(-1, 0.9, 1), P(1, 1.7, -1))))
cu.clip(Prim(lambda x, y, z: np.maximum(y + 0.06, np.maximum(0.985 - z, z - 1.46)), P(-1, 0, 1), P(1, 3, -1)), 0.01)
cu.disp(lambda x, y, z: 0.004 * noise(x, y, z, 22, 3), (P(-1, 0.9, 1), P(1, 1.7, -1)))
ob = surface(cu, 460)
up, down = cut(ob, P(0, 1.0, 0), (0, 0, 1))
R.put('chest', 'vest', up); R.put('spin', 'vest', down)
bt_ = F('buttons')
for zz in (1.04, 1.14, 1.24, 1.34):
    for sx in (-1, 1): bt_.add(sphere(P(sx * 0.05, zz, 0.34 - 0.08 * (zz - 1.0)), 0.026), 0.0)
R.put('chest', 'gold', surface(bt_, 160, 2, 1))
pan = F('panel')   # the dark trousers seen in the open front
pan.add(ellipse_loft(smooth_rows([(HEM + 0.05, r0[1] * 1.3, r0[2] * 1.2, 0.0), (0.7, r0[1] * 1.15, r0[2] * 1.1, 0.0), (0.99, r0[1] * 1.02, r0[2] * 1.02, 0.0)]),
                     (P(-1, HEM, 1), P(1, 1.0, -1))))
pan.clip(Prim(lambda x, y, z: np.maximum(y + 0.05, 0.84 - z), P(-1, 0, 1), P(1, 2, -1)))
R.put('spin', 'trousers', surface(pan, 230))   # (pass 336) only above the hips now: the legs below are their own
# a broad belt with an iron buckle, the old gold sash's tail hanging on his left hip
belt = F('belt'); rows = B.torso_rows(0.06 * h); z = 0.99
belt.add(band(rows, z, 0.055))
R.put('spin', 'leather', surface(belt, 200))
bk = F('buckle'); bk.add(rbox(v3((0, -0.3, z)), (0.07, 0.03, 0.06), rad=0.015))
bk.sub(rbox(v3((0, -0.34, z)), (0.04, 0.05, 0.03), rad=0.01))
R.put('spin', 'iron', surface(bk, 80, 2, 1))
sash = F('sash')
rx = float(np.interp(z, [r[0] for r in rows], [r[1] for r in rows])); xt = rx * 0.82
sash.add(sphere(v3((xt, -rx * 0.45, z - 0.03)), 0.07), 0.04)
sash.add(chain([v3((xt, -rx * 0.5, z - 0.03)), v3((xt * 1.08, -rx * 0.55, z - 0.25)), v3((xt * 1.12, -rx * 0.45, z - 0.5))], [0.06, 0.065, 0.03], 0.04), 0.04)
sash.disp(lambda x, y, z: 0.008 * noise(x, y, z, 25, 7), (v3((xt - 0.2, -0.6, z - 0.7)), v3((xt + 0.2, 0, z + 0.2))))
R.put('spin', 'sash', surface(sash, 200))
# Corvel's bells on a strap from his left shoulder down across the cuirass to his right hip
st = F('strap'); sp = [P(0.34, 1.6, 0.05), P(0.24, 1.48, 0.3), P(0.0, 1.27, 0.38), P(-0.22, 1.08, 0.33), P(-0.32, 1.0, 0.2)]
st.add(chain(sp, [0.05] * 5, 0.02))   # (pass 339) a broad tan baldric across the waistcoat
R.put('chest', 'tan', surface(st, 180))
bells = F('bells')
for t in (0.2, 0.35, 0.5, 0.65, 0.8):
    i = int(t * 4); f = t * 4 - i; c = lerp(sp[i], sp[min(i + 1, 4)], f) + v3((0, -0.02, -0.07))
    bells.add(cone(c + v3((0, 0, 0.04)), c - v3((0, 0, 0.1)), 0.04, 0.085), 0.02); bells.add(sphere(c - v3((0, 0, 0.11)), 0.024), 0.0)
R.put('chest', 'sash', surface(bells, 180))
# a ragged black mantle over his right shoulder and down his back
mt = F('mantle')
mt.add(ellipsoid(P(-0.18, 1.45, -0.06), (0.4, 0.26, 0.28)), 0.0)
mt.sub(ellipsoid(P(-0.16, 1.44, -0.03), (0.37, 0.24, 0.25)), 0.0)
mt.clip(Prim(lambda x, y, z: np.maximum(np.maximum(-y - 0.06 + 0.25 * np.clip(-x, 0, 1), x - 0.18), 1.62 - z - 0.5), P(-2, -2, -1), P(2, 2, 3)), 0.01)
def mantle_hem(x, y, z): return 1.2 + 0.12 * np.abs(np.sin(x * 38 + 0.5)) ** 0.7 + 0.04 * noise(x, y, z, 20, 4) - z
mt.clip(Prim(lambda x, y, z: mantle_hem(x, y, z), P(-2, -2, -1), P(2, 2, 3)), 0.005)
mt.disp(lambda x, y, z: 0.01 * noise(x, y, z, 30, 8), (P(-0.8, 1.0, 0.6), P(0.6, 2.0, -0.6)))
R.put('chest', 'mantle', surface(mt, 420))
# (pass 303) a second tier: a torn black cape over both shoulders to mid-back, its rags breaking the coat's slab
cp = F('cape')
cp.add(ellipsoid(P(0, 1.45, -0.06), (0.44, 0.3, 0.34)), 0.0)   # (pass 336) narrower: it falls in off the shoulders
cp.sub(ellipsoid(P(0, 1.45, -0.02), (0.41, 0.27, 0.31)), 0.0)
cp.clip(Prim(lambda x, y, z: np.maximum(-y - 0.02 + 0.06 * np.abs(x), 1.7 - z - 0.9), P(-2, -2, -1), P(2, 2, 3)), 0.01)
def cape_hem(x, y, z): return 1.12 + 0.2 * np.abs(np.sin(np.arctan2(y, x) * 7 + 0.3)) ** 0.5 + 0.04 * noise(x, y, z, 20, 6) - z
cp.clip(Prim(lambda x, y, z: cape_hem(x, y, z), P(-2, -2, -1), P(2, 2, 3)), 0.005)
cp.disp(lambda x, y, z: 0.012 * noise(x, y, z, 30, 12), (P(-0.9, 1.0, 0.7), P(0.9, 2.0, -0.7)))
# (pass 336) dropped: a black dome over his back that squared his shoulders from the front (judges 332)
# R.put('chest', 'mantle', surface(cp, 520))

# ---- the arms: crimson sleeves with turned-back cuffs; a gloved fist round the haft; an iron bracer, a barbed hook -------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    sl = F('sleeve' + k)
    cf = 0.62 if k == 'r' else 0.5   # (pass 344) the bill hand's sleeve shorter: its tan gauntlet shows (judges 344: "the hands are red blocks")
    B.arm(sl, k, 0.016 * h, to=cf + 0.06)
    el, fs = B.arms[k]['el'], B.arms[k]['fist']
    sl.add(ellipsoid(B.sh[k] - v3((0, 0, 0.03)), (0.12, 0.12, 0.1)), 0.08)   # (pass 336) a deltoid cap, not a ball
    sl.add(ellipsoid(lerp(B.sh[k], el, 0.4) + v3((side * -0.005, 0.02, 0)), (0.105, 0.1, 0.15)), 0.05)   # the bicep ((pass 336) slimmer: the arm tapers to the elbow)
    sl.add(ellipsoid(lerp(el, fs, 0.22) + v3((0, 0.015, 0)), (0.095, 0.09, 0.12)), 0.04)                   # the forearm's swell
    sl.add(cone(lerp(el, fs, cf - 0.2), lerp(el, fs, cf), 0.092, 0.125), 0.008)                      # the turned-back cuff, flared
    R.put('elbow' + bone, 'gold', TP.revolve('gold', [(0.126, 0.018), (0.136, 0.0), (0.126, -0.018)], c=tuple(lerp(el, fs, cf - 0.025)), axis=tuple(nrm(fs - el)), seg=16, subd=0))   # (pass 339) a gold band on the cuff
    sl.disp(lambda x, y, z: 0.005 * noise(x, y, z, 20, 9), (B.sh[k] - v3((0.3, 0.3, 0.8)), B.sh[k] + v3((0.3, 0.3, 0.2))))
    ob = surface(sl, 520)
    ob2 = ob.copy(); ob2.data = ob.data.copy(); bpy.context.scene.collection.objects.link(ob2)
    up, _ = cut(ob, P(side * SX, EL, 0), (0, 0, 1)); _, down = cut(ob2, P(side * SX, EL + 0.08, 0), (0, 0, 1))
    R.put('arm' + bone, 'coat', up); R.put('elbow' + bone, 'coat', down)
hand = F('handr'); B.arm(hand, 'r', 0.0, upper=False); c_, a_, fd_, pm_ = B.fist(hand, 'r')
# (pass 344, judges 342: "blocky hands") a glove that reads as a hand round the haft: four knuckle rolls over the curled
# fingers, a thumb wrapped over them, a flared gauntlet cuff at the wrist
s_ = B.hs['r']
for o in (-0.039, -0.013, 0.013, 0.039):
    hand.add(ellipsoid(c_ + fd_ * 0.03 * s_ + a_ * o * s_ + pm_ * 0.022 * s_, (0.014 * s_, 0.03 * s_, 0.026 * s_), np.stack([a_, fd_, pm_], 1)), 0.008 * s_)
hand.add(chain([c_ - fd_ * 0.03 * s_ + a_ * 0.045 * s_ + pm_ * 0.032 * s_, c_ + fd_ * 0.012 * s_ + a_ * 0.058 * s_ + pm_ * 0.046 * s_,
                c_ + fd_ * 0.036 * s_ + a_ * 0.05 * s_ + pm_ * 0.042 * s_], [0.024 * s_, 0.02 * s_, 0.016 * s_], 0.008 * s_), 0.01 * s_)
hand.add(cone(c_ - fd_ * 0.03 * s_, c_ - fd_ * 0.075 * s_, 0.05 * s_, 0.064 * s_), 0.012 * s_)   # below the shortened sleeve's end
hand.clip(Prim(lambda x, y, z: z - (EL - 0.12), P(-1, 0, 1), P(1, 3, -1)))
R.put('elbowR', 'tan', surface(hand, 480))   # (pass 344) a tan glove: the hand reads apart from the dark haft
# (pass 336) a captain's epaulette on the bill side, gold, its fringe over the sleeve (judges 336: "bigger epaulettes", the shoulders' mass)
ep = F('epaulette'); c = P(-SX - 0.03, 1.61, 0.0)
ep.add(ellipsoid(c, (0.22, 0.19, 0.06)), 0.02)   # (pass 339) broader: his shoulders over the player (judges 339)
for i in range(11):
    a = math.pi * (0.05 + 0.9 * i / 10); d = v3((-math.sin(a) * 0.0 + 0.0, 0.0, 0.0))
    b = c + v3((-0.2 * math.sin(a), -0.19 * math.cos(a) * 0.9, -0.02)); ep.add(chain([b, b + v3((-0.05 * math.sin(a), -0.03 * math.cos(a), -0.2))], [0.026, 0.018], 0.0), 0.012)
R.put('armR', 'sash', surface(ep, 360))
# the pauldron on his hook side: a dome and two lames of black iron, three spikes up its crown
pa = F('pauldron'); c = P(SX + 0.02, 1.56, 0.0)
pa.add(ellipsoid(c + v3((0.02, 0, 0.02)), (0.22, 0.24, 0.17)), 0.0)
pa.sub(ellipsoid(c + v3((0.0, 0, -0.04)), (0.19, 0.21, 0.15)), 0.0)
pa.clip(Prim(lambda x, y, z: (c[2] - 0.1) - z, P(-2, -2, -1), P(2, 2, 3)), 0.01)
for i, dz in enumerate((-0.11, -0.19)):
    ln = Field(pa.g, 'tmp'); cc = c + v3((0.06 + 0.03 * i, 0, dz))
    ln.add(ellipsoid(cc, (0.17 - 0.02 * i, 0.2 - 0.02 * i, 0.07)), 0.0); ln.sub(ellipsoid(cc - v3((0.01, 0, 0.03)), (0.15 - 0.02 * i, 0.18 - 0.02 * i, 0.06)), 0.0)
    ln.clip(Prim(lambda x, y, z, cx=cc[0]: (cx - 0.02) - x, P(-2, -2, -1), P(2, 2, 3)), 0.0)
    pa.merge(ln, 0.0)
for dy, ln_ in ((-0.12, 0.2), (0.0, 0.26), (0.12, 0.2)):
    b = c + v3((0.05, dy, 0.14)); pa.add(cone(b, b + v3((0.1, dy * 0.4, ln_)), 0.045, 0.004), 0.015)
R.put('armL', 'iron', surface(pa, 560))
br = F('bracer'); el, fs = B.arms['l']['el'], B.arms['l']['fist']
br.add(cone(lerp(el, fs, 0.45), lerp(el, fs, 0.82), 0.115, 0.1), 0.0)
for t in (0.55, 0.7): br.add(cone(lerp(el, fs, t - 0.02), lerp(el, fs, t + 0.02), 0.125, 0.125), 0.005)
R.put('elbowL', 'leather', surface(br, 160))   # (pass 344) dark leather, not grey iron: the bright hook stands off it
# the hook: a leather cup over the stump, an iron shank, a bold barbed J round the haft's line, opening up
c0 = P(SX, 1.09, 0.0)
R.put('elbowL', 'leather', TP.revolve('leather', [(0, 0.03), (0.08, 0.028), (0.1, 0.0), (0.095, -0.08), (0.068, -0.14), (0, -0.14)], c=tuple(c0), seg=18, subd=1))
# (pass 344, judges 342: "the hook in his off hand is hard to make out") a bold bright J: thicker steel through the crook
# and up a longer point, a barb and a spur, standing off a dark leather cup and bracer (the grey iron there read as one
# pale blob with it); the crook still round the haft's line
cx, cy, rr = SX, 0.965, 0.14
pts = [P(SX - 0.005, 1.04, 0.0), P(cx - rr * 0.95, cy + 0.035, 0.0)]
for i in range(0, 11):
    a = math.pi * (1 + i / 10); pts.append(P(cx + rr * math.cos(a), cy + rr * math.sin(a), 0.0))
pts += [P(cx + rr + 0.015, cy + 0.11, 0.0), P(cx + rr + 0.04, cy + 0.25, 0.0), P(cx + rr + 0.09, cy + 0.39, 0.0), P(cx + rr + 0.18, cy + 0.47, 0.0)]
n = len(pts) - 1
rad = [0.058 * (1 - 0.92 * max(0.0, (i / n - 0.55) / 0.45) ** 1.3) + 0.004 for i in range(len(pts))]
R.put('elbowL', 'hook', TP.tube('hook', pts, rad, seg=10, subd=1))
R.put('elbowL', 'hook', TP.tube('hook', [P(cx + rr + 0.17, cy + 0.42, 0.0), P(cx + rr + 0.13, cy + 0.3, 0.0), P(cx + rr + 0.05, cy + 0.23, 0.0)], [0.032, 0.02, 0.003], seg=8, subd=1))   # the barb, back down
R.put('elbowL', 'hook', TP.tube('hook', [P(cx - rr * 0.9, cy + 0.0, 0.0), P(cx - rr * 1.3, cy - 0.04, 0.0), P(cx - rr * 1.6, cy + 0.03, 0.0)], [0.028, 0.016, 0.002], seg=8, subd=1))   # a spur off the shank

# ---- legs: dark trousers, heavy boots with cuffs ---------------------------------------------------------------------
for k, side, bone in (('r', -1, 'R'), ('l', 1, 'L')):
    th = F('thigh' + k); B.leg(th, k, 0.014 * h, to=0.52)   # (pass 336) slimmer: stature's thighs fill the top
    R.put('leg' + bone, 'trousers', surface(th, 200))
    bt = F('boot' + k); B.boot(bt, k, top=0.98, size=1.35, cuff=0.02 * h)
    an, kn = B.ank[k], B.knee[k]
    bt.add(ellipsoid(lerp(an, kn, 0.62) + v3((0, 0.035, 0)), (0.115, 0.125, 0.16)), 0.06)   # (pass 336) a calf in the boot, in to the ankle
    bt.clip(Prim(lambda x, y, z: z - 0.47, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'boots', surface(bt, 420))
    bc = F('bcuff' + k); bc.add(cone(lerp(an, kn, 0.82), lerp(an, kn, 0.99), 0.15, 0.165), 0.01)   # (pass 339) a tan turned-down cuff: the boots read on the deck
    bc.clip(Prim(lambda x, y, z: z - 0.47, P(-1, 0, 1), P(1, 3, -1)))
    R.put('knee' + bone, 'tan', surface(bc, 160, 2, 1))

# ---- the bill (the weapon bone): the cleaver notched like a saw, Corvel's star lashed under the head ----------------------
K = 1.45 / 2.25
BX, BY = -SX, WR - 0.045
HEAD = 1.3 * K
def W(zz, dy=0.0, dx=0.0): return tuple(P(BX + dx, BY + dy, zz))
R.put('weapon', 'wood', TP.tube('wood', [W(z) for z in np.linspace(-0.83 * K / 0.906, HEAD - 0.05, 6)], [0.03] * 6, seg=10, subd=1))
R.put('weapon', 'metal', TP.revolve('metal', [(0, 0.0), (0.034, -0.01), (0.032, -0.08), (0.0, -0.14)], c=W(-0.82 * K / 0.906), axis=tuple(P(0, 0, 1)), seg=10, subd=1))
def bw(t): return (0.06 + 0.27 * math.sin(math.pi * (0.1 + 0.85 * t)) ** 0.8) * K
bl = []; wd = []
for i, t in enumerate(np.linspace(0, 1, 23)):
    bl.append(W(HEAD - 0.17 * K + 0.55 * K * t)); wd.append(bw(t) * (1.0 if i % 2 == 0 or t < 0.1 else 0.84))   # saw notches
R.put('weapon', 'blade', TP.blade('metal', bl, wd, tuple(P(0, 1, 0)), thick=0.02, subd=1))
R.put('weapon', 'blade', TP.blade('metal', [W(HEAD + 0.3 * K + 0.075 * K * i) for i in range(6)], [0.065, 0.08, 0.07, 0.05, 0.03, 0.003], tuple(P(0, 1, 0)), thick=0.02))
hk = [W(HEAD), W(HEAD + 0.03, dy=-0.13 * K), W(HEAD - 0.02, dy=-0.27 * K), W(HEAD - 0.13 * K, dy=-0.34 * K), W(HEAD - 0.24 * K, dy=-0.31 * K)]
R.put('weapon', 'blade', TP.tube('metal', hk, [0.042, 0.034, 0.026, 0.016, 0.004], seg=10, subd=1))
for zz in (HEAD - 0.2 * K, HEAD - 0.12 * K):
    R.put('weapon', 'metal', TP.revolve('metal', [(0.044, 0.022), (0.05, 0), (0.044, -0.022)], c=W(zz), axis=tuple(P(0, 0, 1)), seg=12, subd=1))
R.put('weapon', 'wrap', TP.revolve('wrap', [(0.05, 0.11), (0.058, 0.07), (0.062, 0.0), (0.058, -0.07), (0.05, -0.11)], c=W(HEAD - 0.42 * K), axis=tuple(P(0, 0, 1)), seg=12, subd=1))
# Corvel's star (STORY.md: it lifts off his bill when he falls): five gold points, flat across the haft below the wrap
sc = Vector(W(HEAD - 0.62 * K)); star = []
for i in range(10):
    a = math.tau * i / 10; r = 0.11 if i % 2 == 0 else 0.045
    star.append(sc + Vector((0, 0, 0)) + Vector(P(0, math.cos(a) * r, 0)) + Vector((math.sin(a) * r, 0, 0)))
import bmesh
bm = bmesh.new(); top = [bm.verts.new(p + Vector((0, -0.014, 0))) for p in star]; bot = [bm.verts.new(p + Vector((0, 0.014, 0))) for p in star]
bm.faces.new(top); bm.faces.new(list(reversed(bot)))
for i in range(10): bm.faces.new((top[(i + 1) % 10], top[i], bot[i], bot[(i + 1) % 10]))
R.put('weapon', 'star', TP.mesh_from(bm, 'star', 0, 0))
# lit (hidden until then): the edge red-hot, and fire in the wrap and over the head
edge = [W(HEAD - 0.17 * K + 0.55 * K * t, dy=bw(t) * 0.72) for t in np.linspace(0.12, 0.9, 9)]
R.put('weapon', 'burn', TP.tube('burn', edge, [0.022] * 9, seg=8, subd=1))
bf = {}
TP.fire(bf, P(BX, BY + 0.0, HEAD - 0.42 * K), 0.38, seed=9, n=3)
for f in bf.values():
    ob = surface(f, 440, 2, 1); c = Vector(P(BX, BY, HEAD - 0.42 * K))
    ob.data.transform(Matrix.Translation(c) @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Translation(-c)); ob.data.update()
    R.put('weapon', 'burn', ob)

CAP = {'weapon': {'wood': 180, 'metal': 300, 'blade': 620, 'wrap': 110, 'burn': 560, 'star': 60}, 'elbowL': {'leather': 300, 'hook': 520}, 'head': {'hat': 1000, 'fuse': 140}}
for (bone, slot), obs in R.parts.items():
    cap = CAP.get(bone, {}).get(slot)
    if cap:
        each = max(60, cap // len(obs))
        for o in obs: decimate(o, each)
# the boss budget (14,000): the whole figure brought under it in proportion if the parts above overran
total = sum(tris(o) for obs in R.parts.values() for o in obs)
if total > 13900:
    k = 13900 / total
    for obs in R.parts.values():
        for o in obs: decimate(o, max(40, int(tris(o) * k)))
names = R.bake()
result = toon_rig.report(names)
assert result['open'] == 0, f'{result["open"]} open or mis-wound edges in the sculpted fields'
