# Export one play element from the Blend Swap "Playground" file to GLB for three.js.
# Usage: /Applications/Blender.app/Contents/MacOS/Blender -b "Playground/Детская площадка.blend" --python tools/export_playground.py -- carousel
# The file holds nine play elements joined into one mesh. This script keeps only the loose
# parts that lie fully inside the element's box on the ground, so the other eight go away.
# The materials mix Cycles shaders and two image textures; glTF gets plain colours instead.
# The mesh is exported upright, with its centre on the ground at the origin.
import bpy, bmesh, math, os, sys
from mathutils import Matrix, Vector

project = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Each element's box on the ground, in Blender coordinates (metres, Z up).
# Found by listing the loose parts of the mesh. A loose part that sticks out of the box
# (a leg of the swing next to the tower, for example) is not kept.
PIECES = {
    'bench': (1.7, 3.9, -7.2, -6.5),
    'parallelbars': (-1.4, -0.5, -7.3, -5.6),
    'pullupbars': (-7, -2, 1.9, 2.1),
    'climbingframe': (-4, -2.9, -7.2, -3),
    'carousel': (3.9, 6.3, -4.5, -2.1),  # the merry-go-round, 2 m wide
    'tower': (-0.5, 3.9, -2.95, 3.65),  # the play house with the slide and two sets of steps
    'seesaw': (0.4, 1.4, -6.6, -3.2),  # the plank is 3 m long
    'springrider': (2.45, 3.75, -5.35, -4.75),  # the little motorbike on a spring
    'swing': (-1.9, -0.2, -3.7, -0.9),  # two seats on one frame, 2.6 m long
}

# A part that moves in the game gets its own object, named "<piece>_<part>". It is turned
# level and its origin is put on its pivot, so three.js can turn it around that point.
# moves(lo, hi): True for the loose parts (by their bounding box) that belong to this moving part.
MOVING = {
    'seesaw': [dict(
        part='plank',
        moves=lambda lo, hi: not (hi.z < 0.48 and lo.y > -5.25 and hi.y < -4.6),  # all but the stand and its axle
        pivot=Vector((0.875, -4.915, 0.445)),  # the middle of the axle
        tilt=math.atan2(0.66, 2.94),  # the plank rises 0.66 m over its 2.94 m length
    )],
    'springrider': [dict(
        part='body',
        moves=lambda lo, hi: hi.z >= 0.03,  # only the plate on the ground stays still
        pivot=Vector((3.11, -5.048, 0.022)),  # the bottom of the spring
        tilt=0,
    )],
    # Two seats. Each one hangs on two bars from the top beam, and turns around the middle of the beam.
    # The frame and the beam are longer than one seat, so they match neither seat and stay still.
    'swing': [
        dict(part='seat_a', moves=lambda lo, hi: lo.y > -3.2 and hi.y < -2.5, pivot=Vector((-1.07, -2.845, 2.42)), tilt=0),
        dict(part='seat_b', moves=lambda lo, hi: lo.y > -2.1 and hi.y < -1.4, pivot=Vector((-1.07, -1.755, 2.42)), tilt=0),
    ],
}
name = sys.argv[sys.argv.index('--') + 1]
X_MIN, X_MAX, Y_MIN, Y_MAX = PIECES[name]
out = os.path.join(project, "public", "models", name + ".glb")

# English names and colours. The colours are the diffuse colours of the original materials.
materials = {
    'ДетскаяДерево': ('wood', (0.52, 0.44, 0.29)),
    'ДетскаяДерево2': ('wood_dark', (0.15, 0.09, 0.06)),
    'ДетскаяКресло2': ('seat_dark', (0.16, 0.14, 0.11)),
    'Детскаякресло': ('seat', (0.13, 0.12, 0.12)),
    'ДетскаяМеталл1': ('metal_yellow', (0.8, 0.56, 0.06)),
    'ДетскаяМеталл2': ('metal_black', (0.05, 0.05, 0.05)),
    'ДнтскаяМеталл3': ('metal_green', (0.07, 0.33, 0.03)),
    'ДетскаяМеталл4': ('metal_blue', (0.07, 0.1, 0.64)),
    'ДетскаяМеталл5': ('metal_red', (0.55, 0.02, 0.02)),
    'ДетскаяМеталл6': ('metal_grey', (0.23, 0.23, 0.23)),
}

obj = bpy.data.objects['ДетПлощадка']
for o in list(bpy.data.objects):
    if o is not obj:
        bpy.data.objects.remove(o)

# Group the vertices into loose parts (pieces not joined by any edge).
def loose_parts(bm):
    bm.verts.ensure_lookup_table()
    parent = list(range(len(bm.verts)))
    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for e in bm.edges:
        parent[root(e.verts[0].index)] = root(e.verts[1].index)
    parts = {}
    for v in bm.verts:
        parts.setdefault(root(v.index), []).append(v)
    return parts.values()

def bounds(verts):
    lo = Vector((min(v.co.x for v in verts), min(v.co.y for v in verts), min(v.co.z for v in verts)))
    hi = Vector((max(v.co.x for v in verts), max(v.co.y for v in verts), max(v.co.z for v in verts)))
    return lo, hi

# Keep the parts that lie fully inside the box. keep(lo, hi) decides for each part.
def keep_parts(o, keep):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    drop = [v for part in loose_parts(bm) if not keep(*bounds(part)) for v in part]
    bmesh.ops.delete(bm, geom=drop, context='VERTS')
    bm.to_mesh(o.data)
    bm.free()

# Bake the object transform into the mesh, then cut out the element.
obj.data.transform(obj.matrix_world)
obj.matrix_world.identity()
keep_parts(obj, lambda lo, hi: X_MIN < lo.x and hi.x < X_MAX and Y_MIN < lo.y and hi.y < Y_MAX)

# Move the centre of the box to the origin and the lowest point to the ground.
lo, hi = bounds(obj.data.vertices)
shift = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
obj.data.transform(Matrix.Translation(-shift))
obj.name = name
objects = [obj]

# Split off each moving part, turn it level around its pivot, and put its origin there.
for m in MOVING.get(name, []):
    pivot = m['pivot'] - shift
    part = obj.copy()
    part.data = obj.data.copy()
    bpy.context.scene.collection.objects.link(part)
    keep_parts(part, lambda lo, hi: m['moves'](lo + shift, hi + shift))
    part.data.transform(Matrix.Rotation(m['tilt'], 4, 'X') @ Matrix.Translation(-pivot))
    part.location = pivot
    part.name = name + '_' + m['part']
    objects.append(part)
# What no moving part took stays in the first object.
keep_parts(obj, lambda lo, hi: not any(m['moves'](lo + shift, hi + shift) for m in MOVING.get(name, [])))

# Remove the material slots that no face uses any more.
for o in objects:
    bpy.context.view_layer.objects.active = o
    used = {p.material_index for p in o.data.polygons}
    for i in reversed(range(len(o.material_slots))):
        if i not in used:
            o.active_material_index = i
            bpy.ops.object.material_slot_remove()

for mat in {slot.material for o in objects for slot in o.material_slots}:
    mat_name, color = materials[mat.name]
    mat.name = mat_name
    nodes = mat.node_tree.nodes
    nodes.clear()
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Metallic'].default_value = 0.4 if mat_name.startswith('metal') else 0
    bsdf.inputs['Roughness'].default_value = 0.45 if mat_name.startswith('metal') else 0.8
    mat.node_tree.links.new(bsdf.outputs['BSDF'], nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])

for o in objects:
    o.select_set(True)
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    print("OBJECT", o.name, "AT", tuple(round(x, 3) for x in o.location), "TRIS", tris, "MATERIALS", [s.material.name for s in o.material_slots])
print("SIZE", tuple(round(x, 2) for x in hi - lo), "SHIFT", tuple(round(x, 3) for x in shift))

bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', use_selection=True,
    export_apply=True, export_animations=False, export_texcoords=False, export_materials='EXPORT', export_yup=True,
)
print("EXPORTED", out, os.path.getsize(out))
