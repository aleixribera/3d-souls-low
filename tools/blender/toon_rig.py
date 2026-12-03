# The world sheet's simple figures (tools/blender/toon.py, PLAN S4a) made into game models (PLAN S4b): one rigid piece per
# game bone (js/rig.js skeleton at scale 1), named <prefix><bone>__<slot>[.n], as figure_lib.py's figures are, so every
# key pose, the walk and the death drive them; the model's `softJoints` bend the seams as one body.
#
# A figure is sculpted in Blender space at game scale (x the figure's left, z up, facing -y: game (x, y, z) is Blender
# (x, -z, y), as snow_lib.G), in the rig's rest pose: arms hanging, fists at the wrists. Each bone's shapes go in their own
# fields, so an arm never fuses into the side it hangs against; a shape that runs across a joint (a robe over the waist, a
# sleeve over the elbow) is cut there by a plane, both halves sharing the cut's edge loop.
#
# Shading (pass 236, the world cards' "blotchy cel bands on the big coats"): a voxel surface carries a ripple a voxel
# wide that a smooth shader hides and the game's light bands show as blotches. Each surface is smoothed, decimated to its
# budget, then smoothed again, so its normals turn as slowly as its shape does.
import math
import bpy, bmesh
import numpy as np
from mathutils import Vector
import sdf_blender as SB
import toon_props as TP

def P(x, y, z):
    """A game point (x left, y up, z forward) in Blender space."""
    return np.array((x, -z, y), dtype=np.float64)

def band(rows, z, w):
    """A band round a loft of rows (a belt, a rope), w high at height z."""
    from sdf_sculpt import Prim, ellipse_loft, v3
    lo = v3((-9, -9, z - w)); hi = v3((9, 9, z + w)); base = ellipse_loft(rows, (lo, hi))
    return Prim(lambda x, y, zz: np.maximum(base(x, y, zz), np.abs(zz - z) - w), lo, hi)

def tris(ob): return sum(len(p.vertices) - 2 for p in ob.data.polygons)

def apply(ob):
    TP.apply_mods(ob)
    return ob

def smooth(ob, it, factor=0.5):
    if it <= 0: return ob
    m = ob.modifiers.new('s', 'SMOOTH'); m.iterations = it; m.factor = factor
    return apply(ob)

def decimate(ob, keep):
    n = tris(ob)
    if n > keep:
        d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = keep / n; d.use_collapse_triangulate = True
        apply(ob)
    return ob

def surface(field, keep, it0=10, it1=6):
    """A field to a mesh object: smoothed past its voxel ripple, decimated to `keep` triangles, smoothed again."""
    ob = SB.to_object(field, field.name, smooth_iter=0)
    if ob is None: return None
    smooth(ob, it0); decimate(ob, keep); smooth(ob, it1, 0.35)
    return ob

def cut(ob, point, normal):
    """Split along a plane: returns (the part on the normal's side, the rest); either may be None. Both keep the cut's
    edge loop, so the halves meet exactly."""
    other = ob.copy(); other.data = ob.data.copy(); bpy.context.scene.collection.objects.link(other)
    out = []
    for o, clear_outer in ((ob, False), (other, True)):
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6, plane_co=Vector(point), plane_no=Vector(normal),
                               clear_inner=not clear_outer, clear_outer=clear_outer)
        bm.to_mesh(o.data); bm.free(); o.data.update()
        if len(o.data.polygons) == 0: bpy.data.objects.remove(o); out.append(None)
        else: o['cut'] = True; out.append(o)
    return out[0], out[1]

class Rig:
    """Collects pieces by (bone, slot); bake() joins each pair into one object named <prefix><bone>__<slot>."""
    def __init__(self, prefix, colours):
        self.prefix, self.colours, self.parts = prefix, colours, {}
    def put(self, bone, slot, ob, outward=True):
        """Add a piece. `outward`: turn its faces out (a revolve about a reversed axis comes out inside-out, and the game
        culls back faces: pass 236's striker head showed as a hollow wire once its wraps fell)."""
        if ob is None: return
        if outward and not ob.get('cut'):
            bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(ob.data); bm.free(); ob.data.update()
        for p in ob.data.polygons: p.use_smooth = True
        self.parts.setdefault((bone, slot), []).append(ob)
    def bake(self):
        import bkit
        names = []
        for (bone, slot), obs in self.parts.items():
            for o in bpy.context.selected_objects: o.select_set(False)
            for o in obs: o.select_set(True)
            bpy.context.view_layer.objects.active = obs[0]
            if len(obs) > 1: bpy.ops.object.join()
            ob = bpy.context.view_layer.objects.active
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            ob.name = f'{self.prefix}{bone}__{slot}'; ob.data.name = ob.name
            ob.data.materials.clear(); bkit.assign(ob, bkit.material(slot, self.colours[slot.split('.')[0]], 0.85, 0.0, 0.0))
            names.append(ob.name)
        # whatever else is in the scene (a field's scraps) is not the figure's
        for o in list(bpy.context.scene.collection.objects):
            if o.type == 'MESH' and o.name not in names: bpy.data.objects.remove(o)
        return names

def report(rig_names):
    obs = [bpy.data.objects[n] for n in rig_names]
    by_bone = {}
    for o in obs: by_bone[o.name.split(':')[-1].split('__')[0]] = by_bone.get(o.name.split(':')[-1].split('__')[0], 0) + tris(o)
    return dict(pieces=len(obs), tris=sum(tris(o) for o in obs), by_bone=by_bone, open=SB.OPEN[0])
