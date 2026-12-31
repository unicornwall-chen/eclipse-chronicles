class_name GridManager
extends Node3D

## Builds the 2.5D HD-2D voxel/block elevation grid, manages tactical highlights,
## and performs elevation-aware BFS/Dijkstra pathfinding and range queries.

const TILE_SIZE: float = 1.0
const ELEVATION_STEP: float = 0.45

var map_width: int = 0
var map_height: int = 0
var tiles: Dictionary = {} # Vector2i -> Dictionary {terrain, elevation, mesh, highlight_mesh, world_pos}
var _material_cache: Dictionary = {}
var _cliff_material: StandardMaterial3D

var _tiles_root: Node3D
var _highlights_root: Node3D
var _props_root: Node3D
var _cursor_mesh: MeshInstance3D


func _ready() -> void:
	_tiles_root = Node3D.new()
	_tiles_root.name = "TilesRoot"
	add_child(_tiles_root)

	_highlights_root = Node3D.new()
	_highlights_root.name = "HighlightsRoot"
	add_child(_highlights_root)

	_props_root = Node3D.new()
	_props_root.name = "PropsRoot"
	add_child(_props_root)

	_cliff_material = _make_pixel_material("res://assets/textures/tile_cliff.png")
	_create_cursor()


func _create_cursor() -> void:
	_cursor_mesh = MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(TILE_SIZE * 0.96, 0.08, TILE_SIZE * 0.96)
	_cursor_mesh.mesh = box
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(1.0, 0.9, 0.35, 0.72)
	mat.emission_enabled = true
	mat.emission = Color(1.0, 0.85, 0.25)
	mat.emission_energy_multiplier = 1.6
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_cursor_mesh.material_override = mat
	_cursor_mesh.visible = false
	add_child(_cursor_mesh)


func _make_pixel_material(tex_path: String, is_water: bool = false, emit_color: Color = Color.BLACK) -> StandardMaterial3D:
	if _material_cache.has(tex_path):
		return _material_cache[tex_path]
	var mat := StandardMaterial3D.new()
	if ResourceLoader.exists(tex_path):
		mat.albedo_texture = load(tex_path)
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	mat.roughness = 0.35 if is_water else 0.88
	if is_water:
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color = Color(0.85, 0.95, 1.0, 0.84)
		mat.emission_enabled = true
		mat.emission = Color(0.12, 0.36, 0.58)
		mat.emission_energy_multiplier = 0.5
	elif emit_color != Color.BLACK:
		mat.emission_enabled = true
		mat.emission = emit_color
		mat.emission_energy_multiplier = 0.65
	_material_cache[tex_path] = mat
	return mat


func build_map(map_data: Dictionary) -> void:
	for child in _tiles_root.get_children():
		child.queue_free()
	for child in _highlights_root.get_children():
		child.queue_free()
	for child in _props_root.get_children():
		child.queue_free()
	tiles.clear()

	map_width = int(map_data.get("width", 12))
	map_height = int(map_data.get("height", 10))
	var legend: Dictionary = map_data.get("terrain_legend", {})
	var terrain_rows: Array = map_data.get("terrain_rows", [])
	var elev_rows: Array = map_data.get("elevation_rows", [])

	for y in range(map_height):
		var row_str: String = terrain_rows[y]
		var elev_row: Array = elev_rows[y]
		for x in range(map_width):
			var ch: String = row_str.substr(x, 1)
			var terrain_type: String = legend.get(ch, "grass")
			var elev: int = int(elev_row[x])
			_spawn_tile(Vector2i(x, y), terrain_type, elev)


func _spawn_tile(coord: Vector2i, terrain_type: String, elev: int) -> void:
	var info: Dictionary = GameData.get_terrain_info(terrain_type)
	var is_water: bool = terrain_type == "water"
	var top_y: float = (0.2 if is_water else float(elev) * ELEVATION_STEP + 0.45)
	var block_height: float = max(0.35, top_y + 0.4)

	var tile_body := StaticBody3D.new()
	tile_body.name = "Tile_%d_%d" % [coord.x, coord.y]
	tile_body.set_meta("grid_pos", coord)

	var mesh_inst := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(TILE_SIZE * 0.99, block_height, TILE_SIZE * 0.99)
	mesh_inst.mesh = box

	var emit := Color.BLACK
	if terrain_type == "light_altar":
		emit = Color(1.0, 0.86, 0.42)
	elif terrain_type == "dark_rift":
		emit = Color(0.58, 0.16, 0.78)

	mesh_inst.material_override = _make_pixel_material(info["texture"], is_water, emit)
	mesh_inst.position = Vector3(coord.x * TILE_SIZE, top_y - block_height * 0.5, coord.y * TILE_SIZE)
	tile_body.add_child(mesh_inst)

	var col := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(TILE_SIZE, block_height, TILE_SIZE)
	col.shape = shape
	col.position = mesh_inst.position
	tile_body.add_child(col)

	_tiles_root.add_child(tile_body)

	# Highlight overlay quad on top of tile
	var hi_mesh := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(TILE_SIZE * 0.92, TILE_SIZE * 0.92)
	hi_mesh.mesh = plane
	hi_mesh.position = Vector3(coord.x * TILE_SIZE, top_y + 0.025, coord.y * TILE_SIZE)
	var hi_mat := StandardMaterial3D.new()
	hi_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	hi_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	hi_mat.albedo_color = Color(0.25, 0.65, 1.0, 0.45)
	hi_mesh.material_override = hi_mat
	hi_mesh.visible = false
	_highlights_root.add_child(hi_mesh)

	# Decorative HD-2D props for forest, ruins, altars, rifts
	var top_world := Vector3(coord.x * TILE_SIZE, top_y, coord.y * TILE_SIZE)
	_spawn_prop_if_needed(terrain_type, top_world)

	tiles[coord] = {
		"terrain": terrain_type,
		"elevation": elev,
		"world_pos": top_world,
		"highlight": hi_mesh,
		"highlight_mat": hi_mat
	}


func _spawn_prop_if_needed(terrain_type: String, pos: Vector3) -> void:
	if terrain_type == "forest":
		var tree := Node3D.new()
		tree.position = pos + Vector3(0.28, 0.0, -0.28)
		var trunk := MeshInstance3D.new()
		var t_mesh := CylinderMesh.new()
		t_mesh.top_radius = 0.06
		t_mesh.bottom_radius = 0.09
		t_mesh.height = 0.45
		trunk.mesh = t_mesh
		trunk.position.y = 0.22
		var t_mat := StandardMaterial3D.new()
		t_mat.albedo_color = Color(0.36, 0.22, 0.14)
		trunk.material_override = t_mat
		tree.add_child(trunk)

		var crown := MeshInstance3D.new()
		var c_mesh := BoxMesh.new()
		c_mesh.size = Vector3(0.42, 0.48, 0.42)
		crown.mesh = c_mesh
		crown.position.y = 0.62
		var c_mat := StandardMaterial3D.new()
		c_mat.albedo_color = Color(0.16, 0.42, 0.22)
		crown.material_override = c_mat
		tree.add_child(crown)
		_props_root.add_child(tree)
	elif terrain_type == "light_altar":
		var light := OmniLight3D.new()
		light.position = pos + Vector3(0.0, 0.9, 0.0)
		light.light_color = Color(1.0, 0.88, 0.55)
		light.light_energy = 1.8
		light.omni_range = 4.2
		_props_root.add_child(light)
	elif terrain_type == "dark_rift":
		var light := OmniLight3D.new()
		light.position = pos + Vector3(0.0, 0.8, 0.0)
		light.light_color = Color(0.72, 0.22, 0.96)
		light.light_energy = 1.8
		light.omni_range = 4.0
		_props_root.add_child(light)


func is_valid(coord: Vector2i) -> bool:
	return tiles.has(coord)


func get_tile(coord: Vector2i) -> Dictionary:
	return tiles.get(coord, {})


func grid_to_world(coord: Vector2i) -> Vector3:
	if tiles.has(coord):
		return tiles[coord]["world_pos"]
	return Vector3(coord.x * TILE_SIZE, 0.5, coord.y * TILE_SIZE)


func get_elevation(coord: Vector2i) -> int:
	if tiles.has(coord):
		return int(tiles[coord]["elevation"])
	return 0


func set_cursor(coord: Vector2i) -> void:
	if tiles.has(coord):
		_cursor_mesh.position = tiles[coord]["world_pos"] + Vector3(0.0, 0.04, 0.0)
		_cursor_mesh.visible = true
	else:
		_cursor_mesh.visible = false


func clear_highlights() -> void:
	for coord in tiles:
		tiles[coord]["highlight"].visible = false


func highlight_tiles(coords: Array[Vector2i], color: Color) -> void:
	for c in coords:
		if tiles.has(c):
			var mat: StandardMaterial3D = tiles[c]["highlight_mat"]
			mat.albedo_color = color
			tiles[c]["highlight"].visible = true


## Computes reachable tiles & parent map using elevation-aware Dijkstra search.
func get_reachable_tiles(start: Vector2i, move_points: int, jump_height: int, blocked_positions: Dictionary, ally_positions: Dictionary) -> Dictionary:
	var cost_so_far: Dictionary = {start: 0}
	var came_from: Dictionary = {start: start}
	var frontier: Array[Vector2i] = [start]
	var dirs: Array[Vector2i] = [Vector2i.UP, Vector2i.DOWN, Vector2i.LEFT, Vector2i.RIGHT]

	while not frontier.is_empty():
		frontier.sort_custom(func(a, b): return cost_so_far[a] < cost_so_far[b])
		var current: Vector2i = frontier.pop_front()
		var cur_elev: int = get_elevation(current)

		for d in dirs:
			var nxt: Vector2i = current + d
			if not is_valid(nxt):
				continue
			if blocked_positions.has(nxt):
				continue
			var t_info: Dictionary = GameData.get_terrain_info(tiles[nxt]["terrain"])
			if not bool(t_info.get("passable", true)):
				continue
			var elev_diff: int = abs(get_elevation(nxt) - cur_elev)
			if elev_diff > jump_height:
				continue
			var new_cost: int = int(cost_so_far[current]) + int(t_info.get("move_cost", 1))
			if new_cost <= move_points and (not cost_so_far.has(nxt) or new_cost < int(cost_so_far[nxt])):
				cost_so_far[nxt] = new_cost
				came_from[nxt] = current
				frontier.append(nxt)

	# Remove tiles occupied by allies from valid final destinations (can pass through, cannot stop on)
	var destinations: Array[Vector2i] = []
	for c in cost_so_far.keys():
		if c != start and not ally_positions.has(c):
			destinations.append(c)

	return {"destinations": destinations, "came_from": came_from}


func reconstruct_path(came_from: Dictionary, start: Vector2i, target: Vector2i) -> Array[Vector2i]:
	var path: Array[Vector2i] = []
	if not came_from.has(target):
		return path
	var cur: Vector2i = target
	while cur != start:
		path.push_front(cur)
		cur = came_from[cur]
	return path


func get_tiles_in_range(origin: Vector2i, min_range: int, max_range: int) -> Array[Vector2i]:
	var result: Array[Vector2i] = []
	for coord in tiles.keys():
		var dist: int = abs(coord.x - origin.x) + abs(coord.y - origin.y)
		if dist >= min_range and dist <= max_range:
			result.append(coord)
	return result


func get_aoe_tiles(center: Vector2i, radius: int) -> Array[Vector2i]:
	return get_tiles_in_range(center, 0, radius)
