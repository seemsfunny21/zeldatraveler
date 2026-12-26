# Zelda Traveler — implementation phases

## Non-negotiable source of truth
- Game content: The Legend of Zelda: A Link to the Past, original SNES release (1991).
- No invented locations, quests, NPCs, dialogue, chests, items, enemy placements, boss rules, shop stock or prices.
- The step counter is not part of the original game. It will be a separate application adapter, and must never alter canonical quest requirements, item locations, or story dependencies.

## Phase A — canonical game content (current phase)
1. Complete the story dependency graph for all 13 story chapters, retaining the original freedom to complete Desert Palace and Tower of Hera in either order after Eastern Palace.
2. Transcribe the full Light World and Dark World 8x8 screen maps. Record every location marker and every traversable transition with directionality and item/story requirements.
3. Audit all 14 dungeon/location map sets in data/reference/dungeon_audit_v1.json, including Hyrule Castle, Sanctuary, all dungeons, Hyrule Castle Tower and Ganon's Tower.
4. For every dungeon room, record floor, room identity, exits, doors, stairs, pits, warp tiles, switches, hazards, enemies, chests and keys. Include keys hidden in pots or carried by enemies.
5. Verify every collectible and optional event: 24 Pieces of Heart, 4 Bottles, all permanent items, medallions, equipment upgrades, capacity upgrades, shops, minigames, fairy fountains, NPCs and secrets.
6. Verify all boss and miniboss encounters against the SNES rules.
7. Only mark an entry VERIFIED when a source page/map or direct SNES playthrough evidence supports it. Otherwise leave it UNVERIFIED.

## Phase B — app data and content engine
- Replace summary-only stage percentages with canonical room/connection data.
- Keep the existing step counter integration disabled from driving canonical quest completion until Phase C.
- Preserve save compatibility; migrate old saves explicitly rather than interpreting old step milestones as canonical progress.
- Build regression tests for content totals, prerequisite gates, dungeon graph reachability, one-way transitions and 100% checklist completion.

## Phase C — separate walking-distance adapter (after Phase A/B)
- Treat the canonical world graph and its in-game path distances as immutable reference data.
- Add a separate adapter that maps real-world steps to metres/kilometres using a configurable, measured personal stride or a validated device distance source.
- Map Link's progress along the actual connected route to each destination. A key, chest or boss is reached when its verified map node is reached; it is not assigned an arbitrary fixed step price.
- Do not use straight-line distance when the game route follows paths, caves, stairs, portals or one-way drops.
- Distinguish travel distance from actions inside a dungeon. Walking distance can move Link to the room/node; puzzle completion, item use and boss mechanics remain separate canonical game-state events.
- Estimate the campaign's total walking distance only after the complete route graph and the selected 100% itinerary are verified. The earlier 360,000-step figure is a provisional planning hypothesis, not a requirement or canon fact.
- Keep the adapter configurable so that total step targets can be calibrated without rewriting the canonical world data.

## Phase D — UI, Android sync and validation
- Show Link's current canonical location, next reachable destination, route progress and distance remaining.
- Import cumulative Health Connect steps without double-counting repeated syncs.
- Convert steps to distance only in the adapter layer.
- Test partial syncs, repeated syncs, date boundaries, offline use, save migration and alternate valid dungeon orders.
- Do not advertise a 100% run until every Phase A acceptance item is verified.

## Current implementation boundary

- `index.html` is the current mobile-first interface. Main-story data is loaded from `data/runtime/quest_index_v2.json` and narrative data from `story/a_link_to_the_past.txt`.
- The optional 100% checklist now contains 83 entries across nine groups: 24 Pieces of Heart, 4 Bottles, 22 permanent inventory items, Mad Batter + 3 Medallions, 8 equipment upgrades, 11 Heart Containers, 2 capacity goals, 5 named side-quest/event entries and 3 minigames.
- Optional entries include guide-checked descriptions, named regions, item prerequisites and event prerequisites where known. The interface displays requirements and saves completion through the existing per-player cloud/local state.
- The inventory tab now exposes a 33-entry acquisition checklist. All-of and any-of item prerequisites are enforced before an optional objective can be checked; story-event prerequisites remain informational until the canonical event engine is implemented.
- Optional checklist progress is grouped by category and has a total 100% progress indicator. Collectible/event completion remains player-confirmed; it is not inferred from map coordinates or walking steps.
- The 24 Piece of Heart descriptions and Bottle locations were corrected against SNES walkthrough references. Inventory categories and upgrade rules follow the consolidated SNES 100% checklist.
- `data/reference/dungeon_audit_v1.json` and `data/reference/world_map_manifest_v1.json` remain audit manifests. The overworld manifest currently has zero verified feature coordinates and zero verified connections; dungeon room geometry and room-to-room edges remain pending.
- The map marker and route line remain hidden until verified map coordinates and connections are available. The real-world step/distance adapter is intentionally not active.
- Fixed step targets are not used to pretend that unknown map distances are verified.

The current state is a connected HTML + canonical quest-data prototype with an expanded optional completion checklist, not yet a complete playable recreation. The next blocking work is coordinate-level overworld transcription, dungeon room/connection transcription, then the canonical event engine and separate walking-distance adapter.

## Release readiness audit — 2026-12-08

### Implemented in the current playable story build
- The story contains all 13 chapters and 58 scenes. Chapters 2–13 now have expanded Greek narration aligned with the SNES 1991 sequence; the Chapter 13 Triforce epilogue is also present in the mission list.
- Chapter progression is now stateful: Chapter 2 requires Chapter 1; Desert Palace and Tower of Hera unlock together after Eastern Palace; Chapter 5 requires both; later chapters unlock sequentially.
- Completing a story scene records its matching mission step. Reaching a chapter's final scene records that chapter as completed and persists it in the cloud game-state payload.
- Optional checklist item prerequisites now enforce both item requirements and story-event requirements. Boss defeat events are derived from the battle state; four non-automatic events (Purple Chest, Blacksmith reunion, Flute Boy, Super Bomb) have explicit player confirmation controls.
- A temporary cloud-state/network failure no longer clears a valid Zelda player token. Only an explicit expired/invalid-session response clears it; when a cached player identity exists, the app keeps the local game state available while the service is unreachable.
- The chapter-navigation controls no longer bypass progression gates. Existing saves without the new completion arrays infer completed earlier chapters from the saved chapter index.

### Still required before claiming that only photographs remain
- The Light World / Dark World manifest still has **0 verified feature coordinates and 0 verified connections**. The map grid is defined, but the canonical overworld graph is not transcribed.
- Dungeon audit counts exist for 14 locations, but room coordinates and room-to-room connections remain unverified. The source index itself has a 58-vs-57 floor-count discrepancy that must be reconciled.
- Therefore, Chapter 1 retains its current step thresholds, while Chapters 2–13 remain explicitly in manual story-progression mode until verified route distances and the separate real-world step adapter are completed. No arbitrary distance values are presented as verified.
- Οι παλιές οδηγίες για scene/boss screenshots έχουν αρχειοθετηθεί. Τα υπάρχοντα runtime γραφικά διατηρούνται στους ενεργούς φακέλους `assets/` και `images/chapter-01/`· δεν υπάρχει εκκρεμότητα δημιουργίας screenshot manifest.
