# FINDINGS — κεντρικό αρχείο ευρημάτων Zelda Traveler

Κανόνας ποιότητας (SPEC §18): κάθε εύρημα καταγράφεται εδώ μία φορά· όταν
διορθώνεται σημειώνεται ολοκληρωμένο, ώστε να μην ξαναδιορθώνουμε τα ίδια.
Ο οδηγός ανάπτυξης είναι το [SPEC.md](SPEC.md). Το ιστορικό audit
progression βρίσκεται στο `GAMEPLAY_FIX_BACKLOG.md`.

## Ολοκληρωμένα

### Phase A (PR #152, merged `bead53d`, backup `zeldabackup` = `e510b34`)
- [x] Safe storage parsing όλων των `JSON.parse(localStorage...)`.
- [x] Escaping, ενιαίο cache-busting, meta/favicon/OG, README/.gitignore/package.json.
- [x] Επαναφορά (Side Quest) markers και ελληνικών ονομάτων στο story.

### Phase B (PR #153) — μεταφορά #151 + #150, reachability, SPEC αξιολόγηση
- [x] Καθαρό ξαναπέρασμα #151 πάνω στο post-Phase-A main· safe-storage
      readers συμφιλιωμένοι χωρίς διπλό κώδικα.
- [x] 3 μοναδικές διορθώσεις #150: Pyramid Shop/Bomb Shop, Turtle Rock ως
      Dark World (ξεκλειδώνει 4 side quests), περιγραφές Red Shield /
      Magical Boomerang.
- [x] Migration crash σε παλιά saves (`completedScenes.includes` σε Set).
- [x] Chapter-end softlock: επιλέξιμες επιλογές chapter-end, καμία
      εφευρεμένη default επιλογή στην τελική ενότητα 14.5.
- [x] Εμφάνιση και των 3 επιλογών της 14.3 (κρυβόταν η κύρια διαδρομή).
- [x] Reachability/sequence breaks (κανονική σειρά ALttP):
  - Waterfall of Wishing + Pond of Happiness απαιτούν Zora's Flippers.
  - Mad Batter (Half Magic) απαιτεί Magic Hammer· Ice Rod απαιτεί Bombs.
  - Αγώνας 15″ (Piece of Heart) απαιτεί Pegasus Boots.
  - Magic Cape και Cane of Byrna δεν χορηγούνταν πουθενά (αδιέξοδο,
    heart_18 απαιτούσε Cape) — πλέον αποκτώνται με κανονικά gates.
  - Minigames διπλασίαζαν Pieces of Heart — πλέον εναλλακτικές είσοδοι
    που ολοκληρώνουν το canonical checklist κομμάτι μία φορά.
  - Boss Heart Containers διπλή συλλογή (checklist + story) — το
    checklist πλέον μόνο τα καταγράφει.
  - Collectibles κεφαλαίου 1 διπλή χορήγηση (mission + checklist) —
    χορηγούνται μία φορά από όποια είσοδο κι αν ολοκληρωθούν.
- [x] Αναβαθμίσεις με προαπαιτούμενα (SPEC §7): capacity βελών απαιτεί
      Bow + Flippers, capacity βομβών Bombs + Flippers, Silver Arrows
      Bow + Super Bomb, Tempered/Golden Sword αλυσίδα, Red Shield
      Fighter's Shield, Magical Boomerang Boomerang.
- [x] Τρεις διαδρομές τερματισμού σε επίπεδο γραφήματος (SPEC §19):
      πάντα 1η / πάντα 2η / εναλλαγή διασχίζουν και τις 71 ενότητες,
      κάθε επιλεγμένη παράκαμψη έχει ρητό ορισμό side quest, η 14.5
      ολοκληρώνεται χωρίς επιλογή. (Προσομοίωση γραφήματος, όχι πλήρες
      gameplay με βήματα/μάχες/ημέρες.)
- [x] Πέντε ενότητες σταθερή σειρά Χρονικό/Χάρτης/Αντικείμενα/Αποστολές/
      Ρυθμίσεις — επιβεβαιωμένο στο `index.html`.
- [x] Επιβεβαίωση επιλογής ιστορίας με «ΝΑΙ»/«ΑΚΥΡΩΣΗ».
- [x] Android WebView συμβατότητα (native app ανοίγει το web ως WebView):
      viewport `width=device-width, initial-scale=1.0, viewport-fit=cover`
      χωρίς αποκλεισμό zoom, αποθήκευση μόνο localStorage/sessionStorage
      (190 σημεία, safe parsing), καμία desktop-only API εξάρτηση (χωρίς
      Notification/geolocation/serviceWorker/alert/confirm), ενιαίο
      cache-busting `?v=20261213-phase-b` σε 21 assets ώστε το WebView να
      παίρνει τη νέα έκδοση. Κίνδυνος: αν το native WebView δεν έχει
      ενεργό DOM storage, το localStorage δεν θα αποθηκεύει — επαλήθευση
      στο native layer (εκτός Phase B, PR #2 δεν πειράχτηκε).

## Εκκρεμότητες / αποφάσεις χρήστη

- [ ] Story: 26 ενότητες progression κρατούν το συντομότερο κείμενο #151
      αντί για το expanded (το expanded έδινε dungeon item πριν το Big
      Key). Επανα-επέκταση με διατήρηση semantics = editorial follow-up.
- [ ] Flute/Shovel διαθέσιμα κεφάλαιο 5, πριν Dark World· κανονικά ο
      Flute Boy συναντιέται στον Dark World. Κρατάμε ή gate κεφάλαιο 7+;
- [ ] Lost Woods ξεκλειδώνει κεφάλαιο 5, άρα οι αποστολές κεφαλαίου 1
      στα Lost Woods δεν ξεκινούν νωρίτερα· κανονικά προσβάσιμα νωρίς.
- [ ] Sanctuary Heart Container: επιπλέον container πέρα από τα 10
      canonical boss containers. Σκόπιμο bonus;
- [ ] Ice Palace (κεφ. 11) σταθερά πριν Misery Mire (κεφ. 12)· κανονικά
      εναλλάξιμη σειρά.
- [ ] Capacity upgrades απευθείας 50 βόμβες / 70 βέλη αντί σταδιακών
      Pond of Happiness throws.
- [ ] Παράπλευρες αποστολές: `step_target` 5.000 (adaptive) έναντι SPEC
      §5 «έως 2.000 επιπλέον βήματα». Αλλαγή ρυθμού παιχνιδιού — απόφαση
      χρήστη, δεν άλλαξε στη Phase B.
- [ ] Θάνατος (SPEC §6.7): ήττα boss/ταξιδιού επιστρέφει Link σπίτι,
      διατηρεί items/πρόοδο, απαιτεί ξανά βήματα προσέγγισης/recovery
      100 βημάτων — αλλά δεν αφαιρεί ρητά «μία ημέρα παιχνιδιού».
      Απόκλιση προς απόφαση/υλοποίηση.
- [ ] Αφήγηση (SPEC §2.6): 33 λογοτεχνικές αναφορές «βήμα/βήματα»
      (ήχος βημάτων κ.λπ.) και 4 «καρδιά» μεταφορικά· καμία τεχνική
      οδηγία/αριθμός βημάτων/«καρδιές» ως μηχανική μέσα στην αφήγηση.
      Αν ο κανόνας εννοεί μηδενική λέξη, χρειάζεται editorial πέρασμα.
- [ ] Επιβεβαίωση ενέργειας (`zeldaActionConfirmOverlay`) χρησιμοποιεί
      «ΣΥΝΕΧΕΙΑ»/«ΑΚΥΡΩΣΗ» αντί «Ναι»/«Ακύρωση» (SPEC §14). UI αλλαγή —
      δεν έγινε στη Phase B.
- [ ] `halfMagic`: η ανταμοιβή Half Magic υπάρχει αλλά το
      `battleState.halfMagic` δεν τίθεται πουθενά· το #150 είχε μείωση
      κόστους μαγείας που δεν μεταφέρθηκε. Να υλοποιηθεί;
- [ ] #150 επιπλέον hunks world-travel εκτός 3 διορθώσεων (destination
      guard, refreshSideQuests, startRouteTo guard) — δεν μεταφέρθηκαν.
- [ ] Workflow manual edits (permissions: contents: read, pin
      playwright) — το GitHub App δεν έχει workflows permission.
- [ ] Supabase `activity-sync` server code εκτός repo: hashing/rate
      limit/token expiry δεν επαληθεύονται από το repo.
- [ ] LICENSE / Nintendo assets απόφαση.
- [ ] Hardcoded `Europe/Athens` για ημερομηνία παιχνιδιού (SPEC §16.2
      θέλει ελληνική τοπική ημερομηνία — σήμερα συμπίπτει, αλλά είναι
      hardcoded).
- [ ] Τελική αποδοχή SPEC §20: 0/22· οι τρεις πλήρεις διαδρομές ως
      παίκτης (όχι μόνο γράφημα) εκκρεμούν.
