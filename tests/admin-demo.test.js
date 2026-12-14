const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('ΑΔΜΙΝ button is at the very bottom of Settings with demo panel', () => {
  const html = read('index.html');
  const settings = html.indexOf('id="tab-settings"');
  const note = html.indexOf('id="personalUseNote"');
  const toggle = html.indexOf('id="adminDemoToggle"');
  const panel = html.indexOf('id="adminDemoPanel"');
  const end = html.indexOf('</main>', settings);
  assert.ok(settings > -1 && note > settings && toggle > note && panel > toggle && panel < end);
  assert.match(html, />ΑΔΜΙΝ<\/button>/);
  assert.match(html.slice(panel, end), /<\/section>\s*<\/div>\s*$/);
});

test('demo covers choices, battle, boss, dark path, bonus, side quest, shop, map, items, save, settings, nav', () => {
  const html = read('index.html');
  for (const key of ['choice-recommended','choice-alternative','battle-attack','battle-prep','dark-path','bonus-claim','side-quest','shop-buy','map-fog','items','save-export','settings','nav']) {
    assert.match(html, new RegExp(`data-admin-demo="${key}"`), key);
  }
  assert.match(html, /images\/enemies\/moblin\.svg/);
  assert.match(html, /images\/bosses\/ganon\.svg/);
  assert.match(html, /ΕΠΙΘΕΣΗ \(Έτοιμος!\)/);
});

test('demo never mutates save, steps, items or storage', () => {
  const js = read('js/interface/admin-demo.js');
  assert.doesNotMatch(js, /localStorage|sessionStorage|setItem|fetch\(|XMLHttpRequest/);
  assert.doesNotMatch(js, /zeldaGuest|gameState|saveGame|addSteps|grantItem/);
  assert.match(js, /demoRupees/);
  assert.match(js, /τίποτα δεν άλλαξε στο πραγματικό save/);
});

test('demo assets are wired with unified cache version and offline shell', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  const loader = read('js/interface/style-preview.js');
  assert.match(loader, /css\/components\/admin-demo\.css\?v=20261214-link-battle/);
  assert.match(loader, /js\/interface\/admin-demo\.js\?v=20261214-link-battle/);
  assert.match(sw, /CACHE_VERSION = '20261214-link-battle'/);
  assert.match(sw, /admin-demo\.css/);
  assert.match(sw, /admin-demo\.js/);
});

test('admin shows exact user windows with example data everywhere', () => {
  const html = read('index.html');
  const panel = html.slice(html.indexOf('id="adminDemoPanel"'), html.indexOf('</main>'));
  for (const w of ['intro','chronicle','choice-confirm','enemy-battle','boss-battle','missions-boss','daily-bonus','side-quest','shop','map','items','settings','popups','navigation']) {
    assert.match(panel, new RegExp(`data-admin-window="${w}"`), w);
  }
  // Battle windows carry real information, not just a mention of it.
  for (const text of ['ΠΙΘΑΝΟΤΗΤΑ ΝΙΚΗΣ: <strong data-admin-battle-chance="85">85%</strong>','heart-empty','Fairies σε μπουκάλια: <strong>1</strong>','🪙 320','Βόμβες 6 · Βέλη 18 · Μαγεία 80/100','ΠΙΘΑΝΟΤΗΤΑ ΝΙΚΗΣ: <strong data-admin-battle-chance="82">82%</strong>','Master Sword · Red Shield · Blue Mail · Silver Arrows','88%','ΕΞΤΡΑ ΒΗΜΑΤΑ ΗΜΕΡΑΣ','1.250 / 2.000','ΕΙΣΟΔΟΣ ΣΤΟ ΜΟΝΟΠΑΤΙ','ΚΟΣΤΟΣ: ΕΩΣ 2.000 ΕΠΙΠΛΕΟΝ ΒΗΜΑΤΑ','ΕΠΙΒΕΒΑΙΩΣΗ ΑΓΟΡΑΣ · 100 Rupees','84.500 / 360.000','3.250 / 5.000','zelda_map_hd.svg','images/items/master-sword.svg','ΑΝΤΙΓΡΑΦΟ ΠΡΟΟΔΟΥ','ΕΜΦΑΝΙΣΗ &amp; ΑΝΕΣΗ ΑΝΑΓΝΩΣΗΣ','ΜΙΑ ΣΥΜΒΟΥΛΗ ΑΠΟ ΤΗ NAVI','Η Hyrule ετοιμάζεται για την περιπέτεια...']) {
    assert.ok(panel.includes(text), text);
  }
  for (const key of ['intro','choice-yes','choice-cancel','battle-bomb','battle-arrow','battle-bee','battle-magic','battle-retreat','boss-attack','shop-potion','map-toggle','item-locked','save-import','popup-later']) {
    assert.match(panel, new RegExp(`data-admin-demo="${key}"`), key);
  }
});

test('real battle cards show name, chance, hearts, fairies, rupees, supplies', () => {
  const html = read('index.html');
  for (const id of ['travelEncounterName','travelEncounterChance','travelEncounterHearts','travelEncounterFairies','travelEncounterRupees','travelEncounterSupplies','bossPopupRupees','bossPopupItems']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  const travel = read('js/world/world-travel.js');
  assert.match(travel, /travelEncounterChance/);
  assert.match(travel, /♥/);
  const story = read('js/core/story-engine.js');
  assert.match(story, /bossPopupRupees/);
  assert.match(story, /bossPopupItems/);
});

test('admin windows open as full-screen popups at real phone size', () => {
  const js = read('js/interface/admin-demo.js');
  const css = read('css/components/admin-demo.css');
  const html = read('index.html');
  assert.match(html, /pop-up πλήρους οθόνης, στο πραγματικό μέγεθος/);
  assert.match(js, /admin-window-list/);
  assert.match(js, /admin-popup-overlay/);
  assert.match(js, /aria-modal/);
  assert.doesNotMatch(js, /Γύρισε το κινητό/);
  assert.match(js, /Escape/);
  assert.match(css, /\.admin-popup-overlay\{position:fixed;inset:0/);
  assert.match(css, /100dvh/);
  assert.match(css, /@media \(orientation:portrait\)\{[\s\S]*?\.admin-popup-overlay\.is-battle \.admin-popup-stage\{position:fixed;left:50%;top:50%;box-sizing:border-box;width:calc\(100dvh - 16px\);height:calc\(100dvw - 16px\);[\s\S]*?transform:translate\(-50%,-50%\) rotate\(90deg\)/);
  assert.match(css, /\.admin-battle-cards\{flex:1 1 auto;min-height:0;grid-template-columns:repeat\(3,minmax\(0,1fr\)\);gap:8px/);
  // Overlay στο body (όχι panel): αλλιώς fixed = σχετικό με container Ρυθμίσεων.
  assert.match(js, /document\.body\.appendChild\(overlay\)/);
  assert.doesNotMatch(js, /panel\.appendChild\(overlay\)/);
  // Flex ύψος: frame/battle γεμίζουν, label/note κρυμμένα, ΕΠΙΘΕΣΗ ορατή.
  assert.match(css, /\.admin-popup-overlay\.is-battle \.admin-window-frame\{flex:1 1 auto;min-height:0;display:flex/);
  assert.match(css, /\.admin-popup-overlay\.is-battle \.admin-window-label,\.admin-popup-overlay\.is-battle \.admin-window-note\{display:none\}/);
  assert.match(css, /\.admin-popup-overlay\.is-battle \.admin-faithful-battle\{[^}]*flex:1 1 auto;min-height:0/);
});

test('ADMIN enemy/boss battles use faithful mockup design, real battle untouched', () => {
  const html = read('index.html');
  const css = read('css/components/admin-demo.css');
  assert.equal((html.match(/admin-faithful-battle/g) || []).length, 2);
  for (const text of ['ΜΑΧΗ —', 'ΝΥΧΤΑ ΤΗΣ HYRULE', 'admin-battle-cards', 'ΠΛΗΡΟΦΟΡΙΕΣ',
    'ΠΙΘΑΝΟΤΗΤΑ ΝΙΚΗΣ:', 'ΥΓΕΙΑ:', 'admin-battle-bottom', 'admin-equip',
    'ΕΤΟΙΜΟ — ΠΑΤΗΣΤΕ ΓΙΑ ΕΠΙΘΕΣΗ', 'data-admin-chance-bar'])
    assert.ok(html.includes(text), text);
  assert.match(css, /\.admin-battle-cards\{display:grid!important;grid-template-columns:minmax\(0,1fr\) minmax\(0,1\.2fr\) minmax\(0,\.95fr\)/);
  assert.match(css, /\.admin-battle-bottom\{display:grid!important/);
});

test('ADMIN battle Link uses battle-stance image, real battle keeps gif', () => {
  const html = read('index.html');
  assert.equal((html.match(/images\/link-battle\.svg/g) || []).length, 2);
});
