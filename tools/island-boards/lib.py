# Island style boards (docs/islands/): primitives, a cel material with ink outlines, and the figures of the island
# sheets, built headless. Design sketches, not game models: big clear shapes so a silhouette and a palette read.
# Units metres, z up, figures face -y.
import bpy, math, sys, os, random
from mathutils import Vector, Euler

def hexc(h, a=1.0):
    h = h.lstrip('#'); return (int(h[0:2], 16) / 255) ** 2.2, (int(h[2:4], 16) / 255) ** 2.2, (int(h[4:6], 16) / 255) ** 2.2, a

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try: sc.render.engine = eng; break
        except TypeError: pass
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'Standard'
    try: sc.eevee.taa_render_samples = 24
    except AttributeError: pass
    w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
    return sc

_MATS = {}
def mat(color, glow=0.0, bands=(0.22, 0.55), lo=0.42, mid=0.78, name=None):
    """Cel: three flat light bands of the base colour, plus an emission for glowing things."""
    key = (color, glow, bands, lo, mid)
    if key in _MATS: return _MATS[key]
    m = bpy.data.materials.new(name or ('m' + color.strip('#') + str(glow))); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    c = hexc(color)
    if glow >= 1.0:
        em = nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = c; em.inputs[1].default_value = glow
        nt.links.new(em.outputs[0], out.inputs[0]); _MATS[key] = m; return m
    dif = nt.nodes.new('ShaderNodeBsdfDiffuse'); dif.inputs[0].default_value = (1, 1, 1, 1)
    s2r = nt.nodes.new('ShaderNodeShaderToRGB'); nt.links.new(dif.outputs[0], s2r.inputs[0])
    bw = nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(s2r.outputs[0], bw.inputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'CONSTANT'
    e = ramp.color_ramp.elements; e[0].position = 0.0; e[0].color = (lo, lo, lo, 1)
    e[1].position = bands[0]; e[1].color = (mid, mid, mid, 1)
    e3 = e.new(bands[1]); e3.color = (1.0, 1.0, 1.0, 1)
    nt.links.new(bw.outputs[0], ramp.inputs[0])
    mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1.0
    nt.links.new(ramp.outputs[0], mul.inputs[6]); mul.inputs[7].default_value = c
    em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(mul.outputs[2], em.inputs[0])
    em.inputs[1].default_value = 1.0 + glow
    nt.links.new(em.outputs[0], out.inputs[0])
    _MATS[key] = m; return m

_INK = {}
def ink_mat(col='#0a0a10'):
    if col in _INK: return _INK[col]
    m = bpy.data.materials.new('ink' + col); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
    em.inputs[0].default_value = hexc(col); nt.links.new(em.outputs[0], out.inputs[0])
    m.use_backface_culling = True
    _INK[col] = m; return m

INK = {'w': 0.03, 'col': '#0a0a10', 'on': True}
def finish(o, m, ink=None):
    o.data.materials.append(m)
    w = INK['w'] if ink is None else ink
    if INK['on'] and w > 0:
        o.data.materials.append(ink_mat(INK['col']))
        s = o.modifiers.new('ink', 'SOLIDIFY'); s.thickness = w; s.offset = 1.0; s.use_flip_normals = True
        s.material_offset = 1; s.use_rim = False
    for p in o.data.polygons: p.use_smooth = True
    return o

def _place(o, loc, rot, scale):
    o.location = loc; o.rotation_euler = Euler([math.radians(a) for a in rot]); o.scale = scale; return o

def box(loc, size, m, rot=(0, 0, 0), ink=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object
    _place(o, loc, rot, size)
    if bevel:
        b = o.modifiers.new('bev', 'BEVEL'); b.width = bevel; b.segments = 2
    for p in o.data.polygons: pass
    finish(o, m, ink)
    for p in o.data.polygons: p.use_smooth = False
    return o

def ball(loc, r, m, scale=(1, 1, 1), rot=(0, 0, 0), ink=None, seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1); o = bpy.context.object
    _place(o, loc, rot, (r * scale[0], r * scale[1], r * scale[2])); return finish(o, m, ink)

def cyl(loc, r, h, m, rot=(0, 0, 0), r2=None, ink=None, seg=20, scale_xy=(1, 1)):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=h); o = bpy.context.object
    _place(o, loc, rot, (scale_xy[0], scale_xy[1], 1)); return finish(o, m, ink)

def rod(a, b, r, m, r2=None, ink=None, seg=12):
    """A cylinder from point a to point b."""
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
    o = bpy.context.object; o.location = (a + b) / 2
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return finish(o, m, ink)

def torus(loc, R, r, m, rot=(0, 0, 0), ink=None, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=32, minor_segments=10)
    o = bpy.context.object; _place(o, loc, rot, scale); return finish(o, m, ink)

def group(objs, loc=(0, 0, 0), rot=0.0, s=1.0):
    e = bpy.data.objects.new('grp', None); bpy.context.scene.collection.objects.link(e)
    for o in objs: o.parent = e
    e.location = loc; e.rotation_euler = (0, 0, math.radians(rot)); e.scale = (s, s, s); return e

class Rec:
    """Collects every object made while it is open, so a figure can be moved as one."""
    def __enter__(self):
        self.before = set(bpy.data.objects); return self
    def __exit__(self, *a):
        self.objs = [o for o in bpy.data.objects if o not in self.before and o.parent is None]

def stripes(cx, cy, z0, z1, r0, r1, n, ca, cb, scale_xy=(1, 0.8)):
    out = []
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        za, zb = z0 + (z1 - z0) * t0, z0 + (z1 - z0) * t1
        out.append(cyl((cx, cy, (za + zb) / 2), r0 + (r1 - r0) * t0, zb - za, mat(ca if i % 2 == 0 else cb),
                       r2=r0 + (r1 - r0) * t1, scale_xy=scale_xy, ink=0.0 if 0 < i < n - 1 else None))
    return out

# ---- figures --------------------------------------------------------------------------------------------------------
def player(at=(0, 0, 0), rot=0, s=1.0):
    with Rec() as R:
        coat, skin, hat, dark = mat('#2f5fa8'), mat('#f0c49a'), mat('#2a2230'), mat('#3a2a20')
        cyl((0, 0, 0.55), 0.26, 0.95, coat, r2=0.17)
        cyl((0.08, 0, 0.1), 0.07, 0.2, dark); cyl((-0.08, 0, 0.1), 0.07, 0.2, dark)
        ball((0, -0.02, 1.2), 0.17, skin)
        cyl((0, 0, 1.36), 0.3, 0.12, hat, r2=0.18, scale_xy=(1.0, 0.75))
        rod((-0.22, -0.05, 0.85), (-0.3, -0.15, 0.62), 0.06, coat)
        rod((-0.3, -0.15, 0.62), (-0.62, -0.5, 1.0), 0.025, mat('#d8dce4'))
        cyl((0.32, -0.12, 0.8), 0.24, 0.05, mat('#8a8e96'), rot=(90, 0, -20))
    return group(R.objs, at, rot, s)

def stagman(at=(0, 0, 0), rot=0, s=1.0, glow=4.0):
    """The Antlered Crew: a stranded pirate in a stag skull and antler crown, two boathooks. ~1.95 m to the tines."""
    with Rec() as R:
        coat, bone, dark, wood, rope = mat('#a8402e'), mat('#ece2c8'), mat('#2c2622'), mat('#6a4a30'), mat('#b89a62')
        cyl((0, 0.05, 0.62), 0.3, 0.7, coat, r2=0.22, rot=(14, 0, 0))
        rod((0.12, 0, 0.0), (0.14, 0.02, 0.45), 0.07, dark); rod((-0.12, 0, 0.0), (-0.14, 0.02, 0.45), 0.07, dark)
        ball((0, -0.2, 1.05), 0.17, bone, scale=(0.8, 1.4, 0.9))
        ball((0.06, -0.38, 1.07), 0.03, mat('#5af0e0', 6)); ball((-0.06, -0.38, 1.07), 0.03, mat('#5af0e0', 6))
        for sx in (1, -1):
            rod((0.08 * sx, -0.1, 1.15), (0.3 * sx, -0.05, 1.55), 0.03, bone)
            rod((0.3 * sx, -0.05, 1.55), (0.42 * sx, 0.0, 1.85), 0.022, bone)
            rod((0.24 * sx, -0.07, 1.45), (0.4 * sx, -0.22, 1.6), 0.018, bone)
            ball((0.42 * sx, 0.0, 1.86), 0.06, mat('#5af0e0', glow), scale=(1, 1, 0.6))
            # the boathooks, low and forward like antlers
            rod((0.25 * sx, -0.1, 0.75), (0.5 * sx, -0.9, 0.35), 0.03, wood)
            torus((0.52 * sx, -0.95, 0.42), 0.09, 0.02, mat('#7a8088'), rot=(0, 90, 0))
            rod((0.18 * sx, -0.05, 0.85), (0.27 * sx, -0.25, 0.72), 0.06, coat)
        cyl((0, 0.15, 0.95), 0.18, 0.25, mat('#3c6a3a'), r2=0.1)
    return group(R.objs, at, rot, s)

def barrelback(at=(0, 0, 0), rot=0, s=1.0):
    """A hermit crab the size of a cart, in a rum cask, one great coral claw. ~2.1 m."""
    with Rec() as R:
        stave, hoop, coral, leg, moss = mat('#7a5232'), mat('#2e2a28'), mat('#e8703a'), mat('#c05a34'), mat('#4e8a3e')
        cyl((0, 0.35, 1.25), 0.72, 1.6, stave, rot=(70, 0, 0), r2=0.6)
        for d in (-0.45, 0.2, 0.75):
            torus((0, 0.35 + d * 0.94, 1.25 + d * 0.34), 0.74 - d * 0.08, 0.05, hoop, rot=(70, 0, 0))
        ball((0, 0.7, 1.85), 0.55, moss, scale=(1.1, 1.2, 0.45))
        for i in range(5):
            ball((-0.35 + i * 0.18, 0.55 + (i % 2) * 0.3, 1.98), 0.07, mat('#ff5ac8', 5))
        for sx in (1, -1):
            for k, y in enumerate((-0.25, 0.05, 0.35)):
                kx = 0.55 + k * 0.05
                rod((0.35 * sx, y, 0.9), (kx * 1.6 * sx, y - 0.1, 0.85), 0.05, leg)
                rod((kx * 1.6 * sx, y - 0.1, 0.85), (kx * 1.9 * sx, y - 0.25, 0.0), 0.04, leg, r2=0.01)
        rod((0, -0.45, 1.1), (0.08, -0.6, 1.45), 0.02, leg); rod((0, -0.45, 1.1), (-0.08, -0.6, 1.45), 0.02, leg)
        ball((0.08, -0.6, 1.48), 0.05, mat('#101010')); ball((-0.08, -0.6, 1.48), 0.05, mat('#101010'))
        # the great claw, held up, and the small one
        rod((-0.4, -0.4, 1.0), (-0.75, -0.8, 1.3), 0.12, coral)
        ball((-0.85, -1.05, 1.45), 0.36, coral, scale=(0.8, 1.3, 0.9))
        rod((-0.85, -1.35, 1.55), (-0.8, -1.8, 1.75), 0.11, coral, r2=0.02)
        rod((-0.85, -1.35, 1.35), (-0.85, -1.75, 1.25), 0.08, coral, r2=0.02)
        rod((0.4, -0.4, 0.95), (0.55, -0.85, 0.8), 0.06, coral)
        ball((0.58, -0.95, 0.78), 0.12, coral, scale=(0.8, 1.3, 0.8))
    return group(R.objs, at, rot, s)

def quad(at, rot, s, hide, mane, bone, eye, antler_glow=None, hats=False, gaunt=True):
    """A stag on four legs, 1 unit = the Hunger's own scale (5 m to the tines at s=1)."""
    with Rec() as R:
        ball((0, 0.3, 2.45), 1.0, hide, scale=(0.62, 1.45, 0.62))            # barrel
        ball((0, -0.45, 2.9), 0.75, mane, scale=(0.75, 0.8, 0.85))           # withers under the mane
        for i in range(7):                                                   # quills along the spine
            rod((0, -0.6 + i * 0.32, 3.2 - i * 0.06), (0, -0.5 + i * 0.32 + 0.25, 3.75 - i * 0.12), 0.09, mane, r2=0.01)
        if gaunt:
            for i in range(4):
                for sx in (1, -1):
                    torus((0.0, 0.05 + i * 0.25, 2.4), 0.6, 0.035, bone, rot=(90, 0, 90), scale=(1.05, 1, 1))
        legs = [(-0.38, -0.55), (0.38, -0.55), (-0.32, 1.25), (0.32, 1.25)]
        for x, y in legs:
            rod((x, y, 2.3), (x * 1.1, y - 0.1, 1.2), 0.15, hide, r2=0.1)
            rod((x * 1.1, y - 0.1, 1.2), (x * 1.1, y + 0.05, 0.12), 0.09, hide, r2=0.07)
            cyl((x * 1.1, y + 0.02, 0.07), 0.13, 0.14, mat('#1e1a18'))
        rod((0, -0.8, 3.0), (0, -1.55, 3.55), 0.32, mane, r2=0.24)           # neck
        ball((0, -1.95, 3.55), 0.36, bone, scale=(0.75, 1.5, 0.7), rot=(-25, 0, 0))   # skull, long
        rod((0, -2.2, 3.4), (0, -2.55, 3.12), 0.16, bone, r2=0.1)            # snout
        rod((0, -2.15, 3.25), (0, -2.45, 2.95), 0.1, mat('#7a1a1a'), r2=0.05)  # open jaw
        for sx in (1, -1):
            ball((0.2 * sx, -2.0, 3.62), 0.075, eye)
            b0 = Vector((0.15 * sx, -1.8, 3.85)); b1 = Vector((0.75 * sx, -1.5, 4.6)); b2 = Vector((1.3 * sx, -1.2, 5.3))
            rod(b0, b1, 0.08, bone, r2=0.06); rod(b1, b2, 0.06, bone, r2=0.035)
            for t, L in ((0.2, 0.6), (0.55, 0.55), (0.9, 0.5)):
                p = b0.lerp(b2, t); rod(p, p + Vector((0.25 * sx, -0.35, 0.35 + L * 0.3)), 0.04, bone, r2=0.01)
                if antler_glow:
                    ball(p + Vector((0.25 * sx, -0.35, 0.4 + L * 0.3)), 0.09, antler_glow, scale=(1.3, 1.3, 0.55))
            rod(b0 + Vector((0, -0.1, 0)), b0 + Vector((0.2 * sx, -0.75, 0.15)), 0.04, bone, r2=0.01)  # brow tine
        if hats:
            cyl((0.95, -1.38, 4.9), 0.38, 0.22, mat('#d23a2a'), r2=0.22, rot=(15, -20, 0), scale_xy=(1, 0.75))
            cyl((-1.25, -1.22, 5.2), 0.36, 0.22, mat('#2a5ad0'), r2=0.2, rot=(-10, 25, 0), scale_xy=(1, 0.75))
        rod((0, 1.4, 2.6), (0, 1.75, 2.1), 0.1, mane, r2=0.02)
    return group(R.objs, at, rot, s)

def hunger(at=(0, 0, 0), rot=0, s=1.0, dark=False):
    """The Antlered Hunger, 5 m to the tines: a predator's stance, head held low before a hump of black quills,
    a long bare skull with deep sockets and an open fanged jaw, gaunt ribbed flanks, taloned forefeet, a crown of
    antlers wider than it is tall, two crews' hats speared on the tines."""
    # colours from the game's model (docs/islands/mosshorn/boss/, pass 367): rust hide, near-black quills, yellow eyes, lime moss
    hide, mane, bone, eye = mat('#7a3418'), mat('#2a1c18'), mat('#eadcc0'), mat('#ffd400', 9)
    rib, maw, moss = mat('#c8b890'), mat('#c0201a'), mat('#6ad03a', 1.5)
    with Rec() as R:
        ball((0, 0.5, 2.3), 1.0, hide, scale=(0.7, 1.5, 0.66))                  # starved barrel, hips higher at the back
        ball((0, -0.55, 2.75), 1.05, mane, scale=(0.95, 0.95, 1.0))             # heavy shoulders under the mane
        ball((0, -0.35, 3.45), 0.8, mane, scale=(0.8, 1.0, 0.7))                # the hump
        for i in range(11):                                                     # quills: hump to tail
            y = -0.9 + i * 0.27; z = 3.95 - abs(i - 2) * 0.17
            rod((0, y, z - 0.4), (0.0, y + 0.35, z + 0.55 - i * 0.03), 0.13, mane, r2=0.01)
            for sx in (1, -1):
                if i < 6: rod((0.35 * sx, y, z - 0.6), (0.75 * sx, y + 0.3, z + 0.05), 0.09, mane, r2=0.01)
        for i in range(5):                                                      # bare ribs down each flank
            for sx in (1, -1):
                rod((0.62 * sx, 0.0 + i * 0.3, 2.75), (0.7 * sx, 0.15 + i * 0.3, 1.95), 0.06, rib, r2=0.04)
        legs = [(-0.5, -0.75, 1), (0.5, -0.85, 1), (-0.42, 1.35, 0), (0.42, 1.35, 0)]
        for x, y, front in legs:
            k = (x * 1.15, y - (0.35 if front else -0.25), 1.25)
            rod((x, y, 2.4), k, 0.24 if front else 0.2, hide if not front else mane, r2=0.13)
            ball(k, 0.15, hide)
            rod(k, (x * 1.15, y - 0.05, 0.15), 0.11, hide, r2=0.08)
            if front:
                for t in (-0.12, 0.0, 0.12):
                    rod((x * 1.15 + t, y - 0.1, 0.12), (x * 1.15 + t * 1.6, y - 0.55, 0.0), 0.05, bone, r2=0.005)
            else:
                cyl((x * 1.15, y - 0.05, 0.08), 0.15, 0.16, mat('#1e1a18'))
        rod((0, -1.0, 3.0), (0, -1.75, 2.7), 0.42, mane, r2=0.3)                  # neck thrust forward and down
        ball((0, -2.25, 2.62), 0.42, bone, scale=(0.72, 1.55, 0.66), rot=(12, 0, 0))   # long skull, low
        box((0, -2.05, 2.95), (0.62, 0.32, 0.12), bone, rot=(12, 0, 0))          # heavy brow
        rod((0, -2.65, 2.5), (0, -3.05, 2.32), 0.2, bone, r2=0.11)               # snout
        rod((0, -2.45, 2.25), (0, -2.95, 1.9), 0.13, bone, r2=0.07)              # jaw hung open
        ball((0, -2.55, 2.3), 0.18, maw, scale=(1, 1.6, 0.8))
        for sx in (1, -1):
            for t in (0.0, 0.35):
                rod((0.07 * sx, -2.75 - t * 0.6, 2.38 - t * 0.1), (0.07 * sx, -2.75 - t * 0.6, 2.18 - t * 0.1), 0.03, bone, r2=0.002, ink=0.01)
            ball((0.2 * sx, -2.2, 2.83), 0.12, mat('#050406'), ink=0)            # deep socket
            ball((0.23 * sx, -2.27, 2.83), 0.06, eye, ink=0)
            b0 = Vector((0.2 * sx, -1.95, 3.05)); b1 = Vector((1.1 * sx, -1.7, 4.0)); b2 = Vector((2.1 * sx, -1.5, 4.9)); b3 = Vector((2.5 * sx, -2.1, 5.6))
            rod(b0, b1, 0.15, bone, r2=0.11); rod(b1, b2, 0.11, bone, r2=0.08); rod(b2, b3, 0.08, bone, r2=0.02)
            rod(b0 + Vector((0.05 * sx, -0.05, 0.05)), b0 + Vector((0.35 * sx, -0.95, 0.15)), 0.06, bone, r2=0.01)   # brow tine over the face
            for p, d in ((b1, (0.1, -0.7, 0.9)), (b1.lerp(b2, 0.5), (0.2, -0.6, 1.0)), (b2, (0.45, -0.3, 0.9)), (b2, (0.1, 0.4, 0.8))):
                rod(p, p + Vector((d[0] * sx, d[1], d[2])), 0.06, bone, r2=0.008)
            for p in (b1, b1.lerp(b2, 0.6)):
                rod(p, p + Vector((0.05 * sx, 0.05, -0.9)), 0.05, moss, r2=0.01, ink=0.01)   # moss hanging off the tines
            if dark:
                ball(b2 + Vector((0.45 * sx, -0.3, 0.9)), 0.11, mat('#5af0e0', 6), ink=0)
        cyl((1.85, -1.75, 5.05), 0.42, 0.26, mat('#b02a22'), r2=0.24, rot=(18, -22, 0), scale_xy=(1, 0.75))
        cyl((-2.3, -1.95, 5.5), 0.4, 0.26, mat('#2a4aa0'), r2=0.22, rot=(-12, 28, 0), scale_xy=(1, 0.75))
        rod((0, 1.6, 2.6), (0, 2.0, 2.0), 0.12, mane, r2=0.02)
    g = group(R.objs, at, rot, s); g.rotation_euler[0] = math.radians(-12); return g   # chest high, as the game's stands

def yearling(at=(0, 0, 0), rot=0, s=0.56):
    return quad(at, rot, s, mat('#6a5a3a'), mat('#3e6a3a'), mat('#c8b894'), mat('#ffb43a', 6),
                antler_glow=mat('#ff5ac8', 7), gaunt=False)

def chain_pair(at=(0, 0, 0), rot=0, s=1.0):
    """Two convicts chained ankle to ankle, a ball on the chain between: one foe, two bodies."""
    with Rec() as R:
        skin, iron = mat('#e0b48a'), mat('#24262c')
        for k, (x, lean) in enumerate(((-0.75, -8), (0.75, 8))):
            stripes(x, 0, 0.5, 1.35, 0.27, 0.32, 6, '#24262c', '#f4f0e6')
            rod((x - 0.1, 0, 0.0), (x - 0.1, 0, 0.5), 0.08, mat('#f4f0e6')); rod((x + 0.1, 0, 0.0), (x + 0.1, 0, 0.5), 0.08, mat('#24262c'))
            ball((x, -0.02, 1.55), 0.2, skin)
            cyl((x, 0, 1.72), 0.2, 0.08, mat('#24262c'), r2=0.16)
            arm_end = (x + (0.55 if k == 0 else -0.25), -0.35, 1.5 if k == 0 else 0.7)
            rod((x + 0.28 * (1 if k == 0 else -1), 0, 1.25), arm_end, 0.08, skin)
            torus((x, 0, 0.1), 0.12, 0.03, iron, rot=(0, 0, 0))
        rod((-0.75, 0, 0.08), (0.0, -0.4, 0.25), 0.03, iron); rod((0.0, -0.4, 0.25), (0.75, 0, 0.08), 0.03, iron)
        ball((-0.15, -0.55, 1.75), 0.3, iron)                               # the ball, swung up by the first
        rod((-0.2, -0.35, 1.5), (-0.15, -0.5, 1.6), 0.025, iron)
    return group(R.objs, at, rot, s)

def turnkey(at=(0, 0, 0), rot=0, s=1.0):
    """The warder on his rounds: his master's slate coat and rust leathers, stovepipe cap, a giant key and a ring of manacles. ~2.4 m."""
    with Rec() as R:
        navy, brass, skin, iron = mat('#3a4664'), mat('#e0b040'), mat('#e8c09a'), mat('#2a2c30')
        cyl((0, 0, 0.75), 0.48, 1.4, navy, r2=0.36)
        ball((0, -0.05, 1.3), 0.45, navy, scale=(1, 0.85, 0.9))
        for z in (0.9, 1.15, 1.4): ball((0, -0.43, z), 0.04, brass, ink=0)
        ball((0, -0.02, 1.85), 0.22, skin)
        cyl((0, 0, 2.2), 0.19, 0.45, navy, r2=0.2); cyl((0, -0.05, 2.0), 0.28, 0.05, navy)
        rod((0.45, 0, 1.6), (0.7, -0.3, 1.05), 0.11, navy)
        rod((0.72, -0.35, 1.0), (0.85, -0.6, 2.3), 0.05, iron)               # key shaft, held up
        torus((0.88, -0.65, 2.45), 0.16, 0.04, iron, rot=(90, 0, 70))
        box((0.78, -0.48, 1.05), (0.06, 0.22, 0.28), iron)
        rod((-0.45, 0, 1.6), (-0.62, -0.1, 1.0), 0.11, navy)
        torus((-0.62, -0.1, 0.85), 0.2, 0.025, iron, rot=(70, 0, 0))           # ring of manacles
        box((0, -0.47, 0.8), (0.6, 0.08, 1.0), mat('#a8442a'))               # rust leather apron, as his master's
        cyl((-0.3, -0.35, 0.65), 0.1, 0.22, mat('#ffd860', 6))               # lantern
    return group(R.objs, at, rot, s)

def trusty(at=(0, 0, 0), rot=0, s=1.0):
    """Bertil's favourite: a huge convict in a gaoler's cap Bertil gave him, his own little cage. ~2.9 m."""
    with Rec() as R:
        skin, iron = mat('#d8a882'), mat('#2a2c30')
        stripes(0, 0, 0.9, 2.2, 0.5, 0.62, 7, '#24262c', '#f4f0e6', scale_xy=(1, 0.8))
        rod((-0.22, 0, 0), (-0.25, 0, 0.95), 0.16, mat('#f4f0e6')); rod((0.22, 0, 0), (0.25, 0, 0.95), 0.16, mat('#24262c'))
        ball((0, -0.25, 2.35), 0.25, skin)
        cyl((0, -0.25, 2.62), 0.14, 0.1, mat('#3a4664'), r2=0.12)
        rod((-0.62, 0, 2.0), (-1.0, -0.4, 1.4), 0.17, skin); rod((-1.0, -0.4, 1.4), (-1.0, -0.7, 2.2), 0.14, skin)
        # the little cage on his palm, a crab in it
        cyl((-1.0, -0.75, 2.3), 0.3, 0.05, iron)
        for i in range(10):
            a = i / 10 * math.tau
            rod((-1.0 + 0.28 * math.cos(a), -0.75 + 0.28 * math.sin(a), 2.3), (-1.0 + 0.18 * math.cos(a), -0.75 + 0.18 * math.sin(a), 2.85), 0.015, iron, ink=0.01)
        stripes(-1.0, -0.75, 2.33, 2.55, 0.06, 0.05, 3, '#24262c', '#f4f0e6'); ball((-1.0, -0.75, 2.6), 0.05, mat('#e0b48a'))
        rod((0.62, 0, 2.0), (0.9, -0.3, 1.2), 0.17, skin)
        rod((0.92, -0.35, 1.1), (1.1, -0.2, 0.3), 0.1, mat('#5a4030'))          # a cell door bar for a club
    return group(R.objs, at, rot, s)

def bertil(at=(0, 0, 0), rot=0, s=1.0, lamp=False):
    """Big Bertil, 5 m, as pass 358's model draws him (docs/islands/hookrock/boss/, pass 367): a slate coat under a matted
    fur hump, a rust leather apron past the hem, a rusted bucket helm with burning eye slits over a grin of jagged white
    teeth, sallow forearms, a rust key whose bow is two crossed rings, a black iron cage of prisoners, a lantern at the hip."""
    with Rec() as R:
        slate, slate2, fur, rust, skin, iron, white = mat('#3c4456'), mat('#4a5266'), mat('#8a6a48'), mat('#a8442a'), mat('#c8a070'), mat('#1e1e24'), mat('#f6f2ea')
        boot, band, eye = mat('#2a2226'), mat('#b0302a'), mat('#ff8a2a', 9 if lamp else 6)
        for sx in (-1, 1):
            cyl((0.6 * sx, 0, 0.55), 0.42, 1.1, boot, r2=0.36); cyl((0.6 * sx, 0, 1.25), 0.38, 0.3, band, r2=0.4)
            cyl((0.6 * sx, 0, 1.6), 0.4, 0.5, slate)
        cyl((0, 0, 2.55), 1.2, 1.9, slate, r2=1.05)
        box((0, -1.08, 2.2), (1.3, 0.12, 1.9), rust, rot=(4, 0, 0))           # the apron, past the hem
        cyl((0, 0, 3.1), 1.16, 0.22, mat('#5a2a1e'), r2=1.16)                # belt
        ball((0, 0.15, 3.75), 1.3, slate2, scale=(1.2, 0.95, 0.75))
        ball((0, 0.45, 4.45), 1.05, fur, scale=(1.25, 0.95, 0.6))            # the fur hump over his head
        cyl((0, -0.75, 4.05), 0.55, 0.95, rust, rot=(-12, 0, 0), r2=0.5)     # bucket helm, sunk forward
        for i in range(9):                                                   # the grin: jagged white teeth
            x = -0.36 + i * 0.09
            box((x, -1.28, 3.86 - (0.03 if i % 2 else 0)), (0.06, 0.05, 0.16 if i % 2 else 0.12), white, rot=(-12, 0, 0), ink=0)
        for sx in (-1, 1):
            box((0.2 * sx, -1.3, 4.22), (0.24, 0.05, 0.07), eye, rot=(-12, 0, 18 * sx), ink=0)   # burning eye slits
        # key arm: sallow forearm, the rust key, its bow two crossed rings
        rod((1.3, 0, 3.8), (1.8, -0.5, 2.8), 0.34, slate2); rod((1.8, -0.5, 2.8), (1.95, -0.9, 2.3), 0.28, skin)
        rod((1.95, -1.0, 2.25), (2.5, -1.7, 4.9), 0.11, rust)
        torus((2.62, -1.85, 5.3), 0.45, 0.11, rust, rot=(70, 0, 40)); torus((2.62, -1.85, 5.3), 0.45, 0.11, rust, rot=(70, 90, 40))
        for k in range(3): box((1.95 + k * 0.06, -0.95, 1.95 - k * 0.22), (0.4, 0.12, 0.12), rust)
        # cage arm, palm up, the black cage of prisoners
        rod((-1.3, 0, 3.8), (-1.8, -0.6, 2.85), 0.34, slate2); rod((-1.8, -0.6, 2.85), (-1.9, -1.3, 3.0), 0.28, skin)
        cyl((-1.95, -1.5, 3.1), 0.72, 0.12, iron)
        for i in range(14):
            a = i / 14 * math.tau
            rod((-1.95 + 0.68 * math.cos(a), -1.5 + 0.68 * math.sin(a), 3.15), (-1.95 + 0.3 * math.cos(a), -1.5 + 0.3 * math.sin(a), 4.5), 0.035, iron, ink=0.015)
        torus((-1.95, -1.5, 4.55), 0.3, 0.05, iron)
        for dx, dy in ((-0.2, 0.05), (0.18, -0.1)):
            stripes(-1.95 + dx, -1.5 + dy, 3.16, 3.65, 0.11, 0.12, 4, '#f4f0e6', '#24262c')
            ball((-1.95 + dx, -1.5 + dy, 3.75), 0.09, mat('#e0b48a'))
        cyl((1.05, -0.55, 2.2), 0.2, 0.45, mat('#ff8a2a', 7 if lamp else 4))   # lantern at the hip
    return group(R.objs, at, rot, s)

def bolter(at=(0, 0, 0), rot=0, s=1.0):
    """Hook Rock's mover: a wiry escaped convict, 2.3 m stood up, crouched to spring, a shiv in each long hand,
    broken shackles on his wrists. He runs the cell bars sideways and drops on you."""
    with Rec() as R:
        skin, iron, steel = mat('#d8a882'), mat('#24262c'), mat('#d8dce4')
        stripes(0, 0.1, 0.95, 1.75, 0.22, 0.3, 6, '#f4f0e6', '#24262c', scale_xy=(1, 0.8))
        for sx in (1, -1):                                                    # legs bent deep, wide
            rod((0.18 * sx, 0.1, 0.95), (0.5 * sx, -0.25, 0.55), 0.1, mat('#f4f0e6'))
            rod((0.5 * sx, -0.25, 0.55), (0.45 * sx, 0.15, 0.05), 0.08, skin)
            rod((0.26 * sx, 0.0, 1.65), (0.75 * sx, -0.35, 1.2), 0.07, skin)  # long arms, low and out
            rod((0.75 * sx, -0.35, 1.2), (0.95 * sx, -0.7, 0.65), 0.06, skin)
            torus((0.92 * sx, -0.65, 0.72), 0.08, 0.03, iron, rot=(60, 0, 0))
            rod((0.97 * sx, -0.75, 0.62), (1.1 * sx, -1.15, 0.6), 0.03, steel, r2=0.004)
            for k in range(3): torus((0.95 * sx, -0.6 + k * 0.1, 0.55 - k * 0.12), 0.05, 0.018, iron, rot=(0, 90, 0), ink=0.01)
        ball((0, -0.25, 1.9), 0.17, skin, scale=(0.9, 1.1, 1))
        ball((0.07, -0.4, 1.93), 0.03, mat('#101010'), ink=0); ball((-0.07, -0.4, 1.93), 0.03, mat('#101010'), ink=0)
        cyl((0, -0.22, 2.05), 0.18, 0.07, mat('#24262c'), r2=0.16)
    return group(R.objs, at, rot, s)

def capman(at=(0, 0, 0), rot=0, s=1.0):
    """Mosshorn's rooted foe: a glow-cap 2.8 m tall that never takes a step. A slit face on the stem, two root arms,
    roots spread round its foot, cyan spots on a wide cap."""
    with Rec() as R:
        stem, cap, gill, glow, root = mat('#d8d0b8'), mat('#1e6a6a'), mat('#0e2a2a'), mat('#5af0e0', 7), mat('#5a3e2a')
        cyl((0, 0, 1.0), 0.5, 2.0, stem, r2=0.36)
        cyl((0, 0, 2.05), 1.4, 0.2, gill, r2=0.4)
        ball((0, 0, 2.25), 1.5, cap, scale=(1, 1, 0.42))
        for k in range(9):
            a = k / 9 * math.tau
            ball((1.0 * math.cos(a), 1.0 * math.sin(a), 2.62), 0.16, glow, scale=(1, 1, 0.4), ink=0)
        ball((0, 0, 2.84), 0.22, glow, scale=(1, 1, 0.4), ink=0)
        box((0, -0.45, 1.45), (0.4, 0.05, 0.08), mat('#0a0a10'), ink=0)
        for sx in (1, -1):
            ball((0.12 * sx, -0.44, 1.62), 0.05, glow, ink=0)
            rod((0.4 * sx, 0, 1.3), (0.95 * sx, -0.5, 1.9), 0.13, root, r2=0.08)   # root arms raised
            rod((0.95 * sx, -0.5, 1.9), (1.15 * sx, -0.95, 1.4), 0.08, root, r2=0.02)
        for k in range(7):
            a = k / 7 * math.tau + 0.3
            rod((0.4 * math.cos(a), 0.4 * math.sin(a), 0.2), (1.5 * math.cos(a), 1.5 * math.sin(a), 0.03), 0.12, root, r2=0.03)
    return group(R.objs, at, rot, s)

HUSH = {'robe': '#8a2018', 'rope': '#e8b860', 'skin': '#4e5a2a', 'bronze': '#c89a3a', 'soot': '#1e1a1c', 'mask': '#f2ece0'}

def bell_warden(at=(0, 0, 0), rot=0, s=1.0, woken=False):
    """The Bell Warden as the game draws him (docs/islands/hushfall/boss/, pass 367): verdigris skin, a skull mask
    crowned with nails and pale cold eyes, a long rust-red robe tied in gold rope, a red bead mala, gold bands at the
    ankles and wrists, the great bell mouth-forward behind his head in a timber frame, a long striker banded gold and black."""
    with Rec() as R:
        robe, rope, skin, bronze, soot = mat(HUSH['robe']), mat(HUSH['rope']), mat(HUSH['skin']), mat(HUSH['bronze']), mat(HUSH['soot'])
        eye = mat('#d8ffe8', 9 if woken else 6)
        for sx in (1, -1):
            rod((0.42 * sx, 0, 0.1), (0.45 * sx, 0, 1.7), 0.24, skin, r2=0.3)
            for z in (0.35, 1.2): cyl((0.44 * sx, 0, z), 0.3, 0.12, rope)
        cyl((0, 0.05, 1.45), 0.85, 1.5, soot, r2=0.7)                         # dark trousers under the robe
        box((0, -0.62, 1.45), (0.55, 0.1, 2.3), robe)                         # the long front panel
        cyl((0, 0, 2.75), 0.9, 1.3, robe, r2=1.05)
        ball((0, 0, 3.4), 1.05, skin, scale=(1.25, 0.8, 0.55))                # heavy verdigris shoulders
        for sx in (1, -1):
            rod((0.9 * sx, -0.75, 3.35), (0.1 * sx, -0.92, 2.25), 0.06, rope)   # gold ropes crossed on the chest
            for k in range(5): ball((0.18 * sx + 0.14 * k * sx, -0.85 - 0.02 * k, 3.45 - 0.05 * k), 0.08, mat('#b02a22'), ink=0.01)
        rod((0, -0.2, 3.6), (0, -0.45, 4.05), 0.22, skin)                     # neck thrust forward
        ball((0, -0.55, 4.3), 0.34, mat('#3e4a22'), scale=(0.85, 0.9, 1.1))   # the skull mask
        for k in range(7):
            a = -1.0 + k / 6 * 2.0
            rod((0.3 * math.sin(a), -0.55 + 0.1 * math.cos(a), 4.55), (0.42 * math.sin(a), -0.5 + 0.12 * math.cos(a), 5.05), 0.025, mat('#2a2a30'), r2=0.004)
        for sx in (1, -1):
            ball((0.12 * sx, -0.84, 4.36), 0.07, eye, ink=0)
        box((0, -0.86, 4.1), (0.22, 0.04, 0.05), mat('#0a0a10'), ink=0)
        # the bell behind his head, mouth forward, in a timber frame
        wood = mat('#5a3a22')
        for sx in (1, -1): rod((1.25 * sx, 0.55, 2.6), (1.25 * sx, 0.55, 6.2), 0.1, wood)
        rod((-1.5, 0.55, 6.1), (1.5, 0.55, 6.1), 0.12, wood)
        cyl((0, 0.65, 4.8), 1.15, 1.2, bronze, rot=(90, 0, 0), r2=0.8)
        cyl((0, 0.06, 4.8), 1.02, 0.05, mat('#08080a'), rot=(90, 0, 0), ink=0)
        torus((0, 0.05, 4.8), 1.1, 0.07, mat('#f2d880', 2 if woken else 0.5), rot=(90, 0, 0))
        for k in range(5): box((-1.0 + k * 0.5, 0.55, 5.85 - (k % 2) * 0.25), (0.12, 0.02, 0.55), mat('#e8e0c8'), ink=0.01)   # prayer strips
        # arms and the striker, held across low
        rod((0.95, -0.3, 3.3), (0.95, -0.7, 2.4), 0.2, skin); rod((-0.95, -0.3, 3.3), (-0.6, -0.8, 2.3), 0.2, skin)
        rod((-1.6, -0.6, 1.4), (1.6, -1.2, 2.8), 0.06, rope)
        for k in range(6):
            t = k / 6; rod((-1.6 + 3.2 * t, -0.6 - 0.6 * t, 1.4 + 1.4 * t), (-1.6 + 3.2 * (t + 0.05), -0.6 - 0.6 * (t + 0.05), 1.4 + 1.4 * (t + 0.05)), 0.07, soot, ink=0)
        cyl((1.95, -1.3, 2.95), 0.32, 0.9, mat('#efe6cc'), rot=(0, 65, -10))
    return group(R.objs, at, rot, s)

def timekeeper(at=(0, 0, 0), rot=0, s=1.0):
    """Hushfall's ground-holder: an old monk 2.6 m tall, black robe and rust stole, a red lacquered wooden fish drum on a
    cord at his chest, a short beater in each hand. On every beat his beaters turn your blow."""
    with Rec() as R:
        robe, stole, skin, lac, wood = mat('#24202a'), mat(HUSH['robe']), mat(HUSH['skin']), mat('#d8302a'), mat('#e8c890')
        cyl((0, 0, 0.9), 0.55, 1.8, robe, r2=0.42)
        ball((0, 0, 1.85), 0.5, robe, scale=(1.15, 0.85, 0.7))
        box((0.15, -0.42, 1.2), (0.3, 0.06, 1.4), stole, rot=(0, -8, 0))
        rod((0, -0.1, 2.0), (0, -0.25, 2.25), 0.11, skin)
        ball((0, -0.3, 2.38), 0.19, skin)
        cyl((0, -0.3, 2.56), 0.24, 0.05, mat('#e8b860'))
        ball((0, -0.62, 1.5), 0.3, lac, scale=(1.1, 0.8, 0.9))             # the wooden fish drum
        box((0, -0.84, 1.5), (0.35, 0.04, 0.05), mat('#1a0a0a'), ink=0)
        for sx in (1, -1):
            rod((0.5 * sx, 0, 1.95), (0.55 * sx, -0.45, 1.55), 0.09, robe)
            rod((0.55 * sx, -0.5, 1.5), (0.35 * sx, -0.9, 1.95), 0.035, wood)
            ball((0.33 * sx, -0.93, 2.0), 0.07, wood)
    return group(R.objs, at, rot, s)

def echo_novice(at=(0, 0, 0), rot=0, s=1.0, mirror=False):
    """Hushfall's mime: a young novice 2.4 m tall, face painted white with no mouth, rust robe and saffron sash, a staff
    capped in bronze. He does back to you what you last did to him."""
    with Rec() as R:
        robe, sash, skin, face, bronze = mat(HUSH['robe']), mat('#f0a020'), mat(HUSH['skin']), mat(HUSH['mask']), mat(HUSH['bronze'])
        cyl((0, 0, 0.85), 0.4, 1.7, robe, r2=0.3)
        rod((-0.35, -0.3, 1.5), (0.35, -0.32, 1.0), 0.07, sash)
        ball((0, 0, 1.75), 0.38, robe, scale=(1.1, 0.8, 0.6))
        ball((0, -0.08, 2.15), 0.2, face, scale=(0.9, 1, 1.15))
        for sx in (1, -1):
            box((0.08 * sx, -0.27, 2.2), (0.06, 0.02, 0.025), mat('#0a0a10'), ink=0)
        arm = -1 if mirror else 1
        rod((0.38 * arm, 0, 1.8), (0.65 * arm, -0.35, 2.15), 0.07, robe)       # one palm raised flat: the mime
        box((0.7 * arm, -0.42, 2.3), (0.05, 0.16, 0.22), skin)
        rod((-0.38 * arm, 0, 1.8), (-0.5 * arm, -0.3, 1.3), 0.07, robe)
        rod((-0.55 * arm, -0.35, 0.1), (-0.5 * arm, -0.4, 2.6), 0.035, mat('#5a3a22'))
        cyl((-0.5 * arm, -0.4, 2.65), 0.07, 0.18, bronze)
    return group(R.objs, at, rot, s)

def temple_dog(at=(0, 0, 0), rot=0, s=1.0, ball_paw=True):
    """Hushfall's movers: a silent temple lion-dog of verdigris bronze, 2.3 m to the crown of its head, a curled gold mane,
    always one of a pair."""
    with Rec() as R:
        body, mane, eye = mat('#4a8a6a'), mat('#e8b860'), mat('#d8ffe8', 6)
        ball((0, 0.3, 1.1), 0.55, body, scale=(0.8, 1.4, 0.75))
        for sx in (1, -1):
            for y in (-0.35, 0.95):
                rod((0.32 * sx, y, 0.95), (0.36 * sx, y - 0.1, 0.0), 0.13, body, r2=0.1)
                ball((0.36 * sx, y - 0.2, 0.06), 0.13, body, scale=(1, 1.3, 0.6))
        ball((0, -0.45, 1.55), 0.55, mane, scale=(1.05, 0.8, 1))
        for k in range(9):
            a = k / 9 * math.tau
            ball((0.5 * math.cos(a), -0.42 + 0.1 * math.sin(a), 1.6 + 0.5 * math.sin(a)), 0.16, mane, ink=0.02)
        ball((0, -0.82, 1.7), 0.36, body, scale=(1.1, 0.9, 0.95))
        box((0, -1.12, 1.52), (0.4, 0.06, 0.1), mat('#0a0a10'), ink=0)
        for sx in (1, -1):
            ball((0.15 * sx, -1.1, 1.85), 0.07, eye, ink=0)
            ball((0.33 * sx, -0.72, 2.05), 0.1, body)
        rod((0, 1.0, 1.2), (0, 1.3, 1.9), 0.1, mane, r2=0.03)
        if ball_paw: ball((0.36, -0.75, 0.2), 0.2, mane)
    return group(R.objs, at, rot, s)

def carillon(at=(0, 0, 0), rot=0, s=1.0):
    """Hushfall's miniboss: a broad bell-ringer monk, 3.2 m, five bronze bells of five sizes hung in a frame on his back,
    each a move of his; cut a bell off and the move is gone."""
    with Rec() as R:
        robe, skin, bronze, wood = mat(HUSH['robe']), mat(HUSH['skin']), mat(HUSH['bronze']), mat('#5a3a22')
        cyl((0, 0, 1.05), 0.75, 2.1, robe, r2=0.6)
        ball((0, 0, 2.25), 0.85, skin, scale=(1.2, 0.85, 0.6))
        ball((0, -0.35, 2.75), 0.27, skin); box((0, -0.6, 2.68), (0.25, 0.04, 0.05), mat('#0a0a10'), ink=0)
        cyl((0, -0.35, 2.95), 0.36, 0.08, mat(HUSH['rope']))
        for sx in (1, -1):
            rod((1.0 * sx, 0.5, 1.2), (1.0 * sx, 0.5, 3.9), 0.07, wood)
        rod((-1.2, 0.5, 3.85), (1.2, 0.5, 3.85), 0.08, wood); rod((-1.2, 0.5, 2.9), (1.2, 0.5, 2.9), 0.06, wood)
        for x, z, r in ((-0.7, 3.4, 0.28), (0.0, 3.3, 0.42), (0.7, 3.45, 0.22), (-0.45, 2.45, 0.18), (0.5, 2.45, 0.3)):
            cyl((x, 0.55, z), r, r * 1.3, bronze, r2=r * 0.6)
        for sx in (1, -1):
            rod((0.95 * sx, 0, 2.35), (1.15 * sx, -0.55, 1.55), 0.17, skin)
        rod((1.2, -0.65, 1.5), (1.25, -0.9, 3.0), 0.05, wood); ball((1.27, -0.95, 3.1), 0.16, bronze)
    return group(R.objs, at, rot, s)

# ---- render ---------------------------------------------------------------------------------------------------------
def camera(loc, look, lens=35, ortho=None):
    c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    c.lens = lens; c.clip_end = 2000
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    bpy.context.scene.camera = o; return o

def game_camera(loc, look):
    o = camera(loc, look); c = o.data; c.sensor_fit = 'VERTICAL'; c.sensor_height = 24.0
    c.lens = 12.0 / math.tan(math.radians(27.5)); return o

def rain(center, n, spread, h, col='#8a96a4', slant=(0.25, 0.1)):
    m = mat(col, 1.5)
    for i in range(n):
        x = center[0] + random.uniform(-spread, spread); y = center[1] + random.uniform(-spread, spread); z = center[2] + random.uniform(0, h)
        rod((x, y, z), (x + slant[0], y + slant[1], z - 0.9), 0.012, m, ink=0, seg=4)

def sun(rot, energy, color):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = energy; l.color = hexc(color)[:3]
    o = bpy.data.objects.new('sun', l); bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = [math.radians(a) for a in rot]; return o

def point(loc, energy, color, r=0.3):
    l = bpy.data.lights.new('pt', 'POINT'); l.energy = energy; l.color = hexc(color)[:3]; l.shadow_soft_size = r
    o = bpy.data.objects.new('pt', l); bpy.context.scene.collection.objects.link(o); o.location = loc; return o

def sky(top, bottom, strength=1.0, fog=None):
    """A vertical gradient sky, and optionally a thin volume fog of that colour."""
    w = bpy.context.scene.world; nt = w.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld'); bg = nt.nodes.new('ShaderNodeBackground'); bg.inputs[1].default_value = strength
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB'); e = ramp.color_ramp.elements
    e[0].position = 0.45; e[0].color = hexc(bottom); e[1].position = 0.8; e[1].color = hexc(top)
    nt.links.new(sep.outputs['Z'], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0]); nt.links.new(bg.outputs[0], out.inputs[0])
    if fog:
        vs = nt.nodes.new('ShaderNodeVolumeScatter'); vs.inputs[0].default_value = hexc(fog[0]); vs.inputs[1].default_value = fog[1]
        nt.links.new(vs.outputs[0], out.inputs['Volume'])

def render(path, w, h, transparent=False):
    sc = bpy.context.scene; sc.render.resolution_x = w; sc.render.resolution_y = h
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
    print('wrote', path)

def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return a
