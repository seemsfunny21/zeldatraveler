extends Control
## Original, independently drawn Light World overview for the opening adventure.
## Coordinates are authored in a 640x420 world-space and scaled to the control.

const WORLD_SIZE := Vector2(640.0, 420.0)
const GRASS := Color("#568b48")
const GRASS_DARK := Color("#3d713d")
const PATH := Color("#d8bd83")
const WATER := Color("#438eb2")
const ROCK := Color("#777d78")
const FOREST := Color("#285d3b")
const LABEL := Color("#f7edc9")

var total_steps := 0
var active_day := 1
var unlocked_sites: Array[String] = ["link_house"]

func configure(steps: int, day: int, sites: Array) -> void:
	total_steps = maxi(0, steps)
	active_day = clampi(day, 1, 3)
	unlocked_sites.clear()
	for site in sites:
		unlocked_sites.append(str(site))
	queue_redraw()

func _p(x: float, y: float) -> Vector2:
	var s := get_size()
	return Vector2(x * s.x / WORLD_SIZE.x, y * s.y / WORLD_SIZE.y)

func _rect(x: float, y: float, w: float, h: float, color: Color) -> void:
	draw_rect(Rect2(_p(x, y), Vector2(w * get_size().x / WORLD_SIZE.x, h * get_size().y / WORLD_SIZE.y)), color)

func _poly(points: PackedVector2Array, color: Color) -> void:
	var scaled := PackedVector2Array()
	for point in points:
		scaled.append(_p(point.x, point.y))
	draw_colored_polygon(scaled, color)

func _line(points: PackedVector2Array, color: Color, width: float = 7.0) -> void:
	var scaled := PackedVector2Array()
	for point in points:
		scaled.append(_p(point.x, point.y))
	draw_polyline(scaled, color, maxf(1.0, width * get_size().x / WORLD_SIZE.x), true)

func _label(text: String, x: float, y: float, color: Color = LABEL) -> void:
	var font := ThemeDB.fallback_font
	var size := maxi(9, int(13.0 * get_size().x / WORLD_SIZE.x))
	draw_string(font, _p(x, y), text, HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)

func _draw() -> void:
	var sx := get_size().x / WORLD_SIZE.x
	var sy := get_size().y / WORLD_SIZE.y
	_rect(0, 0, 640, 420, GRASS)
	# Broad geographical regions of Hyrule's Light World.
	_poly(PackedVector2Array([Vector2(0,0),Vector2(230,0),Vector2(210,105),Vector2(95,150),Vector2(0,125)]), FOREST)
	_poly(PackedVector2Array([Vector2(0,285),Vector2(185,260),Vector2(245,420),Vector2(0,420)]), Color("#c4a45f"))
	_poly(PackedVector2Array([Vector2(425,0),Vector2(640,0),Vector2(640,170),Vector2(560,205),Vector2(445,135)]), Color("#6a984d"))
	_poly(PackedVector2Array([Vector2(455,285),Vector2(640,270),Vector2(640,420),Vector2(510,420)]), Color("#4c8048"))
	# Lake Hylia, river and shoreline.
	_poly(PackedVector2Array([Vector2(360,285),Vector2(430,265),Vector2(500,295),Vector2(525,350),Vector2(480,390),Vector2(390,375),Vector2(345,330)]), WATER)
	_poly(PackedVector2Array([Vector2(330,260),Vector2(355,260),Vector2(385,315),Vector2(365,325)]), WATER)
	# Mountain ridge north-east.
	_poly(PackedVector2Array([Vector2(390,0),Vector2(640,0),Vector2(640,75),Vector2(580,90),Vector2(545,65),Vector2(500,100),Vector2(450,72)]), ROCK)
	for i in range(8):
		var x := 420.0 + float(i % 4) * 48.0
		var y := 18.0 + float(i / 4) * 38.0
		_poly(PackedVector2Array([Vector2(x,y+30),Vector2(x+20,y),Vector2(x+42,y+30)]), Color("#aeb6ad"))
	# Forest clusters.
	for tree in [Vector2(38,42),Vector2(82,25),Vector2(132,48),Vector2(180,28),Vector2(35,105),Vector2(85,125),Vector2(140,105),Vector2(190,85),Vector2(55,330),Vector2(105,365),Vector2(160,315),Vector2(570,330),Vector2(610,370)]:
		_rect(tree.x, tree.y, 13, 13, Color("#1b4b32"))
		_rect(tree.x+3, tree.y+3, 7, 7, Color("#3d8a4c"))
	# Roads: Link's House -> Castle -> Sanctuary -> Kakariko -> Eastern Palace.
	var route := PackedVector2Array([Vector2(405,278),Vector2(325,190),Vector2(225,130),Vector2(115,215),Vector2(430,170),Vector2(500,120)])
	_line(route, Color("#705b3d"), 13)
	_line(route, PATH, 8)
	# Hyrule Castle walls and keep.
	_rect(285, 155, 76, 62, Color("#b7b4a1"))
	_rect(294, 164, 58, 45, Color("#777d82"))
	_rect(306, 174, 34, 28, Color("#b9b8a7"))
	_rect(315, 183, 16, 26, Color("#5c4638"))
	for tower in [Vector2(282,151),Vector2(346,151),Vector2(282,207),Vector2(346,207)]:
		_rect(tower.x,tower.y,16,16,Color("#d4cbb0"))
		_rect(tower.x+5,tower.y-5,6,8,Color("#8b443d"))
	# Sanctuary.
	_rect(205, 112, 42, 30, Color("#c7c0a7"))
	_rect(215, 120, 22, 22, Color("#8e8d7a"))
	_rect(222, 129, 8, 13, Color("#493f35"))
	# Kakariko village.
	for house in [Vector2(91,195),Vector2(128,207),Vector2(104,235),Vector2(145,242)]:
		_rect(house.x,house.y,24,18,Color("#d8c49a"))
		_poly(PackedVector2Array([house+Vector2(-3,1),house+Vector2(12,-10),house+Vector2(27,1)]),Color("#8d5140"))
		_rect(house.x+9,house.y+8,7,10,Color("#624b3c"))
	# Eastern Palace and its approach.
	_rect(475, 88, 52, 48, Color("#c8b99a"))
	_rect(485, 98, 32, 38, Color("#7d796e"))
	_rect(494, 106, 14, 30, Color("#403d39"))
	for col in range(3):
		_rect(482+col*18,82,8,8,Color("#e2d4b8"))
	# Desert of Mystery in the south-west.
	for dune in [Vector2(18,300),Vector2(78,280),Vector2(125,340),Vector2(32,385),Vector2(180,375)]:
		_poly(PackedVector2Array([dune,dune+Vector2(35,-16),dune+Vector2(70,0),dune+Vector2(35,12)]),Color("#d9bd79"))
	_rect(35, 350, 50, 30, Color("#c8ad78"))
	_rect(45, 358, 30, 22, Color("#8e7654"))
	# Location names.
	_label("LOST WOODS", 18, 18)
	_label("DEATH MOUNTAIN", 440, 16)
	_label("SANCTUARY", 190, 103)
	_label("HYRULE CASTLE", 275, 238)
	_label("KAKARIKO", 88, 265)
	_label("EASTERN PALACE", 455, 75)
	_label("DESERT OF MYSTERY", 12, 410)
	_label("LAKE HYLIA", 405, 355)
	_rect(392, 265, 26, 20, Color("#d8c49a"))
	_poly(PackedVector2Array([Vector2(388,266),Vector2(405,251),Vector2(422,266)]),Color("#8d5140"))
	_rect(402, 273, 7, 12, Color("#624b3c"))
	_rect(426, 158, 26, 19, Color("#d8c49a"))
	_poly(PackedVector2Array([Vector2(422,159),Vector2(439,145),Vector2(456,159)]),Color("#8d5140"))
	_rect(436, 166, 7, 11, Color("#624b3c"))
	_label("SAHASRAHLA", 415, 143)
	_rect(392, 265, 26, 20, Color("#d8c49a"))
	_poly(PackedVector2Array([Vector2(388,266),Vector2(405,251),Vector2(422,266)]),Color("#8d5140"))
	_rect(402, 273, 7, 12, Color("#624b3c"))
	_rect(426, 158, 26, 19, Color("#d8c49a"))
	_poly(PackedVector2Array([Vector2(422,159),Vector2(439,145),Vector2(456,159)]),Color("#8d5140"))
	_rect(436, 166, 7, 11, Color("#624b3c"))
	_label("SAHASRAHLA", 415, 143)
	_label("LINK'S HOUSE", 390, 300)
	# Link's marker follows campaign steps along the opening route.
	var marker := _player_position()
	_draw_link(marker)
	# North indicator and day marker.
	_label("N", 612, 24, Color("#ffffff"))
	_line(PackedVector2Array([Vector2(618,30),Vector2(618,48)]),Color("#ffffff"),2)
	_rect(8, 8, 118, 25, Color(0.03,0.07,0.10,0.82))
	_label("DAY %d / 30" % active_day, 16, 26, Color("#ffe28a"))

func _player_position() -> Vector2:
	var points := [
		Vector2(405,278), # Link's House
		Vector2(325,190), # Hyrule Castle
		Vector2(225,130), # Sanctuary
		Vector2(115,215), # Kakariko
		Vector2(430,170), # Sahasrahla's House
		Vector2(500,120)  # Eastern Palace
	]
	var boundaries := [0, 10000, 17000, 20000, 25000, 30000]
	var value := clampi(total_steps, 0, 30000)
	for i in range(boundaries.size()-1):
		if value <= boundaries[i+1]:
			var span := float(boundaries[i+1]-boundaries[i])
			var t := float(value-boundaries[i]) / maxf(1.0, span)
			return points[i].lerp(points[i+1], t)
	return points[points.size()-1]

func _draw_link(pos: Vector2) -> void:
	# Small original pixel-art adventurer marker, not extracted from the game ROM.
	var x := pos.x
	var y := pos.y
	_rect(x-5,y-9,10,5,Color("#d9c15e"))
	_rect(x-4,y-4,8,8,Color("#e5c7a0"))
	_rect(x-5,y+4,10,8,Color("#287c48"))
	_rect(x-7,y+2,3,8,Color("#b8d7e8"))
	_rect(x+4,y+2,3,8,Color("#b8d7e8"))
	_rect(x-4,y+12,3,5,Color("#493c32"))
	_rect(x+2,y+12,3,5,Color("#493c32"))
