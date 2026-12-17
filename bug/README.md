# Zelda Traveler — Bug register

> **Διορθωμένα και ενσωματωμένα:** [FIXED_AND_MERGED.md](./FIXED_AND_MERGED.md). Περιλαμβάνει μόνο αλλαγές που έχουν επιβεβαιωμένο merge στο `main`.

## Τρέχουσα βάση ελέγχου

- **Branch:** `main`
- **Τελευταίο merge εφαρμογής:** `1cceaaad560c355e255716e3f18c9ed6e1bdb09a` (BUG-39 / PR #266, Activity account-session persistence); current account-session code head `a6f18cf559838a12731942df719d972a23deb354`.
- **Latest validation:** [run #49900802333](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49900802333) is running; account-specific tests, Settings regression, browser smoke and pending-battle persistence passed. The unit suite still has one pre-existing failure in `cloud-travel-conflict.test.js:53`, also present on base main run #49894512844.
- **Pages deployment:** [run #49900799191](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49900799191) completed successfully for the latest Zelda changes.
- **Activity APK:** signed v1.7 / versionCode 17 published; [download activity.apk](https://github.com/seemsfunny21/applications/releases/download/latest/activity.apk). Signature and Health Connect permission checks passed in [run #49900620645](https://github.com/seemsfunny21/applications/actions/runs/49900620645).
- **Known CI baseline:** account-specific regression assertions pass. One unrelated pre-existing unit failure remains at `cloud-travel-conflict.test.js:53`; it is also present on base-main run #49894512844.
- Απομένει πραγματική δοκιμή σε Android APK και Chrome. Μην καθαρίσεις cookies, site data ή πρόοδο.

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

## Κανόνας κατάστασης

1. **FIXED / MERGED:** υπάρχει συγκεκριμένο merge commit στο `main`.
2. **VERIFIED (targeted):** πέρασε ο αντίστοιχος regression test, αλλά δεν συνεπάγεται από μόνο του merge.
3. **NEEDS DEVICE VERIFICATION:** απαιτείται επιπλέον πραγματική δοκιμή σε Android ή cross-device account restore.
4. **OPEN / NEEDS REPRODUCTION:** δεν υπάρχει επαρκής απόδειξη ότι λύθηκε.

Τα κενά στην αρίθμηση είναι σκόπιμα· δεν δημιουργούνται εγγραφές για IDs χωρίς τεκμηριωμένο αντίστοιχο bug.

## Κεντρικό αρχείο προόδου και αποφυγής επαναλήψεων

- [PROGRESS_AND_NO_REPEAT.md](./PROGRESS_AND_NO_REPEAT.md) — ενιαία εικόνα επιβεβαιωμένων merges, ενεργών PR, γνωστών εκκρεμοτήτων, κανόνων διπλοεγγραφών και υποχρεωτικών αποδεικτικών για να κλείνει ένα bug. **Πριν από κάθε νέα διόρθωση, ελέγχεται πρώτα αυτό το αρχείο.**


## Συνέχεια ελέγχου — 17/12/2026, 07:01 EET

- **Επιβεβαιωμένο main head:** 59116ffa027f3ab1dc6085d5436bd0b0323c1377 (commit: close BUG-41 after successful main validation and Pages deployment).
- **Main validation:** run [49979681050](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979681050) — completed / success.
- **GitHub Pages:** run [49979679076](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979679076) — completed / success.
- **BUG-40 / PR #267:** merged at 6033d18d2985fa6b13e1288cafbbfe0be6d06ae0; battle resource validation, story-choice aria state, travel persistence test and five missing syntax checks are on main.
- **BUG-41 / PR #268:** merged at a8d1a10cea578d53fb7e409f97cd98b756a27516; Turtle Rock destination alias and Dark World shop binding are on main.
- **PR #265 / BUG-28:** still OPEN, head b7947a03cdab55f72f8bc9e511b7d98152ade518; targeted validation run [49892047351](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49892047351) succeeded, including pending battle persistence. Branch is 8 commits ahead and 32 behind current main. Do NOT merge as-is: its cache version is 20261216-battle-modal-recovery, while main uses 20261217-map-destination-alias1. Main already contains the core fix moving #travelEncounterCard to document.body and current pending-battle regression passes. PR #265 adds a separate defer/retry path when another native dialog is open and a showModal() fallback; these extra changes are not in main and still require a fresh main-based targeted regression and real Android verification before any merge decision.
- **No data safety changes:** no cookies, site data, localStorage, account sessions, tokens or player progress were cleared or reset.
- **Still OPEN:** canonical artwork/map-coordinate audit for remaining unpinned locations; 83 optional route coordinate checks; end-to-end optional Side Quest start/cancel/reload/completion/reward tests. Full campaign playthroughs remain deferred until focused issues close.
- **Next exact task:** finish a fresh-main review of BUG-28's additional dialog fallback (do not merge stale PR #265), then continue the map artwork/coordinate audit and Side Quest browser scenarios.
