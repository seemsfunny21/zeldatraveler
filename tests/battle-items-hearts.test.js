const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
// Load only the marked battle-history helper (the rest of the file is
// browser code); it exports heartsHtml for exactly this check.
const helperSource = read('js/core/activity-steps.js')
  .split('// BATTLE-HISTORY-HELPER-START')[1]
  .split('// BATTLE-HISTORY-HELPER-END')[0];
const helperModule = { exports: {} };
new Function('module', 'exports', helperSource)(helperModule, helperModule.exports);
const { heartsHtml } = helperModule.exports;

const count = (html, cls) => (html.match(new RegExp('class="' + cls + '"', 'g')) || []).length;

test('hearts: final 20 layout from the start, red/black/cracked', () => {
  const start = heartsHtml(3, 3);
  assert.equal((start.match(/zt-hearts-row/g) || []).length, 2, 'two rows');
  assert.equal(count(start, 'heart-full'), 3, 'current red');
  assert.equal(count(start, 'heart-empty'), 0, 'none lost yet');
  assert.equal(count(start, 'heart-undiscovered'), 17, 'not found yet cracked');
  const hurt = heartsHtml(2, 5);
  assert.equal(count(hurt, 'heart-full'), 2);
  assert.equal(count(hurt, 'heart-empty'), 3, 'unlocked but lost are black');
  assert.equal(count(hurt, 'heart-undiscovered'), 15);
  const full = heartsHtml(20, 20);
  assert.equal(count(full, 'heart-full'), 20);
  assert.equal(count(full, 'heart-undiscovered'), 0);
  // Each row always holds exactly ten hearts, whatever the progress.
  for (const html of [start, hurt, full]) {
    for (const row of html.split('zt-hearts-row').slice(1)) {
      assert.equal((row.match(/♥/g) || []).length, 10);
    }
  }
});

test('hearts: every own-heart surface uses the shared final layout', () => {
  for (const file of [
    'js/inventory/quests-inventory.js',
    'js/core/story-engine.js',
    'js/world/world-travel.js',
    'js/account/travelers.js',
    'js/features/game-modes.js'
  ]) {
    assert.match(read(file), /ZeldaBattleHistory\.heartsHtml/, file);
  }
  const desktop = read('desktop/app.js');
  assert.match(desktop, /\[0,10\]\.map/, 'desktop two rows of ten');
  assert.match(desktop, /undiscovered/, 'desktop cracked hearts');
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-hearts-row \.heart-undiscovered\{background:linear-gradient\(105deg/, 'crack stripe on undiscovered hearts');
});

test('battle HUD: enemy and Link names have no black frame', () => {
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-battle-hud-side\{background:transparent!important;border:0!important/);
  assert.match(css, /\.zt-battle-hud-name\{text-shadow:/, 'names stay readable without the frame');
});

test('items: equipment boxes in two rows below Link', () => {
  const js = read('js/inventory/quests-inventory.js');
  assert.doesNotMatch(js, /zt-hero-rail/, 'side rails gone');
  const center = js.indexOf('zt-hero-center');
  const equipment = js.indexOf('zt-hero-equipment');
  assert.ok(center > -1 && equipment > center, 'equipment renders below the Link centre');
  assert.match(js, /slot\("Fighter\\'s Sword"\)\+slot\("Fighter\\'s Shield"\)\+slot\("Green Tunic"\)\+slot\("Magic Mirror"\)\+/);
  assert.match(js, /slot\("Pegasus Boots"\)\+slot\("Power Glove"\)/);
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-hero-equipment\{flex:none;display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\);grid-template-rows:repeat\(2,minmax\(0,1fr\)\)/);
});

test('battle/items/hearts cache and health version bumped everywhere', () => {
  assert.match(read('sw.js'), /CACHE_VERSION = '20261227-battle-items-hearts'/);
  assert.match(read('supabase/functions/zelda-account/index.ts'), /20261227-battle-items-hearts/);
  assert.doesNotMatch(read('index.html'), /20261227-animated-battles/);
  const guide = read('docs/HOW_TO.md');
  assert.match(guide, /20 θέσεις καρδιάς σε δύο σειρές των δέκα/);
  assert.match(guide, /εξοπλισμό σε δύο σειρές κάτω από τον Link/);
});
