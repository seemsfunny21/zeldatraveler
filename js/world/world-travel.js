(function(){
 "use strict";
 const panel=document.getElementById("worldTravelPanel");
 const destinationList=document.getElementById("worldTravelDestinations");
 const ids=["worldTravelDestination","worldTravelStart","worldTravelDescription","worldTravelProgress","travelEncounterCard","travelEncounterTitle","travelEncounterImage","travelEncounterText","travelEncounterResult","travelEncounterActions","travelEncounterContinueBtn","travelFightBtn","travelBoomerangBtn","travelBombBtn","travelArrowBtn","travelBeeBtn","travelGoldenBeeBtn","travelMagicBtn","travelFairyBtn","travelRetreatBtn"];
 const el=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
 // The encounter dialog must not remain inside the Map tab: navigation can
 // hide that tab while an encounter is active. Moving the native dialog to
 // body keeps a restored pending battle visible
 // and interactive regardless of which navigation tab is active.
 if(el.travelEncounterCard&&el.travelEncounterCard.parentElement!==document.body){
  document.body.appendChild(el.travelEncounterCard);
 }
 // A restored pending encounter may render while the account or another
 // native dialog is still open. Retry when that blocking dialog closes.
 document.addEventListener("close",event=>{
  const closed=event.target;
  if(closed instanceof HTMLDialogElement&&closed!==el.travelEncounterCard&&worldTravelState?.pendingEncounter){
   render();
  }
 },true);
 let config=null;
 let busy=false;
 let battleResultCountdownTimer=null;
 let battleResultCountdownBattleId="";
 let battleResultCountdownDeadline=0;
 let battleCloudRetryTimer=null;
 let battleCloudRetryDelay=2000;
 let enemyVideoBattleId="";
 let outcomeVideoBattleId="";
 const validDate=value=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||""));if(!m)return false;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3];};
 const today=()=>typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
 const currentLocation=()=>worldTravelState?.isFreeRoam&&worldTravelState.location?worldTravelState.location:(currentAdventureLocation||getCurrentAdventureLocation());
 // Steps already walked above today's goal are real exploration steps.
 // They immediately cover a recovery/route started later the same day
 // (e.g. 14,415 steps, goal 12,000, extra 2,000: the 100-step return home
 // is already covered and must not demand 100 brand-new steps).
 function availableExtraToday(rows){
  const date=today();
  const record=(typeof dailyAdventureState!=="undefined"&&dailyAdventureState)?dailyAdventureState[date]:null;
  if(record&&(Number(record.earnedSteps)>0||Number(record.partyReceivedSteps)>0))return Math.min(7000,Math.max(0,Math.floor(Number(record.earnedSteps)||0)-5000)+Math.max(0,Math.floor(Number(record.partyReceivedSteps)||0)));
  const row=(rows||latestZeldaActivityRows||[]).find(item=>String(item.activity_date)===date);
  if(!row)return 0;
  const goal=5000; // fixed story goal (locked math), never adaptive
  return Math.max(0,getEarned(row)-goal);
 }
 function todayGoal(){return 5000;} // fixed story goal (locked math)
 function todayTotal(rows){const record=(typeof dailyAdventureState!=="undefined"&&dailyAdventureState)?dailyAdventureState[today()]:null;if(record&&Number(record.earnedSteps)>0)return Math.floor(Number(record.earnedSteps)||0);const row=(rows||latestZeldaActivityRows||[]).find(item=>String(item.activity_date)===today());return row?getEarned(row):0;}
 function flowToday(rows){const received=dailyAdventureState?.[today()]?.partyReceivedSteps||0;return window.ZeldaGameModes?.flowAllocation?.(todayTotal(rows),todayGoal(),received)||{total:todayTotal(rows),goal:todayGoal(),story:0,bonus:Math.min(2000,availableExtraToday(rows)),exploration:Math.max(0,availableExtraToday(rows)-2000)};}
 function ensureQueue(){const date=today();if(!worldTravelState.encounterQueue||worldTravelState.encounterQueue.date!==date)worldTravelState.encounterQueue={date,resolved:0,explorationChosen:false,returnDebt:0,returnDestination:""};return worldTravelState.encounterQueue;}
 // Battle reminder notifications were removed end-to-end (web bridge +
 // Android worker/permission). Owed battles stay only as map avatars the
 // player taps; clear any legacy timed-reminder state so it can neither
 // delay a battle nor reopen one by itself.
 function clearLegacyBattleReminder(){
  try{localStorage.removeItem("zeldaTravelerNextBattleAt");}catch(error){}
  if(worldTravelState&&"nextBattleReminderAt" in worldTravelState)delete worldTravelState.nextBattleReminderAt;
 }
 function returnCost(destination){if(["Link's House","Hyrule Castle","Sanctuary"].includes(destination))return 100;if(["Kakariko Village","Eastern Hyrule","Lost Woods","Haunted Grove","Graveyard","Magic Shop"].includes(destination))return 500;return 1000;}
 function chooseExploration(persistNow=true){const q=ensureQueue();if(!q.explorationChosen){q.explorationChosen=true;if(persistNow)persist();}return processEncounterQueue();}
 function processEncounterQueue(rows,explicitOpen,preferredEnemyId,preferredSlot){clearLegacyBattleReminder();const q=ensureQueue();const flow=flowToday(rows);
  if(!window.ZeldaGameModes?.processActivityRows)return false;
  // Real rows (today + yesterday) so yesterday's exploration can become
  // owed carry-over battles; fall back to today's synced total.
  const activityRows=Array.isArray(rows)&&rows.length?rows:[{activity_date:today(),steps:flow.total,earnedSteps:flow.total}];
  const run=onlyCarry=>window.ZeldaGameModes.processActivityRows(activityRows,row=>Number.isFinite(Number(row.earnedSteps))&&row.activity_date===today()&&!Array.isArray(rows)?Number(row.earnedSteps):getEarned(row),{explorationChosen:q.explorationChosen,resolvedEncounters:q.resolved,onlyCarry:onlyCarry===true,spawnEncounter:meta=>explicitOpen===true?spawnQueuedEncounter(meta,(!preferredSlot||(String(meta?.date||"")===String(preferredSlot.date||"")&&Number(meta?.index||0)===Number(preferredSlot.index||0)))?preferredEnemyId:""):false,hasPendingEncounter:()=>explicitOpen!==true||!!worldTravelState.pendingEncounter||document.getElementById("bossEncounterPopup")?.open||!document.getElementById("bossVideoScreen")?.hidden});
  // Yesterday's owed battles open before the new day, even while a
  // death-return debt is still being paid from today's exploration.
  if(run(true))return true;
  if(q.returnDebt>0){const paid=Math.min(q.returnDebt,flow.exploration);if(paid>0){q.returnDebt-=paid;persist();}if(q.returnDebt>0)return false;if(q.returnDestination){worldTravelState.location=q.returnDestination;currentAdventureLocation=q.returnDestination;worldTravelState.isFreeRoam=true;q.returnDestination="";worldTravelState.recovery=null;persist();window.ZeldaTraveler?.refreshWorldMap?.();}}
  return run(false);}
 const isDarkLocation=location=>["Dark World","Palace of Darkness","Great Swamp","Skull Woods","Village of Outcasts","Pyramid Shop","Pyramid of Power","Ice Palace","Ice Lake","Lake of Ill Omen","Skeleton Forest","Misery Mire","Turtle Rock","Ganon's Tower"].includes(location);
 const currentChapter=()=>{const index=typeof activeQuestIndex!=="undefined"?activeQuestIndex:0;return typeof QUESTS!=="undefined"&&QUESTS[index]?Number(QUESTS[index].chapter)||1:1;};
 // Half Magic (Mad Batter) halves magic costs once earned.
 function magicCost(){
  const base=Math.max(1,Number(config?.combat?.magic_cost)||20);
  const owned=typeof unlockedItemNames!=="undefined"&&unlockedItemNames.has("Half Magic");
  return owned?Math.ceil(base/2):base;
 }
 function destinationUnlocked(destination){
  if(!config||!Array.isArray(config.world_locations)||!config.world_locations.includes(destination))return false;
  const rule=config?.world_location_unlocks?.[destination]||{chapter:1};
  if(rule.requiresEvent&&(typeof hasZeldaStoryEvent!=="function"||!hasZeldaStoryEvent(rule.requiresEvent)))return false;
  if(rule.completedChapter){
   const required=Number(rule.completedChapter)||1;
   return (typeof completedChapters!=="undefined"&&completedChapters.has(required))||currentChapter()>required;
  }
  const required=Number(rule.chapter)||1;
  const questIndex=typeof QUESTS!=="undefined"&&Array.isArray(QUESTS)?QUESTS.findIndex(quest=>Number(quest.chapter)===required):-1;
  if(questIndex>=0&&typeof isZeldaChapterUnlocked==="function")return isZeldaChapterUnlocked(questIndex);
  return currentChapter()>=required||(required>1&&typeof completedChapters!=="undefined"&&completedChapters.has(required-1));
 }
 const escapeText=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
 function renderDestinationChoices(location,route,pending){
  if(!destinationList||!el.worldTravelDestination)return;
  const destinations=Array.isArray(config.world_locations)?config.world_locations:[];
  const previousSelection=el.worldTravelDestination.value;
  el.worldTravelDestination.innerHTML=destinations.map(name=>'<option value="'+escapeText(name)+'">'+escapeText(name)+'</option>').join("");
  const recovery=worldTravelState.recovery&&!route?worldTravelState.recovery:null;
  if(recovery)el.worldTravelDestination.value=recovery.destination;
  else if(route)el.worldTravelDestination.value=route.to;
  else if(destinations.includes(previousSelection)&&destinationUnlocked(previousSelection))el.worldTravelDestination.value=previousSelection;
  else el.worldTravelDestination.value=location;
  const selected=el.worldTravelDestination.value;
  const groups=[
   {title:"☀️ ΦΩΤΕΙΝΟΣ ΚΟΣΜΟΣ",items:destinations.filter(name=>!isDarkLocation(name))},
   {title:"🌙 ΣΚΟΤΕΙΝΟΣ ΚΟΣΜΟΣ",items:destinations.filter(name=>isDarkLocation(name))}
  ];
  destinationList.innerHTML=groups.map(group=>{
   const cards=group.items.map(name=>{
    const unlocked=destinationUnlocked(name),active=selected===name,here=location===name;
    const rule=config.world_location_unlocks?.[name]||{};
    const gate=rule.requiresEvent?"Απαιτείται γεγονός ιστορίας":rule.completedChapter?"Μετά το κεφάλαιο "+String(rule.completedChapter).padStart(2,"0"):"Κεφάλαιο "+String(rule.chapter||1).padStart(2,"0");
    const status=!unlocked?"🔒 "+gate:here?"ΤΡΕΧΟΥΣΑ ΤΟΠΟΘΕΣΙΑ":active?"ΕΠΙΛΕΓΜΕΝΗ":"ΔΙΑΘΕΣΙΜΗ";
    return '<button type="button" class="world-destination-card'+(active?' is-selected':'')+(here?' is-current':'')+'" data-world-destination="'+escapeText(name)+'" aria-pressed="'+(active?'true':'false')+'" '+(!unlocked||!!route||!!pending||!!recovery?'disabled':'')+'><strong>'+escapeText(name)+'</strong><span>'+status+'</span></button>';
   }).join("");
   return '<section class="world-destination-group"><h4>'+group.title+'</h4><div class="world-destination-grid">'+cards+'</div></section>';
  }).join("");
 }
 function persist(){
  if(Array.isArray(worldTravelState.encounterHistory)&&worldTravelState.encounterHistory.length>200)worldTravelState.encounterHistory=worldTravelState.encounterHistory.slice(-200);
  const localTravelSnapshot=JSON.parse(JSON.stringify(worldTravelState));
  if(localTravelSnapshot.pendingEncounter)delete localTravelSnapshot.pendingEncounter.cloudSyncPending;
  localStorage.setItem("zeldaTravelerWorldTravelV1",JSON.stringify(localTravelSnapshot));
  localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation||"");
  // This synchronous marker lets startup distinguish unsent local battle
  // progress from the last snapshot confirmed by the cloud.
  localStorage.setItem("zeldaTravelerWorldTravelLocalUpdatedAt",String(Date.now()));
  if(typeof queueGameStateSave==="function")return queueGameStateSave(true);
  return Promise.resolve(true);
 }
 function currentPendingBattle(enemy){
  const pending=worldTravelState.pendingEncounter;
  if(!pending?.resolved)return null;
  if(enemy?.battleId&&pending.battleId&&pending.battleId!==enemy.battleId)return null;
  return pending;
 }
 async function finishAcknowledgedBattle(enemy){
  const pending=currentPendingBattle(enemy);
  if(!pending?.resultAcknowledged)return false;
  worldTravelState.pendingEncounter=null;
  const cleared=await persist();
  if(cleared===true){render();processEncounterQueue();return true;}
  pending.cloudSyncPending=true;
  worldTravelState.pendingEncounter=pending;
  persist();render();scheduleBattleCloudRetry(pending);
  return false;
 }
 function scheduleBattleCloudRetry(enemy,delay=battleCloudRetryDelay){
  const pending=currentPendingBattle(enemy);
  if(!pending||(!pending.cloudSyncPending&&!pending.resultAcknowledged)||battleCloudRetryTimer)return;
  battleCloudRetryTimer=setTimeout(async()=>{
   battleCloudRetryTimer=null;
   const current=currentPendingBattle(pending);
   if(!current||(!current.cloudSyncPending&&!current.resultAcknowledged))return;
   try{
    current.cloudSyncPending=false;
    const saved=await (typeof queueGameStateSave==="function"?queueGameStateSave(true):Promise.resolve(false));
    const afterSave=currentPendingBattle(current);
    if(saved===true&&afterSave){
     battleCloudRetryDelay=2000;
     if(afterSave.resultAcknowledged)await finishAcknowledgedBattle(afterSave);
     else render();
     return;
    }
    if(afterSave)afterSave.cloudSyncPending=true;
   }catch(error){
    const afterError=currentPendingBattle(current);
    if(afterError)afterError.cloudSyncPending=true;
    console.warn("Background battle save retry failed:",error);
   }
   battleCloudRetryDelay=Math.min(30000,Math.max(2000,battleCloudRetryDelay*2));
   scheduleBattleCloudRetry(currentPendingBattle(current)||current,battleCloudRetryDelay);
  },Math.max(1000,delay));
 }
 window.addEventListener("zelda:cloud-state-ready",()=>{
  const pending=worldTravelState.pendingEncounter;
  if(!pending?.resolved||(!pending.cloudSyncPending&&!pending.resultAcknowledged))return;
  if(battleCloudRetryTimer){clearTimeout(battleCloudRetryTimer);battleCloudRetryTimer=null;}
  battleCloudRetryDelay=1000;
  scheduleBattleCloudRetry(pending,250);
 });
 window.addEventListener("online",()=>{
  if(battleCloudRetryTimer){clearTimeout(battleCloudRetryTimer);battleCloudRetryTimer=null;}
  battleCloudRetryDelay=1000;
  scheduleBattleCloudRetry(worldTravelState.pendingEncounter,1000);
 });
 function renderBattleHistory(){
  const list=document.getElementById("battleHistoryList"),summary=document.getElementById("battleHistorySummary");
  if(!list||!summary)return;
  const rows=Array.isArray(worldTravelState.encounterHistory)?worldTravelState.encounterHistory:[];
  const normalized=rows.map((entry,index)=>{
   if(entry&&typeof entry==="object")return {...entry,_index:index};
   const parts=String(entry||"").split(":");
   return {date:parts[0]||"",enemyId:parts[1]||"",action:parts[2]||"fight",result:parts[3]||"unknown",name:parts[1]||"Άγνωστος εχθρός",_index:index};
  }).reverse();
  summary.textContent="Σύνολο αναμετρήσεων: "+normalized.length;
  if(!normalized.length){list.innerHTML='<p class="battle-history-empty">Δεν έχουν καταγραφεί μάχες ακόμη. Οι επόμενες αναμετρήσεις θα εμφανιστούν εδώ.</p>';return;}
  const resultLabel=result=>result==="win"?"ΝΙΚΗ":result==="retreat"?"ΥΠΟΧΩΡΗΣΗ":"ΗΤΤΑ";
  // Enemy icon for every entry, including old saves that only kept a name
  // or a boss id. Unknown enemies fall back to a real existing icon instead
  // of hiding the image (seemsfunny saw icons only on the first 3 rows).
  const ENEMY_ICON_BY_NAME={"octorok":"octorok","moblin":"moblin","zora":"zora","leever":"leever","hinox":"hinox","pikit":"pikit","stalfos":"stalfos","gibdo":"gibdo"};
  const enemyIcon=entry=>{
   const id=String(entry.enemyId||entry.id||"").trim().toLocaleLowerCase("en");
   const name=String(entry.name||"").trim().toLocaleLowerCase("en");
   const fromConfig=(config?.enemies||[]).find(item=>String(item.id)===id||String(item.name).toLocaleLowerCase("en")===name);
   if(fromConfig?.image)return "./"+String(fromConfig.image).replace(/^\.\//,"");
   if(ENEMY_ICON_BY_NAME[id])return "./images/enemies/"+ENEMY_ICON_BY_NAME[id]+".svg";
   if(ENEMY_ICON_BY_NAME[name])return "./images/enemies/"+ENEMY_ICON_BY_NAME[name]+".svg";
   if(entry.type==="boss"&&/^[a-z0-9_]+$/.test(id))return "./images/bosses/"+id+".svg";
   const bossByName=(window.BATTLE_DATA?.bosses||[]).find(boss=>String(boss.name).toLocaleLowerCase("en")===name);
   if(bossByName?.image)return "./"+String(bossByName.image).replace(/^\.\//,"");
   return "./images/enemies/moblin.svg";
  };
  const enemyIconImg=(entry,label)=>'<img class="battle-history-enemy-image" src="'+escapeText(enemyIcon(entry))+'" alt="'+escapeText(label||entry.name||entry.enemyId||"Εχθρός")+'" loading="lazy" onerror="this.onerror=null;this.src=\'./images/enemies/moblin.svg\'">';
  const formatWhen=entry=>{
   const recorded=entry.recordedAt?new Date(entry.recordedAt):null;
   if(recorded&&Number.isFinite(recorded.getTime()))return recorded.toLocaleString("el-GR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});
   return String(entry.date||"");
  };
  const detailLine=entry=>{
   const known=(value,min,max)=>{
    if(value===null||value===undefined||typeof value==="boolean")return null;
    if(typeof value==="string"&&!value.trim())return null;
    const number=Number(value);if(!Number.isFinite(number))return null;
    const integer=Math.floor(number);return integer<min||integer>max?null:integer;
   };
   const chance=known(entry.chance,1,100),damage=known(entry.damage,0,20);
   const heartsBefore=known(entry.heartsBefore,1,20),heartsAfter=known(entry.heartsAfter,0,20),maxHearts=known(entry.maxHearts,1,20);
   const impossibleZeroBundle=chance===null&&damage===0&&heartsBefore===null&&heartsAfter===0&&maxHearts===null;
   const parts=[];
   if(chance!==null)parts.push("Πιθανότητα νίκης: <b>"+chance+"%</b>");
   if(damage!==null&&!impossibleZeroBundle)parts.push("Ζημιά: <b>"+damage+"</b>");
   if(heartsBefore!==null&&heartsAfter!==null&&!impossibleZeroBundle){
    parts.push("Καρδιές: <b>"+heartsBefore+" → "+heartsAfter+(maxHearts!==null?"/"+maxHearts:"")+"</b>");
   }
   if(typeof entry.wentHome==="boolean")parts.push(entry.wentHome?"<b>Επέστρεψε σπίτι</b>":"Δεν επέστρεψε σπίτι");
   if(!parts.length||impossibleZeroBundle||(chance===null&&damage===null&&heartsBefore===null)){
    const home=typeof entry.wentHome==="boolean"?(entry.wentHome?" · <b>Επέστρεψε σπίτι</b>":" · Δεν επέστρεψε σπίτι"):"";
    return "Παλαιότερη εγγραφή χωρίς αναλυτικά στοιχεία"+home;
   }
   return parts.join(" · ");
  };
  const recent=normalized.map(entry=>{
   const sequenceValue=entry.sequence===null||entry.sequence===undefined||entry.sequence===""?null:Math.floor(Number(entry.sequence));
   const sequence=Number.isFinite(sequenceValue)&&sequenceValue>0&&normalized.filter(other=>Math.floor(Number(other.sequence))===sequenceValue).length===1?"#"+sequenceValue+" · ":"";
   const route=entry.origin||entry.destination?'<small>'+escapeText(entry.origin||"")+(entry.destination&&entry.destination!==entry.origin?" → "+escapeText(entry.destination):"")+'</small>':"";
   return '<article class="battle-history-entry battle-history-recent">'+enemyIconImg(entry)+'<div class="battle-history-recent-info"><div class="battle-history-entry-head"><strong>'+escapeText(entry.name||entry.enemyId||"Άγνωστος εχθρός")+'</strong><span class="battle-history-result is-'+escapeText(entry.result||"loss")+'">'+resultLabel(entry.result)+'</span></div><p>'+escapeText(sequence+formatWhen(entry))+'</p><div class="battle-history-detail">'+detailLine(entry)+'</div>'+route+'</div></article>';
  }).join("");
  const grouped=new Map();
  normalized.forEach(entry=>{
   const key=String(entry.enemyId||"").trim().toLocaleLowerCase("en")||String(entry.name||"unknown").trim().toLocaleLowerCase("en");
   if(!grouped.has(key))grouped.set(key,{id:String(entry.enemyId||""),name:String(entry.name||entry.enemyId||"Άγνωστος εχθρός"),battles:0,wins:0,losses:0,retreats:0});
   const stats=grouped.get(key);stats.battles++;
   if(entry.result==="win")stats.wins++;else if(entry.result==="retreat")stats.retreats++;else stats.losses++;
  });
  const totals=Array.from(grouped.values()).map(enemy=>{
   return '<article class="battle-history-entry battle-history-enemy">'+enemyIconImg({enemyId:enemy.id,name:enemy.name},enemy.name)+'<div class="battle-history-enemy-info"><strong>'+escapeText(enemy.name)+'</strong><div class="battle-history-counts"><span>Μάχες: <b>'+enemy.battles+'</b></span><span class="is-win">Νίκες: <b>'+enemy.wins+'</b></span><span class="is-loss">Ήττες: <b>'+enemy.losses+'</b></span><span>Υποχωρήσεις: <b>'+enemy.retreats+'</b></span></div></div></article>';
  }).join("");
  list.innerHTML='<h4 class="battle-history-heading">ΠΡΟΣΦΑΤΕΣ ΜΑΧΕΣ</h4>'+recent+'<h4 class="battle-history-heading">ΣΥΝΟΛΑ ΑΝΑ ΕΧΘΡΟ</h4>'+totals;
 }
 document.querySelector('[data-settings-open="battles"]')?.addEventListener("click",renderBattleHistory);
 function getEarned(row){
  const date=String(row.activity_date||"");
  const baseline=Math.max(0,Math.floor(Number(zeldaResetBaselineByDate?.[date])||0));
  return Math.max(0,Math.floor(Number(row.steps)||0)-baseline);
 }
 function pruneInvalidBattleSelections(pending){
  if(!pending||pending.resolved)return;
  const magicAvailable=["Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna"].some(item=>unlockedItemNames.has(item));
  const valid={boomerang:unlockedItemNames.has("Boomerang")||unlockedItemNames.has("Magical Boomerang"),bomb:unlockedItemNames.has("Bombs")&&Number(battleState.bombs||0)>=1,arrow:Number(battleState.arrows||0)>=1&&unlockedItemNames.has("Bow"),bee:Number(battleState.bees||0)>=1,goldenbee:Number(battleState.goldenBees||0)>=1,magic:magicAvailable&&Number(battleState.magicPower||0)>=magicCost(),fairy:Number(battleState.fairies||0)>=1&&Number(battleState.hearts||0)<Number(battleState.maxHearts||0)};
  let changed=false;
  [...selectedBattleItems].forEach(item=>{if(!valid[item]){selectedBattleItems.delete(item);changed=true;}});
  if(changed)pending.selectedItems=[...selectedBattleItems];
 }
 function calculateEncounterChance(pending,selectedItems){
  window.ensureZeldaSwordShieldForCurrentProgress?.();
  if(!pending||!config)return 0;
  const selected=selectedItems||selectedBattleItems;
  const quantities=arguments.length>2&&arguments[2]&&typeof arguments[2]==="object"?arguments[2]:(pending?.selectedQuantities||{});
  const difficulty=Math.max(1,Math.min(4,Math.floor(Number(pending.difficulty)||1)));
  const requirements=supplyRequirements[difficulty];
  let chance=Number(config.combat.base_win_percent)||65;
  const effectiveHearts=selected.has("fairy")?Number(battleState.maxHearts||battleState.hearts||0):Number(battleState.hearts||0);
  chance+=(effectiveHearts-pending.difficulty)*Number(config.combat.heart_advantage_points||5);
  if(unlockedItemNames.has("Master Sword")||unlockedItemNames.has("Tempered Sword")||unlockedItemNames.has("Golden Sword")||unlockedItemNames.has("sword_upgrade"))chance+=Number(config.combat.sword_bonus)||10;
  if(unlockedItemNames.has("Fighter's Shield")||unlockedItemNames.has("Red Shield")||unlockedItemNames.has("Mirror Shield"))chance+=Number(config.combat.shield_bonus)||5;
  if(unlockedItemNames.has("Bow"))chance+=Number(config.combat.bow_bonus)||5;
  const charmTier=Math.max(0,Math.min(3,Number(bonusEquipmentState?.travelers_charm?.tier)||0));
  if(charmTier>0&&Number(bonusEquipmentState?.travelers_charm?.durability||0)>0)chance+=charmTier*Number(config.combat.traveler_charm_bonus_per_tier||5);
  if(selected.has("boomerang"))chance+=unlockedItemNames.has("Magical Boomerang")?15:10;
  if(selected.has("bomb"))chance+=(Number(config.combat.bomb_bonus)||20)*Math.min(1,Math.max(0,Number(quantities.bomb)||0)/requirements.bomb);
  if(selected.has("arrow"))chance+=(Number(config.combat.arrow_bonus)||15)*Math.min(1,Math.max(0,Number(quantities.arrow)||0)/requirements.arrow);
  if(selected.has("bee"))chance+=Number(config.combat.bee_bonus)||20;
  if(selected.has("goldenbee"))chance+=Number(config.combat.goldenbee_bonus)||30;
  if(selected.has("magic"))chance+=Number(config.combat.magic_bonus)||25;
  chance-=Number(window.ZeldaGameModes?.getProfile?.().battleWinPenalty||0);
  // Weather/night at spawn time (stored on the encounter, so reload keeps
  // the same odds) plus companion-fairy help if today's +5% is still free.
  chance+=Math.max(-10,Math.min(10,Number(pending.conditionsChanceDelta)||0));
  if(!pending.resolved)chance+=Number(window.ZeldaInteractiveDay?.fairyBattleBonus?.(today())||0);
  return Math.max(Number(config.combat.min_percent)||10,Math.min(95,Math.min(Number(config.combat.max_percent)||95,Math.round(chance))));
 }
 function ensureBattleId(pending){
  if(pending&&!pending.battleId)pending.battleId=window.ZeldaBattleHistory.createBattleId("battle");
  return pending?.battleId||"";
 }
 function render(){
  if(!panel||!config)return;
  const route=worldTravelState.route;
  const pending=worldTravelState.pendingEncounter;
  if(pending&&!pending.resolved)ensureBattleLoadout(pending);
  selectedBattleItems.clear();
  (Array.isArray(pending?.selectedItems)?pending.selectedItems:[]).filter(item=>allowedBattleItems.includes(item)).forEach(item=>selectedBattleItems.add(item));
  pruneInvalidBattleSelections(pending);
  Object.entries(battleItemButtons).forEach(([action,id])=>{const button=el[id];if(button){const selected=selectedBattleItems.has(action);button.classList.toggle("is-selected",selected);button.setAttribute("aria-pressed",String(selected));}});
  const location=currentLocation();
  renderDestinationChoices(location,route,pending);
  if(el.worldTravelDescription)el.worldTravelDescription.textContent="Ο Link βρίσκεται: "+(location||"Άγνωστη περιοχή")+". Επίλεξε μια ξεκλειδωμένη περιοχή για προαιρετική εξερεύνηση. Τα βήματα της διαδρομής δεν αφαιρούνται από την κύρια ιστορία.";
  if(el.worldTravelDestination){
   if(worldTravelState.recovery&&!route){
    el.worldTravelDestination.value=worldTravelState.recovery.destination;
    el.worldTravelDestination.disabled=true;
   }else{
    el.worldTravelDestination.disabled=!!route;
    el.worldTravelDestination.value=route?.to||el.worldTravelDestination.value;
   }
  }
  if(worldTravelState.recovery&&!route&&el.worldTravelDescription){
   const extra=availableExtraToday();
   const requiredRecovery=Math.max(100,Number(worldTravelState.recovery.required)||100);const covered=Math.min(requiredRecovery,Math.max(Number(worldTravelState.recovery.progress)||0,flowToday().exploration));
   el.worldTravelDescription.textContent="Ο Link βρίσκεται στο σπίτι του. Επιστροφή στο "+worldTravelState.recovery.destination+": "+covered.toLocaleString("el-GR")+" / "+requiredRecovery.toLocaleString("el-GR")+" βήματα"+(covered>=requiredRecovery?" · καλύφθηκε από τα βήματα εξερεύνησης ✓":" · απομένουν "+(requiredRecovery-covered).toLocaleString("el-GR")+" νέα βήματα")+". Πάτα την περιοχή στον χάρτη για επιστροφή. Η πρόοδος της ιστορίας διατηρείται.";
  }
  if(el.worldTravelStart){
   const selected=String(el.worldTravelDestination?.value||"");
   el.worldTravelStart.disabled=!!route||!!pending||busy||!selected||!destinationUnlocked(selected)||(!worldTravelState.recovery&&selected===location);
   el.worldTravelStart.textContent=route?"ΔΙΑΔΡΟΜΗ ΣΕ ΕΞΕΛΙΞΗ":worldTravelState.recovery?"ΕΠΙΣΤΡΟΦΗ ΣΤΗΝ ΠΕΡΙΟΧΗ":"ΕΝΑΡΞΗ ΔΙΑΔΡΟΜΗΣ";
  }
  if(el.worldTravelProgress){
   el.worldTravelProgress.hidden=!route;
   el.worldTravelProgress.textContent=route?"Διαδρομή: "+route.from+" → "+route.to+" · "+Math.min(route.progress,route.required).toLocaleString("el-GR")+" / "+route.required.toLocaleString("el-GR")+" βήματα. Η πρόοδος διατηρείται και μεταξύ ημερών.":"";
  }
  if(el.travelEncounterCard){
   const card=el.travelEncounterCard;
   card.dataset.dismissed=pending?"false":"true";card.dataset.resolved=pending?.resolved?"true":"false";
   if(!pending||pending.resultAcknowledged){
    if(card.open)card.close();
    else card.removeAttribute("open");
    card.hidden=true;
    delete card.dataset.modalFallback;
   }else if(outcomeVideoBattleId&&(pending.battleId||pending.id)===outcomeVideoBattleId){
    // Outcome video owns the screen; the resolved card (and its 1s
    // ΝΙΚΗ/ΗΤΤΑ countdown) returns only after the video finishes.
    if(card.open)card.close();else card.removeAttribute("open");card.hidden=true;
   }else if(!pending.resolved&&window.ZeldaEnemyVideo?.has?.(pending.id)&&!window.ZeldaEnemyVideo.isOutcome(pending.id)&&(!pending.videoPlayed||enemyVideoBattleId===(pending.battleId||pending.id))){
    // Enemy video first (tap skips, never blocks): mark before playing so
    // repeated renders/reload can never replay or stack it for this battle.
    pending.videoPlayed=true;persist();
    if(card.open)card.close();else card.removeAttribute("open");card.hidden=true;
    const battleId=pending.battleId||pending.id;
    if(enemyVideoBattleId!==battleId){enemyVideoBattleId=battleId;window.ZeldaEnemyVideo.play(pending.id,()=>{enemyVideoBattleId="";render();});}
   }else{
    // Unhide before promoting the dialog to the top layer. If another native
    // modal is open, defer until its close event rather than hiding the battle.
    card.hidden=false;
    if(!card.open){
     const anotherModalOpen=Array.from(document.querySelectorAll("dialog[open]"))
      .some(dialog=>dialog!==card&&dialog.open);
     if(!anotherModalOpen){
      try{
       if(typeof card.showModal==="function")card.showModal();
       else throw new Error("Native modal dialogs are unavailable");
       delete card.dataset.modalFallback;
      }catch(error){
       // Keep the encounter visible and interactive if showModal is rejected.
       card.setAttribute("open","");
       card.dataset.modalFallback="true";
       console.warn("Zelda pending battle dialog fallback:",error);
      }
     }
    }
   }
   if(pending){
    el.travelEncounterTitle.textContent=(pending.queueLabel?pending.queueLabel+" · ":"")+"ΕΠΙΘΕΣΗ ΣΤΟ ΜΟΝΟΠΑΤΙ";
    if(el.travelEncounterImage){const enemyImage=(config?.enemies||[]).find(enemy=>enemy.id===pending.id)?.image||("images/enemies/"+pending.id+".svg");el.travelEncounterImage.hidden=false;el.travelEncounterImage.alt="";el.travelEncounterImage.onerror=()=>{el.travelEncounterImage.hidden=true;};el.travelEncounterImage.src="./"+enemyImage.replace(/^\.\//,"");}
    const setText=(id,value)=>{const n=document.getElementById(id);if(n)n.textContent=value;};
    ensureBattleId(pending);
    const demoChance=calculateEncounterChance(pending,selectedBattleItems,pending.selectedQuantities);
    const heartsEl=document.getElementById("travelEncounterHearts");
    if(heartsEl){const cur=Math.max(0,Math.min(20,Number(battleState.hearts)||0));const max=Math.max(cur,Math.min(20,Number(battleState.maxHearts)||cur));heartsEl.innerHTML=window.ZeldaBattleHistory.battleHeartsHtml(cur,max);}
    setText("travelEncounterChance",demoChance+"%");
    setText("travelEncounterArrows",String(Number(battleState.arrows||0)));
    setText("travelEncounterBombs",String(Number(battleState.bombs||0)));
    setText("travelEncounterMagic",Number(battleState.magicPower||0)+"/"+Number(battleState.maxMagic||100));
    setText("travelEncounterDifficulty",String(Number(pending.difficulty)||0)+"/5");
    if(!pending.resolved&&el.travelEncounterResult&&!pending.result){
     const condText=pending.conditionsLabel?pending.conditionsLabel+" · πιθανότητα νίκης "+(Number(pending.conditionsChanceDelta)>0?"+":"")+(Number(pending.conditionsChanceDelta)||0)+"%"+(Number(pending.rewardBonusPercent)>0?" · ανταμοιβή +"+pending.rewardBonusPercent+"%":"")+". ":"";
     const fairyText=Number(window.ZeldaInteractiveDay?.fairyBattleBonus?.(today())||0)>0?"🧚 Η νεράιδα συνοδός δίνει +5% σε αυτή τη μάχη (1 φορά/ημέρα).":"";
     el.travelEncounterResult.textContent=condText+fairyText;
    }
    if(el.travelBoomerangBtn)el.travelBoomerangBtn.disabled=!(unlockedItemNames.has("Boomerang")||unlockedItemNames.has("Magical Boomerang"));
    el.travelBombBtn.hidden=!unlockedItemNames.has("Bombs")||Number(battleState.bombs||0)<1;
    el.travelBombBtn.disabled=el.travelBombBtn.hidden;
    el.travelArrowBtn.hidden=!unlockedItemNames.has("Bow")||Number(battleState.arrows||0)<1;
    el.travelArrowBtn.disabled=el.travelArrowBtn.hidden;
    el.travelBeeBtn.disabled=Number(battleState.bees||0)<1;
    el.travelGoldenBeeBtn.disabled=Number(battleState.goldenBees||0)<1;
    const magicAvailable=["Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna"].some(item=>unlockedItemNames.has(item));
    el.travelMagicBtn.disabled=!magicAvailable||Number(battleState.magicPower||0)<magicCost();
    if(el.travelFairyBtn)el.travelFairyBtn.disabled=Number(battleState.fairies||0)<1||Number(battleState.hearts||0)>=Number(battleState.maxHearts||0)||!!pending.resolved;
    // Quantities always reflect what Link actually carries right now.
    const setBtn=(btn,name,small)=>{if(!btn)return;if(name){btn.setAttribute("aria-label",name);btn.title=name;}const n=btn.querySelector("span"),s=btn.querySelector("small");if(n&&name)n.textContent=name;if(s)s.textContent=small;};
    const magicWeapons=["Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna"].filter(item=>unlockedItemNames.has(item));
    setBtn(el.travelBoomerangBtn,unlockedItemNames.has("Magical Boomerang")?"MAGICAL BOOMERANG":"BOOMERANG",(unlockedItemNames.has("Magical Boomerang")?"+15%":"+10%")+" νίκη · δεν καταναλώνεται");
    setBtn(el.travelBombBtn,"ΒΟΜΒΑ","Απόθεμα ×"+Number(battleState.bombs||0)+" · έως +20% · καταναλώνεται");
    setBtn(el.travelArrowBtn,"ΤΟΞΟ","Βέλη ×"+Number(battleState.arrows||0)+" · έως +15%");
    setBtn(el.travelBeeBtn,"ΜΕΛΙΣΣΑΚΙ","×"+Number(battleState.bees||0)+" · +20% νίκη · καταναλώνεται");
    setBtn(el.travelGoldenBeeBtn,"GOLDEN BEE","×"+Number(battleState.goldenBees||0)+" · Σίγουρη νίκη · καταναλώνεται");
    setBtn(el.travelMagicBtn,magicWeapons[0]?magicWeapons[0].toUpperCase():"ΜΑΓΙΚΟ ΟΠΛΟ","Μαγεία "+Number(battleState.magicPower||0)+"/"+Number(battleState.maxMagic||100)+" · +25% νίκη");
    setBtn(el.travelFairyBtn,"FAIRY","×"+Number(battleState.fairies||0)+" · Γεμίζει καρδιές · καταναλώνεται");
    [el.travelBoomerangBtn,el.travelBombBtn,el.travelArrowBtn,el.travelBeeBtn,el.travelGoldenBeeBtn,el.travelMagicBtn,el.travelFairyBtn].forEach(btn=>{if(btn)btn.hidden=btn.disabled;});
    renderBattleQuantityControls(pending);
    el.travelFightBtn.disabled=!!pending.resolved;
    el.travelRetreatBtn.disabled=!!pending.resolved;
    if(el.travelEncounterActions)el.travelEncounterActions.hidden=!!pending.resolved;
    if(el.travelEncounterContinueBtn){el.travelEncounterContinueBtn.hidden=true;el.travelEncounterContinueBtn.disabled=!!pending.resultAcknowledged;}
    if(el.travelEncounterResult){
     if(pending.resolved&&!pending.resultAcknowledged&&card.dataset.battleAnimating!=="true"){
      const raw=String(pending.result||"");
      const historyEntry=(worldTravelState.encounterHistory||[]).find(entry=>entry&&typeof entry==="object"&&entry.battleId===pending.battleId);
      const rewardMatch=raw.match(/βρήκε\s+(\d+)\s+Rupees/i)||String(historyEntry?.resultText||"").match(/βρήκε\s+(\d+)\s+Rupees/i);
      const reward=Math.max(0,Math.floor(Number(pending.rewardRupees??historyEntry?.rewardRupees??rewardMatch?.[1])||0));
      const resultKind=raw.startsWith("Νίκη")||historyEntry?.result==="win"?"win"
        :raw.startsWith("Ο Link υποχώρησε")||historyEntry?.result==="retreat"?"retreat":"loss";
      const resultWord=resultKind==="win"?"ΝΙΚΗ":resultKind==="retreat"?"ΥΠΟΧΩΡΗΣΗ":"ΗΤΤΑ";
      const resultDetail=resultKind==="win"?"Κέρδισες "+reward.toLocaleString("el-GR")+" ρουπίες.":"";
      const showBattleResult=seconds=>{
        el.travelEncounterResult.dataset.result=resultKind;
        el.travelEncounterResult.innerHTML='<span class="battle-result-word">'+resultWord+'</span><span class="battle-result-detail">'+(resultDetail?resultDetail+" ":"")+"Κλείσιμο σε "+seconds+"</span>";
      };
      el.travelEncounterResult.classList.add("battle-result-final");
      const battleId=pending.battleId||pending.id;
      if(battleResultCountdownBattleId!==battleId){
       if(battleResultCountdownTimer)clearInterval(battleResultCountdownTimer);
       battleResultCountdownBattleId=battleId;
       battleResultCountdownDeadline=Date.now()+1000;
       battleResultCountdownTimer=setInterval(()=>{
        const current=worldTravelState.pendingEncounter;
        if(!current?.resolved||current.resultAcknowledged||(current.battleId||current.id)!==battleId){
         clearInterval(battleResultCountdownTimer);battleResultCountdownTimer=null;battleResultCountdownBattleId="";return;
        }
        const seconds=Math.max(0,Math.ceil((battleResultCountdownDeadline-Date.now())/1000));
        showBattleResult(seconds);
        if(seconds<=0){
         clearInterval(battleResultCountdownTimer);battleResultCountdownTimer=null;battleResultCountdownBattleId="";
         if(el.travelEncounterContinueBtn)el.travelEncounterContinueBtn.click();
        }
       },150);
      }
      const remaining=Math.max(0,Math.ceil((battleResultCountdownDeadline-Date.now())/1000));
      showBattleResult(remaining);
     }else{
      if(battleResultCountdownTimer)clearInterval(battleResultCountdownTimer);
      battleResultCountdownTimer=null;battleResultCountdownBattleId="";battleResultCountdownDeadline=0;
      el.travelEncounterResult.classList.remove("battle-result-final");
      delete el.travelEncounterResult.dataset.result;
      el.travelEncounterResult.textContent=pending.resolved?"":pending.result||"";
     }
    }
   }
  }
 }

 // Heart recovery (2026-12-19): extra steps above the daily goal are real
 // daily steps, counted once. Every 500 extra steps, and any travel battle
 // that would have spawned while hearts are missing, becomes a found path /
 // discovery that restores exactly one heart. Full hearts: no message.
 const heartRecoveryQueue=[];
 function heartCounts(){
  const max=Math.max(3,Math.min(20,Math.floor(Number(battleState?.maxHearts)||3)));
  const current=Math.max(0,Math.min(max,Math.floor(Number(battleState?.hearts)||0)));
  return {current,max};
 }
 function showNextHeartRecovery(){
  const dialog=document.getElementById("heartRecoveryDialog");
  if(!dialog||dialog.open||!heartRecoveryQueue.length)return;
  if(document.querySelector("dialog[open]"))return;
  const item=heartRecoveryQueue.shift();
  const text=document.getElementById("heartRecoveryText");
  if(text)text.textContent=item.text+" Καρδιές: "+item.current+"/"+item.max+".";
  try{dialog.showModal();}catch(_){dialog.setAttribute("open","");}
 }
 function grantHeartRecovery(source){
  const {current,max}=heartCounts();
  if(current>=max)return false;
  battleState.maxHearts=max;
  battleState.hearts=current+1;
  if(typeof saveBattleState==="function")saveBattleState();
  const texts=[
   "Στη διαδρομή ο Link βρήκε ένα κρυμμένο μονοπάτι και μια καρδιά αναπληρώθηκε.",
   "Στη διαδρομή ο Link βρήκε κάτι που του έδωσε δύναμη και μια καρδιά αναπληρώθηκε."
  ];
  heartRecoveryQueue.push({text:texts[heartRecoveryQueue.length%texts.length],current:battleState.hearts,max,source:source||"extra-steps"});
  persist();render();
  window.ZeldaTraveler?.refreshWorldMap?.();
  showNextHeartRecovery();
  return true;
 }
 function processHeartRecovery(rows){
  const date=today();
  if(!worldTravelState.heartRecoveryByDate||typeof worldTravelState.heartRecoveryByDate!=="object")worldTravelState.heartRecoveryByDate={};
  const extra=availableExtraToday(rows);
  const due=Math.floor(Math.min(2000,extra)/500);
  let processed=Math.max(0,Math.floor(Number(worldTravelState.heartRecoveryByDate[date])||0));
  if(due<=processed)return 0;
  const initialProcessed=processed;
  let granted=0;
  while(processed<due){
   // Keep an earned recovery credit pending while Link is already at full hearts.
   // It is consumed only when a heart is actually restored.
   if(!grantHeartRecovery("extra-steps"))break;
   processed++;
   granted++;
  }
  if(processed===initialProcessed)return 0;
  worldTravelState.heartRecoveryByDate[date]=processed;
  const dates=Object.keys(worldTravelState.heartRecoveryByDate).sort();
  while(dates.length>30)delete worldTravelState.heartRecoveryByDate[dates.shift()];
  persist();
  return granted;
 }
 document.getElementById("heartRecoveryCloseBtn")?.addEventListener("click",()=>document.getElementById("heartRecoveryDialog")?.close());
 document.getElementById("heartRecoveryDialog")?.addEventListener("close",()=>setTimeout(showNextHeartRecovery,0));
 document.addEventListener("close",event=>{
  if(event.target instanceof HTMLDialogElement&&event.target.id!=="heartRecoveryDialog")setTimeout(showNextHeartRecovery,0);
 },true);
 function roadEnemyCandidates(locationNames,dark){
  const chapter=currentChapter();
  const eligible=(config?.enemies||[]).filter(enemy=>chapter>=(Number(enemy.min_chapter)||1));
  const names=(locationNames||[]).filter(Boolean);
  const byLocation=eligible.filter(enemy=>Array.isArray(enemy.locations)&&enemy.locations.some(name=>names.includes(name)));
  return byLocation.length?byLocation:eligible.filter(enemy=>enemy.world===(dark?"dark":"light"));
 }
 function deterministicRoadEnemy(meta,location,dark){
  const candidates=roadEnemyCandidates([location],dark);
  if(!candidates.length)return null;
  const seed=String(meta?.date||today())+":"+(Math.max(1,Number(meta?.index)||1)-1)+":"+location+":"+currentChapter();
  let hash=0;for(let i=0;i<seed.length;i++)hash=(hash*31+seed.charCodeAt(i))>>>0;
  return candidates[hash%candidates.length];
 }
 function pickRoadEnemy(locationNames,dark,preferredEnemyId,meta){
  const candidates=roadEnemyCandidates(locationNames,dark);
  if(!candidates.length)return null;
  const preferred=candidates.find(enemy=>enemy.id===preferredEnemyId);
  if(preferred)return preferred;
  if(meta)return deterministicRoadEnemy(meta,(locationNames||[])[0]||currentLocation(),dark);
  const cond=window.ZeldaInteractiveDay?.conditions?.();
  return window.ZeldaInteractiveDay?.pickWeightedEnemy?.(candidates,cond)||candidates[Math.floor(Math.random()*candidates.length)];
 }
 // One small map avatar per owed road battle. The enemy pool is the same
 // chapter/location pool used by the battle itself, and the badge is the
 // existing daily extra-step threshold for that slot: 2,000 bonus steps
 // plus the exploration steps that owed this battle under the difficulty
 // cap. Tapping an avatar opens that exact enemy; no timed popup spawns it.
 let mapEnemyIngesting=false;
 function owedEnemyAvatars(){
  // Ingest yesterday/today rows before reading the ledger so owed avatars
  // (yesterday's carry-over included) show immediately on map open, even
  // before today's first 5,000 story steps. Non-explicit: never spawns.
  if(config&&!mapEnemyIngesting){mapEnemyIngesting=true;try{processEncounterQueue();}catch(_){}mapEnemyIngesting=false;}
  const location=currentLocation(),dark=isDarkLocation(location),chapter=currentChapter();
  const pending=worldTravelState.pendingEncounter&&!worldTravelState.pendingEncounter.resolved?worldTravelState.pendingEncounter:null;
  const avatars=[];let pendingShown=false;
  (window.ZeldaGameModes?.owedBattles?.()||[]).forEach(entry=>{
   const cap=Math.max(1,Number(entry.cap)||Number(entry.target)||1);
   for(let slot=entry.resolved;slot<entry.target;slot++){
    const explorationStepsRequired=Math.ceil((slot+1)*5000/cap);
    const isPending=!!pending&&pending.queueBattle&&pending.queueDate===entry.date&&Number(pending.queueIndex)===slot+1;
    const enemy=isPending?{id:pending.id,name:pending.name,image:"images/enemies/"+pending.id+".svg"}:deterministicRoadEnemy({date:entry.date,index:slot+1},location,dark);
    if(isPending)pendingShown=true;
    avatars.push({enemyId:enemy?.id||"",name:enemy?.name||"Εχθρός",image:enemy?.image?("./"+String(enemy.image).replace(/^\.\//,"")):"./images/enemies/moblin.svg",
     date:entry.date,index:slot+1,total:entry.target,carry:entry.carry===true,pending:isPending,owed:true,locked:false,chapter,location,
     explorationStepsRequired,extraStepsRequired:2000+explorationStepsRequired});
   }
  });
  if(pending&&pending.queueBattle&&!pendingShown){
   avatars.unshift({enemyId:pending.id,name:pending.name||"Εχθρός",image:"./images/enemies/"+pending.id+".svg",
    date:pending.queueDate||today(),index:Number(pending.queueIndex)||1,total:Number(pending.queueTotal)||1,
    carry:(pending.queueDate||today())<today(),pending:true,owed:true,locked:false,chapter,location,
    explorationStepsRequired:0,extraStepsRequired:2000});
  }
  return avatars;
 }
 // Map avatars = owed battles (tappable now, yesterday's included) plus
 // today's not-yet-owed slots up to the difficulty cap, shown locked with
 // the extra-step badge that will owe them. Locked avatars never open a
 // battle; only owed ones do. Past days never show locked slots.
 function mapEnemyAvatars(){
  const avatars=owedEnemyAvatars();
  const location=currentLocation(),dark=isDarkLocation(location),chapter=currentChapter();
  const day=window.ZeldaGameModes?.battleLedgerDay?.(today());
  if(!day)return avatars;
  const cap=Math.max(1,Number(day.cap)||1);
  const flow=flowToday();
  for(let slot=Math.max(day.target,day.resolved);slot<cap;slot++){
   const explorationStepsRequired=Math.ceil((slot+1)*5000/cap);
   const enemy=deterministicRoadEnemy({date:today(),index:slot+1},location,dark);
   avatars.push({enemyId:enemy?.id||"",name:enemy?.name||"Εχθρός",image:enemy?.image?("./"+String(enemy.image).replace(/^\.\//,"")):"./images/enemies/moblin.svg",
    date:today(),index:slot+1,total:cap,carry:false,pending:false,owed:false,locked:true,chapter,location,
    explorationStepsRequired,extraStepsRequired:2000+explorationStepsRequired,
    stepsRemaining:Math.max(0,5000+2000+explorationStepsRequired-(Number(flow.total)||0))});
  }
  return avatars.slice(0,3);
 }
 function startRoute(){
  if(!config||worldTravelState.route||worldTravelState.pendingEncounter)return;
  const destination=String(el.worldTravelDestination?.value||"");
  if(!config.world_locations.includes(destination))return;
  if(!destinationUnlocked(destination)){if(el.worldTravelDescription)el.worldTravelDescription.textContent="Η περιοχή "+destination+" δεν έχει ξεκλειδώσει ακόμη. Συνέχισε την κύρια ιστορία για να αποκτήσεις πρόσβαση.";return;}
  const from=currentLocation();
  if(!from||from===destination){if(el.worldTravelDescription)el.worldTravelDescription.textContent="Ο Link βρίσκεται ήδη σε αυτή την περιοχή.";return;}
  const rows=Array.isArray(latestZeldaActivityRows)?latestZeldaActivityRows:[];
  const processed={};
  rows.forEach(row=>{if(validDate(row.activity_date))processed[row.activity_date]=getEarned(row);});
  const recovery=worldTravelState.recovery&&worldTravelState.recovery.destination===destination?worldTravelState.recovery:null;
  const required=recovery?Math.max(100,Number(recovery.required)||returnCost(destination)):Math.max(1,Number(config.travel_step_cost)||2000);
  const alreadyWalked=Math.min(required,Math.max(recovery?Math.max(0,Number(recovery.progress)||0):0,flowToday(rows).exploration));
  ensureQueue().explorationChosen=true;worldTravelState.route={from,to:destination,required,progress:alreadyWalked,startedDate:today()};
  worldTravelState.lastProcessedByDate=processed;
  worldTravelState.pendingEncounter=null;
  persist();
  if(alreadyWalked>=required){finishRoute();return;}
  render();
 }
 function finishRoute(){
  const route=worldTravelState.route;
  if(!route)return;
  worldTravelState.isFreeRoam=true;
  worldTravelState.location=route.to;
  currentAdventureLocation=route.to;
  worldTravelState.route=null;
  if(worldTravelState.recovery&&worldTravelState.recovery.destination===route.to)worldTravelState.recovery=null;
  const npcQuest=worldTravelState.npcSideQuest;
  if(npcQuest&&npcQuest.status==="accepted"&&npcQuest.destination===route.to){
   npcQuest.status="completed";
   battleState.rupees=Math.max(0,Number(battleState.rupees||0))+Number(npcQuest.reward||20);
   if(el.worldTravelDescription)el.worldTravelDescription.textContent="Ο Link ολοκλήρωσε την αποστολή του ταξιδιώτη και έλαβε "+npcQuest.reward+" Rupees.";
   if(typeof saveBattleState==="function")saveBattleState();
  }
  ensureQueue().explorationChosen=true;
  worldTravelState.encounterHistory=Array.isArray(worldTravelState.encounterHistory)?worldTravelState.encounterHistory:[];
  persist();
  window.ZeldaTraveler?.refreshWorldMap?.();
  window.ZeldaShops?.render?.();
  window.ZeldaTraveler?.refreshSideQuests?.();
  if(worldTravelState.pendingEncounter){
   document.querySelector('.nav-btn[data-tab="map"]')?.click();
  }
  render();processEncounterQueue();
 }
 function updateFromRows(rows){
  if(!config||busy)return;
  processHeartRecovery(rows);
  processEncounterQueue(rows);
  if(worldTravelState.pendingEncounter&&!worldTravelState.pendingEncounter.resolved)return;
  if(!worldTravelState.route&&worldTravelState.recovery){
   // Recovery is a route, not a dead end: start it from synced steps and
   // credit today's extra steps immediately (100 already covered at
   // extra >=100). Death still costs the story day; only travel clears.
   if(el.worldTravelDestination)el.worldTravelDestination.value=worldTravelState.recovery.destination;
   if(ensureQueue().returnDebt<=0)startRoute();
   return;
  }
  if(!worldTravelState.route)return;
  busy=true;
  try{
   const route=worldTravelState.route;
   const ordered=(rows||[]).filter(row=>validDate(row.activity_date)&&row.activity_date>=route.startedDate).sort((a,b)=>String(a.activity_date).localeCompare(String(b.activity_date)));
   let changed=false;
   for(const row of ordered){
    const date=String(row.activity_date),earned=getEarned(row);
    const previous=Number(worldTravelState.lastProcessedByDate?.[date]??0);
    const delta=Math.max(0,earned-previous);
    if(delta>0){
     // SPEC §9 incentive adds exploration credit; lastProcessedByDate still
     // tracks real steps only, so reloads never double-count.
     const percent=Math.max(0,Math.min(30,Number(window.ZeldaDailyBonus?.getIncentivePercent?.(date))||0));
     route.incentiveCredit=(Number(route.incentiveCredit)||0)+delta*percent/100;
     const bonusNow=Math.floor(route.incentiveCredit);route.incentiveCredit-=bonusNow;
     route.progress=Math.min(route.required,route.progress+delta+bonusNow);
     changed=true;
    }
    worldTravelState.lastProcessedByDate[date]=Math.max(previous,earned);
   }
   route.progress=Math.min(route.required,Math.max(route.progress,Math.min(route.required,flowToday(rows).exploration)));
   if(changed)persist();
   if(route.progress>=route.required){finishRoute();return;}
   render();
  }finally{busy=false;}
 }
 let encounterBusy=false;
 const allowedBattleItems=["boomerang","bomb","arrow","bee","goldenbee","magic","fairy"];
 const selectedBattleItems=new Set((Array.isArray(worldTravelState.pendingEncounter?.selectedItems)?worldTravelState.pendingEncounter.selectedItems:[]).filter(item=>allowedBattleItems.includes(item)));
 const battleItemButtons={boomerang:"travelBoomerangBtn",bomb:"travelBombBtn",arrow:"travelArrowBtn",bee:"travelBeeBtn",goldenbee:"travelGoldenBeeBtn",magic:"travelMagicBtn",fairy:"travelFairyBtn"};
 const supplyRequirements={1:{arrow:1,bomb:1},2:{arrow:2,bomb:1},3:{arrow:3,bomb:2},4:{arrow:4,bomb:3}};
 function battleSupplyRequirements(pending){
  const difficulty=Math.max(1,Math.min(4,Math.floor(Number(pending?.difficulty)||1)));
  return supplyRequirements[difficulty];
 }
 function battleSupplyLimits(pending){
  const required=battleSupplyRequirements(pending);
  return {arrow:unlockedItemNames.has("Bow")?Math.min(required.arrow,Math.max(0,Math.floor(Number(battleState.arrows)||0))):0,bomb:unlockedItemNames.has("Bombs")?Math.min(required.bomb,Math.max(0,Math.floor(Number(battleState.bombs)||0))):0};
 }
 function availableBattleItem(action){
  if(action==="boomerang")return unlockedItemNames.has("Boomerang")||unlockedItemNames.has("Magical Boomerang");
  if(action==="bee")return Number(battleState.bees||0)>0;
  if(action==="goldenbee")return Number(battleState.goldenBees||0)>0;
  if(action==="magic")return ["Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna"].some(item=>unlockedItemNames.has(item))&&Number(battleState.magicPower||0)>=magicCost();
  if(action==="fairy")return Number(battleState.fairies||0)>0&&Number(battleState.hearts||0)<Number(battleState.maxHearts||0);
  return false;
 }
 function ensureBattleLoadout(pending){
  if(!pending||pending.resolved)return;
  const limits=battleSupplyLimits(pending);
  const createdQuantities=!pending.selectedQuantities||typeof pending.selectedQuantities!=="object";
  if(createdQuantities){
   pending.selectedQuantities={arrow:0,bomb:0};
  }else{
   pending.selectedQuantities.arrow=Math.max(0,Math.min(limits.arrow,Math.floor(Number(pending.selectedQuantities.arrow)||0)));
   pending.selectedQuantities.bomb=Math.max(0,Math.min(limits.bomb,Math.floor(Number(pending.selectedQuantities.bomb)||0)));
  }
  if(!pending.loadoutInitialized){
   // Supplies are selected by default only after their corresponding item is unlocked.
   const initial=new Set(Array.isArray(pending.selectedItems)?pending.selectedItems.filter(item=>allowedBattleItems.includes(item)):[]);
   if(availableBattleItem("boomerang")&&window.ZeldaGameModes?.isBattleAutoEnabled?.("boomerang")!==false)initial.add("boomerang");
   pending.selectedItems=[...initial];
   pending.loadoutInitialized=true;
  }
  // Migrate encounters created before the automatic boomerang default.
  if((Number(pending.loadoutVersion)||0)<2){
   if(availableBattleItem("boomerang")&&window.ZeldaGameModes?.isBattleAutoEnabled?.("boomerang")!==false)pending.selectedItems=[...new Set([...(pending.selectedItems||[]),"boomerang"])];
   pending.loadoutVersion=2;
  }
  const chosen=new Set(Array.isArray(pending.selectedItems)?pending.selectedItems:[]);
  if(pending.selectedQuantities.arrow>0)chosen.add("arrow");else chosen.delete("arrow");
  if(pending.selectedQuantities.bomb>0)chosen.add("bomb");else chosen.delete("bomb");
  ["boomerang","bee","goldenbee","magic","fairy"].forEach(item=>{if(!availableBattleItem(item))chosen.delete(item);});
  // Never spend consumables that do not raise the displayed chance.
  // Trim redundant binary consumables and arrow/bomb quantities (bombs
  // first, preserving them) while the chance stays exactly the same, so
  // at the 95% cap quantities fall to 0 and only the boomerang remains.
  // Fairy is kept: it also heals, beyond its chance effect.
  const chanceFor=(items,quantities)=>calculateEncounterChance(pending,items,quantities);
  // Auto-select once, in throw order, only what actually raises the
  // displayed chance up to the 95% cap: boomerang, arrows, bombs, magic,
  // bee, Golden Bee. Manual deselection afterwards is respected.
  if(config&&(Number(pending.autoLoadoutVersion)||0)<1){
   // Every new battle auto-selects again (manual deselection inside
   // this battle is then respected): only while each weapon/consumable
   // actually raises the displayed chance, up to the 95% cap.
   if(availableBattleItem("boomerang")&&window.ZeldaGameModes?.isBattleAutoEnabled?.("boomerang")!==false)chosen.add("boomerang");
   {
    for(const action of ["arrow","bomb"].filter(action=>window.ZeldaGameModes?.isBattleAutoEnabled?.(action)!==false)){
     while(pending.selectedQuantities[action]<limits[action]){
      const trialQuantities={...pending.selectedQuantities,[action]:pending.selectedQuantities[action]+1};
      const trial=new Set(chosen);trial.add(action);
      if(chanceFor(trial,trialQuantities)<=chanceFor(chosen,pending.selectedQuantities))break;
      pending.selectedQuantities=trialQuantities;chosen.add(action);
     }
    }
   }
   for(const item of ["magic","bee","goldenbee"].filter(item=>window.ZeldaGameModes?.isBattleAutoEnabled?.(item)!==false)){
    if(!availableBattleItem(item)||chosen.has(item))continue;
    const trial=new Set(chosen);trial.add(item);
    if(chanceFor(trial,pending.selectedQuantities)>chanceFor(chosen,pending.selectedQuantities))chosen.add(item);
   }
   pending.autoLoadoutVersion=1;
  }
  const pruneBinary=()=>{
    ["goldenbee","magic","bee"].forEach(item=>{
      if(!chosen.has(item))return;
      const trial=new Set(chosen);trial.delete(item);
      if(chanceFor(trial,pending.selectedQuantities)>=chanceFor(chosen,pending.selectedQuantities))chosen.delete(item);
    });
  };
  pruneBinary();
  let trimmed=true;
  while(trimmed){
    trimmed=false;
    for(const action of ["bomb","arrow"]){
      while(pending.selectedQuantities[action]>0){
        const trialQuantities={...pending.selectedQuantities,[action]:pending.selectedQuantities[action]-1};
        const trial=new Set(chosen);
        if(trialQuantities[action]<=0)trial.delete(action);
        if(chanceFor(trial,trialQuantities)<chanceFor(chosen,pending.selectedQuantities))break;
        pending.selectedQuantities=trialQuantities;
        if(trialQuantities[action]<=0)chosen.delete(action);
        trimmed=true;
      }
    }
  }
  pruneBinary();
  if(pending.selectedQuantities.arrow>0)chosen.add("arrow");else chosen.delete("arrow");
  if(pending.selectedQuantities.bomb>0)chosen.add("bomb");else chosen.delete("bomb");
  pending.selectedItems=[...chosen];
 }
 function saveBattleSelection(){
  const pending=worldTravelState.pendingEncounter;
  if(!pending)return;
  pending.selectedItems=[...selectedBattleItems];
  persist();
 }
 function adjustBattleQuantity(action,delta){
  const pending=worldTravelState.pendingEncounter;
  if(!pending||pending.resolved||encounterBusy)return;
  ensureBattleLoadout(pending);
  const limits=battleSupplyLimits(pending);
  const current=Math.max(0,Math.floor(Number(pending.selectedQuantities?.[action])||0));
  pending.selectedQuantities[action]=Math.max(0,Math.min(limits[action],current+delta));
  const next=pending.selectedQuantities[action];
  if(next>0)selectedBattleItems.add(action);else selectedBattleItems.delete(action);
  pending.selectedItems=[...selectedBattleItems];
  persist();render();
 }
 function renderBattleQuantityControls(pending){
  if(!document.getElementById("battleQuantityControlStyles")){
   const style=document.createElement("style");style.id="battleQuantityControlStyles";
   style.textContent="#travelEncounterActions{max-height:210px;overflow-y:auto;overflow-x:hidden;align-content:start;grid-auto-rows:min-content;scrollbar-width:thin}#travelEncounterActions .battle-item-btn span,#travelEncounterActions .battle-item-btn small{display:none!important}#travelEncounterActions .battle-item-btn{min-height:46px;padding:5px 2px!important;display:flex;align-items:center;justify-content:center}#travelEncounterActions .battle-item-btn[hidden],#travelEncounterActions .battle-quantity-control[hidden],#travelEncounterActions .battle-item-group[hidden]{display:none!important}#travelEncounterActions .battle-item-img{width:34px!important;height:34px!important;max-width:100%;margin:0 auto!important;object-fit:contain}.battle-item-group[hidden]{display:none!important}.battle-item-group{min-width:0;position:relative;z-index:8;display:flex;flex-direction:column;align-items:stretch;gap:4px}.battle-item-group>.battle-item-btn{width:100%;padding-bottom:5px!important}.battle-quantity-control{position:static;z-index:5;display:flex;align-items:center;justify-content:center;gap:4px;width:100%;min-height:34px;box-sizing:border-box;margin:0;padding:3px 4px;border:1px solid rgba(247,207,104,.6);border-radius:7px;background:rgba(42,27,10,.98);color:#fff0b8;font-size:11px;pointer-events:auto}.battle-quantity-control button{flex:1 1 0;min-width:22px;min-height:30px;padding:1px 4px;border:1px solid #c99a3b;border-radius:5px;background:#38240d;color:#ffe08a;font-size:17px;font-weight:800;line-height:1}.battle-quantity-control button:disabled{opacity:.35}.battle-quantity-control span{flex:0 0 auto;min-width:34px;text-align:center;font-size:11px;font-weight:800;font-variant-numeric:tabular-nums}";
   document.head.appendChild(style);
  }
  const specs=[["arrow",el.travelArrowBtn],["bomb",el.travelBombBtn]];
  specs.forEach(([action,button])=>{
   if(!button||!button.parentElement)return;
   let control=button.nextElementSibling;
   if(!control||!control.classList.contains("battle-quantity-control")){
    control=document.createElement("div");
    control.className="battle-quantity-control";
    control.innerHTML='<button type="button" data-battle-qty="'+action+'" data-delta="-1" aria-label="Μείωση ποσότητας">−</button><span data-battle-qty-value="'+action+'"></span><button type="button" data-battle-qty="'+action+'" data-delta="1" aria-label="Αύξηση ποσότητας">+</button>';
    button.after(control);
   }
   const limits=battleSupplyLimits(pending),requirements=battleSupplyRequirements(pending),value=Math.max(0,Math.floor(Number(pending.selectedQuantities?.[action])||0));
   control.hidden=button.hidden||!!pending.resolved;
   if(button.parentElement?.classList.contains("battle-item-group"))button.parentElement.hidden=button.hidden;
   const valueNode=control.querySelector("[data-battle-qty-value]");
   if(valueNode)valueNode.textContent=value+" / "+requirements[action];
   control.querySelectorAll("button").forEach(controlButton=>{
    const delta=Number(controlButton.dataset.delta);
    controlButton.disabled=!!pending.resolved||(delta<0?value<=0:value>=limits[action]);
   });
  });
 }
 function toggleBattleItem(action){
  const pending=worldTravelState.pendingEncounter;
  if(action==="arrow"||action==="bomb"){
   if(!pending)return;
   ensureBattleLoadout(pending);
   const limits=battleSupplyLimits(pending),current=Number(pending.selectedQuantities?.[action])||0;
   pending.selectedQuantities[action]=current>0?0:limits[action];
   if(pending.selectedQuantities[action]>0)selectedBattleItems.add(action);else selectedBattleItems.delete(action);
  }else if(selectedBattleItems.has(action))selectedBattleItems.delete(action);else if(availableBattleItem(action))selectedBattleItems.add(action);
  saveBattleSelection();render();
 }
 async function resolveEncounter(action){
  const enemy=worldTravelState.pendingEncounter;
  if(!enemy||!config||encounterBusy||enemy.resolved)return;
  ensureBattleId(enemy);
  ensureBattleLoadout(enemy);
  selectedBattleItems.clear();
  (Array.isArray(enemy.selectedItems)?enemy.selectedItems:[]).forEach(item=>selectedBattleItems.add(item));
  if(window.ZeldaBattleHistory.hasResolvedBattle(worldTravelState.encounterHistory,enemy.battleId)){
   // This exact battle was already resolved and recorded: never apply
   // damage, consume items or write a second history entry for it.
   enemy.resolved=true;
   const prior=(worldTravelState.encounterHistory||[]).find(entry=>entry&&typeof entry==="object"&&entry.battleId===enemy.battleId);
   if(prior){enemy.result=prior.resultText||enemy.result||"";enemy.rewardRupees=Math.max(0,Math.floor(Number(prior.rewardRupees)||0));}
   enemy.cloudSyncPending=false;
   render();
   return;
  }
  const usedItems=action==="fight"?[...selectedBattleItems]:(["bee","goldenbee","magic","fairy"].includes(action)||action==="boomerang"?[action]:[]);
  const usedQuantities=action==="fight"?{arrow:Math.max(0,Math.floor(Number(enemy.selectedQuantities?.arrow)||0)),bomb:Math.max(0,Math.floor(Number(enemy.selectedQuantities?.bomb)||0))}:{arrow:0,bomb:0};
  enemy.usedItems=usedItems;
  enemy.usedQuantities=usedQuantities;
  enemy.selectedItems=[...selectedBattleItems];
  enemy.cloudSyncPending=true;
  encounterBusy=true;
  const card=el.travelEncounterCard;
  if(card){card.classList.remove("battle-item-used");void card.offsetWidth;card.classList.add("battle-item-used");}
  const heartsBeforeAnim=Math.max(0,Math.floor(Number(battleState.hearts)||0));
  const maxHeartsAnim=Math.max(heartsBeforeAnim,Math.floor(Number(battleState.maxHearts)||heartsBeforeAnim));
  const outcomeFight=action==="fight"&&!!window.ZeldaEnemyVideo?.isOutcome?.(enemy.id);
  const animateFight=action==="fight"&&!outcomeFight&&!!window.ZeldaBattleAnimation&&card;
  if((animateFight||outcomeFight)&&card){card.dataset.battleAnimating="true";card.classList.add("zt-battle-animating");}
  try{
   const saved=await resolveEncounterInner(action,enemy);
   enemy.cloudSyncPending=!!enemy.resolved&&saved!==true;
   if(outcomeFight&&enemy.resolved){
    // Chapters 1-3: outcome already decided (chance, sequential
    // consumption, hearts, reward-once above); show the 5s fullscreen
    // win/defeat video instead of Shakes rounds. Missing outcome asset
    // falls back to the neutral video, then to the photo/result card.
    const historyEntry=(worldTravelState.encounterHistory||[]).find(entry=>entry&&typeof entry==="object"&&entry.battleId===enemy.battleId);
    const won=historyEntry?historyEntry.result==="win":String(enemy.result||"").startsWith("Νίκη");
    outcomeVideoBattleId=enemy.battleId||enemy.id;
    render();
    try{
     await new Promise(resolve=>window.ZeldaEnemyVideo.playOutcome(enemy.id,won,resolve));
    }finally{outcomeVideoBattleId="";}
   }else if(animateFight&&enemy.resolved){
    const historyEntry=(worldTravelState.encounterHistory||[]).find(entry=>entry&&typeof entry==="object"&&entry.battleId===enemy.battleId);
    const heartsEl=document.getElementById("travelEncounterHearts");
    if(heartsEl)heartsEl.innerHTML=window.ZeldaBattleHistory.battleHeartsHtml(heartsBeforeAnim,maxHeartsAnim);
    await window.ZeldaBattleAnimation.play({
     root:card,
     enemyEl:el.travelEncounterImage,
     linkEl:card.querySelector(".battle-link-img"),
     heartsEl,
     items:(Array.isArray(enemy.usedItems)?enemy.usedItems:usedItems).map(type=>({type,count:type==="arrow"?(enemy.usedQuantities?.arrow||0):type==="bomb"?(enemy.usedQuantities?.bomb||0):1})).filter(item=>item.count>0),
     won:historyEntry?historyEntry.result==="win":String(enemy.result||"").startsWith("Νίκη"),
     rounds:Array.isArray(enemy.battleRounds)?enemy.battleRounds:[],
     heartsBefore:heartsBeforeAnim,
     heartsAfter:Math.max(0,Math.floor(Number(battleState.hearts)||0)),
     maxHearts:maxHeartsAnim
    }).catch(()=>false);
   }
  }catch(error){
   enemy.cloudSyncPending=!!enemy.resolved;
   console.error("Battle cloud save was not confirmed:",error);
  }finally{
   if(card){delete card.dataset.battleAnimating;card.classList.remove("zt-battle-animating");}
   encounterBusy=false;
   render();
   if(enemy.resolved&&enemy.cloudSyncPending)scheduleBattleCloudRetry(enemy);
  }
 }
 function encounterItemsAvailable(usedItems,quantities={}){
  if(!Array.isArray(usedItems))return false;
  const allowed=new Set(["fairy","boomerang","bomb","arrow","bee","goldenbee","magic"]);
  if(usedItems.some(item=>!allowed.has(item)))return false;
  if(usedItems.includes("fairy")&&(Number(battleState.fairies||0)<1||Number(battleState.hearts||0)>=Number(battleState.maxHearts||0)))return false;
  if(usedItems.includes("boomerang")&&!(unlockedItemNames.has("Boomerang")||unlockedItemNames.has("Magical Boomerang")))return false;
  const bombCount=Math.max(0,Math.floor(Number(quantities.bomb)||0)),arrowCount=Math.max(0,Math.floor(Number(quantities.arrow)||0));
  if(usedItems.includes("bomb")&&(!unlockedItemNames.has("Bombs")||bombCount<1||Number(battleState.bombs||0)<bombCount))return false;
  if(usedItems.includes("arrow")&&(arrowCount<1||Number(battleState.arrows||0)<arrowCount||!unlockedItemNames.has("Bow")))return false;
  if(usedItems.includes("bee")&&Number(battleState.bees||0)<1)return false;
  if(usedItems.includes("goldenbee")&&Number(battleState.goldenBees||0)<1)return false;
  if(usedItems.includes("magic")){
   const magicAvailable=["Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna"].some(item=>unlockedItemNames.has(item));
   if(!magicAvailable||Number(battleState.magicPower||0)<magicCost())return false;
  }
  return true;
 }
 function markQueueResolved(enemy){if(enemy?.queueBattle&&!enemy.queueCounted){enemy.queueCounted=true;
  // Carry-over battles belong to their own date in the game-modes
  // ledger and must not inflate today's queue count.
  if(!enemy.queueDate||enemy.queueDate===today())ensureQueue().resolved++;
  window.ZeldaGameModes?.recordQueueResolved?.(enemy.queueDate||today());}}
 function resolveEncounterInner(action,enemy){
  worldTravelState.encounterHistory=Array.isArray(worldTravelState.encounterHistory)?worldTravelState.encounterHistory:[];
  ensureBattleId(enemy);
  if(enemy.resolved||window.ZeldaBattleHistory.hasResolvedBattle(worldTravelState.encounterHistory,enemy.battleId)){
   enemy.resolved=true;
   return true;
  }
  const heartsBefore=Math.max(0,Math.floor(Number(battleState.hearts)||0));
  const maxHearts=Math.max(heartsBefore,Math.floor(Number(battleState.maxHearts)||heartsBefore));
  if(action==="retreat"){
   const origin=enemy.origin;
   const chance=calculateEncounterChance(enemy,selectedBattleItems);
   worldTravelState.isFreeRoam=true;
   worldTravelState.location=origin;
   currentAdventureLocation=origin;
   enemy.resolved=true;
   if(el.travelEncounterResult)el.travelEncounterResult.dataset.result="retreat";enemy.rewardRupees=0;enemy.result="Ο Link υποχώρησε με ασφάλεια. Δεν έχασε βήματα ή αντικείμενα.";
   if(el.travelEncounterResult)el.travelEncounterResult.textContent=enemy.result;
   window.ZeldaBattleHistory.recordBattleHistory(worldTravelState.encounterHistory,{battleId:enemy.battleId,date:today(),type:"travel",enemyId:enemy.id,name:enemy.name,action:"retreat",result:"retreat",chance,damage:0,heartsBefore,heartsAfter:heartsBefore,maxHearts,wentHome:false,origin:enemy.origin||"",destination:enemy.destination||"",usedItems:[],rewardRupees:0,resultText:enemy.result});
   markQueueResolved(enemy);const saved=persist();window.ZeldaTraveler?.refreshWorldMap?.();window.ZeldaShops?.render?.();render();return saved;
  }
  const usedItems=Array.isArray(enemy.usedItems)?enemy.usedItems:[];
  const usedQuantities=enemy.usedQuantities&&typeof enemy.usedQuantities==="object"?enemy.usedQuantities:{arrow:usedItems.includes("arrow")?1:0,bomb:usedItems.includes("bomb")?1:0};
  // Validate every selected resource before consuming any of them. A restored
  // encounter can contain stale selections after cloud/account reconciliation.
  if(!encounterItemsAvailable(usedItems,usedQuantities))return false;
  const chance=calculateEncounterChance(enemy,new Set(usedItems),usedQuantities);
  const fairyHelped=Number(window.ZeldaInteractiveDay?.fairyBattleBonus?.(today())||0)>0;
  if(fairyHelped)window.ZeldaInteractiveDay.consumeFairyBattleHelp(today(),enemy.battleId);
  const won=Math.random()*100<chance;
  // Sequential throws in agreed order. The win roll above uses the full
  // selected chance exactly as before; on a win only strikes up to the
  // killing blow are consumed, on a loss everything thrown is consumed.
  // Fairy heals before the fight, so a selected Fairy is always used.
  // Alternating rounds: total win% above decides outcome; selected
  // weapons throw first in order, then sword. Only thrown consumables,
  // potions used when low and bottled fairy revive are consumed.
  const weapons=[];
  if(usedItems.includes("boomerang"))weapons.push("boomerang");
  for(let i=0;i<(usedItems.includes("arrow")?usedQuantities.arrow:0);i++)weapons.push("arrow");
  for(let i=0;i<(usedItems.includes("bomb")?usedQuantities.bomb:0);i++)weapons.push("bomb");
  for(const item of ["magic","bee","goldenbee"])if(usedItems.includes(item))weapons.push(item);
  const battlePlan=window.ZeldaBattleAnimation?.planRounds?window.ZeldaBattleAnimation.planRounds({
    won,hearts:heartsBefore,maxHearts,enemyPower:Math.max(0,Number(enemy.difficulty)||1),
    weapons,potions:window.ZeldaGameModes?.battleAutoPotions?window.ZeldaGameModes.battleAutoPotions(battleState.potions||{}):(battleState.potions||{}),fairies:(usedItems.includes("fairy")||(window.ZeldaGameModes?.isBattleAutoEnabled?.("fairy")!==false&&Number(battleState.fairies||0)>0))?1:0,
    magicPower:battleState.magicPower,magicCost:magicCost()}):null;
  const thrownQuantities={arrow:battlePlan?battlePlan.thrown.filter(t=>t==="arrow").length:0,bomb:battlePlan?battlePlan.thrown.filter(t=>t==="bomb").length:0};
  const thrownItems=battlePlan?[...new Set(battlePlan.thrown)]:[];
  enemy.usedItems=thrownItems;enemy.usedQuantities=thrownQuantities;
  enemy.battleRounds=battlePlan?battlePlan.events:[];
  if(battlePlan){
    for(const color of ["red","green","blue"])if(battlePlan.potionsUsed[color]>0)battleState.potions[color]=Math.max(0,Number(battleState.potions[color]||0)-battlePlan.potionsUsed[color]);
    const fairiesToConsume=usedItems.includes("fairy")?Math.max(1,battlePlan.fairiesUsed):battlePlan.fairiesUsed;
    if(fairiesToConsume>0)battleState.fairies=Math.max(0,Number(battleState.fairies||0)-fairiesToConsume);
    if(battlePlan.potionsUsed.blue>0||battlePlan.potionsUsed.green>0)battleState.magicPower=Number(battleState.maxMagic||100);
  }
  if(thrownQuantities.bomb>0)battleState.bombs=Math.max(0,Number(battleState.bombs||0)-thrownQuantities.bomb);
  if(thrownQuantities.arrow>0)battleState.arrows=Math.max(0,Number(battleState.arrows||0)-thrownQuantities.arrow);
  if(thrownItems.includes("bee"))battleState.bees=Math.max(0,battleState.bees-1);
  if(thrownItems.includes("goldenbee")){
   battleState.goldenBees=0;
   unlockedItemNames.delete("Golden Bee");
   localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));
  }
  if(thrownItems.includes("magic")){
   const cost=magicCost();
   battleState.magicPower=Math.max(0,Number(battleState.magicPower||0)-cost);
  }
  const message=el.travelEncounterResult;
  let damage=0,wentHome=false;
  if(won){
   if(battlePlan&&(battlePlan.fairiesUsed>0||battlePlan.potionsUsed.red>0||battlePlan.potionsUsed.blue>0))
     battleState.hearts=Math.max(heartsBefore,Math.min(maxHearts,Math.ceil(battlePlan.linkHeartsEnd)));
   const rewards=config.reward_rupees||[1,5,20];
   const baseReward=Number(rewards[Math.floor(Math.random()*rewards.length)])||1;
   const reward=Math.max(1,Math.ceil(baseReward*(100+Math.max(0,Math.min(50,Number(enemy.rewardBonusPercent)||0)))/100));
   enemy.rewardRupees=reward;
   battleState.rupees=Math.max(0,Number(battleState.rupees)||0)+reward;
   if(message){message.dataset.result="win";message.textContent="Νίκη! Ο Link νίκησε τον "+enemy.name+" και βρήκε "+reward+" Rupees."+(fairyHelped?" 🧚 Η νεράιδα συνοδός βοήθησε (+5%).":"");}
  }else{
   enemy.rewardRupees=0;
   damage=1; // zero battle hearts: exactly one permanent heart
   const outcome=window.ZeldaBattleHistory.applyBattleDamage(heartsBefore,damage);
   battleState.hearts=outcome.heartsAfter;
   wentHome=outcome.wentHome;
   if(wentHome){
    const destination=enemy.destination;
    worldTravelState.route=null;
    worldTravelState.isFreeRoam=true;
    worldTravelState.location="Link's House";
    currentAdventureLocation="Link's House";
    const cost=returnCost(destination);const flow=flowToday();const paid=Math.min(cost,flow.exploration);const debt=cost-paid;const q=ensureQueue();q.returnDebt=debt;q.returnDestination=debt>0?destination:"";worldTravelState.recovery={destination,required:cost,progress:paid};if(debt===0){worldTravelState.location=destination;currentAdventureLocation=destination;worldTravelState.recovery=null;}
    const modePenalty=window.ZeldaGameModes?.applyDeathPenalty?.()||"";
    const deathLostDate=typeof registerDeathDayLoss==="function"?registerDeathDayLoss():"";
    if(message){message.dataset.result="loss";message.textContent="Ο Link εξαντλήθηκε, επέστρεψε στο σπίτι του και χάνει μία ημέρα παιχνιδιού"+(deathLostDate?" ("+deathLostDate+")":"")+". Η ιστορία και τα αντικείμενά του διατηρούνται. "+(modePenalty?modePenalty+" ":"")+"Έχασες "+cost.toLocaleString("el-GR")+" βήματα για την επιστροφή σου λόγω ήττας"+(debt>0?" · απομένουν "+debt.toLocaleString("el-GR")+" βήματα επιστροφής":" · επέστρεψες στο σημείο της μάχης") +".";}
   }else if(message){message.dataset.result="loss";message.textContent="Οι καρδιές μάχης του Link μηδενίστηκαν. Έχασε 1 μόνιμη καρδιά και μπορεί να συνεχίσει την εξερεύνηση.";}
  }
  const heartsAfter=Math.max(0,Math.floor(Number(battleState.hearts)||0));
  window.ZeldaBattleHistory.recordBattleHistory(worldTravelState.encounterHistory,{battleId:enemy.battleId,date:today(),type:"travel",enemyId:enemy.id,name:enemy.name,action,result:won?"win":"loss",chance,damage,heartsBefore,heartsAfter,maxHearts,wentHome,origin:enemy.origin||"",destination:enemy.destination||"",usedItems:[...thrownItems],usedQuantities:{...thrownQuantities},rewardRupees:Math.max(0,Math.floor(Number(enemy.rewardRupees)||0)),resultText:message?.textContent||""});
  markQueueResolved(enemy);enemy.resolved=true;enemy.selectedItems=[];selectedBattleItems.clear();Object.values(battleItemButtons).forEach(id=>{if(el[id]){el[id].classList.remove("is-selected");el[id].setAttribute("aria-pressed","false");}});
  enemy.result=message?.textContent||"";
  const saved=persist();
  if(typeof saveBattleState==="function")saveBattleState();
  window.ZeldaTraveler?.refreshWorldMap?.();
  window.ZeldaShops?.render?.();
  if(typeof renderInventory==="function")renderInventory();
  render();
  return saved;
 }
 if(destinationList)destinationList.addEventListener("click",event=>{
  const button=event.target.closest("[data-world-destination]");
  if(!button||button.disabled)return;
  if(el.worldTravelDestination)el.worldTravelDestination.value=button.dataset.worldDestination;
  render();
 });
 if(el.worldTravelStart)el.worldTravelStart.addEventListener("click",startRoute);
 if(el.travelFightBtn)el.travelFightBtn.addEventListener("click",()=>resolveEncounter("fight"));
 if(el.travelEncounterContinueBtn)el.travelEncounterContinueBtn.addEventListener("click",async()=>{
  const completed=worldTravelState.pendingEncounter;
  if(!completed?.resolved||completed.resultAcknowledged||encounterBusy)return;
  encounterBusy=true;
  try{
   if(completed.cloudSyncPending){
    // Result was shown for the full countdown and is in the durable local
    // snapshot/history. Close now; background retry confirms cloud storage.
    completed.resultAcknowledged=true;
    persist();render();scheduleBattleCloudRetry(completed);return;
   }
   worldTravelState.pendingEncounter=null;
   if(completed.queueBattle){
    const remaining=(window.ZeldaGameModes?.owedBattles?.()||[]).reduce((sum,item)=>sum+Math.max(0,Math.floor(Number(item.remaining)||0)),0);
    window.ZeldaTraveler?.refreshWorldMap?.(); // owed enemies stay as map pins, no timed popup or reminder
   }
   const cleared=await persist();
   if(cleared!==true){
    completed.resultAcknowledged=true;completed.cloudSyncPending=true;
    worldTravelState.pendingEncounter=completed;
    persist();render();scheduleBattleCloudRetry(completed);
   }else if(el.travelEncounterResult)el.travelEncounterResult.textContent="";
  }catch(error){
   completed.resultAcknowledged=true;completed.cloudSyncPending=true;
   worldTravelState.pendingEncounter=completed;
   persist();render();scheduleBattleCloudRetry(completed);
   console.error("Battle completion cloud save was not confirmed:",error);
  }finally{
   encounterBusy=false;render();
   const current=worldTravelState.pendingEncounter;
   if(current?.resolved&&(current.cloudSyncPending||current.resultAcknowledged))scheduleBattleCloudRetry(current);
   else if(!current){if(battleCloudRetryTimer){clearTimeout(battleCloudRetryTimer);battleCloudRetryTimer=null;}battleCloudRetryDelay=2000;processEncounterQueue();}
  }
 });
 if(el.travelBoomerangBtn)el.travelBoomerangBtn.addEventListener("click",()=>toggleBattleItem("boomerang"));
 if(el.travelBombBtn)el.travelBombBtn.addEventListener("click",()=>toggleBattleItem("bomb"));
 if(el.travelEncounterActions)el.travelEncounterActions.addEventListener("click",event=>{
  const control=event.target.closest("[data-battle-qty]");
  if(!control||control.disabled)return;
  event.preventDefault();event.stopPropagation();
  adjustBattleQuantity(control.dataset.battleQty,Number(control.dataset.delta)||0);
 });
 if(el.travelArrowBtn)el.travelArrowBtn.addEventListener("click",()=>toggleBattleItem("arrow"));
 if(el.travelBeeBtn)el.travelBeeBtn.addEventListener("click",()=>toggleBattleItem("bee"));
 if(el.travelGoldenBeeBtn)el.travelGoldenBeeBtn.addEventListener("click",()=>toggleBattleItem("goldenbee"));
 if(el.travelMagicBtn)el.travelMagicBtn.addEventListener("click",()=>toggleBattleItem("magic"));
 if(el.travelFairyBtn)el.travelFairyBtn.addEventListener("click",()=>toggleBattleItem("fairy"));
 if(el.travelRetreatBtn)el.travelRetreatBtn.addEventListener("click",()=>resolveEncounter("retreat"));
 if(el.travelEncounterCard)el.travelEncounterCard.addEventListener("cancel",event=>{event.preventDefault();});
 const encounterCloseBtn=document.getElementById("travelEncounterCloseBtn");
 if(encounterCloseBtn)encounterCloseBtn.addEventListener("click",event=>{event.preventDefault();if(el.travelEncounterResult)el.travelEncounterResult.textContent="Η αναμέτρηση παραμένει ανοιχτή. Επίλεξε ΕΠΙΘΕΣΗ ή ΥΠΟΧΩΡΗΣΗ για να συνεχίσεις.";});
 fetch("./data/runtime/travel_encounters_v1.json?v=5").then(response=>{if(!response.ok)throw new Error("travel config");return response.json();}).then(data=>{
  config=data;
  clearLegacyBattleReminder();
  render();
  if(worldTravelState.pendingEncounter?.resolved&&(worldTravelState.pendingEncounter.cloudSyncPending||worldTravelState.pendingEncounter.resultAcknowledged))scheduleBattleCloudRetry(worldTravelState.pendingEncounter,1000);
  window.dispatchEvent(new Event("zelda:travel-config-ready"));
  // The first Health Connect poll may finish before encounter data loads.
  // Replay the latest authoritative rows now that queued battles can spawn.
  if(Array.isArray(latestZeldaActivityRows))updateFromRows(latestZeldaActivityRows);
  window.ZeldaTraveler?.refreshWorldMap?.();
 }).catch(error=>{console.warn("Zelda travel system unavailable",error);if(panel)panel.hidden=true;});
 function spawnQueuedEncounter(meta,preferredEnemyId){
  if(worldTravelState.pendingEncounter||!config)return false;
  const location=currentLocation(),dark=isDarkLocation(location);
  const enemy=pickRoadEnemy([location],dark,preferredEnemyId,meta);if(!enemy)return false;
  const profile=window.ZeldaGameModes?.getProfile?.()||{};
  const cond=window.ZeldaInteractiveDay?.conditions?.();
  worldTravelState.pendingEncounter={battleId:window.ZeldaBattleHistory.createBattleId("battle"),queueBattle:true,queueDate:meta?.date||today(),queueIndex:meta?.index||0,queueTotal:meta?.total||0,queueLabel:meta?.label||"",id:enemy.id,name:enemy.name,difficulty:Math.min(5,Number(enemy.difficulty||1)+Number(profile.enemyDifficultyBonus||0)),damage:Math.max(1,Number(enemy.damage||1)+Number(profile.enemyDamageBonus||0)),world:enemy.world,origin:location,destination:location,conditionsLabel:cond?.label||"",conditionsChanceDelta:cond?.chanceDelta||0,rewardBonusPercent:cond?.rewardBonusPercent||0};
  persist();render();return true;
 }
 function openNextQueuedEncounter(preferredEnemyId,preferredSlot){const opened=processEncounterQueue(null,true,preferredEnemyId,preferredSlot);if(worldTravelState.pendingEncounter){render();document.querySelector('.nav-btn[data-tab="map"]')?.click();}return opened;}
 function spawnDarkPathEncounter(){
  // Dark-path enemy is one of today's queued road battles, never an extra
  // battle on top of the difficulty count. Heart recovery comes from the
  // bonus allocation, so it does not silently replace a queued popup.
  ensureQueue().explorationChosen=true;
  return spawnQueuedEncounter();
 }
 window.ZeldaWorldTravel={updateFromRows,isLocationUnlocked(location){const aliases={"pond of happiness":"Lake Hylia","mysterious pond — pyramid of power":"Pyramid Shop","mysterious pond - pyramid of power":"Pyramid Shop",
   // Playthrough finding (Phase 4): canonical sub-locations in the quest
   // index (Ice Rod cave, Ether bridge, Quake stones, dungeon names...)
   // are not world-map destinations, so their side quests could never
   // start and chapter 13 stayed locked. Map each to its parent region;
   // destinationUnlocked still enforces the chapter/item gate.
   "cave east of lake hylia":"Lake Hylia","hidden cave near the ice rod cave":"Lake Hylia",
   "broken bridge west of tower of hera":"Death Mountain","tower of hera":"Death Mountain",
   "northeast dark world — circle of stones":"Dark World","pyramid of power":"Pyramid Shop",
   "bomb shop → pyramid of power":"Pyramid Shop","bomb shop":"Pyramid Shop",
   "lumberjacks' house":"Lost Woods","swamp of evil":"Misery Mire","swamp of evil → light world":"Misery Mire",
   "desert palace":"Desert of Mystery","thieves' town":"Village of Outcasts","swamp palace":"Great Swamp",
   "flute boy / haunted grove":"Haunted Grove","eastern palace":"Eastern Hyrule",
   "well south of the blacksmith":"Kakariko Village","blacksmith":"Kakariko Village",
   "blacksmiths — sword tempering":"Kakariko Village","waterfall of wishing":"Zora's Domain"};const raw=String(location||"").trim().toLocaleLowerCase("el-GR");const resolved=aliases[raw]||location;const requested=String(resolved||"").toLocaleLowerCase("el-GR").replace(/[^\p{L}\p{N}]+/gu,"");if(!requested)return false;const match=(config?.world_locations||[]).find(name=>{const key=String(name).toLocaleLowerCase("el-GR").replace(/[^\p{L}\p{N}]+/gu,"");return requested===key||requested.startsWith(key);});return !!match&&destinationUnlocked(match);},onStoryTravel(from,to){if(from&&to&&from!==to&&el.worldTravelDescription)el.worldTravelDescription.textContent="Η ιστορία οδηγεί τον Link από "+from+" προς "+to+". Οι προαιρετικές διαδρομές παραμένουν διαθέσιμες στον χάρτη.";if(from&&to&&from!==to)window.ZeldaTraveler?.refreshSideQuests?.();},startRouteTo(destination){if(!config||!config.world_locations.includes(destination)||!el.worldTravelDestination)return false;el.worldTravelDestination.value=destination;startRoute();return !!worldTravelState.route&&worldTravelState.route.to===destination;},spawnDarkPathEncounter,spawnQueuedEncounter,chooseExploration,processEncounterQueue,openNextQueuedEncounter,owedEnemyCount(){const owed=(window.ZeldaGameModes?.owedBattles?.()||[]).reduce((sum,item)=>sum+Math.max(0,Math.floor(Number(item.remaining)||0)),0);return owed;},owedEnemyAvatars,mapEnemyAvatars,flowToday,returnCost,availableExtraToday,processHeartRecovery,grantHeartRecovery,getState:()=>JSON.parse(JSON.stringify(worldTravelState||{})),isReady:()=>!!config,render,renderBattleHistory};
})();