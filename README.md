# A Link to the Past — Step Adventure

Godot 4.3 foundation and first playable campaign-data milestone for the SNES (1991) edition.

## Implemented
- Room-by-room step-gated routes for the first three Light World dungeons: Eastern Palace, Desert Palace and Tower of Hera.
- Dungeon stages show floor, room objective, route hints, optional rooms and boss; progress is tied to the active chapter's step progress.
- Chapter rewards are added to inventory on completion. Book of Mudora and Magic Mirror are granted when their preparation chapters become active, before Desert Palace and Tower of Hera.
- Five-tab game UI: Map, Items, Main Quests, Side Quests and Dialogues.
- Machine-readable campaign data with 13 canonical story chapters.
- Completion checklist: 24 Heart Pieces, 4 Bottles, 3 Pendants, 7 Crystals, 11 Heart Containers, 8 equipment upgrades, 22 permanent items, 5 side quests/minigames and 5 story milestones.
- Local JSON save with version migration and campaign version tracking.
- Daily cumulative step-sync interface that applies only positive deltas, avoiding duplicate counting when a device resends the same daily total.
- Personalized chapter step requirements based on a seven-day rolling average, recalculated once per local day.
- Completed chapters retain their recorded requirements; daily recalibration changes only the active/future chapter requirement.

## Current limitations
- The map is a textual route view, not yet a coordinate-accurate interactive Light/Dark World map.
- The step-sync method is ready for an Android Health Connect / sensor adapter, but no native Android source is wired yet. The UI does not pretend that steps are connected.
- Chapter weights are provisional pacing values for an approximately 30-day experience, not in-game distances.
- The first three dungeon routes now have room-stage coverage; full tile-accurate maps and later dungeons are still outstanding. The Master Walkthrough is not yet a complete room-by-room 100% route. See [docs/MASTER_WALKTHROUGH.md](docs/MASTER_WALKTHROUGH.md).
- No Nintendo ROM data, extracted artwork, screenshots, music or verbatim dialogue are bundled.

## Run
Open `project.godot` in Godot 4.3+ and run `scenes/Main.tscn`.
