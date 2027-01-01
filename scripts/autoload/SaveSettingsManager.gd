extends Node

## SaveSettingsManager — Godot 4.3+ Autoload for multi-slot JSON save files
## (user://save_<slot>.json) and persistent Graphics/Audio settings (user://settings.cfg).

signal settings_changed(settings: Dictionary)
signal save_completed(slot_key: String)

const SETTINGS_PATH := "user://settings.cfg"

var settings: Dictionary = {
	"preset": "high",
	"pixel_ratio": 3.0,
	"target_short_edge": 1080,
	"shadows": true,
	"particles": true,
	"shake": true,
	"cover_anim": true,
	"muted": false,
	"master_volume": 0.85,
	"bgm_volume": 0.75,
	"sfx_volume": 0.85
}


func _ready() -> void:
	load_settings()
	apply_settings()


func load_settings() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SETTINGS_PATH) != OK:
		return
	for key in settings.keys():
		settings[key] = cfg.get_value("main", key, settings[key])


func save_settings() -> void:
	var cfg := ConfigFile.new()
	for key in settings.keys():
		cfg.set_value("main", key, settings[key])
	cfg.save(SETTINGS_PATH)
	apply_settings()
	settings_changed.emit(settings)


func apply_settings() -> void:
	var master_idx := AudioServer.get_bus_index("Master")
	if master_idx >= 0:
		AudioServer.set_bus_mute(master_idx, bool(settings.get("muted", false)))
		AudioServer.set_bus_volume_db(master_idx, linear_to_db(maxf(0.001, float(settings.get("master_volume", 0.85)))))
	var vp := get_viewport()
	if vp:
		var preset := str(settings.get("preset", "high"))
		vp.msaa_3d = Viewport.MSAA_DISABLED if preset == "low" else (Viewport.MSAA_2X if preset == "medium" else Viewport.MSAA_4X)


func _slot_path(slot_key: String) -> String:
	return "user://eclipse_save_%s.json" % slot_key


func save_slot(slot_key: String, snapshot: Dictionary) -> bool:
	snapshot["saved_at_unix"] = int(Time.get_unix_time_from_system())
	var f := FileAccess.open(_slot_path(slot_key), FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(snapshot, "  "))
	f.close()
	save_completed.emit(slot_key)
	return true


func load_slot(slot_key: String) -> Dictionary:
	var path := _slot_path(slot_key)
	if not FileAccess.file_exists(path):
		return {}
	var raw := FileAccess.get_file_as_string(path)
	var parsed = JSON.parse_string(raw)
	return parsed if parsed is Dictionary else {}


func delete_slot(slot_key: String) -> void:
	var path := _slot_path(slot_key)
	if FileAccess.file_exists(path):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
