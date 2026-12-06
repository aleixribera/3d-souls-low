# A figure's still for its blind judge (docs/bosses/figure-method.md): builds tools/blender/<stem>.py, draws it in the
# game's cel look (tools/blender/sdf_look.py: banded light, an ink hull) from the front three-quarter, full body, and
# writes a PNG for `node tools/figure-sheet.cjs <png> <reference>`. The in-game frame (anim-strip STYLE=cel) is the
# final word; this is the fast loop (a build and a still in well under a minute).
#   blender -b --factory-startup -P tools/blender/figure_render.py -- <stem> <out.png> [yaw=25] [height=1100] [hide=slot,slot]
import sys, os, math, importlib
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))).replace("\\", "/")
sys.path.insert(0, r"C:/Users/Aleix/.claude/skills/blender/scripts"); sys.path.insert(0, ROOT + "/tools/blender")
import bkit, bpy
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]
stem, out = argv[0], os.path.abspath(argv[1])
yaw = float(argv[2]) if len(argv) > 2 else 25.0
H = int(argv[3]) if len(argv) > 3 else 1100
hide = set(argv[4].split(',')) if len(argv) > 4 and argv[4] else set()
bkit.reset()
import figure_kit as FK0
try: r = bkit.run(f"{ROOT}/tools/blender/{stem}.py")
except Exception as e:   # FIGURE_BODY=1: the boss script baked its bare body and stopped (figure_kit.Doll)
    if type(e).__name__ != 'Doll': raise
    r = {}
import sdf_look as L, sdf_blender as SB
for m in (L,): importlib.reload(m)
LIGHT = (-0.45, -0.75, 0.5)   # toward the light (Blender space): front, his right, above
def toon(h, emit=False):
    # cel bands from the surface's own normal (no lamp, no cast shadow): shadow, mid and lit steps as the game's body bands
    key = ('fr', h, emit)
    if key in L._mats: return L._mats[key]
    m = bpy.data.materials.new(f'fr_{h:06x}'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); col = L.hexrgb(h); e = nt.nodes.new('ShaderNodeEmission')
    if emit: e.inputs['Color'].default_value = (*col, 1); e.inputs['Strength'].default_value = 1.6
    else:
        g = nt.nodes.new('ShaderNodeNewGeometry'); dp = nt.nodes.new('ShaderNodeVectorMath'); dp.operation = 'DOT_PRODUCT'
        ln = Vector(LIGHT).normalized(); dp.inputs[1].default_value = tuple(ln); nt.links.new(g.outputs['Normal'], dp.inputs[0])
        ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'CONSTANT'; els = ramp.color_ramp.elements
        els[0].position = 0.0; els[0].color = (0.45, 0.45, 0.5, 1); els[1].position = 0.08; els[1].color = (0.8, 0.8, 0.8, 1)
        x = els.new(0.55); x.color = (1.08, 1.06, 1.02, 1)
        nt.links.new(dp.outputs['Value'], ramp.inputs[0])
        mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
        mul.inputs[6].default_value = (*col, 1); nt.links.new(ramp.outputs[0], mul.inputs[7]); nt.links.new(mul.outputs[2], e.inputs['Color'])
    nt.links.new(e.outputs[0], out.inputs[0]); m.diffuse_color = (*col, 1); L._mats[key] = m; return m
L.toon = toon

def hexof(c):
    lin = [max(0.0, min(1.0, x)) for x in c[:3]]
    s = [(12.92 * x if x <= 0.0031308 else 1.055 * x ** (1 / 2.4) - 0.055) for x in lin]
    return (int(s[0] * 255) << 16) | (int(s[1] * 255) << 8) | int(s[2] * 255)

obs = [o for o in bpy.context.scene.collection.objects if o.type == 'MESH']
# (pass 452) STATURE=legs=1.3,head=1.15,neck=0.04: the model's js stature (js/bodykit.js statureOf) applied here, so the
# fast still has the game's proportions: legs stretched between the foot line and the hips, all above lifted, the head
# scaled about its bone. The rig's rest heights: hips 0.9, the foot line 0.12, the head bone 1.69 (Blender z = game y).
ST = dict((kv.split('=')[0], float(kv.split('=')[1])) for kv in os.environ.get('STATURE', '').split(',') if '=' in kv)
if ST:
    legs, hd, nk = ST.get('legs', 1.0), ST.get('head', 1.0), ST.get('neck', 0.0)
    hip0, FY = 0.9, 0.12; lift = hip0 * legs - hip0; stretch = (hip0 * legs - FY) / (hip0 - FY)
    for o in obs:
        bone = o.name.split(':')[-1].split('__')[0]; mw = o.matrix_world; inv = mw.inverted()
        for v in o.data.vertices:
            w = mw @ v.co
            if bone == 'head': w = Vector((0, 0, 1.69)) + (w - Vector((0, 0, 1.69))) * hd; w.z += nk
            if bone in ('legL', 'legR', 'kneeL', 'kneeR', 'spin'):
                w.z = w.z if w.z < FY else (FY + (w.z - FY) * stretch if w.z <= hip0 else w.z + lift)
            else: w.z += lift
            v.co = inv @ w
        o.data.update()
    bpy.context.view_layer.update()
for o in obs:
    slot = o.name.split('__')[-1].split('.')[0]
    if slot in hide or slot == 'frost': bpy.data.objects.remove(o); continue
    mat = o.data.materials[0] if o.data.materials else None
    col = tuple(mat.diffuse_color) if mat else (0.6, 0.6, 0.6, 1)
    emit = slot in ('eye',)
    o.data.materials.clear(); o.data.materials.append(L.toon(hexof(col), emit=emit))
    if emit: continue
    o.data.materials.append(L.ink())
    m = o.modifiers.new('ink', 'SOLIDIFY'); m.thickness = -0.006; m.offset = 1.0; m.use_flip_normals = True; m.material_offset = 1; m.use_rim = False
obs = [o for o in bpy.context.scene.collection.objects if o.type == 'MESH']
W = int(H * 0.8)
if not bpy.context.scene.world: bpy.context.scene.world = bpy.data.worlds.new('w')
bpy.context.scene.world.use_nodes = True
L.scene(W, H)
for o in bpy.data.objects:
    if o.type == 'LIGHT': o.data.energy = 1.0
gr = bpy.data.objects.new('ground', bpy.data.meshes.new('ground')); bpy.context.scene.collection.objects.link(gr)
import bmesh
bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, radius=1.2, segments=48); bm.to_mesh(gr.data); bm.free()
gr.data.materials.append(L.toon(0x6b6560))
lo, hi = SB.bbox(obs)
SB.frame_cam(obs, W, H, yaw=yaw, pitch=0.08, lo=lo, hi=hi, margin=1.05)
bpy.context.scene.camera.data.type = 'PERSP'; cam = bpy.context.scene.camera
c = (lo + hi) / 2; dist = (hi.z - lo.z) * 2.6
# (pass 461) YAWS=25,90,180: the same figure from several sides, one PNG each (<out>-<yaw>.png): an item is checked on the
# body from the front, the side and the back, as the item drawings in figure-method.md "Body first, then each item alone"
yaws = [float(y) for y in os.environ['YAWS'].split(',')] if os.environ.get('YAWS') else [yaw]
for yw in yaws:
    a = math.radians(yw)
    cam.location = c + Vector((-math.sin(a) * dist, -math.cos(a) * dist, dist * 0.08))
    cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 50 * 1.0
    cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 36 * (hi.z - lo.z) * 1.08 / dist * 50 / 36
    SB.render(out if len(yaws) == 1 else out[:-4] + f'-{int(yw)}.png')
print('RESULT', {'out': out, 'tris': r.get('tris') if isinstance(r, dict) else None})
