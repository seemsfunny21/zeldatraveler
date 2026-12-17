# BUG-44 — Rotated boss popup fight button ignores mobile touch activation

**Date found:** 2026-12-17  
**Status:** Fix implemented in PR #280; CI and Android verification pending.

## Reproduction

- Run the isolated autonomous Link player at a 390×844 mobile viewport.
- Reach a boss encounter with the boss ready.
- Tap `#bossPopupFightBtn` in the portrait battle dialog.
- The Playwright touch action completes and hit-testing reports the button as the target, but the native dialog remains open and the active tab does not move to Missions. The runner repeatedly tapped the same button.
- Evidence: autonomous QA run 50018999502, screenshots such as `00096-after-open-boss-fight-from-popup.png`; event log showed repeated `open-boss-fight-from-popup` actions with no gameplay state transition.

## Cause / scope

The battle dialog is rotated 90° in portrait mode. On this transformed native-dialog button, the mobile touch path can deliver `pointerup` without a synthesized `click`. The existing action was wired only to `click`, so the touch appeared to succeed while no game action occurred.

## Fix in PR #280

- Added a touch-only `pointerup` fallback for the boss popup fight button.
- Both `click` and touch `pointerup` call the same guarded action; a per-button flag prevents double activation.
- Reset the guard when a different boss is displayed.
- Updated the autonomous player to tap the actual `#bossFightBtn` after the popup switches to Missions.
- The runner's no-progress fingerprint now tracks scene/quest/travel progress rather than daily step totals, so repeated UI taps cannot look like progress just because synthetic steps are accumulating.

## Verification still required

- CI must show the popup closes, Missions opens, and the actual boss fight resolves.
- Continue through victory and defeat/retry paths.
- Verify on a real Android Chrome/WebView device before marking this bug closed.
