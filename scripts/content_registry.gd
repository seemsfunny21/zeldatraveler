extends Node
class_name ContentRegistry

const CAMPAIGN_PATH := "res://data/campaign_v1.json"
const DUNGEONS_PATH := "res://data/dungeons_v1.json"
const DUNGEON_AUDIT_PATH := "res://data/dungeon_audit_v1.json"
const WORLD_MAP_MANIFEST_PATH := "res://data/world_map_manifest_v1.json"

var campaign: Dictionary = {}
var dungeons: Array = []
var dungeon_audit: Dictionary = {}
var world_map_manifest: Dictionary = {}
var chapters: Array = []
var heart_pieces: Array = []
var bottles: Array = []
var magic_and_medallions: Array = []
var equipment_upgrades: Array = []
var pendants: Array = []
var crystals: Array = []
var heart_containers: Array = []
var permanent_items: Array = []
var side_quests: Array = []
var story_milestones: Array = []
var capacity_upgrades: Array = []
var permanent_completion_goals: Array = []


func load_campaign() -> bool:
	if not FileAccess.file_exists(CAMPAIGN_PATH):
		push_error("Campaign data file is missing.")
		return false
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(CAMPAIGN_PATH))
	if not parsed is Dictionary:
		push_error("Campaign data is not a valid JSON object.")
		return false
	campaign = parsed
	if not FileAccess.file_exists(DUNGEONS_PATH):
		push_error("Dungeon data file is missing.")
		return false
	var dungeon_parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(DUNGEONS_PATH))
	if not dungeon_parsed is Dictionary:
		push_error("Dungeon data is not a valid JSON object.")
		return false
	dungeons = dungeon_parsed.get("dungeons", [])
	if not _load_json_dictionary(DUNGEON_AUDIT_PATH, "dungeon audit", dungeon_audit):
		return false
	if not _load_json_dictionary(WORLD_MAP_MANIFEST_PATH, "world map manifest", world_map_manifest):
		return false
	chapters = campaign.get("chapters", [])
	heart_pieces = campaign.get("heart_pieces", [])
	bottles = campaign.get("bottles", [])
	magic_and_medallions = campaign.get("magic_and_medallions", [])
	equipment_upgrades = campaign.get("equipment_upgrades", [])
	pendants = campaign.get("pendants", [])
	crystals = campaign.get("crystals", [])
	heart_containers = campaign.get("heart_containers", [])
	permanent_items = campaign.get("permanent_items", [])
	side_quests = campaign.get("side_quests", [])
	story_milestones = campaign.get("story_milestones", [])
	capacity_upgrades = campaign.get("capacity_upgrades", [])
	permanent_completion_goals = campaign.get("permanent_completion_goals", [])
	return validate_campaign()


func validate_campaign() -> bool:
	var valid := true
	var ids := {}
	for chapter in chapters:
		var chapter_id := str(chapter.get("id", ""))
		if chapter_id.is_empty() or ids.has(chapter_id):
			push_error("Campaign has a missing or duplicate chapter id: %s" % chapter_id)
			valid = false
		ids[chapter_id] = true
	if chapters.size() != 13:
		push_error("Expected 13 canonical story chapters, got %d." % chapters.size())
		valid = false
	if heart_pieces.size() != 24:
		push_error("Expected 24 heart pieces, got %d." % heart_pieces.size())
		valid = false
	if bottles.size() != 4 or pendants.size() != 3 or crystals.size() != 7:
		push_error("Campaign collectible target counts do not match the SNES checklist.")
		valid = false
	if heart_containers.size() != 11 or equipment_upgrades.size() != 8:
		push_error("Campaign upgrade/heart-container target counts do not match the SNES checklist.")
		valid = false
	if permanent_items.size() != 22 or side_quests.size() != 5 or story_milestones.size() != 5:
		push_error("Campaign item/side-quest/story target counts do not match the SNES checklist.")
		valid = false
	if capacity_upgrades.size() != 2 or permanent_completion_goals.size() != 1:
		push_error("Campaign capacity/health completion targets are incomplete.")
		valid = false
	if dungeon_audit.get("locations", []).size() != 14:
		push_error("Expected 14 canonical dungeon/location audit entries.")
		valid = false
	if int(dungeon_audit.get("totals", {}).get("location_entries", 0)) != 14:
		push_error("Dungeon audit location total is inconsistent.")
		valid = false
	if int(world_map_manifest.get("grid", {}).get("columns", 0)) != 8 or int(world_map_manifest.get("grid", {}).get("rows", 0)) != 8:
		push_error("World map manifest must describe the canonical 8x8 grid.")
		valid = false
	if world_map_manifest.get("worlds", []).size() != 2:
		push_error("World map manifest must contain Light and Dark World.")
		valid = false
	if dungeons.size() != 3:
		push_error("Expected the first three Light World dungeons.")
		valid = false
	for dungeon in dungeons:
		if str(dungeon.get("chapter_id", "")).is_empty() or dungeon.get("stages", []).is_empty():
			push_error("A dungeon is missing its chapter link or room stages.")
			valid = false
	return valid


func get_chapter_by_id(chapter_id: String) -> Dictionary:
	for chapter in chapters:
		if str(chapter.get("id", "")) == chapter_id:
			return chapter
	return {}


func get_chapter(index: int) -> Dictionary:
	if index < 0 or index >= chapters.size():
		return {}
	return chapters[index]


func _load_json_dictionary(path: String, label: String, target: Dictionary) -> bool:
	if not FileAccess.file_exists(path):
		push_error("Missing %s data file: %s" % [label, path])
		return false
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not parsed is Dictionary:
		push_error("%s data is not a valid JSON object." % label.capitalize())
		return false
	target.clear()
	target.merge(parsed, true)
	return true
