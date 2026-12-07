extends Control

const WorldMapScript := preload("res://scripts/world_map.gd")
const StorySceneCardScript := preload("res://scripts/story_scene_card.gd")
const ItemAtlasViewScript := preload("res://scripts/item_atlas_view.gd")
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
	{"id":"dialogues","label":"ΙΣΤΟΡΙΑ"},
	{"id":"settings","label":"ΡΥΘΜΙΣΕΙΣ"}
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
var item_atlas_source: Image
var item_texture_cache: Dictionary = {}
var nav_buttons: Dictionary = {}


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
	# Mobile adaptation of the supplied Zelda Traveler gold-and-parchment reference.
	var background := ColorRect.new()
	background.color = Color("#071B14")
	background.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(background)

	var margins := MarginContainer.new()
	margins.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	margins.add_theme_constant_override("margin_left", 7)
	margins.add_theme_constant_override("margin_right", 7)
	margins.add_theme_constant_override("margin_top", 7)
	margins.add_theme_constant_override("margin_bottom", 7)
	add_child(margins)

	var root := VBoxContainer.new()
	root.add_theme_constant_override("separation", 6)
	margins.add_child(root)

	var header_panel := PanelContainer.new()
	var header_style := StyleBoxFlat.new()
	header_style.bg_color = Color("#123126")
	header_style.border_color = Color("#e6b84f")
	header_style.set_border_width_all(3)
	header_style.set_corner_radius_all(17)
	header_style.shadow_color = Color(0, 0, 0, 0.65)
	header_style.shadow_size = 13
	header_style.content_margin_left = 10
	header_style.content_margin_right = 10
	header_style.content_margin_top = 6
	header_style.content_margin_bottom = 6
	header_panel.add_theme_stylebox_override("panel", header_style)
	root.add_child(header_panel)

	var header_column := VBoxContainer.new()
	header_column.add_theme_constant_override("separation", 1)
	header_panel.add_child(header_column)

	var eyebrow := Label.new()
	eyebrow.text = "✦  STEP BY STEP · A LEGENDARY JOURNEY  ✦"
	eyebrow.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	eyebrow.add_theme_color_override("font_color", Color("#F6DE9C"))
	eyebrow.add_theme_font_size_override("font_size", 9)
	header_column.add_child(eyebrow)

	title_label = Label.new()
	title_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title_label.add_theme_color_override("font_color", Color("#FFF1C8"))
	title_label.add_theme_font_size_override("font_size", 27)
	header_column.add_child(title_label)

	status_label = Label.new()
	status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	status_label.add_theme_color_override("font_color", Color("#E9D9B3"))
	status_label.add_theme_font_size_override("font_size", 10)
	status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	header_column.add_child(status_label)

	var sync_panel := PanelContainer.new()
	var sync_style := StyleBoxFlat.new()
	sync_style.bg_color = Color("#0D241C")
	sync_style.border_color = Color("#b98a35")
	sync_style.set_border_width_all(2)
	sync_style.set_corner_radius_all(11)
	sync_style.content_margin_left = 7
	sync_style.content_margin_right = 7
	sync_style.content_margin_top = 4
	sync_style.content_margin_bottom = 4
	sync_panel.add_theme_stylebox_override("panel", sync_style)
	root.add_child(sync_panel)

	var sync_row := HBoxContainer.new()
	sync_row.add_theme_constant_override("separation", 7)
	sync_panel.add_child(sync_row)

	var sync_button := Button.new()
	sync_button.text = "↻  ΣΥΓΧΡΟΝΙΣΜΟΣ"
	sync_button.custom_minimum_size = Vector2(0, 36)
	sync_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sync_button.add_theme_font_size_override("font_size", 10)
	var sync_normal := StyleBoxFlat.new()
	sync_normal.bg_color = Color("#D7AD45")
	sync_normal.border_color = Color("#FFF0B0")
	sync_normal.set_border_width_all(2)
	sync_normal.set_corner_radius_all(8)
	var sync_hover := sync_normal.duplicate() as StyleBoxFlat
	sync_hover.bg_color = Color("#F2CB69")
	var sync_pressed := sync_normal.duplicate() as StyleBoxFlat
	sync_pressed.bg_color = Color("#9C6F25")
	sync_button.add_theme_stylebox_override("normal", sync_normal)
	sync_button.add_theme_stylebox_override("hover", sync_hover)
	sync_button.add_theme_stylebox_override("pressed", sync_pressed)
	sync_button.add_theme_color_override("font_color", Color("#17291D"))
	sync_button.add_theme_color_override("font_hover_color", Color("#071B14"))
	sync_button.pressed.connect(_on_sync_pressed)
	sync_row.add_child(sync_button)

	step_status_label = Label.new()
	step_status_label.text = "Health Connect · έλεγχος σύνδεσης"
	step_status_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	step_status_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	step_status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	step_status_label.add_theme_color_override("font_color", Color("#EADCB9"))
	step_status_label.add_theme_font_size_override("font_size", 9)
	sync_row.add_child(step_status_label)

	progress_bar = ProgressBar.new()
	progress_bar.custom_minimum_size = Vector2(0, 7)
	progress_bar.show_percentage = false
	var progress_bg := StyleBoxFlat.new()
	progress_bg.bg_color = Color("#1A3528")
	progress_bg.set_corner_radius_all(5)
	var progress_fill := StyleBoxFlat.new()
	progress_fill.bg_color = Color("#E8B64C")
	progress_fill.set_corner_radius_all(5)
	progress_bar.add_theme_stylebox_override("background", progress_bg)
	progress_bar.add_theme_stylebox_override("fill", progress_fill)
	root.add_child(progress_bar)

	# Warm parchment reading area framed by antique gold.
	var panel := PanelContainer.new()
	panel.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var panel_style := StyleBoxFlat.new()
	panel_style.bg_color = Color("#E9D7AC")
	panel_style.border_color = Color("#E8B94F")
	panel_style.set_border_width_all(3)
	panel_style.set_corner_radius_all(14)
	panel_style.shadow_color = Color(0, 0, 0, 0.52)
	panel_style.shadow_size = 11
	panel_style.content_margin_left = 6
	panel_style.content_margin_right = 6
	panel_style.content_margin_top = 6
	panel_style.content_margin_bottom = 6
	panel.add_theme_stylebox_override("panel", panel_style)
	root.add_child(panel)

	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	panel.add_child(scroll)
	body = VBoxContainer.new()
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 8)
	scroll.add_child(body)

	var nav_panel := PanelContainer.new()
	var nav_style := StyleBoxFlat.new()
	nav_style.bg_color = Color("#0B241A")
	nav_style.border_color = Color("#D6A53D")
	nav_style.set_border_width_all(3)
	nav_style.set_corner_radius_all(13)
	nav_style.content_margin_left = 4
	nav_style.content_margin_right = 4
	nav_style.content_margin_top = 4
	nav_style.content_margin_bottom = 4
	nav_panel.add_theme_stylebox_override("panel", nav_style)
	root.add_child(nav_panel)

	var nav := HBoxContainer.new()
	nav.add_theme_constant_override("separation", 4)
	nav_panel.add_child(nav)
	nav_buttons.clear()
	for item in NAV_ITEMS:
		var button := Button.new()
		button.text = item.label
		button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		button.custom_minimum_size = Vector2(0, 47)
		button.add_theme_font_size_override("font_size", 9)
		button.pressed.connect(_on_navigation_pressed.bind(item.id))
		nav.add_child(button)
		nav_buttons[str(item.id)] = button
		_apply_nav_button_style(button, str(item.id) == active_section)


func _apply_nav_button_style(button: Button, selected: bool) -> void:
	var normal := StyleBoxFlat.new()
	normal.bg_color = Color("#244B35") if selected else Color("#163326")
	normal.border_color = Color("#F3CD67") if selected else Color("#A87B32")
	normal.set_border_width_all(2 if selected else 1)
	normal.set_corner_radius_all(9)
	normal.shadow_color = Color(0.0, 0.0, 0.0, 0.45) if selected else Color(0, 0, 0, 0)
	normal.shadow_size = 5 if selected else 0
	var hover := normal.duplicate() as StyleBoxFlat
	hover.bg_color = Color("#315D43") if selected else Color("#284C37")
	var pressed := normal.duplicate() as StyleBoxFlat
	pressed.bg_color = Color("#10291F") if selected else Color("#356446")
	button.add_theme_stylebox_override("normal", normal)
	button.add_theme_stylebox_override("hover", hover)
	button.add_theme_stylebox_override("pressed", pressed)
	button.add_theme_color_override("font_color", Color("#FFF0C1") if selected else Color("#F2D895"))
	button.add_theme_color_override("font_hover_color", Color("#fff7d9"))
	button.add_theme_color_override("font_pressed_color", Color("#fff7d9"))


func _refresh() -> void:
	if not is_node_ready() or body == null:
		return
	var total := int(game_state.save_data.get("total_steps", 0))
	var target := int(game_state.save_data.get("daily_target", 10000.0))
	var index := int(game_state.save_data.get("active_quest_index", 0))
	var chapters: Array = registry.chapters
	var complete_count := mini(index, chapters.size())
	title_label.text = "ZELDA TRAVELER"
	var daily_target := maxi(1, target)
	var virtual_day := clampi(int(floor(float(total) / float(daily_target))) + 1, 1, 30)
	status_label.text = "%s / %s ΒΗΜΑΤΑ  ·  ΗΜΕΡΑ %02d / 30" % [_format_number(total), _format_number(CAMPAIGN_TOTAL_STEPS), virtual_day]
	if index < chapters.size():
		var chapter: Dictionary = chapters[index]
		var required := int(game_state.save_data.get("active_quest_required_steps", 0))
		var current := int(game_state.save_data.get("active_quest_progress", 0))
		progress_bar.max_value = CAMPAIGN_TOTAL_STEPS
		progress_bar.value = clampi(total, 0, CAMPAIGN_TOTAL_STEPS)
	else:
		progress_bar.max_value = CAMPAIGN_TOTAL_STEPS
		progress_bar.value = CAMPAIGN_TOTAL_STEPS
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
	for key in nav_buttons:
		_apply_nav_button_style(nav_buttons[key], str(key) == active_section)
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
		"settings": _render_settings()


func _render_map() -> void:
	var total := int(game_state.save_data.get("total_steps", 0))
	var daily_target := maxi(1, int(game_state.save_data.get("daily_target", 10000.0)))
	var virtual_day := clampi(int(floor(float(total) / float(daily_target))) + 1, 1, 30)
	var map_frame := PanelContainer.new()
	map_frame.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var frame_style := StyleBoxFlat.new()
	frame_style.bg_color = Color("#18372A")
	frame_style.border_color = Color("#D6A53D")
	frame_style.set_border_width_all(2)
	frame_style.set_corner_radius_all(18)
	frame_style.shadow_color = Color(0, 0, 0, 0.42)
	frame_style.shadow_size = 14
	frame_style.content_margin_left = 7
	frame_style.content_margin_right = 7
	frame_style.content_margin_top = 7
	frame_style.content_margin_bottom = 7
	map_frame.add_theme_stylebox_override("panel", frame_style)
	body.add_child(map_frame)
	var map_column := VBoxContainer.new()
	map_column.add_theme_constant_override("separation", 6)
	map_frame.add_child(map_column)
	var map_title := Label.new()
	map_title.text = "HYRULE  ·  WORLD MAP"
	map_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	map_title.add_theme_color_override("font_color", Color("#E9D18D"))
	map_title.add_theme_font_size_override("font_size", 13)
	map_column.add_child(map_title)
	var map_subtitle := Label.new()
	map_subtitle.text = "ΑΦΕΤΗΡΙΑ: KAKARIKO VILLAGE"
	map_subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	map_subtitle.add_theme_color_override("font_color", Color("#D7C79C"))
	map_subtitle.add_theme_font_size_override("font_size", 10)
	map_column.add_child(map_subtitle)
	var map := WorldMapScript.new()
	map.custom_minimum_size = Vector2(0, 430)
	map.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	map.configure(total, virtual_day, game_state.save_data.get("unlocked_locations", []))
	map_column.add_child(map)

	_add_book_progress(total, virtual_day)
	if opening_days.is_empty():
		_add_book_chapter("Το χρονικό δεν είναι διαθέσιμο", "ΑΡΧΕΙΟ ΙΣΤΟΡΙΑΣ")
		_add_book_paragraph("Δεν ήταν δυνατή η φόρτωση των κεφαλαίων της περιπέτειας.")
		return

	var day_number := mini(virtual_day, opening_days.size())
	var day_data: Dictionary = opening_days[day_number - 1]
	_add_book_chapter("ΗΜΕΡΑ %02d" % day_number, str(day_data.get("title", "")).to_upper())
	_add_book_meta(str(day_data.get("region", "")))
	_add_book_paragraph(str(day_data.get("description", "")))

	if day_number == 1:
		_add_book_divider()
		_add_book_section("Το κάλεσμα μέσα στη νύχτα")
		_add_book_paragraph("Η φωνή της Zelda διαπερνά τη σιωπή. Ο Link αφήνει την ασφάλεια του σπιτιού του και ακολουθεί το κάλεσμα προς το κάστρο. Στο μυστικό πέρασμα θα συναντήσει τον θείο του, θα παραλάβει το σπαθί και την ασπίδα και θα συνεχίσει μέσα στο Hyrule Castle.")
		_add_book_section("Οι σταθμοί της πρώτης αποστολής")
		var milestones := [
			{"steps":2000,"label":"Ο τραυματισμένος θείος παραδίδει τον εξοπλισμό"},
			{"steps":3000,"label":"Η πύλη του Hyrule Castle ανοίγει"},
			{"steps":4000,"label":"Το Boomerang βρίσκεται στο κάστρο"},
			{"steps":6000,"label":"Το Μεγάλο Κλειδί περνά στα χέρια σου"},
			{"steps":9000,"label":"Ο φρουρός του κελιού αντιμετωπίζεται"},
			{"steps":10000,"label":"Η Zelda ελευθερώνεται"}
		]
		for milestone in milestones:
			var done := total >= int(milestone.steps)
			_add_book_milestone(str(milestone.label), int(milestone.steps), done)
	else:
		_add_book_divider()
		_add_book_section("Στόχοι κεφαλαίου")
		for objective in day_data.get("objectives", []):
			_add_book_milestone(str(objective), total, false, false)

	_add_book_divider()
	_add_book_section("Το χρονικό της αποστολής")
	var seen: Array = game_state.save_data.get("story_seen_events", [])
	var pending := str(game_state.save_data.get("pending_story_event", ""))
	for event in OPENING_STORY_EVENTS:
		var done := seen.has(event.id)
		var unlocked := total >= int(event.steps)
		var status := "ΟΛΟΚΛΗΡΩΘΗΚΕ" if done else ("ΑΝΟΙΧΤΗ ΣΚΗΝΗ" if pending == str(event.id) else ("ΞΕΚΛΕΙΔΩΘΗΚΕ" if unlocked else "ΑΝΑΜΕΝΕΤΑΙ"))
		_add_book_status(str(event.title), status, done or unlocked)
	_add_book_footer("ΤΟ ΤΑΞΙΔΙ ΣΥΝΕΧΙΖΕΤΑΙ ΜΕ ΚΑΘΕ ΒΗΜΑ")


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
	_add_book_chapter("Η ΣΥΛΛΟΓΗ ΤΟΥ ΗΡΩΑ  ·  SNES 1991", "ΤΑ ΑΝΤΙΚΕΙΜΕΝΑ ΤΟΥ HYRULE")
	_add_book_paragraph("Η συλλογή σου, όπως ακριβώς τη θυμάσαι από το Hyrule. Τα αντικείμενα που δεν έχεις ανακαλύψει μένουν στη σκιά. Κάθε εύρεση αποκαλύπτει το αυθεντικό της χρώμα στη θέση του.")
	var inventory: Array = game_state.save_data.get("inventory", [])
	var checklist: Array = game_state.save_data.get("completed_checklist", [])
	var atlas_frame := PanelContainer.new()
	atlas_frame.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var atlas_style := StyleBoxFlat.new()
	atlas_style.bg_color = Color("#18372A")
	atlas_style.border_color = Color("#D6A53D")
	atlas_style.set_border_width_all(2)
	atlas_style.set_corner_radius_all(16)
	atlas_style.shadow_color = Color(0, 0, 0, 0.38)
	atlas_style.shadow_size = 12
	atlas_style.content_margin_left = 5
	atlas_style.content_margin_right = 5
	atlas_style.content_margin_top = 5
	atlas_style.content_margin_bottom = 5
	atlas_frame.add_theme_stylebox_override("panel", atlas_style)
	body.add_child(atlas_frame)
	var atlas := ItemAtlasViewScript.new()
	atlas.custom_minimum_size = Vector2(0, 700)
	atlas.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	atlas.configure(inventory, checklist)
	atlas_frame.add_child(atlas)
	var count_label := Label.new()
	count_label.text = "%d ΑΝΤΙΚΕΙΜΕΝΑ ΑΠΟΚΤΗΘΗΚΑΝ  ·  Η ΣΥΛΛΟΓΗ ΣΟΥ ΜΕΓΑΛΩΝΕΙ ΜΕ ΚΑΘΕ ΒΗΜΑ" % inventory.size()
	count_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	count_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	count_label.add_theme_color_override("font_color", Color("#E7C77F"))
	count_label.add_theme_font_size_override("font_size", 12)
	body.add_child(count_label)
	_add_book_footer("ΚΑΘΕ ΑΝΤΙΚΕΙΜΕΝΟ ΑΠΟΚΑΛΥΠΤΕΤΑΙ ΟΤΑΝ ΤΟ ΑΠΟΚΤΗΣΕΙΣ")

func _add_item_grid(items: Array, icon_offset: int) -> void:
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	body.add_child(grid)
	for i in range(items.size()):
		var item: Dictionary = items[i]
		var item_id := str(item.get("id", ""))
		if item_id.is_empty() or item_id == "null":
			item_id = _item_id_from_name(str(item.get("name", "")))
		var owned := _has_item(item_id)
		var tile := PanelContainer.new()
		tile.custom_minimum_size = Vector2(0, 116)
		var tile_style := StyleBoxFlat.new()
		tile_style.bg_color = Color("#1B3B2A") if owned else Color("#10271D")
		tile_style.border_color = Color("#D6A53D") if owned else Color("#8D7548")
		tile_style.set_border_width_all(1)
		tile_style.set_corner_radius_all(7)
		tile.add_theme_stylebox_override("panel", tile_style)
		grid.add_child(tile)
		var content := VBoxContainer.new()
		content.alignment = BoxContainer.ALIGNMENT_CENTER
		content.add_theme_constant_override("separation", 3)
		tile.add_child(content)
		var icon := TextureRect.new()
		icon.custom_minimum_size = Vector2(0, 68)
		icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		var texture := _get_item_texture(icon_offset + i)
		if texture != null:
			icon.texture = texture
		icon.modulate = Color(1, 1, 1, 1) if owned else Color(0.27, 0.30, 0.33, 0.78)
		content.add_child(icon)
		var name := Label.new()
		name.text = str(item.get("name", "Αντικείμενο"))
		name.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		name.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		name.add_theme_color_override("font_color", Color("#F3DFA8") if owned else Color("#A18B5B"))
		name.add_theme_font_size_override("font_size", 12)
		content.add_child(name)
		var state := Label.new()
		state.text = "ΑΠΟΚΤΗΘΗΚΕ" if owned else "ΑΝΑΜΕΝΕΤΑΙ"
		state.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		state.add_theme_color_override("font_color", Color("#8bd6a4") if owned else Color("#9A8968"))
		state.add_theme_font_size_override("font_size", 9)
		content.add_child(state)


func _has_item(item_id: String) -> bool:
	var inventory: Array = game_state.save_data.get("inventory", [])
	return inventory.has(item_id) or game_state.save_data.get("completed_checklist", []).has(item_id)


func _item_id_from_name(item_name: String) -> String:
	var normalized := item_name.to_lower().replace("’", "").replace("'", "").replace(" ", "_").replace("-", "_")
	return normalized.replace(":", "").replace("/", "")


func _get_item_texture(index: int) -> Texture2D:
	if item_texture_cache.has(index):
		return item_texture_cache[index]
	if item_atlas_source == null:
		return null
	var source: Image = item_atlas_source
	var region: Rect2i
	if index >= 20 and index <= 22:
		var equipment_centers := [Vector2i(946, 735), Vector2i(1050, 735), Vector2i(1150, 735)]
		var center: Vector2i = equipment_centers[index - 20]
		region = Rect2i(center - Vector2i(38, 38), Vector2i(76, 76))
	elif index == 23:
		region = Rect2i(Vector2i(1022, 812), Vector2i(76, 76))
	else:
		var icon_index := posmod(index, 20)
		var col := icon_index % 5
		var row := int(icon_index / 5)
		var centers_x := [190, 310, 430, 550, 670]
		var centers_y := [170, 275, 380, 480]
		region = Rect2i(Vector2i(int(centers_x[col]) - 38, int(centers_y[row]) - 38), Vector2i(76, 76))
	region.position.x = clampi(region.position.x, 0, source.get_width() - region.size.x)
	region.position.y = clampi(region.position.y, 0, source.get_height() - region.size.y)
	var cropped := source.get_region(region)
	for y in range(cropped.get_height()):
		for x in range(cropped.get_width()):
			var pixel := cropped.get_pixel(x, y)
			if pixel.r < 0.10 and pixel.g < 0.10 and pixel.b < 0.10:
				cropped.set_pixel(x, y, Color(0, 0, 0, 0))
	var texture := ImageTexture.create_from_image(cropped)
	item_texture_cache[index] = texture
	return texture


func _add_book_progress(total: int, virtual_day: int) -> void:
	var page := PanelContainer.new()
	var page_style := StyleBoxFlat.new()
	page_style.bg_color = Color("#F3E7C8")
	page_style.border_color = Color("#C39A4D")
	page_style.set_border_width_all(2)
	page_style.set_corner_radius_all(9)
	page_style.content_margin_left = 12
	page_style.content_margin_right = 12
	page_style.content_margin_top = 10
	page_style.content_margin_bottom = 10
	page.add_theme_stylebox_override("panel", page_style)
	page.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_child(page)
	var inner := VBoxContainer.new()
	inner.add_theme_constant_override("separation", 5)
	inner.add_theme_constant_override("margin_left", 12)
	inner.add_theme_constant_override("margin_right", 12)
	inner.add_theme_constant_override("margin_top", 10)
	inner.add_theme_constant_override("margin_bottom", 10)
	page.add_child(inner)
	var eyebrow := Label.new()
	eyebrow.text = "ΤΟ ΗΜΕΡΟΛΟΓΙΟ ΤΟΥ ΗΡΩΑ"
	eyebrow.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	eyebrow.add_theme_color_override("font_color", Color("#8c6b36"))
	eyebrow.add_theme_font_size_override("font_size", 12)
	inner.add_child(eyebrow)
	var progress := Label.new()
	progress.text = "%s  /  %s ΒΗΜΑΤΑ" % [_format_number(total), _format_number(CAMPAIGN_TOTAL_STEPS)]
	progress.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	progress.add_theme_color_override("font_color", Color("#342B1D"))
	progress.add_theme_font_size_override("font_size", 21)
	inner.add_child(progress)
	var bar := ProgressBar.new()
	bar.custom_minimum_size = Vector2(0, 13)
	bar.max_value = CAMPAIGN_TOTAL_STEPS
	bar.value = clampi(total, 0, CAMPAIGN_TOTAL_STEPS)
	bar.show_percentage = false
	inner.add_child(bar)
	var footer := Label.new()
	footer.text = "ΣΤΟΧΟΣ 30 ΗΜΕΡΩΝ   ·   ΗΜΕΡΑ %02d / 30" % virtual_day
	footer.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	footer.add_theme_color_override("font_color", Color("#80633b"))
	footer.add_theme_font_size_override("font_size", 11)
	inner.add_child(footer)


func _add_book_chapter(kicker: String, heading: String) -> void:
	var panel := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#F3E7C8")
	style.border_color = Color("#C39A4D")
	style.set_border_width_all(2)
	style.set_corner_radius_all(9)
	style.content_margin_left = 14
	style.content_margin_right = 14
	style.content_margin_top = 12
	style.content_margin_bottom = 12
	panel.add_theme_stylebox_override("panel", style)
	panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_child(panel)
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 5)
	column.add_theme_constant_override("margin_left", 14)
	column.add_theme_constant_override("margin_right", 14)
	column.add_theme_constant_override("margin_top", 12)
	column.add_theme_constant_override("margin_bottom", 12)
	panel.add_child(column)
	var small := Label.new()
	small.text = kicker
	small.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	small.add_theme_color_override("font_color", Color("#99743b"))
	small.add_theme_font_size_override("font_size", 12)
	column.add_child(small)
	var title := Label.new()
	title.text = heading
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	title.add_theme_color_override("font_color", Color("#342B1D"))
	title.add_theme_font_size_override("font_size", 23)
	column.add_child(title)


func _add_book_section(value: String) -> void:
	var label := Label.new()
	label.text = value
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_color_override("font_color", Color("#765421"))
	label.add_theme_font_size_override("font_size", 18)
	body.add_child(label)


func _add_book_paragraph(value: String) -> void:
	var panel := PanelContainer.new()
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#E9DAB7")
	style.border_color = Color("#C7AE7B")
	style.set_border_width_all(1)
	style.set_corner_radius_all(6)
	style.content_margin_left = 12
	style.content_margin_right = 12
	style.content_margin_top = 10
	style.content_margin_bottom = 10
	panel.add_theme_stylebox_override("panel", style)
	body.add_child(panel)
	var label := Label.new()
	label.text = value
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_color_override("font_color", Color("#3B3020"))
	label.add_theme_font_size_override("font_size", 17)
	label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	label.add_theme_constant_override("margin_left", 12)
	label.add_theme_constant_override("margin_right", 12)
	label.add_theme_constant_override("margin_top", 10)
	label.add_theme_constant_override("margin_bottom", 10)
	panel.add_child(label)


func _add_book_meta(value: String) -> void:
	var label := Label.new()
	label.text = "✦  " + value + "  ✦"
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.add_theme_color_override("font_color", Color("#947344"))
	label.add_theme_font_size_override("font_size", 13)
	body.add_child(label)


func _add_book_divider() -> void:
	var line := ColorRect.new()
	line.color = Color("#9c7a43")
	line.custom_minimum_size = Vector2(0, 1)
	body.add_child(line)


func _add_book_milestone(value: String, steps: int, done: bool, show_steps: bool = true) -> void:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	var marker := Label.new()
	marker.text = "✦" if done else "◇"
	marker.add_theme_color_override("font_color", Color("#a17b39") if done else Color("#A18B5B"))
	marker.add_theme_font_size_override("font_size", 17)
	row.add_child(marker)
	var label := Label.new()
	label.text = value + ("  ·  %s βήματα" % _format_number(steps) if show_steps else "")
	label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_color_override("font_color", Color("#4D3D25") if done else Color("#8A7959"))
	label.add_theme_font_size_override("font_size", 15)
	row.add_child(label)
	body.add_child(row)


func _add_book_status(value: String, status: String, unlocked: bool) -> void:
	var row := HBoxContainer.new()
	var title := Label.new()
	title.text = value
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	title.add_theme_color_override("font_color", Color("#493d2b") if unlocked else Color("#8c826f"))
	title.add_theme_font_size_override("font_size", 14)
	row.add_child(title)
	var state := Label.new()
	state.text = status
	state.add_theme_color_override("font_color", Color("#557544") if unlocked else Color("#9A8968"))
	state.add_theme_font_size_override("font_size", 10)
	row.add_child(state)
	body.add_child(row)


func _add_book_footer(value: String) -> void:
	var label := Label.new()
	label.text = "—  " + value + "  —"
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.add_theme_color_override("font_color", Color("#8B682D"))
	label.add_theme_font_size_override("font_size", 11)
	body.add_child(label)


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



func _render_settings() -> void:
	var total := int(game_state.save_data.get("total_steps", 0))
	var daily_target := int(game_state.save_data.get("daily_target", 10000))
	_add_book_chapter("ZELDA TRAVELER  ·  SYSTEM", "ΡΥΘΜΙΣΕΙΣ")
	_add_book_meta("Η ΠΡΟΣΩΠΙΚΗ ΣΟΥ ΠΕΡΙΠΕΤΕΙΑ")
	_add_book_section("ΣΥΓΧΡΟΝΙΣΜΟΣ ΒΗΜΑΤΩΝ")
	_add_book_paragraph("Η εφαρμογή διαβάζει τα ημερήσια βήματά σου μέσω Health Connect. Χρησιμοποίησε το κουμπί συγχρονισμού στην κορυφή για να ενημερώσεις την πρόοδό σου.")
	var sync_available: bool = step_sync != null and step_sync.is_available()
	var sync_info := "Health Connect διαθέσιμο" if sync_available else "Απαιτείται Android APK και άδεια Health Connect"
	_add_book_status("Κατάσταση σύνδεσης", sync_info, sync_available)
	_add_book_divider()
	_add_book_section("ΠΡΟΟΔΟΣ ΠΕΡΙΠΕΤΕΙΑΣ")
	_add_book_paragraph("%s συνολικά βήματα έχουν καταγραφεί. Ο βασικός στόχος της περιπέτειας είναι %s βήματα σε 30 προσωπικές ημέρες." % [_format_number(total), _format_number(CAMPAIGN_TOTAL_STEPS)])
	_add_book_status("Ημερήσιος στόχος", "%s βήματα" % _format_number(daily_target), true)
	_add_book_divider()
	_add_book_section("ΣΧΕΤΙΚΑ ΜΕ ΤΟ ΠΑΙΧΝΙΔΙ")
	_add_book_paragraph("A Link to the Past · Step Adventure. Η πρόοδος ξεκλειδώνει με πραγματικά βήματα. Ο χάρτης και το inventory βασίζονται στις εικόνες αναφοράς του project.")
	_add_book_footer("ZELDA TRAVELER  ·  1991 / 2026")


func _render_dialogues() -> void:
	var active_index := clampi(int(game_state.save_data.get("active_quest_index", 0)), 0, registry.chapters.size())
	var current_steps := int(game_state.save_data.get("active_quest_progress", 0))
	var required_steps := maxi(1, int(game_state.save_data.get("active_quest_required_steps", 1)))
	_add_book_chapter("ΤΟ ΜΕΓΑΛΟ ΧΡΟΝΙΚΟ ΤΟΥ HYRULE", "Η ΙΣΤΟΡΙΑ ΤΟΥ LINK")
	_add_book_meta("13 ΚΕΦΑΛΑΙΑ  ·  ΜΙΑ ΠΕΡΙΠΕΤΕΙΑ  ·  ΚΑΘΕ ΒΗΜΑ ΜΕΤΡΑΕΙ")
	_add_book_paragraph("Αυτό είναι το προσωπικό σου βιβλίο της περιπέτειας. Η ιστορία ξεδιπλώνεται καθώς προχωράς στον κόσμο του Hyrule. Μπορείς να διαβάσεις τα κεφάλαια που έχεις ήδη φτάσει· όσα βρίσκονται πιο πέρα παραμένουν κλειστά, μέχρι να τα ανοίξεις με τα βήματά σου.")
	_add_book_divider()
	_add_book_section("ΠΡΟΟΔΟΣ ΑΝΑΓΝΩΣΗΣ")
	var progress_text := "%d από %d κεφάλαια έχουν ολοκληρωθεί" % [active_index, registry.chapters.size()]
	if active_index < registry.chapters.size():
		progress_text += "  ·  %d%% του τρέχοντος κεφαλαίου" % int(100.0 * float(current_steps) / float(required_steps))
	_add_book_paragraph(progress_text)

	var opening_text := [
		"Στο βασίλειο του Hyrule, μια παράξενη νύχτα διακόπτει την ησυχία. Ο Link ξυπνά από μια έκκληση για βοήθεια που μοιάζει να έρχεται από μακριά. Η Zelda, φυλακισμένη στο κάστρο, προσπαθεί να επικοινωνήσει μαζί του. Χωρίς να γνωρίζει ακόμη πόσο μεγάλη είναι η περιπέτεια που τον περιμένει, αφήνει το σπίτι του και κατευθύνεται προς το κάστρο μέσα στη βροχή.",
		"Η διαδρομή οδηγεί τον Link σε ένα κρυφό πέρασμα και σε μια δύσκολη συνάντηση με τον τραυματισμένο θείο του. Εκείνος του εμπιστεύεται τον εξοπλισμό του και ο Link συνεχίζει μόνος. Στους διαδρόμους του κάστρου βρίσκει τη Zelda και την ελευθερώνει. Μα η απόδραση δεν είναι το τέλος: πρέπει να φτάσουν με ασφάλεια στο Sanctuary. Εκεί αποκαλύπτεται το σχέδιο του Agahnim και η ανάγκη να αναζητηθούν τα τρία Pendants.",
		"Ο Sahasrahla γίνεται οδηγός του Link στην αναζήτηση. Το Eastern Palace κρύβει παγίδες, κλειδωμένες αίθουσες και το Bow, που θα του επιτρέψει να αντιμετωπίσει τους Armos Knights. Με τη νίκη του, ο Link αποκτά το Pendant of Courage και κάνει το πρώτο μεγάλο βήμα.",
		"Η έρημος φυλάει το επόμενο μυστικό. Για να διαβάσει τις αρχαίες επιγραφές, ο Link χρειάζεται το Book of Mudora. Στο Desert Palace εξερευνά τις πτέρυγες, λύνει γρίφους και αντιμετωπίζει τους Lanmolas. Το Pendant of Power γίνεται δικό του.",
			"Στις πλαγιές του Death Mountain και στον Tower of Hera, ο Link αναζητά το τρίτο Pendant. Το Magic Mirror ανοίγει νέες δυνατότητες στην εξερεύνηση. Στην κορυφή τον περιμένει ο Moldorm, μια μάχη που απαιτεί ακρίβεια και υπομονή. Με το Pendant of Wisdom, ο δρόμος προς το Master Sword είναι ανοιχτός.",
		"Βαθιά μέσα στο Lost Woods, ο Link βρίσκει το Master Sword. Επιστρέφει στον πύργο του κάστρου και αντιμετωπίζει τον Agahnim. Όμως η νίκη δεν φέρνει ειρήνη: ο μάγος ανοίγει το πέρασμα προς τον Dark World και ο Link βρίσκεται σε έναν αλλοιωμένο καθρέφτη του βασιλείου.",
		"Στον Dark World, η μορφή του Link αλλάζει και οι κίνδυνοι πολλαπλασιάζονται. Το Moon Pearl τον προστατεύει από τη μεταμόρφωση. Στο Palace of Darkness αναζητά το Hammer και το Big Key, αντιμετωπίζει τον Helmasaur King και ελευθερώνει την πρώτη από τις επτά Maidens.",
		"Η επόμενη δοκιμασία βρίσκεται στο Swamp Palace. Με τη ροή του νερού αποκατεστημένη και τα Zora’s Flippers στην κατοχή του, ο Link αποκτά πρόσβαση στα πλημμυρισμένα περάσματα. Το Hookshot γίνεται πολύτιμο εργαλείο για να διασχίσει χάσματα και να φτάσει στον Arrghus. Η δεύτερη Maiden ελευθερώνεται.",
		"Το Skull Woods είναι ένας λαβύρινθος από υπόγεια περάσματα και κρυφές εισόδους. Το Fire Rod καθαρίζει τον δρόμο, ενώ το Big Key οδηγεί στον μεγάλο θησαυρό. Στο τέλος ο Link αντιμετωπίζει τη Mothula και ελευθερώνει την τρίτη Maiden.",
		"Στο Thieves’ Town, μια αιχμάλωτη ζητά βοήθεια. Ο Link την οδηγεί μέσα στο dungeon, χωρίς να γνωρίζει πως η ιστορία της κρύβει μια παγίδα. Η αλήθεια αποκαλύπτεται στην αναμέτρηση με τον Blind. Η τέταρτη Maiden είναι ελεύθερη.",
		"Το Ice Palace δοκιμάζει την αντοχή και την προετοιμασία του Link. Οι παγωμένοι διάδρομοι κρύβουν μηχανισμούς και επικίνδυνους εχθρούς. Το Blue Mail προσφέρει επιπλέον προστασία πριν από τη μάχη με τον Kholdstare. Η πέμπτη Maiden απελευθερώνεται.",
			"Στο Misery Mire, η πρόσβαση απαιτεί το Ether Medallion και η εξερεύνηση φέρνει νέους γρίφους. Το Cane of Somaria αποδεικνύεται απαραίτητο για να δημιουργήσει τα αντικείμενα που χρειάζεται. Στο τέλος τον περιμένει ο Vitreous. Η έκτη Maiden ελευθερώνεται.",
		"Το Turtle Rock ανοίγει με τη δύναμη του Quake Medallion. Στο εσωτερικό του, ο Link αποκτά το Mirror Shield και αντιμετωπίζει τον Trinexx, έναν εχθρό που απαιτεί να αξιοποιήσει όσα έμαθε. Η έβδομη Maiden ελευθερώνεται και τα επτά Crystals είναι συγκεντρωμένα.",
		"Με τα επτά Crystals, ο δρόμος προς το Ganon’s Tower ανοίγει. Ο Link ανεβαίνει στον πύργο, αντιμετωπίζει ξανά τον Agahnim και φτάνει στην τελική αναμέτρηση με τον Ganon στην Pyramid of Power. Τα Silver Arrows γίνονται το κρίσιμο όπλο. Όταν η σκοτεινή απειλή νικηθεί, ο Link ανακτά το Triforce και το Hyrule μπορεί να ελπίζει ξανά σε ειρήνη."
	]
	for i in range(registry.chapters.size()):
		var chapter: Dictionary = registry.chapters[i]
		var unlocked := i < active_index or (i == active_index and active_index < registry.chapters.size())
		_add_book_divider()
		if not unlocked:
			_add_book_status("%02d  ·  %s" % [i + 1, str(chapter.get("title", ""))], "ΚΛΕΙΔΩΜΕΝΟ", false)
			_add_text("Αυτό το κεφάλαιο θα αποκαλυφθεί όταν φτάσεις στο αντίστοιχο σημείο της περιπέτειας.")
			continue
		var is_current := i == active_index and active_index < registry.chapters.size()
		var chapter_state := "ΤΡΕΧΟΝ ΚΕΦΑΛΑΙΟ" if is_current else "ΟΛΟΚΛΗΡΩΘΗΚΕ"
		_add_book_chapter("ΚΕΦΑΛΑΙΟ %02d  ·  %s" % [i + 1, chapter_state], str(chapter.get("title", "")).to_upper())
		_add_book_paragraph(opening_text[i] if i < opening_text.size() else opening_text[opening_text.size() - 1])
		if not is_current:
			_add_book_paragraph(str(chapter.get("summary", "")))
		else:
			_add_book_meta("Η ΣΥΝΕΧΕΙΑ ΘΑ ΞΕΚΛΕΙΔΩΣΕΙ ΜΕ ΤΑ ΕΠΟΜΕΝΑ ΒΗΜΑΤΑ")
			_add_book_milestone("Πρόοδος αυτού του κεφαλαίου", current_steps, false)
		_add_book_footer("ΤΕΛΟΣ ΚΕΦΑΛΑΙΟΥ %02d" % (i + 1))

	if active_index >= registry.chapters.size():
		_add_book_chapter("ΕΠΙΛΟΓΟΣ", "ΤΟ HYRULE ΒΡΙΣΚΕΙ ΞΑΝΑ ΤΗΝ ΕΙΡΗΝΗ")
		_add_book_paragraph("Η περιπέτεια ολοκληρώθηκε. Το ταξίδι του Link μένει πια γραμμένο στο χρονικό σου, από την πρώτη νυχτερινή έκκληση μέχρι την τελική νίκη.")


func _add_heading(value: String) -> void:
	var panel := PanelContainer.new()
	panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#E2D0A7")
	style.border_color = Color("#B88A3E")
	style.set_border_width_all(1)
	style.set_corner_radius_all(6)
	style.content_margin_left = 12
	style.content_margin_right = 12
	style.content_margin_top = 8
	style.content_margin_bottom = 8
	panel.add_theme_stylebox_override("panel", style)
	body.add_child(panel)
	var label := Label.new()
	label.text = value
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_color_override("font_color", Color("#70501F"))
	label.add_theme_font_size_override("font_size", 17)
	panel.add_child(label)


func _add_text(value: String) -> void:
	var panel := PanelContainer.new()
	panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var style := StyleBoxFlat.new()
	style.bg_color = Color("#E9DAB7")
	style.border_color = Color("#C7AE7B")
	style.set_border_width_all(1)
	style.set_corner_radius_all(6)
	style.content_margin_left = 12
	style.content_margin_right = 12
	style.content_margin_top = 9
	style.content_margin_bottom = 9
	panel.add_theme_stylebox_override("panel", style)
	body.add_child(panel)
	var label := Label.new()
	label.text = value
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_color_override("font_color", Color("#443824"))
	label.add_theme_font_size_override("font_size", 16)
	label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	panel.add_child(label)


func _add_check_item(item_id: String, label_text: String) -> void:
	var button := Button.new()
	var done: Array = game_state.save_data.get("completed_checklist", [])
	button.text = ("✦  " if done.has(item_id) else "◇  ") + label_text
	button.alignment = HORIZONTAL_ALIGNMENT_LEFT
	button.custom_minimum_size = Vector2(0, 54)
	button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	button.add_theme_font_size_override("font_size", 15)
	var paper := StyleBoxFlat.new()
	paper.bg_color = Color("#F3E7C8")
	paper.border_color = Color("#C39A4D") if done.has(item_id) else Color("#C7AE7B")
	paper.set_border_width_all(1)
	paper.set_corner_radius_all(7)
	paper.content_margin_left = 12
	paper.content_margin_right = 10
	paper.content_margin_top = 8
	paper.content_margin_bottom = 8
	var hover := paper.duplicate() as StyleBoxFlat
	hover.bg_color = Color("#F8EDCF")
	var pressed := paper.duplicate() as StyleBoxFlat
	pressed.bg_color = Color("#E6D3A8")
	button.add_theme_stylebox_override("normal", paper)
	button.add_theme_stylebox_override("hover", hover)
	button.add_theme_stylebox_override("pressed", pressed)
	button.add_theme_color_override("font_color", Color("#4D3D25"))
	button.add_theme_color_override("font_hover_color", Color("#342B1D"))
	button.add_theme_color_override("font_pressed_color", Color("#342B1D"))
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
	panel_style.bg_color = Color("#123126")
	panel_style.border_color = Color("#e6b84f")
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
	heading.add_theme_color_override("font_color", Color("#FFF0C0"))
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
	detail.add_theme_color_override("font_color", Color("#E9DDBE"))
	detail.add_theme_font_size_override("font_size", 16)
	column.add_child(detail)
	var hint := Label.new()
	hint.text = "Πάτησε πάνω στην εικόνα για να συνεχίσεις"
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.add_theme_color_override("font_color", Color("#DDBB66"))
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
