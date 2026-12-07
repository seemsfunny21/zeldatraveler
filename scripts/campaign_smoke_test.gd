extends SceneTree

const RegistryScript = preload("res://scripts/content_registry.gd")
const StateScript = preload("res://scripts/game_state.gd")

var failures := 0


func _initialize() -> void:
	var registry = RegistryScript.new()
	_check(registry.load_campaign(), "campaign and dungeon data load")
	_check(registry.chapters.size() == 13, "13 story chapters")
	_check(registry.dungeons.size() == 3, "three legacy summarized Light World dungeon routes")
	_check(registry.dungeon_audit.get("locations", []).size() == 14, "14 canonical dungeon/location audit entries")
	_check(int(registry.dungeon_audit.get("totals", {}).get("floors", 0)) == 58, "58 floors indexed from individual SNES map pages; discrepancy separately flagged")
	_check(int(registry.dungeon_audit.get("totals", {}).get("chests", 0)) == 115, "115 chests indexed from SNES dungeon pages")
	_check(int(registry.dungeon_audit.get("totals", {}).get("small_keys", 0)) == 64, "64 small keys indexed from SNES dungeon pages")
	_check(registry.world_map_manifest.get("worlds", []).size() == 2, "Light and Dark World map layers")
	_check(int(registry.world_map_manifest.get("grid", {}).get("columns", 0)) == 8 and int(registry.world_map_manifest.get("grid", {}).get("rows", 0)) == 8, "shared 8x8 overworld grid")
	_check(registry.dungeons[0].get("stages", []).size() == 10, "Eastern Palace has 10 stages")
	_check(registry.dungeons[1].get("stages", []).size() == 9, "Desert Palace has 9 stages")
	_check(registry.dungeons[2].get("stages", []).size() == 7, "Tower of Hera has 7 stages")
	_check(registry.dungeons[1].get("floors", []).size() == 3, "Desert Palace has B1, 1F and 2F")
	_check(registry.dungeons[2].get("floors", []).size() == 6, "Tower of Hera has 1F through 6F")
	_check(registry.heart_pieces.size() == 24, "24 heart pieces")
	_check(registry.bottles.size() == 4, "4 bottles")

	var state = StateScript.new()
	state.save_data = state._default_save()
	state.save_data["active_quest_required_steps"] = 1000
	state._apply_progress(2500, registry.campaign)
	_check(state.save_data["completed_quests"].size() == 1, "chapter completion")
	_check(state.save_data["completed_quest_requirements"].size() == 1, "completed requirement remains recorded")
	_check(state.save_data["active_quest_index"] == 1, "chapter index advances")
	_check(state.save_data["active_quest_progress"] == 1500, "step overflow carries forward")

	var sync_state = StateScript.new()
	sync_state.save_data = sync_state._default_save()
	var first_delta: int = sync_state.sync_daily_total("2026-12-06", "health_connect", 5000, registry.campaign)
	var duplicate_delta: int = sync_state.sync_daily_total("2026-12-06", "health_connect", 5000, registry.campaign)
	var later_delta: int = sync_state.sync_daily_total("2026-12-06", "health_connect", 6200, registry.campaign)
	_check(first_delta == 5000, "first cumulative Health Connect sync imports all steps")
	_check(duplicate_delta == 0, "repeated cumulative sync does not double-count")
	_check(later_delta == 1200, "later cumulative sync imports only the positive difference")
	_check(int(sync_state.save_data["total_steps"]) == 6200, "cumulative sync total remains exact")

	var reward_state = StateScript.new()
	reward_state.save_data = reward_state._default_save()
	reward_state.save_data["active_quest_index"] = 1
	reward_state.save_data["active_quest_required_steps"] = 1000
	reward_state._apply_progress(1000, registry.campaign)
	_check(reward_state.save_data["inventory"].has("bow"), "Eastern Palace grants Bow")
	_check(reward_state.save_data["inventory"].has("pegasus_boots"), "Eastern Palace grants Pegasus Boots")
	_check(reward_state.save_data["inventory"].has("book_of_mudora"), "Book of Mudora available before Desert Palace")
	reward_state.save_data["active_quest_index"] = 2
	reward_state.save_data["active_quest_required_steps"] = 1000
	reward_state._apply_progress(1000, registry.campaign)
	_check(reward_state.save_data["inventory"].has("power_glove"), "Desert Palace grants Power Glove")
	_check(reward_state.save_data["inventory"].has("magic_mirror"), "Magic Mirror available before Tower of Hera")

	var first = state.recalculate_difficulty_today("2026-12-06", registry.campaign)
	var second = state.recalculate_difficulty_today("2026-12-06", registry.campaign)
	_check(first.get("recalculated", false), "daily calibration runs")
	_check(not second.get("recalculated", true), "daily calibration runs once only")

	print("Campaign smoke tests: %d failure(s)." % failures)
	sync_state.free()
	state.free()
	reward_state.free()
	registry.free()
	quit(1 if failures > 0 else 0)


func _check(condition: bool, label: String) -> void:
	if condition:
		print("PASS: " + label)
	else:
		failures += 1
		push_error("FAIL: " + label)
