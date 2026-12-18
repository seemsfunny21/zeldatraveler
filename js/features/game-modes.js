(function(){
 "use strict";
 const MODE_KEY="zeldaTravelerGameModeV1";
 const ACTIVITY_KEY="zeldaTravelerGameModeActivityV1";
 const MODES={
  story:{label:"Ιστορία",interval:0,chance:0,dailyCap:0,enemyDifficultyBonus:0,enemyDamageBonus:0,battleWinPenalty:0,bossWinPenalty:0},
  adventure:{label:"Περιπέτεια",interval:1000,chance:35,dailyCap:3,enemyDifficultyBonus:0,enemyDamageBonus:0,battleWinPenalty:0,bossWinPenalty:0},
  excitement:{label:"Ενθουσιασμός",interval:500,chance:55,dailyCap:5,enemyDifficultyBonus:1,enemyDamageBonus:0,battleWinPenalty:10,bossWinPenalty:10},
  hardcore:{label:"Σίγουρη ήττα",interval:300,chance:75,dailyCap:7,enemyDifficultyBonus:2,enemyDamageBonus:1,battleWinPenalty:25,bossWinPenalty:25}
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
 function readActivity(){const saved=read(ACTIVITY_KEY,{});return saved&&typeof saved==="object"?saved:{};}
 function processActivityRows(rows,getEarned,options){
  const mode=getMode(),profile=MODES[mode];
  if(mode==="story"||!profile.interval||typeof getEarned!=="function")return false;
  const opts=options||{},now=opts.now||new Date(),today=clock(now).date;
  const row=(rows||[]).filter(item=>String(item?.activity_date||"")===today).sort((a,b)=>Number(b.steps||0)-Number(a.steps||0))[0];
  if(!row)return false;
  const earned=Math.max(0,Math.floor(Number(getEarned(row))||0));
  const activity=readActivity();
  let day=activity.date===today?activity:{date:today,processedSteps:0,nextCheck:profile.interval,encounters:0};
  if(earned<day.processedSteps){
   day.processedSteps=earned;
  }
  const spawn=opts.spawnEncounter||(()=>window.ZeldaWorldTravel?.spawnDarkPathEncounter?.()||false);
  const pending=opts.hasPendingEncounter||(()=>!!window.ZeldaWorldTravel?.getState?.().pendingEncounter||document.getElementById("bossEncounterPopup")?.open||!document.getElementById("bossVideoScreen")?.hidden);
  const random=opts.random||Math.random;
  let checks=0,spawned=0;
  // Steps often arrive in one bulk sync. Backlogged thresholds must not
  // queue back-to-back battles: once a battle is pending or has just
  // spawned, consume every threshold up to the current total so the next
  // check needs genuinely new steps beyond it.
  const skipBacklog=()=>{day.nextCheck=Math.max(day.nextCheck,(Math.floor(earned/profile.interval)+1)*profile.interval);};
  while(day.nextCheck<=earned&&checks<500){
   if(pending()){skipBacklog();break;}
   checks++;
   if(day.encounters<profile.dailyCap&&random()*100<profile.chance){
    if(spawn()){day.encounters++;spawned++;skipBacklog();break;}
   }
   day.nextCheck+=profile.interval;
  }
  if(day.encounters>=profile.dailyCap&&day.nextCheck<=earned)day.nextCheck=(Math.floor(earned/profile.interval)+1)*profile.interval;
  day.processedSteps=earned;
  write(ACTIVITY_KEY,day);
  return spawned>0;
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
 window.ZeldaGameModes={getMode,getProfile,canChange,setMode,processActivityRows,recordDeath,applyDeathPenalty,render,getLockMessage:lockMessage};
 if(typeof window.addEventListener==="function"){window.addEventListener("focus",render);window.addEventListener("pageshow",render);}
 if(typeof window.setInterval==="function")window.setInterval(render,30000);
 render();
})();