# Zelda Traveler data

Structured game data is separated by purpose. Keep this README at the root of `data/`.

## Runtime data

Loaded by the current application:

- `runtime/quest_index_v2.json` — chapter and quest index, loaded by `js/core/activity-steps.js`.
- `runtime/battle_system_v1.json` — battle and boss rules, loaded by `js/core/activity-steps.js`.
- `runtime/shop_catalog_v1.json` — shop inventory, loaded by `js/world/town-services.js`.
- `runtime/travel_encounters_v1.json` — travel encounter rules, loaded by `js/world/world-travel.js`.
- `runtime/world_map_nodes_v1.json` — world-map region anchors, loaded by `js/world/world-map-nodes.js`. A node may use `destination_name` when its visual map name differs from the selectable travel destination (for example, the Dark World Death Mountain pin represents Turtle Rock). Points are source-image percentages and must be transformed through `js/world/map-geometry.js` to match the visible `object-fit:contain` image rectangle; do not add guessed coordinates.

## Reference and audit data

Retained for design, validation and future work; these files are not direct runtime fetches:

- `reference/dungeon_audit_v1.json`
- `reference/equipment_v1.json`
- `reference/gameplay_rules_v1.json`
- `reference/world_map_manifest_v1.json`
- `reference/map_destination_coverage_v1.json` — explicit coverage for every configured travel destination; distinguishes existing region anchors from world selectors, off-map areas and sub-areas awaiting verified screen coordinates.

The pure geometry helper `js/world/map-geometry.js` is loaded before `js/world/world-map-nodes.js` and is precached by the service worker.

The main story text remains in `story/a_link_to_the_past.txt` and is parsed by `js/core/story-engine.js`.

## Maintenance rules

- Update runtime fetch paths, tests and documentation together when moving data.
- The validation workflow recursively parses every JSON file under `data/`.
- Do not delete reference/audit data without a dedicated review.
