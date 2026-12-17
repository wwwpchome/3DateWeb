"""Export a Blender venue to a glTF binary that 绘约 can seat and film.

The Three.js loader looks for these empties. Their local -Z axis points at the
subject, the same way a Blender camera looks:

  seat_A, seat_B, camera_wide, camera_A, camera_B

Run inside Blender:

  blender your_scene.blend --background --python blender/export_venue_template.py -- --out venue.glb

Build a starter cafe instead of using the current file:

  blender --background --python blender/export_venue_template.py -- --template --out cafe.glb

Without --template the current scene is kept. Missing anchors are added.
The exporter turns on Draco when this Blender build exposes that option.
"""

from __future__ import annotations

import sys


def argv_after_double_dash() -> list[str]:
    if "--" not in sys.argv:
        return []
    return sys.argv[sys.argv.index("--") + 1 :]


def yup_to_blender(x: float, y: float, z: float) -> tuple[float, float, float]:
    """glTF Y-up (x, y, z) -> Blender Z-up (x, -z, y)."""
    return (x, -z, y)


def ensure_anchor(name: str, location: tuple[float, float, float], target: tuple[float, float, float]):
    import bpy
    from mathutils import Vector

    obj = bpy.data.objects.get(name)
    if obj is None:
        obj = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(obj)
    obj.empty_display_type = "ARROWS"
    obj.empty_display_size = 0.18
    obj.location = location
    direction = Vector(target) - Vector(location)
    if direction.length < 1e-5:
        direction = Vector((0.0, 1.0, 0.0))
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


def add_template_cafe():
    import bpy

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.52, depth=0.06, location=(0.0, 0.0, 0.74))
    table = bpy.context.active_object
    table.name = "cafe_table"
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.1, depth=0.7, location=(0.0, 0.0, 0.35))
    bpy.context.active_object.name = "cafe_pedestal"
    bpy.ops.object.light_add(type="POINT", location=(0.0, 0.0, 2.1))
    light = bpy.context.active_object
    light.data.energy = 40
    light.data.color = (1.0, 0.82, 0.62)


def add_contract_anchors():
    seats = {
        "seat_A": ((-0.62, 0.5, 0.05), (0.02, 0.5, 0.72)),
        "seat_B": ((0.62, 0.5, 0.05), (-0.02, 0.5, 0.72)),
        "camera_wide": ((0.15, 1.42, 2.55), (0.0, 1.02, 0.05)),
        "camera_A": ((-1.15, 1.22, 1.15), (-0.45, 1.12, 0.2)),
        "camera_B": ((1.15, 1.22, 1.15), (0.45, 1.12, 0.2)),
    }
    for name, (position, target) in seats.items():
        ensure_anchor(name, yup_to_blender(*position), yup_to_blender(*target))


def export_glb(path: str):
    import bpy

    operator = bpy.ops.export_scene.gltf
    names = {prop.identifier for prop in operator.get_rna_type().properties}
    kwargs = {}

    def put(key: str, value):
        if key in names:
            kwargs[key] = value

    put("filepath", path)
    put("export_format", "GLB")
    put("export_apply", True)
    put("export_yup", True)
    put("export_cameras", True)
    put("export_lights", True)
    put("export_draco_mesh_compression_enable", True)
    put("export_draco_mesh_compression_level", 6)
    operator(**kwargs)


def main():
    args = argv_after_double_dash()
    out = "venue.glb"
    if "--out" in args:
        index = args.index("--out")
        if index + 1 < len(args):
            out = args[index + 1]
    if "--template" in args:
        add_template_cafe()
    add_contract_anchors()
    export_glb(out)
    print(f"exported {out}")


if __name__ == "__main__":
    main()
