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

  /* Λίστα παραθύρων: πάτημα ανοίγει pop-up πλήρους οθόνης πραγματικού μεγέθους. */
  var windows = Array.prototype.slice.call(panel.querySelectorAll('.admin-window'));
  var list = document.createElement('div');
  list.className = 'admin-window-list';
  var overlay = document.createElement('div');
  overlay.className = 'admin-popup-overlay';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  var closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'admin-popup-close';
  closeBtn.textContent = '✕ ΚΛΕΙΣΙΜΟ';
  var rotateNote = document.createElement('p');
  rotateNote.className = 'admin-popup-rotate';
  rotateNote.textContent = 'Γύρισε το κινητό οριζόντια για τη μάχη.';
  rotateNote.hidden = true;
  var stage = document.createElement('div');
  stage.className = 'admin-popup-stage';
  overlay.appendChild(closeBtn);
  overlay.appendChild(rotateNote);
  overlay.appendChild(stage);
  panel.appendChild(overlay);
  var openWindow = null;
  var placeholder = null;
  var resultHome = result ? result.parentNode : null;
  var resultNext = result ? result.nextSibling : null;

  function closePopup() {
    if (!openWindow) return;
    placeholder.parentNode.replaceChild(openWindow, placeholder);
    if (result && resultHome) resultHome.insertBefore(result, resultNext);
    openWindow = null;
    placeholder = null;
    overlay.hidden = true;
    document.body.classList.remove('admin-popup-open');
    list.hidden = false;
  }
  function openPopup(win) {
    closePopup();
    placeholder = document.createComment('admin-window');
    win.parentNode.replaceChild(placeholder, win);
    stage.appendChild(win);
    if (result) stage.appendChild(result);
    openWindow = win;
    var battle = /battle/.test(win.getAttribute('data-admin-window') || '');
    overlay.classList.toggle('is-battle', battle);
    rotateNote.hidden = !battle;
    overlay.hidden = false;
    overlay.scrollTop = 0;
    document.body.classList.add('admin-popup-open');
    list.hidden = true;
    closeBtn.focus();
  }
  windows.forEach(function (win) {
    var label = win.querySelector('.admin-window-label');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-window-list-btn';
    btn.textContent = (label ? label.textContent : win.getAttribute('data-admin-window')) + '  ›';
    btn.addEventListener('click', function () { openPopup(win); });
    list.appendChild(btn);
    win.hidden = true;
  });
  if (result) result.parentNode.insertBefore(list, result.nextSibling);
  else panel.appendChild(list);
  /* Τα παράθυρα μένουν κρυμμένα στη λίστα, ορατά μόνο στο pop-up. */
  var style = document.createElement('style');
  style.textContent = '.admin-window[hidden]{display:none}.admin-popup-stage .admin-window{display:block}';
  panel.appendChild(style);
  closeBtn.addEventListener('click', closePopup);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && openWindow) closePopup();
  });

  toggle.addEventListener('click', function () {
    var open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      say('ΑΔΜΙΝ: διάλεξε παράθυρο από τη λίστα. Ανοίγει σε pop-up πλήρους οθόνης, όπως το βλέπει ο χρήστης. Τίποτα δεν αλλάζει στην πραγματική σου πρόοδο.');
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
      var card = btn.closest('.admin-battle-card');
      var chanceNode = card && card.querySelector('[data-admin-battle-chance]');
      if (chanceNode) {
        var bonuses = { 'battle-boomerang': 10, 'battle-bomb': 20, 'battle-arrow': 15, 'battle-bee': 20, 'battle-magic': 25, 'battle-fairy': 5 };
        var total = Number(chanceNode.getAttribute('data-admin-battle-chance')) || 0;
        card.querySelectorAll('.battle-item-btn.is-selected').forEach(function (item) { total += bonuses[item.getAttribute('data-admin-demo')] || 0; });
        chanceNode.textContent = Math.min(95, total) + '%';
      }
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
  /* Δείγμα νέου μενού: μόνο επίδειξη μέσα στο ΑΔΜΙΝ, καμία επαφή με save/πραγματικό μενού. */
  var demoDarkSampleMap = false;
  panel.addEventListener('click', function (event) {
    var tab = event.target.closest('[data-menu-sample-tab]');
    if (tab) {
      var name = tab.getAttribute('data-menu-sample-tab');
      panel.querySelectorAll('[data-menu-sample-tab]').forEach(function (btn) {
        var active = btn === tab;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      panel.querySelectorAll('[data-menu-sample-screen]').forEach(function (screen) {
        var show = screen.getAttribute('data-menu-sample-screen') === name;
        screen.hidden = !show;
        screen.classList.toggle('is-active', show);
      });
      say('Δείγμα νέου μενού: ' + tab.textContent.trim() + '. Το ενεργό κουμπί είναι φωτεινό χρυσό, τα άλλα αχνά. Τίποτα δεν άλλαξε στο πραγματικό παιχνίδι.');
      return;
    }
    var choice = event.target.closest('[data-menu-sample-choice]');
    if (choice) {
      panel.querySelectorAll('[data-menu-sample-choice]').forEach(function (btn) {
        var selected = btn === choice;
        btn.classList.toggle('is-selected', selected);
        btn.setAttribute('aria-pressed', String(selected));
      });
      say('Δείγμα Χρονικού: η επιλεγμένη επιλογή φωτίζει. Στο πραγματικό παιχνίδι επιβεβαιώνεις εσύ με ΝΑΙ.');
      return;
    }
    var mapToggle = event.target.closest('[data-menu-sample-map-toggle]');
    if (mapToggle) {
      demoDarkSampleMap = !demoDarkSampleMap;
      var sampleMap = document.getElementById('menuSampleMapImg');
      if (sampleMap) {
        sampleMap.src = demoDarkSampleMap ? './images/darkmap_hd.svg' : './assets/maps/zelda_map_hd.svg';
        sampleMap.alt = demoDarkSampleMap ? 'Σκοτεινός χάρτης της Hyrule' : 'Φωτεινός χάρτης της Hyrule';
      }
      mapToggle.setAttribute('aria-pressed', String(demoDarkSampleMap));
      mapToggle.textContent = demoDarkSampleMap ? 'Σκοτεινός χάρτης' : 'Φωτεινός χάρτης';
      say(demoDarkSampleMap ? 'Δείγμα Χάρτη: η πάνω γραμμή γράφει «Σκοτεινός χάρτης», ανάλογα με κεφάλαιο/αποστολή.' : 'Δείγμα Χάρτη: η πάνω γραμμή γράφει «Φωτεινός χάρτης», ανάλογα με κεφάλαιο/αποστολή.');
      return;
    }
    var panelBtn = event.target.closest('[data-menu-sample-shops],[data-menu-sample-dark],[data-menu-sample-reward]');
    if (panelBtn) {
      var panelName = panelBtn.hasAttribute('data-menu-sample-shops') ? 'shops'
        : panelBtn.hasAttribute('data-menu-sample-dark') ? 'dark' : 'reward';
      var panelEl = panel.querySelector('[data-menu-sample-' + panelName + '-panel]');
      if (panelEl) {
        panelEl.hidden = !panelEl.hidden;
        panelBtn.setAttribute('aria-expanded', String(!panelEl.hidden));
      }
      say(panelName === 'shops'
        ? 'Δείγμα Χάρτη: τα Καταστήματα δείχνουν τα διαθέσιμα μαγαζιά της περιοχής, αλλιώς μήνυμα ότι δεν υπάρχει κατάστημα εκεί που βρίσκεσαι.'
        : panelName === 'dark'
          ? 'Δείγμα Χάρτη: το Σκοτεινό μονοπάτι εξηγεί πού πας, τι θα συναντήσεις και τι θα κερδίσεις, πριν μπεις.'
          : 'Δείγμα Χάρτη: παράδειγμα παραθύρου αμοιβής έξτρα βημάτων. Στο πραγματικό παιχνίδι η λογική δεν αλλάζει ακόμη.');
      return;
    }
    var item = event.target.closest('[data-menu-sample-item]');
    if (item) {
      panel.querySelectorAll('[data-menu-sample-item]').forEach(function (btn) {
        btn.classList.toggle('is-selected', btn === item);
      });
      var note = panel.querySelector('[data-menu-sample-item-note]');
      if (note) note.textContent = item.getAttribute('data-menu-sample-item');
      return;
    }
    var row = event.target.closest('[data-menu-sample-row]');
    if (row) say('Δείγμα Ρυθμίσεων: ' + row.getAttribute('data-menu-sample-row'));
  });
  panel.addEventListener('change', function (event) {
    var box = event.target.closest('[data-admin-demo-check]');
    if (!box) return;
    say(box.checked
      ? 'Προετοιμασία: η Fairy θα χρησιμοποιηθεί σε αυτή τη μάχη και η πιθανότητα νίκης ανεβαίνει +5% (88% → 93%).'
      : 'Προετοιμασία: η Fairy μένει στο μπουκάλι για αργότερα.');
  });
})();
