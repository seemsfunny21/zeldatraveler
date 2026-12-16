# BUG-38 — Login dialog leaves the Settings account dialog open

**Status:** MERGED — deployment verification pending  
**Reported:** 16/12/2026

## Αναπαραγωγή
1. Άνοιξε τις Ρυθμίσεις.
2. Άνοιξε «Λογαριασμός».
3. Πάτησε «Έχω λογαριασμό».

## Actual
Το παράθυρο «Λογαριασμός παίκτη» παραμένει ανοιχτό πίσω από το παράθυρο «Σύνδεση παίκτη». Ο χρήστης πρέπει να πατήσει το Χ του πρώτου παραθύρου για να συνεχίσει.

## Expected
Πριν εμφανιστεί η φόρμα σύνδεσης, το modal `ztSettingsAccountDialog` κλείνει αυτόματα. Η φόρμα «Σύνδεση παίκτη» παραμένει ανοιχτή και λειτουργική.

## Root cause
Η `window.openZeldaLoginDialog()` στο `js/account/account-dialogs.js` έκανε μόνο `login.hidden=false` χωρίς να κλείσει το native Settings `<dialog>`. Έτσι δημιουργούνταν δύο ταυτόχρονα ορατά επίπεδα διαλόγου.

## Fix / regression guard
- Κλείσιμο του `ztSettingsAccountDialog` πριν εμφανιστεί το login overlay.
- Regression assertion στο `tests/account-intro-gate.test.js` που ελέγχει τη σειρά των ενεργειών.
- Δεν αλλάζει λογαριασμό, στοιχεία σύνδεσης, cloud save ή πρόοδο.

## Επαλήθευση
- PR #264 merged στο `main` με commit `1954099dbef27c2c32c4e0e35993d74d6c61c75a`.
- Το validation CI για το PR head `ee4835ac341734343a50684174220153b4a174b2` ολοκληρώθηκε επιτυχώς.
- Απομένει πραγματική επιβεβαίωση στη συσκευή ότι το παράθυρο εισόδου ανοίγει χωρίς το προηγούμενο modal.
