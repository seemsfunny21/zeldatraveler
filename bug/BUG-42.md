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
- Fresh PR CI run [49993506423](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49993506423) passed: syntax/structure, Settings regression, unit/regression, browser gameplay smoke and pending battle persistence browser regression all passed. Full campaign playthroughs were skipped by design.

## Status

**FIXED / MERGED / DEPLOYED.**  
Merged by squash in commit `51f37d29d2a9a652ecda67a0b4cb74ecc9e253aa` (PR #270). Main validation run [49993949361](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49993949361) and GitHub Pages deployment run [49993947766](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49993947766) both succeeded. Android device verification remains required to exercise a real Keystore write failure.

## Safety

No player records, step history, tokens, cookies, site data or game progress were reset or deleted by this work.
