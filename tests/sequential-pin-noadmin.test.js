const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
function planApi(){const context={window:{},console};context.window=context;vm.createContext(context);const src=read('js/features/game-modes.js');vm.runInContext(src.slice(src.indexOf('/* Animated battles')),context);return context.ZeldaBattleAnimation.planSequential;}
test('sequential plan: win stops at killing strike, loss throws all',()=>{
 const plan=planApi();const strikes=[{type:'sword',weight:50},{type:'boomerang',weight:10},{type:'arrow',weight:15},{type:'bomb',weight:20}];
 assert.deepEqual(plan(strikes,true,0).map(s=>s.type),['sword']);
 assert.deepEqual(plan(strikes,true,0.65).map(s=>s.type),['sword','boomerang','arrow']);
 assert.deepEqual(plan(strikes,true,0.99).map(s=>s.type),['sword','boomerang','arrow','bomb']);
 assert.deepEqual(plan(strikes,false,0).map(s=>s.type),['sword','boomerang','arrow','bomb']);
});
test('road and boss auto-select useful in order and consume thrown only',()=>{
 const travel=read('js/world/world-travel.js'),story=read('js/core/story-engine.js');
 assert.match(travel,/autoLoadoutVersion/);assert.match(travel,/for\(const action of \["arrow","bomb"\]\)/);assert.match(travel,/for\(const item of \["magic","bee","goldenbee"\]\)/);
 assert.match(travel,/planSequential\(sequenceStrikes,won\)/);assert.match(travel,/thrownQuantities\.bomb>0/);assert.match(travel,/enemy\.usedItems=thrownItems/);
 assert.match(story,/bossAutoLoadoutKey/);assert.match(story,/\["boomerang","arrow","bomb","magic","bee","goldenbee"\]/);assert.match(story,/planSequential\(sequenceStrikes,wonRoll\)/);assert.match(story,/lastBossThrownItems=thrownItems/);
});
test('side quest pin blinks only with available steps, reduced motion off',()=>{
 const map=read('js/world/world-map-nodes.js'),quests=read('js/inventory/quests-inventory.js'),css=read('css/core/style.css');
 assert.match(quests,/availableSteps:/);assert.match(map,/has-available-steps/);assert.match(map,/Number\(item\.availableSteps\)>0/);
 assert.match(css,/zt-sidequest-pin-blink/);assert.match(css,/prefers-reduced-motion:reduce\)\{#mapViewport \.world-map-sidequest-pin\.has-available-steps\{animation:none\}/);
});
test('missions regional card stage lines, no duplicate location, readable',()=>{
 const quests=read('js/inventory/quests-inventory.js'),css=read('css/core/style.css');
 assert.match(quests,/titleHasLocation/);assert.match(quests,/sidequest-stage-lines/);assert.match(css,/sidequest-regional-active\{background:linear-gradient\(180deg,#3a2817,#24180e\)/);assert.match(css,/sidequest-category-frame>summary>small\{margin-left:auto/);
});
test('settings admin menu removed, guide last',()=>{
 const html=read('index.html'),travelers=read('js/account/travelers.js'),dialogs=read('js/account/account-dialogs.js'),guide=read('docs/HOW_TO.md');
 assert.doesNotMatch(html,/ztSettingsAdmin|adminTestBattle|data-settings-open="admin"/);
 assert.doesNotMatch(travelers,/admin/i);assert.doesNotMatch(dialogs,/ztSettingsAdminDialog/);
 assert.doesNotMatch(guide,/admin όπου/);assert.match(guide,/σειριακά/);assert.match(guide,/πινέζα αναβοσβήνει/);
});
