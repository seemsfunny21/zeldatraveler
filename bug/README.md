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


### BUG-21 — Παρωχημένα cache-version assertions σε regression tests
- Τα tests των map και των SPEC phases 2–4 απαιτούσαν το παλιό σταθερό token `20261215-login-requiredN`, ενώ το shell και το Service Worker χρησιμοποιούν πλέον το `20261216-progressfix1`.
- Τα assertions ελέγχουν πλέον τη γενική μορφή ημερομηνίας και version suffix, χωρίς να επιβάλλουν παλιό token. Δεν αλλάζει ο κώδικας παραγωγής ή η cache στρατηγική.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI στο PR.


## Γ. Νεότερος επανέλεγχος — 16/12/2026

**Τελευταίο SHA main που ελέγχθηκε:** `c0d86642e7a5b710eeee419e8ce42a6024129186`.

### Πρόοδος GitHub Actions
- [Run #49733904941 — PR #233 / BUG-21](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49733904941): syntax/structure **PASS**· unit/regression **FAIL**· browser smoke **FAIL**· pending-battle test και 3 campaign routes δεν είχαν ολοκληρωθεί κατά τον έλεγχο.
- [Run #49733984300 — PR #226 / BUG-16](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49733984300): syntax/structure **PASS**· unit/regression **FAIL**· τα browser tests παρέμεναν σε εξέλιξη.
- [Run #49733860438 — PR #230 / BUG-03](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49733860438): syntax/structure **PASS**· unit/regression και browser smoke **FAIL**· η first-choice campaign route ήταν ακόμη σε εξέλιξη.
- [Run #49733745644 — PR #221 / BUG-11](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49733745644): syntax/structure **PASS**· unit/regression, browser smoke και pending-battle regression **FAIL**· campaign routes συνέχιζαν.
- [Run #49733631070 — PR #225 / BUG-15](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49733631070): syntax/structure **PASS**· unit/regression, browser smoke και pending-battle regression **FAIL**· campaign routes συνέχιζαν.
- [Run #49733362849 — BUG-20](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49733362849): syntax/structure **PASS**· unit/regression και browser smoke **FAIL**· η first-choice campaign route **PASS**, ενώ οι άλλες δύο δεν είχαν ολοκληρωθεί.
- Τα job logs δεν ήταν διαθέσιμα από το GitHub endpoint (BlobNotFound) κατά τον συγκεκριμένο έλεγχο. Συνεπώς δεν αποδίδεται αιτία στις νέες αποτυχίες χωρίς το αναλυτικό TAP/Playwright output.

### Νεότερες διορθώσεις / ευρήματα
- **BUG-15 — welcome reminder κατά το account restore (PR #225):** προστέθηκε έλεγχος remembered player token πριν εμφανιστεί το welcome reminder, επειδή το cloud/account validation είναι ασύγχρονο. Προστέθηκαν unit και browser assertions. **ΥΠΟ ΕΛΕΓΧΟ** — τα σχετικά CI checks δεν έχουν περάσει ακόμη.
- **BUG-03 — πραγματικό click στην εικόνα σκηνής (PR #230):** το campaign test πλέον πατά την εικόνα της σκηνής αντί να καλεί απευθείας `advanceStoryScene(false)`. Δεν αλλάζει production code. **ΥΠΟ ΕΛΕΓΧΟ**.
- **BUG-16 — επικύρωση battle history (PR #226):** προστέθηκε αυστηρότερη επικύρωση structured records, με διατήρηση legacy string entries. Χρειάζεται CI και συμβατότητα με παλαιά cloud saves. **ΥΠΟ ΕΛΕΓΧΟ**.
- **BUG-21 — cache version tests (PR #233):** διορθώθηκε το escaping του regex στο τελευταίο commit `61e9872ba5df4157618a2344ee983ae0bef1a970`. Το CI έχει περάσει το syntax/structure step, αλλά unit/regression δεν έχει περάσει ακόμη. **ΥΠΟ ΕΛΕΓΧΟ**.
- Οι PR #217–224 και #227–229 έχουν προηγούμενα CI runs με αποτυχίες στα unit/browser steps. Οι κλάδοι βασίζονται ανεξάρτητα στο ίδιο main, επομένως αποτυχία σε έναν κλάδο μπορεί να αφορά αλλαγή που υπάρχει σε άλλο μη συγχωνευμένο PR. Απαιτείται ελεγχόμενη ενσωμάτωση πριν εξαχθεί τελικό συμπέρασμα.
- **BUG-06 — pending battle interaction:** παραμένει ανοικτό μέχρι να επιβεβαιωθεί αν η αποτυχία είναι πραγματικό pointer interception ή παρωχημένη προσδοκία του test. Δεν χρησιμοποιείται force-click ως παράκαμψη.
- Δεν έχει γίνει πραγματική δοκιμή σε Android ούτε επιβεβαίωση συγχρονισμού μεταξύ δύο διαφορετικών συσκευών.

### Συνολική αξιολόγηση
Η σύνταξη και η δομή περνούν στα πρόσφατα PR runs, αλλά οι λειτουργικοί έλεγχοι εξακολουθούν να αποτυγχάνουν. Τα campaign playthroughs έχουν δείξει πρόοδο σε επιμέρους διαδρομές, όχι ακόμη πλήρη επιτυχία και των τριών. Κανένα από τα παραπάνω bugs δεν χαρακτηρίζεται «ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ» χωρίς επιτυχή ολοκλήρωση των αντίστοιχων ελέγχων.

- **Επανεκτέλεση μετά την ενημέρωση του μητρώου:** [Run #49734372333](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49734372333) ξεκίνησε για το νέο commit `957d227028fb5d935ae8cd7ac1c25b02d4c8a29d`. Κατά τον τελευταίο έλεγχο βρισκόταν ακόμη στο βήμα εγκατάστασης browser dependencies· δεν υπάρχει ακόμη νέο αποτέλεσμα tests.


## BUG-21 — στοχευμένη επαλήθευση

- **CI:** #49733904941 — PASS στα tests 208, 270, 280 και 281 με το τρέχον cache token.
- **Συνολικό CI:** FAIL από άλλα ανεξάρτητα tests. Το New Look test 216 ανήκει στο BUG-12 / PR #222.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ για τις cache-version assertions.
- Αναλυτικά: [BUG-21.md](./BUG-21.md).
