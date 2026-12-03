# Simple, bold characters for the world sheet (PLAN S4a, VISION "Exceptional models", rewritten 2026-12-03): a clear
# silhouette, a few big smooth masses and colour areas, stylised faces and mitten fists, one or two signature details;
# nothing fiddly (no muscle anatomy, no finger joints, no cloth fold noise) that can come out wrong.
#
# A body is built from a pose: shoulders, elbows and fists placed by hand, so a weapon's grip decides the arm and not
# the other way round. A fist is sculpted round its handle: the handle runs through the curled fingers along the
# hand's thumb axis `a`, the knuckles face the forearm's direction `f`, the thumb wraps over the top (fist()).
#
# Units: metres, z up, the figure faces -y, its right side at -x. Fields are sdf_sculpt.Field (one per colour area).
import math
import numpy as np
from sdf_sculpt import Grid, Field, Prim, v3, nrm, frame, sphere, ellipsoid, cone, rbox, chain, ellipse_loft, smax

def lerp(a, b, t): return v3(a) + (v3(b) - v3(a)) * t

class Body:
    """P: h (m), head (head radius / h), legs (hip height / h), sw (half shoulder width / h), chest/waist/hips
    (half widths / h), depth (front-back / width), belly (0..1), neck (length / h), arms {'r'|'l': dict(el, fist, a)}
    in metres, limb radii scaled by `limb` and `fore` (forearm), `hand` (fist size), `foot`."""
    def __init__(self, P, roles=('skin', 'eye', 'dark'), extra=(0, 0, 0, 0, 0, 0)):
        self.P = P; h = P['h']; self.h = h
        self.hip = P.get('legs', 0.46) * h
        self.sh_z = P.get('shz', 0.8) * h
        self.rh = P.get('head', 0.1) * h; self.hy = -P.get('hy', 0.0) * h
        self.hz = self.sh_z + P.get('neck', 0.03) * h + self.rh * 0.95
        sw = P.get('sw', 0.13) * h
        self.sh = {'r': v3((-sw, 0, self.sh_z - 0.02 * h)), 'l': v3((sw, 0, self.sh_z - 0.02 * h))}
        self.arms = {k: {kk: v3(vv) if kk != 'a' else nrm(vv) for kk, vv in d.items()} for k, d in P['arms'].items()}
        hw = P.get('stance', 0.06) * h
        self.hipj = {'r': v3((-hw * 0.9, 0, self.hip)), 'l': v3((hw * 0.9, 0, self.hip))}
        self.ank = {'r': v3((-hw * 1.15, 0.0, 0.06 * h)), 'l': v3((hw * 1.15, 0.0, 0.06 * h))}
        for k, d in P.get('feet', {}).items(): self.ank[k] = v3(d)
        self.knee = {k: lerp(self.hipj[k], self.ank[k], 0.5) + v3((0, -0.012 * h, 0)) for k in 'rl'}
        pts = [self.sh['r'], self.sh['l'], v3((0, 0, self.hz + self.rh * 1.2))] + [d[q] for d in self.arms.values() for q in ('el', 'fist')]
        pts += [v3((0, -P.get('belly', 0) * 0.2 * h - 0.15 * h, 0)), v3((0, 0.15 * h, 0))]
        lo = np.min(pts, 0) - 0.12 * h - v3(extra[:3]); hi = np.max(pts, 0) + 0.12 * h + v3(extra[3:])
        lo[2] = -0.01
        self.g = Grid(lo, hi, P.get('vox', 0.0055) * h / 1.7 if h < 2.2 else P.get('vox', 0.0055) * 2.2 / 1.7 * (h / 2.2) ** 0.85)
        self.F = {r: Field(self.g, r) for r in roles}
        self.grip = {}; self.hs = {}

    def field(self, name):
        if name not in self.F: self.F[name] = Field(self.g, name)
        return self.F[name]

    # ---- the body -------------------------------------------------------------------------------------------------
    def torso_rows(self, pad=0.0, hem=None):
        P, h = self.P, self.h; d = P.get('depth', 0.72); b = P.get('belly', 0.0)
        cw, ww, hw = P.get('chest', 0.14) * h, P.get('waist', 0.11) * h, P.get('hips', 0.12) * h
        z0, z1, z2, z3 = self.hip - 0.04 * h, (self.hip + self.sh_z) * 0.5 - 0.02 * h, self.sh_z - 0.1 * h, self.sh_z + 0.01 * h
        rows = [(z0, hw * 0.9, hw * d * 0.9, 0.0), (self.hip + 0.02 * h, hw, hw * d, 0.005 * h),
                (z1, ww + b * 0.08 * h, ww * d + b * 0.1 * h, -b * 0.06 * h), (z2, cw, cw * d, 0.0),
                (z3, cw * 0.85, cw * d * 0.75, 0.01 * h)]
        rows = [(z, rx + pad, ry + pad, cy) for z, rx, ry, cy in rows]
        if hem is not None: rows = [(hem, rows[0][1] * 1.25, rows[0][2] * 1.25, rows[0][3])] + [r for r in rows if r[0] > hem]
        return rows

    def torso(self, f, pad=0.0, k=None):
        h = self.h; raw = self.torso_rows(pad); rows = smooth_rows(raw)
        lo = v3((-0.5 * h, -0.5 * h, rows[0][0] - 0.02)); hi = v3((0.5 * h, 0.5 * h, rows[-1][0] + 0.02))
        f.add(ellipse_loft(rows, (lo, hi)), 0.0)
        f.add(ellipsoid((0, 0.004 * h, raw[-1][0] - 0.025 * h), (raw[-2][1] * 0.98, raw[-2][2] * 0.9, 0.045 * h + pad)), 0.05 * h if k is None else k)
        for s in 'rl':   # shoulder caps: one round mass each, no deltoid detail, sat low so a big arm never buries the head
            r = self.P.get('limb', 1.0) * 0.05 * h; f.add(sphere(self.sh[s] - v3((0, 0, 0.45 * (r - 0.05 * h))), r + pad), 0.05 * h)

    def arm(self, f, k, pad=0.0, upper=True, fore=True, to=1.0):
        h, P = self.h, self.P; L = P.get('limb', 1.0); Fo = P.get('fore', 1.0)
        sh, el, fs = self.sh[k], self.arms[k]['el'], self.arms[k]['fist']
        fdir = nrm(fs - el); wr = fs - fdir * 0.06 * h / 1.7 * P.get('hand', 1.0)
        if upper: f.add(cone(sh, el, 0.046 * h * L + pad, 0.034 * h * L + pad), 0.03 * h)
        if fore:
            end = lerp(el, wr, to)
            f.add(chain([el, lerp(el, wr, 0.4), end], [0.034 * h * L + pad, 0.04 * h * Fo + pad, 0.027 * h * Fo * (1 if to >= 1 else 1.1) + pad], 0.02 * h), 0.02 * h)

    def leg(self, f, k, pad=0.0, to=1.0, frm=0.0):
        h, L = self.h, self.P.get('leg_r', 1.0)
        a, b = lerp(self.hipj[k], self.ank[k], frm), lerp(self.hipj[k], self.ank[k], to)
        hp, kn, an = self.hipj[k], self.knee[k], self.ank[k]
        pts = [hp, kn, an]; rad = [0.062 * h * L + pad, 0.042 * h * L + pad, 0.03 * h * L + pad]
        sub = Field(f.g, 'tmp'); sub.add(chain(pts, rad, 0.03 * h))
        sub.add(cone(lerp(kn, an, 0.15) + v3((0, 0.012 * h, 0)), lerp(kn, an, 0.55) + v3((0, 0.006 * h, 0)), 0.045 * h * L + pad, 0.034 * h * L + pad), 0.03 * h)   # calf
        if frm > 0 or to < 1:   # keep only the run of the limb between frm and to
            u = nrm(an - hp); lo_p, hi_p = a, b
            sub.a = smax(sub.a, np.maximum(-self._along(f.g, lo_p, u), self._along(f.g, hi_p, u)).astype(np.float32), 0.004 * h)
        f.merge(sub, 0.04 * h)

    def _along(self, g, p, u):
        x, y, z = g.coords(tuple(slice(0, n) for n in g.n)); return (x - p[0]) * u[0] + (y - p[1]) * u[1] + (z - p[2]) * u[2]

    def foot(self, f, k, size=1.0, pad=0.0):
        h = self.h * size; an = self.ank[k]
        f.add(ellipsoid(an + v3((0, -0.035 * h, -0.025 * h)), (0.045 * h + pad, 0.085 * h + pad, 0.04 * h + pad)), 0.03 * h)

    def boot(self, f, k, top=0.55, size=1.15, cuff=0.0):
        """A boot: the shin padded up to `top` (0 ankle..1 knee), a big round toe, a flat sole."""
        h = self.h; an, kn = self.ank[k], self.knee[k]
        f.add(chain([an + v3((0, 0, -0.03 * h)), lerp(an, kn, top)], [0.04 * h * size, 0.042 * h * size], 0.0))
        f.add(ellipsoid(an + v3((0, -0.05 * h * size, -0.03 * h)), (0.05 * h * size, 0.095 * h * size, 0.042 * h * size)), 0.04 * h)
        if cuff: f.add(cone(lerp(an, kn, top - 0.06), lerp(an, kn, top + 0.04), 0.047 * h * size + cuff, 0.056 * h * size + cuff), 0.006 * h)
        f.clip(Prim(lambda x, y, z: -z, v3((-9, -9, -9)), v3((9, 9, 9))), 0.0)   # flat on the ground

    def fist_frame(self, k):
        d = self.arms[k]; fdir = nrm(d['fist'] - d['el']); a = nrm(d['a'] - fdir * float(d['a'] @ fdir))
        palm = np.cross(a, fdir) * (1 if k == 'r' else -1)
        return a, fdir, palm

    def fist(self, f, k, size=None):
        """A mitten fist closed round a handle along `a` through the fist's centre; returns (centre, a, f, palm)."""
        h = self.h; s = (size or self.P.get('hand', 1.0)) * h / 1.7; c = self.arms[k]['fist']; a, fd, palm = self.fist_frame(k)
        R = np.stack([a, fd, palm], 1); self.hs[k] = s
        f.add(rbox(c + fd * 0.006 * s - palm * 0.004 * s, (0.05 * s, 0.042 * s, 0.04 * s), R, rad=0.026 * s), 0.01 * s)        # the curled fingers and palm
        f.add(cone(c - fd * 0.075 * s, c - fd * 0.02 * s, 0.028 * s, 0.036 * s), 0.02 * s)                                      # wrist into the back of the hand
        for o in (-0.026, 0.0, 0.026):   # three soft grooves between the fingers, on the knuckle face only
            f.sub(ellipsoid(c + fd * 0.05 * s + a * o * s + palm * 0.025 * s, (0.003 * s, 0.009 * s, 0.018 * s), R), 0.006 * s)
        t0 = c - fd * 0.028 * s + a * 0.04 * s + palm * 0.03 * s                                                                # the thumb, over the top, tucked
        f.add(chain([t0, c + fd * 0.004 * s + a * 0.05 * s + palm * 0.04 * s, c + fd * 0.024 * s + a * 0.042 * s + palm * 0.036 * s],
                    [0.021 * s, 0.017 * s, 0.015 * s], 0.008 * s), 0.012 * s)
        self.grip[k] = (c, a, fd, palm); return self.grip[k]

    def mitten(self, f, k, size=None, spread=0.0):
        """An open hand: one rounded paddle and a thumb (a hand that holds nothing, or a lantern's ring)."""
        h = self.h; s = (size or self.P.get('hand', 1.0)) * h / 1.7; c = self.arms[k]['fist']; a, fd, palm = self.fist_frame(k)
        R = np.stack([a, fd, palm], 1); self.hs[k] = s
        f.add(rbox(c + fd * 0.02 * s, (0.045 * s, 0.065 * s, 0.022 * s), R, rad=0.02 * s), 0.01 * s)
        f.add(cone(c - fd * 0.075 * s, c - fd * 0.03 * s, 0.028 * s, 0.032 * s), 0.02 * s)
        f.add(chain([c - fd * 0.02 * s + a * 0.04 * s, c + fd * 0.01 * s + a * (0.075 + spread) * s + palm * 0.02 * s], [0.02 * s, 0.015 * s], 0.006 * s), 0.01 * s)
        self.grip[k] = (c, a, fd, palm); return self.grip[k]

    # ---- the head -------------------------------------------------------------------------------------------------
    def head(self, look=None):
        """A stylised head: one egg, a big nose, oval eyes with pupils, bold brows, a mouth. look: dict(jaw, nose, eye,
        brow (tilt: + angry), grin (0 flat .. 1 wide), squint, ears, chin)."""
        L = dict(jaw=1.0, nose=1.0, eye=1.0, brow=0.0, grin=0.6, gaze=(0.0, 0.0), ears=1.0, chin=0.0, browh=1.0, open=0.0, patch=False)
        L.update(look or {}); u = self.rh; hz = self.hz; sk, ey, dk = self.F['skin'], self.F['eye'], self.F['dark']
        hy = self.hy
        def H(x, y, z): return v3((x * u, y * u + hy, hz + z * u))
        sk.add(ellipsoid(H(0, 0.04, 0.1), (0.86 * u, 0.9 * u, 0.92 * u)), 0.0)
        sk.add(ellipsoid(H(0, -0.18, -0.42), (0.78 * u * L['jaw'], 0.76 * u, 0.6 * u)), 0.3 * u)                       # cheeks and jaw, one mass
        if L['chin']: sk.add(ellipsoid(H(0, -0.6, -0.82), (0.4 * u * L['jaw'], 0.32 * u, 0.3 * u * L['chin'])), 0.25 * u)
        n = L['nose']; sk.add(ellipsoid(H(0, -0.98, -0.12), (0.17 * u * n, 0.2 * u * n, 0.2 * u * n)), 0.12 * u)       # the nose, a bulb
        for sx in (-1, 1):
            if L['ears']: sk.add(ellipsoid(H(sx * 0.86, 0.05, -0.1), (0.1 * u, 0.16 * u, 0.24 * u) ), 0.06 * u)
            e = L['eye']; c = H(sx * 0.34, -0.8, 0.14)
            if L['patch'] and sx < 0:
                dk.add(ellipsoid(c + v3((0, -0.05 * u, 0)), (0.24 * u, 0.1 * u, 0.2 * u)), 0.0)
                dk.add(chain([H(-0.9, 0.0, 0.5), c + v3((0, -0.1 * u, 0.02 * u)), H(0.86, 0.1, 0.25)], [0.03 * u] * 3), 0.0)
            else:
                ey.add(ellipsoid(c, (0.15 * u * e, 0.09 * u, 0.2 * u * e * (1 - 0.3 * L.get('squint', 0)))), 0.0)
                gx, gz = L['gaze']
                dk.add(ellipsoid(c + v3(((0.03 + gx) * u * e, -0.07 * u, (gz - 0.01) * u * e)), (0.075 * u * e, 0.05 * u, 0.11 * u * e)), 0.0)
            tilt = L['brow'] * sx; bz = 0.4 * L['browh']
            dk.add(rbox(H(sx * 0.35, -0.86, bz), (0.2 * u, 0.06 * u, 0.055 * u), frame((0, -1, 0.15), (math.cos(tilt), 0, math.sin(tilt))), rad=0.045 * u), 0.0)
        g = L['grin']; o = L['open']
        if o:   # an open laugh: a dark mouth, a band of teeth on top
            # a D-shaped grin: flat on top, round below, a band of teeth along the top
            top = -0.4; dep = 0.1 + 0.2 * o; c = H(0, -0.86, top); m = Field(dk.g, 'tmp')
            m.add(ellipsoid(c, (0.36 * u, 0.14 * u, dep * u)))
            m.clip(Prim(lambda x, y, z: z - c[2], v3((-9, -9, -9)), v3((9, 9, 9))), 0.02 * u)
            dk.merge(m, 0.0)
            ey.add(rbox(H(0, -0.88, top - 0.045), (0.27 * u, 0.1 * u, 0.04 * u), rad=0.03 * u), 0.0)
        else:
            pts = [H(x * 0.34, -0.86 + 0.12 * abs(x), -0.5 + g * 0.16 * x * x - 0.02) for x in (-1, -0.5, 0, 0.5, 1)]
            dk.add(chain(pts, [0.035 * u, 0.045 * u, 0.05 * u, 0.045 * u, 0.035 * u], 0.02 * u), 0.0)

    def meshes(self, SB, roles):
        obs = []
        for name, f in self.F.items():
            if name == 'tmp': continue
            ob = SB.to_object(f, roles.get(name, name), smooth_iter=2 if name in ('eye', 'dark') else 6); obs.append(ob) if ob else None   # big masses smoothed past the voxel terraces
        return obs

def cylinder(p, d, r, L):
    """A capped cylinder from p along d (unit) for L, radius r: a cut that stays within its radius."""
    p, d = v3(p), nrm(d)
    def f(x, y, z):
        dx, dy, dz = x - p[0], y - p[1], z - p[2]; t = dx * d[0] + dy * d[1] + dz * d[2]
        rad = np.sqrt(np.maximum(dx * dx + dy * dy + dz * dz - t * t, 0))
        return np.maximum(rad - r, np.maximum(-t, t - L))
    e = v3((r + L, r + L, r + L)); return Prim(f, p - e, p + e)

# ---- clothes: the body's own masses grown by a pad, cut where the garment ends -------------------------------------
def smooth_rows(rows, n=6):
    """Catmull-Rom through a loft's rows, so a body or coat curves through them instead of kinking at each one."""
    R = np.array(rows, dtype=np.float64); P = np.vstack([R[:1], R, R[-1:]]); out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 + p2 * -3 + p3) * t ** 3))
    out.append(R[-1]); out = np.array(out); out[:, 0] = np.maximum.accumulate(out[:, 0])
    return [tuple(r) for r in out]

def shell(f, th):
    f.a = (np.abs(f.a) - np.float32(th)); return f

def below(f, z, k=0.0):
    """Keep only z < z0."""
    f.clip(Prim(lambda x, y, zz: zz - z, v3((-9, -9, -9)), v3((9, 9, 9))), k); return f

def above(f, z, k=0.0):
    f.clip(Prim(lambda x, y, zz: z - zz, v3((-9, -9, -9)), v3((9, 9, 9))), k); return f

def coat(B, name='coat', hem=0.1, pad=0.02, th=0.012, flare=1.35, open_w=0.06, open_top=None, sleeves=True, sleeve_pad=0.018, cuff=0.02, collar=False, wide=1.0):
    """A long coat: a shell over the torso that flares into a skirt to `hem` (fraction of h), open down the front,
    sleeves to the wrist with big turned-back cuffs, a standing collar."""
    h = B.h; f = B.field(name); p = pad * h
    rows = B.torso_rows(p)
    zh = hem * h; r0 = rows[1]
    skirt = [(zh, r0[1] * flare * wide, r0[2] * flare * 1.05, 0.02 * h), (B.hip - 0.02 * h, r0[1] * 1.08 * wide, r0[2] * 1.1, 0.0)]
    rows = skirt + [r for r in rows if r[0] > B.hip]
    lo = v3((-h, -h, zh - 0.01)); hi = v3((h, h, rows[-1][0] + 0.02))
    t = Field(B.g, 'tmp'); t.add(ellipse_loft(smooth_rows(rows), (lo, hi)))
    t.add(ellipsoid((0, 0.004 * h, rows[-1][0] - 0.025 * h), (rows[-2][1] * 0.98, rows[-2][2] * 0.9, 0.045 * h + p)), 0.05 * h)
    for s in 'rl':
        r = B.P.get('limb', 1.0) * 0.05 * h; t.add(sphere(B.sh[s] - v3((0, 0, 0.45 * (r - 0.05 * h))), r + p), 0.05 * h)
    shell(t, th * h)
    above(t, zh)
    ow = open_w * h; oz = (open_top if open_top is not None else B.sh_z / h - 0.02) * h
    def opening(x, y, z):   # a V down the front that widens to the hem
        wdt = ow * (0.35 + 0.65 * np.clip((oz - z) / max(oz - zh, 1e-3), 0, 1) ** 0.6)
        return np.maximum(np.abs(x) - wdt, np.maximum(y + 0.01 * h, z - oz))
    t.sub(Prim(opening, v3((-h, -h, -1)), v3((h, 0.02 * h, oz + 0.01))), 0.006 * h)
    if collar:
        c = v3((0, 0.02 * h, B.sh_z + 0.03 * h)); R = frame((0, 0.35, 1))
        col = Field(B.g, 'tmp'); col.add(cone(c - v3((0, 0, 0.02 * h)), c + v3((0, 0.02 * h, 0.06 * h)), 0.085 * h * wide, 0.1 * h * wide)); shell(col, 0.01 * h)
        col.sub(rbox(c + v3((0, -0.12 * h, 0.05 * h)), (0.06 * h, 0.12 * h, 0.12 * h)), 0.01 * h)
        col.clip(Prim(lambda x, y, z: c[2] - 0.03 * h - z, v3((-9, -9, -9)), v3((9, 9, 9))))
        t.merge(col, 0.01 * h)
    f.merge(t, 0.0)
    if sleeves:
        for k in 'rl':
            B.arm(f, k, sleeve_pad * h, to=0.8)
            el, fs = B.arms[k]['el'], B.arms[k]['fist']; d = nrm(fs - el); wr = fs - d * 0.06 * h / 1.7 * B.P.get('hand', 1.0)
            if cuff: f.add(cone(lerp(el, wr, 0.5), lerp(el, wr, 0.78), 0.04 * h * B.P.get('fore', 1) + sleeve_pad * h + cuff * 0.3 * h, 0.046 * h * B.P.get('fore', 1) + sleeve_pad * h + cuff * h), 0.004 * h)
    return f

def shirt(B, name='shirt', pad=0.01, sleeves=0.6, neck=0.05):
    h = B.h; f = B.field(name); p = pad * h; B.torso(f, p)
    above(f, B.hip - 0.02 * h)
    if sleeves:
        for k in 'rl': B.arm(f, k, p, fore=sleeves > 0.5, to=max(0.01, (sleeves - 0.5) * 2))
    if neck: f.sub(ellipsoid((0, -0.12 * B.h, B.sh_z + 0.02 * h), (neck * h, 0.12 * h, neck * 2.2 * h)), 0.01 * h)
    return f

def trousers(B, name='trousers', pad=0.012, to=0.82, baggy=0.0):
    h = B.h; f = B.field(name); p = pad * h
    rows = B.torso_rows(p); lo = v3((-h, -h, rows[0][0] - 0.02)); hi = v3((h, h, B.hip + 0.07 * h))
    f.add(ellipse_loft([r for r in rows if r[0] <= B.hip + 0.1 * h] + [(B.hip + 0.06 * h, rows[1][1], rows[1][2], rows[1][3])], (lo, hi)))
    below(f, B.hip + 0.06 * h)
    for k in 'rl': B.leg(f, k, p + baggy * h, to=to)
    return f

def belt(B, name='belt', z=None, w=0.03, pad=0.03, buckle='buckle', bw=0.035):
    h = B.h; z = B.hip + 0.04 * h if z is None else z; f = B.field(name)
    rows = B.torso_rows(pad * h); lo = v3((-h, -h, z - w * h)); hi = v3((h, h, z + w * h))
    f.add(ellipse_loft(rows, (lo, hi))); above(f, z - w * h / 2); below(f, z + w * h / 2)
    if buckle:
        rx, ry, cy = (np.interp(z, [r[0] for r in rows], [r[i] for r in rows]) for i in (1, 2, 3))
        B.field(buckle).add(rbox((0, cy - ry - 0.004 * h, z), (bw * h, 0.012 * h, w * 0.75 * h), rad=0.008 * h))
    return f

def sash(B, name='sash', z=None, w=0.05, pad=0.025, tail=1):
    h = B.h; z = B.hip + 0.05 * h if z is None else z; f = B.field(name)
    rows = B.torso_rows(pad * h); f.add(ellipse_loft(rows, (v3((-h, -h, z - w * h)), v3((h, h, z + w * h)))))
    above(f, z - w * h / 2); below(f, z + w * h / 2)
    if tail:
        rx = np.interp(z, [r[0] for r in rows], [r[1] for r in rows]); x = tail * rx * 0.75
        f.add(sphere((x, -rx * 0.55, z), 0.035 * h), 0.02 * h)
        f.add(chain([v3((x, -rx * 0.6, z)), v3((x * 1.12, -rx * 0.62, z - 0.1 * h)), v3((x * 1.2, -rx * 0.55, z - 0.19 * h))], [0.03 * h, 0.034 * h, 0.03 * h], 0.02 * h), 0.02 * h)
    return f
