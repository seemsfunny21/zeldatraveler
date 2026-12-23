# Zelda Traveler — Ενιαίο αρχείο προόδου και κανόνες αποφυγής επαναλαμβανόμενων διορθώσεων

**Τελευταία ενημέρωση:** 17/12/2026  
**Κλάδος αναφοράς:** `main`  
**Τελευταίο code merge:** `7164df0e28d0e0e4b90cc7663f40872ef03bc6a8` (PR #278; Dark World map image-fit alignment). Latest test-only merge: PR #279 / `a3db01de2f8343fa541a42f3f7cfe16bb4a97377`.  
**Σκοπός:** Μία πηγή αλήθειας για διορθώσεις, merges, tests, deployments και ανοικτά θέματα. Πριν από κάθε νέα εργασία ελέγχεται πρώτα αυτό το αρχείο και το αντίστοιχο BUG-ID.

## 1. Αμετάβλητοι κανόνες εργασίας

1. **Ένα πρόβλημα = μία κανονική εγγραφή (canonical bug).** Αναζήτηση πρώτα σε BUG-*.md, audits, `FIXED_AND_MERGED.md`, ανοικτά PR, branches και commits. Αν πρόκειται για ίδιο root cause, ενημερώνεται η υπάρχουσα εγγραφή.
2. **Δεν ξαναδιορθώνουμε κλειστό θέμα χωρίς νέα απόδειξη.** Απαιτείται νέα αναπαραγωγή ή σαφές regression μετά το merge.
3. **Κώδικας ≠ ολοκλήρωση.** Χρειάζονται regression test, browser/runtime test, merge, deployment και πραγματική συσκευή όπου απαιτείται.
4. **Καμία διπλή εργασία.** Ελέγχουμε ανοικτά PR/branches και ήδη ενσωματωμένα commits πριν ανοίξει νέο PR.
5. **Ένα σαφές θέμα ανά PR.** Δεν συνδυάζουμε ανεξάρτητα bugs.
6. **Δεν χαλαρώνουμε tests για πράσινο CI.** Αλλαγή assertion επιτρέπεται μόνο όταν τεκμηριώνεται η σωστή canonical συμπεριφορά.
7. **Full campaign tests παραμένουν χειροκίνητα.** Καθημερινό CI εκτελεί focused regression και browser smoke.
8. **Προστασία προόδου.** Δεν ζητείται clear cookies/site data/localStorage ή reset παιχνιδιού ως workaround.

## 2. Υποχρεωτική ροή κλεισίματος

| Βήμα | Απαιτούμενο τεκμήριο |
|---|---|
| Ταυτοποίηση | BUG-ID, παλιό PR/commit και γιατί δεν είναι duplicate |
| Αναπαραγωγή | Ακριβή βήματα, συσκευή/browser, expected vs actual |
| Root cause | Αρχεία/συναρτήσεις και τεχνική αιτία |
| Διόρθωση | PR, commit SHA, regression guard |
| Επαλήθευση | Στοχευμένα tests και σχετικό browser/runtime scenario |
| Ενσωμάτωση | Merge commit στο `main` |
| Ανάπτυξη | Επιτυχές GitHub Pages deployment |
| Κλείσιμο | Πραγματική συσκευή όπου απαιτείται |

Καταστάσεις: **OPEN**, **FIX IMPLEMENTED**, **VERIFIED — TARGETED**, **MERGED — DEPLOYMENT PENDING**, **NEEDS DEVICE VERIFICATION**, **CLOSED**, **REOPENED**. Ένα test pass δεν σημαίνει αυτόματα CLOSED.

## 3. Τρέχουσα εικόνα — 16/12/2026

### Επιβεβαιωμένα merges

| BUG / PR | Θέμα | Merge commit | Επαλήθευση |
|---|---|---|---|
| PR #256 | Story canon και 13 baseline regression assertions | `3f78c6d95939f75b6ef7bb742a5250b7ce396a9d` | 320/320 tests + browser smoke + battle persistence PASS |
| BUG-34 / PR #258 | Malformed diagnostics ZIP | `2bfcd5868991ef9bbe0dbbe4812c1c350fa1b391` | 321/321 tests + browser smoke + battle persistence PASS |
| BUG-35 / PR #259 | Guest welcome Continue action | `189741f3500f69afdba60ddd02a55a94d1e559a8` | 321/321 tests + browser smoke + battle persistence PASS |
| BUG-36 / PR #260 | Missing login/remember-device dialog markup | `5e7f7dc856f153802fd8e970a78650389947d70f` | 322/322 tests + browser smoke + battle persistence PASS |
| BUG-32 / PR #261 | First cloud-save conflict ownership race | `9701d59633da547339ab7285322b9055a927fbef` | Run [49880683994](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49880683994): 323/323 tests + browser smoke + battle persistence PASS |

### Τρέχουσα κατάσταση

- **BUG-33 / PR #262 — Android Chrome taps/scroll blocked by invisible daily reward modal backdrop:** FIXED / MERGED. Merge commit `94558991455c4f37c8f44de284c7fb0c3b22967c`. CI run [49881090680](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49881090680) passed: 325/325 tests, browser smoke and pending-battle persistence. App code deployment succeeded on run [49881648745](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49881648745).
- **BUG-37 / PR #263 — service-worker cache bust:** FIXED / MERGED. Merge commit `f861723ff4a775e8a7c64ddb11aeabb1bf168c55`. Cache version is `20261216-mobilefix2`; CI run [49881945212](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49881945212) passed: 325/325 tests, browser smoke and pending-battle persistence.
- Pages deployment [49882394256](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49882394256) succeeded for main head `9f2bc7306df60d00552a263796bc0d21b13558e7`.
- **Remaining:** real-device test on normal Android Chrome. Refresh the page once so the new service worker activates. Do not clear cookies, site data or game progress.

### Κλειστά ως superseded — όχι ενεργά bugs/PRs

- PR #251 → superseded από #259 (merged).
- PR #254 → superseded από #257 και τελικά #262 (τρέχον).
- PR #255 → superseded από #258 (merged).
- PR #257 → superseded από #262 (τρέχον).

Τα παλιά PRs δεν πρέπει να ξανανοίξουν ή να συγχωνευθούν ανεξάρτητα. Το ιστορικό τους παραμένει στο GitHub.

### BUG-38 — Είσοδος από Ρυθμίσεις → Λογαριασμός

- **Κατάσταση:** MERGED στο `main` μέσω PR #264, merge commit `1954099dbef27c2c32c4e0e35993d74d6c61c75a`.
- **Διόρθωση:** Το `ztSettingsAccountDialog` κλείνει πριν εμφανιστεί η φόρμα εισόδου.
- **Regression guard:** `tests/account-intro-gate.test.js` ελέγχει τη σωστή σειρά.
- **CI:** Το PR validation πέρασε. Απαιτείται επιβεβαίωση της συμπεριφοράς σε πραγματική συσκευή.

### BUG-39 — Activity APK Zelda pairing / account persistence

- **Επιβεβαιωμένη αιτία:** Το canonical APK source είναι `seemsfunny21/activity`. Η pairing διαδρομή Zelda/device token υπήρχε ήδη εκεί· έλειπε η ξεχωριστή native, κρυπτογραφημένη αποθήκευση του Zelda player-session token. Η web εφαρμογή βασιζόταν μόνο σε WebView localStorage/sessionStorage.
- **Merged:** Zelda PR [#266](https://github.com/seemsfunny21/zeldatraveler/pull/266), merge commit `1cceaaad560c355e255716e3f18c9ed6e1bdb09a`. Activity PR [#13](https://github.com/seemsfunny21/activity/pull/13), merge commit `6a95593f853d7d7d43b33d2bed3aa7fc003e7caa`. Το PR #2 στο `applications` έκλεισε ως superseded.
- **Deployments:** Zelda Pages run [49900311157](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49900311157) succeeded. Activity checks run [49900216137](https://github.com/seemsfunny21/activity/actions/runs/49900216137) passed web + Android. Supabase Edge Function `zelda-account` is ACTIVE v10; deployed source read-back confirms Bearer parsing. Stable signed Activity APK v1.7 was published successfully in [run 49900620645](https://github.com/seemsfunny21/applications/actions/runs/49900620645); package versionCode 17, signature and Health Connect permissions verified. [APK download](https://github.com/seemsfunny21/applications/releases/download/latest/activity.apk). Real-device verification remains pending.
- **Πρόσθετες διορθώσεις:** προσωρινό cloud failure δεν εμφανίζει ψευδώς signed-out κατάσταση, manual login → Χρονικό, saved-name autocomplete, rollback αποτυχημένου reset, σωστό Bearer parsing στο logout.
- **Κατάσταση:** MERGED / ZELDA DEPLOYED / SUPABASE DEPLOYED — SIGNED APK REBUILD IN PROGRESS — ANDROID DEVICE VERIFICATION PENDING.
- **CI qualification:** Όλα τα account-specific assertions πέρασαν, όπως και Settings, browser smoke και pending-battle persistence. Το unit suite έχει μία γνωστή προϋπάρχουσα αποτυχία στο `cloud-travel-conflict.test.js:53`, η οποία εμφανίζεται και στο base-main run [49894512844](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49894512844) και δεν εισήχθη από το BUG-39.
- **Ασφάλεια:** Δεν καθαρίζουμε storage, δεν πειράζουμε πρόοδο ή υφιστάμενα tokens. Το Zelda player token, Zelda device token και Voltes member token παραμένουν ξεχωριστά.

## 4. Κανόνες αποφυγής επανάληψης

Πριν από κάθε νέα εργασία καταγράφονται:
- **Υπάρχουσα εγγραφή:** BUG-ID ή «νέο — αναζητήθηκε και δεν βρέθηκε».
- **Προηγούμενο PR/commit:** σύνδεσμος ή SHA.
- **Γιατί δεν είναι duplicate:** τι διαφέρει στην αιτία/αναπαραγωγή.
- **Νέα απόδειξη:** βήματα, logs ή test failure.
- **Αποδεκτό αποτέλεσμα:** μετρήσιμο κριτήριο.
- **Regression guard:** το test που θα αποτρέψει επανεμφάνιση.

Αν δύο εγγραφές έχουν ίδιο root cause, γίνονται μία canonical εγγραφή με cross-links· δεν διαγράφεται το ιστορικό. PR που κλείνει χωρίς merge σημειώνεται superseded και συνδέεται με το PR που τελικά περιέχει τη διόρθωση.

## 5. Συνολική ανασκόπηση

Σε κάθε audit:
1. Συγκρίνουμε το `main` με όλα τα bug records.
2. Ελέγχουμε ενεργά PR, CI runs και Pages deployments.
3. Εντοπίζουμε διπλές εγγραφές και παλιά status.
4. Ενημερώνουμε αυτό το αρχείο, το `README.md` και το `FIXED_AND_MERGED.md`.
5. Παρουσιάζουμε μόνο πραγματικά ανοικτά θέματα.

**Κανόνας μηδενικής επανάληψης:** Δεν ξεκινά νέα διόρθωση χωρίς έλεγχο του μητρώου. Δεν χαρακτηρίζεται τίποτα κλειστό χωρίς τα απαιτούμενα τεκμήρια. Δεν ξαναγίνεται η ίδια εργασία επειδή χάθηκε το ιστορικό της.


### Απόσυρση προσωρινού διαγνωστικού ZIP

- Μετά την ολοκλήρωση της διερεύνησης, αφαιρείται ο προσωρινός μηχανισμός καταγραφής/εξαγωγής ZIP από την εφαρμογή.
- Αφαιρούνται το script `js/diagnostics/startup-diagnostics.js`, το σχετικό Settings tile/dialog, τα ειδικά tests και το ανεβασμένο αρχείο ZIP από `images/`.
- Το cache version αλλάζει σε `20261216-diagnostics-removed`, ώστε οι συσκευές να μη συνεχίσουν να φορτώνουν το παλιό διαγνωστικό script από service-worker cache.
- Δεν αγγίζονται αποθηκευμένη πρόοδος, λογαριασμοί, tokens ή cloud saves.


## 4. Audit follow-up — 17/12/2026 (BUG-40)

- **Working branch:** `fix/audit-remaining-2026-12-17` (based on main `405a58473c05ec086b40905c5cbc8048178ee05f`).
- **Bug register:** [BUG-40.md](./BUG-40.md) records all findings, evidence, status and blocked verification items.
- **FIX IMPLEMENTED on branch; not merged:** atomic validation of all restored battle item selections before resource deduction; accurate `aria-pressed` for the actual story choice; whitespace-tolerant cloud travel persistence test; explicit CI syntax checks for the five previously omitted JavaScript files.
- **New regression tests:** `tests/battle-resource-validation.test.js`; story-choice accessibility assertion in `tests/gameplay-contracts.test.js`.
- **Still OPEN / evidence needed:** map pin/coordinate reconciliation (no guessed coordinates), verification of all 83 checklist route coordinates, browser coverage for optional side quest start/cancel/reload/completion/reward idempotence.
- **Not a confirmed bug:** provisional Traveler's Charm wear remains disabled pending balancing/playtesting.
- **No account, localStorage, cookies, site data or game progress was reset. Full-campaign playthroughs remain deferred until focused regressions pass.**
- **Merge/deployment:** none yet. Do not mark any BUG-40 item FIXED / MERGED until CI, PR review, merge and deployment are confirmed.


## 5. BUG-40 closure update — 17/12/2026

- **PR #267 merged:** `6033d18d2985fa6b13e1288cafbbfe0be6d06ae0`.
- **Targeted CI run:** [49975640083](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49975640083) — success.
- JavaScript syntax / app structure / JSON: PASS; Settings regression 21/21; unit/regression 332/332; browser gameplay smoke PASS; pending battle persistence browser regression PASS.
- **Merged fixes:** atomic validation of all selected battle resources before deductions; accurate story-choice `aria-pressed`; whitespace-tolerant local/cloud route persistence test; syntax checks for the five omitted JS files.
- **Still OPEN:** map pins and route coordinates pending canonical artwork verification; 83 optional checklist routes pending coordinate verification; full side-quest end-to-end coverage. No coordinates guessed.
- **Full campaign tests:** skipped as planned. No account data or player progress reset.
- **Deployment:** verify the Pages workflow after the merge; do not mark deployed until a successful deployment run is confirmed.


## 6. BUG-41 — Turtle Rock map destination mismatch (17/12/2026)

- **Working branch:** `fix/map-destination-aliases-2026-12-17`.
- The Dark World map node was visually labeled Turtle Rock but internally named Death Mountain. Rendering and unlock logic used the internal name, which resolved the Light World Death Mountain card (chapter 4) instead of the actual Turtle Rock destination (chapter 13).
- Added `destination_name: "Turtle Rock"` to the existing Dark World map node, preserving its original point `[78,17]`; map rendering, unlock gates, click target, and coordinate lookup now use the destination alias.
- Bumped app/SW cache version to `20261217-map-destination-alias1`; map JSON request version to `v=4`.
- Added `tests/map-destination-aliases.test.js`: all map nodes must resolve to configured destinations; Turtle Rock pin must resolve to Turtle Rock; all 93 optional quest/checklist location descriptions must normalize to configured destinations.
- **Status:** FIX IMPLEMENTED; CI/review pending. Not merged/deployed. No coordinates guessed and no game progress modified.


### BUG-41 follow-up — related shop location mismatch

- The Dark World Death Mountain shop was configured with `locations: ["Death Mountain"]`, but no Dark World `Death Mountain` travel destination exists; the actual configured destination is `Turtle Rock`.
- Rebound that shop's location and region to `Turtle Rock`, retaining its shop identity and wares.
- Updated the browser smoke scenario to unlock chapter 13, select the Turtle Rock map pin, complete travel to Turtle Rock, and verify the Dark World shop renders there.
- Updated the SPEC §4 fog regression assertion to expect alias-based destination lookup. CI must pass before merge.


## 7. BUG-41 merged — Turtle Rock map and Dark World shop alignment

- **PR #268 merged:** `a8d1a10cea578d53fb7e409f97cd98b756a27516`.
- **PR CI run:** [49978929656](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49978929656) — success.
- JavaScript/app structure PASS; Settings 21/21; unit/regression 335/335; browser gameplay smoke PASS; pending-battle persistence browser regression PASS.
- Browser smoke now exercises chapter-13 unlock events, the Turtle Rock map pin, travel completion, Dark World Death Mountain shop availability at Turtle Rock, and the marker after arrival.
- No coordinates changed or invented. Remaining unpinned locations and route coordinate verification remain OPEN.
- Main-branch validation and Pages deployment after merge are still pending; deployment must be verified before closing as deployed.


### BUG-41 deployment confirmation

- GitHub Pages build and deployment run [49979233761](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979233761) completed successfully for main commit `87ee1eadb00d1a4a28870dffd3b4fe9ead3c52b7`.
- PR validation remains the authoritative focused app test evidence (335/335 unit/regression, 21/21 Settings, browser smoke and battle persistence all PASS). A follow-up main-branch validation triggered by the bug-ledger documentation commits is still in progress.


### BUG-41 final closure — main validation and deployment

- Main validation [49979396891](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979396891): SUCCESS.
- GitHub Pages deployment [49979394897](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979394897): SUCCESS.
- BUG-41 is now **FIXED / MERGED / DEPLOYED**. PR-level CI was 335/335 unit/regression, Settings 21/21, browser gameplay smoke PASS, battle persistence browser regression PASS.


## 8. Current status — 17/12/2026

### Verified merges

| BUG / PR | Scope | Merge commit | Verification |
|---|---|---|---|
| BUG-40 / #267 | Atomic battle resource validation, story-choice aria state, travel persistence and JS syntax checks | `6033d18d2985fa6b13e1288cafbbfe0be6d06ae0` | [49975640083](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49975640083) PASS: 332/332 tests, Settings 21/21, browser smoke and battle persistence. |
| BUG-41 / #268 | Turtle Rock destination alias and Dark World shop | `a8d1a10cea578d53fb7e409f97cd98b756a27516` | [49979674497](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979674497) PASS: 335/335 tests, browser smoke and battle persistence. |
| BUG-42 / #270 | Stale Android native token fallback after secure save failure | `51f37d29d2a9a652ecda67a0b4cb74ecc9e253aa` | [49993506423](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49993506423) PASS; main validation [49993949361](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49993949361) and Pages [49993947766](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49993947766) PASS. Keystore failure still needs real-device verification. |
| Link Activity / #271 | Apply fetched Activity rows/daily goals after authoritative cloud restore; queue overlapping refreshes | `8937de60d09f990f48c9005134cc136f0c0fae1c` | PR [49991033544](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49991033544) PASS; subsequent main validation/Pages [49996361996](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996361996) / [49996361251](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996361251) PASS. Real Activity APK/device verification pending. |
| BUG-28 / #272 | Pending battle dialog retry/fallback when another native modal is open | `caaa112f4bdea16446ae34fd21529f9a673ed5f8` | PR [49994596561](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49994596561) PASS; main validation/Pages [49996361996](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996361996) / [49996361251](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996361251) PASS. Real Android modal verification pending. |
| BUG-43 / #274 | Browser diagnostics for route activity-row smoke failure | `7f15bbc16eac72764dcf82b5d79cd534dca016e6` | Diagnostics CI [49996131625](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996131625) PASS. Later evidence reopened the same canonical bug; see PR #276 below. |
| Side quest cancel/resume / #275 | Safe cancel and return to Chronicle; preserve progress/travel and resume; prevent duplicate reward | `c5a71995b872a27f72cadc9ff70df8e274b34261` | [49997737504](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49997737504) PASS: syntax, Settings, unit/regression, browser gameplay smoke and battle persistence. Full campaign tests skipped. Main validation [50001379410](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001379410) and Pages [50001378125](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001378125) PASS for main commit `12ab4b0a3f2d8acd09346b201c90300d04841a26`. |
| BUG-43 / #276 | Wait for authoritative cloud restore before browser travel-state mutation/synthetic Activity injection | `81c1ce29f00675758b173b4aed15876344718c31` | PR [49998665720](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49998665720) PASS: syntax, Settings, unit/regression, browser smoke and battle persistence. Main validation/Pages [50001379410](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001379410) / [50001378125](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001378125) PASS. No production route calculation changed. |
| BUG-40E / #277 | Explicit coverage ledger for 26 destinations: 20 regional anchors + six documented no-pin states | `752d263bf49025e39ae440616cad36173acb9123` | PR [49999886197](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49999886197) PASS; main validation [50000414897](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50000414897) and Pages [50000412737](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50000412737) PASS. Exact sub-area pin coordinates remain unverified. |
| BUG-40E / #278 | Align Dark World anchors/fog/Link marker to the actual contained map image rectangle | `7164df0e28d0e0e4b90cc7663f40872ef03bc6a8` | PR [50001075000](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001075000) PASS; main validation [50001379410](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001379410) and Pages [50001378125](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001378125) PASS. Original anchor points unchanged. |
| Side-quest mission/event contracts / #279 | Test story-mission choice binding/cancel, mission completion/reward idempotence, and event completion | `a3db01de2f8343fa541a42f3f7cfe16bb4a97377` | PR [50001950921](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001950921) PASS: syntax, Settings, unit/regression, browser smoke and battle persistence. Tests/docs only; no runtime app change. |

### Closed / superseded PRs

- PR #265 closed as superseded by fresh-main PR #272. Do not merge its stale branch.
- PR #273 closed as superseded by fresh-main PR #275. Do not merge its stale branch.
- PR #269 is a stale documentation-only branch; the current-main register is being updated directly.

### Still OPEN — do not mark complete

1. **Exact map pin coordinates:** image-fit geometry and the 26-destination coverage ledger are fixed, but six sub-area/off-map destinations still lack verified screen/door pins. The 20 regional anchors remain region-level points, not canonical entrance coordinates. No guessed coordinates.
2. **Real-device verification:** Activity APK account persistence, step synchronization and native Android dialog behavior. CI browser tests are not a substitute.

**Deferred / non-blocking:** 83 optional checklist route coordinates remain tagged pending. They are not consumed by current runtime step calculations; the app uses named destinations and fixed step goals. The distance adapter is deferred until the canonical map grid is verified. Do not mark the 83 as completed or invent coordinates.

**Side-quest engine audit:** closed. PR #275 covers checklist browser lifecycle; PR #279 covers mission/story detour and event completion contracts. Full campaign UI playthroughs remain intentionally skipped until a concrete gameplay defect requires them.

### Rules retained

- One root cause → one canonical BUG-ID; update it instead of creating duplicates.
- No merge/deploy claims without exact successful run evidence.
- Full campaign playthroughs remain deferred until focused issues close.
- Never clear tokens, cookies, site data, localStorage, account state or player progress as a workaround.
- No fabricated Activity rows, route coordinates, rewards or completed quests.

