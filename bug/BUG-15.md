# BUG-15

### BUG-15 — Welcome reminder εμφανιζόταν πριν ολοκληρωθεί το account restore
- Το initializeWelcomeMessage() έλεγχε μόνο isZeldaLoggedIn(). Στο πρώτο static initialization το activeZeldaPlayerId μπορεί ακόμη να είναι legacy, επειδή το account/cloud validation ξεκινά ασύγχρονα αμέσως μετά. Έτσι, ακόμη και παίκτης με αποθηκευμένο token έβλεπε προσωρινά το welcome overlay.
- Η συνθήκη πλέον ελέγχει πρώτα αν υπάρχει remembered player token και κρύβει το first-visit reminder όσο αποκαθίσταται ο λογαριασμός. Αν το token είναι άκυρο, το account gate εξακολουθεί να απαιτεί login· απλώς δεν εμφανίζεται το άσχετο welcome reminder.
- Προστέθηκαν regression assertion και browser assertion στο pending battle test. Το browser test πλέον επιβεβαιώνει ότι το welcome overlay είναι κρυφό αντί να προσπαθεί να πατήσει το checkbox.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI, ιδιαίτερα pending battle browser regression.


- **Στοχευμένη επαλήθευση:** PASS — CI run #49733631070; test 4: remembered account token suppresses the first-visit welcome reminder before cloud validation.
- **Συνολικό CI:** FAIL από άλλες ανεξάρτητες αποτυχίες. Το PASS αφορά μόνο το regression του συγκεκριμένου bug.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ (στοχευμένο regression). Δεν πιστοποιείται ακόμη το συνολικό build.
