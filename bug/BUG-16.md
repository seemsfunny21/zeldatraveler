# BUG-16

### BUG-16 — Malformed structured battle-history records γίνονταν αποδεκτά στο cloud restore
- Το restore καθάριζε τα πεδία μιας structured εγγραφής, αλλά δεχόταν εγγραφές χωρίς έγκυρη ημερομηνία, enemyId, αποτέλεσμα ή action και τις μετέτρεπε σε φαινομενικά έγκυρες μάχες (π.χ. result=unknown).
- Πλέον διατηρούνται τα legacy string entries, ενώ τα structured records απαιτούν πραγματική ημερομηνία ISO, μη κενό enemyId, έγκυρο type/action/result. Τα origin/destination και usedItems περιορίζονται σε επιτρεπόμενες τιμές.
- Προστέθηκε regression assertion για την απόρριψη malformed records. Δεν αλλάζει ο τρόπος καταγραφής νέων μαχών.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI και έλεγχος παλαιών/νέων cloud saves.
