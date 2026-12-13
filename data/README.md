# Zelda Traveler data files

This directory contains structured runtime data and reference/audit datasets.

## Files loaded by the current application

- `quest_index_v2.json` — active chapter and quest index loaded by `js/core/activity-steps.js`.
- `battle_system_v1.json` — active battle and boss rules loaded by `js/core/activity-steps.js`.
- `shop_catalog_v1.json` — shop inventory loaded by `js/world/town-services.js`.
- `travel_encounters_v1.json` — travel encounter rules loaded by `js/world/world-travel.js`.
- `world_map_nodes_v1.json` — map location nodes loaded by `js/world/world-map-nodes.js`.

The main story text is stored separately in `story/a_link_to_the_past.txt` and parsed by `js/core/story-engine.js`.

## Retained reference and audit data

- `dungeon_audit_v1.json` — dungeon/location audit baseline.
- `equipment_v1.json` — equipment reference data.
- `gameplay_rules_v1.json` — gameplay rules reference.
- `world_map_manifest_v1.json` — world-map audit/manifest data.

These files are retained intentionally. Do not delete or relocate them based only on the absence of a direct runtime fetch; review their purpose and any external references first.

## Maintenance rule

When changing runtime data, update the active file named above and verify its loading code and browser behavior. Keep reference/audit datasets intact unless a dedicated review approves a change.
