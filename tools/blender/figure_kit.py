# Finished boss figures (docs/bosses/figure-method.md): the shared way to sculpt a body that reads as a figure from a
# shipped game and not as a stack of primitives. Built on tools/blender/toon.py's Body (the rig's rest pose: shoulders,
# elbows, fists, hips, knees, ankles; the same skeleton js/rig.js drives) and sdf_sculpt's fields, it replaces the
# plain masses the figure judges kept naming (passes 434, 435: "a boxy chest, column limbs, stump feet", "faceted
# slabs") with:
#   - anatomy: a torso of ribcage, pecs, belly, pelvis, traps and lats (a V, not a box); limbs of muscle bellies on a
#     tapering core (deltoid, biceps, triceps, forearm swell to a flat wrist; quads, hamstrings, a calf, a thin ankle);
#   - hands that grip: a back of hand, four curled fingers round the handle and a thumb over them;
#   - boots with a heel, an arch, a toe and a sole, their shafts following the calf;
#   - cloth: a garment is the body grown by a pad (so it inherits the anatomy), with drape folds that start at a hang
#     line and widen to the hem, compression folds at a bent joint, a hem that waves and has a lip;
#   - shading: every sculpted piece keeps its smooth high-resolution surface as the source of its normals, so the game's
#     cel bands and fold-ink follow the sculpt and not the decimated triangles (FigureRig.bake).
# Units: metres, Blender space (x the figure's left, y back, z up; it faces -y), as toon.py.
import math
import numpy as np
import bpy
from sdf_sculpt import Field, Prim, v3, nrm, frame, sphere, ellipsoid, ell_along, cone, rbox, chain, ellipse_loft, noise, fold_profile, smin
from toon import lerp
import toon_rig
from toon_rig import Rig

# ---- anatomy ----------------------------------------------------------------------------------------------------------
def section_loft(rows, box):
    """A body of horizontal superellipses: rows [(z, rx, ry_front, ry_back, cy, n)] bottom to top, curved through by
    Catmull-Rom (toon.smooth_rows). n = 2 is an ellipse; above 2 the section squares off into planes (a chest's front, a
    back's flat between the blades) with rounded corners, which is what an ellipse loft can never give: the judges'
    "barrel torso" is a body of round sections. Distance is the section's norm over its gradient (good near the surface)."""
    from toon import smooth_rows
    rows = smooth_rows(sorted(rows, key=lambda r: r[0])); zs = np.array([r[0] for r in rows])
    cols = [np.array([r[i] for r in rows]) for i in range(1, 6)]
    def f(x, y, z):
        zc = np.clip(z, zs[0], zs[-1]); rx, rf, rb, cy, n = (np.interp(zc, zs, c) for c in cols)
        ly = y - cy; ry = np.where(ly < 0, rf, rb)
        ax, ay = np.abs(x) / rx + 1e-9, np.abs(ly) / ry + 1e-9
        k = (ax ** n + ay ** n) ** (1.0 / n)
        kk = k ** (1.0 - n); gx, gy = ax ** (n - 1) * kk / rx, ay ** (n - 1) * kk / ry
        d = (k - 1.0) / np.maximum(np.sqrt(gx * gx + gy * gy), 1e-6)
        return np.maximum(d, np.maximum(zs[0] - z, z - zs[-1]))
    return Prim(f, *box)

def torso(B, f, pad=0.0, chest=1.0, waist=1.0, hips=1.0, traps=1.0, pecs=1.0, lats=1.0, belly=0.0, top=None, bottom=None):
    """A torso grown by `pad` (a garment over it). Pass 452: a loft of shaped sections, not a stack of ellipsoids (the
    judges' "barrel torso", passes 442-448): a pelvis wide at the hip bones with the seat behind, a waist that really
    pinches (narrower and shallower than both), a ribcage that widens to the chest, the chest's front a plane (a squared
    section) with a pec shelf under it, the back flat between the shoulder blades, and the top falling from the shoulder
    to the neck. belly > 0 adds a paunch low in front (a king's, a brute's). Arms are separate fields (arm())."""
    h, P = B.h, B.P; d = P.get('depth', 0.72); p = pad
    cw, ww, hw = P.get('chest', 0.14) * h * chest, P.get('waist', 0.11) * h * waist, P.get('hips', 0.12) * h * hips
    zt, zh = B.sh_z, B.hip; L = zt - zh
    rows = [(-0.36, hw * 0.2, hw * d * 0.2, hw * d * 0.2, 0.0, 2.0),          # closed under the crotch
            (-0.24, hw * 0.66, hw * d * 0.52, hw * d * 0.66, 0.0, 2.0),        # the crotch
            (-0.1, hw * 0.96, hw * d * 0.7, hw * d * 1.02, 0.004 * h, 2.1),    # the hips, the seat behind
            (0.08, hw * 0.94, hw * d * 0.74, hw * d * 0.8, 0.0, 2.15),         # the hip bones
            (0.3, ww * 0.94, ww * d * 0.86, ww * d * 0.72, 0.002 * h, 2.0),    # the waist: narrower and shallower (pass 511: a slimmer taper)
            (0.52, cw * 0.8, cw * d * 0.8, cw * d * 0.74, -0.002 * h, 2.15),   # the lower ribs
            (0.74, cw * 0.94, cw * d * 0.86, cw * d * 0.8, -0.004 * h, 2.45),  # the chest: a plane in front
            (0.9, cw * 0.9, cw * d * 0.76, cw * d * 0.8, 0.0, 2.35),           # under the arms, the blades behind
            (1.0, cw * 0.66, cw * d * 0.56, cw * d * 0.68, 0.004 * h, 2.1),     # the top of the shoulders: narrow, so the traps slope (pass 461)
            (1.08, cw * 0.36, cw * d * 0.4, cw * d * 0.46, 0.006 * h, 2.0)]    # the neck's base
    rows = [(zh + t * L, rx + p, rf + p, rb + p, cy, n) for t, rx, rf, rb, cy, n in rows]
    g = Field(f.g, 'tmp')
    g.add(section_loft(rows, (v3((-h, -h, rows[0][0] - 0.02)), v3((h, h, rows[-1][0] + 0.02)))))
    zc = zh + L * 0.74; yf = -cw * d * 0.9 - 0.004 * h
    for s in (-1, 1):
        g.add(ellipsoid((s * cw * 0.42, yf + 0.024 * h, zc - 0.02 * h), (cw * 0.42 + p, 0.026 * h * pecs + p, 0.05 * h + p),
                        frame((0, 0, 1), (1, 0, -0.25 * s))), 0.03 * h)                                                   # a pec: its lower edge a shelf
        g.add(ellipsoid((s * cw * 0.5, cw * d * 0.62, zh + L * 0.82), (cw * 0.34 + p, 0.03 * h + p, 0.075 * h + p)), 0.04 * h)   # a shoulder blade
        g.add(ell_along(v3((s * cw * 0.9, 0.012 * h, zt - 0.1 * h)), v3((s * ww * 0.9, 0.006 * h, zh + L * 0.34)), 0.42,
                        (0.026 * h * lats + p, 0.034 * h * lats + p), L * 0.3, off=(0, 0.01 * h, 0)), 0.05 * h)          # a lat: the back's V
        g.add(chain([v3((s * 0.03 * h, 0.016 * h, zt + 0.04 * h)), v3((s * cw * 0.5, 0.016 * h, zt + 0.004 * h)), B.sh['r' if s < 0 else 'l'] * v3((0.88, 1, 1)) + v3((0, 0.008 * h, -0.004 * h))],
                    [0.022 * h * traps + p, 0.026 * h * traps + p, 0.024 * h * traps + p], 0.015 * h), 0.04 * h)        # a trap: the slope from neck to shoulder
    if belly:
        g.add(ellipsoid((0, -ww * d * 0.5, zh + L * 0.22), (ww * (0.8 + 0.3 * belly) + p, ww * d * (0.55 + 0.45 * belly) + p, L * (0.2 + 0.08 * belly) + p)), 0.06 * h)   # a paunch, low
    if top is not None: g.clip(Prim(lambda x, y, z: z - top, v3((-9, -9, -9)), v3((9, 9, 9))), 0.004 * h)
    if bottom is not None: g.clip(Prim(lambda x, y, z: bottom - z, v3((-9, -9, -9)), v3((9, 9, 9))), 0.004 * h)
    f.merge(g, 0.0)
    return f

def _side(k): return -1 if k == 'r' else 1

def arm(B, f, k, pad=0.0, upper=True, fore=True, to=1.0, bulk=1.0, delt=1.0):
    """An arm of muscle bellies on a tapering core, grown by `pad`: deltoid cap, biceps and triceps, a narrow elbow, the
    forearm's swell below the elbow on the outer front, a flat wrist. to < 1 stops the forearm short (a sleeve to a cuff)."""
    h = B.h; s = _side(k); sh, el, fs = B.sh[k], B.arms[k]['el'], B.arms[k]['fist']
    L = B.P.get('limb', 1.0) * bulk; Fo = B.P.get('fore', 1.0) * bulk; p = pad
    fdir = nrm(fs - el); wr = fs - fdir * 0.06 * h / 1.7 * B.P.get('hand', 1.0)
    out = v3((s, 0, 0)); fwd = v3((0, -1, 0))
    if upper:
        top = sh - v3((0, 0, 0.03 * h))
        f.add(cone(top, el, 0.032 * h * L + p, 0.025 * h * L + p), 0.02 * h)
        f.add(ellipsoid(sh + out * 0.012 * h - v3((0, 0, 0.03 * h)), (0.036 * h * L * delt + p, 0.04 * h * L * delt + p, 0.05 * h * L * delt + p), frame(nrm(sh - el) * 3 + out, (0, 1, 0))), 0.035 * h)   # deltoid: a round cap over the joint, leaning out (pass 461: an ellipsoid along the bone peaked like a horn)   # deltoid: a round cap over the joint, tapering down the outside (a short one peaked like a horn, pass 452)
        f.add(ell_along(sh, el, 0.58, (0.031 * h * L + p, 0.034 * h * L + p), 0.065 * h * L, off=tuple(fwd * 0.011 * h)), 0.025 * h)   # biceps
        f.add(ell_along(sh, el, 0.4, (0.033 * h * L + p, 0.035 * h * L + p), 0.075 * h * L, off=tuple(-fwd * 0.012 * h)), 0.025 * h)  # triceps
    if fore:
        end = lerp(el, wr, to)
        f.add(cone(el, end, 0.023 * h * Fo + p, (0.016 if to >= 1 else 0.02) * h * Fo + p), 0.015 * h)
        if to > 0.25:
            f.add(ell_along(el, wr, 0.24, (0.03 * h * Fo + p, 0.026 * h * Fo + p), 0.06 * h * Fo, off=tuple(out * 0.01 * h + fwd * 0.006 * h)), 0.025 * h)   # the forearm's swell
            if to >= 1:   # (pass 511) a tapered wrist: the forearm narrows into it, no mitten-blob
                w0 = lerp(el, wr, 0.82)
                f.add(cone(w0, wr, 0.017 * h * Fo + p, 0.013 * h * Fo + p), 0.01 * h)
    return f

def leg(B, f, k, pad=0.0, to=1.0, frm=0.0, bulk=1.0):
    """A leg of muscle bellies, grown by `pad`: quads in front, the inner teardrop above the knee, hamstrings behind, a
    knee, a calf high on the back of the shin, a thin ankle. frm..to (0 hip .. 1 ankle) keeps only that run."""
    h = B.h; s = _side(k); L = B.P.get('leg_r', 1.0) * bulk; p = pad
    hp, kn, an = B.hipj[k], B.knee[k], B.ank[k]; fwd = v3((0, -1, 0)); out = v3((s, 0, 0))
    g = Field(f.g, 'tmp')
    g.add(cone(hp, kn, 0.058 * h * L + p, 0.033 * h * L + p))
    g.add(ell_along(hp, kn, 0.45, (0.058 * h * L + p, 0.052 * h * L + p), 0.12 * h * L, off=tuple(fwd * 0.014 * h + out * 0.014 * h)), 0.035 * h)   # quads, sweeping out
    g.add(ell_along(hp, kn, 0.78, (0.03 * h * L + p, 0.03 * h * L + p), 0.06 * h * L, off=tuple(-out * 0.018 * h + fwd * 0.008 * h)), 0.02 * h)  # the inner teardrop
    g.add(ell_along(hp, kn, 0.42, (0.05 * h * L + p, 0.05 * h * L + p), 0.12 * h * L, off=tuple(-fwd * 0.014 * h)), 0.035 * h)   # hamstrings
    g.add(sphere(kn + fwd * 0.006 * h, 0.029 * h * L + p), 0.015 * h)
    g.add(cone(kn, an, 0.024 * h * L + p, 0.014 * h * L + p), 0.02 * h)   # (pass 511) the shin tapers to a thin ankle
    g.add(ell_along(kn, an, 0.27, (0.036 * h * L + p, 0.038 * h * L + p), 0.07 * h * L, off=tuple(-fwd * 0.02 * h + out * 0.005 * h)), 0.03 * h)   # the calf, high and behind (pass 461: a belly, not a sleeve)
    if frm > 0 or to < 1:
        u = nrm(an - hp); a, b = lerp(hp, an, frm), lerp(hp, an, to)
        def cut_(x, y, z):   # (pass 452) frm 0 keeps the thigh running up into the pelvis: no flat stump at the hip
            past = (x - b[0]) * u[0] + (y - b[1]) * u[1] + (z - b[2]) * u[2]
            return np.maximum(-((x - a[0]) * u[0] + (y - a[1]) * u[1] + (z - a[2]) * u[2]), past) if frm > 0 else past
        g.clip(Prim(cut_, v3((-9, -9, -9)), v3((9, 9, 9))), 0.004 * h)
    f.merge(g, 0.03 * h)
    return f

# ---- hands and feet ---------------------------------------------------------------------------------------------------
def grip_hand(B, f, k, size=None, cuff=0.0):
    """A hand closed round a handle along the hand's thumb axis `a` through the fist's centre: the back of the hand along
    the forearm, four fingers curled round the handle from the knuckles to the palm, a thumb wrapped over them.
    cuff > 0 adds a gauntlet's flared cuff over the wrist. Returns (centre, a, fd, palm) like toon.Body.fist."""
    h = B.h; s = (size or B.P.get('hand', 1.0)) * h / 1.7; c = B.arms[k]['fist']; a, fd, palm = B.fist_frame(k)
    R = np.stack([a, fd, palm], 1); B.hs[k] = s
    f.add(rbox(c - palm * 0.026 * s - fd * 0.012 * s, (0.044 * s, 0.04 * s, 0.015 * s), R, rad=0.013 * s), 0.008 * s)   # the back of the hand
    f.add(cone(c - fd * 0.085 * s - palm * 0.01 * s, c - fd * 0.03 * s - palm * 0.02 * s, 0.026 * s, 0.032 * s), 0.014 * s)   # wrist into it
    rf = 0.03 * s
    # (pass 511) a sculpted glove: the knuckles as a row, slimmer fingers tapering to the tips, the palm's heel rounded
    f.add(ellipsoid(c - fd * 0.012 * s - palm * 0.016 * s, (0.036 * s, 0.03 * s, 0.014 * s)), 0.01 * s)
    for i, (o, r, back) in enumerate(((-0.033, 0.0095, 0.004), (-0.011, 0.0108, 0.0), (0.011, 0.0108, 0.0), (0.032, 0.0098, 0.002))):
        pts = [c + a * o * s + rf * (math.cos(t) * fd + math.sin(t) * palm) - fd * back * s for t in (-1.75, -0.55, 0.55, 1.55)]
        f.add(chain(pts, [r * s, r * s * 0.98, r * s * 0.85, r * s * 0.66], 0.004 * s), 0.004 * s)   # a curled finger, tapering to its tip
    t0 = c - fd * 0.03 * s + a * 0.045 * s - palm * 0.012 * s
    f.add(chain([t0, c + fd * 0.0 * s + a * 0.05 * s + palm * 0.03 * s, c + fd * 0.02 * s + a * 0.028 * s + palm * 0.042 * s],
                [0.017 * s, 0.014 * s, 0.012 * s], 0.006 * s), 0.008 * s)   # the thumb over the fingers
    if cuff:
        f.add(cone(c - fd * 0.06 * s, c - fd * 0.15 * s, 0.04 * s + cuff, 0.03 * s + cuff * 0.6), 0.006 * s)
    B.grip[k] = (c, a, fd, palm); return B.grip[k]

def boot(B, f, k, top=0.95, pad=None, size=1.0, heel=1.0, cuff=0.0, point=1.0):
    """A riding boot: the shaft is the shin grown by `pad` up to `top` (0 ankle .. 1 knee, past 1 over the knee), so it
    follows the calf; a foot of heel, arch, ball and a narrowing toe on a sole with a heel block; a folded cuff."""
    h = B.h; p = 0.005 * h if pad is None else pad; an, kn = B.ank[k], B.knee[k]; fwd = v3((0, -1, 0)); s = size
    t = Field(f.g, 'tmp'); leg(B, t, k, p, to=1.0, frm=max(0.0, 0.5 + 0.5 * (1 - top)))
    t.add(cone(an + v3((0, 0, 0.01 * h)), an + v3((0, 0, -0.02 * h)), 0.024 * h * s + p, 0.03 * h * s + p), 0.02 * h)   # the ankle into the foot (pass 511: slimmer, so the shaft reads as a boot, not a tube)
    g = v3((an[0], an[1], 0.0))
    t.add(ellipsoid(g + v3((0, 0.022 * h * s, 0.045 * h)), (0.034 * h * s, 0.038 * h * s, 0.04 * h)), 0.03 * h)         # the heel: a rounded seat
    t.add(ellipsoid(g + fwd * 0.05 * h * s + v3((0, 0, 0.04 * h)), (0.036 * h * s, 0.06 * h * s, 0.034 * h)), 0.035 * h)  # the instep, high
    t.add(ellipsoid(g + fwd * 0.1 * h * s + v3((0, 0, 0.026 * h)), (0.038 * h * s, 0.046 * h * s, 0.024 * h)), 0.03 * h)  # the ball, wide and low
    t.add(ellipsoid(g + fwd * 0.135 * h * s + v3((0, 0, 0.02 * h)), (0.032 * h * s / point, 0.04 * h * s, 0.019 * h)), 0.03 * h)  # the toe, narrowing    t.clip(Prim(lambda x, y, z: 0.012 * h * heel - z, v3((-9, -9, -9)), v3((9, 9, 9))), 0.0)                         # up off the sole
    so = Field(f.g, 'tmp')
    so.add(ellipsoid(g + fwd * 0.07 * h * s + v3((0, 0, 0.012 * h)), (0.048 * h * s, 0.122 * h * s, 0.03 * h)))     # the sole's outline
    so.add(ellipsoid(g + fwd * 0.13 * h * s + v3((0, 0, 0.012 * h)), (0.038 * h * s / point, 0.048 * h * s, 0.03 * h)), 0.02 * h)
    so.clip(Prim(lambda x, y, z: np.maximum(-z, z - 0.014 * h * heel), v3((-9, -9, -9)), v3((9, 9, 9))), 0.0)
    hb = rbox(g + v3((0, 0.035 * h * s, 0.016 * h * heel)), (0.032 * h * s, 0.03 * h * s, 0.016 * h * heel), rad=0.006 * h)   # the heel block
    so.add(hb, 0.004 * h)
    so.clip(Prim(lambda x, y, z: -z, v3((-9, -9, -9)), v3((9, 9, 9))), 0.0)
    t.merge(so, 0.006 * h)
    if cuff:
        top_p = lerp(an, kn, min(top, 1.0)); dn = nrm(an - kn)
        t.add(cone(top_p + dn * 0.07 * h, top_p - dn * 0.012 * h, 0.044 * h * s + p + cuff * 0.4, 0.05 * h * s + p + cuff), 0.006 * h)
    f.merge(t, 0.0)
    return f

# ---- cloth ------------------------------------------------------------------------------------------------------------
def fold_phase(an, z, n, seed):
    """The phase of a garment's folds round the body at angle `an` (0 in front) and height z: n folds, unevenly spaced,
    wandering a little as they fall. drape() and hem() share it, so the hem waves with the folds above it."""
    return an * n + 0.9 * np.sin(an * 2.0 + seed) + 0.5 * np.sin(an * 3.3 + 1.7 * seed) + 0.35 * np.sin(z * 4.0 + an * 1.5 + seed)

def drape(f, top, hem, n=11, depth=0.016, seed=0.0, centre=(0.0, 0.0), box=None, lip=0.0):
    """Hanging folds on a garment (Blender space): ridges round the body from a hang line at height `top`, growing to
    `depth` at the `hem`, a rounded ridge and a tight valley each (fold_profile), spaced unevenly (fold_phase). lip > 0
    rolls the hem out that much, so the cloth's thickness reads at its edge."""
    cx, cy = centre
    def fn(x, y, z):
        an = np.arctan2(x - cx, -(y - cy))
        t = np.clip((top - z) / max(top - hem, 1e-3), 0, 1)
        amp = depth * t ** 0.85 * (0.7 + 0.3 * np.sin(an * 1.3 + 2.1 * seed))
        out = -amp * fold_profile(np.sin(fold_phase(an, z, n, seed)))
        if lip: out = out - lip * np.exp(-((z - hem - 1.5 * lip) / (2.0 * lip)) ** 2)
        return out
    f.disp(fn, box or (v3((-3, -3, hem - 0.1)), v3((3, 3, top))))
    return f

def hem(f, z0, n=11, amp=0.014, seed=0.0, centre=(0.0, 0.0), k=0.006, tear=None):
    """Cut a garment's bottom at a hem that rises and falls with its folds (same n and seed as its drape), so the
    silhouette's bottom edge is cloth, not a ruler; tear=(n, depth) adds a few deep rips among the waves."""
    cx, cy = centre
    def fn(x, y, z):
        an = np.arctan2(x - cx, -(y - cy))
        zz = z0 + amp * (0.5 + 0.5 * np.sin(fold_phase(an, z0, n, seed) + 0.8))
        if tear: zz = zz + tear[1] * np.clip(np.sin(an * tear[0] + 2.0 * seed) * np.abs(np.sin(an * tear[0] * 0.5 + seed)), 0, 1) ** 2
        return zz - z
    f.clip(Prim(fn, v3((-9, -9, -9)), v3((9, 9, 9))), k)
    return f

def ragged_hem(hem, n=7, depth=0.04, seed=0.0, centre=(0.0, 0.0)):
    """A hem line's height round the body: a few long dips among small ones (for clip: keep z above it)."""
    cx, cy = centre
    def zf(x, y):
        an = np.arctan2(x - cx, -(y - cy))
        return hem + depth * (0.5 + 0.5 * np.sin(an * n + seed) * np.abs(np.sin(an * n * 0.5 + 1.3 * seed)))
    return zf

def limb_folds(f, a, b, n=4, depth=0.006, seed=0.0, joint=None, rings=3, ring_depth=0.006, ring_w=0.05):
    """Folds on a sleeve or a trouser leg from a to b: a few long creases along it, and at `joint` (0..1 along a-b) a
    stack of compression rings on its inner side, as cloth bunches where a limb bends."""
    a, b = v3(a), v3(b); u = nrm(b - a); L = float(np.linalg.norm(b - a)); R = frame(u, (1, 0, 0)); ex, ey = R[:, 0], R[:, 1]
    def fn(x, y, z):
        dx, dy, dz = x - a[0], y - a[1], z - a[2]; t = (dx * u[0] + dy * u[1] + dz * u[2]) / L
        px, py = dx * ex[0] + dy * ex[1] + dz * ex[2], dx * ey[0] + dy * ey[1] + dz * ey[2]; an = np.arctan2(py, px)
        inside = (t > -0.05) & (t < 1.05)
        out = -depth * fold_profile(np.sin(an * n + 1.2 * np.sin(t * 5 + seed) + seed)) * np.clip(np.sin(np.clip(t, 0, 1) * math.pi) * 1.5, 0, 1)
        if joint is not None:
            tt = (t - joint) * L / ring_w
            env = np.exp(-tt * tt * 0.25)
            out = out - ring_depth * env * fold_profile(np.sin(tt * math.pi * rings / 4 + 0.6 * np.sin(an * 2 + seed)))
        return np.where(inside, out, 0.0)
    lo = np.minimum(a, b) - 0.2; hi = np.maximum(a, b) + 0.2
    f.disp(fn, (lo, hi))
    return f

def fur(f, pts, radii, clumps=26, depth=0.02, seed=0.0, k=0.05, grain=0.35):
    """A fur roll (a mantle, a collar, a cuff) along pts: one soft mass, broken into clumps that hang in locks (ridges
    round the roll's run, each lock a tight groove apart, wandering with noise), not a string of beads."""
    pts = [v3(q) for q in pts]; f.add(chain(pts, radii, k), k)
    cen = np.mean(pts, 0)
    def fn(x, y, z):
        an = np.arctan2(x - cen[0], -(y - cen[1]))
        ph = an * clumps + 2.2 * noise(x, y, z, 9.0, int(seed * 7) + 3) + 0.6 * np.sin(z * 30.0 + seed)
        out = -depth * fold_profile(np.sin(ph))
        return out + grain * depth * noise(x, y, z, 30.0, int(seed * 5) + 11) if grain else out   # grain: fine tufts (they decimate into facets)
    lo = np.min(pts, 0) - max(radii) - 0.05; hi = np.max(pts, 0) + max(radii) + 0.05
    f.disp(fn, (lo, hi))
    return f

def shell(f, th):
    """Cloth with a thickness: the field's skin, th thick (a cape, a lame), open where it is cut."""
    f.a = (np.abs(f.a) - np.float32(th)); return f

# ---- meshing and shading ----------------------------------------------------------------------------------------------
def surface(field, keep, it0=3, it1=1):
    """A field to a game mesh of `keep` triangles that shades like the sculpt: the smooth high-resolution surface is kept
    as the piece's normal source (FigureRig.bake transfers its normals onto the decimated mesh)."""
    import sdf_blender as SB
    ob = SB.to_object(field, field.name, smooth_iter=0)
    if ob is None: return None
    toon_rig.smooth(ob, it0)
    src = ob.copy(); src.data = ob.data.copy(); bpy.context.scene.collection.objects.link(src)
    toon_rig.smooth(src, 4, 0.5)   # the normal source: smoother than the mesh, so the bands turn as slowly as the form
    src.name = 'src_' + field.name; src['src'] = True
    toon_rig.decimate(ob, keep); toon_rig.smooth(ob, it1, 0.3)
    ob['src_name'] = src.name
    return ob

class FigureRig(Rig):
    """toon_rig.Rig whose bake gives each (bone, slot) the normals of its pieces' smooth sources (surface() keeps them;
    a piece made any other way is its own source), so a low-poly piece is lit like the sculpt it came from."""
    def put(self, bone, slot, ob, outward=True):
        if ob is None: return
        super().put(bone, slot, ob, outward)
        sname = ob.get('src_name')
        src = bpy.data.objects.get(sname) if sname else None
        if src is None:
            src = ob.copy(); src.data = ob.data.copy(); bpy.context.scene.collection.objects.link(src); src['src'] = True
        else:   # the same source serves both halves of a cut piece
            if src.get('used'):
                c = src.copy(); c.data = src.data.copy(); bpy.context.scene.collection.objects.link(c); src = c
            src['used'] = True
        # (no rename: both halves of a cut piece find their source by the name surface() gave it)
        self.srcs = getattr(self, 'srcs', {}); self.srcs.setdefault((bone, slot), []).append(src)
    def bake(self):
        srcs = getattr(self, 'srcs', {})
        joined = {}
        for key, obs in srcs.items():
            for o in bpy.context.selected_objects: o.select_set(False)
            for o in obs: o.select_set(True)
            bpy.context.view_layer.objects.active = obs[0]
            if len(obs) > 1: bpy.ops.object.join()
            j = bpy.context.view_layer.objects.active; j.name = f'srcj_{key[0]}_{key[1]}'; joined[key] = j
            for p in j.data.polygons: p.use_smooth = True
        # bake() deletes every mesh it did not name; hide the sources from it by unlinking them first
        for j in joined.values(): bpy.context.scene.collection.objects.unlink(j)
        names = super().bake()
        for key, j in joined.items():
            bpy.context.scene.collection.objects.link(j)
            name = f'{self.prefix}{key[0]}__{key[1]}'; ob = bpy.data.objects.get(name)
            if ob is None: continue
            m = ob.modifiers.new('nt', 'DATA_TRANSFER'); m.object = j; m.use_loop_data = True
            m.data_types_loops = {'CUSTOM_NORMAL'}; m.loop_mapping = 'POLYINTERP_NEAREST'
            for o in bpy.context.selected_objects: o.select_set(False)
            ob.select_set(True); bpy.context.view_layer.objects.active = ob
            bpy.ops.object.modifier_apply(modifier=m.name)
            bpy.data.objects.remove(j)
            assert ob.data.has_custom_normals, f'{name}: no sculpted normals after the transfer'   # the shading invariant
        for o in list(bpy.data.objects):
            if o.get('src') and o.name not in names: bpy.data.objects.remove(o)
        return names

# ---- the body first (pass 461, docs/bosses/figure-method.md "Body first, then each item alone") ----------------------
class Doll(Exception):
    """Raised by doll() once the bare body is baked: the build stops there (figure_render.py catches it)."""

def doll(B, R, slot='skin'):
    """The boss's bare body on its own Body, nothing worn: the doll every garment is fitted to. With FIGURE_BODY=1 in the
    environment a boss script calls this right after its Body and stops, so the body is judged alone before any item."""
    import os
    if not os.environ.get('FIGURE_BODY'): return False
    t = B.field('d_torso'); torso(B, t)
    nk = B.field('d_neck'); neck(B, nk)
    R.put('chest', slot, surface(t, 2600)); R.put('neck', slot, surface(nk, 300))
    for k, bone in (('r', 'R'), ('l', 'L')):
        a = B.field('d_up' + k); arm(B, a, k, fore=False); R.put('arm' + bone, slot, surface(a, 900))
        fo = B.field('d_fo' + k); arm(B, fo, k, upper=False); grip_hand(B, fo, k); R.put('elbow' + bone, slot, surface(fo, 1000))
        l = B.field('d_leg' + k); leg(B, l, k, to=0.55); R.put('leg' + bone, slot, surface(l, 1000))
        s = B.field('d_shin' + k); boot(B, s, k, top=1.0, pad=0.0, cuff=0.0); R.put('knee' + bone, slot, surface(s, 900))
    hd = B.field('d_head'); hd.add(ellipsoid((0, B.hy + 0.0, B.hz + 0.05 * B.rh), (0.86 * B.rh, 0.95 * B.rh, 1.05 * B.rh)))
    hd.add(ellipsoid((0, B.hy - 0.3 * B.rh, B.hz - 0.45 * B.rh), (0.7 * B.rh, 0.7 * B.rh, 0.6 * B.rh)), 0.3 * B.rh)
    R.put('head', slot, surface(hd, 600))
    R.bake()
    raise Doll()

def neck(B, f, pad=0.0):
    """A neck that reads as one: a column a little forward of the spine, wider where it meets the traps, the
    sternocleidomastoids' V running from behind the ears to the notch between the collarbones."""
    h = B.h; zt = B.sh_z; zh = B.hz - 0.55 * B.rh; p = pad
    # (pass 511) a defined neck: a slimmer column that clears the collar, its top tucked under the jaw, a shallow
    # groove where it meets the traps (the judges: "head sits directly on the collar, no neck")
    f.add(cone(v3((0, 0.01 * h, zt - 0.04 * h)), v3((0, 0.004 * h + B.hy * 0.5, zh)), 0.036 * h + p, 0.03 * h + p), 0.0)
    for s in (-1, 1):
        f.add(cone(v3((s * 0.026 * h, -0.006 * h + B.hy * 0.5, zh + 0.012 * h)), v3((s * 0.012 * h, -0.03 * h, zt + 0.006 * h)), 0.01 * h + p, 0.009 * h + p), 0.01 * h)
    return f

def skirt(B, f, top, hem, pad, flare=0.04, bridge=0.05, belly=0.0):
    """A coat's skirts or a tunic's that hang over the hips and thighs (pass 461): the body's own hips and legs grown by
    `pad`, each leg's cloth widening by `flare` to the hem and the two bridged by `bridge` (a smooth union as wide as the
    cloth that spans the gap between the thighs), cut from `top` down to `hem`. Fitted to the legs, it reads as cloth
    over a body; a skirt lofted on its own reads as a board (figure-method.md "Fit to the body, never a free shape")."""
    h = B.h; g = Field(f.g, 'tmp')
    torso(B, g, pad, belly=belly, bottom=hem - 0.02)
    for k in 'rl':
        hp, an = B.hipj[k], B.ank[k]; u = nrm(an - hp)
        t = (hp[2] - hem) / max(hp[2] - an[2], 1e-3); end = hp + (an - hp) * min(t + 0.05, 1.0)
        r0 = 0.058 * h * B.P.get('leg_r', 1.0) + pad
        g.add(cone(hp + v3((0, 0, 0.02 * h)), end + v3((_side(k) * flare * 0.6, 0, 0)), r0, r0 + flare), bridge)
    g.clip(Prim(lambda x, y, z: np.maximum(z - top, hem - z), v3((-9, -9, -9)), v3((9, 9, 9))), 0.004 * h)
    f.merge(g, 0.0)
    return f
