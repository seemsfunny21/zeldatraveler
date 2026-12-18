import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=fs.readFileSync(path.join(root,'js/features/game-modes.js'),'utf8');
function boot(){
 const values=new Map();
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
 assert.equal(api.getProfile().interval,500,'Excitement checks encounters every 500 steps');
}
{
 const {api}=boot();
 api.setMode('adventure',at('2026-12-14T00:05:00+02:00'));
 let spawned=0,pending=false;
 api.processActivityRows([{activity_date:'2026-12-14',steps:2500}],row=>row.steps,{
  now:at('2026-12-14T08:00:00+02:00'),random:()=>0,
  spawnEncounter:()=>{spawned++;pending=true;return true;},hasPendingEncounter:()=>pending
 });
 assert.equal(spawned,1,'one encounter is spawned while the first pending battle is active');
 api.processActivityRows([{activity_date:'2026-12-14',steps:4000}],row=>row.steps,{
  now:at('2026-12-14T09:00:00+02:00'),random:()=>0,
  spawnEncounter:()=>{spawned++;return true;},hasPendingEncounter:()=>pending
 });
 assert.equal(spawned,1,'pending encounter prevents duplicates and old thresholds are consumed');
 // Resolving the battle and syncing again with no new steps must not
 // immediately spawn the next backlogged battle (three in a row bug).
 pending=false;
 api.processActivityRows([{activity_date:'2026-12-14',steps:4000}],row=>row.steps,{
  now:at('2026-12-14T09:05:00+02:00'),random:()=>0,
  spawnEncounter:()=>{spawned++;pending=true;return true;},hasPendingEncounter:()=>pending
 });
 assert.equal(spawned,1,'no consecutive battle from backlogged thresholds after resolving');
 // Genuinely new steps beyond the synced total can trigger the next check.
 pending=false;
 api.processActivityRows([{activity_date:'2026-12-14',steps:5000}],row=>row.steps,{
  now:at('2026-12-14T10:00:00+02:00'),random:()=>0,
  spawnEncounter:()=>{spawned++;pending=true;return true;},hasPendingEncounter:()=>pending
 });
 assert.equal(spawned,2,'new steps past the next threshold can spawn again');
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
console.log('Game modes: 5 test groups passed.');
