const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('animated battles: module loaded before battle code and precached', () => {
  const html = read('index.html');
  const anim = html.indexOf('js/features/battle-animation.js?v=20261227-animated-battles');
  assert.ok(anim > -1, 'battle-animation script included');
  assert.ok(anim < html.indexOf('js/core/story-engine.js'), 'loads before boss battles');
  assert.ok(anim < html.indexOf('js/world/world-travel.js'), 'loads before travel battles');
  const sw = read('sw.js');
  assert.match(sw, /CACHE_VERSION = '20261227-animated-battles'/);
  assert.match(sw, /'\.\/js\/features\/battle-animation\.js' \+ V/, 'precached for offline');
});

test('animated battles: Link strikes, items travel, enemy answers into Link', () => {
  const js = read('js/features/battle-animation.js');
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
  assert.match(js, /hudHearts\.innerHTML=heartsHtml\(opts\.heartsAfter/, 'Link hearts update after enemy hit');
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
