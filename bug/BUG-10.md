# BUG-10

### BUG-10 — Welcome overlay / pointer interception (διάγνωση)
- Το browser test αποτυγχάνει στο checkbox #welcomeDontShowAgain: το Playwright βρίσκει το input ορατό, αλλά το hit-test αναφέρει ότι το html παρεμβάλλεται στα pointer events.
- Δεν εφαρμόστηκε force-click ούτε αυθαίρετη αλλαγή z-index. Προστέθηκε προσωρινή διαγνωστική καταγραφή στο test για bounding box, elementFromPoint, computed pointer-events/z-index, ανοιχτά dialogs και κατάσταση first-visit overlay.
- **Κατάσταση:** ΑΝΟΙΧΤΟ — απαιτούνται τα diagnostics του CI για ασφαλή διόρθωση της πραγματικής αιτίας.
