class_name BattleHUD
extends CanvasLayer

## Tactical SRPG HUD: Top Phase Bar, Unit Status Card, Action & Skill Menu,
## Equipment Quick-Swap Drawer, Terrain Elevation Info, and Phase Banner.

signal action_move_pressed
signal action_attack_pressed
signal action_skill_selected(skill_id: String)
signal action_wait_pressed
signal end_turn_pressed
signal equipment_changed(unit: TacticalUnit, slot: String, equip_id: String)

var _top_title_lbl: Label
var _phase_lbl: Label
var _end_turn_btn: Button

var _unit_panel: PanelContainer
var _unit_portrait: TextureRect
var _unit_name_lbl: Label
var _unit_stats_lbl: Label
var _unit_equip_lbl: Label

var _action_panel: PanelContainer
var _btn_move: Button
var _btn_attack: Button
var _btn_equip: Button
var _btn_wait: Button
var _skill_box: VBoxContainer

var _equip_panel: PanelContainer
var _equip_list_box: VBoxContainer
var _active_unit: TacticalUnit = null

var _terrain_lbl: Label
var _banner_lbl: Label


func _ready() -> void:
	layer = 10
	_build_ui()


func _make_panel_style(border_col: Color = Color(0.84, 0.72, 0.42, 0.85)) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = Color(0.08, 0.07, 0.14, 0.90)
	s.border_color = border_col
	s.set_border_width_all(2)
	s.set_corner_radius_all(8)
	s.set_content_margin_all(10)
	return s


func _build_ui() -> void:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	# --- TOP BAR ---
	var top_panel := PanelContainer.new()
	top_panel.anchor_left = 0.01
	top_panel.anchor_right = 0.99
	top_panel.anchor_top = 0.01
	top_panel.anchor_bottom = 0.09
	top_panel.add_theme_stylebox_override("panel", _make_panel_style())
	root.add_child(top_panel)

	var top_hbox := HBoxContainer.new()
	top_panel.add_child(top_hbox)

	_top_title_lbl = Label.new()
	_top_title_lbl.text = "第一章：曙光橋的蝕影"
	_top_title_lbl.add_theme_font_size_override("font_size", 18)
	_top_title_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top_hbox.add_child(_top_title_lbl)

	_phase_lbl = Label.new()
	_phase_lbl.text = "第 1 回合｜我方回合｜天象：黃昏交界"
	_phase_lbl.add_theme_font_size_override("font_size", 17)
	_phase_lbl.add_theme_color_override("font_color", Color(1.0, 0.88, 0.48))
	top_hbox.add_child(_phase_lbl)

	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(20, 0)
	top_hbox.add_child(spacer)

	_end_turn_btn = Button.new()
	_end_turn_btn.text = "結束我方回合 ▶"
	_end_turn_btn.pressed.connect(func(): end_turn_pressed.emit())
	top_hbox.add_child(_end_turn_btn)

	# --- UNIT STATUS PANEL (Bottom-Left) ---
	_unit_panel = PanelContainer.new()
	_unit_panel.anchor_left = 0.01
	_unit_panel.anchor_right = 0.34
	_unit_panel.anchor_top = 0.72
	_unit_panel.anchor_bottom = 0.98
	_unit_panel.add_theme_stylebox_override("panel", _make_panel_style())
	_unit_panel.visible = false
	root.add_child(_unit_panel)

	var u_hbox := HBoxContainer.new()
	u_hbox.add_theme_constant_override("separation", 12)
	_unit_panel.add_child(u_hbox)

	_unit_portrait = TextureRect.new()
	_unit_portrait.custom_minimum_size = Vector2(88, 88)
	_unit_portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_unit_portrait.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	u_hbox.add_child(_unit_portrait)

	var u_vbox := VBoxContainer.new()
	u_vbox.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	u_hbox.add_child(u_vbox)

	_unit_name_lbl = Label.new()
	_unit_name_lbl.add_theme_font_size_override("font_size", 18)
	_unit_name_lbl.add_theme_color_override("font_color", Color(1.0, 0.9, 0.55))
	u_vbox.add_child(_unit_name_lbl)

	_unit_stats_lbl = Label.new()
	_unit_stats_lbl.add_theme_font_size_override("font_size", 14)
	u_vbox.add_child(_unit_stats_lbl)

	_unit_equip_lbl = Label.new()
	_unit_equip_lbl.add_theme_font_size_override("font_size", 12)
	_unit_equip_lbl.add_theme_color_override("font_color", Color(0.75, 0.85, 1.0))
	u_vbox.add_child(_unit_equip_lbl)

	# --- ACTION & SKILL MENU (Bottom-Center) ---
	_action_panel = PanelContainer.new()
	_action_panel.anchor_left = 0.36
	_action_panel.anchor_right = 0.68
	_action_panel.anchor_top = 0.68
	_action_panel.anchor_bottom = 0.98
	_action_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.42, 0.78, 1.0, 0.9)))
	_action_panel.visible = false
	root.add_child(_action_panel)

	var a_hbox := HBoxContainer.new()
	a_hbox.add_theme_constant_override("separation", 10)
	_action_panel.add_child(a_hbox)

	var cmd_col := VBoxContainer.new()
	cmd_col.custom_minimum_size = Vector2(115, 0)
	a_hbox.add_child(cmd_col)

	_btn_move = Button.new()
	_btn_move.text = "移動"
	_btn_move.pressed.connect(func(): action_move_pressed.emit())
	cmd_col.add_child(_btn_move)

	_btn_attack = Button.new()
	_btn_attack.text = "普通攻擊"
	_btn_attack.pressed.connect(func(): action_attack_pressed.emit())
	cmd_col.add_child(_btn_attack)

	_btn_equip = Button.new()
	_btn_equip.text = "切換裝備"
	_btn_equip.pressed.connect(_toggle_equip_panel)
	cmd_col.add_child(_btn_equip)

	_btn_wait = Button.new()
	_btn_wait.text = "待機"
	_btn_wait.pressed.connect(func(): action_wait_pressed.emit())
	cmd_col.add_child(_btn_wait)

	var skill_scroll := ScrollContainer.new()
	skill_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	a_hbox.add_child(skill_scroll)

	_skill_box = VBoxContainer.new()
	_skill_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	skill_scroll.add_child(_skill_box)

	# --- EQUIPMENT DRAWER (Center Popup) ---
	_equip_panel = PanelContainer.new()
	_equip_panel.anchor_left = 0.28
	_equip_panel.anchor_right = 0.72
	_equip_panel.anchor_top = 0.18
	_equip_panel.anchor_bottom = 0.65
	_equip_panel.add_theme_stylebox_override("panel", _make_panel_style(Color(0.95, 0.78, 0.35)))
	_equip_panel.visible = false
	root.add_child(_equip_panel)

	var eq_vbox := VBoxContainer.new()
	_equip_panel.add_child(eq_vbox)

	var eq_head := HBoxContainer.new()
	eq_vbox.add_child(eq_head)
	var eq_title := Label.new()
	eq_title.text = "⚔ 戰術裝備庫（點擊即時替換）"
	eq_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	eq_title.add_theme_font_size_override("font_size", 17)
	eq_head.add_child(eq_title)
	var eq_close := Button.new()
	eq_close.text = "關閉 ✕"
	eq_close.pressed.connect(func(): _equip_panel.visible = false)
	eq_head.add_child(eq_close)

	var eq_scroll := ScrollContainer.new()
	eq_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	eq_vbox.add_child(eq_scroll)

	_equip_list_box = VBoxContainer.new()
	_equip_list_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	eq_scroll.add_child(_equip_list_box)

	# --- TERRAIN INFO PANEL (Bottom-Right) ---
	var t_panel := PanelContainer.new()
	t_panel.anchor_left = 0.74
	t_panel.anchor_right = 0.99
	t_panel.anchor_top = 0.80
	t_panel.anchor_bottom = 0.98
	t_panel.add_theme_stylebox_override("panel", _make_panel_style())
	root.add_child(t_panel)

	_terrain_lbl = Label.new()
	_terrain_lbl.text = "地形資訊\n滑鼠移至棋盤格檢視\n右鍵拖曳旋轉視角｜WASD 平移"
	_terrain_lbl.add_theme_font_size_override("font_size", 13)
	t_panel.add_child(_terrain_lbl)

	# --- PHASE BANNER (Center Toast) ---
	_banner_lbl = Label.new()
	_banner_lbl.anchor_left = 0.2
	_banner_lbl.anchor_right = 0.8
	_banner_lbl.anchor_top = 0.42
	_banner_lbl.anchor_bottom = 0.56
	_banner_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_banner_lbl.add_theme_font_size_override("font_size", 42)
	_banner_lbl.add_theme_color_override("font_color", Color(1.0, 0.92, 0.55))
	_banner_lbl.visible = false
	root.add_child(_banner_lbl)


func set_header(title: String, turn_num: int, is_player_phase: bool) -> void:
	_top_title_lbl.text = title
	var phase_str := "我方回合" if is_player_phase else "敵方回合"
	var weather_zh := {"day": "白晝聖輝", "dusk": "黃昏交界", "eclipse": "蝕夜降臨"}.get(GameData.current_weather, "黃昏交界")
	_phase_lbl.text = "第 %d 回合｜%s｜天象：%s" % [turn_num, phase_str, weather_zh]
	_end_turn_btn.disabled = not is_player_phase


func show_unit(unit: TacticalUnit, show_actions: bool) -> void:
	_active_unit = unit
	if unit == null:
		_unit_panel.visible = false
		_action_panel.visible = false
		_equip_panel.visible = false
		return

	_unit_panel.visible = true
	var cls: Dictionary = GameData.get_class_data(unit.class_id)
	var p_path := "res://assets/portraits/%s.png" % cls.get("sprite", "hero_paladin")
	if ResourceLoader.exists(p_path):
		_unit_portrait.texture = load(p_path)

	var elem_zh := {"light": "☀光", "dark": "☾暗", "neutral": "✦星"}.get(unit.element, "✦")
	_unit_name_lbl.text = "%s  Lv.%d [%s・%s]" % [unit.display_name, unit.level, unit.class_name_zh, elem_zh]
	_unit_stats_lbl.text = "HP: %d/%d   MP: %d/%d\n物攻:%d  魔攻:%d  物防:%d  魔防:%d\n移動:%d  跳躍:%d  暴擊:%d%%" % [
		unit.current_hp, unit.get_max_hp(), unit.current_mp, unit.get_max_mp(),
		unit.get_stat("atk"), unit.get_stat("mag"), unit.get_stat("def"), unit.get_stat("res"),
		unit.get_stat("move"), unit.get_stat("jump"), unit.get_stat("crit")
	]

	var w_name: String = GameData.get_equipment_data(unit.equipment["weapon"]).get("name", "無")
	var a_name: String = GameData.get_equipment_data(unit.equipment["armor"]).get("name", "無")
	var acc_name: String = GameData.get_equipment_data(unit.equipment["accessory"]).get("name", "無")
	_unit_equip_lbl.text = "武器:%s｜防具:%s｜飾品:%s" % [w_name, a_name, acc_name]

	_action_panel.visible = show_actions and unit.team == "player" and not unit.has_acted
	if _action_panel.visible:
		_btn_move.disabled = unit.has_moved
		_btn_attack.disabled = unit.has_acted
		_rebuild_skills(unit)


func _rebuild_skills(unit: TacticalUnit) -> void:
	for c in _skill_box.get_children():
		c.queue_free()
	for s_id in unit.skills:
		var s: Dictionary = GameData.get_skill_data(s_id)
		if s.is_empty():
			continue
		var btn := Button.new()
		var cost: int = int(s.get("mp_cost", 0))
		var aoe: String = " [範圍]" if int(s.get("aoe_radius", 0)) > 0 else ""
		btn.text = "%s (MP %d)%s" % [s.get("name", s_id), cost, aoe]
		btn.tooltip_text = str(s.get("description", ""))
		btn.disabled = unit.current_mp < cost
		btn.pressed.connect(func(): action_skill_selected.emit(s_id))
		_skill_box.add_child(btn)


func _toggle_equip_panel() -> void:
	if _active_unit == null or _active_unit.team != "player":
		return
	_equip_panel.visible = not _equip_panel.visible
	if _equip_panel.visible:
		_rebuild_equip_list()


func _rebuild_equip_list() -> void:
	for c in _equip_list_box.get_children():
		c.queue_free()
	for eq_id in GameData.party_inventory:
		var eq: Dictionary = GameData.get_equipment_data(eq_id)
		if eq.is_empty():
			continue
		var slot: String = str(eq.get("slot", "weapon"))
		var slot_zh := {"weapon": "武器", "armor": "防具", "accessory": "飾品"}.get(slot, slot)
		var btn := Button.new()
		btn.alignment = HORIZONTAL_ALIGNMENT_LEFT
		btn.text = "[%s] %s — %s" % [slot_zh, eq.get("name", eq_id), eq.get("description", "")]
		btn.pressed.connect(func():
			equipment_changed.emit(_active_unit, slot, eq_id)
			_equip_panel.visible = false
			show_unit(_active_unit, true)
		)
		_equip_list_box.add_child(btn)


func update_terrain_info(coord: Vector2i, tile: Dictionary) -> void:
	if tile.is_empty():
		return
	var info: Dictionary = GameData.get_terrain_info(tile["terrain"])
	_terrain_lbl.text = "座標 (%d, %d)｜高度 Lv.%d\n地形：%s\n防禦 +%d｜閃避 +%d%%｜移動消耗 %d" % [
		coord.x, coord.y, int(tile["elevation"]),
		info.get("name", "草地"), int(info.get("def", 0)),
		int(info.get("evade", 0)), int(info.get("move_cost", 1))
	]


func show_banner(text: String, color: Color = Color(1.0, 0.9, 0.48)) -> void:
	_banner_lbl.text = text
	_banner_lbl.add_theme_color_override("font_color", color)
	_banner_lbl.modulate.a = 1.0
	_banner_lbl.visible = true
	var tween := create_tween()
	tween.tween_interval(1.0)
	tween.tween_property(_banner_lbl, "modulate:a", 0.0, 0.45)
	await tween.finished
	_banner_lbl.visible = false
