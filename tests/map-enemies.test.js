const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('map top controls include enemy show/hide toggle beside side quests',()=>{
 const index=read('index.html'),map=read('js/world/world-map-nodes.js');
 assert.match(index,/id="worldMapToggle"[\s\S]*id="worldMapSideQuestToggle"[\s\S]*id="worldMapEnemyToggle"/);
 assert.match(index,/ΑΠΟΚΡΥΨΗ ΕΧΘΡΩΝ/);
 assert.match(map,/zeldaTravelerShowEnemyPins/);assert.match(map,/ΕΜΦΑΝΙΣΗ ΕΧΘΡΩΝ/);
});
test('owed enemies are small chapter avatars near Link with extra-step badge, tap opens exact enemy',()=>{
 const map=read('js/world/world-map-nodes.js'),travel=read('js/world/world-travel.js'),css=read('css/core/style.css');
 assert.match(map,/world-map-enemy-avatar/);assert.match(map,/owedEnemyAvatars/);
 assert.match(map,/data-enemy-id/);assert.match(map,/openNextQueuedEncounter\?\.\(pin\.dataset\.enemyId/);
 assert.match(travel,/roadEnemyCandidates/);assert.match(travel,/min_chapter/);
 assert.match(travel,/extraStepsRequired:2000\+explorationStepsRequired/);
 assert.match(travel,/preferredEnemyId/);assert.match(css,/world-map-enemy-steps/);
});
test('no timed popup: spawn only on explicit avatar tap, yesterday owed remain',()=>{
 const travel=read('js/world/world-travel.js'),guide=read('docs/HOW_TO.md');
 assert.match(travel,/explicitOpen===true\?spawnQueuedEncounter\(meta,preferredEnemyId\):false/);
 assert.doesNotMatch(travel,/5\*60\*1000/);
 assert.match(travel,/processEncounterQueue\(null,true,preferredEnemyId\)/);
 assert.match(guide,/μικρά avatar εχθρών/);assert.match(guide,/χθεσινές/);
 assert.match(guide,/Απόκρυψη\/Εμφάνιση εχθρών/);
});
test('owed avatars show immediately, next today slots locked with badge, tap only owed',()=>{
 const map=read('js/world/world-map-nodes.js'),travel=read('js/world/world-travel.js'),modes=read('js/features/game-modes.js'),css=read('css/core/style.css'),guide=read('docs/HOW_TO.md');
 // ingestion before ledger read: yesterday owed visible before today's 5,000
 assert.match(travel,/mapEnemyIngesting/);assert.match(travel,/processEncounterQueue\(\);\}catch/);
 assert.match(modes,/battleLedgerDay/);
 assert.match(travel,/function mapEnemyAvatars/);
 assert.match(travel,/slot=Math\.max\(day\.target,day\.resolved\);slot<cap/);
 assert.match(travel,/owed:false,locked:true/);assert.match(travel,/owed:true,locked:false/);
 assert.match(travel,/stepsRemaining/);
 assert.match(map,/mapEnemyAvatars/);
 assert.match(map,/pin\.disabled\|\|pin\.dataset\.locked==="1"/);
 assert.match(map,/data-locked="1" disabled/);assert.match(map,/Κλειδωμένος εχθρός/);
 assert.match(css,/world-map-enemy-avatar\.is-locked/);
 assert.match(guide,/κλειδωμένοι 🔒/);assert.match(guide,/χωρίς να χρειάζονται πρώτα τα σημερινά 5\.000/);
});
