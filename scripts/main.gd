extends Control

const WorldMapScript := preload("res://scripts/world_map.gd")
const OPENING_DAYS_PATH := "res://data/first_three_days.json"

const NAV_ITEMS := [
	{"id":"map","label":"ΧΑΡΤΗΣ"},
	{"id":"items","label":"ΑΝΤΙΚΕΙΜΕΝΑ"},
	{"id":"quests","label":"ΑΠΟΣΤΟΛΕΣ"},
	{"id":"side_quests","label":"SIDE-QUESTS"},
	{"id":"dialogues","label":"ΔΙΑΛΟΓΟΙ"}
]

var active_section := "map"
var registry := ContentRegistry.new()
var game_state := GameState.new()
var body: VBoxContainer
var title_label: Label
var status_label: Label
var progress_bar: ProgressBar
var step_sync: Node
var step_status_label: Label
var opening_days: Array = []


func _ready() -> void:
	add_child(game_state)
	add_child(registry)
	step_sync = preload("res://scripts/step_sync.gd").new()
	add_child(step_sync)
	step_sync.sync_finished.connect(_on_steps_sync_finished)
	registry.load_campaign()
	_load_opening_days()
	game_state.grant_current_chapter_entry_rewards(registry.campaign)
	game_state.save()
	game_state.recalculate_difficulty_today(Time.get_date_string_from_system(), registry.campaign)
	game_state.state_changed.connect(_refresh)
	_build_interface()
	if step_sync.is_available():
		step_status_label.text = "Health Connect διαθέσιμο · πάτησε για συγχρονισμό"
	else:
		step_status_label.text = "Health Connect συγχρονισμός διαθέσιμος στο Android APK"
	_refresh()


func _build_interface() -> void:
	var background := ColorRect.new()
	background.color = Color("#081321")
	background.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(background)

	var root := VBoxContainer.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_theme_constant_override("separation", 5)
	root.add_theme_constant_override("margin_left", 7)
	root.add_theme_constant_override("margin_right", 7)
	root.add_theme_constant_override("margin_top", 6)
	root.add_theme_constant_override("margin_bottom", 6)
	add_child(root)

	var header := Label.new()
	header.text = "A LINK TO THE PAST  ·  SNES 1991"
	header.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	header.add_theme_color_override("font_color", Color("#e8d9a6"))
	header.add_theme_font_size_override("font_size", 24)
	root.add_child(header)

	title_label = Label.new()
	title_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title_label.add_theme_color_override("font_color", Color("#f4f0dc"))
	title_label.add_theme_font_size_override("font_size", 20)
	root.add_child(title_label)

	status_label = Label.new()
	status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	status_label.add_theme_color_override("font_color", Color("#b7c9bd"))
	status_label.add_theme_font_size_override("font_size", 16)
	status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	root.add_child(status_label)

	var sync_row := HBoxContainer.new()
	sync_row.add_theme_constant_override("separation", 8)
	root.add_child(sync_row)
	var sync_button := Button.new()
	sync_button.text = "ΣΥΓΧΡΟΝΙΣΜΟΣ ΒΗΜΑΤΩΝ"
	sync_button.custom_minimum_size = Vector2(0, 58)
	sync_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sync_button.add_theme_font_size_override("font_size", 16)
	sync_button.pressed.connect(_on_sync_pressed)
	sync_row.add_child(sync_button)
	step_status_label = Label.new()
	step_status_label.text = "Health Connect: έλεγχος σύνδεσης…"
	step_status_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	step_status_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	step_status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	step_status_label.add_theme_color_override("font_color", Color("#b7c9bd"))
	step_status_label.add_theme_font_size_override("font_size", 14)
	sync_row.add_child(step_status_label)

	progress_bar = ProgressBar.new()
	progress_bar.custom_minimum_size = Vector2(0, 16)
	progress_bar.show_percentage = false
	root.add_child(progress_bar)

	var nav := HBoxContainer.new()
	nav.add_theme_constant_override("separation", 2)
	root.add_child(nav)
	for item in NAV_ITEMS:
		var button := Button.new()
		button.text = item.label
		button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		button.custom_minimum_size = Vector2(0, 62)
		button.add_theme_font_size_override("font_size", 14)
		button.pressed.connect(_on_navigation_pressed.bind(item.id))
		nav.add_child(button)

	var panel := PanelContainer.new()
	panel.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#122438")
	style.border_color = Color("#47665a")
	style.set_border_width_all(1)
	style.set_corner_radius_all(4)
	panel.add_theme_stylebox_override("panel", style)
	root.add_child(panel)

	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	panel.add_child(scroll)
	body = VBoxContainer.new()
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 5)
	scroll.add_child(body)


func _refresh() -> void:
	if not is_node_ready() or body == null:
		return
	var total := int(game_state.save_data.get("total_steps", 0))
	var target := int(game_state.save_data.get("daily_target", 10000.0))
	var index := int(game_state.save_data.get("active_quest_index", 0))
	var chapters: Array = registry.chapters
	var complete_count := mini(index, chapters.size())
	title_label.text = "ΚΕΦΑΛΑΙΑ %d / %d  ·  ΣΥΝΟΛΙΚΑ ΒΗΜΑΤΑ %s" % [complete_count, chapters.size(), _format_number(total)]
	status_label.text = "Ημερήσιος στόχος προσαρμογής: %s βήματα  ·  έκδοση περιεχομένου %d" % [_format_number(target), int(registry.campaign.get("content_version", 1))]
	if index < chapters.size():
		var chapter: Dictionary = chapters[index]
		var required := int(game_state.save_data.get("active_quest_required_steps", 0))
		var current := int(game_state.save_data.get("active_quest_progress", 0))
		progress_bar.max_value = maxi(1, required)
		progress_bar.value = current
		title_label.text += "  ·  %d%%" % int(100.0 * float(current) / float(maxi(1, required)))
	else:
		progress_bar.max_value = 1
		progress_bar.value = 1
	_render_section()


func _on_sync_pressed() -> void:
	if step_sync == null or not step_sync.is_available():
		step_status_label.text = "Η αυτόματη σύνδεση απαιτεί Android APK με Health Connect."
		return
	step_status_label.text = "Ανάγνωση σημερινών βημάτων από Health Connect…"
	step_sync.sync_today()


func _on_steps_sync_finished(day_key: String, total_steps: int, status: String) -> void:
	match status:
		"permission_required":
			step_status_label.text = "Χρειάζεται άδεια ανάγνωσης βημάτων. Άνοιγμα Health Connect…"
			step_sync.request_permissions()
		"ok":
			var delta := game_state.sync_daily_total(day_key, "health_connect", total_steps, registry.campaign)
			step_status_label.text = "Health Connect: %s σήμερα · +%s νέα βήματα" % [_format_number(total_steps), _format_number(delta)]
			_refresh()
		"unavailable":
			step_status_label.text = "Το Health Connect δεν είναι διαθέσιμο σε αυτή τη συσκευή."
		_:
			step_status_label.text = "Δεν ήταν δυνατός ο συγχρονισμός. Έλεγξε την άδεια και δοκίμασε ξανά."


func _on_navigation_pressed(section_id: String) -> void:
	active_section = section_id
	_render_section()


func _render_section() -> void:
	for child in body.get_children():
		child.queue_free()
	match active_section:
		"map": _render_map()
		"items": _render_items()
		"quests": _render_quests()
		"side_quests": _render_side_quests()
		"dialogues": _render_dialogues()


func _render_map() -> void:
	var total := int(game_state.save_data.get("total_steps", 0))
	var daily_target := maxi(1, int(game_state.save_data.get("daily_target", 10000.0)))
	var virtual_day := clampi(int(floor(float(total) / float(daily_target))) + 1, 1, 30)
	_add_heading("LIGHT WORLD · ΑΥΘΕΝΤΙΚΟΣ ΧΑΡΤΗΣ SNES")
	_add_text("Η παλιά σχηματική απεικόνιση αφαιρέθηκε από την κύρια οθόνη επειδή δεν αντιστοιχούσε στη γεωγραφία του παιχνιδιού. Άνοιξε τον ανασυντεθειμένο χάρτη 8×8 από τα πραγματικά tiles και palettes του SNES.")
	var source_map_button := Button.new()
	source_map_button.text = "ΑΝΟΙΓΜΑ ΑΥΘΕΝΤΙΚΟΥ LIGHT WORLD MAP"
	source_map_button.custom_minimum_size = Vector2(0, 58)
	source_map_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	source_map_button.pressed.connect(func(): OS.shell_open("https://zelda.mtwildwood.net/a-link-to-the-past/map/"))
	body.add_child(source_map_button)
	var manual_map_button := Button.new()
	manual_map_button.text = "ΧΑΡΤΗΣ ΚΑΙ ΠΕΡΙΟΧΕΣ ΣΤΟ ΕΓΧΕΙΡΙΔΙΟ SNES"
	manual_map_button.custom_minimum_size = Vector2(0, 50)
	manual_map_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	manual_map_button.pressed.connect(func(): OS.shell_open("https://zelda.mtwildwood.net/a-link-to-the-past/manual/"))
	body.add_child(manual_map_button)

	_add_text("Ημέρα %d / 30  ·  %s βήματα ανά προσωπική ημέρα" % [virtual_day, _format_number(daily_target)])
	var campaign_budget := daily_target * 30
	var campaign_progress := clampf(float(total) / float(maxi(1, campaign_budget)), 0.0, 1.0)
	var campaign_bar := ProgressBar.new()
	campaign_bar.custom_minimum_size = Vector2(0, 18)
	campaign_bar.max_value = 100.0
	campaign_bar.value = campaign_progress * 100.0
	campaign_bar.show_percentage = true
	body.add_child(campaign_bar)
	_add_text("%s / %s βήματα · στόχος 30 ημερών" % [_format_number(total), _format_number(campaign_budget)])

	if opening_days.is_empty():
		_add_heading("Οι πρώτες ημέρες δεν φορτώθηκαν")
		return
	for day_data in opening_days:
		var day_number := int(day_data.get("day", 0))
		var day_start := (day_number - 1) * daily_target
		var day_end := day_number * daily_target
		var state_label := "ΟΛΟΚΛΗΡΩΘΗΚΕ" if total >= day_end else ("ΤΡΕΧΟΥΣΑ ΗΜΕΡΑ" if virtual_day == day_number else "ΚΛΕΙΔΩΜΕΝΗ")
		_add_heading("ΗΜΕΡΑ %02d · %s" % [day_number, str(day_data.get("title", ""))])
		_add_text("%s  ·  %s" % [state_label, str(day_data.get("region", ""))])
		if virtual_day == day_number or total < day_end:
			_add_text(str(day_data.get("description", "")))
		var objectives: Array = day_data.get("objectives", [])
		for objective_index in range(objectives.size()):
			var completed := total >= day_end
			var marker := "✓" if completed else ("▶" if virtual_day == day_number and objective_index == _opening_objective_index(total, day_start, day_end, objectives.size()) else "·")
			_add_text("%s  %s" % [marker, str(objectives[objective_index])])

	var chapter_index := int(game_state.save_data.get("active_quest_index", 0))
	if chapter_index < registry.chapters.size():
		var chapter: Dictionary = registry.chapters[chapter_index]
		var current := int(game_state.save_data.get("active_quest_progress", 0))
		var required := int(game_state.save_data.get("active_quest_required_steps", 0))
		_add_heading("ΚΥΡΙΑ ΑΠΟΣΤΟΛΗ · " + str(chapter.get("title", "")))
		_add_text(str(chapter.get("summary", "")))
		_add_text("Πρόοδος κεφαλαίου: %s / %s βήματα" % [_format_number(current), _format_number(required)])
		_render_active_dungeon(chapter_index, current, required)


func _load_opening_days() -> void:
	if not FileAccess.file_exists(OPENING_DAYS_PATH):
		push_error("First three days data file is missing.")
		return
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(OPENING_DAYS_PATH))
	if parsed is Dictionary:
		opening_days = parsed.get("days", [])
	if opening_days.size() != 3:
		push_error("Expected exactly three opening-day chapters.")


func _opening_objective_index(total: int, day_start: int, day_end: int, objective_count: int) -> int:
	if objective_count <= 0:
		return -1
	var progress := clampf(float(total - day_start) / float(maxi(1, day_end - day_start)), 0.0, 0.999)
	return clampi(int(floor(progress * objective_count)), 0, objective_count - 1)


func _render_active_dungeon(chapter_index: int, current_steps: int, required_steps: int) -> void:
	for dungeon in registry.dungeons:
		var chapter_id := str(dungeon.get("chapter_id", ""))
		var dungeon_chapter_index := -1
		for i in range(registry.chapters.size()):
			if str(registry.chapters[i].get("id", "")) == chapter_id:
				dungeon_chapter_index = i
				break
		if dungeon_chapter_index != chapter_index:
			continue
		_add_heading("DUNGEON · " + str(dungeon.get("name", "")))
		var ratio := clampf(float(current_steps) / float(maxi(1, required_steps)), 0.0, 1.0)
		var stages: Array = dungeon.get("stages", [])
		var active_stage := 0
		for i in range(stages.size()):
			if ratio >= float(stages[i].get("at_percent", 0)) / 100.0:
				active_stage = i
		_add_text("Όροφοι: %s  ·  Πρόοδος dungeon: %d%%" % [str(dungeon.get("floors", [])), int(ratio * 100.0)])
		for i in range(stages.size()):
			var stage: Dictionary = stages[i]
			var threshold := float(stage.get("at_percent", 0)) / 100.0
			var marker := "✓" if (i < active_stage or (ratio >= 1.0 and i == stages.size() - 1)) else ("▶" if i == active_stage else "·")
			_add_heading("%s %02d · %s · %s" % [marker, i + 1, str(stage.get("floor", "")), str(stage.get("name", ""))])
			if i == active_stage:
				_add_text(str(stage.get("detail", "")))
		_add_heading("ΠΡΟΑΙΡΕΤΙΚΑ ΔΩΜΑΤΙΑ")
		for optional_room in dungeon.get("optional_rooms", []):
			_add_text("◇ " + str(optional_room.get("name", "")) + " — " + str(optional_room.get("detail", "")))
		_add_text("Boss: " + str(dungeon.get("boss", "")))
		return


func _render_items() -> void:
	_add_heading("ΑΝΤΙΚΕΙΜΕΝΑ ΚΑΙ ΑΝΑΒΑΘΜΙΣΕΙΣ")
	_add_heading("ΒΑΣΙΚΟΣ ΕΞΟΠΛΙΣΜΟΣ")
	for item in registry.permanent_items:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))
	_add_heading("ΑΝΑΒΑΘΜΙΣΕΙΣ")
	for item in registry.equipment_upgrades:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))
	_add_heading("ΜΠΟΥΚΑΛΙΑ")
	for item in registry.bottles:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))
	_add_heading("MAGIC / MEDALLIONS")
	for item in registry.magic_and_medallions:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))


func _render_quests() -> void:
	_add_heading("DUNGEON LOG")
	var active_index := int(game_state.save_data.get("active_quest_index", 0))
	var completed_chapters: Array = game_state.save_data.get("completed_quests", [])
	for dungeon in registry.dungeons:
		var chapter_id := str(dungeon.get("chapter_id", ""))
		var dungeon_chapter_index := -1
		for j in range(registry.chapters.size()):
			if str(registry.chapters[j].get("id", "")) == chapter_id:
				dungeon_chapter_index = j
				break
		var dungeon_status := "ΟΛΟΚΛΗΡΩΘΗΚΕ" if completed_chapters.has(chapter_id) else ("ΕΝΕΡΓΟ" if dungeon_chapter_index == active_index else ("ΜΕΛΛΟΝΤΙΚΟ" if dungeon_chapter_index > active_index else "ΕΚΚΡΕΜΕΙ"))
		_add_heading(str(dungeon.get("name", "")) + " · " + dungeon_status)
		_add_text("Boss: " + str(dungeon.get("boss", "")) + " · Στάδια: " + str(dungeon.get("stages", []).size()))
	_add_heading("ΚΥΡΙΑ ΙΣΤΟΡΙΑ — 13 ΚΕΦΑΛΑΙΑ")
	var index := int(game_state.save_data.get("active_quest_index", 0))
	for i in range(registry.chapters.size()):
		var chapter: Dictionary = registry.chapters[i]
		var status := "ΟΛΟΚΛΗΡΩΘΗΚΕ" if i < index else ("ΕΝΕΡΓΟ" if i == index else "ΚΛΕΙΔΩΜΕΝΟ")
		_add_heading("%02d · %s · %s" % [i + 1, str(chapter.get("title", "")), status])
		_add_text(str(chapter.get("summary", "")))
		for objective in chapter.get("objectives", []):
			_add_text("  • " + str(objective))


func _render_side_quests() -> void:
	_add_heading("100% CHECKLIST")
	_add_heading("PIECES OF HEART — 24")
	for item in registry.heart_pieces:
		_add_check_item(str(item.get("id", "")), "%02d · %s — %s" % [int(item.get("number", 0)), str(item.get("name", "")), str(item.get("location", ""))])
	_add_heading("SIDE QUESTS / MINI-GAMES")
	for item in registry.side_quests:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))
	_add_heading("HEART CONTAINERS — 11")
	for item in registry.heart_containers:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))
	_add_heading("CAPACITY UPGRADES")
	for item in registry.capacity_upgrades:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")) + " · " + str(item.get("target", "")))
	_add_heading("MAX HEALTH")
	for item in registry.permanent_completion_goals:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")) + " · " + str(item.get("target", "")))
	_add_heading("MAGIC / MEDALLIONS")
	for item in registry.magic_and_medallions:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))
	_add_heading("EQUIPMENT UPGRADES")
	for item in registry.equipment_upgrades:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))
	_add_heading("BOTTLES")
	for item in registry.bottles:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))
	_add_heading("PENDANTS — 3")
	for item in registry.pendants:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))
	_add_heading("CRYSTALS — 7")
	for item in registry.crystals:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))
	_add_heading("STORY MILESTONES")
	for item in registry.story_milestones:
		_add_check_item(str(item.get("id", "")), str(item.get("name", "")))


func _render_dialogues() -> void:
	_add_heading("ΔΙΑΛΟΓΟΙ ΚΑΙ ΣΚΗΝΕΣ")
	_add_text("Το ιστορικό σκηνών θα καταγράφεται εδώ καθώς ξεκλειδώνονται τα κεφάλαια.")
	_add_text("Δεν περιλαμβάνονται ROM, sprites, screenshots, μουσική ή αυτούσιοι διάλογοι της Nintendo. Υποστηρίζονται μόνο αδειοδοτημένα ή πρωτότυπα assets.")


func _add_heading(value: String) -> void:
	var label := Label.new()
	label.text = value
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_color_override("font_color", Color("#e8d9a6"))
	label.add_theme_font_size_override("font_size", 20)
	body.add_child(label)


func _add_text(value: String) -> void:
	var label := Label.new()
	label.text = value
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_color_override("font_color", Color("#d5e0dc"))
	label.add_theme_font_size_override("font_size", 17)
	body.add_child(label)


func _add_check_item(item_id: String, label_text: String) -> void:
	var button := Button.new()
	var done: Array = game_state.save_data.get("completed_checklist", [])
	button.text = ("✓  " if done.has(item_id) else "□  ") + label_text
	button.alignment = HORIZONTAL_ALIGNMENT_LEFT
	button.custom_minimum_size = Vector2(0, 54)
	button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	button.add_theme_font_size_override("font_size", 15)
	button.pressed.connect(_toggle_check_item.bind(item_id))
	body.add_child(button)


func _toggle_check_item(item_id: String) -> void:
	var done: Array = game_state.save_data.get("completed_checklist", [])
	if done.has(item_id):
		done.erase(item_id)
	else:
		done.append(item_id)
	game_state.save_data["completed_checklist"] = done
	game_state.save()
	game_state.state_changed.emit()


func _format_number(value: int) -> String:
	return String.num_int64(value)
