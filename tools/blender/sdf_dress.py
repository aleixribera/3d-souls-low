# Clothes, hair and beards for the sculpted figures (PLAN S4a): each garment is a smoothed body grown by its ease,
# cut where it ends and displaced into folds (compression rings at elbows and knees, drape from the belt and the
# shoulders, a hem with thickness), so cloth sits over the body with weight instead of painting onto it.
import math
import numpy as np
from sdf_sculpt import (Field, Prim, v3, nrm, frame, sphere, ellipsoid, ell_along, cone, rbox, chain, ellipse_loft,
                        smin, smax, noise, fold_profile, _local)

# ---- bases: the body without its muscles, for clothes to hang on -------------------------------------------------
def bases(g, J):
    S, s, w, fat = J['S'], J['s'], J['w'], J['fat']
    B = {}
    t = Field(g, 'base_torso'); k = 0.07 * s
    t.add(ellipsoid(S(0, 0.02, 0.93), (0.14 * w * s + 0.05 * fat * s, 0.105 * s + 0.045 * fat * s, 0.11 * s)), k)
    t.add(ellipsoid(S(0, 0.0, 1.07), (0.13 * w * s + 0.06 * fat * s, 0.095 * s + 0.06 * fat * s, 0.14 * s)), k)
    t.add(ellipsoid(S(0, 0.01, 1.25), (0.155 * w * s + 0.03 * fat * s, 0.108 * s + 0.025 * fat * s, 0.17 * s)), k)
    t.add(ellipsoid(S(0, 0.004, 1.36), (0.175 * w * s + 0.02 * fat * s, 0.092 * s + 0.02 * fat * s, 0.08 * s)), k)
    for sx in (-1, 1):
        t.add(ellipsoid(S(sx * 0.18 * w, 0.004, 1.38), (0.048 * s * J['mu'], 0.056 * s * J['mu'], 0.058 * s)), 0.06 * s)
    if fat: t.add(ellipsoid(S(0, -0.06 * fat, 1.04), (0.165 * fat * s, 0.155 * fat * s, 0.175 * s * (0.7 + 0.3 * fat))), 0.08 * s)
    t.add(cone(S(0, 0.016, 1.38), S(0, 0.006, 1.5), 0.056 * s, 0.05 * s), 0.05 * s)
    B['torso'] = t
    a = Field(g, 'base_arms')
    for k_ in ('r', 'l'):
        sh, el, wr = J['sh'][k_], J['el'][k_], J['wr'][k_]
        a.add(cone(sh, el, 0.05 * s * J['mu'], 0.038 * s), 0.02 * s); a.add(cone(el, wr, 0.039 * s, 0.026 * s), 0.02 * s)
    B['arms'] = a
    l = Field(g, 'base_legs')
    l.add(ellipsoid(S(0, 0.025, 0.92), (0.145 * w * s + 0.05 * fat * s, 0.11 * s + 0.045 * fat * s, 0.1 * s)), 0.06 * s)
    for k_ in ('r', 'l'):
        hp, kn, an = J['hipj'][k_], J['knee'][k_], J['ank'][k_]
        l.add(cone(hp, kn, (0.082 + 0.03 * fat) * s, 0.053 * s), 0.04 * s); l.add(cone(kn, an, 0.05 * s, 0.032 * s), 0.02 * s)
        l.add(ell_along(kn, an, 0.27, (0.04 * s, 0.042 * s), 0.1 * s, off=v3((0, 0.028 * s, 0))), 0.03 * s)
    B['legs'] = l
    return B

def grown(base, name, ease):
    f = base.copy(name); f.a -= np.float32(ease); return f

def shell(f, th):
    f.a = (np.abs(f.a) - np.float32(th / 2)); return f

# ---- regions -------------------------------------------------------------------------------------------------------
def everywhere(g): return (g.lo, g.lo + v3(g.n) * g.vox)

def halfspace(p, n, g):
    """Negative where (x - p) . n < 0. Cutting with it removes the side n points away from... use keep()."""
    p, n = v3(p), nrm(n)
    return Prim(lambda x, y, z: (x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2], *everywhere(g))

def keep(f, p, n, k=0.0):
    """Keep the side of the plane through p that n points to."""
    f.clip(halfspace(p, -v3(n), f.g), k); return f

def cut_beyond(f, a, b, r, s):
    """Remove everything past b along a->b, within radius r of the limb (a sleeve end, a trouser leg's end)."""
    a, b = v3(a), v3(b); u = nrm(b - a); R = frame(u)
    f.sub(rbox(b + u * r, (r, r, r), R), 0.0); return f

def front_opening(f, J, half, y0=-0.0, z_lo=None, z_hi=None, k=0.0):
    """Open a garment down the front: remove |x| < half(z) on the front half (y < y0). half: z -> metres."""
    g = f.g; s = J['s']
    def fn(x, y, z):
        h = half(z); return np.maximum(np.abs(x) - h, y - y0)
    lo, hi = everywhere(g)
    if z_lo is not None: lo = v3((lo[0], lo[1], z_lo))
    if z_hi is not None: hi = v3((hi[0], hi[1], z_hi))
    f.sub(Prim(fn, lo, hi), k); return f

# ---- folds ---------------------------------------------------------------------------------------------------------
def limb_folds(f, a, b, amp, rings, env, r_max, twist=1.6, seed=0, noise_amt=2.2, inner=None):
    """Compression folds along a limb a->b: irregular, diagonal rings; env(t) shapes the amplitude along it (t 0..1);
    inner (a direction) puts most of them on that side (the inside of an elbow, the back of a knee)."""
    a, b = v3(a), v3(b); L = float(np.linalg.norm(b - a)); R = frame(b - a, inner if inner is not None else (1, 0, 0))
    def fn(x, y, z):
        lx, ly, lz = _local(x, y, z, a, R); t = lz / L; ang = np.arctan2(ly, lx)
        ph = 2 * math.pi * rings * t + twist * np.sin(ang + seed) + noise_amt * noise(x, y, z, 5.0 / L, seed)
        rad = np.sqrt(lx * lx + ly * ly); w = np.clip((r_max - rad) / (0.3 * r_max), 0, 1)
        side = 0.35 + 0.65 * (0.5 + 0.5 * np.cos(ang)) if inner is not None else 1.0
        vary = np.clip(0.55 + 0.8 * noise(x, y, z, 3.0 / L, seed + 17), 0.1, 1.0)
        return -amp * env(np.clip(t, 0, 1)) * w * side * vary * fold_profile(np.sin(ph))
    f.disp(fn, (np.minimum(a, b) - r_max, np.maximum(a, b) + r_max)); return f

def drape_folds(f, cx, cy, z_top, z_bot, n, amp, env, seed=0, warp=0.9, r_min=0.0):
    """Vertical folds round the body's axis (a coat's skirt, a shirt bloused over its belt): env(t), t 0 at z_top."""
    g = f.g
    def fn(x, y, z):
        ang = np.arctan2(x - cx, -(y - cy)); t = np.clip((z_top - z) / (z_top - z_bot), 0, 1)
        ph = n * ang + warp * noise(x, y, z, 6.0, seed) * 2.0 + 0.6 * np.sin(ang * 2.3 + seed)
        return -amp * env(t) * fold_profile(np.sin(ph))
    lo, hi = everywhere(g); f.disp(fn, (v3((lo[0], lo[1], z_bot - 0.02)), v3((hi[0], hi[1], z_top + 0.02)))); return f

def band_folds(f, z0, z1, amp, n, seed=0):
    """Horizontal ripples (a sash's wraps, a boot's slouch)."""
    lo, hi = everywhere(f.g)
    def fn(x, y, z):
        ang = np.arctan2(x, -y); ph = 2 * math.pi * n * (z - z0) / (z1 - z0) + ang + 0.6 * np.sin(ang * 2 + seed) + 0.7 * noise(x, y, z, 12.0, seed)
        return -amp * fold_profile(np.sin(ph))
    f.disp(fn, (v3((lo[0], lo[1], z0)), v3((hi[0], hi[1], z1)))); return f

def bump(t, c, wdt): return np.exp(-((t - c) / wdt) ** 2)

# ---- garments ------------------------------------------------------------------------------------------------------
def shirt(F, B, J, name='shirt', sleeves='long', ease=0.012, tuck=True, neck='v', puff=0.0, cuff_at=0.92, seed=1):
    s = J['s']; g = B['torso'].g
    f = grown(B['torso'], name, ease * s)
    if sleeves != 'none':
        sl = Field(g, 'tmp')
        for k in ('r', 'l'):
            sh, el, wr = J['sh'][k], J['el'][k], J['wr'][k]
            r_up = 0.058 * s * J['mu'] + puff * s
            sl.add(cone(sh, el, r_up, 0.048 * s + puff * 0.7 * s), 0.03 * s)
            if sleeves in ('long', 'puff'):
                end = el + (wr - el) * cuff_at
                sl.add(cone(el, end, 0.048 * s + puff * 0.7 * s, (0.04 + puff * 0.9) * s), 0.02 * s)
                if puff: sl.add(cone(end - nrm(wr - el) * 0.03 * s, end, 0.036 * s, 0.034 * s), 0.01 * s)     # gathered cuff
                cut_beyond(sl, el, end, 0.12 * s, s)
            else:
                cut_beyond(sl, sh, sh + (el - sh) * 0.55, 0.12 * s, s)
        f.merge(sl, 0.03 * s)
        for k in ('r', 'l'):
            sh, el, wr = J['sh'][k], J['el'][k], J['wr'][k]
            inner = nrm(wr - el - (el - sh) * 0.0); limb_folds(f, sh, el, 0.004 * s + puff * 0.12 * s, 2.5, lambda t: 0.25 + 0.75 * bump(t, 0.95, 0.25), 0.11 * s, seed=seed + (k == 'l'), inner=v3((0, -1, 0)))
            if sleeves in ('long', 'puff'):
                limb_folds(f, el, wr, 0.0045 * s + puff * 0.15 * s, 3.0, lambda t: bump(t, 0.05, 0.22) + 0.7 * bump(t, cuff_at - 0.1, 0.14), 0.11 * s, seed=seed + 3, inner=v3((0, -1, 0)))
    # blousing over the waist, and the pull from the shoulders
    drape_folds(f, 0, 0.01 * s, J['chest'], J['waist'] - 0.04 * s, 9, 0.006 * s, lambda t: t ** 1.5, seed=seed)
    if tuck: keep(f, (0, 0, J['waist'] - 0.07 * s), (0, 0, 1))
    if neck == 'v':
        front_opening(f, J, lambda z: np.clip((z - (J['chest'] - 0.04 * s)) * 0.55, 0, None), y0=-0.03 * s, z_lo=J['chest'] - 0.05 * s, k=0.006 * s)
    f.sub(cone(J['neck'] - v3((0, 0, 0.02 * s)), J['neck'] + v3((0, 0, 0.3 * s)), 0.064 * s, 0.07 * s), 0.01 * s)
    F[name] = f; return f

def trousers(F, B, J, name='trousers', ease=0.012, baggy=0.0, end=0.85, roll=False, seed=2):
    s = J['s']; f = grown(B['legs'], name, (ease + baggy * 0.5) * s)
    if baggy:
        for k in ('r', 'l'):
            hp, kn, an = J['hipj'][k], J['knee'][k], J['ank'][k]
            f.add(cone(hp + v3((hp[0] * 0.25, 0, -0.04 * s)), kn + v3((kn[0] * 0.12, 0, 0)), (0.08 + 0.03 * J['fat']) * s + baggy * s, 0.055 * s + baggy * s), 0.015 * s)
            f.add(cone(kn + v3((kn[0] * 0.12, 0, 0)), kn + (an - kn) * end + v3((kn[0] * 0.15, 0, 0)), 0.055 * s + baggy * s, 0.05 * s + baggy * 1.3 * s), 0.015 * s)
    keep(f, (0, 0, J['waist'] + 0.02 * s), (0, 0, -1))
    for k in ('r', 'l'):
        hp, kn, an = J['hipj'][k], J['knee'][k], J['ank'][k]; stop = kn + (an - kn) * end
        cut_beyond(f, kn, stop, 0.14 * s, s)
        if roll:   # a rolled cuff: a thick turned band at the end
            u = nrm(an - kn); f.add(cone(stop - u * 0.045 * s, stop - u * 0.004 * s, 0.062 * s + baggy * 1.3 * s, 0.064 * s + baggy * 1.3 * s), 0.006 * s)
        limb_folds(f, hp, kn, 0.004 * s + baggy * 0.2 * s, 2.5, lambda t: 0.2 + bump(t, 0.95, 0.18) + 0.5 * bump(t, 0.05, 0.12), 0.16 * s, seed=seed + (k == 'l'), inner=v3((0, 1, 0)))
        limb_folds(f, kn, an, 0.005 * s + baggy * 0.25 * s, 3, lambda t: bump(t, 0.06, 0.2) + bump(t, end - 0.08, 0.25), 0.13 * s, seed=seed + 5)
    F[name] = f; return f

def vest(F, B, J, name='vest', ease=0.03, th=0.017, open_w=0.05, bottom=None, seed=3):
    s = J['s']; f = grown(B['torso'], name, ease * s)
    drape_folds(f, 0, 0.0, J['chest'], J['waist'], 5, 0.004 * s, lambda t: t, seed=seed)
    shell(f, th * s)
    keep(f, (0, 0, bottom if bottom is not None else J['waist'] + 0.025 * s), (0, 0, 1))
    for k in ('r', 'l'):   # armholes
        sh, el = J['sh'][k], J['el'][k]; f.sub(cone(sh - (el - sh) * 0.5, el, 0.085 * s, 0.06 * s), 0.008 * s)
    f.sub(cone(J['neck'] - v3((0, 0, 0.02 * s)), J['neck'] + v3((0, 0, 0.3 * s)), 0.07 * s, 0.08 * s), 0.008 * s)
    front_opening(f, J, lambda z: open_w * s + np.clip((J['chest'] + 0.12 * s - z) * 0.25, 0, None) * (z > J['chest']) * 0 +
                  np.clip((z - J['chest']) * 0.6, 0, None), y0=0.0, k=0.004 * s)
    F[name] = f; return f

def band(F, B, J, name, z, hw, ease, folds=0.0, n=3, seed=4):
    """A belt or a sash: the waist grown by ease, kept between z +- hw."""
    s = J['s']; f = grown(B['torso'], name, ease * s); f.merge(grown(B['legs'], 'x', ease * s), 0.04 * s)
    f.clip(Prim(lambda x, y, zz: np.abs(zz - z) - hw, *everywhere(f.g)), 0.008 * s)
    if folds: band_folds(f, z - hw - 0.01, z + hw + 0.01, folds, n, seed)
    F[name] = f; return f

def sash(F, B, J, name='sash', side=1, seed=5):
    s = J['s']; z = J['waist'] - 0.03 * s
    f = band(F, B, J, name, z, 0.045 * s, 0.026 * s, folds=0.004 * s, n=1.6, seed=seed)
    # the knot and two tails hanging with folds
    sx = side; rx = 0.14 * J['w'] * s + 0.06 * J['fat'] * s
    kp = v3((sx * rx * 0.75, -0.085 * s - 0.07 * J['fat'] * s, z))
    f.add(ellipsoid(kp, (0.035 * s, 0.03 * s, 0.032 * s)), 0.01 * s)
    for i, (dx, L, w) in enumerate(((0.02, 0.27, 0.05), (0.07, 0.21, 0.042))):
        pts = [kp + v3((sx * dx * s * t, -0.006 * s * math.sin(t * 3), -L * s * t)) for t in (0, 0.33, 0.66, 1.0)]
        for a, b in zip(pts, pts[1:]):
            R = frame(b - a, (1, 0.6, 0)); mid = (a + b) / 2
            f.add(rbox(mid, (w * s * 0.5, 0.008 * s, float(np.linalg.norm(b - a)) / 2 + 0.006 * s), R, rad=0.006 * s), 0.012 * s)
    lo = kp - v3((0.08, 0.05, 0.3)) * s; hi = kp + v3((0.12 * 1, 0.05, 0.03)) * s
    lo, hi = np.minimum(lo, hi), np.maximum(lo, hi)
    def tail_folds(x, y, zz):
        return -0.005 * s * fold_profile(np.sin((x - kp[0]) / s * 160 + 1.5 * noise(x, y, zz, 20, seed)))
    f.disp(tail_folds, (v3((min(lo[0], hi[0]) - 0.1 * s, lo[1], lo[2])), v3((max(lo[0], hi[0]) + 0.1 * s, hi[1], z - 0.06 * s))))
    return f

def belt(F, B, J, name='belt', z=None, buckle='buckle'):
    s = J['s']; z = z if z is not None else J['waist'] - 0.035 * s
    f = band(F, B, J, name, z, 0.021 * s, 0.026 * s)
    yf = -(0.105 + 0.075 * J['fat']) * s - 0.02 * s
    m = Field(f.g, buckle)
    m.add(rbox(v3((0, yf, z)), (0.034 * s, 0.009 * s, 0.03 * s), rad=0.006 * s))
    m.sub(rbox(v3((0, yf - 0.01 * s, z)), (0.02 * s, 0.02 * s, 0.017 * s), rad=0.003 * s))
    F[buckle] = m; return f

def boots(F, B, J, name='boots', top=0.36, cuff=False, slouch=0.006, seed=6):
    s = J['s']; f = Field(B['legs'].g, name)
    for k in ('r', 'l'):
        kn, an = J['knee'][k], J['ank'][k]; u = nrm(kn - an); topp = an + u * (top * s - an[2])
        f.add(cone(an - u * 0.03 * s, topp, 0.045 * s, 0.056 * s), 0.02 * s)
        f.add(ell_along(an, topp, 0.5, (0.05 * s, 0.054 * s), 0.13 * s, off=v3((0, 0.012 * s, 0))), 0.03 * s)   # over the calf
        x, y = an[0], an[1]
        f.add(ellipsoid(v3((x, y + 0.03 * s, 0.045 * s)), (0.042 * s, 0.05 * s, 0.05 * s)), 0.02 * s)
        f.add(rbox(v3((x, y - 0.06 * s, 0.045 * s)), (0.045 * s, 0.085 * s, 0.042 * s), rad=0.03 * s), 0.03 * s)
        f.add(ellipsoid(v3((x, y - 0.14 * s, 0.035 * s)), (0.044 * s, 0.035 * s, 0.032 * s)), 0.02 * s)
        if cuff:
            f.add(cone(topp - u * 0.01 * s, topp + u * 0.07 * s, 0.062 * s, 0.078 * s), 0.008 * s)
            f.sub(cone(topp + u * 0.01 * s, topp + u * 0.1 * s, 0.052 * s, 0.068 * s), 0.004 * s)
        limb_folds(f, an, topp, slouch * s, 4.5, lambda t: bump(t, 0.25, 0.25) + 0.4, 0.1 * s, twist=2.2, seed=seed + (k == 'l'))
    keep(f, (0, 0, 0.012 * s), (0, 0, 1))
    so = Field(f.g, 'soles')
    for k in ('r', 'l'):
        x, y = J['ank'][k][0], J['ank'][k][1]
        so.add(rbox(v3((x, y - 0.045 * s, 0.008 * s)), (0.05 * s, 0.13 * s, 0.009 * s), rad=0.007 * s))
        so.add(rbox(v3((x, y + 0.04 * s, 0.022 * s)), (0.04 * s, 0.04 * s, 0.02 * s), rad=0.006 * s))     # heel block
    F[name] = f; F['soles'] = so; return f

def coat(F, B, J, name='coat', hem=0.15, ease=0.03, th=0.014, flare=1.0, open_top=0.03, open_bot=0.16, folds=9,
         fold_amp=0.016, sleeves=True, cuffs=True, lapels=True, seed=7, sleeve_scale=1.0, sleeve_long=0.0):
    """A long coat: the torso grown, a flared skirt below the waist, a shell with a hem's thickness, open down the
    front, folds deepening to the hem; heavy sleeves with turned-back cuffs."""
    s, w, fat = J['s'], J['w'], J['fat']; g = B['torso'].g
    f = grown(B['torso'], name, ease * s)
    zw = J['waist']; zh = hem * s
    rows = [(J['chest'], 0.16 * w * s + 0.03 * fat * s, 0.115 * s + 0.03 * fat * s, 0.01 * s),
            (zw, (0.15 * w + 0.07 * fat) * s, (0.115 + 0.1 * fat) * s, 0.0 - 0.02 * fat * s),
            (J['hip'], (0.175 * w + 0.07 * fat) * s, (0.13 + 0.08 * fat) * s, 0.01 * s)]
    for i in range(1, 5):
        t = i / 4; z = J['hip'] + (zh - 0.04 * s - J['hip']) * t
        rows.append((z, (0.175 * w + 0.07 * fat + 0.13 * flare * t) * s, (0.13 + 0.08 * fat + 0.08 * flare * t) * s, (0.01 + 0.03 * flare * t) * s))
    lo, hi = everywhere(g)
    sk = ellipse_loft(rows, (v3((lo[0], lo[1], zh - 0.06 * s)), v3((hi[0], hi[1], J['chest'] + 0.01))))
    f.add(sk, 0.06 * s)
    drape_folds(f, 0, 0.03 * s, J['hip'] + 0.05 * s, zh, folds, fold_amp * s, lambda t: 0.2 + 0.8 * t, seed=seed, warp=0.7)
    drape_folds(f, 0, 0.0, J['chest'], J['hip'], 5, 0.004 * s, lambda t: t, seed=seed + 1)
    shell(f, th * s)
    if sleeves:
        sl = Field(g, 'tmp')
        for k in ('r', 'l'):
            sh, el, wr = J['sh'][k], J['el'][k], J['wr'][k]; u = nrm(wr - el); end = wr - u * (0.035 - sleeve_long) * s; q = sleeve_scale
            sl.add(cone(sh + (el - sh) * 0.06, el, 0.058 * s * J['mu'] * q, 0.054 * s * q), 0.04 * s); sl.add(cone(el, end, 0.054 * s * q, 0.05 * s * q), 0.02 * s)
            if cuffs: sl.add(cone(end - u * 0.075 * s, end, 0.064 * s * q, 0.07 * s * q), 0.006 * s)
            cut_beyond(sl, el, end, 0.13 * s, s)
            sl.sub(cone(end - u * 0.03 * s, end + u * 0.05 * s, 0.045 * s * q, 0.05 * s * q), 0.004 * s)     # the opening
            limb_folds(sl, sh, el, 0.008 * s, 4, lambda t: 0.3 + bump(t, 0.95, 0.2), 0.12 * s, seed=seed + 2 + (k == 'l'))
            limb_folds(sl, el, end, 0.008 * s, 4, lambda t: bump(t, 0.05, 0.25) + 0.3, 0.12 * s, seed=seed + 4)
        f.merge(sl, 0.02 * s)
    # neck, hem, front
    f.sub(cone(J['neck'] - v3((0, 0, 0.03 * s)), J['neck'] + v3((0, 0, 0.3 * s)), 0.07 * s, 0.075 * s), 0.008 * s)
    def hem_wave(x, y, z):
        ang = np.arctan2(x, -y); return (zh + 0.025 * s * np.sin(ang * 3 + seed) + 0.015 * s * noise(x, y, z, 8, seed)) - z
    f.clip(Prim(hem_wave, *everywhere(g)), 0.004 * s)
    zc = J['chest']
    front_opening(f, J, lambda z: (open_top + (open_bot - open_top) * np.clip((zc - z) / (zc - zh), 0, 1) ** 0.7) * s +
                  np.clip((z - zc) * 0.5, 0, None), y0=-0.02 * s, z_hi=J['neck'][2] + 0.1 * s, k=0.004 * s)
    if lapels:
        for sx in (-1, 1):
            a = v3((sx * 0.05 * s, -(0.11 + 0.03 * fat) * s, J['neck'][2] - 0.02 * s)); b = v3((sx * (0.07 + 0.02 * fat) * s, -(0.13 + 0.06 * fat) * s, zc - 0.08 * s))
            R = frame(b - a, (sx, -0.6, 0)); f.add(rbox((a + b) / 2 + v3((sx * 0.02 * s, 0, 0)), (0.035 * s, 0.006 * s, float(np.linalg.norm(b - a)) / 2), R, rad=0.005 * s), 0.008 * s)
        f.add(cone(J['neck'] + v3((0, 0.05 * s, -0.01 * s)), J['neck'] + v3((0, 0.06 * s, 0.05 * s)), 0.07 * s, 0.075 * s), 0.02 * s)   # stand-up collar, back
        f.sub(cone(J['neck'] + v3((0, 0.0, -0.03 * s)), J['neck'] + v3((0, 0.0, 0.1 * s)), 0.06 * s, 0.062 * s), 0.004 * s)
    F[name] = f; return f

# ---- heads ---------------------------------------------------------------------------------------------------------
def hair_spiky(F, J, name='hair', n=13, length=1.0, seed=8):
    hz, u = J['hz'], J['hu']; f = Field(F['skin'].g, name); s = J['s']
    def H(x, y, z): return v3((x * u, y * u, hz + z * u))
    f.add(ellipsoid(H(0, 0.12, 0.2), (1.0 * u, 1.13 * u, 1.02 * u)), 0.1 * u)
    keep(f, H(0, 0, 0.22), (0, -0.55, 1))
    rng = np.random.default_rng(seed)
    for i in range(n):           # locks sweeping up and back, curling at the tips
        a = -2.4 + 4.8 * i / (n - 1) + rng.uniform(-0.15, 0.15); el = 0.35 + 0.4 * (1 - abs(a) / 2.4) + rng.uniform(-0.1, 0.1)
        dirv = nrm(v3((math.sin(a), -math.cos(a) * 0.9 + 0.3, 0.6)))
        b = H(0, 0.1, 0.25) + dirv * 0.95 * u
        L = (0.55 + rng.uniform(0, 0.25)) * u * length
        p1 = b + nrm(dirv + v3((0, 0.4, 0.5))) * L * 0.5; p2 = p1 + nrm(dirv + v3((0, 0.9, -0.1))) * L * 0.6
        f.add(chain([b, p1, p2], [0.32 * u, 0.18 * u, 0.02 * u]), 0.1 * u)
    for i in range(5):           # a fringe over the brow
        x = (i - 2) * 0.26; b = H(x, -0.75, 0.62)
        f.add(chain([b, b + v3((x * 0.2 * u, -0.25 * u, -0.25 * u)), b + v3((x * 0.35 * u, -0.3 * u, -0.48 * u))], [0.17 * u, 0.1 * u, 0.015 * u]), 0.06 * u)
    def strands(x, y, z):
        return -0.012 * u / 0.1 * 0.1 * fold_profile(np.sin(np.arctan2(x, -y) * 26 + 2 * noise(x, y, z, 30 / s, seed)))
    f.disp(strands, (H(-1.4, -1.4, -0.4), H(1.4, 1.6, 1.8)))
    F[name] = f; return f

def bandana(F, J, name='bandana', tails=True, seed=9):
    """A cloth tied over the skull: a shell that hugs the crown, a band at the brow, a knot and tails at the back."""
    hz, u = J['hz'], J['hu']; f = Field(F['skin'].g, name); s = J['s']
    def H(x, y, z): return v3((x * u, y * u, hz + z * u))
    f.add(ellipsoid(H(0, 0.1, 0.18), (1.03 * u, 1.15 * u, 1.05 * u)), 0.1 * u)
    keep(f, H(0, 0, 0.32), (0, -0.75, 1), k=0.03 * u)
    kp = H(0, 1.2, 0.05); f.add(ellipsoid(kp, (0.2 * u, 0.15 * u, 0.15 * u)), 0.08 * u)
    if tails:
        for sx in (-1, 1):
            a, b, c = kp, kp + v3((sx * 0.22 * u, 0.25 * u, -0.45 * u)), kp + v3((sx * 0.3 * u, 0.4 * u, -1.0 * u))
            for p, q in ((a, b), (b, c)):
                R = frame(q - p, (1, 0, 0)); f.add(rbox((p + q) / 2, (0.16 * u, 0.035 * u, float(np.linalg.norm(q - p)) / 2), R, rad=0.03 * u), 0.05 * u)
    def folds(x, y, z):
        return -0.03 * u * fold_profile(np.sin((x / u) * 4.5 + (y / u) * 1.5 + 2.2 * noise(x, y, z, 12 / s, seed)))
    f.disp(folds, (H(-1.4, -1.4, -1.3), H(1.4, 1.8, 1.4)))
    F[name] = f
    fr = Field(F['skin'].g, 'hair')   # locks escaping under it at the brow and the sides
    fr.add(chain([H(0.3, -0.86, 0.62), H(0.48, -0.96, 0.45), H(0.6, -0.92, 0.3)], [0.13 * u, 0.09 * u, 0.02 * u]), 0.06 * u)   # two locks escaping at the brow
    fr.add(chain([H(-0.2, -0.9, 0.62), H(-0.32, -0.98, 0.48), H(-0.45, -0.95, 0.36)], [0.11 * u, 0.08 * u, 0.02 * u]), 0.06 * u)
    def strands(x, y, z): return -0.02 * u * fold_profile(np.sin((x / u) * 14 + (z / u) * 5 + 2 * noise(x, y, z, 40 / s, seed)))
    fr.disp(strands, (H(-1.2, -1.3, -0.6), H(1.2, 1.2, 0.8)))
    for sx in (-1, 1): fr.add(chain([H(sx * 0.86, 0.15, 0.3), H(sx * 0.96, 0.25, -0.05), H(sx * 0.9, 0.4, -0.35)], [0.17 * u, 0.13 * u, 0.03 * u]), 0.06 * u)
    fr.add(ellipsoid(H(0, 0.85, -0.3), (0.7 * u, 0.3 * u, 0.4 * u)), 0.1 * u)    # the nape
    F['hair'] = fr; return f

def beard(F, J, name='beard', size=1.0, braids=0, seed=10):
    hz, u = J['hz'], J['hu']; f = Field(F['skin'].g, name)
    def H(x, y, z): return v3((x * u, y * u, hz + z * u))
    rng = np.random.default_rng(seed)
    for sx in (-1, 1):  # sideburns down the jaw
        f.add(chain([H(sx * 0.86, 0.1, 0.0), H(sx * 0.72, -0.25, -0.55), H(sx * 0.45, -0.66, -0.95)], [0.17 * u, 0.2 * u, 0.25 * u]), 0.1 * u)
    f.add(ellipsoid(H(0, -0.75, -1.0), (0.55 * u, 0.32 * u, 0.4 * u)), 0.12 * u)
    for i in range(9):     # locks hanging from the chin, curling forward
        x = (i - 4) * 0.13; b = H(x, -0.8, -1.05); L = (0.9 + 0.3 * rng.random()) * size * (1 - abs(x) * 0.6)
        p1 = b + v3((x * 0.15 * u, -0.25 * u, -0.6 * L * u)); p2 = p1 + v3((x * 0.2 * u, 0.05 * u, -0.6 * L * u))
        f.add(chain([b, p1, p2], [0.22 * u, 0.17 * u, 0.04 * u]), 0.08 * u)
    for i in range(braids):
        x = (i - (braids - 1) / 2) * 0.35; b = H(x, -0.85, -1.4 - 0.5 * size)
        for j in range(6):
            f.add(ellipsoid(b + v3((0, 0.02 * u * j, -0.17 * u * j)), (0.09 * u, 0.08 * u, 0.1 * u)), 0.02 * u)
    m = H(0, -1.0, -0.44)   # moustache
    for sx in (-1, 1): f.add(chain([m, m + v3((sx * 0.3 * u, 0.02 * u, -0.08 * u)), m + v3((sx * 0.55 * u, 0.12 * u, -0.3 * u))], [0.1 * u, 0.085 * u, 0.02 * u]), 0.04 * u)
    def strands(x, y, z):
        return -0.03 * u * fold_profile(np.sin(x / u * 9 + 1.5 * noise(x, y, z, 30, seed)))
    f.disp(strands, (H(-1.2, -1.6, -3.5), H(1.2, 0.5, 0.2)))
    F[name] = f; return f
