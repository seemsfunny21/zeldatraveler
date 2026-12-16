# BUG-19

### BUG-19 — Αδύνατες ημερομηνίες γίνονταν δεκτές στο cloud travel restore
- Το `route.startedDate` και τα `lastProcessedByDate` keys ελέγχονταν μόνο με regex YYYY-MM-DD. Τιμές όπως 2026-02-31 περνούσαν τον έλεγχο, παρότι δεν είναι πραγματικές ημερομηνίες, και μπορούσαν να αλλοιώσουν την αντιστοίχιση activity steps με διαδρομές.
- Προστέθηκε κοινός έλεγχος πραγματικής ημερομηνίας UTC και εφαρμόζεται τόσο στην ημερομηνία έναρξης route όσο και στα ledger keys.
- **Στοχευμένη επαλήθευση:** PASS — CI run #49732752196, test 307: `cloud travel restore validates real calendar dates for routes and step ledgers`.
- **Συνολικό CI:** FAIL — αποτυχίες σε άλλα tests (μεταξύ αυτών stale cache/script assertions) και browser checks· δεν αποδίδονται στο BUG-19.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ (στοχευμένο regression). Η συνολική εφαρμογή παραμένει υπό έλεγχο.
