class_name TacticalUnit
extends Node3D

## 2.5D HD-2D Chibi Unit with Billboard Sprite3D, 4-frame animation, equipment stats,
## floating HP/MP bars, and smooth hop-along-path movement.

signal unit_defeated(unit: TacticalUnit)
signal unit_leveled_up(unit: TacticalUnit, new_level: int)
signal unit_promoted(unit: TacticalUnit, new_class_name: String)

var unit_id: String = ""
var display_name: String = ""
var class_id: String = "paladin"
var class_name_zh: String = "聖殿騎士"
var tier: int = 1
var team: String = "player" # "player" or "enemy"
var element: String = "light"
var is_boss: bool = false
var level: int = 1
var exp: int = 0

var grid_pos: Vector2i = Vector2i.ZERO
var base_stats: Dictionary = {}
var temp_buffs: Dictionary = {} # stat -> bonus
var equipment: Dictionary = {"weapon": "", "armor": "", "accessory": ""}
var skills: Array[String] = []

var current_hp: int = 100
var current_mp: int = 30
var has_moved: bool = false
var has_acted: bool = false
var is_alive: bool = true

var _sprite: Sprite3D
var _hp_fill: MeshInstance3D
var _anim_timer: float = 0.0
var _is_animating_action: bool = false


func setup(unit_cfg: Dictionary, world_pos: Vector3) -> void:
	unit_id = unit_cfg.get("unit_id", "unit")
	display_name = unit_cfg.get("name", "戰士")
	class_id = unit_cfg.get("class_id", "paladin")
	team = unit_cfg.get("team", "player")
	is_boss = bool(unit_cfg.get("is_boss", false))
	level = int(unit_cfg.get("level", 1))
	exp = int(unit_cfg.get("exp", 0))
	grid_pos = Vector2i(int(unit_cfg.get("x", 0)), int(unit_cfg.get("y", 0)))

	var cls: Dictionary = GameData.get_class_data(class_id)
	class_name_zh = cls.get("name", "騎士")
	tier = int(cls.get("tier", 1))
	element = cls.get("element", "neutral")
	base_stats = cls.get("base_stats", {}).duplicate(true)
	base_stats["move"] = int(cls.get("move", 4))
	base_stats["jump"] = int(cls.get("jump", 2))
	base_stats["attack_range"] = int(cls.get("attack_range", 1))

	skills.clear()
	for s in cls.get("skills", []):
		skills.append(str(s))

	var eq: Dictionary = unit_cfg.get("equipment", {})
	equipment["weapon"] = str(eq.get("weapon", ""))
	equipment["armor"] = str(eq.get("armor", ""))
	equipment["accessory"] = str(eq.get("accessory", ""))

	current_hp = get_max_hp()
	current_mp = get_max_mp()
	position = world_pos

	_build_visuals(cls.get("sprite", "hero_paladin"))
	_update_hp_bar()


func _build_visuals(sprite_key: String) -> void:
	# 2.5D Billboard Chibi Sprite (4 horizontal frames of 64x64)
	_sprite = Sprite3D.new()
	var tex_path := "res://assets/sprites/%s.png" % sprite_key
	if ResourceLoader.exists(tex_path):
		_sprite.texture = load(tex_path)
	_sprite.hframes = 4
	_sprite.vframes = 1
	_sprite.frame = 0
	_sprite.pixel_size = 0.011
	_sprite.billboard = BaseMaterial3D.BILLBOARD_FIXED_Y
	_sprite.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	_sprite.alpha_cut = SpriteBase3D.ALPHA_CUT_DISCARD
	_sprite.position = Vector3(0.0, 0.68, 0.0)
	if team == "enemy":
		_sprite.flip_h = true
	add_child(_sprite)

	# Team ring indicator at feet
	var ring := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.34
	cyl.bottom_radius = 0.34
	cyl.height = 0.03
	ring.mesh = cyl
	ring.position = Vector3(0.0, 0.02, 0.0)
	var ring_mat := StandardMaterial3D.new()
	ring_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ring_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	if team == "player":
		ring_mat.albedo_color = Color(0.28, 0.72, 1.0, 0.65)
	elif is_boss:
		ring_mat.albedo_color = Color(0.95, 0.2, 0.45, 0.85)
	else:
		ring_mat.albedo_color = Color(0.82, 0.28, 0.75, 0.65)
	ring.material_override = ring_mat
	add_child(ring)

	# World-space 3D HP bar above chibi head
	var bar_bg := MeshInstance3D.new()
	var bg_quad := QuadMesh.new()
	bg_quad.size = Vector2(0.76, 0.1)
	bar_bg.mesh = bg_quad
	bar_bg.position = Vector3(0.0, 1.48, 0.0)
	var bg_mat := StandardMaterial3D.new()
	bg_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	bg_mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	bg_mat.albedo_color = Color(0.08, 0.07, 0.12, 0.9)
	bar_bg.material_override = bg_mat
	add_child(bar_bg)

	_hp_fill = MeshInstance3D.new()
	var fill_quad := QuadMesh.new()
	fill_quad.size = Vector2(0.72, 0.065)
	_hp_fill.mesh = fill_quad
	_hp_fill.position = Vector3(0.0, 1.48, 0.01)
	var fill_mat := StandardMaterial3D.new()
	fill_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	fill_mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	fill_mat.albedo_color = Color(0.25, 0.88, 0.45) if team == "player" else Color(0.94, 0.28, 0.36)
	_hp_fill.material_override = fill_mat
	add_child(_hp_fill)


var facing_dir: Vector3 = Vector3.RIGHT
var _facing_pivot: Node3D


func _ensure_facing_indicator() -> void:
	if _facing_pivot != null:
		return
	_facing_pivot = Node3D.new()
	_facing_pivot.position.y = 0.045
	var arrow := MeshInstance3D.new()
	var prism := PrismMesh.new()
	prism.size = Vector3(0.22, 0.22, 0.06)
	arrow.mesh = prism
	arrow.rotation_degrees = Vector3(90.0, 0.0, 0.0)
	arrow.position = Vector3(0.0, 0.0, 0.44)
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(1.0, 0.91, 0.44) if team == "player" else Color(1.0, 0.43, 0.57)
	arrow.material_override = mat
	_facing_pivot.add_child(arrow)
	add_child(_facing_pivot)
	set_facing(Vector3.RIGHT if team == "player" else Vector3.LEFT)


func set_facing(dir: Vector3) -> void:
	var flat := Vector3(dir.x, 0.0, dir.z)
	if flat.length_squared() < 0.0001:
		return
	facing_dir = flat.normalized()
	if _facing_pivot != null:
		_facing_pivot.rotation.y = atan2(facing_dir.x, facing_dir.z)
	_update_facing_flip()


func _update_facing_flip() -> void:
	if _sprite == null:
		return
	var cam := get_viewport().get_camera_3d()
	if cam == null:
		_sprite.flip_h = facing_dir.x < 0.0
		return
	var cam_right := cam.global_transform.basis.x
	cam_right.y = 0.0
	if cam_right.length_squared() > 0.0001:
		cam_right = cam_right.normalized()
		var dot := facing_dir.dot(cam_right)
		if abs(dot) > 0.05:
			_sprite.flip_h = dot < 0.0


func _process(delta: float) -> void:
	if not is_alive or _sprite == null:
		return
	_ensure_facing_indicator()
	_update_facing_flip()
	if _is_animating_action:
		return
	_anim_timer += delta
	if _anim_timer >= 0.42:
		_anim_timer = 0.0
		_sprite.frame = 1 if _sprite.frame == 0 else 0


func get_stat(stat_name: String) -> int:
	var val: int = int(base_stats.get(stat_name, 0))
	# Level scaling (+6% per level above 1 for core stats)
	if stat_name in ["hp", "mp", "atk", "mag", "def", "res"]:
		val += int(round(float(val) * 0.06 * float(level - 1)))
	# Equipment bonuses
	for slot in ["weapon", "armor", "accessory"]:
		var eq_id: String = equipment.get(slot, "")
		if eq_id != "":
			var eq_data: Dictionary = GameData.get_equipment_data(eq_id)
			var bonuses: Dictionary = eq_data.get("bonuses", {})
			val += int(bonuses.get(stat_name, 0))
	# Temporary battle buffs
	val += int(temp_buffs.get(stat_name, 0))
	return max(1, val)


func get_max_hp() -> int:
	return get_stat("hp")


func get_max_mp() -> int:
	return get_stat("mp")


func equip_item(slot: String, equip_id: String) -> void:
	var old_hp_ratio := float(current_hp) / float(max(1, get_max_hp()))
	equipment[slot] = equip_id
	current_hp = clampi(int(round(old_hp_ratio * float(get_max_hp()))), 1, get_max_hp())
	current_mp = min(current_mp, get_max_mp())
	_update_hp_bar()


func apply_buff(stat_name: String, amount: int) -> void:
	temp_buffs[stat_name] = int(temp_buffs.get(stat_name, 0)) + amount


func reset_turn() -> void:
	has_moved = false
	has_acted = false
	if _sprite:
		_sprite.modulate = Color.WHITE


func mark_done() -> void:
	has_moved = true
	has_acted = true
	if _sprite:
		_sprite.modulate = Color(0.62, 0.62, 0.7)


func move_along_path(path: Array[Vector2i], grid: GridManager) -> void:
	_is_animating_action = true
	for step in path:
		var target_world: Vector3 = grid.grid_to_world(step)
		set_facing(target_world - position)
		_sprite.frame = 1

		var start_pos: Vector3 = position
		var mid_pos: Vector3 = (start_pos + target_world) * 0.5 + Vector3(0.0, 0.35, 0.0)
		var tween := create_tween()
		tween.tween_property(self, "position", mid_pos, 0.11).set_trans(Tween.TRANS_SINE)
		tween.tween_property(self, "position", target_world, 0.11).set_trans(Tween.TRANS_SINE)
		await tween.finished
		grid_pos = step
	_sprite.frame = 0
	_is_animating_action = false


func play_attack_anim(target_world: Vector3) -> void:
	_is_animating_action = true
	set_facing(target_world - position)

	_sprite.frame = 2
	var origin: Vector3 = position
	var dir: Vector3 = (target_world - origin).normalized()
	dir.y = 0.0
	var lunge_pos: Vector3 = origin + dir * 0.32
	var tween := create_tween()
	tween.tween_property(self, "position", lunge_pos, 0.12).set_trans(Tween.TRANS_BACK)
	tween.tween_property(self, "position", origin, 0.16).set_trans(Tween.TRANS_QUAD)
	await tween.finished
	_sprite.frame = 0
	_is_animating_action = false


func take_damage(amount: int) -> void:
	current_hp = max(0, current_hp - amount)
	_update_hp_bar()
	_is_animating_action = true
	_sprite.frame = 3
	var orig_mod: Color = _sprite.modulate
	_sprite.modulate = Color(1.0, 0.35, 0.35)
	var tween := create_tween()
	tween.tween_property(_sprite, "modulate", orig_mod, 0.25)
	await tween.finished
	_sprite.frame = 0
	_is_animating_action = false

	if current_hp <= 0 and is_alive:
		is_alive = false
		var die_tween := create_tween()
		die_tween.tween_property(self, "scale", Vector3(0.05, 0.05, 0.05), 0.32)
		await die_tween.finished
		visible = false
		unit_defeated.emit(self)


func heal(amount: int) -> void:
	current_hp = min(get_max_hp(), current_hp + amount)
	_update_hp_bar()


func spend_mp(cost: int) -> void:
	current_mp = max(0, current_mp - cost)


func gain_exp(amount: int) -> bool:
	if team != "player" or not is_alive or amount <= 0:
		return false
	exp += amount
	var leveled := false
	while exp >= 100:
		exp -= 100
		level += 1
		leveled = true
	if leveled:
		current_hp = get_max_hp()
		current_mp = get_max_mp()
		_update_hp_bar()
		unit_leveled_up.emit(self, level)
	return leveled


func promote_class() -> bool:
	var cur_cls: Dictionary = GameData.get_class_data(class_id)
	var next_id: String = str(cur_cls.get("promotes_to", ""))
	if next_id == "":
		return false
	var next_cls: Dictionary = GameData.get_class_data(next_id)
	if next_cls.is_empty():
		return false
	class_id = next_id
	class_name_zh = str(next_cls.get("name", class_name_zh))
	tier = int(next_cls.get("tier", 2))
	element = str(next_cls.get("element", element))
	base_stats = next_cls.get("base_stats", {}).duplicate(true)
	base_stats["move"] = int(next_cls.get("move", 4))
	base_stats["jump"] = int(next_cls.get("jump", 2))
	base_stats["attack_range"] = int(next_cls.get("attack_range", 1))
	skills.clear()
	for s in next_cls.get("skills", []):
		skills.append(str(s))
	current_hp = get_max_hp()
	current_mp = get_max_mp()
	_update_hp_bar()
	unit_promoted.emit(self, class_name_zh)
	return true


func _update_hp_bar() -> void:
	if _hp_fill == null:
		return
	var ratio: float = clampf(float(current_hp) / float(max(1, get_max_hp())), 0.0, 1.0)
	_hp_fill.scale.x = max(0.001, ratio)
