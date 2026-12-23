# BUG-34 — Diagnostics ZIP central-directory header was malformed

**Status:** FIXED / MERGED  
**Detected:** 16/12/2026  
**PR:** [#258](https://github.com/seemsfunny21/zeldatraveler/pull/258)  
**Merge commit:** `2bfcd5868991ef9bbe0dbbe4812c1c350fa1b391)

## Root cause

The ZIP central-directory header writer omitted one 16-bit field (internal-file attributes), leaving each central-directory record two bytes short.

## Fix

Added the missing 16-bit field and a regression assertion for the complete header layout.

## Verification

PR #258 validation passed: 321/321 unit/regression tests, browser gameplay smoke and pending-battle persistence. The corrected writer is present in `main`.

The earlier malformed archive should not be used as evidence for subsequent diagnostics. Generate a fresh archive from the deployed corrected version.
