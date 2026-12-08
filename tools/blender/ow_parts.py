# The open world's parts and props (docs/open-world/PLAN.md decision 6): one humanoid skeleton's pieces (bodies,
# outfits, armour, weapons) and the island and sea props, as low-poly meshes with vertex colours, each object named as
# src/ow/data/parts.json and the view name it. Self-contained (bpy only, no kit), so it runs in a stock Blender or the
# `bpy` wheel:
#   blender -b --factory-startup -P tools/blender/ow_parts.py            (or: python tools/blender/ow_parts.py, with bpy)
# writes tools/blender/out/ow_parts.glb; `node tools/ow-pack.cjs` bakes it into assets/ow/parts.bin + parts.json.
#
# Conventions: Blender Z up, a figure faces -Y (glTF +Z, the sim's yaw 0). Each piece's origin is its bone's joint:
# limbs hang down from it. Colours: white where the view tints (skin on a body, the region's colour on an outfit);
# armour and weapons carry their own colours. Every piece here is original: no shape copied from another game.
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'tools', 'blender', 'out', 'ow_parts.glb')

WHITE = (1, 1, 1); SKIN_SHADE = (0.85, 0.85, 0.85)
STEEL = (0.62, 0.64, 0.68); DARK_STEEL = (0.36, 0.37, 0.4); WOOD = (0.42, 0.28, 0.16); DARK_WOOD = (0.28, 0.18, 0.1)
LEATHER = (0.35, 0.22, 0.13); ROPE = (0.7, 0.6, 0.4); BRASS = (0.72, 0.56, 0.24); CLOTH = (0.92, 0.9, 0.84)
LEAF = (0.28, 0.52, 0.22); PINE = (0.18, 0.36, 0.22); STONE = (0.55, 0.53, 0.5); EMBER = (1.0, 0.55, 0.15)

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)


class Piece:
    """A mesh being built from primitives, each primitive with a colour."""
    def __init__(self, name):
        self.name, self.bm = name, bmesh.new()
        self.col = self.bm.loops.layers.color.new('Color')

    def _paint(self, faces, c):
        for f in faces:
            for l in f.loops: l[self.col] = (c[0], c[1], c[2], 1.0)

    def _add(self, geom_fn, mat, c):
        before = set(self.bm.faces)
        geom_fn(self.bm)
        new = [f for f in self.bm.faces if f not in before]
        verts = {v for f in new for v in f.verts}
        bmesh.ops.transform(self.bm, matrix=mat, verts=list(verts))
        self._paint(new, c)
        return self

    def box(self, size, at=(0, 0, 0), c=WHITE, rot=(0, 0, 0), taper=None):
        def g(bm):
            r = bmesh.ops.create_cube(bm, size=1.0)
            if taper:   # top face scaled (a wedge or a trunk)
                for v in r['verts']:
                    if v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
        return self._add(g, M(at, rot, size), c)

    def cyl(self, r1, r2, h, at=(0, 0, 0), c=WHITE, rot=(0, 0, 0), seg=8, scale=(1, 1)):
        # a frustum standing on its base at `at`, h tall along +Z
        def g(bm): bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
        return self._add(g, M(at, rot, (scale[0], scale[1], 1)) @ Matrix.Translation((0, 0, h / 2)), c)

    def ball(self, r, at=(0, 0, 0), c=WHITE, scale=(1, 1, 1), seg=8, rings=6, rot=(0, 0, 0)):
        def g(bm): bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
        return self._add(g, M(at, rot, scale), c)

    def done(self):
        me = bpy.data.meshes.new(self.name)
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        self.bm.to_mesh(me); self.bm.free()
        for p in me.polygons: p.use_smooth = False
        if me.color_attributes:
            me.color_attributes.active_color = me.color_attributes[0]
            me.color_attributes.render_color_index = 0
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def M(at, rot, scale):
    s = scale if isinstance(scale, (tuple, list)) else (scale, scale, scale)
    return (Matrix.Translation(at) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
            @ Matrix.Diagonal((s[0], s[1], s[2], 1)))


# ---- the body: one set of limbs shared by every body, torsos per build -------------------------------------------------
# Stylised, chunky proportions (2026-12-07, Aleix: "terrible"; the first bodies were thin mannequins): broad shoulders,
# thick forearms and fists, heavy boots, a big head with a jaw and a brow, so a figure reads at fighting distance.
HAIR = (0.16, 0.11, 0.07); TROUSERS = (0.3, 0.26, 0.22)
Piece('body.hips').box((0.36, 0.24, 0.2), (0, 0, -0.02), WHITE, taper=(1.05, 1)).box((0.38, 0.26, 0.06), (0, 0, 0.06), LEATHER).box((0.08, 0.04, 0.06), (0, -0.13, 0.06), BRASS).done()   # hips, belt, buckle
Piece('body.head').ball(0.15, (0, 0, 0.15), WHITE, (0.92, 1.0, 1.08), seg=12, rings=8) \
    .box((0.17, 0.12, 0.09), (0, -0.04, 0.04), WHITE, taper=(0.75, 1)) \
    .box((0.21, 0.05, 0.035), (0, -0.12, 0.2), SKIN_SHADE) \
    .box((0.05, 0.06, 0.07), (0, -0.15, 0.13), SKIN_SHADE, taper=(0.7, 1)) \
    .ball(0.035, (0.14, 0, 0.14), WHITE).ball(0.035, (-0.14, 0, 0.14), WHITE) \
    .ball(0.155, (0, 0.025, 0.2), HAIR, (0.95, 0.98, 0.85), seg=12, rings=6).done()   # head, jaw, brow, nose, ears, hair
Piece('body.arm').ball(0.095, (0, 0, -0.01), WHITE, (1.05, 1, 1), seg=10).cyl(0.065, 0.08, 0.3, (0, 0, -0.3), WHITE, seg=10).done()
Piece('body.fore').cyl(0.05, 0.07, 0.25, (0, 0, -0.25), WHITE, seg=10).box((0.09, 0.11, 0.1), (0, -0.005, -0.28), SKIN_SHADE) \
    .cyl(0.06, 0.074, 0.12, (0, 0, -0.24), LEATHER, seg=10).done()   # forearm, fist, bracer
Piece('body.thigh').cyl(0.085, 0.115, 0.44, (0, 0, -0.44), TROUSERS, seg=10).done()
Piece('body.shin').cyl(0.065, 0.08, 0.3, (0, 0, -0.3), TROUSERS, seg=10).cyl(0.08, 0.085, 0.16, (0, 0, -0.44), LEATHER, seg=10) \
    .box((0.13, 0.25, 0.08), (0, -0.05, -0.42), LEATHER, taper=(0.9, 1)).done()   # shin, boot, foot
Piece('body-lean.torso').box((0.42, 0.24, 0.36), (0, 0, -0.14), WHITE, taper=(1.22, 1.1)).ball(0.13, (0.09, -0.07, -0.08), WHITE, (1.0, 0.6, 0.75)) \
    .ball(0.13, (-0.09, -0.07, -0.08), WHITE, (1.0, 0.6, 0.75)).cyl(0.07, 0.065, 0.2, (0, 0, 0.02), WHITE, seg=10).done()   # chest, pecs, neck
Piece('body-stocky.torso').box((0.5, 0.3, 0.38), (0, 0, -0.14), WHITE, taper=(1.2, 1.1)).ball(0.22, (0, -0.03, -0.22), WHITE, (1.15, 0.95, 0.8)) \
    .cyl(0.085, 0.075, 0.2, (0, 0, 0.02), WHITE, seg=10).done()

# ---- outfits (white: the region's colour) ---------------------------------------------------------------------------
Piece('outfit.sleeve').cyl(0.085, 0.1, 0.22, (0, 0, -0.22), CLOTH, seg=10).done()
Piece('outfit-tunic').box((0.46, 0.28, 0.55), (0, 0, 0.0), CLOTH, taper=(0.92, 0.95)).box((0.42, 0.25, 0.06), (0, 0, -0.08), LEATHER).done()
Piece('outfit-coat').box((0.48, 0.3, 0.62), (0, 0, 0.02), CLOTH, taper=(0.9, 0.95)).box((0.52, 0.32, 0.42), (0, 0.01, -0.42), CLOTH, taper=(0.9, 0.9)) \
    .box((0.06, 0.02, 0.5), (0, -0.14, 0.0), BRASS).done()
Piece('outfit-vest').box((0.46, 0.28, 0.3), (0, 0, -0.1), CLOTH, taper=(1.1, 1.05)).box((0.02, 0.02, 0.28), (0.06, -0.13, -0.1), LEATHER).done()
Piece('outfit-sash').box((0.36, 0.23, 0.08), (0, 0, 0.04), CLOTH).box((0.07, 0.03, 0.3), (0.12, -0.12, -0.12), CLOTH, rot=(0.15, 0, 0.2)).done()

# ---- armour (its own colours) -----------------------------------------------------------------------------------------
Piece('armour-helm').ball(0.15, (0, 0, 0.16), STEEL, (1, 1.05, 0.9)).box((0.32, 0.34, 0.03), (0, 0, 0.12), DARK_STEEL).box((0.03, 0.03, 0.12), (0, -0.15, 0.1), DARK_STEEL).done()
Piece('armour-pauldron').ball(0.11, (0, 0, -0.01), STEEL, (1.1, 1.0, 0.7)).box((0.16, 0.16, 0.02), (0, 0, -0.07), DARK_STEEL).done()
Piece('armour-plate').box((0.42, 0.27, 0.3), (0, -0.01, -0.12), STEEL, taper=(1.12, 1.05)).box((0.06, 0.02, 0.3), (0, -0.15, -0.12), BRASS).done()
Piece('armour-shield').cyl(0.32, 0.32, 0.05, (0.07, 0, -0.18), WOOD, rot=(0, math.pi / 2, 0), seg=10).cyl(0.08, 0.06, 0.06, (0.12, 0, -0.18), STEEL, rot=(0, math.pi / 2, 0)) \
    .box((0.03, 0.66, 0.05), (0.1, 0, -0.18), DARK_STEEL).done()

# ---- weapons (held in the right hand; the blade along the hand's -Z when the arm hangs, forward when it swings) --------
Piece('weapon-cutlass').box((0.04, 0.03, 0.12), (0, 0, -0.02), LEATHER).box((0.14, 0.04, 0.03), (0, 0, -0.09), BRASS) \
    .box((0.07, 0.015, 0.62), (0, 0, -0.42), STEEL, taper=(0.5, 1)).done()
Piece('weapon-axe').cyl(0.022, 0.022, 0.8, (0, 0, -0.65), DARK_WOOD).box((0.26, 0.03, 0.2), (0.1, 0, -0.6), STEEL, taper=(1.4, 1)).done()
Piece('weapon-club').cyl(0.03, 0.06, 0.62, (0, 0, 0.04), WOOD, rot=(math.pi, 0, 0)).ball(0.075, (0, 0, -0.62), DARK_WOOD).done()
Piece('weapon-spear').cyl(0.018, 0.018, 1.7, (0, 0, -1.05), WOOD).cyl(0.04, 0.0, 0.22, (0, 0, -1.05), STEEL, rot=(math.pi, 0, 0)).done()
Piece('weapon-javelin').cyl(0.014, 0.014, 1.1, (0, 0, -0.75), WOOD).cyl(0.03, 0.0, 0.14, (0, 0, -0.75), STEEL, rot=(math.pi, 0, 0)).done()

# ---- props on the islands (origin on the ground) -----------------------------------------------------------------------
palm = Piece('prop-palm')
for i in range(5):
    palm.cyl(0.18 - i * 0.02, 0.16 - i * 0.02, 1.25, (i * 0.09, 0, i * 1.2), WOOD, rot=(0, 0.07 * i, 0), seg=6)
for k in range(6):
    a = k / 6 * math.tau
    palm.box((0.35, 1.9, 0.05), (0.45 + math.cos(a) * 0.8, math.sin(a) * 0.8, 6.0), LEAF, rot=(0.35, 0, a + math.pi / 2), taper=(0.2, 0.6))
palm.done()
pine = Piece('prop-pine').cyl(0.2, 0.15, 1.6, (0, 0, 0), DARK_WOOD, seg=6)
for i, (r, h) in enumerate([(1.6, 2.2), (1.25, 2.0), (0.85, 1.8)]):
    pine.cyl(r, 0.08, h, (0, 0, 1.4 + i * 1.3), PINE, seg=7)
pine.done()
Piece('prop-rock').ball(1.0, (0, 0, 0.3), STONE, (1.4, 1.1, 0.75), seg=7, rings=5).ball(0.6, (0.9, 0.3, 0.2), STONE, (1, 0.9, 0.8), seg=6, rings=4).done()

camp = Piece('poi-camp')
for k in range(3):   # tents round a fire
    a = k / 3 * math.tau + 0.4
    camp.box((1.7, 2.1, 1.35), (math.sin(a) * 4.2, math.cos(a) * 4.2, 0.67), (0.66, 0.56, 0.4), rot=(0, 0, -a), taper=(0.05, 1))
camp.cyl(0.6, 0.6, 0.2, (0, 0, 0), STONE, seg=8).cyl(0.35, 0.0, 0.7, (0, 0, 0.15), EMBER, seg=6).box((1.5, 0.12, 0.12), (0, 0, 0.25), DARK_WOOD, rot=(0, 0, 0.8))
camp.cyl(0.07, 0.07, 3.2, (2.5, -2.5, 0), WOOD).box((0.9, 0.03, 0.6), (2.95, -2.5, 2.8), (0.7, 0.15, 0.12)).done()   # a banner
chest = Piece('poi-chest').box((0.9, 0.6, 0.5), (0, 0, 0.25), WOOD).box((0.92, 0.62, 0.22), (0, 0, 0.6), DARK_WOOD, taper=(1, 0.75)) \
    .box((0.96, 0.08, 0.6), (0, 0, 0.4), BRASS).box((0.12, 0.05, 0.12), (0, -0.33, 0.45), BRASS)
chest.done()
totem = Piece('poi-totem')
for i, c in enumerate([WOOD, (0.55, 0.2, 0.15), WOOD, (0.2, 0.35, 0.5)]):
    totem.box((0.7, 0.7, 1.0), (0, 0, 0.5 + i * 1.0), c, taper=(0.85, 0.85))
totem.box((2.0, 0.3, 0.25), (0, 0, 3.6), DARK_WOOD).done()
tower = Piece('poi-tower')
for x in (-1, 1):
    for y in (-1, 1):
        tower.cyl(0.14, 0.12, 7.0, (x * 1.2, y * 1.2, 0), WOOD, seg=5)
tower.box((3.4, 3.4, 0.25), (0, 0, 7.0), DARK_WOOD).box((3.4, 0.1, 0.9), (0, 1.65, 7.5), WOOD).box((3.4, 0.1, 0.9), (0, -1.65, 7.5), WOOD) \
    .box((3.6, 3.6, 0.2), (0, 0, 9.2), CLOTH, taper=(0.1, 0.1)).cyl(0.1, 0.1, 1.9, (1.6, 1.6, 7.0), WOOD).done()
ruin = Piece('poi-ruin')
for i, (x, y, h) in enumerate([(-2.5, 0, 4.5), (0, 0.4, 2.2), (2.6, -0.2, 3.6)]):
    ruin.box((1.3, 1.3, h), (x, y, h / 2), STONE, rot=(0, 0.04 * (i - 1), 0.2 * i))
ruin.box((6.5, 1.1, 0.7), (-0.2, 0.2, 4.8), STONE, rot=(0, 0.12, 0)).box((1.2, 1.0, 0.6), (1.3, 1.6, 0.3), STONE).done()
wreck = Piece('poi-wreck').box((3.2, 9, 2.0), (0, 0, 0.6), DARK_WOOD, rot=(0.12, 0.45, 0.3), taper=(1.2, 0.8)) \
    .cyl(0.16, 0.12, 6.5, (0.6, 0.8, 1.0), WOOD, rot=(0.0, 0.9, 0.2)).box((2.4, 0.08, 2.0), (1.8, 1, 3.2), CLOTH, rot=(0.0, 0.9, 0.2)).done()
fort = Piece('poi-fort')
for k in range(4):   # four walls round a yard, a gap for the gate
    a = k / 4 * math.tau
    w = 26 if k else 9
    for side in ((0,) if k else (-8.5, 8.5)):
        fort.box((w, 1.6, 4.2), (math.sin(a) * 15 + math.cos(a) * side, math.cos(a) * 15 - math.sin(a) * side, 2.1), STONE, rot=(0, 0, -a))
for x in (-1, 1):
    for y in (-1, 1):
        fort.cyl(2.2, 1.9, 7.0, (x * 15, y * 15, 0), STONE, seg=8).cyl(2.4, 0.2, 2.6, (x * 15, y * 15, 7.0), (0.5, 0.2, 0.15), seg=8)
fort.box((5, 4, 3.2), (0, 6, 1.6), DARK_WOOD).box((5.4, 4.4, 1.6), (0, 6, 4.0), (0.5, 0.2, 0.15), taper=(1, 0.1)).done()

# ---- the sea: the ship, the raft ----------------------------------------------------------------------------------------
ship = Piece('ship-hull')
PAINT = (0.42, 0.14, 0.1); GOLD = (0.78, 0.62, 0.3)
ship.box((2.0, 9.6, 0.9), (0, 0.2, -0.15), DARK_WOOD, taper=(1.6, 1.04))   # the keel side: narrow below, flaring up
ship.box((3.3, 10.0, 0.75), (0, 0.2, 0.62), PAINT, taper=(1.04, 1))       # a painted band at the waterline
ship.box((3.4, 10.0, 0.45), (0, 0.2, 1.05), WOOD)                           # the upper strakes
ship.box((3.4, 3.4, 2.0), (0, -6.3, 0.55), DARK_WOOD, rot=(math.pi / 2, 0, 0), taper=(0.06, 0.55))   # the bow, to a point
ship.box((3.0, 10.0, 0.1), (0, 0.2, 1.25), (0.55, 0.4, 0.24))               # the deck
ship.box((3.3, 2.6, 1.3), (0, 4.6, 1.9), DARK_WOOD).box((3.5, 2.8, 0.12), (0, 4.6, 2.6), WOOD)   # the stern castle and its roof
for x in (-0.9, 0.0, 0.9): ship.box((0.4, 0.04, 0.35), (x, 5.92, 1.95), GOLD)                    # its windows
for side in (-1, 1):
    ship.box((0.08, 9.2, 0.08), (side * 1.62, -0.2, 1.75), WOOD)              # the rail
    for k in range(8): ship.box((0.07, 0.07, 0.5), (side * 1.62, -4.3 + k * 1.2, 1.5), DARK_WOOD)   # its posts
ship.cyl(0.15, 0.11, 9.5, (0, -0.8, 1.1), WOOD).box((4.8, 0.16, 0.16), (0, -0.8, 7.4), WOOD).box((0.12, 4.4, 0.12), (0, -6.6, 1.7), WOOD, rot=(0.35, 0, 0))
ship.box((0.5, 0.5, 0.25), (0, -0.8, 9.0), DARK_WOOD)                       # the crow's nest
ship.done()
Piece('ship-sail').box((4.4, 0.06, 4.8), (0, 0, -2.5), (0.93, 0.88, 0.76), taper=(1.1, 1)).box((4.5, 0.08, 0.7), (0, 0, -1.6), PAINT, taper=(1.02, 1)).done()   # hangs from the yard; the view swells it
raft = Piece('raft')
for i in range(-6, 7):
    raft.cyl(0.45, 0.45, 26, (i * 0.95, 13, 0.0), WOOD if i % 2 else DARK_WOOD, rot=(math.pi / 2, 0, 0), seg=7)
raft.box((4, 3, 2.2), (3.5, -6, 1.2), CLOTH, taper=(0.05, 1)).cyl(0.4, 0.0, 0.7, (-3, 4, 0.4), EMBER, seg=6).done()
Piece('projectile').cyl(0.02, 0.02, 1.0, (0, 0, -0.5), WOOD, rot=(math.pi / 2, 0, 0)).cyl(0.04, 0.0, 0.14, (0, 0.5, 0), STEEL, rot=(-math.pi / 2, 0, 0)).done()

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, export_vertex_color='ACTIVE',
                          export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_materials='NONE', export_normals=True)
print('OW_PARTS', len(bpy.data.objects), 'objects ->', OUT)
