# BUG-33 — Invisible daily reward dialog backdrop blocks mobile input during startup

**Status:** MERGED / DEPLOYED — DEVICE VERIFICATION REQUIRED  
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
- The stale-cache risk was corrected by PR #263: cache version `20261216-mobilefix2` is deployed (Pages run [49882394256](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49882394256)).
- **Still required:** test taps and one-finger scrolling on normal Android Chrome (not only Incognito). Refresh the page once so the updated service worker activates; do not clear saved data.

Do not ask the player to clear cookies, site data, localStorage or reset progress.
