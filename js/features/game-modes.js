(function(){
 "use strict";
 const MODE_KEY="zeldaTravelerGameModeV1";
 const ACTIVITY_KEY="zeldaTravelerGameModeActivityV1";
 const BATTLE_AUTO_KEY="zeldaTravelerBattleAutoOptionsV1";
 const BATTLE_AUTO_ITEMS=["boomerang","arrow","bomb","magic","redPotion","bluePotion","greenPotion","fairy","bee","goldenbee"];
 const BATTLE_AUTO_PRESETS={all:BATTLE_AUTO_ITEMS,attack:["boomerang","arrow","bomb","magic","bee","goldenbee"],"attack-potions":["boomerang","arrow","bomb","magic","redPotion","bluePotion","greenPotion","bee","goldenbee"],none:[]};
 // Locked step math (Άγγελος, 2026-12-20): one day counts at most 12,000
 // steps = 5,000 story + 2,000 bonus (500/1,000/1,500/2,000) + 5,000
 // exploration. Road battles are owed from the exploration steps only and
 // reach their difficulty cap at the full 5,000 exploration steps:
 // story 2, adventure 4, excitement 9, hardcore 20. interval/battleSteps
 // below are exploration steps per battle (ceil(5000/cap)).
 const STORY_GOAL_STEPS=5000,BONUS_STEPS=2000,EXPLORATION_STEPS=5000;
 const DAILY_COUNTED_CAP=STORY_GOAL_STEPS+BONUS_STEPS+EXPLORATION_STEPS; // 12,000
 const MODES={
  story:{label:"Ιστορία",interval:2500,battleSteps:2500,chance:100,dailyCap:2,enemyDifficultyBonus:0,enemyDamageBonus:0,battleWinPenalty:0,bossWinPenalty:0},
  adventure:{label:"Περιπέτεια",interval:1250,battleSteps:1250,chance:100,dailyCap:4,enemyDifficultyBonus:0,enemyDamageBonus:0,battleWinPenalty:0,bossWinPenalty:0},
  excitement:{label:"Ενθουσιασμός",interval:556,battleSteps:556,chance:100,dailyCap:9,enemyDifficultyBonus:1,enemyDamageBonus:0,battleWinPenalty:10,bossWinPenalty:10},
  hardcore:{label:"Σίγουρη ήττα",interval:250,battleSteps:250,chance:100,dailyCap:20,enemyDifficultyBonus:2,enemyDamageBonus:1,battleWinPenalty:25,bossWinPenalty:25}
 };
 function read(key,fallback){try{const value=typeof readStoredObject==="function"?readStoredObject(key):fallback;return value&&typeof value==="object"&&!Array.isArray(value)?value:fallback;}catch(_){return fallback;}}
 function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch(_){}}
 function clock(now){
  const date=now instanceof Date?now:new Date(now||Date.now());
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Athens",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date);
  const get=type=>parts.find(part=>part.type===type)?.value||"00";
  return {date:get("year")+"-"+get("month")+"-"+get("day"),hour:Number(get("hour")),minute:Number(get("minute"))};
 }
 function isLink(){return typeof window.isLinkQaPlayer==="function"&&window.isLinkQaPlayer();}
 function state(){const saved=read(MODE_KEY,{});return {mode:isLink()?"hardcore":(MODES[saved.mode]?saved.mode:"story"),lastChangedDate:/^\d{4}-\d{2}-\d{2}$/.test(saved.lastChangedDate||"")?saved.lastChangedDate:"",lastDeathDate:/^\d{4}-\d{2}-\d{2}$/.test(saved.lastDeathDate||"")?saved.lastDeathDate:""};}
 function getMode(){return state().mode;}
 function getProfile(){return MODES[getMode()];}
 function canChange(now){if(isLink())return false;const current=clock(now),saved=state();return current.hour*60+current.minute>=5&&saved.lastChangedDate!==current.date&&saved.lastDeathDate!==current.date;}
 function lockMessage(now){
  if(isLink())return "Ο Link παίζει πάντα στη δυσκολία Σίγουρη ήττα.";
  const current=clock(now),saved=state();
  if(current.hour*60+current.minute<5)return "Η αλλαγή δυσκολίας ξεκλειδώνει σήμερα στις 00:05 (ώρα Ελλάδας).";
  if(saved.lastDeathDate===current.date)return "Μετά την ήττα, η αλλαγή δυσκολίας θα είναι διαθέσιμη αύριο στις 00:05.";
  if(saved.lastChangedDate===current.date)return "Η δυσκολία άλλαξε σήμερα. Η επόμενη αλλαγή θα είναι διαθέσιμη αύριο στις 00:05.";
  return "Μπορείς να αλλάξεις τη δυσκολία τώρα. Η επιλογή θα ισχύει για τη σημερινή ημέρα παιχνιδιού.";
 }
 function render(){
  const current=getMode(),allowed=canChange();
  document.querySelectorAll("[data-game-mode]").forEach(button=>{
   const selected=button.dataset.gameMode===current;
   button.setAttribute("aria-pressed",selected?"true":"false");
   button.classList.toggle("is-active",selected);
   button.disabled=!allowed&&!selected;
  });
  const lock=document.getElementById("ztDifficultyLock");
  if(lock)lock.textContent=lockMessage();
  renderBattleAutoOptions();
  const label=document.getElementById("ztDifficultyCurrent");
  if(label)label.textContent="Τρέχουσα λειτουργία: "+MODES[current].label;
 }
 function setMode(mode,now){
  if(!MODES[mode])return false;
  const saved=state();
  if(mode===saved.mode)return true;
  if(!canChange(now))return false;
  const current=clock(now);
  write(MODE_KEY,{mode,lastChangedDate:current.date});
  render();
  window.dispatchEvent(new CustomEvent("zelda:difficulty-changed",{detail:{mode,date:current.date}}));
  return true;
 }
 function getBattleAutoOptions(){const saved=read(BATTLE_AUTO_KEY,{});const out={};BATTLE_AUTO_ITEMS.forEach(item=>{out[item]=saved[item]!==false;});return out;}
 function isBattleAutoEnabled(item){return getBattleAutoOptions()[item]!==false;}
 function setBattleAutoOption(item,enabled){if(!BATTLE_AUTO_ITEMS.includes(item))return false;const next=getBattleAutoOptions();next[item]=enabled===true;write(BATTLE_AUTO_KEY,next);renderBattleAutoOptions();return true;}
 function setBattleAutoPreset(name){if(!BATTLE_AUTO_PRESETS[name])return false;const enabled=new Set(BATTLE_AUTO_PRESETS[name]);const next={};BATTLE_AUTO_ITEMS.forEach(item=>{next[item]=enabled.has(item);});write(BATTLE_AUTO_KEY,next);renderBattleAutoOptions();return true;}
 function renderBattleAutoOptions(){const options=getBattleAutoOptions();document.querySelectorAll("[data-battle-auto]").forEach(input=>{input.checked=options[input.dataset.battleAuto]!==false;});document.querySelectorAll("[data-battle-auto-preset]").forEach(button=>{const preset=BATTLE_AUTO_PRESETS[button.dataset.battleAutoPreset]||[];const active=BATTLE_AUTO_ITEMS.every(item=>options[item]===preset.includes(item));button.classList.toggle("is-active",active);button.setAttribute("aria-pressed",active?"true":"false");});}
 function battleAutoPotions(potions){const options=getBattleAutoOptions();return {red:options.redPotion?Math.max(0,Math.floor(Number(potions?.red)||0)):0,blue:options.bluePotion?Math.max(0,Math.floor(Number(potions?.blue)||0)):0,green:options.greenPotion?Math.max(0,Math.floor(Number(potions?.green)||0)):0};}
 function readActivity(){const saved=read(ACTIVITY_KEY,{});return saved&&typeof saved==="object"?saved:{};}
 // Daily allocation of the locked math. The second argument is accepted for
 // call-site compatibility but ignored: the story goal is always 5,000,
 // never adaptive. counted=min(total,12000); story+bonus+exploration is
 // exactly counted, so no step is counted twice and none is lost below
 // the cap; steps above 12,000 simply do not count into the game day.
 function flowAllocation(totalSteps,goalSteps,partyReceivedSteps){
  const own=Math.max(0,Math.floor(Number(totalSteps)||0));
  const received=Math.max(0,Math.min(BONUS_STEPS+EXPLORATION_STEPS,Math.floor(Number(partyReceivedSteps)||0)));
  // Party steps are surplus help only: they fill bonus/exploration and can
  // never replace the recipient's own 5,000 story steps.
  const story=Math.min(own,STORY_GOAL_STEPS);
  const extra=Math.min(BONUS_STEPS+EXPLORATION_STEPS,Math.max(0,own-STORY_GOAL_STEPS)+received);
  const bonus=Math.min(BONUS_STEPS,extra);
  const exploration=Math.min(EXPLORATION_STEPS,Math.max(0,extra-BONUS_STEPS));
  const counted=story+extra;
  return {total:own+received,ownTotal:own,partyReceivedSteps:received,counted,goal:STORY_GOAL_STEPS,story,bonus,exploration,
   goalDone:story>=STORY_GOAL_STEPS,bonusDone:bonus>=BONUS_STEPS,explorationDone:exploration>=EXPLORATION_STEPS};
 }
 function applyPartyTransfers(dailyState,transfers,today){
  if(!dailyState||typeof dailyState!=="object"||Array.isArray(dailyState)||!validDay(today))return 0;
  const earliest=previousDate(previousDate(previousDate(previousDate(previousDate(previousDate(today))))));
  let applied=0;
  for(const transfer of Array.isArray(transfers)?transfers:[]){
   const id=String(transfer?.id||"").slice(0,80),date=String(transfer?.date||transfer?.transfer_date||"");
   const steps=Math.max(0,Math.min(2000,Math.floor(Number(transfer?.steps)||0)));
   if(!id||!validDay(date)||date<earliest||date>today||!steps)continue;
   const record=dailyState[date]&&typeof dailyState[date]==="object"&&!Array.isArray(dailyState[date])?dailyState[date]:(dailyState[date]={earnedSteps:0,goalSteps:STORY_GOAL_STEPS,bonusPercent:0,unlockedMilestones:[],extraStepMilestones:[],extraStepRewardsApplied:[],darkPathStatus:"locked",darkPathResult:""});
   if(!Array.isArray(record.partyAppliedTransferIds))record.partyAppliedTransferIds=[];
   if(record.partyAppliedTransferIds.includes(id))continue;
   const current=Math.max(0,Math.min(BONUS_STEPS+EXPLORATION_STEPS,Math.floor(Number(record.partyReceivedSteps)||0)));
   const accepted=Math.min(steps,BONUS_STEPS+EXPLORATION_STEPS-current);
   record.partyAppliedTransferIds.push(id);
   record.partyReceivedSteps=current+accepted;
   applied+=accepted;
  }
  return applied;
 }
 // Owed road battles from exploration steps only. The full 5,000
 // exploration steps owe exactly the difficulty cap (2/4/9/20); partial
 // exploration owes floor(exploration*cap/5000), never above the cap.
 function battleTarget(mode,explorationSteps){
  const profile=MODES[mode]||MODES.story;
  const exploration=Math.min(EXPLORATION_STEPS,Math.max(0,Math.floor(Number(explorationSteps)||0)));
  return Math.min(profile.dailyCap,Math.floor(exploration*profile.dailyCap/EXPLORATION_STEPS));
 }
 // Per-day battle ledger, stored inside the existing gameModeActivity save
 // field (restored whole by game-state), so owed battles survive reload,
 // offline reopening and cloud restore with their date. spawned counts
 // battles already presented (including a still-open popup), resolved
 // counts finished ones; a battle is owed while resolved<target and the
 // next popup may open while spawned<target and none is pending. That
 // split makes every step idempotent: re-syncing never re-queues a battle
 // and resolving never loses the next one.
 const validDay=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||""));
 function normalizeDay(entry,date){
  const e=entry&&typeof entry==="object"?entry:{};
  const mode=MODES[e.mode]?e.mode:getMode();
  const cap=MODES[mode].dailyCap;
  const target=Math.max(0,Math.min(cap,Math.floor(Number(e.target)||0)));
  const resolved=Math.max(0,Math.min(target,Math.floor(Number(e.resolved??e.encounters)||0)));
  const spawned=Math.max(resolved,Math.min(target,Math.floor(Number(e.spawned??e.encounters)||0)));
  return {date,mode,target,resolved,spawned,
   explorationChosen:e.explorationChosen===true,autoStarted:e.autoStarted===true,
   processedSteps:Math.max(0,Math.floor(Number(e.processedSteps)||0)),
   explorationSteps:Math.min(EXPLORATION_STEPS,Math.max(0,Math.floor(Number(e.explorationSteps)||0)))};
 }
 function readLedger(){
  const saved=readActivity();const days={};
  if(saved.days&&typeof saved.days==="object"&&!Array.isArray(saved.days)){
   for(const [date,entry] of Object.entries(saved.days))if(validDay(date))days[date]=normalizeDay(entry,date);
  }else if(validDay(saved.date)){
   // Legacy single-day shape {date,target,encounters,explorationChosen}:
   // encounters counted presented battles, so it seeds spawned (and
   // resolved, which can only make the X/X label one ahead while a popup
   // is open; the spawn gate uses spawned, so no battle is lost/doubled).
   days[saved.date]=normalizeDay(saved,saved.date);
  }
  return days;
 }
 function writeLedger(days,today,flow){
  const dates=Object.keys(days).sort();
  // Keep every day that still owes battles; drop settled days older than
  // the newest 14 entries so the save stays small.
  const settled=dates.filter(date=>days[date].resolved>=days[date].target);
  while(settled.length>14)delete days[settled.shift()];
  const entry=days[today]||normalizeDay({},today);
  write(ACTIVITY_KEY,{date:today,days,target:entry.target,encounters:entry.spawned,
   explorationChosen:entry.explorationChosen,processedSteps:entry.processedSteps,flow:flow||null});
 }
 function syncChangedDifficultyForToday(entry,date,today){
  const saved=state();
  // A mode change is allowed once per day. If today's battle ledger was
  // created before that change, migrate only the still-owed target to the
  // selected mode; battles already spawned/resolved are never removed.
  if(date!==today||saved.lastChangedDate!==today||!MODES[saved.mode]||entry.mode===saved.mode)return false;
  entry.mode=saved.mode;
  entry.target=Math.max(entry.spawned,entry.resolved,battleTarget(saved.mode,entry.explorationSteps));
  return true;
 }
 function owedBattles(now){
  const today=clock(now||new Date()).date;const days=readLedger();
  return Object.values(days)
   .filter(entry=>entry.date<=today&&entry.explorationChosen&&entry.resolved<entry.target)
   .sort((a,b)=>a.date.localeCompare(b.date))
   .map(entry=>({date:entry.date,mode:entry.mode,cap:MODES[entry.mode].dailyCap,
    explorationSteps:entry.explorationSteps,target:entry.target,resolved:entry.resolved,
    spawned:entry.spawned,remaining:entry.target-entry.resolved,carry:entry.date<today}));
 }
 function battleLedgerDay(date){
  const day=validDay(date)?date:clock(new Date()).date;
  const entry=readLedger()[day]||normalizeDay({mode:getMode()},day);
  return {date:day,mode:entry.mode,cap:MODES[entry.mode].dailyCap,target:entry.target,
   resolved:entry.resolved,spawned:entry.spawned,explorationSteps:entry.explorationSteps,
   explorationChosen:entry.explorationChosen,remaining:Math.max(0,entry.target-entry.resolved)};
 }
 function recordQueueResolved(date){
  const days=readLedger();
  let entry=validDay(date)?days[date]:null;
  if(!entry){
   // A restored popup may have lost its queue date in the cloud
   // sanitizer; credit the oldest day that still owes a presented battle.
   entry=Object.values(days).filter(item=>item.explorationChosen&&item.resolved<item.spawned)
    .sort((a,b)=>a.date.localeCompare(b.date))[0]||null;
  }
  if(!entry||entry.resolved>=entry.target)return false;
  entry.resolved+=1;entry.spawned=Math.max(entry.spawned,entry.resolved);
  writeLedger(days,clock(new Date()).date,null);
  return true;
 }
 function previousDate(date){
  const parsed=new Date(String(date)+"T12:00:00Z");
  if(Number.isNaN(parsed.getTime()))return "";
  parsed.setUTCDate(parsed.getUTCDate()-1);
  return parsed.toISOString().slice(0,10);
 }
 function processActivityRows(rows,getEarned,options){
  if(typeof getEarned!=="function")return false;
  const opts=options||{},now=opts.now||new Date(),current=clock(now),today=current.date;
  const days=readLedger();
  const yesterday=previousDate(today);
  let todayFlow=null;
  // Ingest today and yesterday only. Yesterday is what can become owed
  // overnight when the app was offline; older ledger days keep whatever
  // they already owe and
  // are never re-created from history, so no backlog can appear.
  const byDate={};
  for(const row of rows||[]){
   const date=String(row?.activity_date||"");
   if(date!==today&&date!==yesterday)continue;
   const earned=Math.max(0,Math.floor(Number(getEarned(row))||0));
   if(byDate[date]===undefined||earned>byDate[date])byDate[date]=earned;
  }
  for(const date of [yesterday,today]){
   if(byDate[date]===undefined&&date!==today&&!days[date])continue;
   const earned=byDate[date]!==undefined?byDate[date]:(days[date]?.processedSteps||0);
   const received=typeof dailyAdventureState!=="undefined"?dailyAdventureState?.[date]?.partyReceivedSteps:0;
   const flow=flowAllocation(earned,STORY_GOAL_STEPS,received);
   if(date===today)todayFlow=flow;
   const entry=days[date]||normalizeDay({mode:getMode()},date);
   if(date===today)syncChangedDifficultyForToday(entry,date,today);
   entry.processedSteps=Math.max(entry.processedSteps,earned);
   entry.explorationSteps=Math.max(entry.explorationSteps,flow.exploration);
   // Target is monotonic: a later, fuller sync can only add owed
   // battles, a smaller re-sync can never take one away.
   entry.target=Math.max(entry.target,battleTarget(entry.mode,entry.explorationSteps));
   // Exploration battles begin automatically once steps enter the
   // exploration allocation, after 5,000 story + 2,000 bonus steps.
   // No manual choice or 23:30 wait is required. This also restores
   // yesterday's owed battles after an offline day.
   if(entry.explorationSteps>0&&!entry.explorationChosen){
    entry.explorationChosen=true;
    entry.autoStarted=true;
   }
   days[date]=entry;
  }
  const todayEntry=days[today];
  if(todayEntry&&Number.isFinite(Number(opts.resolvedEncounters))){
   const resolved=Math.max(0,Math.floor(Number(opts.resolvedEncounters)));
   todayEntry.resolved=Math.max(todayEntry.resolved,Math.min(todayEntry.target,resolved));
   todayEntry.spawned=Math.max(todayEntry.spawned,todayEntry.resolved);
  }
  const spawn=opts.spawnEncounter||(meta=>window.ZeldaWorldTravel?.spawnQueuedEncounter?.(meta)||false);
  const pending=opts.hasPendingEncounter||(()=>!!window.ZeldaWorldTravel?.getState?.().pendingEncounter||document.getElementById("bossEncounterPopup")?.open||!document.getElementById("bossVideoScreen")?.hidden);
  let spawned=false;
  // One popup at a time, oldest owed day first: carry-over battles from
  // yesterday open before today's, none skipped, none doubled.
  if(!pending()){
   const next=Object.values(days)
    .filter(entry=>entry.date<=today&&entry.explorationChosen&&entry.spawned<entry.target&&(!opts.onlyCarry||entry.date<today))
    .sort((a,b)=>a.date.localeCompare(b.date))[0];
   if(next){
    const meta={date:next.date,index:next.spawned+1,total:next.target,carry:next.date<today,
     label:next.date<today?"Χθεσινές μάχες "+(next.spawned+1)+"/"+next.target:""};
    if(spawn(meta)){next.spawned+=1;spawned=true;}
   }
  }
  writeLedger(days,today,todayFlow);
  return spawned;
 }
 function recordDeath(now){const current=clock(now);const saved=state();write(MODE_KEY,{mode:saved.mode,lastChangedDate:saved.lastChangedDate,lastDeathDate:current.date});render();return current.date;}
 function applyDeathPenalty(){
  recordDeath();
  if(getMode()!=="hardcore")return "";
  if(typeof battleState==="undefined"||!battleState)return "";
  const before=Math.max(0,Math.floor(Number(battleState.rupees)||0));
  const lost=Math.floor(before/2);
  battleState.rupees=before-lost;
  const choices=[];
  const fields={bombs:"Βόμβα",arrows:"Βέλος",bees:"Μέλισσα",goldenBees:"Golden Bee",fairies:"Νεράιδα"};
  Object.entries(fields).forEach(([key,label])=>{if(Number(battleState[key]||0)>0)choices.push({key,label});});
  ["red","green","blue"].forEach(color=>{if(Number(battleState.potions?.[color]||0)>0)choices.push({key:"potion:"+color,label:"Φίλτρο "+({red:"κόκκινο",green:"πράσινο",blue:"μπλε"}[color])});});
  let lostItem="";
  if(choices.length){
   const choice=choices[Math.min(choices.length-1,Math.floor(Math.random()*choices.length))];
   if(choice.key.startsWith("potion:")){const color=choice.key.split(":")[1];battleState.potions[color]=Math.max(0,Number(battleState.potions[color]||0)-1);}
   else battleState[choice.key]=Math.max(0,Number(battleState[choice.key]||0)-1);
   lostItem=choice.label;
  }
  if(typeof saveBattleState==="function")saveBattleState();
  return "Ποινή Σίγουρης ήττας: χάθηκαν "+lost.toLocaleString("el-GR")+" Rupees και"+(lostItem?" ένα "+lostItem+".":" δεν υπήρχε διαθέσιμο αναλώσιμο αντικείμενο για απώλεια.");
 }
 document.querySelectorAll("[data-game-mode]").forEach(button=>button.addEventListener("click",()=>{
  const mode=button.dataset.gameMode;
  if(!setMode(mode))render();
 }));
 document.querySelectorAll("[data-battle-auto]").forEach(input=>input.addEventListener("change",()=>setBattleAutoOption(input.dataset.battleAuto,input.checked)));
 document.querySelectorAll("[data-battle-auto-preset]").forEach(button=>button.addEventListener("click",()=>setBattleAutoPreset(button.dataset.battleAutoPreset)));
 renderBattleAutoOptions();
 window.ZeldaGameModes={getMode,getProfile,canChange,setMode,getBattleAutoOptions,isBattleAutoEnabled,setBattleAutoOption,setBattleAutoPreset,battleAutoPotions,renderBattleAutoOptions,processActivityRows,battleTarget,flowAllocation,applyPartyTransfers,owedBattles,battleLedgerDay,recordQueueResolved,recordDeath,applyDeathPenalty,render,getLockMessage:lockMessage,STORY_GOAL_STEPS,BONUS_STEPS,EXPLORATION_STEPS,DAILY_COUNTED_CAP};
 if(typeof window.addEventListener==="function"){window.addEventListener("focus",render);window.addEventListener("pageshow",render);}
 if(typeof window.setInterval==="function")window.setInterval(()=>{
  if(document.visibilityState==="hidden")return;
  render();
  // Today's battles are started by each 30-second activity sync as soon as
  // a difficulty threshold is reached. This timer only retries older
  // carry-over battles; the queue remains idempotent and one-at-a-time.
  if(owedBattles().some(item=>item.carry))window.ZeldaWorldTravel?.processEncounterQueue?.();
 },60000);
 render();
})();(function(){
"use strict";
// Phase B interactive day: local-first, additive. Story progression, bonus
// thresholds and canonical item gating stay in their existing engines; this
// module only allocates today's goal into activities and records optional
// walk/shop/enemy/NPC/hidden-spot outcomes. Rewards are rupees/info only.
const KEY="zeldaTravelerInteractiveDayV1";
const ENEMY_RANGES={story:[1,2],adventure:[2,4],excitement:[5,9],hardcore:[20,20]};
const REWARDS={story:10,adventure:20,excitement:35,hardcore:60};
function splitDay(goal){
 const total=Math.max(0,Math.floor(Number(goal)||0));
 const mission=Math.round(total*0.6/50)*50;
 const walk=Math.round(total*0.2/50)*50;
 const shop=Math.round(total*0.1/50)*50;
 return {total,mission,walk,shop,enemy:Math.max(0,total-mission-walk-shop)};
}
function enemyRange(mode){return (ENEMY_RANGES[mode]||ENEMY_RANGES.story).slice();}
function enemyCount(mode,seed){
 const [min,max]=enemyRange(mode);
 if(min===max)return min;
 let hash=0;const text=String(seed||"");
 for(let i=0;i<text.length;i++)hash=(hash*31+text.charCodeAt(i))>>>0;
 return min+(hash%(max-min+1));
}
function routeChoice(kind){
 return kind==="long"
  ?{kind:"long",label:"Μακρά ασφαλής διαδρομή",stepMultiplier:1.5,enemyMultiplier:0.5,rewardMultiplier:1.5}
  :{kind:"short",label:"Σύντομη διαδρομή με εχθρούς",stepMultiplier:1,enemyMultiplier:1,rewardMultiplier:1};
}
function dayPart(hour){
 const h=Math.max(0,Math.min(23,Math.floor(Number(hour)||0)));
 if(h>=21||h<6)return {id:"night",label:"Νύχτα",enemyBonus:1,shopsOpen:false};
 if(h<12)return {id:"morning",label:"Πρωί",enemyBonus:0,shopsOpen:true};
 if(h<18)return {id:"day",label:"Μέρα",enemyBonus:0,shopsOpen:true};
 return {id:"evening",label:"Σούρουπο",enemyBonus:0,shopsOpen:true};
}
// Weather is deterministic per Athens date (same for every player/device,
// so reload/sync can never reroll it). It only reweights which already-owed
// road enemy appears and shifts win chance by a few points; it never adds
// battles beyond the difficulty cap and never blocks story/section steps.
const WEATHERS=[
 {id:"sunny",label:"Ηλιοφάνεια",chanceDelta:3,rewardBonusPercent:0,weights:{octorok:3,leever:3,moblin:2}},
 {id:"cloudy",label:"Συννεφιά",chanceDelta:0,rewardBonusPercent:0,weights:{moblin:2,octorok:2,hinox:2}},
 {id:"rain",label:"Ψιλή βροχή",chanceDelta:-3,rewardBonusPercent:10,weights:{zora:4,leever:1,gibdo:2,moblin:2}},
 {id:"wind",label:"Άνεμος",chanceDelta:2,rewardBonusPercent:0,weights:{octorok:3,pikit:3,moblin:2}},
 {id:"fog",label:"Ομίχλη",chanceDelta:-3,rewardBonusPercent:10,weights:{pikit:4,stalfos:3,gibdo:2,moblin:2}}
];
function hashText(text,seed){let hash=seed>>>0;for(const ch of String(text||""))hash=(hash*33+ch.charCodeAt(0))>>>0;return hash;}
function weatherInfo(date){return WEATHERS[hashText(date,7)%WEATHERS.length];}
function weatherFor(date){return weatherInfo(date).label;}
// Athens clock for conditions; injectable hour/date keeps tests exact.
function conditions(now){
 let date=todayKey(),hour=new Date().getHours();
 if(now&&typeof now==="object"&&!(now instanceof Date)){date=String(now.date||date);hour=Number.isFinite(Number(now.hour))?Number(now.hour):hour;}
 else if(now){try{const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Athens",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}).formatToParts(now instanceof Date?now:new Date(now));const get=t=>parts.find(x=>x.type===t)?.value||"00";date=get("year")+"-"+get("month")+"-"+get("day");hour=Number(get("hour"));}catch(_){}}
 const part=dayPart(hour),weather=weatherInfo(date),night=part.id==="night";
 const weights={...weather.weights};
 if(night){weights.stalfos=(weights.stalfos||1)+3;weights.gibdo=(weights.gibdo||1)+2;weights.moblin=(weights.moblin||1)+2;weights.hinox=(weights.hinox||1)+2;}
 return {date,hour,part,weather,night,shopsOpen:part.shopsOpen,
  chanceDelta:weather.chanceDelta+(night?-5:part.id==="evening"?-2:0),
  rewardBonusPercent:weather.rewardBonusPercent+(night?25:0),weights,
  label:weather.label+" · "+part.label};
}
function enemyWeight(enemyId,cond){return Math.max(1,Number(cond?.weights?.[enemyId])||1);}
function pickWeightedEnemy(candidates,cond,randomValue){
 const list=Array.isArray(candidates)?candidates.filter(Boolean):[];if(!list.length)return null;
 const total=list.reduce((sum,e)=>sum+enemyWeight(e.id,cond),0);
 let roll=(Number.isFinite(Number(randomValue))?Math.max(0,Math.min(0.999999,Number(randomValue))):Math.random())*total;
 for(const enemy of list){roll-=enemyWeight(enemy.id,cond);if(roll<0)return enemy;}
 return list[list.length-1];
}
// Daily shop offer: exactly one discounted purchase per Athens day.
// Eligible wares are consumables only -- anything with an unlock (shields,
// Super Bomb, canonical items) can never be the offer, so no canonical item
// is ever discounted or granted early. The offer ware is chosen from the
// visited shop's own consumable stock, deterministically per date+shop.
const OFFER_WARE_IDS=["heart","bombs_10","bombs_30","arrows_10","red_potion","green_potion","blue_potion","bee"];
function offerEligible(ware){return !!ware&&!ware.unlock&&OFFER_WARE_IDS.includes(ware.id);}
function shopOffer(date,wares,shopId){
 const eligible=(Array.isArray(wares)?wares:[]).filter(offerEligible);
 const discount=10+(hashText(date,37)%3)*5;
 if(!eligible.length)return {ware:null,wareId:"",discount};
 const ware=eligible[hashText(String(date||"")+"|"+String(shopId||""),41)%eligible.length];
 return {ware:ware.name,wareId:ware.id,discount};
}
function offerPrice(basePrice,discount){
 const base=Math.max(0,Math.floor(Number(basePrice)||0));
 if(base<=1)return base;
 return Math.max(1,Math.min(base-1,Math.floor(base*(100-Math.max(0,Math.min(50,Number(discount)||0)))/100)));
}
// Companion fairy (map fairy, not a bottled Fairy / canonical item):
// +1 heart once per day and +5 win points in one road battle per day.
// Both are ledgered in dailyAdventureState[date].companionFairy, which is
// cloud-synced and merge-preserved, so reload/sync never grants them twice.
const FAIRY_HEAL_HEARTS=1,FAIRY_BATTLE_BONUS=5;
function dailyRecord(date){
 try{
  if(typeof dailyAdventureState==="undefined"||!dailyAdventureState)return null;
  if(!dailyAdventureState[date]||typeof dailyAdventureState[date]!=="object")
   dailyAdventureState[date]={earnedSteps:0,goalSteps:5000,bonusPercent:0,unlockedMilestones:[],extraStepMilestones:[],extraStepRewardsApplied:[],darkPathStatus:"locked",darkPathResult:""};
  return dailyAdventureState[date];
 }catch(_){return null;}
}
function persistDaily(){
 try{localStorage.setItem("zeldaTravelerDailyAdventureV1",JSON.stringify(dailyAdventureState));}catch(_){}
 if(typeof queueGameStateSave==="function")queueGameStateSave();
}
function fairyStatus(date){
 const record=typeof dailyAdventureState!=="undefined"?dailyAdventureState?.[date||todayKey()]:null;
 const ledger=record?.companionFairy||{};
 return {healUsed:ledger.healUsed===true,battleHelpUsed:ledger.battleHelpUsed===true};
}
function useFairyHeal(date){
 const day=date||todayKey();
 if(typeof battleState==="undefined"||!battleState)return {ok:false,reason:"no-state"};
 const max=Math.max(3,Math.min(20,Math.floor(Number(battleState.maxHearts)||3)));
 const current=Math.max(0,Math.min(max,Math.floor(Number(battleState.hearts)||0)));
 if(current>=max)return {ok:false,reason:"full",hearts:current,maxHearts:max};
 if(fairyStatus(day).healUsed)return {ok:false,reason:"used",hearts:current,maxHearts:max};
 const record=dailyRecord(day);if(!record)return {ok:false,reason:"no-state"};
 record.companionFairy={...(record.companionFairy||{}),healUsed:true};
 battleState.maxHearts=max;battleState.hearts=Math.min(max,current+FAIRY_HEAL_HEARTS);
 persistDaily();
 if(typeof saveBattleState==="function")saveBattleState();
 return {ok:true,hearts:battleState.hearts,maxHearts:max};
}
function fairyBattleBonus(date){return fairyStatus(date).battleHelpUsed?0:FAIRY_BATTLE_BONUS;}
function consumeFairyBattleHelp(date,battleId){
 const day=date||todayKey();
 if(fairyStatus(day).battleHelpUsed)return false;
 const record=dailyRecord(day);if(!record)return false;
 record.companionFairy={...(record.companionFairy||{}),battleHelpUsed:true,battleId:String(battleId||"").slice(0,120)};
 persistDaily();return true;
}
function achievements(stats){
 const s=stats||{};const out=[];
 if(Number(s.walks)>0)out.push("Πρώτη βόλτα");
 if(Number(s.enemies)>=10)out.push("10 εχθροί στον δρόμο");
 if(Number(s.shops)>0)out.push("Πρώτο κατάστημα");
 if(Number(s.npc)>0)out.push("Φίλος των χωρικών");
 if(Number(s.hidden)>0)out.push("Ανακάλυψη κρυμμένου σημείου");
 if(Number(s.helped)>0)out.push("Βοήθησες φίλο με βήματα");
 return out;
}
function interpolate(a,b,progress){
 const p=Math.max(0,Math.min(1,Number(progress)||0));
 return [a[0]+(b[0]-a[0])*p,a[1]+(b[1]-a[1])*p];
}
function todayKey(){try{return typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);}catch(_){return new Date().toISOString().slice(0,10);}}
function playerKey(){try{return localStorage.getItem("zeldaTravelerActivePlayerId")||"guest";}catch(_){return "guest";}}
function read(){
 try{const all=(typeof readStoredObject==="function"?readStoredObject(KEY):{});const mine=all[playerKey()];
  return mine&&typeof mine==="object"?mine:{date:"",done:{},diary:[],stats:{walks:0,enemies:0,shops:0,npc:0,hidden:0,helped:0},route:"short",hiddenSpots:[]};
 }catch(_){return {date:"",done:{},diary:[],stats:{walks:0,enemies:0,shops:0,npc:0,hidden:0,helped:0},route:"short",hiddenSpots:[]};}
}
function write(state){
 try{const all=(typeof readStoredObject==="function"?readStoredObject(KEY):{});all[playerKey()]=state;localStorage.setItem(KEY,JSON.stringify(all));}catch(_){}
}
function ensureToday(state){
 const today=todayKey();
 if(state.date!==today){state.date=today;state.done={};state.diary=[];}
 return state;
}
function todaySteps(){
 const label=document.getElementById("todayStepsTotal")?.textContent||"";
 const match=label.replace(/\./g,"").match(/(\d+)\s*\//);
 if(match)return Number(match[1]);
 return Math.max(0,Math.floor(Number(window.latestZeldaTodaySteps)||0));
}
function dailyGoal(){return 5000;}
function grantRupees(amount){
 try{
  if(typeof battleState!=="undefined"&&battleState){battleState.rupees=Math.max(0,Math.floor(Number(battleState.rupees)||0))+amount;
   localStorage.setItem("zeldaTravelerBattleState",JSON.stringify(battleState));
   if(typeof queueGameStateSave==="function")queueGameStateSave();}
 }catch(_){}
}
const ACTIVITIES=[
 {id:"mission",label:"Κύρια αποστολή",stat:null},
 {id:"walk",label:"Βόλτα περιοχής",stat:"walks"},
 {id:"shop",label:"Κατάστημα",stat:"shops"},
 {id:"enemy",label:"Εχθρός στον δρόμο",stat:"enemies"},
 {id:"npc",label:"Αποστολή χωρικού",stat:"npc"},
 {id:"hidden",label:"Κρυμμένο σημείο",stat:"hidden"}
];
function thresholds(split){
 return {mission:split.mission,walk:split.mission+split.walk,shop:split.mission+split.walk+split.shop,
  enemy:split.total,npc:split.mission+split.walk,hidden:split.mission+Math.round(split.walk/2)};
}
function complete(id){
 const state=ensureToday(read());const split=splitDay(dailyGoal());const need=thresholds(split)[id]||0;
 if(state.done[id]||todaySteps()<need)return false;
 const mode=window.ZeldaGameModes?.getMode?.()||"story";
 const route=routeChoice(state.route);
 const reward=Math.round((REWARDS[mode]||10)*route.rewardMultiplier);
 state.done[id]=true;
 const activity=ACTIVITIES.find(item=>item.id===id);
 if(activity?.stat)state.stats[activity.stat]=(Number(state.stats[activity.stat])||0)+1;
 if(id==="hidden"){const spot="Κρυμμένο σημείο "+todayKey();if(!state.hiddenSpots.includes(spot))state.hiddenSpots.push(spot);try{window.zeldaParty?.("zeldaPartyHiddenSpot",{spot})?.catch?.(()=>{});}catch(_){}}
 state.diary.push((activity?.label||id)+" ολοκληρώθηκε");
 write(state);render();return true;
}
function render(){
 // User decision 2026-12-20: the «Ροή ημέρας» panel is removed entirely
 // (not moved). Remove any panel an older cached build left in the DOM;
 // the fairy companion on the map is separate and stays.
 document.getElementById("interactiveDayPanel")?.remove();
 renderFairy();
}
function renderFairy(){
 const viewport=document.getElementById("mapViewport");if(!viewport)return;
 let fairy=document.getElementById("interactiveFairy");
 if(!fairy||fairy.tagName!=="BUTTON"){
  const button=document.createElement("button");button.type="button";button.id="interactiveFairy";button.className="interactive-fairy";
  button.textContent="🧚";viewport.appendChild(button);
  if(fairy&&fairy!==button)fairy.remove();
  fairy=button;
  fairy.addEventListener("click",async()=>{
   const status=fairyStatus();
   const full=typeof battleState!=="undefined"&&Number(battleState.hearts||0)>=Number(battleState.maxHearts||0);
   if(status.healUsed){renderFairy();return;}
   if(full){
    if(typeof window.askZeldaConfirm==="function")await window.askZeldaConfirm("Οι καρδιές σου είναι ήδη γεμάτες. Η νεράιδα συνοδός κρατά τη θεραπεία της για όταν λείπει καρδιά.");
    return;
   }
   const ok=typeof window.askZeldaConfirm==="function"
    ?await window.askZeldaConfirm("Η νεράιδα συνοδός μπορεί να σου δώσει +1 καρδιά, μία φορά σήμερα. Να τη χρησιμοποιήσεις τώρα;"):true;
   if(!ok)return;
   const result=useFairyHeal();
   if(result.ok){
    if(typeof renderInventory==="function")renderInventory();
    window.ZeldaWorldTravel?.render?.();window.ZeldaShops?.render?.();renderFairy();
    if(typeof window.askZeldaConfirm==="function")await window.askZeldaConfirm("🧚 Η νεράιδα συνοδός σου έδωσε +1 καρδιά. Καρδιές: "+result.hearts+"/"+result.maxHearts+".");
   }
  });
 }
 const status=fairyStatus();
 // After the player accepts her offer she leaves the map for today and
 // returns tomorrow (the heal ledger is per Athens date).
 fairy.hidden=status.healUsed;
 fairy.title="Νεράιδα συνοδός · πάτα για +1 καρδιά (1 φορά/ημέρα)";
 fairy.setAttribute("aria-label",fairy.title);
 fairy.classList.toggle("is-spent",status.healUsed);
 const marker=document.getElementById("linkMarker");
 if(marker){fairy.style.left=marker.style.left;fairy.style.top=marker.style.top;viewport.appendChild(marker);}
}
function positionOnRoute(){
 const travel=window.ZeldaWorldTravel?.getState?.()||{};const route=travel.route;
 if(!route)return null;
 const from=window.ZeldaWorldMapNodes?.getPoint?.(route.from);
 const to=window.ZeldaWorldMapNodes?.getPoint?.(route.to);
 if(!from||!to||!route.required)return null;
 return interpolate(from,to,Number(route.progress)/Number(route.required));
}
function init(){
 render();if(typeof setInterval==="function")setInterval(()=>{if(document.visibilityState!=="hidden")render();},60000);
}
window.ZeldaInteractiveDay={splitDay,enemyRange,enemyCount,routeChoice,dayPart,weatherFor,weatherInfo,conditions,enemyWeight,pickWeightedEnemy,shopOffer,offerEligible,offerPrice,fairyStatus,useFairyHeal,fairyBattleBonus,consumeFairyBattleHelp,FAIRY_HEAL_HEARTS,FAIRY_BATTLE_BONUS,
 achievements,interpolate,complete,render,positionOnRoute,read:()=>ensureToday(read())};
if(typeof document!=="undefined"){
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
}
})();

/* Animated battles (Shakes & Fidget style), 2026-12-27.
   Pure presentation layer: the battle outcome, probability, item
   consumption, hearts, reward-once and countdown are all decided by the
   existing battle code before/after this runs. This module only shows
   Link striking, the selected items travelling to the enemy, and the
   enemy answering with a projectile that flies into Link's image.
   Tap anywhere on the overlay to skip; prefers-reduced-motion skips
   straight to the result. Sound is tiny WebAudio blips, best-effort. */
(function(){
  "use strict";
  var DAMAGE={sword:12,arrow:9,boomerang:7,bomb:18,magic:16,bee:10,goldenbee:25,fairy:0};
  var ICON={
    sword:{glyph:"⚔️",label:"ΣΠΑΘΙ"},
    arrow:{img:"./images/items/arrows.svg",label:"ΒΕΛΟΣ"},
    boomerang:{img:"./images/items/boomerang.svg",label:"ΜΠΟΥΜΕΡΑΝΓΚ"},
    bomb:{img:"./images/items/bombs.svg",label:"ΒΟΜΒΑ"},
    magic:{img:"./images/items/fire-rod.svg",label:"ΜΑΓΕΙΑ"},
    bee:{img:"./images/items/bee.svg",label:"ΜΕΛΙΣΣΑΚΙ"},
    goldenbee:{img:"./images/items/golden-bee.svg",label:"GOLDEN BEE"},
    fairy:{img:"./images/items/fairy.svg",label:"FAIRY"}
  };
  var audioCtx=null;
  function blip(freq,dur,type,gain){
    try{
      var AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)return;
      if(!audioCtx)audioCtx=new AC();
      if(audioCtx.state==="suspended")audioCtx.resume();
      var osc=audioCtx.createOscillator(),g=audioCtx.createGain();
      osc.type=type||"square";osc.frequency.value=freq;
      g.gain.setValueAtTime(gain||0.04,audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001,audioCtx.currentTime+(dur||0.12));
      osc.connect(g);g.connect(audioCtx.destination);
      osc.start();osc.stop(audioCtx.currentTime+(dur||0.12));
    }catch(e){/* sound is optional */}
  }
  function reducedMotion(){
    try{return window.matchMedia("(prefers-reduced-motion: reduce)").matches;}catch(e){return false;}
  }
  /* Position of an element in the root's local coordinate space.
     offsetLeft/Top chains are used instead of getBoundingClientRect so
     the portrait battle card (rotated 90deg) still maps correctly. */
  function localCenter(el,root){
    var x=0,y=0,node=el;
    while(node&&node!==root){x+=node.offsetLeft||0;y+=node.offsetTop||0;node=node.offsetParent;}
    return {x:x+(el.offsetWidth||0)/2,y:y+(el.offsetHeight||0)/2,w:el.offsetWidth||0,h:el.offsetHeight||0};
  }
  function heartsHtml(current,max){
    return window.ZeldaBattleHistory.battleHeartsHtml(current,max);
  }
  function wait(ms,state){
    return new Promise(function(resolve){
      if(state.skipped){resolve();return;}
      var timer=setTimeout(function(){state.timers.delete(timer);resolve();},ms);
      state.timers.add(timer);
      state.wakers.push(resolve);
    });
  }
  function skipAll(state){
    if(state.skipped)return;
    state.skipped=true;
    state.timers.forEach(function(t){clearTimeout(t);});
    state.timers.clear();
    var wakers=state.wakers.splice(0);
    wakers.forEach(function(w){w();});
  }
  function projectile(overlay,from,to,kind,state,arc){
    return new Promise(function(resolve){
      var el=document.createElement("div");
      el.className="zt-battle-projectile zt-proj-"+kind;
      var icon=ICON[kind]||{};
      if(icon.img){var img=document.createElement("img");img.src=icon.img;img.alt="";el.appendChild(img);}
      else el.textContent=icon.glyph||"✦";
      el.style.left=from.x+"px";el.style.top=from.y+"px";
      overlay.appendChild(el);
      var dx=to.x-from.x,dy=to.y-from.y;
      var dur=state.skipped?0:560;
      var frames=arc
        ?[{transform:"translate(-50%,-50%) rotate(0deg)"},
          {transform:"translate(calc(-50% + "+(dx/2)+"px),calc(-50% + "+(dy/2-Math.max(46,Math.abs(dx)*0.28))+"px)) rotate(200deg)",offset:0.55},
          {transform:"translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px)) rotate(360deg)"}]
        :[{transform:"translate(-50%,-50%) rotate(0deg)"},
          {transform:"translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px)) rotate("+(kind==="boomerang"?540:kind==="arrow"?(dx<0?180:0):120)+"deg)"}];
      var done=false;
      var finish=function(){if(done)return;done=true;el.remove();resolve();};
      if(dur&&el.animate){
        var anim=el.animate(frames,{duration:dur,easing:"cubic-bezier(.3,.6,.4,1)",fill:"forwards"});
        anim.onfinish=finish;
        var timer=setTimeout(finish,dur+120);state.timers.add(timer);
      }else finish();
      if(state.skipped)finish();
    });
  }
  function damageNumber(overlay,at,text,cls){
    var el=document.createElement("div");
    el.className="zt-battle-damage "+(cls||"");
    el.textContent=text;
    el.style.left=at.x+"px";el.style.top=(at.y-30)+"px";
    overlay.appendChild(el);
    setTimeout(function(){el.remove();},1150);
  }
  function impact(overlay,at,kind){
    var el=document.createElement("div");
    el.className="zt-battle-impact"+(kind==="bomb"?" is-bomb":kind==="magic"?" is-magic":"");
    el.textContent=kind==="bomb"?"💥":kind==="magic"?"✨":"💢";
    el.style.left=at.x+"px";el.style.top=at.y+"px";
    overlay.appendChild(el);
    setTimeout(function(){el.remove();},620);
  }
  function flash(el,cls){
    if(!el)return;
    el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);
    setTimeout(function(){el.classList.remove(cls);},720);
  }
  /* opts: {root, enemyEl, linkEl, heartsEl, items:[{type,count}], won,
     damage, heartsBefore, heartsAfter, maxHearts} */
  function play(opts){
    opts=opts||{};
    var root=opts.root;
    if(!root||reducedMotion())return Promise.resolve(false);
    var enemyEl=opts.enemyEl||root.querySelector(".battle-enemy-img,#bossImage");
    var linkEl=opts.linkEl||root.querySelector(".battle-link-img");
    if(!enemyEl||!linkEl)return Promise.resolve(false);
    var items=Array.isArray(opts.items)?opts.items:[];
    var won=!!opts.won;
    var state={skipped:false,timers:new Set(),wakers:[]};
    root.classList.add("zt-battle-animating");
    root.dataset.battleAnimating="true";
    var overlay=document.createElement("div");
    overlay.className="zt-battle-overlay";
    overlay.setAttribute("aria-hidden","true");
    var enemyPos=localCenter(enemyEl,root),linkPos=localCenter(linkEl,root);
    if(!enemyPos.w)enemyPos={x:(root.clientWidth||600)*0.18,y:(root.clientHeight||400)*0.45,w:0,h:0};
    if(!linkPos.w)linkPos={x:(root.clientWidth||600)*0.82,y:(root.clientHeight||400)*0.45,w:0,h:0};
    var hud=document.createElement("div");
    hud.className="zt-battle-hud";
    /* No enemy/Link names and no second hearts row in the HUD: hearts
       live once, above Link on the card (opts.heartsEl). */
    hud.innerHTML='<div class="zt-battle-hud-side">'+
      '<span class="zt-battle-hpbar"><span class="zt-battle-hpfill"></span></span></div>'+
      '<div class="zt-battle-hud-vs">⚔</div>'+
      '<div class="zt-battle-hud-side is-link"></div>'+
      '<div class="zt-battle-skip">Πάτα για παράλειψη ▸▸</div>';
    var hpFill=hud.querySelector(".zt-battle-hpfill");
    overlay.appendChild(hud);
    root.appendChild(overlay);
    overlay.addEventListener("pointerdown",function(event){
      event.preventDefault();event.stopPropagation();skipAll(state);
    },true);
    var enemyHp=100;
    function setEnemyHp(value){
      enemyHp=Math.max(0,Math.min(100,value));
      hpFill.style.width=enemyHp+"%";
      hpFill.classList.toggle("is-low",enemyHp<=30);
    }
    setEnemyHp(100);
    /* Visual damage budget: on a win the bar empties exactly at the end,
       on a loss it stops part-way before the enemy answers. */
    var strikes=[{type:"sword",count:1}];
    items.forEach(function(item){
      if(!item||!DAMAGE.hasOwnProperty(item.type))return;
      var count=Math.max(1,Math.min(10,Math.floor(Number(item.count)||1)));
      strikes.push({type:item.type,count:count});
    });
    var totalDamage=strikes.reduce(function(sum,s){return sum+DAMAGE[s.type]*s.count;},0)||1;
    var hpPerDamage=(won?100:62)/totalDamage;
    function cleanup(){
      overlay.remove();
      root.classList.remove("zt-battle-animating");
      delete root.dataset.battleAnimating;
      [enemyEl,linkEl].forEach(function(el){
        el.classList.remove("zt-battle-hit","zt-battle-lunge-left","zt-battle-lunge-right","zt-battle-fallen");
      });
    }
    var sequence=(async function(){
      await wait(240,state);
      if(Array.isArray(opts.rounds)&&opts.rounds.length){
        for(var r=0;r<opts.rounds.length;r++){
          if(state.skipped)break;
          var ev=opts.rounds[r];
          if(ev.actor==="link"){
            flash(linkEl,"zt-battle-lunge-left");
            blip(ev.type==="sword"?520:ev.type==="bomb"?180:700,0.1,"square",0.035);
            await projectile(overlay,linkPos,enemyPos,ev.type,state,ev.type==="bomb");
            if(ev.type==="boomerang"&&!state.skipped)await projectile(overlay,enemyPos,linkPos,"boomerang",state,true);
            if(ev.miss){damageNumber(overlay,enemyPos,"ΑΣΤΟΧΙΑ","");}
            else{impact(overlay,enemyPos,ev.type);flash(enemyEl,"zt-battle-hit");damageNumber(overlay,enemyPos,(ev.crit?"CRIT ":"")+"-"+ev.damage,ev.crit?"is-win":"");}
            setEnemyHp(ev.enemyHp);
          }else if(ev.actor==="enemy"){
            flash(enemyEl,"zt-battle-lunge-right");
            blip(320,0.12,"sawtooth",0.04);
            await projectile(overlay,enemyPos,linkPos,"magic",state,true);
            if(ev.miss||!(Number(ev.damage)>0)){
              /* Enemy damage 0: Link dodged. No heart is lost; one heart
                 only shrinks/fades and reappears as a visual cue. */
              damageNumber(overlay,linkPos,"ΑΠΕΦΥΓΕ","is-heal");
              flash(linkEl,"zt-battle-dodge");
              if(opts.heartsEl){
                opts.heartsEl.innerHTML=heartsHtml(Math.ceil(ev.linkHearts),opts.maxHearts);
                var fullHearts=opts.heartsEl.querySelectorAll(".heart-full");
                var dodgedHeart=fullHearts[fullHearts.length-1];
                if(dodgedHeart)dodgedHeart.classList.add("zt-heart-dodge");
                setTimeout(function(){if(opts.heartsEl)opts.heartsEl.innerHTML=heartsHtml(Math.ceil(ev.linkHearts),opts.maxHearts);},520);
              }
            }else{
              impact(overlay,linkPos,"magic");flash(linkEl,"zt-battle-hit");
              damageNumber(overlay,linkPos,(ev.crit?"CRIT ":"")+"-"+ev.damage+" ♥","is-link-hit");
              if(opts.heartsEl)opts.heartsEl.innerHTML=heartsHtml(Math.ceil(ev.linkHearts),opts.maxHearts);
            }
          }else{
            blip(880,0.18,"sine",0.05);
            await projectile(overlay,linkPos,{x:linkPos.x,y:linkPos.y-34},"fairy",state,true);
            damageNumber(overlay,linkPos,ev.actor==="fairy"?"🧚 +♥":"🧪 +♥","is-heal");
            if(opts.heartsEl)opts.heartsEl.innerHTML=heartsHtml(Math.ceil(ev.linkHearts),opts.maxHearts);
          }
          await wait(300,state);
        }
        if(!state.skipped){
          if(won){setEnemyHp(0);flash(enemyEl,"zt-battle-fallen");}
          else{flash(linkEl,"zt-battle-fallen");if(opts.heartsEl)opts.heartsEl.innerHTML=heartsHtml(opts.heartsAfter,opts.maxHearts);}
          await wait(700,state);
        }
        return;
      }

      for(var i=0;i<strikes.length;i++){
        var strike=strikes[i];
        for(var n=0;n<strike.count;n++){
          if(state.skipped)break;
          if(strike.type==="fairy"){
            blip(880,0.18,"sine",0.05);
            await projectile(overlay,linkPos,{x:linkPos.x,y:linkPos.y-34},"fairy",state,true);
            if(opts.fairyHeals===false){damageNumber(overlay,linkPos,"+5%","is-heal");}
            else{if(opts.heartsEl)opts.heartsEl.innerHTML=heartsHtml(opts.maxHearts,opts.maxHearts);damageNumber(overlay,linkPos,"+♥","is-heal");}
            await wait(300,state);
            continue;
          }
          flash(linkEl,"zt-battle-lunge-left");
          blip(strike.type==="sword"?520:strike.type==="bomb"?180:700,0.1,"square",0.035);
          var target={x:enemyPos.x+(n-(strike.count-1)/2)*16,y:enemyPos.y+(n%2?14:-10)};
          await projectile(overlay,linkPos,target,strike.type,state,strike.type==="bomb");
          if(strike.type==="boomerang"&&!state.skipped){
            await projectile(overlay,target,linkPos,"boomerang",state,true);
          }
          impact(overlay,target,strike.type);
          flash(enemyEl,"zt-battle-hit");
          blip(strike.type==="bomb"?90:240,strike.type==="bomb"?0.32:0.12,strike.type==="bomb"?"sawtooth":"square",0.05);
          setEnemyHp(enemyHp-DAMAGE[strike.type]*hpPerDamage);
          damageNumber(overlay,target,"-"+DAMAGE[strike.type],"");
          await wait(330,state);
        }
        if(state.skipped)break;
      }
      if(!state.skipped){
        if(won){
          setEnemyHp(0);
          flash(enemyEl,"zt-battle-fallen");
          damageNumber(overlay,enemyPos,"ΝΙΚΗ!","is-win");
          blip(660,0.16,"triangle",0.05);
          setTimeout(function(){blip(880,0.22,"triangle",0.05);},140);
          await wait(720,state);
        }else{
          /* The enemy answers: its attack visibly flies into Link. */
          flash(enemyEl,"zt-battle-lunge-right");
          blip(320,0.12,"sawtooth",0.04);
          var orb=document.createElement("div");
          orb.className="zt-battle-projectile zt-proj-enemy";
          orb.textContent="🔥";
          orb.style.left=enemyPos.x+"px";orb.style.top=enemyPos.y+"px";
          overlay.appendChild(orb);
          var dx=linkPos.x-enemyPos.x,dy=linkPos.y-enemyPos.y;
          await new Promise(function(resolve){
            var done=false,finish=function(){if(done)return;done=true;orb.remove();resolve();};
            if(orb.animate&&!state.skipped){
              var anim=orb.animate([
                {transform:"translate(-50%,-50%) scale(.7)"},
                {transform:"translate(calc(-50% + "+(dx/2)+"px),calc(-50% + "+(dy/2-40)+"px)) scale(1.25)",offset:0.55},
                {transform:"translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px)) scale(1)"}
              ],{duration:580,easing:"cubic-bezier(.3,.6,.4,1)",fill:"forwards"});
              anim.onfinish=finish;
              var timer=setTimeout(finish,720);state.timers.add(timer);
            }else finish();
          });
          impact(overlay,linkPos,"magic");
          flash(linkEl,"zt-battle-hit");
          blip(140,0.28,"sawtooth",0.055);
          var lost=Math.max(0,Math.floor(Number(opts.heartsBefore)||0)-Math.floor(Number(opts.heartsAfter)||0));
          damageNumber(overlay,linkPos,lost>0?"-"+lost+" ♥":"ΗΤΤΑ","is-link-hit");
          if(opts.heartsEl)opts.heartsEl.innerHTML=heartsHtml(opts.heartsAfter,opts.maxHearts);
          await wait(760,state);
        }
      }
    })();
    return sequence.then(function(){cleanup();return true;},function(){cleanup();return false;});
  }
  /* Sequential consumption plan: strikes arrive in throw order with the
     marginal win-chance weight each one contributed. On a win the killing
     strike is chosen in proportion to those weights (sword/base included),
     so the displayed chance is unchanged and only strikes up to the
     killing blow are consumed. On a loss every thrown strike is consumed. */
  /* Shakes & Fidget-style alternating rounds. The displayed total win%
     (already rolled by the caller) decides the outcome; rounds only show
     how it happens: Link and enemy alternate, random damage/miss/crit on
     both sides, enemy HP falls, Link battle hearts fall on every enemy
     hit. Victory with any battle hearts left costs no permanent heart;
     defeat at zero battle hearts costs exactly one permanent heart.
     Selected weapons are thrown first in order, then sword repeats.
     Red/blue potion auto-used when battle hearts are low, green potion
     restores magic for a magic strike, bottled fairy revives at zero.
     Only thrown consumables are consumed. */
  function planRounds(opts){
    opts=opts||{};
    var won=!!opts.won;
    var maxHearts=Math.max(1,Math.floor(Number(opts.maxHearts)||Number(opts.hearts)||3));
    var linkHearts=Math.max(1,Math.min(maxHearts,Number(opts.hearts)||maxHearts));
    var enemyHp=100,enemyPower=Math.max(0,Math.min(6,Number(opts.enemyPower)||1));
    var weapons=(Array.isArray(opts.weapons)?opts.weapons:[]).filter(function(t){return DAMAGE.hasOwnProperty(t)&&t!=="fairy";});
    var potions={red:Math.max(0,Math.floor(Number(opts.potions&&opts.potions.red)||0)),green:Math.max(0,Math.floor(Number(opts.potions&&opts.potions.green)||0)),blue:Math.max(0,Math.floor(Number(opts.potions&&opts.potions.blue)||0))};
    var fairies=Math.max(0,Math.floor(Number(opts.fairies)||0));
    var magicPower=Math.max(0,Number(opts.magicPower)||0),magicCost=Math.max(1,Number(opts.magicCost)||20);
    var rand=typeof opts.random==="function"?opts.random:Math.random;
    var BASE={sword:18,boomerang:12,arrow:16,bomb:26,magic:24,bee:20,goldenbee:30};
    var events=[],thrown=[],potionsUsed={red:0,green:0,blue:0},fairiesUsed=0,wi=0;
    function rollHit(){var r=rand();return r<0.12?{miss:true,crit:false,mult:0}:r<0.27?{miss:false,crit:true,mult:1.8}:{miss:false,crit:false,mult:0.7+rand()*0.6};}
    for(var round=1;round<=24;round++){
      var type=wi<weapons.length?weapons[wi++]:"sword";
      if(type==="magic"&&magicPower<magicCost&&potions.green>0){
        potions.green--;potionsUsed.green++;magicPower=100;
        events.push({actor:"potion",type:"green",round:round,heal:0,enemyHp:enemyHp,linkHearts:linkHearts});
      }
      if(type==="magic")magicPower=Math.max(0,magicPower-magicCost);
      var hit=rollHit();
      if(won&&round>=10)hit={miss:false,crit:false,mult:1}; // guarantee lands as a real hit, never a damaging miss
      var damage=hit.miss?0:Math.max(1,Math.round(BASE[type]*hit.mult));
      if(!won)damage=Math.min(damage,Math.max(0,enemyHp-12)); // enemy survives a defeat
      if(won&&round>=10)damage=Math.max(damage,enemyHp);
      if(damage<=0)hit={miss:true,crit:false,mult:0};
      enemyHp=Math.max(0,enemyHp-damage);
      if(type!=="sword"&&type!=="boomerang")thrown.push(type);
      events.push({actor:"link",type:type,round:round,damage:damage,miss:hit.miss,crit:hit.crit&&damage>0,enemyHp:enemyHp,linkHearts:linkHearts});
      if(enemyHp<=0)break;
      var ehit=rollHit();
      if(!won&&round>=10)ehit={miss:false,crit:false,mult:1};
      var heartDamage=ehit.miss?0:Math.max(0.5,Math.round((0.5+enemyPower*0.25)*ehit.mult*2)/2);
      var canRevive=fairies>0;
      if(won&&!canRevive)heartDamage=Math.min(heartDamage,Math.max(0,linkHearts-0.5));
      if(!won&&round>=10)heartDamage=Math.max(heartDamage,linkHearts);
      if(heartDamage<=0)ehit={miss:true,crit:false,mult:0};
      linkHearts=Math.max(0,linkHearts-heartDamage);
      events.push({actor:"enemy",type:"enemy",round:round,damage:heartDamage,miss:ehit.miss,crit:ehit.crit&&heartDamage>0,enemyHp:enemyHp,linkHearts:linkHearts});
      if(linkHearts<=0){
        if(fairies>0){
          fairies--;fairiesUsed++;linkHearts=Math.max(1,Math.ceil(maxHearts/2));
          events.push({actor:"fairy",type:"fairy",round:round,heal:linkHearts,enemyHp:enemyHp,linkHearts:linkHearts});
          continue;
        }
        break;
      }
      if(linkHearts<=1&&(potions.red>0||potions.blue>0)){
        var color=potions.red>0?"red":"blue";
        potions[color]--;potionsUsed[color]++;
        var heal=maxHearts-linkHearts;linkHearts=maxHearts;
        if(color==="blue")magicPower=100;
        events.push({actor:"potion",type:color,round:round,heal:heal,enemyHp:enemyHp,linkHearts:linkHearts});
      }
    }
    return {events:events,thrown:thrown,potionsUsed:potionsUsed,fairiesUsed:fairiesUsed,
      linkHeartsEnd:linkHearts,enemyHpEnd:enemyHp,won:won,
      permanentHeartLoss:won?0:1,rounds:events.filter(function(e){return e.actor==="link";}).length};
  }
  function planSequential(strikes,won,randomValue){
    var list=(Array.isArray(strikes)?strikes:[]).filter(function(s){return s&&s.type;});
    if(!won)return list.slice();
    var total=list.reduce(function(sum,s){return sum+Math.max(0,Number(s.weight)||0);},0);
    if(total<=0)return list.slice(0,1);
    var roll=(Number.isFinite(Number(randomValue))?Number(randomValue):Math.random())*total;
    for(var i=0;i<list.length;i++){
      roll-=Math.max(0,Number(list[i].weight)||0);
      if(roll<0)return list.slice(0,i+1);
    }
    return list.slice();
  }
  window.ZeldaBattleAnimation={play:play,reducedMotion:reducedMotion,planSequential:planSequential,planRounds:planRounds};
})();
