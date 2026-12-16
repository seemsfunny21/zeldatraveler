# Zelda Traveler — Bug register

**Last updated:** 16/12/2026  
**Production branch:** `main`  
**Integrated commit:** `f928579c7466ce32bdaddb057508b130f28891e9` (PR #241)

## Current validation status

- **Integration validation:** [run #49795084822](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49795084822) passed all 11 validation stages, including browser gameplay smoke, pending-battle persistence and all three full campaign playthroughs.
- **Post-merge validation:** [run #49802696903](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49802696903), attempt 1, reproduced the Hyrule Castle arrival assertion in browser smoke. Attempt 2 passed all validation stages, including all 315 unit/regression tests, browser smoke, pending-battle persistence and all three full campaign playthroughs.
- **GitHub Pages:** [deployment run #49802693820](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49802693820) completed successfully.
- **Android debug APK:** [build run #49807156540](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49807156540) passed build and signature verification and uploaded `zeldatraveler-native-debug`. This is the initial Compose starter, not a completed native game port.
- **Android release / device validation:** no permanently signed release APK or physical-device validation is confirmed. Login/cloud restore, battle persistence and Health Connect still require real-device testing.
- **Current follow-up:** [BUG-31 / PR #246](https://github.com/seemsfunny21/zeldatraveler/pull/246) addresses a remaining in-flight cloud conflict version race. Its unit/regression tests and browser smoke have passed; pending-battle persistence and the three full playthroughs are still running.

The earlier failures listed in the historical audit below refer to an older baseline run. They are retained as history and must not be interpreted as the current test status.

## Bug records

### Recovered regression records
- [BUG-03](./BUG-03.md) · [BUG-04](./BUG-04.md) · [BUG-05](./BUG-05.md) · [BUG-06](./BUG-06.md)
- [BUG-07](./BUG-07.md) · [BUG-08](./BUG-08.md) · [BUG-09](./BUG-09.md)
- [BUG-11](./BUG-11.md) · [BUG-12](./BUG-12.md) · [BUG-13](./BUG-13.md) · [BUG-14](./BUG-14.md)
- [BUG-15](./BUG-15.md) · [BUG-16](./BUG-16.md) · [BUG-17](./BUG-17.md) · [BUG-18](./BUG-18.md) · [BUG-19](./BUG-19.md)
- [BUG-21](./BUG-21.md) · [BUG-22](./BUG-22.md) · [BUG-23](./BUG-23.md) · [BUG-24](./BUG-24.md) · [BUG-25](./BUG-25.md) · [BUG-26](./BUG-26.md) · [BUG-27](./BUG-27.md) · [BUG-28](./BUG-28.md)

### Cloud / integration regressions
- [BUG-29 — Preserve newer travel progress during cloud save conflicts](./BUG-29.md)
- [BUG-30 — Align pending-battle regression assertion with merged conflict recovery](./BUG-30.md)
- [BUG-31 — In-flight cloud conflict version race](https://github.com/seemsfunny21/zeldatraveler/pull/246) — follow-up validation in progress.

## Historical audit

- [FINAL_AUDIT_2026-12-16.md](./FINAL_AUDIT_2026-12-16.md) records the earlier baseline failures and the original resolution plan.
- Historical targeted PASS results remain useful evidence, but the latest post-merge validation above is authoritative for current readiness.

## Release gate

Do not declare Zelda Traveler fully complete until:
1. BUG-31 passes the full regression/browser/campaign workflow and is merged to `main`.
2. The bug register is merged to `main`.
3. Superseded bug-only PRs remain closed after confirming their fixes are included in PR #241.
4. The Android app is integrated with the actual game state and the physical-device login, cloud restore, battle persistence and Health Connect flows are verified.
