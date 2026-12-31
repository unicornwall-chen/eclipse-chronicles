extends Node3D

## Main HD-2D Tactical Battle Scene Controller for Eclipse Chronicles.

enum Mode { IDLE, MOVE, ATTACK, SKILL, BUSY }

var _grid: GridManager
var _vfx: SkillVFXManager
var _hud: BattleHUD
var _dialogue: DialogueBox

var _cam_pivot: Node3D
var _camera: Camera3D
var _cam_distance: float = 12.5
var _cam_yaw: float = -35.0
var _is_orbiting: bool = false

var _units: Array[TacticalUnit] = []
var _selected_unit: TacticalUnit = null
var _mode: Mode = Mode.IDLE
var _active_skill_id: String = ""
var _reachable_cache: Dictionary = {}
var _target_tiles: Array[Vector2i] = []

var _turn_number: int = 1
var _is_player_phase: bool = true
var _map_data: Dictionary = {}
var _dialogue_data: Dictionary = {}
var _battle_ended: bool = false


func _ready() -> void:
	_setup_hd2d_environment()
	_setup_camera()

	_grid = GridManager.new()
	add_child(_grid)

	_vfx = SkillVFXManager.new()
	add_child(_vfx)

	_hud = BattleHUD.new()
	add_child(_hud)
	_hud.action_move_pressed.connect(_on_action_move)
	_hud.action_attack_pressed.connect(_on_action_attack)
	_hud.action_skill_selected.connect(_on_action_skill)
	_hud.action_wait_pressed.connect(_on_action_wait)
	_hud.end_turn_pressed.connect(_on_end_turn_pressed)
	_hud.equipment_changed.connect(_on_equipment_changed)

	_dialogue = DialogueBox.new()
	add_child(_dialogue)

	_load_stage(GameData.current_map_id)


func _setup_hd2d_environment() -> void:
	# WorldEnvironment with HD-2D bloom/glow & twilight fog
	var env_node := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.08, 0.06, 0.14)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.45, 0.42, 0.58)
	env.ambient_light_energy = 0.72
	env.glow_enabled = true
	env.glow_intensity = 0.55
	env.glow_bloom = 0.28
	env.fog_enabled = true
	env.fog_light_color = Color(0.24, 0.18, 0.36)
	env.fog_density = 0.014
	env_node.environment = env
	add_child(env_node)

	# Warm Golden Sunlight (Light faction side)
	var sun := DirectionalLight3D.new()
	sun.light_color = Color(1.0, 0.89, 0.68)
	sun.light_energy = 1.45
	sun.shadow_enabled = true
	sun.rotation_degrees = Vector3(-48.0, 32.0, 0.0)
	add_child(sun)

	# Deep Violet Eclipse Rim Light (Dark faction side)
	var rim := DirectionalLight3D.new()
	rim.light_color = Color(0.62, 0.36, 0.92)
	rim.light_energy = 0.55
	rim.rotation_degrees = Vector3(-32.0, -145.0, 0.0)
	add_child(rim)


func _setup_camera() -> void:
	_cam_pivot = Node3D.new()
	_cam_pivot.position = Vector3(6.5, 1.0, 4.5)
	add_child(_cam_pivot)

	_camera = Camera3D.new()
	_camera.fov = 36.0 # Narrow FOV for classic HD-2D tilt-shift diorama look
	_cam_pivot.add_child(_camera)
	_update_camera_transform()


func _update_camera_transform() -> void:
	var yaw_rad := deg_to_rad(_cam_yaw)
	var pitch_rad := deg_to_rad(38.0)
	var offset := Vector3(
		sin(yaw_rad) * cos(pitch_rad),
		sin(pitch_rad),
		cos(yaw_rad) * cos(pitch_rad)
	) * _cam_distance
	_camera.position = offset
	_camera.look_at(_cam_pivot.position, Vector3.UP)


func _load_stage(map_id: String) -> void:
	_map_data = GameData.load_map_data(map_id)
	GameData.current_weather = str(_map_data.get("weather", "dusk"))
	_grid.build_map(_map_data)

	for u_cfg in _map_data.get("units", []):
		var unit := TacticalUnit.new()
		var coord := Vector2i(int(u_cfg["x"]), int(u_cfg["y"]))
		add_child(unit)
		unit.setup(u_cfg, _grid.grid_to_world(coord))
		unit.unit_defeated.connect(_on_unit_defeated)
		_units.append(unit)

	_hud.set_header(str(_map_data.get("title", "曙光橋防衛戰")), _turn_number, true)

	_dialogue_data = GameData.load_dialogue_data("ch01_scenes")
	var opening_lines: Array = _dialogue_data.get("scenes", {}).get("opening", [])
	if not opening_lines.is_empty():
		_mode = Mode.BUSY
		_dialogue.play_lines(opening_lines)
		await _dialogue.dialogue_finished
	_mode = Mode.IDLE
	await _hud.show_banner("我方回合 — PLAYER PHASE", Color(0.55, 0.88, 1.0))


func _process(delta: float) -> void:
	# Camera pan with WASD / Arrow keys
	var move_dir := Vector3.ZERO
	if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
		move_dir.z -= 1.0
	if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
		move_dir.z += 1.0
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		move_dir.x -= 1.0
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		move_dir.x += 1.0
	if move_dir != Vector3.ZERO:
		var rotated := move_dir.rotated(Vector3.UP, deg_to_rad(_cam_yaw)).normalized()
		_cam_pivot.position += rotated * delta * 8.5
		_cam_pivot.position.x = clampf(_cam_pivot.position.x, 0.0, float(_grid.map_width))
		_cam_pivot.position.z = clampf(_cam_pivot.position.z, 0.0, float(_grid.map_height))
		_update_camera_transform()


var _touches: Dictionary = {}
var _touch_drag_dist: float = 0.0
var _was_multi_touch: bool = false
var _last_pinch_dist: float = 0.0


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed:
			_touches[event.index] = event.position
			if _touches.size() == 1:
				_touch_drag_dist = 0.0
				_was_multi_touch = false
			elif _touches.size() == 2:
				_was_multi_touch = true
				var pts: Array = _touches.values()
				_last_pinch_dist = pts[0].distance_to(pts[1])
		else:
			_touches.erase(event.index)
			if _touches.is_empty() and not _was_multi_touch and _touch_drag_dist <= 16.0:
				if _mode != Mode.BUSY and _is_player_phase and not _battle_ended:
					var coord := _raycast_grid(event.position)
					if coord.x >= 0:
						_grid.set_cursor(coord)
						_hud.update_terrain_info(coord, _grid.get_tile(coord))
						_handle_tile_click(coord)
	elif event is InputEventScreenDrag:
		_touches[event.index] = event.position
		if _touches.size() == 1 and not _was_multi_touch:
			_touch_drag_dist += event.relative.length()
			if _touch_drag_dist > 10.0:
				var pan_scale: float = _cam_distance * 0.0016
				var move_vec := Vector3(-event.relative.x, 0.0, -event.relative.y).rotated(Vector3.UP, deg_to_rad(_cam_yaw))
				_cam_pivot.position += move_vec * pan_scale
				_cam_pivot.position.x = clampf(_cam_pivot.position.x, 0.0, float(_grid.map_width))
				_cam_pivot.position.z = clampf(_cam_pivot.position.z, 0.0, float(_grid.map_height))
				_update_camera_transform()
		elif _touches.size() == 2:
			var pts: Array = _touches.values()
			var dist: float = pts[0].distance_to(pts[1])
			if _last_pinch_dist > 0.0:
				_cam_distance = clampf(_cam_distance - (dist - _last_pinch_dist) * 0.025, 7.0, 22.0)
				_update_camera_transform()
			_last_pinch_dist = dist


func _raycast_grid(screen_pos: Vector2) -> Vector2i:
	var from := _camera.project_ray_origin(screen_pos)
	var to := from + _camera.project_ray_normal(screen_pos) * 100.0
	var query := PhysicsRayQueryParameters3D.create(from, to)
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	if not hit.is_empty():
		var collider = hit["collider"]
		if collider and collider.has_meta("grid_pos"):
			return collider.get_meta("grid_pos")
	return Vector2i(-1, -1)


func _get_unit_at(coord: Vector2i) -> TacticalUnit:
	for u in _units:
		if u.is_alive and u.grid_pos == coord:
			return u
	return null


func _handle_tile_click(coord: Vector2i) -> void:
	if _mode == Mode.MOVE:
		if coord in _reachable_cache.get("destinations", []):
			_execute_move(_selected_unit, coord)
			return
		_cancel_submode()
	elif _mode == Mode.ATTACK:
		if coord in _target_tiles:
			var target := _get_unit_at(coord)
			if target != null and target.team != _selected_unit.team:
				_execute_basic_attack(_selected_unit, target)
				return
		_cancel_submode()
	elif _mode == Mode.SKILL:
		if coord in _target_tiles:
			_execute_skill(_selected_unit, _active_skill_id, coord)
			return
		_cancel_submode()

	# Default selection
	var clicked_unit := _get_unit_at(coord)
	_selected_unit = clicked_unit
	_grid.clear_highlights()
	if clicked_unit != null:
		_hud.show_unit(clicked_unit, clicked_unit.team == "player")
	else:
		_hud.show_unit(null, false)


func _cancel_submode() -> void:
	_mode = Mode.IDLE
	_grid.clear_highlights()
	_target_tiles.clear()


func _on_action_move() -> void:
	if _selected_unit == null or _selected_unit.has_moved or _mode == Mode.BUSY:
		return
	var blocked := {}
	var allies := {}
	for u in _units:
		if u.is_alive and u != _selected_unit:
			if u.team == _selected_unit.team:
				allies[u.grid_pos] = true
			else:
				blocked[u.grid_pos] = true
	_reachable_cache = _grid.get_reachable_tiles(
		_selected_unit.grid_pos,
		_selected_unit.get_stat("move"),
		_selected_unit.get_stat("jump"),
		blocked,
		allies
	)
	_grid.clear_highlights()
	_grid.highlight_tiles(_reachable_cache["destinations"], Color(0.22, 0.62, 1.0, 0.5))
	_mode = Mode.MOVE


func _on_action_attack() -> void:
	if _selected_unit == null or _selected_unit.has_acted or _mode == Mode.BUSY:
		return
	var atk_range: int = _selected_unit.get_stat("attack_range")
	# High-ground bonus range +1 for ranged units
	if atk_range >= 2 and _grid.get_elevation(_selected_unit.grid_pos) >= 3:
		atk_range += 1
	_target_tiles = _grid.get_tiles_in_range(_selected_unit.grid_pos, 1, atk_range)
	_grid.clear_highlights()
	_grid.highlight_tiles(_target_tiles, Color(0.95, 0.28, 0.32, 0.5))
	_mode = Mode.ATTACK


func _on_action_skill(skill_id: String) -> void:
	if _selected_unit == null or _selected_unit.has_acted or _mode == Mode.BUSY:
		return
	var skill: Dictionary = GameData.get_skill_data(skill_id)
	if skill.is_empty() or _selected_unit.current_mp < int(skill.get("mp_cost", 0)):
		return
	_active_skill_id = skill_id
	_target_tiles = _grid.get_tiles_in_range(
		_selected_unit.grid_pos,
		int(skill.get("range_min", 1)),
		int(skill.get("range_max", 2))
	)
	var hi_col := Color(0.32, 0.92, 0.55, 0.5) if skill.get("type", "damage") != "damage" else Color(0.92, 0.55, 1.0, 0.52)
	_grid.clear_highlights()
	_grid.highlight_tiles(_target_tiles, hi_col)
	_mode = Mode.SKILL


func _on_action_wait() -> void:
	if _selected_unit == null or _mode == Mode.BUSY:
		return
	_selected_unit.mark_done()
	_grid.clear_highlights()
	_hud.show_unit(_selected_unit, false)
	_mode = Mode.IDLE
	_check_auto_end_player_phase()


func _on_equipment_changed(unit: TacticalUnit, slot: String, equip_id: String) -> void:
	unit.equip_item(slot, equip_id)


func _execute_move(unit: TacticalUnit, dest: Vector2i) -> void:
	_mode = Mode.BUSY
	_grid.clear_highlights()
	var path: Array[Vector2i] = _grid.reconstruct_path(_reachable_cache["came_from"], unit.grid_pos, dest)
	await unit.move_along_path(path, _grid)
	unit.has_moved = true
	_mode = Mode.IDLE
	_hud.show_unit(unit, true)


func _execute_basic_attack(attacker: TacticalUnit, defender: TacticalUnit) -> void:
	_mode = Mode.BUSY
	_grid.clear_highlights()
	var basic_skill := {
		"damage_kind": "magic" if attacker.class_id in ["priestess", "arcane_mage", "dark_mage"] else "physical",
		"element": attacker.element,
		"power": 1.0,
		"vfx": "holy_slash" if attacker.element == "light" else "shadow_slash"
	}
	await attacker.play_attack_anim(defender.position)
	await _vfx.play_skill_vfx(basic_skill["vfx"], defender.position)

	var res := CombatCalculator.calculate_damage(
		attacker, defender, basic_skill,
		_grid.get_tile(attacker.grid_pos),
		_grid.get_tile(defender.grid_pos)
	)
	var label_txt := "-%d%s" % [res["amount"], " 暴擊!" if res["is_crit"] else ""]
	_vfx.spawn_floating_text(defender.position, label_txt, Color(1.0, 0.85, 0.25) if res["is_crit"] else Color(1.0, 0.4, 0.4))
	await defender.take_damage(res["amount"])

	attacker.mark_done()
	_mode = Mode.IDLE
	_hud.show_unit(attacker, false)
	if not _battle_ended and attacker.team == "player":
		_check_auto_end_player_phase()


func _execute_skill(caster: TacticalUnit, skill_id: String, center: Vector2i) -> void:
	_mode = Mode.BUSY
	_grid.clear_highlights()
	var skill: Dictionary = GameData.get_skill_data(skill_id)
	caster.spend_mp(int(skill.get("mp_cost", 0)))

	var center_world := _grid.grid_to_world(center)
	await caster.play_attack_anim(center_world)
	await _vfx.play_skill_vfx(str(skill.get("vfx", "holy_slash")), center_world)

	var aoe_coords := _grid.get_aoe_tiles(center, int(skill.get("aoe_radius", 0)))
	var skill_type := str(skill.get("type", "damage"))

	for c in aoe_coords:
		var target := _get_unit_at(c)
		if target == null:
			continue
		if skill_type == "heal" and target.team == caster.team:
			var heal_amt := CombatCalculator.calculate_heal(caster, skill)
			target.heal(heal_amt)
			_vfx.spawn_floating_text(target.position, "+%d HP" % heal_amt, Color(0.35, 1.0, 0.55))
		elif skill_type == "buff" and target.team == caster.team:
			var b_stat := str(skill.get("buff_stat", "atk"))
			var b_amt := int(skill.get("buff_amount", 5))
			target.apply_buff(b_stat, b_amt)
			_vfx.spawn_floating_text(target.position, "+%d %s" % [b_amt, b_stat.to_upper()], Color(0.45, 0.9, 1.0))
		elif skill_type == "damage" and target.team != caster.team:
			var res := CombatCalculator.calculate_damage(
				caster, target, skill,
				_grid.get_tile(caster.grid_pos),
				_grid.get_tile(target.grid_pos)
			)
			var txt := "-%d%s" % [res["amount"], " 暴擊!" if res["is_crit"] else ""]
			_vfx.spawn_floating_text(target.position, txt, Color(1.0, 0.88, 0.3) if res["is_crit"] else Color(1.0, 0.38, 0.42))
			if float(skill.get("lifesteal", 0.0)) > 0.0:
				var drain := int(round(float(res["amount"]) * float(skill["lifesteal"])))
				caster.heal(drain)
				_vfx.spawn_floating_text(caster.position, "+%d" % drain, Color(0.45, 1.0, 0.6))
			await target.take_damage(res["amount"])

	caster.mark_done()
	_mode = Mode.IDLE
	_hud.show_unit(caster, false)
	if not _battle_ended and caster.team == "player":
		_check_auto_end_player_phase()


func _check_auto_end_player_phase() -> void:
	for u in _units:
		if u.is_alive and u.team == "player" and not u.has_acted:
			return
	_start_enemy_phase()


func _on_end_turn_pressed() -> void:
	if _is_player_phase and _mode != Mode.BUSY and not _battle_ended:
		_start_enemy_phase()


func _start_enemy_phase() -> void:
	_is_player_phase = false
	_mode = Mode.BUSY
	_grid.clear_highlights()
	_hud.show_unit(null, false)
	_hud.set_header(str(_map_data.get("title", "")), _turn_number, false)
	await _hud.show_banner("敵方回合 — ENEMY PHASE", Color(0.92, 0.36, 0.58))

	for enemy in _units:
		if _battle_ended:
			return
		if not enemy.is_alive or enemy.team != "enemy":
			continue
		enemy.reset_turn()
		await _run_enemy_ai(enemy)

	if _battle_ended:
		return

	# Start next player turn
	_turn_number += 1
	_is_player_phase = true
	for u in _units:
		if u.is_alive and u.team == "player":
			u.reset_turn()
			# Ruins regeneration
			var t_info := GameData.get_terrain_info(_grid.get_tile(u.grid_pos).get("terrain", "grass"))
			if t_info.has("regen"):
				var r_amt := int(round(float(u.get_max_hp()) * float(t_info["regen"])))
				u.heal(r_amt)
	_hud.set_header(str(_map_data.get("title", "")), _turn_number, true)

	if _turn_number == 2:
		var t2_lines: Array = _dialogue_data.get("scenes", {}).get("turn_2", [])
		if not t2_lines.is_empty():
			_dialogue.play_lines(t2_lines)
			await _dialogue.dialogue_finished

	await _hud.show_banner("第 %d 回合 — 我方回合" % _turn_number, Color(0.55, 0.88, 1.0))
	_mode = Mode.IDLE


func _run_enemy_ai(enemy: TacticalUnit) -> void:
	var players: Array[TacticalUnit] = []
	for u in _units:
		if u.is_alive and u.team == "player":
			players.append(u)
	if players.is_empty():
		return

	# Find closest player unit
	players.sort_custom(func(a, b):
		var da := abs(a.grid_pos.x - enemy.grid_pos.x) + abs(a.grid_pos.y - enemy.grid_pos.y)
		var db := abs(b.grid_pos.x - enemy.grid_pos.x) + abs(b.grid_pos.y - enemy.grid_pos.y)
		return da < db
	)
	var target: TacticalUnit = players[0]

	# Compute reachable movement tiles
	var blocked := {}
	var allies := {}
	for u in _units:
		if u.is_alive and u != enemy:
			if u.team == enemy.team:
				allies[u.grid_pos] = true
			else:
				blocked[u.grid_pos] = true
	var reach := _grid.get_reachable_tiles(enemy.grid_pos, enemy.get_stat("move"), enemy.get_stat("jump"), blocked, allies)
	var best_tile: Vector2i = enemy.grid_pos
	var best_score: float = -9999.0
	var desired_range: int = enemy.get_stat("attack_range")

	var candidates: Array[Vector2i] = [enemy.grid_pos]
	candidates.append_array(reach["destinations"])
	for c in candidates:
		var dist: int = abs(c.x - target.grid_pos.x) + abs(c.y - target.grid_pos.y)
		var score: float = -abs(float(dist - desired_range)) * 10.0 + float(_grid.get_elevation(c)) * 2.5
		if dist <= desired_range:
			score += 25.0
		if score > best_score:
			best_score = score
			best_tile = c

	if best_tile != enemy.grid_pos:
		var path := _grid.reconstruct_path(reach["came_from"], enemy.grid_pos, best_tile)
		await enemy.move_along_path(path, _grid)

	# Check if target is in range for a skill or basic attack
	var final_dist: int = abs(enemy.grid_pos.x - target.grid_pos.x) + abs(enemy.grid_pos.y - target.grid_pos.y)
	var used_skill := false
	for s_id in enemy.skills:
		var s := GameData.get_skill_data(s_id)
		if s.get("type") == "damage" and enemy.current_mp >= int(s.get("mp_cost", 99)):
			if final_dist >= int(s.get("range_min", 1)) and final_dist <= int(s.get("range_max", 1)):
				await _execute_skill(enemy, s_id, target.grid_pos)
				used_skill = true
				break
	if not used_skill and final_dist <= desired_range:
		await _execute_basic_attack(enemy, target)
	else:
		enemy.mark_done()


func _on_unit_defeated(unit: TacticalUnit) -> void:
	if _battle_ended:
		return
	var players_alive := 0
	var enemies_alive := 0
	for u in _units:
		if u.is_alive:
			if u.team == "player":
				players_alive += 1
			else:
				enemies_alive += 1

	if unit.is_boss or enemies_alive == 0:
		_battle_ended = true
		_mode = Mode.BUSY
		var vic_lines: Array = _dialogue_data.get("scenes", {}).get("victory", [])
		if not vic_lines.is_empty():
			_dialogue.play_lines(vic_lines)
			await _dialogue.dialogue_finished
		await _hud.show_banner("VICTORY — 曙光橋防衛勝利！", Color(1.0, 0.88, 0.35))
	elif players_alive == 0:
		_battle_ended = true
		_mode = Mode.BUSY
		await _hud.show_banner("DEFEAT — 我方全軍覆沒", Color(0.95, 0.25, 0.35))
