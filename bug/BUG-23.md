# BUG-23 — Direct item pickups δεν κατέγραφαν όλα τα chapter unlock events

- Το `unlockItem()` κατέγραφε μόνο όσα events υπήρχαν στο `permanentItemProgressEvents`. Έλειπαν οι αντιστοιχίσεις για Zora's Flippers, Ether Medallion και Quake Medallion, παρότι τα αντίστοιχα events απαιτούνται για το ξεκλείδωμα κεφαλαίων 8, 12 και 13.
- Η κανονική story reward διαδρομή είχε ξεχωριστό `storyEvents` map, οπότε μπορούσε να λειτουργεί ενώ το direct confirmed-pickup integration άφηνε τα events κενά.
- Προστέθηκαν οι τρεις mappings και regression test που ελέγχει και το Ice Rod event.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI.
