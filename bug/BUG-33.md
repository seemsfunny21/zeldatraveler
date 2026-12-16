# BUG-33 — Invisible daily reward dialog backdrop blocks mobile input during startup

**Status:** MERGED — CACHE BUST PENDING; DEVICE VERIFICATION BLOCKED UNTIL PR #263 DEPLOYS  
**Detected:** 16/12/2026  
**Merged PR:** [#262](https://github.com/seemsfunny21/zeldatraveler/pull/262)
**Required cache-bust PR:** [#263](https://github.com/seemsfunny21/zeldatraveler/pull/263)
**Merge commit:** `94558991455c4f37c8f44de284c7fb0c3b22967c`  
**Supersedes:** PRs #254 and #257 (closed as stale/superseded)

## Symptom

On normal Android Chrome, taps and single-finger scrolling did not reach page controls; incognito mode worked. Pinch zoom remained functional.

## Diagnostic evidence

The uploaded startup diagnostic archive showed:
- `dailyRewardDialog` opened at approximately 492 ms while `body.zt-loading` still hid the app shell.
- The dialog had a 0×0 layout rectangle, but remained a native modal with `::backdrop` in the browser top layer.
- Pointer/touch/click events repeatedly targeted `html`, consistent with the invisible backdrop intercepting interaction.
- No missing resource or JavaScript runtime failure explained the behaviour.

## Fix in PR #262

- Do not show reward notices while `body.zt-loading` is active.
- Dispatch `ztStartupReady` after removing the loading class.
- Retry the queued reward notice once startup is ready.
- Add a focused regression test.

## Verification

- PR #262 Actions run [49881090680](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49881090680): **success**.
- 325/325 unit and regression tests passed.
- Browser gameplay smoke and pending-battle persistence passed.
- Merge completed and Pages deployment for app code succeeded on run [49881648745](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49881648745).
- A stale-cache risk was then found: the service worker still used `20261216-diag1`. PR #263 bumps the cache version and must pass/deploy before device testing.
- **Still required:** test taps and one-finger scrolling on normal Android Chrome (not only Incognito), after PR #263 deployment.

Do not ask the player to clear cookies, site data, localStorage or reset progress.
