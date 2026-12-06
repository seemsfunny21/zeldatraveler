extends SceneTree

const RegistryScript = preload("res://scripts/content_registry.gd")
const StateScript = preload("res://scripts/game_state.gd")

var failures := 0


func _initialize() -> void:
	var registry = RegistryScript.new()
	_check(registry.load_campaign(), "campaign JSON and counts")
	_check(registry.chapters.size() == 13, "13 story chapters")
	_check(registry.heart_pieces.size() == 24, "24 heart pieces")
	_check(registry.bottles.size() == 4, "4 bottles")
	_check(registry.heart_containers.size() == 11, "11 heart containers")
	_check(registry.permanent_items.size() == 22, "22 permanent items")
	_check(registry.capacity_upgrades.size() == 2, "2 capacity goals")

	var state = StateScript.new()
	state.save_data = state._default_save()
	state.save_data["active_quest_required_steps"] = 1000
	state._apply_progress(2500, registry.campaign)
	_check(state.save_data["completed_quests"].size() == 1, "first chapter completion")
	_check(state.save_data["completed_quest_requirements"].size() == 1, "immutable completed requirement")
	_check(state.save_data["active_quest_index"] == 1, "chapter index advances")
	_check(state.save_data["active_quest_progress"] == 1500, "step overflow carries to next chapter")

	var first = state.recalculate_difficulty_today("2026-12-06", registry.campaign)
	var second = state.recalculate_difficulty_today("2026-12-06", registry.campaign)
	_check(first.get("recalculated", false), "daily calibration runs")
	_check(not second.get("recalculated", true), "daily calibration runs once only")
	print("Campaign smoke tests: %d failure(s)." % failures)
	state.free()
	registry.free()
	quit(1 if failures > 0 else 0)


func _check(condition: bool, label: String) -> void:
	if condition:
		print("PASS: " + label)
	else:
		failures += 1
		push_error("FAIL: " + label)
