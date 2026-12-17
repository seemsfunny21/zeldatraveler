import {loadGameData} from "./data/loaders.js";
import {loadState,saveState,logEvent,createInitialState,validateState,SAVE_KEY} from "./domain/state.js";
import {adaptiveDailyTarget,targetFromMultiplier,campaignProgress,activeWalkingDays,canEnterFinalChapter,addDailySteps,applyActivityDailyRows} from "./domain/progression.js";
import {resolveBossBattle,requiredBossItems} from "./domain/combat.js";
import {grantStoryRewards,completeStoryChapter} from "./domain/story-rewards.js";
import {bootstrapNativeSession,getPlayerToken,authenticate,validatePlayer,fetchPlayerSteps,createActivityPairCode,openActivityPair,logoutPlayer,cacheCurrentPlayerToken,clearPlayerToken,getV2GameState,saveV2GameState} from "./services/account-service.js";
import {sideQuestAvailability,startSideQuest,addSideQuestBonus,leaveSideQuest,completeSideQuest} from "./domain/sidequests.js";
import {canPurchase,purchaseWare,useBottledPotion} from "./domain/shop.js";
import {isDestinationUnlocked,startTravelRoute,addTravelSteps,resolveTravelEncounter,DARK_LOCATIONS} from "./domain/travel.js";
import {updateDailyBonusRecord,applyDailyBonusRewards,enterDarkPath,dailyBonusView} from "./domain/daily-bonus.js";

const $=s=>document.querySelector(s), esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const splashStarted=Date.now();
let data=null,activeStorageKey=SAVE_KEY+":guest",state=loadState(undefined,activeStorageKey),toastTimer,accountPlayer=null,accountStatus="",activityStatus="",activitySyncBusy=false,cloudVersion=0,cloudConflict=null,cloudStatus="",cloudSaveTimer=null,cloudSaveBusy=false;
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Athens"}).format(new Date());
const fmt=n=>Math.floor(n||0).toLocaleString("el-GR");
function commit(next){state=next;saveState(state,undefined,activeStorageKey);if(accountPlayer){localStorage.setItem(activeStorageKey+":dirty","1");scheduleCloudSave();}render();}
function setActivePlayer(player){if(cloudSaveTimer)window.clearTimeout(cloudSaveTimer);accountPlayer=player||null;const identity=player?.id||player?.player_id||player?.name||"player";activeStorageKey=SAVE_KEY+":"+encodeURIComponent(String(identity));state=loadState(undefined,activeStorageKey);state={...state,playerName:player?.name||"Link"};cloudVersion=Number(localStorage.getItem(activeStorageKey+":cloudVersion")||0);cloudConflict=null;cloudStatus="";render();}
function setGuestPlayer(){accountPlayer=null;activeStorageKey=SAVE_KEY+":guest";state=loadState(undefined,activeStorageKey);cloudVersion=0;cloudConflict=null;cloudStatus="";if(cloudSaveTimer)window.clearTimeout(cloudSaveTimer);render();}
function notify(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2400);}
async function syncActivitySteps(){
 if(!accountPlayer||activitySyncBusy)return false;
 activitySyncBusy=true;
 try{
  const response=await fetchPlayerSteps(),rows=Array.isArray(response.days)?response.days:[];
  const before=state.dailyStepsByDate,result=applyActivityDailyRows(state,rows);
  if(result.appliedSteps>0){
   let next=result.state,sideQuestBonus=0,travelSteps=0,rewardNotices=[];
   for(const date of Object.keys(result.appliedByDate)){
    const oldDaily=before[date]||0,newDaily=next.dailyStepsByDate[date]||0;
    const history=Object.entries(next.dailyStepsByDate).filter(([d])=>d<date&&d>=next.campaignStartDate).map(([,v])=>v);
    const goal=adaptiveDailyTarget(history);
    next=updateDailyBonusRecord(next,date,goal);
    const rewardResult=applyDailyBonusRewards(next,date);next=rewardResult.state;rewardNotices.push(...rewardResult.notices);
    const percent=next.dailyAdventureByDate[date]?.bonusPercent||0;
    const rawBonus=Math.max(0,Math.min(2000,newDaily-goal))-Math.max(0,Math.min(2000,oldDaily-goal));
    sideQuestBonus+=Math.floor(rawBonus*(1+percent/100));
    const accepted=result.appliedByDate[date]||0;travelSteps+=accepted+Math.floor(accepted*percent/100);
   }
   next.sectionProgress=state.sectionProgress+result.appliedSteps;
   next=addSideQuestBonus(next,sideQuestBonus);
   next=addTravelSteps(next,travelSteps,data.travel);
   next=logEvent(next,"activity-sync",{rows:rows.length,steps:result.appliedSteps,optionalBonusSteps:sideQuestBonus,travelExplorationSteps:travelSteps});
   commit(next);
   activityStatus="Συγχρονίστηκαν "+fmt(result.appliedSteps)+" νέα βήματα από το Activity."+ (rewardNotices.length?" "+rewardNotices.join(" "):"");
  }else activityStatus="Τα βήματα είναι ήδη συγχρονισμένα.";
  return true;
 }catch(error){activityStatus=error.message||"Αποτυχία συγχρονισμού βημάτων.";return false;}
 finally{activitySyncBusy=false;render();}
}
async function bootstrapAccount(){
 try{
  await bootstrapNativeSession();
  if(!getPlayerToken())return;
  const player=await validatePlayer();
  if(!player)return;
  setActivePlayer(player);
  await cacheCurrentPlayerToken();
  accountStatus="Ο λογαριασμός επιβεβαιώθηκε. Η πρόοδος V2 παραμένει ξεχωριστή.";
  await restoreCloudState();
  await syncActivitySteps();
 }catch(error){
  if(error.status===401)clearInvalidAccountToken();
  accountStatus=error.message||"Δεν ήταν δυνατή η επαλήθευση του λογαριασμού.";
  render();
 }
}
function clearInvalidAccountToken(){try{clearPlayerToken();}catch{}}
function hasMeaningfulProgress(value){return Number(value?.totalSteps)>0||(value?.completedSections||[]).length>0||(value?.unlockedItems||[]).length>0||(value?.completedSideQuests||[]).length>0;}
function scheduleCloudSave(){if(!accountPlayer||cloudConflict)return;if(cloudSaveTimer)window.clearTimeout(cloudSaveTimer);cloudSaveTimer=window.setTimeout(()=>saveCloudState(),1200);}
async function saveCloudState(){
 if(!accountPlayer||cloudSaveBusy||cloudConflict)return;
 cloudSaveBusy=true;const saveKey=activeStorageKey,snapshot=JSON.parse(JSON.stringify(state)),expected=cloudVersion;
 try{
  const result=await saveV2GameState(snapshot,expected);
  const savedVersion=Number(result.version)||expected+1;localStorage.setItem(saveKey+":cloudVersion",String(savedVersion));
  if(activeStorageKey===saveKey){cloudVersion=savedVersion;if(JSON.stringify(state)===JSON.stringify(snapshot)){localStorage.removeItem(saveKey+":dirty");cloudStatus="Η πρόοδος V2 αποθηκεύτηκε στο cloud.";}
  else{localStorage.setItem(saveKey+":dirty","1");scheduleCloudSave();}}
 }catch(error){
  if(error.status===409&&activeStorageKey===saveKey){cloudConflict={state:error.payload?.state??null,version:Number(error.payload?.version)||0};cloudStatus="Εντοπίστηκε διαφορετική πρόοδος σε άλλη συσκευή. Επίλεξε ποια έκδοση θα κρατήσεις.";}
  else cloudStatus=error.message||"Αποτυχία αποθήκευσης V2 στο cloud.";
 }finally{cloudSaveBusy=false;if(activeStorageKey===saveKey)render();}
}
async function restoreCloudState(){
 if(!accountPlayer)return;
 const hasLocal=localStorage.getItem(activeStorageKey)!==null,dirty=localStorage.getItem(activeStorageKey+":dirty")==="1";
 const localVersion=Number(localStorage.getItem(activeStorageKey+":cloudVersion")||0);
 try{
  const remote=await getV2GameState();cloudVersion=Number(remote.version)||0;
  if(remote.state){
   if(!hasLocal||(cloudVersion>localVersion&&!dirty)){
    state=validateState(remote.state);saveState(state,undefined,activeStorageKey);localStorage.setItem(activeStorageKey+":cloudVersion",String(cloudVersion));localStorage.removeItem(activeStorageKey+":dirty");cloudStatus="Η πρόοδος V2 επαναφέρθηκε από το cloud.";
   }else if(cloudVersion!==localVersion){
    cloudConflict={state:remote.state,version:cloudVersion};cloudStatus="Υπάρχει διαφορετική πρόοδος σε άλλη συσκευή. Δεν έγινε αυτόματη αντικατάσταση.";
   }else if(dirty)scheduleCloudSave();
   else cloudStatus="Η τοπική πρόοδος V2 είναι συγχρονισμένη.";
  }else if(localVersion>0){cloudConflict={state:null,version:0};cloudStatus="Η αποθήκευση cloud λείπει ενώ η συσκευή έχει προηγούμενη έκδοση. Απαιτείται επιλογή.";}else if(hasLocal&&hasMeaningfulProgress(state)){cloudVersion=0;localStorage.setItem(activeStorageKey+":dirty","1");scheduleCloudSave();cloudStatus="Η τοπική πρόοδος θα αποθηκευτεί στο cloud.";}else cloudStatus="Έτοιμος νέος χώρος αποθήκευσης V2.";
 }catch(error){cloudStatus=error.message||"Το cloud V2 δεν είναι προσωρινά διαθέσιμο.";}
 render();
}
function useCloudVersion(){
 if(!cloudConflict)return;
 state=cloudConflict.state?validateState(cloudConflict.state):createInitialState();
 saveState(state,undefined,activeStorageKey);cloudVersion=cloudConflict.version;
 localStorage.setItem(activeStorageKey+":cloudVersion",String(cloudVersion));localStorage.removeItem(activeStorageKey+":dirty");
 cloudConflict=null;cloudStatus="Φορτώθηκε η έκδοση cloud.";render();
}
async function keepLocalCloudVersion(){
 if(!cloudConflict)return;
 try{
  const result=await saveV2GameState(state,cloudConflict.version);cloudVersion=Number(result.version)||cloudConflict.version+1;
  localStorage.setItem(activeStorageKey+":cloudVersion",String(cloudVersion));localStorage.removeItem(activeStorageKey+":dirty");
  cloudConflict=null;cloudStatus="Η τοπική έκδοση αποθηκεύτηκε στο cloud.";render();
 }catch(error){if(error.status===409)cloudConflict={state:error.payload?.state??null,version:Number(error.payload?.version)||0};cloudStatus=error.message||"Δεν αποθηκεύτηκε η τοπική έκδοση.";render();}
}
function currentSection(){return data.story.sections[state.sectionIndex]||null;}
function currentNarrative(section){const base=section?.narrative||"";const follow=data.followups?.[section?.id];if(!follow)return base;const choice=state.choicesBySection[follow.source_section];const outcome=follow.outcomes?.[String(choice)];return outcome?base+"\n\n"+outcome:base;}
function findSideQuestItem(id){return data.story.sections.flatMap(section=>section.choices||[]).map(choice=>choice.sideQuest).find(item=>item?.id===id)||data.quests.main_quests.flatMap(chapter=>chapter.missions||[]).find(item=>item.id===id)||data.quests.optional_checklist.flatMap(group=>group.items||[]).find(item=>item.id===id)||null;}
function currentChapter(){return currentSection()?.chapter||14;}
function storyLocation(section){if(!section)return "Ganon's Tower";const ch=section.chapter,idx=section.section-1;if(ch===1)return idx===0?"Link's House":idx>=5?"Sanctuary":"Hyrule Castle";if(ch===5)return idx===0?"Lost Woods":"Hyrule Castle";return ({2:"Kakariko Village",3:"Desert of Mystery",4:"Death Mountain",6:"Hyrule Castle",7:"Palace of Darkness",8:"Great Swamp",9:"Skull Woods",10:"Village of Outcasts",11:"Ice Palace",12:"Misery Mire",13:"Turtle Rock",14:"Ganon's Tower"})[ch]||state.location;}
function dailyHistory(){return Object.entries(state.dailyStepsByDate).filter(([date])=>date<today()&&date>=state.campaignStartDate).sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v).slice(-7);}
function target(){if(!Number.isFinite(state.sectionStepMultiplier)){state={...state,sectionStepMultiplier:adaptiveDailyTarget(dailyHistory())/5000};saveState(state);}return targetFromMultiplier(state.sectionStepMultiplier);}
function refreshHeader(){
 const p=campaignProgress(state.totalSteps),days=activeWalkingDays(state.dailyStepsByDate,state.campaignStartDate);
 $("#campaign-total").textContent=fmt(p.total)+" / 360.000";
 $("#campaign-fill").style.width=p.percent+"%";
 $("#campaign-days").textContent="Ημέρες: "+Math.min(days,30)+" / 30";
 $("#daily-goal").textContent="Ημερήσιος στόχος: "+fmt(adaptiveDailyTarget(dailyHistory()));
 document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===state.activeTab));
}
function setTab(tab){state={...state,activeTab:tab};saveState(state);render();}
function render(){
 refreshHeader();
 const view=$("#view");
 if(!data){view.innerHTML='<div class="loading">Φόρτωση της Hyrule…</div>';return;}
 const renders={chronicle:renderChronicle,map:renderMap,items:renderItems,missions:renderMissions,settings:renderSettings};
 view.innerHTML=renders[state.activeTab]();
 const intro=renderTabIntro();if(intro)view.insertAdjacentHTML("beforeend",intro);
 applyReaderSettings();
 bindView();
}
function renderTabIntro(){
 if((state.seenIntroTabs||[]).includes(state.activeTab))return "";
 const content={
  chronicle:["Χρονικό","Η ιστορία της Hyrule εξελίσσεται σε κεφάλαια και ενότητες. Συγκέντρωσε πραγματικά βήματα, διάβασε την αφήγηση και επίλεξε τη διαδρομή του Link."],
  map:["Χάρτης","Εξερεύνησε τις περιοχές της Hyrule. Κάθε διαδρομή απαιτεί βήματα, οι περιοχές ξεκλειδώνουν με την ιστορία και μπορεί να εμφανιστούν εχθρικές ενέδρες."],
  items:["Αντικείμενα","Εδώ βρίσκονται τα όπλα, οι ασπίδες, οι αναβαθμίσεις, τα Rupees, τα μπουκάλια και τα φίλτρα σου."],
  missions:["Αποστολές","Παρακολούθησε την κύρια αποστολή και τις προαιρετικές διαδρομές. Οι προαιρετικές αποστολές διατηρούν την πρόοδό τους και δεν αφαιρούν ημέρες."],
  settings:["Ρυθμίσεις","Διαμόρφωσε την ανάγνωση, σύνδεσε τον λογαριασμό Zelda και συγχρόνισε τα βήματά σου από το Activity."]
 };
 const [title,description]=content[state.activeTab]||content.chronicle;
 return `<div class="intro-backdrop"><section class="intro-dialog style-01"><div class="eyebrow">ΠΡΩΤΗ ΕΠΙΣΚΕΨΗ</div><h2>${title}</h2><p>${description}</p><button class="primary" data-intro-close>Συνέχεια</button></section></div>`;
}
function applyReaderSettings(){
 const s=state.settings||{},size={small:"16px",medium:"18px",large:"20px",xlarge:"22px"}[s.fontSize]||"16px";
 const family=s.fontFamily==="simple"?'system-ui, sans-serif':'"EB Garamond","Noto Serif",Georgia,serif';
 const spacing={compact:1.2,normal:1.45,comfortable:1.6,wide:1.8,veryWide:2}[s.lineSpacing]||1.45;
 const backgrounds={parchment:["#ead8ad","#382819"],dark:["#17130f","#f0dfbd"],light:["#f5f0e5","#2b251e"]};
 const [background,color]=backgrounds[s.readingBackground]||backgrounds.parchment;
 document.querySelectorAll(".story-text,.reader-preview").forEach(el=>{
  el.style.fontSize=size;el.style.fontFamily=family;el.style.lineHeight=String(spacing);el.style.background=background;el.style.color=color;
  const styles=s.textStyles||[];el.style.fontWeight=styles.includes("bold")?"700":"400";el.style.fontStyle=styles.includes("italic")?"italic":"normal";
  el.style.textDecoration=styles.includes("underline")?"underline":"none";el.style.textShadow=styles.includes("highlight")?"0 0 1px currentColor":"none";
 });
}
function renderDailyBonusPanel(){
 const view=dailyBonusView(state,today()),record=view.record,goal=record.goalSteps||adaptiveDailyTarget(dailyHistory());
 const reached=value=>(record.extraStepMilestones||[]).includes(value);
 const milestone=(value,title,description,status)=>`<article class="quest-card"><strong>${value.toLocaleString("el-GR")} · ${title}</strong><small>${description}</small><p>${status}</p></article>`;
 const darkStatus=record.darkPathStatus==="available"?'<button class="primary" data-dark-path-enter>Είσοδος στο σκοτεινό μονοπάτι</button>':record.darkPathStatus==="entered"?'<p class="muted">Το σκοτεινό μονοπάτι είναι ανοιχτό στον Χάρτη.</p>':record.darkPathStatus==="resolved"?'<p class="muted">Η σημερινή διαδρομή ολοκληρώθηκε.</p>':'<p class="muted">Ξεκλειδώνει στα 500 επιπλέον βήματα.</p>';
 return `<section class="panel style-01"><div class="eyebrow">ΗΜΕΡΗΣΙΑ ΕΞΕΡΕΥΝΗΣΗ</div><h2>Επιπλέον βήματα</h2><p>${fmt(view.extra)} / 2.000 επιπλέον βήματα · Ημερήσιος στόχος: ${fmt(goal)}</p><div class="bar"><i style="width:${view.extra/2000*100}%"></i></div><p class="muted">Συνέπεια 7 ημερών: ${view.streak}/7 · Μπόνους εξερεύνησης: +${view.percent}%</p><div class="quest-grid">${milestone(500,"Σκοτεινό μονοπάτι","Χειροκίνητη είσοδος",reached(500)?record.darkPathStatus:"Κλειδωμένο")}${milestone(1000,"Χωρητικότητα βομβών","Αύξηση έως +5",reached(1000)?(state.unlockedItems.includes("Bombs")?"Ξεκλειδωμένο":"Απαιτούνται Bombs"):"Κλειδωμένο")}${milestone(1500,"Χωρητικότητα βελών","Αύξηση έως +5",reached(1500)?(state.unlockedItems.includes("Bow")?"Ξεκλειδωμένο":"Απαιτείται Bow"):"Κλειδωμένο")}${milestone(2000,"Traveler's Charm","Απόκτηση ή αναβάθμιση",reached(2000)?"Ξεκλειδωμένο":"Κλειδωμένο")}</div>${darkStatus}</section>`;
}
function renderChronicle(){
 const s=currentSection();
 if(!s){
  const done=state.completedSections.length>=71,ready=state.totalSteps>=360000&&activeWalkingDays(state.dailyStepsByDate,state.campaignStartDate)>=30;
  return `<section class="panel style-01"><div class="eyebrow">ΤΕΛΟΣ ΠΕΡΙΠΕΤΕΙΑΣ</div><h1>Η Hyrule περιμένει την ευχή σου</h1><p>Ολοκληρώθηκαν οι 71 αφηγηματικές ενότητες. Για την ολοκλήρωση της εκστρατείας απομένει ο συνολικός στόχος των 360.000 βημάτων και η ελάχιστη διάρκεια των 30 ενεργών ημερών.</p><div class="stat-grid"><div class="stat"><strong>${fmt(state.totalSteps)}</strong><small>Συνολικά βήματα</small></div><div class="stat"><strong>${activeWalkingDays(state.dailyStepsByDate,state.campaignStartDate)}</strong><small>Ενεργές ημέρες</small></div><div class="stat"><strong>${done?"71/71":"—"}</strong><small>Ενότητες</small></div></div><p class="notice ${ready?"":"warning"}">${ready?"Η εκστρατεία πληροί τις βασικές προϋποθέσεις ολοκλήρωσης.":"Η ιστορία ολοκληρώθηκε, αλλά οι στόχοι διάρκειας/βημάτων δεν έχουν ακόμη συμπληρωθεί."}</p></section>`;
 }
 const ch=data.story.chapters[s.chapter-1], image=s.image?"../"+s.image:null, required=target(), progress=Math.min(required,state.sectionProgress), chosen=state.choicesBySection[s.id];
 const isFinalGate=s.chapter===14&&!canEnterFinalChapter(state.dailyStepsByDate,state.campaignStartDate);
 const mainChoices=s.choices.filter(c=>!c.sideQuest);
 const choices=s.choices.length?`<div class="choice-list"><div class="eyebrow">ΤΙ ΘΑ ΚΑΝΕΙ Ο LINK;</div>${s.choices.map(c=>{if(c.sideQuest){const availability=sideQuestAvailability(state,c.sideQuest);return `<button class="choice" data-start-story-sidequest="${esc(c.sideQuest.id)}" ${chosen||!availability.available?"disabled":""}><strong>${c.number}.</strong> ${esc(c.text)}<small>Προαιρετική αποστολή · έως 2.000 επιπλέον βήματα · ${esc(availability.reason||"Δεν χάνεται ημέρα")}</small></button>`;}return `<button class="choice ${chosen===c.number?"selected":""}" data-choice="${c.number}" ${chosen?"disabled":""}><strong>${c.number}.</strong> ${esc(c.text)}</button>`;}).join("")}</div>`:"";
 const bosses=(s.bossIds||[]).map(id=>data.battles.bosses.find(b=>b.id===id)).filter(Boolean);
 const bossPanel=bosses.length?`<section class="panel style-01"><div class="eyebrow">ΤΕΛΙΚΗ ΑΝΑΜΕΤΡΗΣΗ ΚΕΦΑΛΑΙΟΥ</div><h2>Αρχηγοί</h2>${bosses.map(boss=>{const defeated=state.defeatedBosses.includes(boss.id),missing=requiredBossItems(boss).filter(x=>!state.unlockedItems.includes(x)),stepReady=progress>=required;return `<article class="quest-card"><div class="row"><img src="../${esc(boss.image)}" alt="" style="width:76px;height:76px;object-fit:contain"><div><strong>${esc(boss.name)}</strong><small>Απαίτηση: ${boss.heart_target} καρδιές · Διαθέτεις: ${state.hearts}</small></div></div>${defeated?'<p class="muted">✓ Νικήθηκε</p>':`<p class="muted">${missing.length?"Απαιτούνται: "+esc(missing.join(", ")):!stepReady?"Συγκέντρωσε πρώτα "+fmt(required)+" βήματα στην ενότητα.":"Έτοιμος για μάχη."}</p><div class="actions"><button class="primary" data-fight-boss="${esc(boss.id)}" ${missing.length||!stepReady?"disabled":""}>Αντιμετώπισε τον αρχηγό</button>${state.fairies>0?`<button class="secondary" data-fight-boss="${esc(boss.id)}" data-use-fairy="true" ${missing.length||!stepReady?"disabled":""}>Χρήση Νεράιδας & μάχη</button>`:""}</div>`}</article>`;}).join("")}</section>`:"";
 const chosenSideQuest=s.choices.find(c=>c.number===chosen)?.sideQuest;const sideQuestDone=!chosenSideQuest||state.completedSideQuests.includes(chosenSideQuest.id);
 const ready=progress>=required&&(!s.choices.length||!!chosen)&&sideQuestDone&&!isFinalGate&&bosses.every(b=>state.defeatedBosses.includes(b.id));
 return `${renderDailyBonusPanel()}<section class="panel style-01"><div class="eyebrow">ΧΡΟΝΙΚΟ · ΚΕΦΑΛΑΙΟ ${String(s.chapter).padStart(2,"0")} · ΕΝΟΤΗΤΑ ${s.id}</div><h1>${esc(ch.title)}</h1><h2>${esc(s.title)}</h2>${image?`<img class="story-image" src="${esc(image)}" alt="Εικονογράφηση ${esc(s.title)}" loading="lazy">`:""}<div class="story-text">${esc(currentNarrative(s))}</div>${choices}</section>${bossPanel}
 <section class="panel style-01"><div class="eyebrow">ΠΡΟΟΔΟΣ ΤΗΣ ΕΝΟΤΗΤΑΣ</div><div class="campaign-head"><span>${fmt(progress)} / ${fmt(required)} βήματα</span><strong>${Math.floor(progress/required*100)}%</strong></div><div class="bar"><i style="width:${progress/required*100}%"></i></div><p class="muted">Η απαίτηση προσαρμόζεται σταδιακά στον μέσο όρο των τελευταίων επτά ημερών. Η ολοκλήρωση μιας ενότητας δεν διαγράφει την πρόοδο που περισσεύει.</p>${isFinalGate?'<p class="notice warning">Το 14ο κεφάλαιο ξεκλειδώνει μετά από 30 ενεργές ημέρες με τουλάχιστον 2.000 βήματα ανά ημέρα.</p>':""}<div class="actions"><button class="primary" data-complete-section ${ready?"":"disabled"}>${s.chapter===14&&s.section===5?"Ολοκλήρωση τελικής ενότητας":"Συνέχεια στην επόμενη ενότητα"}</button><button class="secondary" data-tab-jump="settings">Καταχώριση βημάτων δοκιμής</button></div></section>`;
}
function renderMap(){
 const dark=state.world==="dark"||currentChapter()>=7,src=dark?"../images/darkmap_hd.svg":"../assets/maps/zelda_map_hd.svg";
 const shop=data.shops.shops.find(x=>(x.locations||[]).includes(state.location));
 const shopPanel=shop?`<section class="panel style-01"><div class="eyebrow">ΚΑΤΑΣΤΗΜΑ · ${esc(shop.name)}</div><h2>Προμήθειες</h2><p class="muted">Πορτοφόλι: ${fmt(state.rupees)} Rupees · Βόμβες: ${state.bombCount||0} · Βέλη: ${state.arrowCount||0}</p><div class="quest-grid">${(shop.wares||[]).map(ware=>{const check=canPurchase(state,ware);return `<article class="quest-card"><strong>${esc(ware.name)}</strong><small>${fmt(ware.price)} Rupees</small><p>${esc(ware.description||"")}</p><small>${esc(check.reason||"Διαθέσιμο")}</small><button class="secondary" data-buy-ware="${esc(ware.id)}" ${check.ok?"":"disabled"}>Αγορά</button></article>`;}).join("")}</div></section>`:"";
 const route=state.travelRoute;
 const routePanel=route?`<section class="panel style-01"><div class="eyebrow">ΕΝΕΡΓΗ ΔΙΑΔΡΟΜΗ</div><h2>${esc(route.from)} → ${esc(route.to)}</h2><div class="campaign-head"><span>${fmt(route.progress)} / ${fmt(route.required)} βήματα</span><strong>${Math.floor(route.progress/route.required*100)}%</strong></div><div class="bar"><i style="width:${route.progress/route.required*100}%"></i></div><p class="muted">Η διαδρομή προχωρά με τα επόμενα καταγεγραμμένα βήματα.</p></section>`:"";
 const recoveryPanel=state.recovery?.destination?`<section class="panel style-01"><div class="eyebrow">ΕΠΙΣΤΡΟΦΗ ΣΤΗ ΔΙΑΔΡΟΜΗ</div><h2>Επιστροφή στο ${esc(state.recovery.destination)}</h2><p>Μετά την ήττα, χρειάζονται ${fmt(data.travel.death_return_steps||100)} βήματα για να επιστρέψει ο Link στον προορισμό.</p><button class="primary" data-travel-start="${esc(state.recovery.destination)}">Ξεκίνα επιστροφή</button></section>`:"";
 const encounter=state.pendingEncounter;
 const encounterPanel=encounter?`<section class="panel style-01"><div class="eyebrow">ΕΝΕΔΡΑ ΣΤΗ ΔΙΑΔΡΟΜΗ</div><h2>${esc(encounter.name)}</h2><p>Δυσκολία: ${encounter.difficulty} · Καρδιές: ${state.hearts}/${state.maxHearts}</p><p class="muted">Επίλεξε ενέργεια. Η Νεράιδα θεραπεύει πριν συνεχιστεί η μάχη.</p><div class="actions"><button class="primary" data-encounter-action="fight">Μάχη</button>${state.unlockedItems.includes("Boomerang")||state.unlockedItems.includes("Magical Boomerang")?'<button class="secondary" data-encounter-action="boomerang">Μπούμερανγκ</button>':""}${state.bombCount>0?'<button class="secondary" data-encounter-action="bomb">Βόμβα</button>':""}${state.unlockedItems.includes("Bow")&&state.arrowCount>0?'<button class="secondary" data-encounter-action="arrow">Βέλος</button>':""}${state.bees>0?'<button class="secondary" data-encounter-action="bee">Bee</button>':""}${state.goldenBees>0?'<button class="secondary" data-encounter-action="goldenbee">Golden Bee</button>':""}${state.magicPower>=20?'<button class="secondary" data-encounter-action="magic">Μαγεία</button>':""}${state.fairies>0&&state.hearts<state.maxHearts?'<button class="secondary" data-encounter-action="fairy">Χρήση Νεράιδας</button>':""}<button class="danger" data-encounter-action="retreat">Υποχώρηση</button></div></section>`:"";
 const todayBonus=dailyBonusView(state,today());
 const extraItems=todayBonus.record.darkPathStatus==="entered"?(data.quests.optional_checklist||[]).flatMap(group=>(group.items||[]).map(item=>({...item,groupName:group.name}))).filter(item=>!state.completedSideQuests.includes(item.id)&&sideQuestAvailability(state,item).available).slice(0,4):[];
 const darkPathPanel=`<section class="panel style-01"><div class="eyebrow">ΣΚΟΤΕΙΝΟ ΜΟΝΟΠΑΤΙ</div><h2>Ημερήσια πύλη εξερεύνησης</h2><p class="muted">${fmt(todayBonus.extra)} / 500 βήματα για το ξεκλείδωμα.</p>${todayBonus.record.darkPathStatus==="available"?'<button class="primary" data-dark-path-enter>Είσοδος στο σκοτεινό μονοπάτι</button>':todayBonus.record.darkPathStatus==="entered"?'<p>Επίλεξε μία από τις διαθέσιμες προαιρετικές διαδρομές παρακάτω.</p>':todayBonus.record.darkPathStatus==="resolved"?'<p>Η σημερινή εξερεύνηση ολοκληρώθηκε.</p>':'<p>Συμπλήρωσε 500 επιπλέον βήματα μετά τον ημερήσιο στόχο.</p>'}</section>`;
 const extraPanel=extraItems.length?`<section class="panel style-01"><div class="eyebrow">ΠΡΟΑΙΡΕΤΙΚΗ ΕΞΕΡΕΥΝΗΣΗ</div><h2>Επιπλέον διαδρομές</h2><p class="muted">Έως τέσσερις διαθέσιμοι στόχοι. Κάθε στόχος απαιτεί έως 2.000 επιπλέον βήματα και δεν αφαιρεί ημέρες.</p><div class="quest-grid">${extraItems.map(item=>`<article class="quest-card"><strong>${esc(item.name)}</strong><small>${esc(item.location||item.groupName||"Hyrule")} · ${fmt(Math.min(2000,Number(item.step_target)||2000))} βήματα</small><p>${esc(item.details||"Προαιρετική εξερεύνηση.")}</p><button class="secondary" data-sidequest-start="${esc(item.id)}" data-sidequest-source="dark-path">Ανάληψη</button></article>`).join("")}</div></section>`:"";
 const destinations=data.travel.world_locations||[];
 return `<section class="panel style-01"><div class="eyebrow">ΕΞΕΡΕΥΝΗΣΗ</div><h1>Χάρτης της Hyrule</h1><p class="muted">Τοποθεσία Link: <strong>${esc(state.location)}</strong> · ${dark?"Σκοτεινός Κόσμος":"Φωτεινός Κόσμος"}</p><img class="map-img" src="${src}" alt="Χάρτης ${dark?"Σκοτεινού":"Φωτεινού"} Κόσμου"><div class="notice">Κάθε διαδρομή απαιτεί 2.000 βήματα. Οι περιοχές ξεκλειδώνουν βάσει κεφαλαίων και γεγονότων της ιστορίας. Μετά από ολοκλήρωση διαδρομής μπορεί να εμφανιστεί εχθρική ενέδρα.</div><div class="destination-grid">${destinations.map(name=>{const unlocked=isDestinationUnlocked(state,data.travel,name,currentChapter()),current=state.location===name,disabled=!unlocked||current||!!route||!!encounter||!!state.activeSideQuest;return `<button class="destination ${current?"current":""}" data-travel-start="${esc(name)}" ${disabled?"disabled":""}><strong>${esc(name)}</strong><small>${current?"Τρέχουσα περιοχή":unlocked?(state.recovery?.destination===name?"Επιστροφή · 100 βήματα":"Διαδρομή · 2.000 βήματα"):"Κλειδωμένη περιοχή"}</small></button>`;}).join("")}</div></section>${darkPathPanel}${extraPanel}${routePanel}${recoveryPanel}${encounterPanel}${shopPanel}`;
}
function renderItems(){
 const all=Object.entries(data.items);
 return `<section class="panel style-01"><div class="eyebrow">ΣΥΛΛΟΓΗ LINK</div><h1>Αντικείμενα</h1><div class="stat-grid"><div class="stat"><strong>${state.unlockedItems.length}</strong><small>Αποκτημένα</small></div><div class="stat"><strong>${state.rupees}</strong><small>Rupees</small></div><div class="stat"><strong>${state.hearts}/${state.maxHearts}</strong><small>Καρδιές</small></div><div class="stat"><strong>${state.bombCount||0}</strong><small>Βόμβες</small></div><div class="stat"><strong>${state.arrowCount||0}</strong><small>Βέλη</small></div><div class="stat"><strong>${state.fairies||0}</strong><small>Νεράιδες</small></div><div class="stat"><strong>${state.magicPower||0}</strong><small>Μαγεία</small></div><div class="stat"><strong>${state.bottleCount||0}</strong><small>Μπουκάλια</small></div></div><p class="muted">Τα αντικείμενα εμφανίζονται κλειδωμένα μέχρι να καταγραφεί πραγματικό γεγονός από την ιστορία ή την αποστολή τους.</p><div class="item-grid">${all.map(([name,path])=>{const owned=state.unlockedItems.includes(name);return `<div class="item-card ${owned?"":"locked"}"><img src="../${esc(path)}" alt=""><strong>${esc(name)}</strong><small>${owned?"Στη συλλογή":"Δεν έχει αποκτηθεί"}</small></div>`;}).join("")}</div><h3>Φίλτρα σε μπουκάλια</h3>${state.bottledGoods.length?state.bottledGoods.map((p,i)=>`<div class="form-row"><span>${esc(p.name)}</span><button class="secondary" data-use-potion="${i}">Χρήση</button></div>`).join(""):'<p class="muted">Δεν υπάρχουν φίλτρα.</p>'}</section>`;
}
function renderMissions(){
 const chapter=data.quests.main_quests[currentChapter()-1];
 const eventNames={lamp_obtained:"Λάμπα",uncle_encountered:"Συνάντηση με τον θείο",fighter_sword_obtained:"Σπαθί",fighter_shield_obtained:"Ασπίδα",boomerang_obtained:"Μπούμερανγκ",ball_chain_trooper_defeated:"Πρώτος αρχηγός",big_key_obtained:"Μεγάλο κλειδί",zelda_rescued:"Διάσωση Zelda",sanctuary_reached:"Καταφύγιο",bow_obtained:"Τόξο",eastern_palace_completed:"Eastern Palace",pendant_of_courage_obtained:"Pendant of Courage",book_of_mudora_used:"Book of Mudora",desert_palace_completed:"Desert Palace",pendant_of_power_obtained:"Pendant of Power",old_man_route_completed:"Διαδρομή του Γέροντα",tower_of_hera_completed:"Tower of Hera",pendant_of_wisdom_obtained:"Pendant of Wisdom",master_sword_obtained:"Master Sword",agahnim_first_defeated:"Agahnim",palace_of_darkness_completed:"Palace of Darkness",floodgate_activated:"Άνοιγμα φράγματος",swamp_palace_completed:"Swamp Palace",skull_woods_completed:"Skull Woods",captive_escorted:"Συνοδεία αιχμαλώτου",thieves_town_completed:"Thieves' Town",ice_palace_big_key_obtained:"Μεγάλο κλειδί Ice Palace",ice_palace_completed:"Ice Palace",ether_medallion_used:"Χρήση Ether Medallion",misery_mire_completed:"Misery Mire",quake_medallion_used:"Χρήση Quake Medallion",turtle_rock_big_key_obtained:"Μεγάλο κλειδί Turtle Rock",turtle_rock_completed:"Turtle Rock",ganons_tower_opened:"Άνοιγμα Ganon's Tower",agahnim_second_defeated:"Agahnim II",ganon_defeated:"Ganon",silver_arrows_final_hit:"Τελικό χτύπημα με Silver Arrows",triforce_reached:"Triforce"};
 const missingEvents=(chapter?.required_events||[]).filter(event=>!state.completedStoryEvents.includes(event));
 const optional=data.quests.optional_checklist||[];
 const active=state.activeSideQuest;
 const activeProgress=active?Math.min(active.required||2000,state.sideQuestProgress[active.id]||0):0;
 const activeTravelRequired=active?.travelRequired||0,activeTravelProgress=active?.travelProgress||0,activeTaskRequired=active?.required||2000,activeTotalRequired=activeTravelRequired+activeTaskRequired,activeTotalProgress=Math.min(activeTravelRequired,activeTravelProgress)+Math.min(activeTaskRequired,activeProgress);
 const activePanel=active?`<section class="panel style-01"><div class="eyebrow">ΕΝΕΡΓΗ ΠΑΡΑΠΛΕΥΡΗ ΑΠΟΣΤΟΛΗ</div><h2>${esc(active.name)}</h2><p class="muted">${esc(active.location)}</p>${activeTravelRequired?`<p>Μετάβαση: ${esc(active.from)} → ${esc(active.to)} · ${fmt(activeTravelProgress)} / ${fmt(activeTravelRequired)} βήματα</p>`:""}<p>Εργασία: ${fmt(activeProgress)} / ${fmt(activeTaskRequired)} επιπλέον βήματα</p><div class="campaign-head"><span>${fmt(activeTotalProgress)} / ${fmt(activeTotalRequired)} συνολικά βήματα</span><strong>${Math.floor(activeTotalProgress/activeTotalRequired*100)}%</strong></div><div class="bar"><i style="width:${activeTotalProgress/activeTotalRequired*100}%"></i></div><p class="muted">Η μετάβαση και η αποστολή μοιράζονται προϋπολογισμό έως 2.000 επιπλέον βημάτων. Δεν χάνεται ημέρα.</p><div class="actions"><button class="primary" data-sidequest-complete ${(activeTravelProgress>=activeTravelRequired&&activeProgress>=activeTaskRequired)?"":"disabled"}>Ολοκλήρωση & ανταμοιβή</button><button class="secondary" data-sidequest-leave>Παύση / επιστροφή</button></div></section>`:"";
 const pausedStorySideQuests=data.story.sections.flatMap(section=>(section.choices||[]).map(choice=>({section,choice}))).filter(x=>x.choice.sideQuest&&state.choicesBySection[x.section.id]===x.choice.number&&!state.completedSideQuests.includes(x.choice.sideQuest.id)&&state.activeSideQuest?.id!==x.choice.sideQuest.id);
 const pausedPanel=pausedStorySideQuests.length?'<section class="panel style-01"><div class="eyebrow">ΣΕ ΕΚΚΡΕΜΟΤΗΤΑ</div><h2>Παράπλευρες διαδρομές</h2>'+pausedStorySideQuests.map(x=>'<article class="quest-card"><strong>'+esc(x.choice.text)+'</strong><small>Ενότητα '+esc(x.section.id)+' · '+esc(x.choice.sideQuest.location||'')+'</small><p>Η πρόοδος διατηρείται. Μπορείς να συνεχίσεις χωρίς να χάσεις όσα έχεις ήδη συγκεντρώσει.</p><button class="secondary" data-sidequest-resume="'+esc(x.choice.sideQuest.id)+'">Συνέχιση αποστολής</button></article>').join('')+'</section>':'';
 const chapterMissions=chapter?.missions||[];
 const chapterMissionPanel=chapterMissions.length?'<section class="panel style-01"><div class="eyebrow">ΠΡΟΑΙΡΕΤΙΚΕΣ ΔΙΑΔΡΟΜΕΣ ΚΕΦΑΛΑΙΟΥ</div><h2>Ειδικές αποστολές</h2><div class="quest-grid">'+chapterMissions.map(item=>{const done=state.completedSideQuests.includes(item.id),activeNow=active?.id===item.id,avail=sideQuestAvailability(state,item);return '<article class="quest-card"><strong>'+esc(item.title||item.name||item.id)+'</strong><small>'+esc(item.location||'')+'</small><p>'+esc(item.story||item.route||'')+'</p><small>Ανταμοιβή: '+esc((item.rewards||[]).join(', ')||item.reward||'—')+'</small>'+(done?'<p class="muted">✓ Ολοκληρώθηκε</p>':activeNow?'<p class="muted">Ενεργή αποστολή</p>':'<p class="muted">'+esc(avail.reason||'')+'</p><button class="secondary" data-sidequest-start="'+esc(item.id)+'" '+(avail.available?'':'disabled')+'>Ανάληψη αποστολής</button>')+'</article>';}).join('')+'</div></section>':'';

 return `<section class="panel style-01"><div class="eyebrow">ΚΥΡΙΑ ΑΠΟΣΤΟΛΗ · ΚΕΦΑΛΑΙΟ ${currentChapter()}</div><h1>${esc(chapter?.banner||"Κύρια αποστολή")}</h1><h3>${esc(chapter?.mission_title||"")}</h3><p>${esc(chapter?.mission_description||"")}</p><p class="muted">Συνθήκη ολοκλήρωσης: ${esc(chapter?.completion_condition||"")}</p><div class="notice">Η κύρια αποστολή ακολουθεί την αφηγηματική πρόοδο. Οι ανταμοιβές, τα αντικείμενα και οι αναμετρήσεις αντλούνται από τα καταγεγραμμένα δεδομένα της ιστορίας.</div>${missingEvents.length?`<p class="muted">Εκκρεμούν για το κεφάλαιο: ${missingEvents.map(event=>esc(eventNames[event]||event)).join(" · ")}</p>`:'<p class="muted">Οι απαιτούμενες προϋποθέσεις του κεφαλαίου έχουν καλυφθεί.</p>'}</section>
 ${activePanel}
 ${pausedPanel}
 ${chapterMissionPanel}
 <section class="panel style-01"><div class="eyebrow">ΠΡΟΑΙΡΕΤΙΚΗ ΕΞΕΡΕΥΝΗΣΗ</div><h2>Παράπλευρες αποστολές</h2><p class="muted">Οι προαιρετικές αποστολές διατηρούν την πρόοδό τους όταν τις αφήνεις και δεν καταναλώνουν ημέρες της κύριας εκστρατείας.</p>${optional.map(group=>`<details class="quest-card"><summary><strong>${esc(group.name||group.id)}</strong> · ${group.items?.length||0} στόχοι</summary><div class="quest-grid">${(group.items||[]).map(item=>{const done=state.completedSideQuests.includes(item.id),isActive=active?.id===item.id,avail=sideQuestAvailability(state,item),p=state.sideQuestProgress[item.id]||0;return `<article class="quest-card"><strong>${esc(item.name)}</strong><small>${esc(item.location||"")}</small><p>${esc(item.details||"")}</p><small>Ανταμοιβή: ${esc(item.reward||"—")}</small>${done?'<p class="muted">✓ Ολοκληρώθηκε</p>':isActive?`<p class="muted">Πρόοδος: ${fmt(p)} / ${fmt(active.required||2000)}</p>`:`<p class="muted">${esc(avail.reason||"Προαιρετική αποστολή")}</p><button class="secondary" data-sidequest-start="${esc(item.id)}" ${avail.available?"":"disabled"}>Ανάληψη αποστολής</button>`}</article>`;}).join("")}</div></details>`).join("")}</section>`;
}
function renderCloudConflict(){
 if(!cloudConflict)return "";
 return `<section class="panel style-01"><div class="eyebrow">ΣΥΓΚΡΟΥΣΗ ΑΠΟΘΗΚΕΥΣΗΣ</div><h2>Υπάρχουν δύο εκδόσεις προόδου</h2><p>Cloud έκδοση: ${cloudConflict.version} · Τοπική έκδοση: ${cloudVersion}</p><p class="muted">Δεν αντικαταστάθηκε καμία πρόοδος αυτόματα. Διάλεξε ρητά ποια έκδοση θα κρατήσεις.</p><div class="actions"><button class="secondary" data-cloud-load>Φόρτωση cloud</button><button class="primary" data-cloud-keep>Διατήρηση τοπικής προόδου</button></div></section>`;
}
function renderAccountPanel(){
 if(accountPlayer)return `<section class="panel style-01"><div class="eyebrow">ΛΟΓΑΡΙΑΣΜΟΣ ZELDA</div><h2>Συνδεδεμένος παίκτης: ${esc(accountPlayer.name||state.playerName)}</h2><p class="muted">Η πρόοδος V2 αποθηκεύεται σε ξεχωριστό χώρο αυτής της συσκευής και δεν αντικαθιστά το save της κανονικής έκδοσης.</p><div class="actions"><button class="primary" data-account-sync>Συγχρονισμός βημάτων</button><button class="secondary" data-account-pair>Σύνδεση Activity APK</button><button class="danger" data-account-logout ${cloudSaveBusy?"disabled":""}>Αποσύνδεση</button></div><p id="account-status" class="muted">${esc(accountStatus||"Ο λογαριασμός είναι συνδεδεμένος.")}</p><p id="cloud-status" class="muted">${esc(cloudStatus)}</p><p id="activity-status" class="muted">${esc(activityStatus)}</p></section>${renderCloudConflict()}`;
 return `<section class="panel style-01"><div class="eyebrow">ΛΟΓΑΡΙΑΣΜΟΣ ZELDA</div><h2>Σύνδεση ή εγγραφή</h2><p class="muted">Χρησιμοποίησε τον ίδιο λογαριασμό Zelda. Η V2 κρατά ξεχωριστή τοπική πρόοδο.</p><label>Όνομα παίκτη</label><input id="account-name" maxlength="24" autocomplete="username" placeholder="Όνομα παίκτη"><label>Τύπος κωδικού</label><select id="account-credential-type"><option value="pin">PIN (4–8 ψηφία)</option><option value="password">Κωδικός (6–20 γράμματα/αριθμοί)</option></select><label>PIN ή κωδικός</label><input id="account-credential" type="password" autocomplete="current-password" placeholder="PIN ή κωδικός"><div class="actions"><button class="primary" data-account-login>Σύνδεση</button><button class="secondary" data-account-register>Δημιουργία λογαριασμού</button></div><p id="account-status" class="muted">${esc(accountStatus||"Μπορείς να συνεχίσεις και ως επισκέπτης.")}</p><p id="activity-status" class="muted"></p></section>`;
}
function renderSettings(){
 const daily=state.dailyStepsByDate[today()]||0,goal=adaptiveDailyTarget(dailyHistory()),prefs=state.settings||{};
 const selected=(key,value)=>prefs[key]===value?"selected":"";
 const styles=["bold","italic","underline","highlight"],labels={bold:"Έντονα",italic:"Πλάγια",underline:"Υπογραμμισμένα",highlight:"Επισήμανση"};
 const toggles=styles.map(key=>`<button class="secondary ${(prefs.textStyles||[]).includes(key)?"active":""}" data-setting-toggle="${key}">${labels[key]}</button>`).join("");
 return `${renderAccountPanel()}
 <section class="panel style-01"><div class="eyebrow">ΑΝΑΓΝΩΣΗ</div><h2>Προτιμήσεις κειμένου</h2>
 <label>Μέγεθος γραμματοσειράς</label><select data-setting="fontSize"><option value="small" ${selected("fontSize","small")}>Μικρό</option><option value="medium" ${selected("fontSize","medium")}>Μεσαίο</option><option value="large" ${selected("fontSize","large")}>Μεγάλο</option><option value="xlarge" ${selected("fontSize","xlarge")}>Πολύ μεγάλο</option></select>
 <label>Γραμματοσειρά</label><select data-setting="fontFamily"><option value="classic" ${selected("fontFamily","classic")}>Απλή / Κλασική</option><option value="simple" ${selected("fontFamily","simple")}>Καθαρή</option></select>
 <label>Φόντο ανάγνωσης</label><select data-setting="readingBackground"><option value="parchment" ${selected("readingBackground","parchment")}>Περγαμηνή</option><option value="dark" ${selected("readingBackground","dark")}>Σκοτεινό</option><option value="light" ${selected("readingBackground","light")}>Ανοιχτό</option></select>
 <label>Απόσταση γραμμών</label><select data-setting="lineSpacing"><option value="compact" ${selected("lineSpacing","compact")}>Συμπαγής</option><option value="normal" ${selected("lineSpacing","normal")}>Κανονική</option><option value="comfortable" ${selected("lineSpacing","comfortable")}>Άνετη</option><option value="wide" ${selected("lineSpacing","wide")}>Μεγάλη</option><option value="veryWide" ${selected("lineSpacing","veryWide")}>Πολύ μεγάλη</option></select>
 <div class="actions">${toggles}</div><div class="reader-preview">Η Hyrule ετοιμάζεται για την περιπέτεια. Κάθε βήμα φέρνει τον Link πιο κοντά στον προορισμό του.</div></section>
 <section class="panel style-01"><div class="eyebrow">ΡΥΘΜΙΣΕΙΣ & ΔΙΑΓΝΩΣΗ</div><h1>Ρυθμίσεις</h1><h3>Δοκιμαστική καταχώριση βημάτων</h3><p class="muted">Χρησιμοποίησε εικονικά δεδομένα μόνο για δοκιμές. Δεν μεταφέρονται στην κανονική εφαρμογή.</p><div class="form-row"><input id="test-date" type="date" value="${today()}" aria-label="Ημερομηνία δοκιμής"><input id="test-steps" type="number" min="1" max="100000" value="1000" aria-label="Δοκιμαστικά βήματα"><button class="primary" data-add-test-steps>Προσθήκη</button></div><p>Σήμερα: <strong>${fmt(daily)} / ${fmt(goal)}</strong> · Ενεργές ημέρες: <strong>${activeWalkingDays(state.dailyStepsByDate,state.campaignStartDate)}</strong> · Ημέρες απώλειας: <strong>${state.lostDays||0}</strong></p><button class="danger" data-reset-v2>Επαναφορά μόνο των δεδομένων V2</button></section>
 <section class="panel style-01"><div class="eyebrow">ΑΣΦΑΛΕΙΑ ΔΕΔΟΜΕΝΩΝ</div><h2>Αποθήκευση</h2><p>Η πρόοδος V2 αποθηκεύεται τοπικά και στο ξεχωριστό cloud save ανά παίκτη. Δεν χρησιμοποιείται η αποθήκευση της κανονικής έκδοσης.</p><div class="stat-grid"><div class="stat"><strong>V2</strong><small>Schema 1</small></div><div class="stat"><strong>Cloud</strong><small>${accountPlayer?"Συνδεδεμένο":"Μόνο τοπικά"}</small></div><div class="stat"><strong>${accountPlayer?"ON":"GUEST"}</strong><small>Λογαριασμός</small></div></div></section>`;
}
function bindAccountControls(){
 const login=async action=>{
  const name=$("#account-name")?.value||"",credential=$("#account-credential")?.value||"",credentialType=$("#account-credential-type")?.value||"pin";
  accountStatus=action==="registerZeldaPlayer"?"Δημιουργία λογαριασμού...":"Έλεγχος στοιχείων...";render();
  try{const player=await authenticate(action,{name,credential,credentialType});setActivePlayer(player);accountStatus="Η σύνδεση ολοκληρώθηκε. Το save V2 είναι ξεχωριστό από την κανονική έκδοση.";await restoreCloudState();await syncActivitySteps();}
  catch(error){accountStatus=error.message||"Αποτυχία σύνδεσης.";render();}
 };
 $("[data-account-login]")?.addEventListener("click",()=>login("loginZeldaPlayer"));
 $("[data-account-register]")?.addEventListener("click",()=>login("registerZeldaPlayer"));
 $("[data-cloud-load]")?.addEventListener("click",()=>useCloudVersion());
 $("[data-cloud-keep]")?.addEventListener("click",()=>keepLocalCloudVersion());
 $("[data-account-sync]")?.addEventListener("click",async()=>{activityStatus="Συγχρονισμός...";render();await syncActivitySteps();notify(activityStatus);});
 $("[data-account-pair]")?.addEventListener("click",async()=>{try{const code=await createActivityPairCode();openActivityPair(code);}catch(error){accountStatus=error.message;render();}});
 $("[data-account-logout]")?.addEventListener("click",async()=>{if(cloudSaveBusy){notify("Περίμενε να ολοκληρωθεί η αποθήκευση.");return;}try{await logoutPlayer();}catch(error){accountStatus=error.message||"Η αποσύνδεση δεν επιβεβαιώθηκε.";}setGuestPlayer();accountStatus="Αποσυνδέθηκες. Η τοπική πρόοδος του λογαριασμού παραμένει αποθηκευμένη.";render();});
}
function bindView(){
 bindAccountControls();
 $("[data-dark-path-enter]")?.addEventListener("click",()=>{try{commit(enterDarkPath(state,today()));notify("Το σκοτεινό μονοπάτι άνοιξε στον Χάρτη.");}catch(error){notify(error.message);}});
 $("[data-intro-close]")?.addEventListener("click",()=>commit({...state,seenIntroTabs:[...new Set([...(state.seenIntroTabs||[]),state.activeTab])]}));
 document.querySelectorAll("[data-setting]").forEach(el=>el.addEventListener("change",()=>commit({...state,settings:{...state.settings,[el.dataset.setting]:el.value}})));
 document.querySelectorAll("[data-setting-toggle]").forEach(el=>el.addEventListener("click",()=>{const key=el.dataset.settingToggle,styles=new Set(state.settings?.textStyles||[]);styles.has(key)?styles.delete(key):styles.add(key);commit({...state,settings:{...state.settings,textStyles:[...styles]}});}));

 document.querySelectorAll("[data-start-story-sidequest]").forEach(b=>b.addEventListener("click",()=>{const item=findSideQuestItem(b.dataset.startStorySidequest),section=currentSection();if(!item||!section||state.choicesBySection[section.id])return;const choice=section.choices.find(x=>x.sideQuest?.id===item.id);if(!choice)return;try{let next=startSideQuest(state,item);next={...next,choicesBySection:{...next.choicesBySection,[section.id]:choice.number}};commit(logEvent(next,"sidequest-started",{id:item.id,section:section.id,choice:choice.number}));notify("Η προαιρετική αποστολή ξεκίνησε.");}catch(e){notify(e.message);}}));
 document.querySelectorAll("[data-fight-boss]").forEach(b=>b.addEventListener("click",()=>{const boss=data.battles.bosses.find(x=>x.id===b.dataset.fightBoss);if(!boss)return;try{if(!currentSection()?.bossIds?.includes(boss.id)||state.sectionProgress<target()){notify("Δεν έχει ολοκληρωθεί ακόμη η προσέγγιση του αρχηγού.");return;}const next=resolveBossBattle(state,boss,{useFairy:b.dataset.useFairy==="true",rules:data.battles.rules});const last=next.battleLog.at(-1);commit(logEvent(next,"boss-battle",{bossId:boss.id,won:last.win,chance:last.chance}));notify(last.win?"Νίκη! Ο αρχηγός ηττήθηκε.":"Η μάχη χάθηκε. Αναπλήρωσε δυνάμεις και δοκίμασε ξανά.");}catch(e){notify(e.message);}}));
 document.querySelectorAll("[data-choice]").forEach(b=>b.addEventListener("click",()=>{const s=currentSection();if(!s||state.choicesBySection[s.id])return;commit(logEvent({...state,choicesBySection:{...state.choicesBySection,[s.id]:Number(b.dataset.choice)}}, "story-choice",{section:s.id,choice:Number(b.dataset.choice)}));}));
 $("[data-complete-section]")?.addEventListener("click",()=>{
  const s=currentSection();if(!s)return;
  if(state.sectionProgress<target()||(s.choices.length&&!state.choicesBySection[s.id]))return;
  const selectedSideQuest=s.choices.find(c=>c.number===state.choicesBySection[s.id])?.sideQuest;if(selectedSideQuest&&!state.completedSideQuests.includes(selectedSideQuest.id)){notify("Ολοκλήρωσε πρώτα την προαιρετική διαδρομή που επέλεξες.");return;}
  if((s.bossIds||[]).some(id=>!state.defeatedBosses.includes(id))){notify("Πρέπει πρώτα να νικήσεις όλους τους αρχηγούς του κεφαλαίου.");return;}
  if(s.chapter===14&&!canEnterFinalChapter(state.dailyStepsByDate,state.campaignStartDate)){notify("Χρειάζονται 30 ενεργές ημέρες.");return;}
  const completed=[...new Set([...state.completedSections,s.id])];
  const nextIndex=state.sectionIndex+1,nextSection=data.story.sections[nextIndex]||null;let next=grantStoryRewards(state,s);next={...next,completedSections:completed,sectionIndex:nextIndex,sectionProgress:Math.max(0,state.sectionProgress-target()),sectionStepMultiplier:null,location:state.isFreeRoam?state.location:storyLocation(nextSection),world:state.isFreeRoam?(DARK_LOCATIONS.has(state.location)?"dark":"light"):nextSection?.chapter>=7?"dark":"light",previewLocation:null};if(!nextSection||nextSection.chapter!==s.chapter){try{next=completeStoryChapter(next,data.quests.main_quests[s.chapter-1]);}catch(error){notify(error.message);return;}}
  next=logEvent(next,"section-completed",{section:s.id});
  commit(next);notify("Η ενότητα "+s.id+" ολοκληρώθηκε.");
 });
 document.querySelectorAll("[data-tab-jump]").forEach(b=>b.addEventListener("click",()=>setTab(b.dataset.tabJump)));
 document.querySelectorAll("[data-location]").forEach(b=>b.addEventListener("click",()=>{commit(logEvent({...state,previewLocation:b.dataset.location},"map-preview",{location:b.dataset.location}));notify("Προεπισκόπηση: "+b.dataset.location);}));
 document.querySelectorAll("[data-travel-start]").forEach(b=>b.addEventListener("click",()=>{try{commit(logEvent(startTravelRoute(state,data.travel,b.dataset.travelStart,currentChapter()),"travel-started",{destination:b.dataset.travelStart}));notify("Η διαδρομή ξεκίνησε. Χρειάζονται "+fmt(state.travelRoute?.required||2000)+" βήματα.");}catch(e){notify(e.message);}}));
 document.querySelectorAll("[data-encounter-action]").forEach(b=>b.addEventListener("click",()=>{try{const next=resolveTravelEncounter(state,b.dataset.encounterAction,data.travel);const last=next.encounterHistory?.at(-1);commit(logEvent(next,"travel-encounter",{action:b.dataset.encounterAction,result:last?.result||"fairy"}));notify(b.dataset.encounterAction==="fairy"?"Η Νεράιδα αποκατέστησε τις καρδιές.":last?.result==="win"?"Νίκη! Κέρδισες Rupees.":last?.result==="loss"?"Ήττα. Ο Link επέστρεψε στο σπίτι.":"Έγινε υποχώρηση.");}catch(e){notify(e.message);}}));
 document.querySelectorAll("[data-use-potion]").forEach(b=>b.addEventListener("click",()=>{try{commit(logEvent(useBottledPotion(state,Number(b.dataset.usePotion)),"potion-used",{index:Number(b.dataset.usePotion)}));notify("Το φίλτρο χρησιμοποιήθηκε.");}catch(e){notify(e.message);}}));
 document.querySelectorAll("[data-buy-ware]").forEach(b=>b.addEventListener("click",()=>{const shop=data.shops.shops.find(x=>(x.locations||[]).includes(state.location));const ware=shop?.wares?.find(x=>x.id===b.dataset.buyWare);if(!ware)return;try{commit(logEvent(purchaseWare(state,ware),"shop-purchase",{shop:shop.id,ware:ware.id}));notify("Η αγορά ολοκληρώθηκε.");}catch(e){notify(e.message);}}));
 $("[data-add-test-steps]")?.addEventListener("click",()=>{
  const n=Number($("#test-steps").value),date=$("#test-date").value;try{const previous=state.dailyStepsByDate[date]||0;let next=addDailySteps(state,date,n);const accepted=next.dailyStepsByDate[date]-previous;next.sectionProgress+=accepted;const priorHistory=Object.entries(state.dailyStepsByDate).filter(([d])=>d<date&&d>=state.campaignStartDate).map(([,v])=>v);const goal=adaptiveDailyTarget(priorHistory);next=updateDailyBonusRecord(next,date,goal);const rewardResult=applyDailyBonusRewards(next,date);next=rewardResult.state;const bonusPercent=next.dailyAdventureByDate[date]?.bonusPercent||0;const rawBonus=Math.max(0,Math.min(2000,previous+accepted-goal))-Math.max(0,Math.min(2000,previous-goal));const explorationBonus=Math.floor(rawBonus*(1+bonusPercent/100));next=addSideQuestBonus(next,explorationBonus);const travelSteps=accepted+Math.floor(accepted*bonusPercent/100);const hadRoute=!!next.travelRoute;next=addTravelSteps(next,travelSteps,data.travel);next=logEvent(next,"test-steps-added",{date,steps:accepted,optionalBonusSteps:explorationBonus,incentivePercent:bonusPercent});commit(next);notify(rewardResult.notices.length?rewardResult.notices.join(" "):next.pendingEncounter?"Εμφανίστηκε εχθρική ενέδρα!":hadRoute&&!next.travelRoute?"Ο Link έφτασε στον προορισμό.":"Προστέθηκαν "+fmt(accepted)+" δοκιμαστικά βήματα.");}catch(e){notify(e.message);}
 });
 $("[data-reset-v2]")?.addEventListener("click",()=>{if(!confirm("Να διαγραφεί μόνο η τοπική πρόοδος V2 σε αυτή τη συσκευή;"))return;state=createInitialState();saveState(state,undefined,activeStorageKey);render();notify("Επαναφέρθηκε μόνο η πρόοδος V2.");});
 document.querySelectorAll("[data-sidequest-resume]").forEach(b=>b.addEventListener("click",()=>{const item=findSideQuestItem(b.dataset.sidequestResume);if(!item)return;try{commit(logEvent(startSideQuest(state,item),"sidequest-resumed",{id:item.id}));notify("Η αποστολή συνεχίζεται.");}catch(e){notify(e.message);}}));
 document.querySelectorAll("[data-sidequest-start]").forEach(b=>b.addEventListener("click",()=>{const item=findSideQuestItem(b.dataset.sidequestStart);if(!item)return;try{commit(logEvent(startSideQuest(state,item,{source:b.dataset.sidequestSource||"",date:today()}),"sidequest-started",{id:item.id,source:b.dataset.sidequestSource||""}));notify("Η αποστολή ξεκίνησε.");}catch(e){notify(e.message);}}));
 $("[data-sidequest-leave]")?.addEventListener("click",()=>{commit(logEvent(leaveSideQuest(state),"sidequest-paused",{id:state.activeSideQuest?.id}));notify("Η πρόοδος της αποστολής διατηρήθηκε.");});
 $("[data-sidequest-complete]")?.addEventListener("click",()=>{const item=findSideQuestItem(state.activeSideQuest?.id);if(!item)return;try{commit(logEvent(completeSideQuest(state,item),"sidequest-completed",{id:item.id}));notify("Η αποστολή και η ανταμοιβή καταχωρίστηκαν.");}catch(e){notify(e.message);}});

}
document.addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(b)setTab(b.dataset.tab);});
function hideSplash(){const splash=$("#intro-splash");if(!splash)return;const delay=Math.max(0,2700-(Date.now()-splashStarted));window.setTimeout(()=>{splash.classList.add("hidden");window.setTimeout(()=>splash.remove(),450);},delay);}
try{data=await loadGameData();render();hideSplash();await bootstrapAccount();}catch(error){$("#view").innerHTML='<section class="panel style-01"><h1>Δεν φορτώθηκαν τα δεδομένα</h1><p class="notice warning">'+esc(error.message)+'</p><p>Άνοιξε τη σελίδα μέσω GitHub Pages ή τοπικού web server. Η απευθείας φόρτωση ως file:// δεν υποστηρίζεται.</p></section>';hideSplash();console.error(error);}
