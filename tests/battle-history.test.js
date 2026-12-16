const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const read = file => fs.readFileSync(file, 'utf8');

test('battle history is available from Settings and uses the Style 01 dialog', () => {
  const html = read('index.html');
  const dialogs = read('js/account/account-dialogs.js');
  assert.match(html, /data-settings-open="battles"/);
  assert.match(html, /<dialog[^>]*class="[^"]*style-01"[^>]*id="ztSettingsBattleHistoryDialog"/);
  assert.match(html, /id="battleHistoryList"/);
  assert.match(dialogs, /battles:\s*"ztSettingsBattleHistoryDialog"/);
});

test('travel wins, losses and retreats are recorded as structured history entries', () => {
  const source = read('js/world/world-travel.js');
  assert.match(source, /result:won\?"win":"loss"/);
  assert.match(source, /action:"retreat",result:"retreat"/);
  assert.match(source, /function renderBattleHistory\(\)/);
  assert.match(source, /worldTravelState\.encounterHistory/);
});

test('boss victories and defeats are also recorded', () => {
  const source = read('js/core/story-engine.js');
  assert.match(source, /type:"boss",enemyId:foughtBoss\.id/);
  assert.match(source, /result:won\?"win":"loss"/);
});

test('cloud restore preserves structured battle history records', () => {
  const source = read('js/core/game-state.js');
  assert.match(source, /if\(!entry\|\|typeof entry!=="object"\|\|Array\.isArray\(entry\)\)return null/);
  assert.match(source, /const type=entry\.type===undefined\|\|entry\.type==="travel"\?"travel":entry\.type==="boss"\?"boss":""/);
  assert.match(source, /return \{\s*date,\s*type,/);
  assert.match(source, /usedItems:Array\.isArray\(entry\.usedItems\)/);
  assert.doesNotMatch(source, /encounterHistory:[^\n]*slice\(-100\)/);
});

test('battle history groups encounters by enemy with an image and win/loss totals', () => {
  const source = read('js/world/world-travel.js');
  const css = read('css/theme/style-01-system.css');
  assert.match(source, /const grouped=new Map\(\)/);
  assert.match(source, /stats\.battles\+\+/);
  assert.match(source, /if\(entry\.result==="win"\)stats\.wins\+\+;else stats\.losses\+\+/);
  assert.match(source, /battle-history-enemy-image/);
  assert.match(source, /Μάχες:/);
  assert.match(source, /Νίκες:/);
  assert.match(source, /Ήττες:/);
  assert.match(css, /\.battle-history-enemy\{display:flex/);
  assert.match(css, /\.battle-history-enemy-image\{/);
});
