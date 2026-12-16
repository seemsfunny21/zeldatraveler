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


## BUG-7 — στοχευμένη επαλήθευση

- **CI:** #49731962032 — PASS για το regression: tests 5 and 11: settings categories open in separate accessible modals; settings control geometry assertion passes.
- **Συνολικό CI:** FAIL λόγω άλλων ανεξάρτητων αποτυχιών.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ στοχευμένα.
- Αναλυτικά: [BUG-07.md](./BUG-07.md).


- **Cross-PR σημείωση:** η αποτυχία test 78 στο CI του BUG-07 είναι παλιά story-text assertion της ενότητας 14.4 και διορθώνεται χωριστά στο PR #218 / BUG-08. Δεν αποτελεί regression των Ρυθμίσεων.


## Ενοποιημένο μητρώο regression — 16/12/2026

Οι παρακάτω αναφορές διασώθηκαν αυτούσιες από τα ανεξάρτητα PRs ώστε να μη χαθεί η αρχική διάγνωση, η πορεία CI και η στοχευμένη επαλήθευση κάθε προβλήματος:

- [BUG-03 — πραγματικό click στην εικόνα ενότητας](./BUG-03.md). Οι τρεις πλήρεις campaign διαδρομές (first, second, alternating) πέρασαν στο CI run #49778424730· 71 ενότητες και 14 αρχηγοί ανά διαδρομή.
- [BUG-08 — assertion αφήγησης Χρυσού Σπαθιού](./BUG-08.md). Η στοχευμένη assertion της ενότητας 14.4 είχε περάσει στο CI run #49731978954.
- [BUG-22 — σειρά αλληλεπίδρασης welcome / first-visit overlays](./BUG-22.md). Διατηρούνται τα ιστορικά diagnostics και οι διακριτές αποτυχίες· η νέα διόρθωση του inventory smoke setup αναμένει CI.
- [BUG-26 — πραγματική signed-out ροή Ρυθμίσεων / Λογαριασμού](./BUG-26.md). Η ροή auth και οι campaign διαδρομές εκτελέστηκαν στο #49778424730, αλλά το συνολικό browser smoke απέτυχε αργότερα στο inventory audit.
- [BUG-27 — pin Death Mountain](./BUG-27.md). Η στοχευμένη δοκιμή του pin είχε περάσει στα CI runs #49766223723, #49766422256 και #49766467115. Το πιο πρόσφατο smoke run σταμάτησε νωρίτερα, πριν επαναλάβει αυτό το βήμα.
- [BUG-28 — ορατότητα εκκρεμούς μάχης μετά από cloud restore](./BUG-28.md). Η regression δοκιμή pending-battle persistence πέρασε στο #49778424730.

**Τρέχουσα συνολική κατάσταση:** το run #49778424730 είχε επιτυχία σε syntax/structure, unit/regression, pending-battle persistence και στις τρεις campaign διαδρομές. Απέτυχε μόνο το browser gameplay smoke επειδή το inventory audit σε νέο browser page δεν περίμενε/έκλεινε τα αρχικά overlays. Η test-only διόρθωση έχει προστεθεί στο PR #241 με commit `0bbeda0201c79bdf290ca4f8450749f29f7d349e` και το νέο CI run #49781015339 εκτελείται. Δεν έχει γίνει merge και δεν πιστοποιείται ακόμη το συνολικό build.


### Πρόσθετες αναφορές που διασώθηκαν από τα ανεξάρτητα PRs

- [BUG-04 — cache version regression assertions](./BUG-04.md) — PR #214
- [BUG-05 — browser smoke / auth flow](./BUG-05.md) — PR #215
- [BUG-06 — ασφαλής ανάγνωση player snapshot](./BUG-06.md) — PR #216
- [BUG-09 — cloud travel restore / structured history](./BUG-09.md) — PR #219
- [BUG-11 — auth gate / navigation race](./BUG-11.md) — PR #221
- [BUG-12 — dynamic asset cache version](./BUG-12.md) — PR #222
- [BUG-13 — script load-order contract](./BUG-13.md) — PR #223
- [BUG-14 — new-look settings test contract](./BUG-14.md) — PR #224
- [BUG-15 — welcome overlay / remembered account restore](./BUG-15.md) — PR #225
- [BUG-16 — malformed encounter history validation](./BUG-16.md) — PR #226
- [BUG-17 — Turtle Rock cloud restore allowlist](./BUG-17.md) — PR #227
- [BUG-18 — strict free-roam restore validation](./BUG-18.md) — PR #228
- [BUG-19 — strict travel calendar dates](./BUG-19.md) — PR #229
- [BUG-21 — cache version test contract](./BUG-21.md) — PR #233
- [BUG-23 — refresh location-gated side quests after travel](./BUG-23.md) — PR #235
- [BUG-24 — chapter unlock-event gates for travel](./BUG-24.md) — PR #236
- [BUG-25 — direct item pickup unlock-event mappings](./BUG-25.md) — PR #237

Οι παραπάνω αναφορές αντιγράφηκαν από τα αντίστοιχα PR branches χωρίς να ξαναγραφτούν. Οι παλιές καταστάσεις CI μέσα στα αρχεία είναι ιστορικές· η τρέχουσα κατάσταση της ενοποιημένης δοκιμής καταγράφεται στην ενότητα «Ενοποιημένο μητρώο regression» παραπάνω.
