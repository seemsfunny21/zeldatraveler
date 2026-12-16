# BUG-23 — Προαιρετικές αποστολές δεν ανανεώνονταν μετά από αλλαγή τοποθεσίας

- Το `finishRoute()` ενημέρωνε τη νέα τοποθεσία και ανανέωνε τον χάρτη/τα καταστήματα, αλλά δεν καλούσε `renderMissions()`. Οι προαιρετικές αποστολές που ξεκλειδώνουν με βάση την περιοχή μπορούσαν να μείνουν εκτός λίστας μέχρι επόμενο reload ή άλλο render.
- Το ίδιο ίσχυε και για μετακίνηση που προκύπτει από την κύρια ιστορία μέσω `onStoryTravel()`.
- Προστέθηκε read-only bridge `ZeldaTraveler.refreshSideQuests()` και καλείται μετά την ενημέρωση της τοποθεσίας τόσο σε ολοκλήρωση προαιρετικής διαδρομής όσο και σε story travel.
- Προστέθηκε regression test για τις δύο διαδρομές και για τη σωστή σειρά ενημέρωσης της τοποθεσίας.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI.

- **Νεότερο CI run #49735245572 (16/12/2026):** syntax/structure **PASS**, unit/regression **FAIL**, browser smoke **FAIL**, pending-battle persistence **FAIL**· το πρώτο campaign route παραμένει σε εξέλιξη. Τα logs δεν είναι διαθέσιμα, άρα δεν αποδίδεται καμία από τις αποτυχίες στο BUG-23 χωρίς αναλυτικό TAP/browser output.

- **Αναλυτικά logs run #49735818755:** το νέο regression test `completed world travel refreshes location-gated optional missions` πέρασε (**ok 307**). Και οι τρεις πλήρεις campaign διαδρομές πέρασαν: first, second και alternate — 71 sections, 14 bosses, 14 reloads ανά διαδρομή, `problems: []`, `pageErrors: []`. Το συνολικό job παραμένει FAIL από 13 άλλα unit/regression assertions, browser smoke και pending-battle regression. Αυτά δεν σχετίζονται με το νέο test BUG-23. **Το BUG-23 έχει περάσει τον δικό του targeted regression test, αλλά η συμπεριφορά δεν έχει ακόμη επιβεβαιωθεί σε πραγματικό κινητό.**
