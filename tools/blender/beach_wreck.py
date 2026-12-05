# Corvel's beach set pieces (pass 347, BACKLOG from pass 329: "the beach's wrecks on the shore" read as boxes): the first
# view of level 1 is this beach, so what lies on it is built to be looked at. Cut for the cel bands and ink (flat facets,
# every plank a clean edge), built in a prop's own space round its base centre: x across, y up from the sand, z forward
# (its bow). js/town.js PROP_LOOKS draws them; the collision is js/data/props.js PROP_KINDS.
#   wreck: a fishing ketch thrown up on the shore, heeled over on her port side, bow raised on the sand. Her after half
#          is stove in: the upper strakes on the side turned up are gone and her ribs stand bare; her mast is snapped
#          above the thwart, its stump and the yard lying across her with a torn sail rag; loose planks on the sand.
#          About 9.4 m long, 3.3 m in the beam.
#   boat:  a raiders' longboat drawn up on the sand, upright and a little heeled, two oars across her thwarts, her line
#          run up the beach to a stake. About 5 m long.
# Slots: beach-wreck:wreck__hull  wreck__rib  wreck__paint  wreck__cloth
#        beach-wreck:boat__hull   boat__rib   boat__paint
# Budget: under 3,000 triangles for the wreck (the landing's hero piece), 1,500 for the boat.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, snow_lib; importlib.reload(snow_lib)
from snow_lib import G, new_obj, tinted
import bmesh
from mathutils import Vector, Matrix

def lit_finish(name, bm, slot, rgb):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new_obj(name, bm); tinted(ob, slot, rgb)
    for p in ob.data.polygons: p.use_smooth = False
    return ob

class Hull:
    """A clinker hull's lines: length L along z (stern -L/2 to bow +L/2), beam B, depth H, then a pose (heel about the
    keel, pitch, sink) applied to every point it gives."""
    def __init__(s, L, B, H, heel=0.0, pitch=0.0, sink=0.0, rocker=0.35, transom=0.55):
        s.L, s.B, s.H, s.rocker, s.transom = L, B, H, rocker, transom
        rz = Matrix.Rotation(heel, 3, 'Z'); rx = Matrix.Rotation(-pitch, 3, 'X')
        s.M, s.sink = rx @ rz, sink
    def half(s, t):      # half-beam at station t (0 stern, 1 bow): a full stern with a transom, a fine bow
        return s.B / 2 * (s.transom + (1 - s.transom) * math.sin(math.pi * min(1, t * 1.25)) if t < 0.4 else math.sin(math.pi * (0.5 + (t - 0.4) / 1.2)) ** 0.8)
    def keel(s, t):      # the keel's rise toward the ends (rocker), most at the bow
        return s.rocker * (max(0, t - 0.7) / 0.3) ** 2 + 0.08 * (max(0, 0.15 - t) / 0.15) ** 2
    def raw(s, t, u, side):   # a point on the hull: station t, girth u (0 keel, 1 sheer), side +1 / -1 (x)
        y = s.keel(t) + (s.H + 0.25 * (t ** 3)) * u    # the sheer sweeps up to the bow
        x = side * s.half(t) * (u ** 0.42)
        return Vector((x, y, (t - 0.5) * s.L))
    def pose(s, v):
        q = s.M @ Vector((v[0], v[1], v[2]))
        return Vector((q.x, q.y - s.sink, q.z))
    def at(s, t, u, side, inset=0.0):
        p = s.raw(t, u, side)
        if inset: p = Vector((p.x - side * inset * (1 if u > 0.05 else 0), p.y + inset * 0.6, p.z))
        return s.pose(p)

def strake(bm, h, ts, u0, u1, side, thick=0.06, lap=0.03):
    """One plank run of the hull between girths u0 and u1 over the stations ts, a closed solid (outer face, inner face,
    its edges and ends), lapped out over the one below so each reads as its own plank."""
    out0 = [h.at(t, u0, side) for t in ts]; out1 = [h.at(t, u1, side) for t in ts]
    o = lambda v, t: v + (h.pose(Vector((side * lap, 0, 0))) - h.pose(Vector((0, 0, 0))))
    out1 = [o(v, t) for v, t in zip(out1, ts)]
    in0 = [h.at(t, u0, side, thick) for t in ts]; in1 = [h.at(t, u1, side, thick) for t in ts]
    V = lambda l: [bm.verts.new(G(*p)) for p in l]
    a, b, c, d = V(out0), V(out1), V(in0), V(in1)
    for k in range(len(ts) - 1):
        bm.faces.new((a[k], a[k + 1], b[k + 1], b[k])); bm.faces.new((c[k], d[k], d[k + 1], c[k + 1]))
        bm.faces.new((b[k], b[k + 1], d[k + 1], d[k])); bm.faces.new((a[k], c[k], c[k + 1], a[k + 1]))
    bm.faces.new((a[0], b[0], d[0], c[0])); bm.faces.new((a[-1], c[-1], d[-1], b[-1]))

def beam(bm, A, B, w, d=None, up=(0, 1, 0)):
    """A square-section beam from point A to point B (game space), w wide and d deep."""
    d = d or w
    A, B = Vector(A), Vector(B); ax = (B - A).normalized()
    u = Vector(up); u = (u - ax * u.dot(ax))
    u = u.normalized() if u.length > 1e-6 else Vector((1, 0, 0))
    v = ax.cross(u).normalized()
    cs = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    lo = [bm.verts.new(G(*(A + u * a + v * b))) for a, b in cs]; hi = [bm.verts.new(G(*(B + u * a + v * b))) for a, b in cs]
    for k in range(4):
        m = (k + 1) % 4; bm.faces.new((lo[k], lo[m], hi[m], hi[k]))
    bm.faces.new(list(reversed(lo))); bm.faces.new(hi)

def rib(bm, h, t, sides=(-1, 1), top=1.0, w=0.1):
    """A frame across the hull at station t: from the keel up each side to girth `top`, in four bends."""
    for side in sides:
        us = [0.0, 0.2, 0.45, 0.72, top]
        pts = [h.at(t, u, side, 0.07) for u in us]
        for p, q in zip(pts, pts[1:]): beam(bm, p, q, w, w * 0.9, up=(0, 0, 1))

def cloth(bm, rows, thick=0.03):
    """A torn sheet through rows of points (a grid), given a little thickness so both faces draw."""
    n = len(rows[0]); off = Vector((0, thick, 0))
    A = [[bm.verts.new(G(*p)) for p in r] for r in rows]; Bv = [[bm.verts.new(G(*(Vector(p) + off))) for p in r] for r in rows]
    for i in range(len(rows) - 1):
        for k in range(n - 1):
            bm.faces.new((A[i][k], A[i][k + 1], A[i + 1][k + 1], A[i + 1][k])); bm.faces.new((Bv[i][k], Bv[i + 1][k], Bv[i + 1][k + 1], Bv[i][k + 1]))
    for i in range(len(rows) - 1):
        for k in (0, n - 1):
            bm.faces.new((A[i][k], A[i + 1][k], Bv[i + 1][k], Bv[i][k]))
    for i in (0, len(rows) - 1):
        for k in range(n - 1):
            bm.faces.new((A[i][k], Bv[i][k], Bv[i][k + 1], A[i][k + 1]))

HULL = (0.30, 0.21, 0.14); RIB = (0.62, 0.50, 0.36); PAINT = (0.10, 0.46, 0.52); SAIL = (0.86, 0.80, 0.64)

# ---- the wreck ------------------------------------------------------------------------------------------------------
W = Hull(9.0, 3.3, 1.75, heel=math.radians(30), pitch=math.radians(4), sink=0.3)
K = 6                                            # strakes a side; the top one painted
ST = [i / 14 for i in range(15)]
bm, bp = bmesh.new(), bmesh.new()
for side in (-1, 1):
    for k in range(K):
        u0, u1 = k / K, (k + 1) / K
        # stove in: on the side turned up (+x) the after strakes above the second are gone, further forward the higher
        # they are; at the stern every strake but the garboard ends ragged, each at its own station
        if side > 0 and k >= 2: start = 0.36 + 0.07 * (k - 2) + (0.04 if k % 2 else 0)
        elif k >= 1: start = 0.07 + 0.035 * ((k * 3) % 4)
        else: start = 0.0
        ts = [t for t in ST if t >= start - 1e-6]
        if ts[0] > start + 1e-6: ts = [start] + ts
        if len(ts) < 2: continue
        strake(bp if k == K - 1 else bm, W, ts, u0, u1, side)
lit_finish('beach-wreck:wreck__hull', bm, 'hull', HULL)

bm = bmesh.new()
for t in [0.08, 0.15, 0.22, 0.29, 0.36, 0.43, 0.5, 0.57, 0.64, 0.71, 0.78]:   # her frames, bare where the planks are gone
    rib(bm, W, t, top=1.0 if t > 0.2 else 0.8)
kp = [W.at(t, 0, 1, 0) for t in [i / 12 for i in range(13)]]                     # the keel, and the stem rising to the bow
for p, q in zip(kp, kp[1:]): beam(bm, p + Vector((0, -0.06, 0)), q + Vector((0, -0.06, 0)), 0.16, 0.16, up=(1, 0, 0))
stem0 = W.at(1.0, 0, 1); beam(bm, stem0, W.at(1.0, 1.0, 1) + W.pose(Vector((0, 0.35, 0.15))) - W.pose(Vector((0, 0, 0))), 0.16, 0.16, up=(1, 0, 0))
for side in (-1, 1):                                                              # the gunwales over the top strakes, broken aft on the up side
    ts = [t for t in ST if t >= (0.62 if side > 0 else 0.12)]
    g = [W.at(t, 1.0, side) + W.pose(Vector((0, 0.05, 0))) - W.pose(Vector((0, 0, 0))) for t in ts]
    for p, q in zip(g, g[1:]): beam(bm, p, q, 0.13, 0.1, up=(0, 1, 0))
for t in (0.36, 0.62):                                                            # two thwarts across her
    beam(bm, W.at(t, 0.8, -1, 0.07), W.at(t, 0.8, 1, 0.07), 0.3, 0.07, up=(0, 0, 1))
# the mast: snapped a metre and a half above the thwart, splintered; the rest of it and the yard lie across her and the sand
mf = W.at(0.62, 0.05, 1, 0.1); mt = mf + W.pose(Vector((0, 2.4, 0))) - W.pose(Vector((0, 0, 0)))
beam(bm, mf, mt, 0.24, 0.24, up=(0, 0, 1))
for a, l in ((0.0, 0.5), (1.6, 0.32), (3.3, 0.42), (4.7, 0.26)):                 # the splinters at the break
    d = Vector((math.cos(a) * 0.07, 0, math.sin(a) * 0.07)); beam(bm, mt + d, mt + d * 1.6 + Vector((0, l, 0)), 0.06, 0.05, up=(1, 0, 0))
yard0 = mt + W.pose(Vector((0.1, -0.3, 0))) - W.pose(Vector((0, 0, 0)))          # the yard, from the stump's head down out of her open
yard1 = Vector((-4.6, 0.1, mt.z + 2.2))                                           # side (she lies on her port, -x) onto the sand
beam(bm, yard0, yard1, 0.14, 0.14)
for (x0, z0, x1, z1, y) in ((-2.6, -4.8, -1.2, -6.1, 0.04), (3.2, -3.2, 4.4, -1.6, 0.04), (-2.9, 1.0, -3.4, -0.9, 0.04)):   # planks thrown on the sand
    beam(bm, (x0, y, z0), (x1, y + 0.02, z1), 0.32, 0.06, up=(0, 1, 0))
lit_finish('beach-wreck:wreck__rib', bm, 'rib', RIB)
lit_finish('beach-wreck:wreck__paint', bp, 'paint', PAINT)

bm = bmesh.new()   # the sail's rag, hanging off the yard and spread on the sand
rows = []
for i in range(4):
    f = i / 3; a = yard0.lerp(yard1, 0.3 + 0.6 * f)
    n = 1 - 0.3 * (i % 2)   # torn: every other row shorter
    rows.append([Vector((a.x - 0.2 - 0.45 * k * n * (1 + 0.2 * f), max(0.04 + 0.03 * k, a.y - 0.6 * k * n), a.z - 0.55 * k * n + 0.12 * math.sin(i * 2.3 + k))) for k in range(4)])
cloth(bm, rows)
lit_finish('beach-wreck:wreck__cloth', bm, 'cloth', SAIL)

# ---- the boat ---------------------------------------------------------------------------------------------------------
Bt = Hull(4.9, 1.65, 0.78, heel=math.radians(-7), pitch=math.radians(5), sink=0.12, rocker=0.28, transom=0.6)
ST = [i / 10 for i in range(11)]
bm, bp = bmesh.new(), bmesh.new()
for side in (-1, 1):
    for k in range(4):
        strake(bp if k == 3 else bm, Bt, ST, k / 4, (k + 1) / 4, side, thick=0.05, lap=0.025)
tr = [Bt.at(0.0, u, s, 0.0) for s, u in ((-1, 1.0), (-1, 0.35), (1, 0.35), (1, 1.0))]   # her transom board
c = sum(tr, Vector()) / 4; f = [bm.verts.new(G(*p)) for p in tr]; bm.faces.new(f)
f2 = [bm.verts.new(G(*(p + W.pose(Vector((0, 0, 0.05))) - W.pose(Vector((0, 0, 0)))))) for p in tr]; bm.faces.new(list(reversed(f2)))
for k in range(4): m = (k + 1) % 4; bm.faces.new((f[k], f2[k], f2[m], f[m]))
lit_finish('beach-wreck:boat__hull', bm, 'hull', HULL)
lit_finish('beach-wreck:boat__paint', bp, 'paint_boat', (0.70, 0.20, 0.14))
bm = bmesh.new()
for t in (0.3, 0.55, 0.78): beam(bm, Bt.at(t, 0.78, -1, 0.05), Bt.at(t, 0.78, 1, 0.05), 0.26, 0.06, up=(0, 0, 1))   # thwarts
for t in (0.2, 0.42, 0.66, 0.88): rib(bm, Bt, t, w=0.06)
for side in (-1, 1):
    g = [Bt.at(t, 1.0, side) + Bt.pose(Vector((0, 0.04, 0))) - Bt.pose(Vector((0, 0, 0))) for t in ST]
    for p, q in zip(g, g[1:]): beam(bm, p, q, 0.08, 0.07)
for s in (-1, 1):   # two oars shipped across her thwarts, blades out over each side
    a = Vector((s * -1.7, 0.95, -0.5 + s * 0.25)); b = Vector((s * 1.0, 0.85, 0.6 + s * 0.3)); beam(bm, a, b, 0.07, 0.07)
    d = (a - b).normalized(); blade0 = a; blade1 = a + d * 0.75
    beam(bm, blade0, blade1, 0.24, 0.03, up=(0, 1, 0))
stake = Vector((0.15, 0.0, 4.6)); beam(bm, stake + Vector((0, -0.2, 0)), stake + Vector((0, 0.45, 0)), 0.12, 0.12, up=(0, 0, 1))
bow = Bt.at(1.0, 0.5, 1)                                                          # her line: off the stem, down to the sand, along it to the stake's foot
land = Vector((bow.x * 0.6 + 0.05, 0.04, bow.z + 0.6))
beam(bm, bow, land, 0.04, 0.04); beam(bm, land, stake + Vector((0, 0.06, -0.08)), 0.04, 0.04)
lit_finish('beach-wreck:boat__rib', bm, 'rib', RIB)

import bpy
# Each piece's parts stand side by side in the preview; the export keeps them all at the origin.
obs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.startswith('beach-wreck:')]
by = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in obs}
wreck = sum(v for k, v in by.items() if ':wreck__' in k); boat = sum(v for k, v in by.items() if ':boat__' in k)
assert wreck < 3000 and boat < 1500, (wreck, boat)
if os.environ.get('WRECK_PREVIEW_SPLIT'):
    for o in obs:
        if ':boat__' in o.name: o.location.x += 7
result = {'pieces': len(obs), 'wreck': wreck, 'boat': boat, 'by': by}
