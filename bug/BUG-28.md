# BUG-28 — Pending battle dialog becomes invisible after cloud restore

- **Εύρημα:** μετά από reload και cloud restore εκκρεμούς μάχης, το `#travelEncounterCard` και το κουμπί `#travelFightBtn` υπάρχουν και αναφέρουν `display:block` / `visibility:visible`, αλλά έχουν μηδενικές διαστάσεις.
- **Επιβεβαιωμένη αιτία:** το diagnostic του CI run #49753473131 έδειξε ότι το dialog παραμένει παιδί του `#tab-map`, ενώ μετά το auth redirect το `#tab-map` έχει `display:none`. Όλοι οι απόγονοι έχουν μηδενική γεωμετρία. Το pending battle δεν είναι χαμένο· είναι εγκλωβισμένο σε κρυφή καρτέλα.
- **Διόρθωση:** το `world-travel.js` μεταφέρει το native battle dialog απευθείας στο `document.body` κατά την αρχικοποίηση. Έτσι δεν εξαρτάται από την ορατότητα της καρτέλας Χάρτης.
- **Regression test:** μετά από cloud restore ελέγχει ότι το dialog είναι παιδί του body, έχει θετικό πλάτος/ύψος και ότι το κουμπί επίθεσης έχει θετική γεωμετρία. Στη συνέχεια εκτελεί την επίθεση και ελέγχει την αποθήκευση.
- **UI:** δεν αλλάζει το σχέδιο, το περιεχόμενο ή τη θέση/συμπεριφορά των κουμπιών· διορθώνεται μόνο το DOM hosting ώστε η μάχη να παραμένει λειτουργική.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI για την επαλήθευση της διόρθωσης.


- **CI run #49755995938:** το pending-battle browser regression απέτυχε και μετά την αλλαγή. Τα job logs δεν ήταν διαθέσιμα (BlobNotFound) κατά τον έλεγχο, άρα δεν γνωρίζουμε ακόμη αν απέτυχε η νέα γεωμετρική assertion ή μεταγενέστερο βήμα. Δεν χαρακτηρίζεται διορθωμένο. Απαιτείται νέα διάγνωση μόλις τα logs γίνουν διαθέσιμα.


- **CI run #49756896215 diagnosis:** το test καθάριζε όλο το localStorage και μαζί τη ρύθμιση απόρριψης του first-visit welcome/guide. Μετά το reload το welcome overlay εμφανιζόταν ξανά πάνω από την εκκρεμή μάχη και εμπόδιζε το click στο checkbox (pointer interception από το native battle dialog). Αυτό είναι πρόβλημα αλληλεπίδρασης των δύο overlays στο test setup, όχι απόδειξη αποτυχίας του cloud restore.
- **Test-only διόρθωση:** αποθηκεύονται οι preference keys που αλλάζουν από τις πραγματικές ενέργειες απόρριψης του welcome/guide και επαναφέρονται μετά το simulated localStorage clear. Τα δεδομένα παιχνιδιού/μάχης συνεχίζουν να καθαρίζονται ώστε να ελεγχθεί το cloud restore.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται νέο CI για το visibility/geometry και το attack lifecycle.


- **Στοχευμένη επαλήθευση:** PASS — CI run #49759844415, βήμα `Run pending battle persistence browser regression` ολοκληρώθηκε με success μετά τη διατήρηση των first-visit preference keys. Το νέο test επιβεβαιώνει το cloud restore, ορατή γεωμετρία του dialog/κουμπιού επίθεσης και την ολοκλήρωση της μάχης.
- **Υπόλοιπο CI:** το unit suite και το browser gameplay smoke εξακολουθούν να αποτυγχάνουν σε ανεξάρτητες παλιές assertions/διαδρομές· οι 3 πλήρεις campaign UI routes δεν είχαν ολοκληρωθεί κατά τον έλεγχο.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ για το pending-battle persistence regression. Δεν πιστοποιείται ακόμη το συνολικό build ή η πραγματική συσκευή Android.


- **CI run #49760268364 (latest checked head):** syntax/structure PASS; unit/regression FAIL (13 of 308 assertions); browser gameplay smoke FAIL; **pending battle persistence browser regression PASS**; all 3 full campaign UI playthroughs PASS (71 sections, 14 bosses, 14 reloads per route, zero page errors). This confirms the BUG-28 targeted regression on the updated docs head, not the entire application.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ για το συγκεκριμένο pending-battle cloud-restore/attack/continue regression. Παραμένουν ανεξάρτητες unit/browser-smoke failures και απαιτείται πραγματική δοκιμή σε Android/διαφορετική συσκευή για cross-device confirmation.


## Νέα διερεύνηση — σύνδεση / συγχρονισμός και αόρατο παράθυρο μάχης (16/12/2026)

- **Σύμπτωμα:** μετά τη σύνδεση και την αποκατάσταση προόδου, η εκκρεμής μάχη μπορεί να ενεργοποιηθεί ενώ άλλο native dialog παραμένει ανοιχτό.
- **Επιβεβαιωμένο κενό χειρισμού:** το προηγούμενο render καλούσε showModal() πριν αφαιρέσει το hidden. Αν το showModal() αποτύγχανε (π.χ. επειδή άλλο native dialog ήταν ήδη ανοιχτό), το catch αφαιρούσε μόνο το hidden και δεν έθετε το attribute open. Ένα dialog χωρίς open παραμένει μη ορατό. Επίσης δεν υπήρχε retry όταν έκλεινε το άλλο dialog.
- **Υλοποιούμενη διόρθωση:** πρώτα γίνεται unhide, ελέγχεται αν υπάρχει άλλο native modal, γίνεται retry στο close event και χρησιμοποιείται ορατό non-modal open fallback αν ο browser αρνηθεί το showModal().
- **Προστασία:** δεν αλλάζει το battle state, δεν καταναλώνονται βήματα/αντικείμενα και δεν διαγράφεται αποθηκευμένη πρόοδος.
- **Κατάσταση:** FIX IMPLEMENTED — περιμένει regression CI, merge, Pages deployment και επιβεβαίωση σε πραγματική συσκευή Android. Δεν χαρακτηρίζεται ακόμη κλειστό.
