# BUG-22 — Browser tests interacted with an obscured welcome checkbox

- **Αναπαραγωγή:** Τα browser tests πατούσαν το `#welcomeDontShowAgain` πριν κλείσουν τα first-visit guides.
- **Αιτία:** Το `.zt-first-visit-overlay` έχει `z-index:12000`, ενώ το `.welcome-overlay` έχει `z-index:2000`. Το checkbox είναι ορατό στο DOM, αλλά ο οδηγός βρίσκεται από πάνω και δέχεται τα pointer events.
- **Διόρθωση:** Τα tests κλείνουν πρώτα τα first-visit guides και μετά αλληλεπιδρούν με το welcome checkbox. Προστέθηκε helper που κλείνει διαδοχικά τυχόν guides και στο battle-persistence test, τόσο στην αρχική φόρτωση όσο και μετά το reload.
- **Production code/UI:** Δεν αλλάζει. Διατηρείται η συμφωνημένη ιεραρχία overlays και η φυσική σειρά ενεργειών του χρήστη.
- **Έλεγχοι:** Απαιτείται CI για το battle persistence και τα τρία campaign UI playthroughs.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — η αιτία του test failure επιβεβαιώθηκε από CSS και σειρά ενεργειών, αλλά η διόρθωση δεν έχει ακόμη περάσει CI.
