# BUG-16

### BUG-16 — Malformed structured battle-history records γίνονταν αποδεκτά στο cloud restore
- Το restore καθάριζε τα πεδία μιας structured εγγραφής, αλλά δεχόταν εγγραφές χωρίς έγκυρη ημερομηνία, enemyId, αποτέλεσμα ή action και τις μετέτρεπε σε φαινομενικά έγκυρες μάχες (π.χ. result=unknown).
- Πλέον διατηρούνται τα legacy string entries, ενώ τα structured records απαιτούν πραγματική ημερομηνία ISO, μη κενό enemyId, έγκυρο type/action/result. Τα origin/destination και usedItems περιορίζονται σε επιτρεπόμενες τιμές.
- Προστέθηκε regression assertion για την απόρριψη malformed records. Δεν αλλάζει ο τρόπος καταγραφής νέων μαχών.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI και έλεγχος παλαιών/νέων cloud saves.


- **CI diagnosis:** run #49733984300 exposed an obsolete source assertion: it expected structured history to be filtered out as non-string values, contradicting the intended BUG-16 fix. The production restore now intentionally preserves legacy strings and validates structured records via `map(...)` + `.filter(Boolean)`.
- **Test correction:** replaced the obsolete string-only regex with assertions for legacy compatibility, supported result/action values, required enemy identity and rejection of malformed records. No production code was changed in this follow-up.
- **Verification:** the original targeted test 134 failed on that stale assertion. The updated assertion awaits a fresh CI run; BUG-16 is NOT marked verified yet.


- **Νεότερη επαλήθευση:** PASS — CI run #49755255479, test 134: `cloud travel restore rejects malformed route, encounter, history and recovery records`. Η παλιά string-only assertion αντικαταστάθηκε σωστά και το νέο validation test πέρασε.
- Και οι 3 πλήρεις campaign UI διαδρομές (first, second, alternating) ολοκληρώθηκαν επιτυχώς στο ίδιο run.
- **Συνολικό CI:** FAIL από άλλες ανεξάρτητες unit/browser checks. Το BUG-16 regression όμως πέρασε.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ (στοχευμένο regression + campaign routes).
