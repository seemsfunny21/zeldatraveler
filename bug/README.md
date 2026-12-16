# Zelda Traveler — Bug register

> **Διορθωμένα και ενσωματωμένα:** [FIXED_AND_MERGED.md](./FIXED_AND_MERGED.md). Περιλαμβάνει μόνο αλλαγές που έχουν επιβεβαιωμένο merge στο `main`.

## Τρέχουσα βάση ελέγχου

- **Branch:** `main`
- **Τελευταίο merge εφαρμογής:** `94558991455c4f37c8f44de284c7fb0c3b22967c` (BUG-33 / PR #262).
- **Integrated validation:** [GitHub Actions run #49881090680](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49881090680)
- **Αποτέλεσμα:** PASS — 325/325 unit/regression tests, browser gameplay smoke και pending-battle persistence. Οι full campaign δοκιμές παραμένουν χειροκίνητες.
- **Deployment:** ελέγχεται στο τρέχον Pages deployment run· το merge δεν θεωρείται deployed μέχρι να ολοκληρωθεί επιτυχώς.
- Τα αυτοματοποιημένα PASS δεν αποτελούν απόδειξη δοκιμής σε πραγματική Android συσκευή. Το BUG-33 παραμένει σε αναμονή επιβεβαίωσης taps/scroll στο κανονικό Chrome.

## Ατομικές καταγραφές

Οι καταγραφές διατηρούν το ιστορικό αναπαραγωγής, τις διορθώσεις και τα προηγούμενα CI αποτελέσματα. Οι παλιότερες ενδείξεις «ΥΠΟ ΕΛΕΓΧΟ» ή «FAIL» είναι ιστορικές και πρέπει να διαβάζονται μαζί με την πιο πρόσφατη ενότητα επαλήθευσης του αντίστοιχου αρχείου. Δεν χαρακτηρίζεται ένα bug κλειστό μόνο επειδή πέρασε ένα γενικό CI.

- [BUG-03 — πραγματικό click εικόνας ενότητας](./BUG-03.md)
- [BUG-04 — cache version test alignment](./BUG-04.md)
- [BUG-05 — authentication browser-smoke contract](./BUG-05.md)
- [BUG-06 — ασφαλής ανάγνωση account-scoped snapshot](./BUG-06.md)
- [BUG-07 — Settings categories](./BUG-07.md)
- [BUG-08 — story/reward assertion](./BUG-08.md)
- [BUG-09 — structured cloud battle history](./BUG-09.md)
- [BUG-11 — account redirect readiness](./BUG-11.md)
- [BUG-12 — dynamic asset cache version](./BUG-12.md)
- [BUG-13 — script load order](./BUG-13.md)
- [BUG-14 — Settings test contract](./BUG-14.md)
- [BUG-15 — welcome reminder/account restore](./BUG-15.md)
- [BUG-16 — strict cloud travel validation](./BUG-16.md)
- [BUG-17 — canonical travel destinations](./BUG-17.md)
- [BUG-18 — free-roam restore validation](./BUG-18.md)
- [BUG-19 — real calendar date validation](./BUG-19.md)
- [BUG-21 — cache version assertions](./BUG-21.md)
- [BUG-22 — first-visit overlay / pending battle browser interaction](./BUG-22.md)
- [BUG-23 — refresh location-gated optional missions](./BUG-23.md)
- [BUG-24](./BUG-24.md)
- [BUG-25](./BUG-25.md)
- [BUG-26 — browser smoke authentication and map readiness](./BUG-26.md)
- [BUG-27 — Death Mountain map pin browser regression](./BUG-27.md)
- [BUG-28 — pending battle restore/attack lifecycle](./BUG-28.md)
- [BUG-29 — cloud travel conflict recovery](./BUG-29.md)
- [BUG-30 — cloud conflict regression assertion](./BUG-30.md)
- [BUG-31 — compare latest local version during conflict recovery](./BUG-31.md)
- [BUG-32 — first cloud-save conflict ownership race](./BUG-32.md)
- [BUG-33 — invisible daily reward modal backdrop blocks mobile input](./BUG-33.md)
- [BUG-34 — malformed diagnostics ZIP central-directory header](./BUG-34.md)
- [BUG-35 — guest welcome overlay missing Continue action](./BUG-35.md)
- [BUG-36 — missing login and remember-device dialog markup](./BUG-36.md)
- [BUG-37 — stale service-worker cache can hide merged fixes](./BUG-37.md)

## Κανόνας κατάστασης

1. **FIXED / MERGED:** υπάρχει συγκεκριμένο merge commit στο `main`.
2. **VERIFIED (targeted):** πέρασε ο αντίστοιχος regression test, αλλά δεν συνεπάγεται από μόνο του merge.
3. **NEEDS DEVICE VERIFICATION:** απαιτείται επιπλέον πραγματική δοκιμή σε Android ή cross-device account restore.
4. **OPEN / NEEDS REPRODUCTION:** δεν υπάρχει επαρκής απόδειξη ότι λύθηκε.

Τα κενά στην αρίθμηση είναι σκόπιμα· δεν δημιουργούνται εγγραφές για IDs χωρίς τεκμηριωμένο αντίστοιχο bug.

## Κεντρικό αρχείο προόδου και αποφυγής επαναλήψεων

- [PROGRESS_AND_NO_REPEAT.md](./PROGRESS_AND_NO_REPEAT.md) — ενιαία εικόνα επιβεβαιωμένων merges, ενεργών PR, γνωστών εκκρεμοτήτων, κανόνων διπλοεγγραφών και υποχρεωτικών αποδεικτικών για να κλείνει ένα bug. **Πριν από κάθε νέα διόρθωση, ελέγχεται πρώτα αυτό το αρχείο.**
