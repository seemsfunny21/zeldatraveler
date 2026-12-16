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
