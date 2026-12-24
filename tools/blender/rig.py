"""The one skeleton. Every character has the bones of Quaternius' Universal Animation Library (CC0), at its own
proportions and with the same rest rotations, so one set of clips and one set of poses moves them all."""
import json
import struct

import bpy
from mathutils import Matrix, Vector

UAL = 'tools/blender/ual/AnimationLibrary_Godot_Standard.gltf'
FINGERS = ('index', 'middle', 'pinky', 'ring', 'thumb')
PARENTS = {
    'hips': None, 'spine1': 'hips', 'spine2': 'spine1', 'chest': 'spine2', 'neck': 'chest', 'head': 'neck',
    'shoulderL': 'chest', 'armL': 'shoulderL', 'forearmL': 'armL', 'handL': 'forearmL',
    'shoulderR': 'chest', 'armR': 'shoulderR', 'forearmR': 'armR', 'handR': 'forearmR',
    'thighL': 'hips', 'shinL': 'thighL', 'footL': 'shinL', 'toeL': 'footL',
    'thighR': 'hips', 'shinR': 'thighR', 'footR': 'shinR', 'toeR': 'footR',
}
RENAMES = {'spine.001': 'spine1', 'spine.002': 'spine2', 'spine.003': 'chest', 'upper_arm': 'arm'}


def clean(name):
    """'DEF-upper_arm.L' -> 'armL'."""
    name = name.removeprefix('DEF-')
    for old, new in RENAMES.items():
        name = name.replace(old, new)
    return name.replace('.', '')


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_library():
    bpy.ops.import_scene.gltf(filepath=UAL)
    return next(o for o in bpy.data.objects if o.type == 'ARMATURE')


def rest():
    """The library's rest pose: bone -> (matrix, head, tail), in metres, facing -Y."""
    reset()
    arm = load_library()
    out = {clean(b.name): (b.matrix_local.copy(), b.head_local.copy(), b.tail_local.copy()) for b in arm.data.bones}
    reset()
    return out


class Proportions:
    """How long each part is, as a multiple of the library's mannequin (1.75 m)."""

    def __init__(self, size=1.0, leg=1.0, torso=1.0, neck=1.0, head=1.0, shoulder=1.0, arm=1.0, forearm=1.0, hip=1.0, hand=1.0, foot=1.0):
        self.size = size
        self.part = {
            'hips': leg, 'spine1': torso, 'spine2': torso, 'chest': torso, 'neck': torso, 'head': neck,
            'shoulder': torso, 'arm': shoulder, 'forearm': arm, 'hand': forearm, 'thigh': hip, 'shin': leg, 'foot': leg, 'toe': foot,
        }
        self.tail = {'head': head, 'hand': hand, 'toe': foot}

    def of(self, bone):
        return self.part[bone if bone in self.part else bone[:-1]] * self.size

    def tail_of(self, bone, children):
        key = bone if bone in self.tail else bone[:-1]
        return self.tail.get(key, 1.0) * self.size


def skeleton(prop):
    """The rest pose at these proportions: bone -> (rotation, head, tail)."""
    lib, out = rest(), {}
    for bone, parent in PARENTS.items():
        m, head, tail = lib[bone]
        if parent is None:
            at = Vector((head.x, head.y, head.z * prop.of('hips')))
        else:
            step = head - lib[parent][1]
            k = prop.of(bone)
            at = out[parent][1] + step * k
        out[bone] = (m.to_3x3(), at, at + (tail - head) * prop.tail_of(bone, None))
    return out


def make_armature(name, bones, extra):
    """`extra`: name -> (parent, head, tail), for cloth and weapons."""
    data = bpy.data.armatures.new(name)
    arm = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for bone, (rot, head, tail) in bones.items():
        b = data.edit_bones.new(bone)
        b.head, b.tail = head, head + rot.col[1] * max((tail - head).length, 0.02)
        b.matrix = Matrix.LocRotScale(head, rot.to_quaternion(), None)
        b.parent = data.edit_bones[PARENTS[bone]] if PARENTS[bone] else None
    for bone, (parent, head, tail) in extra.items():
        b = data.edit_bones.new(bone)
        b.head, b.tail = head, tail
        b.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


def edit_glb(path, change):
    """Rewrites a .glb's JSON part through `change(json)`."""
    blob = open(path, 'rb').read()
    n = struct.unpack('<I', blob[12:16])[0]
    doc = json.loads(blob[20:20 + n])
    change(doc)
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    rest_ = blob[20 + n:]
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(text) + len(rest_)))
        f.write(struct.pack('<I4s', len(text), b'JSON') + text + rest_)
