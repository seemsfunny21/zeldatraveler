# A Link to the Past — Zelda Traveler

Godot 4.3 Android-first companion project based exclusively on the original SNES release (1991).

## Canonical game content
- 13 story chapters, with original item/story prerequisites and optional ordering preserved.
- Separate Light World and Dark World maps on the matching 8 × 8 screen grid.
- Full room-by-room dungeon maps, keys, chests, exits, NPC events, collectibles and boss behavior are the canonical content target.
- See [the full canonical specification](docs/ZELDA_TRAVELER_FULL_DESIGN.md), [implementation phases](docs/IMPLEMENTATION_ROADMAP.md), [dungeon audit index](data/dungeon_audit_v1.json) and [world-map manifest](data/world_map_manifest_v1.json).

## Walking integration — separate future adapter
The original SNES game has no step counter or real-world distances. Health Connect step import is an application integration only. It must not define canonical quest costs or invent a fixed step price for keys, chests or bosses.

After the canonical world graph is complete, a separate adapter will convert real walking steps to distance and move Link along verified connected paths to actual map destinations. The campaign-wide step total (including the previously discussed 360,000 estimate) remains provisional until route distances and the selected 100% itinerary are measured.

## Current prototype status
- Native Android Health Connect bridge imports today's cumulative step total after explicit permission.
- Duplicate cumulative syncs are deduplicated.
- Existing adaptive daily step targets and legacy chapter thresholds remain in the prototype for compatibility; they are not the target canonical progression system and will be replaced after the content audit.
- Existing summarized dungeon stages cover only Eastern Palace, Desert Palace and Tower of Hera. They are not room-accurate maps.
- Android APK builds are produced by `.github/workflows/android.yml` as `zeldatraveler-android-debug`.

## Verification status
This repository is not yet a complete room-by-room 100% recreation. The audit manifests record verified SNES floor/chest/key counts and explicitly leave room coordinates, transitions and optional content pending. Do not mark the game 100% complete until those audits and regression tests pass.

## Build
Open `project.godot` in Godot 4.3. For Android export, see [docs/ANDROID_BUILD.md](docs/ANDROID_BUILD.md).

No Nintendo ROM, extracted sprites, screenshots, music or verbatim dialogue are packaged. Only licensed, user-authorized or original assets may be included.
