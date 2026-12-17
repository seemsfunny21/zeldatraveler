# Zelda Traveler — Rewrite V2

This directory contains a clean-room reimplementation of the existing Zelda Traveler application.

## Non-negotiable rules

- The existing application at the repository root remains untouched and continues to be the production version.
- V2 is developed independently in this directory and is not enabled by the root GitHub Pages entry point until it passes the acceptance gates.
- Reuse approved story text, artwork, GIFs, maps, and other existing project assets by reference where appropriate; do not duplicate large binary assets.
- Reimplement application logic instead of copying the legacy JavaScript modules.
- Preserve the established Style 01 visual language and mobile-first behavior.
- Never reset, overwrite, or migrate a real player's data during development or tests.
- Never put Supabase secrets, access tokens, or service-role credentials in browser code or this repository.
- Do not claim a feature is complete based only on static tests. Record unit, browser, full-playthrough, cloud, and real-device evidence separately.

## Scope

V2 must reproduce the existing game experience: account/guest entry, Chronicle, map, inventory, missions, settings and first-visit guidance; 14 chapters / 71 story sections; story choices; walking-step progression; daily pacing and minimum campaign duration; optional side quests; world travel; shops and rupees; equipment and item gates; hearts, fairies, combat, dungeons and bosses; death/recovery; save/restore; account-scoped cloud sync; and integration with the separately installable Activity application.

## Architecture

V2 is organized around explicit, testable boundaries:

- `app/`: application bootstrap and navigation.
- `domain/`: pure game rules, state transitions, progression, combat, inventory, quests, travel and rewards.
- `data/`: story/content catalogs, schemas, migrations and repositories.
- `services/`: step ingestion, calendar/pacing, local persistence, cloud synchronization and account session adapters.
- `ui/`: screen components and reusable Style 01 components.
- `styles/`: design tokens, layout, components and responsive rules.
- `tests/`: unit, contract, integration, browser and deterministic playthrough tests.

The domain layer must not read the DOM, localStorage, network, device APIs or Supabase directly. Side effects belong behind service/repository interfaces. State changes are explicit actions with validation and idempotency guarantees.

## Delivery gates

1. Specification and legacy behavior inventory.
2. Design system and application shell.
3. Deterministic domain engine and unit/contract tests.
4. Screens and complete local/guest playthrough.
5. Account/cloud integration with isolated test identities.
6. Activity pairing and step-sync contract tests.
7. Full campaign simulations, browser/mobile regression and real-device verification.
8. Explicit cutover only after all required gates pass.

## Status

Scaffold created from the current `main` branch. No production files, player records, account sessions, tokens or cloud data were changed.
