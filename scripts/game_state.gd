extends Node
class_name GameState

signal state_changed

const SAVE_PATH := "user://game_state.json"
const SAVE_VERSION := 1

var save_data: Dictionary = {
	"save_version": SAVE_VERSION,
	"started_at": "",
	"last_daily_recalculation": "",
	"total_steps": 0,
	"daily_steps": {},
	"completed_quests": [],
	"inventory": [],
	"unlocked_locations": ["link_house"],
	"active_quest_id": "",
	"dialogue_history": []
}


func add_synced_steps(day_key: String, steps: int) -> void:
	if steps <= 0:
		return
	var daily: Dictionary = save_data.get("daily_steps", {})
	daily[day_key] = int(daily.get(day_key, 0)) + steps
	save_data["daily_steps"] = daily
	save_data["total_steps"] = int(save_data.get("total_steps", 0)) + steps
	save()
	state_changed.emit()


func complete_quest(quest_id: String) -> void:
	var completed: Array = save_data.get("completed_quests", [])
	if not completed.has(quest_id):
		completed.append(quest_id)
	save_data["completed_quests"] = completed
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
		return
	var file := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if file == null:
		push_error("Unable to open save file.")
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if parsed is Dictionary and int(parsed.get("save_version", 0)) == SAVE_VERSION:
		save_data = parsed
		state_changed.emit()
