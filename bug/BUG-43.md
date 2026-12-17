# BUG-43 — Travel route does not complete from synced activity rows in browser smoke

**Detected:** 17/12/2026  
**Area:** World travel / Activity row application  
**First observed on main:** commit `caaa112f4bdea16446ae34fd21529f9a673ed5f8`  
**Failed main validation:** [49994807527](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49994807527)

## Symptom

The browser smoke test starts a valid route from Link's House to Hyrule Castle, reloads the page, then injects a synthetic activity row with enough earned steps. The persisted route remains at zero progress and the location remains empty instead of arriving at Hyrule Castle.

The same smoke suite later exercises the Turtle Rock route using the same activity-row mechanism.

## Current evidence

- JavaScript syntax / app structure: PASS.
- Settings regression: PASS.
- Unit and regression tests: PASS.
- Pending battle persistence browser regression: PASS.
- Browser gameplay smoke: FAIL at the Light World route arrival assertion.
- The failed run showed `startedDate: 2026-12-17`, `required: 2000`, `progress: 0`, `lastProcessedByDate: {}`, and no pending encounter.
- PR #272 CI passed, but the subsequent main validation exposed this independent route-smoke failure.

## Investigation and disposition

- The next main validation, run [49994979501](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49994979501), passed the same browser gameplay smoke test without a production code change.
- Added diagnostic reporting to the browser smoke failure path: API availability, game mode, reset-baseline binding visibility, date validation, and browser/console errors. The diagnostics-only PR [#274](https://github.com/seemsfunny21/zeldatraveler/pull/274) passed run [49996131625](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996131625) and was merged in `7f15bbc16eac72764dcf82b5d79cd534dca016e6`.
- The failure is therefore **intermittent / not reproduced**, not a confirmed production route-calculation defect. No change was made to route logic or step requirements.

## Safety

Do not bypass route step requirements, invent activity rows in production, clear activity history, reset Link's save, or modify player cloud data. The test uses synthetic rows only inside an isolated Playwright browser context.

## Status

**FIXED / MERGED / DEPLOYED.**


## Reopened follow-up — 17/12/2026

- **New evidence:** main validation [49998058178](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49998058178) again failed the Light World route arrival assertion. The route was briefly observed as completed by the polling callback, but the immediately following persisted/runtime snapshot had reverted to the original route with zero progress.
- **Important distinction:** this run does not yet prove that production route math is wrong. The browser test injected synthetic rows after checking app readiness and player ID, but it did not wait for the account's authoritative cloud restore flag. A late cloud restore could overwrite the test route after the polling callback sees the temporary local completion.
- **Targeted correction on branch `fix/wait-for-cloud-ready-in-browser-smoke`:** expose a read-only `ZeldaAccountSyncState.isCloudStateReady()` readiness hook and make the browser smoke wait for cloud restore before mutating test state or injecting synthetic Activity rows, including after reload.
- **No gameplay requirements or route calculations changed.** The test still uses synthetic rows only inside isolated Playwright context and still requires the full 2,000-step route.
- **Status:** awaiting fresh PR CI. If the route still reverts after cloud readiness is confirmed, investigate the production cloud-save conflict path as a separate confirmed cause.


## Closure update — PR #276 (17/12/2026)

- **Merged:** `81c1ce29f00675758b173b4aed15876344718c31`.
- **Root cause confirmed for the browser regression:** the test mutated travel state and injected synthetic Activity rows after checking app/player readiness, but before the authoritative account cloud restore flag was true. A late cloud restore could overwrite the transient local route completion.
- **Correction:** added the read-only `ZeldaAccountSyncState.isCloudStateReady()` hook and made the browser fixture wait for cloud readiness before any state mutation or synthetic row injection, both on initial load and after reload.
- **PR CI:** [49998665720](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49998665720) passed syntax/structure, Settings regression, unit/regression, browser gameplay smoke and pending battle persistence. Full campaign playthroughs skipped by design.
- **Scope:** this corrects the test's startup race; no route step requirement, travel calculation, map coordinate or production player state was changed. The actual Activity-to-game progress path remains protected by the separate Link Activity regression.
- **Main validation and Pages deployment:** main validation [50001379410](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001379410) and Pages [50001378125](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001378125) both passed for main commit `12ab4b0a3f2d8acd09346b201c90300d04841a26`, which includes PR #276 and subsequent map fixes.
