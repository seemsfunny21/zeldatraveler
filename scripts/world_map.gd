extends Control
## Faithful geographic reconstruction of the SNES 1991 Light World.
## Original pixel-art scenery; the 8x8 screen grid and landmark placement follow
## the original game's world geography, without extracting Nintendo screenshots.

const WORLD_SIZE := Vector2(640.0, 512.0)
const GRASS := Color("#6f9b4b")
const GRASS_LIGHT := Color("#83ad59")
const GRASS_DARK := Color("#4c783f")
const FOREST := Color("#285a36")
const FOREST_LIGHT := Color("#397448")
const WATER := Color("#4a9cc2")
const WATER_LIGHT := Color("#75c0d7")
const ROCK := Color("#85877e")
const ROCK_LIGHT := Color("#b0aa96")
const SAND := Color("#d6bd78")
const SAND_LIGHT := Color("#ead69a")
const PATH := Color("#d9c18b")
const LABEL := Color("#fff2c9")
const GRID := Color(0.08, 0.18, 0.12, 0.22)

var total_steps := 0
var active_day := 1
var unlocked_sites: Array[String] = ["link_house"]

func configure(steps: int, day: int, sites: Array) -> void:
	total_steps = maxi(0, steps)
	active_day = clampi(day, 1, 30)
	unlocked_sites.clear()
	for site in sites:
		unlocked_sites.append(str(site))
	queue_redraw()

func _p(x: float, y: float) -> Vector2:
	var s := get_size()
	return Vector2(x * s.x / WORLD_SIZE.x, y * s.y / WORLD_SIZE.y)

func _rect(x: float, y: float, w: float, h: float, color: Color) -> void:
	var s := get_size()
	draw_rect(Rect2(_p(x, y), Vector2(w * s.x / WORLD_SIZE.x, h * s.y / WORLD_SIZE.y)), color)

func _poly(points: PackedVector2Array, color: Color) -> void:
	var scaled := PackedVector2Array()
	for point in points:
		scaled.append(_p(point.x, point.y))
	draw_colored_polygon(scaled, color)

func _line(points: PackedVector2Array, color: Color, width: float = 5.0) -> void:
	var scaled := PackedVector2Array()
	for point in points:
		scaled.append(_p(point.x, point.y))
	draw_polyline(scaled, color, maxf(1.0, width * get_size().x / WORLD_SIZE.x), true)

func _label(value: String, x: float, y: float, color: Color = LABEL) -> void:
	var font := ThemeDB.fallback_font
	var size := maxi(9, int(13.0 * get_size().x / WORLD_SIZE.x))
	draw_string(font, _p(x, y), value, HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)

func _draw() -> void:
	# Base Light World terrain, composed on the original 8 x 8 screen grid.
	_rect(0, 0, 640, 512, GRASS)
	_draw_river_and_lake()
	_draw_desert()
	_draw_lost_woods()
	_draw_death_mountain()
	_draw_swamp_and_forest()
	_draw_paths()
	_draw_landmarks()
	_draw_grid()
	_draw_labels()

	var marker := _player_position()
	_draw_link(marker)
	_label("N", 615, 18, Color("#ffffff"))
	_line(PackedVector2Array([Vector2(620,24),Vector2(620,43)]),Color("#ffffff"),2)
	_rect(8, 8, 112, 25, Color(0.03,0.07,0.10,0.82))
	_label("DAY %d / 30" % active_day, 16, 26, Color("#ffe28a"))

func _draw_river_and_lake() -> void:
	# Zora's River enters from the north-east; Lake Hylia occupies the south-east.
	_poly(PackedVector2Array([
		Vector2(520,0),Vector2(565,0),Vector2(555,55),Vector2(585,90),
		Vector2(565,130),Vector2(600,165),Vector2(575,205),Vector2(535,185),
		Vector2(548,145),Vector2(520,112),Vector2(540,75)
	]), WATER)
	_poly(PackedVector2Array([
		Vector2(365,355),Vector2(415,330),Vector2(490,340),Vector2(550,375),
		Vector2(585,430),Vector2(555,485),Vector2(480,505),Vector2(405,480),
		Vector2(365,430),Vector2(345,390)
	]), WATER)
	_poly(PackedVector2Array([
		Vector2(390,370),Vector2(430,348),Vector2(490,355),Vector2(535,383),
		Vector2(560,430),Vector2(535,472),Vector2(480,486),Vector2(420,465),
		Vector2(385,425),Vector2(370,395)
	]), WATER_LIGHT)
	# Shoreline islands and stepping stones.
	for p in [Vector2(405,405),Vector2(545,405),Vector2(500,475),Vector2(390,445)]:
		_rect(p.x,p.y,12,7,SAND)

func _draw_desert() -> void:
	_poly(PackedVector2Array([
		Vector2(0,300),Vector2(95,285),Vector2(175,305),Vector2(205,360),
		Vector2(185,450),Vector2(130,512),Vector2(0,512)
	]), SAND)
	for dune in [Vector2(15,340),Vector2(80,315),Vector2(125,385),Vector2(35,435),Vector2(145,465),Vector2(175,355)]:
		_poly(PackedVector2Array([dune,dune+Vector2(28,-12),dune+Vector2(57,0),dune+Vector2(28,9)]),SAND_LIGHT)
	# Desert Palace at the far western/south-western edge.
	_rect(20,390,54,38,ROCK_LIGHT)
	_rect(28,398,38,30,Color("#8d826c"))
	_rect(42,407,12,21,Color("#514b43"))

func _draw_lost_woods() -> void:
	_poly(PackedVector2Array([
		Vector2(0,0),Vector2(205,0),Vector2(215,60),Vector2(185,120),
		Vector2(135,145),Vector2(70,125),Vector2(0,150)
	]), FOREST)
	for y in range(12,132,27):
		for x in range(10,205,29):
			if ((x * 3 + y * 5) % 7) < 5:
				_tree(x,y,1.0)
	# Master Sword grove sits within the north-west woods.
	_rect(95,62,38,28,Color("#426d40"))
	_rect(110,49,9,24,ROCK_LIGHT)
	_rect(106,45,17,7,Color("#d8e0d1"))

func _draw_death_mountain() -> void:
	# Mountain range spans the northern centre, east of Lost Woods.
	_poly(PackedVector2Array([
		Vector2(205,0),Vector2(510,0),Vector2(535,45),Vector2(500,95),
		Vector2(445,112),Vector2(390,90),Vector2(335,125),Vector2(270,95),
		Vector2(220,65)
	]), ROCK)
	_poly(PackedVector2Array([
		Vector2(250,0),Vector2(485,0),Vector2(465,32),Vector2(425,52),
		Vector2(385,35),Vector2(345,76),Vector2(300,48)
	]), ROCK_LIGHT)
	for peak in [Vector2(265,34),Vector2(335,12),Vector2(410,20),Vector2(465,48),Vector2(375,70)]:
		_poly(PackedVector2Array([peak+Vector2(-28,34),peak+Vector2(0,-12),peak+Vector2(31,34)]),Color("#c5c0ae"))
		_poly(PackedVector2Array([peak+Vector2(-9,12),peak+Vector2(0,-12),peak+Vector2(10,12)]),Color("#f0ead8"))
	# Foothills south of the peaks.
	for p in [Vector2(245,105),Vector2(300,120),Vector2(365,112),Vector2(435,105)]:
		_poly(PackedVector2Array([p,p+Vector2(22,-18),p+Vector2(45,0)]),Color("#777d70"))

func _draw_swamp_and_forest() -> void:
	# Great Swamp lies south of the castle and west of Lake Hylia.
	_poly(PackedVector2Array([
		Vector2(190,350),Vector2(255,330),Vector2(315,350),Vector2(340,405),
		Vector2(310,465),Vector2(230,470),Vector2(180,420)
	]), Color("#668b58"))
	for p in [Vector2(215,375),Vector2(270,390),Vector2(300,430),Vector2(235,440)]:
		_rect(p.x,p.y,20,8,Color("#547e67"))
	# Woodland patches and tree clusters.
	for p in [Vector2(18,190),Vector2(55,165),Vector2(20,235),Vector2(90,250),
		Vector2(160,270),Vector2(215,265),Vector2(275,290),Vector2(320,300),
		Vector2(565,260),Vector2(600,290),Vector2(575,330)]:
		_tree(p.x,p.y,0.9)

func _draw_paths() -> void:
	# Main roads connect the authentic regional landmarks.
	var roads := [
		PackedVector2Array([Vector2(355,350),Vector2(345,300),Vector2(330,255),Vector2(320,210)]),
		PackedVector2Array([Vector2(320,210),Vector2(275,190),Vector2(220,180),Vector2(160,190)]),
		PackedVector2Array([Vector2(320,210),Vector2(390,205),Vector2(455,205),Vector2(510,205)]),
		PackedVector2Array([Vector2(320,210),Vector2(330,155),Vector2(345,115)]),
		PackedVector2Array([Vector2(160,190),Vector2(130,140),Vector2(120,105)])
	]
	for road in roads:
		_line(road,Color("#876d49"),11)
		_line(road,PATH,7)

func _draw_landmarks() -> void:
	# Hyrule Castle, centrally located.
	_rect(286,185,70,55,Color("#c7c1aa"))
	_rect(295,194,52,37,Color("#85877e"))
	_rect(307,202,28,29,Color("#b7b09c"))
	_rect(316,211,11,20,Color("#51483d"))
	for t in [Vector2(281,180),Vector2(345,180),Vector2(281,229),Vector2(345,229)]:
		_rect(t.x,t.y,14,14,ROCK_LIGHT)
	# Sanctuary north of the castle.
	_building(310,137,38,27,Color("#b9b69f"),Color("#746f65"))
	# Kakariko Village west of the castle.
	for p in [Vector2(112,175),Vector2(145,158),Vector2(165,190),Vector2(125,215),Vector2(180,220),Vector2(92,205)]:
		_house(p.x,p.y)
	# Sahasrahla's house east of Kakariko.
	_building(205,166,35,28,Color("#d5c49a"),Color("#875343"))
	# Eastern Palace far to the east, beyond the river-side approach.
	_building(500,175,62,55,Color("#d1c2a2"),Color("#77766d"))
	_rect(521,191,19,39,Color("#51483d"))
	for x in [506,526,546]:
		_rect(x,166,8,12,ROCK_LIGHT)
	# Link's House south-east of the castle, north-west of Lake Hylia.
	_house(365,325)
	# Lumberjack house and graveyard north-west of the castle.
	_house(205,130)
	for p in [Vector2(240,170),Vector2(255,170),Vector2(240,190),Vector2(255,190)]:
		_rect(p.x,p.y,8,13,ROCK_LIGHT)
		_rect(p.x+2,p.y+2,4,9,Color("#777b76"))

func _tree(x: float, y: float, scale: float = 1.0) -> void:
	_rect(x+5*scale,y+15*scale,5*scale,8*scale,Color("#654b35"))
	_rect(x,y+5*scale,16*scale,14*scale,FOREST_LIGHT)
	_rect(x+3*scale,y,10*scale,12*scale,FOREST)

func _house(x: float, y: float) -> void:
	_building(x,y,24,19,Color("#ddc99c"),Color("#985b45"))

func _building(x: float, y: float, w: float, h: float, wall: Color, roof: Color) -> void:
	_rect(x,y+6,w,h-6,wall)
	_poly(PackedVector2Array([Vector2(x-3,y+7),Vector2(x+w*0.5,y-5),Vector2(x+w+3,y+7)]),roof)
	_rect(x+w*0.42,y+h-8,w*0.18,8,Color("#584637"))

func _draw_grid() -> void:
	# Each cell corresponds to one original overworld screen (8 x 8 per world).
	for i in range(1,8):
		var x := float(i) * WORLD_SIZE.x / 8.0
		var y := float(i) * WORLD_SIZE.y / 8.0
		_line(PackedVector2Array([Vector2(x,0),Vector2(x,WORLD_SIZE.y)]),GRID,1.0)
		_line(PackedVector2Array([Vector2(0,y),Vector2(WORLD_SIZE.x,y)]),GRID,1.0)

func _draw_labels() -> void:
	_label("LOST WOODS",12,18)
	_label("DEATH MOUNTAIN",280,18)
	_label("ZORA'S DOMAIN",530,82)
	_label("SANCTUARY",300,130)
	_label("HYRULE CASTLE",275,254)
	_label("KAKARIKO VILLAGE",75,245)
	_label("SAHASRAHLA",190,158)
	_label("EASTERN PALACE",480,250)
	_label("DESERT OF MYSTERY",8,500)
	_label("GREAT SWAMP",205,485)
	_label("LINK'S HOUSE",355,355)
	_label("LAKE HYLIA",445,495)

func _player_position() -> Vector2:
	# Opening story route, placed on the actual Light World geography.
	var points := [
		Vector2(377,337), # Link's House
		Vector2(320,215), # Hyrule Castle
		Vector2(329,150), # Sanctuary
		Vector2(150,190), # Kakariko
		Vector2(222,180), # Sahasrahla
		Vector2(530,205)  # Eastern Palace
	]
	var boundaries := [0,10000,17000,20000,25000,30000]
	var value := clampi(total_steps,0,30000)
	for i in range(boundaries.size()-1):
		if value <= boundaries[i+1]:
			var span := float(boundaries[i+1]-boundaries[i])
			var t := float(value-boundaries[i]) / maxf(1.0,span)
			return points[i].lerp(points[i+1],t)
	return points[points.size()-1]

func _draw_link(pos: Vector2) -> void:
	# Original adventurer marker, not extracted from the game.
	var x := pos.x
	var y := pos.y
	_rect(x-5,y-9,10,5,Color("#d9c15e"))
	_rect(x-4,y-4,8,8,Color("#e5c7a0"))
	_rect(x-5,y+4,10,8,Color("#287c48"))
	_rect(x-7,y+2,3,8,Color("#b8d7e8"))
	_rect(x+4,y+2,3,8,Color("#b8d7e8"))
	_rect(x-4,y+12,3,5,Color("#493c32"))
	_rect(x+2,y+12,3,5,Color("#493c32"))
