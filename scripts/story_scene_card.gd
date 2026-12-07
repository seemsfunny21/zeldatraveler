extends Control
signal tapped

var event_id := ""
var title := ""
var subtitle := ""


func configure(id: String, heading: String, detail: String) -> void:
	event_id = id
	title = heading
	subtitle = detail
	queue_redraw()


func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		tapped.emit()
		accept_event()
	elif event is InputEventScreenTouch and event.pressed:
		tapped.emit()
		accept_event()


func _draw() -> void:
	var size := get_size()
	draw_rect(Rect2(Vector2.ZERO, size), Color("#2a1a0d"))
	draw_rect(Rect2(Vector2(5, 5), size - Vector2(10, 10)), Color("#4b321b"), false, 3.0)
	_draw_scene(size)
	draw_string(ThemeDB.fallback_font, Vector2(18, size.y - 42), title, HORIZONTAL_ALIGNMENT_LEFT, size.x - 36, 20, Color("#ffe6a0"))
	draw_string(ThemeDB.fallback_font, Vector2(18, size.y - 17), "ΠΑΤΗΣΕ ΣΤΗΝ ΕΙΚΟΝΑ ΓΙΑ ΣΥΝΕΧΕΙΑ", HORIZONTAL_ALIGNMENT_LEFT, size.x - 36, 12, Color("#f1dfbd"))


func _draw_scene(size: Vector2) -> void:
	var center := Vector2(size.x * 0.5, size.y * 0.46)
	draw_rect(Rect2(12, 12, size.x - 24, size.y * 0.64), Color("#3a2818"))
	for x in range(24, int(size.x) - 20, 42):
		draw_rect(Rect2(x, 15, 3, size.y * 0.57), Color("#75532b"))
	draw_rect(Rect2(12, size.y * 0.60, size.x - 24, size.y * 0.09), Color("#66513b"))
	match event_id:
		"uncle":
			_draw_link(center + Vector2(70, 5))
			_draw_uncle(center + Vector2(-65, 16))
			_draw_sword(center + Vector2(5, 34))
		"castle":
			_draw_link(center)
			_draw_gate(center + Vector2(105, -8))
		"boomerang":
			_draw_link(center + Vector2(-90, 8))
			_draw_boomerang(center + Vector2(55, -12))
		"big_key":
			_draw_link(center + Vector2(-90, 8))
			_draw_key(center + Vector2(55, -12))
		"boss":
			_draw_link(center + Vector2(-105, 10))
			_draw_boss(center + Vector2(65, 2))
		"zelda":
			_draw_link(center + Vector2(-105, 10))
			_draw_cell(center + Vector2(70, 0))
		_:
			_draw_link(center)


func _draw_link(p: Vector2) -> void:
	draw_rect(Rect2(p + Vector2(-13, -25), Vector2(26, 48)), Color("#12351e"))
	draw_rect(Rect2(p + Vector2(-11, -34), Vector2(22, 12)), Color("#d7b83f"))
	draw_rect(Rect2(p + Vector2(-8, -20), Vector2(16, 13)), Color("#e6b98d"))
	draw_rect(Rect2(p + Vector2(-13, -5), Vector2(26, 22)), Color("#24834a"))
	draw_rect(Rect2(p + Vector2(-11, 17), Vector2(8, 10)), Color("#4b3828"))
	draw_rect(Rect2(p + Vector2(3, 17), Vector2(8, 10)), Color("#4b3828"))


func _draw_uncle(p: Vector2) -> void:
	draw_rect(Rect2(p + Vector2(-34, -8), Vector2(68, 23)), Color("#6f4935"))
	draw_rect(Rect2(p + Vector2(-28, -22), Vector2(26, 24)), Color("#d0a47b"))
	draw_rect(Rect2(p + Vector2(-29, -29), Vector2(28, 8)), Color("#9b704d"))
	draw_rect(Rect2(p + Vector2(18, -1), Vector2(20, 13)), Color("#9b704d"))


func _draw_sword(p: Vector2) -> void:
	draw_line(p + Vector2(-8, 12), p + Vector2(16, -24), Color("#e5e9e9"), 6.0)
	draw_line(p + Vector2(-13, 7), p + Vector2(0, 16), Color("#d9b84e"), 5.0)


func _draw_gate(p: Vector2) -> void:
	draw_rect(Rect2(p + Vector2(-38, -48), Vector2(76, 96)), Color("#66717a"))
	draw_rect(Rect2(p + Vector2(-25, -31), Vector2(50, 79)), Color("#101923"))
	draw_rect(Rect2(p + Vector2(-5, 18), Vector2(10, 30)), Color("#b38a45"))


func _draw_boomerang(p: Vector2) -> void:
	draw_arc(p, 40, -2.35, 0.85, 32, Color("#e8d49b"), 12.0, true)
	draw_arc(p, 40, 0.80, 1.65, 32, Color("#e8d49b"), 12.0, true)


func _draw_key(p: Vector2) -> void:
	draw_circle(p, 24, Color("#e7bd4c"))
	draw_circle(p, 24, Color("#172433"), false, 6.0)
	draw_rect(Rect2(p + Vector2(-5, 18), Vector2(10, 57)), Color("#e7bd4c"))
	draw_rect(Rect2(p + Vector2(3, 53), Vector2(21, 8)), Color("#e7bd4c"))
	draw_rect(Rect2(p + Vector2(3, 68), Vector2(16, 8)), Color("#e7bd4c"))


func _draw_boss(p: Vector2) -> void:
	draw_rect(Rect2(p + Vector2(-34, -28), Vector2(68, 68)), Color("#777d83"))
	draw_rect(Rect2(p + Vector2(-43, -39), Vector2(86, 23)), Color("#4a515b"))
	draw_rect(Rect2(p + Vector2(-24, -10), Vector2(12, 9)), Color("#f4cf58"))
	draw_rect(Rect2(p + Vector2(12, -10), Vector2(12, 9)), Color("#f4cf58"))
	draw_rect(Rect2(p + Vector2(-29, 35), Vector2(18, 25)), Color("#4a515b"))
	draw_rect(Rect2(p + Vector2(11, 35), Vector2(18, 25)), Color("#4a515b"))
	draw_line(p + Vector2(36, 0), p + Vector2(65, 42), Color("#b9b2a1"), 8.0)


func _draw_cell(p: Vector2) -> void:
	draw_rect(Rect2(p + Vector2(-43, -48), Vector2(86, 105)), Color("#3d4851"))
	for x in [-30, -10, 10, 30]:
		draw_rect(Rect2(p + Vector2(x, -45), Vector2(5, 98)), Color("#c1a56b"))
	draw_rect(Rect2(p + Vector2(-20, -8), Vector2(40, 34)), Color("#a5a0a0"))
	draw_rect(Rect2(p + Vector2(-14, -25), Vector2(28, 20)), Color("#e6b98d"))
