# BUG-14

### BUG-14 / TEST-SETTINGS-02 — Δεύτερο παρωχημένο test κατηγοριών Ρυθμίσεων
- Το tests/new-look.test.js περίμενε μόνο τις 4 παλιές κατηγορίες Ρυθμίσεων, ενώ το τρέχον index.html περιλαμβάνει 6: account, difficulty, save, battles, travelers και reading.
- Ενημερώθηκε το test ώστε να ελέγχει και τις 6 κατηγορίες, το πλήθος τους και τα αντίστοιχα dialog IDs. Δεν άλλαξε το production UI.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI στο PR.


- **Στοχευμένη επαλήθευση:** PASS — CI run #49732111511; test 6: settings dialogs preserve account, difficulty, save and reading controls.
- **Συνολικό CI:** FAIL από άλλες ανεξάρτητες αποτυχίες. Το PASS αφορά μόνο το regression του συγκεκριμένου bug.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ (στοχευμένο regression). Δεν πιστοποιείται ακόμη το συνολικό build.
