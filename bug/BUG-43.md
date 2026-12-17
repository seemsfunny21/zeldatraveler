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

**CLOSED AS NON-REPRODUCIBLE CI FLAKE — DIAGNOSTICS RETAINED.**  
Reopen only if the route fails again; the diagnostic output will then capture the missing runtime evidence.
