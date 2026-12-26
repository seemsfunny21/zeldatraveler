# Zelda Traveler assets

Assets are grouped by their role:

- `items/` — the 44 numbered inventory item sprites used by `js/inventory/quests-inventory.js`.
- `maps/zelda_map.jpg` — the Light World map used by the Map tab and world-map controls.

The following legacy/reference artwork remains at the root and is intentionally preserved:

- `inventory_pixel.jpg` — original inventory artwork/reference.
- `scene_zelda.jpg` — retained scene artwork.

Do not rename or move assets without updating every runtime reference and the browser smoke test. Keep item sprite filenames numbered and stable because inventory definitions refer to those names.
