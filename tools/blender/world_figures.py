# Sculpted direction figures for the pirate world sheet (PLAN S4a, STORY.md "The villains"), to VISION "Exceptional
# models": one continuous body with anatomy (deltoids, biceps, an elbow, a forearm tapering to a wrist, jointed fingers,
# knees, high calves, a head with a jaw), clothes over it with ease, weight and folds, never primitive stacks.
# Neutral greys by ROLE: colour waits on Aleix's style pick.
#
# How the forms are made (pass 224): bodies, clothes, hair and beards are signed-distance sculpts in numpy
# (tools/blender/sdf_sculpt.py, sdf_body.py, sdf_dress.py), meshed by Blender's bundled OpenVDB into one smooth skin per
# material; hard props (blades, hats, shields, the keg) are lofted and turned meshes, subdivided.
#
#   blender -b --factory-startup -P tools/blender/world_figures.py -- [--only player,captain] [--size 480x640]
#
# Writes tools/blender/out/world/<subject>-<A|B|C>.png and manifest.json beside them (the layout tools/world_sheet.py
# reads); a boss stands beside the young pirate (direction A) for scale.
import bpy, bmesh, math, json, os, sys, time
import numpy as np
from mathutils import Vector, Matrix, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from sdf_sculpt import Grid, Field, v3, nrm, frame, sphere, ellipsoid, cone, chain, rbox, noise, fold_profile
from sdf_body import figure, joints
from sdf_dress import (bases, shirt, trousers, vest, sash, belt, boots, coat, hair_spiky, bandana, beard, keep)
import sdf_blender as SB

ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'tools', 'blender', 'out', 'world')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default=None): return argv[argv.index(name) + 1] if name in argv else default
ONLY = set(filter(None, (arg('--only') or '').split(',')))
DIRS = set(filter(None, (arg('--dirs') or '').split(',')))
W, H = map(int, (arg('--size') or '480x640').split('x'))
VOX = float(arg('--vox') or 0.004)          # voxel size for a 1.7 m body; scales with the figure
ROLE = SB.ROLE
def V(*a): return Vector(a)

# ---- hard props: meshes ------------------------------------------------------------------------------------------
def link(ob, role, smooth=True):
    bpy.context.scene.collection.objects.link(ob); v = ROLE[role]; ob.color = (v, v, v, 1); ob['role'] = role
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

def cutlass(J, k='r', length=0.72, up=0.3, out=0.0):
    """A cutlass in the fist: the grip runs through the closed fingers along the hand's thumb axis; at rest the blade
    points forward, out and a little down."""
    s = J['s']; gp, R = J['grip'][k]; t = Vector(R[:, 0]); g = Vector(gp)
    d = (t + Vector((0, 0, up)) + Vector((-out if k == 'r' else out, 0, 0))).normalized()
    side = d.cross(V(-math.sin(0.44), -math.cos(0.44), 0)).normalized()
    if side.dot(V(0, -1, 0)) < 0: side = -side
    pts, wid = [], []
    for i in range(13):
        tt = i / 12; pts.append(g + d * (0.07 * s + length * s * tt) + side * (0.06 * s * math.sin(tt * math.pi * 0.9) - 0.04 * s * tt * tt))
        wid.append(0.04 * s * (1 + 0.45 * tt) * (1 - tt ** 6) + 0.002 * s)
    blade('metal', pts, wid, side, thick=0.0035 * s)
    ax = d.cross(side).normalized()           # a cupped knuckle guard curving round the fist
    gpts = [g + d * 0.065 * s + side * math.sin(a) * 0.05 * s + ax * math.cos(a) * 0.03 * s for a in np.linspace(-1.3, 1.3, 9)]
    tube('metal', gpts, [0.009 * s] * 9)
    tube('metal', [g + d * 0.06 * s + side * 0.05 * s, g + side * 0.07 * s, g - d * 0.07 * s + side * 0.03 * s], [0.007 * s, 0.007 * s, 0.006 * s], subd=2)
    tube('dark', [g - d * 0.075 * s, g + d * 0.06 * s], [0.0125 * s, 0.012 * s])
    revolve('metal', [(0, 0.014 * s), (0.012 * s, 0.012 * s), (0.016 * s, 0), (0.012 * s, -0.012 * s), (0, -0.014 * s)], c=g - d * 0.085 * s, axis=d, seg=16, subd=1)

def buckler(J, kind='wood', R=0.21):
    s = J['s']; k = 'l'; el, wr = Vector(J['el'][k]), Vector(J['wr'][k])
    c = el.lerp(wr, 0.55) + V(0.06 * s, -0.05 * s, 0); n = V(0.4, -0.9, 0.05).normalized(); r = R * s
    if kind == 'wood':
        revolve('wood', [(0, 0.035 * s), (r * 0.25, 0.034 * s), (r * 0.7, 0.024 * s), (r * 0.98, 0.006 * s), (r, -0.004 * s), (r * 0.9, -0.008 * s)],
                c=c, axis=n, deform=lambda a, rr, z: (0, 0.0015 * s * math.sin(a * 23) if rr > r * 0.3 else 0))
        revolve('metal', [(r * 0.95, 0.01 * s), (r * 1.03, 0.004 * s), (r * 1.03, -0.006 * s), (r * 0.95, -0.006 * s)], c=c, axis=n, seg=64)
        revolve('metal', [(0, 0.075 * s), (r * 0.12, 0.068 * s), (r * 0.24, 0.045 * s), (r * 0.3, 0.032 * s)], c=c, axis=n)
    if kind == 'lid':
        revolve('metal', [(0, 0.03 * s), (r * 0.5, 0.025 * s), (r * 0.92, 0.008 * s), (r, -0.002 * s), (r * 1.04, -0.004 * s)], c=c, axis=n,
                deform=lambda a, rr, z: (0, 0.006 * s * math.sin(a * 2 + 0.5) * (rr / r)))
        q = c + n * 0.035 * s; t = n.cross(V(0, 0, 1)).normalized()
        tube('metal', [q - t * 0.03 * s, q - t * 0.025 * s + n * 0.025 * s, q + t * 0.025 * s + n * 0.025 * s, q + t * 0.03 * s], [0.007 * s] * 4, subd=2)
    if kind == 'wheel':
        revolve('wood', [(r * 0.88, 0.012 * s), (r * 1.0, 0.016 * s), (r * 1.08, 0.006 * s), (r * 1.06, -0.012 * s), (r * 0.9, -0.012 * s)], c=c, axis=n, seg=64)
        revolve('metal', [(0, 0.05 * s), (r * 0.16, 0.044 * s), (r * 0.26, 0.016 * s), (r * 0.26, -0.01 * s)], c=c, axis=n)
        t = n.cross(V(0, 0, 1)).normalized(); u = n.cross(t)
        for i in range(8):
            a = math.tau * i / 8; dv = t * math.cos(a) + u * math.sin(a)
            tube('wood', [c + dv * r * 0.2, c + dv * r * 1.0, c + dv * r * 1.25, c + dv * r * 1.38, c + dv * r * 1.45],
                 [0.011 * s, 0.009 * s, 0.014 * s, 0.017 * s, 0.006 * s], subd=2)

def hook_hand(J, k='l'):
    """A wooden cup over the stump and an iron hook, tapering to a point."""
    s = J['s']; el, wr = Vector(J['el'][k]), Vector(J['wr'][k]); d = (wr - el).normalized()
    revolve('wood', [(0, 0.0), (0.04 * s, 0.0), (0.05 * s, -0.03 * s), (0.046 * s, -0.07 * s), (0.03 * s, -0.08 * s), (0, -0.08 * s)], c=wr + d * 0.05 * s, axis=-d)
    side = d.cross(V(0, 0, 1)).normalized() * (1 if k == 'l' else -1); b = wr + d * 0.065 * s
    pts = [b, b + d * 0.06 * s]
    for i in range(1, 9):
        a = math.pi * 1.2 * i / 8; pts.append(b + d * 0.06 * s + d * math.sin(a) * 0.06 * s + side * (1 - math.cos(a)) * 0.06 * s)
    tube('metal', pts, [0.012 * s - 0.0012 * s * i for i in range(len(pts))], subd=2)

def bill(J, k='r', L=2.5, flames=0.0):
    """A boarding bill held upright in the fist: a long haft, a cleaver head, a back hook and a spike."""
    s = J['s']; gp, R = J['grip'][k]; g = Vector(gp); t = Vector(R[:, 0]).normalized()
    if t.z < 0: t = -t
    d = (Vector((0, 0, 1)) + Vector((t.x, t.y, 0)) * 0.12).normalized()     # upright, leaning a touch the fist's way
    foot = g - d * ((g.z - 0.02) / d.z); b = foot + d * L
    tube('wood', [foot + (b - foot) * t for t in np.linspace(0, 1, 6)], [0.017 * s, 0.017 * s, 0.016 * s, 0.016 * s, 0.015 * s, 0.015 * s], seg=12)
    side = d.cross(V(-math.sin(0.44), -math.cos(0.44), 0)).normalized(); side = side if side.x < 0 else -side; top = b - d * 0.05 * s
    n = 9; pts = [top - d * (0.44 - 0.47 * i / (n - 1)) * s + side * 0.01 * s for i in range(n)]
    blade('metal', pts, [s * (0.05 + 0.11 * math.sin(math.pi * (0.15 + 0.8 * i / (n - 1))) ** 0.7) for i in range(n)], side, thick=0.007 * s, subd=2)
    blade('metal', [top, top + d * 0.12 * s, top + d * 0.24 * s], [0.02 * s, 0.014 * s, 0.002 * s], V(1, 0, 0), thick=0.008 * s)
    q = top - d * 0.22 * s
    tube('metal', [q, q - side * 0.07 * s + d * 0.02 * s, q - side * 0.11 * s - d * 0.03 * s, q - side * 0.1 * s - d * 0.08 * s], [0.014 * s, 0.011 * s, 0.007 * s, 0.002 * s], subd=2)
    for t in (0.0, 0.03):   # iron collars where the head meets the haft
        revolve('metal', [(0.02 * s, 0.012 * s), (0.022 * s, 0), (0.02 * s, -0.012 * s)], c=top - d * (0.46 + t * 4) * s, axis=d, seg=16, subd=1)
    return (top - d * 0.15 * s + side * 0.1 * s) if flames else None

def tricorn(J, role='dark', scale=1.0, tilt=0.0, lift=0.25):
    hz, hr = J['hz'], J['hu']; R = hr * 2.1 * scale
    prof = [(0.0, hr * 0.95), (hr * 0.6, hr * 0.92), (hr * 0.95, hr * 0.6), (hr * 1.04, hr * 0.15), (R * 0.75, hr * 0.02), (R, 0.0)]
    def up(a, r, z):
        t = max(0.0, (r - hr * 1.04) / (R - hr * 1.04)); corner = max(0.0, math.cos(3 * a)) ** 4
        return (t * (R - hr) * (0.3 * corner - 0.38 * (1 - corner)), t ** 1.2 * hr * (1.6 - 0.9 * corner))
    return revolve(role, prof, c=(0, 0.004, hz + hr * lift), deform=lambda a, r, z: tuple(u + v for u, v in zip(up(a, r, z), (0, -tilt * r * math.cos(a)))),
                   thick=0.01 * J['s'], subd=2)

def bicorne(J, role='dark'):
    hz, hr, s = J['hz'], J['hu'], J['s']; bm = bmesh.new(); grid = []
    for j in range(7):
        v = j / 6; line = []
        for i in range(21):
            u = (i / 20) * 2 - 1; x = u * hr * 2.0; zt = hr * (1.5 - 1.1 * u * u)
            z = (zt * v); yy = (0.012 * s) * math.sin(v * math.pi) + 0.004 * s * math.sin(u * 9)
            line.append(bm.verts.new((x, yy, hz + hr * 0.55 + z)))
        grid.append(line)
    for j in range(6):
        for i in range(20): bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    mesh_from(bm, role, thick=0.05 * s, subd=2)
    revolve(role, [(0, hr * 1.25), (hr * 0.7, hr * 1.15), (hr * 1.0, hr * 0.8), (hr * 1.08, hr * 0.4), (hr * 1.1, hr * 0.25)], c=(0, 0.004, hz), subd=2)

def keg(J):
    s = J['s']; c = V(0, 0.22 * s + 0.08 * J['fat'] * s, J['hip'] + 0.32 * s); r = 0.17 * s; hh = 0.24 * s
    revolve('wood', [(0, hh), (r * 0.82, hh), (r * 0.86, hh * 0.92), (r, 0), (r * 0.86, -hh * 0.92), (r * 0.82, -hh), (0, -hh)], c=c,
            deform=lambda a, rr, z: (0.002 * s * math.sin(a * 24), 0))
    for zz in (-0.7, -0.4, 0.4, 0.7):
        rr = r * (1 - 0.14 * zz * zz) + 0.004 * s
        revolve('dark', [(rr - 0.004 * s, zz * hh + 0.012 * s), (rr, zz * hh + 0.01 * s), (rr, zz * hh - 0.01 * s), (rr - 0.004 * s, zz * hh - 0.012 * s)], c=c, seg=48, subd=1)
    return c + V(0.07 * s, -0.02 * s, hh + 0.1 * s)

def goggles(F, J):
    """A leather strap round the head and two brass-rimmed lenses pushed up on the brow."""
    hz, u, s = J['hz'], J['hu'], J['s']; f = Field(F['skin'].g, 'strap'); z0 = hz + 0.55 * u
    f.add(ellipsoid((0, 0.1 * u, z0), (1.1 * u, 1.2 * u, 0.6 * u)))
    f.a = np.maximum(np.abs(f.a) - 0.03 * u, np.abs(F['skin'].g.ax[2][None, None, :] - z0) - 0.12 * u)
    F['strap'] = f
    for sx in (-1, 1):
        revolve('metal', [(0, 0.06 * u), (0.2 * u, 0.06 * u), (0.27 * u, 0.03 * u), (0.29 * u, -0.06 * u), (0.22 * u, -0.08 * u)],
                c=(sx * 0.33 * u, -0.98 * u, z0 + 0.06 * u), axis=(0, -1, 0.35), seg=32)

def scarf(F, J, seed=11):
    s, hz, u = J['s'], J['hz'], J['hu']; f = Field(F['skin'].g, 'scarf'); n = v3(J['neck'])
    for i in range(16):   # a loose wrap: overlapping soft rolls round the neck
        a = math.tau * i / 16; f.add(ellipsoid(n + v3((math.sin(a) * 0.065 * s, -math.cos(a) * 0.058 * s + 0.004 * s, 0.035 * s - 0.012 * s * math.cos(a))), (0.032 * s, 0.032 * s, 0.026 * s)), 0.02 * s)
    k = n + v3((0.035 * s, -0.075 * s, 0.0))
    for p, q in ((k, k + v3((0.025 * s, -0.035 * s, -0.12 * s))), (k + v3((0.025 * s, -0.035 * s, -0.12 * s)), k + v3((0.05 * s, -0.025 * s, -0.25 * s)))):
        f.add(rbox((p + q) / 2, (0.03 * s, 0.009 * s, float(np.linalg.norm(q - p)) / 2), frame(q - p, (1, 0, 0)), rad=0.007 * s), 0.015 * s)
    def folds(x, y, z): return -0.005 * s * fold_profile(np.sin(z / s * 140 + np.arctan2(x, -y) * 2 + 1.5 * noise(x, y, z, 30, seed)))
    f.disp(folds, (n - v3((0.12, 0.15, 0.3)) * s, n + v3((0.12, 0.12, 0.1)) * s))
    F['scarf'] = f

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

def fuses(J, count, s_):
    """Lit fuses braided into the beard: dark cords, each with a spark."""
    hz, u, s = J['hz'], J['hu'], J['s']; out = []
    for i in range(count):
        sx = 1 if i % 2 else -1; b = Vector((sx * u * (0.45 + 0.12 * (i // 2)), -0.95 * u, hz - u * (1.3 + 0.4 * (i // 2))))
        pts = [b, b + Vector((sx * u * 0.25, -0.12 * u, 0.1 * u)), b + Vector((sx * u * 0.4, -0.15 * u, 0.32 * u))]
        tube('dark', pts, [0.005 * s] * 3, seg=8); out.append(pts[-1])
    return out

# ---- figures -------------------------------------------------------------------------------------------------------
class Fig:
    """Fields for one figure on a grid sized from its joints; roles name each field's grey."""
    def __init__(self, P, extra_up=0.0, wide=0.0):
        J0 = joints(P); s = J0['s']; fat = P.get('fat', 0.0)
        xs = [abs(J0[k][q][0]) for k in ('wr', 'el', 'sh') for q in ('r', 'l')]
        x = max(xs) + 0.14 * s + wide * s; y0 = 0.3 * s + 0.12 * fat * s + wide * s
        lo = (-x, -y0 - 0.08 * fat * s, -0.005); hi = (x, y0 + 0.06 * s, J0['hz'] + 2.1 * J0['hu'] + extra_up * s)   # room for hair locks above the crown
        self.g = Grid(lo, hi, VOX * s); self.F = {k: Field(self.g, k) for k in ('skin', 'eye', 'dark')}
        self.J = figure(self.F, P); keep(self.F['skin'], (0, 0, 0), (0, 0, 1))
        self.B = bases(self.g, self.J); self.P = P
    def mesh(self, roles):
        obs = []
        for name, f in self.F.items():
            if name.startswith('base') or name == 'tmp': continue
            ob = SB.to_object(f, 'glow' if name.startswith('fire') else roles.get(name, name if name in ROLE else 'cloth'))
            if ob: obs.append(ob)
        return obs

ROLES = dict(skin='skin', eye='eye', dark='dark', shirt='cloth2', trousers='cloth', vest='dark', sash='cloth', bandana='cloth',
             hair='hair', belt='leather', buckle='metal', boots='leather', soles='dark', coat='cloth', beard='hair', strap='leather',
             scarf='cloth2', fire='glow')

def player_A():
    f = Fig(dict(h=1.62, head=1.22, w=0.92, muscle=0.95, grip={'r': 'fist', 'l': 'hold'}, roll={'r': 'out'}, eyes=1.15, jaw=0.9))
    F, B, J = f.F, f.B, f.J
    shirt(F, B, J, sleeves='puff', puff=0.012, cuff_at=0.55); trousers(F, B, J, baggy=0.012, end=0.5, roll=True)
    vest(F, B, J); sash(F, B, J); bandana(F, J)
    obs = f.mesh(dict(ROLES)); cutlass(J); buckler(J, 'wood'); return J
def player_B():
    f = Fig(dict(h=1.58, head=1.22, w=0.9, muscle=0.9, boots=True, grip={'r': 'fist', 'l': 'hold'}, roll={'r': 'out'}, eyes=1.15, jaw=0.9), wide=0.06)
    F, B, J = f.F, f.B, f.J
    shirt(F, B, J, sleeves='long'); trousers(F, B, J, end=0.8); boots(F, B, J, top=0.36, slouch=0.008)
    coat(F, B, J, hem=0.12, ease=0.05, flare=1.3, open_top=0.035, open_bot=0.2, folds=8, fold_amp=0.02, sleeve_scale=1.2, sleeve_long=0.05)
    belt(F, B, J); hair_spiky(F, J, n=9, length=0.7)
    f.mesh(ROLES); tricorn(J, 'dark', scale=1.3, tilt=-0.12, lift=0.5); cutlass(J); buckler(J, 'lid', 0.2); return J
def player_C():
    f = Fig(dict(h=1.65, head=1.18, w=0.95, boots=True, grip={'r': 'fist', 'l': 'hold'}, roll={'r': 'out'}, eyes=1.1))
    F, B, J = f.F, f.B, f.J
    shirt(F, B, J, sleeves='long'); trousers(F, B, J, baggy=0.006, end=0.8); boots(F, B, J, top=0.3, cuff=True)
    coat(F, B, J, hem=0.86, ease=0.03, flare=0.3, open_top=0.04, open_bot=0.1, folds=6, fold_amp=0.01)
    belt(F, B, J); hair_spiky(F, J); goggles(F, J); scarf(F, J)
    f.mesh(ROLES); cutlass(J); buckler(J, 'wheel', 0.15); return J

def captain_A():
    f = Fig(dict(h=2.4, head=1.0, w=1.35, fat=1.0, muscle=1.3, hands=1.25, boots=True, age=1.0, jaw=1.2, grip={'r': 'fist', 'l': 'hook'},
                 roll={'r': 'up'}, arms={'r': dict(el=(-0.42, 0.02, 1.12), wr=(-0.44, -0.14, 0.96)), 'l': dict(el=(0.4, -0.02, 1.12), wr=(0.36, -0.22, 1.02))}), wide=0.1)
    F, B, J = f.F, f.B, f.J
    shirt(F, B, J, sleeves='long'); trousers(F, B, J, end=0.8); boots(F, B, J, top=0.42, cuff=True)
    coat(F, B, J, hem=0.22, ease=0.04, flare=1.0, open_top=0.06, open_bot=0.3, folds=9, fold_amp=0.02)
    sash(F, B, J, side=1); beard(F, J, size=1.35)
    hf = bill(J, 'r', 2.6, flames=0.6)
    tips = fuses(J, 5, J['s'])
    for i, t in enumerate(tips): fire(F, t, 0.08 * J['s'], seed=i, n=1)
    if hf is not None: fire(F, hf, 0.6 * J['s'], seed=9)
    fire(F, V(0.0, 0.08 * J['s'], J['hz'] + J['hu'] * 1.15), 0.5 * J['s'], seed=4)
    f.mesh(ROLES); tricorn(J, 'dark', 1.15, -0.08, lift=-0.05); hook_hand(J, 'l'); return J
def captain_B():
    f = Fig(dict(h=2.5, head=0.92, w=0.88, legs=1.12, muscle=0.85, boots=True, age=1.0, jaw=0.85, grip={'r': 'fist', 'l': 'hook'}, roll={'r': 'up'},
                 arms={'r': dict(el=(-0.27, -0.02, 1.2), wr=(-0.3, -0.18, 1.08)), 'l': dict(el=(0.26, 0.0, 1.16), wr=(0.22, -0.2, 1.1))}), wide=0.12, extra_up=0.15)
    F, B, J = f.F, f.B, f.J
    shirt(F, B, J, sleeves='long'); trousers(F, B, J, end=0.8); boots(F, B, J, top=0.5, cuff=True)
    coat(F, B, J, hem=0.1, ease=0.035, flare=0.8, open_top=0.03, open_bot=0.22, folds=10, fold_amp=0.02)
    belt(F, B, J); beard(F, J, size=0.7, braids=2)
    hf = bill(J, 'r', 3.0, flames=0.9)
    if hf is not None: fire(F, hf, 0.8 * J['s'], seed=3)
    fire(F, V(0, 0.0, J['hz'] + J['hu'] * 1.75), 0.6 * J['s'], seed=5)
    f.mesh(ROLES); bicorne(J, 'dark'); hook_hand(J, 'l'); return J
def captain_C():
    f = Fig(dict(h=2.0, head=1.0, w=1.6, fat=0.9, muscle=1.6, hands=1.4, legs=0.85, boots=True, patch=True, age=1.0, jaw=1.3,
                 grip={'r': 'fist', 'l': 'hook'}, roll={'r': 'up'}, bare=('chest',),
                 arms={'r': dict(el=(-0.4, 0.0, 1.0), wr=(-0.45, -0.14, 0.86)), 'l': dict(el=(0.42, -0.02, 1.0), wr=(0.36, -0.24, 0.92))}), wide=0.12)
    F, B, J = f.F, f.B, f.J
    shirt(F, B, J, sleeves='none', neck='v'); trousers(F, B, J, baggy=0.02, end=0.85); boots(F, B, J, top=0.36, cuff=True)
    sash(F, B, J, side=-1); bandana(F, J); beard(F, J, size=1.0)
    hf = bill(J, 'r', 2.3, flames=0.4)
    if hf is not None: fire(F, hf, 0.4 * J['s'], seed=2)
    kt = keg(J); fire(F, kt, 0.2 * J['s'], seed=7, n=2)
    for i, t in enumerate(fuses(J, 3, J['s'])): fire(F, t, 0.08 * J['s'], seed=20 + i, n=1)
    f.mesh(ROLES); hook_hand(J, 'l'); return J

CAST = [
  ('player', 'The young pirate', [
    ('Bandana kid: open vest, sash, rolled trousers, bare feet, cutlass and wooden buckler', player_A, 1.62),
    ("Dad's coat: coat to the ankles, hat too big, cutlass and a dented pot-lid", player_B, 1.58),
    ('Deckhand: goggles, short jacket, scarf, cutlass and a ship-wheel buckler', player_C, 1.65)]),
  ('captain', 'Captain Brann, the Pillager (Corvel)', [
    ('Bonfire belly: huge raider, fuse-lit beard, hook hand, burning boarding bill', captain_A, 2.4),
    ('Lanky torch: tall and gaunt, burning bicorne, braided beard, hook, a long bill', captain_B, 2.5),
    ('Powder keg: short and wide, bare arms, keg on his back, eyepatch, hook, bill', captain_C, 2.0)]),
]

# ---- render --------------------------------------------------------------------------------------------------------
def render_dir(subject, i, label, fn, h):
    SB.clear(); SB.OPEN[0] = 0; t0 = time.time(); fn()
    obs = [o for o in bpy.context.scene.collection.objects if o.type == 'MESH']; lo, hi = SB.bbox(obs)
    r = max(hi.x - lo.x, hi.y - lo.y) * 0.6 + 0.25
    revolve('ground', [(0, 0), (r * 0.98, 0), (r, -0.01), (r, -0.04)], c=((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, 0), seg=64, subd=0)
    assert SB.OPEN[0] == 0, f'{subject}-{"ABC"[i]}: {SB.OPEN[0]} open or mis-wound edges'
    SB.frame_cam(obs, W, H, yaw=25)
    f = os.path.join(OUT, f'{subject}-{"ABC"[i]}.png'); SB.render(f)
    print('RENDERED', f, f'{time.time() - t0:.1f}s', 'faces', sum(len(o.data.polygons) for o in obs), flush=True)
    return dict(subject=subject, dir='ABC'[i], label=label, h=h, file=os.path.relpath(f, ROOT).replace(os.sep, '/'))

# ---- the picked look (Aleix, "Bright and Bold") -------------------------------------------------------------------
# The judges' picks (pass 224: player B 3/3, Captain A 3/3), coloured from the board's palette: sky 8ec4f0, sea
# 2a92d4, plaster f2c45a / ec9478, roofs d0402a / 2a5aa8, timber 4a2a18, menu gold d9b56b.
PICKS = {
  'player': ('B', "The young pirate: his dad's coat to the ankles, a hat too big, a cutlass and a dented pot-lid.",
             dict(skin=0xeab48a, eye=0xfbf8f0, dark=0x2a1a12, hair=0x3a2418, shirt=0xf4ecd8, trousers=0x9a6a40,
                  coat=0x2a5aa8, boots=0x4a2a18, soles=0x2a1a12, belt=0x5a3420, buckle=0xd9b56b, metal=0xc8ccd4,
                  wood=0x8a5c36, ground=0xc88a4a)),
  'captain': ('A', 'Captain Brann, the Pillager: a raider the size of a door, fuses burning in his beard, a hook and a burning bill.',
              dict(skin=0xd88e6a, eye=0xfbf8f0, dark=0x1e1410, hair=0x2a1a12, beard=0x2a1a12, shirt=0xf4ecd8, trousers=0x4a2a18,
                   coat=0xd0402a, sash=0xf2c45a, boots=0x2a1c14, soles=0x1a120c, metal=0xc8ccd4, wood=0x6a4428,
                   fire=0xffa62a, glow=0xffa62a, ground=0xc88a4a)),
}

def render_look(subject, size=(900, 1200)):
    import sdf_look as LK
    d, line, pal = PICKS[subject]; fn = [x for c in CAST if c[0] == subject for x in c[2]]['ABC'.index(d)][1]
    SB.clear(); SB.OPEN[0] = 0; fn()
    assert SB.OPEN[0] == 0, f'{subject}-{d}: {SB.OPEN[0]} open or mis-wound edges'
    obs = [o for o in bpy.context.scene.collection.objects if o.type == 'MESH']; lo, hi = SB.bbox(obs)
    r = max(hi.x - lo.x, hi.y - lo.y) * 0.6 + 0.25
    revolve('ground', [(0, 0), (r * 0.98, 0), (r, -0.01), (r, -0.04)], c=((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, 0), seg=64, subd=0)
    s = max(hi.z - lo.z, 1.0) / 1.7
    LK.scene(*size); LK.apply(pal, 0.0035 * s); bpy.context.scene.render.film_transparent = True
    SB.frame_cam(obs, *size, yaw=25)
    f = os.path.join(OUT, f'{subject}-{d}-look.png'); SB.render(f); print('LOOK', f, flush=True)

def main():
    if arg('--look'):
        for subject in arg('--look').split(','): render_look(subject)
        return
    os.makedirs(OUT, exist_ok=True); SB.scene_setup(W, H)
    man_f = os.path.join(OUT, 'manifest.json')
    man = json.load(open(man_f)) if os.path.exists(man_f) else {}
    for subject, title, dirs in CAST:
        if ONLY and subject not in ONLY: continue
        prev = {d['dir']: d for d in man.get(subject, {}).get('dirs', [])}
        out = []
        for i, d in enumerate(dirs):
            if DIRS and 'ABC'[i] not in DIRS and 'ABC'[i] in prev: out.append(prev['ABC'[i]]); continue
            out.append(render_dir(subject, i, *d))
        man[subject] = dict(title=title, dirs=out)
    order = [c[0] for c in CAST]
    json.dump({k: man[k] for k in order if k in man}, open(man_f, 'w'), indent=1)

main()
