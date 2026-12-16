# BUG-03 — Επαλήθευση πραγματικού click στην εικόνα ενότητας

- Το προηγούμενο campaign UI test προχωρούσε σε ενότητα χωρίς επιλογές καλώντας απευθείας `advanceStoryScene(false)`. Αυτό παρέκαμπτε το πραγματικό click handler της εικόνας και δεν μπορούσε να εντοπίσει αν η εικόνα ήταν μη αλληλεπιδράσιμη ή καλυμμένη από overlay.
- Το playthrough πλέον κλείνει τα overlays και πατά το `#storySceneImage`, επιβεβαιώνοντας ότι αλλάζει η ενεργή ενότητα όταν επιτρέπεται η μετάβαση. Αν δεν προχωρήσει, καταγράφεται ξεχωριστό `SCENE IMAGE DID NOT ADVANCE` εύρημα.
- Δεν αλλάζει production κώδικας. Το BUG-03 παραμένει ΥΠΟ ΕΛΕΓΧΟ μέχρι να περάσουν και οι τρεις πλήρεις διαδρομές campaign.


- **Στοχευμένη επαλήθευση:** PASS — all three full campaign UI playthrough routes completed (first, second, alternating) with no page errors; the scenario exercises actual scene-image clicks. CI run #49733860438.
- **Συνολικό CI:** FAIL λόγω άλλων ανεξάρτητων αποτυχιών· δεν χαρακτηρίζεται επιτυχές το συνολικό build.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ για το συγκεκριμένο regression.
