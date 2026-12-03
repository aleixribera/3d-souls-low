# Sculpted direction figures for the pirate world sheet (PLAN S4a, STORY.md "The villains"), to VISION "Exceptional
# models": organic, smooth forms with anatomy (a head with a jaw, tapered limbs, hands), cloth with weight and folds,
# never primitive stacks. Neutral greys by ROLE (skin, cloth, cloth2, dark, metal, wood, glow): colour waits on Aleix's
# style pick.
#
# How the forms are made: bodies, hands, hair, beards and soft gear are metaball families (fused like clay, then
# meshed and smooth-shaded); coats, vests and hats are lofted or revolved sheets with folds, solidified and
# subdivided; blades and hooks are lofted sections, subdivided.
#
#   blender -b --factory-startup -P tools/blender/world_figures.py -- [--only player,captain] [--size 360x480]
#
# Writes tools/blender/out/world/<subject>-<A|B|C>.png and manifest.json beside them (the same layout
# tools/world_sheet.py reads), with a plain 1.75 m figure beside every boss for scale.
import bpy, bmesh, math, json, os, sys
from mathutils import Vector, Matrix, Quaternion

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'tools', 'blender', 'out', 'world')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default=None): return argv[argv.index(name) + 1] if name in argv else default
ONLY = set(filter(None, (arg('--only') or '').split(',')))
W, H = map(int, (arg('--size') or '360x480').split('x'))
RES = float(arg('--res') or 0.0065)        # metaball mesh resolution, metres

ROLE = {'skin': 0.82, 'cloth': 0.50, 'cloth2': 0.68, 'dark': 0.24, 'metal': 0.86, 'glow': 0.98, 'wood': 0.40,
        'ghost': 0.90, 'ground': 0.60}
FORCE = [None]
def V(*a): return Vector(a)

def link(ob, role, smooth=True):
    bpy.context.scene.collection.objects.link(ob); v = ROLE[FORCE[0] or role]; ob.color = (v, v, v, 1)
    if ob.type == 'MESH':
        for p in ob.data.polygons: p.use_smooth = smooth
    return ob

def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear(); old = ob.data; ob.data = me; bpy.data.meshes.remove(old)
    for p in ob.data.polygons: p.use_smooth = True

# ---- metaballs: clay -------------------------------------------------------------------------------------------
K = 1 / 0.575                    # a lone ball's surface sits at 0.575 of its radius (threshold 0.6, stiffness 2)
_n = [0]
class Clay:
    def __init__(self, role, res=None):
        _n[0] += 1; self.role = role
        self.mb = bpy.data.metaballs.new(f'clay{_n[0]}x'); self.mb.resolution = self.mb.render_resolution = res or RES
        self.mb.threshold = 0.6; self.ob = bpy.data.objects.new(f'clay{_n[0]}x', self.mb)
        bpy.context.scene.collection.objects.link(self.ob)
    def ball(self, p, R, stiff=2.0):
        e = self.mb.elements.new(); e.co = Vector(p); e.radius = R * K; e.stiffness = stiff; return e
    def ell(self, p, r, d=None, stiff=2.0):
        """An ellipsoid of half-sizes r (x, y, z); d turns its z axis to that direction."""
        m = max(r); e = self.mb.elements.new(); e.type = 'ELLIPSOID'; e.co = Vector(p); e.radius = m * K; e.stiffness = stiff
        e.size_x, e.size_y, e.size_z = r[0] / m, r[1] / m, r[2] / m
        if d is not None: e.rotation = Vector((0, 0, 1)).rotation_difference(Vector(d).normalized())
        return e
    def limb(self, a, b, ra, rb, bulge=None, step=0.35):
        """Balls from a to b, the radius easing ra -> rb; bulge(t) adds to it (a muscle, a fold)."""
        a, b = Vector(a), Vector(b); L = (b - a).length; n = max(2, int(L / (min(ra, rb) * step)) + 1)
        for i in range(n + 1):     # a chain's overlapping fields swell it ~1.28x at this spacing (measured): undo that
            t = i / n; r = ra + (rb - ra) * (t * t * (3 - 2 * t)) + (bulge(t) if bulge else 0)
            self.ball(a.lerp(b, t), max(r, 0.002) * 0.78)
    def path(self, pts, radii, step=0.35):
        for i in range(len(pts) - 1): self.limb(pts[i], pts[i + 1], radii[i], radii[i + 1], step=step)
    def done(self, smooth_iter=6):
        dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(self.ob.evaluated_get(dg))
        bpy.data.objects.remove(self.ob); bpy.data.metaballs.remove(self.mb)
        ob = bpy.data.objects.new(self.role, me); link(ob, self.role)
        if smooth_iter:
            m = ob.modifiers.new('s', 'SMOOTH'); m.iterations = smooth_iter; m.factor = 0.5; apply_mods(ob)
        return ob

# ---- sheets: cloth, hats, blades ------------------------------------------------------------------------------
def mesh_from(bm, role, thick=0.0, subd=2, smooth=True):
    me = bpy.data.meshes.new(role); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(role, me); link(ob, role, smooth)
    if thick:
        m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = thick; m.offset = 0; m.use_even_offset = True
    if subd:
        m = ob.modifiers.new('sd', 'SUBSURF'); m.levels = m.render_levels = subd
    apply_mods(ob); return ob

def drape(role, rows, cols=40, open_at=None, folds=None, thick=0.012, cx=0.0, cy=0.0, ragged=0.0):
    """Cloth hanging round the body: rows (z, rx, ry[, dy]) top to bottom. Angle 0 faces front (-y); open_at(t) is the
    half-angle of the front opening at row t (0..1); folds(a, t) pushes the radius out (a fold)."""
    bm = bmesh.new(); grid = []
    for j, row in enumerate(rows):
        z, rx, ry = row[:3]; dy = row[3] if len(row) > 3 else 0.0; t = j / (len(rows) - 1)
        o = open_at(t) if open_at else 0.0; line = []
        span = math.tau - 2 * o; n = cols if o else cols
        for i in range(n + (1 if o else 0)):
            a = o + span * i / n; f = 1 + (folds(a, t) if folds else 0)
            zz = z + (ragged * math.sin(a * 7.3 + 1.1) * t ** 4 if ragged else 0)
            line.append(bm.verts.new((cx + math.sin(a) * rx * f, cy + dy - math.cos(a) * ry * f, zz)))
        grid.append(line)
    closed = not open_at
    for j in range(len(grid) - 1):
        a, b = grid[j], grid[j + 1]; m = len(a) if closed else len(a) - 1
        for i in range(m): bm.faces.new((a[i], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i]))
    return mesh_from(bm, role, thick, 2)

def revolve(role, prof, c=(0, 0, 0), seg=48, deform=None, axis=None, thick=0.0, subd=2):
    """A turned shape: prof [(r, z)] from the axis out (or top to bottom); deform(a, r, z) -> (dr, dz)."""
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

# ---- the body ------------------------------------------------------------------------------------------------------
def figure(P):
    """A sculpted human from P: h (m), head (size), w (width), fat, muscle, and dressing keys read below.
    Returns the joints so gear can hang on them."""
    s = P['h'] / 1.7; hm = P.get('head', 1.0); w = P.get('w', 1.0); fat = P.get('fat', 0.0); mu = P.get('muscle', 1.0)
    lg = P.get('legs', 1.0)
    def S(x, y, z): return V(x * s, y * s, z * s)
    ankle, knee, hip = 0.08 * lg, 0.47 * lg, 0.86 * lg; up = hip - 0.86       # torso rides on the legs
    J = dict(s=s, hip=hip * s)
    sh = {k: S(sx * 0.19 * w, 0, 1.39 + up) for k, sx in (('r', -1), ('l', 1))}
    el = {k: S(*v) + V(0, 0, up * s) for k, v in (('r', (-0.27 * w - 0.02 * fat, -0.04, 1.14)), ('l', (0.27 * w + 0.02 * fat, 0.03, 1.13)))}
    wr = {k: S(*v) + V(0, 0, up * s) for k, v in (('r', (-0.31 * w - 0.03 * fat, -0.2, 0.98)), ('l', (0.30 * w + 0.03 * fat, -0.06, 0.92)))}
    for k, d in P.get('arms', {}).items():
        if 'el' in d: el[k] = S(*d['el'])
        if 'wr' in d: wr[k] = S(*d['wr'])
    J.update(sh=sh, el=el, wr=wr)
    hz = (1.5 + up + 0.1 * hm) * s; hr = 0.1 * hm * s; J.update(hz=hz, hr=hr, head=V(0, 0, hz))

    # skin: head, neck, hands, and whatever the clothes leave bare
    sk = Clay('skin')
    sk.limb(S(0, 0.005, 1.36 + up), V(0, -0.006 * s, hz - hr * 0.55), 0.05 * s * mu ** 0.5, 0.042 * s)
    sk.ell((0, 0.006 * s, hz + 0.004 * s), (0.093 * hm * s, 0.1 * hm * s, 0.1 * hm * s))           # cranium
    sk.ell((0, -0.03 * hm * s, hz - 0.052 * hm * s), (0.072 * hm * s, 0.068 * hm * s, 0.055 * hm * s))  # jaw
    sk.ball((0, -0.074 * hm * s, hz - 0.082 * hm * s), 0.026 * hm * s)                               # chin
    for sx in (-1, 1):
        sk.ball((sx * 0.05 * hm * s, -0.064 * hm * s, hz - 0.018 * hm * s), 0.03 * hm * s)          # cheeks
        sk.ell((sx * 0.094 * hm * s, 0.006 * s, hz - 0.004 * s), (0.012 * hm * s, 0.022 * hm * s, 0.03 * hm * s))  # ears
    sk.ell((0, -0.098 * hm * s, hz - 0.012 * hm * s), (0.012 * hm * s, 0.016 * hm * s, 0.022 * hm * s), d=(0, -0.4, 1))   # nose
    sk.ell((0, -0.078 * hm * s, hz + 0.03 * hm * s), (0.068 * hm * s, 0.026 * hm * s, 0.018 * hm * s))  # brow
    for k in ('r', 'l'): hand(sk, el[k], wr[k], s * P.get('hands', 1.0), k, P.get('grip', {}).get(k, 'fist'))
    bare = P.get('bare', ())
    for k in ('r', 'l'):
        if 'forearms' in bare: sk.limb(el[k], wr[k], 0.04 * s * mu, 0.028 * s, bulge=lambda t: 0.008 * s * mu * math.sin(min(1, t * 2.2) * math.pi))
        if 'arms' in bare:
            sk.limb(sh[k], el[k], 0.05 * s * mu, 0.04 * s, bulge=lambda t: 0.01 * s * mu * math.sin(t * math.pi))
    for sx in (-1, 1):
        x = sx * (0.1 + 0.03 * fat) * s
        if 'shins' in bare: sk.limb(V(x, 0, knee * s), V(x * 1.15, 0.005 * s, ankle * s), 0.048 * s, 0.032 * s, bulge=lambda t: 0.012 * s * math.sin(min(1, t * 1.8) * math.pi))
        if 'feet' in bare: foot(sk, V(x * 1.15, 0, 0), s)
    sk.done()
    face(J, P)

    # torso (the shirt or the skin)
    tr = Clay(P.get('shirt', 'cloth2') if 'chest' not in bare else 'skin')
    z0 = up
    tr.ell(S(0, 0.005, 0.92 + z0), (0.13 * w * s + 0.04 * fat * s, 0.09 * s + 0.03 * fat * s, 0.085 * s))          # pelvis
    tr.ell(S(0, 0, 1.04 + z0), (0.118 * w * s + 0.05 * fat * s, 0.082 * s + 0.05 * fat * s, 0.1 * s))           # waist
    tr.ell(S(0, 0.005, 1.21 + z0), (0.15 * w * s + 0.03 * fat * s, 0.098 * s + 0.02 * fat * s, 0.13 * s))       # ribcage
    tr.ell(S(0, -0.03 - 0.01 * fat, 1.26 + z0), (0.13 * w * s * mu ** 0.5, 0.05 * s * mu ** 0.5, 0.075 * s))                  # chest
    for sx in (-1, 1):
        tr.ball(S(sx * 0.17 * w, 0, 1.365 + z0), 0.056 * s * mu)                                             # deltoid
        tr.ell(S(sx * 0.09 * w, 0.045, 1.2 + z0), (0.055 * s, 0.035 * s, 0.11 * s))                          # back
    tr.ell(S(0, 0.025, 1.375 + z0), (0.11 * w * s, 0.055 * s, 0.04 * s))                                        # traps
    if fat: tr.ell(S(0, -0.07 * fat, 1.03 + z0), (0.17 * s * fat, 0.16 * s * fat, 0.18 * s * (0.7 + 0.3 * fat)))  # belly
    sleeve = P.get('sleeves', 'long')
    for k in ('r', 'l'):
        if 'arms' not in bare and sleeve != 'none':
            tr.limb(sh[k], el[k], 0.052 * s * mu, 0.043 * s, bulge=lambda t: 0.011 * s * mu * math.sin(t * math.pi) + (0.01 * s if sleeve == 'puff' else 0))
            if sleeve == 'long' and 'forearms' not in bare:
                tr.limb(el[k], wr[k] + (el[k] - wr[k]).normalized() * 0.03 * s, 0.045 * s, 0.036 * s,
                        bulge=lambda t: 0.006 * s * math.sin(t * 9))                                         # sleeve folds
        if sleeve == 'none' and 'arms' not in bare:
            pass
    tr.done()

    # legs: trousers and boots
    pt = Clay(P.get('pants', 'cloth')); bag = P.get('baggy', 0.0)
    pt.ell(S(0, 0.01, 0.9 + z0 - 0.02), (0.135 * w * s + 0.04 * fat * s, 0.095 * s + 0.03 * fat * s, 0.075 * s))
    cut = P.get('trouser_end', 0.3)
    if P.get('boots'): cut = min(1.0, max(0.0, (knee - P['boots'][1] + 0.04) / (knee - ankle)))   # tucked into the boots
    for sx in (-1, 1):
        x = sx * (0.1 + 0.03 * fat) * s; hj = V(sx * (0.09 + 0.02 * fat) * s, 0, hip * s); kn = V(x, -0.012 * s, knee * s)
        an = V(x * 1.15, 0.005 * s, ankle * s)
        pt.limb(hj, kn, (0.078 + bag * 0.5 + 0.02 * fat) * s, (0.05 + bag) * s,
                bulge=lambda t: (0.008 * math.sin(t * math.pi) + bag * 0.4 * math.sin(t * 14)) * s)
        if 'shins' not in bare:
            end = kn.lerp(an, cut)
            pt.limb(kn, end, (0.05 + bag) * s, (0.044 + bag * 1.2) * s, bulge=lambda t: bag * 0.5 * s * math.sin(t * 12))
            if bag and cut < 1: pt.limb(end, end + V(0, 0, -0.015 * s), (0.044 + bag * 1.3) * s, (0.04 + bag) * s)  # rolled cuff
    pt.done()
    boots = P.get('boots')
    if boots:
        bt = Clay(boots[0]); top = boots[1]
        for sx in (-1, 1):
            x = sx * (0.1 + 0.03 * fat) * s * 1.15
            bt.limb(V(x, 0.004 * s, ankle * s * 0.6), V(x, -0.004 * s, top * s), 0.045 * s, 0.05 * s,
                    bulge=lambda t: 0.009 * s * math.sin(t * math.pi))
            if len(boots) > 2: bt.limb(V(x, 0, top * s), V(x, -0.01 * s, (top + 0.06) * s), 0.075 * s, 0.085 * s)   # cuff
            foot(bt, V(x, 0, 0), s * 1.08)
        bt.done()
    J.update(knee=knee * s, ankle=ankle * s, up=up, w=w, fat=fat)
    return J

def hand(c, el, wr, s, side, grip):
    d = (wr - el).normalized(); sx = -1 if side == 'r' else 1
    out = d.cross(V(0, 0, 1)); out = out.normalized() if out.length > 1e-3 else V(1, 0, 0)
    palm = wr + d * 0.04 * s
    c.limb(wr - d * 0.01 * s, palm, 0.024 * s, 0.028 * s)
    c.ell(palm, (0.032 * s, 0.032 * s, 0.03 * s))
    if grip == 'fist':
        for i in range(4):
            off = (i - 1.5) * 0.017 * s; base = palm + d * 0.03 * s + V(0, off * 0.3, 0) + out * off * 0.2
            c.path([base, base + d * 0.022 * s - V(0, 0.012 * s, 0), base + d * 0.01 * s - V(0, 0.026 * s, 0.012 * s)],
                   [0.011 * s, 0.01 * s, 0.009 * s])
    else:   # open
        for i in range(4):
            off = (i - 1.5) * 0.018 * s; base = palm + d * 0.03 * s + out * off
            c.path([base, base + d * 0.03 * s, base + d * 0.055 * s - V(0, 0, 0.01 * s)], [0.01 * s, 0.009 * s, 0.008 * s])
    t0 = palm - d * 0.008 * s - V(0, 0.022 * s, 0) - out * sx * 0.012 * s
    c.path([t0, t0 + d * 0.025 * s - V(0, 0.02 * s, 0), t0 + d * 0.045 * s - V(0, 0.028 * s, 0)], [0.012 * s, 0.01 * s, 0.009 * s])

def foot(c, at, s):
    c.ell(at + V(0, 0.02 * s, 0.04 * s), (0.045 * s, 0.05 * s, 0.04 * s))                 # heel
    c.limb(at + V(0, 0.0, 0.045 * s), at + V(0, -0.12 * s, 0.03 * s), 0.044 * s, 0.036 * s)   # instep to toe
    c.ell(at + V(0, -0.13 * s, 0.028 * s), (0.04 * s, 0.035 * s, 0.026 * s))

def face(J, P):
    """Eyes and brows: dark, set into the face."""
    hz, hr, s = J['hz'], J['hr'], J['s']; hm = hr / (0.1 * s)
    ey = Clay('dark', res=RES * 0.5)
    big = P.get('eyes', 1.0)
    for sx in (-1, 1):
        if P.get('patch') and sx == -1:
            ey.ell((sx * 0.036 * hm * s, -0.09 * hm * s, hz + 0.006 * hm * s), (0.028 * hm * s, 0.012 * hm * s, 0.025 * hm * s))
            continue
        ey.ell((sx * 0.036 * hm * s, -0.091 * hm * s, hz + 0.004 * hm * s), (0.015 * big * hm * s, 0.007 * hm * s, 0.02 * big * hm * s))
        ey.ell((sx * 0.04 * hm * s, -0.093 * hm * s, hz + 0.034 * hm * s), (0.022 * hm * s, 0.006 * hm * s, 0.0055 * hm * s), d=(sx * 0.25, 0, 1) if False else None)
    ey.done(2)
    if P.get('patch'):
        st = Clay('dark', res=RES * 0.5)
        st.path([V(-0.06 * hm * s, -0.07 * hm * s, hz + 0.05 * hm * s), V(0, -0.02, hz + 0.075 * hm * s), V(0.095 * hm * s, 0.02 * s, hz + 0.05 * hm * s)],
                [0.005 * s] * 3)
        st.done(2)

# ---- dressing --------------------------------------------------------------------------------------------------
def hair_spiky(J, n=11, length=0.07, role='dark'):
    hz, hr = J['hz'], J['hr']; c = Clay(role)
    c.ell((0, 0.012 * hr * 10, hz + 0.02 * hr * 10), (hr * 0.98, hr * 1.04, hr * 0.92))
    for i in range(n):
        a = -1.9 + 3.8 * i / (n - 1); base = V(math.sin(a) * hr * 0.8, math.cos(a) * hr * 0.6 + hr * 0.2, hz + hr * 0.55)
        tip = base + V(math.sin(a) * length * 0.8, math.cos(a) * length * 0.7 + 0.02, length * 0.5 - abs(a) * 0.01)
        c.limb(base, tip, hr * 0.28, hr * 0.03)
    for i in range(5):   # a fringe over the brow
        x = (i - 2) * hr * 0.28; base = V(x, -hr * 0.6, hz + hr * 0.7)
        c.limb(base, base + V(x * 0.25, -hr * 0.32, -hr * 0.45), hr * 0.2, hr * 0.03)
    return c.done()

def bandana(J, role='cloth'):
    hz, hr = J['hz'], J['hr']; c = Clay(role)
    c.ell((0, 0.006, hz + hr * 0.3), (hr * 1.02, hr * 1.07, hr * 0.82))
    k = V(0, hr * 1.02, hz + hr * 0.15); c.ball(k, hr * 0.17)
    for side in (-1, 1):
        c.path([k, k + V(side * hr * 0.25, hr * 0.3, -hr * 0.45), k + V(side * hr * 0.38, hr * 0.55, -hr * 1.05)], [hr * 0.12, hr * 0.1, hr * 0.06])
    c.done(8)
    # a few strands escaping in front
    f = Clay('dark')
    for i in range(4):
        x = (i - 1.5) * hr * 0.3; b = V(x, -hr * 0.82, hz + hr * 0.45)
        f.limb(b, b + V(x * 0.4, -hr * 0.2, -hr * 0.38), hr * 0.16, hr * 0.03)
    f.done()

def tricorn(J, role='dark', scale=1.0, tilt=0.0):
    hz, hr = J['hz'], J['hr']; R = hr * 2.1 * scale
    prof = [(0.0, hr * 0.95), (hr * 0.6, hr * 0.9), (hr * 0.92, hr * 0.6), (hr * 1.0, hr * 0.15), (R * 0.75, hr * 0.02), (R, 0.0)]
    def up(a, r, z):           # the brim turned up between three points: one front, two back
        t = max(0.0, (r - hr * 1.0) / (R - hr * 1.0)); corner = max(0.0, math.cos(3 * a)) ** 4
        return (t * (R - hr) * (0.3 * corner - 0.38 * (1 - corner)), t ** 1.2 * hr * (1.6 - 0.9 * corner))
    ob = revolve(role, prof, c=(0, 0.004, hz + hr * 0.55), deform=lambda a, r, z: tuple(u + v for u, v in zip(up(a, r, z), (0, -tilt * r * math.cos(a)))),
                 thick=0.008 * J['s'], subd=2)
    return ob

def goggles(J):
    hz, hr, s = J['hz'], J['hr'], J['s']
    c = Clay('dark'); zz = hz + hr * 0.62
    for i in range(24):
        a = math.tau * i / 24; c.ball((math.sin(a) * hr * 1.0, -math.cos(a) * hr * 1.05, zz + 0.012 * math.cos(a) * s), hr * 0.11)
    c.done(4)
    for sx in (-1, 1):
        revolve('metal', [(0, hr * 0.06), (hr * 0.2, hr * 0.06), (hr * 0.27, hr * 0.03), (hr * 0.28, -hr * 0.05), (hr * 0.22, -hr * 0.06)],
                c=(sx * hr * 0.33, -hr * 0.92, zz + hr * 0.08), axis=(0, -1, 0.4), seg=24)

def scarf(J, role='cloth2', tails=True):
    s, hz, hr = J['s'], J['hz'], J['hr']; c = Clay(role); z = hz - hr * 1.25
    for i in range(20):
        a = math.tau * i / 20; c.ball((math.sin(a) * 0.065 * s, -math.cos(a) * 0.06 * s + 0.005 * s, z - 0.01 * s * math.cos(a)), 0.025 * s)
    if tails:
        k = V(0.03 * s, -0.07 * s, z - 0.02 * s)
        c.path([k, k + V(0.03 * s, -0.04 * s, -0.08 * s), k + V(0.05 * s, -0.03 * s, -0.2 * s)], [0.025 * s, 0.022 * s, 0.015 * s])
    c.done(6)

def sash(J, role='cloth2', knot_side=1):
    s = J['s']; fat = J['fat']; z = J['hip'] + 0.06 * s; c = Clay(role)
    for i in range(72):
        a = math.tau * i / 72; c.ball((math.sin(a) * (0.135 + 0.05 * fat) * J['w'] * s, -math.cos(a) * (0.098 + 0.06 * fat) * s, z + 0.006 * s * math.sin(3 * a)), 0.026 * s)
    k = V(knot_side * 0.12 * s, -0.055 * s, z); c.ball(k, 0.03 * s)
    c.path([k, k + V(knot_side * 0.03 * s, -0.02 * s, -0.12 * s), k + V(knot_side * 0.05 * s, -0.01 * s, -0.26 * s)], [0.026 * s, 0.022 * s, 0.014 * s])
    c.path([k, k + V(knot_side * 0.05 * s, 0.0, -0.1 * s), k + V(knot_side * 0.08 * s, 0.02 * s, -0.2 * s)], [0.022 * s, 0.018 * s, 0.012 * s])
    c.done(6)

def belt(J, role='dark'):
    s = J['s']; fat = J['fat']; z = J['hip'] + 0.04 * s; c = Clay(role)
    for i in range(80):
        a = math.tau * i / 80; c.ball((math.sin(a) * (0.138 + 0.05 * fat) * J['w'] * s, -math.cos(a) * (0.1 + 0.07 * fat) * s, z), 0.016 * s)
    c.done(2)
    revolve('metal', [(0, 0.006 * s), (0.03 * s, 0.006 * s), (0.034 * s, 0), (0.03 * s, -0.006 * s)], c=(0, -(0.1 + 0.075 * fat) * s - 0.01 * s, z), axis=(0, -1, 0), seg=4, subd=1)

def coat(J, length, role='cloth', open_top=0.32, open_bot=0.62, flare=1.0, fold_n=7, fold_amp=0.06, collar=True, tails=False):
    """A coat from the shoulders to `length` (m above ground), open at the front, folds deepening to the hem."""
    s, w, fat, up = J['s'], J['w'], J['fat'], J['up']; Z = lambda z: (z + up) * s
    rows = [(Z(1.43), 0.12 * w * s, 0.075 * s, 0.01 * s), (Z(1.39), 0.205 * w * s, 0.112 * s, 0.006 * s), (Z(1.3), 0.19 * w * s + 0.02 * fat * s, 0.125 * s + 0.02 * fat * s),
            (Z(1.18), 0.172 * w * s + 0.04 * fat * s, 0.12 * s + 0.07 * fat * s), (Z(1.05), 0.158 * w * s + 0.07 * fat * s, 0.115 * s + 0.11 * fat * s, -0.02 * fat * s),
            (Z(0.95), 0.165 * w * s + 0.07 * fat * s, 0.12 * s + 0.09 * fat * s)]
    hem = length * s; z = rows[-1][0]; k = 0
    while z > hem + 0.01:
        z = max(hem, z - 0.1 * s); t = 1 - (z - hem) / max(0.01, rows[5][0] - hem); k += 1
        rows.append((z, (0.18 + 0.12 * (1 - t) * flare) * w * s + 0.06 * fat * s, (0.135 + 0.09 * (1 - t) * flare) * s + 0.07 * fat * s))
    nr = len(rows)
    def folds(a, t): return fold_amp * max(0.0, (t * nr - 5) / max(1, nr - 5)) * (math.sin(fold_n * a + 0.6) * 0.7 + math.sin(2.3 * fold_n * a) * 0.3)
    ob = drape(role, rows, cols=56, open_at=lambda t: open_top + (open_bot - open_top) * t, folds=folds, thick=0.013 * s,
               ragged=0.025 * s if tails else 0.0)
    if collar:   # lapels folded back over the chest, and a stand-up collar
        for sx in (-1, 1):
            o = open_top; bm = bmesh.new(); pts = []
            for j, (z, rx, ry) in enumerate(((Z(1.42), 0.09 * w * s, 0.09 * s), (Z(1.33), 0.15 * w * s + 0.02 * fat * s, 0.125 * s + 0.03 * fat * s),
                                             (Z(1.2), 0.15 * w * s + 0.04 * fat * s, 0.13 * s + 0.08 * fat * s), (Z(1.1), 0.14 * w * s + 0.06 * fat * s, 0.125 * s + 0.12 * fat * s))):
                a0 = o; wdt = (0.38, 0.5, 0.42, 0.15)[j]
                row = [bm.verts.new((sx * math.sin(a0 + k * wdt / 3) * (rx + 0.012 * s), -math.cos(a0 + k * wdt / 3) * (ry + 0.014 * s) - 0.004 * s * k, z)) for k in range(4)]
                pts.append(row)
            for r0, r1 in zip(pts, pts[1:]):
                for k in range(3): bm.faces.new((r0[k], r0[k + 1], r1[k + 1], r1[k]))
            mesh_from(bm, role, thick=0.008 * s, subd=2)
        revolve(role, [(0.075 * s, 0.07 * s), (0.08 * s, 0.03 * s), (0.085 * s, 0.0)], c=(0, 0.01 * s, Z(1.43)),
                deform=lambda a, r, z: (0.0, -0.06 * s * max(0.0, math.cos(a)) ** 2 if z > 0.02 * s else 0.0), thick=0.008 * s)
    return ob

def coat_sleeves(J, role='cloth', cuff=True, size=1.0):
    s = J['s']; c = Clay(role)
    for k in ('r', 'l'):
        sh, el, wr = J['sh'][k], J['el'][k], J['wr'][k]
        c.limb(sh, el, 0.064 * s * size, 0.054 * s * size, bulge=lambda t: 0.006 * s * math.sin(t * 7))
        e2 = wr + (el - wr).normalized() * 0.05 * s
        c.limb(el, e2, 0.054 * s * size, 0.052 * s * size, bulge=lambda t: 0.007 * s * math.sin(t * 8 + 1))
        if cuff: c.limb(e2, e2 + (wr - el).normalized() * 0.025 * s, 0.07 * s * size, 0.072 * s * size)
    c.done(5)

def vest(J, role='cloth'):
    s, w, up = J['s'], J['w'], J['up']; Z = lambda z: (z + up) * s
    rows = [(Z(1.42), 0.13 * w * s, 0.08 * s, 0.01 * s), (Z(1.385), 0.2 * w * s, 0.108 * s), (Z(1.3), 0.178 * w * s, 0.118 * s),
            (Z(1.2), 0.168 * w * s, 0.116 * s), (Z(1.1), 0.152 * w * s, 0.104 * s), (Z(1.0), 0.155 * w * s, 0.104 * s)]
    drape(role, rows, cols=44, open_at=lambda t: 0.55 + 0.25 * t, folds=lambda a, t: 0.025 * t * math.sin(5 * a), thick=0.01 * s)
    # armholes read through the gap between vest and sleeves; the shoulder seam
    c = Clay(role)
    for sx in (-1, 1): c.limb(V(sx * 0.08 * s, -0.04 * s, Z(1.415)), V(sx * 0.18 * w * s, 0.0, Z(1.39)), 0.022 * s, 0.026 * s)
    c.done(4)

# ---- weapons ---------------------------------------------------------------------------------------------------
def cutlass(J, k='r', length=0.72, d=(-0.25, -0.5, 0.83), role='metal'):
    s = J['s']; d = Vector(d).normalized(); g = J['wr'][k] + (J['wr'][k] - J['el'][k]).normalized() * 0.045 * s
    side = d.cross(V(-math.sin(0.44), -math.cos(0.44), 0)).normalized()      # broad face to the camera
    if side.dot(V(0, -1, 0)) < 0: side = -side
    pts, wid = [], []
    for i in range(13):
        t = i / 12; pts.append(g + d * (0.09 * s + length * s * t) + side * (0.06 * s * math.sin(t * math.pi * 0.9) - 0.04 * s * t * t))
        wid.append(0.032 * s * (1 + 0.4 * t) * (1 - t ** 6) + 0.002 * s)
    blade(role, pts, wid, side, thick=0.0035 * s)
    c = Clay('metal', res=RES * 0.7)                                                     # a cupped basket guard
    for i in range(9):
        a = -1.3 + 2.6 * i / 8; p = g + d * 0.07 * s + side * math.sin(a) * 0.05 * s + d.cross(side) * math.cos(a) * 0.035 * s
        c.ball(p, 0.012 * s)
    c.path([g + d * 0.075 * s + side * 0.05 * s, g + side * 0.075 * s, g - d * 0.075 * s + side * 0.03 * s], [0.013 * s, 0.011 * s, 0.01 * s])
    c.done(3)
    gr = Clay('dark', res=RES * 0.7); gr.limb(g - d * 0.08 * s, g + d * 0.06 * s, 0.014 * s, 0.013 * s, bulge=lambda t: 0.002 * s * math.sin(t * 20)); gr.ball(g - d * 0.085 * s, 0.017 * s); gr.done(2)

def buckler(J, kind='wood', R=0.21):
    s = J['s']; k = 'l'; el, wr = J['el'][k], J['wr'][k]; d = (wr - el).normalized()
    c = el.lerp(wr, 0.55) + V(0.05 * s, -0.06 * s, 0); n = V(0.35, -0.94, 0.05).normalized(); r = R * s
    if kind == 'wood':
        revolve('wood', [(0, 0.035 * s), (r * 0.25, 0.034 * s), (r * 0.7, 0.024 * s), (r * 0.98, 0.006 * s), (r, -0.004 * s), (r * 0.9, -0.008 * s)],
                c=c, axis=n, deform=lambda a, rr, z: (0, 0.0015 * s * math.sin(a * 23) if rr > r * 0.3 else 0))
        revolve('metal', [(r * 0.95, 0.01 * s), (r * 1.03, 0.004 * s), (r * 1.03, -0.006 * s), (r * 0.95, -0.006 * s)], c=c, axis=n, seg=64)
        revolve('metal', [(0, 0.075 * s), (r * 0.12, 0.068 * s), (r * 0.24, 0.045 * s), (r * 0.3, 0.032 * s)], c=c, axis=n)
    if kind == 'lid':
        revolve('metal', [(0, 0.03 * s), (r * 0.5, 0.025 * s), (r * 0.92, 0.008 * s), (r, -0.002 * s), (r * 1.04, -0.004 * s)], c=c, axis=n,
                deform=lambda a, rr, z: (0, 0.004 * s * math.sin(a * 2 + 0.5) * (rr / r)))                         # a dent
        h = Clay('metal', res=RES * 0.6); q = c + n * 0.035 * s; t = n.cross(V(0, 0, 1)).normalized()
        h.path([q - t * 0.03 * s, q - t * 0.025 * s + n * 0.025 * s, q + t * 0.025 * s + n * 0.025 * s, q + t * 0.03 * s], [0.008 * s] * 4); h.done(2)
    if kind == 'wheel':
        revolve('wood', [(r * 0.88, 0.012 * s), (r * 1.0, 0.016 * s), (r * 1.08, 0.006 * s), (r * 1.06, -0.012 * s), (r * 0.9, -0.012 * s)], c=c, axis=n, seg=64)
        revolve('metal', [(0, 0.05 * s), (r * 0.16, 0.044 * s), (r * 0.26, 0.016 * s), (r * 0.26, -0.01 * s)], c=c, axis=n)
        sp = Clay('wood', res=RES * 0.7); t = n.cross(V(0, 0, 1)).normalized(); u = n.cross(t)
        for i in range(8):
            a = math.tau * i / 8; dirv = t * math.cos(a) + u * math.sin(a)
            sp.limb(c + dirv * r * 0.2, c + dirv * r * 1.42, 0.011 * s, 0.009 * s, bulge=lambda tt: 0.005 * s * max(0, math.sin((tt - 0.72) / 0.28 * math.pi)) if tt > 0.72 else 0)
            sp.ball(c + dirv * r * 1.45, 0.016 * s)
        sp.done(3)

def hook_hand(J, k='l'):
    s = J['s']; el, wr = J['el'][k], J['wr'][k]; d = (wr - el).normalized()
    revolve('wood', [(0, 0.0), (0.04 * s, 0.0), (0.05 * s, -0.03 * s), (0.046 * s, -0.07 * s), (0.03 * s, -0.08 * s), (0, -0.08 * s)], c=wr + d * 0.06 * s, axis=-d)
    side = d.cross(V(0, 0, 1)).normalized(); b = wr + d * 0.07 * s; c = Clay('metal', res=RES * 0.6)
    pts = [b, b + d * 0.06 * s]
    for i in range(1, 8):
        a = math.pi * 1.15 * i / 7; pts.append(b + d * 0.06 * s + d * math.sin(a) * 0.06 * s + side * (1 - math.cos(a)) * 0.06 * s * (1 if k == 'l' else -1))
    c.path(pts, [0.012 * s - 0.0013 * s * i for i in range(len(pts))], step=0.25); c.done(3)

def bill(J, k='r', L=2.5, flames=0):
    """A boarding bill: a long haft, a cleaver head with a back hook and a spike."""
    s = J['s']; g = J['wr'][k] + (J['wr'][k] - J['el'][k]).normalized() * 0.04 * s
    foot = V(g.x - 0.12 * s, g.y - 0.1 * s, 0.02); d = (g - foot).normalized(); a, b = foot, foot + d * L
    h = Clay('wood', res=RES * 0.8); h.limb(a, b, 0.017 * s, 0.015 * s, bulge=lambda t: 0.002 * s * math.sin(t * 31)); h.ball(a, 0.022 * s); h.done(2)
    side = d.cross(V(-math.sin(0.44), -math.cos(0.44), 0)).normalized(); side = side if side.x < 0 else -side; top = b - d * 0.05 * s
    pts = [top - d * 0.42 * s + side * 0.0, top - d * 0.38 * s + side * 0.12 * s, top - d * 0.2 * s + side * 0.17 * s, top - d * 0.02 * s + side * 0.15 * s, top + d * 0.08 * s + side * 0.05 * s]
    n = 9; pts = [top - d * (0.44 - 0.47 * i / (n - 1)) * s + side * 0.01 * s for i in range(n)]   # a cleaver, its edge bellied
    blade('metal', pts, [s * (0.05 + 0.11 * math.sin(math.pi * (0.15 + 0.8 * i / (n - 1))) ** 0.7) for i in range(n)], side, thick=0.007 * s, subd=2)
    blade('metal', [top, top + d * 0.12 * s, top + d * 0.24 * s], [0.02 * s, 0.014 * s, 0.002 * s], V(1, 0, 0), thick=0.008 * s)
    c = Clay('metal', res=RES * 0.6); q = top - d * 0.22 * s
    c.path([q, q - side * 0.07 * s + d * 0.02 * s, q - side * 0.11 * s - d * 0.03 * s, q - side * 0.1 * s - d * 0.08 * s], [0.014 * s, 0.011 * s, 0.007 * s, 0.003 * s]); c.done(3)
    if flames: flame(top - d * 0.15 * s + side * 0.1 * s, s * flames)

def flame(at, s, n=7):
    c = Clay('glow', res=RES * 0.8)
    for i in range(n):
        a = math.tau * i / n; base = at + V(math.sin(a) * 0.05 * s, math.cos(a) * 0.05 * s, 0)
        tip = base + V(math.sin(a * 2.1) * 0.06 * s, math.cos(a * 1.7) * 0.05 * s, (0.18 + 0.1 * (i % 3)) * s)
        c.path([base, base.lerp(tip, 0.5) + V(0.02 * s * math.sin(i * 1.3), 0, 0), tip], [0.035 * s, 0.022 * s, 0.003 * s])
    c.done(4)

def beard(J, size=1.0, fuses=0, braids=0):
    s, hz, hr = J['s'], J['hz'], J['hr']; c = Clay('dark'); top = V(0, -hr * 0.55, hz - hr * 0.35)
    for sx in (-1, 1): c.limb(V(sx * hr * 0.88, -hr * 0.2, hz - hr * 0.05), V(sx * hr * 0.55, -hr * 0.75, hz - hr * 0.6), hr * 0.16, hr * 0.22)
    c.ell(top + V(0, -hr * 0.16, -hr * 0.35), (hr * 0.8, hr * 0.45, hr * 0.62 * size))
    for i in range(7):
        x = (i - 3) * hr * 0.18; b = top + V(x, -hr * 0.2, -hr * 0.4)
        tip = b + V(x * 0.3, -hr * 0.25 * size, -hr * (0.9 + 0.35 * (i % 2)) * size)
        c.path([b, b.lerp(tip, 0.5) + V(0, -hr * 0.1, 0), tip], [hr * 0.3, hr * 0.24, hr * 0.06])
    for i in range(braids):
        x = (i - (braids - 1) / 2) * hr * 0.35; b = top + V(x, -hr * 0.3, -hr * 1.0 * size)
        c.path([b + V(0, 0, -hr * 0.12 * j) for j in range(6)], [hr * (0.1 - 0.008 * j) for j in range(6)], step=0.5)
    m = top + V(0, -hr * 0.45, hr * 0.12)                                              # moustache
    for sx in (-1, 1): c.path([m, m + V(sx * hr * 0.35, hr * 0.02, -hr * 0.05), m + V(sx * hr * 0.6, hr * 0.1, -hr * 0.22)], [hr * 0.1, hr * 0.08, hr * 0.03])
    c.done(6)
    for i in range(fuses):
        x = (1 if i % 2 else -1) * hr * (0.55 + 0.1 * (i // 2)); b = top + V(x, -hr * 0.25, -hr * (0.35 + 0.3 * (i // 2)) * size)
        f = Clay('dark', res=RES * 0.5); f.path([b, b + V(x * 0.4, -hr * 0.05, hr * 0.05), b + V(x * 0.8, -hr * 0.05, hr * 0.15)], [0.004 * s] * 3); f.done(1)
        g = Clay('glow', res=RES * 0.5); tip = b + V(x * 0.8, -hr * 0.05, hr * 0.15)
        g.path([tip, tip + V(0, -0.01 * s, 0.03 * s), tip + V(0.005 * s, -0.012 * s, 0.06 * s)], [0.012 * s, 0.008 * s, 0.001 * s]); g.done(1)

def plume(at, s, n=5, burn=True):
    c = Clay('glow' if burn else 'cloth2', res=RES * 0.8)
    for i in range(n):
        a = (i / max(1, n - 1) - 0.5) * 1.1; base = at + V(math.sin(a) * 0.02 * s, 0.01 * s, 0)
        tip = base + V(math.sin(a) * 0.12 * s, 0.05 * s + 0.03 * s * math.cos(i), (0.2 + 0.06 * (i % 2)) * s)
        c.path([base, base.lerp(tip, 0.5) + V(0.025 * s * math.sin(i * 2.1), 0, 0), tip], [0.03 * s, 0.022 * s, 0.002 * s])
    c.done(4)

def keg(J):
    s = J['s']; c = V(0, 0.2 * s + 0.08 * J['fat'] * s, J['hip'] + 0.3 * s); r = 0.17 * s; hh = 0.24 * s
    ob = revolve('wood', [(0, hh), (r * 0.82, hh), (r * 0.86, hh * 0.92), (r, 0), (r * 0.86, -hh * 0.92), (r * 0.82, -hh), (0, -hh)], c=c,
                 deform=lambda a, rr, z: (0.002 * s * math.sin(a * 24), 0))
    for zz in (-0.7, -0.4, 0.4, 0.7):
        rr = r * (1 - 0.14 * zz * zz) + 0.004 * s
        revolve('dark', [(rr - 0.004 * s, zz * hh + 0.012 * s), (rr, zz * hh + 0.01 * s), (rr, zz * hh - 0.01 * s), (rr - 0.004 * s, zz * hh - 0.012 * s)], c=c, seg=48, subd=1)
    st = Clay('dark');
    for sx in (-1, 1): st.path([J['sh']['r' if sx < 0 else 'l'] + V(0, 0.02 * s, 0.01 * s), c + V(sx * r * 0.7, -r * 0.6, hh * 0.6), c + V(sx * r * 0.9, -r * 0.5, -hh * 0.5)], [0.016 * s] * 3)
    st.done(3)
    f = Clay('dark', res=RES * 0.5); t = c + V(0.04 * s, 0, hh); f.path([t, t + V(0.03 * s, 0, 0.06 * s), t + V(0.07 * s, -0.02 * s, 0.1 * s)], [0.005 * s] * 3); f.done(1)
    flame(t + V(0.07 * s, -0.02 * s, 0.1 * s), s * 0.25, n=4)

def bicorne(J, role='dark', burn=True):
    hz, hr, s = J['hz'], J['hr'], J['s']; bm = bmesh.new(); grid = []
    for j in range(7):
        v = j / 6; line = []
        for i in range(21):
            u = (i / 20) * 2 - 1; x = u * hr * 2.0; zt = hr * (1.5 - 1.1 * u * u)                     # the crescent
            z = (zt * v); yy = (0.012 * s) * math.sin(v * math.pi) + 0.004 * s * math.sin(u * 9)
            line.append(bm.verts.new((x, yy, hz + hr * 0.55 + z)))
        grid.append(line)
    for j in range(6):
        for i in range(20): bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    ob = mesh_from(bm, role, thick=0.05 * s, subd=2)
    cap = Clay(role); cap.ell((0, 0.004, hz + hr * 0.62), (hr * 0.95, hr * 0.95, hr * 0.6)); cap.done(4)
    if burn: plume(V(0, 0.0, hz + hr * 1.9), s, n=7)

# ---- the cast ------------------------------------------------------------------------------------------------------
def player_A():
    J = figure(dict(h=1.62, head=1.22, w=0.92, muscle=0.95, sleeves='puff', bare=('forearms', 'shins', 'feet'), baggy=0.012, trouser_end=0.55,
                    shirt='cloth2', pants='cloth'))
    bandana(J, 'cloth'); vest(J, 'dark'); sash(J, 'cloth'); cutlass(J); buckler(J, 'wood')
    return J
def player_B():
    J = figure(dict(h=1.58, head=1.22, w=0.9, muscle=0.9, boots=('dark', 0.36), shirt='cloth2', pants='cloth2'))
    hair_spiky(J, n=9, length=0.05); tricorn(J, 'dark', scale=1.25, tilt=-0.12); coat(J, 0.12, 'cloth', open_top=0.35, open_bot=0.75, flare=1.25, fold_amp=0.09)
    coat_sleeves(J, 'cloth', size=1.25); belt(J); cutlass(J); buckler(J, 'lid', 0.2)
    return J
def player_C():
    J = figure(dict(h=1.65, head=1.18, w=0.95, sleeves='long', boots=('dark', 0.3, 'cuff'), shirt='cloth2', pants='cloth', baggy=0.008))
    hair_spiky(J); goggles(J); coat(J, 0.98, 'cloth', open_top=0.4, open_bot=0.7, flare=0.4, fold_amp=0.03, collar=True); coat_sleeves(J, 'cloth', size=1.05)
    scarf(J, 'cloth2'); belt(J); cutlass(J); buckler(J, 'wheel', 0.15)
    return J

def captain_A():
    J = figure(dict(h=2.4, head=1.0, w=1.35, fat=1.0, muscle=1.3, hands=1.3, boots=('dark', 0.42, 'cuff'), shirt='cloth2', pants='cloth2',
                    arms={'r': dict(el=(-0.42, 0.02, 1.12), wr=(-0.44, -0.12, 0.96)), 'l': dict(el=(0.4, -0.02, 1.12), wr=(0.36, -0.22, 1.02))}))
    beard(J, size=1.35, fuses=5); tricorn(J, 'dark', 1.15, -0.08); plume(V(0.05 * J['s'], 0.06 * J['s'], J['hz'] + J['hr'] * 1.5), J['s'], 5)
    coat(J, 0.22, 'cloth', open_top=0.42, open_bot=0.95, flare=1.0, fold_amp=0.07); coat_sleeves(J, 'cloth', size=1.35)
    sash(J, 'cloth', knot_side=1); hook_hand(J, 'l'); bill(J, 'r', 2.6, flames=0.6)
    return J
def captain_B():
    J = figure(dict(h=2.5, head=0.92, w=0.88, legs=1.12, muscle=0.85, boots=('dark', 0.5, 'cuff'), shirt='cloth2', pants='dark',
                    arms={'r': dict(el=(-0.27, -0.02, 1.2), wr=(-0.3, -0.18, 1.08)), 'l': dict(el=(0.26, 0.0, 1.16), wr=(0.22, -0.2, 1.1))}))
    beard(J, size=0.7, fuses=0, braids=2); bicorne(J, 'dark', burn=True)
    coat(J, 0.1, 'cloth', open_top=0.3, open_bot=0.8, flare=0.8, fold_amp=0.09, tails=True); coat_sleeves(J, 'cloth', size=1.05)
    belt(J); hook_hand(J, 'l'); bill(J, 'r', 3.0, flames=0.9)
    return J
def captain_C():
    J = figure(dict(h=2.0, head=1.0, w=1.6, fat=0.9, muscle=1.6, hands=1.4, legs=0.85, sleeves='none', bare=('arms', 'forearms'), boots=('dark', 0.36, 'cuff'),
                    shirt='cloth2', pants='cloth', baggy=0.02, trouser_end=1.0, patch=True,
                    arms={'r': dict(el=(-0.4, 0.0, 1.0), wr=(-0.45, -0.14, 0.86)), 'l': dict(el=(0.42, -0.02, 1.0), wr=(0.36, -0.24, 0.92))}))
    bandana(J, 'cloth'); beard(J, size=1.0, fuses=3); sash(J, 'dark', knot_side=-1); keg(J); hook_hand(J, 'l'); bill(J, 'r', 2.3, flames=0.4)
    return J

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

# ---- scene, camera, render -----------------------------------------------------------------------------------------
def clear():
    for ob in list(bpy.data.objects): bpy.data.objects.remove(ob)
    for me in list(bpy.data.meshes): bpy.data.meshes.remove(me)
    for mb in list(bpy.data.metaballs): bpy.data.metaballs.remove(mb)

def scene_setup():
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
    sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'OBJECT'; sh.show_object_outline = True
    sh.object_outline_color = (0.06, 0.06, 0.06); sh.show_cavity = True; sh.cavity_type = 'BOTH'
    sh.cavity_ridge_factor = 0.6; sh.cavity_valley_factor = 1.0; sh.show_specular_highlight = False
    sc.display.render_aa = '16'; sc.render.film_transparent = False
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.color = (0.30, 0.30, 0.31); sc.view_settings.view_transform = 'Standard'

def bbox(obs):
    pts = [ob.matrix_world @ Vector(c) for ob in obs for c in ob.bound_box]
    return Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])

def frame(obs, yaw=25):
    sc = bpy.context.scene; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam)
    sc.camera = cam; cam.data.type = 'ORTHO'
    lo, hi = bbox(obs); c = (lo + hi) / 2; a = math.radians(yaw)
    cam.location = c + Vector((-math.sin(a), -math.cos(a), 0.12)) * 40
    cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    m = cam.rotation_euler.to_matrix(); rx, uy = m.col[0], m.col[1]
    pts = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    px = [(p - c).dot(rx) for p in pts]; py = [(p - c).dot(uy) for p in pts]
    cam.location += rx * (max(px) + min(px)) / 2 + uy * (max(py) + min(py)) / 2
    cam.data.ortho_scale = max((max(px) - min(px)) * H / W, max(py) - min(py)) * 1.06 if H >= W else max(max(px) - min(px), (max(py) - min(py)) * W / H) * 1.06

def scale_figure(x):
    FORCE[0] = 'ghost'
    J = figure(dict(h=1.75, w=1.05, muscle=1.1, boots=('ghost', 0.3)))
    hair_spiky(J, n=7, length=0.03)
    FORCE[0] = None
    for ob in list(bpy.context.scene.collection.objects):
        if ob.get('fig') is None: ob['fig'] = 'scale'; ob.location.x += x

def render_dir(subject, i, label, fn, h):
    clear(); fn()
    for ob in bpy.context.scene.collection.objects: ob['fig'] = 'main'
    if subject != 'player':
        lo, hi = bbox(list(bpy.context.scene.collection.objects)); scale_figure(hi.x + 0.35)
    obs = list(bpy.context.scene.collection.objects); lo, hi = bbox(obs)
    r = max(hi.x - lo.x, hi.y - lo.y) * 0.6 + 0.25
    g = revolve('ground', [(0, 0), (r * 0.98, 0), (r, -0.01), (r, -0.04)], c=((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, 0), seg=64, subd=0)
    frame(obs)
    f = os.path.join(OUT, f'{subject}-{"ABC"[i]}.png'); bpy.context.scene.render.filepath = f
    bpy.ops.render.render(write_still=True)
    tris = sum(len(o.data.polygons) for o in obs if o.type == 'MESH')
    print('RENDERED', f, 'faces', tris, flush=True)
    return dict(subject=subject, dir='ABC'[i], label=label, h=h, file=os.path.relpath(f, ROOT).replace(os.sep, '/'))

def main():
    os.makedirs(OUT, exist_ok=True); scene_setup()
    man_f = os.path.join(OUT, 'manifest.json')
    man = json.load(open(man_f)) if os.path.exists(man_f) else {}
    for subject, title, dirs in CAST:
        if ONLY and subject not in ONLY: continue
        man[subject] = dict(title=title, dirs=[render_dir(subject, i, *d) for i, d in enumerate(dirs)])
    order = [c[0] for c in CAST]
    json.dump({k: man[k] for k in order if k in man}, open(man_f, 'w'), indent=1)

main()
