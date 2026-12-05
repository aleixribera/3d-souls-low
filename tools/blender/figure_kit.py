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
def torso(B, f, pad=0.0, chest=1.0, waist=1.0, hips=1.0, traps=1.0, pecs=1.0, lats=1.0, top=None, bottom=None):
    """A torso of masses, grown by `pad` (a garment over it): ribcage, pecs, belly, pelvis and glutes, traps sloping from
    the neck to the shoulders, lats tapering the back to the waist. Arms are separate fields (arm())."""
    h, P = B.h, B.P; d = P.get('depth', 0.72)
    cw, ww, hw = P.get('chest', 0.14) * h * chest, P.get('waist', 0.11) * h * waist, P.get('hips', 0.12) * h * hips
    zt, zh = B.sh_z, B.hip; L = zt - zh; p = pad
    g = Field(f.g, 'tmp')
    g.add(ellipsoid((0, 0.008 * h, zh + L * 0.7), (cw * 0.95 + p, cw * d * 0.92 + p, L * 0.3 + p)))                   # the upper chest, widest under the arms
    g.add(ellipsoid((0, 0.004 * h, zh + L * 0.5), (cw * 0.72 + p, cw * d * 0.86 + p, L * 0.26 + p)), 0.05 * h)        # the ribs narrowing to the waist
    g.add(ellipsoid((0, -0.004 * h, zh + L * 0.3), (ww + p, ww * d * 1.02 + p, L * 0.3 + p)), 0.07 * h)             # the belly, narrower
    g.add(ellipsoid((0, 0.004 * h, zh + 0.01 * h), (hw + p, hw * d * 0.98 + p, 0.075 * h + p)), 0.06 * h)           # the pelvis
    for s in (-1, 1):
        g.add(ellipsoid((s * cw * 0.44, 0.008 * h - cw * d * 0.92 + 0.018 * h, zt - 0.12 * h), (cw * 0.48 + p, 0.03 * h * pecs + p, 0.058 * h + p)), 0.035 * h)                                                    # a pec, its lower edge a soft shelf
        g.add(ellipsoid((s * hw * 0.48, hw * d * 0.45, zh - 0.01 * h), (hw * 0.5 + p, 0.04 * h + p, 0.06 * h + p)), 0.045 * h)   # a glute
        g.add(ell_along(v3((s * cw * 0.85, 0.02 * h, zt - 0.08 * h)), v3((s * ww * 0.85, 0.01 * h, zh + L * 0.3)), 0.4,
                        (0.04 * h * lats + p, 0.045 * h * lats + p), L * 0.36, off=(0, 0.012 * h, 0)), 0.05 * h)     # a lat: the back's V
        g.add(chain([v3((s * 0.035 * h, 0.014 * h, zt + 0.022 * h)), v3((s * cw * 0.5, 0.016 * h, zt - 0.002 * h)), B.sh['r' if s < 0 else 'l'] * v3((0.9, 1, 1)) + v3((0, 0.01 * h, -0.01 * h))],
                    [0.026 * h * traps + p, 0.032 * h * traps + p, 0.03 * h * traps + p], 0.015 * h), 0.04 * h)  # a trap: the slope from neck to shoulder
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
        top = sh - v3((0, 0, 0.022 * h))
        f.add(cone(top, el, 0.032 * h * L + p, 0.025 * h * L + p), 0.02 * h)
        f.add(ell_along(sh, el, 0.3, (0.035 * h * L * delt + p, 0.039 * h * L * delt + p), 0.05 * h * L * delt, off=tuple(out * 0.008 * h)), 0.025 * h)   # deltoid, a cap tapering down the outside
        f.add(ell_along(sh, el, 0.56, (0.031 * h * L + p, 0.034 * h * L + p), 0.1 * h * L, off=tuple(fwd * 0.011 * h)), 0.02 * h)   # biceps
        f.add(ell_along(sh, el, 0.42, (0.034 * h * L + p, 0.036 * h * L + p), 0.12 * h * L, off=tuple(-fwd * 0.012 * h)), 0.02 * h)  # triceps
    if fore:
        end = lerp(el, wr, to)
        f.add(cone(el, end, 0.027 * h * Fo + p, (0.019 if to >= 1 else 0.023) * h * Fo + p), 0.015 * h)
        if to > 0.25:
            f.add(ell_along(el, wr, 0.22, (0.037 * h * Fo + p, 0.031 * h * Fo + p), 0.09 * h * Fo, off=tuple(out * 0.01 * h + fwd * 0.006 * h)), 0.02 * h)   # the forearm's swell
            if to >= 1: f.add(ellipsoid(wr, (0.024 * h * Fo + p, 0.016 * h * Fo + p, 0.02 * h * Fo + p)), 0.012 * h)        # a flat wrist
    return f

def leg(B, f, k, pad=0.0, to=1.0, frm=0.0, bulk=1.0):
    """A leg of muscle bellies, grown by `pad`: quads in front, the inner teardrop above the knee, hamstrings behind, a
    knee, a calf high on the back of the shin, a thin ankle. frm..to (0 hip .. 1 ankle) keeps only that run."""
    h = B.h; s = _side(k); L = B.P.get('leg_r', 1.0) * bulk; p = pad
    hp, kn, an = B.hipj[k], B.knee[k], B.ank[k]; fwd = v3((0, -1, 0)); out = v3((s, 0, 0))
    g = Field(f.g, 'tmp')
    g.add(cone(hp, kn, 0.058 * h * L + p, 0.033 * h * L + p))
    g.add(ell_along(hp, kn, 0.4, (0.054 * h * L + p, 0.05 * h * L + p), 0.17 * h * L, off=tuple(fwd * 0.012 * h + out * 0.012 * h)), 0.03 * h)   # quads, sweeping out
    g.add(ell_along(hp, kn, 0.78, (0.03 * h * L + p, 0.03 * h * L + p), 0.06 * h * L, off=tuple(-out * 0.018 * h + fwd * 0.008 * h)), 0.02 * h)  # the inner teardrop
    g.add(ell_along(hp, kn, 0.45, (0.05 * h * L + p, 0.05 * h * L + p), 0.16 * h * L, off=tuple(-fwd * 0.014 * h)), 0.03 * h)   # hamstrings
    g.add(sphere(kn + fwd * 0.006 * h, 0.032 * h * L + p), 0.02 * h)
    g.add(cone(kn, an, 0.031 * h * L + p, 0.02 * h * L + p), 0.02 * h)
    g.add(ell_along(kn, an, 0.3, (0.038 * h * L + p, 0.04 * h * L + p), 0.11 * h * L, off=tuple(-fwd * 0.02 * h + out * 0.004 * h)), 0.025 * h)   # the calf, high and behind
    if frm > 0 or to < 1:
        u = nrm(an - hp); a, b = lerp(hp, an, frm), lerp(hp, an, to)
        g.clip(Prim(lambda x, y, z: np.maximum(-((x - a[0]) * u[0] + (y - a[1]) * u[1] + (z - a[2]) * u[2]),
                                               (x - b[0]) * u[0] + (y - b[1]) * u[1] + (z - b[2]) * u[2]), v3((-9, -9, -9)), v3((9, 9, 9))), 0.004 * h)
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
    for i, (o, r, back) in enumerate(((-0.033, 0.0105, 0.004), (-0.011, 0.0125, 0.0), (0.011, 0.0125, 0.0), (0.032, 0.0115, 0.002))):
        pts = [c + a * o * s + rf * (math.cos(t) * fd + math.sin(t) * palm) - fd * back * s for t in (-1.75, -0.55, 0.55, 1.55)]
        f.add(chain(pts, [r * s, r * s * 1.02, r * s * 0.95, r * s * 0.85], 0.004 * s), 0.004 * s)   # a curled finger
    t0 = c - fd * 0.03 * s + a * 0.045 * s - palm * 0.012 * s
    f.add(chain([t0, c + fd * 0.0 * s + a * 0.05 * s + palm * 0.03 * s, c + fd * 0.02 * s + a * 0.028 * s + palm * 0.042 * s],
                [0.017 * s, 0.014 * s, 0.012 * s], 0.006 * s), 0.008 * s)   # the thumb over the fingers
    if cuff:
        f.add(cone(c - fd * 0.06 * s, c - fd * 0.15 * s, 0.04 * s + cuff, 0.03 * s + cuff * 0.6), 0.006 * s)
    B.grip[k] = (c, a, fd, palm); return B.grip[k]

def boot(B, f, k, top=0.95, pad=None, size=1.0, heel=1.0, cuff=0.0, point=1.0):
    """A riding boot: the shaft is the shin grown by `pad` up to `top` (0 ankle .. 1 knee, past 1 over the knee), so it
    follows the calf; a foot of heel, arch, ball and a narrowing toe on a sole with a heel block; a folded cuff."""
    h = B.h; p = 0.007 * h if pad is None else pad; an, kn = B.ank[k], B.knee[k]; fwd = v3((0, -1, 0)); s = size
    t = Field(f.g, 'tmp'); leg(B, t, k, p, to=1.0, frm=max(0.0, 0.5 + 0.5 * (1 - top)))
    t.add(cone(an + v3((0, 0, 0.01 * h)), an + v3((0, 0, -0.02 * h)), 0.03 * h * s + p, 0.034 * h * s + p), 0.02 * h)   # the ankle into the foot
    g = v3((an[0], an[1], 0.0))
    t.add(ellipsoid(g + v3((0, 0.022 * h * s, 0.045 * h)), (0.036 * h * s, 0.04 * h * s, 0.042 * h)), 0.03 * h)         # the heel
    t.add(ellipsoid(g + fwd * 0.05 * h * s + v3((0, 0, 0.04 * h)), (0.04 * h * s, 0.065 * h * s, 0.036 * h)), 0.035 * h)  # the instep, high
    t.add(ellipsoid(g + fwd * 0.1 * h * s + v3((0, 0, 0.026 * h)), (0.042 * h * s, 0.05 * h * s, 0.026 * h)), 0.03 * h)  # the ball, wide and low
    t.add(ellipsoid(g + fwd * 0.135 * h * s + v3((0, 0, 0.02 * h)), (0.032 * h * s / point, 0.04 * h * s, 0.019 * h)), 0.03 * h)  # the toe, narrowing
    t.clip(Prim(lambda x, y, z: 0.012 * h * heel - z, v3((-9, -9, -9)), v3((9, 9, 9))), 0.0)                         # up off the sole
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

def drape(f, top, hem, n=9, depth=0.012, seed=0.0, centre=(0.0, 0.0), box=None, lip=0.0):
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

def hem(f, z0, n=9, amp=0.02, seed=0.0, centre=(0.0, 0.0), k=0.006, tear=None):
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
