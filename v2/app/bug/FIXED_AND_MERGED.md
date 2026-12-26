# Zelda Traveler — Διορθωμένα και ενσωματωμένα bugs

**Ημερομηνία ενημέρωσης:** 16/12/2026  
**Κλάδος αναφοράς:** `main`  
**Κανόνας:** Σε αυτή τη λίστα μπαίνουν μόνο αλλαγές που έχουν επιβεβαιωμένα συγχωνευτεί στο `main`. Το merge δεν ισοδυναμεί με πλήρη δοκιμή σε πραγματική Android συσκευή.

## 1. Επιβεβαιωμένα merged στο main

| Αναφορά | Θέμα | Τρόπος ενσωμάτωσης | Κατάσταση |
|---|---|---|---|
| PR #241 | Τελική ενοποίηση διορθώσεων: authentication/account intro gate, ασφάλεια αποθήκευσης, cache versioning, σειρά φόρτωσης scripts, pending battle dialog, battle history, cloud travel history, validation ημερομηνιών/τοποθεσιών/free roam, progression gates, quest refresh και άμεσα item-pickup events. Περιλαμβάνει επίσης browser smoke/playthrough tests. | Merge commit `f928579c7466ce32bdaddb057508b130f28891e9` | **MERGED** |
| BUG-29 / PR #243 | Διατήρηση νεότερης travel progress κατά τη σύγκρουση cloud versions. | Το PR #243 συγχωνεύτηκε στο integration branch και ενσωματώθηκε στο `main` μέσω PR #241. | **MERGED VIA #241** |
| BUG-30 / PR #244 | Διόρθωση regression assertion για cloud conflict. | Το PR #244 συγχωνεύτηκε στο integration branch και ενσωματώθηκε στο `main` μέσω PR #241. | **MERGED VIA #241** |
| BUG-31 / PR #246 | Σύγκριση της πιο πρόσφατης τοπικής έκδοσης κατά την ανάκτηση από cloud conflict. | Απευθείας merge στο `main`, commit `d0d13067a9286dd8c482f7b957cca3b3d7ab859c`. | **MERGED** |
| PR #247 | Regression test που προστατεύει την κάθετη διάταξη των κατηγοριών στις Ρυθμίσεις. | Απευθείας merge στο `main`, commit `9ab7cf76b5ae65d0e51f743db9bc8c4fadb59720`. | **MERGED** |

### Ενσωμάτωση παλαιότερων PRs

Τα PRs #218, #230, #234, #238, #239 και #240 έκλεισαν χωρίς ξεχωριστό merge επειδή οι αλλαγές τους θεωρήθηκαν superseded από την τελική ενοποίηση #241. Δεν πρέπει να ξαναγίνουν merge ανεξάρτητα, ώστε να αποφευχθούν διπλές ή παρωχημένες αλλαγές.

## 2. Έλεγχοι μετά το merge

- Το GitHub Actions validation run `49818547145` στο `main`: **completed / success**.
- Το αντίστοιχο Pages deployment run `49818544740`: **completed / success**.
- Τα επιτυχημένα CI runs επιβεβαιώνουν τους αυτοματοποιημένους ελέγχους που περιλαμβάνονται σε αυτά· δεν πιστοποιούν από μόνα τους πλήρες end-to-end playthrough σε φυσική συσκευή ή όλες τις πιθανές διαδρομές χρήστη.

## 3. Δεν μεταφέρονται στη λίστα «διορθωμένα»

- **PR #245:** παραμένει draft/open για ενοποίηση του bug register. Στο τελευταίο γνωστό check, το retry του browser smoke test ήταν ακόμη `in_progress` και είχε αναφερθεί αποτυχία στη διαδρομή Light World → Hyrule Castle. Δεν χαρακτηρίζεται ολοκληρωμένο.
- **PR #242:** παλαιότερο documentation PR, κλειστό χωρίς merge και υπερκαλύπτεται από το #245.
- **PR #151:** κλειστό χωρίς merge και χωρίς επαρκή πλήρη επικύρωση. Τα επιμέρους tests/διορθώσεις του δεν θεωρούνται συνολικά ολοκληρωμένα μόνο από την παλιά καταγραφή.
- Κάθε θέμα που έχει μόνο αλλαγή κώδικα ή test αλλά όχι επιτυχή σχετική επικύρωση παραμένει «υπό επαλήθευση» ή «εκκρεμές», όχι «διορθωμένο».

## 4. Επόμενο βήμα

Η λίστα εκκρεμοτήτων πρέπει να προκύπτει από νέα αντιπαραβολή του τρέχοντος `main`, των ενεργών/αποτυχημένων CI runs και του ανοικτού PR #245. Πριν κλείσει οποιοδήποτε bug, να επιβεβαιώνεται ότι:
1. η διόρθωση υπάρχει στο `main`,
2. το σχετικό regression test περνά,
3. το απαιτούμενο browser/runtime σενάριο περνά,
4. δεν υπάρχει νεότερη αναφορά που να αποδεικνύει επανεμφάνιση.

---
*Το αρχείο είναι μητρώο επιβεβαιωμένων merges, όχι δήλωση ότι ολόκληρο το project έχει ολοκληρωθεί ή ότι δεν απομένουν bugs.*

## 5. Νεότερα merges — 16/12/2026

| Αναφορά | Θέμα | Merge commit | Επαλήθευση |
|---|---|---|---|
| PR #256 | Story canon και ευθυγράμμιση 13 baseline regression assertions | `3f78c6d95939f75b6ef7bb742a5250b7ce396a9d` | 320/320 tests, browser smoke και battle persistence PASS |
| BUG-34 / PR #258 | Πλήρης ZIP central-directory header | `2bfcd5868991ef9bbe0dbbe4812c1c350fa1b391` | 321/321 tests, browser smoke και battle persistence PASS |
| BUG-35 / PR #259 | Ρητό Continue στο guest welcome overlay | `189741f3500f69afdba60ddd02a55a94d1e559a8` | 321/321 tests, browser smoke και battle persistence PASS |
| BUG-36 / PR #260 | Επαναφορά login και remember-device markup | `5e7f7dc856f153802fd8e970a78650389947d70f` | 322/322 tests, browser smoke και battle persistence PASS |
| BUG-32 / PR #261 | Πρώτο cloud-save conflict: αποδοχή account-scoped snapshot ως απόδειξη ιδιοκτησίας | `9701d59633da547339ab7285322b9055a927fbef` | Run [49880683994](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49880683994): 323/323 tests, browser smoke και battle persistence PASS |
| BUG-33 / PR #262 | Αόρατο daily-reward backdrop που μπλόκαρε taps/scroll στο startup | `94558991455c4f37c8f44de284c7fb0c3b22967c` | Run [49881090680](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49881090680): 325/325 tests, browser smoke και battle persistence PASS; απαιτείται Android device verification |
| BUG-37 / PR #263 | Cache bust για service worker και όλα τα versioned assets | `f861723ff4a775e8a7c64ddb11aeabb1bf168c55` | Run [49881945212](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49881945212): 325/325 tests, browser smoke και battle persistence PASS; Pages deployment [49882394256](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49882394256) PASS |
| BUG-39 / PR #266 | Remembered Zelda player session σε Activity APK, recovery σε transient cloud errors, manual login → Χρονικό, saved-name autocomplete, safe reset rollback και logout Bearer parser | `1cceaaad560c355e255716e3f18c9ed6e1bdb09a` | Account-specific tests, Settings regression, browser smoke και battle persistence PASS. Ένα προϋπάρχον world-travel test παραμένει FAIL και στο base main. Pages deployment [49900311157](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49900311157) PASS. Supabase `zelda-account` v10 ACTIVE. Activity native implementation merged separately in [activity PR #13](https://github.com/seemsfunny21/activity/pull/13); signed Activity APK v1.7 (versionCode 17) published successfully in [run 49900620645](https://github.com/seemsfunny21/applications/actions/runs/49900620645), [download](https://github.com/seemsfunny21/applications/releases/download/latest/activity.apk). Real-device verification remains pending. |

Τα PR #251, #254, #255 και #257 έκλεισαν ως superseded από νεότερα branches. Δεν είναι ενεργές εκκρεμότητες. Το PR #262 είναι η τρέχουσα ενιαία εργασία για το mobile input blocker και δεν καταχωρίζεται ως merged πριν περάσει CI.


## 6. Νεότερα merges — 17/12/2026

| Αναφορά | Θέμα | Merge commit | Επαλήθευση |
|---|---|---|---|
| BUG-40 / PR #267 | Atomic battle resource validation, story-choice aria state, travel persistence regression, missing JS syntax checks | `6033d18d2985fa6b13e1288cafbbfe0be6d06ae0` | PR run [49975640083](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49975640083): 332/332 tests; Settings 21/21; browser smoke and battle persistence PASS. |
| BUG-41 / PR #268 | Turtle Rock destination alias and Dark World shop binding | `a8d1a10cea578d53fb7e409f97cd98b756a27516` | PR run [49979674497](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979674497): 335/335 tests; browser smoke and battle persistence PASS. |
| BUG-42 / PR #270 | Clear stale Android native token if secure save of a newly issued token fails; preserve local fallback | `51f37d29d2a9a652ecda67a0b4cb74ecc9e253aa` | PR run [49993506423](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49993506423) PASS; main validation [49993949361](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49993949361) and Pages [49993947766](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49993947766) PASS. Android Keystore failure still needs device verification. |
| BUG-40 / PR #271 | Apply Link Activity rows/daily goals only after cloud restore; queue overlapping refreshes and preserve main route selection | `8937de60d09f990f48c9005134cc136f0c0fae1c` | PR run [49991033544](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49991033544) PASS; subsequent main validation and Pages deployment [49996361996](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996361996) / [49996361251](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996361251) PASS. Real Activity APK/device verification pending. |
| BUG-28 / PR #272 | Recover pending battle dialog after account restore when another native modal is open; retry on close and retain visible fallback | `caaa112f4bdea16446ae34fd21529f9a673ed5f8` | PR run [49994596561](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49994596561) PASS; subsequent main validation/Pages [49996361996](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996361996) / [49996361251](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996361251) PASS. Android modal behavior still needs device verification. |
| BUG-43 / PR #274 | Add browser-smoke diagnostics for intermittent route activity-row failure; no gameplay rule change | `7f15bbc16eac72764dcf82b5d79cd534dca016e6` | PR run [49996131625](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49996131625) PASS. The initial route failure was not reproduced in the next main validation; closed as a non-reproducible CI flake. |
| BUG-40 side-quest follow-up / PR #275 | Add safe cancel/return for active optional side quest; preserve partial progress/travel progress and allow resume; prevent duplicate reward | `c5a71995b872a27f72cadc9ff70df8e274b34261` | PR run [49997737504](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49997737504): syntax/structure, Settings, unit/regression, browser gameplay smoke and battle persistence PASS. Full campaign playthroughs skipped by design. Main validation [49998056183](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49998056183) and Pages [49998058178](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49998058178) pending at last check. |

### Qualification

- PRs #265 and #273 were closed as superseded by fresh-main PRs #272 and #275; their stale branches must not be merged.
- PR #269 is documentation-only and is being superseded by the current-main register refresh.
- The automated full campaign playthroughs were skipped in these focused runs. Passing focused regressions do not imply a full campaign audit.
- Real Android verification remains outstanding for Activity token/step sync and native dialog behavior.
- Still open: canonical artwork/map-pin audit, 83 checklist route coordinates, and broader side-quest end-to-end coverage beyond the lifecycle scenario tested in PR #275.



### BUG-43 follow-up — browser cloud-restore readiness (17/12/2026)

- **PR #276 merged:** `81c1ce29f00675758b173b4aed15876344718c31`.
- **Root cause:** the browser smoke test injected synthetic Activity rows before the authoritative account cloud restore completed. A late restore could overwrite the transient local route completion.
- **Correction:** added a read-only `ZeldaAccountSyncState.isCloudStateReady()` hook and made browser smoke wait for cloud readiness before test-state mutations and synthetic Activity injection, including after reload.
- **PR CI:** [49998665720](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49998665720) SUCCESS: syntax/structure, Settings regression, unit/regression, browser gameplay smoke and pending battle persistence. Full campaign playthroughs skipped.
- **Main validation and Pages deployment:** workflows triggered by merge; verify the latest main runs before marking DEPLOYED.
- **Scope:** no route requirements, travel calculation, real player data or Activity records changed. This closes the test-readiness race; production route logic was not altered.



## 7. Map coverage, map geometry and side-quest contracts — 17/12/2026

| PR | Scope | Merge commit | Verification |
|---|---|---|---|
| #277 | Explicitly account for all 26 travel destinations: 20 existing region anchors and six documented world-selector/off-map/sub-area no-pin states. No coordinates added. | `752d263bf49025e39ae440616cad36173acb9123` | PR [49999886197](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49999886197) PASS; main validation [50000414897](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50000414897) and Pages [50000412737](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50000412737) PASS. |
| #278 | Correct Dark World anchor/fog/Link-marker transform to match the square map image inside the 1.1:1 `object-fit:contain` viewport. Original anchor points unchanged. | `7164df0e28d0e0e4b90cc7663f40872ef03bc6a8` | PR [50001075000](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001075000) PASS; main validation [50001379410](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001379410) and Pages [50001378125](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001378125) PASS. |
| #279 | Add mission/story detour and event side-quest lifecycle unit regressions: exact choice binding, cancel preserving progress, completion resolving story branch, duplicate reward suppression and event completion. | `a3db01de2f8343fa541a42f3f7cfe16bb4a97377` | PR [50001950921](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001950921) PASS: syntax/structure, Settings, unit/regression, browser gameplay smoke and pending battle persistence. Tests only; no runtime app change. |

### Remaining qualification

- Exact screen/door coordinates for the six unpinned destinations and 83 optional route goals remain unverified. These are not used by current runtime step calculations; the distance adapter remains deferred until the canonical map grid is verified.
- Side-quest engine paths are covered by checklist browser lifecycle tests (PR #275) and mission/event unit regressions (PR #279). Full-campaign UI playthroughs remain deferred by policy.
- Real Android verification of Activity APK account persistence, step synchronization and native dialog behavior remains a separate device-level task.
