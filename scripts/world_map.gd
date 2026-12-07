extends Control
## The user's fixed Hyrule map is the permanent background.
## Link is the only animated element; map geography never changes.

const MAP_DATA_PATH := "res://myphotos/map.bin"
var map_texture: Texture2D
const MAP_SIZE := Vector2(1024.0, 768.0)
const LINK_HOME := Vector2(205.0, 355.0)
const CASTLE_GATE := Vector2(520.0, 405.0)
const CASTLE_CELL := Vector2(515.0, 350.0)

var total_steps := 0
var animated_steps := 0.0
var active_day := 1
var unlocked_sites: Array[String] = []
var animation_time := 0.0


func _ready() -> void:
	var image := Image.new()
	var image_error := image.load_jpg_from_buffer(FileAccess.get_file_as_bytes(MAP_DATA_PATH))
	if image_error == OK:
		map_texture = ImageTexture.create_from_image(image)
	else:
		push_error("Could not decode the supplied Hyrule map image.")

func configure(steps: int, day: int, sites: Array) -> void:
	total_steps = maxi(0, steps)
	animated_steps = 0.0
	active_day = clampi(day, 1, 30)
	unlocked_sites.clear()
	for site in sites:
		unlocked_sites.append(str(site))
	queue_redraw()


func _process(delta: float) -> void:
	animation_time += delta
	animated_steps = move_toward(animated_steps, float(total_steps), delta * 4200.0)
	queue_redraw()


func _map_rect() -> Rect2:
	var available := get_size()
	var scale_factor := minf(available.x / MAP_SIZE.x, available.y / MAP_SIZE.y)
	var drawn_size := MAP_SIZE * scale_factor
	return Rect2((available - drawn_size) * 0.5, drawn_size)


func _to_screen(point: Vector2) -> Vector2:
	var rect := _map_rect()
	return rect.position + point * (rect.size / MAP_SIZE)


func _draw() -> void:
	var rect := _map_rect()
	draw_rect(Rect2(Vector2.ZERO, get_size()), Color("#081D16"))
	if map_texture != null:
		draw_texture_rect(map_texture, rect, false)
		_draw_route()
		_draw_link(_to_screen(_link_position()))
	else:
		draw_string(ThemeDB.fallback_font, Vector2(18, 36), "Ο ΧΑΡΤΗΣ ΔΕΝ ΦΟΡΤΩΘΗΚΕ", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color("#f5d477"))


func _draw_route() -> void:
	var route := PackedVector2Array([
		_to_screen(LINK_HOME),
		_to_screen(CASTLE_GATE),
		_to_screen(CASTLE_CELL)
	])
	draw_polyline(route, Color(1.0, 0.88, 0.35, 0.82), 3.0, true)


func _link_position() -> Vector2:
	if animated_steps < 3000.0:
		return LINK_HOME.lerp(CASTLE_GATE, clampf(animated_steps / 3000.0, 0.0, 1.0))
	return CASTLE_GATE.lerp(CASTLE_CELL, clampf((animated_steps - 3000.0) / 1000.0, 0.0, 1.0))


func _draw_link(center: Vector2) -> void:
	var pulse := 0.5 + 0.5 * absf(sin(animation_time * 2.8))
	var s := maxf(0.75, _map_rect().size.x / MAP_SIZE.x)
	# A premium locator glow keeps the original map artwork fully visible.
	draw_circle(center, 20.0 * s, Color(0.98, 0.77, 0.29, 0.12 + 0.10 * pulse))
	draw_circle(center, 12.0 * s, Color(0.98, 0.77, 0.29, 0.20 + 0.12 * pulse))
	draw_arc(center, 13.0 * s, 0.0, TAU, 48, Color("#f5d477"), 2.0 * s, true)
	draw_circle(center, 7.0 * s, Color("#183a31"))
	draw_circle(center, 4.0 * s, Color("#f0c45a"))
	draw_circle(center + Vector2(-1.5, -1.5) * s, 1.5 * s, Color("#fff2c9"))
