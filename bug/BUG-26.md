# BUG-26 — Browser smoke expected an obsolete blocking authentication modal

- **Εύρημα:** το `tests/browser-smoke.mjs` περίμενε να ανοίξει αυτόματα το `ztSettingsAccountDialog` σε νέο επισκέπτη και ότι δεν μπορούσε να κλείσει. Η τρέχουσα υλοποίηση στο `js/account/account-sync.js` ορίζει ρητά διαφορετική ροή: μετά την ολοκλήρωση του intro ο signed-out παίκτης οδηγείται στην καρτέλα Ρυθμίσεις και επιλέγει ο ίδιος το πλακίδιο Λογαριασμός για να ανοίξει το dialog. Το dialog είναι κανονικά dismissible.
- **Αλλαγή:** το browser smoke ακολουθεί την πραγματική ροή: περιμένει intro + welcome initialization, κλείνει το welcome reminder με Escape, κλείνει την first-visit ξενάγηση και ανοίγει το Account tile. Έπειτα ελέγχει ότι εμφανίζονται Εγγραφή και Σύνδεση και ότι το dialog κλείνει κανονικά.
- **Production code/UI:** καμία αλλαγή. Δεν επαναφέρθηκε blocking login modal και δεν άλλαξε η συμφωνημένη ροή.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI.

- **Επιπλέον unit contract:** το `tests/pending-battle-persistence.test.js` απαιτούσε cancel-handler για blocking dialog μέσα στο `account-sync.js`. Η προστασία Escape ανήκει στο travel encounter dialog (`world-travel.js`), ενώ το account gate είναι σκόπιμα μη-blocking και οδηγεί στις Ρυθμίσεις. Η assertion άλλαξε ώστε να ελέγχει το Settings routing και να μην απαιτεί ανύπαρκτο blocking modal.

- **CI update:** Νεότερο CI run #49738939732 (με το updated browser-smoke + unit auth contract): syntax/structure PASS, unit/regression FAIL, browser smoke FAIL, pending-battle regression FAIL. Η πρώτη campaign route βρίσκεται σε εξέλιξη. Τα logs δεν είναι ακόμη διαθέσιμα, άρα δεν αποδίδεται αιτία στις δύο browser αποτυχίες.


- **Αναλυτικά CI run #49739444027 (16/12/2026):** syntax/structure **PASS**, unit/regression **FAIL (12 assertions)**, browser smoke **FAIL**, pending-battle persistence **FAIL**, και οι 3 campaign routes **PASS**. Το browser smoke έφτασε μέχρι την assertion για το DOM parent του account dialog και απέτυχε επειδή το test απαιτούσε `document.body`, ενώ το πραγματικό markup τοποθετεί το `#ztSettingsAccountDialog` μέσα στο `#tab-settings` (επιβεβαιώθηκε από `index.html`). **Νέα αλλαγή:** η assertion ελέγχει πλέον τον πραγματικό γονέα `#tab-settings`, χωρίς production αλλαγή. Το pending-battle test στο συγκεκριμένο branch εξακολουθεί να έχει το παλαιότερο pointer-click flow για το welcome/first-visit guide· αυτό είναι ξεχωριστή εκκρεμότητα που παρακολουθείται στο BUG-22. Νέο CI απαιτείται για επαλήθευση.


- **Συμπληρωματική διόρθωση test harness:** το pending-battle browser test εξακολουθούσε να πατά το welcome checkbox και το first-visit close με pointer click, παρότι τα logs του run #49739444027 είχαν δείξει interception από το root `html`. Ενοποιήθηκε με helper που κλείνει το welcome με Escape και ενεργοποιεί το κουμπί ξενάγησης με `Enter`. Η αλλαγή είναι μόνο στο test· αναμένει νέο CI. Το run #49746703941 εκτελέστηκε με την προηγούμενη έκδοση του helper και δεν επαληθεύει αυτή τη νέα αλλαγή.


- **CI run #49747019960:** syntax PASS, all 3 full campaign routes PASS; unit tests 12 FAIL, browser smoke FAIL at `tests/browser-smoke.mjs:379` (route arrival assertion saw empty location), pending-battle test FAIL at `tests/battle-persistence.browser.mjs:107` because `#travelFightBtn` resolved but was not visible after cloud restore. The log shows this is no longer an overlay pointer-interception failure. Browser-smoke fix: after reload, the test waited only for the `ZeldaWorldTravel` API object, not its async encounter config; changed it to wait for `ZeldaWorldTravel.isReady()` before applying route steps. Pending-battle test now logs button, info-panel and dialog geometry/computed visibility before clicking, to isolate the hidden-button cause. Both changes are test-only and await CI.
- The 12 unit failures include stale settings assertions expecting 4 categories while current UI has 6, story/reward expectation drift, malformed cloud-restore contract, stale cache-token checks, direct JSON.parse check in game-state.js, and 17-vs-18 script-order expectation. They span other independent PRs; no unrelated UI/production changes made here.

- **Further test instrumentation:** PR head `6a882c45386885a528336d4612fc0dbf94fd9abc` now waits for `ZeldaWorldTravel.isReady()` after the browser-smoke reload before invoking `updateFromRows`; this addresses the confirmed async-config race. The pending-battle test commit `e9409d2523e629dd7f5b440ad4c8c2ec44da033f` records computed visibility and bounding boxes for `#travelFightBtn`, `.battle-card-info`, and the open dialog after restore. The diagnostic run is still in progress / logs are not yet retrievable, so neither issue is marked verified.

- **CI run #49749264902:** browser gameplay smoke **PASS** after the `isReady()` wait was added. This confirms the previous Light World route-arrival failure was an async test-readiness race. Unit tests remain failing on the previously enumerated independent contracts. Pending-battle regression is still running in this run; no result claimed yet.


- **CI run #49749530898 (16/12/2026):** syntax/structure PASS; unit/regression FAIL (12 tests); browser gameplay smoke FAIL at the Dark World map pin assertion (`tests/browser-smoke.mjs:403`); pending-battle persistence FAIL; all 3 full campaign UI routes PASS. The pending-battle diagnostic shows `#travelFightBtn`, its `.battle-card-info`, and `#travelEncounterCard` have `display:block` / `visibility:visible` / `open=true` but all bounding rectangles are `0×0`. This is not a disabled-button or missing-element problem. A follow-up test-only diagnostic now records the complete ancestor chain (including `#tab-map`, `.tab-view`, and computed display/geometry) to identify whether a hidden tab ancestor is suppressing the native dialog after cloud restore. No production CSS/markup changed yet.
- **Browser smoke detail:** failure is now isolated to the Dark World `Death Mountain` pin not opening `#mapTravelConfirmation` after the test switches to the Dark World map. This is separate from the auth-flow test correction and requires targeted investigation.
- **Current status:** browser smoke auth-flow contract has progressed past its earlier account-modal failures; map-pin and pending-battle visibility remain unresolved. Do not mark BUG-26 fixed.


- **CI run #49753473131 update:** οι 3 πλήρεις campaign UI διαδρομές πέρασαν. Το browser smoke έδειξε ξανά race στο πρώτο Light World route: το test εκτελούσε route update πριν ολοκληρωθεί το async loading του world-travel config. Προστέθηκε αναμονή `ZeldaWorldTravel.isReady()` πριν από το πρώτο map route, όχι μόνο μετά από reload.
- Το pending-battle failure απομονώθηκε ως ξεχωριστό BUG-28: το dialog ήταν μέσα στο κρυφό `#tab-map`. Η παραγωγική διόρθωση και regression test παρακολουθούνται στο PR #240.
- **Κατάσταση BUG-26:** ΥΠΟ ΕΛΕΓΧΟ — νέα CI απαιτείται για το αρχικό map-readiness wait· η αυθεντικοποίηση δεν έχει ακόμη συνολικό πράσινο CI.


- **Νεότερη επαλήθευση:** στο CI run #49756516006 το browser gameplay smoke πέρασε μετά την προσθήκη αναμονής `ZeldaWorldTravel.isReady()` πριν από το πρώτο map route. Αυτό επιβεβαιώνει ότι λύθηκε το async readiness race του test.
- Το pending-battle browser regression εξακολουθεί να αποτυγχάνει και έχει αποσπαστεί στο ανεξάρτητο BUG-28 / PR #240.
- **Κατάσταση BUG-26:** η browser-smoke ροή intro → Settings → account και το route readiness test έχουν επαληθευτεί· το συνολικό PR παραμένει ΥΠΟ ΕΛΕΓΧΟ μέχρι να ολοκληρωθούν οι υπόλοιποι έλεγχοι.


- **CI run #49757531355 diagnosis:** browser smoke reached the Light World route arrival but the test supplied a fixed 2,000-step row. The route's configured `required` value can differ, so the test left the route incomplete and observed an empty destination. Updated the test to use the route's actual `required` steps plus the reset/processed baselines. No production travel logic changed.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — fresh CI required; this is a test-contract correction, not yet verified.
