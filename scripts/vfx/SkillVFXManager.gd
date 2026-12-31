class_name SkillVFXManager
extends Node3D

## Plays multi-layered 2.5D pixel-art skill VFX (rotating pixel magic circles,
## golden slash crescents, radiant light pillars, 5-meteor starfall, dark nova,
## heal aura spirals) and floating 3D damage/heal numbers for Godot 4.

func _spawn_magic_circle(pos: Vector3, tex_path: String, radius: float = 1.25, dur: float = 0.6) -> void:
	var mesh_inst := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(radius * 2.0, radius * 2.0)
	mesh_inst.mesh = plane
	mesh_inst.position = pos + Vector3(0.0, 0.06, 0.0)
	mesh_inst.scale = Vector3(0.2, 1.0, 0.2)

	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	if ResourceLoader.exists(tex_path):
		mat.albedo_texture = load(tex_path)
	mesh_inst.material_override = mat
	add_child(mesh_inst)

	var tween := create_tween().set_parallel(true)
	tween.tween_property(mesh_inst, "scale", Vector3(1.15, 1.0, 1.15), dur * 0.35).set_trans(Tween.TRANS_BACK)
	tween.tween_property(mesh_inst, "rotation_degrees:y", 240.0, dur)
	tween.tween_property(mat, "albedo_color:a", 0.0, dur * 0.4).set_delay(dur * 0.6)
	tween.chain().tween_callback(mesh_inst.queue_free)


func play_skill_vfx(vfx_type: String, target_world: Vector3) -> void:
	if Engine.has_singleton("AudioManager"):
		pass
	match vfx_type:
		"holy_slash":
			await _spawn_pixel_slash(target_world, Color(1.0, 0.9, 0.42))
		"radiant_pillar":
			_spawn_magic_circle(target_world, "res://assets/vfx/vfx_circle_light.png", 1.3, 0.65)
			await _spawn_pillar(target_world, Color(1.0, 0.92, 0.45))
		"shadow_slash":
			await _spawn_cross_slash(target_world)
		"dark_nova":
			_spawn_magic_circle(target_world, "res://assets/vfx/vfx_circle_dark.png", 1.45, 0.65)
			await _spawn_nova(target_world, Color(0.65, 0.16, 0.92))
		"starfall":
			_spawn_magic_circle(target_world, "res://assets/vfx/vfx_circle_star.png", 1.5, 0.75)
			await _spawn_starfall_barrage(target_world, Color(0.45, 0.88, 1.0))
		"heal_aura":
			_spawn_magic_circle(target_world, "res://assets/vfx/vfx_circle_light.png", 1.25, 0.65)
			await _spawn_heal_aura(target_world, Color(0.35, 1.0, 0.65))
		_:
			await _spawn_pixel_slash(target_world, Color(1.0, 0.95, 0.75))


func _spawn_pixel_slash(pos: Vector3, tint: Color) -> void:
	var sp := Sprite3D.new()
	if ResourceLoader.exists("res://assets/vfx/vfx_slash_arc.png"):
		sp.texture = load("res://assets/vfx/vfx_slash_arc.png")
	sp.pixel_size = 0.026
	sp.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	sp.modulate = tint
	sp.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	sp.position = pos + Vector3(0.0, 0.82, 0.0)
	sp.rotation_degrees.z = -55.0
	add_child(sp)

	var tween := create_tween().set_parallel(true)
	tween.tween_property(sp, "rotation_degrees:z", 70.0, 0.26).set_trans(Tween.TRANS_EXPO)
	tween.tween_property(sp, "scale", Vector3(1.4, 1.4, 1.4), 0.26)
	tween.tween_property(sp, "modulate:a", 0.0, 0.28)
	await tween.finished
	sp.queue_free()


func _spawn_cross_slash(pos: Vector3) -> void:
	await _spawn_pixel_slash(pos, Color(0.76, 0.22, 1.0))
	await _spawn_pixel_slash(pos + Vector3(0.0, 0.08, 0.0), Color(1.0, 0.24, 0.48))


func _spawn_pillar(pos: Vector3, color_main: Color) -> void:
	var pillar := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.48
	cyl.bottom_radius = 0.62
	cyl.height = 6.5
	pillar.mesh = cyl
	pillar.position = pos + Vector3(0.0, 3.25, 0.0)
	pillar.scale = Vector3(0.15, 1.0, 0.15)

	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(color_main.r, color_main.g, color_main.b, 0.9)
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pillar.material_override = mat
	add_child(pillar)

	var light := OmniLight3D.new()
	light.position = pos + Vector3(0.0, 1.3, 0.0)
	light.light_color = color_main
	light.light_energy = 4.5
	light.omni_range = 5.5
	add_child(light)

	var tween := create_tween()
	tween.tween_property(pillar, "scale", Vector3(1.3, 1.0, 1.3), 0.18).set_trans(Tween.TRANS_BACK)
	tween.parallel().tween_property(light, "light_energy", 0.0, 0.45)
	tween.tween_property(mat, "albedo_color:a", 0.0, 0.28)
	await tween.finished
	pillar.queue_free()
	light.queue_free()


func _spawn_nova(pos: Vector3, color_main: Color) -> void:
	var sphere := MeshInstance3D.new()
	var s_mesh := SphereMesh.new()
	s_mesh.radius = 0.5
	s_mesh.height = 1.0
	sphere.mesh = s_mesh
	sphere.position = pos + Vector3(0.0, 0.6, 0.0)
	sphere.scale = Vector3(0.2, 0.2, 0.2)

	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(color_main.r, color_main.g, color_main.b, 0.9)
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sphere.material_override = mat
	add_child(sphere)

	var tween := create_tween().set_parallel(true)
	tween.tween_property(sphere, "scale", Vector3(3.1, 1.8, 3.1), 0.36).set_trans(Tween.TRANS_EXPO)
	tween.tween_property(mat, "albedo_color:a", 0.0, 0.38)
	await tween.finished
	sphere.queue_free()


func _spawn_starfall_barrage(pos: Vector3, color_main: Color) -> void:
	var offsets := [Vector3(0, 0, 0), Vector3(-0.65, 0, -0.45), Vector3(0.7, 0, -0.3), Vector3(-0.4, 0, 0.65)]
	for off in offsets:
		var impact := pos + off
		var meteor := MeshInstance3D.new()
		var s_mesh := SphereMesh.new()
		s_mesh.radius = 0.24
		s_mesh.height = 0.48
		meteor.mesh = s_mesh
		meteor.position = impact + Vector3(-2.0, 4.8, -1.4)
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = color_main
		mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		meteor.material_override = mat
		add_child(meteor)
		var tween := create_tween()
		tween.tween_property(meteor, "position", impact + Vector3(0.0, 0.3, 0.0), 0.2).set_trans(Tween.TRANS_QUAD)
		await tween.finished
		meteor.queue_free()
	await _spawn_nova(pos, color_main)


func _spawn_heal_aura(pos: Vector3, color_main: Color) -> void:
	var ring := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.56
	cyl.bottom_radius = 0.56
	cyl.height = 0.22
	ring.mesh = cyl
	ring.position = pos + Vector3(0.0, 0.15, 0.0)

	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(color_main.r, color_main.g, color_main.b, 0.85)
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ring.material_override = mat
	add_child(ring)

	var tween := create_tween().set_parallel(true)
	tween.tween_property(ring, "position:y", pos.y + 1.55, 0.45).set_trans(Tween.TRANS_SINE)
	tween.tween_property(mat, "albedo_color:a", 0.0, 0.45)
	await tween.finished
	ring.queue_free()


func spawn_floating_text(world_pos: Vector3, text: String, color: Color) -> void:
	var lbl := Label3D.new()
	lbl.text = text
	lbl.font_size = 42
	lbl.outline_size = 10
	lbl.modulate = color
	lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	lbl.no_depth_test = true
	lbl.position = world_pos + Vector3(0.0, 1.55, 0.0)
	add_child(lbl)

	var tween := create_tween().set_parallel(true)
	tween.tween_property(lbl, "position:y", world_pos.y + 2.35, 0.75).set_trans(Tween.TRANS_CUBIC)
	tween.tween_property(lbl, "modulate:a", 0.0, 0.75).set_delay(0.25)
	await tween.finished
	lbl.queue_free()
