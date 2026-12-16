# BUG-27 — Dark World Death Mountain map pin does not open the location explorer

- **Εύρημα:** στο browser gameplay smoke, μετά το ξεκλείδωμα του Dark World και την εμφάνιση του pin `Death Mountain`, το click δεν αφήνει το `#mapTravelConfirmation` ανοικτό.
- **Αποδεικτικό CI:** run #49749530898, αποτυχία στο `tests/browser-smoke.mjs:403`: `the Dark World map pin opens the location explorer` (expected true, actual false).
- **Αρχική διερεύνηση:** το `world-map-nodes.js` δημιουργεί τα pins από `nodeUnlocked(node)`, αλλά ο click handler ελέγχει επιπλέον `card.disabled`. Αυτή η διαφορά είναι μία πιθανή αιτία, όχι επιβεβαιωμένη ρίζα.
- **Αλλαγή σε αυτό το PR:** μόνο διαγνωστικά στο browser test. Καταγράφονται η κατάσταση του pin, η κατάσταση του canonical destination card, ο τρέχων κόσμος/ταξιδιωτική κατάσταση και η κατάσταση/γεωμετρία του dialog μετά το click. Προστέθηκε σαφής assertion ότι το canonical card είναι ενεργό πριν από το click.
- **Production code/UI:** καμία αλλαγή.
- **Επόμενο βήμα:** εκτέλεση CI και ανάγνωση των diagnostics. Μόνο μετά την επιβεβαίωση της αιτίας θα γίνει ξεχωριστή production διόρθωση, εφόσον απαιτείται.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — η ρίζα δεν έχει ακόμη επιβεβαιωθεί.


- **CI run #49754761811:** browser smoke failed earlier at the prerequisite Light World route arrival, before reaching the Dark World pin diagnostics. This is the same asynchronous world-travel readiness race tracked in BUG-26. Added an explicit `ZeldaWorldTravel.isReady()` wait to this isolated branch so the diagnostic can reach the target pin without depending on another open PR.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — no root cause for the Death Mountain pin is confirmed yet; fresh CI required.


- **CI run #49756835458 diagnosis:** browser smoke reached the Light World route arrival but the test supplied a fixed 2,000-step row. The route's configured `required` value can differ, so the test left the route incomplete and observed an empty destination. Updated the test to use the route's actual `required` steps plus the reset/processed baselines. No production travel logic changed.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — fresh CI required; this is a test-contract correction, not yet verified.


- **CI run #49760176366:** οι 3 πλήρεις campaign UI διαδρομές πέρασαν (71 sections, 14 bosses, 14 reloads ανά διαδρομή, χωρίς page errors). Το browser smoke δεν έφτασε στο Death Mountain pin: απέτυχε νωρίτερα στο παλιό test contract που περίμενε blocking login dialog κατά την εκκίνηση (timeout στο `tests/browser-smoke.mjs:70`). Το πραγματικό flow είναι intro → Ρυθμίσεις → προαιρετικό/dismissible Account dialog. Το pending-battle test επίσης απέτυχε επειδή το dialog παρέμενε μέσα στο κρυφό `#tab-map` — η διόρθωση παρακολουθείται χωριστά στο BUG-28 / PR #240.
- **Αλλαγή στο PR:** ενημερώθηκε το test setup ώστε να ελέγχει την πραγματική signed-out ροή (welcome/first-visit dismissal, Ρυθμίσεις, άνοιγμα Account tile, διαθέσιμα Login/Register και dismissible dialog). Προστέθηκε επίσης αναμονή `ZeldaWorldTravel.isReady()` πριν από το browser smoke, για να μην ξεκινά ο έλεγχος πριν φορτωθεί το travel config. Καμία αλλαγή production/UI.
- **Επόμενο βήμα:** νέο CI για να φτάσει το browser smoke στην πραγματική δοκιμή του pin. Η ρίζα του pin παραμένει ΑΝΕΠΙΒΕΒΑΙΩΤΗ.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ.


- **CI run #49765938245 — targeted browser result:** syntax/structure PASS. Unit/regression FAIL on 13 pre-existing independent assertions. **Browser gameplay smoke PASS**, including the Light World route arrival, Dark World transition and the real `Death Mountain` pin click opening `#mapTravelConfirmation`. This verifies the reported map-pin behavior on this branch without any production code/UI change.
- **Root-cause clarification:** the earlier apparent pin failure was downstream of an invalid test precondition: fixed route-step assumptions and an obsolete blocking-login expectation prevented the smoke test from reaching the same valid map state. After correcting the test setup and route-step baseline, the pin interaction passes.
- **Status:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ (browser regression / test contract). No production pin fix was necessary. The overall PR remains open pending full workflow and unrelated suite failures; pending-battle regression is tracked separately in BUG-28.


- **Συμπληρωματικός επανέλεγχος:** στο run #49765938245 το browser smoke πέρασε, συμπεριλαμβανομένου του Death Mountain pin. Ωστόσο, το επόμενο run #49765971022 (ίδιος κώδικας εφαρμογής, νεότερο commit τεκμηρίωσης) απέτυχε ξανά στο browser smoke· τα GitHub logs επέστρεψαν BlobNotFound και δεν είναι γνωστό σε ποιο assertion σταμάτησε. Επομένως δεν κρατάμε ακόμη τελική κατάσταση VERIFIED.
- **Προληπτική σταθεροποίηση test:** εντοπίστηκε ότι μετά από reload το test περίμενε μόνο την ύπαρξη του `ZeldaWorldTravel` API, όχι `isReady()`. Επίσης, η ολοκλήρωση της Dark World διαδρομής χρησιμοποιούσε σταθερά 2.000 βήματα. Και τα δύο ευθυγραμμίστηκαν με το πραγματικό asynchronous config και το `route.required` μαζί με reset/processed baselines. Καμία αλλαγή production/UI.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — απαιτείται νέο CI για σταθερή επανάληψη του browser smoke.


- **Νεότερη επαλήθευση μετά τη σταθεροποίηση:** CI runs #49766223723, #49766422256 και #49766467115 — το βήμα browser gameplay smoke ολοκληρώθηκε με **PASS** και στα τρία. Περιλαμβάνει το Dark World map transition και το πραγματικό click του Death Mountain pin, με επιτυχή άνοιγμα του location explorer. Το δεύτερο wait για `ZeldaWorldTravel.isReady()` μετά το reload και η δυναμική ολοκλήρωση της Dark World διαδρομής παραμένουν στο test.
- Το pending-battle regression εξακολουθεί να αποτυγχάνει σε αυτό το ανεξάρτητο branch επειδή δεν περιλαμβάνει την παραγωγική αλλαγή του BUG-28 / PR #240· δεν αποτελεί αποτυχία του map pin.
- **Κατάσταση BUG-27:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ για το browser smoke / Death Mountain pin. Το συνολικό workflow παραμένει υπό εκτέλεση και το unit suite έχει ανεξάρτητες αποτυχίες.
