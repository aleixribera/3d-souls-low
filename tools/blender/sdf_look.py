# The picked figures in Aleix's look, "Bright and Bold" (tools/style-boards/directions.cjs `boardc`, reference
# docs/style/board-1-boardc.jpg): noon sun, full colour, three light bands and black ink. EEVEE toon shading (light
# through Shader to RGB, banded by a constant ramp at the board's band stops and levels) and an inverted-hull outline.
import math
import bpy
from mathutils import Vector

BANDS = ((0.0, 0.5), (0.12, 0.92), (0.42, 1.3))   # style.bands: at, level
SKY = 0x8ec4f0; SUN_DIR = (0.45, 0.6, -0.6)

def hexrgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]   # sRGB to linear

_mats = {}
def toon(h, emit=False):
    key = (h, emit)
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new(f'toon_{h:06x}{"_e" if emit else ""}'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); col = hexrgb(h)
    if emit:
        e = nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*col, 1); e.inputs['Strength'].default_value = 1.6
        nt.links.new(e.outputs[0], out.inputs[0])
    else:
        d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs['Color'].default_value = (1, 1, 1, 1)
        s2r = nt.nodes.new('ShaderNodeShaderToRGB'); nt.links.new(d.outputs[0], s2r.inputs[0])
        bw = nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(s2r.outputs[0], bw.inputs[0])
        ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'CONSTANT'
        els = ramp.color_ramp.elements
        while len(els) > 1: els.remove(els[-1])
        for i, (at, lvl) in enumerate(BANDS):
            e = els[0] if i == 0 else els.new(at); e.position = at; e.color = (lvl, lvl, lvl, 1)
        nt.links.new(bw.outputs[0], ramp.inputs[0])
        mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
        mul.inputs[6].default_value = (*col, 1); nt.links.new(ramp.outputs[0], mul.inputs[7])
        e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(mul.outputs[2], e.inputs['Color'])
        nt.links.new(e.outputs[0], out.inputs[0])
    m.diffuse_color = (*col, 1); _mats[key] = m; return m

def ink():
    if 'ink' in _mats: return _mats['ink']
    m = bpy.data.materials.new('ink'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (0.004, 0.004, 0.006, 1)
    nt.links.new(e.outputs[0], out.inputs[0]); m.use_backface_culling = True; _mats['ink'] = m; return m

def apply(palette, ink_w):
    """palette: field or role name -> 0xRRGGBB (a name not in it falls back to its role). Fire glows; all else is banded."""
    for ob in list(bpy.context.scene.collection.objects):
        if ob.type != 'MESH': continue
        name = ob.name.split('.')[0]; role = ob.get('role', name)
        if name.startswith('fire'): h = palette.get('fire', 0xffa62a); mat = toon(h, emit=True)
        else:
            h = palette.get(name, palette.get(role, 0x9a9a9a)); mat = toon(h)
        ob.data.materials.clear(); ob.data.materials.append(mat)
        if name.startswith('fire') or role == 'ground': continue
        ob.data.materials.append(ink())
        m = ob.modifiers.new('ink', 'SOLIDIFY'); m.thickness = -ink_w; m.offset = 1.0; m.use_flip_normals = True
        m.material_offset = 1; m.use_rim = False

def scene(W, H):
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0.0
    w = sc.world; w.use_nodes = True; bg = w.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (*hexrgb(SKY), 1); bg.inputs['Strength'].default_value = 0.15
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = 1.7; sun.data.color = [c for c in hexrgb(0xfff0d8)]
    sun.rotation_euler = Vector((0.75, 0.35, -0.75)).to_track_quat('-Z', 'Y').to_euler()   # light from the front-left, high
    sun.data.angle = 0.02
    try: sc.eevee.use_shadows = True
    except AttributeError: pass
    sc.render.film_transparent = False
