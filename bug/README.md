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


### BUG-25 — Direct item pickups did not persist all acquisition events
- **Εύρημα:** το `unlockItem()` καταγράφει μόνο events που υπάρχουν στο `permanentItemProgressEvents`. Έλειπαν mappings για Zora's Flippers, Ether/Quake/Bombos Medallions, Mushroom και Magic Powder· επιπλέον το canonical item label `Lantern` δεν αντιστοιχιζόταν στο event `lamp_obtained`.
- **Επιπτώσεις:** το `quest_index_v2.json` χρησιμοποιεί τα `unlock_events` για κεφάλαια 8, 12 και 13 (Flippers, Ether Medallion, Quake Medallion + Ice Rod). Αν το αντικείμενο αποκτηθεί μέσω direct pickup integration χωρίς να καταγραφεί το event, το chapter gate μπορεί να μείνει κλειστό.
- **Αλλαγές στο PR #237:** προστέθηκαν τα missing item-to-event mappings και Lantern alias· διατηρούνται χωριστά τα quest completion events. Προστέθηκε regression test για mappings και unlockItem event persistence.
- **Σχέση με BUG-24:** το PR #236 διορθώνει το travel destination gate ώστε να μην παρακάμπτει τα `unlock_events` μόνο επειδή ολοκληρώθηκε το προηγούμενο κεφάλαιο. Τα δύο PR αντιμετωπίζουν διαφορετικά σημεία της ίδιας αλυσίδας.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται πλήρες CI.

- **Έλεγχος κάλυψης canonical unlock events:** συγκρίθηκαν όλα τα `unlock_events` των 14 κεφαλαίων με το `permanentItemProgressEvents`. Όλα τα item-acquisition events που απαιτούνται για chapters 8, 12 και 13 έχουν mapping μετά την αλλαγή. Το μόνο μη-item event που απομένει στη λίστα είναι `old_man_route_completed`, το οποίο είναι quest completion και σωστά δεν προστίθεται στο item pickup mapping.
- **CI run #49735776936:** syntax/structure PASS· unit/regression FAIL· browser smoke FAIL· pending battle persistence FAIL· πρώτο campaign route σε εξέλιξη. Τα logs δεν είναι διαθέσιμα, οπότε δεν αποδίδεται αιτία στις αποτυχίες.

- **Αναλυτικά logs run #49736255822:** 2026-12-16T06:38:08.8164382Z # Subtest: direct pickups emit every item event required to unlock later chapters | 2026-12-16T06:38:08.8165385Z ok 25 - direct pickups emit every item event required to unlock later chapters | 2026-12-16T06:38:09.2976287Z # Subtest: direct confirmed item pickups persist their progression events | 2026-12-16T06:38:09.2976577Z ok 147 - direct confirmed item pickups persist their progression events. Τα ειδικά regression tests του BUG-25 πέρασαν. Το συνολικό CI απέτυχε από 13 άσχετες εκκρεμείς unit assertions, browser smoke και pending-battle regression. Οι αποτυχίες δεν αφορούν τα παραπάνω targeted tests.
- **Campaign UI:** 2026-12-16T06:42:12.5827474Z PLAYTHROUGH OK first | 2026-12-16T06:45:02.1256281Z PLAYTHROUGH OK second | 2026-12-16T06:47:51.8698438Z PLAYTHROUGH OK alternate.
