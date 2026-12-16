# BUG-17

### BUG-17 — Turtle Rock χανόταν κατά το cloud restore της θέσης ταξιδιού
- Το canonical travel config περιλαμβάνει το `Turtle Rock`, αλλά το `allowedTravelLocations` στο game-state restore δεν το περιείχε. Σε restore, η θέση `Turtle Rock` γινόταν κενή και routes/recovery με αυτό το σημείο απορρίπτονταν.
- Προστέθηκε το `Turtle Rock` στο allowlist. Το regression test πλέον συγκρίνει ολόκληρη τη λίστα `world_locations` του canonical config με το cloud restore allowlist.
- **Στοχευμένη επαλήθευση:** PASS — CI run #49732153370, test 123: `cloud restore preserves every canonical travel destination`.
- **Συνολικό CI:** FAIL — υπάρχουν άλλες αποτυχίες στο unit/regression suite και στα browser checks· το αποτέλεσμα αυτό δεν αναιρεί το PASS του συγκεκριμένου test, αλλά δεν αποδεικνύει πλήρη λειτουργία.
- **Κατάσταση:** ΔΙΟΡΘΩΘΗΚΕ ΚΑΙ ΕΠΑΛΗΘΕΥΤΗΚΕ (στοχευμένο regression). Η συνολική εφαρμογή παραμένει υπό έλεγχο.
