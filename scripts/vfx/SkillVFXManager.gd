class_name SkillVFXManager
extends Node3D

## Plays 2.5D/3D tactical skill animations (Holy Slash, Radiant Pillar, Shadow Slash,
## Starfall Meteor, Heal Aura, Dark Nova) and spawns floating 3D damage/heal numbers.

func play_skill_vfx(vfx_type: String, target_world: Vector3) -> void:
	match vfx_type:
		"holy_slash":
			await _spawn_slash(target_world, Color(1.0, 0.9, 0.4), Color(1.0, 0.98, 0.85))
		"radiant_pillar":
			await _spawn_pillar(target_world, Color(1.0, 0.92, 0.45))
		"shadow_slash":
			await _spawn_slash(target_world, Color(0.75, 0.2, 0.95), Color(1.0, 0.3, 0.55))
		"dark_nova":
			await _spawn_nova(target_world, Color(0.55, 0.12, 0.82))
		"starfall":
			await _spawn_starfall(target_world, Color(0.45, 0.85, 1.0))
		"heal_aura":
			await _spawn_heal_aura(target_world, Color(0.35, 1.0, 0.65))
		_:
			await _spawn_slash(target_world, Color(1.0, 0.95, 0.75), Color(1.0, 1.0, 1.0))


func _spawn_slash(pos: Vector3, color_main: Color, color_core: Color) -> void:
	var slash := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(1.15, 0.12, 0.12)
	slash.mesh = box
	slash.position = pos + Vector3(0.0, 0.75, 0.0)
	slash.rotation_degrees = Vector3(0.0, 25.0, -38.0)

	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = color_core
	mat.emission_enabled = true
	mat.emission = color_main
	mat.emission_energy_multiplier = 3.5
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	slash.material_override = mat
	add_child(slash)

	var tween := create_tween().set_parallel(true)
	tween.tween_property(slash, "rotation_degrees:z", 48.0, 0.22).set_trans(Tween.TRANS_EXPO)
	tween.tween_property(slash, "scale", Vector3(1.35, 0.2, 1.35), 0.24)
	tween.tween_property(mat, "albedo_color:a", 0.0, 0.24)
	await tween.finished
	slash.queue_free()


func _spawn_pillar(pos: Vector3, color_main: Color) -> void:
	var pillar := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.42
	cyl.bottom_radius = 0.55
	cyl.height = 5.5
	pillar.mesh = cyl
	pillar.position = pos + Vector3(0.0, 2.75, 0.0)
	pillar.scale = Vector3(0.15, 1.0, 0.15)

	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(color_main.r, color_main.g, color_main.b, 0.85)
	mat.emission_enabled = true
	mat.emission = color_main
	mat.emission_energy_multiplier = 3.2
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pillar.material_override = mat
	add_child(pillar)

	var light := OmniLight3D.new()
	light.position = pos + Vector3(0.0, 1.2, 0.0)
	light.light_color = color_main
	light.light_energy = 4.0
	light.omni_range = 5.0
	add_child(light)

	var tween := create_tween()
	tween.tween_property(pillar, "scale", Vector3(1.25, 1.0, 1.25), 0.18).set_trans(Tween.TRANS_BACK)
	tween.parallel().tween_property(light, "light_energy", 0.0, 0.42)
	tween.tween_property(mat, "albedo_color:a", 0.0, 0.28)
	await tween.finished
	pillar.queue_free()
	light.queue_free()


func _spawn_nova(pos: Vector3, color_main: Color) -> void:
	var sphere := MeshInstance3D.new()
	var s_mesh := SphereMesh.new()
	s_mesh.radius = 0.45
	s_mesh.height = 0.9
	sphere.mesh = s_mesh
	sphere.position = pos + Vector3(0.0, 0.55, 0.0)
	sphere.scale = Vector3(0.2, 0.2, 0.2)

	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(color_main.r, color_main.g, color_main.b, 0.88)
	mat.emission_enabled = true
	mat.emission = color_main
	mat.emission_energy_multiplier = 3.6
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sphere.material_override = mat
	add_child(sphere)

	var tween := create_tween().set_parallel(true)
	tween.tween_property(sphere, "scale", Vector3(2.8, 1.5, 2.8), 0.34).set_trans(Tween.TRANS_EXPO)
	tween.tween_property(mat, "albedo_color:a", 0.0, 0.36)
	await tween.finished
	sphere.queue_free()


func _spawn_starfall(pos: Vector3, color_main: Color) -> void:
	var meteor := MeshInstance3D.new()
	var s_mesh := SphereMesh.new()
	s_mesh.radius = 0.26
	s_mesh.height = 0.52
	meteor.mesh = s_mesh
	meteor.position = pos + Vector3(-1.8, 4.2, -1.2)

	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(0.9, 0.98, 1.0, 0.95)
	mat.emission_enabled = true
	mat.emission = color_main
	mat.emission_energy_multiplier = 4.0
	meteor.material_override = mat
	add_child(meteor)

	var tween := create_tween()
	tween.tween_property(meteor, "position", pos + Vector3(0.0, 0.35, 0.0), 0.28).set_trans(Tween.TRANS_QUAD)
	await tween.finished
	meteor.queue_free()
	await _spawn_nova(pos, color_main)


func _spawn_heal_aura(pos: Vector3, color_main: Color) -> void:
	var ring := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.52
	cyl.bottom_radius = 0.52
	cyl.height = 0.25
	ring.mesh = cyl
	ring.position = pos + Vector3(0.0, 0.15, 0.0)

	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(color_main.r, color_main.g, color_main.b, 0.78)
	mat.emission_enabled = true
	mat.emission = color_main
	mat.emission_energy_multiplier = 2.6
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ring.material_override = mat
	add_child(ring)

	var tween := create_tween().set_parallel(true)
	tween.tween_property(ring, "position:y", pos.y + 1.45, 0.42).set_trans(Tween.TRANS_SINE)
	tween.tween_property(mat, "albedo_color:a", 0.0, 0.42)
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
