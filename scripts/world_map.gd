extends Control
## Original-art reconstruction of the SNES 1991 Light World geography.
## Terrain and landmark placement follow the original overworld; no Nintendo
## screenshots, extracted tiles, or game sprites are embedded.

const MAP := Vector2(640.0, 600.0)
const GRASS := Color("#6f9c50")
const GRASS2 := Color("#83ad5e")
const DARK_GRASS := Color("#527f43")
const TREE_DARK := Color("#245b38")
const TREE_LIGHT := Color("#39794a")
const MOUNTAIN := Color("#766f5d")
const MOUNTAIN_L := Color("#b2a68a")
const WATER := Color("#367fae")
const WATER_L := Color("#65b4d0")
const SAND := Color("#d4b66e")
const SAND_L := Color("#e6d092")
const ROAD := Color("#d9c18c")
const INK := Color("#f8edc8")
const GRID := Color(0.06, 0.13, 0.08, 0.18)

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

func _v(p: Vector2) -> Vector2:
	var s := get_size()
	return Vector2(p.x * s.x / MAP.x, p.y * s.y / MAP.y)

func _r(x: float, y: float, w: float, h: float, c: Color) -> void:
	draw_rect(Rect2(_v(Vector2(x,y)), Vector2(w*get_size().x/MAP.x,h*get_size().y/MAP.y)), c)

func _pg(points: Array, c: Color) -> void:
	var out := PackedVector2Array()
	for p in points:
		out.append(_v(p))
	draw_colored_polygon(out,c)

func _ln(points: Array, c: Color, width := 3.0) -> void:
	var out := PackedVector2Array()
	for p in points:
		out.append(_v(p))
	draw_polyline(out,c,maxf(1.0,width*get_size().x/MAP.x),true)

func _txt(t: String, x: float, y: float, size := 12, color := INK) -> void:
	draw_string(ThemeDB.fallback_font,_v(Vector2(x,y)),t,HORIZONTAL_ALIGNMENT_LEFT,-1,maxi(8,int(float(size)*get_size().x/MAP.x)),color)

func _draw() -> void:
	_r(0,0,640,600,GRASS)
	_draw_water()
	_draw_desert()
	_draw_mountains()
	_draw_forests()
	_draw_swamp()
	_draw_roads()
	_draw_landmarks()
	_draw_screen_grid()
	_draw_region_names()
	_draw_link(_player_position())
	_r(8,8,105,24,Color(0.02,0.06,0.08,0.86))
	_txt("DAY %d / 30" % active_day,15,25,12,Color("#ffe49a"))
	_txt("N",615,20,12,Color.WHITE)

func _draw_water() -> void:
	# Zora's River runs along the north-east; Lake Hylia fills the south-east.
	_pg([Vector2(490,0),Vector2(550,0),Vector2(548,48),Vector2(575,82),Vector2(552,118),Vector2(585,150),Vector2(566,196),Vector2(535,215),Vector2(520,176),Vector2(540,139),Vector2(510,105),Vector2(530,65)],WATER)
	_pg([Vector2(390,405),Vector2(435,380),Vector2(510,390),Vector2(575,425),Vector2(615,485),Vector2(595,548),Vector2(535,585),Vector2(450,580),Vector2(390,545),Vector2(365,490),Vector2(370,440)],WATER)
	_pg([Vector2(410,420),Vector2(450,398),Vector2(510,407),Vector2(565,438),Vector2(594,486),Vector2(575,535),Vector2(530,565),Vector2(460,560),Vector2(410,530),Vector2(388,485),Vector2(390,448)],WATER_L)
	# Small islands and shore details.
	for p in [Vector2(435,470),Vector2(555,470),Vector2(500,535),Vector2(405,515),Vector2(565,520)]:
		_r(p.x,p.y,13,8,SAND)

func _draw_desert() -> void:
	_pg([Vector2(0,390),Vector2(72,365),Vector2(145,378),Vector2(190,425),Vector2(180,500),Vector2(125,600),Vector2(0,600)],SAND)
	for p in [Vector2(20,425),Vector2(72,405),Vector2(125,455),Vector2(45,500),Vector2(135,535),Vector2(165,455)]:
		_pg([p,p+Vector2(22,-12),p+Vector2(48,0),p+Vector2(24,9)],SAND_L)
	# Desert Palace at the far south-west.
	_building(22,505,52,40,Color("#b7a982"),Color("#746b54"))

func _draw_mountains() -> void:
	# Death Mountain and its foothills occupy the entire northern band.
	_pg([Vector2(190,0),Vector2(545,0),Vector2(565,34),Vector2(540,75),Vector2(505,94),Vector2(465,82),Vector2(425,115),Vector2(380,92),Vector2(335,124),Vector2(285,104),Vector2(245,128),Vector2(205,92),Vector2(175,48)],MOUNTAIN)
	_pg([Vector2(235,0),Vector2(510,0),Vector2(488,30),Vector2(452,49),Vector2(416,31),Vector2(378,72),Vector2(340,48),Vector2(300,78),Vector2(260,45)],MOUNTAIN_L)
	for peak in [Vector2(260,35),Vector2(330,16),Vector2(405,24),Vector2(470,42),Vector2(365,78),Vector2(510,65)]:
		_pg([peak+Vector2(-28,30),peak+Vector2(0,-17),peak+Vector2(30,30)],Color("#c7c0ad"))
		_pg([peak+Vector2(-10,9),peak+Vector2(0,-17),peak+Vector2(11,9)],Color("#eee9dc"))
	# Rocky cliffs descend toward the eastern palace.
	for p in [Vector2(565,225),Vector2(590,270),Vector2(560,320),Vector2(600,355)]:
		_pg([p,p+Vector2(24,-20),p+Vector2(46,8),p+Vector2(20,25)],MOUNTAIN)

func _draw_forests() -> void:
	# Lost Woods in the north-west, with wooded belts west and south-west.
	_pg([Vector2(0,0),Vector2(205,0),Vector2(220,65),Vector2(192,135),Vector2(145,178),Vector2(65,165),Vector2(0,195)],TREE_DARK)
	for y in range(12,178,24):
		for x in range(8,205,24):
			if ((x*5+y*3)%11)<8:
				_tree(float(x),float(y),0.9)
	for p in [Vector2(8,225),Vector2(42,205),Vector2(10,285),Vector2(85,300),Vector2(205,300),Vector2(260,355),Vector2(305,380),Vector2(340,370),Vector2(15,350)]:
		_tree(p.x,p.y,1.0)
	# Lumberjack grove and graveyard trees north-west of the castle.
	for p in [Vector2(205,175),Vector2(235,180),Vector2(255,195),Vector2(215,220),Vector2(265,230)]:
		_tree(p.x,p.y,0.85)

func _draw_swamp() -> void:
	# Great Swamp lies south of Hyrule Castle, west of Lake Hylia.
	_pg([Vector2(190,425),Vector2(250,405),Vector2(320,420),Vector2(365,465),Vector2(350,535),Vector2(280,565),Vector2(205,535),Vector2(170,480)],Color("#668d5b"))
	for p in [Vector2(215,455),Vector2(270,440),Vector2(315,485),Vector2(235,510),Vector2(300,530)]:
		_r(p.x,p.y,22,7,Color("#4f806b"))

func _draw_roads() -> void:
	var roads := [
		[Vector2(495,520),Vector2(475,470),Vector2(455,420),Vector2(430,365),Vector2(400,310),Vector2(365,260)],
		[Vector2(365,260),Vector2(300,270),Vector2(240,290),Vector2(170,310),Vector2(120,325)],
		[Vector2(365,260),Vector2(430,260),Vector2(490,270),Vector2(545,290)],
		[Vector2(365,260),Vector2(375,205),Vector2(390,150)],
		[Vector2(170,310),Vector2(155,260),Vector2(145,225)]
	]
	for road in roads:
		_ln(road,Color("#806748"),10)
		_ln(road,ROAD,6)

func _draw_landmarks() -> void:
	# Hyrule Castle at the centre, surrounded by its moat.
	_pg([Vector2(315,225),Vector2(420,225),Vector2(435,245),Vector2(430,315),Vector2(410,340),Vector2(325,340),Vector2(300,315),Vector2(300,250)],WATER)
	_pg([Vector2(326,240),Vector2(410,240),Vector2(420,255),Vector2(416,310),Vector2(400,325),Vector2(335,325),Vector2(316,307),Vector2(316,255)],GRASS2)
	_building(340,250,62,58,Color("#c7c0a9"),Color("#77766d"))
	_r(363,282,16,26,Color("#50483e"))
	for p in [Vector2(332,244),Vector2(399,244),Vector2(332,305),Vector2(399,305)]:
		_r(p.x,p.y,13,13,Color("#b5aa91"))
	# Sanctuary north of the castle, near the graveyard.
	_building(365,185,40,28,Color("#c4c0aa"),Color("#756e61"))
	# Kakariko Village is west / north-west of the castle.
	for p in [Vector2(72,270),Vector2(112,248),Vector2(145,270),Vector2(82,315),Vector2(128,325),Vector2(170,305),Vector2(45,310),Vector2(180,270)]:
		_house(p.x,p.y)
	# Elder's house east of Kakariko, on the route toward the eastern fields.
	_building(225,270,38,30,Color("#d5c49a"),Color("#875343"))
	# Eastern Palace lies far east, on the eastern plateau.
	_building(535,270,72,62,Color("#d1c2a2"),Color("#77766d"))
	_r(564,295,18,37,Color("#51483d"))
	for x in [540,565,590]:
		_r(x,258,8,14,Color("#b0a68d"))
	# Link's House is in the south-east of the central field, north-west of the lake.
	_house(485,490)
	# Lumberjack home and graveyard north-west of the castle.
	_house(240,190)
	for p in [Vector2(285,205),Vector2(302,205),Vector2(285,225),Vector2(302,225)]:
		_r(p.x,p.y,8,13,Color("#aaa995"))
		_r(p.x+2,p.y+2,4,9,Color("#666e68"))
	# Eastern bridge and small field structures.
	_house(455,340)
	_house(500,360)

func _tree(x: float,y: float,s: float) -> void:
	_r(x+5*s,y+14*s,5*s,8*s,Color("#654b35"))
	_r(x,y+5*s,16*s,14*s,TREE_LIGHT)
	_r(x+3*s,y,10*s,12*s,TREE_DARK)

func _house(x: float,y: float) -> void:
	_building(x,y,24,19,Color("#ddc99c"),Color("#985b45"))

func _building(x: float,y: float,w: float,h: float,wall: Color,roof: Color) -> void:
	_r(x,y+6,w,h-6,wall)
	_pg([Vector2(x-3,y+7),Vector2(x+w*0.5,y-5),Vector2(x+w+3,y+7)],roof)
	_r(x+w*0.42,y+h-8,w*0.18,8,Color("#584637"))

func _draw_screen_grid() -> void:
	# Eight by eight screen grid, matching the original world-map structure.
	for i in range(1,8):
		var x := float(i)*MAP.x/8.0
		var y := float(i)*MAP.y/8.0
		_ln([Vector2(x,0),Vector2(x,MAP.y)],GRID,1.0)
		_ln([Vector2(0,y),Vector2(MAP.x,y)],GRID,1.0)

func _draw_region_names() -> void:
	_txt("LOST WOODS",12,22)
	_txt("DEATH MOUNTAIN",280,18)
	_txt("ZORA'S RIVER",540,115)
	_txt("SANCTUARY",360,180)
	_txt("HYRULE CASTLE",330,355)
	_txt("KAKARIKO VILLAGE",48,350)
	_txt("SAHASRAHLA",220,265)
	_txt("EASTERN PALACE",520,350)
	_txt("DESERT OF MYSTERY",8,585)
	_txt("GREAT SWAMP",205,555)
	_txt("LINK'S HOUSE",470,525)
	_txt("LAKE HYLIA",470,585)

func _player_position() -> Vector2:
	# Opening route follows the game's real regional order and geography.
	var points := [
		Vector2(497,500), # Link's House
		Vector2(370,280), # Hyrule Castle
		Vector2(385,198), # Sanctuary
		Vector2(130,290), # Kakariko
		Vector2(244,285), # Sahasrahla
		Vector2(570,300)  # Eastern Palace
	]
	var thresholds := [0,10000,17000,20000,25000,30000]
	var value := clampi(total_steps,0,30000)
	for i in range(thresholds.size()-1):
		if value <= thresholds[i+1]:
			var t := float(value-thresholds[i])/float(thresholds[i+1]-thresholds[i])
			return points[i].lerp(points[i+1],t)
	return points[points.size()-1]

func _draw_link(pos: Vector2) -> void:
	var x := pos.x
	var y := pos.y
	_r(x-5,y-9,10,5,Color("#d9c15e"))
	_r(x-4,y-4,8,8,Color("#e5c7a0"))
	_r(x-5,y+4,10,8,Color("#287c48"))
	_r(x-7,y+2,3,8,Color("#b8d7e8"))
	_r(x+4,y+2,3,8,Color("#b8d7e8"))
	_r(x-4,y+12,3,5,Color("#493c32"))
	_r(x+2,y+12,3,5,Color("#493c32"))
