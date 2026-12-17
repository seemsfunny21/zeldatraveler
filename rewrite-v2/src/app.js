import {loadGameData} from "./data/loaders.js";
import {loadState,saveState,logEvent,createInitialState} from "./domain/state.js";
import {adaptiveDailyTarget,targetFromMultiplier,campaignProgress,activeWalkingDays,canEnterFinalChapter,addDailySteps} from "./domain/progression.js";
import {resolveBossBattle,requiredBossItems} from "./domain/combat.js";
import {grantStoryRewards,completeStoryChapter} from "./domain/story-rewards.js";
import {readActivityBridge} from "./services/activity-adapter.js";
import {sideQuestAvailability,startSideQuest,addSideQuestBonus,leaveSideQuest,completeSideQuest} from "./domain/sidequests.js";
import {canPurchase,purchaseWare} from "./domain/shop.js";

const $=s=>document.querySelector(s), esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let data=null,state=loadState(),toastTimer;
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Athens"}).format(new Date());
const fmt=n=>Math.floor(n||0).toLocaleString("el-GR");
function commit(next){state=next;saveState(state);render();}
function notify(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2400);}
function currentSection(){return data.story.sections[state.sectionIndex]||null;}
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
 bindView();
}
function renderChronicle(){
 const s=currentSection();
 if(!s){
  const done=state.completedSections.length>=71,ready=state.totalSteps>=360000&&activeWalkingDays(state.dailyStepsByDate,state.campaignStartDate)>=30;
  return `<section class="panel"><div class="eyebrow">ΤΕΛΟΣ ΠΕΡΙΠΕΤΕΙΑΣ</div><h1>Η Hyrule περιμένει την ευχή σου</h1><p>Ολοκληρώθηκαν οι 71 αφηγηματικές ενότητες. Για την ολοκλήρωση της εκστρατείας απομένει ο συνολικός στόχος των 360.000 βημάτων και η ελάχιστη διάρκεια των 30 ενεργών ημερών.</p><div class="stat-grid"><div class="stat"><strong>${fmt(state.totalSteps)}</strong><small>Συνολικά βήματα</small></div><div class="stat"><strong>${activeWalkingDays(state.dailyStepsByDate,state.campaignStartDate)}</strong><small>Ενεργές ημέρες</small></div><div class="stat"><strong>${done?"71/71":"—"}</strong><small>Ενότητες</small></div></div><p class="notice ${ready?"":"warning"}">${ready?"Η εκστρατεία πληροί τις βασικές προϋποθέσεις ολοκλήρωσης.":"Η ιστορία ολοκληρώθηκε, αλλά οι στόχοι διάρκειας/βημάτων δεν έχουν ακόμη συμπληρωθεί."}</p></section>`;
 }
 const ch=data.story.chapters[s.chapter-1], image=s.image?"../"+s.image:null, required=target(), progress=Math.min(required,state.sectionProgress), chosen=state.choicesBySection[s.id];
 const isFinalGate=s.chapter===14&&!canEnterFinalChapter(state.dailyStepsByDate,state.campaignStartDate);
 const mainChoices=s.choices.filter(c=>!c.sideQuest);
 const choices=s.choices.length?`<div class="choice-list"><div class="eyebrow">ΤΙ ΘΑ ΚΑΝΕΙ Ο LINK;</div>${s.choices.map(c=>{if(c.sideQuest){const availability=sideQuestAvailability(state,c.sideQuest);return `<button class="choice" data-start-story-sidequest="${esc(c.sideQuest.id)}" ${availability.available?"":"disabled"}><strong>${c.number}.</strong> ${esc(c.text)}<small>Προαιρετική αποστολή · έως 2.000 επιπλέον βήματα · ${esc(availability.reason||"Δεν χάνεται ημέρα")}</small></button>`;}return `<button class="choice ${chosen===c.number?"selected":""}" data-choice="${c.number}" ${chosen?"disabled":""}><strong>${c.number}.</strong> ${esc(c.text)}</button>`;}).join("")}</div>`:"";
 const bosses=(s.bossIds||[]).map(id=>data.battles.bosses.find(b=>b.id===id)).filter(Boolean);
 const bossPanel=bosses.length?`<section class="panel"><div class="eyebrow">ΤΕΛΙΚΗ ΑΝΑΜΕΤΡΗΣΗ ΚΕΦΑΛΑΙΟΥ</div><h2>Αρχηγοί</h2>${bosses.map(boss=>{const defeated=state.defeatedBosses.includes(boss.id),missing=requiredBossItems(boss).filter(x=>!state.unlockedItems.includes(x));return `<article class="quest-card"><div class="row"><img src="../${esc(boss.image)}" alt="" style="width:76px;height:76px;object-fit:contain"><div><strong>${esc(boss.name)}</strong><small>Απαίτηση: ${boss.heart_target} καρδιές · Διαθέτεις: ${state.hearts}</small></div></div>${defeated?'<p class="muted">✓ Νικήθηκε</p>':`<p class="muted">${missing.length?"Απαιτούνται: "+esc(missing.join(", ")):"Έτοιμος για μάχη."}</p><div class="actions"><button class="primary" data-fight-boss="${esc(boss.id)}" ${missing.length?"disabled":""}>Αντιμετώπισε τον αρχηγό</button>${state.unlockedItems.includes("Fairy")?`<button class="secondary" data-fight-boss="${esc(boss.id)}" data-use-fairy="true" ${missing.length?"disabled":""}>Χρήση Νεράιδας & μάχη</button>`:""}</div>`}</article>`;}).join("")}</section>`:"";
 const ready=progress>=required&&(!mainChoices.length||!!chosen)&&!isFinalGate&&bosses.every(b=>state.defeatedBosses.includes(b.id));
 return `<section class="panel"><div class="eyebrow">ΧΡΟΝΙΚΟ · ΚΕΦΑΛΑΙΟ ${String(s.chapter).padStart(2,"0")} · ΕΝΟΤΗΤΑ ${s.id}</div><h1>${esc(ch.title)}</h1><h2>${esc(s.title)}</h2>${image?`<img class="story-image" src="${esc(image)}" alt="Εικονογράφηση ${esc(s.title)}" loading="lazy">`:""}<div class="story-text">${esc(s.narrative)}</div>${choices}</section>${bossPanel}
 <section class="panel"><div class="eyebrow">ΠΡΟΟΔΟΣ ΤΗΣ ΕΝΟΤΗΤΑΣ</div><div class="campaign-head"><span>${fmt(progress)} / ${fmt(required)} βήματα</span><strong>${Math.floor(progress/required*100)}%</strong></div><div class="bar"><i style="width:${progress/required*100}%"></i></div><p class="muted">Η απαίτηση προσαρμόζεται σταδιακά στον μέσο όρο των τελευταίων επτά ημερών. Η ολοκλήρωση μιας ενότητας δεν διαγράφει την πρόοδο που περισσεύει.</p>${isFinalGate?'<p class="notice warning">Το 14ο κεφάλαιο ξεκλειδώνει μετά από 30 ενεργές ημέρες με τουλάχιστον 2.000 βήματα ανά ημέρα.</p>':""}<div class="actions"><button class="primary" data-complete-section ${ready?"":"disabled"}>${s.chapter===14&&s.section===5?"Ολοκλήρωση τελικής ενότητας":"Συνέχεια στην επόμενη ενότητα"}</button><button class="secondary" data-tab-jump="settings">Καταχώριση βημάτων δοκιμής</button></div></section>`;
}
function renderMap(){
 const dark=currentChapter()>=7,src=dark?"../images/darkmap_hd.svg":"../assets/maps/zelda_map_hd.svg";
 const nodes=data.map.nodes||data.map.locations||[];
 const shop=data.shops.shops.find(x=>(x.locations||[]).includes(state.location));
 const shopPanel=shop?`<section class="panel"><div class="eyebrow">ΚΑΤΑΣΤΗΜΑ · ${esc(shop.name)}</div><h2>Προμήθειες</h2><p class="muted">Πορτοφόλι: ${fmt(state.rupees)} Rupees · Οι αγορές ελέγχουν κόστος και προαπαιτούμενα.</p><div class="quest-grid">${(shop.wares||[]).map(ware=>{const check=canPurchase(state,ware);return `<article class="quest-card"><strong>${esc(ware.name)}</strong><small>${fmt(ware.price)} Rupees</small><p>${esc(ware.description||"")}</p><small>${esc(check.reason||"Διαθέσιμο")}</small><button class="secondary" data-buy-ware="${esc(ware.id)}" ${check.ok?"":"disabled"}>Αγορά</button></article>`;}).join("")}</div></section>`:"";
 return `<section class="panel"><div class="eyebrow">ΕΞΕΡΕΥΝΗΣΗ</div><h1>Χάρτης της Hyrule</h1><p class="muted">Τρέχουσα τοποθεσία: <strong>${esc(state.location)}</strong> · Προεπισκόπηση: <strong>${esc(state.previewLocation||"—")}</strong> · ${dark?"Σκοτεινός Κόσμος":"Φωτεινός Κόσμος"}</p><img class="map-img" src="${src}" alt="Χάρτης ${dark?"Σκοτεινού":"Φωτεινού"} Κόσμου"><div class="notice">Οι θέσεις και οι διαδρομές θα ενεργοποιούνται μόνο από επαληθευμένα δεδομένα. Η επιλογή προορισμού είναι προεπισκόπηση· δεν αλλάζει την πραγματική θέση του Link ούτε πιστώνει πρόοδο.</div><div class="destination-grid">${nodes.map(n=>`<button class="destination ${state.location===n.name?"current":""}" data-location="${esc(n.name)}"><strong>${esc(n.name)}</strong><small>${esc(n.label||n.kind||n.world||"Περιοχή")}</small></button>`).join("")||'<div class="empty">Δεν βρέθηκαν προορισμοί.</div>'}</div></section>${shopPanel}`;
}
function renderItems(){
 const all=Object.entries(data.items);
 return `<section class="panel"><div class="eyebrow">ΣΥΛΛΟΓΗ LINK</div><h1>Αντικείμενα</h1><div class="stat-grid"><div class="stat"><strong>${state.unlockedItems.length}</strong><small>Αποκτημένα</small></div><div class="stat"><strong>${state.rupees}</strong><small>Rupees</small></div><div class="stat"><strong>${state.hearts}/${state.maxHearts}</strong><small>Καρδιές</small></div></div><p class="muted">Τα αντικείμενα εμφανίζονται κλειδωμένα μέχρι να καταγραφεί πραγματικό γεγονός από την ιστορία ή την αποστολή τους.</p><div class="item-grid">${all.map(([name,path])=>{const owned=state.unlockedItems.includes(name);return `<div class="item-card ${owned?"":"locked"}"><img src="../${esc(path)}" alt=""><strong>${esc(name)}</strong><small>${owned?"Στη συλλογή":"Δεν έχει αποκτηθεί"}</small></div>`;}).join("")}</div></section>`;
}
function renderMissions(){
 const chapter=data.quests.main_quests[currentChapter()-1];
 const optional=data.quests.optional_checklist||[];
 const active=state.activeSideQuest;
 const activeProgress=active?Math.min(active.required||2000,state.sideQuestProgress[active.id]||0):0;
 const activePanel=active?`<section class="panel"><div class="eyebrow">ΕΝΕΡΓΗ ΠΑΡΑΠΛΕΥΡΗ ΑΠΟΣΤΟΛΗ</div><h2>${esc(active.name)}</h2><p class="muted">${esc(active.location)}</p><div class="campaign-head"><span>${fmt(activeProgress)} / ${fmt(active.required||2000)} επιπλέον βήματα</span><strong>${Math.floor(activeProgress/(active.required||2000)*100)}%</strong></div><div class="bar"><i style="width:${activeProgress/(active.required||2000)*100}%"></i></div><p class="muted">Μετρούν μόνο τα βήματα πάνω από τον ημερήσιο στόχο, έως 2.000 ανά ημέρα.</p><div class="actions"><button class="primary" data-sidequest-complete ${activeProgress>=(active.required||2000)?"":"disabled"}>Ολοκλήρωση & ανταμοιβή</button><button class="secondary" data-sidequest-leave>Παύση / επιστροφή</button></div></section>`:"";
 const chapterMissions=chapter?.missions||[];
 const chapterMissionPanel=chapterMissions.length?'<section class="panel"><div class="eyebrow">ΠΡΟΑΙΡΕΤΙΚΕΣ ΔΙΑΔΡΟΜΕΣ ΚΕΦΑΛΑΙΟΥ</div><h2>Ειδικές αποστολές</h2><div class="quest-grid">'+chapterMissions.map(item=>{const done=state.completedSideQuests.includes(item.id),activeNow=active?.id===item.id,avail=sideQuestAvailability(state,item);return '<article class="quest-card"><strong>'+esc(item.title||item.name||item.id)+'</strong><small>'+esc(item.location||'')+'</small><p>'+esc(item.story||item.route||'')+'</p><small>Ανταμοιβή: '+esc((item.rewards||[]).join(', ')||item.reward||'—')+'</small>'+(done?'<p class="muted">✓ Ολοκληρώθηκε</p>':activeNow?'<p class="muted">Ενεργή αποστολή</p>':'<p class="muted">'+esc(avail.reason||'')+'</p><button class="secondary" data-sidequest-start="'+esc(item.id)+'" '+(avail.available?'':'disabled')+'>Ανάληψη αποστολής</button>')+'</article>';}).join('')+'</div></section>':'';

 return `<section class="panel"><div class="eyebrow">ΚΥΡΙΑ ΑΠΟΣΤΟΛΗ · ΚΕΦΑΛΑΙΟ ${currentChapter()}</div><h1>${esc(chapter?.banner||"Κύρια αποστολή")}</h1><h3>${esc(chapter?.mission_title||"")}</h3><p>${esc(chapter?.mission_description||"")}</p><p class="muted">Συνθήκη ολοκλήρωσης: ${esc(chapter?.completion_condition||"")}</p><div class="notice">Η κύρια αποστολή ακολουθεί την αφηγηματική πρόοδο. Τα ακριβή story events και τα boss gates χρειάζονται ακόμη σύνδεση με κάθε ενότητα.</div></section>
 ${activePanel}
 ${chapterMissionPanel}
 <section class="panel"><div class="eyebrow">ΠΡΟΑΙΡΕΤΙΚΗ ΕΞΕΡΕΥΝΗΣΗ</div><h2>Παράπλευρες αποστολές</h2><p class="muted">Οι προαιρετικές αποστολές διατηρούν την πρόοδό τους όταν τις αφήνεις και δεν καταναλώνουν ημέρες της κύριας εκστρατείας.</p>${optional.map(group=>`<details class="quest-card"><summary><strong>${esc(group.name||group.id)}</strong> · ${group.items?.length||0} στόχοι</summary><div class="quest-grid">${(group.items||[]).map(item=>{const done=state.completedSideQuests.includes(item.id),isActive=active?.id===item.id,avail=sideQuestAvailability(state,item),p=state.sideQuestProgress[item.id]||0;return `<article class="quest-card"><strong>${esc(item.name)}</strong><small>${esc(item.location||"")}</small><p>${esc(item.details||"")}</p><small>Ανταμοιβή: ${esc(item.reward||"—")}</small>${done?'<p class="muted">✓ Ολοκληρώθηκε</p>':isActive?`<p class="muted">Πρόοδος: ${fmt(p)} / ${fmt(active.required||2000)}</p>`:`<p class="muted">${esc(avail.reason||"Προαιρετική αποστολή")}</p><button class="secondary" data-sidequest-start="${esc(item.id)}" ${avail.available?"":"disabled"}>Ανάληψη αποστολής</button>`}</article>`;}).join("")}</div></details>`).join("")}</section>`;
}
function renderSettings(){
 const daily=state.dailyStepsByDate[today()]||0,goal=adaptiveDailyTarget(dailyHistory()),bridgeStatus="Η γέφυρα Activity δεν έχει ακόμη συνδεθεί με V2.";
 return `<section class="panel"><div class="eyebrow">ΡΥΘΜΙΣΕΙΣ & ΔΙΑΓΝΩΣΗ</div><h1>Ρυθμίσεις</h1><div class="notice warning">Αυτή είναι ανεξάρτητη offline έκδοση δοκιμών. Δεν συνδέεται ακόμη με λογαριασμό, Supabase ή Health Connect και δεν διαβάζει πραγματικά βήματα.</div><h3>Δοκιμαστική καταχώριση βημάτων</h3><p class="muted">Χρησιμοποίησε μόνο εικονικά δεδομένα για να ελέγξεις τη ροή προόδου. Δεν μεταφέρονται στην κανονική εφαρμογή.</p><div class="form-row"><input id="test-date" type="date" value="${today()}" aria-label="Ημερομηνία δοκιμής"><input id="test-steps" type="number" min="1" max="100000" value="1000" aria-label="Δοκιμαστικά βήματα"><button class="primary" data-add-test-steps>Προσθήκη</button></div><p>Σήμερα: <strong>${fmt(daily)} / ${fmt(goal)}</strong> · Ενεργές ημέρες: <strong>${activeWalkingDays(state.dailyStepsByDate)}</strong></p><div class="actions"><button class="secondary" data-activity-check>Έλεγχος Activity bridge</button><button class="danger" data-reset-v2>Επαναφορά μόνο των δεδομένων V2</button></div><p class="muted" id="activity-status">${bridgeStatus}</p></section>
 <section class="panel"><div class="eyebrow">ΑΣΦΑΛΕΙΑ ΔΕΔΟΜΕΝΩΝ</div><h2>Αποθήκευση</h2><p>Η πρόοδος αυτής της δοκιμαστικής έκδοσης αποθηκεύεται αποκλειστικά στο localStorage του συγκεκριμένου browser με κλειδί <code>zeldaTravelerRewriteV2</code>. Δεν αγγίζει τα δεδομένα του παλιού παιχνιδιού.</p><div class="stat-grid"><div class="stat"><strong>V2</strong><small>Schema 1</small></div><div class="stat"><strong>Local</strong><small>Αποθήκευση</small></div><div class="stat"><strong>OFF</strong><small>Cloud sync</small></div></div></section>`;
}
function bindView(){
 document.querySelectorAll("[data-start-story-sidequest]").forEach(b=>b.addEventListener("click",()=>{const item=findSideQuestItem(b.dataset.startStorySidequest);if(!item)return;try{commit(logEvent(startSideQuest(state,item),"sidequest-started",{id:item.id}));notify("Η προαιρετική αποστολή ξεκίνησε.");}catch(e){notify(e.message);}}));
 document.querySelectorAll("[data-fight-boss]").forEach(b=>b.addEventListener("click",()=>{const boss=data.battles.bosses.find(x=>x.id===b.dataset.fightBoss);if(!boss)return;try{const next=resolveBossBattle(state,boss,{useFairy:b.dataset.useFairy==="true"});const last=next.battleLog.at(-1);commit(logEvent(next,"boss-battle",{bossId:boss.id,won:last.win,chance:last.chance}));notify(last.win?"Νίκη! Ο αρχηγός ηττήθηκε.":"Η μάχη χάθηκε. Αναπλήρωσε δυνάμεις και δοκίμασε ξανά.");}catch(e){notify(e.message);}}));
 document.querySelectorAll("[data-choice]").forEach(b=>b.addEventListener("click",()=>{const s=currentSection();if(!s||state.choicesBySection[s.id])return;commit(logEvent({...state,choicesBySection:{...state.choicesBySection,[s.id]:Number(b.dataset.choice)}}, "story-choice",{section:s.id,choice:Number(b.dataset.choice)}));}));
 $("[data-complete-section]")?.addEventListener("click",()=>{
  const s=currentSection();if(!s)return;
  if(state.sectionProgress<target()||(s.choices.some(c=>!c.sideQuest)&&!state.choicesBySection[s.id]))return;
  if((s.bossIds||[]).some(id=>!state.defeatedBosses.includes(id))){notify("Πρέπει πρώτα να νικήσεις όλους τους αρχηγούς του κεφαλαίου.");return;}
  if(s.chapter===14&&!canEnterFinalChapter(state.dailyStepsByDate,state.campaignStartDate)){notify("Χρειάζονται 30 ενεργές ημέρες.");return;}
  const completed=[...new Set([...state.completedSections,s.id])];
  const nextIndex=state.sectionIndex+1,nextSection=data.story.sections[nextIndex]||null;let next=grantStoryRewards(state,s);next={...next,completedSections:completed,sectionIndex:nextIndex,sectionProgress:Math.max(0,state.sectionProgress-target()),sectionStepMultiplier:null,location:storyLocation(nextSection),world:nextSection?.chapter>=7?"dark":next.world,previewLocation:null};if(!nextSection||nextSection.chapter!==s.chapter)next=completeStoryChapter(next,data.quests.main_quests[s.chapter-1]);
  next=logEvent(next,"section-completed",{section:s.id});
  commit(next);notify("Η ενότητα "+s.id+" ολοκληρώθηκε.");
 });
 document.querySelectorAll("[data-tab-jump]").forEach(b=>b.addEventListener("click",()=>setTab(b.dataset.tabJump)));
 document.querySelectorAll("[data-location]").forEach(b=>b.addEventListener("click",()=>{commit(logEvent({...state,previewLocation:b.dataset.location},"map-preview",{location:b.dataset.location}));notify("Προεπισκόπηση: "+b.dataset.location);}));
 document.querySelectorAll("[data-buy-ware]").forEach(b=>b.addEventListener("click",()=>{const shop=data.shops.shops.find(x=>(x.locations||[]).includes(state.location));const ware=shop?.wares?.find(x=>x.id===b.dataset.buyWare);if(!ware)return;try{commit(logEvent(purchaseWare(state,ware),"shop-purchase",{shop:shop.id,ware:ware.id}));notify("Η αγορά ολοκληρώθηκε.");}catch(e){notify(e.message);}}));
 $("[data-add-test-steps]")?.addEventListener("click",()=>{
  const n=Number($("#test-steps").value),date=$("#test-date").value;try{const previous=state.dailyStepsByDate[date]||0;let next=addDailySteps(state,date,n);const accepted=next.dailyStepsByDate[date]-previous;next.sectionProgress+=accepted;const goal=adaptiveDailyTarget(dailyHistory());const bonus=Math.max(0,Math.min(2000,previous+accepted-goal))-Math.max(0,Math.min(2000,previous-goal));next=addSideQuestBonus(next,bonus);next=logEvent(next,"test-steps-added",{date,steps:accepted,optionalBonusSteps:bonus});commit(next);notify("Προστέθηκαν "+fmt(n)+" δοκιμαστικά βήματα.");}catch(e){notify(e.message);}
 });
 $("[data-reset-v2]")?.addEventListener("click",()=>{if(!confirm("Να διαγραφεί μόνο η τοπική πρόοδος V2 σε αυτή τη συσκευή;"))return;state=createInitialState();saveState(state);render();notify("Επαναφέρθηκε μόνο η πρόοδος V2.");});
 document.querySelectorAll("[data-sidequest-start]").forEach(b=>b.addEventListener("click",()=>{const item=findSideQuestItem(b.dataset.sidequestStart);if(!item)return;try{commit(logEvent(startSideQuest(state,item),"sidequest-started",{id:item.id}));notify("Η αποστολή ξεκίνησε.");}catch(e){notify(e.message);}}));
 $("[data-sidequest-leave]")?.addEventListener("click",()=>{commit(logEvent(leaveSideQuest(state),"sidequest-paused",{id:state.activeSideQuest?.id}));notify("Η πρόοδος της αποστολής διατηρήθηκε.");});
 $("[data-sidequest-complete]")?.addEventListener("click",()=>{const item=findSideQuestItem(state.activeSideQuest?.id);if(!item)return;try{commit(logEvent(completeSideQuest(state,item),"sidequest-completed",{id:item.id}));notify("Η αποστολή και η ανταμοιβή καταχωρίστηκαν.");}catch(e){notify(e.message);}});
 $("[data-activity-check]")?.addEventListener("click",async()=>{const status=$("#activity-status");status.textContent="Έλεγχος…";const result=await readActivityBridge();status.textContent=result.connected?"Βρέθηκε γέφυρα Activity. Η αντιστοίχιση δεδομένων δεν έχει ενεργοποιηθεί.":result.reason;});
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(b)setTab(b.dataset.tab);});
try{data=await loadGameData();render();}catch(error){$("#view").innerHTML='<section class="panel"><h1>Δεν φορτώθηκαν τα δεδομένα</h1><p class="notice warning">'+esc(error.message)+'</p><p>Άνοιξε τη σελίδα μέσω GitHub Pages ή τοπικού web server. Η απευθείας φόρτωση ως file:// δεν υποστηρίζεται.</p></section>';console.error(error);}
