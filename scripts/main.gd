extends Control

const WorldMapScript := preload("res://scripts/world_map.gd")
const StorySceneCardScript := preload("res://scripts/story_scene_card.gd")
const OPENING_DAYS_PATH := "res://data/first_three_days.json"
const CAMPAIGN_TOTAL_STEPS := 300000
const OPENING_STORY_EVENTS := [
	{"id":"uncle","steps":2000,"title":"Ο τραυματισμένος θείος","detail":"Στο μυστικό πέρασμα του κάστρου βρίσκεις τον τραυματισμένο θείο σου. Σου εμπιστεύεται το σπαθί και την ασπίδα του."},
	{"id":"castle","steps":3000,"title":"Η είσοδος στο Hyrule Castle","detail":"Με το σπαθί στα χέρια, μπαίνεις στο κάστρο και αρχίζεις να ψάχνεις τη Zelda."},
	{"id":"boomerang","steps":4000,"title":"Το Boomerang","detail":"Εξερευνώντας τα δωμάτια του κάστρου, βρίσκεις το Boomerang."},
	{"id":"big_key","steps":6000,"title":"Το Μεγάλο Κλειδί","detail":"Ανακαλύπτεις το Μεγάλο Κλειδί που ανοίγει την κλειδωμένη πρόσβαση προς το κελί της Zelda."},
	{"id":"boss","steps":9000,"title":"Ο φρουρός του κελιού","detail":"Αντιμετωπίζεις τον ισχυρό φρουρό έξω από το κελί της Zelda."},
	{"id":"zelda","steps":10000,"title":"Η διάσωση της Zelda","detail":"Ανοίγεις το κελί και ελευθερώνεις τη Zelda. Η πρώτη αποστολή ολοκληρώνεται."}
]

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
var story_popup_layer: CanvasLayer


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
	if active_section == "map":
		_update_story_events()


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
	var map := WorldMapScript.new()
	map.custom_minimum_size = Vector2(0, 480)
	map.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	map.configure(total, virtual_day, game_state.save_data.get("unlocked_locations", []))
	body.add_child(map)

	_add_heading("%s / %s ΒΗΜΑΤΑ" % [_format_number(total), _format_number(CAMPAIGN_TOTAL_STEPS)])
	var campaign_progress := clampf(float(total) / float(CAMPAIGN_TOTAL_STEPS), 0.0, 1.0)
	var campaign_bar := ProgressBar.new()
	campaign_bar.custom_minimum_size = Vector2(0, 20)
	campaign_bar.max_value = 100.0
	campaign_bar.value = campaign_progress * 100.0
	campaign_bar.show_percentage = true
	body.add_child(campaign_bar)
	_add_text("ΣΤΟΧΟΣ 30 ΗΜΕΡΩΝ · Ημέρα %02d / 30 · Βασικός ρυθμός 10.000 βήματα/ημέρα" % virtual_day)

	if opening_days.is_empty():
		_add_heading("Οι πρώτες ημέρες δεν φορτώθηκαν")
		return
	var day_number := mini(virtual_day, opening_days.size())
	var day_data: Dictionary = opening_days[day_number - 1]
	_add_heading("ΗΜΕΡΑ %02d – %s" % [day_number, str(day_data.get("title", ""))])
	_add_text(str(day_data.get("region", "")))
	_add_text(str(day_data.get("description", "")))

	if day_number == 1:
		_add_heading("Η ΙΣΤΟΡΙΑ ΤΗΣ ΠΡΩΤΗΣ ΝΥΧΤΑΣ")
		_add_text("Άκουσε το τηλεπαθητικό κάλεσμα της Zelda. Ξεκίνα από το σπίτι σου, βρες τον θείο σου στο μυστικό πέρασμα, πάρε το σπαθί και την ασπίδα και μπες στο κάστρο για να τη σώσεις.")
		var milestones := [
			{"steps":2000,"label":"Βρες τον τραυματισμένο θείο και πάρε το σπαθί"},
			{"steps":3000,"label":"Μπες στο Hyrule Castle"},
			{"steps":4000,"label":"Βρες το Boomerang"},
			{"steps":6000,"label":"Βρες το Μεγάλο Κλειδί"},
			{"steps":9000,"label":"Νίκησε τον φρουρό έξω από το κελί"},
			{"steps":10000,"label":"Ελευθέρωσε τη Zelda"}
		]
		for milestone in milestones:
			var done := total >= int(milestone.steps)
			_add_text(("%s  " % ("✓" if done else "○")) + str(milestone.label) + "  ·  %s βήματα" % _format_number(int(milestone.steps)))
	else:
		var objectives: Array = day_data.get("objectives", [])
		for objective in objectives:
			_add_text("○  " + str(objective))

	_add_heading("ΠΡΟΟΔΟΣ ΙΣΤΟΡΙΑΣ")
	var seen: Array = game_state.save_data.get("story_seen_events", [])
	var pending := str(game_state.save_data.get("pending_story_event", ""))
	for event in OPENING_STORY_EVENTS:
		var status := "ΟΛΟΚΛΗΡΩΘΗΚΕ" if seen.has(event.id) else ("ΣΚΗΝΗ ΑΝΟΙΧΤΗ" if pending == str(event.id) else ("ΔΙΑΘΕΣΙΜΟ" if total >= int(event.steps) else "ΚΛΕΙΔΩΜΕΝΟ"))
		_add_text("%s · %s" % [status, str(event.title)])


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



func _update_story_events() -> void:
	if active_section != "map":
		return
	var pending := str(game_state.save_data.get("pending_story_event", ""))
	if not pending.is_empty():
		if story_popup_layer == null:
			for event in OPENING_STORY_EVENTS:
				if str(event.id) == pending:
					_show_story_popup(event)
					return
		return
	var total := int(game_state.save_data.get("total_steps", 0))
	var seen: Array = game_state.save_data.get("story_seen_events", [])
	for event in OPENING_STORY_EVENTS:
		if total >= int(event.steps) and not seen.has(str(event.id)):
			game_state.save_data["pending_story_event"] = str(event.id)
			game_state.save()
			_show_story_popup(event)
			return


func _show_story_popup(event: Dictionary) -> void:
	if story_popup_layer != null:
		return
	story_popup_layer = CanvasLayer.new()
	story_popup_layer.layer = 30
	add_child(story_popup_layer)
	var overlay := Control.new()
	overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	story_popup_layer.add_child(overlay)
	var dim := ColorRect.new()
	dim.color = Color(0.015, 0.025, 0.04, 0.92)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(dim)
	var panel := PanelContainer.new()
	panel.anchor_left = 0.05
	panel.anchor_right = 0.95
	panel.anchor_top = 0.18
	panel.anchor_bottom = 0.82
	var panel_style := StyleBoxFlat.new()
	panel_style.bg_color = Color("#15283a")
	panel_style.border_color = Color("#d0ae62")
	panel_style.set_border_width_all(2)
	panel_style.set_corner_radius_all(8)
	panel.add_theme_stylebox_override("panel", panel_style)
	overlay.add_child(panel)
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 10)
	panel.add_child(column)
	var heading := Label.new()
	heading.text = str(event.title)
	heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	heading.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	heading.add_theme_color_override("font_color", Color("#ffe4a0"))
	heading.add_theme_font_size_override("font_size", 22)
	column.add_child(heading)
	var scene_card = StorySceneCardScript.new()
	scene_card.custom_minimum_size = Vector2(0, 270)
	scene_card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scene_card.configure(str(event.id), str(event.title), str(event.detail))
	scene_card.tapped.connect(_dismiss_story_popup)
	column.add_child(scene_card)
	var detail := Label.new()
	detail.text = str(event.detail)
	detail.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	detail.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	detail.add_theme_color_override("font_color", Color("#e0e7e8"))
	detail.add_theme_font_size_override("font_size", 16)
	column.add_child(detail)
	var hint := Label.new()
	hint.text = "Πάτησε πάνω στην εικόνα για να συνεχίσεις"
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.add_theme_color_override("font_color", Color("#d7bd77"))
	column.add_child(hint)


func _dismiss_story_popup() -> void:
	var pending := str(game_state.save_data.get("pending_story_event", ""))
	if pending.is_empty():
		return
	var seen: Array = game_state.save_data.get("story_seen_events", [])
	if not seen.has(pending):
		seen.append(pending)
	game_state.save_data["story_seen_events"] = seen
	game_state.save_data["pending_story_event"] = ""
	game_state.save()
	if story_popup_layer != null:
		story_popup_layer.queue_free()
		story_popup_layer = null
	_refresh()
