# BUG-21 — stale cache-version assertions in regression tests

- **Εύρημα:** τέσσερα tests απαιτούσαν παλιό cache token της 15/12, ενώ το shell και το Service Worker χρησιμοποιούν το τρέχον token `20261216-progressfix1`.
- **Διόρθωση:** οι assertions ελέγχουν πλέον τη γενική μορφή ημερομηνίας + ασφαλές suffix αντί για συγκεκριμένο παλιό token. Δεν αλλάζει ο production cache loader.
- **Στοχευμένη επαλήθευση:** PASS — CI run #49733904941, tests 208, 270, 280 και 281.
- **Συνολικό CI:** FAIL από άλλες ανεξάρτητες αποτυχίες. Το New Look test 216 εξακολουθεί να αποτυγχάνει σε παλιά assertion για dynamic asset URL και παρακολουθείται χωριστά στο PR #222 / BUG-12.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ για τις συγκεκριμένες cache-version assertions.
