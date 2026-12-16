# BUG-18

### BUG-18 — Μη boolean `isFreeRoam` γινόταν αποδεκτό στο cloud restore
- Το restore χρησιμοποιούσε `!!travel.isFreeRoam`. Έτσι, malformed τιμή όπως το string `"false"` μετατρεπόταν σε `true` και ενεργοποιούσε free-roam mode.
- Η επαναφορά πλέον δέχεται μόνο το literal boolean `true`. Κάθε string/number/άλλη τιμή γίνεται `false`.
- **Στοχευμένη επαλήθευση:** PASS — CI run #49732542978, test 124: `cloud restore accepts free-roam mode only as an explicit boolean`.
- **Συνολικό CI:** FAIL — αποτυχίες σε άλλα tests (μεταξύ αυτών stale storage/cache assertions) και browser checks· δεν αποδίδονται στο BUG-18.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ (στοχευμένο regression). Η συνολική εφαρμογή παραμένει υπό έλεγχο.
