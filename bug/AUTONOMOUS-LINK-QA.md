# Autonomous Link QA Player

**Status:** IMPLEMENTATION IN PROGRESS — runner syntax fix committed; end-to-end verification pending  
**Recorded:** 2026-12-17  
**Base reviewed:** `main` at `017c63c49dccad169a7181909a5ce7fde3c0d055`

## Purpose

Create a dedicated autonomous QA player named **Link** that exercises the Zelda Traveler application through its real browser UI. The purpose is to verify campaign progression, optional side quests, daily bonuses, overlays/dialogs, touch targets, responsive layout and persistence, while producing a replayable diagnostic log.

This is a test harness, not a production gameplay bot and not a replacement for the user's real account.

## Non-negotiable isolation and safety

- Use a dedicated synthetic QA player/cloud fixture (for example, `link-autonomous-qa`) with an isolated browser context and isolated mocked/test backend.
- Never sign in as, mutate, or upload synthetic progress to the user's real player account or the production Supabase project.
- Never write synthetic steps into real Health Connect, Activity APK history, Strava, or a real player's step ledger.
- Do not reset, clear, overwrite, or migrate the user's cookies, localStorage, tokens, cloud snapshot, steps, history, or game progress.
- Do not bypass production chapter, item, story-choice, battle, side-quest, daily, or 30-day/360,000-step gates in the UI test. The harness may advance a virtual test clock and provide synthetic step rows only inside its isolated QA fixture.
- Use the actual UI controls for navigation, choices, side-quest start/completion, map travel, shop interactions, dialog confirmation and battle actions. Do not mark gameplay as passed by directly assigning production state variables.
- Keep production gameplay rules and reward amounts unchanged. The requested daily extra-step target is the existing 2,000-step ceiling above the configured daily goal; preserve the game's own milestone/reward logic.

## Autonomous player behavior

1. Read the visible UI and current accessible game state to determine the next legal action.
2. Select every available optional side quest in turn, respecting its actual chapter, location, item and single-active-quest requirements. Complete it through the UI before selecting another.
3. For each virtual test day, feed the QA fixture the maximum supported daily step total: the configured daily goal plus the existing 2,000 extra steps. Verify all existing extra-step milestones and rewards exactly once.
4. Advance story choices through their visible buttons and confirmation dialogs. Record the chosen option and the resulting scene.
5. Handle map travel, encounters, battles, recovery, inventory and shop flows using visible controls. If a control is disabled or absent, log the blocker instead of forcing the state.
6. Continue until campaign completion or a reproducible blocker/iteration safety limit is reached. Resume after reload from the isolated QA snapshot.

## Required diagnostics

Write a timestamped JSONL event log and a concise run summary. Each event should include, where available:

- run ID, virtual date, action sequence number and elapsed time;
- current chapter, scene ID/title, tab, map world/location, active side quest and visible step/goal values;
- action type, semantic locator, accessible name, DOM tag/id/classes, target bounding box and viewport dimensions;
- pointer coordinates and whether the target received the click;
- before/after URL, tab, dialog/overlay state and visible scene fingerprint;
- all open dialogs, visible overlays, their bounding boxes, z-index, visibility and hit-test result at the intended tap point;
- console errors, uncaught page errors, failed requests, relevant API action/status and timeout details;
- screenshot path on every error, timeout, unexpected navigation, blocked action and periodic checkpoints;
- state checkpoint hash and whether the expected story/quest/day progression occurred.

Capture DOM geometry and hit testing before and after each interaction. This is required to identify invisible modal backdrops, off-screen buttons, overlapping layers, wrong coordinates and controls that receive no pointer event.

Logs must contain no passwords, bearer tokens, session cookies, authorization headers, raw secrets or unnecessary personal data. Use the synthetic QA identity only. Preserve the log and screenshots as a downloadable CI artifact with bounded retention.

## Acceptance criteria

- The run uses an isolated synthetic QA identity and cannot write to the real player's account.
- Link reaches the campaign ending through the actual UI, with all applicable chapter/day/step gates honored by the test fixture rather than bypassed.
- Every available side quest is discovered, selected and completed or recorded with a precise unmet prerequisite/blocker.
- Each virtual day reaches the configured goal plus 2,000 extra steps in the fixture; daily rewards are idempotent on repeated sync/reload.
- Every UI action is logged with target geometry and result.
- Hidden/open dialogs, overlays, off-screen elements, pointer interception, layout overflow, console errors and failed network requests are reported.
- Reload/resume and cloud restore are exercised without touching production data.
- The run ends with a machine-readable PASS/FAIL summary and an artifact containing logs/screenshots.
- CI tests pass before merge; a separate Android WebView/device run remains necessary for device-specific touch behavior.

## Existing implementation findings

- `tests/playthrough-ui.mjs` already drives a browser UI but simulates progress by directly assigning internal state, including `storySceneSteps`, `campaignStartDate`, and walking dates. It is useful regression coverage, but it does not satisfy this autonomous-player requirement.
- `tests/browser-smoke.mjs` has a mocked cloud player and side-quest lifecycle coverage. It is a useful starting point for the isolated fixture.
- `js/features/daily-bonus.js` already caps displayed extra-step progress at 2,000 and processes 1,000/1,500/2,000 milestones. The harness must use this existing behavior, not invent new rewards.
- `js/inventory/quests-inventory.js` enforces side-quest chapter/location/prerequisite checks and only one active side quest at a time. The agent must respect these constraints.
- `js/core/story-engine.js` requires story choices to be committed through the confirmation dialog; the harness must click and confirm through the UI.

## Implementation status

Initial runner and workflow implementation are in PR #280. Pull-request CI runs the autonomous runner and uploads the diagnostics artifact. Do not treat the feature as complete until that run reaches the campaign ending and the artifact is reviewed.

- [x] Requirement and safety specification recorded.
- [x] Dedicated autonomous Playwright runner (initial implementation in `tests/autonomous-link.mjs`).
- [x] UI-driven side-quest category expansion and visible start/complete loop (end-to-end verification pending).
- [x] Virtual-day fixture returning the current adaptive goal + 2,000 steps through the intercepted `zeldaPlayerSteps` API; campaign/reward assertions still pending.
- [ ] Story/battle/travel UI progression and reload recovery.
- [x] Per-action JSONL diagnostics, geometry/hit-test capture and screenshots (hidden overlays included).
- [x] CI artifact upload configured with 14-day retention (now also uploads on failed pull-request runs).
- [ ] Full campaign run and review of all findings (runner must pass on CI).

## CI finding — 2026-12-17

- Initial CI run `50012737877` failed in `tests/autonomous-link.mjs` because a literal escaped `\\n` was inserted between the step-sync block and the story-choice confirmation locator. The 351 unit/regression tests, browser gameplay smoke test and battle-persistence browser test all passed before the runner was invoked.
- Corrected the literal escape to a real source newline in commit `ce5b41c4b19758c03f8d280101fb7567841f8077`.
- The next CI run must verify syntax and execute the runner. Do not mark campaign, side-quest or layout acceptance as passed until its summary and screenshots are reviewed.
- [ ] Separate Android WebView/device verification.

Do not mark this task complete based on unit tests or the existing simulated playthrough. Completion requires the acceptance criteria above and a real browser run with retained evidence.


## Autonomous runner blocker — 2026-12-17

- First executable run after the syntax fix reached the UI but stopped at Chapter 1 / Scene 1 with `no-legal-visible-action`; there were no uncaught page errors or console errors. The run did not reach gameplay acceptance.
- Root cause found in the step allocator: `applyPendingZeldaActivitySteps()` ignores rows earlier than `campaignStartDate`. The QA browser had a virtual clock 59 days in the past, but the synthetic player had no matching campaign start date, so the normal allocator initialized it to the first-open date and discarded the intended history.
- Fixed the isolated fixture to seed only the synthetic player's `zeldaTravelerCampaignStartDate` to its first virtual day. This does not assign story/quest progress or touch any real player.
- The first failed run also exposed that the diagnostics upload step was restricted to manual workflow_dispatch. Updated it to upload artifacts on pull_request runs too, including failures.
- Added explicit expansion of native side-quest `details` categories before selecting visible enabled actions, exact tap-point/hit-target capture, viewport overflow/intercepted-center reporting, screenshots for blocked actions, daily goal + 2,000 audit, and post-campaign side-quest acceptance checks.
- Next CI run must confirm the new fixture now feeds the production allocator and review the uploaded JSONL/screenshots before claiming success.


## Welcome overlay blocker — 2026-12-17

- Review of the initial DOM flow found a second concrete blocker: the runner treated `#welcomeDontShowAgain` (a checkbox) as a dismiss action. Clicking it only toggles the checkbox; it does not close the welcome overlay, so the overlay intercepted all gameplay and navigation taps.
- Corrected the runner to activate the actual `#welcomeContinueBtn` button. The normal first-visit guide is then dismissed through its own `.zt-first-visit-close` control.
- The synthetic campaign-start-date alignment remains required so that intercepted historical step rows are accepted by the normal step allocator after the welcome overlay is dismissed.


## Confirmed tap blocker — zero-box native reward modal — 2026-12-17

- The mobile runner's open-dialog audit confirmed `dailyRewardDialog` was `open`, `display:block`, `visibility:visible`, but had a **0×0 bounding box**. Its native modal backdrop remained in the top layer and intercepted every pointer/touch action; `document.elementsFromPoint` returned only `HTML` despite normal `pointer-events:auto` styles and no inert ancestors.
- This is the actual blocker behind the first-visit guide and navigation taps. It is not a missing button selector and not a CSS pointer-events rule.
- Fixed `js/features/daily-bonus.js`: reward notices now wait until the app shell and first-load overlays are ready; an already-open zero-box reward dialog is closed; a newly opened dialog is immediately checked and closed if it has no box; closing the welcome/first-visit overlay retries the queued notice.
- Added a browser regression for queued reward notices during startup and explicit runner failure diagnostics for any zero-sized open native dialog.
- The next CI run must verify the guide receives a real tap, the reward dialog opens only with a non-zero box, and the full campaign can continue.


## Stable synthetic calendar / reload — 2026-12-17

- Do not use Playwright's frozen browser clock for this mobile runner: it interferes with real pointer/touch hit-testing.
- The QA-only `autonomousQA=1` branch in `zeldaLocalDate()` now reads the isolated campaign start date and a localStorage day offset. Browser timers and touch events remain real.
- The offset is persisted in the isolated QA browser and the runner re-exposes its day-advance action after reload. The reload checkpoint asserts the synthetic calendar date and cloud-restored game state both survive.
- The QA date branch is inactive without the explicit test query flag. It does not change ordinary player dates.
- A runner fixture scope error (campaign start declared inside the request-instrumentation helper) was corrected; the start date is now shared by the test runner and fixture.


## CI run 50020291840 — 2026-12-17 09:27 UTC (diagnostic review)

- Commit under test: `1c48a941277999bbab3749a1a620e3d768424f1e`.
- Static validation and all 351 unit/regression tests passed.
- Battle persistence browser regression passed (spawn, item selection, close, Escape, cloud restore, attack, continue).
- Browser gameplay smoke failed in `verifyDailyRewardModalStartup()` at line 91: after dismissing the first-visit guide, the queued reward modal did not become open and hit-testable within 5 seconds. This is a distinct unresolved startup-notice lifecycle regression; do not weaken the assertion or silently skip it.
- Autonomous Link runner reached Chapter 1, scene 5 (Ball and Chain Trooper), after 189 logged actions. It did not complete the boss encounter or campaign. The daily-step fixture audit passed for all 20 virtual days: every day matched that day's adaptive goal + exactly 2,000 steps. No page errors or console errors were reported.
- The runner repeatedly clicked `#bossPopupFightBtn` (visible label: «ΕΠΙΘΕΣΗ (Έτοιμος!)»), but the boss encounter popup remained open and the game state did not change. The 10-action no-progress guard correctly stopped the run. The screenshot `00184-no-game-progress.png` confirms the boss popup is still displayed; the battle action path / touch activation must be traced and fixed, not bypassed by writing game state.
- Responsive audit found no horizontal overflow at 360, 390, 768 or 1280 px. It did report one off-viewport control and eight intercepted control centers at each viewport; inspect the full diagnostics to distinguish expected background/navigation elements under the open modal from genuine defects.
- Diagnostics artifact uploaded successfully: [autonomous-link-qa-50020291840](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50020291840/artifacts/17099407332), 28 files, 14-day retention.
- The workflow is correctly failing; PR #280 remains open and unmerged. Do not merge or deploy until both browser smoke and autonomous Link pass and the screenshots/diagnostics have been reviewed.

### Next investigation order

1. Trace the exact `bossPopupFightBtn` listener, rotated dialog touch/pointer handling, and resulting battle modal/state transitions. Add a focused browser regression that verifies the visible «ΕΠΙΘΕΣΗ» action actually enters the battle and can finish it using visible controls.
2. Trace the queued reward notice lifecycle from `queueRewardNotice()` through first-visit dismissal. Ensure the queued notice is retried after every blocking startup overlay closes, and add a regression for the exact sequence in `verifyDailyRewardModalStartup()`.
3. Re-run the focused regressions, then the full CI workflow. Preserve this failure report and append the next run rather than replacing it.


## Follow-up fixes committed — 2026-12-17

The diagnostics above identified two concrete event-lifecycle gaps; fixes have been committed to the same PR branch:

- `e439636` / `efc9bd7` / `e330cc6`: first-visit guide and welcome dismissal now dispatch explicit lifecycle events, and the daily reward queue retries when either startup overlay closes. This addresses the exact test sequence that previously left a queued notice unopened. Verification is pending in the next CI run.
- `f514f38`: added a document-capture `touchend` fallback for the rotated boss popup's «ΕΠΙΘΕΣΗ» button, alongside the existing click and pointerup handlers. This is guarded by the same one-shot activation flag, so the touchend/pointerup/click sequence cannot trigger the action more than once. Verification is pending in the next CI run.
- No campaign progress, reward values, account records, real step history, or production backend data were modified by these fixes.
- Keep the 10-action no-progress guard. Do not remove it to make the autonomous runner appear to pass.


## CI run 50021640041 — confirmed root cause and diagnostic follow-up

- Head tested: `e7af9984b54d5a9acb9d38bb76215daddde1fc97`.
- All 351 unit/regression tests passed; battle persistence browser regression passed.
- Browser smoke again timed out in `verifyDailyRewardModalStartup()` waiting for the queued daily reward modal after the first-visit guide was dismissed. The exact runtime blocker was not yet captured, so this is not marked fixed.
- Autonomous Link again stopped at Chapter 1 / scene 5 after 194 actions. Review of `chooseNextAction()` identified a test-runner defect: it checked the underlying `#bossFightBtn` before the visible native-modal CTA `#bossPopupFightBtn`. The underlying button can report visible/enabled while the modal owns the top layer, so the runner repeatedly attempted an obscured control and never activated the popup action.
- Corrected runner action priority in commit `254c6b5`: activate the visible popup CTA first; only use the underlying fight button after the popup is closed. This is a QA runner correction, not a production gameplay workaround.
- Added explicit runtime-state diagnostics to the browser smoke test in commit `822239d` to capture queue contents, remaining overlays, welcome/loading state, app-shell geometry, reward-dialog geometry, and module readiness immediately after guide dismissal.
- Next: use the new CI output to fix the remaining reward-modal lifecycle cause; verify popup action actually transitions to the battle panel, then continue the campaign. Do not remove assertions or the no-progress guard.
- Diagnostics artifact for this run: [autonomous-link-qa-50021640041](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50021640041/artifacts/17101000493).


## CI runs 50023497757 / 50023472665 — follow-up diagnostics

- Both runs still fail; the 351 unit/regression tests and battle-persistence browser test pass.
- Browser smoke logs the startup state after the first-visit guide is dismissed. In run `50023497757`, the reward queue contains `["QA reward notice"]`, all first-visit overlays and the welcome overlay are closed, the app shell is visible (390×766), loading is false, and `ZeldaDailyBonus` is ready — but `dailyRewardDialog.open` remains false. This narrows the defect to the reward-notice retry/open path, not a missing queue or a still-visible startup overlay.
- The previous `stylePreviewReady` diagnostic checked the wrong global name. The actual API is `setZeldaStylePreviewAccess`; corrected the diagnostic and added a probe that records whether the guide-close event fires and whether `HTMLDialogElement.showModal()` is called, including any exception and resulting geometry. Commit: `c24b4ed25cd0b8be67da8a21c2be5b07119b2755`.
- The autonomous runner confirms it taps the intended `#bossPopupFightBtn` (tap point hit test succeeds). The action closes/navigates into the Missions tab, where the first-visit Missions guide appears. After dismissing that guide, the underlying `#bossFightBtn` is reported as an unusually transformed 46×637 px target; tapping its center does not enter the battle. The run then stalls at Chapter 1 / scene 5. This is now a production UI transition / transformed battle-control issue to trace, not the previous runner selector-priority issue.
- All 20 synthetic days still pass the goal +2,000 audit. No page errors or console errors. The runner correctly remains BLOCKED; campaign and side-quest acceptance are not passed.
- Artifact: [autonomous-link-qa-50023497757](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50023497757/artifacts/17100198042).
- Next: use the new modal probe output to isolate why the queued reward modal is not opened; inspect the Missions-tab boss panel's transform and handler path after the popup CTA; add focused regressions for both. Do not remove the no-progress guard or weaken the smoke assertion.
- PR #280 remains open and unmerged; nothing is deployed.


## 2026-12-17 — recurring GitHub failure, root causes isolated

- Latest CI run [50024396807](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50024396807) still fails in two browser checks. All 351 unit/regression tests pass; battle-persistence browser test passes.
- **Daily reward modal root cause:** `#dailyRewardDialog` was physically nested inside `#tab-map`. The app starts on another tab, so the dialog's ancestor is `display:none` when reward notices are queued. Calling native `showModal()` moved it to the top layer but it still measured 0×0; the invisible backdrop could intercept all taps. This is the same failure family as BUG-33, but the prior loading-class guard did not cover hidden-tab ancestry. Fix: reparent the global reward dialog directly under `document.body` at daily-bonus module initialization, and give the open dialog an explicit fixed, centered, measurable layout.
- **Boss CTA root cause narrowed:** the autonomous runner sees `#bossFightBtn` as a narrow vertical 46×637 px target after the popup closes and the Missions guide is dismissed. Fix: explicitly lay out the boss action row as a wrapping flex row and constrain each CTA to a normal horizontal, auto-height touch target. This does not bypass any boss prerequisites or battle logic.
- Added a regression assertion for both structural/layout fixes. The active production Link account was checked read-only: it is active and has recent player-session requests returning HTTP 200, but there are currently no daily-step rows or paired Activity-device record in Supabase. No real player state or steps were modified. The CI runner remains isolated from that account.
- Next: run CI. Require the startup reward dialog to have a non-zero box and remain open; require the autonomous runner to hit the boss CTA and enter the actual battle panel. Do not merge until the full suite and campaign checks pass.


## Regression-test harness correction — 2026-12-17

- The first CI attempt after the modal/boss CSS fixes failed in the newly added static regression test, not in application syntax: the test file is CommonJS and the appended test initially used `import.meta.url` / dynamic module loading. Replaced that with the existing `read()` helper and corrected the CSS assertion to match declaration order.
- Runs [50026667884](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50026667884) and [50026685347](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50026685347) were started before this harness correction; their failures are not accepted as verification of the final code.
- Harness correction commits: `019ba71a699a855a4cb04ab99f98419dac8c37bf` and `a37f0c6be47e566f6fdb4ff32f9273592cc03d20`.
- A fresh CI run on the latest head is required. Do not infer the modal or boss fixes pass until the browser and autonomous tests complete.


## Production account log correlation — 2026-12-17

- Read-only Supabase check confirms the real Link account is active. Its latest player session was created at 06:12 UTC and subsequent `zelda-account` POST requests around 08:55–08:58 UTC returned HTTP 200 (including the latest requests).
- Four HTTP 401 responses occurred at 06:09–06:10 UTC, before the successful player session was created. These are consistent with the earlier unauthenticated/expired-token attempts; no later 401 was found in the inspected 24-hour window.
- One HTTP 409 occurred on 2026-12-16 19:54 UTC. The Edge Function returns 409 when `expectedVersion` no longer matches the cloud game-state version (optimistic concurrency). It is not a server exception; the client should restore the authoritative snapshot rather than overwrite it. Keep this as a separate concurrency item for verification.
- No Supabase function-runtime errors or Postgres ERROR entries were returned in the inspected window. The production account currently has no rows in `zelda_player_daily_steps` and no paired `zelda_activity_devices` row, so the current CI blocker is not being caused by real synced step rows. Do not insert synthetic data into the real account.


## Autonomous runner follow-up — visible reward notice during story confirmation

- Run [50026685347](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50026685347) confirms the daily reward modal fix: after guide dismissal, `dailyRewardDialog` opened at 358.8×156 px and the browser smoke reported: “no invisible top-layer dialog blocks first-visit taps.” The battle-persistence browser test also passed.
- The autonomous runner then synced the two synthetic days and legitimately opened the queued reward notice while a story-choice confirmation was already visible. The modal correctly intercepted the confirmation tap; the runner's overlay-dismiss pass was only before sync, not after sync. This is a runner ordering omission, not a production click-handler failure.
- Fix: run the existing `closeNonGameplayOverlays()` routine again immediately after the synthetic step refresh and before selecting any gameplay action. It dismisses only visible UI notices via their actual close buttons; it does not skip or fake story choices.
- The same run's responsive audit showed no horizontal overflow and only two off-viewport controls (story image/reader control due scroll position), rather than the earlier dozens caused by the hidden modal.
- Next: verify the runner clears the visible reward notice and reaches the story-choice confirmation; then continue into the actual boss encounter and optional quests.


## Verification after hidden-tab modal fix — run 50027058384

- Settings regressions: success.
- Unit/regression suite: success.
- Browser gameplay smoke: success.
- Pending battle persistence browser regression: success.
- Autonomous runner: still BLOCKED by the visible queued reward modal because this run predates the post-sync overlay-dismiss fix (`d6e7e5d`). This confirms the production modal fix is working and isolates the remaining failure to the runner action order.
- Latest runner-order fix is being checked separately in run [50027293492](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50027293492).


## 2026-12-17 — boss encounter modal intercepted by a queued reward close button

- Run [50027293492](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50027293492) passed JavaScript/app validation, Settings regressions, all 352 unit/regression tests, browser gameplay smoke, and battle-persistence browser regression. The autonomous player correctly progressed through 156 actions to Chapter 1 / scene 5, **“Η Αναμέτρηση με τον Δεσμοφύλακα και η Απόδραση στο Ιερό”**, with no page errors or console errors, then reported `no-legal-visible-action`.
- Artifact [autonomous-link-qa-50027293492](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50027293492/artifacts/17103505437), screenshot `00148-failed-dismiss-overlay.png`, shows the real boss encounter dialog open. The runner tried to tap `#dailyRewardCloseBtn` because Playwright still reported that underlying button visible, but the boss dialog owns the native modal top layer and intercepted the tap. This is a runner ordering bug; the production boss popup is visibly rendered and its own fight/preparation/close controls are present.
- Fix in commit `562a5c9`: `chooseNextAction()` now detects and activates the actual `#bossPopupFightBtn` before calling `closeNonGameplayOverlays()`. This preserves the real gameplay choice and prevents a queued reward notice behind the boss dialog from being mistaken for the topmost actionable overlay.
- Added a static regression test in commit `d76b615` to enforce that ordering. The runner does not bypass the boss, force a win, or alter any production account data.
- The 352 tests, browser smoke and battle persistence have passed on the pre-fix run; this new ordering fix still requires a fresh CI run, followed by all three full campaign routes. PR #280 remains open/unmerged and nothing is deployed.


## 2026-12-17 — boss intro and daily reward native dialogs stacked

- Run [50028992469](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50028992469) passed all 353 unit/regression tests, browser gameplay smoke, and battle-persistence browser regression, but the autonomous runner stopped at Chapter 1 / scene 5 after 156 actions.
- Artifact [autonomous-link-qa-50028992469](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50028992469/artifacts/17104655342) shows two native dialogs open together: `bossEncounterPopup` is the top-layer modal, while `dailyRewardDialog` remains open underneath. The runner tried to tap `#dailyRewardCloseBtn`; Playwright reported that content inside `bossEncounterPopup` intercepted the pointer. No page or console errors occurred.
- Root cause: the prior guard looked for `#bossPopupFightBtn`, which is not present in this boss-intro variant. The actual visible intro controls are `#bossPopupPrepBtn` and `#bossPopupCloseBtn`. The correct legal progression is to close the intro with its own visible close button, then dismiss the now-topmost reward notice, and then proceed to the actual boss fight from Missions. This does not bypass the encounter or alter game progress.
- Fix: autonomous runner now detects `#bossEncounterPopup[open]` and handles its own close/preparation controls before any underlying reward notice. Added regression assertion for this exact modal-stacking order.
- CI run [50028992469](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50028992469) results: 353/353 tests pass; browser smoke pass; battle persistence pass; autonomous campaign blocked at boss intro. Fresh CI required for this fix. PR #280 remains open/unmerged; nothing deployed.


## 2026-12-17 — boss intro appears during step sync (second modal-order regression)

- Run [50029807527](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50029807527) again passed 353/353 unit/regression tests, browser gameplay smoke and battle-persistence, but the autonomous runner remained blocked at Chapter 1 / scene 5 after 156 actions.
- Artifact [autonomous-link-qa-50029807527](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50029807527/artifacts/17103597362), screenshot `00148-failed-dismiss-overlay.png`, proves the boss intro was already open when synthetic step sync completed, alongside the daily reward dialog. The top-layer boss dialog intercepted the reward's `#dailyRewardCloseBtn` tap. Its visible legal controls include `#bossPopupFightBtn` (attack/continue to Missions), `#bossPopupPrepBtn`, and `#bossPopupCloseBtn`.
- Root cause of the repeated failure: the previous fix checked and handled the boss dialog only **before** the synthetic step sync. The sync itself can create the boss encounter popup; immediately afterward the runner went straight to dismissing the queued reward and never re-checked the newly opened top-layer gameplay dialog. Thus the previous CI did not exercise the intended branch.
- Fix: after sync, explicitly detect `#bossEncounterPopup[open]` and activate its actual attack/continue CTA before dismissing the reward notice. The CTA closes the intro and opens Missions; the actual boss fight remains a separate legal action. Added regression assertion for the post-sync ordering.
- No production account or game progress was changed. Run 50029807527 is a genuine autonomous-runner failure, not a pass. Fresh CI is required; PR #280 remains open/unmerged and nothing is deployed.


## 2026-12-17 — regression assertion escaped CSS selector incorrectly

- CI run [50030441283](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50030441283) passed JavaScript/app validation and browser gameplay smoke, and proceeded to the battle-persistence and autonomous Link browser stages. The Settings regression and full unit/regression steps failed.
- Inspection isolated a test-only defect in `tests/admin-demo.test.js`: the regular expressions for the open boss dialog selector were double-escaped (`\\\\[open\\\\]`), so they expected literal backslashes rather than the actual `[open]` selector in `tests/autonomous-link.mjs`. Reproduced locally: the old expression did not match the source; the correctly escaped expression does.
- Corrected both pre-sync and post-sync boss selector assertions in commit `0b6a51aedf55af2cc04e72e513bcdc8cc0986490`. No production gameplay code or player data was changed by this correction.
- Fresh CI is required to verify the corrected tests and continue the autonomous campaign run. Do not treat run 50030441283 as a pass; PR #280 remains open/unmerged pending all acceptance checks.


## 2026-12-17 — daily reward dialog remained above first-visit guide after boss CTA

- Run [50030441283](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50030441283) passed JavaScript/app validation, browser gameplay smoke and battle-persistence browser regression. The autonomous runner progressed through 163 actions and reached Chapter 1 / scene 5 with 96,550 / 360,000 campaign steps; all 11 synthetic days passed the adaptive goal + 2,000-step audit. No page errors or console errors occurred.
- The artifact screenshot `00155-failed-dismiss-overlay.png` and JSONL sequences 149–157 show the runner correctly activated `#bossPopupFightBtn`, which closed the boss intro and opened Missions. A queued `dailyRewardDialog` then became the topmost native dialog while the first-visit guide remained underneath. The overlay helper incorrectly tried `.zt-first-visit-close` first; the reward dialog intercepted the click. This is a distinct, reproducible overlay-ordering defect after the boss CTA.
- Fix in commit `7ac7395`: prioritize `#dailyRewardCloseBtn` / `#dailyRewardDismiss` before the first-visit guide in the overlay candidate order. Added a regression assertion in commit `83e4672` to prevent reversing that order.
- The same run exposed a test-only double-escaping defect in the boss dialog selector assertions. Corrected in commit `0b6a51a`; both selector regexes now match the literal `[open]` selector.
- No production player, account, step history or game progress was touched. Fresh CI must verify both fixes and the full autonomous campaign; PR #280 remains open/unmerged and nothing is deployed.


## 2026-12-17 — stale assertion and autonomous runner trapped in Missions sync loop

- CI run [50030960561](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50030960561) passed app/JS validation, browser gameplay smoke and battle-persistence browser regression. Settings + unit suites each failed one identical test: `autonomous runner prioritizes the real boss modal over reward notices behind it`. The test still expected the old capitalized comment `Closing this intro does not skip the boss`; current runner comment uses `does not skip the boss: the actual fight remains available in Missions`. Corrected the assertion in commit `51e141f` (test-only).
- Autonomous artifact [17105440493](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50030960561/artifacts/17105440493), JSONL sequences 204–296 and screenshot `00290-no-game-progress.png`, show no page/console errors and valid synthetic daily step audit for all 20 dates. Link remained at Chapter 1 scene 5, with Missions active and 183,650 / 360,000 campaign steps. After expanding all side-quest categories, the runner kept activating the always-visible generic activity-sync control rather than returning to Chronicle. This consumed the 10-action no-progress guard; it was a runner action-priority defect, not evidence that the game or real account was stuck.
- Fixed action priority in commit `121259d`: when Missions has no active/startable side quest, return to Chronicle before invoking generic sync. Added a regression assertion in commit `666b4f4`. Existing no-progress guard remains intact; no progress was fabricated and no production game code/data changed.
- Previous stale comment assertion fixed in `51e141f`. Fresh CI must verify the combined fixes and resume the full campaign. PR #280 remains open/unmerged; nothing deployed.


## 2026-12-17 follow-up: side-quest expansion starved gameplay
- CI run 50032021109 confirmed the prior navigation fix was not reached: the runner expanded one category on every pass while also requesting a synthetic sync first. The no-progress guard stopped the run at 295 actions / Chapter 1 scene 5.
- The previous regression assertion also had a false positive: it compared the Chronicle click with the first sync-button click in the entire function, including the active-quest branch. It failed despite the final fallback being ordered correctly.
- Fix: synthetic step sync is now requested only while a side quest is active or after the runner has exhausted actionable story/side-quest controls and returned to the Chronicle. A visible side-quest start is selected before expanding another category.
- Regression assertions now scope the Chronicle-before-sync rule to the final fallback and separately require active quests to sync.
- No production game code, real player account, Health Connect data, or real game progress changed. Fresh CI is required to verify full-campaign completion.


## CI run 50033029294 — daily reward race and stale regression assertion
- The autonomous runner advanced the virtual date before every UI action. The normal step allocator then asynchronously queued the 2,000-step daily reward after the runner's initial overlay check. Evidence: action 31 attempted to tap `#storySceneImage`, but Playwright reported that the open `#dailyRewardDialog` intercepted pointer events; no page/console errors were present.
- Fix: after each virtual-day advance, wait for the allocator/reward queue to settle, preserve boss-modal priority, and explicitly dismiss the queued daily reward before attempting the next story/quest action. The normal reward UI and game progression are still exercised; no reward or gameplay gate is bypassed.
- The same CI run exposed a stale test expecting `bossPopupAfterSync` inside `chooseNextAction`, although sync handling had correctly been refactored into `syncQaSteps`. Updated the regression to inspect the helper actually responsible for handling a boss popup generated by sync.
- Daily step audit passed for the first synthetic day (adaptive goal + exactly 2,000). Campaign remained at Chapter 1 / Scene 1 because the reward modal intercepted the next scene tap. No production account or real progress was touched.
- PR #280 remains open/unmerged. Re-run all CI suites and inspect the next autonomous artifact before claiming acceptance.


## CI run 50033675842 — reward queued after the post-sync overlay check
- The run passed syntax/app validation, Settings regression, unit/regression, browser gameplay smoke, and pending-battle persistence. The autonomous runner still blocked at Chapter 1 / Scene 1 after the first synthetic day; the daily-step audit was valid (6,200 goal + exactly 2,000 extra steps).
- Artifact 17105906615, JSONL sequences 27–32 and screenshot `00031-failed-story-scene-image.png`, show the step-sync hook returned, then the asynchronous daily reward queue opened `#dailyRewardDialog`. The runner immediately tapped `#storySceneImage`; the native reward dialog intercepted the pointer. No page errors or console errors occurred. The previous 600 ms wait after virtual date advance did not cover this later queue timing.
- Fix in commit `7587ce5`: after the final synthetic sync fallback, wait for the reward queue to settle and drain the normal non-gameplay overlays again before tapping the story scene. The helper still gives boss encounters priority; no gameplay gate, reward, or player state is bypassed.
- This is a QA-runner timing correction only. No production player, account, step history, Health Connect data, or real game progress was touched. Fresh CI must verify the fix and resume the full campaign. PR #280 remains open/unmerged; nothing is deployed.


## CI run 50034278971 — reward dialog can arrive immediately before a boss/story tap
- The run passed all static, Settings, unit/regression, browser gameplay smoke, and pending-battle persistence checks. The autonomous runner progressed to Chapter 1 / Scene 5 (the jailer encounter), then blocked. No page errors or console errors occurred; the first synthetic day and reward audit were valid.
- Artifact 17106217800, JSONL sequences 159–164, shows a new daily reward dialog appeared after the virtual day advanced and immediately before the runner tapped `#bossFightBtn`. The open native dialog intercepted the boss button. This is a separate timing window from the earlier sync-to-story race: the reward can arrive between the loop overlay sweep and an individual gameplay tap.
- Fix in commit `89c3040`: the shared Playwright click helper now checks for an open daily-reward dialog immediately before any gameplay/UI tap, acknowledges it through the real visible close button, waits for the native dialog to close, and then performs the original action. The reward-close action itself is excluded to avoid recursion. No gameplay state is skipped or fabricated.
- QA-only change; no production player, account, step history, Health Connect data, or real game progress changed. Fresh CI is required. PR #280 remains open/unmerged and nothing is deployed.


## CI run 50034856883 — stacked native dialogs, boss intro above daily reward
- The run passed syntax/app validation, Settings regression, all unit/regression tests, browser gameplay smoke, and pending-battle persistence. The synthetic daily audit remained valid (each tested day met its adaptive goal plus exactly 2,000 steps). The campaign reached Chapter 1 / Scene 5, where the autonomous runner blocked; no page or console errors occurred.
- Artifact 17107010843, JSONL sequences 138–141 and screenshot `00140-failed-dismiss-overlay.png`, establish the exact issue: both `#bossEncounterPopup` and `#dailyRewardDialog` were open. The boss intro was the topmost native dialog and intercepted `#dailyRewardCloseBtn`, which belonged to the reward dialog underneath. The prior generic click-time reward handler did not account for native dialog stacking.
- Fix in commit `7cf55f5`: the shared click helper now resolves the visible topmost boss intro first via its real fight CTA (or its real close control if the CTA is unavailable), then returns to the loop so the queued daily reward can be dismissed afterward. It never clicks through a modal or fabricates progress. Added explicit overlay-priority diagnostics.
- QA-runner-only change. No production player/account, Health Connect data, real step history, or game progress changed. Fresh CI must verify this ordering and complete all campaign routes/side quests. PR #280 remains open/unmerged; nothing deployed.


## CI run 50035471859 — recursive boss/reward overlay handler caused 20-minute timeout
- Run 50035471859 passed syntax/app validation, Settings regression, all unit/regression tests, browser gameplay smoke, and pending-battle persistence. The Autonomous Link QA player itself timed out at the workflow's 20-minute limit.
- Artifact 17109000743, JSONL sequences 180700–180783, shows the same `overlay-priority` event repeating continuously (about every 7–10 ms): topmost `bossEncounterPopup`, queued `dailyRewardDialog`, action `open-boss-fight`. This was not a slow campaign or GitHub queue delay; it was recursion in the shared Playwright click helper.
- Exact cause: the special recursive call `open-boss-fight-from-popup-after-sync` correctly skipped the boss-priority branch, but still entered the queued-reward branch. That branch recursively called `click(..., 'dismiss-overlay')`, which re-entered boss priority and started the same cycle before the actual boss CTA could be clicked.
- Fix in commit `0f7c95b`: exclude both special boss-resolution actions (`open-boss-fight-from-popup-after-sync` and `close-boss-intro-after-sync`) from the queued-reward pre-click handler. This lets the special call reach the actual visible boss CTA without trying to dismiss the reward underneath it. No UI state, gameplay gate, reward, or player progress is bypassed.
- QA-runner-only change. No production player/account, Health Connect data, real step history, or game progress was touched. Fresh CI must verify this exact loop is gone and the campaign plus all side-quest routes complete. PR #280 remains open/unmerged; nothing is deployed.


## CI run 50039573976 — queued reward notices reopen the same native dialog
- The recursion fix worked: the autonomous player reached and tapped the real boss-fight CTA, dismissed the stacked reward correctly, and continued through multiple visible side-quest actions. The run then failed at the daily-reward dismissal wait, not at the boss encounter.
- Artifact 17109050575, JSONL seq 212–217 and screenshot `00214-after-dismiss-day-reward-after-virtual-day.png`, show the first reward close click succeeded, but `dailyRewardDialog` was immediately open again. In `js/features/daily-bonus.js`, `dismissRewardNotice()` shifts one item from `zeldaTravelerRewardNoticesV1`, closes the dialog, then calls `showRewardNotices()`, which immediately displays the next queued notice. Thus waiting for `dialog.open === false` after one click is invalid whenever more than one notice is queued.
- Fix in commit `c779780`: the QA runner now drains the real visible notice queue, clicking the actual close button for each notice and allowing a short settle between notices. It has a bounded limit of 25; if the queue does not drain, it records a specific failure and screenshot rather than hanging for 30 seconds. No reward is skipped or fabricated.
- This is a QA-runner-only change. No production player/account, Health Connect data, real step history, or game progress was touched. Fresh CI must verify queue draining and continue full campaign/side-quest route coverage. PR #280 remains open/unmerged; nothing is deployed.


## CI run 50040449892 — daily reward native dialog can be above the boss intro
- The prior queue-drain correction worked, and all unit/regression checks passed. The autonomous runner again reached Chapter 1 / Scene 5 with no page or console errors, but blocked while trying to activate the boss CTA.
- Artifact 17108282921, JSONL seq 206–210 and screenshot `00208-failed-open-boss-fight-from-popup-after-sync.png`, show both native dialogs open. The reward dialog was opened after the boss intro and its close button owned the actual pointer hit target; Playwright's attempt on `#bossPopupFightBtn` was intercepted by `#dailyRewardDialog`. The previous runner incorrectly assumed the boss intro was always the topmost native dialog.
- Fix in commit `47b6f7e`: immediately before boss-priority handling, the shared click helper hit-tests the real daily-reward close button. If that button is genuinely topmost, it dismisses the notice through the real UI and returns to the action loop; only then does the boss CTA become actionable. The reward-dismiss action is excluded from this pre-check to prevent recursion. No synthetic gameplay action, reward, or progress is skipped.
- QA-runner-only change. The synthetic QA identity remains isolated; no production player/account, Health Connect data, real step history, or game progress was touched. Fresh CI must verify this ordering and complete the full campaign plus all visible side quests across all three choice routes. PR #280 remains open/unmerged; nothing is deployed.


## QA coverage correction — run the three full campaign routes on every PR
- Repository-wide workflow review showed the three full UI campaign playthroughs (first choice, second choice, alternating choices) were gated behind manual `workflow_dispatch` only. Ordinary PR CI therefore did not execute those three end-to-end paths, despite the autonomous QA player running.
- Updated `.github/workflows/validate.yml` in commit `5f2429b` so all three full campaign routes run on pull requests as well as on explicitly requested manual runs. Existing unit/regression, browser smoke, battle persistence, static validation, and isolated autonomous QA remain enabled.
- This is test-coverage expansion, not a claim that the campaign passes. The next PR run must complete all three route jobs before campaign coverage is considered verified. No production data or player progress is touched.


## CI run 50042112129 — active side quest not resumed after reload

- Static validation, Settings regressions, all unit/regression tests, browser gameplay smoke, and battle-persistence browser regression passed. The autonomous runner again stopped at Chapter 1 / Scene 5 with no uncaught page errors or console errors.
- Artifact 17110456241 confirms the active mission ch01_step_13 was persisted across the reload checkpoint (matched: true). The app correctly restored the player to the Chronicle tab; the active mission's actionable controls live in Missions. The runner did not navigate back to Missions before looking for the active mission controls, so it could not continue the valid active quest.
- Fixed in commit 2b16d5b: before selecting further story actions, the runner now checks the restored active side-quest ID/type and returns to the real Missions tab when an active mission is present. It then uses the existing real completion/start controls and synthetic step sync; no progress is directly assigned.
- The six recorded synthetic days each met the adaptive goal + exactly 2,000 steps. No page/console errors occurred. The two blob: ERR_ABORTED entries were observed during reload and are not, by themselves, evidence of a gameplay failure.
- QA-runner correction only. No production player/account, Health Connect data, real step history, or real game progress changed. The new CI run must verify the fix and full campaign/side-quest completion. PR #280 remains open/unmerged; nothing is deployed.


## CI run 50042907276 — reward-queue drain falsely terminated the campaign loop

- Static validation, Settings regressions, unit/regression tests, browser gameplay smoke, and battle-persistence browser regression passed. The autonomous runner again stopped after the queued daily rewards were dismissed; the active mission remained persisted and there were no page or console errors.
- Root cause: the runner initialized its shared `reason` variable to the non-empty fallback string `action-limit-or-no-legal-ui-action`. The daily-reward drain branch uses `if (reason) break` to stop only when a specific drain error has been recorded. Because the default was already non-empty, every normal reward-queue drain incorrectly terminated the campaign loop.
- Fixed in commit 4ab1e86: initialize `reason` as an empty string and assign the generic blocker fallback only after the gameplay loop ends. Specific reward-drain errors still set their own reason and still stop the run. Added a regression assertion in commit a96581d.
- Artifact 17111085505 shows valid synthetic step records (adaptive daily goal + exactly 2,000) and no uncaught page/console errors. The earlier active-mission resume fix is present; this newly identified early-exit condition prevented the loop from reaching it.
- QA-runner-only correction. No production player/account, Health Connect data, real step history, or real game progress changed. The next CI run must confirm the campaign loop continues through queued rewards and completes the campaign and optional quests.


## CI runs 50043469983 / 50043487950 — regression assertion ordering corrected

- The new Settings/unit regression assertion itself failed because it compared the fallback assignment against the wrong source anchor. The production runner correction is intentionally placed after the gameplay loop and before final responsive diagnostics; the assertion incorrectly expected it to appear after the diagnostics declaration.
- Corrected the assertion in commit c6d55f1 to require the fallback assignment to occur after the main action loop and before final diagnostics. This is a test-only correction; it does not change application or runner behavior.
- The next CI run must verify the corrected assertion, then exercise the runner with the empty initial reason and continue campaign progression beyond the daily reward queue.


## CI run 50043664207 — reward-dismiss action re-entered boss priority and exhausted the runner
- The three full campaign UI playthroughs completed successfully on the first, second and alternating choice routes: each reached Chapter 14, defeated all 14 bosses, restored state across 14 reload checkpoints, and reported no gameplay or page errors. The unit/regression suite also passed (353 tests), as did browser smoke and pending-battle persistence.
- The isolated autonomous Link job alone timed out after 20 minutes. Its diagnostic artifact 17111537049 contains 100,106 JSONL events; 99,862 are the same `overlay-priority` event. The last inspected screen had both `bossEncounterPopup` and `dailyRewardDialog` open, with the daily reward as the topmost dialog.
- Exact cause: when the click helper correctly detected that the reward close button owned the hit target, it recursively invoked the reward-dismiss action. That special action skipped the reward pre-check, but did not skip boss-priority handling; the helper then recursively tried the boss CTA underneath the still-open topmost reward. This repeated without reaching a real tap, creating the huge log and 20-minute timeout. Earlier recursion exclusions covered boss special actions but omitted the reward-dismiss special action.
- Fix: exclude `dismiss-day-reward-after-virtual-day` as well as the boss special actions from the boss-priority branch. The reward-dismiss call now reaches and taps its own real close button; the next action-loop iteration handles the boss CTA only after the reward dialog closes. Added a regression assertion to prevent this exact recursive path.
- Scope: autonomous QA runner and its regression test only. The three end-to-end campaign route checks already passed; this fix removes the QA harness deadlock rather than altering game progression or weakening gameplay gates. No real player, account, token, cookie, localStorage, Health Connect data, or progress was modified.
- PR #280 remains open/unmerged and nothing is deployed. Re-run CI to verify the autonomous runner and all campaign routes after this correction.


## CI run 50059166770 — chained reward queue outlived the overlay sweep

- Unit/regression, Settings, browser smoke, battle-persistence, and the first two full campaign UI routes passed. The alternating-choice route was still running when inspected.
- Autonomous QA artifact 17120620225 showed no JavaScript page or console errors. The isolated Link advanced through story/side-quest actions but ended with a visible native `#dailyRewardDialog` still open and reported `no-legal-visible-action`.
- The runner's shared `closeNonGameplayOverlays()` helper stopped after only eight overlay interactions and returned success even if a chain of queued daily-reward notices remained. The reward system legitimately reveals the next notice after each acknowledgement; the gameplay chooser could therefore continue while the top-layer reward dialog still intercepted all controls.
- Fix in commit `e0fe309`: increase the bounded overlay sweep to 50 real UI acknowledgements, explicitly verify that the reward dialog is closed, and record a screenshot plus blocker if the queue remains visible or no close control is available. It no longer silently reports success with a modal still open.
- Added a regression assertion in commit `495ced8` requiring the larger bounded sweep and explicit still-open reward handling.
- QA harness only; no production game code, real player/account, Health Connect data, real step history, or real progress was changed. PR #280 remains open/unmerged and nothing is deployed. Fresh CI is required to verify the autonomous runner and all three full campaign routes.


## CI run 50061851064 — locked side-quest category starvation

- Head tested: `fc4cc45c9ce5602a44b89afb37d0015d1b194322`. Static validation and all unit/regression tests passed; the autonomous runner remained blocked at Chapter 1, scene 5, with no page or console errors.
- Artifact review shows the reward queue now drains successfully. The remaining loop was in the runner's mission navigation: after completing the active Chapter 1 side quest, it repeatedly expanded checklist containers for future chapters and permanent upgrades. Those entries correctly remained locked by prerequisites; expanding them could not make them actionable. Repeated virtual-day advances then consumed the action budget while the Chronicle was not reopened.
- Fix in commit `2120e54`: during the unfinished campaign, once there is no active or currently visible startable side quest, return immediately to the Chronicle. Keep the exhaustive category expansion and prerequisite audit in the post-campaign acceptance branch, where it belongs. This changes only the synthetic QA player's navigation policy; it does not relax game prerequisites or grant rewards.
- Added regression assertion in commit `84df6ee` preventing pre-campaign expansion of locked future-chapter categories.
- Next CI must confirm story progression resumes beyond Chapter 1 scene 5, and that all three choice routes and post-campaign side-quest audit pass. Do not mark accepted from static/unit tests alone.


## CI run 50067566210 — completed-chapter gate blocker — 2026-12-17

- The latest autonomous artifact showed no JavaScript page errors or console errors. The isolated Link completed Chapter 1 (the UI displayed “ΟΛΟΚΛΗΡΩΣΕΣ ΤΟ ΚΕΦΑΛΑΙΟ 01”), but the runner remained on the Chronicle and repeatedly re-selected the previous chapter's optional story choice.
- The chapter gate's real **ΣΥΝΕΧΕΙΑ ΣΤΟ ΚΕΦΑΛΑΙΟ 02** button was present and enabled below the final scene. The runner inspected story choices before checking this gate, so it opened the choice-confirmation dialog again and never entered Chapter 2. This was a deterministic QA runner ordering defect, not a missing account, step sync, or gameplay event.
- Fixed in commit `23d5ded`: the runner now checks and activates `#chapterGateContinueBtn` immediately after non-gameplay overlays are dismissed, before inspecting any previous-chapter story choices. The click remains a real UI interaction.
- Corrected the stale regression assertion in `tests/admin-demo.test.js` in commit `ef1c458`: the old assertion incorrectly expected the Chronicle-tab lookup to occur before the return-to-Chronicle comment. New assertions verify the actual order and ensure the chapter gate is handled before story-choice controls.
- The artifact also showed the side-quest reminder overlay was successfully dismissed; it was not the final blocker. Chapter 1 completion and daily goal +2,000 synthetic-day audit were visible in the isolated QA run.
- Next CI must verify the runner enters Chapter 2, completes all remaining chapters, and audits visible side quests across all three choice routes. This is not yet a PASS; do not merge or deploy.


## Diagnostic logging contract — autonomous Link decision trace — 2026-12-17

### Purpose
Every future autonomous Link run must explain not only what the runner clicked, but also what it considered, what it did not click, and why it stopped. A screenshot alone is insufficient to distinguish a game blocker from a runner selector/order defect. The JSONL event stream is the primary evidence; screenshots are visual corroboration.

### New events added to `tests/autonomous-link.mjs`
- **`decision-snapshot`**: emitted at the beginning of every `chooseNextAction()` decision. Captures the current URL, active tab, chapter, scene index/title, active side quest and type, campaign-completed flag, every open native dialog, and the visibility/count/state of the decision controls listed below.
- **`action-attempt`**: records the intended action name, target identity/text, target rectangle, tap point, hit-test target and whether the tap point is actually inside the intended control.
- **`action`**: emitted only after Playwright successfully performs the real UI tap. Records `result: tapped`; this means the input was dispatched, not that gameplay succeeded.
- **`action-result`**: emitted after the UI settles and a fresh inspection is taken. Captures the resulting chapter/scene/tab/quest/dialog state and the screenshot filename. Compare this with the preceding `action-attempt` to determine whether the tap changed the game.
- **`action-failed` / `blocked-action`**: records an exception or a control that is missing, disabled, or blocked by a zero-size open dialog. Includes target data, failure reason and screenshot where available.
- **`no-action-decision`**: emitted when no legal visible action is selected. Includes a second full candidate snapshot and the last attempted action kind; it is followed by a full `inspection` and screenshot named `no-legal-visible-action`.
- **`pageerror`, `console-error`, `request-failed`**: capture uncaught browser errors, console errors and failed network requests throughout the run.
- **`no-state-change` / `stalled-no-game-progress`**: distinguish a successful UI tap that did not advance game state from a failure to dispatch a tap. The 10-action guard remains enabled.
- **`synthetic-day`, `qa-step-sync`, `qa-step-sync-failed`**: audit only the isolated QA virtual-day/step allocator and record whether the sync hook existed and ran.

### Controls included in each decision snapshot
The runner records count, visible count, text/label, disabled and aria-disabled state, bounding rectangle and pointer-events for:
- Boss intro and actions: `#bossEncounterPopup[open]`, `#bossPopupFightBtn`, `#bossPopupCloseBtn`, `#bossPopupPrepBtn`, `#bossFightBtn`.
- Reward and first-visit overlays: `#dailyRewardDialog[open]`, `#dailyRewardCloseBtn`, `.zt-first-visit-overlay:not([hidden])`, `.zt-first-visit-close`.
- Chapter/story flow: `#chapterGateContinueBtn`, `#storyChoiceConfirmYes`, `#storyChoicesPanel .story-choice-btn`, `#storySceneImage`.
- Gameplay/travel: `#zeldaActionConfirmYes`, `#worldTravelStart`, `#travelEncounterContinueBtn`, `#travelFightBtn`, and the travel item buttons for bee/magic/bomb/arrow/boomerang.
- Side quests and navigation: complete/cancel/start controls under `#sideMissionList`, plus Chronicle and Missions navigation buttons.

### How to read the trace
1. Find the final `no-action-decision`, `stalled`, `stalled-no-game-progress`, or failed-action event in the run's `.jsonl` file.
2. Read the immediately preceding `decision-snapshot`. A candidate with `count > 0` but `visible = 0` is present in the DOM but not currently actionable/visible. A visible candidate with `disabled: true` is rendered but disabled. A visible, enabled candidate with a zero-size rectangle or `pointerEvents: none` is not a valid tap target. An open native dialog may own the top layer and intercept controls underneath it.
3. Pair `action-attempt` → `action` → `action-result`. If there is no `action`, the tap did not dispatch. If `action` exists but `action-result` shows the same chapter/scene/quest, inspect hit-test, dialog stack and event listeners: the tap was dispatched but did not advance gameplay. If an `action-failed` exists, use its error and screenshot.
4. Match each event's `screenshot` field to the same-named PNG in the artifact's `screenshots/` folder. Use the event `seq` number to preserve chronological order.
5. Check `pageerror`, `console-error` and `request-failed` before attributing a stall to UI logic. Check `synthetic-day` and `qa-step-sync` separately; synthetic step rows are test fixtures and must never be copied into the real Link account.

### If a physical-device reproduction is needed
Do not clear app data, browser storage, cookies, tokens, sessions, Health Connect history, or game progress. Do not paste credentials, bearer tokens, Supabase keys, or personal account data into chat. Reproduce the issue once, note the exact visible screen/button and whether the tap produces any response, then use Chrome on Android remote debugging (or the Activity APK's existing diagnostic export, if available) to preserve the console output and failed network request details. Export only the relevant timestamped console errors and request URL path/status; redact Authorization headers, request bodies containing personal data, and all secrets. Attach the resulting log file to the conversation. A screenshot of the stuck screen is useful, but do not reset or reinstall the app to obtain it.

### Scope and safety
- These events describe the isolated synthetic identity `link-autonomous-qa` under `?autonomousQA=1`; they do not represent actions taken by the real Link account.
- The runner does not write synthetic steps or campaign progress to the production Supabase project or the real player's Health Connect/Activity history.
- No production data, real player progress, credentials, or device settings were changed by this instrumentation.
- This logging enhancement does not itself prove the gameplay is fixed. It is a diagnostic improvement; the next CI run must exercise it and its artifact must be reviewed.


## 2026-12-17 — Autonomous Link: reward dialog blocked the boss encounter

- **Observed CI run:** `50078094517` (artifact `autonomous-link-qa-50078094517`).
- **Reproduction:** Chapter 2, scene 4, Armos Knights. The boss encounter native dialog was already open when a daily extra-step reward arrived. Both `#bossEncounterPopup` and `#dailyRewardDialog` remained open.
- **Root cause:** `showRewardNotices()` in `js/features/daily-bonus.js` opened a second native modal without checking whether another native dialog already owned the browser top layer. The reward dialog then intercepted taps intended for the boss dialog; the runner repeatedly attempted to acknowledge a notice that could not safely receive input.
- **Fix:** Reward notices now remain queued whenever any other native `dialog[open]` exists. A captured native `close` event retries the queue after the blocking dialog closes. This enforces one active native modal at a time without discarding rewards or bypassing the boss encounter.
- **Regression coverage:** Added a gameplay contract test for the modal exclusion and close-triggered retry. The full autonomous Link browser run must still prove the boss fight, subsequent campaign progression, campaign completion, and all visible side quests.
- **Data safety:** Fix is application logic only. No real player, account, step history, local storage, Health Connect data, or cloud progress was modified.


## 2026-12-17 — Accelerated isolated Link playthrough

- **Request:** Let the autonomous Link exercise the campaign and side quests in a few minutes instead of waiting through real daily pacing.
- **Implementation:** Commit `7cd2e18` changes only `tests/autonomous-link.mjs`. The QA runner already uses an isolated identity, synthetic step rows and a virtual calendar; it now advances that virtual calendar on each runner decision and uses a short configurable UI settle interval (`LINK_SETTLE_MS`, default 100 ms, capped at 250 ms) instead of the previous fixed 100–700 ms waits.
- **Scope boundary:** This is accelerated test time, not a production gameplay bypass. Daily goals, quest prerequisites, rewards, combat, chapter gates and side-quest completion still go through the game's normal UI and logic. No production player, Health Connect history, real device clock, cloud account or stored progress is modified.
- **Acceptance:** The accelerated run must still reach the campaign completion flag and complete every visible side quest; existing daily synthetic-step audit and reload-resume checks remain enabled. A faster runner is not itself a PASS, and CI artifacts must be inspected for stalls/errors.
- **Status:** Implemented on `qa/autonomous-link-player`; awaiting the new CI run. Not merged or deployed.


## Operating modes — QA acceleration now, normal player later — 2026-12-17

- **Current mode: accelerated QA only.** The autonomous player must traverse the full real gameplay flow quickly (target about five minutes per complete run) so defects can be reproduced and fixed repeatedly. Virtual dates/steps and short UI settling are test fixtures; every story choice, chapter gate, travel encounter, battle, reward acknowledgement and side-quest action must still use the game's actual UI and gameplay logic.
- **Future mode: normal player.** Only after the campaign, side quests, persistence, step synchronization and device checks have passed acceptance should Link be switched to ordinary player pacing. In that mode he must obey the same daily step limits, daily mission timing, reward rules, cooldowns and progression prerequisites as a human player.
- **Hard separation:** Never allow QA virtual time, synthetic steps, accelerated waits or test identity to leak into the real account or production build. Keep the accelerated mode explicitly opt-in and test-only. Do not silently convert the production Link account into a QA identity.
- **Acceptance before switching:** repeated accelerated full-campaign passes; all visible side quests completed; all choice routes exercised; reload/cloud-resume verified; no unexplained browser errors, failed requests or stalled actions; then physical Android/Activity APK verification. A green short test alone is not sufficient.
- **Change control:** Any future switch to normal-player mode requires a separate explicit code change and verification that QA acceleration is disabled in production. Until then, keep Link isolated and accelerated.


## 2026-12-17 — Agahnim boss-gate CTA stall and campaign progress ceiling

- **Observed CI run:** `50088103440`, artifact `autonomous-link-qa-50088103440`, run log `link-2026-12-17T15-27-04-885Z`.
- **Observed state:** Chapter 6, scene 4 (Agahnim), scene step target reached at 7,950/7,950; campaign accumulator 359,200/360,000; 37 synthetic days; no JavaScript page or console errors.
- **Root cause:** `chooseNextAction()` did not recognize `#bossGateCtaBtn`. Once the scene target was complete, it repeatedly tapped `#storySceneImage`, a decorative/non-advancing element, and never entered Missions to start the actual Agahnim fight. The visible CTA was below the Chronicle panel's initial scroll position but is a real enabled button; the click helper scrolls it into view.
- **Fix:** The isolated runner now prioritizes the enabled boss-gate CTA immediately after the chapter-continuation gate and before story-choice/image fallback. It still uses the real UI click and normal boss mission/fight flow; no battle is skipped.
- **Campaign progress scale:** Verified 14 canonical chapter headings and 71 numbered story sections in `story/a_link_to_the_past.txt`. The previous 360,000 ceiling was too low for the upper adaptive range. Updated the accumulator/progress scale to 1,000,000 (71 × (12,000 max adaptive section target + 2,000 daily extra steps) = 994,000, rounded up). This changes only the cumulative progress ceiling/display; it does not change daily goals, per-section requirements, minimum active days, story gates, or rewards.
- **Regression coverage:** Added a contract test requiring the runner to handle `#bossGateCtaBtn` before `#storySceneImage`; updated the campaign ceiling contract and initial UI label.
- **Data safety:** QA remains isolated under `link-autonomous-qa` and `?autonomousQA=1`. No real-player identity, step history, local save, cloud save, Activity/Health Connect data or production deployment was touched.
- **Status:** Changes committed to `qa/autonomous-link-player`; awaiting static CI and a new full accelerated playthrough. Not merged or deployed.


## 2026-12-17 — Boss victory was omitted from autonomous stall fingerprint

- **Observed CI run:** `50090195062`, artifact `autonomous-link-qa-50090195062`, run log `link-2026-12-17T15-36-43-248Z`.
- **Progress after the previous fix:** The Link now correctly pressed `#bossGateCtaBtn`, entered Missions, opened the real Ball and Chain Trooper encounter, and completed the boss fight. The boss button changed to the disabled `ΟΛΟΚΛΗΡΩΘΗΚΕ` state, proving the fight registered.
- **New root cause:** The runner's no-progress fingerprint tracked chapter, scene, quest, completion, scene steps, travel and side-quest progress, but omitted `battleState.defeatedBosses`. A successful boss victory therefore looked identical to a no-op. The runner accumulated ten unchanged fingerprints and stopped before returning to the Chronicle to choose the next story option.
- **Fix:** Include the defeated-boss ID list in both before/after snapshots and in the gameplay fingerprint. A registered boss victory now resets the stall counter as genuine gameplay progress; the runner must then continue through the existing Chronicle/story-choice flow.
- **Regression coverage:** Added a contract test asserting the runner captures defeated bosses and includes them in its fingerprint.
- **Data safety:** Still isolated to `link-autonomous-qa` / `?autonomousQA=1`; no real player or production data was changed.
- **Status:** Implemented on the QA branch; a fresh full CI run must verify progress beyond Chapter 1 and continue through all 14 chapters.


## 10. Follow-up evidence — Chapter 1 boss readiness diagnostics (2026-12-17)

- Run `50090884982` confirmed that the boss-victory fingerprint regression is present, but Link still stops at Chapter 1 scene 5 before defeating the Ball and Chain Trooper.
- Evidence: the synthetic daily-step audit is valid (`goal + 2,000` for each of five synthetic dates); there are no JavaScript page errors or console errors. The boss UI remains disabled with `ΑΠΑΙΤΕΙΤΑΙ ΠΡΟΕΤΟΙΜΑΣΙΑ`; the current diagnostics did not record the exact scene-step target/readiness reason.
- The three independent full-campaign UI routes reached Chapter 14, so the campaign itself is traversable; the autonomous runner's boss encounter handling/readiness remains the blocker.
- Added richer post-action diagnostics for scene step count/target, boss readiness message/button state, active boss, and recovery state. Next run must use these values to identify the precise gameplay prerequisite; do not bypass the boss gate or grant items/progress directly.
- Two unit tests were stale: they asserted the old 360,000 display ceiling. Updated them to assert 1,000,000 while retaining the real-step accounting and 30-day final-unlock assertions. This is a display-scale expectation update, not a change to step credit or unlock pacing.


## 2026-12-17 — Virtual QA calendar advanced on every runner action

- **Root cause confirmed from code review:** the main autonomous-runner loop called `__linkQaAdvanceDay()` before every decision after the first. That included tab navigation, overlay dismissal, inspection and repeated step-sync attempts. The synthetic calendar therefore advanced independently of the game's daily-consumption rules. This could make the step allocator and active story scene observe different virtual days, and could exhaust a day before the next scene was active.
- **Fix in commit `b4fbd98`:** the QA day hook now advances only when the current date is explicitly marked consumed by the real gameplay state: `zeldaStoryAdvancedByDate`, `zeldaDeathLostDays`, or `zeldaSideQuestOnlyDates`. Otherwise it returns `advanced:false` and leaves the date/offset unchanged. The runner logs `virtual-day-held` versus `virtual-day-advanced`, including the reason and dates. Navigation, inspection and repeated sync no longer burn days.
- **Gameplay integrity:** no direct mutation of scene steps, boss state, mission state, rewards or progress was added. Step rows are still supplied through the isolated intercepted `zeldaPlayerSteps` response and must pass through the normal allocator/UI sync. The fix is test-harness-only.
- **Verification status:** code committed to `qa/autonomous-link-player`; fresh CI syntax, regression and full autonomous playthrough are required. This is not yet a playable/accepted PASS. PR #280 remains open/unmerged and undeployed; no real player/account/device data was touched.


## 2026-12-17 — Step allocation before/after sync diagnostics

- Extended `syncQaSteps()` in the isolated Playwright runner to capture the active virtual date, chapter/scene/scene ID, scene progress and target, today's activity total, per-date applied-step ledger, matching activity rows, campaign start date, and daily-consumption markers immediately before and after each real QA sync.
- The trace records the hook's returned value and distinguishes steps present in the intercepted activity response from steps actually applied to the active scene. This is specifically intended to prove where any remaining gap occurs: fixture generation, sync/allocator, or scene attribution.
- No game state is directly changed by these diagnostics. Awaiting fresh CI and artifact inspection; not yet accepted as a fix for the Chapter 2 step-credit blocker.


## 2026-12-17 — Chapter 2 step-credit mismatch (CI run 50096441246)

- **Observed run:** autonomous Link did not reach Chapter 3. It stopped at Chapter 2, scene 1, `book_ch02_sec_01` (“Η Διαδρομή προς την Ανατολή και ο Σοφός Σαχασράλα”).
- **Exact QA trace for virtual date `2026-10-24`:** active scene progress `0`; scene target `7,350`; Activity response contains `9,350` steps; the per-date applied ledger reports `7,350`; story/death/side-quest day-consumed markers are all false. The UI daily counter shows `7,350 / 7,350`, but this is the daily-goal display, not proof that the active story scene received those steps.
- **Confirmed allocator behavior:** `applyPendingZeldaActivitySteps()` computes `remaining = total - appliedToday`, then subtracts any reserved bonus pool before calculating fresh story steps. With `total=9,350` and `appliedToday=7,350`, only `2,000` remain; if those 2,000 are reserved in `zeldaBonusPoolByDate`, `fresh=0`, so `window.ZeldaTraveler.addSteps()` is not called and `storySceneSteps` remains zero. This matches the observed 0/7,350 scene state.
- **Confirmed separation:** `todayStepsTotal` is rendered from `latestZeldaTodaySteps`; story gating reads the independent `storySceneSteps` variable. The daily counter can therefore look complete while the active scene has no credited progress.
- **Current diagnosis:** the immediate blocker is a mismatch between the date-level applied-step ledger / reserved bonus pool and the active scene's progress. The available trace proves why the allocator does not credit the current scene; it does **not yet prove which earlier transition or restore wrote the 7,350 applied amount without matching scene progress**. Do not patch by zeroing the ledger, assigning scene progress, or skipping the scene gate.
- **Next investigation:** reconstruct the sequence of writes to `zeldaAppliedByDate`, `zeldaBonusPoolByDate`, `storySceneSteps`, `storySceneIndex`, and `zeldaStoryAdvancedByDate` around the Chapter 1 → Chapter 2 transition and any cloud restore/reload. Add a regression for the exact state: a new active scene must receive its eligible step remainder through the normal allocator, while repeated sync remains idempotent and bonus steps remain capped at 2,000.
- **Status:** root mechanism narrowed; upstream ledger/state-transition cause still open. No gameplay fix claimed. QA identity remains isolated; no real player/account/device data was changed.


## 2026-12-17 — Chapter 2 root cause confirmed; chapter-transition guard added

- **Artifact reconstruction:** In run `50096441246`, Link reached the Chapter 1 final boss scene on virtual date `2026-10-24`. The QA fixture supplied that date's steps (first 7,000, then 9,350 after the adaptive target recalculated). The scene reached `7,250 / 7,250`; the boss was defeated; the visible Chapter 1 → Chapter 2 gate was then tapped successfully.
- **Root cause confirmed in source:** `window.ZeldaTraveler.addSteps()` intentionally does not auto-advance a boss encounter scene. The subsequent chapter gate invokes `goToZeldaQuest(activeQuestIndex + 1)` directly. Before this fix, `goToZeldaQuest()` reset `storySceneSteps` to zero but did not set `zeldaStoryAdvancedByDate[date]`. Thus the same date retained `zeldaAppliedByDate[date] = 7,350` while the newly active Chapter 2 scene started at zero and the date-consumed marker remained false. The allocator correctly treated the 7,350 as already applied and could not credit them again; the remaining 2,000 were reserved bonus steps. This exactly explains the apparent daily-counter/scene-progress mismatch.
- **Why the previous diagnostic looked contradictory:** `todayStepsTotal` is the daily activity counter, not the current story-scene ledger. The two are separate by design. The date-level applied ledger had already been consumed by the Chapter 1 boss approach; Chapter 2 was entered on that same date.
- **Fix committed:** `0ac7444` updates `goToZeldaQuest()` to mark the current date consumed before resetting scene progress, but only when moving forward from a completed chapter-ending scene, the required scene steps are met, any required boss is defeated, and real story steps were applied that date. It does not consume a new date when no story steps were applied, on a death-lost day, or for a side-quest-only day.
- **Regression contract:** `9d148cb` adds a test asserting the chapter-ending completion checks and that the date marker is persisted before `storySceneSteps` is reset.
- **Verification status:** Code and regression test are committed to the PR branch. CI has not yet verified this fix. Do not mark the Chapter 2 blocker resolved until the new autonomous artifact shows Link receiving steps in Chapter 2 and progressing beyond it.
- **Data safety:** No real account, production cloud state, Health Connect data, Activity APK history or physical device was accessed or changed.


## 2026-12-17 — Follow-up blocker after Chapter 2 transition fix (CI run 50099781542)

- **Progress:** The chapter-transition fix is effective in the observed run: Link now receives scene steps normally in Chapter 2 scenes 1–4, advancing from scene 1 through scene 4. Each new date's allocator state showed `sceneSteps === sceneTarget` and the date-level applied ledger matched the current story target plus the capped bonus.
- **New blocker:** Link then stalled at Chapter 2 scene 5, “Η Αναμέτρηση με τους Άρμος Ιππότες και το Μενταγιόν του Θάρρους”. The scene target was 7,550 and the boss approach control was disabled with the message “Απομένουν 7550 βήματα προσέγγισης πριν ανοίξει η μάχη.” The QA runner kept reopening the boss gate from Chronicle, then navigating back from Missions, without invoking the normal step-sync hook for the new virtual date.
- **Root cause:** In `chooseNextAction()`, the generic “if active tab is Missions, navigate back to Chronicle” branch ran before the generic `syncQaSteps()` fallback. A boss-approach gate is a valid reason to remain in Missions and apply the next day's steps; the runner incorrectly left that tab before syncing.
- **Fix committed:** `380dbdc` adds a specific branch for visible disabled `#bossFightBtn`: invoke the existing QA step-sync hook, allow normal app allocation and reward UI, then continue. It does not enable the boss control, set scene progress, or bypass preparation.
- **Regression contract:** `93d40ae` asserts the disabled-boss approach sync runs before the Missions-to-Chronicle navigation branch.
- **Verification:** This follow-up fix is committed but awaits a fresh CI artifact. The autonomous player has not completed Chapter 2 or the campaign; no playable-ready claim is made.
- **Safety:** QA identity only. No real player account, production cloud data, Health Connect data, Activity APK history or physical device was changed.


## 2026-12-17 — Full combat-script audit and boss-loop root cause

### Confirmed autonomous Link blocker (artifact 50101872820)
- The runner successfully clicked the real boss control. The game recorded `defeatedBosses: ["ball_chain_trooper"]`, the boss message reported victory, and the visible button became disabled with label `ΟΛΟΚΛΗΡΩΘΗΚΕ`.
- The QA runner's later `#bossFightBtn:disabled` branch treated every disabled boss button as "waiting for approach steps". It kept calling step sync instead of returning to the Chronicle and advancing the completed story scene. The artifact records 10 consecutive no-progress actions with that exact completed label.
- **Root cause confirmed:** QA runner state classification, not a failed boss attack roll or a production story-step allocation error.
- **Fix:** `72e23ee` checks both the disabled button label and `bossMessage`; it syncs only while the message explicitly says approach steps remain. A completed boss is no longer treated as an approach gate.
- **Regression:** `1796f7b` asserts that `ΟΛΟΚΛΗΡΩΘΗΚΕ` is excluded from the approach-step sync branch.

### Boss battle UI lifecycle
- The boss encounter uses `js/core/story-engine.js`: the popup CTA navigates to Missions; the actual `bossFightBtn` handler revalidates the live chapter, scene, boss ID, prior defeat and recovery state before resolving the roll.
- **Hardening fix:** `e5bf2eb` adds `closeBossEncounterPopup()`, called when no undefeated boss remains and immediately after all live fight preconditions pass. It also resets the popup touch guard, preventing a stale pre-fight dialog from surviving a completed encounter.
- **Regression:** `ec80638` checks the stale-dialog close path and that the close happens only after the fight preconditions pass.

### Travel encounter / item-selection audit
- Audited `js/world/world-travel.js` from selection, restore/render, validation and resource deduction through win/loss, retreat, history, persistence and continue.
- **Confirmed validator gaps:** a restored `boomerang` selection could be accepted without Link owning a Boomerang; a restored Fairy selection could be accepted at full hearts. In addition, stale selected items could remain in saved state while their disabled controls were hidden, causing the later attack to fail validation without a usable control to deselect them.
- **Fix:** `7423dd3` validates Boomerang ownership and requires missing hearts for Fairy use. The render path removes unavailable restored selections, persists the corrected selection set, and displays a status message.
- **Probability display parity:** the encounter preview previously omitted the active game-mode `battleWinPenalty`, while the actual resolution subtracted it. `98f86a0` applies the same penalty to the preview (Golden Bee remains a guaranteed win, as in resolution).
- **Regression coverage:** `2298729` covers ownership/health validation; `34d1b17` checks preview/resolution probability parity.

### Combat surfaces covered
- Boss probability calculation and live fight guards in `js/core/story-engine.js`.
- Boss encounter catalog and mandatory item gates in `data/runtime/battle_system_v1.json`.
- Travel encounter selection, item validation, probability, resource consumption, outcome, retreat, persistence and cloud-restore handling in `js/world/world-travel.js`.
- Inventory canonical IDs and boss item aliases in `js/inventory/quests-inventory.js`.
- Existing battle regression suites: `tests/battle-resource-validation.test.js`, `tests/battle-persistence.browser.mjs`, `tests/pending-battle-persistence.test.js`, and the boss contracts in `tests/gameplay-contracts.test.js`.

### Verification status
- The fixes and regression tests are committed to the isolated PR branch. Fresh CI is required to verify the combined state and then rerun the autonomous campaign.
- No production account, real Link state, Health Connect data, Activity APK history or physical Android device was changed or used.
- Do not mark combat or the game playable until CI shows the Link passing multiple boss encounters, including a retry path, and the campaign/side-quest acceptance checks complete.


### CI test-harness correction — 2026-12-17
- The first combined unit-test run exposed an incorrect assertion regex in the new probability-preview regression: it expected an optional chain before `.battleWinPenalty`, while the valid source expression is `getProfile?.().battleWinPenalty`.
- The production calculation and preview were aligned; only the test's source-pattern matcher was wrong. Corrected in commit `81ee38d`.
- A fresh run `50103861932` is queued to verify the corrected regression and the full combat fixes together.


### QA boss-approach matcher correction — 2026-12-17
- During a second pass over the new boss-approach guard, the source matcher was found to contain a double-escaped whitespace pattern (`\\s`) inside a JavaScript regex literal. That pattern matched a literal backslash instead of whitespace, so a real message such as “Απομένουν 7.550 βήματα προσέγγισης” would not trigger the intended step sync.
- Corrected in commit `62cc613` to match actual whitespace and numeric formatting.
- The existing regression contract checks the exact source pattern; a fresh CI run is required to verify both the approach-step branch and the completed-boss exclusion.


### Boss intro modal contention hardening — 2026-12-17
- A further review of `renderBossPanel()` found that it set `popup.dataset.shownFor` **before** calling `showModal()`. If a daily-reward or other native dialog was already open, `showModal()` could throw; the boss intro was then permanently marked as shown without ever appearing.
- The panel also hid itself when leaving a boss scene without explicitly closing an already-open intro dialog.
- **Fix:** `940339f` closes the intro when the current scene is not a boss encounter, and marks the popup as shown only after `showModal()` succeeds. If another dialog blocks it, the marker is cleared so a later render can retry.
- **Regression:** `2fe9f38` checks both modal-contention retry and closure on scene exit.


### Boss defeat location-state synchronization — 2026-12-17
- A final pass through the boss-loss branch and `js/world/world-travel.js` found that boss defeat changed only `currentAdventureLocation` to Link's House. If optional free-roam was active, `currentLocation()` preferred the stale `worldTravelState.location`, so the map could continue showing the dungeon after Link had returned home.
- **Fix:** `3bb4f42` now exits free-roam, clears any stale route/recovery state, sets the world-travel location to Link's House and refreshes the map after a boss loss.
- **Regression:** `2928bc1` asserts that the boss-loss branch updates both story and world-map location state.


### Post-boss Chapter 6 gate blocker — artifact 50104047605
- **Combat progress confirmed:** with the completed-boss classification and corrected approach-step matcher, the autonomous Link defeated five bosses in the same run: Ball and Chain Trooper, Armos Knights, Lanmolas, Moldorm and Agahnim. It passed the earlier Chapter 2 Armos approach loop and reached Chapter 6 after 30 synthetic days.
- **New stop point:** after Agahnim's victory, Link returned to Chronicle, selected and confirmed the normal route choice, but `#chapterGateContinueBtn` remained hidden. The runner then tapped the final story image repeatedly; no progress occurred. The current final scene is marked as a chapter end, so `advanceStoryScene()` intentionally refuses to advance it; the chapter-access gate must be shown instead.
- **Current status:** boss attack resolution itself worked in this run. The remaining blocker is chapter-completion / choice / next-chapter gate state after the boss victory, not the attack roll.
- **Diagnostics added:** commit `b614f2c` extends the autonomous decision snapshot with the current scene's choice IDs/value, boss IDs/defeat status, final-scene state, computed chapter completion, completed chapter set, prior-chapter completion flags, next-chapter unlock result, and chapter gate visibility. This will identify which exact condition keeps the gate hidden.
- **Do not bypass:** do not force `completedChapters`, synthesize a story choice, or directly set the next chapter. Resolve the real completion condition and add a regression before claiming the chapter transition is fixed.


## Action-by-action trace and Chapter 6 → 7 blocker — 2026-12-17

- Reviewed artifact from CI run `50105581877`, run ID `link-2026-12-17T16-50-02-726Z`. The run completed 30 synthetic days, defeated Agahnim, recorded story choice `1`, and correctly computed Chapter 6 as complete. No page errors or console errors occurred.
- The next chapter was not unlocked because Chapter 7 declares `unlock_events: ["old_man_route_completed"]`. The event was not satisfied. This is a real progression prerequisite, not a boss attack failure and not evidence that the chapter gate button itself is broken.
- The actual next gameplay requirement is to complete the Old Man route at Death Mountain (the `story_sidequest_4_1_2` / `quest_old_man_route` completion evidence) and obtain the Magic Mirror through the real side-quest flow. The chapter gate must remain locked until that event is legitimately recorded. Do not fabricate the event or directly unlock Chapter 7.
- The earlier diagnostic reported `completedChapter=true` and `chapterComplete=true` but only `nextChapterUnlocked=false`; it did not yet expose the exact missing unlock event. This omission is fixed in the QA diagnostics below.
- Commit `30e755e34759b109ceb9088e22d94b1d9040d9c6` adds per-action before/after story-state capture, ordered visible next-action candidates, the expected next enabled action, and Chapter N+1 unlock-event status (each required event with its satisfied flag). Every successful UI tap now records the resulting next-action plan and gate diagnostics alongside its screenshot.
- The action history remains JSONL and isolated to `autonomousQA=1`; it records UI target, tap point/hit target, state before, state after, expected next action, candidate controls, chapter/scene, side quest, and unlock prerequisites. It does not record secrets or use the real player.
- The latest artifact's responsive audit also showed the two story choice controls below the mobile viewport. They are disabled because the choice is already committed; they are not the cause of the missing chapter gate.
- [ ] Re-run CI with the enhanced trace and verify Link discovers/resumes the Old Man side quest through the UI.
- [ ] Continue the full campaign only after this prerequisite is satisfied legitimately; inspect each subsequent chapter's missing unlock events the same way.
- [ ] Android WebView/device verification remains separate and pending.


- Commit `9facab96172877cf8431bc124db89158faaf1844` changes the autonomous decision flow: when the current chapter is complete but the next chapter is held by missing unlock events, Link now opens Missions to inspect and pursue the prerequisite side quest instead of repeatedly tapping the final story image or syncing another day. This uses the real visible UI and does not unlock the chapter directly.
- CI run `50106951249` is validating the enhanced trace and prerequisite-routing change. At the time of this note, dependency installation is still in progress; no pass/fail conclusion is available yet.


## Action trace follow-up: collapsed checklist and false-visible controls — 2026-12-17

- Artifact `autonomous-link-qa-50106951249` confirms the new trace now identifies the exact missing prerequisite: `old_man_route_completed`. The app's catalog identifies its real UI entry as checklist item `quest_old_man_route` in the `named_side_quests` group, at Death Mountain, with Magic Mirror as reward. It is not a Chapter 7 story choice and must be completed through the checklist.
- The previous runner only searched `[data-sidequest-start]:not(:disabled):visible` and selected the first result. The target item lives inside a collapsed `<details class="sidequest-category-frame">`; descendants can have non-zero layout boxes in raw DOM diagnostics while Playwright correctly treats them as hidden. The runner consequently never emitted a `start-sidequest` action and alternated Missions ↔ Chronicle for ten actions.
- Commit `fe18547f4eb80995c55b5769106f5c0de01b202e` now locates the exact `data-sidequest-id="quest_old_man_route"` control, expands its owning details group through the summary, scrolls the actual mobile panel to the control, records enabled/disabled state and real prerequisites, then taps the actual checklist action. Generic side-quest starts also refuse collapsed details.
- Commit `4b9512b150bc7997db69f23a6f0196dc7756feed` improves expected-next-action diagnostics: closed-details descendants and controls outside the viewport/panel are no longer reported as actionable/visible.
- The artifact screenshot after entering Missions showed the old boss panel still occupies the first long region of the mobile Missions scroll area. The panel retains the existing three-column battle layout; this has not been changed. The runner now explicitly scrolls the inner parchment panel to the top before targeting the Old Man checklist, then scrolls the exact target into view. Preserve the existing battle layout preference.
- The same CI run exposed two stale static regression tests (not runtime battle failures): the boss handler test searched for an obsolete event-listener signature, and the runner test selected an earlier `activeTab` occurrence as its slice boundary. Commit `b411d7b4175ed18328957bd99dcaf6e89759b6af` updates both tests to the current source signatures.
- [ ] Verify CI after commits `4b9512b` and `b411d7b`: unit tests must pass and the Link must start the exact Old Man checklist task.
- [ ] If the target action is disabled, use the newly recorded requirement/location state to fix only the unmet prerequisite, not to fabricate completion.
- [ ] Confirm the route travel, 2,000-step objective, Magic Mirror reward, `old_man_route_completed` event, and Chapter 7 unlock through the real UI.


- Follow-up static-test diagnosis: the latest boss-handler regression assertion was still stale because encounter history is intentionally appended before the shared win/loss branch, not inside the loss branch. The current handler signature and runner boundary assertions are now aligned with source; commit `82119f08852de5eabe39e48ca325700b7a193abd` moves the history assertion to the complete handler. The next CI run `50110746728` validates this correction.


## QA calendar is a minimum campaign window; active checklist resume — 2026-12-17

- Run `50110813067` reached Chapter 6, defeated Agahnim, and started `quest_old_man_route` through the real checklist UI. It then stalled after ten actions with no state change; it did **not** run out of a 30-day hard cap. The run metadata advertised 60 virtual days, and the runner only consumed 30 synthetic days before the no-progress guard fired.
- Root cause: the Chapter 7 missing-event handler ran on every decision while the Old Man route was already active. It repeatedly navigated Missions ↔ Chronicle and prevented the generic active-checklist handler from calling the real step sync. The active-quest resume branch also recognized only type `mission`, not `checklist`.
- Commit `884c9bc84900d4d86e19cd34f9158a0fb4516fbe` fixes both conditions: the missing-event routing now yields when `quest_old_man_route` is already active, and active `checklist` quests resume in Missions exactly like active missions so the normal synthetic-day/step synchronization can progress them.
- QA calendar window expanded from 60 to 180 days (`dateOffset(179)`, run metadata `virtualDays:180`). This is a minimum available campaign history window, **not** a game completion cap. Production daily step goals, per-day step calculations, quest requirements, rewards, and chapter unlock events remain unchanged. The QA runner must continue until the campaign and required optional quests finish, subject only to the independent action/time safety guards.
- Prior artifact verified all 30 generated days matched adaptive daily goal + exactly 2,000 steps. No page or console errors. No real player, Health Connect, or production Supabase data was used.
- [ ] Re-run CI and verify the active Old Man checklist advances using additional synthetic days, completes its actual route and 2,000-step requirement, awards Magic Mirror, records `old_man_route_completed`, and unlocks Chapter 7.

- Additional follow-up from the same artifact: after the checklist starts, its rerender collapses the category again. The active progress/cancel controls are inside that collapsed `<details>`, so the generic visible-cancel selector cannot see them. The runner now explicitly reopens the active Old Man group, scrolls the active control into view, and calls the normal QA step-sync hook; it clicks the real completion control only when the game reports the actual target reached.
- The stall fingerprint now includes the active checklist's own progress and travel progress maps. Previously it tracked only the world-travel NPC progress field, so valid checklist progress could be mistaken for a frozen game. The no-progress guard remains as a safety net, but it no longer ignores progress in this quest type.


## Active Old Man checklist UI and calendar-day gate removal — 2026-12-17

- Reviewed CI artifact `50110813067`: the real start button for `quest_old_man_route` was tapped successfully and `activeSideQuestId` became `quest_old_man_route`. The screenshot immediately after start showed the checklist categories collapsed. The active progress/cancel controls are children of the checklist category's `<details>`; `renderMissions()` rebuilt that category without the `open` attribute. This is a production UI defect, not an absent quest definition.
- Fix: `renderMissions()` now keeps the checklist category expanded whenever its checklist quest is active, so the real progress and cancel controls remain visible after every render.
- Calendar-day gate removed from campaign chapter unlocking. Chapter 14 no longer waits for day 30; chapter progression depends on completed prior chapters and configured story events. Daily activity records and per-date step-credit protections remain intact; they are not campaign completion limits.
- Regression coverage updated: active checklist disclosure remains open; Dark World still requires `old_man_route_completed`; final chapter can unlock with zero elapsed campaign days once all prior chapters are complete.
- Pending: CI verification, real Old Man route completion, Magic Mirror award, event persistence and Chapter 7 unlock. No merge/deploy performed.


- CI follow-up: the regression run found one stale `tests/admin-demo.test.js` assertion that only accepted `activeQuestForResume.type==='mission'` even though the runner correctly resumes both `mission` and `checklist` quests. Updated the assertion to cover both types (commit `21b7b32`). A separate existing first-choice playthrough intermittently failed because an open travel encounter dialog intercepted a Chronicle navigation tap; this is unrelated to the Old Man quest and remains a separate UI-test blocker.
- QA calendar now starts on the current date rather than pre-aging the synthetic player by 179 days. It advances only as the normal per-date gameplay ledger consumes dates; there is no 30-day campaign unlock requirement or finite calendar cap. The date ledger is retained because it is part of the actual daily step-credit model.


## Visual QA coverage expansion — 2026-12-17

- The first responsive artifact exposed useful Chronicle and Missions screenshots, but the responsive pass only captured whichever tab was active when the campaign runner stopped. That was insufficient to audit the complete five-tab interface.
- Added a dedicated 390×844 viewport visual pass that visits and captures **Chronicle, Map, Items, Missions, and Settings** individually after dismissing first-visit guides and queued daily-reward overlays. Each capture records horizontal overflow, off-viewport controls, and intercepted control centers in the JSONL log and summary.
- Menu captures use viewport screenshots rather than full-page screenshots so fixed bottom navigation is represented at its actual viewport position.
- This is diagnostic coverage only: it does not change player progress, game state, or production data. Awaiting CI artifact review before recording visual findings or making any appearance changes.
