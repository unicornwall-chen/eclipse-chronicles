extends Node

## Central data loader & runtime state singleton for Eclipse Chronicles.

var classes: Dictionary = {}
var skills: Dictionary = {}
var equipment: Dictionary = {}
var current_map_id: String = "ch00_border_skirmish"
var current_weather: String = "day" # "day", "dusk", "eclipse"

## Shared party inventory (unequipped items ready for tactical swapping)
var party_inventory: Array[String] = [
	"dawn_blade",
	"obsidian_greatsword",
	"wing_boots",
	"sun_crest",
	"eclipse_ring",
	"silver_plate",
	"shadow_cloak",
	"star_robe"
]

const TERRAIN_INFO: Dictionary = {
	"grass": {"name": "青翠草地", "move_cost": 1, "def": 0, "evade": 0, "passable": true, "texture": "res://assets/textures/tile_grass.png"},
	"forest": {"name": "幽密林地", "move_cost": 2, "def": 2, "evade": 15, "passable": true, "texture": "res://assets/textures/tile_forest.png"},
	"stone": {"name": "石板大道", "move_cost": 1, "def": 1, "evade": 0, "passable": true, "texture": "res://assets/textures/tile_stone.png"},
	"ruins": {"name": "古代遺跡", "move_cost": 1, "def": 3, "evade": 10, "passable": true, "regen": 0.08, "texture": "res://assets/textures/tile_ruins.png"},
	"bridge": {"name": "曙光石橋", "move_cost": 1, "def": 0, "evade": 0, "passable": true, "texture": "res://assets/textures/tile_bridge.png"},
	"water": {"name": "激流河道", "move_cost": 99, "def": 0, "evade": 0, "passable": false, "texture": "res://assets/textures/tile_water.png"},
	"light_altar": {"name": "聖光祭壇", "move_cost": 1, "def": 2, "evade": 5, "passable": true, "light_boost": 0.2, "texture": "res://assets/textures/tile_light_altar.png"},
	"dark_rift": {"name": "蝕影裂隙", "move_cost": 2, "def": 1, "evade": 5, "passable": true, "dark_boost": 0.2, "texture": "res://assets/textures/tile_dark_rift.png"}
}


func _ready() -> void:
	classes = _load_json("res://data/classes.json")
	skills = _load_json("res://data/skills.json")
	equipment = _load_json("res://data/equipment.json")


func _load_json(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		push_error("GameData: Missing JSON file: %s" % path)
		return {}
	var file := FileAccess.open(path, FileAccess.READ)
	var text := file.get_as_text()
	file.close()
	var parsed = JSON.parse_string(text)
	if typeof(parsed) == TYPE_DICTIONARY:
		return parsed
	push_error("GameData: Failed to parse JSON dictionary at %s" % path)
	return {}


func load_map_data(map_id: String) -> Dictionary:
	return _load_json("res://data/maps/%s.json" % map_id)


func load_dialogue_data(chapter_file: String) -> Dictionary:
	return _load_json("res://data/dialogue/%s.json" % chapter_file)


func get_class_data(class_id: String) -> Dictionary:
	return classes.get(class_id, {})


func get_skill_data(skill_id: String) -> Dictionary:
	return skills.get(skill_id, {})


func get_equipment_data(equip_id: String) -> Dictionary:
	return equipment.get(equip_id, {})


func get_terrain_info(terrain_type: String) -> Dictionary:
	return TERRAIN_INFO.get(terrain_type, TERRAIN_INFO["grass"])
