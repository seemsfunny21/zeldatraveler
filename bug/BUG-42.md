# BUG-42 — Stale native Zelda player token after failed secure save

**Detected:** 17/12/2026  
**Related area:** Activity APK / Zelda WebView account-session persistence  
**PR:** [#270](https://github.com/seemsfunny21/zeldatraveler/pull/270)

## Symptom and root cause

When a newly issued Zelda player token is saved with “remember this device”, the WebView first stores the new token locally and then asks the Android native bridge to persist it in the secure Keystore. If the native save fails or times out, the previous native token could remain in place. The token getter prioritizes the native token, so a later restore could use the stale credential instead of the newly authenticated local fallback.

## Fix

- If the native secure save succeeds, keep the new token in the in-memory native-token cache.
- If the native secure save fails, explicitly clear the stale native credential while preserving the newly issued local token as fallback.
- Do not clear the Zelda account, Activity pairing, step history, cloud state or game progress.

## Regression coverage

- `tests/account-intro-gate.test.js` verifies the failed native-save branch clears the stale native credential and leaves the local fallback available.
- The initial PR CI run [49986284628](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49986284628) found a defect in the test itself: its source slice ended at the earlier `clearZeldaPlayerTokenInNative` declaration and therefore inspected an empty string. The test boundary was corrected to the later `clearZeldaPlayerToken()` declaration.
- The corrected test and PR must pass fresh CI before merge.

## Status

**FIX IMPLEMENTED — REGRESSION TEST REPAIRED — CI PENDING.**  
Not merged or deployed yet. Android device verification remains required to exercise a real Keystore write failure.

## Safety

No player records, step history, tokens, cookies, site data or game progress were reset or deleted by this work.
