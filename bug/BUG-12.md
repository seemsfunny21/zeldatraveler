# BUG-12

### BUG-12 — Dynamic UI assets χρησιμοποιούσαν παλιά cache version
- Το style-preview.js φόρτωνε δυναμικά τα admin-demo.css/js και new-look.css/js με σταθερό token 20261215-login-required10, ενώ το shell και το Service Worker είχαν περάσει στο 20261216-progressfix1.
- Αυτό μπορούσε να αφήσει παλιό CSS/JS μετά από ενημέρωση της εφαρμογής, παρότι τα στατικά assets είχαν ενιαίο cache version.
- Ο loader τώρα διαβάζει το ?v= από το δικό του script URL και εφαρμόζει ακριβώς το ίδιο suffix σε όλα τα δυναμικά assets. Το test ελέγχει τη σύνδεση με το shell version αντί για hardcoded token.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI στο PR.
