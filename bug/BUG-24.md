# BUG-24 — Οι προορισμοί ταξιδιού παρέκαμπταν τα unlock events κεφαλαίων

- **Εύρημα:** το `destinationUnlocked()` επέτρεπε προορισμό όταν είχε ολοκληρωθεί το προηγούμενο κεφάλαιο (`completedChapters.has(required-1)`), χωρίς να ελέγχει τα `unlock_events` του κεφαλαίου-στόχου. Έτσι, π.χ. μετά την ολοκλήρωση του κεφαλαίου 7 μπορούσε να εμφανιστεί το Great Swamp (κεφάλαιο 8) ακόμη κι αν δεν είχε καταγραφεί το event απόκτησης Zora's Flippers.
- **Canonical data:** το `quest_index_v2.json` περιέχει και `required_events` / `completion_events` και ξεχωριστά `unlock_events`. Τα τελευταία είναι τα σωστά gates εισόδου: κεφάλαιο 8 απαιτεί `zora_flippers_obtained`, κεφάλαιο 12 `ether_medallion_obtained`, κεφάλαιο 13 `quake_medallion_obtained` και `ice_rod_obtained`.
- **Διόρθωση στο PR #236:** ο έλεγχος προορισμού διατηρεί τα ειδικά `requiresEvent`, επιβεβαιώνει το canonical `world_locations` και καλεί `isZeldaChapterUnlocked(questIndex)` αντί να παρακάμπτει τα `unlock_events` με το προηγούμενο chapter fallback.
- **Πρόσθετος έλεγχος:** κατά την αναθεώρηση εντοπίστηκε και αφαιρέθηκε ένα επιπλέον κλείσιμο αγκύλης από το αρχικό patch. Η νεότερη CI εκτέλεση πέρασε syntax/structure.
- **Σχετικό BUG-25:** η ξεχωριστή ροή άμεσης απόκτησης αντικειμένων δεν κατέγραφε όλα τα item events. Το PR #237 προσθέτει τις αντιστοιχίσεις, ώστε όταν ο παίκτης αποκτά πραγματικά το αντικείμενο να μπορεί να ικανοποιηθεί το αντίστοιχο unlock event.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — το PR #236 επανέρχεται ανοικτό για να περάσει πλήρες CI και να ελεγχθεί μαζί με το BUG-25. Δεν έχει γίνει merge.

- **CI run #49735479284:** syntax/structure PASS; unit/regression FAIL; browser smoke FAIL; pending-battle persistence FAIL; first campaign UI route PASS and second route in progress. Logs unavailable (BlobNotFound), so no failure cause is assumed. A fresh run #49736132061 was queued after the latest documentation commit.

- **Αναλυτικά logs run #49736321718:** 2026-12-16T06:38:25.8595573Z # Subtest: travel destinations respect chapter unlock events and location allowlist | 2026-12-16T06:38:25.8595960Z ok 307 - travel destinations respect chapter unlock events and location allowlist. Τα ειδικά regression tests του BUG-24 πέρασαν. Το συνολικό CI απέτυχε από 13 άσχετες εκκρεμείς unit assertions, browser smoke και pending-battle regression. Οι αποτυχίες δεν αφορούν τα παραπάνω targeted tests.
- **Campaign UI:** 2026-12-16T06:42:27.5352185Z PLAYTHROUGH OK first | 2026-12-16T06:45:17.5600514Z PLAYTHROUGH OK second | 2026-12-16T06:48:09.2883229Z PLAYTHROUGH OK alternate.
