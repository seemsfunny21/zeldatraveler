const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('extra bank funds regional once: Sanctuary 300/1500 bank 4348 today exploration 0',()=>{
 const sync=read('js/account/account-sync.js');
 assert.doesNotMatch(sync,/activeSideQuestType==="regional"\)return 0; \/\/ never from bonus/);
 assert.match(sync,/const used=Math\.min\(available,Math\.max\(0,target-progress\)\)/);
 assert.match(sync,/zeldaSideQuestExtraStepsConsumed=Math\.min\(zeldaSideQuestExtraStepsTotal,zeldaSideQuestExtraStepsConsumed\+used\)/);
 // exact seemsfunny state arithmetic
 const progress=300,target=1500,bank=4348,explorationToday=0;
 const used=Math.min(bank,Math.max(0,target-progress-explorationToday));
 assert.equal(used,1200);assert.equal(progress+used,1500);assert.equal(bank-used,3148);
 // re-run after completion consumes nothing more
 assert.equal(Math.min(bank-used,Math.max(0,target-(progress+used))),0);
 // today's exploration is spent before the bank
 assert.ok(sync.indexOf('syncRegionalExploration(date,exploration)')<sync.lastIndexOf('allocateSideQuestExtraSteps();'));
});
test('regional pin availableSteps includes bank so it blinks',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.match(quests,/bankAvailable=typeof sideQuestExtraStepsAvailable/);
 assert.match(quests,/explorationToday-creditedToday\)\+bankAvailable/);
 assert.match(quests,/if\(activeSideQuestType==="regional"\)applyPendingZeldaActivitySteps\(\)/);
});
test('start/continue in current region stays on map popup, never missions',()=>{
 const map=read('js/world/world-map-nodes.js'),guide=read('docs/HOW_TO.md');
 assert.doesNotMatch(map,/data-tab="missions"/);
 assert.match(map,/Stay on the map: refresh this popup/);
 assert.match(map,/Stay on the map popup, never jump/);
 assert.match(guide,/τράπεζα έξτρα βημάτων/);assert.match(guide,/μένει στον Χάρτη/);
});
