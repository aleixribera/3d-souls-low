"""The library clips the game uses, without fingers or mesh, renamed to our bones."""
import bpy

import rig

KEEP = {
    'Idle_Loop': 'idle', 'Walk_Loop': 'walk', 'Jog_Fwd_Loop': 'run', 'Sprint_Loop': 'sprint', 'Crouch_Idle_Loop': 'crouch',
    'Hit_Chest': 'hit', 'Death01': 'death', 'Jump_Loop': 'fall',
}


def build(look=False):
    rig.reset()
    arm = rig.load_library()
    for o in list(bpy.data.objects):
        if o.type == 'MESH':
            bpy.data.objects.remove(o)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for b in list(arm.data.edit_bones):
        if any(f in b.name for f in rig.FINGERS):
            arm.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode='OBJECT')
    wanted = {a: KEEP[k] for a in bpy.data.actions for k in KEEP if a.name == k or a.name.startswith(k + '_Rig') or a.name == k + '_Armature'}
    print('clips found:', sorted(wanted.values()), 'of', len(bpy.data.actions), [a.name for a in bpy.data.actions][:4])
    for track in list(arm.animation_data.nla_tracks):
        if not any(s.action in wanted for s in track.strips):
            arm.animation_data.nla_tracks.remove(track)
    for a in list(bpy.data.actions):
        if a in wanted:
            a.name = wanted[a]
        else:
            bpy.data.actions.remove(a)
    for track in arm.animation_data.nla_tracks:
        track.name = track.strips[0].action.name
    path = 'public/models/clips.glb'
    bpy.ops.export_scene.gltf(filepath=path, export_animations=True, export_animation_mode='NLA_TRACKS',
                              export_force_sampling=True, export_frame_step=2, export_optimize_animation_size=True)

    def rename(doc):
        for n in doc['nodes']:
            n['name'] = rig.clean(n['name'])
        print('clips:', [a['name'] for a in doc.get('animations', [])])
    rig.edit_glb(path, rename)
