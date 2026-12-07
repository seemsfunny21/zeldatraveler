# Zelda Traveler — implementation phases

## Non-negotiable source of truth
- Game content: The Legend of Zelda: A Link to the Past, original SNES release (1991).
- No invented locations, quests, NPCs, dialogue, chests, items, enemy placements, boss rules, shop stock or prices.
- The step counter is not part of the original game. It will be a separate application adapter, and must never alter canonical quest requirements, item locations, or story dependencies.

## Phase A — canonical game content (current phase)
1. Complete the story dependency graph for all 13 story chapters, retaining the original freedom to complete Desert Palace and Tower of Hera in either order after Eastern Palace.
2. Transcribe the full Light World and Dark World 8x8 screen maps. Record every location marker and every traversable transition with directionality and item/story requirements.
3. Audit all 14 dungeon/location map sets in data/dungeon_audit_v1.json, including Hyrule Castle, Sanctuary, all dungeons, Hyrule Castle Tower and Ganon's Tower.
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

- `index.html` is the current mobile-first interface prototype. Its chapter card is now data-driven from `data/quest_index_v1.json`.
- `data/quest_index_v1.json` contains the 13 canonical main-story chapter summaries and five named optional checklist highlights. It is a story/objective index, not a room-by-room walkthrough.
- The quest index deliberately contains no step thresholds, route coordinates, estimated distances, or automatic completion rules.
- `data/dungeon_audit_v1.json` and `data/world_map_manifest_v1.json` remain audit manifests. Dungeon room geometry and overworld feature/connection coordinates are still pending.
- The map marker and route line are hidden until verified map coordinates and connections are available. The step/distance display remains uncalculated until the separate adapter phase.
- The previous prototype's fixed step targets and invented chapter rewards are no longer used by the HTML interface.

The current state is a connected HTML + canonical quest-data prototype, not yet a complete playable recreation. Room-by-room dungeon content, exact overworld routes, NPC/event triggers, item acquisition records, and verified completion logic remain to be built.
