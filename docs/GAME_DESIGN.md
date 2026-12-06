# Zelda Traveler — Game Design Specification

## Locked decisions
- Hybrid RPG; native Android.
- Top-down camera with an HD fantasy pixel-art direction.
- Full world map with Fog of War.
- Guided main route; the player explicitly chooses whether to take optional branches.
- Hybrid combat based on real-world steps, equipment and tactical decisions.
- Greek-first interface.
- Cumulative main-story steps; separate daily challenge counter.

## Product pillars
1. Walking is the primary movement currency.
2. Main-story progress never resets at midnight.
3. Daily upgrade challenges use a separate daily counter.
4. A real step must never be applied twice.
5. Side quests are optional branches and can be revisited.
6. Dungeons are multi-room sequences with keys, equipment gates, enemies and bosses.
7. Discovered geography remains visible after leaving a region.
8. The game remains playable offline; step synchronization requires Health Connect.

## Original-content boundary
The game uses original story text, maps, characters, dialogue, art and audio. It can use broad genre conventions such as overworld exploration, dungeon keys, equipment gates, optional quests and a light/dark-world contrast, but it does not ship copied game assets, traced proprietary maps, or reproduced dialogue.

## Initial original story
The player begins in Greenhaven, a settlement protected by an ancient beacon. The beacon has gone dark, and paths between the six frontier regions are slowly disappearing beneath a supernatural mist. The player follows clues through Whisperwood and Mirrorlake toward Dawnspire, the first sealed stronghold. There, the player must recover the Dawn Blade, find the Guardian Sigil and defeat the Warden. The victory reveals that the mist is connected to a second, inverted layer of the world called Nightvale. This is the opening chapter, not the complete campaign.

## World regions
- Greenhaven — starting village and tutorial hub.
- Whisperwood — branching forest paths and the first optional encounters.
- Mirrorlake — water-side paths, hidden caches and a traversal gate.
- Dawnspire — first multi-room dungeon.
- Ashenridge — highland region unlocked by a later traversal item.
- Nightvale — shadowed counterpart region revealed by story progress.

The shipped map must be an original composition. The current map is a procedural placeholder for layout and Fog of War behavior.

## Progression rules
- Health Connect totals are aggregated from the local game-start timestamp.
- The cumulative total is monotonic to protect against source corrections or temporary read gaps.
- Newly observed steps enter a step bank and are applied once to the active story objective.
- A completed objective requires explicit player confirmation before the next objective becomes active.
- Daily challenges use the device's local calendar date and do not alter story progress.
- Side-quest selection is represented in the first shell; independent branch progress and rewards are a subsequent milestone.

## Initial vertical slice
- Native Android app shell and bottom navigation.
- Procedural original overworld-map placeholder with Fog of War.
- Greek home, map, quest and inventory screens.
- Health Connect step permission and aggregate reads.
- Separate cumulative story and daily counters.
- Local save persistence.
- Initial objective and side-quest data for testing the progression loop.

## Next milestones
1. Add route graph, player coordinates and actual branch selection.
2. Add dungeon-room graph, room gates, keys and combat state machine.
3. Add independent side-quest progress and rewards.
4. Add daily-upgrade claim flow and tiered inventory capacity.
5. Replace procedural map placeholders with original HD environment and character assets.
6. Add robust background refresh, permission education, diagnostics and full tests.
7. Add backup/export and migration strategy.
8. Build and verify a debug APK on a physical Android device.
