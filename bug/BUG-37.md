# BUG-37 — Stale service-worker cache can hide merged fixes

**Status:** FIX IMPLEMENTED — CI PENDING  
**Detected:** 16/12/2026  
**Current PR:** [#263](https://github.com/seemsfunny21/zeldatraveler/pull/263)

## Symptom / risk

Several application fixes were merged while the service-worker cache version and all versioned asset URLs remained `20261216-diag1`. A device with that existing cache could continue running older JavaScript after deployment, making the fixes appear ineffective.

## Root cause

`sw.js` still declared `CACHE_VERSION = '20261216-diag1'`, and the 28 versioned asset references in `index.html` still used the same query version. The cache key therefore did not change when the new application code was merged.

## Fix in PR #263

- Bump the unified service-worker cache version to `20261216-mobilefix2`.
- Update all versioned asset URLs in `index.html`.
- Update the cache-version regression assertion.

## Verification required

1. PR #263 CI passes.
2. Merge and successful GitHub Pages deployment.
3. On normal Android Chrome, confirm the new service worker activates and the page loads the updated bundle.
4. Verify taps and one-finger scrolling without clearing cookies, localStorage, site data or resetting game progress.

This cache bump is required before treating the BUG-33 device test as meaningful.
