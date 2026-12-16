# BUG-13

### BUG-13 / TEST-SCRIPT-ORDER-01 — Παρωχημένη λίστα script load order
- Το index.html φορτώνει πλέον 18 scripts, με το js/account/travelers.js μετά το account-dialogs.js.
- Το storage-safety test εξακολουθούσε να περιμένει 17 scripts και δεν περιλάμβανε το νέο module, παρότι η πραγματική σειρά είναι έγκυρη και το αρχείο φορτώνεται.
- Ενημερώθηκε μόνο η αναμενόμενη λίστα με το πραγματικό script και στη σωστή θέση. Δεν άλλαξε η σειρά παραγωγής.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI στο PR.


- **Στοχευμένη επαλήθευση:** PASS — CI run #49732092608; test 296: index.html uses one cache-busting version and the 18-script load order.
- **Συνολικό CI:** FAIL από άλλες ανεξάρτητες αποτυχίες. Το PASS αφορά μόνο το regression του συγκεκριμένου bug.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ (στοχευμένο regression). Δεν πιστοποιείται ακόμη το συνολικό build.
