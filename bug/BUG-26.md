# BUG-26 — Browser smoke expected an obsolete blocking authentication modal

- **Εύρημα:** το `tests/browser-smoke.mjs` περίμενε να ανοίξει αυτόματα το `ztSettingsAccountDialog` σε νέο επισκέπτη και ότι δεν μπορούσε να κλείσει. Η τρέχουσα υλοποίηση στο `js/account/account-sync.js` ορίζει ρητά διαφορετική ροή: μετά την ολοκλήρωση του intro ο signed-out παίκτης οδηγείται στην καρτέλα Ρυθμίσεις και επιλέγει ο ίδιος το πλακίδιο Λογαριασμός για να ανοίξει το dialog. Το dialog είναι κανονικά dismissible.
- **Αλλαγή:** το browser smoke ακολουθεί την πραγματική ροή: περιμένει intro + welcome initialization, κλείνει το welcome reminder με Escape, κλείνει την first-visit ξενάγηση και ανοίγει το Account tile. Έπειτα ελέγχει ότι εμφανίζονται Εγγραφή και Σύνδεση και ότι το dialog κλείνει κανονικά.
- **Production code/UI:** καμία αλλαγή. Δεν επαναφέρθηκε blocking login modal και δεν άλλαξε η συμφωνημένη ροή.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI.

- **Επιπλέον unit contract:** το `tests/pending-battle-persistence.test.js` απαιτούσε cancel-handler για blocking dialog μέσα στο `account-sync.js`. Η προστασία Escape ανήκει στο travel encounter dialog (`world-travel.js`), ενώ το account gate είναι σκόπιμα μη-blocking και οδηγεί στις Ρυθμίσεις. Η assertion άλλαξε ώστε να ελέγχει το Settings routing και να μην απαιτεί ανύπαρκτο blocking modal.

- **CI update:** Νεότερο CI run #49738939732 (με το updated browser-smoke + unit auth contract): syntax/structure PASS, unit/regression FAIL, browser smoke FAIL, pending-battle regression FAIL. Η πρώτη campaign route βρίσκεται σε εξέλιξη. Τα logs δεν είναι ακόμη διαθέσιμα, άρα δεν αποδίδεται αιτία στις δύο browser αποτυχίες.
