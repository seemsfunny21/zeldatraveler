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

test('applied windows removed from ADMIN: bonus, side quest, shop gone', () => {
  const html = read('index.html');
  const panel = html.slice(html.indexOf('id="adminDemoPanel"'), html.indexOf('</main>'));
  for (const key of ['dark-path','bonus-claim','shop-buy','shop-potion']) assert.doesNotMatch(panel, new RegExp(`data-admin-demo="${key}"`), key);
  for (const key of ['side-quest','items','save-export','settings']) {
    assert.match(html, new RegExp(`data-admin-demo="${key}"`), key);
  }
  assert.match(html, /ΕΠΙΘΕΣΗ \(Έτοιμος!\)/);
});

test('demo never mutates save, steps, items or storage', () => {
  const js = read('js/interface/admin-demo.js');
  assert.doesNotMatch(js, /localStorage|sessionStorage|setItem|fetch\(|XMLHttpRequest/);
  assert.doesNotMatch(js, /zeldaGuest|gameState|saveGame|addSteps|grantItem/);
  assert.doesNotMatch(js, /demoRupees|bonus-claim|shop-buy/);
  assert.match(js, /τίποτα δεν άλλαξε|Τίποτα δεν αλλάζει/);
});

test('demo assets are wired with unified cache version and offline shell', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  const loader = read('js/interface/style-preview.js');
  assert.match(loader, /css\/components\/admin-demo\.css\?v=20261214-map-fog-bonus-sidequests/);
  assert.match(loader, /js\/interface\/admin-demo\.js\?v=20261214-map-fog-bonus-sidequests/);
  assert.match(sw, /CACHE_VERSION = '20261214-map-fog-bonus-sidequests'/);
  assert.match(sw, /admin-demo\.css/);
  assert.match(sw, /admin-demo\.js/);
});

test('admin shows exact user windows with example data everywhere', () => {
  const html = read('index.html');
  const panel = html.slice(html.indexOf('id="adminDemoPanel"'), html.indexOf('</main>'));
  for (const w of ['items','settings','popups','menu-sample']) {
    assert.match(panel, new RegExp(`data-admin-window="${w}"`), w);
  }
  // Applied windows leave ADMIN: intro/chronicle/choice-confirm/navigation removed, rest renumbered 1-7.
  assert.doesNotMatch(panel, /data-admin-window="(intro|chronicle|choice-confirm|navigation|map|daily-bonus|side-quest|shop)"/);
  assert.doesNotMatch(panel, /Κόστος, ανταμοιβή και προαπαιτούμενα φαίνονται πριν ξεκινήσει/);
  for (const label of ['1 · ΑΝΤΙΚΕΙΜΕΝΑ','2 · ΡΥΘΜΙΣΕΙΣ','3 · POP-UP','4 · ΔΕΙΓΜΑ ΝΕΟΥ ΜΕΝΟΥ']) {
    assert.ok(panel.includes(label), label);
  }
  // Battle windows carry real information, not just a mention of it.
  for (const text of ['images/items/master-sword.svg','ΑΝΤΙΓΡΑΦΟ ΠΡΟΟΔΟΥ','ΕΜΦΑΝΙΣΗ &amp; ΑΝΕΣΗ ΑΝΑΓΝΩΣΗΣ','ΜΙΑ ΣΥΜΒΟΥΛΗ ΑΠΟ ΤΗ NAVI']) {
    assert.ok(panel.includes(text), text);
  }
  for (const key of ['choice-yes','choice-cancel','item-locked','save-import','popup-later']) {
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
  // Overlay στο body (όχι panel): αλλιώς fixed = σχετικό με container Ρυθμίσεων.
  assert.match(js, /document\.body\.appendChild\(overlay\)/);
  assert.doesNotMatch(js, /panel\.appendChild\(overlay\)/);
});

test('battle removed from ADMIN, faithful design applied to real battles everywhere', () => {
  const html = read('index.html');
  const panel = html.slice(html.indexOf('id="adminDemoPanel"'), html.indexOf('</main>'));
  assert.doesNotMatch(panel, /data-admin-window="(enemy-battle|boss-battle|missions-boss)"/);
  assert.doesNotMatch(html, /admin-faithful-battle/);
  const css = read('css/core/style.css');
  assert.match(css, /Πραγματική μάχη παντού: πιστό design/);
  assert.match(css, /#travelEncounterCard,#bossEncounterPopup,#bossPanel\{/);
  assert.match(css, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css, /#travelFightBtn,#bossPopupFightBtn,#bossFightBtn\{/);
  // Portrait: real battle popups rotate 90deg symmetrically, phone stays vertical.
  assert.match(css, /@media \(orientation:portrait\)\{[\s\S]*?\.enemy-popup#travelEncounterCard\[open\],\.enemy-popup#bossEncounterPopup\[open\]\{[\s\S]*?width:calc\(100dvh - 16px\);height:calc\(100dvw - 16px\);[\s\S]*?transform:translate\(-50%,-50%\) rotate\(90deg\)/);
});

test('real battle Link uses battle-stance image everywhere', () => {
  const html = read('index.html');
  assert.equal((html.match(/images\/link-battle\.svg/g) || []).length, 3);
});
