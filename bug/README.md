# Zelda Traveler — Bug register

**Καταγραφή:** 16/12/2026  
**Βάση ελέγχου:** GitHub Actions run [#49722660534](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49722660534)  
**Commit που ελέγχθηκε:** `96e57b27403eecd864b15251b94ffb62f74fd4d7`

## Κατάσταση

- Ο έλεγχος σύνταξης JavaScript και δομής εφαρμογής ολοκληρώθηκε επιτυχώς.
- Τα unit/regression tests απέτυχαν σε **12 ελέγχους**.
- Το browser gameplay smoke test απέτυχε.
- Το pending battle persistence browser regression απέτυχε.
- Και οι 3 πλήρεις διαδρομές campaign UI (first, second, alternating choices) απέτυχαν στο ίδιο σημείο εισόδου: το overlay πρώτης επίσκεψης εμποδίζει το click στο checkbox `#welcomeDontShowAgain`.
- Το GitHub Pages deployment ολοκληρώθηκε επιτυχώς. Αυτό δεν σημαίνει ότι η εφαρμογή πέρασε τους λειτουργικούς ελέγχους.

## Α. 12 αποτυχίες unit/regression tests

1. **Settings — αριθμός κατηγοριών (test 4):** το test περιμένει 4 κατηγορίες, αλλά βρίσκει 6. Να επιβεβαιωθεί ο σωστός σχεδιασμένος αριθμός και να ευθυγραμμιστούν test και UI.
2. **Settings — προσβασιμότητα modal (test 5):** το test περιμένει 4 κατηγορίες/modal, αλλά βρίσκει 6. Να ελεγχθούν όλα τα ανοίγματα, κλεισίματα και focus.
3. **Settings — γεωμετρία χειριστηρίων (test 11):** το test περιμένει 4 στοιχεία, αλλά βρίσκει 6. Να διορθωθεί η παλιά προσδοκία ή η διάταξη, ανάλογα με την πραγματική προδιαγραφή.
4. **Πρόοδος εξοπλισμού — Silver Arrows / Red Mail (test 77):** αποτυχία assertion στον κανόνα προαιρετικότητας των Silver Arrows μέχρι τον Ganon και στο κλείδωμα του Red Mail πίσω από το Ganon Tower Big Key. Να ελεγχθούν οι συνθήκες ξεκλειδώματος.
5. **Cloud travel restore (test 133):** αποτυχία ελέγχου ότι απορρίπτονται κακοσχηματισμένα route, encounter, history και recovery records. Να επιθεωρηθεί η επικύρωση δεδομένων πριν από restore.
6. **Cache — ενημερώσεις σε κινητό (test 207):** mismatch στην έκδοση cache· ο κώδικας επιστρέφει `20261216-travelers4`, ενώ το test περιμένει παλαιότερη τιμή. Να ενοποιηθούν οι προσδοκίες και τα version markers.
7. **New look / offline shell (test 215):** αποτυγχάνει assertion ότι το νέο design είναι σωστά scoped και συνδεδεμένο με ενιαίο cache/offline shell. Να εντοπιστεί ποια από τις επιμέρους προϋποθέσεις δεν ισχύει.
8. **Authenticated gameplay / guest sessions (test 226):** αποτυγχάνει έλεγχος πηγαίου κώδικα για την απαίτηση authenticated player και την απενεργοποίηση guest cloud sessions. Να ελεγχθεί η τρέχουσα ροή login και cloud save χωρίς να επιτραπεί guest gameplay.
9. **Phase 2 cache-busting (test 266):** mismatch στην έκδοση cache (`20261216-travelers4`). Να ενημερωθεί ο έλεγχος με βάση την πραγματική ενιαία έκδοση.
10. **Phase 3 cache-busting (test 276):** ίδιο mismatch έκδοσης cache. Να ενοποιηθεί με το test 266.
11. **Offline service worker shell (test 277):** το test για το πλήρες precache shell αποτυγχάνει λόγω mismatch έκδοσης. Να επαληθευτούν όλα τα precache entries και η κοινή έκδοση.
12. **index.html script load order (test 292):** αποτυχία ελέγχου της ενιαίας cache έκδοσης και της σειράς φόρτωσης των 17 scripts. Να ελεγχθούν χωριστά ο αριθμός scripts, η σειρά και τα version query parameters.

## Β. Browser / end-to-end αποτυχίες

13. **Browser gameplay smoke test:** timeout σε `page.waitForFunction`. Να ανακτηθεί το πλήρες log και να εντοπιστεί ποια συνθήκη εκκίνησης δεν ολοκληρώνεται.
14. **Battle persistence browser regression:** timeout κατά την εκτέλεση. Να ελεγχθούν η δημιουργία/φόρτωση pending battle, το cloud persistence και η επαναφορά μετά από reload.
15. **Campaign UI — first choice route:** timeout στο `#welcomeDontShowAgain`. Το `.zt-first-visit-overlay` / `#ztFirstVisitText` παρεμβάλλεται στα pointer events και μπλοκάρει το checkbox.
16. **Campaign UI — second choice route:** ίδια αιτία και ίδιο σημείο timeout.
17. **Campaign UI — alternating choices:** ίδια αιτία και ίδιο σημείο timeout.

> Οι αποτυχίες 15–17 φαίνεται να έχουν κοινή αιτία. Να διορθωθεί πρώτα η πραγματική αλληλεπίδραση του overlay (z-index, pointer-events, θέση/στόχευση του checkbox ή ροή κλεισίματος) και όχι να παρακαμφθεί με force-click στα tests.

## Προτεινόμενη σειρά επίλυσης

1. Διόρθωση overlay πρώτης επίσκεψης ώστε όλα τα controls να είναι πραγματικά πατήσιμα σε κινητό και browser.
2. Επαναφορά των τριών campaign playthrough tests και του gameplay smoke test.
3. Έλεγχος pending battle persistence με reload και αλλαγή συνεδρίας.
4. Διόρθωση cloud travel restore validation.
5. Επιβεβαίωση unlock rules για Silver Arrows και Red Mail.
6. Ευθυγράμμιση Settings tests με την τελική διάταξη των 6 κατηγοριών (εφόσον οι 6 είναι οι προβλεπόμενες).
7. Ενοποίηση cache versioning, service worker precache και script load-order tests.
8. Επαναληπτική εκτέλεση όλου του workflow μέχρι να ολοκληρωθούν επιτυχώς όλοι οι έλεγχοι.

## Σημειώσεις

- Οι 12 αποτυχίες της ενότητας Α είναι οι αποτυχίες που καταγράφηκαν στο TAP output του συγκεκριμένου run.
- Οι browser αποτυχίες καταγράφονται ξεχωριστά και δεν προσμετρώνται στις 12.
- Δεν θεωρούμε κανένα πρόβλημα λυμένο μόνο με αλλαγή του test. Πρώτα επιβεβαιώνουμε την αναμενόμενη συμπεριφορά της εφαρμογής και μετά ενημερώνουμε το test όπου είναι παρωχημένο.


### BUG-26 — Browser smoke expected obsolete blocking authentication modal
- The test expected an automatically opened, non-dismissible account modal. Production code intentionally routes signed-out users to Settings after the intro; the Account tile opens the dismissible login/register dialog.
- Browser smoke now follows that actual flow, including welcome reminder and first-visit guide dismissal. No production UI changed.
- **Status:** UNDER VERIFICATION — CI pending.

- **Επιπλέον unit contract:** το `tests/pending-battle-persistence.test.js` απαιτούσε cancel-handler για blocking dialog μέσα στο `account-sync.js`. Η προστασία Escape ανήκει στο travel encounter dialog (`world-travel.js`), ενώ το account gate είναι σκόπιμα μη-blocking και οδηγεί στις Ρυθμίσεις. Η assertion άλλαξε ώστε να ελέγχει το Settings routing και να μην απαιτεί ανύπαρκτο blocking modal.

- **CI update:** Νεότερο CI run #49738939732 (με το updated browser-smoke + unit auth contract): syntax/structure PASS, unit/regression FAIL, browser smoke FAIL, pending-battle regression FAIL. Η πρώτη campaign route βρίσκεται σε εξέλιξη. Τα logs δεν είναι ακόμη διαθέσιμα, άρα δεν αποδίδεται αιτία στις δύο browser αποτυχίες.


### BUG-26 CI update — run #49739444027
- Syntax/structure PASS; unit/regression FAIL (12 assertions); browser smoke FAIL at an obsolete DOM-parent assertion; pending-battle browser regression FAIL; all 3 full campaign UI routes PASS.
- Corrected browser-smoke contract: `#ztSettingsAccountDialog` is mounted inside `#tab-settings`, not directly under `document.body`. No production UI changed. Awaiting CI verification.


### BUG-26 pending-battle test harness
- Το pending-battle test είχε ακόμη παλιές pointer ενέργειες για welcome/first-visit overlays. Προστέθηκε helper Escape + keyboard Enter, χωρίς force-click και χωρίς production αλλαγή. Νέο CI απαιτείται.


### Latest BUG-22 / BUG-26 findings (CI #49747019960)
- The pending-battle browser test no longer fails at the first-visit overlay. It reaches the restored encounter, but the attack button exists and is not visible after cloud restore. A geometry/computed-style diagnostic was added to PR #238; awaiting results.
- Browser smoke's Light World arrival assertion failed because the test called `updateFromRows` after checking only that the API object existed. It now waits for async travel config readiness (`isReady()`) after reload before applying the 2,000-step test row. Awaiting CI.
- Full campaign routes all passed in #49747019960; unit suite still has 12 unrelated/stale assertions.

- PR #238 follow-up: browser smoke now waits for travel-config readiness (`isReady()`) after reload; pending battle test records computed visibility/geometry of attack button, info panel and dialog after cloud restore. Verification pending CI #49749264902 and subsequent run(s).

- CI #49749264902: browser gameplay smoke PASS after waiting for travel configuration readiness; pending-battle regression still running, unit suite still failing on independent outstanding contracts.


### BUG-26 / BUG-22 CI update — run #49749530898
- Syntax/structure PASS; unit/regression FAIL (12 assertions); browser smoke fails at the Dark World Death Mountain map-pin explorer assertion; pending-battle regression fails; all three full campaign routes PASS.
- Pending-battle button, info panel and open dialog all report visible styles but zero-size rectangles. The test now logs the full ancestor chain to identify the layout ancestor responsible. No production UI/CSS change has been made without that evidence.
- Browser smoke's remaining map-pin failure is tracked separately from the obsolete auth-modal contract.
- Status: UNDER VERIFICATION. No PR merged.


## BUG-26 — νεότερη διάγνωση

- Run #49753473131: και οι 3 campaign UI διαδρομές PASS. Browser smoke ξαναβρήκε async readiness race πριν από το πρώτο Light World route· προστέθηκε wait για `ZeldaWorldTravel.isReady()` πριν από την πρώτη map action.
- Το pending-battle dialog hidden by `#tab-map` αποσπάστηκε σε ξεχωριστό BUG-28 / PR #240.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται νέο CI.


- **BUG-26 νεότερο CI:** run #49756516006 — browser gameplay smoke PASS μετά το initial `ZeldaWorldTravel.isReady()` wait. Pending battle regression παραμένει ξεχωριστό BUG-28 / PR #240.
- **Κατάσταση:** intro/auth/browser-smoke test contract επαληθεύτηκε· συνολικό PR ακόμη υπό έλεγχο.


- **BUG-26 follow-up:** browser smoke used a fixed 2,000 steps although route cost is configurable. Updated test to use `route.required` and both baselines; no production change. New CI pending.
