# V2 implementation status

This is an incremental independent rewrite, not yet a production replacement.

## Implemented in the current branch

- Separate `rewrite-v2/` application entry point and isolated branch.
- New ES-module codebase with explicit domain, data, service, UI and test boundaries.
- Parsed and imported all 14 canonical chapter titles, 71 story sections, 141 narrative choices and all 71 section illustrations from the existing repository.
- Five main screens in the required order: Chronicle, Map, Items, Missions, Settings.
- Style 01-inspired responsive dark/gold presentation.
- Local V2-only persistence under `zeldaTravelerRewriteV2`; no legacy key is read or written.
- Campaign counter capped at 360,000; 30-day final-chapter gate; 2,000-step active-day threshold; adaptive daily and section targets.
- Isolated Activity bridge probe which reports unavailable/incompatible bridges rather than fabricating step readings.
- Reference catalog loading for quests, map nodes, shops, boss rules and item artwork.
- Initial pure functions for battle validation, battle outcomes and state validation.
- Node test suite and a branch-specific GitHub Actions workflow.

## Not yet implemented / not certified

- Full item/event acquisition mapping from every story section and chapter gate.
- Complete combat UX and all boss-specific mechanics, dungeons, keys, death/recovery and persistent pending battles.
- Working map travel costs, verified route transitions, fog-of-war and encounter lifecycle.
- Full side-quest state machine, rewards, travel budget and resume/cancel behavior.
- Location-aware shop purchase/use/sell flows and all inventory capacities/equipment upgrades.
- Authentication, account registration, Supabase repositories, cloud conflict resolution and schema migrations.
- Native Activity APK pairing, Health Connect data ingestion, duplicate-safe synchronization and real-device validation.
- Full playthrough simulation across all valid choice paths, cross-device tests and visual comparison at supported Android viewports.

## Safety boundary

Do not merge this branch into `main`, change GitHub Pages source, or point the production APK at V2 until all missing items are implemented and acceptance tests pass. Production root files, service worker, existing saves, account tokens and cloud data remain untouched.
