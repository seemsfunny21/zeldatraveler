# BUG-33 — Invisible daily reward dialog backdrop blocks mobile input during startup

**Status:** FIX IMPLEMENTED — CI PENDING; DEVICE VERIFICATION REQUIRED  
**Detected:** 16/12/2026  
**Current PR:** [#262](https://github.com/seemsfunny21/zeldatraveler/pull/262)  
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

## Verification still required

1. PR #262 CI must pass, including browser gameplay smoke and pending-battle persistence.
2. Merge and successful GitHub Pages deployment.
3. Test taps and one-finger scrolling on normal Android Chrome (not only Incognito).

Do not ask the player to clear cookies, site data, localStorage or reset progress.
