# BUG-25 — Direct item pickups δεν κατέγραφαν όλα τα item acquisition events

- Το `unlockItem()` κατέγραφε μόνο όσα events υπήρχαν στο `permanentItemProgressEvents`. Έλειπαν οι αντιστοιχίσεις για Zora's Flippers, Ether Medallion, Quake Medallion, Bombos Medallion, Mushroom και Magic Powder. Επίσης το catalog χρησιμοποιεί `Lantern`, ενώ το mapping δεχόταν μόνο το alias `Lamp`.
- Η κανονική story reward διαδρομή είχε ξεχωριστά mappings για ορισμένα από αυτά, οπότε μπορούσε να λειτουργεί ενώ το direct confirmed-pickup integration άφηνε τα events κενά.
- Προστέθηκαν τα missing mappings και alias και regression test που ελέγχει και τα υπάρχοντα chapter-critical events.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI.
