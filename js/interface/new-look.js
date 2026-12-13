'use strict';
/* ΝΕΑ ΕΜΦΑΝΙΣΗ — «Νύχτα της Hyrule». Πλήρες preview δικού μας σχεδίου:
   όλες οι λειτουργίες του παιχνιδιού με εικονικά δεδομένα. Δεν διαβάζει
   ούτε γράφει save, βήματα, αντικείμενα ή rupees του πραγματικού παιχνιδιού. */
(function () {
  var toggle = document.getElementById('newLookToggle');
  if (!toggle) return;
  var state = { rupees: 320, hearts: 4, maxHearts: 5, chance: 85, dark: false, choice: 'main', bought: false };
  var root = document.createElement('div');
  root.className = 'nl-root';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Νέα εμφάνιση — προεπισκόπηση');
  root.innerHTML =
    '<div class="nl-stars"></div><div class="nl-aurora"></div><div class="nl-aurora nl-aurora-b"></div><div class="nl-hills"></div>' +
    '<div class="nl-phone">' +
      '<header class="nl-top"><button type="button" class="nl-close" data-nl="close" aria-label="Κλείσιμο προεπισκόπησης">‹</button>' +
        '<div class="nl-title"><strong>✦ ΖΕΛΔΑ: ΚΙΝΗΤΟ ΧΡΟΝΙΚΟ ✦</strong><small>ΝΥΧΤΑ ΤΗΣ HYRULE · ΝΕΑ ΕΜΦΑΝΙΣΗ</small></div>' +
        '<span class="nl-top-icons" aria-hidden="true">⚙ ❚❚</span></header>' +
      '<main class="nl-main">' +

      /* ΧΡΟΝΙΚΟ */
      '<section class="nl-screen is-active" data-nl-screen="chronicle">' +
        '<div class="nl-banner"><span class="nl-banner-corner tl"></span><span class="nl-banner-corner tr"></span>' +
        '<h1>ΚΕΦΑΛΑΙΟ 01 — ΝΥΧΤΑ ΤΗΣ HYRULE</h1>' +
        '<div class="nl-banner-sub"><span>Η βροχερή νύχτα · Νύχτα · Αυρόρα</span>' +
        '<span class="nl-daychip">ΗΜΕΡΑ 9 / 30<small>Πρόοδος 23%</small><span class="nl-track mini"><span class="nl-fill" style="width:23%"></span></span></span></div></div>' +
        '<figure class="nl-hero"><img src="./images/scenes/chapter-01/section-01.svg" alt="Η βροχερή νύχτα στη Hyrule"><figcaption>ΚΕΦΑΛΑΙΟ 01 · Η ΒΡΟΧΕΡΗ ΝΥΧΤΑ</figcaption></figure>' +
        '<article class="nl-card nl-narration"><div class="nl-plaque">ΑΦΗΓΗΣΗ</div><div class="nl-eyebrow">ΧΡΟΝΙΚΟ · ΕΝΟΤΗΤΑ 1.1</div><h2 class="nl-h">Η φωνή μέσα στη βροχή</h2>' +
        '<div class="nl-story-wrap"><span class="nl-story-icon" aria-hidden="true">✦☾</span>' +
        '<div class="nl-story" data-nl-story>' +
        '<p>Η βροχή χτυπούσε τη στέγη σαν χίλια μικρά τύμπανα, όταν μια αχνή φωνή έφτασε από μακριά, μέσα από τον ύπνο του. Ήταν η Zelda. Η φωνή της έτρεμε, μα δεν ήταν φόβος αυτό που ακουγόταν — ήταν βιασύνη. «Link… με κρατούν στο κάστρο. Ο θείος σου έφυγε ήδη. Σε παρακαλώ, βιάσου».</p>' +
        '<p>Ο Link πετάχτηκε όρθιος. Το σπίτι ήταν άδειο, η εστία σβηστή και το κρεβάτι του θείου του στρωμένο, σαν να μην είχε κοιμηθεί ποτέ εκείνη τη νύχτα. Έξω, ο άνεμος λύγιζε τα δέντρα και η βροχή έπεφτε πλάγια, παγωμένη. Κάπου μακριά, πίσω από τα σύννεφα, οι πύργοι του κάστρου της Hyrule έστεκαν σκοτεινοί — χωρίς ούτε ένα φως στα παράθυρα.</p>' +
        '<p>Στο τραπέζι τον περίμενε ένα σημείωμα, γραμμένο βιαστικά: «Μην βγεις από το σπίτι. Θα γυρίσω πριν ξημερώσει». Ο Link το διάβασε δύο φορές. Μετά κοίταξε την πόρτα, άκουσε ξανά στη μνήμη του τη φωνή της Zelda, και κατάλαβε πως εκείνη τη νύχτα κανείς δεν θα έμενε σπίτι. Όχι όσο κάποιος ζητούσε βοήθεια.</p>' +
        '<p>Πήρε τη λάμπα από το ράφι και την άναψε. Η φλόγα χόρεψε, ζωγραφίζοντας σκιές στους τοίχους. Κάθε βήμα προς την πόρτα έμοιαζε βαρύτερο από το προηγούμενο, μα και πιο σίγουρο. Η Hyrule κοιμόταν ανήσυχη εκείνη τη νύχτα, και κάπου μέσα στη βροχή, μια περιπέτεια που θα άλλαζε τα πάντα είχε ήδη ξεκινήσει — με τον Link να ανοίγει την πόρτα και να βγαίνει στη νύχτα…</p></div>' +
        '</div><div class="nl-divider"><span>◆</span></div>' +
        '<p class="nl-goal">✦ Στόχος: Φτάσε στο κάστρο της Hyrule</p></article>' +
        '<h3 class="nl-section-title">ΕΠΙΛΟΓΗ ΠΡΟΟΔΟΥ:</h3>' +
        '<button type="button" class="nl-choice is-selected" data-nl-choice="main" aria-pressed="true"><span class="nl-choice-icon" aria-hidden="true">🏮</span><span>A) Ο Link ακολουθεί την κύρια αποστολή προς το κάστρο.<small>ΠΡΟΕΠΙΛΕΓΜΕΝΗ · ΚΑΝΟΝΙΚΗ ΣΥΝΕΧΕΙΑ · ΧΩΡΙΣ ΕΠΙΠΛΕΟΝ ΒΗΜΑΤΑ</small></span></button>' +
        '<button type="button" class="nl-choice" data-nl-choice="side" aria-pressed="false"><span class="nl-choice-icon" aria-hidden="true">⛺</span><span>B) Πρώτα εξερευνά την περιοχή γύρω από το σπίτι.<small>ΕΩΣ 2.000 ΕΠΙΠΛΕΟΝ ΒΗΜΑΤΑ · ΔΕΝ ΧΑΝΕΤΑΙ ΗΜΕΡΑ · ΚΕΡΔΟΣ: ΕΞΕΡΕΥΝΗΣΗ ΚΑΙ ΠΡΟΜΗΘΕΙΕΣ</small></span></button>' +
        '<button type="button" class="nl-btn" data-nl="confirm-choice">ΕΠΙΒΕΒΑΙΩΣΗ ΕΠΙΛΟΓΗΣ</button>' +
        '<button type="button" class="nl-btn ghost" data-nl="battle">⚔ ΔΕΣ ΤΗ ΜΑΧΗ ΣΤΟ ΜΟΝΟΠΑΤΙ</button>' +
        '<div class="nl-stats">' +
          '<div class="nl-stat"><span data-nl-hearts></span><small>Καρδιές</small></div>' +
          '<div class="nl-stat"><span><img src="./images/items/blue-rupee.svg" alt=""> <b data-nl-rupees>320</b></span><small>ΡΟΥΠΙΕΣ</small></div>' +
          '<div class="nl-stat"><span>✦ 3.250</span><small>ΒΗΜΑΤΑ ΣΗΜΕΡΑ</small></div></div>' +
        '<div class="nl-supplies"><span><img src="./images/items/arrows.svg" alt=""> Βέλη 18</span><span><img src="./images/items/bombs.svg" alt=""> Βόμβες 6</span><span>✦ Μαγεία 80/100</span></div>' +
        '<article class="nl-card"><div class="nl-row"><strong>Πρόοδος ημέρας</strong><span>3.250 / 5.000</span></div>' +
        '<div class="nl-track"><div class="nl-fill" style="width:65%"></div></div>' +
        '<p class="nl-note">Κίνητρο συνέπειας (τελευταία εβδομάδα): +20% εξερεύνηση. Κανένα βήμα δεν χάνεται, κανένα δεν μετριέται δύο φορές.</p></article>' +
      '</section>' +

      /* ΧΑΡΤΗΣ */
      '<section class="nl-screen" data-nl-screen="map">' +
        '<div class="nl-banner"><h1>✦ ΧΑΡΤΗΣ ΤΗΣ HYRULE — ΝΥΧΤΑ ΤΗΣ HYRULE</h1>' +
        '<div class="nl-banner-sub"><span>Ομίχλη Πολέμου · Νύχτα με Βόρειο Σέλας</span></div></div>' +
        '<div class="nl-mapstage">' +
        '<div class="nl-mapwrap"><img data-nl-map-img src="./assets/maps/zelda_map_hd.svg" alt="Χάρτης της Hyrule"><div class="nl-fog"></div><img class="nl-marker" src="./gifs/linkrunningtransparent.gif" alt="">' +
        '<span class="nl-map-place p1">Πεδιάδα της Hyrule</span><span class="nl-map-place p2">Χωριό Kakariko</span>' +
        '<span class="nl-map-you">Link · Τρέχουσα Θέση</span></div>' +
        '<div class="nl-map-cards">' +
          '<button type="button" class="nl-map-card" data-nl="shops"><span class="nl-map-card-icon" aria-hidden="true">🏪</span><strong>ΚΑΤΑΣΤΗΜΑΤΑ ΠΕΡΙΟΧΗΣ</strong><small>Προμήθειες · μαγαζί περιοχής</small></button>' +
          '<div class="nl-map-card"><span class="nl-map-card-icon" aria-hidden="true">🎁</span><strong>BONUS ΠΡΟΟΔΟΣ</strong>' +
          '<span class="nl-track mini"><span class="nl-fill" style="width:62%"></span></span><small>Έξτρα βήματα 1.250 / 2.000</small></div>' +
          '<button type="button" class="nl-map-card" data-nl="goto-missions"><span class="nl-map-card-icon" aria-hidden="true">🧭</span><strong>ΑΠΟΣΤΟΛΕΣ</strong><small>Κύρια · side quests · boss</small></button>' +
        '</div></div>' +
        '<div class="nl-card"><div class="nl-eyebrow">ΧΑΡΤΗΣ</div><h2 class="nl-h" data-nl-map-title>Φωτεινός χάρτης</h2>' +
        '<p class="nl-note">Ομίχλη πολέμου: φαίνεται μόνο όπου έχει πάει ο Link. Ο Σκοτεινός Κόσμος ξεκλειδώνει στην ώρα του.</p>' +
        '<button type="button" class="nl-btn ghost" data-nl="map-toggle">ΕΝΑΛΛΑΓΗ ΦΩΤΕΙΝΟΥ / ΣΚΟΤΕΙΝΟΥ ΧΑΡΤΗ</button></div>' +
        '<div class="nl-card"><div class="nl-row"><strong>Πρόοδος περιπέτειας</strong><span>84.500 / 360.000</span></div>' +
        '<div class="nl-track"><div class="nl-fill" style="width:23%"></div></div><p class="nl-note">Ημέρες περιπέτειας: 9 / 30 · Κεφάλαιο 03</p>' +
        '<div class="nl-row"><strong>Έξτρα βήματα ημέρας</strong><span>1.250 / 2.000</span></div>' +
        '<div class="nl-rewards">' +
          '<div class="nl-reward is-won"><b>500</b>Σκοτεινό μονοπάτι ✓</div>' +
          '<div class="nl-reward is-won"><b>1.000</b>Βόμβες +5 ✓</div>' +
          '<div class="nl-reward"><b>1.500</b>Βέλη +5</div>' +
          '<div class="nl-reward"><b>2.000</b>Φυλαχτό ταξιδιώτη</div></div>' +
        '<button type="button" class="nl-btn ghost" data-nl="dark-path">🌑 ΕΙΣΟΔΟΣ ΣΤΟ ΣΚΟΤΕΙΝΟ ΜΟΝΟΠΑΤΙ</button>' +
        '<p class="nl-note">Οι 4 αμοιβές δίνονται αυτόματα με παράθυρο ενημέρωσης. Στο μονοπάτι μπαίνεις μόνο όταν πατήσεις εσύ.</p></div>' +
        '<div class="nl-card"><strong>Αναβαθμίσεις εξοπλισμού</strong><p class="nl-note">Σπαθί: Master Sword · Ασπίδα: Red Shield · Πανοπλία: Blue Mail</p></div>' +
      '</section>' +

      /* ΑΝΤΙΚΕΙΜΕΝΑ */
      '<section class="nl-screen" data-nl-screen="items">' +
        '<div class="nl-card"><div class="nl-eyebrow">ΑΝΤΙΚΕΙΜΕΝΑ</div><h2 class="nl-h">Το σακίδιο του Link</h2><div class="nl-grid">' +
        item('master-sword', 'Master Sword', 'Το θρυλικό σπαθί από το Lost Woods. Δυναμώνει πραγματικά στις μάχες.') +
        item('hookshot', 'Hookshot', 'Πιάνεται σε ξύλο και τραβά τον Link πάνω από κενά και νερό.') +
        item('magic-hammer', 'Magic Hammer', 'Σπάει πασσάλους και ανοίγει δρόμους.') +
        item('moon-pearl', 'Moon Pearl', 'Κρατά τον Link άνθρωπο στον Σκοτεινό Κόσμο.') +
        item('bow', 'Τόξο', 'Χρειάζεται βέλη. Δυνατό από μακριά στη μάχη.') +
        item('bombs', 'Βόμβες ×6', 'Ανοίγουν ραγισμένους τοίχους και βοηθούν στις μάχες.') +
        item('bottle', 'Μπουκάλι ×2', 'Κρατά Fairy ή φίλτρο για δύσκολη στιγμή. Τα 4 μπουκάλια μόνο από τις πραγματικές τους θέσεις.') +
        item('bee', 'Golden Bee', 'Μόνο με δική σου ενέργεια και άδειο μπουκάλι. Ποτέ αυτόματα.') +
        '<button type="button" class="nl-item is-locked" data-nl-item="Flippers: κλειδωμένα ακόμη. Θα τα πάρεις από τον King Zora, στην ώρα τους."><img src="./images/items/zoras-flippers.svg" alt="" loading="lazy"><span>🔒 Flippers</span></button>' +
        '</div><p class="nl-note" data-nl-item-note>Πάτα ένα αντικείμενο για επεξήγηση. Κανένα αντικείμενο πριν την ώρα του.</p></div>' +
      '</section>' +

      /* ΑΠΟΣΤΟΛΕΣ */
      '<section class="nl-screen" data-nl-screen="missions">' +
        '<div class="nl-card"><div class="nl-eyebrow">ΑΠΟΣΤΟΛΕΣ</div><h2 class="nl-h">Ο δρόμος μπροστά</h2>' +
        '<div class="nl-mission is-main"><small>ΚΥΡΙΑ ΑΠΟΣΤΟΛΗ</small><strong>Σώσε τη Zelda από το κάστρο</strong><span>Η συνέχεια παίζεται στο Χρονικό, με τις δύο επιλογές.</span></div>' +
        '<div class="nl-mission"><small>⚔ ΑΡΧΗΓΟΣ · ΠΡΙΝ ΑΠΟ ΤΗΝ ΑΝΑΜΕΤΡΗΣΗ</small><strong>Agahnim · Πιθανότητα νίκης 82%</strong><span>Fairies: 2 · Εξοπλισμός: Master Sword, Red Shield, Blue Mail</span>' +
        '<button type="button" class="nl-btn" data-nl="boss">ΕΠΙΘΕΣΗ (Έτοιμος!)</button>' +
        '<button type="button" class="nl-btn ghost" data-nl="prep">Προετοιμασία / Extra Βήματα</button></div>' +
        '<div class="nl-mission"><small>✓ ΟΛΟΚΛΗΡΩΜΕΝΗ SIDE QUEST</small><strong>Το χαμένο κοτόπουλο</strong><span>Τι: βρες το κοτόπουλο. Πού: Kakariko. Κέρδος: 50 rupees.</span></div>' +
        '<div class="nl-mission"><small>● ΔΙΑΘΕΣΙΜΗ SIDE QUEST</small><strong>Εξερεύνηση στο Lost Woods</strong><span>Τι: ψάξε το μονοπάτι. Πού: Lost Woods. Κόστος: έως 2.000 επιπλέον βήματα, χωρίς χάσιμο ημέρας.</span></div>' +
        '<div class="nl-mission"><small>🔒 ΚΛΕΙΔΩΜΕΝΗ</small><strong>Ο θησαυρός της λίμνης</strong><span>Ξεκλειδώνει αργότερα στην ιστορία, με τα σωστά προαπαιτούμενα.</span></div>' +
        '<p class="nl-note">ΠΡΟΗΓΟΥΜΕΝΑ ΚΕΦΑΛΑΙΑ: 01 Η βροχερή νύχτα ✓ · 02 Το κάστρο ✓ — ξαναδιαβάζονται όποτε θέλεις.</p></div>' +
      '</section>' +

      /* ΡΥΘΜΙΣΕΙΣ */
      '<section class="nl-screen" data-nl-screen="settings">' +
        '<div class="nl-card"><div class="nl-eyebrow">ΡΥΘΜΙΣΕΙΣ</div><h2 class="nl-h">Η δική σου Hyrule</h2>' +
        '<button type="button" class="nl-setting" data-nl="reading"><span>📖 Εμφάνιση ανάγνωσης<small>Γραμματοσειρά, μέγεθος, φόντο — με live preview</small></span><b>›</b></button>' +
        '<button type="button" class="nl-setting" data-nl="account"><span>♟ Λογαριασμός<small>Νέος παίκτης ή συνέχεια της περιπέτειας</small></span><b>›</b></button>' +
        '<button type="button" class="nl-setting" data-nl="steps"><span>👣 Βήματα &amp; συγχρονισμός<small>Health Connect, αυτόματα κάθε 6 ώρες</small></span><b>›</b></button>' +
        '<button type="button" class="nl-setting" data-nl="save"><span>💾 Αντίγραφο προόδου<small>Εξαγωγή / εισαγωγή, με backup πριν την εισαγωγή</small></span><b>›</b></button>' +
        '<button type="button" class="nl-setting" data-nl="navi"><span>🧚 Υπενθύμιση Navi<small>Παράθυρα βοήθειας και επιβεβαιώσεις ΝΑΙ / ΑΚΥΡΩΣΗ</small></span><b>›</b></button>' +
        '<button type="button" class="nl-setting" data-nl="admin-row"><span>ΑΔΜΙΝ<small>Επίδειξη όλων των παραθύρων, τέρμα κάτω</small></span><b>›</b></button>' +
        '<button type="button" class="nl-setting" data-nl="newlook-row"><span>✦ ΝΕΑ ΕΜΦΑΝΙΣΗ<small>Αυτή η προεπισκόπηση — δικό μας σχέδιο, καμία αλλαγή στο save</small></span><b>›</b></button>' +
        '<p class="nl-note">Προσωπική, μη εμπορική χρήση για μικρή ομάδα 5-8 ατόμων.</p></div>' +
      '</section>' +
      '</main>' +

      '<nav class="nl-nav" aria-label="Νέα εμφάνιση πλοήγηση">' +
        navBtn('chronicle', '📖', 'Χρονικό', true) + navBtn('map', '🗺️', 'Χάρτης') +
        navBtn('items', '🎒', 'Αντικείμενα') + navBtn('missions', '📜', 'Αποστολές') +
        navBtn('settings', '⚙️', 'Ρυθμίσεις') +
      '</nav>' +
      '<div class="nl-toast" data-nl-toast hidden role="status" aria-live="polite"></div>' +
      '<div class="nl-sheet" data-nl-sheet hidden><div class="nl-sheet-card" data-nl-sheet-card></div></div>' +
    '</div>';
  document.body.appendChild(root);

  function item(img, name, text) {
    return '<button type="button" class="nl-item" data-nl-item="' + text + '"><img src="./images/items/' + img + '.svg" alt="" loading="lazy"><span>' + name + '</span></button>';
  }
  function navBtn(tab, icon, label, active) {
    return '<button type="button" data-nl-tab="' + tab + '" class="' + (active ? 'is-active' : '') + '" aria-pressed="' + !!active + '"><i aria-hidden="true">' + icon + '</i>' + label + '</button>';
  }
  function hearts() {
    var out = '';
    for (var i = 0; i < state.maxHearts; i++) out += '<span class="nl-heart' + (i < state.hearts ? '' : ' off') + '">♥</span>';
    root.querySelector('[data-nl-hearts]').innerHTML = out;
    root.querySelector('[data-nl-rupees]').textContent = state.rupees;
  }
  var toastTimer = null;
  function toast(text) {
    var el = root.querySelector('[data-nl-toast]');
    el.textContent = text; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3400);
  }
  function sheet(html, cls) {
    var card = root.querySelector('[data-nl-sheet-card]');
    card.className = 'nl-sheet-card' + (cls ? ' ' + cls : '');
    card.innerHTML = html;
    root.querySelector('[data-nl-sheet]').hidden = false;
  }
  function closeSheet() {
    root.querySelector('[data-nl-sheet]').hidden = true;
    root.querySelector('[data-nl-sheet-card]').className = 'nl-sheet-card';
  }
  function battleSheet(boss) {
    state.chance = boss ? 82 : 85;
    sheet('<p class="nl-rotate-prompt">↻ Γύρισε το κινητό οριζόντια για τη μάχη</p>' +
      '<div class="nl-battle-top"><span class="nl-triforce" aria-hidden="true">▲</span>' +
      '<strong>ΜΑΧΗ —<br>ΝΥΧΤΑ ΤΗΣ HYRULE</strong><span class="nl-battle-rupees">◆ ' + state.rupees + '</span></div>' +
      '<div class="nl-battle-landscape">' +
      '<div class="nl-battle-card nl-battle-foe"><h2 class="nl-battle-name">ΕΧΘΡΟΣ</h2>' +
      '<img class="nl-foe" src="./images/' + (boss ? 'bosses/agahnim_1' : 'enemies/moblin') + '.svg" alt="' + (boss ? 'Agahnim' : 'Moblin') + '">' +
      '<div class="nl-foe-hp"><span>ΥΓΕΙΑ: ' + (boss ? '900 / 1000' : '720 / 1000') + '</span><span class="nl-track hp"><span class="nl-fill hp" style="width:' + (boss ? 90 : 72) + '%"></span></span><b>' + (boss ? 90 : 72) + '%</b></div>' +
      '<p class="nl-note">ΕΠΙΠΕΔΟ ' + (boss ? '20 · ' : '12 · ') + (boss ? 'Agahnim, Αρχηγός' : 'Σκοτεινός Moblin') + '</p>' +
      '<span class="nl-status-chip">ΚΑΤΑΣΤΑΣΗ: ΕΤΟΙΜΟΣ</span></div>' +
      '<div class="nl-battle-card nl-battle-info"><h2 class="nl-battle-name">ΠΛΗΡΟΦΟΡΙΕΣ</h2>' +
      '<div class="nl-eyebrow">ΠΡΙΝ ΑΠΟ ΤΗΝ ΑΝΑΜΕΤΡΗΣΗ</div>' +
      '<p class="nl-chance-line">◎ ΠΙΘΑΝΟΤΗΤΑ ΝΙΚΗΣ: <span class="nl-chance" data-nl-chance>' + state.chance + '%</span></p>' +
      '<span class="nl-track"><span class="nl-fill" data-nl-chance-bar style="width:' + state.chance + '%"></span></span>' +
      '<p class="nl-note">⚡ ΣΤΡΑΤΗΓΙΚΟ ΠΛΕΟΝΕΚΤΗΜΑ: πάτα αντικείμενα μάχης κάτω από τον Link — φωτίζονται και η πιθανότητα αλλάζει αμέσως.<br>' +
      'Fairies σε μπουκάλια: ' + (boss ? 2 : 1) + ' · Rupees: ' + state.rupees + '<br>Βόμβες 6 · Βέλη 18 · Μαγεία 80/100</p>' +
      '<div class="nl-battle-badges"><span>🛡 ΑΜΥΝΑ +15</span><span>🔥 ΑΔΥΝΑΜΙΑ ΦΩΤΙΑ</span><span>✦ ΠΕΔΙΟ ΑΥΡΟΡΑ ΕΝΕΡΓΟ</span></div></div>' +
      '<div class="nl-battle-card nl-battle-link"><h2 class="nl-battle-name">LINK</h2>' +
      '<img class="nl-link" src="./gifs/linkrunningtransparent.gif" alt="Link">' +
      '<div data-nl-battle-hearts></div><small class="nl-hearts-label">ΚΑΡΔΙΕΣ</small>' +
      '<div class="nl-eyebrow">ΑΝΤΙΚΕΙΜΕΝΑ</div>' +
      '<div class="nl-tray nl-battle-items">' +
      '<button type="button" data-nl-weapon="10" aria-pressed="false">🪃 Boomerang +10%</button>' +
      '<button type="button" data-nl-weapon="15" aria-pressed="false">🏹 Τόξο +15%</button>' +
      '<button type="button" data-nl-weapon="20" aria-pressed="false">💣 Βόμβα +20%</button>' +
      '<button type="button" data-nl-weapon="20" aria-pressed="false">🐝 Golden Bee +20%</button>' +
      '<button type="button" data-nl-weapon="5" aria-pressed="false">🧚 Fairy +5%</button></div></div>' +
      '</div>' +
      '<div class="nl-battle-bottom">' +
      '<div class="nl-equip"><span>⚔<small>MASTER SWORD</small></span><span>🛡<small>RED SHIELD</small></span><span>✦<small>BLUE MAIL</small></span></div>' +
      '<div class="nl-attack-wrap"><button type="button" class="nl-btn nl-attack" data-nl="attack">⚔ ΕΠΙΘΕΣΗ (Έτοιμος!)</button>' +
      '<small>ΕΤΟΙΜΟ — ΠΑΤΗΣΤΕ ΓΙΑ ΕΠΙΘΕΣΗ</small>' +
      '<button type="button" class="nl-btn ghost nl-retreat" data-nl="retreat">ΥΠΟΧΩΡΗΣΗ / ΠΡΟΕΤΟΙΜΑΣΙΑ</button></div></div>', 'nl-battle-sheet');
    var h = '';
    for (var i = 0; i < state.maxHearts; i++) h += '<span class="nl-heart' + (i < state.hearts ? '' : ' off') + '" style="color:' + (i < state.hearts ? '#ff5d73' : '#3a3f4a') + '">♥</span>';
    root.querySelector('[data-nl-battle-hearts]').innerHTML = h;
  }
  function shopSheet() {
    sheet('<div class="nl-eyebrow">ΚΑΤΑΣΤΗΜΑ ΠΕΡΙΟΧΗΣ</div><h2 class="nl-h">Κατάστημα Kakariko</h2>' +
      '<p class="nl-note">Υπόλοιπο: <strong data-nl-shop-rupees>' + state.rupees + ' rupees</strong>. Πάτα τι θέλεις να αγοράσεις — φωτίζεται, βλέπεις τιμή και επιβεβαιώνεις. Ποτέ διπλή χρέωση.</p>' +
      '<div class="nl-grid">' +
      '<button type="button" class="nl-item" data-nl-buy="50|Κόκκινο φίλτρο"><img src="./images/items/red-potion.svg" alt=""><span>Κόκκινο φίλτρο · 50</span></button>' +
      '<button type="button" class="nl-item" data-nl-buy="30|Βέλη ×10"><img src="./images/items/arrows.svg" alt=""><span>Βέλη ×10 · 30</span></button>' +
      '<button type="button" class="nl-item" data-nl-buy="50|Βόμβες ×5"><img src="./images/items/bombs.svg" alt=""><span>Βόμβες ×5 · 50</span></button></div>' +
      '<button type="button" class="nl-btn ghost" data-nl="no-shop">ΔΕΣ ΠΕΡΙΟΧΗ ΧΩΡΙΣ ΚΑΤΑΣΤΗΜΑ</button>' +
      '<button type="button" class="nl-btn" data-nl="sheet-close">ΚΛΕΙΣΙΜΟ</button>');
  }

  toggle.addEventListener('click', function () {
    root.hidden = false; hearts();
    toggle.setAttribute('aria-expanded', 'true');
    root.querySelector('[data-nl="close"]').focus();
  });
  root.addEventListener('click', function (event) {
    var tab = event.target.closest('[data-nl-tab]');
    if (tab) {
      root.querySelectorAll('[data-nl-tab]').forEach(function (b) { b.classList.toggle('is-active', b === tab); b.setAttribute('aria-pressed', b === tab); });
      root.querySelectorAll('[data-nl-screen]').forEach(function (s) { s.classList.toggle('is-active', s.getAttribute('data-nl-screen') === tab.getAttribute('data-nl-tab')); });
      root.querySelector('.nl-main').scrollTop = 0;
      return;
    }
    var choice = event.target.closest('[data-nl-choice]');
    if (choice) {
      state.choice = choice.getAttribute('data-nl-choice');
      root.querySelectorAll('[data-nl-choice]').forEach(function (b) { b.classList.toggle('is-selected', b === choice); b.setAttribute('aria-pressed', b === choice); });
      return;
    }
    var weapon = event.target.closest('[data-nl-weapon]');
    if (weapon) {
      weapon.classList.toggle('is-selected');
      weapon.setAttribute('aria-pressed', weapon.classList.contains('is-selected'));
      var total = state.chance;
      root.querySelectorAll('[data-nl-weapon].is-selected').forEach(function (b) { total += Number(b.getAttribute('data-nl-weapon')); });
      root.querySelector('[data-nl-chance]').textContent = Math.min(99, total) + '%';
      var bar = root.querySelector('[data-nl-chance-bar]');
      if (bar) bar.style.width = Math.min(99, total) + '%';
      return;
    }
    var buy = event.target.closest('[data-nl-buy]');
    if (buy) {
      var parts = buy.getAttribute('data-nl-buy').split('|');
      var price = Number(parts[0]);
      if (state.rupees < price) { toast('Δεν φτάνουν τα rupees. Τίποτα δεν χρεώθηκε.'); return; }
      state.rupees -= price; hearts();
      var bal = root.querySelector('[data-nl-shop-rupees]');
      if (bal) bal.textContent = state.rupees + ' rupees';
      toast('Αγόρασες: ' + parts[1] + ' (−' + price + ' rupees, μόνο στην προεπισκόπηση).');
      return;
    }
    var itemBtn = event.target.closest('[data-nl-item]');
    if (itemBtn) {
      root.querySelectorAll('[data-nl-item]').forEach(function (b) { b.classList.toggle('is-selected', b === itemBtn); });
      root.querySelector('[data-nl-item-note]').textContent = itemBtn.getAttribute('data-nl-item');
      return;
    }
    var btn = event.target.closest('[data-nl]');
    if (!btn) { if (event.target.hasAttribute('data-nl-sheet')) closeSheet(); return; }
    var key = btn.getAttribute('data-nl');
    if (key === 'close') { root.hidden = true; toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); }
    else if (key === 'sheet-close') closeSheet();
    else if (key === 'confirm-choice') sheet('<div class="nl-eyebrow">ΕΠΙΒΕΒΑΙΩΣΗ ΕΠΙΛΟΓΗΣ</div><h2 class="nl-h">' + (state.choice === 'main' ? 'Κύρια αποστολή προς το κάστρο' : 'Εξερεύνηση πρώτα, έως 2.000 επιπλέον βήματα') + '</h2><p class="nl-note">Τα επιπλέον βήματα μετράνε και στα μπόνους 500 / 1.000 / 1.500 / 2.000, χωρίς διπλό μέτρημα και χωρίς χάσιμο ημέρας.</p><button type="button" class="nl-btn" data-nl="choice-yes">ΝΑΙ</button><button type="button" class="nl-btn ghost" data-nl="sheet-close">ΑΚΥΡΩΣΗ</button>');
    else if (key === 'choice-yes') { closeSheet(); toast('Η επιλογή κλείδωσε. Η ιστορία συνεχίζει αύριο με τα βήματά σου…'); }
    else if (key === 'battle') battleSheet(false);
    else if (key === 'boss') battleSheet(true);
    else if (key === 'attack') { closeSheet(); toast('✦ ΝΙΚΗ! Κέρδισες 50 rupees και προμήθειες (προεπισκόπηση).'); state.rupees += 50; hearts(); }
    else if (key === 'retreat' || key === 'prep') { closeSheet(); toast('Προετοιμασία: κάνε έξτρα βήματα και γύρνα δυνατότερος. Καμία ποινή.'); }
    else if (key === 'goto-missions') root.querySelector('[data-nl-tab="missions"]').click();
    else if (key === 'shops') shopSheet();
    else if (key === 'no-shop') sheet('<div class="nl-eyebrow">ΚΑΤΑΣΤΗΜΑΤΑ</div><h2 class="nl-h">Στην περιοχή δεν υπάρχει κάποιο κατάστημα</h2><p class="nl-note">Όταν φτάσεις σε χωριό ή πόλη, εδώ θα ανοίγει το μαγαζί της περιοχής για αγορά.</p><button type="button" class="nl-btn" data-nl="sheet-close">ΚΛΕΙΣΙΜΟ</button>');
    else if (key === 'map-toggle') {
      state.dark = !state.dark;
      root.querySelector('[data-nl-map-img]').src = state.dark ? './images/darkmap_hd.svg' : './assets/maps/zelda_map_hd.svg';
      root.querySelector('[data-nl-map-title]').textContent = state.dark ? 'Σκοτεινός χάρτης' : 'Φωτεινός χάρτης';
    }
    else if (key === 'dark-path') sheet('<div class="nl-eyebrow">ΣΚΟΤΕΙΝΟ ΜΟΝΟΠΑΤΙ</div><h2 class="nl-h">Ξεκλειδωμένο στα +500</h2><p class="nl-note">Πού πάει: στο σκοτεινό δάσος. Τι θα συναντήσεις: εχθρούς και κρυμμένο θησαυρό. Τι κερδίζεις: τυχαία αμοιβή — ποτέ canonical αντικείμενο πριν την ώρα του. Μπαίνεις μόνο όταν πατήσεις εσύ.</p><button type="button" class="nl-btn" data-nl="dark-enter">ΕΙΣΟΔΟΣ ΣΤΟ ΜΟΝΟΠΑΤΙ</button><button type="button" class="nl-btn ghost" data-nl="sheet-close">ΑΚΥΡΩΣΗ</button>');
    else if (key === 'dark-enter') { closeSheet(); toast('🎁 Βρήκες 100 rupees στο σκοτεινό μονοπάτι! (προεπισκόπηση)'); state.rupees += 100; hearts(); }
    else if (key === 'reading') sheet('<div class="nl-eyebrow">ΕΜΦΑΝΙΣΗ ΑΝΑΓΝΩΣΗΣ</div><h2 class="nl-h">Live preview</h2><p class="nl-story" data-nl-reading-preview>Η βροχή χτυπούσε απαλά τη στέγη, όταν ο Link άνοιξε τα μάτια του…</p><div class="nl-tray"><button type="button" data-nl="read-big">Μεγάλα γράμματα</button><button type="button" data-nl="read-relaxed">Άνετη απόσταση</button><button type="button" data-nl="read-reset">Επαναφορά</button></div><button type="button" class="nl-btn" data-nl="sheet-close">ΚΛΕΙΣΙΜΟ</button>');
    else if (key === 'read-big') root.querySelector('[data-nl-reading-preview]').classList.toggle('nl-big');
    else if (key === 'read-relaxed') root.querySelector('[data-nl-reading-preview]').classList.toggle('nl-relaxed');
    else if (key === 'read-reset') root.querySelector('[data-nl-reading-preview]').className = 'nl-story';
    else if (key === 'account') toast('Λογαριασμός: νέος παίκτης ή σύνδεση — στην προεπισκόπηση δεν αλλάζει τίποτα.');
    else if (key === 'steps') toast('Βήματα: Health Connect με αυτόματο συγχρονισμό κάθε 6 ώρες, κατά ελληνική ημερομηνία.');
    else if (key === 'save') toast('Αντίγραφο προόδου: εξαγωγή/εισαγωγή με backup πριν την εισαγωγή.');
    else if (key === 'navi') sheet('<div class="nl-eyebrow">ΜΙΑ ΣΥΜΒΟΥΛΗ ΑΠΟ ΤΗ NAVI</div><h2 class="nl-h">Ανακάλυψε όσα κρύβει η Hyrule</h2><p class="nl-note">Οι παράπλευρες αποστολές δίνουν χρήσιμα αντικείμενα. Δεν είναι υποχρεωτικές — η κύρια ιστορία σε περιμένει.</p><button type="button" class="nl-btn" data-nl="sheet-close">ΠΡΟΒΟΛΗ ΑΠΟΣΤΟΛΩΝ</button><button type="button" class="nl-btn ghost" data-nl="sheet-close">ΙΣΩΣ ΑΡΓΟΤΕΡΑ</button>');
    else if (key === 'admin-row') toast('ΑΔΜΙΝ: επίδειξη όλων των παραθύρων, τέρμα κάτω στις Ρυθμίσεις.');
    else if (key === 'newlook-row') toast('ΝΕΑ ΕΜΦΑΝΙΣΗ: αυτή η προεπισκόπηση. Το πραγματικό παιχνίδι μένει όπως είναι.');
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !root.hidden) {
      if (!root.querySelector('[data-nl-sheet]').hidden) closeSheet();
      else { root.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }
    }
  });
  hearts();
})();
