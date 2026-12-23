const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('Settings has production categories plus Admin and no legacy demo controls', () => {
  const html = read('index.html');
  const start = html.indexOf('id="tab-settings"');
  const end = html.indexOf('</main>', start);
  assert.ok(start > -1 && end > start);
  const settings = html.slice(start, end);
  for (const category of ['account', 'difficulty', 'steps', 'save', 'battles', 'travelers', 'reading', 'estimate', 'admin', 'guide']) {
    assert.match(settings, new RegExp('data-settings-open="' + category + '"'));
  }
  assert.equal((settings.match(/data-settings-open=/g) || []).length, 10);
  for (const dialog of ['ztSettingsAccountDialog', 'ztSettingsDifficultyDialog', 'ztSettingsStepsDialog', 'ztSettingsSaveDialog', 'ztSettingsBattleHistoryDialog', 'ztSettingsTravelersDialog', 'ztSettingsReadingDialog', 'ztSettingsStepFormulaDialog', 'ztSettingsAdminDialog', 'ztSettingsGuideDialog']) {
    assert.match(html, new RegExp('id="' + dialog + '"'));
  }
  assert.doesNotMatch(html, /id="adminDemoToggle"|id="newLookToggle"/);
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
    'Πρόοδος περιπέτειας', '36.000 / 852.000', 'ΗΜΕΡΑ 3 / 71', 'Έξτρα βήματα ημέρας',
    'Master Sword', 'Golden Bee', 'Flippers',
    'ΚΥΡΙΑ ΑΠΟΣΤΟΛΗ', 'SIDE QUEST', 'ΠΡΟΗΓΟΥΜΕΝΑ ΚΕΦΑΛΑΙΑ',
    'Εμφάνιση ανάγνωσης', 'Live preview', 'Λογαριασμός',
    'Health Connect', 'Αντίγραφο προόδου', 'ΑΔΜΙΝ', 'ΝΕΑ ΕΜΦΑΝΙΣΗ',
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
  const sw = read('sw.js');
  const cacheVersion = sw.match(/CACHE_VERSION = '([^']+)'/);
  assert.ok(cacheVersion);
  assert.ok(loader.includes("document.querySelector('script[src*=\"style-preview.js\"]')"));
  assert.ok(loader.includes("shellScript.src.match(/[?&]v=([^&]+)/)"));
  assert.ok(loader.includes("new-look.css' + versionSuffix"));
  assert.ok(loader.includes("new-look.js' + versionSuffix"));
  assert.match(cacheVersion[1], /^\d{8}-[a-z0-9-]+$/);
  assert.match(sw, /new-look\.css/);
  assert.match(sw, /new-look\.js/);
});

test('new look battle horizontal in portrait: rotate90, symmetric margins, equal columns', () => {
  const js = read('js/interface/new-look.js');
  const css = read('css/components/new-look.css');
  assert.doesNotMatch(js, /Γύρισε το κινητό/);
  assert.match(js, /nl-battle-landscape/);
  const foe = js.indexOf('nl-battle-foe');
  const info = js.indexOf('nl-battle-info');
  const link = js.indexOf('nl-battle-link');
  assert.ok(foe > -1 && info > foe && link > info, 'enemy left, info middle, Link right');
  assert.ok(js.indexOf('data-nl-battle-hearts') > js.indexOf('alt="Link"'), 'hearts under Link like mockup');
  assert.ok(js.indexOf('nl-battle-items') > js.indexOf('alt="Link"'), 'battle items below Link');
  assert.match(css, /@media \(orientation:landscape\)\{[\s\S]*?\.nl-battle-sheet/);
  assert.match(css, /@media \(orientation:portrait\)\{[\s\S]*?\.nl-sheet-card\.nl-battle-sheet\{position:fixed;left:50%;top:50%;box-sizing:border-box;width:calc\(100dvh - 16px\);height:calc\(100dvw - 16px\);[\s\S]*?transform:translate\(-50%,-50%\) rotate\(90deg\)/);
  assert.match(css, /\.nl-battle-sheet \.nl-battle-landscape\{flex:1 1 auto;min-height:0;grid-template-columns:repeat\(3,minmax\(0,1fr\)\);gap:8px/);
  assert.match(css, /\.nl-battle-landscape\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1\.15fr\) minmax\(0,\.85fr\)/);
  assert.match(css, /\.nl-battle-landscape\{grid-template-columns:minmax\(0,1fr\) minmax\(0,1\.2fr\) minmax\(0,\.95fr\)/);
});

test('new look story: large narration, comfortable reading, choices at the end', () => {
  const js = read('js/interface/new-look.js');
  const css = read('css/components/new-look.css');
  const story = js.match(/<div class="nl-story" data-nl-story>([\s\S]*?)<\/div>' \+/);
  assert.ok(story, 'story block');
  const paragraphs = (story[1].match(/<p>/g) || []).length;
  assert.ok(paragraphs >= 4, 'multi-paragraph narration');
  const words = story[1].replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  assert.ok(words >= 220, `large narration (${words} words)`);
  assert.ok(js.indexOf('data-nl-story') < js.indexOf('data-nl-choice="main"'), 'choices after narration');
  assert.match(css, /\.nl-story\{[^}]*line-height:1\.85/);
  assert.match(css, /\.nl-story p\{margin:0 0 1\.05em\}/);
  assert.match(css, /\.nl-main\{flex:1;overflow-y:auto/);
});

test('new look is faithful to user mockups: banner, plaque, map side cards, battle cards, gold pill nav', () => {
  const js = read('js/interface/new-look.js');
  const css = read('css/components/new-look.css');
  for (const text of [
    'ΚΕΦΑΛΑΙΟ 01 — ΝΥΧΤΑ ΤΗΣ HYRULE', 'nl-plaque">ΑΦΗΓΗΣΗ', 'ΕΠΙΛΟΓΗ ΠΡΟΟΔΟΥ:',
    'nl-choice-icon', 'nl-stats', 'ΧΑΡΤΗΣ ΤΗΣ HYRULE — ΝΥΧΤΑ ΤΗΣ HYRULE',
    'Ομίχλη Πολέμου · Νύχτα με Βόρειο Σέλας', 'nl-map-cards', 'BONUS ΠΡΟΟΔΟΣ',
    'ΜΑΧΗ —', 'nl-battle-card nl-battle-foe', 'ΠΛΗΡΟΦΟΡΙΕΣ', 'ΥΓΕΙΑ:',
    'ΠΙΘΑΝΟΤΗΤΑ ΝΙΚΗΣ:', 'nl-battle-bottom', 'nl-equip', 'ΕΤΟΙΜΟ — ΠΑΤΗΣΤΕ ΓΙΑ ΕΠΙΘΕΣΗ'
  ]) assert.ok(js.includes(text), text);
  assert.match(css, /\.nl-nav\{[^}]*border-radius:999px[^}]*linear-gradient\(180deg,#ffeeb8/);
  assert.match(css, /\.nl-aurora-b\{/);
  assert.match(css, /\.nl-map-cards\{position:absolute;top:\.7rem;right:\.7rem/);
  assert.match(css, /\.nl-battle-bottom\{display:grid/);
  assert.match(css, /\.nl-plaque\{position:absolute/);
});

test('new look battle Link uses battle-stance image like enemies', () => {
  const js = read('js/interface/new-look.js');
  assert.ok(js.includes('./images/link-battle.svg'));
  assert.ok(!js.includes('linkrunningtransparent'));
});
