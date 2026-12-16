# BUG-06

### BUG-06 — Ασφαλής ανάγνωση account-scoped local snapshot
- Το readZeldaLocalPlayerSnapshot() έκανε δικό του JSON.parse(localStorage.getItem(...)), έξω από τον κοινό storage-reader contract που χρησιμοποιεί το υπόλοιπο state.
- Αλλάχτηκε ώστε να χρησιμοποιεί readStoredJson(key, null), διατηρώντας τους ελέγχους schemaVersion, playerId και shape. Δεν αλλάζει η μορφή αποθήκευσης ούτε η συμπεριφορά ανάκτησης.
- Αυτό αφαιρεί το τελευταίο άμεσο JSON.parse(localStorage...) από το js/ tree και αποτρέπει ασυνεπή συμπεριφορά σε corrupt/unavailable storage.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI στο PR.
