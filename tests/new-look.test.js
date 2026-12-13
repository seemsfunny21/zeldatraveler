const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('ΝΕΑ ΕΜΦΑΝΙΣΗ button sits directly below ΑΔΜΙΝ in Settings', () => {
  const html = read('index.html');
  const admin = html.indexOf('id="adminDemoToggle"');
  const look = html.indexOf('id="newLookToggle"');
  const panel = html.indexOf('id="adminDemoPanel"');
  assert.ok(admin > -1 && look > admin && panel > look);
  assert.match(html, />✦ ΝΕΑ ΕΜΦΑΝΙΣΗ<\/button>/);
});

test('new look preview covers every game function with virtual data', () => {
  const js = read('js/interface/new-look.js');
  for (const screen of ['chronicle', 'map', 'items', 'missions', 'settings']) {
    assert.match(js, new RegExp(`data-nl-screen="${screen}"`), screen);
    assert.match(js, new RegExp(`navBtn\\('${screen}'`), screen);
  }
  for (const text of [
    'ΠΡΟΕΠΙΛΕΓΜΕΝΗ', 'ΕΩΣ 2.000 ΕΠΙΠΛΕΟΝ ΒΗΜΑΤΑ', 'ΕΠΙΒΕΒΑΙΩΣΗ ΕΠΙΛΟΓΗΣ',
    'ΠΡΙΝ ΑΠΟ ΤΗΝ ΑΝΑΜΕΤΡΗΣΗ', 'ΕΠΙΘΕΣΗ (Έτοιμος!)', 'ΥΠΟΧΩΡΗΣΗ',
    'Φωτεινός χάρτης', 'Σκοτεινός χάρτης', 'Ομίχλη πολέμου',
    'ΚΑΤΑΣΤΗΜΑΤΑ ΠΕΡΙΟΧΗΣ', 'Στην περιοχή δεν υπάρχει κάποιο κατάστημα',
    'ΣΚΟΤΕΙΝΟ ΜΟΝΟΠΑΤΙ', 'ΕΙΣΟΔΟΣ ΣΤΟ ΜΟΝΟΠΑΤΙ',
    'Πρόοδος περιπέτειας', '84.500 / 360.000', 'Έξτρα βήματα ημέρας',
    'Master Sword', 'Golden Bee', 'Flippers',
    'ΚΥΡΙΑ ΑΠΟΣΤΟΛΗ', 'SIDE QUEST', 'ΠΡΟΗΓΟΥΜΕΝΑ ΚΕΦΑΛΑΙΑ',
    'Εμφάνιση ανάγνωσης', 'Live preview', 'Λογαριασμός',
    'Health Connect', 'Αντίγραφο προόδου', 'NAVI', 'ΑΔΜΙΝ', 'ΝΕΑ ΕΜΦΑΝΙΣΗ',
    'Κίνητρο συνέπειας (τελευταία εβδομάδα)'
  ]) assert.ok(js.includes(text), text);
});

test('new look never touches real save, steps, items or network', () => {
  const js = read('js/interface/new-look.js');
  assert.doesNotMatch(js, /localStorage|sessionStorage|setItem|fetch\(|XMLHttpRequest/);
  assert.doesNotMatch(js, /zeldaGuest|gameState|saveGame|addSteps|grantItem/);
  assert.match(js, /προεπισκόπηση/);
});

test('new look design is scoped and wired with unified cache + offline shell', () => {
  const css = read('css/components/new-look.css');
  assert.match(css, /\.nl-root\{/);
  assert.match(css, /prefers-reduced-motion/);
  const loader = read('js/interface/style-preview.js');
  assert.match(loader, /css\/components\/new-look\.css\?v=20261213-new-look/);
  assert.match(loader, /js\/interface\/new-look\.js\?v=20261213-new-look/);
  const sw = read('sw.js');
  assert.match(sw, /CACHE_VERSION = '20261213-new-look'/);
  assert.match(sw, /new-look\.css/);
  assert.match(sw, /new-look\.js/);
});
