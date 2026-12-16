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


## BUG-27 — Dark World Death Mountain map pin

- **PR:** σε εξέλιξη — ξεχωριστό διαγνωστικό PR.
- **Εύρημα:** το pin εμφανίζεται, αλλά το click δεν ανοίγει το location explorer στο browser smoke (run #49749530898).
- **Τρέχουσα εργασία:** προστέθηκαν test diagnostics για pin/card enabled state και dialog state μετά το click. Δεν άλλαξε production code ή UI.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI για να επιβεβαιωθεί η ρίζα πριν από production fix.
- **Αναλυτικά:** [BUG-27.md](./BUG-27.md).


- **BUG-27 follow-up:** run #49754761811 failed at the prerequisite Light World route before reaching the Death Mountain diagnostics. Added the independent world-travel readiness wait in this branch; pin root cause remains unconfirmed.


- **BUG-27 follow-up:** browser smoke used a fixed 2,000 steps although route cost is configurable. Updated test to use `route.required` and both baselines; no production change. New CI pending.


- **BUG-27 CI #49760176366:** και οι 3 campaign UI διαδρομές πέρασαν. Το browser smoke σταμάτησε πριν από το Death Mountain pin λόγω παρωχημένης απαίτησης για blocking login gate· το pending-battle test έδειξε το γνωστό hidden-`#tab-map` dialog (BUG-28). Ενημερώθηκε το test setup στο PR #239 για την πραγματική intro → Settings → dismissible Account flow και για αναμονή `ZeldaWorldTravel.isReady()`. Δεν έγινε production αλλαγή. Νέο CI εκκρεμεί· η αιτία του pin δεν έχει ακόμη ελεγχθεί.


- **BUG-27 — CI #49765938245:** browser gameplay smoke **PASS**, including Light World route completion, Dark World transition and `Death Mountain` pin opening `#mapTravelConfirmation`. The earlier failure was caused by invalid test setup (fixed route-step assumption and obsolete blocking-login contract), not by the production pin handler. No production UI/code change. Marked the pin browser regression **ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ**; full workflow still has unrelated unit failures and pending battle is separate BUG-28.


- **BUG-27 qualification:** run #49765938245 browser smoke passed including the Death Mountain pin, but subsequent run #49765971022 failed browser smoke and its logs were unavailable (BlobNotFound). Added a second post-reload isReady wait and replaced the fixed 2,000-step Dark World test input with route.required + baselines. No production change. Status returned to **ΥΠΟ ΕΛΕΓΧΟ** pending repeat CI.


- **BUG-27 final targeted verification:** browser gameplay smoke PASS in runs #49766223723, #49766422256 and #49766467115, including Dark World map transition and Death Mountain pin opening the location explorer. The second post-reload readiness wait and dynamic route-step baseline are included. Marked **ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ** for the map-pin browser regression. Pending battle remains a separate BUG-28 change; unit suite still has unrelated failures.
