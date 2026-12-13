'use strict';
/* ΑΔΜΙΝ demo panel: επίδειξη μόνο. Δεν διαβάζει/γράφει save, βήματα ή items.
   Όλη η κατάσταση είναι τοπικές μεταβλητές επίδειξης. */
(function () {
  var toggle = document.getElementById('adminDemoToggle');
  var panel = document.getElementById('adminDemoPanel');
  if (!toggle || !panel) return;
  var result = document.getElementById('adminDemoResult');
  var demoRupees = 320;
  var demoDarkMap = false;
  var demoClaimed = false;

  function say(text) { if (result) result.textContent = text; }

  toggle.addEventListener('click', function () {
    var open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      say('ΑΔΜΙΝ: 14 ακριβή παράθυρα του παιχνιδιού με δεδομένα παραδείγματος. Πάτα οποιοδήποτε κουμπί. Τίποτα δεν αλλάζει στην πραγματική σου πρόοδο.');
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  var actions = {
    'intro': 'Εισαγωγή: μετά την οθόνη φόρτωσης ανοίγει το Χρονικό στην τρέχουσα ενότητα της ιστορίας.',
    'choice-yes': 'ΝΑΙ: η επιλογή κλειδώνει και η ιστορία προχωρά στην επόμενη ενότητα όταν συμπληρωθούν τα βήματα της σκηνής.',
    'choice-cancel': 'ΑΚΥΡΩΣΗ: το παράθυρο κλείνει και επιστρέφεις στις επιλογές. Καμία αλλαγή στην πρόοδο.',
    'battle-boomerang': 'Boomerang: επιλέγεται με glow, δεν καταναλώνεται, +10% πιθανότητα νίκης στην επίθεση.',
    'battle-fairy': 'Fairy: επιλέγεται με glow, στην επίθεση γεμίζει τις καρδιές και καταναλώνεται με επιβεβαίωση.',
    'battle-bomb': 'Χρήση βόμβας: καταναλώνει 1 βόμβα (έχεις 6) και αυξάνει πολύ την πιθανότητα νίκης.',
    'battle-arrow': 'Χρήση βέλους: καταναλώνει 1 βέλος (έχεις 18, απαιτείται Bow) και αυξάνει την πιθανότητα νίκης.',
    'battle-bee': 'Απελευθέρωση μέλισσας: η μέλισσα επιτίθεται στον εχθρό και αυξάνει την πιθανότητα νίκης. Η Golden Bee δίνει σίγουρη νίκη.',
    'battle-magic': 'Χρήση μαγικού όπλου: καταναλώνει μαγεία (έχεις 80/100) και αυξάνει την πιθανότητα νίκης.',
    'battle-retreat': 'Υποχώρηση: ο Link επιστρέφει ασφαλής. Δεν χάνει βήματα, καρδιές ή αντικείμενα.',
    'boss-attack': 'Μάχη boss: με πιθανότητα 82-88%, καρδιές και Fairies, η νίκη ξεκλειδώνει το επόμενο κεφάλαιο. Ήττα = επιστροφή σπίτι και μία ημέρα χαμένη, χωρίς απώλεια αντικειμένων.',
    'item-locked': 'Κλειδωμένο αντικείμενο: τα Flippers δίνονται μόνο από τον King Zora στη σωστή στιγμή της ιστορίας, ποτέ τυχαία.',
    'save-import': 'Εισαγωγή προόδου: πριν εφαρμοστεί, κρατιέται αυτόματα αντίγραφο της τρέχουσας προόδου.',
    'popup-later': 'Ίσως αργότερα: το pop-up κλείνει χωρίς καμία ποινή και η κύρια ιστορία περιμένει.',
    'choice-recommended': 'Επιλογή 1 (προτεινόμενη, προεπιλεγμένη): πατάς ΝΑΙ και η ιστορία συνεχίζει κανονικά, χωρίς έξτρα βήματα και χωρίς χάσιμο ημέρας.',
    'choice-alternative': 'Επιλογή 2 (εναλλακτική): βλέπεις πριν πατήσεις το κόστος (έως 2.000 έξτρα βήματα, ποτέ χάσιμο ημέρας) και το κέρδος εξερεύνησης. Τα έξτρα βήματα μετρούν και στα bonus 500/1.000/1.500/2.000.',
    'battle-attack': 'Μάχη εχθρού: με πιθανότητα νίκης 85%, καρδιές 4/5 και 1 Fairy, η επίθεση συνήθως κερδίζει rupees. Ήττα = επιστροφή σπίτι και μία ημέρα χαμένη, χωρίς απώλεια αντικειμένων.',
    'battle-prep': 'Προετοιμασία / Extra Βήματα: κλείνεις την κάρτα μάχης χωρίς ποινή, κάνεις side quests ή αγοράζεις προμήθειες και επιστρέφεις όταν είσαι έτοιμος.',
    'dark-path': 'Σκοτεινό μονοπάτι: στα +500 έξτρα βήματα μόνο ξεκλειδώνει. Μπαίνεις μόνο όταν πατήσεις εσύ ΕΙΣΟΔΟΣ ΣΤΟ ΜΟΝΟΠΑΤΙ. Κανένα canonical αντικείμενο δεν δίνεται τυχαία.',
    'side-quest': 'Side quest: προαιρετική εξερεύνηση έως 2.000 βήματα. Δεν μπλοκάρει την κύρια ιστορία, δεν κοστίζει ημέρα και βοηθά στις μάχες με καρδιές, Fairies ή αναβαθμίσεις.',
    'map-fog': 'Χάρτης/fog: φαίνονται μόνο μέρη που έχει επισκεφθεί ο Link, με μικρή ακτίνα γύρω του. Ο Dark World μένει κλειδωμένος μέχρι το σωστό ξεκλείδωμα.',
    'items': 'Αντικείμενα: κάθε αντικείμενο έχει εικόνα και λεπτομέρειες. Τίποτα δεν δίνεται πριν την ώρα του και καμία αναβάθμιση χωρίς προαπαιτούμενα.',
    'save-export': 'Αντίγραφο προόδου: ΕΞΑΓΩΓΗ ΠΡΟΟΔΟΥ κατεβάζει αρχείο/κείμενο χωρίς στοιχεία σύνδεσης. Η εισαγωγή κρατά πρώτα backup, ώστε να μη χαθεί πρόοδος.',
    'settings': 'Ρυθμίσεις: λογαριασμός, αντίγραφο προόδου και εμφάνιση ανάγνωσης με live preview. Οι αλλαγές ανάγνωσης φαίνονται αμέσως.',
    'nav': 'Κάτω κουμπιά: ΧΡΟΝΙΚΟ ιστορία, ΧΑΡΤΗΣ κόσμος, ΑΝΤΙΚΕΙΜΕΝΑ εξοπλισμός, ΑΠΟΣΤΟΛΕΣ μάχες/side quests, ΡΥΘΜΙΣΕΙΣ λογαριασμός/εμφάνιση.'
  };

  panel.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-admin-demo]');
    if (!btn || btn.disabled) return;
    var key = btn.getAttribute('data-admin-demo');
    if (key.indexOf('battle-') === 0 && key !== 'battle-attack' && key !== 'battle-retreat' && key !== 'battle-prep') {
      var selected = btn.classList.toggle('is-selected');
      btn.setAttribute('aria-pressed', String(selected));
    }
    if (key === 'bonus-claim') {
      if (demoClaimed) { say('Bonus επίδειξης: ήδη παραλήφθηκε. Στην πραγματική ημέρα κάθε milestone παραλαμβάνεται μία φορά, μόνο με πάτημα ΠΑΡΑΛΑΒΗ.'); return; }
      demoClaimed = true;
      btn.disabled = true;
      btn.textContent = 'ΠΑΡΑΛΗΦΘΗΚΕ ✓';
      say('Bonus επίδειξης: πάτησες ΠΑΡΑΛΑΒΗ και πήρες χωρητικότητα βομβών +5. Τίποτα δεν δόθηκε σιωπηλά και τίποτα δεν άλλαξε στο πραγματικό save.');
      return;
    }
    if (key === 'shop-buy' || key === 'shop-potion') {
      var price = key === 'shop-buy' ? 100 : 50;
      var itemName = key === 'shop-buy' ? 'Μπουκάλι' : 'Κόκκινο φίλτρο';
      if (demoRupees < price) { say('Κατάστημα επίδειξης: δεν φτάνουν τα εικονικά rupees (' + demoRupees + '). Στο πραγματικό κατάστημα γίνεται έλεγχος υπολοίπου και προαπαιτούμενων πριν την αγορά.'); return; }
      demoRupees -= price;
      var rupeesNode = document.getElementById('adminDemoRupees');
      if (rupeesNode) rupeesNode.textContent = String(demoRupees);
      say('Κατάστημα επίδειξης: αγοράστηκε ' + itemName + ' για ' + price + ' rupees. Υπόλοιπο επίδειξης: ' + demoRupees + ' rupees. Το πραγματικό υπόλοιπό σου δεν άλλαξε.');
      return;
    }
    if (key === 'map-toggle') {
      demoDarkMap = !demoDarkMap;
      var mapImg = document.getElementById('adminDemoMapImg');
      if (mapImg) {
        mapImg.src = demoDarkMap ? './images/darkmap_hd.svg' : './assets/maps/zelda_map_hd.svg';
        mapImg.alt = demoDarkMap ? 'Σκοτεινός χάρτης της Hyrule' : 'Φωτεινός χάρτης της Hyrule';
      }
      btn.textContent = demoDarkMap ? 'Σκοτεινός χάρτης' : 'Φωτεινός χάρτης';
      btn.setAttribute('aria-pressed', String(demoDarkMap));
      say(demoDarkMap ? 'Dark World: ο πραγματικός σκοτεινός χάρτης. Στο παιχνίδι ξεκλειδώνει μόνο στη σωστή στιγμή της ιστορίας.' : 'Light World: ο πραγματικός φωτεινός χάρτης, με fog μόνο στα επισκεφθέντα μέρη.');
      return;
    }
    if (actions[key]) say(actions[key]);
  });
  panel.addEventListener('change', function (event) {
    var box = event.target.closest('[data-admin-demo-check]');
    if (!box) return;
    say(box.checked
      ? 'Προετοιμασία: η Fairy θα χρησιμοποιηθεί σε αυτή τη μάχη και η πιθανότητα νίκης ανεβαίνει +5% (88% → 93%).'
      : 'Προετοιμασία: η Fairy μένει στο μπουκάλι για αργότερα.');
  });
})();
