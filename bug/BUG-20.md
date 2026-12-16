# BUG-20 — First-visit guide button pointer interception

- Το browser test έδειξε ότι το κουμπί `ΚΑΤΑΛΑΒΑ` του first-visit guide είναι ορατό/ενεργό αλλά το Playwright αναφέρει ότι το `<html>` παρεμβάλλεται στα pointer events.
- Το διαγνωστικό test παρακάμπτει μόνο το ανεξάρτητο welcome reminder με αποθηκευμένη προτίμηση και ελέγχει το guide στην αρχική φόρτωση και μετά από reload.
- Καταγράφει bounding boxes, computed pointer-events/z-index/position, `elementFromPoint`, `elementsFromPoint`, viewport, scroll και ανοιχτά dialogs. Δεν χρησιμοποιεί force-click.
- **Κατάσταση:** ΑΝΟΙΧΤΟ — απαιτούνται τα diagnostics του CI για να διορθωθεί η πραγματική αιτία.
