# Zelda Traveler assets

Assets are grouped by their role:

- `items/` — the 44 numbered inventory item sprites used by `js/inventory/quests-inventory.js`.
- `maps/zelda_map.jpg` — the Light World map used by the Map tab and world-map controls.

The following legacy/reference artwork remains at the root and is intentionally preserved:

- `inventory_pixel.jpg` — original inventory artwork/reference.
- `scene_zelda.jpg` — retained scene artwork.

Do not rename or move assets without updating every runtime reference and the browser smoke test. Keep item sprite filenames numbered and stable because inventory definitions refer to those names.

## Battle videos

Neutral battle videos are carried as base64 text in two parts:
`enemy-<id>-video.txt` + `enemy-<id>-video-2.txt` and
`boss-<slug>-video.txt` + `boss-<slug>-video-2.txt` (slug from
`BOSS_VIDEO_FILES` in `js/core/story-engine.js`).

Outcome videos (chapters 1–3 first, then weekly batches) use the same
two-part form with a `win`/`defeat` infix:

- `enemy-<id>-win-video.txt` + `enemy-<id>-win-video-2.txt`
- `enemy-<id>-defeat-video.txt` + `enemy-<id>-defeat-video-2.txt`
- `boss-<slug>-win-video.txt` + `boss-<slug>-win-video-2.txt`
- `boss-<slug>-defeat-video.txt` + `boss-<slug>-defeat-video-2.txt`

A missing outcome pair is safe: the game falls back to the neutral
video, then to the photo/result card, and never blocks the battle.
