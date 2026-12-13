# Zelda Traveler JavaScript modules

The JavaScript files are grouped by responsibility. The application still loads them as classic scripts from the root `index.html`.

## Folder layout

- `core/` — activity progression, story engine and game-state coordination.
- `account/` — account synchronization, registration and account dialogs.
- `inventory/` — quest/inventory rendering, equipment and item details.
- `world/` — shops, travel and world-map nodes.
- `features/` — daily bonuses and side-quest reminders.
- `interface/` — style preview behavior.

## Required script loading order

The following order in `index.html` is intentional and must remain unchanged:

1. `core/activity-steps.js`
2. `core/story-engine.js`
3. `account/account-sync.js`
4. `core/game-state.js`
5. `inventory/quests-inventory.js`
6. `inventory/equipment-system.js`
7. `features/daily-bonus.js`
8. `world/town-services.js`
9. `world/world-travel.js`
10. `world/world-map-nodes.js`
11. `account/register-wizard.js`
12. `account/account-dialogs.js`
13. `inventory/item-details.js`
14. `features/sidequest-reminders.js`
15. `interface/style-preview.js`

These files share the page-level JavaScript scope. Do not add `type="module"`, `defer`, or reorder them without a separate refactor of their shared state and function interfaces.

## Maintenance

Keep each file in its responsibility folder and update all script paths, tests and workflow checks when moving a module. Preserve the existing loading order and run the complete browser gameplay smoke test after changes.
