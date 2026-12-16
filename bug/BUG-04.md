# BUG-04

## Νεότερη ενημέρωση — 16/12/2026

### BUG-04 / TEST-CACHE-01 — Παρωχημένες προσδοκίες έκδοσης cache
- Η ενεργή έκδοση στο `index.html` και στο `sw.js` είναι `20261216-progressfix1` και συμφωνεί μεταξύ τους.
- Πέντε regression assertions σε `map-real`, `spec-phase2`, `spec-phase3`, `spec-phase4` και `storage-safety` περίμεναν αποκλειστικά την παλαιότερη μορφή `20261215-login-requiredN`. Πρόκειται για παρωχημένες προσδοκίες tests, όχι απόδειξη ασυμφωνίας cache στην εφαρμογή.
- Σε ξεχωριστό branch `bug-04-cache-version-test-alignment` οι έλεγχοι ενημερώθηκαν ώστε να αποδέχονται version token μορφής ημερομηνίας + suffix, ενώ οι υπάρχοντες έλεγχοι ενιαίας έκδοσης μεταξύ HTML και Service Worker παραμένουν ενεργοί.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI στο PR. Δεν χαρακτηρίζεται ακόμη διορθωμένο.

### Νεότερα στοιχεία CI
- Στο main run `49726416920` ολοκληρώθηκαν επιτυχώς και οι τρεις πλήρεις UI διαδρομές (first, second, alternating): 71 ενότητες, 14 bosses, 14 reloads ανά διαδρομή, χωρίς καταγεγραμμένα page errors.
- Το ίδιο run απέτυχε στα unit/regression tests (13/308) και στο browser smoke / pending battle persistence.
- Το browser smoke test εξακολουθεί να περιμένει παλιό modal υποχρεωτικής σύνδεσης, ενώ ο τρέχων κώδικας οδηγεί τον μη συνδεδεμένο παίκτη στις Ρυθμίσεις μετά το intro. Αυτό καταγράφεται ως ξεχωριστό test-contract θέμα και δεν συγχωνεύεται με το cache PR.
- Το pending battle test αποτυγχάνει επειδή το Playwright δεν μπορεί να πατήσει το `#welcomeDontShowAgain`: το `html` intercepts pointer events. Η αιτία στο πραγματικό UI χρειάζεται ξεχωριστή αναπαραγωγή και διόρθωση· δεν παρακάμπτεται με force-click.
