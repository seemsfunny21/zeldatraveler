# Zelda Traveler data files

This directory contains structured game data and historical revisions. Do not delete a version only because it is not referenced by the current JavaScript.

## Files used by the current application

- `quest_index_v2.json` — active quest index loaded through `QUEST_INDEX_URL` in `js/activity-steps.js`.
- `battle_system_v1.json` — active battle rules and boss data loaded through `BATTLE_DATA_URL`.
- `../story/a_link_to_the_past.txt` — active story source loaded through `STORY_BOOK_URL`; `js/story-engine.js` parses its chapter sections into the scenes used by the game.

## Retained historical / audit data

The following files are present in the repository but are not directly loaded by the current JavaScript entry points listed above:

- `quest_index_v1.json`
- `dungeon_audit_v1.json`
- `story_scenes_v1.json`
- `storybook_v1.json`
- `storybook_v2.json`
- `storybook_v3.json`
- `storybook_v4.json`
- `world_map_manifest_v1.json`

They are retained as historical content, audits, or future migration references. Their exact status and whether any external workflow depends on them has not yet been established. Keep them until a dedicated content audit confirms they can be archived or removed.

## Maintenance rule

When changing quest, battle, or story data, update the active file named above and verify the loading code that consumes it. Keep historical versions untouched unless a deliberate migration/archive task is approved.
