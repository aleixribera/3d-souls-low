"""Turns simple descriptions (rings along a bone, plates, ropes) into one skinned, painted, shaded mesh."""
import math
import os
import random
import subprocess

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import rig

TAU = math.tau


def hexa(h, k=1.0):
    """'#aabbcc' -> linear RGB, times k."""
    def lin(v):
        v = int(v, 16) / 255
        return (v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) * k
    return (lin(h[1:3]), lin(h[3:5]), lin(h[5:7]))


def mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


def noise(x, seed=0):
    """Smooth 1D noise in [-1, 1]."""
    i = math.floor(x)
    def h(n):
        return random.Random(n * 7919 + seed * 104729).uniform(-1, 1)
    f = x - i
    f = f * f * (3 - 2 * f)
    return h(i) * (1 - f) + h(i + 1) * f


class Ring:
    """One cross-section: a centre, two radii along two axes, and the bones that carry it.

    `bones` is a dict, or a function of the angle returning one. `shape(angle)` scales the radius (folds, flat backs)."""

    def __init__(self, at, rx, ry, bones, u=(1, 0, 0), v=(0, 1, 0), shape=None, lift=None, color=None):
        self.at, self.rx, self.ry, self.bones = Vector(at), rx, ry, bones
        self.u, self.v = Vector(u), Vector(v)
        self.shape, self.lift, self.color = shape, lift, color


class Model:
    def __init__(self, name, prop=None):
        self.name = name
        self.prop = prop
        self.bones = rig.skeleton(prop) if prop else {}
        self.extra = {}
        self.v, self.f, self.c, self.w, self.glow = [], [], [], [], []

    # --- where things are
    def head(self, bone):
        return (self.extra[bone][1] if bone in self.extra else self.bones[bone][1]).copy()

    def between(self, a, b, k):
        return self.head(a).lerp(self.head(b), k)

    # --- parts
    def vert(self, at, color, bones, glow=0.0):
        self.v.append(Vector(at))
        self.c.append(color)
        self.w.append(bones)
        self.glow.append(glow)
        return len(self.v) - 1

    def face(self, *ids):
        self.f.append(ids)

    def loft(self, rings, color, seg=12, caps=(True, True), open_from=None, glow=0.0):
        """Skins the rings. `open_from=(a, b)` leaves the angles outside a..b open (a coat, a hood)."""
        a0, a1 = open_from or (0, TAU)
        count = seg + 1 if open_from else seg
        rows = []
        for ring in rings:
            row = []
            for i in range(count):
                a = a0 + (a1 - a0) * i / seg
                k = ring.shape(a) if ring.shape else 1
                p = ring.at + ring.u * (math.cos(a) * ring.rx * k) + ring.v * (math.sin(a) * ring.ry * k)
                if ring.lift:
                    p = p + Vector((0, 0, ring.lift(a)))
                bones = ring.bones(a) if callable(ring.bones) else ring.bones
                tint = ring.color or color
                row.append(self.vert(p, tint(a) if callable(tint) else tint, bones, glow))
            rows.append(row)
        for r0, r1 in zip(rows, rows[1:]):
            for i in range(seg):
                j = (i + 1) % count
                self.face(r0[i], r0[j], r1[j], r1[i])
        if not open_from:
            if caps[0]:
                self.face(*reversed(rows[0]))
            if caps[1]:
                self.face(*rows[-1])
        return rows

    def limb(self, a, b, radii, bones, color, seg=8, bow=(0, 0, 0), flat=1.0, caps=(True, True), glow=0.0):
        """A tapered tube from point a to b. `radii` is spread along it; `bones(k)` gives the weights at k."""
        a, b = Vector(a), Vector(b)
        axis = (b - a).normalized()
        u = axis.cross(Vector((0, 0, 1)) if abs(axis.z) < 0.9 else Vector((0, 1, 0))).normalized()
        v = axis.cross(u)
        n = len(radii) - 1
        rings = []
        for i, r in enumerate(radii):
            k = i / n
            at = a.lerp(b, k) + Vector(bow) * math.sin(k * math.pi)
            rings.append(Ring(at, r, r * flat, bones(k) if callable(bones) else bones, u, v))
        return self.loft(rings, color, seg, caps, glow=glow)

    def box(self, at, size, bones, color, axes=((1, 0, 0), (0, 1, 0), (0, 0, 1)), taper=1.0, glow=0.0):
        at, (x, y, z) = Vector(at), [Vector(a) for a in axes]
        ids = []
        for sz in (-1, 1):
            t = taper if sz > 0 else 1.0
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                ids.append(self.vert(at + x * (sx * size[0] / 2 * t) + y * (sy * size[1] / 2 * t) + z * (sz * size[2] / 2), color, bones, glow))
        a, b, c, d, e, f, g, h = ids
        for q in ((d, c, b, a), (e, f, g, h), (a, b, f, e), (b, c, g, f), (c, d, h, g), (d, a, e, h)):
            self.face(*q)

    def rope(self, points, r, bones, color, seg=5, twist=True):
        """A rope through points; `bones` a dict or a list with one per point."""
        pts = [Vector(p) for p in points]
        rings = []
        for i, p in enumerate(pts):
            axis = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            u = axis.cross(Vector((0.1, 0.2, 1))).normalized()
            k = 1 + (0.18 if twist and i % 2 else 0)
            rings.append(Ring(p, r * k, r * k, bones[i] if isinstance(bones, list) else bones, u, axis.cross(u)))
        self.loft(rings, color, seg)

    def cloth_bones(self, name, parent, points):
        """A hanging chain; the game swings it. Names are cloth_<name>_<i>."""
        for i, (a, b) in enumerate(zip(points, points[1:])):
            self.extra[f'cloth_{name}_{i}'] = (parent if i == 0 else f'cloth_{name}_{i - 1}', Vector(a), Vector(b))

    # --- finishing
    def grow(self, k, prop):
        """Scales everything built so far; `prop` is the same body at its new size."""
        self.v = [p * k for p in self.v]
        self.extra = {name: (parent, a * k, b * k) for name, (parent, a, b) in self.extra.items()}
        self.bones = rig.skeleton(prop)

    def shade(self, rays=40, reach=0.5, tree=None):
        """Bakes how closed-in each point is into the colour: black gathers where shapes meet."""
        tree = tree or BVHTree.FromPolygons(self.v, self.f)
        normals = [Vector() for _ in self.v]
        for f in self.f:
            p = [self.v[i] for i in f]
            n = (p[1] - p[0]).cross(p[-1] - p[0]) if len(p) < 4 else (p[2] - p[0]).cross(p[3] - p[1])
            for i in f:
                normals[i] += n
        rnd = random.Random(1)
        dirs = []
        while len(dirs) < rays:
            d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)))
            if d.length > 1e-3:
                dirs.append(d.normalized())
        out = []
        for p, n in zip(self.v, normals):
            if n.length < 1e-9:
                out.append(1.0)
                continue
            n.normalize()
            seen = total = 0.0
            for d in dirs:
                k = d.dot(n)
                if k < 0:
                    d, k = -d, -k
                total += k
                hit = tree.ray_cast(p + n * 0.012 * max(1, reach), d, reach)
                seen += k if hit[0] is None else k * min(1.0, hit[3] / reach) * 0.6
            out.append(max(0.0, seen / total))
        return out

    def objects(self, reach, tree=None):
        """The Blender mesh and armature. Vertex colour: rgb is paint, alpha is openness (0 closed in, 1 open)."""
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.v, [], self.f)
        ao = self.shade(reach=reach, tree=tree)
        colors = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for i, c in enumerate(self.c):
            # Glowing paint is told apart by an alpha above 1 once doubled: see ink.ts.
            colors.data[i].color = (*c, 1.0 if self.glow[i] else ao[i] * 0.9)
        mesh.color_attributes.active_color = colors
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        if not self.bones:
            return obj, None
        arm = rig.make_armature(self.name + '_rig', self.bones, self.extra)
        groups = {}
        for i, bones in enumerate(self.w):
            for bone, k in bones.items():
                if k <= 0:
                    continue
                if bone not in groups:
                    groups[bone] = obj.vertex_groups.new(name=bone)
                groups[bone].add([i], k, 'REPLACE')
        obj.parent = arm
        obj.modifiers.new('rig', 'ARMATURE').object = arm
        return obj, arm

    def save(self, look=False, reach=0.5, view=None):
        obj, arm = self.objects(reach)
        path = f'public/models/{self.name}.glb'
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        if arm:
            arm.select_set(True)
        bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_animations=False, export_materials='NONE',
                                  export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_normals=True, export_skins=True)
        print(f'{self.name}: {len(self.v)} points, {len(self.f)} faces, {len(self.extra)} loose bones')
        if look:
            turnaround(self.name, obj, view)


def save_scene(name, models, marks, reach=1.6):
    """Several still meshes in one file, shaded against each other. `marks`: name -> place, exported as empty nodes."""
    rig.reset()
    points, faces = [], []
    # What rises later throws no shade on what is there before it.
    models = sorted(models, key=lambda m: m.name.startswith('rise_'))
    before = None
    for m in models:
        if m.name.startswith('rise_') and before is None:
            before = BVHTree.FromPolygons(points, faces)
        faces += [tuple(i + len(points) for i in f) for f in m.f]
        points += m.v
    tree = BVHTree.FromPolygons(points, faces)
    for m in models:
        m.objects(reach, tree if m.name.startswith('rise_') else before or tree)
    for mark, at in marks.items():
        o = bpy.data.objects.new(mark, None)
        o.location = at
        bpy.context.collection.objects.link(o)
    bpy.ops.export_scene.gltf(filepath=f'public/models/{name}.glb', export_animations=False, export_materials='NONE',
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_normals=True)
    print(f'{name}: {len(points)} points, {len(faces)} faces in {len(models)} meshes, {len(marks)} marks')


def turnaround(name, obj, view=None):
    """Four sides on one sheet, lit like the game: one hard light, black shade."""
    scene = bpy.context.scene
    mat = bpy.data.materials.new('look')
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    paint = tree.nodes.new('ShaderNodeVertexColor')
    paint.layer_name = 'Color'
    toon = tree.nodes.new('ShaderNodeBsdfToon')
    toon.inputs['Size'].default_value, toon.inputs['Smooth'].default_value = 0.75, 0.05
    out = tree.nodes.new('ShaderNodeOutputMaterial')
    tree.links.new(paint.outputs['Color'], toon.inputs['Color'])
    tree.links.new(toon.outputs[0], out.inputs[0])
    obj.data.materials.append(mat)
    box = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    lo, hi = min(p.z for p in box), max(p.z for p in box)
    wide = max(abs(p.x) for p in box) * 2
    size = view or max(hi - lo, wide) * 1.08
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle = 5, 0.01
    sun.rotation_euler = (0.9, 0.0, -0.6)
    scene.collection.objects.link(sun)
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.16, 0.19, 0.25, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    scene.world = world
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type, cam.data.ortho_scale = 'ORTHO', size
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising = 12, False
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x = scene.render.resolution_y = 620
    for side, yaw in (('front', 0), ('quarter', 40), ('side', 90), ('back', 180)):
        a = math.radians(yaw)
        cam.location = (math.sin(a) * 20, -math.cos(a) * 20, (lo + hi) / 2)
        cam.rotation_euler = (math.pi / 2, 0, a)
        sun.rotation_euler = (0.9, 0, a - 0.7)
        scene.render.filepath = os.path.abspath(f'out/look/{name}-{side}.png')
        bpy.ops.render.render(write_still=True)
    shots = [f'out/look/{name}-{side}.png' for side in ('front', 'quarter', 'side', 'back')]
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *[a for s in shots for a in ('-i', s)], '-filter_complex',
                    'xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0', f'out/look/{name}.png'], check=True)
    for s in shots:
        os.remove(s)
