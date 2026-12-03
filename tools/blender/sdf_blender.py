# Blender side of the sculpted figures: fields to meshes, and the sheet's camera and light (PLAN S4a).
import math, os
import bpy
import numpy as np
from mathutils import Vector
from sdf_sculpt import mesh_field

ROLE = {'skin': 0.82, 'cloth': 0.50, 'cloth2': 0.68, 'dark': 0.24, 'metal': 0.86, 'glow': 0.98, 'wood': 0.40,
        'ghost': 0.90, 'ground': 0.60, 'eye': 0.93, 'leather': 0.33, 'hair': 0.2}

OPEN = [0]   # edges not walked exactly once each way, over the meshes since the last reset (world_figures.py checks it)

def to_object(field, role=None, smooth_iter=2):
    m = mesh_field(field)
    if m is None: return None
    pts, quads = m; role = role or field.name
    # invariant: a closed, consistently wound surface: every edge is walked once each way by its two faces (no holes,
    # no patch facing the wrong way); with a positive volume below, every face points out
    d = np.stack([quads, np.roll(quads, -1, 1)], -1).reshape(-1, 2).astype(np.int64); n = len(pts) + 1
    fw, back = d[:, 0] * n + d[:, 1], d[:, 1] * n + d[:, 0]
    u, cnt = np.unique(fw, return_counts=True)
    OPEN[0] += int((cnt != 1).sum()) + int((~np.isin(back, u)).sum())
    me = bpy.data.meshes.new(field.name)
    me.vertices.add(len(pts)); me.vertices.foreach_set('co', pts.astype(np.float32).ravel())
    me.loops.add(quads.size); me.loops.foreach_set('vertex_index', quads.astype(np.int32)[:, ::-1].ravel())
    me.polygons.add(len(quads)); me.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
    me.update(); me.validate()
    ob = bpy.data.objects.new(field.name, me); bpy.context.scene.collection.objects.link(ob)
    v = ROLE.get(role, 0.6); ob.color = (v, v, v, 1); ob['role'] = role
    # outward normals: the signed volume of a closed surface is positive
    if signed_volume(me) < 0: me.flip_normals()
    assert signed_volume(me) > 0, f'{field.name}: inside out'
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), dtype=bool))
    ob = drop_crumbs(ob)
    if smooth_iter:
        m = ob.modifiers.new('s', 'SMOOTH'); m.iterations = smooth_iter; m.factor = 0.5
    return ob

def drop_crumbs(ob, keep=0.01):
    """Delete loose bits under `keep` of the biggest part (slivers a hem cut leaves), then join the rest back."""
    name, role, color = ob.name, ob.get('role'), tuple(ob.color)
    for o in bpy.context.selected_objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.mesh.separate(type='LOOSE')
    sizes = {p.name: len(p.data.vertices) for p in bpy.context.selected_objects}
    if len(sizes) == 1: return ob
    big = max(sizes.values()); kept = [n for n, v in sizes.items() if v >= keep * big]
    for n, v in sizes.items():
        if v < keep * big: bpy.data.objects.remove(bpy.data.objects[n])
    for o in bpy.context.selected_objects: o.select_set(False)
    for n in kept: bpy.data.objects[n].select_set(True)
    bpy.context.view_layer.objects.active = bpy.data.objects[kept[0]]
    if len(kept) > 1: bpy.ops.object.join()
    out = bpy.context.view_layer.objects.active; out.name = name; out['role'] = role; out.color = color
    return out

def signed_volume(me):
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    me.calc_loop_triangles(); tri = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', tri); a, b, c = (co[tri.reshape(-1, 3)[:, i]] for i in range(3))
    return float(np.einsum('ij,ij->i', a, np.cross(b, c)).sum())

def clear():
    for ob in list(bpy.data.objects): bpy.data.objects.remove(ob)
    for me in list(bpy.data.meshes): bpy.data.meshes.remove(me)

def scene_setup(W, H):
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
    sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'OBJECT'; sh.show_object_outline = True
    sh.object_outline_color = (0.06, 0.06, 0.06); sh.show_cavity = True; sh.cavity_type = 'BOTH'
    sh.cavity_ridge_factor = 0.5; sh.cavity_valley_factor = 1.2; sh.show_specular_highlight = False
    sh.show_shadows = True; sh.shadow_intensity = 0.35
    sc.display.render_aa = '16'; sc.render.film_transparent = False
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.color = (0.30, 0.30, 0.31); sc.view_settings.view_transform = 'Standard'

def bbox(obs):
    pts = [ob.matrix_world @ Vector(c) for ob in obs for c in ob.bound_box]
    return Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])

def frame_cam(obs, W, H, yaw=25, pitch=0.12, lo=None, hi=None, margin=1.06):
    sc = bpy.context.scene; cam = sc.camera
    if cam is None:
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'
    if lo is None: lo, hi = bbox(obs)
    c = (lo + hi) / 2; a = math.radians(yaw)
    cam.location = c + Vector((-math.sin(a), -math.cos(a), pitch)) * 40
    cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    m = cam.rotation_euler.to_matrix(); rx, uy = m.col[0], m.col[1]
    pts = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    px = [(p - c).dot(rx) for p in pts]; py = [(p - c).dot(uy) for p in pts]
    cam.location += rx * (max(px) + min(px)) / 2 + uy * (max(py) + min(py)) / 2
    cam.data.ortho_scale = max((max(px) - min(px)), (max(py) - min(py)) * W / H) * margin if W >= H else max((max(px) - min(px)) * H / W, max(py) - min(py)) * margin
    return cam

def render(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
