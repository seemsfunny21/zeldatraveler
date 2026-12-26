# Zelda Traveler v2

This directory is the isolated workspace for the v2 mobile presentation.

## Non-negotiable constraints

- The completed v1 remains unchanged and is preserved on `main`.
- The existing `backup/final` branch is the v1 restore point.
- v2 changes presentation only; game rules, story content, account behavior, persistence, integrations, and gameplay functionality must remain compatible.
- v2 is a single vertically scrolling mobile-first page.
- Layout order: Chronicle at the top, map directly below it.
- A persistent vertical rail of avatar-style navigation buttons sits on the left.
- Keep only the daily-use destinations: Chronicle, Map, Missions, and essential Settings.
- Visual direction: premium 2027 dark-fantasy UI, modern glass surfaces, layered depth, refined typography, expressive avatar/icon buttons, subtle motion, and polished active/pressed/focus states.
- Do not modify or delete existing v1 files, routes, assets, or application behavior as part of v2 work.

Implementation must be isolated under this directory unless a shared dependency is proven necessary. Any shared change requires a compatibility review to ensure v1 is unaffected.
