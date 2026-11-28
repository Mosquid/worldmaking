# Export the mushroom from MushroomShader.blend to GLB for three.js.
# Usage: /Applications/Blender.app/Contents/MacOS/Blender -b MushroomShader.blend --python tools/export_mushroom.py
# The cap uses a procedural Cycles node group that glTF cannot hold, so the materials are
# replaced with plain colours named 'cap', 'gills' and 'stem'; src/mushrooms.js shades them.
# The file assigns no faces to 'gills'; src/mushrooms.js colours the underside of the cap instead.
# The mesh is exported upright, with the base of the stem at the origin.
import bpy, os

out = os.path.join(os.path.dirname(bpy.data.filepath), "public", "models", "mushroom.glb")
STEM, CAP = 'Plane.016', 'Plane.017'

for o in list(bpy.data.objects):
    if o.name not in (STEM, CAP):
        bpy.data.objects.remove(o)

stem, cap = bpy.data.objects[STEM], bpy.data.objects[CAP]
for o in (stem, cap):
    if o.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(o)
# The cap renders at subdivision level 5 (~170k faces); level 2 keeps the shape at ~2.7k.
# The thin stem needs only level 1.
for o, level in ((stem, 1), (cap, 2)):
    for m in o.modifiers:
        if m.type == 'SUBSURF':
            m.levels = level

materials = {'Material.011': ('cap', (0.35, 0.2, 0.12)), 'Material.002': ('gills', (0.8, 0.28, 0.09)), 'Material.003': ('stem', (0.7, 0.53, 0.15))}
for old, (name, color) in materials.items():
    mat = bpy.data.materials[old]
    mat.name = name
    nodes = mat.node_tree.nodes
    nodes.clear()
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    mat.node_tree.links.new(bsdf.outputs['BSDF'], nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])

# Only the stem and cap are left in the file, so selecting them selects everything.
for o in (stem, cap):
    o.select_set(True)
bpy.context.view_layer.objects.active = stem
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Move both meshes so the lowest point of the stem sits at the origin.
low = min(stem.data.vertices, key=lambda v: v.co.z).co.copy()
for o in (stem, cap):
    for v in o.data.vertices:
        v.co -= low

bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', use_selection=True,
    export_apply=True, export_animations=False, export_texcoords=False, export_materials='EXPORT', export_yup=True,
)
print("EXPORTED", out, os.path.getsize(out))
