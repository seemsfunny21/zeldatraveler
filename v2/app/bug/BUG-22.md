# BUG-22 — Browser tests interacted with an obscured welcome checkbox

- **Αναπαραγωγή:** Τα browser tests πατούσαν το `#welcomeDontShowAgain` πριν κλείσουν τα first-visit guides.
- **Αιτία:** Το `.zt-first-visit-overlay` έχει `z-index:12000`, ενώ το `.welcome-overlay` έχει `z-index:2000`. Το checkbox είναι ορατό στο DOM, αλλά ο οδηγός βρίσκεται από πάνω και δέχεται τα pointer events.
- **Διόρθωση:** Τα tests κλείνουν πρώτα τα first-visit guides και μετά αλληλεπιδρούν με το welcome checkbox. Προστέθηκε helper που κλείνει διαδοχικά τυχόν guides και στο battle-persistence test, τόσο στην αρχική φόρτωση όσο και μετά το reload.
- **Production code/UI:** Δεν αλλάζει. Διατηρείται η συμφωνημένη ιεραρχία overlays και η φυσική σειρά ενεργειών του χρήστη.
- **Έλεγχοι:** Απαιτείται CI για το battle persistence και τα τρία campaign UI playthroughs.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — η αιτία του test failure επιβεβαιώθηκε από CSS και σειρά ενεργειών, αλλά η διόρθωση δεν έχει ακόμη περάσει CI.

- **CI run #49734810743 (16/12/2026):** JavaScript syntax/structure **PASS**. Unit/regression **FAIL**. Browser smoke, pending-battle regression και τα 3 campaign routes δεν είχαν ακόμη ολοκληρωθεί κατά τον τελευταίο έλεγχο. Το GitHub log endpoint επέστρεψε BlobNotFound, άρα δεν αποδίδεται η unit αποτυχία στο BUG-22 χωρίς TAP output.

- **CI run #49734929931 (16/12/2026):** syntax/structure **PASS**, αλλά unit/regression, browser smoke και pending-battle persistence **FAIL**· το πρώτο campaign route παραμένει σε εξέλιξη. Τα logs δεν είναι διαθέσιμα (BlobNotFound), επομένως δεν γνωρίζουμε αν το pending-battle failure είναι ακόμη το ίδιο overlay interception ή διαφορετικό σφάλμα. Η αλλαγή στη σειρά των test interactions δεν θεωρείται επαληθευμένη.

- **Νεότερη εικόνα run #49734929931:** το campaign UI playthrough της πρώτης διαδρομής ολοκληρώθηκε **PASS**. Η δεύτερη διαδρομή βρίσκεται ακόμη σε εξέλιξη. Τα unit/regression, browser smoke και pending-battle persistence παραμένουν **FAIL**. Άρα η αλλαγή στη σειρά των guides βελτίωσε/ξεμπλόκαρε τουλάχιστον το πρώτο campaign route, αλλά δεν αποδεικνύει ότι λύθηκε το pending battle regression.

- **Επιπλέον πρόοδος run #49734810743:** first-choice και second-choice campaign UI routes **PASS**· alternating route ακόμη σε εξέλιξη. Στο run #49734929931 το first-choice route επίσης **PASS**. Τα unit/regression, browser smoke και pending-battle regression παραμένουν FAIL και στα δύο runs. Η αλληλεπίδραση με τα first-visit guides φαίνεται να έχει βελτιωθεί στα campaign routes, αλλά το συνολικό BUG-22 παραμένει ΥΠΟ ΕΛΕΓΧΟ.

- **Ολοκλήρωση run #49734810743:** και οι τρεις πλήρεις campaign UI διαδρομές (first, second, alternating) ολοκληρώθηκαν **PASS**. Αυτό επαληθεύει ότι το κλείσιμο των first-visit guides πριν από το welcome checkbox αποκατέστησε τη ροή στα τρία σενάρια. Το συνολικό CI παραμένει FAIL επειδή unit/regression, browser smoke και pending-battle persistence απέτυχαν. Το BUG-22 αφορά τη test interaction order και παραμένει ανοικτό μέχρι να απομονωθεί/λυθεί το ξεχωριστό pending-battle failure.

- **Αναλυτικά logs run #49736384307:** το pending-battle browser test αποτυγχάνει στο δεύτερο load επειδή το test προσπαθούσε να πατήσει το `#welcomeDontShowAgain` ενώ το πραγματικό flow εμφανίζει πρώτα το welcome reminder και μετά την first-visit ξενάγηση. Το checkbox hit-target μπλοκάρεται από το root `html` στο headless Chromium. Το test άλλαξε ώστε να κλείνει το welcome reminder με Escape (υποστηριζόμενη ενέργεια της εφαρμογής) και μετά να κλείνει την ξενάγηση. Δεν χρησιμοποιείται force-click και δεν αλλάζει το UI.
- Το ίδιο run επιβεβαιώνει ξανά **PASS** και στις τρεις campaign διαδρομές (71 sections, 14 bosses, 14 reloads, χωρίς page errors). Η νέα αλλαγή αναμένει CI.

- **CI update:** Η αλλαγή στο test interaction order δεν έχει ακόμη περάσει: στο run #49738524704 το pending-battle browser step και το browser smoke εξακολουθούν να εμφανίζονται FAIL, ενώ syntax/structure PASS. Η πρώτη campaign route PASS και η δεύτερη εκτελείται. Τα αναλυτικά logs του συγκεκριμένου run δεν είναι ακόμη διαθέσιμα· δεν αποδίδεται αιτία στο pending-battle failure.


- **CI run #49739429968 (16/12/2026):** syntax/structure **PASS**·unit/regression **FAIL** (13 assertions)·browser smoke **FAIL**·pending-battle persistence **FAIL**·και οι 3 πλήρεις campaign routes **PASS** (71 sections, 14 bosses, 14 reloads ανά route, χωρίς page errors). Τα logs έδειξαν ότι το pending-battle test έφτανε στο κουμπί κλεισίματος της ξενάγησης, αλλά το Playwright pointer click παρεμποδιζόταν από το root `html` ενώ το κουμπί ήταν ορατό. **Νέα αλλαγή:** το test ενεργοποιεί πλέον το κουμπί με προσβάσιμη ενέργεια πληκτρολογίου (`Enter`) αντί για pointer click· δεν χρησιμοποιείται force-click και δεν αλλάζει production UI. Η νέα αλλαγή αναμένει νέο CI.


- **CI run #49746684619:** the keyboard-based guide dismissal did not make the pending-battle regression pass. The actual failure is later at the restored attack: Playwright finds `#travelFightBtn` but reports it is not visible. This is distinct from the earlier guide pointer interception; do not mark BUG-22 fixed. Detailed geometry diagnostics were added on PR #238 to identify whether the battle dialog or its info panel collapses after cloud restore.
