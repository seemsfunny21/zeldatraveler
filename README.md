# A Link to the Past — Step Adventure

Godot 4.3 foundation and first playable campaign-data milestone for the SNES (1991) edition.

## Implemented
- Five-tab game UI: Map, Items, Main Quests, Side Quests and Dialogues.
- Machine-readable campaign data with 13 canonical story chapters.
- Completion checklist: 24 Heart Pieces, 4 Bottles, 3 Pendants, 7 Crystals, 11 Heart Containers, 8 equipment upgrades, 22 permanent items, 5 side quests/minigames, 5 story milestones, maximum health (20 hearts) and maximum Bomb/Arrow capacity goals.
- Local JSON save with version migration and campaign version tracking.
- Daily cumulative step-sync interface that applies only positive deltas, avoiding duplicate counting when a device resends the same daily total.
- Personalized chapter step requirements based on a seven-day rolling average, recalculated once per local day.
- Completed chapters retain their recorded requirements; daily recalibration changes only the active/future chapter requirement.

## Current limitations
- The map is a textual route view, not yet a coordinate-accurate interactive Light/Dark World map.
- The step-sync method is ready for an Android Health Connect / sensor adapter, but no native Android source is wired yet. The UI does not pretend that steps are connected.
- Chapter weights total 300,000 baseline steps for an approximately 30-day experience at 10,000 steps/day; they are pacing values, not in-game distances.
- The Master Walkthrough is a verified chapter/checklist baseline, not yet a room-by-room 100% route. See [docs/MASTER_WALKTHROUGH.md](docs/MASTER_WALKTHROUGH.md).
- No Nintendo ROM data, extracted artwork, screenshots, music or verbatim dialogue are bundled.

## Run
Open `project.godot` in Godot 4.3+ and run `scenes/Main.tscn`.
