# BUG-18

### BUG-18 — Μη boolean `isFreeRoam` γινόταν αποδεκτό στο cloud restore
- Το restore χρησιμοποιούσε `!!travel.isFreeRoam`. Έτσι, malformed τιμή όπως το string `"false"` μετατρεπόταν σε `true` και ενεργοποιούσε free-roam mode.
- Η επαναφορά πλέον δέχεται μόνο το literal boolean `true`. Κάθε string/number/άλλη τιμή γίνεται `false`.
- Προστέθηκε regression assertion για την αυστηρή boolean επικύρωση.
- **Κατάσταση:** ΥΠΟ ΕΛΕΓΧΟ — αναμένεται CI.
