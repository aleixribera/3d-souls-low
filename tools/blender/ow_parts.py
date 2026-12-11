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
        self.keep = set()   # faces wound by hand (both sides of thin canvas): normals left as given

    def _paint(self, faces, c):
        for f in faces:
            for l in f.loops: l[self.col] = (c[0], c[1], c[2], 1.0)

    def _add(self, geom_fn, mat, c, smooth=None):
        before = set(self.bm.faces)
        geom_fn(self.bm)
        new = [f for f in self.bm.faces if f not in before]
        # (the ninth review: "faceted skull and rocks, a faceted hull") round surfaces shade smooth, so the cel bands
        # roll across them; flat faces (boxes, caps) stay crisp
        if smooth:
            for f in new:
                f.normal_update()
                f.smooth = smooth(f)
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
        return self._add(g, M(at, rot, (scale[0], scale[1], 1)) @ Matrix.Translation((0, 0, h / 2)), c, smooth=lambda f: abs(f.normal.z) < 0.7)

    def ball(self, r, at=(0, 0, 0), c=WHITE, scale=(1, 1, 1), seg=8, rings=6, rot=(0, 0, 0)):
        def g(bm): bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
        return self._add(g, M(at, rot, scale), c, smooth=lambda f: True)

    def quads(self, quads, keep=False, smooth=False):
        """Raw faces: a list of (corner points, colour), each face 3 or 4 points; points that meet are shared, so a
        lofted shape is one closed solid whose normals turn out together."""
        seen = {}
        def V(v):
            key = (round(v[0], 4), round(v[1], 4), round(v[2], 4))
            if key not in seen: seen[key] = self.bm.verts.new(v)
            return seen[key]
        for pts, c in quads:
            vs = [V(v) for v in pts]
            if len(set(vs)) < 3: continue
            try: f = self.bm.faces.new(list(dict.fromkeys(vs)))
            except ValueError: continue
            self._paint([f], c)
            f.smooth = smooth
            if keep: self.keep.add(f)
        return self

    def done(self):
        me = bpy.data.meshes.new(self.name)
        bmesh.ops.recalc_face_normals(self.bm, faces=[f for f in self.bm.faces if f not in self.keep])
        self.bm.to_mesh(me); self.bm.free()
        # smooth where a primitive asked for it (bm face flags carry over); everything else flat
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
# Rounded, chunky shapes (2026-12-08, the fight-feel pass; before it the torsos, outfits and fists were boxes and the
# figures read as blocks): a barrel ribcage over a narrower waist, shoulders that round into the arms, elbows and knees,
# fists and boots. Rendered toon-shaded with creased normals and an ink outline (src/ow/view/figures.ts), so round
# shapes need only 10 to 14 segments. Proportions stay heroic: broad shoulders, a big head, thick forearms.
HAIR = (0.16, 0.11, 0.07); TROUSERS = (0.3, 0.26, 0.22); BOOT = (0.24, 0.15, 0.09)
Piece('body.hips').ball(0.17, (0, 0, -0.04), TROUSERS, (1.1, 0.78, 0.8), seg=12, rings=7) \
    .cyl(0.2, 0.2, 0.07, (0, 0, 0.02), LEATHER, seg=12, scale=(1.02, 0.78)).box((0.08, 0.03, 0.07), (0, -0.16, 0.055), BRASS).done()   # pelvis, belt, buckle
EYE = (0.95, 0.93, 0.88); IRIS = (0.1, 0.07, 0.05)
# (2026-12-10, the fourth review: "flat facets with a slab nose") a rounder skull, a jaw, two drawn brows instead of a
# slab, a small wedge nose, and dark eyes with a glint, the anime way
Piece('body.head').ball(0.15, (0, 0, 0.15), WHITE, (0.9, 0.98, 1.08), seg=12, rings=8) \
    .ball(0.1, (0, -0.045, 0.06), WHITE, (1.0, 0.9, 0.75), seg=12, rings=6) \
    .box((0.072, 0.014, 0.02), (0.052, -0.134, 0.203), HAIR, rot=(0, -0.22, 0)).box((0.072, 0.014, 0.02), (-0.052, -0.134, 0.203), HAIR, rot=(0, 0.22, 0)) \
    .box((0.03, 0.012, 0.04), (0.05, -0.131, 0.163), IRIS).box((0.03, 0.012, 0.04), (-0.05, -0.131, 0.163), IRIS) \
    .box((0.01, 0.006, 0.012), (0.056, -0.138, 0.172), EYE).box((0.01, 0.006, 0.012), (-0.044, -0.138, 0.172), EYE) \
    .box((0.032, 0.045, 0.055), (0, -0.152, 0.125), SKIN_SHADE, taper=(0.45, 0.6)) \
    .ball(0.032, (0.135, 0, 0.14), WHITE).ball(0.032, (-0.135, 0, 0.14), WHITE) \
    .ball(0.155, (0, 0.03, 0.21), HAIR, (0.96, 0.98, 0.8), seg=12, rings=6).done()   # skull, jaw, brows, eyes (set flush, so the ink outline never rings them), their glints, nose, ears, hair
Piece('body.arm').ball(0.1, (0, 0, -0.01), WHITE, (1.05, 1, 1), seg=12, rings=7).cyl(0.062, 0.082, 0.3, (0, 0, -0.3), WHITE, seg=12) \
    .ball(0.063, (0, 0, -0.3), WHITE, seg=12, rings=7).done()   # shoulder, upper arm, elbow
# (the eighth review: "limbs read as tubes with ball wrists") a fist: a squared palm, a ridge of knuckles, a thumb
# wrapped across, so the hand reads as a hand at the game's camera
Piece('body.fore').cyl(0.05, 0.07, 0.25, (0, 0, -0.25), WHITE, seg=12) \
    .box((0.1, 0.115, 0.1), (0, -0.005, -0.3), SKIN_SHADE, taper=(1.08, 1.05)) \
    .cyl(0.028, 0.028, 0.11, (-0.055, -0.06, -0.33), SKIN_SHADE, rot=(0, math.pi / 2, 0), seg=8) \
    .box((0.035, 0.05, 0.065), (0.055, -0.04, -0.29), SKIN_SHADE, rot=(0.3, 0, 0)) \
    .cyl(0.062, 0.075, 0.12, (0, 0, -0.24), LEATHER, seg=12).done()   # forearm, fist, bracer
Piece('body.thigh').cyl(0.085, 0.115, 0.44, (0, 0, -0.44), TROUSERS, seg=12).ball(0.082, (0, 0, -0.44), TROUSERS, seg=12, rings=7).done()   # thigh, knee
Piece('body.shin').cyl(0.066, 0.08, 0.3, (0, 0, -0.3), TROUSERS, seg=12).cyl(0.082, 0.09, 0.17, (0, 0, -0.45), BOOT, seg=12) \
    .ball(0.085, (0, -0.06, -0.43), BOOT, (0.8, 1.55, 0.6), seg=12, rings=7).cyl(0.095, 0.095, 0.025, (0, 0, -0.31), BOOT, seg=12).done()   # shin, boot, foot, cuff
Piece('body-lean.torso').ball(0.2, (0, 0, -0.02), WHITE, (1.18, 0.74, 1.0), seg=12, rings=7) \
    .cyl(0.15, 0.19, 0.24, (0, 0.005, -0.3), WHITE, seg=12, scale=(1.12, 0.76)) \
    .ball(0.1, (0.16, 0, 0.12), WHITE, (1.25, 0.95, 0.7), seg=12, rings=7).ball(0.1, (-0.16, 0, 0.12), WHITE, (1.25, 0.95, 0.7), seg=12, rings=7) \
    .cyl(0.068, 0.062, 0.2, (0, 0, 0.1), WHITE, seg=12).done()   # ribcage, waist, shoulders, neck
Piece('body-stocky.torso').ball(0.24, (0, 0, -0.04), WHITE, (1.15, 0.8, 0.95), seg=12, rings=7) \
    .ball(0.22, (0, -0.04, -0.24), WHITE, (1.12, 0.95, 0.8), seg=12, rings=7) \
    .ball(0.12, (0.18, 0, 0.11), WHITE, (1.25, 1.0, 0.7), seg=12, rings=7).ball(0.12, (-0.18, 0, 0.11), WHITE, (1.25, 1.0, 0.7), seg=12, rings=7) \
    .cyl(0.088, 0.078, 0.2, (0, 0, 0.08), WHITE, seg=12).done()   # chest, belly, shoulders, neck

# ---- outfits (white: the region's colour) ---------------------------------------------------------------------------
Piece('outfit.sleeve').cyl(0.087, 0.104, 0.22, (0, 0, -0.22), CLOTH, seg=12).cyl(0.09, 0.09, 0.03, (0, 0, -0.235), LEATHER, seg=12).done()
# the long coat (on the spine): a fitted body, a skirt that flares to the knees, a collar, a row of buttons
Piece('outfit-coat').cyl(0.21, 0.245, 0.56, (0, 0, -0.04), CLOTH, seg=12, scale=(1.12, 0.8)) \
    .cyl(0.33, 0.215, 0.56, (0, 0.015, -0.6), CLOTH, seg=12, scale=(1.08, 0.86)) \
    .cyl(0.15, 0.17, 0.09, (0, 0.01, 0.5), CLOTH, seg=12, scale=(1.05, 0.95)) \
    .cyl(0.216, 0.216, 0.06, (0, 0, -0.07), LEATHER, seg=12, scale=(1.13, 0.81)) \
    .box((0.035, 0.02, 0.035), (0, -0.2, 0.28), BRASS).box((0.035, 0.02, 0.035), (0, -0.2, 0.14), BRASS).box((0.035, 0.02, 0.035), (0, -0.2, 0.0), BRASS).done()
Piece('outfit-tunic').cyl(0.26, 0.22, 0.62, (0, 0, -0.2), CLOTH, seg=12, scale=(1.06, 0.8)) \
    .cyl(0.215, 0.215, 0.06, (0, 0, -0.08), LEATHER, seg=12, scale=(1.08, 0.82)).cyl(0.15, 0.16, 0.06, (0, 0, 0.4), CLOTH, seg=12).done()
Piece('outfit-vest').cyl(0.215, 0.245, 0.34, (0, 0, -0.3), CLOTH, seg=12, scale=(1.12, 0.8)) \
    .box((0.05, 0.03, 0.32), (0, -0.19, -0.13), LEATHER).done()   # an open vest: the dark strip is the gap down the front
Piece('outfit-sash').cyl(0.2, 0.2, 0.09, (0, 0, 0.0), CLOTH, seg=12, scale=(1.05, 0.8)) \
    .box((0.08, 0.03, 0.32), (0.13, -0.14, -0.14), CLOTH, rot=(0.15, 0, 0.25), taper=(0.7, 1)).ball(0.05, (0.12, -0.16, 0.03), CLOTH).done()

# ---- armour (its own colours) -----------------------------------------------------------------------------------------
Piece('armour-helm').ball(0.165, (0, 0, 0.16), STEEL, (1, 1.05, 0.88), seg=8, rings=5).cyl(0.22, 0.2, 0.025, (0, 0, 0.11), DARK_STEEL, seg=10) \
    .box((0.03, 0.035, 0.13), (0, -0.165, 0.1), DARK_STEEL).box((0.025, 0.3, 0.04), (0, 0, 0.3), DARK_STEEL).done()   # dome, brim, nose guard, crest
Piece('armour-pauldron').ball(0.12, (0, 0, -0.005), STEEL, (1.15, 1.05, 0.72), seg=8, rings=5) \
    .ball(0.1, (0, 0, -0.07), DARK_STEEL, (1.2, 1.1, 0.4), seg=8, rings=4).done()
Piece('armour-plate').ball(0.215, (0, -0.01, -0.03), STEEL, (1.15, 0.78, 1.0), seg=8, rings=5) \
    .cyl(0.19, 0.2, 0.12, (0, 0, -0.3), DARK_STEEL, seg=9, scale=(1.08, 0.8)).box((0.05, 0.02, 0.3), (0, -0.17, -0.05), BRASS).done()
Piece('armour-shield').cyl(0.32, 0.32, 0.05, (0.07, 0, -0.18), WOOD, rot=(0, math.pi / 2, 0), seg=10).cyl(0.08, 0.06, 0.06, (0.12, 0, -0.18), STEEL, rot=(0, math.pi / 2, 0), seg=10) \
    .cyl(0.33, 0.33, 0.035, (0.065, 0, -0.18), DARK_STEEL, rot=(0, math.pi / 2, 0), seg=10, scale=(1, 1)).box((0.03, 0.66, 0.05), (0.1, 0, -0.18), DARK_STEEL).done()

# ---- weapons (held in the right hand; the blade along the hand's -Z when the arm hangs, forward when it swings) --------
# the cutlass: a curved blade in three pieces, a knuckle guard
Piece('weapon-cutlass').cyl(0.022, 0.022, 0.13, (0, 0, -0.07), LEATHER, seg=8).box((0.15, 0.045, 0.03), (0, 0, -0.1), BRASS) \
    .box((0.02, 0.02, 0.16), (0.065, 0, -0.02), BRASS).ball(0.025, (0, 0, 0.07), BRASS) \
    .box((0.068, 0.014, 0.24), (0, 0, -0.23), STEEL).box((0.066, 0.014, 0.22), (0.012, 0, -0.45), STEEL, rot=(0, -0.1, 0)) \
    .box((0.064, 0.014, 0.2), (0.04, 0, -0.65), STEEL, rot=(math.pi, -0.22, 0), taper=(0.25, 1)).done()
Piece('weapon-axe').cyl(0.024, 0.026, 0.85, (0, 0, -0.7), DARK_WOOD, seg=8).box((0.3, 0.035, 0.22), (0.11, 0, -0.62), STEEL, taper=(1.5, 1)) \
    .box((0.05, 0.05, 0.1), (-0.02, 0, -0.6), DARK_STEEL).done()
Piece('weapon-club').cyl(0.03, 0.065, 0.62, (0, 0, 0.04), WOOD, rot=(math.pi, 0, 0), seg=8).ball(0.08, (0, 0, -0.62), DARK_WOOD, seg=8, rings=6) \
    .ball(0.02, (0.06, 0, -0.5), DARK_STEEL).ball(0.02, (-0.06, 0, -0.45), DARK_STEEL).ball(0.02, (0, 0.06, -0.55), DARK_STEEL).done()
Piece('weapon-spear').cyl(0.018, 0.018, 1.7, (0, 0, -1.05), WOOD, seg=8).cyl(0.045, 0.0, 0.26, (0, 0, -1.05), STEEL, rot=(math.pi, 0, 0), seg=6) \
    .cyl(0.03, 0.03, 0.05, (0, 0, -1.07), LEATHER, seg=8).done()
Piece('weapon-javelin').cyl(0.014, 0.014, 1.1, (0, 0, -0.75), WOOD, seg=6).cyl(0.03, 0.0, 0.14, (0, 0, -0.75), STEEL, rot=(math.pi, 0, 0), seg=6).done()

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
DARK_STONE = (0.42, 0.41, 0.4); MOSS = (0.36, 0.47, 0.22)
# (2026-12-10, the fourth review: "boulders are raw low-poly facets") a boulder of lumps: a dark weathered base, a paler
# rounded top, moss on its crown, stones at its foot; the same footprint as before (the solids' cylinder holds)
Piece('prop-rock').ball(1.0, (0, 0, 0.18), DARK_STONE, (1.45, 1.12, 0.6), seg=11, rings=7) \
    .ball(0.86, (-0.12, 0.05, 0.42), STONE, (1.3, 1.0, 0.62), seg=11, rings=7, rot=(0.12, 0.08, 0.4)) \
    .ball(0.62, (-0.2, 0.08, 0.78), MOSS, (1.25, 1.0, 0.32), seg=10, rings=5, rot=(0.1, 0.05, 0.4)) \
    .ball(0.55, (0.95, 0.3, 0.16), STONE, (1.0, 0.85, 0.7), seg=9, rings=6, rot=(0.2, 0.3, 1.1)) \
    .ball(0.28, (-1.25, -0.5, 0.05), DARK_STONE, (1.1, 0.9, 0.7), seg=8, rings=5).ball(0.2, (0.3, -1.05, 0.02), STONE, (1.2, 1, 0.6), seg=7, rings=4).done()

IRON = (0.22, 0.22, 0.24)
camp = Piece('poi-camp')
CANVAS = [(0.74, 0.64, 0.46), (0.62, 0.5, 0.36), (0.7, 0.58, 0.5)]; PATCH = (0.5, 0.38, 0.26)
for k in range(3):   # tents round a fire: (the fifth review: "tents are slabs") an A-frame of two canvas sheets on a
    # ridge pole and two uprights, a dark doorway, a patch, pegs and guy lines
    a = k / 3 * math.tau + 0.4
    cx, cy, R = math.sin(a) * 4.2, math.cos(a) * 4.2, (0, 0, -a)
    cv = CANVAS[k]
    def at(lx, ly, lz):   # tent-local (x across, y along the ridge, z up) to camp space
        return (cx + lx * math.cos(a) + ly * math.sin(a), cy - lx * math.sin(a) + ly * math.cos(a), lz)
    # (the eighth review: "the tents read as slabs") canvas that sags between the poles, both faces of it, a closed back,
    # the door's flaps tied open, a darker hem
    TQ = []
    def sheet(pts, c):   # a canvas quad seen from both sides (outer as given, inner a hair inside, wound back)
        TQ.append(([at(*v) for v in reversed(pts)], c))
        TQ.append(([at(v[0] * 0.97, v[1], v[2] - 0.035) for v in pts], PATCH))
    NY, NX = 4, 2
    def canvas(side, iy, ix):
        y, x = -1.1 + 2.2 * iy / NY, ix / NX
        sag = 0.09 * math.sin(math.pi * iy / NY) * math.sin(math.pi * x)
        return (side * (0.02 + 1.03 * x) - side * sag * 0.6, y, 1.36 - 1.31 * x - sag)
    for side in (-1, 1):
        for iy in range(NY):
            for ix in range(NX):
                q = [canvas(side, iy, ix), canvas(side, iy + 1, ix), canvas(side, iy + 1, ix + 1), canvas(side, iy, ix + 1)]
                if side < 0: q.reverse()
                sheet(q, cv)
        sheet([(side * 1.05, -1.12, 0.03), (side * 1.05, 1.12, 0.03), (side * 1.07, 1.12, 0.14), (side * 1.07, -1.12, 0.14)] if side > 0 else
              [(side * 1.07, -1.12, 0.14), (side * 1.07, 1.12, 0.14), (side * 1.05, 1.12, 0.03), (side * 1.05, -1.12, 0.03)], PATCH)   # the hem
    sheet([(1.05, 1.1, 0.05), (-1.05, 1.1, 0.05), (0, 1.1, 1.36)], cv)   # the back, closed
    for side in (-1, 1):   # the door's flaps, tied back to the sides
        fl = [(side * 0.02, -1.1, 1.34), (side * 0.62, -1.42, 0.55), (side * 1.05, -1.1, 0.05)]
        sheet(fl if side > 0 else list(reversed(fl)), cv)
    camp.quads(TQ, keep=True)
    camp.box((0.08, 2.4, 0.08), at(0, 0, 1.36), DARK_WOOD, rot=R)
    for e in (-1, 1): camp.box((0.07, 0.07, 1.36), at(0, e * 1.12, 0.68), DARK_WOOD, rot=R)
    camp.box((0.5, 0.04, 0.75), at(0, -1.1, 0.38), DARK_WOOD, rot=R, taper=(0.15, 1))
    camp.box((0.34, 0.3, 0.03), at(0.52, 0.3, 0.7), PATCH, rot=(0, 0.94, -a))
    for e in (-1, 1):
        for side in (-1, 1):
            camp.box((0.02, 0.02, 1.2), at(side * 1.05, e * 1.15, 0.55), ROPE, rot=(0, side * -0.95, -a))
            camp.box((0.06, 0.06, 0.18), at(side * 1.45, e * 1.15, 0.05), DARK_WOOD, rot=R)
# (the sixth review: "a cone for a fire") a ring of rounded stones, a teepee of charred sticks, ash, and tongues of flame
CHAR = (0.12, 0.09, 0.07); FLAME = (1.0, 0.78, 0.3); ASH = (0.3, 0.28, 0.26)
for k in range(9):
    a = k / 9 * math.tau
    camp.ball(0.17, (math.cos(a) * 0.62, math.sin(a) * 0.62, 0.06), STONE if k % 3 else DARK_STONE, (1.2, 0.95, 0.7), seg=7, rings=5, rot=(0, 0, a))
camp.cyl(0.5, 0.45, 0.04, (0, 0, 0), ASH, seg=12)
for k in range(5):
    a = k / 5 * math.tau + 0.3
    camp.cyl(0.05, 0.035, 0.75, (math.cos(a) * 0.38, math.sin(a) * 0.38, 0.02), CHAR, rot=(0, 0.5, a + math.pi), seg=6)
for k, (r, h, x, y, c) in enumerate([(0.2, 0.75, 0, 0, EMBER), (0.13, 0.55, 0.12, 0.08, FLAME), (0.12, 0.5, -0.1, -0.1, EMBER), (0.09, 0.42, -0.05, 0.14, FLAME), (0.07, 0.3, 0.02, 0, (1.0, 0.95, 0.7))]):
    camp.cyl(r, 0.0, h, (x, y, 0.06), c, seg=6, rot=(0.1 * math.sin(k * 2.1), 0.1 * math.cos(k * 1.7), k))
camp.cyl(0.07, 0.07, 3.2, (2.5, -2.5, 0), WOOD).box((0.9, 0.03, 0.6), (2.95, -2.5, 2.8), (0.7, 0.15, 0.12))   # a banner
# (the fifth review: "one two-tent camp repeated on a bare slope") what a raiders' camp keeps: crates of plunder, barrels,
# a rack of spears and blades, logs to sit on round the fire, a spit
for (x, y, r, z0) in [(-3.4, -2.6, 0.3, 0), (-2.8, -3.1, -0.2, 0), (-3.1, -2.8, 0.5, 0.62)]:
    # (the sixth review: "box crates") planked sides, darker corner posts and a lid batten
    camp.box((0.58, 0.58, 0.6), (x, y, z0 + 0.31), WOOD, rot=(0, 0, r))
    for zz in (0.1, 0.3, 0.5): camp.box((0.6, 0.6, 0.025), (x, y, z0 + zz), DARK_WOOD, rot=(0, 0, r))
    for cx_ in (-1, 1):
        for cy_ in (-1, 1):
            ox, oy = cx_ * 0.28, cy_ * 0.28
            camp.box((0.07, 0.07, 0.62), (x + ox * math.cos(r) - oy * math.sin(r), y + ox * math.sin(r) + oy * math.cos(r), z0 + 0.31), DARK_WOOD, rot=(0, 0, r))
    camp.box((0.62, 0.08, 0.04), (x, y, z0 + 0.62), DARK_WOOD, rot=(0, 0, r + 0.785))
for (x, y) in [(3.6, 1.4), (4.1, 0.9), (3.5, 0.7)]:
    camp.cyl(0.28, 0.28, 0.8, (x, y, 0), WOOD, seg=10, scale=(1, 1)).cyl(0.3, 0.3, 0.05, (x, y, 0.15), IRON, seg=10).cyl(0.3, 0.3, 0.05, (x, y, 0.62), IRON, seg=10)
camp.box((1.8, 0.1, 0.1), (0.6, 3.2, 1.1), DARK_WOOD).box((0.1, 0.1, 1.2), (-0.25, 3.2, 0.6), DARK_WOOD).box((0.1, 0.1, 1.2), (1.45, 3.2, 0.6), DARK_WOOD)
for i in range(4):   # weapons leant on the rack
    camp.box((0.04, 0.04, 1.7), (-0.05 + i * 0.42, 3.05, 0.85), WOOD if i % 2 else STEEL, rot=(0.18, 0, 0))
for k in range(3):   # logs round the fire
    a = k / 3 * math.tau + 1.4
    # (the sixth review: "prism logs") rounder, a bark of two tones, pale cut ends
    lx, ly = math.sin(a) * 1.6 - math.cos(a) * 0.65, math.cos(a) * 1.6 + math.sin(a) * 0.65
    camp.cyl(0.17, 0.16, 1.3, (lx, ly, 0.17), DARK_WOOD, rot=(math.pi / 2, 0, -a + math.pi / 2), seg=12)
    dx, dy = math.cos(a), -math.sin(a)   # the log's axis (cyl's +Z turned by rot)
    camp.cyl(0.175, 0.175, 0.45, (lx + dx * 0.4, ly + dy * 0.4, 0.17), WOOD, rot=(math.pi / 2, 0, -a + math.pi / 2), seg=12)
    for t in (-0.006, 1.296):
        camp.cyl(0.14, 0.14, 0.01, (lx + dx * t, ly + dy * t, 0.17), (0.78, 0.62, 0.4), rot=(math.pi / 2, 0, -a + math.pi / 2), seg=12)
camp.cyl(0.03, 0.03, 1.1, (-0.55, 0, 0), DARK_WOOD).cyl(0.03, 0.03, 1.1, (0.55, 0, 0), DARK_WOOD).box((1.3, 0.04, 0.04), (0, 0, 1.05), DARK_WOOD).done()   # a spit
# (the fifth review: "the chest is a plain box") a sea chest: a planked body, a rounded lid, iron bands over both, brass
# corners, a hasp and a lock, rope handles
chest = Piece('poi-chest').box((0.9, 0.6, 0.48), (0, 0, 0.24), WOOD)
for z in (0.12, 0.28, 0.42): chest.box((0.91, 0.61, 0.018), (0, 0, z), DARK_WOOD)
chest.cyl(0.31, 0.31, 0.9, (-0.45, 0, 0.48), WOOD, rot=(0, math.pi / 2, 0), seg=10, scale=(0.55, 1.0))
for x in (-0.3, 0.3):
    chest.box((0.06, 0.63, 0.5), (x, 0, 0.24), IRON).cyl(0.325, 0.325, 0.06, (x - 0.03, 0, 0.48), IRON, rot=(0, math.pi / 2, 0), seg=10, scale=(0.57, 1.0))
for x in (-1, 1):
    for y in (-1, 1): chest.box((0.08, 0.08, 0.5), (x * 0.43, y * 0.28, 0.24), BRASS)
    chest.cyl(0.06, 0.06, 0.03, (x * 0.46, 0, 0.32), ROPE, rot=(0, math.pi / 2, 0), seg=8)
chest.box((0.1, 0.05, 0.16), (0, -0.32, 0.47), BRASS).box((0.12, 0.06, 0.1), (0, -0.33, 0.37), IRON)
chest.done()
# (the eighth review: "a landmark is a pole") a raiders' warning post: a cairn of stones, three carved faces stacked up a
# rounded trunk (painted brows, glaring eyes, a beak or a snarl), carved wings with teeth, a skull with crossed bones on
# top and a tattered flag, ropes of beads
BONE = (0.9, 0.86, 0.74); RED_PAINT = (0.62, 0.16, 0.12); BLUE_PAINT = (0.16, 0.32, 0.52); RAG = (0.16, 0.13, 0.12)
totem = Piece('poi-totem')
for k in range(7):   # the cairn
    a = k / 7 * math.tau
    totem.ball(0.26 + 0.05 * (k % 3), (math.cos(a) * 0.62, math.sin(a) * 0.62, 0.12), STONE if k % 2 else DARK_STONE, (1.2, 1.0, 0.75), seg=8, rings=5, rot=(0, 0, a))
totem.ball(0.3, (0.1, -0.2, 0.42), STONE, (1.1, 1.0, 0.7), seg=8, rings=5)
for i, (paint, h) in enumerate([(RED_PAINT, 1.0), (BLUE_PAINT, 0.95), (RED_PAINT, 0.9)]):
    z0 = 0.2 + i * 1.0
    totem.cyl(0.36 - i * 0.03, 0.33 - i * 0.03, h, (0, 0, z0), WOOD, seg=12)
    totem.cyl(0.38 - i * 0.03, 0.38 - i * 0.03, 0.07, (0, 0, z0 + h - 0.08), DARK_WOOD, seg=12)   # the carved rim between faces
    r = 0.34 - i * 0.03
    for x in (-1, 1):
        totem.box((0.16, 0.05, 0.05), (x * 0.13, -r - 0.01, z0 + h * 0.68), paint, rot=(0, x * -0.3, 0))   # brows
        totem.ball(0.065, (x * 0.12, -r + 0.01, z0 + h * 0.55), BONE, (1.2, 0.6, 0.9), seg=8, rings=5)   # eyes
        totem.box((0.04, 0.03, 0.05), (x * 0.12, -r - 0.035, z0 + h * 0.55), RAG)
    if i == 1: totem.cyl(0.07, 0.0, 0.32, (0, -r, z0 + h * 0.42), DARK_WOOD, rot=(math.pi / 2, 0, 0), seg=6)   # a beak
    else: totem.box((0.08, 0.1, 0.14), (0, -r - 0.04, z0 + h * 0.42), WOOD, taper=(0.5, 0.6))   # a nose
    totem.box((0.34, 0.06, 0.1), (0, -r - 0.01, z0 + h * 0.24), RAG)   # the mouth
    for t in (-0.12, -0.04, 0.04, 0.12): totem.box((0.035, 0.07, 0.05), (t, -r - 0.03, z0 + h * 0.27), BONE, taper=(0.3, 1))   # teeth
for x in (-1, 1):   # carved wings with teeth along their edge
    totem.box((1.1, 0.12, 0.42), (x * 0.82, 0, 2.55), DARK_WOOD).box((1.0, 0.13, 0.08), (x * 0.85, 0, 2.72), RED_PAINT)
    for t in range(4): totem.box((0.07, 0.07, 0.17), (x * (0.5 + t * 0.22), -0.0, 2.27), BONE, rot=(math.pi, 0, 0), taper=(0.15, 0.15))
    totem.box((0.16, 0.15, 0.5), (x * 1.38, 0, 2.55), RED_PAINT)
totem.ball(0.3, (0, 0, 3.45), BONE, (1.0, 1.0, 1.05), seg=12, rings=8)   # the skull
totem.box((0.26, 0.2, 0.14), (0, -0.07, 3.22), BONE)
for x in (-1, 1): totem.ball(0.08, (x * 0.11, -0.24, 3.48), RAG, (1, 0.6, 1.1), seg=8, rings=5)
totem.box((0.06, 0.04, 0.08), (0, -0.29, 3.37), RAG, taper=(0.3, 1))
for x in (-1, 1):   # crossed bones behind it
    totem.cyl(0.045, 0.045, 1.2, (x * -0.42, 0.12, 2.98), BONE, rot=(0, x * 0.75, 0), seg=8)
    for e in (0, 1): totem.ball(0.08, (x * (-0.42 + e * 0.84), 0.12, 2.98 + e * 0.84), BONE, seg=8, rings=5)
totem.cyl(0.035, 0.035, 1.4, (0.18, 0.15, 3.5), DARK_WOOD, seg=6)   # the flag's pole and a ragged flag
totem.box((0.75, 0.03, 0.45), (0.58, 0.15, 4.6), RAG, taper=(0.6, 1)).box((0.2, 0.035, 0.14), (0.5, 0.14, 4.62), BONE)
for k in range(9):   # beads on a rope round the top face
    a = k / 9 * math.tau
    totem.ball(0.045, (math.cos(a) * 0.33, math.sin(a) * 0.33, 2.3 - 0.06 * math.sin(a * 2)), RED_PAINT if k % 2 else BONE, seg=6, rings=4)
totem.done()
tower = Piece('poi-tower')
for x in (-1, 1):
    for y in (-1, 1):
        tower.cyl(0.14, 0.12, 7.0, (x * 1.2, y * 1.2, 0), WOOD, seg=5)
tower.box((3.4, 3.4, 0.25), (0, 0, 7.0), DARK_WOOD).box((3.4, 0.1, 0.9), (0, 1.65, 7.5), WOOD).box((3.4, 0.1, 0.9), (0, -1.65, 7.5), WOOD) \
    .box((3.6, 3.6, 0.2), (0, 0, 9.2), CLOTH, taper=(0.1, 0.1)).cyl(0.1, 0.1, 1.9, (1.6, 1.6, 7.0), WOOD).done()
# (the fifth review: "the ruin is a grey box") a fallen shrine: a stepped stone floor, columns on bases and capitals (two
# standing, one snapped), a lintel still across the first two, blocks fallen in the grass, moss in the joints
PALE_STONE = (0.68, 0.65, 0.6)
ruin = Piece('poi-ruin').box((7.6, 3.4, 0.35), (0, 0.3, 0.17), DARK_STONE).box((6.8, 2.8, 0.3), (0, 0.3, 0.45), STONE)
for i, (x, y, h) in enumerate([(-2.6, 0, 4.4), (0.0, 0.4, 4.4), (2.6, -0.1, 2.0)]):
    ruin.box((1.15, 1.15, 0.35), (x, y, 0.77), PALE_STONE).cyl(0.44, 0.38, h - 0.7, (x, y, 0.95), STONE, seg=10)
    if h > 3: ruin.box((1.1, 1.1, 0.3), (x, y, 0.95 + h - 0.7 + 0.15), PALE_STONE)
    else: ruin.cyl(0.38, 0.2, 0.4, (x, y, 0.95 + h - 0.7), STONE, rot=(0.3, 0.2, 0), seg=6)   # snapped
ruin.box((3.9, 1.0, 0.6), (-1.3, 0.2, 4.95), PALE_STONE, rot=(0, 0.04, 0.15)).box((3.7, 0.9, 0.12), (-1.3, 0.2, 5.3), MOSS, rot=(0, 0.04, 0.15), taper=(0.9, 0.8))
ruin.cyl(0.4, 0.38, 2.2, (3.2, 2.2, 0.38), STONE, rot=(math.pi / 2, 0, 0.6), seg=10)   # a fallen drum
ruin.box((1.0, 0.8, 0.55), (1.4, 2.1, 0.27), PALE_STONE, rot=(0, 0, 0.4)).box((0.7, 0.6, 0.45), (-3.4, -1.6, 0.22), STONE, rot=(0.1, 0, -0.3)) \
    .box((0.5, 0.45, 0.35), (-1.9, 2.0, 0.17), DARK_STONE, rot=(0, 0.2, 0.9)).ball(0.5, (-3.1, 1.2, 0.1), MOSS, (1.4, 1.0, 0.4), seg=8, rings=4).done()
# (2026-12-10, the fourth review: "a flat dark slab with a square grey sail") a hull run aground on its side: a keel and
# a pointed bow, planked sides, ribs standing where the deck broke away, a snapped mast and a torn three-cornered rag
wreck = Piece('poi-wreck').box((2.6, 7.0, 1.5), (0, 0, 0.2), DARK_WOOD, taper=(1.3, 1.0)) \
    .cyl(1.7, 0.1, 2.6, (0, -3.5, 0.95), DARK_WOOD, rot=(math.pi / 2, 0, 0), seg=4, scale=(0.95, 0.65)) \
    .cyl(1.45, 0.05, 2.0, (0, 3.5, 0.95), DARK_WOOD, rot=(-math.pi / 2, 0, 0), seg=4, scale=(0.95, 0.5)) \
    .box((0.25, 9.6, 0.3), (0, 0, -0.55), WOOD)
for z in (0.0, 0.42, 0.84):   # planks along both sides
    for x in (-1, 1): wreck.box((0.06, 7.1, 0.12), (x * (1.3 + z * 0.33), 0, z + 0.08), WOOD)
for i, y in enumerate((-2.4, -1.2, 0.0, 1.2, 2.4)):   # broken ribs over the gap where the deck was
    for x in (-1, 1): wreck.box((0.16, 0.16, 1.1 - 0.25 * (i % 2)), (x * 1.45, y, 1.45 - 0.12 * (i % 2)), DARK_WOOD, rot=(0, x * 0.35, 0))
wreck.box((2.7, 2.0, 0.1), (0, 2.6, 1.0), WOOD)   # what is left of the aft deck
wreck.cyl(0.17, 0.13, 3.6, (0, 0.4, 0.8), WOOD).cyl(0.13, 0.1, 2.6, (0.9, 1.6, 0.05), WOOD, rot=(0.1, 1.35, 0.5))   # the snapped mast, its top in the sand
wreck.cyl(1.2, 1.2, 0.04, (0.35, 0.4, 3.1), CLOTH, rot=(0, math.pi / 2, 0.15), seg=3, scale=(1.0, 0.8))   # the torn rag on the stump
bmesh.ops.rotate(wreck.bm, verts=wreck.bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(0.32, 3, 'Y') @ Matrix.Rotation(0.45, 3, 'Z'))
for v in wreck.bm.verts: v.co.z += 0.35
wreck.done()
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

# ---- the big library (2026-12-08, the ring bosses): more armour, outfits and weapons that any foe, captain or boss can
# draw, and the player can loot. A boss is never a model of its own (Aleix, 2026-12-08: "bosses just grab some to be a
# cool new boss, without needing to write a new one"): the boss recipe draws a big body and these pieces from the pools.
BONE = (0.86, 0.82, 0.7); CORAL = (0.86, 0.42, 0.36); BARNACLE = (0.62, 0.6, 0.52); FUR = (0.36, 0.3, 0.24)
GLOW = (0.45, 0.9, 1.0); STORM = (0.55, 0.62, 0.95); OBSIDIAN = (0.16, 0.14, 0.17)
# outfits (white where the region tints)
Piece('outfit-cape').cyl(0.17, 0.2, 0.08, (0, 0.02, 0.06), CLOTH, seg=10, scale=(1.25, 0.9)) \
    .box((0.5, 0.04, 1.05), (0, 0.17, -0.48), CLOTH, rot=(-0.12, 0, 0), taper=(1.35, 1)) \
    .box((0.08, 0.05, 0.08), (0.17, -0.12, 0.08), BRASS).box((0.08, 0.05, 0.08), (-0.17, -0.12, 0.08), BRASS).done()   # collar, the cape down the back, clasps
Piece('outfit-mantle').ball(0.3, (0, 0.02, 0.1), FUR, (1.25, 0.95, 0.5), seg=10, rings=6) \
    .cyl(0.28, 0.33, 0.5, (0, 0.03, -0.5), CLOTH, seg=10, scale=(1.1, 0.85)).done()   # a fur mantle over the shoulders, a jerkin under it
Piece('outfit-robe').cyl(0.24, 0.24, 0.5, (0, 0, -0.06), CLOTH, seg=10, scale=(1.1, 0.82)) \
    .cyl(0.42, 0.24, 0.82, (0, 0.01, -0.86), CLOTH, seg=12, scale=(1.05, 0.9)) \
    .cyl(0.25, 0.25, 0.07, (0, 0, -0.1), LEATHER, seg=10, scale=(1.12, 0.84)).done()   # a long robe to the ankles, belted
# armour (its own colours)
Piece('armour-horned').ball(0.17, (0, 0, 0.16), DARK_STEEL, (1, 1.05, 0.92), seg=10, rings=6) \
    .cyl(0.05, 0.0, 0.32, (0.14, 0, 0.2), BONE, rot=(0, 0.95, 0), seg=7).cyl(0.05, 0.0, 0.32, (-0.14, 0, 0.2), BONE, rot=(0, -0.95, 0), seg=7) \
    .box((0.22, 0.04, 0.05), (0, -0.165, 0.16), OBSIDIAN).done()   # a dark helm with two curling horns, a visor slit
Piece('armour-spike').ball(0.14, (0, 0, -0.01), DARK_STEEL, (1.2, 1.1, 0.8), seg=8, rings=5) \
    .cyl(0.04, 0.0, 0.2, (0, 0, 0.05), STEEL, seg=6).cyl(0.035, 0.0, 0.16, (0, 0.06, 0.02), STEEL, rot=(-0.6, 0, 0), seg=6).done()   # a spiked pauldron
Piece('armour-warplate').ball(0.24, (0, -0.01, -0.03), DARK_STEEL, (1.2, 0.82, 1.05), seg=10, rings=6) \
    .cyl(0.21, 0.22, 0.14, (0, 0, -0.32), OBSIDIAN, seg=10, scale=(1.1, 0.82)).ball(0.06, (0, -0.2, 0.02), EMBER).done()   # a black breastplate with a burning heart
Piece('armour-crown').cyl(0.15, 0.16, 0.06, (0, 0, 0.27), BRASS, seg=10) \
    .cyl(0.025, 0.0, 0.12, (0.12, 0, 0.32), BRASS, seg=5).cyl(0.025, 0.0, 0.14, (-0.12, 0, 0.32), BRASS, seg=5) \
    .cyl(0.03, 0.0, 0.18, (0, -0.13, 0.32), BRASS, seg=5).cyl(0.025, 0.0, 0.12, (0, 0.13, 0.32), BRASS, seg=5).ball(0.03, (0, -0.15, 0.3), GLOW).done()   # a crown of points with a glowing stone
Piece('armour-coral').ball(0.12, (0.0, 0.0, 0.0), BARNACLE, (1.3, 1.1, 0.8), seg=8, rings=5) \
    .cyl(0.035, 0.015, 0.22, (0.05, 0.02, 0.05), CORAL, rot=(0.2, 0.3, 0), seg=6).cyl(0.03, 0.012, 0.18, (-0.05, 0.0, 0.05), CORAL, rot=(-0.2, -0.4, 0), seg=6) \
    .ball(0.035, (0.08, -0.06, 0.02), BARNACLE).ball(0.03, (-0.07, -0.05, -0.03), BARNACLE).done()   # a crust of barnacles and coral on a shoulder
Piece('armour-ribcage').cyl(0.24, 0.22, 0.04, (0, 0, -0.02), BONE, seg=10, scale=(1.1, 0.8)) \
    .cyl(0.23, 0.2, 0.04, (0, 0, -0.12), BONE, seg=10, scale=(1.08, 0.78)).cyl(0.21, 0.18, 0.04, (0, 0, -0.22), BONE, seg=10, scale=(1.05, 0.76)) \
    .box((0.05, 0.03, 0.36), (0, -0.19, -0.1), BONE).done()   # a cage of whale ribs strapped over the chest
# weapons (in the right hand, along its -Z)
Piece('weapon-anchor').cyl(0.035, 0.035, 1.3, (0, 0, -1.2), DARK_STEEL, seg=8).cyl(0.09, 0.09, 0.05, (0, 0, 0.04), DARK_STEEL, rot=(math.pi / 2, 0, 0), seg=10) \
    .box((0.75, 0.09, 0.08), (0, 0, -1.18), DARK_STEEL).box((0.1, 0.09, 0.32), (0.36, 0, -1.07), DARK_STEEL, rot=(0, -0.5, 0), taper=(0.2, 1)) \
    .box((0.1, 0.09, 0.32), (-0.36, 0, -1.07), DARK_STEEL, rot=(0, 0.5, 0), taper=(0.2, 1)).ball(0.04, (0.2, 0.05, -0.6), BARNACLE).ball(0.03, (-0.1, -0.04, -0.85), CORAL).done()   # an anchor swung as a maul
Piece('weapon-greataxe').cyl(0.03, 0.032, 1.2, (0, 0, -1.05), DARK_WOOD, seg=8) \
    .box((0.42, 0.04, 0.32), (0.17, 0, -0.95), STEEL, taper=(1.6, 1)).box((0.42, 0.04, 0.32), (-0.17, 0, -0.95), STEEL, taper=(1.6, 1)) \
    .cyl(0.04, 0.0, 0.16, (0, 0, -1.07), DARK_STEEL, rot=(math.pi, 0, 0), seg=6).done()   # a double-bitted great axe
Piece('weapon-hammer').cyl(0.03, 0.03, 1.1, (0, 0, -0.98), WOOD, seg=8).box((0.36, 0.2, 0.22), (0, 0, -0.95), STONE) \
    .box((0.4, 0.22, 0.05), (0, 0, -0.84), DARK_STEEL).box((0.4, 0.22, 0.05), (0, 0, -1.06), DARK_STEEL).done()   # a stone war-hammer
Piece('weapon-glaive').cyl(0.022, 0.022, 1.8, (0, 0, -1.2), OBSIDIAN, seg=8) \
    .box((0.13, 0.02, 0.5), (0.03, 0, -1.4), EMBER, rot=(0, -0.15, 0), taper=(0.15, 1)).box((0.06, 0.03, 0.06), (0, 0, -1.2), BRASS).done()   # a black glaive with a burning blade
Piece('weapon-trident').cyl(0.02, 0.02, 1.8, (0, 0, -1.15), DARK_STEEL, seg=8).box((0.36, 0.035, 0.04), (0, 0, -1.15), STEEL) \
    .cyl(0.03, 0.0, 0.3, (0, 0, -1.15), STEEL, rot=(math.pi, 0, 0), seg=6).cyl(0.025, 0.0, 0.22, (0.16, 0, -1.15), STEEL, rot=(math.pi, 0, 0), seg=6) \
    .cyl(0.025, 0.0, 0.22, (-0.16, 0, -1.15), STEEL, rot=(math.pi, 0, 0), seg=6).ball(0.035, (0, 0, -1.1), GLOW).done()   # a trident with a glowing stone
Piece('weapon-greatsword').cyl(0.026, 0.026, 0.26, (0, 0, -0.12), LEATHER, seg=8).box((0.3, 0.05, 0.05), (0, 0, -0.14), DARK_STEEL) \
    .box((0.11, 0.02, 1.1), (0, 0, -0.72), STEEL, taper=(0.4, 1)).box((0.03, 0.025, 1.0), (0, 0, -0.66), STORM).done()   # a great sword with a storm-blue fuller
Piece('weapon-hooksword').cyl(0.022, 0.022, 0.14, (0, 0, -0.07), LEATHER, seg=8).box((0.12, 0.04, 0.03), (0, 0, -0.1), BRASS) \
    .box((0.06, 0.016, 0.6), (0, 0, -0.42), STEEL).box((0.12, 0.016, 0.05), (0.04, 0, -0.73), STEEL, rot=(0, -0.6, 0), taper=(0.3, 1)).done()   # a long hooked sword

# ---- headwear and hair (2026-12-10, the fourth review: "every crowd foe is the same raider"): the look slot `head`. White
# takes the region's tint (a bandana's cloth); the rest keeps its own colours. Over the head ball (centre 0.15 m over the
# neck joint, top at 0.31, brow at 0.2, face toward -Y). A pirate crowd reads at a glance by its hats.
FELT = (0.16, 0.13, 0.12); STRAW = (0.86, 0.72, 0.4); RED_BAND = (0.66, 0.14, 0.12); BLACK_HAIR = (0.08, 0.06, 0.05)
Piece('head-bandana').ball(0.152, (0, 0.012, 0.19), WHITE, (0.95, 1.02, 0.78), seg=10, rings=6) \
    .ball(0.035, (0, 0.165, 0.2), WHITE).box((0.05, 0.02, 0.14), (0.025, 0.175, 0.12), WHITE, rot=(0.3, 0, 0.25), taper=(0.6, 1)) \
    .box((0.05, 0.02, 0.12), (-0.025, 0.175, 0.13), WHITE, rot=(0.25, 0, -0.3), taper=(0.6, 1)).done()   # cap, knot, two tails
Piece('head-tricorn').cyl(0.17, 0.15, 0.13, (0, 0.01, 0.24), FELT, seg=10, scale=(0.95, 1.0)) \
    .cyl(0.31, 0.31, 0.035, (0, 0.01, 0.245), FELT, rot=(0, 0, math.pi / 2), seg=3) \
    .cyl(0.155, 0.155, 0.025, (0, 0.01, 0.27), BRASS, seg=10, scale=(0.96, 1.0)).done()   # crown, three-cornered brim (a point forward), band
Piece('head-straw').cyl(0.32, 0.31, 0.022, (0, 0.005, 0.245), STRAW, seg=14) \
    .cyl(0.16, 0.15, 0.13, (0, 0.005, 0.255), STRAW, seg=12).cyl(0.162, 0.162, 0.035, (0, 0.005, 0.262), RED_BAND, seg=12).done()   # brim, crown, red band
Piece('head-mohawk').box((0.055, 0.3, 0.12), (0, 0.02, 0.31), BLACK_HAIR, taper=(0.5, 0.85)) \
    .box((0.05, 0.06, 0.1), (0, -0.12, 0.3), BLACK_HAIR, rot=(-0.5, 0, 0)).done()   # crest, a forelock swept up
Piece('head-crop').ball(0.156, (0, 0.02, 0.2), HAIR, (0.95, 1.02, 0.66), seg=10, rings=6) \
    .box((0.26, 0.1, 0.05), (0, 0.11, 0.1), HAIR).done()   # cropped hair, the nape
Piece('head-topknot').ball(0.154, (0, 0.02, 0.2), BLACK_HAIR, (0.95, 1.02, 0.64), seg=10, rings=6).ball(0.06, (0, 0.03, 0.34), BLACK_HAIR) \
    .box((0.17, 0.07, 0.1), (0, -0.115, 0.03), BLACK_HAIR, taper=(0.6, 1)).box((0.2, 0.04, 0.025), (0, -0.14, 0.08), BLACK_HAIR).done()   # hair, knot, beard, moustache
Piece('head-scarf').ball(0.158, (0, 0.012, 0.185), WHITE, (0.97, 1.04, 0.8), seg=10, rings=6) \
    .box((0.22, 0.05, 0.24), (0, 0.15, 0.06), WHITE, rot=(0.2, 0, 0), taper=(0.7, 1)).done()   # a head-cloth down the neck

# ---- the sea: the ship, the raft ----------------------------------------------------------------------------------------
ship = Piece('ship-hull')
PAINT = (0.42, 0.14, 0.1); GOLD = (0.78, 0.62, 0.3)
# (the eighth review: "the ship is a box") a lofted hull: sections from a sharp bow to a broad transom, full and round
# below, a sheer that rises fore and aft, bulwarks round the deck, a tarred bottom, a painted band, a figurehead
Y0, Y1, NS, NK = -6.6, 5.9, 22, 12
def hull_at(u):
    w = 1.72 * (math.sin(min(1.0, u / 0.42) * math.pi / 2) ** 0.75) * (1 - 0.18 * max(0.0, (u - 0.6) / 0.4) ** 2)
    top = 1.22 + 0.75 * max(0.0, 1 - u / 0.28) ** 2 + 0.45 * max(0.0, (u - 0.72) / 0.28) ** 2
    bot = -0.62 + 1.0 * max(0.0, 1 - u / 0.22) ** 2 + 0.25 * max(0.0, (u - 0.85) / 0.15) ** 2
    return w, top, bot
def ring(u):
    w, top, bot = hull_at(u); y = Y0 + (Y1 - Y0) * u
    return [(-w * math.cos(k / NK * math.pi), y, top - (top - bot) * math.sin(k / NK * math.pi) ** 0.55) for k in range(NK + 1)]
def tone(z):
    return DARK_WOOD if z < 0.32 else PAINT if z < 0.72 else WOOD
faces, deck = [], []
R = [ring(i / NS) for i in range(NS + 1)]
for i in range(NS):
    a, b = R[i], R[i + 1]
    for k in range(NK):
        q = [a[k], a[k + 1], b[k + 1], b[k]]
        faces.append((q, tone(sum(v[2] for v in q) / 4)))
    # the deck closes the hull along its sheer (planks in two tones), flat, its own surface
    deck.append(([b[NK], b[0], a[0], a[NK]], (0.55, 0.4, 0.24) if i % 2 else (0.5, 0.36, 0.21)))   # wound to face up
# the transom: the hull's last ring closed flat
last = R[-1]
for k in range(1, NK - 1): deck.append(([last[k + 1], last[k], last[0]], DARK_WOOD))   # wound to face aft
ship.quads(faces, smooth=True).quads(deck, keep=True)
# bulwarks: a planked wall with a thickness up from the sheer on each side, a gilded cap every few stations
bw = []
for i in range(NS):
    a, b = R[i], R[i + 1]
    for k in (0, NK):
        o0, o1 = a[k], b[k]
        i0, i1 = (o0[0] * 0.93, o0[1], o0[2]), (o1[0] * 0.93, o1[1], o1[2])
        up = 0.42
        U = lambda v: (v[0], v[1], v[2] + up)
        bw += [([o0, o1, U(o1), U(o0)], WOOD), ([i1, i0, U(i0), U(i1)], DARK_WOOD), ([U(o0), U(o1), U(i1), U(i0)], GOLD if i % 5 == 0 else DARK_WOOD)]
ship.quads(bw)
w0, t0, _ = hull_at(0.0)
ship.ball(0.32, (0, Y0 - 0.15, t0 - 0.25), GOLD, (0.9, 1.2, 0.9), seg=10, rings=7).ball(0.12, (0, Y0 - 0.5, t0 - 0.12), GOLD, seg=8, rings=5)   # the figurehead
# (the ninth review: "a box cabin") the stern cabin: planked walls narrowing aft, a door forward, gilt-framed stern
# windows, a railed roof (the quarterdeck) with a lantern at each aft corner
ship.box((3.0, 2.5, 1.25), (0, 4.65, 1.88), DARK_WOOD, taper=(0.94, 1.0))
for z in (1.45, 1.85, 2.25): ship.box((3.04, 2.54, 0.04), (0, 4.65, z), WOOD, taper=(0.94, 1.0))   # plank seams
ship.box((3.3, 2.8, 0.12), (0, 4.65, 2.56), WOOD).box((3.36, 2.86, 0.05), (0, 4.65, 2.49), GOLD)   # the roof and its gilt trim
ship.box((0.7, 0.06, 0.95), (0, 3.38, 1.75), (0.2, 0.12, 0.07)).box((0.8, 0.08, 0.08), (0, 3.37, 2.25), GOLD)   # the door, its lintel
for x in (-0.85, 0.0, 0.85):   # the stern windows: a gilt frame round a dark pane, warm light within
    ship.box((0.5, 0.05, 0.42), (x, 5.91, 1.98), GOLD).box((0.38, 0.06, 0.3), (x, 5.92, 1.98), (0.95, 0.7, 0.3))
for x in (-1.5, 1.5):   # the quarterdeck rail
    ship.box((0.06, 2.7, 0.06), (x, 4.65, 3.0), WOOD)
    for k in range(4): ship.box((0.05, 0.05, 0.42), (x, 3.45 + k * 0.8, 2.8), DARK_WOOD)
ship.box((3.06, 0.06, 0.06), (0, 5.98, 3.0), WOOD)
for x in (-1.5, 1.5): ship.cyl(0.03, 0.03, 0.5, (x, 5.98, 3.0), DARK_WOOD, seg=6).ball(0.11, (x, 5.98, 3.55), EMBER, seg=8, rings=6).box((0.16, 0.16, 0.04), (x, 5.98, 3.68), IRON)   # lanterns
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
