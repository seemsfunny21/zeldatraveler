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

### Spec Φάση 1 — ιστορία/progression (backup `zeldabackup-phaseb` = `ca98a64`)
- [x] Ημερήσιος στόχος (SPEC §3): ξεκινά 5.000, προσαρμόζεται από μέσο όρο
      έως 7 ολοκληρωμένων ημερών (2.000/ημέρα → 1.800, 5.000 → 5.000,
      15.000 → 11.000), όρια 1.000–12.000, παγωμένος ανά ενότητα· η μπάρα
      ημέρας δείχνει πλέον τον προσαρμοσμένο στόχο αντί σταθερού 5.000.
      Συνολικός στόχος 360.000 και ≥30 ημέρες περπατήματος (τελική
      περιπέτεια ημέρα 30) επαληθευμένα με tests· ημερήσια/συνολική
      πρόοδος ξεχωριστά ledgers, idempotent εφαρμογή ημερήσιων συνόλων
      (μόνο το μη εφαρμοσμένο υπόλοιπο πιστώνεται, καμία διπλομέτρηση),
      ελληνική τοπική ημερομηνία Europe/Athens (SPEC §16.2).
- [x] Παράπλευρες (SPEC §5): συνολικό κόστος ≤2.000 επιπλέον βήματα
      (ταξίδι 1.000 + αποστολή έως 1.000, ή έως 2.000 στην ίδια περιοχή),
      step_target 5.000 → 2.000 σε definitions και quest_index· έως 4
      επιλογές ανά ενότητα· η κατανομή βημάτων τροφοδοτεί πρώτα την
      κύρια ιστορία και το surplus την παράπλευρη, ώστε να μην εμποδίζει
      την κύρια ιστορία ούτε να χάνεται ημέρα αν δεν ολοκληρωθεί (εκτός
      αν ο παίκτης επέλεξε ρητά την παράκαμψη ως pending choice).
- [x] Θάνατος (SPEC §6.7): ήττα boss και εξάντληση ταξιδιού καταναλώνουν
      ρητά μία ημέρα παιχνιδιού (`deathLostDays` ledger, save/restore/
      reset): η ιστορία δεν προχωρά εκείνη την ημερομηνία και δεν μετρά
      ως ημέρα περπατήματος· αν η ημέρα είχε ήδη προχωρήσει, χάνεται η
      επόμενη. Items/πρόοδος διατηρούνται, επιστροφή σπίτι όπως πριν.
- [x] Τρεις διαδρομές τερματισμού (SPEC §19) ως αυτοματοποιημένα tests
      προσομοίωσης: πάντα 1η / πάντα 2η / εναλλαγή διασχίζουν 71
      ενότητες, ≥30 ημέρες, 7 κρύσταλλοι, Master Sword, τέλος, χωρίς
      διπλά μοναδικά rewards, με restart persistence στη μέση.
      (Προσομοίωση λογικής, όχι πλήρες gameplay με μάχες/Health Connect.)
- [x] Αφήγηση (SPEC §2.6) ως προς το πνεύμα: καμία από τις 34 εμφανίσεις
      «βήμα*» και 4 «καρδιά» δεν είναι μηχανισμός/αριθμός/οδηγία· όλες
      λογοτεχνικές. Διορθώθηκαν: τίτλος 11.5 (4ος → 5ος απόγονος),
      Μαγική Πέρλα πριν την απόκτησή της (4.2), κυκλικό Μεγάλο Κλειδί
      στην επιλογή 1.5.

### Spec Φάση 2 — gameplay (backup `zeldabackup-phase1` = `6cf3ad5`)
- [x] Χάρτης/fog of war (SPEC §4): οι περιοχές αποκαλύπτονται μόνο όταν
      ξεκλειδώσουν από την πρόοδο· το υπόλοιπο μένει κάτω από ομίχλη.
      Ο Σκοτεινός χάρτης δεν ανοίγει πριν ξεκλειδώσει προορισμός του
      Σκοτεινού Κόσμου, ώστε να μην προδίδονται gated περιοχές/dungeons.
- [x] Κίνητρα συνέπειας (SPEC §9): +15% (3 ημέρες στόχου), +20% (5),
      +30% (7)· απόφαση χρήστη 2026-12-13 «να μετράει την τελευταία
      εβδομάδα»: το streak μετρά ημέρες στόχου στις τελευταίες επτά
      ημερολογιακές ημέρες από το συγχρονισμένο ιστορικό βημάτων, όχι
      μόνο ημέρες που άνοιξε η εφαρμογή (backfill ledger από account
      rows, idempotent). Η αδράνεια φθείρει το κίνητρο καθώς οι ημέρες
      στόχου βγαίνουν από το παράθυρο εβδομάδας· η τρέχουσα ημέρα δεν
      φθείρει πριν τελειώσει. Στόχος παλαιότερης ημέρας: ο καταγεγραμμένος
      εκείνης της ημέρας αν υπάρχει, αλλιώς ο τρέχων adaptive στόχος.
      Το μπόνους δίνει μόνο
      πίστωση εξερεύνησης (παράπλευρες/διαδρομές)· πραγματικά βήματα,
      κύρια ιστορία και σύνολο 360.000 δεν φουσκώνουν, καμία
      διπλομέτρηση (ledgers κρατούν πραγματικά βήματα).
- [x] Καταστήματα (SPEC §7/§8): βέλη απαιτούν Τόξο, Red Shield απαιτεί
      Fighter's Shield, Super Bomb απαιτεί Bombs (+κεφάλαια 11/12),
      Fighter's Shield δεν αγοράζεται μετά από ανώτερη ασπίδα· έλεγχος
      υπολοίπου/τιμής, ποτέ αρνητικό υπόλοιπο, μοναδικά items δεν
      χρεώνονται/δίνονται διπλά, unlock γράφεται αμέσως τοπικά.
- [x] Μάχες (SPEC §6): καρδιές/νεράιδες στο boss panel μόνο εμφανίζονται
      (κλειστά +/- και πεδίο καρδιών) — κερδίζονται στην περιπέτεια.
      Θάνατος boss/ταξιδιού = σπίτι + μία χαμένη ημέρα (Φάση 1,
      επαληθευμένο με tests). Half Magic πλέον μισώνει πραγματικά το
      κόστος μαγείας στις μάχες ταξιδιού.
- [x] Επαληθεύτηκαν ήδη υπάρχοντα: υβριδικές μάχες/bosses με required
      items, παράπλευρες ≤4/≤2.000 χωρίς μπλοκάρισμα κύριας ιστορίας,
      dungeons/κλειδιά gating (Phase B/1 tests).
- [x] Διευκρίνιση χρήστη 2026-12-13: «οι τελευταίες μέρες εάν δεν
      περαστούν σαν αποστολή να βοηθάνε στα 2.000 βήματα για τις
      καθημερινές μπόνους αποστολές». Ερμηνεία: βήματα ημέρας που δεν
      πιστώθηκαν στην κύρια ιστορία (ημέρα δεν πέρασε ως αποστολή,
      περίσσευμα, ημέρα θανάτου, gate/final) δεν χάνονται· έως 2.000
      ανά ημέρα κρατούνται σε bonus pool ledger για την ενεργή/επόμενη
      μπόνους-παράπλευρη αποστολή και τα καθημερινά μπόνους milestones
      backfill-άρονται από το ιστορικό. Κάθε πραγματικό βήμα πιστώνεται
      μία φορά (applied ledger μένει κοντύτερο κατά ακριβώς το pool)·
      re-sync ίδιας εβδομάδας idempotent, περίσσευμα πέρα από 2.000 δεν
      διπλομετρά. Κύρια ιστορία τροφοδοτείται πρώτη από φρέσκα βήματα·
      pool βήματα δεν διαρρέουν σε επόμενη ενότητα ιστορίας. Συμβατό με
      SPEC §5/§9 (παράπλευρες ≤2.000, κίνητρα συνέπειας), καμία σύγκρουση.

### Spec Φάση 3 — εμφάνιση/UX (backup `zeldabackup-incentive-week` = `9c0840c`)
- [x] Πέντε ενότητες σταθερή σειρά Χρονικό/Χάρτης/Αντικείμενα/Αποστολές/
      Ρυθμίσεις (SPEC §11) — επαληθευμένο με test σειράς nav + labels.
- [x] Ρυθμίσεις ανάγνωσης (SPEC §13): defaults bold/μικρό/απλή/περγαμηνή/
      κανονικό διάστιχο ήδη σωστά στον κώδικα· το bold default πλέον και
      στο HTML (checked + aria-pressed) ώστε να ισχύει πριν τρέξει JS.
      Επιλογές αποθηκεύονται, εφαρμόζονται αμέσως, ζωντανή προεπισκόπηση
      για bold/italic/underline/size/font/spacing/theme — tests.
- [x] Απλή ροή νέου παίκτη (SPEC §14): δύο επιλογές ιστορίας (υπάρχον),
      first-visit pop-ups και για τις πέντε ενότητες σε style01 με
      ευανάγνωστο κείμενο (υπάρχον, επαληθευμένο)· αφαίρεση κουμπιών
      Προηγούμενη/Επόμενη και demo ΠΡΟΗΓΟΥΜΕΝΟ/ΕΠΟΜΕΝΟ από DOM και JS —
      η ιστορία προχωρά με τις δύο επιλογές ή πάτημα σκηνής (ίδιο gate),
      ο μετρητής ενότητας παραμένει.
- [x] Επιβεβαιώσεις «ΝΑΙ»/«ΑΚΥΡΩΣΗ» (SPEC §14): η επιβεβαίωση ενέργειας
      (`zeldaActionConfirmOverlay`) άλλαξε ΣΥΝΕΧΕΙΑ → ΝΑΙ· η επιβεβαίωση
      επιλογής ιστορίας ήταν ήδη ΝΑΙ/ΑΚΥΡΩΣΗ. Το «ΣΥΝΕΧΕΙΑ» παραμένει
      μόνο ως πλοήγηση (συνέχεια ταξιδιού/κεφαλαίου, λεζάντα σκηνής),
      όχι ως επιβεβαίωση.
- [x] Intro (SPEC §15): ακριβείς λεζάντες «Η Hyrule ετοιμάζεται για την
      περιπέτεια...» πάνω και «Φόρτωση ιστορίας - αποστολών -
      λογαριασμού» κάτω· αφαίρεση κινούμενης χρυσής γραμμής από DOM·
      Link GIF και Ganon μέσα στο πλαίσιο· μία διαδρομή 2,7s (forwards)
      αντί 3s infinite, συγχρονισμένη με minimumVisibleMs=2700· τέλος
      διαδρομής left:calc(100% - 126px) ώστε η ορατή άκρη του Link να
      συναντά την ορατή αριστερή άκρη του Ganon (μέτρηση alpha bounds
      των GIF)· reduced-motion: στατικός Link στην ίδια τελική θέση.
      Σχέση με παλιό PR #117: ίδια ευθυγράμμιση (127px σε παλιό layout
      166→127) ενσωματώθηκε προσαρμοσμένη στο τρέχον πλαίσιο· το #117
      δεν έγινε merge/close και η base του είναι παλιά — απόφαση χρήστη
      αν κλείσει ως superseded.
- [x] style01 (SPEC §12): αφαίρεση διπλού ορισμού βάσης `.style-01` από
      `design-styles.css`· μοναδική πηγή `style-01-system.css` (φορτώνεται
      τελευταίο)· item-detail και story-choice-confirm popups μπήκαν στις
      κοινές style01 επιφάνειες/κουμπιά. Παραμένουν: style lab μόνο για
      seemsfunny (style02 δείγμα, δεν αλλάζει παιχνίδι), welcome card με
      μαύρο εσωτερικό πλαίσιο κάτω από την εικόνα, μεγάλο legacy CSS με
      πολλά !important (καθαρισμός Phase 4/ποιότητα, όχι μαζική αφαίρεση
      χωρίς visual regression tests).
- [x] Cache-busting ενιαίο `20261213-spec-phase3` σε όλα τα assets
      (Android WebView).

### Spec Φάση 4 — αποθήκευση/ποιότητα (backup `zeldabackup-phase3` = `487f60a`)
- [x] Offline λειτουργία (SPEC §16.4): service worker `sw.js` με
      versioned cache `zelda-traveler-20261213-spec-phase4`· precache
      όλου του shell (index, 6 CSS, 15 JS, 5 runtime JSON, story txt,
      χάρτες, intro GIFs, manifest)· navigation network-first με cached
      shell fallback, assets cache-first· activate διαγράφει παλιές
      Zelda caches ώστε ενημέρωση έκδοσης να μην ανακατεύει παλιά/νέα
      scripts· POST/cross-origin (Supabase) δεν παρεμβαίνονται ποτέ.
      Registration guarded (`serviceWorker` + secure context) για
      Android WebView/παλιούς browsers. `manifest.webmanifest` προστέθηκε.
- [x] Μόνιμη τοπική πρόοδος: corrupt/wrong-type guest save δεν κάνει
      πλέον reset ούτε overwrite — κρατιέται raw αντίγραφο
      `...CorruptBackupV1` μία φορά και ισχύει η per-key τοπική πρόοδος.
      Restore διορθώθηκε: τα `completedChapters` (αριθμοί) σβήνονταν από
      string-only replaceSet· hearts/rupees/usedFairies/defeatedBosses
      clamp+dedup στο restore· ledgers (daily, bonus pool, death days,
      story advanced, walking days) και incentive state διατηρούνται σε
      migration schema 12. Γραφές localStorage quota-safe: γεμάτο/
      μη διαθέσιμο storage δεν κρασάρει gameplay.
- [x] Χωρίς διπλομέτρηση: idempotent ledgers Φάσεων 1/2/incentive
      επαληθευμένα με tests· διπλό πάτημα επιλογής/μονοπατιού δεν δίνει
      διπλό reward (pending guard + disabled κουμπί + resolved status).
- [x] Ποιότητα εικόνων: lazy loading + async decoding σε χάρτη, σκηνή
      ιστορίας, boss και welcome artwork· intro GIFs μένουν eager.
      Legacy CSS (~2.218 `!important`) ΔΕΝ καθαρίστηκε μαζικά χωρίς
      visual regression κάλυψη — παραμένει εύρημα, όχι επικίνδυνη
      αφαίρεση (SPEC §18.4/§18.5).
- [x] Σκοτεινό μονοπάτι χειροκίνητο (απόφαση χρήστη 2026-12-13:
      «Να πατάω εγώ για να μπω στο σκοτεινό μονοπάτι», μετά από ερώτηση
      «Το μπουκάλι πως αποκτήθηκε αφού δεν έκανα κάτι»): στο +500
      επιπλέον βήματα το μονοπάτι γίνεται μόνο available·
      applyReachedRewards/backfill τελευταίας εβδομάδας ΔΕΝ καλούν
      enterDarkPath, άρα κανένα μπουκάλι/reward σιωπηλά στο άνοιγμα/
      sync. Προστέθηκε το κουμπί εισόδου που έλειπε από το HTML
      (`darkPathOffer`/`darkPathEnterBtn`, CSS υπήρχε)· roll/reward
      (μπουκάλι, Golden Bee, rupees, NPC, εχθρός, παγίδα, αποκατάσταση)
      μόνο στο πάτημα, αποτέλεσμα ορατό με ημερομηνία για παλαιότερη
      ημέρα. Ήδη resolved ημέρες/μπουκάλια δεν αλλάζουν. Κείμενο
      milestone: «Σκοτεινό μονοπάτι · πάτα για είσοδο» αντί
      «Αυτόματη εξερεύνηση». Πιστότητα ALttP (αρχή χρήστη 2026-12-13
      «θέλουμε το παιχνίδι να είναι πιστό στο πραγματικό παιχνίδι»): το
      τυχαίο μπουκάλι αφαιρέθηκε από τα rewards του μονοπατιού — τα 4
      Bottles αποκτώνται μόνο canonical (έμπορος Kakariko, σεντούκι
      tavern, άνθρωπος κάτω από γέφυρα, purple chest)· Golden Bee μόνο
      σε ήδη υπάρχον άδειο canonical μπουκάλι, αλλιώς 20 Rupees. Ήδη
      αποκτημένο μπουκάλι δεν αφαιρείται αναδρομικά. Αμφίσημα για
      απόφαση χρήστη: χωρητικότητες βομβών/βελών +5 από daily bonus
      (με προαπαιτούμενα Bombs/Bow, αλλά canonical πηγή είναι Pond of
      Happiness) και Traveler's Charm (μη-canonical bonus αντικείμενο,
      δεν παρακάμπτει canonical gating).
- [x] Cache-busting ενιαίο `20261213-spec-phase4` (WebView + SW cache).

### Τελική αποδοχή SPEC §20 — 20/22 (αξιολόγηση Φάσης 4)
Ιστορία 3/3: [x] πλήρης αφήγηση αρχή→τέλος (71 ενότητες, τέλος)·
[x] έλεγχος διακλαδώσεων (3 διαδρομές)· [x] συνέχειας/συνοχής —
71/71 ενότητες ≥300 λέξεις, 26 σύντομες επεκτάθηκαν, horror doubles
αφαιρέθηκαν (φάση ιστορίας 2026-12-13).
Gameplay 6/6: [x] 360.000 βήματα/≥30 ημέρες· [x] μάχες/bosses·
[x] χάρτης/fog/δύο κόσμοι· [x] αντικείμενα/αναβαθμίσεις με
προαπαιτούμενα· [x] καταστήματα/οικονομία· [x] κύριες/παράπλευρες/
κρυφές αποστολές.
Εμφάνιση 4/4: [x] ενιαίο style01· [x] εικόνες/ονομασίες (44 inventory
assets audit στο smoke)· [x] κουμπιά/ρυθμίσεις· [x] απλή εμπειρία
νέου παίκτη.
Τεχνικά 3/5: [ ] Health Connect χωρίς διπλομέτρηση — client ledgers
idempotent, αλλά background sync του Activity APK είναι no-op και
server audit ανοιχτό (εκτός web scope)· [x] μόνιμη αποθήκευση·
[x] offline (SW)· [ ] έλεγχος Android/κινητών σε πραγματική συσκευή/
WebView (mobile+desktop smoke πράσινο, fog/intro playtest εκκρεμεί)·
[x] ασφαλή backups (backup branch πριν κάθε φάση).
Δοκιμές 4/4: [x] τρεις διαδρομές τερματισμού· [x] έλεγχος
αντικειμένων· [x] έλεγχος αποστολών· [x] επανεκκίνηση/επαναφορά
(corrupt/migration/idempotency tests + reload smoke).
Σύνολο: **20/22**. Δεν δηλώνεται 22/22 όσο εκκρεμούν Health
Connect background/server και playtest συσκευής.

## Εκκρεμότητες / αποφάσεις χρήστη

- [x] Story: 26 σύντομες ενότητες #151 (1.5, 1.6, 2.3, 2.4, 3.3, 3.4,
      4.3, 4.4, 7.3, 7.4, 8.3, 8.4, 9.3, 9.4, 10.3, 10.4, 11.1, 11.3,
      11.4, 11.5, 12.3, 12.4, 13.3, 13.4, 14.3, 14.4· 75–281 λέξεις έναντι
      ~479 expanded). Επανα-επέκταση ασφαλής μόνο με δεσμεύσεις: κανένα
      dungeon item πριν το τέλος της .4, ίδιες επιλογές (διόρθωση σειράς
      1/2 σε 10 ενότητες), ελληνικά ονόματα, στόχος ~250–320 λέξεις,
      χωρίς horror διπλότυπα/διπλές ραφές του expanded. Editorial
      follow-up, δεν έγινε στη Φάση 1.
- [x] Expanded αφήγηση: διπλές επαναλήψεις ίδιου γεγονότος σε ραφές
      επέκτασης (1.1, 2.2, 5.3, 5.5, 6.4, 6.5, 14.1, 14.5) και horror
      διπλότυπα με ανοιχτά νήματα — σύγκρουση με «όχι fan fiction»,
      απόφαση χρήστη αν περικόπτονται.
- [ ] Αντικείμενα χωρίς σκηνή απόκτησης στην αφήγηση: Βιβλίο Μούντορ
      (3.1), Πτερύγια Ζόρα (8.1), Μενταγιόν Αιθέρα/Σεισμού
      χρησιμοποιούνται πριν την επιλογή απόκτησης (12.1/13.1), Παγωμένος
      Ράβδος, Μενταγιόν Bombos απόν· φινάλε 14.5 ανακατεμένη σειρά
      (Πυραμίδα/δάδες/Ασημένιο Βέλος), πύλη 14.1 ↔ έξοδος 14.3.
- [x] Flute/Shovel διαθέσιμα κεφάλαιο 5, πριν Dark World· κανονικά ο
      Flute Boy συναντιέται στον Dark World. Κρατάμε ή gate κεφάλαιο 7+;
- [ ] Lost Woods ξεκλειδώνει κεφάλαιο 5, άρα οι αποστολές κεφαλαίου 1
      στα Lost Woods δεν ξεκινούν νωρίτερα· κανονικά προσβάσιμα νωρίς.
- [ ] Sanctuary Heart Container: επιπλέον container πέρα από τα 10
      canonical boss containers. Σκόπιμο bonus;
- [ ] Ice Palace (κεφ. 11) σταθερά πριν Misery Mire (κεφ. 12)· κανονικά
      εναλλάξιμη σειρά.
- [ ] Capacity upgrades απευθείας 50 βόμβες / 70 βέλη αντί σταδιακών
      Pond of Happiness throws.
- [ ] Αφήγηση (SPEC §2.6) κυριολεκτικά: αν ο κανόνας εννοεί μηδενική
      λέξη «βήμα/καρδιά», χρειάζεται editorial πέρασμα στις 38
      λογοτεχνικές εμφανίσεις (σύσταση audit: καμία αλλαγή). Πραγματικές
      τεχνικές σημάνσεις: `(Side Quest)` αγγλικά στις επιλογές (αφαιρείται
      από το ορατό κείμενο), υποθετικές οδηγίες β΄ προσώπου σε
      12.1/13.1/14.3, αγγλικά ονόματα στις 26 σύντομες ενότητες.
- [x] Επιβεβαίωση ενέργειας (`zeldaActionConfirmOverlay`) χρησιμοποιεί
      πλέον «ΝΑΙ»/«ΑΚΥΡΩΣΗ» (SPEC §14, Φάση 3).
- [ ] #150 επιπλέον hunks world-travel εκτός 3 διορθώσεων (destination
      guard, refreshSideQuests, startRouteTo guard) — δεν μεταφέρθηκαν.
- [ ] Workflow manual edits (permissions: contents: read, pin
      playwright) — το GitHub App δεν έχει workflows permission.
- [ ] Supabase `activity-sync` server code εκτός repo: hashing/rate
      limit/token expiry δεν επαληθεύονται από το repo.
- [x] LICENSE / Nintendo assets απόφαση (2026-12-13): προσωπική μη-εμπορική χρήση μικρής ομάδας 5-8 ατόμων, καμία εμπορική διανομή, δικαιώματα Zelda/Nintendo assets στους κατόχους τους· σημείωση README/LICENSE και τέρμα κάτω στις Ρυθμίσεις.
- [ ] Hardcoded `Europe/Athens` για ημερομηνία παιχνιδιού (SPEC §16.2
      θέλει ελληνική τοπική ημερομηνία — σήμερα συμπίπτει, αλλά είναι
      hardcoded).
- [ ] Τελική αποδοχή SPEC §20: 20/22 (βλ. αξιολόγηση Φάσης 4
      παραπάνω)· εκκρεμούν Health Connect
      background/server audit, playtest πραγματικής συσκευής/WebView.
- [x] Κίνητρο συνέπειας: έκλεισε με απόφαση χρήστη 2026-12-13
      «θέλουμε να μετράει την τελευταία εβδομάδα» — το streak μετρά
      αναδρομικά από το ιστορικό βημάτων τελευταίας εβδομάδας (βλ.
      Φάση 2 παραπάνω).
- [ ] Fog of war ακτίνα αποκάλυψης + intro: playtest σε κινητό/WebView
      αν η ομίχλη κρύβει υπερβολικά ή λίγο.
- [ ] PR #117: κλείσιμο ως superseded από Phase 3 intro ευθυγράμμιση
      (απόφαση χρήστη)· legacy CSS !important καθαρισμός μόνο με
      visual regression κάλυψη.

## Playthrough αρχή→τέλος (εντολή χρήστη 2026-12-13)

Πραγματικό UI playthrough νέου παίκτη (`tests/playthrough-ui.mjs`,
ROUTE=first|second|alternate): intro, pop-ups ενοτήτων, 5 ενότητες,
ρυθμίσεις ανάγνωσης, χειροκίνητο σκοτεινό μονοπάτι, επιλογές ιστορίας,
bosses, unlock side quests, reload σε κάθε κεφάλαιο. Τα βήματα/ημέρες
προσομοιώνονται (στόχος ενότητας + 35 ημέρες καμπάνιας), γιατί 30
πραγματικές ημέρες δεν χωρούν σε test.

Προβλήματα που βρέθηκαν και διορθώθηκαν εντός Phase 4:

- [x] **Reload επέστρεφε στο κεφάλαιο 1**: boot renders πριν το αρχικό
      restore μπορούσαν να ξαναγράψουν το guest save με
      `activeQuestIndex=0`. Guard `zeldaGuestRestorePending`: καμία guest
      αποθήκευση πριν ολοκληρωθεί το αρχικό restore.
- [x] **Ice Rod / canonical sub-locations μη ξεκινήσιμα**: τοποθεσίες
      checklist όπως «Cave east of Lake Hylia», «Broken bridge west of
      Tower of Hera», «Northeast Dark World — circle of stones», ονόματα
      dungeons κ.ά. δεν είναι world-map destinations, άρα
      `isLocationUnlocked` false και το κεφάλαιο 13 έμενε κλειδωμένο.
      Προστέθηκαν aliases προς την parent περιοχή (το chapter/item gate
      παραμένει).
- [x] Σκοτεινό μονοπάτι: χειροκίνητη είσοδος + κανένα canonical
      Μπουκάλι από τυχαίο reward (αποφάσεις χρήστη 2026-12-13).

Παρατηρήσεις UX (χωρίς αλλαγή, απόφαση χρήστη αν ενοχλούν):

- [ ] Το boss panel ζει στην ενότητα Αποστολές, ενώ το gate στο Χρονικό
      λέει «Ξεκίνα την αναμέτρηση» χωρίς κουμπί μετάβασης εκεί.
- [ ] First-visit / side-quest reminder overlays μπλοκάρουν πλοήγηση
      μέχρι να κλείσουν (αναμενόμενο, αλλά συχνό στο playthrough).
- [ ] Το κουμπί ολοκλήρωσης side quest είναι μέσα σε κλειστό
      `<details>` στις Αποστολές· ο παίκτης πρέπει να ανοίξει την ομάδα.

## Επόμενη εγκεκριμένη φάση: εικόνες σε όλες τις ενότητες

Απόφαση χρήστη 2026-12-13 (δείγματα Eastern Palace / Dark World /
Ganon's Tower εγκρίθηκαν): «φτιάξε μια εικόνα για την κάθε ενότητα και
κεφάλαιο… αφού τελειώσει το τέστ με το παιχνίδι» και «άλλαξε και τις
πρώτες φωτογραφίες… στο κεφάλαιο ένα ώστε να είναι όλες σχεδόν ίδιες
οπτικά». ΜΗΝ ξεκινήσει μέσα στη Phase 4.

Audit κάλυψης σήμερα:

- Μόνο κεφάλαιο 1, ενότητες 1–6 έχουν `image_file`
  (`chapterOneImages` στο `js/core/story-engine.js`, screenshots
  `images/chapter-01/`). Κεφάλαια 2–14 (65 ενότητες): καμία scene image,
  εμφανίζεται placeholder «ΕΙΚΟΝΑ ΕΚΚΡΕΜΕΙ».
- `data/runtime/battle_system_v1.json` αναφέρει 13 boss images
  `images/bosses/*.png` που **λείπουν** από το repo (δεν υπάρχει
  φάκελος `images/bosses/`).

Σχέδιο φάσης εικόνων:

- Μία εικόνα ανά ενότητα (71) και κεφάλαιο (14), HD pixel art style01
  σκοτεινό+χρυσό, πιστά στο ALttP (σκηνή/caption κάθε ενότητας).
- Αντικατάσταση και των 6 εικόνων κεφαλαίου 1 στο ίδιο ύφος για
  οπτική ενότητα, διατηρώντας νόημα σκηνής/caption. Τα παλιά
  screenshots ΔΕΝ διαγράφονται χωρίς backup/ρητή απόφαση:
  αντικατάσταση αναφοράς στο mapping, σημείωση στο PR.
- Boss images για όσα αναφέρει το battle system.
- Lazy loading, όριο μεγέθους αρχείου για WebView/offline cache,
  cache-busting, έλεγχος desktop+mobile.

## CSS σε ένα αρχείο; Αξιολόγηση (ερώτηση χρήστη 2026-12-13)

Σήμερα 6 CSS αρχεία, σύνολο 8.413 γραμμές (κύριο
`css/core/style.css` 6.530), σειρά φόρτωσης style → account →
sidequest → design-styles → style-preview → style-01-system τελευταίο,
2.218 `!important`. Στη Phase 4 ΔΕΝ έγινε ενοποίηση.

Ασφαλής μέθοδος αν γίνει ποτέ: αυτοματοποιημένη συνένωση με ακριβώς
ίδια σειρά cascade, χωρίς αλλαγή κανόνων/`!important`, visual
regression screenshots desktop+mobile σε όλες τις ενότητες/popups/
παράθυρα πριν-μετά, backup branch, PR review. Σύσταση: όφελος μικρό
(6 requests, ήδη cache), ρίσκο μεγάλο (cascade/παράθυρα)· προτιμότερο
modular με σταδιακό καθαρισμό διπλών κανόνων.

Συμπλήρωμα playthrough: η διαδρομή «πάντα 1η επιλογή» ολοκληρώθηκε
αρχή→τέλος στο UI (14 κεφάλαια, 13 bosses, reload ανά κεφάλαιο,
campaignCompleted). Επιπλέον διορθώσεις από το playthrough:

- [x] **Side-quest επιλογή χωρίς προαπαιτούμενα σιωπηλά νεκρή**: π.χ.
      14.3 Silver Arrows χωρίς Super Bomb delivered — το κουμπί έμοιαζε
      ενεργό και δεν έκανε τίποτα. Τώρα απενεργοποιείται με ορατή
      σημείωση «λείπουν προαπαιτούμενα — δες τις Αποστολές».
- [ ] Η κύρια διαδρομή δεν απαιτεί ποτέ αγορά Bombs, αλλά το Ice Rod
      (προαπαιτούμενο κεφαλαίου 13) απαιτεί Bombs· το gate δεν το λέει
      ρητά στον παίκτη (UX, απόφαση χρήστη για κείμενο καθοδήγησης).
- [x] Και οι τρεις διαδρομές επιλογών (πάντα 1η / πάντα 2η / εναλλαγή)
      ολοκληρώθηκαν αρχή→τέλος στο πραγματικό UI playthrough, πέρα από
      τα logic simulations. Σημείωση: επιλογή που παρακάμπτει τα Silver
      Arrows αφήνει τον τελικό boss κλειδωμένο μέχρι ο παίκτης να κάνει
      την αλυσίδα Super Bomb → Mysterious Pond από τις Αποστολές· το
      boss panel το λέει («Λείπει απαραίτητος εξοπλισμός: Silver
      Arrows»), το gate στο Χρονικό όμως λέει «Ξεκίνα την αναμέτρηση»
      (UX ασυνέπεια, απόφαση χρήστη).

## Επόμενη φάση: κουμπί δοκιμής νέας εμφάνισης

Απόφαση χρήστη 2026-12-13: «Ναι, κουμπί δοκιμής νέας εμφάνισης μετά τη
Phase 4». Μετά Phase 4 + φάση εικόνων (PR #159): κουμπί στις Ρυθμίσεις
«Δοκιμή νέας εμφάνισης» που ενεργοποιεί προαιρετικό theme στο ύφος
`images/screenshots/new style.jpg` (σκούρο πράσινο+χρυσό, κάρτες
προόδου/σκηνής/boss, grid αντικειμένων), χωρίς αντικατάσταση της
σημερινής εμφάνισης, με άμεση επιστροφή, χωρίς επίδραση σε
saves/πρόοδο. Σειρά ενοτήτων προδιαγραφής Χρονικό/Χάρτης/Αντικείμενα/
Αποστολές/Ρυθμίσεις διατηρείται, εκτός αν ο χρήστης αποφασίσει αλλιώς.
Δεν υλοποιήθηκε στη Phase 4.

Τρίτη εμφάνιση (απόφαση χρήστη 2026-12-13, αναφορά
`theme-references/theme3-parchment.jpg`): «Θέλω να είναι έτσι η τρίτη
εμφάνιση». Η φάση θεμάτων θα έχει τρεις επιλογές στις Ρυθμίσεις —
(1) σημερινή, (2) `new style.jpg` πράσινο+χρυσό, (3) περγαμηνή/χάρτης
σαν την αναφορά: logo επάνω, μεγάλος χάρτης σε πλαίσιο περγαμηνής,
μπάρα βημάτων/στόχου/ημέρας, κάρτα ιστορίας περγαμηνή με εικόνα
αριστερά και κείμενο δεξιά, κάρτα αποστολής, μεγάλα κουμπιά
πλοήγησης κάτω. Διατήρηση 5 ενοτήτων προδιαγραφής (η αναφορά δείχνει
4 κουμπιά χωρίς Αποστολές — προστίθεται πέμπτο, σειρά Χρονικό/Χάρτης/
Αντικείμενα/Αποστολές/Ρυθμίσεις) και πραγματικών αριθμών (360.000,
όχι 300.000 της εικόνας). Άμεση εναλλαγή, saves ανέπαφα. Δεν
υλοποιήθηκε στη Phase 4.

## Φάση ιστορίας/περιεχομένου (2026-12-13, PR review)

- [x] 26 σύντομες ενότητες επεκτάθηκαν/συνδέθηκαν· πλέον και οι 71
  ενότητες ≥300 λέξεις αφήγησης, περιγραφικές, με αγωνία τέλους.
  Αφαιρέθηκαν 22 παράγραφοι horror doubles/διπλών ραφών.
- [x] Φτυάρι/Φλογέρα canonical: συνάντηση αγοριού στον Σκοτεινό Κόσμο
  (7.1), σκάψιμο στο Άλσος Φωτεινού Κόσμου, επιστροφή, ανεμοδείκτης
  Κακαρίκο. Όχι πλέον κεφάλαιο 5.
- [x] Επιλογές: προεπιλεγμένη κανονική συνέχεια χωρίς επιπλέον βήματα·
  παράκαμψη έως 2.000 επιπλέον βήματα, χωρίς χάσιμο ημέρας, με
  κόστος/κέρδος ορατό πριν το πάτημα. Milestones 500/1.000/1.500/2.000
  μετρούν ανεξάρτητα επιλογής· σκοτεινό μονοπάτι χειροκίνητο, κανένα
  canonical random item. Restore διατηρεί milestones/applied (όχι
  διπλή χορήγηση).
- [x] Boss CTA στο Χρονικό, side-quest κόστος/απαιτήσεις ορατά,
  ενεργή ομάδα ανοιχτή, travel χωρίς «ημέρα μετακίνησης».
- [x] Boss images: αναφορές σε υπάρχουσες scene εικόνες κεφαλαίων,
  κανένα broken `images/bosses/*.png`.
- [ ] Traveler's Charm / capacity +5 fidelity: αμετάβλητα, απόφαση
  χρήστη εκκρεμεί.
- Αποδοχή SPEC: **20/22** (editorial έκλεισε· εκκρεμούν Health
  Connect background/Supabase audit και playtest πραγματικής συσκευής).


- Milestone rewards (1000/1500/2000: capacity, Traveler's Charm, Golden Bee, Rupees) are no longer granted silently by sync/backfill; they unlock and the player presses ΠΑΡΑΛΑΒΗ. Golden Bee requires an already-owned empty canonical bottle. Already-acquired Golden Bee is not removed.
- All 8 travel-encounter enemies (Octorok, Moblin, Zora, Leever, Hinox, Pikit, Stalfos, Gibdo) now have HD pixel-art images shown in the battle card with lazy loading and error fallback; bosses use existing scene artwork.
- Green Tunic is starting equipment: unlocked/worn from a new game, replaced later by Blue/Red Mail.

## Τελικές διορθώσεις (2026-12-13, PR review, όχι merge)

- [x] Σκηνές απόκτησης: Βιβλίο Μούντορ (βιβλιοθήκη Κακαρίκο, 3.1),
  Πτερύγια Ζόρα (Βασιλιάς Ζόρα, 8.1), Μενταγιόν Αιθέρα (σπασμένο γεφύρι,
  12.1), Μενταγιόν Σεισμού (Quake Fish, 13.1), Μενταγιόν Bombos
  (πλάτωμα ερήμου μέσω Μαγικού Καθρέφτη, νέα optional αποστολή κεφ. 7),
  Παγωμένος Ράβδος (σπηλιά Λίμνης Χαϊρούλ, νέα optional αποστολή κεφ. 11).
  Κανένα item από το πουθενά· gating canonical.
- [x] Traveler's Charm / capacity +5: απόφαση — παραμένουν ως
  μη-canonical κίνητρα βημάτων SPEC με χειροκίνητη παραλαβή και σαφή
  σήμανση UI («κίνητρο βημάτων», canonical πηγή Pond of Happiness).
  Δεν παρακάμπτουν canonical gating, καμία λειτουργία αφαιρέθηκε.
- [x] Lost Woods ξεκλειδώνει μετά το κεφάλαιο 1 (Sanctuary), όχι κεφ. 5.
  Sanctuary Heart Container είναι canonical (1/11). Ice Palace πριν
  Misery Mire παραμένει σειρά ιστορίας· και τα δύο μετά Thieves' Town,
  χωρίς sequence break (Ether gate μόνο Misery Mire).
- [x] Export/import save στις Ρυθμίσεις: αρχείο/κείμενο, validation,
  αντίγραφο πριν import, tokens/credentials αποκλείονται, WebView
  fallback αντιγραφής κειμένου.
- [x] Ξεχωριστές εικόνες bosses στη μάχη και εικόνες όλων των
  αντικειμένων HD pixel art σκοτεινό φόντο/χρυσό πλαίσιο, lazy,
  fallback παλιά assets.
- [x] Fog of war: αποκαλύπτονται μόνο επισκεφθείσες/τρέχουσα περιοχές
  με μικρή ακτίνα (καθαρό ≤4%, ομίχλη ≥9%), Dark World κλειδωμένο
  μέχρι unlock. Χάρτες: πραγματικοί ALttP χάρτες, HD upscale 2x χωρίς
  αλλαγή γεωγραφίας/θέσεων. Marker: μικρός Link που περπατάει,
  reduced-motion σεβασμός.
- [x] PR #117 έκλεισε ως superseded από Phase 3.
- [x] LICENSE: απόφαση χρήστη 2026-12-13 — προσωπική μη-εμπορική χρήση
  5-8 ατόμων, all rights reserved για original code/text, καμία ευρεία
  άδεια (όχι MIT/CC), Nintendo assets δικαιώματα κατόχων.
- [ ] Supabase server audit: client ελέγχθηκε (ένα Edge Function
  activity-sync, custom player token 64 hex, publishable key δημόσιο,
  token local/session storage, PIN 4-8 χωρίς client rate limit/backoff,
  409 conflict handling). ΔΕΝ ελέγχθηκαν χωρίς backend: hashing,
  rate limit/lockout, token expiry/revocation, RLS/Data API έκθεση,
  IDOR ανά action, verify_jwt/CORS, pair-code TTL/single-use,
  logging/backups. Χρειάζεται από χρήστη: source activity-sync
  (redacted), config verify_jwt, schema/RLS policies/grants — ποτέ
  service-role key/DB password.
- Αποδοχή SPEC: παραμένει **20/22** ειλικρινά (Health Connect/server
  και playtest συσκευής εκκρεμούν· Activity 1.2 background sync
  εγκαταστάθηκε/λειτουργεί κατά χρήστη, server audit ανοιχτό).
