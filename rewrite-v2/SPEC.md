# Zelda Traveler V2 — Product and behavior specification

**Status:** Baseline specification for the independent rewrite  
**Reference implementation:** repository root on `main`  
**Implementation rule:** reproduce confirmed behavior and user-approved rules; do not invent rewards, branches, penalties, or gates.

## 1. Product identity and presentation

- Greek-language, mobile-first walking/story adventure inspired by the SNES-era *A Link to the Past*.
- Preserve the established Style 01 presentation: dark surfaces, restrained gold accents, compact panels, readable text and touch-friendly controls.
- Preserve the established main navigation order: **Χρονικό → Χάρτης → Αντικείμενα → Αποστολές → Ρυθμίσεις**.
- Keep the same recognizable visual assets, character artwork, item art, map imagery, intro assets and story illustrations wherever those assets are already part of this project.
- Keep first-visit guidance for the five main areas. Dialogs must be accessible, centered on mobile, and use the same visual system.
- Avoid nested gold panels, excessive scrolling, accidental auto-scroll, and controls that look interactive but do nothing.
- Preserve the current intro/logo experience and its approved timing/assets.

## 2. Campaign and story

- The campaign contains **14 chapters and 71 story sections** in the current canonical story content.
- Preserve the existing Greek story text and its order. Treat the story source as content, not executable logic.
- A section presents the story and its intended choices. Choice identifiers must be stable and distinct from the printed choice number.
- A confirmed choice is recorded once and cannot be silently duplicated or changed after commitment.
- Side-quest choices use an explicit pending → accepted/started lifecycle and must resolve to the exact side-quest ID.
- Do not invent consequences for ordinary narrative choices. Only implement rewards, flags, gates or alternate outcomes that are supported by the story, existing game design or explicit owner approval.
- The player should experience a clear one-section-at-a-time progression; do not expose future sections prematurely.

## 3. Walking progression and campaign pacing

- Walking steps are the primary progression currency and must be processed idempotently.
- The campaign target is **360,000 total steps**.
- The campaign has a **minimum duration of 30 days**; this is a minimum pacing requirement, not a hard maximum duration or a reason to block a player who needs longer.
- Initial daily target starts at **5,000 steps** and adapts to the player's actual pace so the overall campaign remains achievable and sensibly paced.
- Chapter/section gates must consider the actual configured step requirement and campaign pacing rules; never treat minimum campaign days as the total number of allowed days.
- Step ingestion must validate time ranges, timezone/day boundaries, duplicate samples, overlapping syncs, out-of-order updates and partial failures.
- Use the Europe/Athens calendar convention already used by the game unless the owner explicitly changes it.
- Repeated syncs of the same activity must never award steps twice.
- Step updates must not freeze the interface, trigger unwanted page jumps, or overwrite newer progress with stale cloud state.

## 4. Map, exploration and travel

- Preserve the existing world map, canonical destinations, map geometry and destination aliases.
- Travel must validate the destination against the canonical catalog; do not guess coordinates or accept arbitrary destination names.
- Preserve travel requirements, chapter gates, route history and recovery from cloud conflicts.
- The map may present up to four optional extra-step activities/options, each capped at 2,000 extra steps as specified by the current design.
- Optional map activities and shops must be visually distinct but remain consistent with Style 01.
- A failed or interrupted optional activity must not consume a campaign day or destroy already earned progress.

## 5. Side quests

- Side quests are optional and must not cause loss of a day when accepted, paused, cancelled or resumed.
- Preserve partial progress when a side quest is left and resumed.
- A side quest can be completed and rewarded only once.
- Side-quest state must survive reload, account restore and device changes.
- Requirements, rewards and destination gates must be explicit data contracts, not scattered string checks.
- Current canonical catalog contains 18 optional side quests according to the existing project audit; verify against current content before freezing the catalog.

## 6. Inventory, equipment and economy

- Preserve the existing item catalog, item art, descriptions, acquisition sources and unlock rules.
- Item identity must be data-driven and unambiguous. A displayed name, image, inventory ID and gameplay effect must refer to the same item.
- Equipment slots and upgrades must validate prerequisites before applying effects.
- Story/map/shop requirements must check actual ownership and required upgrades. For example, an upgrade that requires the bow must not be usable before the bow is acquired.
- Rupees, shop purchases, rewards and consumables must be atomic and idempotent.
- Never grant an item merely because a choice's prose mentions it; implement only verified rewards.

## 7. Combat, dungeons and recovery

- Preserve hearts, damage, weapons, shields, consumables, fairies, enemy encounters, dungeons, keys, boss requirements and rewards.
- Combat actions must validate all required resources before deducting any of them.
- A failed/invalid action must not partially consume hearts, rupees, items or other resources.
- Pending battles must be recoverable after reload and account restore.
- Victory, defeat, retreat, death and recovery must be explicit state transitions with a single authoritative result.
- Death/recovery behavior must follow the existing approved game rules; do not add penalties or skip days without documented rules.
- Boss victory must unlock only the correct next campaign state and must never award the same reward twice.

## 8. Accounts, persistence and cloud

- Support guest play and registered/account-linked play as the existing application does.
- Separate game state, player identity, device identity and Activity pairing identity.
- Preserve account isolation: no player's inventory, story events, battles or step totals may leak into another account.
- Local persistence must be schema-versioned and validated.
- Cloud save/restore must be account-scoped, conflict-aware and safe against stale snapshots.
- Failed cloud operations must not falsely sign the player out or erase local progress.
- Migrations must be deterministic, repeatable and non-destructive.
- Never reset production data or use a real player's data as a test fixture.

## 9. Activity application and step synchronization

- The Activity application remains a separately installable Android APK and must work independently of the Zelda web app.
- Preserve the existing Activity ↔ Zelda account/player pairing flow.
- Zelda player-session token, Zelda device token and Voltes membership token remain separate identities/credentials.
- Native secure storage and the existing Supabase account bridge must be treated as integration contracts; do not expose secrets in frontend code.
- Support Health Connect-fed activity data, retries, app restarts, offline periods and duplicate-safe synchronization.
- The game must wait for account/cloud restore readiness before applying incoming Activity rows or recalculating progression.
- Device-level verification is mandatory; passing browser mocks alone is not sufficient.

## 10. Settings and interaction quality

- Preserve the approved settings and their effects across the whole application.
- Preserve the reading preferences already approved: small font default, simple/classic font default, parchment reading background, normal line spacing default, and the available line-spacing and text-emphasis controls.
- Keep live preview behavior.
- Every visible control must have a real, testable effect.
- Maintain keyboard/screen-reader semantics, visible focus, correct pressed/selected state and adequate mobile touch targets.
- Avoid unwanted auto-scroll or scroll-to-top side effects during sync, navigation and modal transitions.

## 11. Technical architecture constraints

- Domain rules are pure functions/state transitions and do not access DOM, browser storage, network, Health Connect or Supabase directly.
- UI renders state and dispatches explicit actions; it does not independently mutate progression.
- Repositories/adapters own local storage, cloud persistence and Activity data ingestion.
- Use stable IDs and typed/validated schemas for story sections, choices, items, quests, destinations, battles and events.
- Use explicit event contracts rather than implicit function-name or display-text coupling.
- Prefer small modules with one responsibility and no shared mutable global namespace.
- All asynchronous operations need cancellation/ordering or stale-result protection where races are possible.
- Add a regression test for every bug discovered during the rewrite.

## 12. Acceptance criteria

V2 is not considered a replacement for the existing game until all applicable gates pass:

1. Content parity: all 14 chapters / 71 sections and canonical content/assets are present.
2. Feature parity: all screens and gameplay systems listed above work.
3. Deterministic unit and contract tests cover state transitions, step accounting, gates, rewards, combat, quests, inventory and migrations.
4. Browser tests cover guest and account entry, all five main tabs, story choice, travel, item pickup, shop, side quest, battle, reload and restore.
5. Automated simulations complete the campaign using multiple valid choice/quest paths without dead ends, duplicate rewards or lost progress.
6. Cloud tests cover two accounts, two devices, offline recovery and stale-save conflicts using isolated test identities.
7. Activity pairing and sync are verified on a real Android device with Health Connect permissions and app restarts.
8. Mobile visual comparison confirms Style 01 parity at supported viewport sizes.
9. No unresolved critical/high-severity issue remains; all exceptions are explicitly documented.
10. Production cutover is a separate, reversible decision. Until then, the current root application remains unchanged and usable.

## 13. Evidence and bug tracking

Every issue records: reproducible scenario, expected/actual behavior, root cause, fix, regression test, browser/device evidence, commit and deployment state. A passing unit test alone does not close a runtime or device issue.

The current root-level `bug/README.md`, `bug/PROGRESS_AND_NO_REPEAT.md`, `bug/FIXED_AND_MERGED.md`, and `GAMEPLAY_FIX_BACKLOG.md` are reference material. Re-check their dates and branch status before relying on any individual status; old branch notes are not automatically current truth.
