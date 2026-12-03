# Signed-distance sculpting for figures (PLAN S4a, VISION "Exceptional models"): forms are distance fields in numpy,
# blended with smooth unions like clay (muscles, a jaw, cloth over a body), carved with smooth subtractions, displaced
# for folds, then meshed by OpenVDB (bundled with Blender) into one continuous smooth skin per material role.
#
# A Field is one role's dense grid (shared origin and voxel size for every role of a figure, so one role can be built
# from another: a shirt from a smoothed body). Primitives are callables f(px, py, pz) -> distance (numpy broadcast)
# with a .box (lo, hi); a Field only evaluates them inside that box, so a figure of ~60 shapes meshes in seconds.
import math
import numpy as np

BIG = 1.0
F32 = np.float32

def v3(p): return np.asarray(p, dtype=np.float64).reshape(3)
def nrm(p): p = v3(p); return p / (np.linalg.norm(p) + 1e-12)

def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0.0) / k
    return np.minimum(a, b) - h * h * k * 0.25

def smax(a, b, k):
    return -smin(-a, -b, k)

# ---- primitives ----------------------------------------------------------------------------------------------------
class Prim:
    def __init__(self, fn, lo, hi): self.fn, self.box = fn, (v3(lo), v3(hi))
    def __call__(self, x, y, z): return self.fn(x, y, z)

def frame(z_axis, x_hint=(1, 0, 0)):
    """An orthonormal frame (3x3, columns x y z) whose z is z_axis."""
    zz = nrm(z_axis); xh = v3(x_hint)
    if abs(np.dot(nrm(xh), zz)) > 0.95: xh = v3((0, 1, 0)) if abs(zz[1]) < 0.9 else v3((1, 0, 0))
    xx = nrm(xh - zz * np.dot(xh, zz)); yy = np.cross(zz, xx)
    return np.stack([xx, yy, zz], 1)

def _local(x, y, z, c, R):
    dx, dy, dz = x - c[0], y - c[1], z - c[2]
    return (dx * R[0, 0] + dy * R[1, 0] + dz * R[2, 0], dx * R[0, 1] + dy * R[1, 1] + dz * R[2, 1],
            dx * R[0, 2] + dy * R[1, 2] + dz * R[2, 2])

def sphere(c, r):
    c = v3(c)
    return Prim(lambda x, y, z: np.sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) - r, c - r, c + r)

def ellipsoid(c, r, R=None):
    """Half-sizes r along the frame R's columns (default the world axes); IQ's bound, exact near the surface."""
    c, r = v3(c), v3(r)
    if R is None: R = np.eye(3)
    def f(x, y, z):
        lx, ly, lz = _local(x, y, z, c, R)
        k0 = np.sqrt((lx / r[0]) ** 2 + (ly / r[1]) ** 2 + (lz / r[2]) ** 2)
        k1 = np.sqrt((lx / r[0] ** 2) ** 2 + (ly / r[1] ** 2) ** 2 + (lz / r[2] ** 2) ** 2)
        return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)
    m = r.max(); return Prim(f, c - m, c + m)

def ell_along(a, b, t, r_side, r_len, x_hint=(1, 0, 0), off=(0, 0, 0)):
    """An ellipsoid on the segment a-b at t, long axis along it (a muscle belly); off is added in world space."""
    a, b = v3(a), v3(b); R = frame(b - a, x_hint)
    rs = r_side if hasattr(r_side, '__len__') else (r_side, r_side)
    return ellipsoid(a + (b - a) * t + v3(off), (rs[0], rs[1], r_len), R)

def cone(a, b, r1, r2):
    """A round cone (IQ): spheres r1 at a and r2 at b joined by their tangent cone. A limb segment."""
    a, b = v3(a), v3(b); ba = b - a; l2 = float(ba @ ba); rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1.0 / l2
    def f(x, y, z):
        pax, pay, paz = x - a[0], y - a[1], z - a[2]
        yv = pax * ba[0] + pay * ba[1] + paz * ba[2]; zv = yv - l2
        qx, qy, qz = pax * l2 - ba[0] * yv, pay * l2 - ba[1] * yv, paz * l2 - ba[2] * yv
        x2 = qx * qx + qy * qy + qz * qz; y2 = yv * yv * l2; z2 = zv * zv * l2
        k = math.copysign(1.0, rr) * rr * rr * x2
        d_mid = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + yv * rr) * il2 - r1
        d = np.where(np.sign(zv) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - r2, d_mid)
        return np.where(np.sign(yv) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - r1, d)
    m = max(r1, r2); return Prim(f, np.minimum(a, b) - m, np.maximum(a, b) + m)

def rbox(c, half, R=None, rad=0.0):
    """A rounded box: half-sizes along R's columns, corners rounded by rad."""
    c, h = v3(c), v3(half) - rad
    if R is None: R = np.eye(3)
    def f(x, y, z):
        lx, ly, lz = _local(x, y, z, c, R)
        qx, qy, qz = np.abs(lx) - h[0], np.abs(ly) - h[1], np.abs(lz) - h[2]
        out = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2)
        return out + np.minimum(np.maximum(qx, np.maximum(qy, qz)), 0) - rad
    m = float(np.linalg.norm(v3(half))); return Prim(f, c - m, c + m)

def plane(p, n, box):
    """Half-space: negative on the side opposite n. box limits where it is evaluated."""
    p, n = v3(p), nrm(n)
    return Prim(lambda x, y, z: (x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2], *box)

def chain(pts, radii, k=0.0):
    """Round cones through points, blended (a finger, a lock of hair, a tail of cloth)."""
    parts = [cone(pts[i], pts[i + 1], radii[i], radii[i + 1]) for i in range(len(pts) - 1)]
    def f(x, y, z):
        d = parts[0](x, y, z)
        for p in parts[1:]: d = smin(d, p(x, y, z), k)
        return d
    lo = np.min([p.box[0] for p in parts], 0); hi = np.max([p.box[1] for p in parts], 0)
    return Prim(f, lo, hi)

def ellipse_loft(rows, box):
    """A body of horizontal ellipses: rows [(z, rx, ry, cy)] bottom to top, linearly interpolated; closed by the
    first and last z. Distance is the ellipse bound per height (good near the surface)."""
    rows = sorted(rows, key=lambda r: r[0]); zs = np.array([r[0] for r in rows])
    cols = [np.array([r[i] for r in rows]) for i in (1, 2, 3)]
    def f(x, y, z):
        zc = np.clip(z, zs[0], zs[-1]); rx, ry, cy = (np.interp(zc, zs, c) for c in cols)
        lx, ly = x, y - cy
        k0 = np.sqrt((lx / rx) ** 2 + (ly / ry) ** 2); k1 = np.sqrt((lx / rx ** 2) ** 2 + (ly / ry ** 2) ** 2)
        d = k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)
        return np.maximum(d, np.maximum(zs[0] - z, z - zs[-1]))
    return Prim(f, *box)

# ---- noise ---------------------------------------------------------------------------------------------------------
def _hash(ix, iy, iz, seed):
    h = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 144665) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return (h & 0xFFFF) / 32767.5 - 1.0

def noise(x, y, z, freq=1.0, seed=0):
    """Smooth value noise in -1..1."""
    x, y, z = np.broadcast_arrays(x * freq, y * freq, z * freq)
    ix, iy, iz = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64), np.floor(z).astype(np.int64)
    fx, fy, fz = x - ix, y - iy, z - iz
    sx, sy, sz = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)
    out = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (sx if dx else 1 - sx) * (sy if dy else 1 - sy) * (sz if dz else 1 - sz)
                out = out + w * _hash(ix + dx, iy + dy, iz + dz, seed)
    return out

def fold_profile(s):
    """A cloth fold across one period: soft rounded ridges, tight valleys (s = sin of the phase)."""
    return 1.0 - 2.0 * np.sqrt(np.clip(0.5 - 0.5 * s, 0, 1))

# ---- the grid ------------------------------------------------------------------------------------------------------
class Grid:
    def __init__(self, lo, hi, vox):
        self.lo, self.vox = v3(lo), float(vox)
        self.n = tuple(int(math.ceil((v3(hi)[i] - self.lo[i]) / vox)) + 1 for i in range(3))
        self.ax = [(self.lo[i] + vox * np.arange(self.n[i])).astype(np.float64) for i in range(3)]
    def slices(self, box, pad=0.0):
        lo, hi = box; out = []
        for i in range(3):
            a = int(math.floor((lo[i] - pad - self.lo[i]) / self.vox)); b = int(math.ceil((hi[i] + pad - self.lo[i]) / self.vox)) + 1
            a, b = max(0, a), min(self.n[i], b)
            if a >= b: return None
            out.append(slice(a, b))
        return tuple(out)
    def coords(self, sl):
        return (self.ax[0][sl[0]][:, None, None], self.ax[1][sl[1]][None, :, None], self.ax[2][sl[2]][None, None, :])

class Field:
    """One material role: a dense distance grid, edited by blended shapes."""
    def __init__(self, grid, name):
        self.g, self.name = grid, name; self.a = np.full(grid.n, BIG, dtype=F32)
    def _apply(self, prim, k, op):
        sl = self.g.slices(prim.box, pad=k + 2 * self.g.vox)
        if sl is None: return self
        d = prim(*self.g.coords(sl)); cur = self.a[sl]
        if op == 'add': self.a[sl] = smin(cur, d, k)
        elif op == 'sub': self.a[sl] = smax(cur, -d, k)
        elif op == 'and': self.a[sl] = smax(cur, d, k)
        return self
    def add(self, prim, k=0.0): return self._apply(prim, k, 'add')
    def sub(self, prim, k=0.0): return self._apply(prim, k, 'sub')
    def clip(self, prim, k=0.0):
        """Keep only inside prim (intersection over the whole grid; prim must be valid everywhere)."""
        sl = tuple(slice(0, n) for n in self.g.n); d = prim(*self.g.coords(sl))
        self.a = smax(self.a, d, k).astype(F32); return self
    def disp(self, fn, box):
        """Add fn(x, y, z) to the distance inside box: positive carves in, negative swells out."""
        sl = self.g.slices(box)
        if sl is not None: self.a[sl] += fn(*self.g.coords(sl)).astype(F32)
        return self
    def merge(self, other, k=0.0, op='add', where=None):
        b = other.a if isinstance(other, Field) else other
        if op == 'add': self.a = smin(self.a, b, k).astype(F32)
        elif op == 'sub': self.a = smax(self.a, -b, k).astype(F32)
        elif op == 'and': self.a = smax(self.a, b, k).astype(F32)
        return self
    def copy(self, name):
        f = Field.__new__(Field); f.g, f.name, f.a = self.g, name, self.a.copy(); return f
    def empty(self): return not (self.a < 0).any()

def mesh_field(field, smooth=0):
    """Mesh the zero surface with OpenVDB. Returns (verts Nx3 world, quads Mx4) or None."""
    import openvdb as vdb
    if field.empty(): return None
    a = np.clip(field.a, -4 * field.g.vox, 4 * field.g.vox).astype(F32)
    grid = vdb.FloatGrid(float(4 * field.g.vox)); grid.copyFromArray(a, ijk=(0, 0, 0), tolerance=0)
    pts, quads = grid.convertToQuads(isovalue=0.0)
    if len(quads) == 0: return None
    pts = field.g.lo + pts.astype(np.float64) * field.g.vox
    return pts, quads
