# The sculpted human for the world sheet (PLAN S4a): anatomy as blended distance shapes (tools/blender/sdf_sculpt.py).
# figure(F, P) adds a body to the fields in F ('skin', 'eye', 'dark') and returns its joints; P holds h (m), head
# (size), w (width), fat, muscle, legs, hands, and arms {'r'|'l': {el, wr}} in base units (a 1.7 m body).
# Units: metres, z up, the figure faces -y, its right side at -x.
import math
import numpy as np
from sdf_sculpt import (v3, nrm, frame, sphere, ellipsoid, ell_along, cone, rbox, chain, smin)

def S_(s, up=0.0):
    return lambda x, y, z: v3((x * s, y * s, (z + up) * s))

def joints(P):
    s = P['h'] / 1.7; w = P.get('w', 1.0); fat = P.get('fat', 0.0); lg = P.get('legs', 1.0); hm = P.get('head', 1.0)
    ankle, knee, hip = 0.08 * lg, 0.47 * lg, 0.86 * lg; up = hip - 0.86
    S = S_(s, up); J = dict(s=s, w=w, fat=fat, up=up, hm=hm, mu=P.get('muscle', 1.0), S=S)
    J['sh'] = {k: S(sx * 0.19 * w, 0.004, 1.405) for k, sx in (('r', -1), ('l', 1))}
    J['el'] = {k: S(sx * (0.27 * w + 0.03 * fat), 0.03, 1.13) for k, sx in (('r', -1), ('l', 1))}
    J['wr'] = {k: S(sx * (0.3 * w + 0.035 * fat), -0.03, 0.9) for k, sx in (('r', -1), ('l', 1))}
    for k, d in P.get('arms', {}).items():
        if 'el' in d: J['el'][k] = S(*d['el'])
        if 'wr' in d: J['wr'][k] = S(*d['wr'])
    J['hipj'] = {k: v3((sx * (0.08 * w + 0.03 * fat) * s, 0.0, hip * s)) for k, sx in (('r', -1), ('l', 1))}
    J['knee'] = {k: v3((sx * (0.095 * w + 0.035 * fat) * s, -0.012 * s, knee * s)) for k, sx in (('r', -1), ('l', 1))}
    J['ank'] = {k: v3((sx * (0.105 * w + 0.03 * fat) * s, 0.012 * s, ankle * s)) for k, sx in (('r', -1), ('l', 1))}
    J['neck'] = S(0, 0.012, 1.42)
    J['hu'] = 0.1 * hm * s                                   # head unit: the cranium's radius
    J['hz'] = (1.42 + up) * s + 0.07 * s + 1.08 * J['hu']   # head centre: the neck, then the head above it
    J['head'] = v3((0, 0, J['hz']))
    J['waist'] = (1.03 + up) * s; J['hip'] = hip * s; J['chest'] = (1.27 + up) * s
    return J

def side_dirs(k):
    """Lateral (away from the body) unit x for a side."""
    return v3((-1, 0, 0)) if k == 'r' else v3((1, 0, 0))

# ---- parts ---------------------------------------------------------------------------------------------------------
def torso(f, J, bare=False):
    S, s, w, fat, mu = J['S'], J['s'], J['w'], J['fat'], J['mu']
    k = 0.035 * s
    f.add(ellipsoid(S(0, 0.012, 0.935), (0.132 * w * s + 0.05 * fat * s, 0.098 * s + 0.04 * fat * s, 0.1 * s)), k)          # pelvis
    for sx in (-1, 1):
        f.add(ellipsoid(S(sx * 0.064 * w, 0.055 + 0.02 * fat, 0.9), (0.066 * s, 0.058 * s, 0.08 * s)), k)                     # glutes
    f.add(ellipsoid(S(0, -0.008, 1.065), (0.118 * w * s + 0.06 * fat * s, 0.084 * s + 0.06 * fat * s, 0.13 * s)), k)          # abdomen
    f.add(ellipsoid(S(0, 0.014, 1.245), (0.15 * w * s + 0.03 * fat * s, 0.098 * s + 0.025 * fat * s, 0.165 * s)), k)          # ribcage
    f.add(ellipsoid(S(0, 0.0, 1.355), (0.17 * w * s + 0.02 * fat * s, 0.085 * s + 0.02 * fat * s, 0.075 * s)), 0.05 * s)  # upper chest, shoulder girdle
    for sx in (-1, 1):
        R = frame((sx * 1.0, 0, 0.45), (0, 0, 1))
        f.add(ellipsoid(S(sx * 0.075 * w, -0.064 - 0.012 * fat, 1.3), (0.045 * s, 0.026 * s * mu ** 0.5, 0.085 * s * mu ** 0.4), R), 0.04 * s)  # pecs
        f.add(ellipsoid(S(sx * 0.118 * w, 0.03, 1.25), (0.04 * s * mu ** 0.5, 0.06 * s, 0.11 * s), frame((sx * 0.35, 0, 1))), 0.05 * s)  # lats
        f.add(cone(S(sx * 0.03, -0.05, 1.405), S(sx * 0.17 * w, -0.01, 1.43), 0.011 * s, 0.013 * s), 0.025 * s)            # clavicle
        f.add(cone(S(0, 0.04, 1.455), S(sx * 0.16 * w, 0.018, 1.42), 0.05 * s * mu ** 0.5, 0.035 * s), 0.04 * s)               # trapezius
    if fat:
        f.add(ellipsoid(S(0, -0.06 * fat, 1.04), (0.16 * fat * s, 0.15 * fat * s, 0.17 * s * (0.7 + 0.3 * fat))), 0.06 * s)    # belly
    # the neck and the muscles that frame it
    hz, hu = J['hz'], J['hu']
    f.add(cone(S(0, 0.016, 1.39), v3((0, 0.006 * s, hz - 0.62 * hu)), 0.052 * s * mu ** 0.4, 0.045 * s), 0.03 * s)
    for sx in (-1, 1):
        f.add(cone(v3((sx * 0.5 * hu, 0.1 * hu, hz - 0.6 * hu)), S(sx * 0.018, -0.036, 1.41), 0.013 * s, 0.011 * s), 0.025 * s)
    if bare:   # surface anatomy where skin shows: the spine's furrow, the line between the pecs
        f.sub(cone(S(0, 0.112, 0.98), S(0, 0.118, 1.36), 0.009 * s, 0.009 * s), 0.03 * s)
        f.sub(cone(S(0, -0.1 - 0.012 * fat, 1.25), S(0, -0.1, 1.33), 0.008 * s, 0.008 * s), 0.025 * s)

def arm(f, J, k, upper=True, fore=True):
    s, mu = J['s'], J['mu']; sh, el, wr = J['sh'][k], J['el'][k], J['wr'][k]; lat = side_dirs(k)
    ua = nrm(el - sh); fa = nrm(wr - el)
    front = nrm(v3((0, -1, 0)) - ua * ua[1] * -1)
    if upper:
        f.add(ell_along(sh, el, 0.08, (0.056 * s * mu, 0.062 * s * mu), 0.095 * s, x_hint=lat, off=lat * 0.012 * s), 0.035 * s)    # deltoid
        f.add(cone(sh, el, 0.044 * s * mu, 0.033 * s), 0.02 * s)
        f.add(ell_along(sh, el, 0.56, (0.033 * s * mu, 0.036 * s * mu), 0.085 * s, x_hint=lat, off=front * 0.013 * s), 0.02 * s)  # biceps
        f.add(ell_along(sh, el, 0.42, (0.033 * s * mu, 0.032 * s * mu), 0.095 * s, x_hint=lat, off=-front * 0.013 * s + lat * 0.004 * s), 0.02 * s)  # triceps
    if fore:
        f.add(sphere(el - front * 0.014 * s + ua * 0.006 * s, 0.025 * s), 0.016 * s)                                  # elbow point
        f.add(cone(el, wr, 0.033 * s, 0.021 * s), 0.016 * s)
        f.add(ell_along(el, wr, 0.27, (0.032 * s * mu, 0.028 * s * mu), 0.08 * s, x_hint=lat, off=front * 0.008 * s - lat * 0.008 * s), 0.018 * s)   # flexors
        f.add(ell_along(el, wr, 0.2, (0.024 * s * mu, 0.022 * s * mu), 0.075 * s, x_hint=lat, off=front * 0.01 * s + lat * 0.012 * s), 0.016 * s)    # brachioradialis
        R = hand_frame(J, k)
        f.add(ellipsoid(wr, (0.026 * s, 0.017 * s, 0.022 * s), R), 0.012 * s)                                            # wrist

def hand_frame(J, k, roll=0.0):
    el, wr = J['el'][k], J['wr'][k]; d = nrm(wr - el)
    med = -side_dirs(k); n = nrm(med - d * float(med @ d))
    t = nrm(np.cross(n, d)) * (-1 if k == 'r' else 1)
    if roll in ('up', 'out'):   # turn the fist so its handle runs upright (a staff) or out to the side (a blade held out)
        up = v3((0, 0, 1)) if roll == 'up' else side_dirs(k); roll = math.atan2(-float(n @ up), float(t @ up))
    if roll:   # pronate: turn the palm about the forearm
        c, si = math.cos(roll), math.sin(roll); n, t = n * c + t * si, t * c - n * si
    return np.stack([t, n, d], 1)

GRIPS = {'fist': ((1.5, 1.7, 1.1), 'fist'), 'open': ((0.25, 0.35, 0.25), 'open'), 'hold': ((1.0, 1.25, 0.8), 'hold'),
         'claw': ((0.7, 0.9, 0.7), 'open')}

def hand(f, J, k, grip='open', size=1.0, roll=0.0):
    """A hand at the wrist: palm, knuckles, four jointed fingers and a thumb on its muscle. Returns the grip point
    (where a handle runs, along the frame's t axis) and the frame."""
    s = J['s'] * size; wr = J['wr'][k]; R = hand_frame(J, k, roll); t, n, d = R[:, 0], R[:, 1], R[:, 2]
    pc = wr + d * 0.042 * s
    f.add(cone(wr - d * 0.02 * s, pc - d * 0.012 * s, 0.022 * s, 0.02 * s), 0.012 * s)
    f.add(rbox(pc, (0.039 * s, 0.0135 * s, 0.04 * s), R, rad=0.011 * s), 0.012 * s)
    ang, kind = GRIPS[grip]
    for i, (off, L) in enumerate(((0.026, 1.0), (0.009, 1.09), (-0.009, 1.04), (-0.025, 0.85))):
        base = pc + d * 0.036 * s + t * off * s - n * 0.001 * s
        f.add(sphere(base - n * 0.004 * s, 0.0105 * s), 0.008 * s)                                       # knuckle
        spread = (off / 0.026) * (0.12 if kind == 'open' else 0.02)
        pts, th, p = [base], 0.0, base
        for j, seg in enumerate((0.027, 0.018, 0.015)):
            th += ang[j] * (0.92 + 0.08 * i) if kind != 'open' else ang[j]
            dirv = nrm(d * math.cos(th) + n * math.sin(th) + t * spread)
            p = p + dirv * seg * L * s; pts.append(p)
        f.add(chain(pts, [0.0095 * s, 0.0089 * s, 0.0079 * s, 0.0066 * s], k=0.004 * s), 0.006 * s)
    # thumb: its muscle, then two joints
    f.add(ellipsoid(pc - d * 0.012 * s + t * 0.022 * s + n * 0.01 * s, (0.016 * s, 0.013 * s, 0.024 * s), R), 0.012 * s)
    b = pc - d * 0.016 * s + t * 0.032 * s + n * 0.008 * s
    if kind == 'fist':
        d1 = nrm(d * 0.55 + t * 0.15 + n * 0.8); d2 = nrm(n * 0.45 - t * 0.85 + d * 0.25)
    elif kind == 'hold':
        d1 = nrm(d * 0.6 + t * 0.35 + n * 0.7); d2 = nrm(d * 0.5 + n * 0.6 - t * 0.4)
    else:
        d1 = nrm(d * 0.65 + t * 0.6 + n * 0.45); d2 = nrm(d * 0.85 + t * 0.35 + n * 0.3)
    p1 = b + d1 * 0.032 * s; p2 = p1 + d2 * 0.026 * s
    f.add(chain([b, p1, p2], [0.012 * s, 0.0098 * s, 0.0082 * s], k=0.004 * s), 0.008 * s)
    grip_pt = pc + d * 0.028 * s + n * 0.03 * s
    return grip_pt, R

def leg(f, J, k, thigh=True, shin=True, foot_=True):
    s, mu, fat = J['s'], J['mu'], J['fat']; hp, kn, an = J['hipj'][k], J['knee'][k], J['ank'][k]; lat = side_dirs(k)
    fr = v3((0, -1, 0)); bk = -fr
    if thigh:
        f.add(cone(hp, kn, (0.07 + 0.03 * fat) * s, 0.047 * s), 0.03 * s)
        f.add(ell_along(hp, kn, 0.42, (0.054 * s * mu + 0.02 * fat * s, 0.05 * s * mu), 0.17 * s, x_hint=lat, off=fr * 0.018 * s + lat * 0.004 * s), 0.03 * s)   # quads
        f.add(ell_along(hp, kn, 0.8, (0.033 * s * mu, 0.03 * s), 0.055 * s, x_hint=lat, off=fr * 0.016 * s - lat * 0.022 * s), 0.02 * s)                        # teardrop
        f.add(ell_along(hp, kn, 0.45, (0.05 * s * mu, 0.048 * s), 0.16 * s, x_hint=lat, off=bk * 0.024 * s), 0.03 * s)                                           # hamstrings
        f.add(ell_along(hp, kn, 0.28, (0.04 * s, 0.045 * s), 0.12 * s, x_hint=lat, off=-lat * 0.03 * s), 0.03 * s)                                               # adductors
    if shin:
        f.add(ellipsoid(kn + fr * 0.036 * s, (0.022 * s, 0.014 * s, 0.028 * s)), 0.014 * s)                      # kneecap
        f.add(cone(kn, an, 0.043 * s, 0.025 * s), 0.02 * s)
        f.add(ell_along(kn, an, 0.27, (0.034 * s * mu, 0.034 * s * mu), 0.1 * s, x_hint=lat, off=bk * 0.03 * s - lat * 0.012 * s), 0.02 * s)    # calf, inner head
        f.add(ell_along(kn, an, 0.24, (0.028 * s * mu, 0.03 * s * mu), 0.085 * s, x_hint=lat, off=bk * 0.027 * s + lat * 0.013 * s), 0.02 * s)   # outer head
        for sx in (-1, 1):
            f.add(sphere(an + lat * sx * 0.024 * s + v3((0, 0, 0.004 * s * sx)), 0.013 * s), 0.01 * s)       # ankle bones
    if foot_: foot(f, J, k)

def foot(f, J, k, size=1.0):
    s = J['s'] * size; an = J['ank'][k]; x, y = an[0], an[1]; lat = side_dirs(k)
    f.add(ellipsoid(v3((x, y + 0.03 * s, 0.038 * s)), (0.031 * s, 0.038 * s, 0.036 * s)), 0.02 * s)                        # heel
    f.add(rbox(v3((x + lat[0] * 0.004 * s, y - 0.045 * s, 0.034 * s)), (0.037 * s, 0.06 * s, 0.03 * s), rad=0.022 * s), 0.025 * s)  # arch
    f.add(cone(an, v3((x - lat[0] * 0.012 * s, y - 0.1 * s, 0.028 * s)), 0.026 * s, 0.02 * s), 0.02 * s)                     # instep
    for i, (o, r, L) in enumerate(((-0.022, 0.0125, 0.03), (-0.004, 0.0095, 0.028), (0.011, 0.009, 0.025), (0.024, 0.0085, 0.022), (0.036, 0.008, 0.018))):
        b = v3((x + lat[0] * o * s, y - 0.1 * s, 0.022 * s)); e = b + v3((lat[0] * o * 0.15 * s, -L * s, -0.008 * s))
        f.add(cone(b, e, r * s * 1.1, r * s), 0.008 * s)

def head(F, J, P):
    """Cranium, a jaw with a chin, cheekbones, brow, nose, lips, ears and eyes in sockets with lids."""
    sk, ey, dk = F['skin'], F['eye'], F['dark']; hz, u, s = J['hz'], J['hu'], J['s']
    jaw = P.get('jaw', 1.0); age = P.get('age', 0.0)      # jaw: width of the lower face; age: hollows and a heavier brow
    def H(x, y, z): return v3((x * u, y * u, hz + z * u))
    sk.add(ellipsoid(H(0, 0.1, 0.12), (0.9 * u, 1.04 * u, 0.98 * u)), 0.2 * u)                                 # cranium
    sk.add(ellipsoid(H(0, -0.32, -0.22), (0.7 * u, 0.68 * u, 0.74 * u)), 0.25 * u)                             # face mass
    for sx in (-1, 1):
        a, b, c = H(sx * 0.7, 0.18, -0.28), H(sx * 0.48 * jaw, -0.5, -0.8), H(0, -0.74, -0.9)
        sk.add(cone(a, b, 0.2 * u, 0.2 * u * jaw), 0.18 * u); sk.add(cone(b, c, 0.2 * u * jaw, 0.2 * u), 0.15 * u)  # mandible
        sk.add(ellipsoid(H(sx * 0.5, -0.55, -0.1), (0.2 * u, 0.16 * u, 0.16 * u)), 0.2 * u)                  # cheekbone
    sk.add(ellipsoid(H(0, -0.78, -0.92), (0.26 * u, 0.18 * u, 0.17 * u)), 0.12 * u)                            # chin
    sk.add(ellipsoid(H(0, -0.82, 0.24), (0.58 * u, 0.16 * u, 0.12 * u * (1 + 0.3 * age))), 0.12 * u)           # brow ridge
    sk.add(ellipsoid(H(0, -0.74, -0.52), (0.34 * u, 0.22 * u, 0.24 * u)), 0.2 * u)                             # muzzle
    # eyes: sockets carved, balls set in, upper lids over them
    for sx in (-1, 1):
        sk.sub(sphere(H(sx * 0.36, -0.9, 0.02), 0.2 * u), 0.08 * u)
        ey.add(sphere(H(sx * 0.36, -0.75, 0.01), 0.17 * u * P.get('eyes', 1.0)))
        dk.add(ellipsoid(H(sx * 0.36, -0.915, 0.02), (0.085 * u, 0.03 * u, 0.09 * u) if not (P.get('patch') and sx < 0) else (0.2 * u, 0.06 * u, 0.17 * u)))
        sk.add(ellipsoid(H(sx * 0.36, -0.8 + 0.02 * age, 0.15 - 0.03 * age), (0.2 * u, 0.13 * u, 0.06 * u)), 0.04 * u)  # upper lid
        dk.add(ellipsoid(H(sx * 0.4, -0.88, 0.36), (0.21 * u, 0.05 * u, 0.035 * u), frame((sx * 0.25, 0, 1), (1, 0, 0))))  # eyebrow
    # nose
    sk.add(cone(H(0, -0.9, 0.12), H(0, -1.12, -0.3), 0.075 * u, 0.1 * u), 0.08 * u)
    sk.add(sphere(H(0, -1.1, -0.32), 0.12 * u), 0.06 * u)
    for sx in (-1, 1): sk.add(sphere(H(sx * 0.13, -0.98, -0.35), 0.085 * u), 0.05 * u)
    # mouth: lips and the line between them
    sk.add(ellipsoid(H(0, -0.96, -0.52), (0.27 * u, 0.09 * u, 0.065 * u)), 0.05 * u)
    sk.add(ellipsoid(H(0, -0.93, -0.63), (0.22 * u, 0.09 * u, 0.07 * u)), 0.05 * u)
    sk.sub(ellipsoid(H(0, -1.0, -0.575), (0.3 * u, 0.14 * u, 0.012 * u)), 0.02 * u)
    for sx in (-1, 1): sk.sub(sphere(H(sx * 0.3, -0.92, -0.575), 0.035 * u), 0.03 * u)              # mouth corners
    if age:
        for sx in (-1, 1): sk.sub(cone(H(sx * 0.22, -1.0, -0.32), H(sx * 0.34, -0.95, -0.66), 0.025 * u, 0.02 * u), 0.04 * u)  # nasolabial folds
    # ears
    for sx in (-1, 1):
        R = frame((0, 0.25, 1), (1, 0, 0))
        sk.add(ellipsoid(H(sx * 0.92, 0.08, -0.08), (0.1 * u, 0.22 * u, 0.32 * u), R), 0.05 * u)
        sk.sub(ellipsoid(H(sx * 1.01, 0.06, -0.1), (0.06 * u, 0.13 * u, 0.2 * u), R), 0.03 * u)

def figure(F, P):
    """The whole body. P['bare'] lists what clothes never cover (the rest is still built, the clothes go over it)."""
    J = joints(P); sk = F['skin']
    torso(sk, J, bare='chest' in P.get('bare', ()))
    for k in ('r', 'l'):
        arm(sk, J, k)
        leg(sk, J, k, foot_=not P.get('boots') or 'feet' in P.get('bare', ()))
    J['grip'] = {}
    for k in ('r', 'l'):
        g = P.get('grip', {}).get(k, 'open')
        if g == 'hook': continue
        J['grip'][k] = hand(sk, J, k, g, P.get('hands', 1.0), P.get('roll', {}).get(k, 0.0))
    head(F, J, P)
    return J
