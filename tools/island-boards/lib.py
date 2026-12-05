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
    hide, mane, bone, eye = mat('#3a2a22'), mat('#16141a'), mat('#e6dcc0'), mat('#ffb43a', 9)
    rib, maw, moss = mat('#b8ac90'), mat('#8a1a1a'), mat('#3e6a3a')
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
    return group(R.objs, at, rot, s)

def yearling(at=(0, 0, 0), rot=0, s=0.56):
    return quad(at, rot, s, mat('#6a5a3a'), mat('#3e6a3a'), mat('#c8b894'), mat('#ffb43a', 6),
                antler_glow=mat('#ff5ac8', 7), gaunt=False)

def chain_pair(at=(0, 0, 0), rot=0, s=1.0):
    """Two convicts chained ankle to ankle, a ball on the chain between: one foe, two bodies."""
    with Rec() as R:
        skin, iron = mat('#e0b48a'), mat('#24262c')
        for k, (x, lean) in enumerate(((-0.75, -8), (0.75, 8))):
            stripes(x, 0, 0.5, 1.35, 0.27, 0.32, 6, '#e8642a', '#f4f0e6')
            rod((x - 0.1, 0, 0.0), (x - 0.1, 0, 0.5), 0.08, mat('#f4f0e6')); rod((x + 0.1, 0, 0.0), (x + 0.1, 0, 0.5), 0.08, mat('#e8642a'))
            ball((x, -0.02, 1.55), 0.2, skin)
            cyl((x, 0, 1.72), 0.2, 0.08, mat('#e8642a'), r2=0.16)
            arm_end = (x + (0.55 if k == 0 else -0.25), -0.35, 1.5 if k == 0 else 0.7)
            rod((x + 0.28 * (1 if k == 0 else -1), 0, 1.25), arm_end, 0.08, skin)
            torus((x, 0, 0.1), 0.12, 0.03, iron, rot=(0, 0, 0))
        rod((-0.75, 0, 0.08), (0.0, -0.4, 0.25), 0.03, iron); rod((0.0, -0.4, 0.25), (0.75, 0, 0.08), 0.03, iron)
        ball((-0.15, -0.55, 1.75), 0.3, iron)                               # the ball, swung up by the first
        rod((-0.2, -0.35, 1.5), (-0.15, -0.5, 1.6), 0.025, iron)
    return group(R.objs, at, rot, s)

def turnkey(at=(0, 0, 0), rot=0, s=1.0):
    """The warder on his rounds: navy greatcoat, stovepipe cap, a giant key and a ring of manacles. ~2.4 m."""
    with Rec() as R:
        navy, brass, skin, iron = mat('#22305a'), mat('#e0b040'), mat('#e8c09a'), mat('#2a2c30')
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
        cyl((-0.3, -0.35, 0.65), 0.1, 0.22, mat('#ffd860', 6))               # lantern
    return group(R.objs, at, rot, s)

def trusty(at=(0, 0, 0), rot=0, s=1.0):
    """Bertil's favourite: a huge convict in a gaoler's cap Bertil gave him, his own little cage. ~2.9 m."""
    with Rec() as R:
        skin, iron = mat('#d8a882'), mat('#2a2c30')
        stripes(0, 0, 0.9, 2.2, 0.5, 0.62, 7, '#e8642a', '#f4f0e6', scale_xy=(1, 0.8))
        rod((-0.22, 0, 0), (-0.25, 0, 0.95), 0.16, mat('#f4f0e6')); rod((0.22, 0, 0), (0.25, 0, 0.95), 0.16, mat('#e8642a'))
        ball((0, -0.25, 2.35), 0.25, skin)
        cyl((0, -0.25, 2.62), 0.14, 0.1, mat('#22305a'), r2=0.12)
        rod((-0.62, 0, 2.0), (-1.0, -0.4, 1.4), 0.17, skin); rod((-1.0, -0.4, 1.4), (-1.0, -0.7, 2.2), 0.14, skin)
        # the little cage on his palm, a crab in it
        cyl((-1.0, -0.75, 2.3), 0.3, 0.05, iron)
        for i in range(10):
            a = i / 10 * math.tau
            rod((-1.0 + 0.28 * math.cos(a), -0.75 + 0.28 * math.sin(a), 2.3), (-1.0 + 0.18 * math.cos(a), -0.75 + 0.18 * math.sin(a), 2.85), 0.015, iron, ink=0.01)
        stripes(-1.0, -0.75, 2.33, 2.55, 0.06, 0.05, 3, '#e8642a', '#f4f0e6'); ball((-1.0, -0.75, 2.6), 0.05, mat('#e0b48a'))
        rod((0.62, 0, 2.0), (0.9, -0.3, 1.2), 0.17, skin)
        rod((0.92, -0.35, 1.1), (1.1, -0.2, 0.3), 0.1, mat('#5a4030'))          # a cell door bar for a club
    return group(R.objs, at, rot, s)

def bertil(at=(0, 0, 0), rot=0, s=1.0, lamp=False):
    """Big Bertil, 5 m: navy greatcoat humped over his head, bucket helm with a painted smile, key, cage on his palm."""
    with Rec() as R:
        navy, coat2, leather, skin, iron, white = mat('#1e2a52'), mat('#2a3a6a'), mat('#5a3a26'), mat('#e6d2c0'), mat('#3a3a40'), mat('#f6f2ea')
        rod((-0.55, 0, 0), (-0.6, 0, 1.6), 0.35, mat('#26262a')); rod((0.55, 0, 0), (0.6, 0, 1.6), 0.35, mat('#26262a'))
        cyl((0, 0, 2.25), 1.25, 1.8, navy, r2=1.0)
        ball((0, 0.1, 3.4), 1.25, coat2, scale=(1.15, 0.95, 0.85))
        ball((0, 0.3, 4.1), 0.95, leather, scale=(1.2, 0.9, 0.55))           # the hump of mantle
        cyl((0, -0.85, 3.65), 0.48, 0.85, iron, rot=(-15, 0, 0), r2=0.44)     # bucket helm, sunk forward
        box((0, -1.33, 3.5), (0.5, 0.04, 0.06), white, rot=(-15, 0, 0), ink=0) # the painted smile
        box((-0.22, -1.36, 3.58), (0.06, 0.04, 0.12), white, rot=(-15, 0, -20), ink=0)
        box((0.22, -1.36, 3.58), (0.06, 0.04, 0.12), white, rot=(-15, 0, 20), ink=0)
        box((0, -1.3, 3.82), (0.55, 0.04, 0.06), mat('#ffd860', 8) if lamp else mat('#0a0a0e'), rot=(-15, 0, 0), ink=0)
        cyl((0, -0.92, 4.15), 0.26, 0.14, navy, r2=0.22)                     # tiny cap
        # key arm
        rod((1.2, 0, 3.4), (1.7, -0.6, 2.4), 0.3, coat2); ball((1.75, -0.7, 2.3), 0.28, skin)
        rod((1.75, -0.75, 2.3), (2.4, -1.6, 5.0), 0.09, iron)
        torus((2.5, -1.75, 5.35), 0.42, 0.1, iron, rot=(70, 0, 40))
        box((1.6, -0.55, 1.6), (0.15, 0.4, 0.6), iron)
        # cage arm, palm up, the birdcage of prisoners
        rod((-1.2, 0, 3.4), (-1.75, -0.6, 2.5), 0.3, coat2); rod((-1.75, -0.6, 2.5), (-1.85, -1.3, 2.7), 0.26, skin)
        cyl((-1.9, -1.5, 2.8), 0.7, 0.12, iron)
        for i in range(14):
            a = i / 14 * math.tau
            rod((-1.9 + 0.66 * math.cos(a), -1.5 + 0.66 * math.sin(a), 2.85), (-1.9 + 0.3 * math.cos(a), -1.5 + 0.3 * math.sin(a), 4.2), 0.03, iron, ink=0.015)
        torus((-1.9, -1.5, 4.25), 0.3, 0.05, iron)
        for dx, dy in ((-0.2, 0.05), (0.18, -0.1)):
            stripes(-1.9 + dx, -1.5 + dy, 2.86, 3.35, 0.11, 0.12, 4, '#e8642a', '#f4f0e6')
            ball((-1.9 + dx, -1.5 + dy, 3.45), 0.09, mat('#e0b48a'))
        cyl((0.9, -0.6, 1.5), 0.22, 0.4, mat('#ffd860', 7 if lamp else 2.5))   # lantern at the hip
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
