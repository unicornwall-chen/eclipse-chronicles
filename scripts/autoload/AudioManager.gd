extends Node

## Central AudioManager autoload for Godot 4 (BGM crossfade, Ambience, SFX pool).
## Drop composed .ogg/.wav files into res://assets/audio/{bgm,sfx,ambience}/ matching
## docs/CH01_AUDIO_DIRECTION_音樂音效規劃書.md and they play automatically.

var _bgm_players: Array[AudioStreamPlayer] = []
var _active_bgm_idx: int = 0
var _current_bgm_id: String = ""
var _ambience_player: AudioStreamPlayer
var _sfx_pool: Array[AudioStreamPlayer] = []
var _sfx_cursor: int = 0

var bgm_volume_db: float = -6.0
var sfx_volume_db: float = -2.0
var ambience_volume_db: float = -12.0
var is_muted: bool = false


func _ready() -> void:
	for i in range(2):
		var p := AudioStreamPlayer.new()
		p.volume_db = -80.0
		add_child(p)
		_bgm_players.append(p)

	_ambience_player = AudioStreamPlayer.new()
	_ambience_player.volume_db = ambience_volume_db
	add_child(_ambience_player)

	for i in range(8):
		var s := AudioStreamPlayer.new()
		s.volume_db = sfx_volume_db
		add_child(s)
		_sfx_pool.append(s)


func toggle_mute() -> bool:
	is_muted = not is_muted
	var bus_idx := AudioServer.get_bus_index("Master")
	if bus_idx >= 0:
		AudioServer.set_bus_mute(bus_idx, is_muted)
	return is_muted


func play_bgm(track_id: String, fade_seconds: float = 0.65) -> void:
	if track_id == _current_bgm_id:
		return
	var path := "res://assets/audio/bgm/%s.ogg" % track_id
	if not ResourceLoader.exists(path):
		return
	_current_bgm_id = track_id

	var old_player: AudioStreamPlayer = _bgm_players[_active_bgm_idx]
	_active_bgm_idx = 1 - _active_bgm_idx
	var new_player: AudioStreamPlayer = _bgm_players[_active_bgm_idx]

	new_player.stream = load(path)
	new_player.volume_db = -40.0
	new_player.play()

	var tween := create_tween().set_parallel(true)
	tween.tween_property(new_player, "volume_db", bgm_volume_db, fade_seconds)
	if old_player.playing:
		tween.tween_property(old_player, "volume_db", -50.0, fade_seconds)
		tween.chain().tween_callback(old_player.stop)


func play_ambience(amb_id: String) -> void:
	var path := "res://assets/audio/ambience/%s.ogg" % amb_id
	if not ResourceLoader.exists(path):
		_ambience_player.stop()
		return
	_ambience_player.stream = load(path)
	_ambience_player.volume_db = ambience_volume_db
	_ambience_player.play()


func play_sfx(sfx_id: String, pitch_jitter: float = 0.0) -> void:
	var path := "res://assets/audio/sfx/%s.ogg" % sfx_id
	if not ResourceLoader.exists(path):
		return
	var p: AudioStreamPlayer = _sfx_pool[_sfx_cursor]
	_sfx_cursor = (_sfx_cursor + 1) % _sfx_pool.size()
	p.stream = load(path)
	p.volume_db = sfx_volume_db
	p.pitch_scale = 1.0 + randf_range(-pitch_jitter, pitch_jitter) if pitch_jitter > 0.0 else 1.0
	p.play()
