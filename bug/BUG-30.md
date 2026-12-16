# BUG-30 — Keep pending-battle regression assertion aligned with merged conflict recovery

**Status:** Fixed and integrated into `main`.  
**Detected:** 16/12/2026  
**Affected area:** Cloud save conflict recovery / pending battle regression tests.

## Symptom

After BUG-29 changed cloud conflict recovery to preserve a newer local travel snapshot, the pending-battle regression test still expected the previous exact source-code structure. The test failed even though the intended merge contract had changed.

## Fix

- Update the regression assertion to verify the merged state includes the newer local travel snapshot.
- Verify that local battle state is retained when either the local or remote snapshot contains a pending encounter.
- Verify that the merged state is written back before retrying the cloud save.

## Verification

- Included in the integration branch and merged to `main` through PR #241.
- Integration validation run [#49795084822](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49795084822) passed, including the pending-battle persistence browser regression.
- Post-merge validation run [#49802696903](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49802696903), attempt 1, passed the pending-battle persistence browser regression.
