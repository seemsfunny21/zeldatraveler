# BUG-40 — 17/12/2026 audit: battle resource validation, map coverage and quest verification

**Audit base:** `main` at `405a58473c05ec086b40905c5cbc8048178ee05f`  
**Merged PR:** [#267](https://github.com/seemsfunny21/zeldatraveler/pull/267)  
**Scope:** optional quests, story events, map/travel destinations, battle resources, equipment, CI and regression coverage.

## Summary

The application is not yet certified end-to-end. Static inspection found a real partial-resource-consumption risk in restored encounters, an accessibility state mismatch in story choices, a whitespace-fragile cloud-travel test, and five JavaScript files omitted from the explicit CI syntax checks. Map coordinate coverage and full optional-quest playthrough remain unverified; no coordinates are to be invented.

## Findings and disposition

### BUG-40A — Battle resources could be partially consumed from a stale restored selection
- **Root cause:** `resolveEncounterInner()` deducted a Fairy before validating later selected resources. A restored selection containing a Fairy plus an unavailable Bomb/Arrow/Bee/Magic item could return early after consuming the Fairy.
- **Change on working branch:** added `encounterItemsAvailable()` to validate the entire selected item set (including item ownership and stock) before any deduction. The resolver now rejects malformed/unknown selections and only then consumes resources.
- **Regression coverage:** `tests/battle-resource-validation.test.js` covers mixed valid/invalid selections, unknown and malformed values, no mutation during validation, and validation-before-deduction ordering.
- **Status:** FIXED / MERGED in `6033d18d2985fa6b13e1288cafbbfe0be6d06ae0`. Targeted CI passed.

### BUG-40B — Story-choice aria state reported the default instead of the actual selection
- **Root cause:** `aria-pressed` was tied to `isDefault`, not the active saved choice.
- **Change on working branch:** `aria-pressed` now reflects `active`.
- **Regression coverage:** assertion added to `tests/gameplay-contracts.test.js`.
- **Status:** FIXED / MERGED in `6033d18d2985fa6b13e1288cafbbfe0be6d06ae0`. Targeted CI passed.

### BUG-40C — Cloud travel persistence test depended on exact whitespace
- **Root cause:** test regex required `function persist() {`, while production correctly used `function persist(){`. The implementation writes the local snapshot, current location and timestamp synchronously before queuing the cloud save.
- **Change on working branch:** test now accepts optional whitespace between the function signature and opening brace.
- **Status:** FIXED / MERGED in `6033d18d2985fa6b13e1288cafbbfe0be6d06ae0`. This was a test defect, not a confirmed production persistence defect.

### BUG-40D — CI syntax check omitted five JavaScript files
- **Files added to syntax validation:** `js/account/fresh-start.js`, `js/features/game-modes.js`, `js/interface/admin-demo.js`, `js/interface/new-look.js`, and `sw.js`.
- **Status:** FIXED / MERGED in `6033d18d2985fa6b13e1288cafbbfe0be6d06ae0`.

### BUG-40E — Runtime travel destinations and map pins are not one-to-one

- **Observed:** 26 configured travel destinations versus 20 runtime map nodes. The existing map nodes are explicitly regional artwork anchors, not door-level coordinates. Six destinations had no explicit map-coverage disposition.
- **Correction on current branch:** added `data/reference/map_destination_coverage_v1.json`, which accounts for all 26 destinations: 20 mapped to existing region anchors and six explicitly classified as a world selector, sub-area awaiting coordinate verification, or off-map area. It adds no coordinates and does not change the travel list or map points.
- **Existing selection correction:** PR #268's destination-alias logic and `tests/map-destination-aliases.test.js` already verify that all 93 optional quest/checklist location descriptions normalize to configured travel destinations. The new coverage test protects the 26-to-20 relationship and prevents destinations from silently disappearing from the audit.
- **Evidence:** the SNES reference map uses an 8×8 grid shared by Light and Dark Worlds and marks entrances/shops separately; the current app manifest still has zero verified screen-level features. The Flute quest uses both the Light World grove and Dark World Flute Boy stage; Zora's Domain is an off-map area reached through its waterfall entrance; Graveyard is east of Sanctuary; Magic Shop is a separate northeast-Hyrule shop.
- **Status:** DESTINATION SELECTION / COVERAGE ACCOUNTING FIXED; PRECISE PIN COORDINATES STILL OPEN. No coordinates are guessed. Exact screen/door pins for Magic Shop, Zora's Domain entrance, Haunted Grove stages, Graveyard and Pyramid Shop remain pending canonical screen-grid verification. Dark World remains a world-layer selector, not a physical pin.
- **Regression:** `tests/map-destination-coverage.test.js` checks all 26 runtime destinations have exactly one coverage entry, every existing map node resolves to its exact destination, and unverified destinations cannot contain guessed points.


### BUG-40F — Optional checklist route verification incomplete
- **Observed:** 84 unique checklist goals; 83 remain tagged `GUIDE_CROSS_CHECKED_ROUTE_COORDINATES_PENDING`. The Old Man route has a separate SNES-route status.
- **Disposition:** DEFERRED / NON-BLOCKING — all 83 remain explicitly unverified, not completed. The current runtime does not consume per-goal route-coordinate values; travel uses named destinations and fixed step goals. The map manifest has zero verified screen-level features, and the design contract defers distance adapters until canonical map geometry is verified. Do not add guessed coordinates. Reopen if a route-distance adapter is approved.
- **Existing coverage:** PR #268 and `tests/map-destination-aliases.test.js` verify all 93 optional quest/checklist location descriptions normalize to configured travel destinations. PR #277 adds explicit coverage for all 26 runtime destinations (20 region anchors + six documented no-pin cases). These checks resolve selection/accounting, not the 83 coordinate verifications.

### BUG-40G — Full optional side-quest and campaign flow not fully exercised
- **Observed:** code checks chapter and location gates and stores side-quest progress/events. Existing contract tests cover key cases (Old Man, Flute Boy, Mushroom trade, Blacksmith, Purple Chest, Super Bomb and unlock prerequisites).
- **Coverage:** PR #275 browser-tests checklist preview, start, partial progress, cancel/return, resume, completion, duplicate-start rejection, reload and reward persistence. PR #279 adds unit regressions for mission story-choice binding/cancel, mission completion and linked reward idempotence, plus event completion. Existing gameplay contracts cover Old Man, Flute Boy, Mushroom trade, Blacksmith, Purple Chest, Super Bomb and unlock prerequisites.
- **Disposition:** CLOSED AS ENGINE PATHS COVERED / NO CONFIRMED SIDE-QUEST ENGINE DEFECT. Remaining full-campaign UI variants are deferred by project policy; reopen only if a concrete story mission fails in actual gameplay.
- **Full-campaign tests:** remain deferred by design; the three full-campaign Playwright runs were skipped in focused CI.

### BUG-40H — Equipment wear
- **Observed:** Traveler's Charm wear/durability settings remain provisional and the wear path is not enabled as a proven gameplay mechanic.
- **Disposition:** NOT A CONFIRMED BUG. Keep disabled until balance/playtesting validates a defined wear rule. Do not enable by assumption.

## Verification after PR #267 merge

- **Merge commit:** `6033d18d2985fa6b13e1288cafbbfe0be6d06ae0`.
- **CI run:** [49975640083](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49975640083) — success.
- JavaScript syntax / app structure / JSON validation: PASS.
- Settings regression: 21/21 PASS.
- Unit and regression tests: 332/332 PASS.
- Browser gameplay smoke: PASS.
- Pending battle persistence browser regression: PASS.
- Full campaign playthroughs: skipped by design; still deferred.

## CI baseline at audit time

Workflow run `49902840246` on base commit `405a58473c05ec086b40905c5cbc8048178ee05f` failed one unit test (`tests/cloud-travel-conflict.test.js:53`). The assertion was whitespace-sensitive; the production local persistence order was present. The run otherwise reported 328/329 unit/regression tests, Settings 21/21, and browser smoke passed. Full campaign playthroughs were skipped.

## Safety and scope

- No localStorage, cookies, site data, account sessions, or game progress were reset.
- No production map coordinates were guessed.
- No full-campaign tests were started.
- Changes on this branch are not live until reviewed, merged and deployed.


## Follow-up — BUG-41 resolution

The Dark World Death Mountain/Turtle Rock map node now resolves through `destination_name: "Turtle Rock"`, and its shop is bound to the configured Turtle Rock travel destination. This closes the Turtle Rock-specific destination mismatch from BUG-40. Other unpinned locations and the pending route-coordinate audit remain open; no coordinates were guessed.


## Follow-up — BUG-28 pending battle dialog recovery (17/12/2026)

- **Confirmed:** main already moves the pending battle dialog to `document.body`, but account restore could render the battle while a different native modal was open. Calling `showModal()` in that state can throw; merely removing `hidden` does not open a dialog, so the encounter could remain invisible.
- **Fresh-main fix:** unhide first; defer opening while another modal is active; retry rendering on that dialog's `close` event; if `showModal()` is unavailable or rejected without another active modal, use a visible `open` fallback.
- **Regression:** browser test deliberately opens a competing native dialog, verifies the pending encounter remains unhidden, closes the blocker, and verifies the battle automatically opens. It then continues the existing restore/attack/continue checks.
- **Safety:** no battle resources, steps, account tokens or game progress are changed by the modal presentation fix.
- **Cache:** app/service-worker cache version bumped together to `20261217-battle-modal-recovery2`.
- **Initial CI finding:** syntax, Settings, browser gameplay smoke and the dedicated pending-battle browser test passed. Unit/regression reported 337/338 because `tests/pending-battle-persistence.test.js` still asserted the removed one-line `showModal()` implementation. This was a stale test expectation, not a runtime failure.
- **Correction:** updated the unit regression to assert unhide-before-open, detection of another open modal, visible fallback and retry on the competing dialog's close event.
- **PR:** [#272](https://github.com/seemsfunny21/zeldatraveler/pull/272) merged by squash as `caaa112f4bdea16446ae34fd21529f9a673ed5f8`.
- **PR CI:** [49994596561](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49994596561) — success. Syntax, Settings, unit/regression, browser gameplay smoke and pending battle persistence browser regression all passed; full campaign tests were skipped by design.
- **Main validation:** run `49994807527` is still completing browser checks at time of this note.
- **Pages deployment:** [49994805765](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49994805765) — success.
- **Status:** FIXED / MERGED / DEPLOYED. Android device verification remains separate.


- **Second CI finding:** the revised unit assertion escaped the brackets in `dialog[open]` twice, so it expected a literal backslash. Corrected the regex to match the actual selector. This is a test-only correction; production code is unchanged.


## Follow-up — BUG-43 route activity-row smoke failure (17/12/2026)

- **Initial observation:** main validation [49994807527](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49994807527) intermittently failed the synthetic Light World route-completion assertion after reload; route remained at zero progress.
- **Reproduction:** not reproduced in the subsequent main validation [49994979501](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49994979501), which passed browser gameplay smoke with no production route change.
- **Diagnostic safeguard:** PR [#274](https://github.com/seemsfunny21/zeldatraveler/pull/274) adds API/mode/reset-baseline/date/browser-error details to future failure output. Its full CI run [49996131625](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996131625) passed; merged as `7f15bbc16eac72764dcf82b5d79cd534dca016e6`.
- **Disposition:** closed as a non-reproducible CI flake, not a confirmed gameplay bug. Reopen if observed again. No production code, player step history, or route requirements were changed.


## Follow-up — optional side-quest cancellation and resume (17/12/2026)

- **Confirmed gap:** optional side quests could be started and completed, but there was no in-game action to abandon a currently active detour and return to the Chronicle. A pending story-choice detour could therefore keep the story choice in its `:pending` state.
- **Fix:** add an explicit cancel/return control for the active optional quest. It clears only the active quest pointer and, when applicable, releases the matching pending story choice so the player can choose the normal story route again.
- **Preservation:** partial quest progress and travel progress remain stored. No step ledger, walking-day marker, inventory reward, or completed-quest flag is removed or fabricated. The player can restart the same quest later and continue from the saved progress.
- **Regression coverage:** add unit coverage for cancel/no-active and pending-choice release with progress preservation, plus a browser lifecycle check for start → partial progress → cancel → resume → complete → duplicate-start rejection → reload and reward persistence.
- **Status:** FIXED / MERGED. PR #275 merged as `c5a71995b872a27f72cadc9ff70df8e274b34261`.


- **Initial browser CI finding:** the new lifecycle fixture reached the map with the automatic side-quest reminder overlay still open, so Playwright correctly refused the map-tab click. The fixture now dismisses the reminder and defers its next display before interacting with the map. This is test setup only; gameplay state is unchanged.


- **Second browser CI finding:** after the side-quest detail preview closed, the parent `mapTravelConfirmation` location explorer remained open and intercepted the Missions tab click. The fixture now explicitly cancels/closes the parent explorer after closing the detail panel, then verifies the dialog is closed before navigation. Test setup only; no gameplay state or player data changes.


- **Third browser CI finding:** navigating from the Map to Missions displays the Missions first-visit guide, which intercepted the quest-start button. The isolated browser fixture now dismisses the Missions guide before clicking the start action. Test setup only; the user-facing first-visit guide remains unchanged.


- **Fourth browser CI finding:** the Missions first-visit guide was appearing after the immediate visibility check, so the start button could still be intercepted. Replaced the one-shot checks with a shared helper that waits briefly for each tab's guide, dismisses it if present, and verifies it is hidden. This only stabilizes the isolated browser fixture; user-facing guides are unchanged.


- **Fifth browser CI finding:** rerendering the Missions list closes its disclosure panels. The cancel action was correctly rendered but remained inside a collapsed details element. The fixture now reopens the relevant mission details after each rerender before interacting with cancel/complete controls. No production UI behavior is changed.


- **Final validation:** PR CI [49997737504](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49997737504) passed syntax/structure, Settings regression, unit/regression, browser gameplay smoke and pending battle persistence. The three full campaign playthroughs were skipped by design. Main validation [49998003320](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49998003320) and Pages deployment [49998005290](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49998005290) were triggered by the merge and must finish successfully before marking DEPLOYED.
- **Android verification:** the in-app cancellation/resume flow still needs a real-device check; CI is browser automation only.


## BUG-43 reopened — browser smoke must wait for authoritative cloud restore (17/12/2026)

- Main validation [49998058178](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49998058178) and [49998262463](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49998262463) reproduced the Light World route arrival failure after a transient local completion.
- See canonical record [BUG-43.md](./BUG-43.md) and fresh-main PR [#276](https://github.com/seemsfunny21/zeldatraveler/pull/276).
- The browser fixture now waits for the account cloud-state-ready flag before mutating test state or injecting synthetic Activity rows. This distinguishes a test racing cloud restore from a production route-calculation defect.
- No live player state, real Activity data, step requirement, route coordinate or cloud record was changed.


## BUG-40E follow-up — dark map anchor geometry (17/12/2026)

- **Confirmed mismatch:** the Light World HD SVG is 1920×1744 (about 1.1009:1), the Dark World HD SVG is 2280×2280 (1:1), and the map viewport is 1.1:1 with `object-fit: contain`.
- The old Dark World anchor/fog transform (`x*1.1-5`, `y*1.21-10.5`) assumed a crop/zoom layout, which does not match the current `contain` layout. It displaced dark-world pins from the actual displayed image.
- **Correction on branch:** new pure helper `js/world/map-geometry.js` calculates the actual contained image rectangle. Dark map points are now mapped to the centered visible image bounds (x 4.545%–95.455%, y 0%–100%); Light World points remain effectively full-frame. Fog and Link marker use the same transform.
- Original map-node points are unchanged. Metadata now states they are source-image percentages and remain unverified regional anchors, not door-level coordinates.
- Regression `tests/map-geometry.test.js` verifies both aspect ratios, corner/center transforms, invalid points, helper load order, fog/anchor/Link usage, and no return to the stale hard-coded crop transform.
- **Status:** IMAGE-FIT / ANCHOR ALIGNMENT FIX IMPLEMENTED; awaiting CI. The separate exact screen/door coordinate audit remains open; no new coordinates were guessed.


## Follow-up — map destination coverage and image geometry (17/12/2026)

- **PR #277 merged:** `752d263bf49025e39ae440616cad36173acb9123`. Coverage ledger accounts for all 26 runtime destinations: 20 existing region anchors and six explicitly unpinned/world-selector/off-map/sub-area entries. PR CI [49999886197](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49999886197), main validation [50000414897](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50000414897), and Pages [50000412737](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50000412737) passed.
- **PR #278 merged:** `7164df0e28d0e0e4b90cc7663f40872ef03bc6a8`. Dark World map anchors/fog/Link marker now use the actual `object-fit:contain` content rectangle instead of the stale crop/zoom transform. Original region points remain unchanged. PR CI [50001075000](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001075000) passed syntax/structure, Settings, unit/regression, browser gameplay smoke and pending battle persistence. Main validation [50001379410](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001379410) and Pages [50001378125](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001378125) both passed for main commit `12ab4b0a3f2d8acd09346b201c90300d04841a26`.
- **Still open:** exact screen/door coordinates for the six unpinned destinations and 83 optional route goals remain unverified. The current app does not use those unverified values for step calculation; no coordinates were guessed.


## Follow-up — side-quest mission/event contracts (17/12/2026)

- **PR #279 merged:** `a3db01de2f8343fa541a42f3f7cfe16bb4a97377`.
- **CI:** [50001950921](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001950921) passed syntax/structure, Settings regression, unit/regression, browser gameplay smoke and pending battle persistence. Full campaign UI playthroughs were skipped by design.
- Unit coverage now includes story mission start binding, exact pending-choice cancellation, preservation of partial mission/travel progress, mission completion returning to the correct story branch, duplicate linked checklist reward prevention, and event completion without fabricated rewards or main-story marker changes.
- The checklist browser lifecycle remains covered by PR #275. This closes the side-quest engine-path audit; per-chapter full campaign UI runs remain deferred until a concrete issue warrants them.
