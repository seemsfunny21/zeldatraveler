# Project foundation and locked decisions

## Game reference

- Platform reference: The Legend of Zelda: A Link to the Past, original SNES release (1991).
- Campaign target: full 100% completion, including both worlds, dungeons, bosses, equipment, upgrades, collectibles, secrets, and side content.
- Intended pacing: approximately 30 days; this is a balancing target, not a guarantee.

## App navigation

1. Map — primary screen; player position, blinking hero marker, route and points of interest.
2. Items — inventory, equipment and upgrades.
3. Main Quests — canonical campaign progression.
4. Side Quests — optional content, secrets and collectibles.
5. Dialogues — story scenes and dialogue history.

## Step progression rules

- Step data is accumulated and persisted.
- Quest step requirements are personalized to the player's activity baseline.
- The rolling activity baseline uses up to seven days of recorded data.
- Difficulty is recalculated at most once per local calendar day.
- A sync never triggers a recalculation.
- Completed quests and their historical requirements are immutable.
- Only future quest requirements can be adjusted.
- Daily target movement is limited to 10% per recalculation.
- Missing activity history uses a neutral starting target until enough data exists.

## Content update model

Campaign data is versioned independently from player save data. New content updates append/unlock chapters and must never reset completed quests, inventory, dialogue history, or accumulated steps. Content migrations must be explicit and tested.

## Asset policy

The app is structured to accept map artwork, character sprites, screenshots and dialogue presentation assets. Only assets that the project owner has rights or permission to use may be packaged. No original Nintendo ROM data or copyrighted game assets are included in this foundation.
