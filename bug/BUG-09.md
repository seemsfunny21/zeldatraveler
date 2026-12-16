# BUG-09

### BUG-09 / TEST-CLOUD-TRAVEL-01 — Παρωχημένος έλεγχος ιστορικού ταξιδιωτικών μαχών
- Το test περίμενε το encounterHistory να περιέχει μόνο strings και να καθαρίζεται με filter.
- Η τρέχουσα υλοποίηση υποστηρίζει δομημένες εγγραφές μάχης (date/type/enemy/action/result/origin/destination/usedItems/resultText), κάνει map με validation και απορρίπτει μη έγκυρα entries. Διατηρεί επίσης συμβατότητα με παλιές string εγγραφές.
- Ενημερώθηκε το test ώστε να ελέγχει το πραγματικό schema και την απόρριψη malformed entries. Δεν άλλαξε production restore logic.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI στο PR.


- **Στοχευμένη επαλήθευση:** PASS — tests 13 and 15: structured battle history is recorded and survives cloud restore. CI run #49731986383.
- **Συνολικό CI:** FAIL λόγω άλλων ανεξάρτητων αποτυχιών· δεν χαρακτηρίζεται επιτυχές το συνολικό build.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ για το συγκεκριμένο regression.
