(function(){
 "use strict";
 const MODE_KEY="zeldaTravelerGameModeV1";
 const ACTIVITY_KEY="zeldaTravelerGameModeActivityV1";
 const MODES={
  story:{label:"Ιστορία",interval:7500,battleSteps:7500,chance:100,dailyCap:2,enemyDifficultyBonus:0,enemyDamageBonus:0,battleWinPenalty:0,bossWinPenalty:0},
  adventure:{label:"Περιπέτεια",interval:3750,battleSteps:3750,chance:100,dailyCap:4,enemyDifficultyBonus:0,enemyDamageBonus:0,battleWinPenalty:0,bossWinPenalty:0},
  excitement:{label:"Ενθουσιασμός",interval:1667,battleSteps:1667,chance:100,dailyCap:9,enemyDifficultyBonus:1,enemyDamageBonus:0,battleWinPenalty:10,bossWinPenalty:10},
  hardcore:{label:"Σίγουρη ήττα",interval:1000,battleSteps:1000,chance:100,dailyCap:20,enemyDifficultyBonus:2,enemyDamageBonus:1,battleWinPenalty:25,bossWinPenalty:25}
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
 function battleTarget(mode,totalSteps){const profile=MODES[mode]||MODES.story;return Math.min(profile.dailyCap,Math.floor(Math.max(0,Number(totalSteps)||0)/profile.battleSteps));}
 function flowAllocation(totalSteps,goalSteps){const total=Math.max(0,Math.floor(Number(totalSteps)||0));const goal=Math.max(1,Math.floor(Number(goalSteps)||5000));const story=Math.min(total,goal);const bonus=Math.min(2000,Math.max(0,total-goal));return {total,goal,story,bonus,exploration:Math.max(0,total-goal-2000),goalDone:story>=goal,bonusDone:bonus>=2000};}
 function processActivityRows(rows,getEarned,options){
  const mode=getMode(),profile=MODES[mode];
  if(!profile.battleSteps||typeof getEarned!=="function")return false;
  const opts=options||{},now=opts.now||new Date(),today=clock(now).date;
  const row=(rows||[]).filter(item=>String(item?.activity_date||"")===today).sort((a,b)=>Number(b.steps||0)-Number(a.steps||0))[0];
  if(!row)return false;
  const earned=Math.max(0,Math.floor(Number(getEarned(row))||0));
  const goal=Math.max(1,Math.floor(Number(opts.goalSteps)||Number(typeof dailyAdventureState!=="undefined"?dailyAdventureState?.[today]?.goalSteps:0)||5000));
  const flow=flowAllocation(earned,goal),target=battleTarget(mode,earned);
  const activity=readActivity();
  let day=activity.date===today?activity:{date:today,processedSteps:0,encounters:0,target:0,explorationChosen:false};
  day.target=target;day.processedSteps=earned;day.flow=flow;
  if(opts.explorationChosen===true)day.explorationChosen=true;
  const spawn=opts.spawnEncounter||(()=>window.ZeldaWorldTravel?.spawnQueuedEncounter?.()||false);
  const pending=opts.hasPendingEncounter||(()=>!!window.ZeldaWorldTravel?.getState?.().pendingEncounter||document.getElementById("bossEncounterPopup")?.open||!document.getElementById("bossVideoScreen")?.hidden);
  const resolved=Number.isFinite(Number(opts.resolvedEncounters))?Math.max(0,Math.floor(Number(opts.resolvedEncounters))):Math.max(0,Math.floor(Number(day.encounters)||0));
  day.encounters=resolved;
  let spawned=false;
  // One popup at a time, but no owed battle is skipped: bulk sync queues
  // every due battle and resolving one lets the caller spawn the next.
  if(flow.exploration>0&&day.explorationChosen&&!pending()&&resolved<target&&spawn()){day.encounters=resolved+1;spawned=true;}
  write(ACTIVITY_KEY,day);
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
 window.ZeldaGameModes={getMode,getProfile,canChange,setMode,processActivityRows,battleTarget,flowAllocation,recordDeath,applyDeathPenalty,render,getLockMessage:lockMessage};
 if(typeof window.addEventListener==="function"){window.addEventListener("focus",render);window.addEventListener("pageshow",render);}
 if(typeof window.setInterval==="function")window.setInterval(()=>{if(document.visibilityState!=="hidden")render();},60000);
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
function weatherFor(date){
 const kinds=["Ηλιοφάνεια","Συννεφιά","Ψιλή βροχή","Άνεμος","Ομίχλη"];
 let hash=0;for(const ch of String(date||""))hash=(hash*33+ch.charCodeAt(0))>>>0;
 return kinds[hash%kinds.length];
}
function shopOffer(date){
 const wares=["Καρδιά","Βέλη","Βόμβες","Κόκκινο φίλτρο","Μέλισσα"];
 let hash=0;for(const ch of String(date||""))hash=(hash*37+ch.charCodeAt(0))>>>0;
 return {ware:wares[hash%wares.length],discount:10+(hash%3)*5};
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
function dailyGoal(){
 const label=document.getElementById("todayStepsTotal")?.textContent||"";
 const match=label.replace(/\./g,"").match(/\/\s*(\d+)/);
 return match?Number(match[1]):5000;
}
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
 if(id==="hidden"){const spot="Κρυμμένο σημείο "+todayKey();if(!state.hiddenSpots.includes(spot))state.hiddenSpots.push(spot);}
 state.diary.push((activity?.label||id)+" ολοκληρώθηκε");
 write(state);render();return true;
}
function render(){
 const host=document.getElementById("interactiveDayPanel");if(!host||document.visibilityState==="hidden")return;
 const state=ensureToday(read());const steps=todaySteps();const goal=dailyGoal();
 const flow=window.ZeldaGameModes?.flowAllocation?.(steps,goal)||{story:Math.min(steps,goal),bonus:Math.min(2000,Math.max(0,steps-goal)),exploration:Math.max(0,steps-goal-2000)};
 const mode=window.ZeldaGameModes?.getMode?.()||"story";
 const target=window.ZeldaGameModes?.battleTarget?.(mode,steps)||0;
 const travel=window.ZeldaWorldTravel?.getState?.()||{};const queue=travel.encounterQueue||{};
 const resolved=queue.date===todayKey()?Math.max(0,Number(queue.resolved)||0):0;
 const part=dayPart(new Date().getHours());const offer=shopOffer(todayKey());
 host.innerHTML=
  '<h3>ΡΟΗ ΗΜΕΡΑΣ · '+part.label+' · '+weatherFor(todayKey())+'</h3>'+
  '<p>1. Ενότητα: '+flow.story.toLocaleString("el-GR")+' / '+goal.toLocaleString("el-GR")+' βήματα</p>'+
  '<p>2. Bonus: '+flow.bonus.toLocaleString("el-GR")+' / 2.000 έξτρα βήματα</p>'+
  '<p>3. Εξερεύνηση / μαγαζί: '+flow.exploration.toLocaleString("el-GR")+' βήματα διαθέσιμα</p>'+
  '<p>Μάχες δρόμου: '+resolved+' / '+target+' ολοκληρωμένες'+(flow.exploration>0&&target>resolved?' · διάλεξε περιοχή ή μαγαζί στον χάρτη για να εμφανιστούν μία-μία':'')+'</p>'+
  '<p>Προσφορά ημέρας: '+offer.ware+' -'+offer.discount+'%'+(part.shopsOpen?"":" · Τα καταστήματα είναι κλειστά τη νύχτα")+'</p>'+
  '<div class="interactive-route"><button type="button" data-flow-map>Χάρτης · εξερεύνηση / μαγαζί</button></div>'+
  (achievements(state.stats).length?'<p>Επιτεύγματα: '+achievements(state.stats).join(" · ")+'</p>':"")+
  (state.diary.length?'<h4>Ημερολόγιο ημέρας</h4><ul>'+state.diary.map(line=>"<li>"+line+"</li>").join("")+"</ul>":"");
 host.querySelector("[data-flow-map]")?.addEventListener("click",()=>document.querySelector('[data-tab="map"]')?.click());
 renderFairy();
}
function renderFairy(){
 const viewport=document.getElementById("mapViewport");if(!viewport)return;
 let fairy=document.getElementById("interactiveFairy");
 if(!fairy){fairy=document.createElement("span");fairy.id="interactiveFairy";fairy.className="interactive-fairy";
  fairy.textContent="🧚";fairy.title="Νεράιδα συνοδός";viewport.appendChild(fairy);}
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
 const missions=document.getElementById("tab-missions");
 if(missions&&!document.getElementById("interactiveDayPanel")){
  const panel=document.createElement("section");
  panel.id="interactiveDayPanel";panel.className="interactive-day-panel style-01";
  missions.appendChild(panel);
 }
 render();if(typeof setInterval==="function")setInterval(()=>{if(document.visibilityState!=="hidden")render();},60000);
}
window.ZeldaInteractiveDay={splitDay,enemyRange,enemyCount,routeChoice,dayPart,weatherFor,shopOffer,
 achievements,interpolate,complete,render,positionOnRoute,read:()=>ensureToday(read())};
if(typeof document!=="undefined"){
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
}
})();
