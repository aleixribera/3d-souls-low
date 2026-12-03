# Hard props for the toon figures (tools/blender/toon_figures.py): lofted, turned and swept meshes, subdivided smooth,
# and the stylised fire (a sculpted field).
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from sdf_sculpt import Grid, Field, v3, chain, ellipsoid, noise
import sdf_blender as SB
ROLE = SB.ROLE
def V(*a): return Vector(a)

# ---- hard props: meshes ------------------------------------------------------------------------------------------
def link(ob, role, smooth=True):
    bpy.context.scene.collection.objects.link(ob); v = ROLE.get(role, 0.6); ob.color = (v, v, v, 1); ob['role'] = role
    if ob.type == 'MESH':
        for p in ob.data.polygons: p.use_smooth = smooth
    return ob

def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear(); old = ob.data; ob.data = me; bpy.data.meshes.remove(old)
    for p in ob.data.polygons: p.use_smooth = True

def mesh_from(bm, role, thick=0.0, subd=2, smooth=True):
    me = bpy.data.meshes.new(role); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(role, me); link(ob, role, smooth)
    if thick:
        m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = thick; m.offset = 0; m.use_even_offset = True
    if subd:
        m = ob.modifiers.new('sd', 'SUBSURF'); m.levels = m.render_levels = subd
    apply_mods(ob); return ob

def revolve(role, prof, c=(0, 0, 0), seg=48, deform=None, axis=None, thick=0.0, subd=2):
    """A turned shape: prof [(r, z)]; deform(a, r, z) -> (dr, dz)."""
    bm = bmesh.new(); rings = []
    for (r, z) in prof:
        ring = []
        for i in range(seg):
            a = math.tau * i / seg; dr, dz = deform(a, r, z) if deform else (0, 0)
            ring.append(bm.verts.new((math.sin(a) * (r + dr), -math.cos(a) * (r + dr), z + dz)))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((r0[i], r0[(i + 1) % seg], r1[(i + 1) % seg], r1[i]))
    q = Vector((0, 0, 1)).rotation_difference(Vector(axis).normalized()) if axis else Quaternion()
    bmesh.ops.transform(bm, matrix=Matrix.Translation(c) @ q.to_matrix().to_4x4(), verts=bm.verts)
    return mesh_from(bm, role, thick, subd)

def blade(role, pts, widths, side, thick=0.008, subd=1):
    """A flat blade along points, `side` the direction of its edge; a lens section, sharpening to the tip."""
    bm = bmesh.new(); rows = []; side = Vector(side).normalized()
    for i, p in enumerate(pts):
        p = Vector(p); t = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
        s = (side - t * side.dot(t)).normalized(); n = t.cross(s).normalized(); w = widths[i]
        rows.append([bm.verts.new(p + s * w), bm.verts.new(p + n * thick * (w > 0.004)), bm.verts.new(p - s * w * 0.15),
                     bm.verts.new(p - n * thick * (w > 0.004))])
    for r0, r1 in zip(rows, rows[1:]):
        for k in range(4): bm.faces.new((r0[k], r0[(k + 1) % 4], r1[(k + 1) % 4], r1[k]))
    bm.faces.new(list(reversed(rows[0])))
    return mesh_from(bm, role, 0, subd)

def tube(role, pts, radii, seg=12, subd=1):
    """A swept round section along points (a grip's wrap, a hook, a fuse): smooth, tapered."""
    bm = bmesh.new(); rings = []; pts = [Vector(p) for p in pts]
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = t.orthogonal().normalized(); b = t.cross(a)
        rings.append([bm.verts.new(p + (a * math.cos(math.tau * j / seg) + b * math.sin(math.tau * j / seg)) * radii[i]) for j in range(seg)])
    for r0, r1 in zip(rings, rings[1:]):
        for j in range(seg): bm.faces.new((r0[j], r0[(j + 1) % seg], r1[(j + 1) % seg], r1[j]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    return mesh_from(bm, role, 0, subd)

def tricorn(J, role='dark', scale=1.0, tilt=0.0, lift=0.25):
    hz, hr = J['hz'], J['hu']; R = hr * 2.1 * scale
    prof = [(0.0, hr * 0.95), (hr * 0.6, hr * 0.92), (hr * 0.95, hr * 0.6), (hr * 1.04, hr * 0.15), (R * 0.75, hr * 0.02), (R, 0.0)]
    def up(a, r, z):
        t = max(0.0, (r - hr * 1.04) / (R - hr * 1.04)); corner = max(0.0, math.cos(3 * a)) ** 4
        return (t * (R - hr) * (0.3 * corner - 0.38 * (1 - corner)), t ** 1.2 * hr * (1.6 - 0.9 * corner))
    return revolve(role, prof, c=(0, 0.004 + J.get('hy', 0.0), hz + hr * lift), deform=lambda a, r, z: tuple(u + v for u, v in zip(up(a, r, z), (0, -tilt * r * math.cos(a)))),
                   thick=0.01 * J['s'], subd=2)

def fire(F, at, size, seed=0, n=3):
    """A flame: one broad tongue curling up to a point, smaller licks fused to its sides (sculpted, stylised)."""
    at = v3(at); rng = np.random.default_rng(seed)       # each fire on its own small grid, above any figure's
    f = Field(Grid(at - v3((0.25, 0.25, 0.08)) * size, at + v3((0.25, 0.25, 0.7)) * size, size / 110), 'fire'); F[f'fire{len(F)}'] = f
    f.add(ellipsoid(at + v3((0, 0, 0.06 * size)), (0.1 * size, 0.09 * size, 0.08 * size)), 0.04 * size)
    for i in range(n + 1):
        main = i == 0; a = rng.uniform(0, math.tau); r0 = 0 if main else 0.07 * size
        b = at + v3((math.sin(a) * r0, math.cos(a) * r0, 0.04 * size))
        h = (0.55 if main else 0.22 + 0.15 * rng.random()) * size; sw = (0.05 if main else 0.035) * size
        side = v3((math.cos(a), -math.sin(a), 0)); out = v3((math.sin(a), math.cos(a), 0)) * (0 if main else 0.06 * size)
        w = (0.1 if main else 0.05) * size
        pts = [b, b + v3((0, 0, h * 0.35)) + side * sw + out, b + v3((0, 0, h * 0.7)) - side * sw * 0.7 + out * 1.4, b + v3((0, 0, h)) + side * sw * 0.4 + out * 1.6]
        f.add(chain(pts, [w, w * 0.75, w * 0.38, 0.002 * size]), 0.05 * size)
    def wobble(x, y, z): return -0.012 * size * noise(x, y, z, 14.0 / size, seed)
    f.disp(wobble, (at - v3((0.25, 0.25, 0.08)) * size, at + v3((0.25, 0.25, 0.7)) * size))

