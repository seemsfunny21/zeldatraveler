# BUG-32 — First cloud-save conflict can restore an empty travel location

**Status:** FIXED / MERGED  
**Detected:** 16/12/2026  
**PR:** [#261](https://github.com/seemsfunny21/zeldatraveler/pull/261)  
**Merge commit:** `9701d59633da547339ab7285322b9055a927fbef)

## Symptom

The browser smoke test intermittently completed a Light World route, then observed an empty `worldTravelState.location` instead of `Hyrule Castle`.

## Root cause

During the first cloud save, `zeldaTravelerCloudPlayerIdV1` may not yet be written because it is set only after a successful cloud response. Conflict recovery treated that marker as the only proof that the local state belonged to the active player. However, the account-scoped local snapshot is synchronously written before the request and already carries the verified `playerId`. A 409 during that first save could therefore cause recovery to apply the empty remote snapshot and discard the newer local route from memory.

## Fix

Conflict recovery now accepts either:
- the existing synced-player marker matching the active player; or
- the account-scoped local snapshot whose validated `playerId` matches the active player.

The snapshot remains account-scoped; no state from a different player can be applied.

## Verification

- GitHub Actions run [49880683994](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49880683994): **success**.
- 323/323 unit and regression tests passed.
- Browser gameplay smoke passed: route creation, persistence, completion, shop access and map marker.
- Pending-battle persistence browser test passed.
- Full campaign tests were skipped as intended by the manual-only CI policy.

No player progress or localStorage was reset.
