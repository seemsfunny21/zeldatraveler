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

test('hearts: final 20 layout from the start, red/black, invisible reserved', () => {
  const start = heartsHtml(3, 3);
  assert.equal((start.match(/zt-hearts-row/g) || []).length, 2, 'two rows');
  assert.equal(count(start, 'heart-full'), 3, 'current red');
  assert.equal(count(start, 'heart-empty'), 0, 'none lost yet');
  assert.equal(count(start, 'heart-undiscovered'), 0, 'no cracked hearts');
  assert.equal(count(start, 'heart-slot'), 17, 'invisible reserved places');
  const hurt = heartsHtml(2, 5);
  assert.equal(count(hurt, 'heart-full'), 2);
  assert.equal(count(hurt, 'heart-empty'), 3, 'unlocked but lost are black');
  assert.equal(count(hurt, 'heart-undiscovered'), 0);
  assert.equal(count(hurt, 'heart-slot'), 15);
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

test('hearts: Items keep 20 places, battle surfaces show real hearts once', () => {
  assert.match(read('js/inventory/quests-inventory.js'), /ZeldaBattleHistory\.heartsHtml/, 'items 20 places');
  for (const file of [
    'js/core/story-engine.js',
    'js/world/world-travel.js',
    'js/account/travelers.js',
    'js/features/game-modes.js'
  ]) {
    assert.match(read(file), /battleHeartsHtml/, file);
  }
  const desktop = read('desktop/app.js');
  assert.match(desktop, /\[0,10\]\.map/, 'desktop two rows of ten');
  assert.match(desktop, /'slot'/, 'desktop invisible reserved hearts');
  assert.doesNotMatch(desktop, /undiscovered/, 'desktop no cracked hearts');
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-hearts-row \.heart-undiscovered\{background:linear-gradient\(105deg/, 'crack stripe on undiscovered hearts');
});

test('battle HUD: no enemy or Link names, no second hearts row', () => {
  const js = read('js/features/game-modes.js');
  assert.doesNotMatch(js, /zt-battle-hud-name/);
  assert.doesNotMatch(js, /zt-battle-hud-hearts/);
  assert.doesNotMatch(js, /enemyName/);
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-hearts-row \.heart-slot\{width:\.92em;height:\.86em;display:inline-block;background:transparent/);
});

test('items: equipment in symmetric side columns around Link', () => {
  const js = read('js/inventory/quests-inventory.js');
  assert.match(js, /zt-hero-rail zt-hero-rail-left/, 'left rail');
  assert.match(js, /zt-hero-rail zt-hero-rail-right/, 'right rail');
  assert.match(js, /slot\("Fighter\\'s Sword"\)\+slot\("Fighter\\'s Shield"\)\+slot\("Pegasus Boots"\)\+slot\("Power Glove"\)/, 'left column order');
  assert.match(js, /slot\("Green Tunic"\)\+slot\("Magic Mirror"\)\+slot\("Zora\\'s Flippers"\)\+slot\("Moon Pearl"\)/, 'right column order');
  const left = js.indexOf('zt-hero-rail-left');
  const center = js.indexOf('zt-hero-center');
  const right = js.indexOf('zt-hero-rail-right');
  const vitals = js.indexOf('zt-hero-vitals');
  const rupees = js.indexOf('zt-hero-rupees');
  const collection = js.indexOf('zt-hero-collection');
  assert.ok(left > -1 && left < center && center < right, 'rails flank the Link centre');
  assert.ok(right < vitals && vitals < rupees && rupees < collection, 'hearts then rupees then collection below');
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-hero-equipment\{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax\(0,\.62fr\) minmax\(0,1\.5fr\) minmax\(0,\.62fr\)/);
  assert.match(css, /\.zt-hero-rail\{display:grid;grid-template-rows:repeat\(4,minmax\(0,1fr\)\);gap:6px/);
  assert.match(css, /\.zt-hero-vitals\{flex:none;margin:0;display:flex;justify-content:center\}/);
  assert.match(css, /\.zt-hero-rupees\{flex:none;margin:0;text-align:center/);
});

test('battle/items/hearts cache and health version bumped everywhere', () => {
  assert.match(read('sw.js'), /CACHE_VERSION = '20261227-chronicle-magic-3-paragraphs'/);
  assert.match(read('supabase/functions/zelda-account/index.ts'), /20261227-chronicle-magic-3-paragraphs/);
  assert.doesNotMatch(read('index.html'), /20261227-items-symmetric-sides/);
  const guide = read('docs/HOW_TO.md');
  assert.match(guide, /20 θέσεις καρδιάς σε δύο σειρές των δέκα/);
  assert.match(guide, /εξοπλισμό συμμετρικά σε πλαϊνές στήλες γύρω από τον Link/);
});
