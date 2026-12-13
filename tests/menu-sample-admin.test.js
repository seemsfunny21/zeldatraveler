const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('menu sample exists only as ADMIN window 15 with clear sample banner', () => {
  const html = read('index.html');
  const panel = html.slice(html.indexOf('id="adminDemoPanel"'), html.indexOf('</main>'));
  assert.match(panel, /data-admin-window="menu-sample"/);
  assert.match(panel, /15 · ΔΕΙΓΜΑ ΝΕΟΥ ΜΕΝΟΥ/);
  assert.match(panel, /ΔΕΙΓΜΑ ΜΟΝΟ — δεν αλλάζει το πραγματικό παιχνίδι/);
  assert.match(panel, /Χρονικό και Αντικείμενα μένουν όπως είναι/);
  // Sample lives inside the ADMIN panel, after the navigation window.
  assert.ok(panel.indexOf('data-admin-window="navigation"') < panel.indexOf('data-admin-window="menu-sample"'));
});

test('sample bottom menu: 5 sections in spec order, icon + one word, active gold', () => {
  const html = read('index.html');
  const sample = html.slice(html.indexOf('data-admin-window="menu-sample"'), html.indexOf('</main>'));
  const tabs = [...sample.matchAll(/data-menu-sample-tab="(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(tabs, ['chronicle', 'map', 'items', 'missions', 'settings']);
  for (const label of ['Χρονικό', 'Χάρτης', 'Αντικείμενα', 'Αποστολές', 'Ρυθμίσεις']) {
    assert.ok(sample.includes(`<span>${label}</span>`), label);
  }
  assert.match(sample, /menu-sample-nav-btn is-active" data-menu-sample-tab="chronicle" aria-pressed="true"/);
  const screens = [...sample.matchAll(/data-menu-sample-screen="(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(screens, ['chronicle', 'map', 'items', 'missions', 'settings']);
  const css = read('css/components/admin-demo.css');
  assert.match(css, /\.menu-sample-nav-btn\{[^}]*opacity:\.45/);
  assert.match(css, /\.menu-sample-nav-btn\.is-active\{[^}]*color:#ffd859[^}]*box-shadow/);
});

test('sample status bar and one-main-thing screens', () => {
  const html = read('index.html');
  const sample = html.slice(html.indexOf('data-admin-window="menu-sample"'), html.indexOf('</main>'));
  assert.match(sample, /menu-sample-status/);
  assert.match(sample, /heart-empty/);
  assert.match(sample, /🪙 320/);
  assert.match(sample, /ΗΜΕΡΑ 3\.250 \/ 5\.000/);
  assert.match(sample, /menu-sample-choice is-selected" data-menu-sample-choice aria-pressed="true"/);
  assert.match(sample, /data-menu-sample-map-toggle/);
  // Exact map spec: 20 hearts top-left, rupees middle, title line, two boxes,
  // progress frames, 4 extra-step rewards, equipment upgrades at the very bottom.
  const mapScreen = sample.slice(sample.indexOf('data-menu-sample-screen="map"'), sample.indexOf('data-menu-sample-screen="items"'));
  assert.equal([...mapScreen.matchAll(/heart-(full|empty)/g)].length, 20);
  assert.match(mapScreen, /menu-sample-hearts20/);
  assert.match(mapScreen, /menu-sample-map-rupees/);
  assert.match(mapScreen, />Φωτεινός χάρτης<\/button>/);
  assert.doesNotMatch(mapScreen, /μετακινείται|πατήστε μια τοποθεσία|Φως \/ Σκοτάδι/);
  assert.match(mapScreen, /data-menu-sample-shops/);
  assert.match(mapScreen, /Δεν υπάρχει κάποιο κατάστημα στην περιοχή που βρίσκεσαι/);
  assert.match(mapScreen, /data-menu-sample-dark/);
  assert.match(mapScreen, /Τι θα συναντήσεις/);
  assert.match(mapScreen, /Τι θα κερδίσεις/);
  for (const frame of ['ΠΡΟΟΔΟΣ ΠΕΡΙΠΕΤΕΙΑΣ', 'ΠΡΟΟΔΟΣ ΗΜΕΡΑΣ', 'ΕΞΤΡΑ ΒΗΜΑΤΑ', 'ΑΝΑΒΑΘΜΙΣΕΙΣ ΕΞΟΠΛΙΣΜΟΥ']) assert.ok(mapScreen.includes(frame), frame);
  assert.ok(mapScreen.indexOf('ΕΞΤΡΑ ΒΗΜΑΤΑ') < mapScreen.indexOf('ΑΝΑΒΑΘΜΙΣΕΙΣ ΕΞΟΠΛΙΣΜΟΥ'));
  assert.equal([...mapScreen.matchAll(/menu-sample-rewards[\s\S]*?<b>/g)].length >= 1, true);
  for (const reward of ['500', '1.000', '1.500', '2.000']) assert.ok(mapScreen.includes(`<b>${reward}</b>`), reward);
  assert.match(mapScreen, /Για τα σημερινά 1\.000 έξτρα βήματα κέρδισες/);
  // Collectibles row under the 20 hearts: arrows, bombs and everything collectible.
  assert.match(mapScreen, /menu-sample-collectibles/);
  assert.ok(mapScreen.indexOf('menu-sample-hearts20') < mapScreen.indexOf('menu-sample-collectibles'));
  assert.ok(mapScreen.indexOf('menu-sample-collectibles') < mapScreen.indexOf('menu-sample-map-title'));
  for (const c of ['Βέλη <b>18/30</b>', 'Βόμβες <b>6/20</b>', 'Μαγεία <b>80/100</b>', 'Μπουκάλια <b>2/4</b>', 'Fairies <b>1</b>', 'Κλειδιά <b>1</b>']) assert.ok(mapScreen.includes(c), c);
  assert.equal([...sample.matchAll(/data-menu-sample-item=/g)].length, 6);
  assert.match(sample, /ΚΥΡΙΑ ΑΠΟΣΤΟΛΗ/);
  assert.match(sample, /menu-sample-row is-admin/);
  // User clarification: only Map (compact) and Settings (prettier) change.
  assert.match(sample, /ΜΕΝΕΙ ΟΠΩΣ ΕΙΝΑΙ · ΜΟΝΟ ΑΦΗΓΗΣΗ/);
  assert.match(sample, /ΠΡΟΗΓΟΥΜΕΝΑ ΚΕΦΑΛΑΙΑ/);
  // Side quests are information cards only: no action buttons in Missions sample.
  const missions = sample.slice(sample.indexOf('data-menu-sample-screen="missions"'), sample.indexOf('data-menu-sample-screen="settings"'));
  assert.match(missions, /ΚΑΡΤΕΣ ΠΛΗΡΟΦΟΡΙΑΣ/);
  for (const status of ['ΟΛΟΚΛΗΡΩΜΕΝΗ', 'ΔΙΑΘΕΣΙΜΗ', 'ΚΛΕΙΔΩΜΕΝΗ']) assert.ok(missions.includes(status), status);
  assert.match(missions, /Τι είναι:/);
  assert.match(missions, /Πού:/);
  assert.match(missions, /Κέρδος:/);
  assert.doesNotMatch(missions, /<button/);
  assert.match(missions, /Οι ενέργειες γίνονται αλλού: επιλογή στο Χρονικό/);
  assert.match(missions, /Καταστήματα, Σκοτεινό μονοπάτι και έξτρα βήματα στον Χάρτη/);
  assert.match(sample, /ΑΛΛΑΖΕΙ · ΠΙΟ COMPACT/);
  assert.doesNotMatch(sample, /menu-sample-location/);
  assert.match(sample, /ΑΛΛΑΖΟΥΝ · ΠΙΟ ΟΜΟΡΦΕΣ/);
  for (const group of ['ΑΝΑΓΝΩΣΗ', 'ΠΑΙΧΝΙΔΙ', 'ΛΟΓΑΡΙΑΣΜΟΣ']) assert.ok(sample.includes(group), group);
});

test('sample interaction is demo-only and real game menu is unchanged', () => {
  const js = read('js/interface/admin-demo.js');
  assert.match(js, /data-menu-sample-tab/);
  assert.match(js, /Τίποτα δεν άλλαξε στο πραγματικό παιχνίδι/);
  assert.doesNotMatch(js, /localStorage|sessionStorage|setItem|fetch\(/);
  const html = read('index.html');
  // Real bottom navigation keeps its five data-tab buttons in spec order.
  const realNav = html.slice(html.indexOf('PINNED BOTTOM NAVIGATION'));
  const realTabs = [...realNav.matchAll(/class="nav-btn[^"]*" data-tab="(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(realTabs.slice(0, 5), ['chronicle', 'map', 'items', 'missions', 'settings']);
  assert.doesNotMatch(realNav, /data-menu-sample/);
});
