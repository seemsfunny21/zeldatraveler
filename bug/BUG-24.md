# BUG-24 — Οι προορισμοί ταξιδιού παρέκαμπταν τα unlock events κεφαλαίων

- **Εύρημα:** το `destinationUnlocked()` επέτρεπε προορισμό όταν είχε ολοκληρωθεί το προηγούμενο κεφάλαιο (`completedChapters.has(required-1)`), χωρίς να ελέγχει τα `unlock_events` του κεφαλαίου-στόχου. Έτσι, π.χ. μετά την ολοκλήρωση του κεφαλαίου 7 μπορούσε να εμφανιστεί το Great Swamp (κεφάλαιο 8) ακόμη κι αν δεν είχε καταγραφεί το event απόκτησης Zora's Flippers.
- **Canonical data:** το `quest_index_v2.json` περιέχει και `required_events` / `completion_events` και ξεχωριστά `unlock_events`. Τα τελευταία είναι τα σωστά gates εισόδου: κεφάλαιο 8 απαιτεί `zora_flippers_obtained`, κεφάλαιο 12 `ether_medallion_obtained`, κεφάλαιο 13 `quake_medallion_obtained` και `ice_rod_obtained`.
- **Διόρθωση στο PR #236:** ο έλεγχος προορισμού διατηρεί τα ειδικά `requiresEvent`, επιβεβαιώνει το canonical `world_locations` και καλεί `isZeldaChapterUnlocked(questIndex)` αντί να παρακάμπτει τα `unlock_events` με το προηγούμενο chapter fallback.
- **Πρόσθετος έλεγχος:** κατά την αναθεώρηση εντοπίστηκε και αφαιρέθηκε ένα επιπλέον κλείσιμο αγκύλης από το αρχικό patch. Η νεότερη CI εκτέλεση πέρασε syntax/structure.
- **Σχετικό BUG-25:** η ξεχωριστή ροή άμεσης απόκτησης αντικειμένων δεν κατέγραφε όλα τα item events. Το PR #237 προσθέτει τις αντιστοιχίσεις, ώστε όταν ο παίκτης αποκτά πραγματικά το αντικείμενο να μπορεί να ικανοποιηθεί το αντίστοιχο unlock event.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — το PR #236 επανέρχεται ανοικτό για να περάσει πλήρες CI και να ελεγχθεί μαζί με το BUG-25. Δεν έχει γίνει merge.

- **CI run #49735479284:** syntax/structure PASS; unit/regression FAIL; browser smoke FAIL; pending-battle persistence FAIL; first campaign UI route PASS and second route in progress. Logs unavailable (BlobNotFound), so no failure cause is assumed. A fresh run #49736132061 was queued after the latest documentation commit.
