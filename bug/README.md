# Zelda Traveler — Bug register

> **Διορθωμένα και ενσωματωμένα:** [FIXED_AND_MERGED.md](./FIXED_AND_MERGED.md). Περιλαμβάνει μόνο αλλαγές που έχουν επιβεβαιωμένο merge στο `main`.

## Τρέχουσα βάση ελέγχου

- **Branch:** `main`
- **Τελευταίο code merge:** PR #278 / BUG-40E, commit `7164df0e28d0e0e4b90cc7663f40872ef03bc6a8` (map anchors align to actual contained image bounds). Latest test-only merge: PR #279 / `a3db01de2f8343fa541a42f3f7cfe16bb4a97377`.
- **Latest focused validation:** PR #279 run [50001950921](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001950921) passed syntax/structure, Settings regression, unit/regression, browser gameplay smoke and pending-battle persistence. Full campaign playthroughs were skipped by design.
- **Main validation / Pages for the latest application-code merge:** [validation #50001379410](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001379410) and [Pages #50001378125](https://github.com/seemsfunny21/zeldatraveler/actions/runs/50001378125) both passed for main commit `12ab4b0a3f2d8acd09346b201c90300d04841a26`, which includes PR #278. PR #279 changes tests/docs only, not runtime app code.
- **Activity APK:** signed v1.7 / versionCode 17 published; [download activity.apk](https://github.com/seemsfunny21/applications/releases/download/latest/activity.apk). Signature and Health Connect permission checks passed in [run #49900620645](https://github.com/seemsfunny21/applications/actions/runs/49900620645). Real-device account/step-sync verification remains pending.
- **Closed / merged:** BUG-28 pending battle dialog recovery (PR #272), BUG-42 stale native token fallback (PR #270), Link Activity auto-application (PR #271), route-smoke diagnostics and cloud-readiness guard (PRs #274/#276), optional side-quest lifecycle and mission/event contracts (PRs #275/#279), map destination coverage and image geometry (PRs #277/#278), plus BUG-40/41 merges #267/#268.
- **Superseded PRs closed:** #265 by #272; #273 by #275. Documentation PR #269 is superseded by this current-main register update.
- **Still OPEN:** canonical artwork audit for unpinned map locations; verification of 83 optional checklist route coordinates; real Android device verification. No coordinates are guessed.
- **Safety:** No account, token, cookie, site data, localStorage or player progress was reset or deleted.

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
- [BUG-38 — login dialog leaves Settings account dialog open](./BUG-38.md)
- [BUG-39 — Activity WebView account handoff / Chronicle landing](./BUG-39.md)
- [BUG-40 — 17/12/2026 audit: battle validation, map coverage and quest verification](./BUG-40.md)
- [BUG-41 — Dark World Turtle Rock map pin selects the wrong travel destination](./BUG-41.md)
- [BUG-42 — stale native Zelda token after failed secure save](./BUG-42.md)
- [BUG-43 — browser smoke cloud-restore readiness race (PR #276 merged; deployment pending)](./BUG-43.md)

## Κανόνας κατάστασης

1. **FIXED / MERGED:** υπάρχει συγκεκριμένο merge commit στο `main`.
2. **VERIFIED (targeted):** πέρασε ο αντίστοιχος regression test, αλλά δεν συνεπάγεται από μόνο του merge.
3. **NEEDS DEVICE VERIFICATION:** απαιτείται επιπλέον πραγματική δοκιμή σε Android ή cross-device account restore.
4. **OPEN / NEEDS REPRODUCTION:** δεν υπάρχει επαρκής απόδειξη ότι λύθηκε.

Τα κενά στην αρίθμηση είναι σκόπιμα· δεν δημιουργούνται εγγραφές για IDs χωρίς τεκμηριωμένο αντίστοιχο bug.

## Κεντρικό αρχείο προόδου και αποφυγής επαναλήψεων

- [PROGRESS_AND_NO_REPEAT.md](./PROGRESS_AND_NO_REPEAT.md) — ενιαία εικόνα επιβεβαιωμένων merges, ενεργών PR, γνωστών εκκρεμοτήτων, κανόνων διπλοεγγραφών και υποχρεωτικών αποδεικτικών για να κλείνει ένα bug. **Πριν από κάθε νέα διόρθωση, ελέγχεται πρώτα αυτό το αρχείο.**
