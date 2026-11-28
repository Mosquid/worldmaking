# Export the three flower meshes from grass.blend to GLB for three.js.
# Usage: /Applications/Blender.app/Contents/MacOS/Blender -b grass.blend --python tools/export_flowers.py
# The grass in grass.blend is hair particles, which glTF cannot hold; the game draws its own grass.
# Each flower is exported at the origin, upright, base at z = 0, subdivision applied.
import bpy, os

out = os.path.join(os.path.dirname(bpy.data.filepath), "public", "models", "flowers.glb")
names = ['flower', 'flower.001', 'flower.002']

# Remove everything else, so particle copies of the flowers are not exported too.
for o in list(bpy.data.objects):
    if o.name not in names:
        bpy.data.objects.remove(o)

# The flowers sit in a collection that is excluded from the view layer; link them to the scene.
for name in names:
    o = bpy.data.objects[name]
    if o.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(o)
    o.hide_set(False)
    o.hide_viewport = False
for o in bpy.context.view_layer.objects:
    o.select_set(False)
for name in names:
    o = bpy.data.objects[name]
    o.location = (0, 0, 0)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    # Put the base of the stem at the origin.
    zmin = min(v.co.z for v in o.data.vertices)
    for v in o.data.vertices:
        v.co.z -= zmin
    o.select_set(False)

# These 2011 materials route through an inactive output node, so the exporter finds no colour.
# Rebuild each as a single Principled BSDF with the same base colour.
for mat in {m for name in names for m in bpy.data.objects[name].data.materials}:
    nodes = mat.node_tree.nodes
    color = next(n for n in nodes if n.bl_idname == 'ShaderNodeBsdfPrincipled').inputs['Base Color'].default_value[:]
    nodes.clear()
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Base Color'].default_value = color
    out_node = nodes.new('ShaderNodeOutputMaterial')
    mat.node_tree.links.new(bsdf.outputs['BSDF'], out_node.inputs['Surface'])

for name in names:
    bpy.data.objects[name].select_set(True)
bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', use_selection=True,
    export_apply=True, export_animations=False, export_materials='EXPORT', export_yup=True,
)
print("EXPORTED", out, os.path.getsize(out))
