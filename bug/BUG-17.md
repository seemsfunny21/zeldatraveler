# BUG-17

### BUG-17 — Turtle Rock χανόταν κατά το cloud restore της θέσης ταξιδιού
- Το canonical travel config περιλαμβάνει το `Turtle Rock`, αλλά το `allowedTravelLocations` στο game-state restore δεν το περιείχε. Σε restore, η θέση `Turtle Rock` γινόταν κενή και routes/recovery με αυτό το σημείο απορρίπτονταν.
- Προστέθηκε το `Turtle Rock` στο allowlist. Το regression test πλέον συγκρίνει ολόκληρη τη λίστα `world_locations` του canonical config με το cloud restore allowlist, αντί να ελέγχει μόνο επτά επιλεγμένες τοποθεσίες.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI.
