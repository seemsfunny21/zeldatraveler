extends Control
## Full-screen inventory artwork. Locked objects remain muted in-place;
## owned objects are revealed from the original image without cropping the layout.

const ATLAS_PATH := "res://myphotos/items.bin"
var source_size := Vector2(1240.0, 1220.0)
const MAIN_IDS := [
	"pegasus_boots", "power_glove", "titan_mitt", "zora_flippers", "hammer",
	"hookshot", "shovel", "lantern", "book_of_mudora", "magic_mirror",
	"moon_pearl", "flute", "boomerang", "bow", "fire_rod",
	"ice_rod", "magic_powder", "cane_of_somaria", "cane_of_byrna", "magic_cape"
]
const MAIN_X := [190, 310, 430, 550, 670]
const MAIN_Y := [170, 275, 380, 480]
const EQUIPMENT_CENTERS := [Vector2i(946, 735), Vector2i(1050, 735), Vector2i(1150, 735)]
const CRYSTAL_CENTERS := [
	Vector2i(1010, 400), Vector2i(1090, 400),
	Vector2i(970, 475), Vector2i(1050, 475), Vector2i(1130, 475),
	Vector2i(1010, 550), Vector2i(1090, 550)
]

var original_image: Image
var original_texture: ImageTexture
var muted_texture: ImageTexture
var owned_ids: Array[String] = []
var reveal_regions: Array[Rect2i] = []


func configure(inventory: Array, checklist: Array) -> void:
	owned_ids.clear()
	for item_id in inventory + checklist:
		var value := str(item_id)
		if not owned_ids.has(value):
			owned_ids.append(value)
	_build_reveal_regions()
	queue_redraw()


func _ready() -> void:
	original_image = Image.new()
	var bytes := FileAccess.get_file_as_bytes(ATLAS_PATH)
	if original_image.load_png_from_buffer(bytes) != OK:
		push_error("Could not decode the supplied inventory artwork.")
		return
	source_size = Vector2(original_image.get_width(), original_image.get_height())
	original_texture = ImageTexture.create_from_image(original_image)
	var muted := original_image.duplicate()
	for y in range(muted.get_height()):
		for x in range(muted.get_width()):
			var c: Color = muted.get_pixel(x, y)
			var luminance: float = c.r * 0.299 + c.g * 0.587 + c.b * 0.114
			muted.set_pixel(x, y, Color(luminance * 0.34, luminance * 0.39, luminance * 0.46, c.a))
	muted_texture = ImageTexture.create_from_image(muted)
	_build_reveal_regions()
	queue_redraw()


func _build_reveal_regions() -> void:
	reveal_regions.clear()
	for i in range(MAIN_IDS.size()):
		if owned_ids.has(MAIN_IDS[i]):
			var col := i % 5
			var row := int(i / 5)
			reveal_regions.append(_center_region(Vector2i(MAIN_X[col], MAIN_Y[row]), 76))
	# Extra permanent inventory slots represented in the right-hand panels.
	if owned_ids.has("bug_catching_net"):
		reveal_regions.append(_center_region(Vector2i(1040, 185), 92))
	if owned_ids.has("mushroom"):
		reveal_regions.append(_center_region(Vector2i(1020, 870), 72))
	# Sword, shield and mail slots: upgrades reveal their shared equipment slot.
	if _owns_any(["tempered_sword", "golden_sword"]):
		reveal_regions.append(_center_region(EQUIPMENT_CENTERS[0], 82))
	if _owns_any(["red_shield", "mirror_shield"]):
		reveal_regions.append(_center_region(EQUIPMENT_CENTERS[1], 82))
	if _owns_any(["blue_mail", "red_mail"]):
		reveal_regions.append(_center_region(EQUIPMENT_CENTERS[2], 82))
	if _owns_any(["magical_boomerang"]):
		reveal_regions.append(_center_region(Vector2i(430, 275), 76))
	if _owns_any(["silver_arrows", "bow"]):
		reveal_regions.append(_center_region(Vector2i(1040, 185), 92))
	if _owns_any(["bottle_1", "bottle_2", "bottle_3", "bottle_4"]):
		reveal_regions.append(_center_region(Vector2i(190, 480), 76))
	if owned_ids.has("mad_batter"):
		reveal_regions.append(_center_region(Vector2i(550, 275), 76))
	for id in ["bombos", "ether", "quake"]:
		if owned_ids.has(id):
			var idx := ["bombos", "ether", "quake"].find(id)
			reveal_regions.append(_center_region(Vector2i([430, 550, 670][idx], 275), 76))
	for i in range(7):
		if owned_ids.has("crystal_%d" % (i + 1)):
			reveal_regions.append(_center_region(CRYSTAL_CENTERS[i], 48))
	if _owns_any(["sanctuary_heart_container", "heart_container_eastern", "heart_container_desert", "heart_container_hera", "heart_container_pod", "heart_container_swamp", "heart_container_skull", "heart_container_thieves", "heart_container_ice", "heart_container_mire", "heart_container_turtle"]):
		reveal_regions.append(_center_region(Vector2i(1020, 870), 72))


func _owns_any(ids: Array) -> bool:
	for id in ids:
		if owned_ids.has(str(id)):
			return true
	return false


func _center_region(center: Vector2i, side: int) -> Rect2i:
	var half := int(side / 2)
	return Rect2i(center.x - half, center.y - half, side, side)


func _map_rect() -> Rect2:
	var available := get_size()
	var factor := minf(available.x / source_size.x, available.y / source_size.y)
	var drawn := source_size * factor
	return Rect2((available - drawn) * 0.5, drawn)


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, get_size()), Color("#081D16"))
	if muted_texture == null:
		return
	var target := _map_rect()
	draw_texture_rect(muted_texture, target, false)
	for region in reveal_regions:
		var target_region := Rect2(
			target.position + Vector2(region.position) * (target.size / source_size),
			Vector2(region.size) * (target.size / source_size)
		)
		draw_texture_rect_region(original_texture, target_region, region)
