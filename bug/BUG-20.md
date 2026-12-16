# BUG-20 — First-visit guide button pointer interception

- Μετά την απόκρυψη του welcome reminder για remembered account, το browser test έφτασε στο κουμπί `ΚΑΤΑΛΑΒΑ` του first-visit guide και το Playwright ανέφερε ότι το `<html>` παρεμβάλλεται στα pointer events.
- Προστέθηκε διαγνωστικό hit-test για το κουμπί, overlay, card, `elementFromPoint`, `elementsFromPoint`, bounding boxes, computed pointer-events/z-index/position και ανοιχτά dialogs, τόσο στην αρχική φόρτωση όσο και μετά από reload.
- Δεν εφαρμόστηκε force-click ή αυθαίρετο CSS fix. Η πραγματική αιτία θα καθοριστεί από τα diagnostics του CI.
- **Κατάσταση:** ΑΝΟΙΧΤΟ — διάγνωση σε εξέλιξη.
