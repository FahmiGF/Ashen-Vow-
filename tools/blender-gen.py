# Ashen Vow — Blender asset generator (v0.48.0 pipeline extension).
#
# Headless bpy authoring for the assets declared in src/blender_assets.js.
# It builds procedural low-poly geometry, rigs it with a small armature,
# bakes Idle / Walk / Attack actions (towers bake Idle / Fire), renders an
# EEVEE still and exports GLB.
#
#   blender -b --factory-startup -P tools/blender-gen.py -- <project-root> [only...]
#
# <project-root> is the repository root (forward slashes are fine on Windows).
# [only...] filters asset ids, e.g. "warden" or "cinder moba".
#
# The script is idempotent: every asset rebuilds its scene from an empty file,
# overwrites its GLB/PNG, and reports a one-line result. It never edits the
# game's runtime data; wiring lives in src/blender_assets.js.

import bpy
import math
import os
import sys
import random

TAU = math.pi * 2
DEG = math.radians


# ── scene plumbing ─────────────────────────────────────────────────────────

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _material_cache.clear()
    random.seed(7)


_material_cache = {}


def material(color, metallic=0.0, rough=0.55, emission=None, strength=0.0):
    key = (tuple(color), metallic, rough, tuple(emission or ()), strength)
    if key in _material_cache:
        return _material_cache[key]
    mat = bpy.data.materials.new("m_" + str(len(_material_cache)))
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    if emission:
        for name in ("Emission Color", "Emission"):
            if name in bsdf.inputs:
                bsdf.inputs[name].default_value = (*emission, 1.0)
                break
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = strength
    _material_cache[key] = mat
    return mat


def _finish(obj, color, metallic, rough, emission, strength, rotation):
    obj.rotation_euler = [DEG(a) for a in rotation]
    obj.data.materials.append(material(color, metallic, rough, emission, strength))
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return obj


def cube(loc, size, color, rotation=(0, 0, 0), metallic=0.0, rough=0.55, emission=None, strength=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.scale = size
    return _finish(obj, color, metallic, rough, emission, strength, rotation)


def cylinder(loc, radius, depth, color, rotation=(0, 0, 0), vertices=12,
             metallic=0.0, rough=0.55, emission=None, strength=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    obj = bpy.context.object
    return _finish(obj, color, metallic, rough, emission, strength, rotation)


def cone(loc, r1, r2, depth, color, rotation=(0, 0, 0), vertices=12,
         metallic=0.0, rough=0.55, emission=None, strength=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=r1, radius2=r2, depth=depth, location=loc)
    obj = bpy.context.object
    return _finish(obj, color, metallic, rough, emission, strength, rotation)


def sphere(loc, radius, color, scale=(1, 1, 1), rotation=(0, 0, 0),
           metallic=0.0, rough=0.55, emission=None, strength=0.0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=radius, location=loc)
    obj = bpy.context.object
    obj.scale = scale
    return _finish(obj, color, metallic, rough, emission, strength, rotation)


def torus(loc, major, minor, color, rotation=(0, 0, 0), scale=(1, 1, 1),
          metallic=0.0, rough=0.55, emission=None, strength=0.0):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=18, minor_segments=6, location=loc)
    obj = bpy.context.object
    obj.scale = scale
    return _finish(obj, color, metallic, rough, emission, strength, rotation)


def plane(loc, size, color, rotation=(0, 0, 0), metallic=0.0, rough=0.7, emission=None, strength=0.0):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc)
    obj = bpy.context.object
    obj.scale = (size[0], size[1], 1)
    return _finish(obj, color, metallic, rough, emission, strength, rotation)


# ── rigging ────────────────────────────────────────────────────────────────

def assign_bone(obj, bone):
    group = obj.vertex_groups.new(name=bone)
    group.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')


def build_armature(bones):
    data = bpy.data.armatures.new("rig")
    arm = bpy.data.objects.new("rig", data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (head, tail, parent) in bones.items():
        bone = data.edit_bones.new(name)
        bone.head = head
        bone.tail = tail
        if parent:
            bone.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    for pose in arm.pose.bones:
        pose.rotation_mode = 'XYZ'
    return arm


def join_parts(parts):
    """Join (object, bone) pairs and bind the result to `arm`."""
    for obj, bone in parts:
        assign_bone(obj, bone)
    bpy.ops.object.select_all(action='DESELECT')
    for obj, _ in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0][0]
    bpy.ops.object.join()
    return bpy.context.object


def animate(arm, clip, frames):
    """Create one action. frames: {frame: {bone: {rot:(x,y,z), loc:(x,y,z)}}}."""
    if not arm.animation_data:
        arm.animation_data_create()
    action = bpy.data.actions.new(clip)
    action.use_fake_user = True
    arm.animation_data.action = action
    for frame, bones in frames.items():
        for bone_name, pose in bones.items():
            bone = arm.pose.bones.get(bone_name)
            if not bone:
                continue
            if 'rot' in pose:
                bone.rotation_euler = [DEG(a) for a in pose['rot']]
                bone.keyframe_insert('rotation_euler', frame=frame)
            if 'loc' in pose:
                bone.location = pose['loc']
                bone.keyframe_insert('location', frame=frame)
    action.use_frame_range = True
    action.frame_start = 1
    action.frame_end = max(frames)
    arm.animation_data.action = None
    track = arm.animation_data.nla_tracks.new()
    track.name = clip
    strip = track.strips.new(clip, 1, action)
    strip.name = clip
    return action


def idle_attack_actions(arm, idle_amp=3.0, attack=None):
    idle = {
        1: {'root': {'loc': (0, 0, 0)}, 'torso': {'rot': (0, 0, 0)}},
        20: {'root': {'loc': (0, 0, 0.035)}, 'torso': {'rot': (idle_amp, 0, 0)}},
        40: {'root': {'loc': (0, 0, 0)}, 'torso': {'rot': (0, 0, 0)}},
    }
    walk = {
        1: {'leg_l': {'rot': (24, 0, 0)}, 'leg_r': {'rot': (-24, 0, 0)}, 'arm_l': {'rot': (-18, 0, 0)}, 'arm_r': {'rot': (18, 0, 0)}},
        12: {'leg_l': {'rot': (-24, 0, 0)}, 'leg_r': {'rot': (24, 0, 0)}, 'arm_l': {'rot': (18, 0, 0)}, 'arm_r': {'rot': (-18, 0, 0)}},
        24: {'leg_l': {'rot': (24, 0, 0)}, 'leg_r': {'rot': (-24, 0, 0)}, 'arm_l': {'rot': (-18, 0, 0)}, 'arm_r': {'rot': (18, 0, 0)}},
    }
    attack = attack or {
        1: {'arm_r': {'rot': (-70, 0, 0)}, 'torso': {'rot': (0, 0, 0)}},
        6: {'arm_r': {'rot': (95, 0, 0)}, 'torso': {'rot': (16, 0, 0)}},
        14: {'arm_r': {'rot': (-10, 0, 0)}, 'torso': {'rot': (-6, 0, 0)}},
        24: {'arm_r': {'rot': (0, 0, 0)}, 'torso': {'rot': (0, 0, 0)}},
    }
    animate(arm, 'Idle', idle)
    animate(arm, 'Walk', walk)
    animate(arm, 'Attack', attack)


# ── rendering ──────────────────────────────────────────────────────────────

def setup_render(width, height, sky=(0.02, 0.02, 0.03), transparent=True):
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    scene.render.image_settings.compression = 70
    scene.eevee.taa_render_samples = 24
    # Standard view transform keeps the emission accents (lava, spores, glass)
    # readable instead of washing them to white through AgX.
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = -0.15
    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (*sky, 1.0)
    bg.inputs[1].default_value = 0.6
    scene.world = world
    return scene


def add_camera(location, target, lens=50):
    data = bpy.data.cameras.new("camera")
    data.lens = lens
    cam = bpy.data.objects.new("camera", data)
    bpy.context.collection.objects.link(cam)
    cam.location = location
    direction = (target[0] - location[0], target[1] - location[1], target[2] - location[2])
    from mathutils import Vector
    cam.rotation_euler = Vector(direction).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam
    return cam


def add_light(kind, location, energy, color=(1, 1, 1), size=3.0, target=(0, 0, 1.2)):
    data = bpy.data.lights.new("light", type=kind)
    data.energy = energy
    data.color = color
    if kind == 'AREA':
        data.size = size
    obj = bpy.data.objects.new("light", data)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    direction = (target[0] - location[0], target[1] - location[1], target[2] - location[2])
    from mathutils import Vector
    obj.rotation_euler = Vector(direction).to_track_quat('-Z', 'Y').to_euler()
    return obj


def render_to(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def tri_count(mesh_obj):
    return sum(max(1, len(p.vertices) - 2) for p in mesh_obj.data.polygons)


def ensure_uvs(mesh_obj):
    if mesh_obj.data.uv_layers:
        return
    bpy.ops.object.select_all(action='DESELECT')
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')


def apply_modifier(mesh_obj, mod):
    bpy.ops.object.select_all(action='DESELECT')
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def normalize_tri_budget(mesh_obj, min_tris, max_tris):
    """Adjust mesh triangle count into [min_tris, max_tris] while preserving vertex groups."""
    tri_mod = mesh_obj.modifiers.new("Triangulate", 'TRIANGULATE')
    apply_modifier(mesh_obj, tri_mod)

    count = tri_count(mesh_obj)
    if count < min_tris:
        sub = mesh_obj.modifiers.new("Subsurf", 'SUBSURF')
        sub.subdivision_type = 'SIMPLE'
        sub.levels = 1
        sub.render_levels = 1
        apply_modifier(mesh_obj, sub)
        tri2 = mesh_obj.modifiers.new("Triangulate2", 'TRIANGULATE')
        apply_modifier(mesh_obj, tri2)
        count = tri_count(mesh_obj)

    if count > max_tris:
        target = int((min_tris + max_tris) * 0.5)
        dec = mesh_obj.modifiers.new("DecimateLOD0", 'DECIMATE')
        dec.decimate_type = 'COLLAPSE'
        dec.ratio = max(0.08, min(0.98, target / max(1, count)))
        apply_modifier(mesh_obj, dec)
    return tri_count(mesh_obj)


def export_glb(path, objects):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_animations=True,
        export_animation_mode='ACTIONS',
        export_skins=True,
        export_materials='EXPORT',
    )


def export_with_lod1(arm, mesh_obj, lod0_path, lod1_path, decimate_ratio=0.54):
    """Export LOD0 and a 40-50% decimated LOD1 GLB."""
    ensure_uvs(mesh_obj)
    export_objs = [o for o in (arm, mesh_obj) if o is not None]
    export_glb(lod0_path, export_objs)

    lod1_mesh = mesh_obj.copy()
    lod1_mesh.data = mesh_obj.data.copy()
    lod1_mesh.name = f"{mesh_obj.name}_LOD1"
    bpy.context.collection.objects.link(lod1_mesh)
    if arm:
        lod1_mesh.parent = arm
    dec = lod1_mesh.modifiers.new("DecimateLOD1", 'DECIMATE')
    dec.decimate_type = 'COLLAPSE'
    dec.ratio = decimate_ratio
    apply_modifier(lod1_mesh, dec)
    export_lod1_objs = [o for o in (arm, lod1_mesh) if o is not None]
    export_glb(lod1_path, export_lod1_objs)
    lod1_tris = tri_count(lod1_mesh)
    bpy.data.objects.remove(lod1_mesh, do_unlink=True)
    return tri_count(mesh_obj), lod1_tris


# ── campaign bosses ────────────────────────────────────────────────────────
# Each builder returns (parts, bones, idle_amp, attack_override).

def boss_warden():
    steel = (0.20, 0.20, 0.23)
    dark = (0.09, 0.09, 0.11)
    ember = (1.0, 0.35, 0.10)
    gold = (0.62, 0.45, 0.20)
    bones = {
        'root': ((0, 0, 0), (0, 0, 0.95), None),
        'torso': ((0, 0, 0.95), (0, 0, 1.55), 'root'),
        'head': ((0, 0, 1.55), (0, 0, 1.92), 'torso'),
        'arm_l': ((-0.42, 0, 1.50), (-0.66, 0, 1.02), 'torso'),
        'arm_r': ((0.42, 0, 1.50), (0.66, 0, 1.02), 'torso'),
        'leg_l': ((-0.20, 0, 0.92), (-0.20, 0, 0.04), 'root'),
        'leg_r': ((0.20, 0, 0.92), (0.20, 0, 0.04), 'root'),
    }
    parts = [
        (cube((0, 0, 1.22), (0.62, 0.36, 0.62), steel, rough=0.35, metallic=0.65), 'torso'),
        (cube((0, 0, 1.58), (0.40, 0.32, 0.22), dark, rough=0.4, metallic=0.5), 'head'),
        (cone((0, 0, 1.85), 0.24, 0.02, 0.30, steel, metallic=0.7, rough=0.3), 'head'),
        (cone((-0.22, 0, 1.80), 0.07, 0.0, 0.34, gold, rotation=(0, 30, 0), metallic=0.8, rough=0.25), 'head'),
        (cone((0.22, 0, 1.80), 0.07, 0.0, 0.34, gold, rotation=(0, -30, 0), metallic=0.8, rough=0.25), 'head'),
        (cube((0, -0.20, 1.30), (0.30, 0.05, 0.16), ember, emission=ember, strength=2.0), 'torso'),
        (sphere((-0.50, 0, 1.52), 0.20, steel, scale=(1.1, 0.9, 0.7), metallic=0.6, rough=0.35), 'torso'),
        (sphere((0.50, 0, 1.52), 0.20, steel, scale=(1.1, 0.9, 0.7), metallic=0.6, rough=0.35), 'torso'),
        (cylinder((-0.60, 0, 1.24), 0.10, 0.52, dark, metallic=0.5, rough=0.4), 'arm_l'),
        (cylinder((0.60, 0, 1.24), 0.10, 0.52, dark, metallic=0.5, rough=0.4), 'arm_r'),
        (cylinder((-0.20, 0, 0.50), 0.11, 0.88, dark, metallic=0.45, rough=0.45), 'leg_l'),
        (cylinder((0.20, 0, 0.50), 0.11, 0.88, dark, metallic=0.45, rough=0.45), 'leg_r'),
        (cylinder((0.72, 0, 1.05), 0.035, 1.25, (0.28, 0.18, 0.10), rotation=(0, 8, 0), rough=0.7), 'arm_r'),
        (cube((0.86, 0, 1.60), (0.42, 0.07, 0.34), steel, rotation=(0, -12, 0), metallic=0.75, rough=0.28), 'arm_r'),
        (cube((0.70, 0, 1.60), (0.10, 0.09, 0.26), ember, emission=ember, strength=1.8), 'arm_r'),
    ]
    return parts, bones, 2.5, None


def boss_wyrm():
    dark = (0.11, 0.09, 0.10)
    ember = (1.0, 0.42, 0.12)
    bone = (0.55, 0.48, 0.38)
    bones = {
        'root': ((0, 0, 0.9), (0, 0, 1.35), None),
        'spine': ((0, 0, 1.35), (0, -0.55, 1.55), 'root'),
        'neck': ((0, -0.55, 1.55), (0, -0.95, 1.95), 'spine'),
        'head': ((0, -0.95, 1.95), (0, -1.35, 2.12), 'neck'),
        'wing_l': ((-0.30, -0.20, 1.55), (-1.30, 0.05, 1.85), 'spine'),
        'wing_r': ((0.30, -0.20, 1.55), (1.30, 0.05, 1.85), 'spine'),
        'tail': ((0, 0.25, 1.20), (0, 1.35, 0.60), 'root'),
    }
    parts = [
        (sphere((0, 0.10, 1.28), 0.55, dark, scale=(0.92, 1.30, 0.82), rough=0.5), 'root'),
        (sphere((0, -0.38, 1.40), 0.45, dark, scale=(0.92, 0.95, 0.95), rough=0.5), 'spine'),
        (sphere((0, -0.66, 1.58), 0.34, dark, scale=(0.85, 0.9, 0.95), rough=0.5), 'neck'),
        (sphere((0, -0.86, 1.78), 0.28, dark, scale=(0.85, 0.9, 0.95), rough=0.5), 'neck'),
        (cube((0, -1.10, 2.02), (0.44, 0.48, 0.34), dark, rough=0.42), 'head'),
        (cube((0, -1.44, 1.96), (0.30, 0.34, 0.20), dark, rough=0.42), 'head'),
        (cube((0, -1.40, 1.83), (0.26, 0.30, 0.08), dark, rough=0.5), 'head'),
        (cone((-0.17, -1.02, 2.30), 0.07, 0.0, 0.42, bone, rotation=(-18, 26, 0), rough=0.4), 'head'),
        (cone((0.17, -1.02, 2.30), 0.07, 0.0, 0.42, bone, rotation=(-18, -26, 0), rough=0.4), 'head'),
        (sphere((-0.15, -1.26, 2.09), 0.05, ember, emission=ember, strength=3.2), 'head'),
        (sphere((0.15, -1.26, 2.09), 0.05, ember, emission=ember, strength=3.2), 'head'),
        # Folded wings: a stout limb bone plus a flat membrane, so the body
        # silhouette stays readable instead of being swallowed by cones.
        (cylinder((-0.42, -0.20, 1.56), 0.08, 0.55, dark, rotation=(0, -52, 0), rough=0.55), 'wing_l'),
        (cylinder((0.42, -0.20, 1.56), 0.08, 0.55, dark, rotation=(0, 52, 0), rough=0.55), 'wing_r'),
        (cube((-0.85, -0.05, 1.62), (0.95, 0.06, 0.55), dark, rotation=(0, 0, 16), rough=0.6), 'wing_l'),
        (cube((0.85, -0.05, 1.62), (0.95, 0.06, 0.55), dark, rotation=(0, 0, -16), rough=0.6), 'wing_r'),
        (cone((-1.32, 0.02, 1.55), 0.28, 0.02, 0.55, dark, rotation=(0, 0, 62), rough=0.6), 'wing_l'),
        (cone((1.32, 0.02, 1.55), 0.28, 0.02, 0.55, dark, rotation=(0, 0, -62), rough=0.6), 'wing_r'),
        (sphere((0, 0.72, 1.00), 0.30, dark, scale=(0.7, 1.0, 0.7), rough=0.55), 'tail'),
        (sphere((0, 1.10, 0.76), 0.21, dark, scale=(0.7, 1.0, 0.7), rough=0.55), 'tail'),
        (cone((0, 1.44, 0.58), 0.16, 0.02, 0.50, dark, rotation=(118, 0, 0), rough=0.55), 'tail'),
        (sphere((0, 1.44, 0.58), 0.08, ember, emission=ember, strength=2.4), 'tail'),
    ]
    return parts, bones, 3.0, {
        1: {'wing_l': {'rot': (0, 0, 20)}, 'wing_r': {'rot': (0, 0, -20)}, 'neck': {'rot': (0, 0, 0)}},
        8: {'wing_l': {'rot': (0, 0, -22)}, 'wing_r': {'rot': (0, 0, 22)}, 'neck': {'rot': (-12, 0, 0)}},
        16: {'wing_l': {'rot': (0, 0, 20)}, 'wing_r': {'rot': (0, 0, -20)}, 'neck': {'rot': (6, 0, 0)}},
        26: {'wing_l': {'rot': (0, 0, 20)}, 'wing_r': {'rot': (0, 0, -20)}, 'neck': {'rot': (0, 0, 0)}},
    }


def boss_choir():
    pale = (0.78, 0.76, 0.68)
    robe = (0.24, 0.26, 0.32)
    glow = (0.62, 0.80, 1.0)
    bones = {
        'root': ((0, 0, 0.0), (0, 0, 1.3), None),
        'core': ((0, 0, 1.3), (0, 0, 1.95), 'root'),
        'ring': ((0, 0, 1.55), (0, 0, 1.58), 'core'),
        'mask_l': ((-0.55, 0, 1.60), (-0.55, 0, 1.86), 'ring'),
        'mask_r': ((0.55, 0, 1.60), (0.55, 0, 1.86), 'ring'),
        'mask_f': ((0, -0.55, 1.60), (0, -0.55, 1.86), 'ring'),
    }
    parts = [
        (cone((0, 0, 0.75), 0.52, 0.10, 1.5, robe, rough=0.75), 'root'),
        (sphere((0, 0, 1.52), 0.20, glow, emission=glow, strength=3.2), 'core'),
        (torus((0, 0, 1.62), 0.58, 0.035, pale, rotation=(90, 0, 0), emission=glow, strength=1.2), 'ring'),
        (cone((-0.55, 0, 1.55), 0.20, 0.06, 0.45, robe, rough=0.8), 'mask_l'),
        (cube((-0.55, -0.08, 1.76), (0.18, 0.10, 0.24), pale, rough=0.6), 'mask_l'),
        (cone((0.55, 0, 1.55), 0.20, 0.06, 0.45, robe, rough=0.8), 'mask_r'),
        (cube((0.55, -0.08, 1.76), (0.18, 0.10, 0.24), pale, rough=0.6), 'mask_r'),
        (cone((0, -0.55, 1.55), 0.20, 0.06, 0.45, robe, rough=0.8), 'mask_f'),
        (cube((0, -0.63, 1.76), (0.18, 0.10, 0.24), pale, rough=0.6), 'mask_f'),
    ]
    return parts, bones, 4.0, {
        1: {'ring': {'rot': (0, 0, 0)}, 'mask_l': {'loc': (0, 0, 0)}, 'mask_r': {'loc': (0, 0, 0)}},
        10: {'ring': {'rot': (0, 0, 180)}, 'mask_l': {'loc': (0, 0, 0.12)}, 'mask_r': {'loc': (0, 0, -0.10)}},
        20: {'ring': {'rot': (0, 0, 360)}, 'mask_l': {'loc': (0, 0, 0)}, 'mask_r': {'loc': (0, 0, 0)}},
        30: {'ring': {'rot': (0, 0, 360)}, 'mask_l': {'loc': (0, 0, 0)}, 'mask_r': {'loc': (0, 0, 0)}},
    }


def boss_oathbreaker():
    armor = (0.16, 0.14, 0.18)
    gold = (0.72, 0.52, 0.20)
    ember = (1.0, 0.55, 0.16)
    cape = (0.32, 0.06, 0.10)
    bones = {
        'root': ((0, 0, 0), (0, 0, 1.05), None),
        'torso': ((0, 0, 1.05), (0, 0, 1.85), 'root'),
        'head': ((0, 0, 1.85), (0, 0, 2.30), 'torso'),
        'arm_l': ((-0.55, 0, 1.78), (-0.85, 0, 1.20), 'torso'),
        'arm_r': ((0.55, 0, 1.78), (0.85, 0, 1.20), 'torso'),
        'leg_l': ((-0.26, 0, 1.02), (-0.26, 0, 0.04), 'root'),
        'leg_r': ((0.26, 0, 1.02), (0.26, 0, 0.04), 'root'),
    }
    parts = [
        (cube((0, 0, 1.45), (0.82, 0.44, 0.80), armor, metallic=0.6, rough=0.38), 'torso'),
        (cube((0, 0.02, 2.02), (0.44, 0.36, 0.36), armor, metallic=0.6, rough=0.38), 'head'),
        (cone((0, 0, 2.36), 0.30, 0.05, 0.36, gold, metallic=0.85, rough=0.22), 'head'),
        (cone((-0.22, 0, 2.42), 0.05, 0.0, 0.42, gold, rotation=(0, 26, 0), metallic=0.85, rough=0.2), 'head'),
        (cone((0.22, 0, 2.42), 0.05, 0.0, 0.42, gold, rotation=(0, -26, 0), metallic=0.85, rough=0.2), 'head'),
        (sphere((-0.24, -0.20, 2.06), 0.05, ember, emission=ember, strength=4.0), 'head'),
        (sphere((0.24, -0.20, 2.06), 0.05, ember, emission=ember, strength=4.0), 'head'),
        (sphere((-0.66, 0, 1.80), 0.26, armor, scale=(1.1, 0.9, 0.75), metallic=0.6, rough=0.35), 'torso'),
        (sphere((0.66, 0, 1.80), 0.26, armor, scale=(1.1, 0.9, 0.75), metallic=0.6, rough=0.35), 'torso'),
        (cylinder((-0.76, 0, 1.46), 0.11, 0.60, armor, metallic=0.55, rough=0.4), 'arm_l'),
        (cylinder((0.76, 0, 1.46), 0.11, 0.60, armor, metallic=0.55, rough=0.4), 'arm_r'),
        (cylinder((-0.26, 0, 0.55), 0.14, 1.0, armor, metallic=0.55, rough=0.42), 'leg_l'),
        (cylinder((0.26, 0, 0.55), 0.14, 1.0, armor, metallic=0.55, rough=0.42), 'leg_r'),
        (plane((0, 0.30, 1.35), (0.90, 1.30), cape, rotation=(90, 0, 0), rough=0.85), 'torso'),
        (cylinder((0.88, 0, 1.06), 0.055, 0.52, (0.24, 0.20, 0.16), metallic=0.4, rough=0.5), 'arm_r'),
        (cube((0.88, 0, 1.36), (0.52, 0.10, 0.10), gold, metallic=0.9, rough=0.18), 'arm_r'),
        (cube((0.88, 0, 1.98), (0.18, 0.08, 1.20), gold, metallic=0.9, rough=0.18), 'arm_r'),
        (cone((0.88, 0, 2.66), 0.12, 0.0, 0.32, gold, metallic=0.9, rough=0.16), 'arm_r'),
        (sphere((0.88, 0, 1.36), 0.075, ember, emission=ember, strength=2.4), 'arm_r'),
    ]
    return parts, bones, 2.0, {
        1: {'arm_r': {'rot': (-80, 0, 0)}, 'torso': {'rot': (0, 0, 0)}},
        8: {'arm_r': {'rot': (105, 0, 0)}, 'torso': {'rot': (20, 0, 0)}},
        18: {'arm_r': {'rot': (-14, 0, 0)}, 'torso': {'rot': (-8, 0, 0)}},
        30: {'arm_r': {'rot': (0, 0, 0)}, 'torso': {'rot': (0, 0, 0)}},
    }


def boss_sporebound():
    flesh = (0.30, 0.30, 0.18)
    cap = (0.42, 0.16, 0.46)
    spore = (0.62, 1.0, 0.42)
    bones = {
        'root': ((0, 0, 0), (0, 0, 1.0), None),
        'torso': ((0, 0, 1.0), (0, 0, 1.75), 'root'),
        'head': ((0, 0, 1.75), (0, 0, 2.25), 'torso'),
        'arm_l': ((-0.60, 0, 1.60), (-0.95, 0, 1.05), 'torso'),
        'arm_r': ((0.60, 0, 1.60), (0.95, 0, 1.05), 'torso'),
        'leg_l': ((-0.28, 0, 0.95), (-0.28, 0, 0.04), 'root'),
        'leg_r': ((0.28, 0, 0.95), (0.28, 0, 0.04), 'root'),
    }
    parts = [
        (sphere((0, 0, 1.40), 0.62, flesh, scale=(1.0, 0.85, 1.05), rough=0.8), 'torso'),
        (sphere((0, -0.10, 2.02), 0.30, flesh, scale=(1.0, 0.9, 0.9), rough=0.75), 'head'),
        (sphere((0, -0.05, 2.38), 0.58, cap, scale=(1.25, 1.15, 0.42), rough=0.6), 'head'),
        (sphere((0, -0.05, 2.48), 0.30, spore, scale=(1.2, 1.1, 0.25), emission=spore, strength=2.6), 'head'),
        (sphere((-0.20, -0.34, 2.04), 0.06, spore, emission=spore, strength=4.0), 'head'),
        (sphere((0.20, -0.34, 2.04), 0.06, spore, emission=spore, strength=4.0), 'head'),
        (sphere((-0.70, 0, 1.62), 0.28, cap, scale=(1.0, 0.9, 0.9), rough=0.7), 'torso'),
        (sphere((0.70, 0, 1.62), 0.28, cap, scale=(1.0, 0.9, 0.9), rough=0.7), 'torso'),
        (cylinder((-0.82, 0, 1.30), 0.12, 0.62, flesh, rough=0.8), 'arm_l'),
        (cylinder((0.82, 0, 1.30), 0.12, 0.62, flesh, rough=0.8), 'arm_r'),
        (sphere((-0.90, -0.05, 1.02), 0.16, cap, scale=(1, 1, 0.6), rough=0.7), 'arm_l'),
        (sphere((0.90, -0.05, 1.02), 0.16, cap, scale=(1, 1, 0.6), rough=0.7), 'arm_r'),
        (cylinder((-0.28, 0, 0.52), 0.16, 0.9, flesh, rough=0.8), 'leg_l'),
        (cylinder((0.28, 0, 0.52), 0.16, 0.9, flesh, rough=0.8), 'leg_r'),
        (cone((-0.42, 0.18, 1.30), 0.10, 0.0, 0.55, cap, rotation=(20, 24, 0), rough=0.7), 'torso'),
        (cone((0.42, 0.18, 1.30), 0.10, 0.0, 0.55, cap, rotation=(20, -24, 0), rough=0.7), 'torso'),
    ]
    return parts, bones, 3.4, {
        1: {'arm_l': {'rot': (0, 0, -18)}, 'arm_r': {'rot': (0, 0, 18)}, 'torso': {'rot': (0, 0, 0)}},
        10: {'arm_l': {'rot': (-60, 0, 6)}, 'arm_r': {'rot': (-60, 0, -6)}, 'torso': {'rot': (14, 0, 0)}},
        20: {'arm_l': {'rot': (0, 0, -18)}, 'arm_r': {'rot': (0, 0, 18)}, 'torso': {'rot': (0, 0, 0)}},
        32: {'arm_l': {'rot': (0, 0, -18)}, 'arm_r': {'rot': (0, 0, 18)}, 'torso': {'rot': (0, 0, 0)}},
    }


def boss_root():
    bark = (0.26, 0.19, 0.12)
    moss = (0.24, 0.34, 0.14)
    vow = (0.45, 1.0, 0.62)
    bones = {
        'root': ((0, 0, 0), (0, 0, 0.9), None),
        'trunk': ((0, 0, 0.9), (0, 0, 1.9), 'root'),
        'crown': ((0, 0, 1.9), (0, 0, 2.45), 'trunk'),
        'branch_l': ((-0.25, 0, 1.75), (-1.05, 0, 2.20), 'trunk'),
        'branch_r': ((0.25, 0, 1.75), (1.05, 0, 2.20), 'trunk'),
        'root_l': ((-0.18, 0, 0.15), (-0.75, 0, 0.02), 'root'),
        'root_r': ((0.18, 0, 0.15), (0.75, 0, 0.02), 'root'),
    }
    parts = [
        (cone((0, 0, 1.05), 0.46, 0.24, 2.1, bark, rough=0.9), 'trunk'),
        (sphere((0, 0, 2.18), 0.48, moss, scale=(1.2, 1.0, 0.62), rough=0.95), 'crown'),
        (sphere((0, -0.36, 1.62), 0.14, vow, emission=vow, strength=3.2), 'trunk'),
        (sphere((-0.30, -0.42, 1.92), 0.05, vow, emission=vow, strength=4.0), 'crown'),
        (sphere((0.30, -0.42, 1.92), 0.05, vow, emission=vow, strength=4.0), 'crown'),
        (cone((-0.68, 0, 2.02), 0.15, 0.02, 1.0, bark, rotation=(0, 62, 0), rough=0.9), 'branch_l'),
        (cone((0.68, 0, 2.02), 0.15, 0.02, 1.0, bark, rotation=(0, -62, 0), rough=0.9), 'branch_r'),
        (cone((-0.20, 0, 2.18), 0.10, 0.0, 0.55, moss, rotation=(0, 26, 0), rough=0.9), 'crown'),
        (cone((0.20, 0, 2.18), 0.10, 0.0, 0.55, moss, rotation=(0, -26, 0), rough=0.9), 'crown'),
        (cone((-0.48, 0, 0.30), 0.16, 0.03, 0.95, bark, rotation=(0, 74, 0), rough=0.9), 'root_l'),
        (cone((0.48, 0, 0.30), 0.16, 0.03, 0.95, bark, rotation=(0, -74, 0), rough=0.9), 'root_r'),
    ]
    return parts, bones, 2.2, {
        1: {'branch_l': {'rot': (0, 0, 0)}, 'branch_r': {'rot': (0, 0, 0)}, 'crown': {'rot': (0, 0, 0)}},
        12: {'branch_l': {'rot': (0, -16, 0)}, 'branch_r': {'rot': (0, 16, 0)}, 'crown': {'rot': (0, 0, 8)}},
        22: {'branch_l': {'rot': (0, 10, 0)}, 'branch_r': {'rot': (0, -10, 0)}, 'crown': {'rot': (0, 0, -8)}},
        34: {'branch_l': {'rot': (0, 0, 0)}, 'branch_r': {'rot': (0, 0, 0)}, 'crown': {'rot': (0, 0, 0)}},
    }


BOSS_BUILDERS = {
    'warden': (boss_warden, 'The Fallen Warden', (0, 0, 1.0)),
    'wyrm': (boss_wyrm, 'The Ashen Wyrm', (0, -0.2, 1.4)),
    'choir': (boss_choir, 'The Hollow Choir', (0, 0, 1.2)),
    'oathbreaker': (boss_oathbreaker, 'The Oathbreaker', (0, 0, 1.2)),
    'sporebound': (boss_sporebound, 'The Sporebound', (0, 0, 1.2)),
    'root': (boss_root, 'Root of the First Vow', (0, 0, 1.2)),
}


def build_character(kind, out_root):
    builder, label, focus = BOSS_BUILDERS[kind]
    reset_scene()
    parts, bones, idle_amp, attack = builder()
    arm = build_armature(bones)
    mesh = join_parts(parts)
    lod0_tris = normalize_tri_budget(mesh, 1650, 3600)
    modifier = mesh.modifiers.new("Armature", 'ARMATURE')
    modifier.object = arm
    mesh.parent = arm
    idle_attack_actions(arm, idle_amp, attack)

    setup_render(512, 512, sky=(0.015, 0.017, 0.022), transparent=True)
    if kind == 'wyrm':
        add_camera((2.4, -6.2, 1.9), (0, -0.3, 1.5), lens=50)
    else:
        add_camera((1.6, -5.2, 2.4), focus, lens=52)
    add_light('AREA', (3.2, -3.4, 4.8), 700, (1.0, 0.86, 0.70), 4.0, focus)
    add_light('AREA', (-3.6, -1.8, 2.6), 260, (0.55, 0.66, 1.0), 4.0, focus)
    add_light('AREA', (0.4, 3.4, 3.6), 420, (1.0, 0.42, 0.28), 3.0, focus)

    render_to(os.path.join(out_root, 'assets', 'blender', 'renders', f'char_{kind}.png'))
    lod0_path = os.path.join(out_root, 'assets', 'blender', 'characters', f'{kind}.glb')
    lod1_path = os.path.join(out_root, 'assets', 'blender', 'characters', f'{kind}_lod1.glb')
    _, lod1_tris = export_with_lod1(arm, mesh, lod0_path, lod1_path, decimate_ratio=0.54)
    return f"boss {kind} · {label} ({lod0_tris}/{lod1_tris} tris)"


# ── Wave Defense towers ────────────────────────────────────────────────────
# Every tower is a two-bone rig: a fixed base and a turret head that sways on
# Idle and recoils on Fire. The exporter names the joined mesh and armature so
# the runtime loader sees the same <id>_Mesh / <id>_Armature contract as the
# twenty committed towers.

TOWER_STONE = (0.17, 0.18, 0.21)
TOWER_TRIM = (0.38, 0.40, 0.47)
TOWER_WOOD = (0.30, 0.21, 0.13)
TOWER_STEEL = (0.52, 0.55, 0.62)
TOWER_GOLD = (0.72, 0.55, 0.22)
TOWER_VIOLET = (0.62, 0.44, 1.0)
TOWER_EMBER = (1.0, 0.46, 0.12)


def tower_bones(top=1.7):
    return {
        'base': ((0, 0, 0.0), (0, 0, 0.42), None),
        'turret_head': ((0, 0, 0.55), (0, 0, top), 'base'),
    }


def tower_footing(radius=0.62, color=TOWER_STONE, trim=TOWER_TRIM):
    return [
        (cylinder((0, 0, 0.12), radius, 0.24, color, vertices=10), 'base'),
        (cylinder((0, 0, 0.30), radius * 0.76, 0.14, trim, vertices=10, metallic=0.45, rough=0.4), 'base'),
    ]


def tower_storm_lance():
    bones = tower_bones(1.95)
    parts = tower_footing()
    parts += [
        (cone((0, 0, 0.95), 0.26, 0.16, 0.55, TOWER_TRIM, metallic=0.5, rough=0.4), 'base'),
        (cylinder((0, 0, 1.20), 0.11, 1.10, TOWER_STEEL, metallic=0.65, rough=0.3), 'turret_head'),
        (torus((0, 0, 1.02), 0.22, 0.035, TOWER_STEEL, metallic=0.7, rough=0.3), 'turret_head'),
        (sphere((0, 0, 1.52), 0.15, TOWER_VIOLET, emission=TOWER_VIOLET, strength=3.4), 'turret_head'),
        (torus((0, 0, 1.52), 0.30, 0.022, TOWER_VIOLET, rotation=(90, 0, 0), emission=TOWER_VIOLET, strength=2.0), 'turret_head'),
        (torus((0, 0, 1.66), 0.24, 0.018, TOWER_VIOLET, rotation=(90, 0, 0), emission=TOWER_VIOLET, strength=1.5), 'turret_head'),
        (cone((0, 0, 2.02), 0.19, 0.0, 0.56, TOWER_STEEL, metallic=0.8, rough=0.22), 'turret_head'),
        (cube((-0.20, 0, 1.78), (0.34, 0.05, 0.10), TOWER_STEEL, rotation=(0, 32, 0), metallic=0.7, rough=0.3), 'turret_head'),
        (cube((0.20, 0, 1.78), (0.34, 0.05, 0.10), TOWER_STEEL, rotation=(0, -32, 0), metallic=0.7, rough=0.3), 'turret_head'),
    ]
    return parts, bones, 1.6, None


def tower_pyre_altar():
    bones = tower_bones(1.5)
    parts = tower_footing(0.72, (0.15, 0.13, 0.12), (0.28, 0.19, 0.16))
    parts += [
        (cylinder((0, 0, 0.62), 0.46, 0.42, (0.19, 0.15, 0.13), vertices=10, rough=0.8), 'base'),
        (cone((0, 0, 0.92), 0.52, 0.34, 0.26, (0.24, 0.18, 0.15), rough=0.7), 'base'),
        (cone((0, 0, 1.06), 0.46, 0.34, 0.20, (0.10, 0.09, 0.09), rough=0.6, metallic=0.3), 'turret_head'),
        (cylinder((0, 0, 1.15), 0.30, 0.05, (1.0, 0.40, 0.08), emission=(1.0, 0.40, 0.08), strength=2.4), 'turret_head'),
        (cone((0, 0, 1.42), 0.20, 0.0, 0.58, (1.0, 0.38, 0.06), emission=(1.0, 0.38, 0.06), strength=2.2, vertices=8), 'turret_head'),
        (cone((-0.15, 0.08, 1.30), 0.12, 0.0, 0.40, (1.0, 0.62, 0.16), emission=(1.0, 0.62, 0.16), strength=2.0, vertices=7), 'turret_head'),
        (cone((0.16, -0.06, 1.27), 0.10, 0.0, 0.32, (1.0, 0.30, 0.05), emission=(1.0, 0.30, 0.05), strength=1.8, vertices=7), 'turret_head'),
        (sphere((-0.32, 0.14, 1.66), 0.035, (1.0, 0.72, 0.25), emission=(1.0, 0.72, 0.25), strength=4.0), 'turret_head'),
        (sphere((0.30, -0.18, 1.78), 0.026, (1.0, 0.55, 0.15), emission=(1.0, 0.55, 0.15), strength=4.0), 'turret_head'),
    ]
    return parts, bones, 1.2, {
        1: {'turret_head': {'rot': (0, 0, 0), 'loc': (0, 0, 0)}},
        4: {'turret_head': {'rot': (-3, 0, 0), 'loc': (0, 0, 0.10)}},
        10: {'turret_head': {'rot': (2, 0, 0), 'loc': (0, 0, -0.02)}},
        16: {'turret_head': {'rot': (0, 0, 0), 'loc': (0, 0, 0)}},
    }


def tower_twin_ballista():
    bones = tower_bones(1.6)
    parts = tower_footing(0.60, TOWER_WOOD, (0.42, 0.33, 0.22))
    parts += [
        (cylinder((0, 0, 0.42), 0.30, 0.10, TOWER_TRIM, vertices=8, metallic=0.4, rough=0.45), 'base'),
        (cube((0, 0, 0.62), (0.22, 0.72, 0.20), TOWER_WOOD, rough=0.7), 'turret_head'),
        (cylinder((0, 0.16, 0.72), 0.10, 0.30, TOWER_STEEL, rotation=(90, 0, 0), metallic=0.6, rough=0.35), 'turret_head'),
        (cube((-0.26, -0.26, 0.72), (0.44, 0.07, 0.09), TOWER_WOOD, rotation=(0, 0, 34), rough=0.65), 'turret_head'),
        (cube((0.26, -0.26, 0.72), (0.44, 0.07, 0.09), TOWER_WOOD, rotation=(0, 0, -34), rough=0.65), 'turret_head'),
        (cylinder((0, -0.30, 0.72), 0.014, 0.66, (0.72, 0.68, 0.60), rotation=(90, 0, 0), rough=0.5), 'turret_head'),
        (cylinder((-0.12, -0.16, 0.80), 0.022, 0.70, TOWER_STEEL, rotation=(90, 0, 0), metallic=0.7, rough=0.3), 'turret_head'),
        (cylinder((0.12, -0.16, 0.80), 0.022, 0.70, TOWER_STEEL, rotation=(90, 0, 0), metallic=0.7, rough=0.3), 'turret_head'),
        (cone((-0.12, -0.52, 0.80), 0.04, 0.0, 0.14, TOWER_TRIM, rotation=(-90, 0, 0), metallic=0.7, rough=0.3), 'turret_head'),
        (cone((0.12, -0.52, 0.80), 0.04, 0.0, 0.14, TOWER_TRIM, rotation=(-90, 0, 0), metallic=0.7, rough=0.3), 'turret_head'),
    ]
    return parts, bones, 1.4, {
        1: {'turret_head': {'rot': (0, 0, 0), 'loc': (0, 0, 0)}},
        3: {'turret_head': {'rot': (0, 0, 0), 'loc': (0, -0.14, 0)}},
        8: {'turret_head': {'rot': (0, 0, 4), 'loc': (0, 0.04, 0)}},
        16: {'turret_head': {'rot': (0, 0, 0), 'loc': (0, 0, 0)}},
    }


def tower_tithe_altar():
    bones = tower_bones(1.65)
    parts = tower_footing(0.68, (0.20, 0.19, 0.20), TOWER_GOLD)
    parts += [
        (cube((0, 0, 0.60), (0.88, 0.88, 0.50), (0.26, 0.24, 0.22), rough=0.75), 'base'),
        (cube((0, 0, 0.88), (0.74, 0.74, 0.08), TOWER_GOLD, metallic=0.8, rough=0.28), 'base'),
        (cylinder((0, 0, 1.14), 0.07, 0.56, TOWER_GOLD, vertices=8, metallic=0.85, rough=0.22), 'turret_head'),
        (cube((0, 0, 1.44), (0.92, 0.07, 0.07), TOWER_GOLD, metallic=0.85, rough=0.2), 'turret_head'),
        (cylinder((-0.46, 0, 1.30), 0.18, 0.05, TOWER_GOLD, vertices=12, metallic=0.9, rough=0.18), 'turret_head'),
        (cylinder((0.46, 0, 1.30), 0.18, 0.05, TOWER_GOLD, vertices=12, metallic=0.9, rough=0.18), 'turret_head'),
        (cylinder((-0.46, 0, 1.40), 0.015, 0.25, (0.60, 0.55, 0.48), rough=0.5), 'turret_head'),
        (cylinder((0.46, 0, 1.40), 0.015, 0.25, (0.60, 0.55, 0.48), rough=0.5), 'turret_head'),
        (cylinder((0.46, 0, 1.36), 0.10, 0.05, (0.95, 0.78, 0.30), metallic=0.9, rough=0.2), 'turret_head'),
        (cylinder((0.46, 0, 1.41), 0.08, 0.045, (0.95, 0.78, 0.30), metallic=0.9, rough=0.2), 'turret_head'),
        (cylinder((0.46, 0, 1.455), 0.06, 0.04, (0.95, 0.78, 0.30), metallic=0.9, rough=0.2), 'turret_head'),
        (sphere((-0.46, 0, 1.34), 0.09, TOWER_GOLD, scale=(1.0, 1.0, 0.45), metallic=0.9, rough=0.2, emission=TOWER_GOLD, strength=0.8), 'turret_head'),
        (torus((0, 0, 0.98), 0.40, 0.02, TOWER_GOLD, rotation=(90, 0, 0), emission=TOWER_GOLD, strength=1.2), 'turret_head'),
    ]
    return parts, bones, 1.3, {
        1: {'turret_head': {'rot': (0, 0, 0), 'loc': (0, 0, 0)}},
        6: {'turret_head': {'rot': (0, 4, 0), 'loc': (0, 0, 0.05)}},
        12: {'turret_head': {'rot': (0, -4, 0), 'loc': (0, 0, 0)}},
        16: {'turret_head': {'rot': (0, 0, 0), 'loc': (0, 0, 0)}},
    }


TOWER_BUILDERS = {
    'storm_lance': (tower_storm_lance, 'Storm Lance', (0, 0, 1.15)),
    'pyre_altar': (tower_pyre_altar, 'Pyre Altar', (0, 0, 0.95)),
    'twin_ballista': (tower_twin_ballista, 'Twin Ballista', (0, 0, 0.75)),
    'tithe_altar': (tower_tithe_altar, 'Tithe Altar', (0, 0, 1.05)),
}


def build_authored_tower(kind, out_root):
    builder, label, focus = TOWER_BUILDERS[kind]
    reset_scene()
    parts, bones, idle_amp, fire = builder()
    arm = build_armature(bones)
    arm.name = f"{kind}_Armature"
    mesh = join_parts(parts)
    mesh.name = f"{kind}_Mesh"
    modifier = mesh.modifiers.new("Armature", 'ARMATURE')
    modifier.object = arm
    mesh.parent = arm
    idle = {
        1: {'turret_head': {'rot': (0, 0, 0), 'loc': (0, 0, 0)}},
        20: {'turret_head': {'rot': (idle_amp, 0, 0), 'loc': (0, 0, 0.015)}},
        40: {'turret_head': {'rot': (0, 0, 0), 'loc': (0, 0, 0)}},
    }
    animate(arm, 'Idle', idle)
    animate(arm, 'Fire', fire or {
        1: {'turret_head': {'rot': (0, 0, 0), 'loc': (0, 0, 0)}},
        4: {'turret_head': {'rot': (-36, 0, 0), 'loc': (0, -0.08, 0)}},
        10: {'turret_head': {'rot': (6, 0, 0), 'loc': (0, 0.02, 0)}},
        16: {'turret_head': {'rot': (0, 0, 0), 'loc': (0, 0, 0)}},
    })
    glb_path = os.path.join(out_root, 'assets', 'blender', 'towers', f'{kind}.glb')
    lod1_path = os.path.join(out_root, 'assets', 'blender', 'towers', f'{kind}_lod1.glb')
    lod0_tris = normalize_tri_budget(mesh, 460, 840)
    _, lod1_tris = export_with_lod1(arm, mesh, glb_path, lod1_path, decimate_ratio=0.54)

    setup_render(256, 256, sky=(0.015, 0.017, 0.022), transparent=True)
    if kind == 'twin_ballista':
        add_camera((1.9, -3.9, 1.8), (0, 0, 0.78), lens=52)
    elif kind == 'pyre_altar':
        add_camera((2.4, -4.8, 2.2), (0, 0, 1.0), lens=52)
    else:
        add_camera((2.7, -5.4, 2.4), focus, lens=52)
    add_light('AREA', (3.2, -3.4, 4.8), 620, (1.0, 0.86, 0.70), 4.0, focus)
    add_light('AREA', (-3.2, -1.6, 2.8), 260, (0.58, 0.74, 1.0), 4.0, focus)
    render_to(os.path.join(out_root, 'assets', 'blender', 'renders', f'tower_{kind}.png'))
    return f"tower {kind} ({lod0_tris}/{lod1_tris} tris)"


# ── mode backdrops ─────────────────────────────────────────────────────────

def backdrop_stage(width=960, height=540, sky=(0.02, 0.022, 0.03), camera=(0, -17, 8), target=(0, 0, 3.2), lens=38):
    scene = setup_render(width, height, sky=sky, transparent=False)
    add_camera(camera, target, lens=lens)
    ground = plane((0, 2, -0.02), (70, 50), (0.07, 0.065, 0.06), rough=0.95)
    return scene, ground


def backdrop_lights(accent=(1.0, 0.5, 0.2)):
    add_light('AREA', (-8, -10, 12), 1800, (0.55, 0.65, 0.95), 10.0, (0, 0, 3))
    add_light('AREA', (9, -6, 7), 1400, accent, 8.0, (0, 0, 2.5))
    add_light('AREA', (0, 8, 6), 900, accent, 8.0, (0, 0, 3))


def towers_row(y, z, count, spacing, color, width=0.9):
    for i in range(count):
        x = (i - (count - 1) / 2) * spacing
        cylinder((x, y, z * 0.5), 0.55, z, color, vertices=10)
        cone((x, y, z + 0.75), 0.72, 0.0, 1.5, color, vertices=10)


def backdrop_cinder():
    scene, ground = backdrop_stage(sky=(0.05, 0.02, 0.015), camera=(0, -16, 7), target=(0, 0, 2.8))
    stone = (0.12, 0.09, 0.08)
    lava = (1.0, 0.34, 0.08)
    for i in range(9):
        x = -14 + i * 3.4
        cylinder((x, 6, 3.6), 1.1, 7.2, stone, vertices=8)
        cube((x, 5.2, 7.2), (2.6, 2.0, 0.9), stone)
    for i in range(16):
        x = random.uniform(-16, 16)
        y = random.uniform(-2, 12)
        plane((x, y, 0.02), (random.uniform(1.4, 3.6), 0.14), lava, emission=lava, strength=2.6)
    for i in range(26):
        sphere((random.uniform(-12, 12), random.uniform(0, 12), random.uniform(1.5, 8)),
               random.uniform(0.05, 0.12), lava, emission=lava, strength=3.2)
    cube((0, 10, 5), (10, 4, 3), stone)
    backdrop_lights((1.0, 0.36, 0.10))
    return 'backdrop cinder'


def backdrop_frostglass():
    scene, ground = backdrop_stage(sky=(0.02, 0.045, 0.08), camera=(0, -16, 7), target=(0, 0, 3.2))
    ice = (0.42, 0.66, 0.82)
    glow = (0.55, 0.85, 1.0)
    for i in range(12):
        x = -14 + i * 2.6
        h = random.uniform(4.5, 11.0)
        cone((x, random.uniform(4, 10), h * 0.5), random.uniform(0.5, 1.2), 0.02, h, ice,
             rotation=(random.uniform(-7, 7), random.uniform(-9, 9), random.uniform(0, 180)),
             vertices=7, rough=0.15, metallic=0.1)
    for i in range(6):
        x = -10 + i * 4
        cylinder((x, 5.5, 4.0), 0.8, 8.0, ice, vertices=8, rough=0.2)
        cube((x, 5.0, 8.2), (2.0, 1.6, 0.7), ice, rough=0.2)
    plane((0, 4, 0.01), (30, 12), glow, emission=glow, strength=0.55)
    backdrop_lights((0.45, 0.72, 1.0))
    return 'backdrop frostglass'


def backdrop_cistern():
    scene, ground = backdrop_stage(sky=(0.015, 0.03, 0.035), camera=(0, -16, 6.4), target=(0, 0, 2.6))
    stone = (0.14, 0.16, 0.16)
    water = (0.12, 0.32, 0.36)
    glow = (0.45, 0.90, 0.85)
    for row in range(3):
        for i in range(7):
            x = -15 + i * 5
            y = 5.0 + row * 4.5
            cylinder((x, y, 4.0 - row * 0.4), 1.0, 8.0 - row * 0.8, stone, vertices=10)
            cone((x, y, 8.4 - row * 0.4), 1.2, 0.0, 1.2, stone, vertices=10)
    for i in range(5):
        x = -10 + i * 5
        torus((x, 7.5, 4.5), 2.0, 0.20, stone, rotation=(90, 0, 0), scale=(1, 1.4, 1))
    plane((0, 6, 0.02), (34, 16), water, rough=0.15, metallic=0.2, emission=(0.10, 0.30, 0.34), strength=0.5)
    for i in range(10):
        cylinder((random.uniform(-12, 12), random.uniform(1, 9), 3.4), 0.03, random.uniform(1.5, 4.0),
                 glow, emission=glow, strength=1.4)
    backdrop_lights((0.42, 0.86, 0.86))
    return 'backdrop cistern'


def backdrop_faewood():
    scene, ground = backdrop_stage(sky=(0.02, 0.05, 0.035), camera=(0, -16, 7), target=(0, 0, 3.0))
    stem = (0.42, 0.36, 0.30)
    cap = (0.32, 0.18, 0.46)
    glow = (0.55, 1.0, 0.55)
    for i in range(8):
        x = random.uniform(-14, 14)
        y = random.uniform(3, 12)
        h = random.uniform(3.5, 9.0)
        cylinder((x, y, h * 0.5), random.uniform(0.22, 0.5), h, stem, vertices=8)
        sphere((x, y, h), random.uniform(1.2, 2.4), cap, scale=(1.0, 1.0, 0.45), rough=0.8)
    for i in range(18):
        sphere((random.uniform(-12, 12), random.uniform(0, 12), random.uniform(1.0, 7.0)),
               random.uniform(0.04, 0.10), glow, emission=glow, strength=5.0)
    for i in range(14):
        x = random.uniform(-14, 14)
        y = random.uniform(0, 12)
        cone((x, y, 0.7), 0.45, 0.0, 1.5, (0.16, 0.32, 0.16), vertices=5)
    plane((0, 6, 0.01), (34, 18), (0.08, 0.16, 0.10), rough=0.95)
    backdrop_lights((0.55, 1.0, 0.55))
    return 'backdrop faewood'


def backdrop_court():
    scene, ground = backdrop_stage(sky=(0.03, 0.025, 0.02), camera=(0, -15, 6.6), target=(0, 0, 2.8))
    wood = (0.24, 0.15, 0.09)
    stone = (0.16, 0.15, 0.14)
    fire = (1.0, 0.55, 0.18)
    cylinder((0, 8, 4.0), 0.9, 8.0, stone, vertices=10)
    cylinder((0, 8, 8.2), 1.8, 0.6, stone, vertices=10)
    cube((0, 10.2, 3.4), (7.0, 2.4, 6.8), stone)
    plane((0, 7.4, 1.7), (2.4, 1.5), fire, rotation=(90, 0, 0), emission=fire, strength=4.0)
    for i in range(3):
        x = -7 + i * 7
        cylinder((x, 3.0, 1.0), 0.22, 2.0, wood, vertices=8)
        cone((x, 3.0, 2.4), 0.8, 0.2, 0.6, fire, emission=fire, strength=2.0)
    for i in range(3):
        x = -6 + i * 6
        cube((x, 1.6, 0.8), (4.0, 1.2, 0.25), wood)
        for s in range(4):
            cylinder((x - 1.4 + s * 0.9, 1.6, 0.42), 0.08, 0.8, wood, vertices=6)
    for i in range(6):
        plane((-10 + i * 4, 9.2, 4.6), (1.2, 2.8), (0.40, 0.10, 0.10), rotation=(90, 0, 0), rough=0.9)
    backdrop_lights((1.0, 0.58, 0.22))
    return 'backdrop court'


def backdrop_pirate():
    scene, ground = backdrop_stage(sky=(0.03, 0.07, 0.09), camera=(0, -17, 6.0), target=(0, 0, 2.6), lens=42)
    sea = (0.05, 0.17, 0.20)
    hull = (0.10, 0.08, 0.07)
    sail = (0.62, 0.58, 0.48)
    moon = (0.85, 0.88, 0.78)
    plane((0, 6, 0.01), (46, 28), sea, rough=0.62, metallic=0.0, emission=(0.04, 0.15, 0.18), strength=0.25)
    sphere((-8, 20, 8.5), 2.1, moon, emission=moon, strength=1.5)
    # Ship: hull, masts, sails.
    cube((2, 9, 1.2), (5.6, 1.6, 1.2), hull, rotation=(0, 0, -4))
    cube((2, 9, 1.9), (4.2, 1.2, 0.4), hull, rotation=(0, 0, -4))
    cylinder((-0.2, 9, 4.4), 0.09, 6.0, hull, vertices=8)
    cylinder((3.0, 9, 4.0), 0.08, 5.0, hull, vertices=8)
    plane((-0.2, 9, 4.8), (3.2, 3.0), sail, rotation=(90, 0, 0), rough=0.9)
    plane((3.0, 9, 4.2), (2.6, 2.4), sail, rotation=(90, 0, 0), rough=0.9)
    # Rock islands.
    for i in range(5):
        x = -13 + i * 6.5
        y = random.uniform(11, 17)
        cone((x, y, 1.0), random.uniform(1.2, 2.2), 0.2, random.uniform(1.4, 3.2), (0.13, 0.15, 0.13), vertices=7)
    backdrop_lights((0.45, 0.75, 0.85))
    return 'backdrop pirate'


def backdrop_wavedefense():
    scene, ground = backdrop_stage(sky=(0.03, 0.035, 0.06), camera=(0, -16, 7), target=(0, 0, 3.0))
    stone = (0.16, 0.17, 0.19)
    banner = (0.45, 0.10, 0.12)
    torch = (1.0, 0.62, 0.24)
    # Rampart wall and crenellations.
    cube((0, 10, 2.2), (18, 2.2, 4.4), stone)
    for i in range(11):
        cube((-9 + i * 1.8, 10, 4.9), (1.1, 2.2, 1.0), stone)
    cube((-7, 7.5, 3.2), (3.0, 3.0, 6.4), stone)
    for i in range(5):
        plane((-8.4 + i * 0.7, 7.2, 4.2), (0.5, 1.6), banner, rotation=(90, 0, 0), rough=0.9)
    for i in range(6):
        x = -8 + i * 3.2
        sphere((x, 8.6, 4.4), 0.14, torch, emission=torch, strength=2.2)
    # Enemy camp on the horizon.
    for i in range(7):
        cone((-14 + i * 4.5, 16, 1.3), 1.1, 0.0, 2.6, (0.10, 0.09, 0.09), vertices=6)
    backdrop_lights((1.0, 0.62, 0.26))
    return 'backdrop wavedefense'


def backdrop_moba():
    scene, ground = backdrop_stage(sky=(0.03, 0.05, 0.04), camera=(0, -18, 8), target=(0, 0, 3.0), lens=40)
    lane = (0.42, 0.36, 0.16)
    jungle = (0.08, 0.20, 0.12)
    crystal = (0.45, 0.85, 1.0)
    plane((0, 6, 0.01), (44, 30), jungle, rough=0.95)
    for i in range(3):
        x = -12 + i * 12
        plane((x, 6, 0.02), (3.6, 30), lane, emission=lane, strength=0.45)
    # Base keeps with crystals.
    for side in (-1, 1):
        x = side * 15
        cylinder((x, 6, 3.0), 1.4, 6.0, (0.14, 0.15, 0.16), vertices=10)
        cone((x, 6, 7.0), 2.0, 0.0, 2.2, (0.14, 0.15, 0.16), vertices=10)
        cone((x, 6, 8.8), 0.8, 0.0, 2.4, crystal, emission=crystal, strength=2.4)
    # Lane towers.
    for i in range(6):
        x = -10 + (i % 3) * 10
        y = 2.5 + (i // 3) * 8
        cylinder((x, y, 2.0), 0.7, 4.0, (0.20, 0.20, 0.22), vertices=8)
        sphere((x, y, 4.4), 0.4, crystal, emission=crystal, strength=1.4)
    # Jungle trees.
    for i in range(24):
        x = random.uniform(-18, 18)
        y = random.uniform(0, 18)
        if any(abs(x - (-12 + k * 12)) < 2.4 for k in range(3)) and y < 12:
            continue
        cylinder((x, y, 1.1), 0.16, 2.2, (0.14, 0.10, 0.06), vertices=6)
        cone((x, y, 2.8), 1.0, 0.0, 2.4, (0.10, 0.26, 0.14), vertices=6)
    backdrop_lights((0.50, 0.85, 0.95))
    return 'backdrop moba'


def backdrop_veil():
    scene, ground = backdrop_stage(sky=(0.025, 0.035, 0.045), camera=(0, -16, 6.2), target=(0, 0, 2.6))
    stone = (0.12, 0.14, 0.15)
    dead = (0.10, 0.09, 0.08)
    mist = (0.35, 0.55, 0.52)
    window = (0.85, 0.72, 0.42)
    # Crooked manor on the hill, dead trees and a drowned-looking graveyard.
    cube((0, 9.5, 3.0), (8.0, 3.2, 6.0), stone)
    cone((0, 9.5, 6.6), 5.4, 0.4, 1.6, dead, rotation=(0, 0, 45), vertices=4)
    for i in range(4):
        cube((-3.0 + i * 2.0, 7.83, 3.4), (0.7, 0.08, 1.0), window, emission=window, strength=1.6)
    for i in range(9):
        x = random.uniform(-14, 14)
        y = random.uniform(4, 14)
        cube((x, y, 0.45), (0.30, 0.10, 0.9), stone, rotation=(0, 0, random.uniform(-10, 10)))
        cube((x, y, 0.95), (0.55, 0.12, 0.18), stone)
    for i in range(8):
        x = -14 + i * 4 + random.uniform(-0.8, 0.8)
        y = random.uniform(2, 9)
        cylinder((x, y, 2.0), 0.18, 4.0, dead, vertices=6)
        cone((x - 0.5, y, 3.4), 0.9, 0.0, 1.6, dead, rotation=(0, 68, 0), vertices=5)
        cone((x + 0.5, y, 4.0), 0.7, 0.0, 1.4, dead, rotation=(0, -68, 0), vertices=5)
    plane((0, 7, 0.01), (36, 20), (0.045, 0.075, 0.075), rough=1.0)
    backdrop_lights((0.45, 0.72, 0.68))
    return 'backdrop veil'


def backdrop_eclipse():
    scene, ground = backdrop_stage(sky=(0.06, 0.035, 0.015), camera=(0, -17, 7), target=(0, 0, 3.4))
    stone = (0.10, 0.08, 0.07)
    gold = (0.85, 0.60, 0.20)
    corona = (1.0, 0.46, 0.12)
    # Black sun with a burning corona.
    sphere((0, 22, 9), 3.2, (0.01, 0.01, 0.02), rough=0.9)
    torus((0, 22, 9), 3.9, 0.16, corona, rotation=(90, 0, 0), emission=corona, strength=2.2)
    torus((0, 22, 9), 4.5, 0.10, gold, rotation=(90, 0, 0), emission=gold, strength=1.2)
    # Ruined celestial temple and floating shards.
    cube((0, 10, 0.6), (18, 8, 1.2), stone)
    for i in range(6):
        x = -10 + i * 4
        cylinder((x, 9, 3.4), 0.8, 6.8, stone, vertices=8)
        cube((x, 9, 7.0), (2.0, 1.6, 0.7), stone)
        cone((x, 7.4, 4.2), 0.16, 0.0, 3.2, gold, rotation=(0, -26, 0), metallic=0.7, rough=0.3)
    for i in range(10):
        x = random.uniform(-15, 15)
        y = random.uniform(2, 13)
        z = random.uniform(2, 7)
        cube((x, y, z), (0.7, 0.5, 0.4), stone, rotation=(random.uniform(0, 40), random.uniform(0, 40), random.uniform(0, 360)))
    backdrop_lights((1.0, 0.48, 0.14))
    return 'backdrop eclipse'


def backdrop_astral():
    scene, ground = backdrop_stage(sky=(0.015, 0.02, 0.06), camera=(0, -17, 7.5), target=(0, 0, 3.8))
    rock = (0.14, 0.13, 0.22)
    nebula = (0.42, 0.30, 0.85)
    star = (0.72, 0.86, 1.0)
    # Shattered observatory ring and drifting star tombs.
    torus((0, 10, 5.0), 7.5, 0.55, rock, rotation=(72, 0, 8), scale=(1.0, 1.0, 1.0))
    torus((0, 10, 5.0), 5.6, 0.18, nebula, rotation=(72, 0, 8), emission=nebula, strength=1.4)
    for i in range(9):
        x = -15 + i * 3.8
        y = random.uniform(5, 14)
        z = random.uniform(0.8, 5.0)
        cylinder((x, y, z), random.uniform(0.35, 0.9), random.uniform(1.0, 3.2), rock, vertices=6,
                 rotation=(random.uniform(-20, 20), random.uniform(-20, 20), 0))
        cone((x, y, z + 1.4), 0.4, 0.0, 1.2, rock, vertices=5)
    for i in range(70):
        sphere((random.uniform(-20, 20), random.uniform(8, 24), random.uniform(3, 16)),
               random.uniform(0.03, 0.10), star, emission=star, strength=2.2)
    plane((0, 6, 0.01), (40, 24), (0.05, 0.05, 0.11), rough=0.9)
    backdrop_lights((0.52, 0.42, 1.0))
    return 'backdrop astral'


BACKDROP_BUILDERS = {
    'cinder': backdrop_cinder,
    'frostglass': backdrop_frostglass,
    'cistern': backdrop_cistern,
    'faewood': backdrop_faewood,
    'court': backdrop_court,
    'pirate': backdrop_pirate,
    'wavedefense': backdrop_wavedefense,
    'moba': backdrop_moba,
    'veil': backdrop_veil,
    'eclipse': backdrop_eclipse,
    'astral': backdrop_astral,
}


def build_backdrop(kind, out_root):
    reset_scene()
    BACKDROP_BUILDERS[kind]()
    render_to(os.path.join(out_root, 'assets', 'blender', 'renders', f'bg_{kind}.png'))
    return f"backdrop {kind}"


# ── story characters, towers, and defense sprite atlases ───────────────────

STORY_CHAR_IDS = ['sovereign_seraph', 'devilish_scum', 'blank_author', 'treaty_breaker']

TOWER_SPECS = {
    'ballista':       {'accent': (0.84, 0.69, 0.44), 'style': 'bolt'},
    'catapult':       {'accent': (0.73, 0.54, 0.35), 'style': 'lob'},
    'mage_tower':     {'accent': (0.54, 0.52, 0.91), 'style': 'orb'},
    'frost_spire':    {'accent': (0.48, 0.78, 0.91), 'style': 'spire'},
    'cannon_tower':   {'accent': (0.73, 0.46, 0.31), 'style': 'cannon'},
    'trebuchet':      {'accent': (0.79, 0.64, 0.42), 'style': 'lob'},
    'flame_keep':     {'accent': (0.94, 0.52, 0.31), 'style': 'flame'},
    'poison_grove':   {'accent': (0.47, 0.73, 0.36), 'style': 'grove'},
    'tesla_coil':     {'accent': (0.49, 0.85, 0.91), 'style': 'coil'},
    'sniper_nest':    {'accent': (0.85, 0.82, 0.71), 'style': 'sniper'},
    'holy_chapel':    {'accent': (0.94, 0.84, 0.54), 'style': 'chapel'},
    'rift_obelisk':   {'accent': (0.71, 0.48, 0.87), 'style': 'obelisk'},
    'vow_banner':     {'accent': (0.89, 0.76, 0.49), 'style': 'banner'},
    'spirit_lantern': {'accent': (0.66, 0.90, 0.84), 'style': 'lantern'},
    'echo_monolith':  {'accent': (0.71, 0.64, 1.00), 'style': 'monolith'},
    'grave_bell':     {'accent': (0.85, 0.77, 0.54), 'style': 'bell'},
    'ash_forge':      {'accent': (0.90, 0.54, 0.36), 'style': 'forge'},
    'watcher_eye':    {'accent': (0.94, 0.66, 0.47), 'style': 'eye'},
    'spiral_anchor':  {'accent': (0.56, 0.71, 1.00), 'style': 'anchor'},
    'hourglass':      {'accent': (0.85, 0.75, 1.00), 'style': 'hourglass'},
    'storm_lance':    {'accent': (0.55, 0.84, 1.00), 'style': 'lance'},
    'pyre_altar':     {'accent': (1.00, 0.56, 0.24), 'style': 'pyre'},
    'twin_ballista':  {'accent': (0.92, 0.76, 0.44), 'style': 'twin'},
    'tithe_altar':    {'accent': (0.98, 0.82, 0.36), 'style': 'tithe'},
}

DEFENSE_BOSS_SPECS = {
    'bone_colossus':    {'body': (0.78, 0.72, 0.58), 'armor': (0.28, 0.24, 0.20), 'glow': (1.00, 0.82, 0.48), 'shape': 'colossus'},
    'ember_wyrm':       {'body': (0.16, 0.11, 0.10), 'armor': (0.35, 0.14, 0.10), 'glow': (1.00, 0.45, 0.16), 'shape': 'wyrm'},
    'plague_matriarch': {'body': (0.24, 0.30, 0.18), 'armor': (0.36, 0.18, 0.40), 'glow': (0.56, 0.94, 0.42), 'shape': 'matriarch'},
    'iron_warden':      {'body': (0.22, 0.24, 0.28), 'armor': (0.48, 0.52, 0.58), 'glow': (0.65, 0.85, 1.00), 'shape': 'warden'},
    'frost_titan':      {'body': (0.28, 0.44, 0.56), 'armor': (0.55, 0.78, 0.92), 'glow': (0.68, 0.96, 1.00), 'shape': 'titan'},
    'ashen_sovereign':  {'body': (0.14, 0.12, 0.15), 'armor': (0.76, 0.56, 0.22), 'glow': (1.00, 0.82, 0.35), 'shape': 'sovereign'},
    'spiral_tyrant':    {'body': (0.18, 0.14, 0.26), 'armor': (0.52, 0.40, 0.72), 'glow': (0.80, 0.66, 1.00), 'shape': 'sovereign'},
    'lantern_devourer': {'body': (0.15, 0.13, 0.12), 'armor': (0.42, 0.26, 0.18), 'glow': (1.00, 0.80, 0.44), 'shape': 'colossus'},
    'spiral_choir':     {'body': (0.22, 0.24, 0.34), 'armor': (0.74, 0.76, 0.82), 'glow': (0.76, 0.84, 1.00), 'shape': 'choir'},
    'vasska':           {'body': (0.18, 0.18, 0.21), 'armor': (0.54, 0.44, 0.28), 'glow': (1.00, 0.48, 0.26), 'shape': 'bellwarden'},
    'orsella':          {'body': (0.76, 0.74, 0.72), 'armor': (0.24, 0.20, 0.28), 'glow': (0.78, 0.90, 1.00), 'shape': 'weaver'},
    'malkor':           {'body': (0.20, 0.12, 0.10), 'armor': (0.44, 0.24, 0.16), 'glow': (1.00, 0.42, 0.12), 'shape': 'siegebreaker'},
    'hollow_choir':     {'body': (0.24, 0.26, 0.32), 'armor': (0.82, 0.80, 0.72), 'glow': (0.62, 0.82, 1.00), 'shape': 'choir'},
    'rift_sovereign':   {'body': (0.16, 0.10, 0.24), 'armor': (0.56, 0.32, 0.84), 'glow': (0.88, 0.56, 1.00), 'shape': 'sovereign'},
}


def _import_glb_clean(filepath):
    bpy.ops.import_scene.gltf(filepath=filepath)
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and not o.vertex_groups and o.parent is None and o.name.startswith('Icosphere'):
            bpy.data.objects.remove(o, do_unlink=True)
    arms = [o for o in bpy.data.objects if o.type == 'ARMATURE']
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    arm = arms[0] if arms else None
    mesh = meshes[0] if meshes else None
    if len(meshes) > 1:
        bpy.ops.object.select_all(action='DESELECT')
        for m in meshes:
            m.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.join()
        mesh = bpy.context.object
    return arm, mesh


def _extract_vgroup_copy(src_mesh, keep_group, new_name):
    obj = src_mesh.copy()
    obj.data = src_mesh.data.copy()
    obj.name = new_name
    bpy.context.collection.objects.link(obj)
    obj.parent = None
    for mod in list(obj.modifiers):
        obj.modifiers.remove(mod)
    vg = obj.vertex_groups.get(keep_group)
    if vg is not None:
        keep_idx = vg.index
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        deform = bm.verts.layers.deform.active
        to_del = []
        if deform is not None:
            for v in bm.verts:
                weights = v[deform]
                if weights.get(keep_idx, 0.0) <= 0.01:
                    to_del.append(v)
        if to_del and len(to_del) < len(bm.verts):
            bmesh.ops.delete(bm, geom=to_del, context='VERTS')
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()
    return obj


def _make_emissive_only(mesh_obj):
    for i, mat in enumerate(list(mesh_obj.data.materials)):
        if not mat:
            continue
        copy_mat = mat.copy()
        mesh_obj.data.materials[i] = copy_mat
        copy_mat.use_nodes = True
        bsdf = copy_mat.node_tree.nodes.get("Principled BSDF")
        if not bsdf:
            continue
        orig_base = tuple(bsdf.inputs["Base Color"].default_value[:3])
        em_strength = bsdf.inputs["Emission Strength"].default_value if "Emission Strength" in bsdf.inputs else 0.0
        is_accent = ('accent' in copy_mat.name.lower()) or ('glow' in copy_mat.name.lower()) or ('ember' in copy_mat.name.lower()) or em_strength > 0.05
        bsdf.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.0
        bsdf.inputs["Roughness"].default_value = 1.0
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.0
        if is_accent:
            em_col = orig_base
            for ename in ("Emission Color", "Emission"):
                if ename in bsdf.inputs:
                    cur = tuple(bsdf.inputs[ename].default_value[:3])
                    if max(cur) > 0.05:
                        em_col = cur
                    bsdf.inputs[ename].default_value = (*em_col, 1.0)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = max(2.2, em_strength * 1.4)
        else:
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = 0.0


def _render_multi_angle_frames(out_dir, base_obj, turret_obj, size=64, cam_loc=(0, -3.4, 4.6), target=(0, 0, 0.65), lens=46):
    os.makedirs(out_dir, exist_ok=True)
    scene = setup_render(size, size, sky=(0.015, 0.017, 0.022), transparent=True)
    scene.eevee.taa_render_samples = 6
    add_camera(cam_loc, target, lens=lens)
    lights = [
        add_light('AREA', (2.8, -3.2, 5.2), 580, (1.0, 0.90, 0.78), 4.0, target),
        add_light('AREA', (-3.0, -1.6, 3.0), 240, (0.62, 0.76, 1.0), 4.0, target),
        add_light('AREA', (0.0, 3.2, 3.8), 320, (1.0, 0.65, 0.42), 3.0, target),
    ]

    # 1. Base layer (static plinth)
    if base_obj and turret_obj and base_obj != turret_obj:
        base_obj.hide_render = False
        turret_obj.hide_render = True
        render_to(os.path.join(out_dir, 'base.png'))
        base_obj.hide_render = True
        turret_obj.hide_render = False
    elif base_obj:
        base_obj.hide_render = False
        render_to(os.path.join(out_dir, 'base.png'))

    # 2. Rotating turret / directional body across 8 angles (0..315 deg)
    rot_target = turret_obj or base_obj
    for idx in range(8):
        rot_target.rotation_euler = (0.0, 0.0, DEG(idx * 45.0))
        render_to(os.path.join(out_dir, f'turret_{idx}.png'))

    # 3. Emissive glow layer across 8 angles
    _make_emissive_only(rot_target)
    for lgt in lights:
        lgt.data.energy = 0.0
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.0, 0.0, 0.0, 1.0)
        bg.inputs[1].default_value = 0.0
    for idx in range(8):
        rot_target.rotation_euler = (0.0, 0.0, DEG(idx * 45.0))
        render_to(os.path.join(out_dir, f'emissive_{idx}.png'))


def build_story_character(kind, out_root):
    reset_scene()
    glb_path = os.path.join(out_root, 'assets', 'blender', 'characters', f'{kind}.glb')
    lod1_path = os.path.join(out_root, 'assets', 'blender', 'characters', f'{kind}_lod1.glb')
    arm, mesh = _import_glb_clean(glb_path)
    lod0_tris = normalize_tri_budget(mesh, 1650, 3600)
    _, lod1_tris = export_with_lod1(arm, mesh, glb_path, lod1_path, decimate_ratio=0.54)
    return f"story {kind} ({lod0_tris}/{lod1_tris} tris)"


def _fallback_tower_parts(kind, accent):
    stone = (0.16, 0.15, 0.18)
    trim = (0.86, 0.72, 0.40)
    bones = {
        'base': ((0, 0, 0), (0, 0, 0.45), None),
        'turret_head': ((0, 0, 0.45), (0, 0, 1.45), 'base'),
    }
    parts = [
        (cylinder((0, 0, 0.22), 0.72, 0.44, stone, vertices=10, rough=0.75), 'base'),
        (cylinder((0, 0, 0.48), 0.56, 0.12, trim, vertices=10, metallic=0.65, rough=0.32), 'base'),
        (cylinder((0, 0, 0.90), 0.34, 0.72, stone, vertices=10, rough=0.55), 'turret_head'),
        (cube((0, -0.35, 1.05), (0.20, 0.55, 0.18), trim, metallic=0.6, rough=0.35), 'turret_head'),
        (sphere((0, 0, 1.38), 0.22, accent, emission=accent, strength=2.2), 'turret_head'),
    ]
    return parts, bones


def build_tower(kind, out_root, render_sprites=True):
    reset_scene()
    glb_path = os.path.join(out_root, 'assets', 'blender', 'towers', f'{kind}.glb')
    lod1_path = os.path.join(out_root, 'assets', 'blender', 'towers', f'{kind}_lod1.glb')
    if os.path.exists(glb_path):
        arm, mesh = _import_glb_clean(glb_path)
    else:
        spec = TOWER_SPECS[kind]
        parts, bones = _fallback_tower_parts(kind, spec['accent'])
        arm = build_armature(bones)
        mesh = join_parts(parts)
        mod = mesh.modifiers.new("Armature", 'ARMATURE')
        mod.object = arm
        mesh.parent = arm
        animate(arm, 'Idle', {1: {'turret_head': {'rot': (0, 0, 0)}}, 20: {'turret_head': {'rot': (0, 0, 12)}}, 40: {'turret_head': {'rot': (0, 0, 0)}}})
        animate(arm, 'Fire', {1: {'turret_head': {'loc': (0, 0, 0)}}, 6: {'turret_head': {'loc': (0, 0.12, 0)}}, 18: {'turret_head': {'loc': (0, 0, 0)}}})

    lod0_tris = normalize_tri_budget(mesh, 460, 840)
    _, lod1_tris = export_with_lod1(arm, mesh, glb_path, lod1_path, decimate_ratio=0.54)

    # Render clean portrait
    setup_render(256, 256, sky=(0.015, 0.017, 0.022), transparent=True)
    add_camera((1.8, -3.8, 3.0), (0, 0, 0.65), lens=44)
    add_light('AREA', (2.8, -3.2, 5.2), 620, (1.0, 0.90, 0.78), 4.0, (0, 0, 0.65))
    add_light('AREA', (-3.0, -1.6, 3.0), 250, (0.62, 0.76, 1.0), 4.0, (0, 0, 0.65))
    render_to(os.path.join(out_root, 'assets', 'blender', 'renders', f'tower_{kind}.png'))

    if render_sprites:
        base_obj = _extract_vgroup_copy(mesh, 'base', f'{kind}_base')
        turret_obj = _extract_vgroup_copy(mesh, 'turret_head', f'{kind}_turret')
        mesh.hide_render = True
        frames_dir = os.path.join(out_root, 'assets', 'sprites', 'defense', '_frames', 'towers', kind)
        _render_multi_angle_frames(frames_dir, base_obj, turret_obj, size=64, cam_loc=(0.0, -3.1, 4.3), target=(0, 0, 0.65), lens=42)

    return f"tower {kind} ({lod0_tris}/{lod1_tris} tris)"


def _build_defense_boss_mesh(kind):
    spec = DEFENSE_BOSS_SPECS[kind]
    body_c, armor_c, glow_c = spec['body'], spec['armor'], spec['glow']
    shape = spec['shape']
    bones = {
        'root': ((0, 0, 0), (0, 0, 0.9), None),
        'torso': ((0, 0, 0.9), (0, 0, 1.65), 'root'),
        'head': ((0, 0, 1.65), (0, 0, 2.1), 'torso'),
    }
    parts = [
        (cylinder((0, 0, 0.45), 0.34, 0.86, armor_c, vertices=12, metallic=0.45, rough=0.45), 'root'),
        (sphere((0, 0, 1.25), 0.56, body_c, scale=(1.05, 0.85, 1.05), rough=0.55), 'torso'),
        (sphere((-0.56, 0, 1.50), 0.24, armor_c, metallic=0.65, rough=0.35), 'torso'),
        (sphere((0.56, 0, 1.50), 0.24, armor_c, metallic=0.65, rough=0.35), 'torso'),
        (cube((0, 0, 1.85), (0.42, 0.36, 0.36), armor_c, metallic=0.55, rough=0.4), 'head'),
        (sphere((-0.14, -0.20, 1.88), 0.06, glow_c, emission=glow_c, strength=3.0), 'head'),
        (sphere((0.14, -0.20, 1.88), 0.06, glow_c, emission=glow_c, strength=3.0), 'head'),
        (sphere((0, -0.45, 1.28), 0.16, glow_c, emission=glow_c, strength=2.6), 'torso'),
    ]
    if shape in ('bellwarden', 'warden'):
        parts.append((cone((0.72, 0, 1.35), 0.24, 0.06, 0.60, armor_c, metallic=0.75, rough=0.3), 'torso'))
        parts.append((sphere((0.72, 0, 1.08), 0.08, glow_c, emission=glow_c, strength=2.8), 'torso'))
    elif shape == 'weaver':
        for i in range(4):
            a = -0.6 + i * 0.4
            parts.append((cone((-0.65, a, 0.85), 0.08, 0.01, 1.1, armor_c, rotation=(0, 55, 0)), 'root'))
            parts.append((cone((0.65, a, 0.85), 0.08, 0.01, 1.1, armor_c, rotation=(0, -55, 0)), 'root'))
    elif shape in ('choir', 'sovereign'):
        parts.append((torus((0, 0, 1.80), 0.68, 0.045, glow_c, rotation=(90, 0, 0), emission=glow_c, strength=2.0), 'head'))
    elif shape == 'wyrm':
        parts.append((cube((-0.90, 0.05, 1.55), (0.95, 0.08, 0.55), armor_c, rotation=(0, 0, 15)), 'torso'))
        parts.append((cube((0.90, 0.05, 1.55), (0.95, 0.08, 0.55), armor_c, rotation=(0, 0, -15)), 'torso'))
    elif shape in ('siegebreaker', 'colossus', 'titan'):
        parts.append((cone((-0.24, 0, 2.22), 0.08, 0.0, 0.42, glow_c, rotation=(0, 22, 0), emission=glow_c, strength=2.0), 'head'))
        parts.append((cone((0.24, 0, 2.22), 0.08, 0.0, 0.42, glow_c, rotation=(0, -22, 0), emission=glow_c, strength=2.0), 'head'))
    arm = build_armature(bones)
    mesh = join_parts(parts)
    mod = mesh.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm
    mesh.parent = arm
    return arm, mesh


def build_defense_boss_sprites(kind, out_root):
    reset_scene()
    arm, mesh = _build_defense_boss_mesh(kind)
    frames_dir = os.path.join(out_root, 'assets', 'sprites', 'defense', '_frames', 'bosses', kind)
    # Render base ring/silhouette + 8-angle boss body + 8-angle emissive
    _render_multi_angle_frames(frames_dir, mesh, mesh, size=80, cam_loc=(0.0, -4.4, 5.2), target=(0, 0, 1.05), lens=44)
    return f"defense boss sprites {kind}"


# ── entry point ────────────────────────────────────────────────────────────

def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if not args:
        print("usage: blender -b -P tools/blender-gen.py -- <project-root> [only...]")
        return
    root = args[0].replace("\\", "/")
    only = set(args[1:])

    jobs = []
    for kind in BOSS_BUILDERS:
        if not only or kind in only or "bosses" in only:
            jobs.append(("boss", kind))
    for kind in STORY_CHAR_IDS:
        if not only or kind in only or "story_chars" in only or "characters" in only:
            jobs.append(("story", kind))
    for kind in TOWER_SPECS:
        if not only or kind in only or "towers" in only or "defense_sprites" in only:
            jobs.append(("tower", kind))
    for kind in DEFENSE_BOSS_SPECS:
        if not only or kind in only or "defense_bosses" in only or "defense_sprites" in only:
            jobs.append(("defense_boss", kind))
    for kind in BACKDROP_BUILDERS:
        if not only or kind in only or "backdrops" in only:
            jobs.append(("backdrop", kind))

    if not jobs:
        print("nothing matched:", ", ".join(sorted(only)))
        return

    failures = 0
    for job, kind in jobs:
        try:
            if job == "boss":
                label = build_character(kind, root)
            elif job == "story":
                label = build_story_character(kind, root)
            elif job == "tower":
                label = build_tower(kind, root, render_sprites=True)
            elif job == "defense_boss":
                label = build_defense_boss_sprites(kind, root)
            else:
                label = build_backdrop(kind, root)
            print(f"OK  {label}")
        except Exception as error:  # keep going: one bad asset must not stop the kit
            failures += 1
            print(f"FAIL  {job} {kind}: {error}")
            import traceback
            traceback.print_exc()

    print(f"\n{len(jobs) - failures}/{len(jobs)} Blender assets written")
    if failures:
        sys.exit(1)


main()
