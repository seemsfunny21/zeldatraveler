const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('animated battles: module ships inside an existing precached script', () => {
  const html = read('index.html');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(m => m[1]);
  assert.equal(scripts.length, 20, 'CI script count unchanged');
  assert.ok(scripts.some(src => src.startsWith('./js/features/game-modes.js?v=20261227-remove-reading-large-default')));
  const sw = read('sw.js');
  assert.match(sw, /CACHE_VERSION = '20261227-remove-reading-large-default'/);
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
  assert.match(js, /"Νίκη - κέρδισες "\+reward\.toLocaleString\("el-GR"\)\+" ρουπίες\."/, 'exact victory text kept');
  assert.match(js, /battleResultCountdownDeadline=Date\.now\(\)\+3000/, '3s countdown kept');
});

test('animated battles: boss popup and panel animate after boss video card', () => {
  const js = read('js/core/story-engine.js');
  assert.match(js, /async function fightBoss\(source\)/);
  assert.match(js, /const won=fightBossInner\(source\);[\s\S]{0,900}window\.ZeldaBattleAnimation\.play\(/, 'animation after outcome, on the card');
  assert.match(js, /fairyHeals:false/, 'boss fairy stays +5%, no fake heal');
  assert.match(js, /playBossVideoThen\(boss/, 'boss video still plays before the card');
  assert.match(js, /if\(bossFightInProgress\)return false;/, 'double-tap guard kept during animation');
});

test('animated battles: guide explains the live battle animation', () => {
  const guide = read('docs/HOW_TO.md');
  assert.match(guide, /ταξιδεύουν ορατά προς τον εχθρό/);
  assert.match(guide, /επίθεση που πετάει στην εικόνα του Link/);
  assert.match(guide, /Πάτα πάνω στη μάχη για παράλειψη/);
});

test('admin test battle is demo-only, no save/hearts/items/reward change', () => {
  const html = read('index.html');
  assert.match(html, /id="adminTestBattleStage"/);
  assert.match(html, /id="adminTestBattleWin"/);
  assert.match(html, /id="adminTestBattleLoss"/);
  assert.match(html, /Μόνο επίδειξη: δεν αλλάζει save, καρδιές, αντικείμενα ή ανταμοιβές/);
  const js = read('js/account/travelers.js');
  const fn = js.slice(js.indexOf('playAdminTestBattle'), js.indexOf('adminTestBattleWin'));
  assert.match(fn, /ZeldaBattleAnimation\.play/);
  assert.doesNotMatch(fn, /battleState|saveBattleState|queueGameStateSave|localStorage|rupees/);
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
