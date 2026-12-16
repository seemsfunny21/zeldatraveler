# BUG-35 — Guest welcome overlay lacked an explicit Continue action

**Status:** FIXED / MERGED  
**Detected:** 16/12/2026  
**PR:** [#259](https://github.com/seemsfunny21/zeldatraveler/pull/259)  
**Merge commit:** `189741f3500f69afdba60ddd02a55a94d1e559a8)

## Root cause

The guest welcome overlay had no explicit primary continue action; the checkbox was the only obvious dismissal control.

## Fix

Added a visible touch-friendly Continue button while preserving the optional remember/dismiss preference. Outside-click and Escape dismiss the overlay for the current visit. Added regression coverage.

## Verification

PR #259 validation passed: 321/321 unit/regression tests, browser gameplay smoke and pending-battle persistence.
