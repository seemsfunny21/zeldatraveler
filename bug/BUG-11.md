# BUG-11

### BUG-11 — Race στο redirect προς Ρυθμίσεις μετά το intro
- Το account gate μπορούσε να καλέσει το κουμπί Ρυθμίσεων πριν το quests-inventory.js συνδέσει τα click handlers των tabs. Σε γρήγορη εκκίνηση (π.χ. reduced motion / save-data) το intro μπορεί να λήξει νωρίτερα, οπότε το click χανόταν και ο μη συνδεδεμένος παίκτης δεν οδηγούνταν στις Ρυθμίσεις.
- Προστέθηκε ρητό ztNavigationReady signal μετά τη σύνδεση όλων των tab handlers. Το auth gate περιμένει αυτό το signal πριν εκτελέσει το redirect. Προστέθηκαν assertions στο account-intro-gate test.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI, ειδικά το browser smoke test.


- **Στοχευμένη επαλήθευση:** PASS — CI run #49733745644; tests 1 and 3: signed-out player routes to Settings after intro and cannot start guest gameplay.
- **Συνολικό CI:** FAIL από άλλες ανεξάρτητες αποτυχίες. Το PASS αφορά μόνο το regression του συγκεκριμένου bug.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ (στοχευμένο regression). Δεν πιστοποιείται ακόμη το συνολικό build.
