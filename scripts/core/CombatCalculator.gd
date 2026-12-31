class_name CombatCalculator
extends RefCounted

## Calculates damage, healing, elevation advantage, Light/Dark affinity, and crits.

static func calculate_damage(
	attacker: TacticalUnit,
	defender: TacticalUnit,
	skill: Dictionary,
	attacker_tile: Dictionary,
	defender_tile: Dictionary
) -> Dictionary:
	var damage_kind: String = skill.get("damage_kind", "physical")
	var element: String = skill.get("element", attacker.element)
	var power: float = float(skill.get("power", 1.0))

	var atk_stat: float = float(attacker.get_stat("atk") if damage_kind == "physical" else attacker.get_stat("mag"))
	var def_stat: float = float(defender.get_stat("def") if damage_kind == "physical" else defender.get_stat("res"))

	# Terrain defense bonus
	var def_terrain_info: Dictionary = GameData.get_terrain_info(defender_tile.get("terrain", "grass"))
	def_stat += float(def_terrain_info.get("def", 0))

	var raw_damage: float = max(6.0, (atk_stat * 1.45 - def_stat * 0.72) * power)

	# Elevation bonus (+12% per level higher, -10% per level lower)
	var elev_diff: int = int(attacker_tile.get("elevation", 0)) - int(defender_tile.get("elevation", 0))
	var elev_mult: float = 1.0
	if elev_diff > 0:
		elev_mult += min(0.36, float(elev_diff) * 0.12)
	elif elev_diff < 0:
		elev_mult += max(-0.30, float(elev_diff) * 0.10)

	# Light <-> Dark mutual 1.25x resonance
	var elem_mult: float = 1.0
	if (element == "light" and defender.element == "dark") or (element == "dark" and defender.element == "light"):
		elem_mult = 1.25

	# Terrain elemental resonance (Light Altar / Dark Rift)
	var atk_terrain_info: Dictionary = GameData.get_terrain_info(attacker_tile.get("terrain", "grass"))
	if element == "light" and atk_terrain_info.has("light_boost"):
		elem_mult += float(atk_terrain_info["light_boost"])
	elif element == "dark" and atk_terrain_info.has("dark_boost"):
		elem_mult += float(atk_terrain_info["dark_boost"])

	# Eclipse weather modifier
	if GameData.current_weather == "day" and element == "light":
		elem_mult += 0.15
	elif GameData.current_weather == "eclipse" and element == "dark":
		elem_mult += 0.15

	# Critical hit roll
	var crit_chance: int = attacker.get_stat("crit")
	if GameData.current_weather == "eclipse":
		crit_chance += 10
	var is_crit: bool = randi_range(1, 100) <= clampi(crit_chance, 5, 75)
	var crit_mult: float = 1.5 if is_crit else 1.0

	var final_damage: int = max(4, int(round(raw_damage * elev_mult * elem_mult * crit_mult)))
	return {
		"amount": final_damage,
		"is_crit": is_crit,
		"elev_diff": elev_diff,
		"elem_advantage": elem_mult > 1.05
	}


static func calculate_heal(caster: TacticalUnit, skill: Dictionary) -> int:
	var mag: float = float(caster.get_stat("mag"))
	var power: float = float(skill.get("power", 1.4))
	var mult: float = 1.15 if GameData.current_weather == "day" else 1.0
	return max(15, int(round((mag * 1.3 + 12.0) * power * mult)))
