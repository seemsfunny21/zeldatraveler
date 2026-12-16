# BUG-22 — Οι προορισμοί ταξιδιού παρέκαμπταν unlock events κεφαλαίων

- Το `destinationUnlocked()` έλεγχε το `currentChapter()` και το `completedChapters`, αλλά όχι όλα τα `unlock_events` του αντίστοιχου κεφαλαίου. Έτσι προορισμοί κεφαλαίων 7, 8, 12 και 13 μπορούσαν να εμφανιστούν ως ξεκλειδωμένοι μόνο επειδή είχε ολοκληρωθεί το προηγούμενο κεφάλαιο, ακόμη κι αν έλειπαν τα απαιτούμενα Old Man route / Zora Flippers / Ether Medallion / Quake Medallion + Ice Rod.
- Η νέα λογική κρατά τον ειδικό έλεγχο `requiresEvent` (π.χ. Agahnim για Dark World), ελέγχει ότι ο προορισμός ανήκει στο canonical `world_locations` και χρησιμοποιεί `isZeldaChapterUnlocked()` για chapter-based gates.
- Προστέθηκε regression test που ελέγχει τα πραγματικά chapter unlock events του canonical quest index.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI.
