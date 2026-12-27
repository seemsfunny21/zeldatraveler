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
  assert.match(source, /battleId:typeof entry\.battleId/);
  assert.match(source, /usedItems:Array\.isArray\(entry\.usedItems\)/);
  assert.doesNotMatch(source, /encounterHistory:[^\n]*slice\(-100\)/);
});

test('battle history groups encounters by enemy with an image and win/loss totals', () => {
  const source = read('js/world/world-travel.js');
  const css = read('css/theme/style-01-system.css');
  assert.match(source, /const grouped=new Map\(\)/);
  assert.match(source, /stats\.battles\+\+/);
  assert.match(source, /stats\.retreats\+\+/);
  assert.match(source, /battle-history-enemy-image/);
  assert.match(source, /Μάχες:/);
  assert.match(source, /Νίκες:/);
  assert.match(source, /Ήττες:/);
  assert.match(css, /\.battle-history-enemy\{display:flex/);
  assert.match(css, /\.battle-history-enemy-image\{/);
});

const helperSource = read('js/core/activity-steps.js');
const helperCode = helperSource.slice(
  helperSource.indexOf('// BATTLE-HISTORY-HELPER-START'),
  helperSource.indexOf('// BATTLE-HISTORY-HELPER-END')
);
const battleHistory = (() => { const module = { exports: {} }; eval(helperCode); return module.exports; })();

test('two 1-heart losses from 3 hearts leave 1 heart and do not send Link home', () => {
  const first = battleHistory.applyBattleDamage(3, 1);
  assert.deepEqual(first, { heartsBefore: 3, damage: 1, heartsAfter: 2, wentHome: false });
  const second = battleHistory.applyBattleDamage(first.heartsAfter, 1);
  assert.deepEqual(second, { heartsBefore: 2, damage: 1, heartsAfter: 1, wentHome: false });
});

test('two 1-heart losses from 2 hearts send Link home only on the second loss', () => {
  const first = battleHistory.applyBattleDamage(2, 1);
  assert.equal(first.heartsAfter, 1);
  assert.equal(first.wentHome, false);
  const second = battleHistory.applyBattleDamage(first.heartsAfter, 1);
  assert.equal(second.heartsAfter, 1);
  assert.equal(second.wentHome, true);
});

test('the same battleId can never be recorded or resolved twice', () => {
  const history = [];
  const entry = battleHistory.recordBattleHistory(history, {
    battleId: 'battle-test-1', date: '2026-12-18', type: 'travel', enemyId: 'leever',
    name: 'Leever', action: 'fight', result: 'loss', chance: 65, damage: 1,
    heartsBefore: 3, heartsAfter: 2, maxHearts: 3, wentHome: false
  });
  assert.equal(entry.sequence, 1);
  assert.ok(entry.recordedAt);
  assert.equal(battleHistory.hasResolvedBattle(history, 'battle-test-1'), true);
  const duplicate = battleHistory.recordBattleHistory(history, {
    battleId: 'battle-test-1', date: '2026-12-18', type: 'travel', enemyId: 'leever',
    name: 'Leever', action: 'fight', result: 'loss', chance: 65, damage: 1,
    heartsBefore: 2, heartsAfter: 1, maxHearts: 3, wentHome: false
  });
  assert.equal(duplicate, null);
  assert.equal(history.length, 1);
  const next = battleHistory.recordBattleHistory(history, {
    battleId: 'battle-test-2', date: '2026-12-18', type: 'travel', enemyId: 'leever',
    name: 'Leever', action: 'fight', result: 'loss', chance: 60, damage: 1,
    heartsBefore: 2, heartsAfter: 1, maxHearts: 3, wentHome: false
  });
  assert.equal(next.sequence, 2);
  assert.notEqual(battleHistory.createBattleId('battle'), battleHistory.createBattleId('battle'));
});

test('travel and boss resolution reject duplicates and record full detail', () => {
  const travel = read('js/world/world-travel.js');
  const story = read('js/core/story-engine.js');
  assert.match(travel, /battleId:window\.ZeldaBattleHistory\.createBattleId\("battle"\)/);
  assert.match(travel, /hasResolvedBattle\(worldTravelState\.encounterHistory,enemy\.battleId\)/);
  assert.match(travel, /recordBattleHistory\(worldTravelState\.encounterHistory,\{battleId:enemy\.battleId/);
  assert.match(travel, /chance,damage,heartsBefore,heartsAfter,maxHearts,wentHome/);
  assert.match(travel, /applyBattleDamage\(battleState\.hearts,damage\)/);
  assert.match(story, /bossFightInProgress/);
  assert.match(story, /createBattleId\("boss"\)/);
  assert.match(story, /chance,damage:0,heartsBefore,heartsAfter:heartsBefore,maxHearts,wentHome:!won/);
});

test('recent battles UI shows order, time, chance, damage, hearts and home', () => {
  const source = read('js/world/world-travel.js');
  const css = read('css/theme/style-01-system.css');
  const html = read('index.html');
  assert.match(source, /ΠΡΟΣΦΑΤΕΣ ΜΑΧΕΣ/);
  assert.match(source, /ΣΥΝΟΛΑ ΑΝΑ ΕΧΘΡΟ/);
  assert.match(source, /Πιθανότητα νίκης:/);
  assert.match(source, /Ζημιά:/);
  assert.match(source, /Καρδιές:/);
  assert.match(source, /Επέστρεψε σπίτι/);
  assert.match(source, /const recent=normalized\.map/); assert.match(source, /enemyIconImg\(entry\)/);
  assert.match(css, /\.battle-history-heading\{/);
  assert.match(css, /\.battle-history-detail\{/);
  assert.match(read('js/core/activity-steps.js'), /window\.ZeldaBattleHistory|ZeldaBattleHistory = api/);
});

test('cloud restore preserves battle detail and drops duplicate battleIds', () => {
  const source = read('js/core/game-state.js');
  assert.match(source, /battleId:typeof travel\.pendingEncounter\.battleId==="string"/);
  assert.match(source, /sequence:finiteInt\(entry\.sequence,1,1000000\)/);
  assert.match(source, /chance=finiteInt\(entry\.chance,1,100\)/);
  assert.match(source, /heartsBefore=finiteInt\(entry\.heartsBefore,1,20\)/);
  assert.match(source, /wentHome:typeof entry\.wentHome==="boolean"\?entry\.wentHome:null/);
  assert.match(source, /findIndex\(other=>other&&other\.battleId===entry\.battleId\)===index/);
});

test('autonomous link records the same detailed battle history', () => {
  const source = read('supabase/functions/zelda-account/link-autopilot.js');
  assert.match(source, /hasResolvedBattle\(this\.state\.worldTravelState\.encounterHistory, enemy\.battleId\)/);
  assert.match(source, /chance, damage, heartsBefore, heartsAfter: int\(battle\.hearts\), maxHearts, wentHome/);
  assert.match(source, /result: won \? "win" : "loss", chance, damage: 0, heartsBefore/);
});
