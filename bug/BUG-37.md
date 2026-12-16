# BUG-37 — Stale service-worker cache can hide merged fixes

**Status:** FIXED / MERGED / DEPLOYED — DEVICE VERIFICATION REQUIRED  
**Detected:** 16/12/2026  
**Merged PR:** [#263](https://github.com/seemsfunny21/zeldatraveler/pull/263)
**Merge commit:** `f861723ff4a775e8a7c64ddb11aeabb1bf168c55`

## Symptom / risk

Several application fixes were merged while the service-worker cache version and all versioned asset URLs remained `20261216-diag1`. A device with that existing cache could continue running older JavaScript after deployment, making the fixes appear ineffective.

## Root cause

`sw.js` still declared `CACHE_VERSION = '20261216-diag1'`, and the 28 versioned asset references in `index.html` still used the same query version. The cache key therefore did not change when the new application code was merged.

## Fix in PR #263

- Bump the unified service-worker cache version to `20261216-mobilefix2`.
- Update all versioned asset URLs in `index.html`.
- Update the cache-version regression assertion.

## Verification

- PR #263 Actions run [49881945212](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49881945212): **success**.
- 325/325 unit/regression tests passed; browser smoke and pending-battle persistence passed.
- The cache version is now `20261216-mobilefix2` in `sw.js` and the 28 versioned asset references in `index.html`.
- **Still required:** successful Pages deployment of the merged commit, then normal Android Chrome verification. Do not clear cookies, localStorage, site data or game progress.

This cache bump is required before treating the BUG-33 device test as meaningful.
