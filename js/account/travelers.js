(function(){
  "use strict";
  const dialog=document.getElementById("ztSettingsTravelersDialog");
  const list=document.getElementById("travelersList");
  const summary=document.getElementById("travelersSummary");
  const autopilotLog=document.getElementById("linkAutopilotLog");
  const linkfastLog=document.getElementById("linkfastAutopilotLog");
  const adminDialog=document.getElementById("ztSettingsAdminDialog");
  const adminTile=document.getElementById("ztSettingsAdminTile");
  const adminStatus=document.getElementById("adminPanelStatus");
  const profileDialog=document.getElementById("ztTravelerProfileDialog");
  const profile=document.getElementById("travelerProfileContent");
  const title=document.getElementById("travelerProfileTitle");
  const close=document.getElementById("travelerProfileClose");
  if(!dialog||!list||!summary||!profileDialog||!profile||!close)return;
  const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const asset=name=>"./images/items/"+String(name||"").toLowerCase().replace(/['’]/g,"").replace(/×/g,"x").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+".svg";
  const weaponNames=["Golden Sword","Tempered Sword","Master Sword","Fighter's Sword","Silver Arrows","Bow","Magical Boomerang","Boomerang","Hookshot","Magic Hammer","Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna","Bombs","Shovel","Bug-Catching Net"];
  const armorNames=["Red Mail","Blue Mail","Green Tunic"];
  const shieldNames=["Mirror Shield","Red Shield","Fighter's Shield"];
  const gearOrder={weapon:["Golden Sword","Tempered Sword","Master Sword","Fighter's Sword"],armor:["Red Mail","Blue Mail","Green Tunic"],shield:["Mirror Shield","Red Shield","Fighter's Shield"]};
  const has=(items,name)=>items.some(item=>String(item).toLowerCase()===name.toLowerCase());
  const best=(items,kind)=>gearOrder[kind].find(name=>has(items,name))||"";
  function gearItem(name,equipped){return '<div class="traveler-gear-item '+(equipped?'is-equipped':'')+'"><img src="'+asset(name)+'" alt="" loading="lazy"><span>'+esc(name)+(equipped?' · ΕΜΦΑΝΙΣΗ':'')+'</span></div>';}
  function extraItem(name){return '<span class="traveler-extra-chip"><img src="'+asset(name)+'" alt="" loading="lazy">'+esc(name)+'</span>';}
  function renderProfile(player){
    const items=Array.isArray(player.unlockedItems)?player.unlockedItems:[];
    const weapon=best(items,"weapon"),armor=best(items,"armor")||"Green Tunic",shield=best(items,"shield");
    const weapons=weaponNames.filter(name=>has(items,name));
    const armors=armorNames.filter(name=>name==="Green Tunic"||has(items,name));
    const shields=shieldNames.filter(name=>has(items,name));
    const battle=player.battle||{},hearts=Math.max(0,Math.min(20,Number(battle.hearts)||0)),maxHearts=Math.max(3,Math.min(20,Number(battle.maxHearts)||3));
    const heartsText="♥".repeat(hearts)+"♡".repeat(Math.max(0,maxHearts-hearts));
    const bottles=Math.max(0,Math.min(4,Number(battle.bottles)||0)),fairies=Math.max(0,Number(battle.fairies)||0);
    const potionList=["red","green","blue"].filter(color=>Number(battle.potions?.[color])>0).map(color=>({red:"Red Potion",green:"Green Potion",blue:"Blue Potion"}[color]));
    const other=items.filter(name=>!weaponNames.includes(name)&&!armorNames.includes(name)&&!shieldNames.includes(name)&&!/^Bottle/.test(name)&&!["Fairy","Fairy Bottle"].includes(name));
    title.textContent=String(player.name||"ΤΑΞΙΔΙΩΤΗΣ").toLocaleUpperCase("el-GR");
    profile.innerHTML=
      '<p class="traveler-profile-meta">Κεφάλαιο '+esc(player.chapter||1)+(player.location?' · '+esc(player.location):'')+'</p>'+
      '<div class="traveler-showcase">'+
        '<div class="traveler-gear-column"><p class="traveler-gear-heading">ΟΠΛΑ</p>'+
          (weapons.length?weapons.map(name=>gearItem(name,name===weapon)).join(""):'<p class="traveler-profile-meta">Δεν έχει ξεκλειδώσει όπλα.</p>')+
        '</div>'+
        '<div><div class="traveler-avatar-stage"><img src="./images/link-battle.svg" alt="Link" loading="lazy"><div class="traveler-equipped-badges">'+
          (weapon?'<img src="'+asset(weapon)+'" alt="Όπλο: '+esc(weapon)+'" title="'+esc(weapon)+'">':'')+
          '<img src="'+asset(armor)+'" alt="Πανοπλία: '+esc(armor)+'" title="'+esc(armor)+'">'+
          (shield?'<img src="'+asset(shield)+'" alt="Ασπίδα: '+esc(shield)+'" title="'+esc(shield)+'">':'')+
          '</div></div><p class="traveler-avatar-caption">ΕΜΦΑΝΙΣΗ LINK · ΚΑΛΥΤΕΡΗ ΞΕΚΛΕΙΔΩΜΕΝΗ ΒΑΘΜΙΔΑ</p></div>'+
        '<div class="traveler-gear-column"><p class="traveler-gear-heading">ΠΑΝΟΠΛΙΑ & ΑΣΠΙΔΕΣ</p>'+
          armors.map(name=>gearItem(name,name===armor)).join("")+
          (shields.length?shields.map(name=>gearItem(name,name===shield)).join(""):'<p class="traveler-profile-meta">Δεν έχει ξεκλειδώσει ασπίδα.</p>')+
        '</div></div>'+
      '<div class="traveler-vitals"><span class="traveler-heart-row" aria-label="'+hearts+' από '+maxHearts+' καρδιές">'+heartsText+'</span><span>🧚 '+fairies+' νεράιδες</span><span>🧴 '+bottles+'/4 μπουκάλια</span></div>'+
      (potionList.length?'<div class="traveler-inventory-extra"><h4>ΦΙΛΤΡΑ</h4><div class="traveler-extra-grid">'+potionList.map(extraItem).join("")+'</div></div>':'')+
      (other.length?'<div class="traveler-inventory-extra"><h4>ΑΛΛΑ ΞΕΚΛΕΙΔΩΜΕΝΑ ΑΝΤΙΚΕΙΜΕΝΑ</h4><div class="traveler-extra-grid">'+other.map(extraItem).join("")+'</div></div>':'');
    if(profileDialog.parentElement!==document.body)document.body.appendChild(profileDialog);
    if(!profileDialog.open)profileDialog.showModal();
  }

  /* Δοκιμαστική animated μάχη ΑΔΜΙΝ: μόνο επίδειξη κίνησης.
     Δεν διαβάζει/γράφει save, καρδιές, αντικείμενα ή ανταμοιβές. */
  let adminTestBattleBusy=false;
  async function playAdminTestBattle(won){
    if(adminTestBattleBusy||!window.ZeldaBattleAnimation)return;
    adminTestBattleBusy=true;
    const stage=document.getElementById("adminTestBattleStage");
    const hearts=document.getElementById("adminTestBattleHearts");
    if(hearts)hearts.innerHTML=window.ZeldaBattleHistory.battleHeartsHtml(3,3);
    try{
      await window.ZeldaBattleAnimation.play({
        root:stage,
        enemyEl:document.getElementById("adminTestBattleEnemy"),
        linkEl:document.getElementById("adminTestBattleLink"),
        heartsEl:hearts,
        items:[{type:"arrow",count:1},{type:"boomerang",count:1},{type:"bomb",count:1},{type:"magic",count:1}],
        won:!!won,heartsBefore:3,heartsAfter:won?3:2,maxHearts:3
      });
    }finally{adminTestBattleBusy=false;}
  }
  const adminTestHeartsEl=document.getElementById("adminTestBattleHearts");
  if(adminTestHeartsEl)adminTestHeartsEl.innerHTML=window.ZeldaBattleHistory.battleHeartsHtml(3,3);
  document.getElementById("adminTestBattleWin")?.addEventListener("click",()=>playAdminTestBattle(true));
  document.getElementById("adminTestBattleLoss")?.addEventListener("click",()=>playAdminTestBattle(false));

  function autopilotExport(run,options={}){
    const result=run.result&&typeof run.result==="object"?run.result:{};
    return {
      exportedAt:new Date().toISOString(),
      player:String(options.player||"link"),
      date:String(run.date||""),
      status:String(run.status||""),
      attemptCount:Number(run.attemptCount)||0,
      startedAt:run.startedAt||null,
      finishedAt:run.finishedAt||null,
      errorCode:String(run.errorCode||""),
      steps:Number(options.steps)||20000,
      difficulty:"Σίγουρη ήττα",
      summary:String(result.summary||""),
      chapter:Number(result.chapter)||0,
      section:String(result.section||""),
      simulatedDay:Number(result.simulatedDay)||0,
      stallCount:Number(result.stallCount)||0,
      storyAdvanced:result.storyAdvanced===true,
      deathLostDay:result.deathLostDay===true,
      campaignCompleted:result.campaignCompleted===true,
      stoppedReason:String(result.stoppedReason||""),
      location:String(result.location||""),
      hearts:Number(result.hearts)||0,
      maxHearts:Number(result.maxHearts)||0,
      rupees:Number(result.rupees)||0,
      choices:(Array.isArray(result.logEntries)?result.logEntries:[]).filter(entry=>entry?.category==="choice"),
      battles:Array.isArray(result.battles)?result.battles:[],
      purchases:Array.isArray(result.purchases)?result.purchases:[],
      sideQuests:Array.isArray(result.sideQuests)?result.sideQuests:[],
      rewards:Array.isArray(result.rewards)?result.rewards:[],
      errors:Array.isArray(result.errors)?result.errors:[],
      logEntries:Array.isArray(result.logEntries)?result.logEntries:[],
      actions:Array.isArray(result.actions)?result.actions:[]
    };
  }
  function renderAutopilot(run,runs,options={}){
    const target=options.target||autopilotLog;
    if(!target)return;
    target.replaceChildren();
    const heading=document.createElement("h4");heading.textContent=String(options.heading||"LINK · ΑΥΤΟΝΟΜΗ ΗΜΕΡΗΣΙΑ ΠΡΟΟΔΟΣ");
    target.append(heading);
    if(!run||typeof run!=="object"){
      const empty=document.createElement("p");empty.textContent=String(options.emptyText||"Δεν έχει καταγραφεί ακόμη αυτόνομη ημέρα. Ο Link θα παίζει κάθε μέρα με 20.000 βήματα στη «Σίγουρη ήττα».");
      target.append(empty);return;
    }
    const status={completed:"Ολοκληρώθηκε",running:"Εκτελείται",failed:"Σταμάτησε για έλεγχο"}[run.status]||String(run.status||"");
    const result=run.result&&typeof run.result==="object"?run.result:{};
    const meta=document.createElement("p");meta.className="link-autopilot-meta";
    meta.textContent=[options.simulated&&result.simulatedDay?"Ημέρα δοκιμής "+result.simulatedDay:"",run.date,status,String(options.stepsLabel||"20.000 βήματα"),"Σίγουρη ήττα",result.section?"ενότητα "+result.section:"",result.stoppedReason?"σταμάτησε: "+result.stoppedReason:""].filter(Boolean).join(" · ");
    target.append(meta);
    if(result.summary){
      const summaryLine=document.createElement("p");summaryLine.className="link-autopilot-summary";summaryLine.textContent=String(result.summary);
      target.append(summaryLine);
    }
    if(run.errorCode){
      const errorLine=document.createElement("p");errorLine.className="link-autopilot-error";
      errorLine.textContent="Σφάλμα για έλεγχο: "+String(run.errorCode)+" · προσπάθεια "+(Number(run.attemptCount)||1);
      target.append(errorLine);
    }
    const labels={choice:"ΕΠΙΛΟΓΗ",battle:"ΜΑΧΗ",item:"ITEM/SHOP",bonus:"BONUS",side_quest:"SIDE QUEST",travel:"ΤΑΞΙΔΙ",warning:"ΠΡΟΣΟΧΗ",story:"ΙΣΤΟΡΙΑ",action:"ΚΙΝΗΣΗ"};
    const entries=Array.isArray(result.logEntries)?result.logEntries.filter(entry=>entry&&typeof entry.message==="string").slice(0,80):[];
    if(entries.length){
      const listEl=document.createElement("ol");listEl.className="link-autopilot-actions";
      entries.forEach(entry=>{
        const li=document.createElement("li");
        const badge=document.createElement("strong");badge.textContent=(labels[entry.category]||"ΚΙΝΗΣΗ")+" · ";
        li.append(badge,document.createTextNode(entry.message));
        listEl.append(li);
      });
      target.append(listEl);
    }else{
      const actions=Array.isArray(result.actions)?result.actions.filter(item=>typeof item==="string"&&item.trim()).slice(0,24):[];
      if(actions.length){
        const listEl=document.createElement("ul");listEl.className="link-autopilot-actions";
        actions.forEach(action=>{const li=document.createElement("li");li.textContent=action;listEl.append(li);});
        target.append(listEl);
      }
    }
    const previous=Array.isArray(runs)?runs.filter(item=>item&&item!==run&&item.date!==run.date).slice(0,Number(options.historyLimit)||6):[];
    if(previous.length){
      const history=document.createElement("div");history.className="link-autopilot-history";
      const historyTitle=document.createElement("h5");historyTitle.textContent=String(options.historyTitle||"ΠΡΟΗΓΟΥΜΕΝΕΣ ΗΜΕΡΕΣ ΣΤΟΝ SERVER");history.append(historyTitle);
      previous.forEach(item=>{
        const line=document.createElement("p");
        const itemStatus={completed:"Ολοκληρώθηκε",running:"Εκτελείται",failed:"Σταμάτησε για έλεγχο"}[item.status]||String(item.status||"");
        const itemResult=item.result&&typeof item.result==="object"?item.result:{};
        line.textContent=[itemResult.simulatedDay?"ημέρα "+itemResult.simulatedDay:"",item.date,itemStatus,itemResult.section?"ενότητα "+itemResult.section:"",itemResult.location||"",itemResult.stoppedReason?"σταμάτησε: "+itemResult.stoppedReason:""].filter(Boolean).join(" · ");
        history.append(line);
      });
      target.append(history);
    }
    const tools=document.createElement("div");tools.className="link-autopilot-tools";
    const download=document.createElement("button");download.type="button";download.textContent="ΛΗΨΗ LOG";
    download.addEventListener("click",()=>{
      const payload=JSON.stringify(autopilotExport(run,options),null,2);
      const blob=new Blob([payload],{type:"application/json;charset=utf-8"});
      const url=URL.createObjectURL(blob);
      const link=document.createElement("a");link.href=url;link.download=String(options.filePrefix||"link-autopilot")+"-"+(run.date||"log")+".json";
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    const copy=document.createElement("button");copy.type="button";copy.textContent="ΑΝΤΙΓΡΑΦΗ LOG";
    copy.addEventListener("click",async()=>{
      const payload=JSON.stringify(autopilotExport(run,options),null,2);
      try{await navigator.clipboard.writeText(payload);copy.textContent="ΑΝΤΙΓΡΑΦΗΚΕ";}
      catch{
        const area=document.createElement("textarea");area.value=payload;area.style.position="fixed";area.style.opacity="0";
        document.body.append(area);area.select();document.execCommand("copy");area.remove();copy.textContent="ΑΝΤΙΓΡΑΦΗΚΕ";
      }
      setTimeout(()=>{copy.textContent="ΑΝΤΙΓΡΑΦΗ LOG";},1800);
    });
    tools.append(download,copy);target.append(tools);
  }
  async function load(){
    list.innerHTML='<div class="traveler-empty">Φόρτωση ταξιδιωτών...</div>';
    summary.textContent="Αναζήτηση παικτών με αποθηκευμένη πρόοδο περιπέτειας.";
    try{
      const data=await window.zeldaListTravelers?.();
      if(!data||!Array.isArray(data.travelers))throw new Error("Δεν ήταν δυνατή η φόρτωση των ταξιδιωτών.");
      const travelers=data.travelers;
      window.ZeldaPartyUI?.setTravelers?.(travelers);
      summary.textContent=travelers.length?travelers.length+" ταξιδιώτες έχουν ξεκινήσει την περιπέτεια.":"Δεν υπάρχουν ακόμη ταξιδιώτες με πρόοδο περιπέτειας.";
      list.replaceChildren();
      if(!travelers.length){list.innerHTML='<div class="traveler-empty">Οι ταξιδιώτες θα εμφανιστούν εδώ μόλις ξεκινήσουν την περιπέτειά τους.</div>';return;}
      travelers.forEach(player=>{
        const button=document.createElement("button");
        button.type="button";button.className="zt-settings-tile traveler-list-row";
        if(player.id!=null)button.dataset.travelerId=String(player.id);
        const icon=document.createElement("img");icon.className="traveler-list-avatar";icon.src="./images/link-battle.svg";icon.alt="";
        const copy=document.createElement("span");copy.className="traveler-list-copy";
        const name=document.createElement("strong");name.textContent=player.name||"Ταξιδιώτης";
        const detail=document.createElement("small");detail.textContent="Κεφάλαιο "+(player.chapter||1)+" · Προφίλ και πρόσκληση ομάδας";
        copy.append(name,detail);button.append(icon,copy);
        button.addEventListener("click",()=>{
          const party=window.ZeldaPartyUI;
          if(party?.openProfile)party.openProfile(player);
          else renderProfile(player);
        });
        list.append(button);
      });
    }catch(error){
      list.innerHTML='<div class="traveler-empty">'+esc(error.message||"Παρουσιάστηκε σφάλμα.")+'</div>';
      summary.textContent="Δεν ήταν δυνατή η εμφάνιση της λίστας.";
    }
  }
  function syncAdminTile(){
    if(!adminTile)return;
    const name=String(localStorage.getItem("zeldaTravelerActivePlayerName")||"").trim().toLocaleLowerCase("el-GR");
    adminTile.hidden=name!=="seemsfunny";
  }
  let adminRefreshTimer=null;
  async function loadAdmin(){
    syncAdminTile();
    if(adminStatus)adminStatus.textContent="Φόρτωση log Link/linkfast από τον server…";
    try{
      const data=await window.zeldaAdminLinkLog?.();
      if(!data||data.ok!==true)throw new Error("Δεν ήταν δυνατή η φόρτωση του log.");
      const runs=Array.isArray(data.runs)?data.runs:(data.linkAutopilot?[data.linkAutopilot]:[]);
      const linkfastRuns=Array.isArray(data.linkfastRuns)?data.linkfastRuns:(data.linkfastAutopilot?[data.linkfastAutopilot]:[]);
      renderAutopilot(runs[0]||null,runs);
      renderAutopilot(linkfastRuns[0]||null,linkfastRuns,{
        target:linkfastLog,
        heading:"LINKFAST · ΚΡΥΦΗ ΔΟΚΙΜΗ ΚΑΘΕ 2 ΛΕΠΤΑ",
        emptyText:"Ο linkfast δεν έχει ξεκινήσει ακόμη. Όταν ενεργοποιηθεί στον server, θα κάνει μία ημέρα 12.000 βημάτων κάθε 2 λεπτά και θα σταματήσει στο τέλος ή σε bug.",
        stepsLabel:"12.000 βήματα",
        steps:12000,
        player:"linkfast",
        simulated:true,
        historyLimit:19,
        historyTitle:"ΠΡΟΗΓΟΥΜΕΝΕΣ ΗΜΕΡΕΣ ΔΟΚΙΜΗΣ",
        filePrefix:"linkfast-autopilot"
      });
      if(adminStatus)adminStatus.textContent=(runs.length||linkfastRuns.length)?"Τα log φορτώθηκαν από τον server. Εμφανίζονται μόνο στο Admin panel και ανανεώνονται κάθε 30 δευτερόλεπτα όσο είναι ανοιχτό.":"Δεν υπάρχει ακόμη καταγεγραμμένη ημέρα στον server.";
    }catch(error){
      if(adminStatus)adminStatus.textContent=error?.message||"Δεν ήταν δυνατή η φόρτωση του log.";
    }
  }
  function startAdminRefresh(){
    if(adminRefreshTimer)clearTimeout(adminRefreshTimer);
    // Admin-only progress refresh while the panel is open; party/travelers
    // themselves never poll.
    adminRefreshTimer=setTimeout(async()=>{
      adminRefreshTimer=null;
      if(!adminDialog?.open)return;
      await loadAdmin();
      if(adminDialog?.open)startAdminRefresh();
    },30000);
  }
  syncAdminTile();
  document.querySelector('.nav-btn[data-tab="settings"]')?.addEventListener("click",syncAdminTile);
  adminTile?.addEventListener("click",()=>{loadAdmin();startAdminRefresh();});
  adminDialog?.addEventListener("close",()=>{if(adminRefreshTimer){clearTimeout(adminRefreshTimer);adminRefreshTimer=null;}});
  close.addEventListener("click",()=>profileDialog.close());
  profileDialog.addEventListener("click",event=>{if(event.target===profileDialog)profileDialog.close();});
  dialog.addEventListener("close",()=>{if(profileDialog.open)profileDialog.close();});
  document.querySelector('[data-settings-open="travelers"]')?.addEventListener("click",load);
})();
// Phase C party UI: travelers on map (gif + name right), tap name -> profile
// with invite button, invite popup accept/decline, party panel, transfer,
// weekly leaderboard, in-game notifications. Fetches only on open/map open.
(function(){
"use strict";
const esc=value=>String(value??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let partyState=null,partyLoadError="",travelersCache=[],partyLoadedAt=0,travelersLoadedAt=0;
function applyReceivedPartySteps(){
 if(!partyState||window.ZeldaAccountSyncState?.isCloudStateReady?.()!==true)return 0;
 const today=typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
 const applied=window.ZeldaGameModes?.applyPartyTransfers?.(dailyAdventureState,partyState.receivedTransfers||[],today)||0;
 if(applied>0){
  localStorage.setItem("zeldaTravelerDailyAdventureV1",JSON.stringify(dailyAdventureState||{}));
  if(typeof queueGameStateSave==="function")queueGameStateSave();
  const record=dailyAdventureState?.[today]||{};
  window.ZeldaDailyBonus?.update?.(today,Number(record.earnedSteps)||0,5000);
  window.ZeldaWorldTravel?.processHeartRecovery?.();
  window.ZeldaWorldTravel?.processEncounterQueue?.();
  window.ZeldaWorldTravel?.render?.();
  window.ZeldaTraveler?.refreshSideQuests?.();
 }
 return applied;
}
async function loadParty(force=false){
 if(!force&&partyState&&Date.now()-partyLoadedAt<60000){applyReceivedPartySteps();renderParty();return partyState;}
 try{partyState=await window.zeldaParty?.("zeldaPartyState",{});partyLoadError="";partyLoadedAt=Date.now();applyReceivedPartySteps();}
 catch(error){partyState=null;partyLoadError=error?.message||"Δεν ήταν δυνατή η φόρτωση της ομάδας.";}
 renderParty();if(partyState)showInvite();return partyState;
}
document.addEventListener("ztStartupReady",()=>{loadParty(true);},{once:true});
function showInvite(){
 const invite=partyState?.invites?.[0];if(!invite||document.getElementById("partyInviteDialog"))return;
 const dialog=document.createElement("dialog");dialog.id="partyInviteDialog";dialog.className="style-01 interactive-day-panel";
 dialog.innerHTML="<h3>Πρόσκληση ομάδας</h3><p>Ο χρήστης "+esc(invite.fromName)+" σε κάλεσε στην ομάδα του.</p>"+
  '<div class="interactive-route"><button type="button" id="partyAccept">Αποδοχή</button><button type="button" id="partyDecline">Όχι</button></div>';
 document.body.appendChild(dialog);
 const respond=async accept=>{
  try{await window.zeldaParty("zeldaPartyRespond",{inviteId:invite.id,accept});}
  catch(error){let message=dialog.querySelector("#partyInviteMessage");if(!message){message=document.createElement("p");message.id="partyInviteMessage";dialog.append(message);}message.textContent=error?.message||"Δεν ήταν δυνατή η απάντηση. Η πρόσκληση παραμένει διαθέσιμη.";return;}
  dialog.close();dialog.remove();partyState=null;partyLoadedAt=0;await loadParty(true);
 };
 const acceptButton=dialog.querySelector("#partyAccept"),declineButton=dialog.querySelector("#partyDecline");
 const respondOnce=async accept=>{if(acceptButton.disabled||declineButton.disabled)return;acceptButton.disabled=true;declineButton.disabled=true;await respond(accept);if(document.getElementById("partyInviteDialog")){acceptButton.disabled=false;declineButton.disabled=false;}};
 acceptButton.addEventListener("click",()=>respondOnce(true));
 declineButton.addEventListener("click",()=>respondOnce(false));
  dialog.showModal();
}
function renderParty(){
 // Compact party + weekly ranking lives on the Map tab (moved from Missions).
 let panel=document.getElementById("partyPanel");
 const map=document.getElementById("tab-map");if(!map)return;
 if(!panel){panel=document.createElement("section");panel.id="partyPanel";
  panel.className="interactive-day-panel style-01 party-panel-compact";}
 if(panel.parentElement!==map)map.appendChild(panel);
 if(!partyState){panel.innerHTML="<h3>ΟΜΑΔΑ & ΚΑΤΑΤΑΞΗ ΕΒΔΟΜΑΔΑΣ</h3><p>"+esc(partyLoadError||"Η ομάδα θα εμφανιστεί όταν συνδεθείς. Πάτα όνομα παίκτη στον χάρτη για πρόσκληση.")+"</p><div class=\"interactive-route\"><button type=\"button\" id=\"partyRefresh\">Δοκίμασε ξανά</button></div>";panel.querySelector("#partyRefresh")?.addEventListener("click",()=>loadParty(true));return;}
 const members=(partyState.members||[]).map(m=>esc(m.name)).join(", ")||"Δεν είσαι ακόμη σε ομάδα.";
 const board=(partyState.leaderboard||[]).map((row,i)=>'<span class="party-board-row"><span>'+(i+1)+". "+esc(row.name)+'</span><strong>'+Number(row.steps).toLocaleString("el-GR")+"</strong></span>").join("")||'<span class="party-board-row"><span>—</span></span>';
 panel.innerHTML="<h3>ΟΜΑΔΑ & ΚΑΤΑΤΑΞΗ ΕΒΔΟΜΑΔΑΣ</h3>"+
  '<div class="party-compact-grid"><div class="party-compact-col"><h4>Ομάδα</h4>'+
  "<p>Μέλη: "+members+"</p>"+
  "<p>Κοινός στόχος: "+Number(partyState.partyGoal?.progress||0).toLocaleString("el-GR")+" / "+
  Number(partyState.partyGoal?.target||50000).toLocaleString("el-GR")+" βήματα</p>"+
  "<p>Βήματα που έλαβες σήμερα από ομάδα: "+Number(partyState.receivedStepsToday||0).toLocaleString("el-GR")+"</p>"+
  (partyState.hiddenSpots?.length?"<p>Κρυμμένα σημεία ομάδας: "+partyState.hiddenSpots.map(esc).join(", ")+"</p>":"")+
  '</div><div class="party-compact-col"><h4>Κατάταξη εβδομάδας</h4><div class="party-board">'+board+"</div></div></div>"+
  '<div class="interactive-route party-refresh-row"><button type="button" id="partyRefresh">Ανανέωση ομάδας</button></div>';
 panel.querySelector("#partyRefresh")?.addEventListener("click",()=>loadParty(true));
}
async function loadTravelersOnMap(){
 const viewport=document.getElementById("mapViewport");if(!viewport)return;
 if(!travelersCache.length||Date.now()-travelersLoadedAt>=60000){try{const data=await window.zeldaListTravelers?.();travelersCache=data?.travelers||[];travelersLoadedAt=Date.now();}catch(_){travelersCache=[];}}
 let layer=document.getElementById("travelerMarkers");
 if(!layer){layer=document.createElement("div");layer.id="travelerMarkers";viewport.appendChild(layer);}
 const myName=String(document.getElementById("linkMarkerName")?.textContent||"");
 layer.innerHTML=travelersCache.filter(p=>p.name!==myName).map((player,index)=>{
  const rawPoint=window.ZeldaWorldMapNodes?.getPoint?.(player.location)||[20+index*12,30+index*8];
  const point=window.ZeldaWorldMapNodes?.toViewportPoint?.(rawPoint[0],rawPoint[1])||rawPoint;
  const offset=(index%3)*2.5;
  return '<button type="button" class="traveler-map-marker" data-traveler="'+esc(player.id)+'" style="left:'+(point[0]+offset)+'%;top:'+(point[1]+offset)+'%">'+
   '<img src="./gifs/linkrunningtransparent.gif" alt=""><span>'+esc(player.name)+"</span></button>";
 }).join("");
 
 const ownMarker=document.getElementById("linkMarker");
 if(ownMarker&&ownMarker.parentElement===viewport)viewport.appendChild(ownMarker);
}
function openProfile(player){
 let dialog=document.getElementById("partyProfileDialog");
 if(dialog)dialog.remove();
 dialog=document.createElement("dialog");dialog.id="partyProfileDialog";dialog.className="style-01 interactive-day-panel";
 const items=Array.isArray(player.unlockedItems)?player.unlockedItems:[];
 const weaponNames=["Golden Sword","Tempered Sword","Master Sword","Fighter's Sword","Silver Arrows","Bow","Magical Boomerang","Boomerang","Hookshot","Magic Hammer","Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna","Bombs","Shovel","Bug-Catching Net"];
 const armorNames=["Red Mail","Blue Mail","Green Tunic"],shieldNames=["Mirror Shield","Red Shield","Fighter's Shield"];
 const has=(name)=>items.some(value=>String(value).toLowerCase()===name.toLowerCase());
 const best=(names)=>names.find(has)||"";
 const weapon=best(weaponNames.slice(0,4)),armor=best(armorNames)||"Green Tunic",shield=best(shieldNames);
 const battle=player.battle||{},hearts=Math.max(0,Math.min(20,Number(battle.hearts)||0)),max=Math.max(3,Math.min(20,Number(battle.maxHearts)||3));
 const asset=name=>"./images/items/"+String(name).toLowerCase().replace(/['’]/g,"").replace(/×/g,"x").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+".svg";
 const gear=(name,equipped)=>'<div class="traveler-gear-item '+(equipped?'is-equipped':'')+'"><img src="'+asset(name)+'" alt=""><span>'+esc(name)+(equipped?' · ΕΜΦΑΝΙΣΗ':'')+'</span></div>';
 const extras=items.filter(name=>!weaponNames.includes(name)&&!armorNames.includes(name)&&!shieldNames.includes(name)&&!/^Bottle/.test(name)&&!["Fairy","Fairy Bottle"].includes(name));
 const potions=["red","green","blue"].filter(color=>Number(battle.potions?.[color])>0).map(color=>({red:"Red Potion",green:"Green Potion",blue:"Blue Potion"}[color]));
 dialog.innerHTML='<h3>'+esc(player.name)+'</h3><p class="traveler-profile-meta">Κεφάλαιο '+esc(player.chapter||1)+(player.location?' · '+esc(player.location):'')+'</p>'+
  '<div class="traveler-showcase"><div class="traveler-gear-column"><p class="traveler-gear-heading">ΟΠΛΑ</p>'+
  (weaponNames.filter(has).length?weaponNames.filter(has).map(name=>gear(name,name===weapon)).join(""):'<p class="traveler-profile-meta">Δεν έχει ξεκλειδώσει όπλα.</p>')+
  '</div><div><div class="traveler-avatar-stage"><img src="./images/link-battle.svg" alt="Link"><div class="traveler-equipped-badges">'+
  (weapon?'<img src="'+asset(weapon)+'" alt="'+esc(weapon)+'">':'')+'<img src="'+asset(armor)+'" alt="'+esc(armor)+'">'+(shield?'<img src="'+asset(shield)+'" alt="'+esc(shield)+'">':'')+
  '</div></div><p class="traveler-avatar-caption">ΕΜΦΑΝΙΣΗ LINK · ΚΑΛΥΤΕΡΗ ΞΕΚΛΕΙΔΩΜΕΝΗ ΒΑΘΜΙΔΑ</p></div>'+
  '<div class="traveler-gear-column"><p class="traveler-gear-heading">ΠΑΝΟΠΛΙΑ & ΑΣΠΙΔΕΣ</p>'+
  armorNames.filter(name=>name==="Green Tunic"||has(name)).map(name=>gear(name,name===armor)).join("")+
  (shieldNames.filter(has).length?shieldNames.filter(has).map(name=>gear(name,name===shield)).join(""):'<p class="traveler-profile-meta">Δεν έχει ξεκλειδώσει ασπίδα.</p>')+
  '</div></div><div class="traveler-vitals"><span class="traveler-heart-row">'+("♥".repeat(hearts)+"♡".repeat(Math.max(0,max-hearts)))+'</span><span>◆ '+Number(battle.rupees||0).toLocaleString("el-GR")+' ρουπίες</span><span>🧚 '+Number(battle.fairies||0)+' νεράιδες</span><span>🧴 '+Number(battle.bottles||0)+'/4 μπουκάλια</span></div>'+
  (potions.length?'<div class="traveler-inventory-extra"><h4>ΦΙΛΤΡΑ</h4><div class="traveler-extra-grid">'+potions.map(name=>'<span class="traveler-extra-chip"><img src="'+asset(name)+'" alt="">'+esc(name)+'</span>').join("")+'</div></div>':'')+
  (extras.length?'<div class="traveler-inventory-extra"><h4>ΑΛΛΑ ΞΕΚΛΕΙΔΩΜΕΝΑ ΑΝΤΙΚΕΙΜΕΝΑ</h4><div class="traveler-extra-grid">'+extras.map(name=>'<span class="traveler-extra-chip"><img src="'+asset(name)+'" alt="">'+esc(name)+'</span>').join("")+'</div></div>':'')+
  '<div class="interactive-route"><button type="button" id="partyInviteBtn">Πρόσκληση στην ομάδα</button>'+
  '<button type="button" id="partyTransferBtn">Στείλε 500 βήματα</button><button type="button" id="partyProfileClose">Κλείσιμο</button></div><p id="partyProfileMsg"></p>';
 document.body.appendChild(dialog);
 dialog.querySelector("#partyProfileClose").addEventListener("click",()=>{dialog.close();dialog.remove();});
 dialog.addEventListener("click",event=>{if(event.target===dialog){dialog.close();dialog.remove();}});
 dialog.querySelector("#partyInviteBtn").addEventListener("click",async event=>{
  const msg=dialog.querySelector("#partyProfileMsg");
  const button=event.currentTarget;
  if(button.disabled)return;
  button.disabled=true;
  try{const result=await window.zeldaParty("zeldaPartyInvite",{toPlayer:player.id});
   msg.textContent=result.alreadyPending?"Υπάρχει ήδη εκκρεμής πρόσκληση.":"Η πρόσκληση στάλθηκε.";button.textContent=result.alreadyPending?"Εκκρεμεί πρόσκληση":"Πρόσκληση στάλθηκε";}
  catch(error){
   const text=error.message||"Δεν στάλθηκε η πρόσκληση.";
   msg.textContent=text;
   // A pending invite already exists server-side: keep the button closed.
   if(/εκκρεμ|ήδη|pending|already/i.test(text))button.textContent="Εκκρεμεί πρόσκληση";
   else button.disabled=false;
  }
 });
 dialog.querySelector("#partyTransferBtn").addEventListener("click",async event=>{
  const msg=dialog.querySelector("#partyProfileMsg");
  const button=event.currentTarget;
  if(button.disabled)return;
  button.disabled=true;
  try{const r=await window.zeldaParty("zeldaPartyTransfer",{toPlayer:player.id,steps:500});
   msg.textContent="Στάλθηκαν 500 βήματα πλεονάσματος. Θα μετρήσουν στον παραλήπτη σε bonus/εξερεύνηση, όχι στην ιστορία. Απομένουν σήμερα: "+r.remainingToday;}
  catch(error){msg.textContent=error.message||"Δεν έγινε η μεταφορά.";}
  finally{button.disabled=false;}
 });
 dialog.showModal();
}
document.querySelector('[data-tab="map"]')?.addEventListener("click",()=>{loadTravelersOnMap();loadParty();});
window.ZeldaPartyUI={loadParty,loadTravelersOnMap,openProfile,
 setTravelers(list){travelersCache=Array.isArray(list)?list:[];travelersLoadedAt=Date.now();},
 getTravelersAt(location){return travelersCache.filter(p=>String(p.location||"")===String(location||""));},
 openTraveler(id){
  const player=travelersCache.find(p=>String(p.id)===String(id));
  if(player){openProfile(player);return true;}
  // Cache may be empty when coming from Settings: load once, then open.
  loadTravelersOnMap().then(()=>{
   const loaded=travelersCache.find(p=>String(p.id)===String(id));
   if(loaded)openProfile(loaded);
  });
  return false;
 }};
})();
