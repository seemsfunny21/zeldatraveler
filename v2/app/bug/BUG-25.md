# BUG-25 — Direct item pickups δεν κατέγραφαν όλα τα item acquisition events

- Το `unlockItem()` κατέγραφε μόνο όσα events υπήρχαν στο `permanentItemProgressEvents`. Έλειπαν οι αντιστοιχίσεις για Zora's Flippers, Ether Medallion, Quake Medallion, Bombos Medallion, Mushroom και Magic Powder. Επίσης το catalog χρησιμοποιεί `Lantern`, ενώ το mapping δεχόταν μόνο το alias `Lamp`.
- Η κανονική story reward διαδρομή είχε ξεχωριστά mappings για ορισμένα από αυτά, οπότε μπορούσε να λειτουργεί ενώ το direct confirmed-pickup integration άφηνε τα events κενά.
- Προστέθηκαν τα missing mappings και alias και regression test που ελέγχει και τα υπάρχοντα chapter-critical events.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI.

- **Έλεγχος κάλυψης canonical unlock events:** συγκρίθηκαν όλα τα `unlock_events` των 14 κεφαλαίων με το `permanentItemProgressEvents`. Όλα τα item-acquisition events που απαιτούνται για chapters 8, 12 και 13 έχουν mapping μετά την αλλαγή. Το μόνο μη-item event που απομένει στη λίστα είναι `old_man_route_completed`, το οποίο είναι quest completion και σωστά δεν προστίθεται στο item pickup mapping.
- **CI run #49735776936:** syntax/structure PASS· unit/regression FAIL· browser smoke FAIL· pending battle persistence FAIL· πρώτο campaign route σε εξέλιξη. Τα logs δεν είναι διαθέσιμα, οπότε δεν αποδίδεται αιτία στις αποτυχίες.

- **Αναλυτικά logs run #49736255822:** 2026-12-16T06:38:08.8164382Z # Subtest: direct pickups emit every item event required to unlock later chapters | 2026-12-16T06:38:08.8165385Z ok 25 - direct pickups emit every item event required to unlock later chapters | 2026-12-16T06:38:09.2976287Z # Subtest: direct confirmed item pickups persist their progression events | 2026-12-16T06:38:09.2976577Z ok 147 - direct confirmed item pickups persist their progression events. Τα ειδικά regression tests του BUG-25 πέρασαν. Το συνολικό CI απέτυχε από 13 άσχετες εκκρεμείς unit assertions, browser smoke και pending-battle regression. Οι αποτυχίες δεν αφορούν τα παραπάνω targeted tests.
- **Campaign UI:** 2026-12-16T06:42:12.5827474Z PLAYTHROUGH OK first | 2026-12-16T06:45:02.1256281Z PLAYTHROUGH OK second | 2026-12-16T06:47:51.8698438Z PLAYTHROUGH OK alternate.
