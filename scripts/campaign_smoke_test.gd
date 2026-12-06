extends SceneTree

func _initialize() -> void:
	var registry := ContentRegistry.new()
	assert(registry.load_campaign(), "Campaign data failed validation")
	assert(registry.chapters.size() == 13)
	assert(registry.heart_pieces.size() == 24)
	assert(registry.bottles.size() == 4)
	assert(registry.heart_containers.size() == 11)
	assert(registry.permanent_items.size() == 22)
	assert(registry.capacity_upgrades.size() == 2)
	assert(registry.permanent_completion_goals.size() == 1)

	var state := GameState.new()
	state.save_data = state._default_save()
	state.save_data["active_quest_required_steps"] = 1000
	state._apply_progress(2500, registry.campaign)
	assert(state.save_data["completed_quests"].size() == 1, "First chapter did not complete")
	assert(state.save_data["completed_quest_requirements"].size() == 1, "Completed requirement was not recorded")
	assert(state.save_data["active_quest_index"] == 1, "Chapter index did not advance")
	assert(state.save_data["active_quest_progress"] == 1500, "Step overflow was not carried into the next chapter")

	var first := state.recalculate_difficulty_today("2026-12-06", registry.campaign)
	var second := state.recalculate_difficulty_today("2026-12-06", registry.campaign)
	assert(first.get("recalculated", false), "Daily calibration did not run")
	assert(not second.get("recalculated", true), "Daily calibration ran more than once")
	print("Campaign smoke tests passed.")
	quit(0)
