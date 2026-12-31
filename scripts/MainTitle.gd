extends Control

## Title Screen for Eclipse Chronicles (蝕光紀元：聖影戰記).

func _ready() -> void:
	_build_title_ui()


func _build_title_ui() -> void:
	var bg := ColorRect.new()
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg.color = Color(0.06, 0.05, 0.11)
	add_child(bg)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(center)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 18)
	center.add_child(vbox)

	var title := Label.new()
	title.text = "蝕光紀元：聖影戰記"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 54)
	title.add_theme_color_override("font_color", Color(1.0, 0.88, 0.48))
	vbox.add_child(title)

	var subtitle := Label.new()
	subtitle.text = "ECLIPSE CHRONICLES — 2.5D HD-2D 光明與黑暗棋盤戰略 RPG"
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subtitle.add_theme_font_size_override("font_size", 18)
	subtitle.add_theme_color_override("font_color", Color(0.76, 0.68, 0.96))
	vbox.add_child(subtitle)

	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(0, 24)
	vbox.add_child(spacer)

	var start_btn := Button.new()
	start_btn.text = "⚔ 開始第一章：曙光橋的蝕影"
	start_btn.custom_minimum_size = Vector2(360, 56)
	start_btn.add_theme_font_size_override("font_size", 22)
	start_btn.pressed.connect(func():
		get_tree().change_scene_to_file("res://scenes/BattleScene.tscn")
	)
	vbox.add_child(start_btn)

	var quit_btn := Button.new()
	quit_btn.text = "離開遊戲"
	quit_btn.custom_minimum_size = Vector2(360, 44)
	quit_btn.add_theme_font_size_override("font_size", 18)
	quit_btn.pressed.connect(func(): get_tree().quit())
	vbox.add_child(quit_btn)
