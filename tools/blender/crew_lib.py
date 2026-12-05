# Shared steps of Captain Brann's crew (tools/blender/torchboy.py, pillager_brute.py, roof_rat.py; PLAN S4), sculpted as
# his own model is (tools/blender/brann.py, tools/blender/toon_rig.py): one rigid piece per game bone at scale 1, named
# <prefix><bone>__<slot>, big smooth masses in flat bold fills, so they stand beside him as his men.
# Bones at rest (js/bodykit.js boneSpec): spin (0, .95, 0), chest (0, 1.0, 0), neck (0, 1.62, 0), head (0, 1.69, 0);
# shoulders x +-SX, y 1.55, elbows y 1.25, wrists (the weapon bone) y .95; hips x +-.15, y .9, knees y .45.
import bpy
import numpy as np
from sdf_sculpt import Prim, sphere, cone, ellipsoid
from toon import Body, lerp
from toon_rig import P, surface, cut

EL, WR, FY, KNEE, WAIST = 1.25, 0.95, 0.9, 0.45, 1.0

def body(h, SX, **kw):
    """A Body at the rig's rest pose: arms hanging, fists at the wrists closed round a line along z (a handle held ahead)."""
    d = dict(h=h, neck=0.02, legs=0.9 / h, shz=(1.55 + 0.02 * h) / h, sw=SX / h, stance=0.15 / (0.9 * h),
             arms={'r': dict(el=P(-SX, EL, 0.0), fist=P(-SX, FY, 0.0), a=(0, -1, 0)), 'l': dict(el=P(SX, EL, 0.0), fist=P(SX, FY, 0.0), a=(0, -1, 0))},
             feet={'r': P(-0.15, 0.07, 0.0), 'l': P(0.15, 0.07, 0.0)})
    extra = kw.pop('extra', (0.15, 0.15, 0, 0.15, 0.15, 0.1))
    d.update(kw)
    return Body(d, extra=extra)

def dup(ob):
    o = ob.copy(); o.data = ob.data.copy(); bpy.context.scene.collection.objects.link(o); return o

def split(R, ob, y, upper, lower, slot, overlap=0.06):
    """A piece across a joint at height y (game): the part above to `upper`, the part below to `lower`. The lower half
    reaches `overlap` up past the joint under the upper one, so a bent joint shows cloth, not the cut's hole."""
    if ob is None: return
    ob2 = dup(ob)
    up, _ = cut(ob, P(0, y, 0), (0, 0, 1)); _, down = cut(ob2, P(0, y + overlap, 0), (0, 0, 1))
    R.put(upper, slot, up); R.put(lower, slot, down)

def below_y(f, y):
    """Keep only what is below game height y."""
    f.clip(Prim(lambda x, yy, z: z - y, P(-9, -9, 9), P(9, 9, -9))); return f

def above_y(f, y):
    f.clip(Prim(lambda x, yy, z: y - z, P(-9, -9, 9), P(9, 9, -9))); return f

def glare(B, tilt=0.5, width=0.27, thick=0.1, lift=0.5, out=0.36, depth=-0.88):
    """(pass 321, judges on pass 314: "the faces are the giveaway") A face that reads at the game camera, after B.head:
    heavy ink brows slanted down to the nose over the eyes, so the white eyes and their pupils glare. Each brow is a
    thick bar laid round the face's curve (a straight bar floats off the cheek at its outer end); thick enough to
    survive the game's ~20 px head."""
    import math
    from sdf_sculpt import chain, v3
    u, hy, hz = B.rh, B.hy, B.hz
    dk = B.F['dark']
    def H(x, y, z): return v3((x * u, y * u + hy, hz + z * u))
    for sx in (-1, 1):
        pts = []
        for k in (-1, 0, 1):
            x = out + k * width
            y = depth * math.sqrt(max(0.05, 1 - (x / 0.98) ** 2))
            pts.append(H(sx * x, y, lift + k * width * math.tan(tilt)))   # the inner end low: a scowl
        dk.add(chain(pts, [thick * u * 0.8, thick * u, thick * u * 0.7], 0.02 * u), 0.0)
