# Shared steps of Hook Rock's foes (docs/islands/hookrock/sheet.md; pass 380): the Bolter, the Turnkey, the Chain Gang,
# the Hound and the Trusty, each one rigid piece per game bone at scale 1, named <prefix><bone>__<slot>, as the Hunger
# is built (tools/blender/hunger.py): every piece sculpted in game space in the figure's STANCE (its model's `posture`
# applied to the bones as the game applies it), then carried back into its bone's rest frame, so the game's posture puts
# it back. Each piece is its own field on its own small grid, so pieces never fuse and memory stays small.
# Game axes: x the figure's left, y up, z forward (P() takes them to Blender's).
import math
import numpy as np
from mathutils import Matrix, Vector
from sdf_sculpt import Grid, Field, Prim, sphere, ellipsoid, cone, chain, rbox, noise
from toon_rig import P, Rig, surface, decimate
import toon_rig

C4 = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], dtype=float)   # game to Blender (x, -z, y)

def euler(r):   # three.js Euler XYZ: Rx @ Ry @ Rz
    a, b, c = r
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return X @ Y @ Z

def T(at, rot=None):
    M = np.eye(4); M[:3, 3] = at
    if rot is not None: M[:3, :3] = rot
    return M

class Figure:
    """The skeleton (js/bodykit.js boneSpec at scale 1: shoulders at x +-SX, arms of 0.3 * arm per segment) posed in the
    model's posture, and the Rig its pieces go into."""
    def __init__(self, prefix, colours, SX=0.31, arm=1.0, posture=None, extra=None):
        self.R = Rig(prefix, colours); self.SX, self.ARM = SX, arm
        self.POSTURE = posture or {}
        spec = [('spin', 'tip', (0, 0.95, 0)), ('chest', 'spin', (0, 0.05, 0)), ('neck', 'chest', (0, 0.62, 0)), ('head', 'neck', (0, 0.07, 0)),
                ('legL', 'spin', (0.15, -0.05, 0)), ('legR', 'spin', (-0.15, -0.05, 0)), ('kneeL', 'legL', (0, -0.45, 0)), ('kneeR', 'legR', (0, -0.45, 0)),
                ('armL', 'chest', (SX, 0.55, 0)), ('armR', 'chest', (-SX, 0.55, 0)), ('elbowL', 'armL', (0, -0.3 * arm, 0)), ('elbowR', 'armR', (0, -0.3 * arm, 0)),
                ('weapon', 'elbowR', (0, -0.3 * arm, 0))] + list(extra or [])
        self.posed, self.rest = {'tip': np.eye(4)}, {'tip': np.eye(4)}
        for name, parent, at in spec:
            self.posed[name] = self.posed[parent] @ T(at, euler(self.POSTURE.get(name, (0, 0, 0))))
            self.rest[name] = self.rest[parent] @ T(at)

    def J(self, b): return self.posed[b][:3, 3].copy()
    def at(self, b, local):   # a point in a bone's posed frame (game)
        return (self.posed[b] @ np.array([*local, 1.0]))[:3]
    def wrist(self, s): return self.at('elbow' + s, (0, -0.3 * self.ARM, 0))
    def home(self, bone, ob):
        if ob is None: return None
        M = C4 @ self.rest[bone] @ np.linalg.inv(self.posed[bone]) @ np.linalg.inv(C4)
        ob.data.transform(Matrix(M.tolist())); ob.data.update(); return ob
    def put(self, bone, slot, ob): self.R.put(bone, slot, self.home(bone, ob))
    def bake(self, target=None):
        """Join and name the pieces; with `target`, first take every piece down by one ratio so the whole fits it (the
        project's budget: models.js triBudget, enemy 3,000 a body)."""
        obs = [o for l in self.R.parts.values() for o in l]
        total = sum(toon_rig.tris(o) for o in obs)
        if target and total > target:
            k = target / total * 0.985
            for o in obs:
                n = toon_rig.tris(o)
                if n > 40: decimate(o, max(40, int(n * k)))
        return self.R.bake()
    def preview_posed(self, names, png, views=("front", "side", "three_quarter", "back")):
        """A preview of the figure in its stance, as the game stands it (the baked pieces sit in their bones' rest frames)."""
        import bpy, bkit
        mats = {}
        for n in names:
            bone = n.split(':')[-1].split('__')[0]
            M = C4 @ self.posed[bone] @ np.linalg.inv(self.rest[bone]) @ np.linalg.inv(C4); mats[n] = M
            bpy.data.objects[n].data.transform(Matrix(M.tolist()))
        bkit.preview(png, [bpy.data.objects[n] for n in names], list(views), size=640)
        for n in names: bpy.data.objects[n].data.transform(Matrix(np.linalg.inv(mats[n]).tolist()))

def G(x, y, z): return P(x, y, z)
def box(lo, hi): a, b = P(*lo), P(*hi); return (np.minimum(a, b), np.maximum(a, b))
def fld(name, lo, hi, vox=0.0075):
    """A field on its own grid over a game-space box."""
    a, b = box(lo, hi); return Field(Grid(a - 0.02, b + 0.02, vox), name)
def fld_around(name, pts, pad, vox=0.0075):
    pts = np.array(pts, dtype=float); return fld(name, tuple(pts.min(0) - pad), tuple(pts.max(0) + pad), vox)
def E(c, r, R=None): return ellipsoid(G(*c), (r[0], r[2], r[1]), R)          # game centre and half sizes (x, y, z)
def C(a, b, r1, r2): return cone(G(*a), G(*b), r1, r2)
def CH(pts, radii, k=0.0): return chain([G(*p) for p in pts], radii, k)
def S(c, r): return sphere(G(*c), r)
def BX(c, half, rad=0.0): return rbox(G(*c), (half[0], half[2], half[1]), rad=rad)
def CYL(a, b, r):
    """A flat-capped cylinder from a to b (game points): a disc, a hoop's blank, a stovepipe. (sdf_sculpt.cone is a
    round cone: its ends are spheres, so a short wide one is a ball.)"""
    A, Bp = G(*a), G(*b); n = Bp - A; L = float(np.linalg.norm(n)); n = n / L
    def f(x, y, z):
        px, py, pz = x - A[0], y - A[1], z - A[2]; h = px * n[0] + py * n[1] + pz * n[2]
        rx, ry, rz = px - h * n[0], py - h * n[1], pz - h * n[2]
        return np.maximum(np.sqrt(rx * rx + ry * ry + rz * rz) - r, np.abs(h - L / 2) - L / 2)
    return Prim(f, np.minimum(A, Bp) - r, np.maximum(A, Bp) + r)

def RING(c, axis, R, r):
    """A torus round game point c about `axis` (game), radius R, tube r: a hoop, a collar, a cuff, a ring of keys."""
    Cc = G(*c); n = G(*axis); n = n / np.linalg.norm(n)
    def f(x, y, z):
        px, py, pz = x - Cc[0], y - Cc[1], z - Cc[2]; h = px * n[0] + py * n[1] + pz * n[2]
        rx, ry, rz = px - h * n[0], py - h * n[1], pz - h * n[2]
        return np.sqrt((np.sqrt(rx * rx + ry * ry + rz * rz) - R) ** 2 + h * h) - r
    m = R + r; return Prim(f, Cc - m, Cc + m)

def lerp(a, b, t): return np.array(a, dtype=float) * (1 - t) + np.array(b, dtype=float) * t

def bands(f, period, phase=0.0, name='stripe', pad=0.014):
    """The convicts' stripes, as geometry so they read in any light: returns (white bands a half period high, from
    `phase` up, standing `pad` proud of the body; the whole body under them, the black)."""
    k = period / (2 * math.pi)
    a = f.copy(name)
    a.clip(Prim(lambda x, y, z: -k * np.sin((z - phase) / k) * 0.8, np.array((-9, -9, -9)), np.array((9, 9, 9))))
    b = f.copy(f.name); b.a = b.a + np.float32(pad)   # the black body sits a little inside the white bands
    return a, b

def face(eye, dark, c, u, fwd=(0, 0, 1), up=(0, 1, 0), spread=0.36, size=1.0, brow=0.5, browk=1.0, pupil=1.0, mouth=True, teeth=None, grin=1.0):
    """Eyes (white, a dark pupil) under heavy ink brows slanted to a scowl, on a head of radius u centred c whose face
    points `fwd`: big enough to read at the game camera's ~20 px head (the crew's lesson, pass 321)."""
    c, fw, upv = np.array(c, float), np.array(fwd, float), np.array(up, float)
    fw /= np.linalg.norm(fw); side = np.cross(upv, fw); side /= np.linalg.norm(side); upv = np.cross(fw, side)
    for sx in (-1, 1):
        e = c + side * sx * spread * u + fw * 0.8 * u + upv * 0.12 * u
        eye.add(sphere(G(*e), 0.17 * u * size), 0.0)
        dark.add(sphere(G(*(e + fw * 0.11 * u * size)), 0.09 * u * size * pupil), 0.0)
        a = e + upv * 0.2 * u * size + side * sx * 0.22 * u + fw * 0.06 * u
        b = e + upv * (0.2 * u * size - brow * 0.2 * u) - side * sx * 0.12 * u + fw * 0.12 * u
        dark.add(chain([G(*a), G(*b)], [0.06 * u * browk, 0.075 * u * browk], 0.0), 0.0)
    if mouth:
        m = c + fw * 0.82 * u - upv * 0.5 * u; w = 0.3 * grin; cv = 0.08 * grin
        dark.add(chain([G(*(m - side * w * u + upv * cv * u)), G(*m), G(*(m + side * w * u + upv * cv * u))], [0.05 * u, 0.07 * u * min(grin, 1.4), 0.05 * u], 0.0), 0.0)
        if teeth is not None:
            for j in range(-2, 3):   # a row of crooked teeth along the top of the mouth
                p = m + side * j * w * 0.3 * u + upv * (0.05 + cv * (j / 2) ** 2) * u + fw * 0.04 * u
                teeth.add(sphere(G(*p), 0.055 * u * grin ** 0.5), 0.0)

def limb(f, pts, radii, k=0.03): f.add(CH(pts, radii, k), k)

def report(names):
    return toon_rig.report(names)
