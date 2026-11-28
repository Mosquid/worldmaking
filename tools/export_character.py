# Export the character mesh + deform skeleton to GLB for three.js.
# Usage: /Applications/Blender.app/Contents/MacOS/Blender -b "Full Body Practice Rig for Blender.blend" --python tools/export_character.py
# Rigify DEF bones follow the control rig through constraints and have no real hierarchy.
# This script gives each orphan DEF bone the parent from the metarig, and drops the constraints,
# so that the exported skeleton is a clean tree that code can animate.
import bpy, os

out = os.path.join(os.path.dirname(bpy.data.filepath), "public", "models", "character.glb")
rig = bpy.data.objects['rig']
meta = bpy.data.objects['metarig']
body = bpy.data.objects['tay_body_rig']

for pb in rig.pose.bones:
    for c in list(pb.constraints):
        pb.constraints.remove(c)
    pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.rotation_euler = (0, 0, 0); pb.scale = (1, 1, 1)

meta_parent = {b.name: b.parent.name if b.parent else None for b in meta.data.bones}

for o in bpy.context.view_layer.objects:
    o.select_set(False)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
eb = rig.data.edit_bones
for b in eb:
    if not b.name.startswith('DEF-') or b.parent and b.parent.name.startswith('DEF-'):
        continue
    src = meta_parent.get(b.name[4:])
    if src is None:
        b.parent = None
        continue
    # A split chain (thigh -> DEF-thigh + DEF-thigh.001) ends in the .001 segment,
    # unless the metarig has its own bone with that name (spine.001).
    split_end = f'{src}.001' not in meta_parent and eb.get(f'DEF-{src}.001')
    target = split_end or eb.get(f'DEF-{src}')
    b.use_connect = False
    b.parent = target
    print('reparent', b.name, '->', target.name)
bpy.ops.object.mode_set(mode='OBJECT')

body.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', use_selection=True,
    export_def_bones=True, export_apply=False, export_animations=False,
    export_materials='NONE', export_yup=True,
)
print("EXPORTED", out, os.path.getsize(out))
