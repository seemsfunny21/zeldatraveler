# BUG-31 — Use the latest local version when resolving an in-flight cloud conflict

**Status:** Fix implemented in PR #246; CI verification pending.  
**Detected:** 16/12/2026  
**Affected area:** Account cloud synchronization / world travel.

## Symptom

A route arrival can be saved locally while an earlier cloud save request is still in flight. If that earlier request then returns HTTP 409, conflict recovery may compare the last cloud-synced version with the request-start version rather than the newest local version.

## Root cause

`saveZeldaCloudStateNow()` captured `localStateVersion` before awaiting the network request. The 409 handler then used that captured value to decide whether the local account state was still unsynced. A local change made during the request could therefore be present in `localConflictState` but fail the stale version comparison, allowing the remote snapshot to replace it.

## Fix

- Re-read `zeldaTravelerLocalUpdatedAtV1` after the conflict response arrives.
- Include the current world-travel local timestamp in that comparison.
- Compare the resulting latest local version with the last cloud-synced state version.
- Keep the existing request-start version for recording which snapshot the successful request actually sent.

## Regression coverage

- Add an asynchronous regression scenario in `tests/cloud-travel-conflict.test.js`: hold a cloud save promise in flight, update the local travel timestamp, then reject with HTTP 409 and verify recovery reads the newer timestamp.
- Verify the same helper refuses to classify local progress as belonging to a different player.
- Re-run the complete browser smoke test, pending-battle persistence test and all three full campaign playthroughs.
- Confirm the Hyrule Castle arrival remains persisted after the asynchronous cloud conflict path.

## Relationship to BUG-29

BUG-29 protects newer travel snapshots during cloud conflicts. BUG-31 closes a remaining race in that protection: the version comparison itself must be based on the latest local state when the conflict response is handled.
