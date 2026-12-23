# BUG-36 — Login and remember-device dialog markup was missing

**Status:** FIXED / MERGED  
**Detected:** 16/12/2026  
**PR:** [#260](https://github.com/seemsfunny21/zeldatraveler/pull/260)  
**Merge commit:** `5e7f7dc856f153802fd8e970a78650389947d70f)

## Symptom

The Settings action «Έχω λογαριασμό» did nothing.

## Root cause

`js/account/account-dialogs.js` returned early unless both `#zeldaLoginWizard` and `#zeldaRememberDialog` existed. Neither element was present in `index.html`, so `window.openZeldaLoginDialog` and `window.askZeldaRememberDevice` were never defined.

## Fix

Restored the login fields, submit/error controls and remember-device choice. Both dialogs are mounted before the script that initializes them. The existing account API, credential validation and cloud restore flow are reused.

## Verification

PR #260 validation passed: 322/322 unit/regression tests, browser gameplay smoke and pending-battle persistence. No account credentials or saved progress were reset.
