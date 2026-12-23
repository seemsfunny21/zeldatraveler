# BUG-29 — Preserve newer travel progress during cloud save conflicts

**Status:** Fix proposed in PR #243; browser/CI verification pending.  
**Detected:** 16/12/2026  
**Affected area:** Account cloud synchronization / world travel.

## Symptom

During the browser gameplay smoke test, a Light World route could be observed as completed and then the immediately following persisted-state read could return an empty location. The existing run failed at the assertion that the route had reached Hyrule Castle.

## Root cause identified in conflict recovery

In `saveZeldaCloudStateNow()`, an HTTP 409 conflict restored the latest remote snapshot unless either side contained a pending encounter. A newer local travel snapshot without a pending battle was therefore not protected. This could roll back route progress or the player's current travel location when another cloud write advanced the remote version.

## Fix proposed

- Compare the account-scoped local travel timestamp with the last cloud-synced travel timestamp.
- When the local travel snapshot is newer, merge it into the latest remote game state rather than replacing it.
- Keep `currentAdventureLocation` paired with that newer travel snapshot.
- Preserve the local battle state when a pending encounter is involved.
- Retry the cloud save after conflict recovery.

## Verification

- Added `tests/cloud-travel-conflict.test.js` to assert the conflict-recovery contract.
- Full Node regression suite and browser smoke test must pass before this issue is marked resolved.
- Do not mark the fix as complete until PR #243 and the combined integration workflow pass.
