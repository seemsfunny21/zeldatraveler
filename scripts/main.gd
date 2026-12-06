extends Control

const NAV_ITEMS := [
	{"id": "map", "label": "ΧΑΡΤΗΣ"},
	{"id": "items", "label": "ΑΝΤΙΚΕΙΜΕΝΑ"},
	{"id": "quests", "label": "ΑΠΟΣΤΟΛΕΣ"},
	{"id": "side_quests", "label": "SIDE-QUESTS"},
	{"id": "dialogues", "label": "ΔΙΑΛΟΓΟΙ"}
]

var active_section := "map"
var section_content: Label
var map_status: Label


func _ready() -> void:
	_build_interface()


func _build_interface() -> void:
	var background := ColorRect.new()
	background.color = Color("#091426")
	background.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(background)

	var layout := VBoxContainer.new()
	layout.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layout.add_theme_constant_override("separation", 6)
	layout.add_theme_constant_override("margin_left", 8)
	layout.add_theme_constant_override("margin_right", 8)
	layout.add_theme_constant_override("margin_top", 8)
	layout.add_theme_constant_override("margin_bottom", 8)
	add_child(layout)

	var heading := Label.new()
	heading.text = "A LINK TO THE PAST  ·  STEP ADVENTURE"
	heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	heading.add_theme_color_override("font_color", Color("#e7d9a5"))
	heading.add_theme_font_size_override("font_size", 11)
	layout.add_child(heading)

	var map_panel := PanelContainer.new()
	map_panel.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var map_style := StyleBoxFlat.new()
	map_style.bg_color = Color("#172b35")
	map_style.border_color = Color("#56745c")
	map_style.set_border_width_all(1)
	map_style.set_corner_radius_all(3)
	map_panel.add_theme_stylebox_override("panel", map_style)
	layout.add_child(map_panel)

	var map_stack := VBoxContainer.new()
	map_stack.alignment = BoxContainer.ALIGNMENT_CENTER
	map_stack.add_theme_constant_override("separation", 8)
	map_panel.add_child(map_stack)

	var map_title := Label.new()
	map_title.text = "WORLD MAP"
	map_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	map_title.add_theme_color_override("font_color", Color("#e7d9a5"))
	map_title.add_theme_font_size_override("font_size", 12)
	map_stack.add_child(map_title)

	map_status = Label.new()
	map_status.text = "Map data and licensed artwork will be added in the content stage."
	map_status.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	map_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	map_status.add_theme_color_override("font_color", Color("#d6e0d4"))
	map_status.add_theme_font_size_override("font_size", 9)
	map_stack.add_child(map_status)

	var nav := HBoxContainer.new()
	nav.add_theme_constant_override("separation", 3)
	layout.add_child(nav)

	for item in NAV_ITEMS:
		var button := Button.new()
		button.text = item.label
		button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		button.custom_minimum_size = Vector2(0, 29)
		button.add_theme_font_size_override("font_size", 8)
		button.pressed.connect(_on_navigation_pressed.bind(item.id))
		nav.add_child(button)

	var content_panel := PanelContainer.new()
	var content_style := StyleBoxFlat.new()
	content_style.bg_color = Color("#101e32")
	content_style.border_color = Color("#304762")
	content_style.set_border_width_all(1)
	content_style.set_corner_radius_all(3)
	content_panel.add_theme_stylebox_override("panel", content_style)
	layout.add_child(content_panel)

	section_content = Label.new()
	section_content.text = "Ο Link θα εμφανίζεται εδώ στον χάρτη."
	section_content.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	section_content.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	section_content.add_theme_color_override("font_color", Color("#f0ead8"))
	section_content.add_theme_font_size_override("font_size", 9)
	content_panel.add_child(section_content)


func _on_navigation_pressed(section_id: String) -> void:
	active_section = section_id
	match section_id:
		"map":
			section_content.text = "Χάρτης: θέση Link, διαδρομή και σημεία ενδιαφέροντος."
		"items":
			section_content.text = "Αντικείμενα: inventory και αναβαθμίσεις."
		"quests":
			section_content.text = "Αποστολές: κύρια ιστορία και πρόοδος."
		"side_quests":
			section_content.text = "Side-quests: προαιρετικές αποστολές και μυστικά."
		"dialogues":
			section_content.text = "Διάλογοι: ιστορικό συναντήσεων και σκηνών."
