const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('animated battles: module ships inside an existing precached script', () => {
  const html = read('index.html');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(m => m[1]);
  assert.equal(scripts.length, 20, 'CI script count unchanged');
  assert.ok(scripts.some(src => src.startsWith('./js/features/game-modes.js?v=20270101-battle-options-chronicle')));
  const sw = read('sw.js');
  assert.match(sw, /CACHE_VERSION = '20270101-battle-options-chronicle'/);
  assert.match(sw, /'\.\/js\/features\/game-modes\.js' \+ V/, 'animation code precached for offline');
});

test('animated battles: Link strikes, items travel, enemy answers into Link', () => {
  const js = read('js/features/game-modes.js');
  assert.match(js, /window\.ZeldaBattleAnimation=\{play:play/);
  for (const type of ['sword', 'arrow', 'boomerang', 'bomb', 'magic', 'bee', 'goldenbee', 'fairy']) {
    assert.match(js, new RegExp(type + ':'), type + ' has a projectile');
  }
  assert.match(js, /strike\.type==="boomerang"[\s\S]{0,160}projectile\(overlay,target,linkPos,"boomerang"/, 'boomerang returns to Link');
  assert.match(js, /strike\.type==="bomb"\)/, 'bomb arcs');
  assert.match(js, /zt-proj-enemy/, 'enemy projectile exists');
  assert.match(js, /var dx=linkPos\.x-enemyPos\.x/, 'enemy attack flies to Link image');
  assert.match(js, /zt-battle-hpfill/, 'enemy health bar');
  assert.match(js, /damageNumber\(overlay,target,"-"\+DAMAGE/, 'damage numbers on enemy');
  assert.match(js, /opts\.heartsEl\.innerHTML=heartsHtml\(opts\.heartsAfter/, 'card hearts update after enemy hit, once');
  assert.match(js, /pointerdown[\s\S]{0,120}skipAll\(state\)/, 'tap skips');
  assert.match(js, /prefers-reduced-motion: reduce/, 'reduced motion respected');
  assert.match(js, /AudioContext/, 'best-effort sound');
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-battle-overlay\{position:absolute;inset:0;z-index:30/);
  assert.match(css, /@keyframes zt-battle-hit-shake/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\s*\.zt-battle-overlay\{display:none!important\}/);
});

test('animated battles: travel battle animates, countdown waits, mechanics untouched', () => {
  const js = read('js/world/world-travel.js');
  assert.match(js, /card\.dataset\.battleAnimating="true"/, 'flag set before resolution renders');
  assert.match(js, /pending\.resolved&&!pending\.resultAcknowledged&&card\.dataset\.battleAnimating!=="true"/, 'countdown starts only after animation');
  assert.match(js, /window\.ZeldaBattleAnimation\.play\(\{[\s\S]{0,600}won:historyEntry\?historyEntry\.result==="win"/, 'animation shows the already-decided outcome');
  assert.match(js, /delete card\.dataset\.battleAnimating/, 'flag always cleared');
  assert.match(js, /resultWord=resultKind==="win"\?"ΝΙΚΗ"/, 'centred victory word kept');
  assert.match(js, /"Κέρδισες "\+reward\.toLocaleString\("el-GR"\)\+" ρουπίες\."/, 'victory reward kept');
  assert.match(js, /battleResultCountdownDeadline=Date\.now\(\)\+1000/, '1s countdown kept');
});

test('boss presentation: ch1-3 outcome video, other bosses animate after neutral video card', () => {
  const js = read('js/core/story-engine.js');
  assert.match(js, /async function fightBoss\(source\)/);
  assert.match(js, /const won=fightBossInner\(source\);[\s\S]{0,1600}window\.ZeldaBattleAnimation\.play\(/, 'animation after outcome, on the card (non ch1-3)'); assert.match(js, /playBossOutcomeVideoThen\(foughtBoss,!!won,resolve\)/, 'ch1-3 outcome video after outcome');
  assert.match(js, /fairyHeals:false/, 'boss fairy stays +5%, no fake heal');
  assert.match(js, /playBossVideoThen\(boss/, 'neutral boss video still plays before the card for non ch1-3');
  assert.match(js, /if\(bossFightInProgress\)return false;/, 'double-tap guard kept during animation');
});

test('guide explains ch1-3 outcome video and remaining rounds animation', () => {
  const guide = read('docs/HOW_TO.md');
  assert.match(guide, /fullscreen βίντεο 5 δευτερολέπτων, διαφορετικό για νίκη και για ήττα/);
  assert.match(guide, /γύρους εναλλάξ, σαν Shakes & Fidget/);
  assert.match(guide, /Πάτημα παρακάμπτει το βίντεο/);
});

test('admin test battle removed with Admin menu', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /adminTestBattle|ztSettingsAdmin/);
  assert.doesNotMatch(read('js/account/travelers.js'), /playAdminTestBattle/);
});

test('items top square hero frame: oval Link, equipment side columns, owned only, grid unchanged', () => {
  const js = read('js/inventory/quests-inventory.js');
  assert.match(js, /zt-hero-oval/);
  assert.match(js, /slot\("Pegasus Boots"\)\+slot\("Power Glove"\)/);
  assert.match(js, /slot\("Fighter\\'s Sword"\)\+slot\("Fighter\\'s Shield"\)\+slot\("Pegasus Boots"\)/);
  assert.match(js, /"Pendant of Courage","Pendant of Power","Pendant of Wisdom","Crystal 1"/);
  assert.match(js, /const image=unlocked\?/, 'locked slots reveal no image');
  assert.match(js, /inventory-item-grid/, 'bottom grid still rendered');
  const css = read('css/core/style.css');
  assert.match(css, /#inventoryArtBoard\.inventory-hero-board\{\s*aspect-ratio:1\/1!important/);
  assert.match(css, /\.zt-hero-oval\{[^}]*border-radius:50%/);
  assert.match(css, /\.zt-hero-equipment\{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax\(0,\.62fr\) minmax\(0,1\.5fr\) minmax\(0,\.62fr\)/, 'equipment side columns around Link');
});
