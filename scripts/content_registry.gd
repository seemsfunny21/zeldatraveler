extends Node
class_name ContentRegistry

## Content is data-driven so new chapters can be delivered in later app updates.
## Populate only after the SNES 1991 route has been fully researched and checked.
## Do not bundle copyrighted ROM-extracted data or artwork without permission.

var locations: Dictionary = {}
var items: Dictionary = {}
var main_quests: Dictionary = {}
var side_quests: Dictionary = {}
var dialogues: Dictionary = {}
var chapters: Array[Dictionary] = []


func register_location(data: Dictionary) -> void:
	_register_unique(locations, data, "id")


func register_item(data: Dictionary) -> void:
	_register_unique(items, data, "id")


func register_main_quest(data: Dictionary) -> void:
	_register_unique(main_quests, data, "id")


func register_side_quest(data: Dictionary) -> void:
	_register_unique(side_quests, data, "id")


func register_dialogue(data: Dictionary) -> void:
	_register_unique(dialogues, data, "id")


func _register_unique(target: Dictionary, data: Dictionary, key_name: String) -> void:
	var identifier := str(data.get(key_name, "")).strip_edges()
	if identifier.is_empty():
		push_error("Content record is missing its '%s'." % key_name)
		return
	target[identifier] = data.duplicate(true)
