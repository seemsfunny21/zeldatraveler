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


## Νεότερα επιβεβαιωμένα merges — 17/12/2026

| Αναφορά | Θέμα | Merge commit | Επαλήθευση |
|---|---|---|---|
| BUG-40 / PR #267 | Atomic validation πόρων μάχης, σωστό story-choice aria state, ανθεκτικό travel persistence test, syntax checks για πέντε JS αρχεία | `6033d18d2985fa6b13e1288cafbbfe0be6d06ae0` | Run [49975640083](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49975640083): 332/332 tests, Settings 21/21, browser smoke και pending battle persistence PASS |
| BUG-41 / PR #268 | Canonical Turtle Rock map destination alias και σωστό Dark World shop destination | `a8d1a10cea578d53fb7e409f97cd98b756a27516` | PR run [49979674497](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979674497): 335/335 tests, browser smoke και pending battle persistence PASS. Main validation [49979681050](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979681050) και Pages deployment [49979679076](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979679076) PASS |

**Δεν προστίθεται το PR #265 στη λίστα merged:** παραμένει open και 32 commits πίσω από main. Η στοχευμένη δοκιμή του πέρασε, αλλά η επιπλέον dialog fallback αλλαγή δεν έχει ενσωματωθεί ούτε επαληθευτεί σε Android.
