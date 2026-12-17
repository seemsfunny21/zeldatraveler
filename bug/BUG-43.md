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

## Investigation

Added diagnostic reporting to the browser smoke failure path: API availability, game mode, reset-baseline binding visibility, date validation, and browser/console errors. This is diagnostic-only; it does not change player progress or route requirements.

## Safety

Do not bypass route step requirements, invent activity rows in production, clear activity history, reset Link's save, or modify player cloud data. The test uses synthetic rows only inside an isolated Playwright browser context.

## Status

**OPEN — ROOT CAUSE NOT YET CONFIRMED.**  
Do not mark fixed until the new diagnostic CI run identifies the cause, a targeted correction is implemented, and the full relevant checks pass.
