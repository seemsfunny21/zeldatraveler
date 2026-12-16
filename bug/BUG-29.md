# BUG-29 — Preserve newer travel progress during cloud save conflicts

**Status:** Integrated into `main`; the post-merge browser smoke passed on CI attempt 2. A remaining in-flight timestamp race is tracked separately in [BUG-31 / PR #246](https://github.com/seemsfunny21/zeldatraveler/pull/246).  
**Detected:** 16/12/2026  
**Affected area:** Account cloud synchronization / world travel.

## Symptom

During the browser gameplay smoke test, a Light World route could be observed as completed and then the immediately following persisted-state read could return an empty location. This indicates that a newer local travel arrival can be rolled back by an asynchronous cloud state update.

## Root cause

In `saveZeldaCloudStateNow()`, an HTTP 409 conflict could restore the latest remote snapshot unless either side contained a pending encounter. A newer local travel snapshot without a pending battle was therefore not protected. This could roll back route progress or the player's current travel location when another cloud write advanced the remote version.

## Fix integrated

- Compare the account-scoped local travel timestamp with the last cloud-synced travel timestamp.
- When the local travel snapshot is newer, merge it into the latest remote game state rather than replacing it.
- Keep `currentAdventureLocation` paired with that newer travel snapshot.
- Preserve the local battle state when a pending encounter is involved.
- Retry the cloud save after conflict recovery.

## Verification

- Added `tests/cloud-travel-conflict.test.js`.
- Integration validation run [#49795084822](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49795084822) passed, including browser gameplay smoke and pending battle persistence.
- Post-merge validation run [#49802696903](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49802696903), attempt 1, reproduced the Hyrule Castle arrival assertion.
- Attempt 2 of the same post-merge run passed all 11 validation stages, including the Hyrule Castle browser smoke, pending battle persistence and all three full campaign playthroughs.
- A narrower race in which local progress changes while a cloud save request is still in flight was then identified and recorded as BUG-31. That follow-up must pass its own full CI before cloud conflict recovery is considered fully closed.

## Follow-up

Do not treat BUG-29 as fully closed until BUG-31 is merged and its full validation passes.
