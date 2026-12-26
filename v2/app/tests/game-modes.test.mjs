import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=fs.readFileSync(path.join(root,'js/features/game-modes.js'),'utf8');
function boot(initial={}){
 const values=new Map(Object.entries(initial));
 const localStorage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
 const readStoredObject=key=>{try{const value=JSON.parse(localStorage.getItem(key)||"null");return value&&typeof value==="object"&&!Array.isArray(value)?value:{};}catch(_){return {};}};
 const listeners={};
 const document={getElementById:()=>null,querySelectorAll:()=>[]};
 const window={dispatchEvent:event=>(listeners[event.type]||[]).forEach(fn=>fn(event))};
 const context={window,document,localStorage,readStoredObject,Intl,Date,Math,CustomEvent:class{constructor(type,init){this.type=type;this.detail=init?.detail;}},console};
 vm.runInNewContext(source,context,{filename:'game-modes.js'});
 return {api:window.ZeldaGameModes,values,context};
}
const at=(iso)=>new Date(iso);
{
 const {api}=boot();
 assert.equal(api.getMode(),'story','existing players default to the unchanged Story mode');
 assert.equal(api.canChange(at('2026-12-14T00:04:59+02:00')),false,'difficulty stays locked before 00:05 Athens time');
 assert.equal(api.canChange(at('2026-12-14T00:05:00+02:00')),true,'difficulty unlocks at 00:05 Athens time');
}
{
 const {api}=boot();
 assert.equal(api.setMode('adventure',at('2026-12-14T00:04:00+02:00')),false,'cannot change before 00:05');
 assert.equal(api.setMode('adventure',at('2026-12-14T00:05:00+02:00')),true,'can change at 00:05');
 assert.equal(api.getMode(),'adventure');
 assert.equal(api.setMode('excitement',at('2026-12-14T18:00:00+02:00')),false,'cannot change again on the same day');
 assert.equal(api.setMode('excitement',at('2026-12-15T00:05:00+02:00')),true,'can change on the following day');
 assert.equal(api.getProfile().interval,556,'Excitement battle every 556 exploration steps');assert.equal(api.battleTarget('hardcore',5000),20,'full exploration owes the hardcore cap');assert.equal(api.battleTarget('hardcore',250),1);assert.deepEqual({...api.flowAllocation(15000)},{total:15000,ownTotal:15000,partyReceivedSteps:0,counted:12000,goal:5000,story:5000,bonus:2000,exploration:5000,goalDone:true,bonusDone:true,explorationDone:true});
}
{
 const {api}=boot();
 api.setMode('adventure',at('2026-12-14T00:05:00+02:00'));
 let spawned=0,pending=false;
 api.processActivityRows([{activity_date:'2026-12-14',steps:15000}],row=>row.steps,{
  now:at('2026-12-14T08:00:00+02:00'),goalSteps:1000,explorationChosen:true,random:()=>0,
  spawnEncounter:()=>{spawned++;pending=true;return true;},hasPendingEncounter:()=>pending
 });
 assert.equal(spawned,1,'one popup at a time from bulk sync');
 api.processActivityRows([{activity_date:'2026-12-14',steps:15000}],row=>row.steps,{
  now:at('2026-12-14T09:00:00+02:00'),random:()=>0,
  spawnEncounter:()=>{spawned++;return true;},hasPendingEncounter:()=>pending
 });
 assert.equal(spawned,1,'pending encounter prevents duplicate popup');
 // Resolving the battle and syncing again with no new steps must not
 // immediately spawn the next backlogged battle (three in a row bug).
 pending=false;
 api.processActivityRows([{activity_date:'2026-12-14',steps:15000}],row=>row.steps,{
  now:at('2026-12-14T09:05:00+02:00'),random:()=>0,
  spawnEncounter:()=>{spawned++;pending=true;return true;},hasPendingEncounter:()=>pending
 });
 assert.equal(spawned,2,'next owed battle opens after resolving, none skipped');
 // Genuinely new steps beyond the synced total can trigger the next check.
 pending=false;
 api.processActivityRows([{activity_date:'2026-12-14',steps:15000}],row=>row.steps,{
  now:at('2026-12-14T10:00:00+02:00'),random:()=>0,
  spawnEncounter:()=>{spawned++;pending=true;return true;},hasPendingEncounter:()=>pending
 });
 assert.equal(spawned,3,'queue continues one by one');
}
{
 const {api,context}=boot();
 api.setMode('hardcore',at('2026-12-14T00:05:00+02:00'));
 context.battleState={rupees:101,bombs:2,arrows:0,bees:0,goldenBees:0,fairies:0,potions:{red:1,green:0,blue:0}};
 context.saveBattleState=()=>{};
 const original=Math.random;context.Math.random=()=>0;
 const penalty=api.applyDeathPenalty();
 context.Math.random=original;
 assert.equal(context.battleState.rupees,51,'hardcore death removes half the rupees, rounded down');
 assert.equal(context.battleState.bombs,1,'hardcore death removes exactly one available consumable');
 assert.match(penalty,/Σίγουρης ήττας/);
}
{
 const {api}=boot();
 api.recordDeath(at('2026-12-14T11:00:00+02:00'));
 assert.equal(api.canChange(at('2026-12-14T18:00:00+02:00')),false,'a defeat locks difficulty changes until the following day');
 assert.equal(api.canChange(at('2026-12-15T00:05:00+02:00')),true,'the difficulty can be changed the day after a defeat');
}

{
 const date='2026-12-22';
 const {api,values}=boot();
 assert.equal(api.setMode('excitement',at('2026-12-22T00:05:00+02:00')),true,'third difficulty can be selected for today');
 values.set('zeldaTravelerGameModeActivityV1',JSON.stringify({date,days:{[date]:{date,mode:'hardcore',target:20,spawned:5,resolved:5,explorationChosen:true,processedSteps:12000,explorationSteps:5000}}}));
 assert.equal(api.getMode(),'excitement','selected difficulty is stored');
 api.processActivityRows([{activity_date:date,steps:12530}],row=>row.steps,{
  now:at('2026-12-22T18:00:00+02:00'),
  spawnEncounter:()=>true,hasPendingEncounter:()=>false
 });
 const ledger=JSON.parse(values.get('zeldaTravelerGameModeActivityV1'));
 assert.equal(ledger.days[date].mode,'excitement','today adopts the selected third difficulty');
 assert.equal(ledger.days[date].target,9,'today uses the excitement cap instead of the stale hardcore cap');
 assert.equal(ledger.days[date].spawned,6,'already spawned battles remain intact and the queue advances one at a time');
 assert.equal(api.owedBattles(at('2026-12-22T18:00:00+02:00'))[0].remaining,4,'only four battles remain after five were already resolved');
}
console.log('Game modes: 6 test groups passed.');
