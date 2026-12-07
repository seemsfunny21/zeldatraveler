extends Node
class_name GameState

signal state_changed

const AdaptiveStepSystemScript = preload("res://scripts/adaptive_step_system.gd")
const SAVE_PATH := "user://game_state.json"
const SAVE_VERSION := 4

var save_data: Dictionary = {}


func _ready() -> void:
	load_save()


func _default_save() -> Dictionary:
	return {
		"save_version": SAVE_VERSION,
		"content_version": 3,
		"started_at": Time.get_datetime_string_from_system(),
		"last_daily_recalculation": "",
		"daily_target": AdaptiveStepSystemScript.DEFAULT_DAILY_TARGET,
		"total_steps": 0,
		"daily_steps": {},
		"daily_source_totals": {},
		"completed_quests": [],
		"completed_quest_requirements": {},
		"completed_dungeons": [],
		"claimed_chapter_entry_rewards": [],
		"completed_checklist": [],
		"inventory": [],
		"unlocked_locations": ["link_house"],
		"active_quest_index": 0,
		"active_quest_progress": 0,
		"active_quest_required_steps": 0,
		"dialogue_history": [],
		"story_seen_events": [],
		"pending_story_event": ""
	}


func sync_daily_total(day_key: String, source_id: String, cumulative_steps: int, campaign: Dictionary) -> int:
	if day_key.is_empty() or source_id.is_empty() or cumulative_steps < 0:
		return 0
	var totals: Dictionary = save_data.get("daily_source_totals", {})
	var source_key := day_key + ":" + source_id
	var previous := int(totals.get(source_key, 0))
	var delta := maxi(0, cumulative_steps - previous)
	totals[source_key] = maxi(previous, cumulative_steps)
	save_data["daily_source_totals"] = totals
	if delta > 0:
		var daily: Dictionary = save_data.get("daily_steps", {})
		daily[day_key] = int(daily.get(day_key, 0)) + delta
		save_data["daily_steps"] = daily
		save_data["total_steps"] = int(save_data.get("total_steps", 0)) + delta
		_apply_progress(delta, campaign)
	save()
	state_changed.emit()
	return delta


func _apply_progress(step_delta: int, campaign: Dictionary) -> void:
	var chapters: Array = campaign.get("chapters", [])
	var index := int(save_data.get("active_quest_index", 0))
	var remaining := step_delta
	while remaining > 0 and index < chapters.size():
		if int(save_data.get("active_quest_required_steps", 0)) <= 0:
			_set_requirement_for_current_chapter(campaign)
		var required := int(save_data.get("active_quest_required_steps", 0))
		var progress := int(save_data.get("active_quest_progress", 0))
		var needed := maxi(0, required - progress)
		if remaining < needed:
			save_data["active_quest_progress"] = progress + remaining
			remaining = 0
		else:
			remaining -= needed
			var completed: Array = save_data.get("completed_quests", [])
			var chapter_id := str(chapters[index].get("id", ""))
			if not completed.has(chapter_id):
				completed.append(chapter_id)
			save_data["completed_quests"] = completed
			_grant_reward_items(chapters[index].get("rewards", []))
			var dungeon_id := str(chapters[index].get("dungeon_id", ""))
			if not dungeon_id.is_empty():
				var completed_dungeons: Array = save_data.get("completed_dungeons", [])
				if not completed_dungeons.has(dungeon_id):
					completed_dungeons.append(dungeon_id)
				save_data["completed_dungeons"] = completed_dungeons
			var requirements: Dictionary = save_data.get("completed_quest_requirements", {})
			requirements[chapter_id] = required
			save_data["completed_quest_requirements"] = requirements
			index += 1
			save_data["active_quest_index"] = index
			save_data["active_quest_progress"] = 0
			save_data["active_quest_required_steps"] = 0
			if index < chapters.size():
				_grant_entry_rewards(chapters[index])
				_set_requirement_for_current_chapter(campaign)


func grant_current_chapter_entry_rewards(campaign: Dictionary) -> void:
	var index := int(save_data.get("active_quest_index", 0))
	var chapters: Array = campaign.get("chapters", [])
	if index >= 0 and index < chapters.size():
		_grant_entry_rewards(chapters[index])


func _grant_entry_rewards(chapter: Dictionary) -> void:
	var chapter_id := str(chapter.get("id", ""))
	var claimed: Array = save_data.get("claimed_chapter_entry_rewards", [])
	if claimed.has(chapter_id):
		return
	_grant_reward_items(chapter.get("entry_rewards", []))
	claimed.append(chapter_id)
	save_data["claimed_chapter_entry_rewards"] = claimed


func _grant_reward_items(rewards: Array) -> void:
	var inventory: Array = save_data.get("inventory", [])
	for reward in rewards:
		var item_id := str(reward)
		if not inventory.has(item_id):
			inventory.append(item_id)
	save_data["inventory"] = inventory


func _set_requirement_for_current_chapter(campaign: Dictionary) -> void:
	var chapters: Array = campaign.get("chapters", [])
	var index := int(save_data.get("active_quest_index", 0))
	if index >= chapters.size():
		save_data["active_quest_required_steps"] = 0
		return
	var base_steps := int(chapters[index].get("base_steps", 10000))
	var target := float(save_data.get("daily_target", AdaptiveStepSystemScript.DEFAULT_DAILY_TARGET))
	save_data["active_quest_required_steps"] = AdaptiveStepSystemScript.scale_future_quest_steps(base_steps, target)


func recalculate_difficulty_today(today: String, campaign: Dictionary) -> Dictionary:
	var last_day := str(save_data.get("last_daily_recalculation", ""))
	var result := AdaptiveStepSystemScript.recalculate_for_day(
		today,
		last_day,
		save_data.get("daily_steps", {}),
		float(save_data.get("daily_target", AdaptiveStepSystemScript.DEFAULT_DAILY_TARGET))
	)
	if bool(result.get("recalculated", false)):
		save_data["daily_target"] = float(result.get("daily_target", AdaptiveStepSystemScript.DEFAULT_DAILY_TARGET))
		save_data["last_daily_recalculation"] = today
		_set_requirement_for_current_chapter(campaign)
		save()
		state_changed.emit()
	return result


func complete_checklist_item(item_id: String) -> void:
	var completed: Array = save_data.get("completed_checklist", [])
	if not completed.has(item_id):
		completed.append(item_id)
	save_data["completed_checklist"] = completed
	save()
	state_changed.emit()


func add_item(item_id: String) -> void:
	var inventory: Array = save_data.get("inventory", [])
	if not inventory.has(item_id):
		inventory.append(item_id)
	save_data["inventory"] = inventory
	save()
	state_changed.emit()


func save() -> void:
	var file := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file == null:
		push_error("Unable to open save file for writing.")
		return
	file.store_string(JSON.stringify(save_data, "\t"))


func load_save() -> void:
	if not FileAccess.file_exists(SAVE_PATH):
		save_data = _default_save()
		save()
		return
	var file := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if file == null:
		push_error("Unable to open save file.")
		save_data = _default_save()
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if parsed is Dictionary:
		var old_data: Dictionary = parsed
		var defaults := _default_save()
		for key in defaults:
			if not old_data.has(key):
				old_data[key] = defaults[key]
		old_data["save_version"] = SAVE_VERSION
		save_data = old_data
	else:
		save_data = _default_save()
	save()
	state_changed.emit()
