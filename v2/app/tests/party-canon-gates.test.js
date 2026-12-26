const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
function loadGameModes(){
 const ctx={console,localStorage:{getItem:()=>null,setItem:()=>{}},document:{querySelectorAll:()=>[],getElementById:()=>null,visibilityState:'visible'},window:{addEventListener:()=>{},setInterval:()=>0},CustomEvent:class{}};
 ctx.window.window=ctx.window;ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(read('js/features/game-modes.js'),ctx);return ctx.window.ZeldaGameModes;
}
function loadCanonNormalize(){
 const src=read('js/core/game-state.js');
 const start=src.indexOf('function normalizeZeldaCanonGateState');
 assert.notEqual(start,-1,'canon gate normalize exists');
 const end=src.indexOf('\n  function ensureZeldaSwordShieldForCurrentProgress',start);
 const ctx={};vm.createContext(ctx);vm.runInContext(src.slice(start,end)+';globalThis.normalize=normalizeZeldaCanonGateState;',ctx);return ctx.normalize;
}
test('party received steps fill bonus/exploration once, never story',()=>{
 const modes=loadGameModes();
 assert.deepEqual({...modes.flowAllocation(0,5000,500)},{total:500,counted:500,goal:5000,ownTotal:0,partyReceivedSteps:500,story:0,bonus:500,exploration:0,goalDone:false,bonusDone:false,explorationDone:false});
 const flow=modes.flowAllocation(6000,5000,2000);assert.equal(flow.story,5000);assert.equal(flow.bonus,2000);assert.equal(flow.exploration,1000);
 const capped=modes.flowAllocation(12000,5000,2000);assert.equal(capped.counted,12000);assert.equal(capped.exploration,5000);
 const recipient={};const transfers=[{id:'t1',date:'2026-12-25',steps:500},{id:'t2',date:'2026-12-25',steps:500}];
 assert.equal(modes.applyPartyTransfers(recipient,transfers,'2026-12-25'),1000);
 assert.equal(modes.applyPartyTransfers(recipient,transfers,'2026-12-25'),0,'reload/retry cannot double apply');
 assert.equal(recipient['2026-12-25'].partyReceivedSteps,1000);
 const otherAccount={};assert.equal(modes.applyPartyTransfers(otherAccount,transfers,'2026-12-25'),1000,'separate account ledger is independent');
 assert.equal(modes.applyPartyTransfers(recipient,[{id:'old',date:'2026-12-01',steps:500}],'2026-12-25'),0,'stale transfer is not replayed');
});
test('party server requires same party and giver surplus, returns transfer ledger',()=>{
 const edge=read('supabase/functions/zelda-account/index.ts');
 assert.match(edge,/athensDate\(\)/);
 assert.match(edge,/zelda_party_members[\s\S]*toPlayer/);
 assert.match(edge,/ίδιας ομάδας/);
 assert.match(edge,/surplus/);
 assert.match(edge,/receivedTransfers/);
 assert.match(edge,/transferId/);
 const ui=read('js/account/travelers.js');assert.match(ui,/applyPartyTransfers/);assert.match(ui,/receivedTransfers/);
 const bonus=read('js/features/daily-bonus.js');assert.match(bonus,/partyReceivedSteps/);
 const state=read('js/core/game-state.js');assert.match(state,/partyAppliedTransferIds/);
});
test('Pegasus Boots and Magic Mirror converge canonically and rescue evidenced saves',()=>{
 const normalize=loadCanonNormalize();
 const at31=normalize({chapter:3,activeQuestIndex:2,storySceneIndex:0,completedMissionSteps:['book_ch02_sec_05'],completedChapters:[1,2],unlockedItems:['Green Tunic'],completedStoryEvents:[],completedOptionalSteps:[]});
 assert.ok(at31.unlockedItems.includes('Pegasus Boots'));assert.ok(at31.completedStoryEvents.includes('pegasus_boots_obtained'));
 const before31=normalize({chapter:2,activeQuestIndex:1,storySceneIndex:4,completedMissionSteps:[],completedChapters:[1],unlockedItems:['Green Tunic'],completedStoryEvents:[],completedOptionalSteps:[]});
 assert.equal(before31.unlockedItems.includes('Pegasus Boots'),false,'not granted early');
 const past41=normalize({chapter:4,activeQuestIndex:3,storySceneIndex:1,completedMissionSteps:['book_ch04_sec_01'],completedChapters:[1,2,3],unlockedItems:['Green Tunic','Pegasus Boots'],completedStoryEvents:[],completedOptionalSteps:[]});
 assert.ok(past41.unlockedItems.includes('Magic Mirror'));assert.ok(past41.completedStoryEvents.includes('old_man_route_completed'));assert.ok(past41.completedOptionalSteps.includes('quest_old_man_route'));
 const at41=normalize({chapter:4,activeQuestIndex:3,storySceneIndex:0,completedMissionSteps:[],completedChapters:[1,2,3],unlockedItems:['Green Tunic','Pegasus Boots'],completedStoryEvents:[],completedOptionalSteps:[]});
 assert.equal(at41.unlockedItems.includes('Magic Mirror'),false,'mirror only after 4.1 completes');
 const again=normalize(past41);assert.equal(again.unlockedItems.filter(x=>x==='Magic Mirror').length,1);
 const engine=read('js/core/story-engine.js');assert.match(engine,/"3\.1":\["Pegasus Boots","Book of Mudora"\]/);assert.match(engine,/"4\.1":\["Magic Mirror"\]/);
 const autopilot=read('supabase/functions/zelda-account/link-autopilot.js');assert.match(autopilot,/"3\.1": \["Pegasus Boots", "Book of Mudora"\]/);assert.match(autopilot,/"4\.1": \["Magic Mirror"\]/);
});
