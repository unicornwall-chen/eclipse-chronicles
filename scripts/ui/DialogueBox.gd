class_name DialogueBox
extends CanvasLayer

## JRPG Visual Novel dialogue overlay with character portraits, alignment frame,
## typewriter reveal, and skip support.

signal dialogue_finished

var _lines: Array = []
var _index: int = 0
var _is_open: bool = false
var _char_visible: float = 0.0
var _full_text: String = ""

var _root: Control
var _panel: PanelContainer
var _accent_bar: ColorRect
var _portrait_rect: TextureRect
var _speaker_lbl: Label
var _text_lbl: RichTextLabel
var _hint_lbl: Label


func _ready() -> void:
	layer = 20
	_build_ui()
	_root.visible = false


func _build_ui() -> void:
	_root = Control.new()
	_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(_root)

	var dimmer := ColorRect.new()
	dimmer.set_anchors_preset(Control.PRESET_FULL_RECT)
	dimmer.color = Color(0.03, 0.02, 0.06, 0.42)
	_root.add_child(dimmer)

	_panel = PanelContainer.new()
	_panel.anchor_left = 0.08
	_panel.anchor_right = 0.92
	_panel.anchor_top = 0.68
	_panel.anchor_bottom = 0.95
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.08, 0.07, 0.14, 0.94)
	style.border_color = Color(0.88, 0.74, 0.42, 0.9)
	style.set_border_width_all(2)
	style.set_corner_radius_all(10)
	style.set_content_margin_all(16)
	_panel.add_theme_stylebox_override("panel", style)
	_root.add_child(_panel)

	var hbox := HBoxContainer.new()
	hbox.add_theme_constant_override("separation", 18)
	_panel.add_child(hbox)

	_accent_bar = ColorRect.new()
	_accent_bar.custom_minimum_size = Vector2(6, 0)
	_accent_bar.color = Color(0.95, 0.82, 0.42)
	hbox.add_child(_accent_bar)

	_portrait_rect = TextureRect.new()
	_portrait_rect.custom_minimum_size = Vector2(116, 116)
	_portrait_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_portrait_rect.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	hbox.add_child(_portrait_rect)

	var vbox := VBoxContainer.new()
	vbox.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	vbox.add_theme_constant_override("separation", 8)
	hbox.add_child(vbox)

	var header := HBoxContainer.new()
	vbox.add_child(header)

	_speaker_lbl = Label.new()
	_speaker_lbl.add_theme_font_size_override("font_size", 22)
	_speaker_lbl.add_theme_color_override("font_color", Color(1.0, 0.88, 0.52))
	_speaker_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(_speaker_lbl)

	var skip_btn := Button.new()
	skip_btn.text = "跳過劇情 ⏭"
	skip_btn.pressed.connect(_finish)
	header.add_child(skip_btn)

	_text_lbl = RichTextLabel.new()
	_text_lbl.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_text_lbl.add_theme_font_size_override("normal_font_size", 19)
	_text_lbl.bbcode_enabled = false
	vbox.add_child(_text_lbl)

	_hint_lbl = Label.new()
	_hint_lbl.text = "點擊畫面或按 Space 繼續 ▼"
	_hint_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_hint_lbl.add_theme_font_size_override("font_size", 13)
	_hint_lbl.add_theme_color_override("font_color", Color(0.72, 0.7, 0.8))
	vbox.add_child(_hint_lbl)


func play_lines(lines: Array) -> void:
	if lines.is_empty():
		dialogue_finished.emit()
		return
	_lines = lines
	_index = 0
	_is_open = true
	_root.visible = true
	_show_current()


func _show_current() -> void:
	var line: Dictionary = _lines[_index]
	_speaker_lbl.text = str(line.get("speaker", ""))
	_full_text = str(line.get("text", ""))
	_text_lbl.text = _full_text
	_text_lbl.visible_characters = 0
	_char_visible = 0.0

	var align: String = str(line.get("alignment", "neutral"))
	if align == "light":
		_accent_bar.color = Color(1.0, 0.84, 0.38)
		_speaker_lbl.add_theme_color_override("font_color", Color(1.0, 0.9, 0.55))
	elif align == "dark":
		_accent_bar.color = Color(0.78, 0.32, 0.98)
		_speaker_lbl.add_theme_color_override("font_color", Color(0.88, 0.62, 1.0))
	else:
		_accent_bar.color = Color(0.48, 0.82, 1.0)
		_speaker_lbl.add_theme_color_override("font_color", Color(0.75, 0.92, 1.0))

	var portrait_key: String = str(line.get("portrait", ""))
	var p_path := "res://assets/portraits/%s.png" % portrait_key
	if portrait_key != "" and ResourceLoader.exists(p_path):
		_portrait_rect.texture = load(p_path)
		_portrait_rect.visible = true
	else:
		_portrait_rect.visible = false


func _process(delta: float) -> void:
	if not _is_open:
		return
	if _text_lbl.visible_characters < _full_text.length():
		_char_visible += delta * 42.0
		_text_lbl.visible_characters = min(_full_text.length(), int(_char_visible))


func _input(event: InputEvent) -> void:
	if not _is_open:
		return
	var advance := false
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		advance = true
	elif event.is_action_pressed("ui_accept"):
		advance = true

	if advance:
		get_viewport().set_input_as_handled()
		if _text_lbl.visible_characters < _full_text.length():
			_text_lbl.visible_characters = _full_text.length()
		else:
			_index += 1
			if _index >= _lines.size():
				_finish()
			else:
				_show_current()


func _finish() -> void:
	_is_open = false
	_root.visible = false
	dialogue_finished.emit()
