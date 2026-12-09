# Zelda Traveler JavaScript structure

The application logic is split by responsibility so future changes can usually stay in one focused file.

## Files

- `activity-steps.js` — step tracking, daily progress, campaign pace and step targets.
- `story-engine.js` — story scenes, choices, world-map location, battles and boss logic.
- `account-sync.js` — player account UI, saved players, reader preferences and Activity synchronization.
- `game-state.js` — player progress, chapter access, local/cloud state, reset and save coordination.
- `quests-inventory.js` — chapter navigation, quests, side quests, rewards, inventory and item unlocking.
- `register-wizard.js` — registration wizard interactions.
- `item-details.js` — item detail overlay and its interactions.

## Important loading rule

The seven script tags are classic scripts and must remain in the order listed above (the last two are the registration wizard and item details). The first five files were extracted from the former monolithic `app.js` without changing their source text or order. They intentionally share the same page-level JavaScript scope, so do not add `type="module"`, `defer`, or reorder them without first refactoring their shared state and function interfaces.

## Where to make future changes

- Step targets, walking days or campaign progress: `activity-steps.js`
- Story text rendering, scene flow, choices, map or bosses: `story-engine.js`
- Login, saved player names, preferences or watch/Activity sync: `account-sync.js`
- Save/load, cloud progress, reset or chapter unlock state: `game-state.js`
- Main/side quests, rewards or inventory: `quests-inventory.js`
- Registration form behavior: `register-wizard.js`
- Item detail popup: `item-details.js`

Keep story/quest content and other structured datasets in the existing `data/` and `story/` files rather than hardcoding them into the UI scripts.
