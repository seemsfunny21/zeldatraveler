(function(){
  "use strict";
  const KEY="zeldaTravelerDailyAdventureV1";
  const THRESHOLDS=[15,20,25,40];
  const panel=document.getElementById("dailyBonusPanel");
  const milestones=document.getElementById("dailyBonusMilestones");
  const summary=document.getElementById("dailyBonusSummary");
  const offer=document.getElementById("darkPathOffer");
  const resultLine=document.getElementById("darkPathResult");
  const enterButton=document.getElementById("darkPathEnterBtn");
  const npcOffer=document.getElementById("darkPathNpcOffer");
  const npcText=document.getElementById("darkPathNpcText");
  const npcAcceptButton=document.getElementById("darkPathNpcAcceptBtn");
  const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||""));
  function save(){
    localStorage.setItem(KEY,JSON.stringify(dailyAdventureState||{}));
    if(typeof queueGameStateSave==="function")queueGameStateSave();
  }
  function dayRecord(date){
    if(!dailyAdventureState[date])dailyAdventureState[date]={earnedSteps:0,goalSteps:5000,bonusPercent:0,unlockedMilestones:[],darkPathStatus:"locked",darkPathResult:""};
    return dailyAdventureState[date];
  }
  function render(date,record){
    if(!panel||!milestones)return;
    panel.hidden=false;
    const extra=Math.max(0,record.earnedSteps-record.goalSteps);
    summary.textContent="Σήμερα: "+record.earnedSteps.toLocaleString("el-GR")+" / "+record.goalSteps.toLocaleString("el-GR")+" βήματα στόχου · "+extra.toLocaleString("el-GR")+" επιπλέον βήματα. Τα βήματα δεν αφαιρούνται ποτέ από την κύρια πρόοδο.";
    milestones.innerHTML=THRESHOLDS.map(value=>{
      const unlocked=record.unlockedMilestones.includes(value);
      const reward=({15:"Σκοτεινό μονοπάτι",20:"Χωρητικότητα βομβών +5",25:"Χωρητικότητα βελών +5",40:"Traveler's Charm · έως βαθμίδα 3"})[value];
      return '<div class="daily-bonus-milestone'+(unlocked?' unlocked':'')+'"><strong>+'+value+'%</strong><span>'+(unlocked?'Ξεκλειδώθηκε':'Ορόσημο')+'</span><small>'+reward+'</small></div>';
    }).join("");
    const available=record.darkPathStatus==="available";
    offer.hidden=!available;
    if(record.darkPathStatus==="resolved"){
      offer.hidden=true;
      resultLine.hidden=false;
      resultLine.textContent=record.darkPathResult;
    }else{
      resultLine.hidden=true;
      resultLine.textContent="";
    }
    if(enterButton)enterButton.disabled=!available;
    const npcQuest=worldTravelState?.npcSideQuest;
    if(npcOffer){
      npcOffer.hidden=!(npcQuest&&["offered","accepted"].includes(npcQuest.status));
      if(npcText)npcText.textContent=npcQuest?.status==="accepted"?"Ο ταξιδιώτης περιμένει βοήθεια στο Kakariko Village. Η διαδρομή κοστίζει 2.000 βήματα και δεν αφαιρεί πρόοδο από την κύρια ιστορία.":"Ένας ταξιδιώτης στο μονοπάτι ζητά να μεταφέρεις ένα μήνυμα στο Kakariko Village. Αν το αποδεχτείς, μπορείς να ολοκληρώσεις την αποστολή όποτε θέλεις.";
      if(npcAcceptButton){npcAcceptButton.disabled=npcQuest?.status!=="offered";npcAcceptButton.textContent=npcQuest?.status==="accepted"?"ΑΠΟΣΤΟΛΗ ΣΕ ΕΞΕΛΙΞΗ":"ΑΠΟΔΟΧΗ ΑΠΟΣΤΟΛΗΣ";}
    }
  }
  function update(date,earnedSteps,goalSteps){
    if(!validDate(date))return;
    const earned=Math.max(0,Math.floor(Number(earnedSteps)||0));
    const goal=Math.max(1,Math.floor(Number(goalSteps)||5000));
    const record=dayRecord(date);
    let changed=false;
    const nextEarned=Math.max(record.earnedSteps,earned);
    if(nextEarned!==record.earnedSteps){record.earnedSteps=nextEarned;changed=true;}
    if(record.goalSteps!==goal){record.goalSteps=goal;changed=true;}
    const nextBonus=Math.max(0,Math.round((record.earnedSteps/goal-1)*100));
    if(record.bonusPercent!==nextBonus){record.bonusPercent=nextBonus;changed=true;}
    const newlyUnlocked=THRESHOLDS.filter(value=>record.bonusPercent>=value&&!record.unlockedMilestones.includes(value));
    const unlocked=THRESHOLDS.filter(value=>record.bonusPercent>=value);
    const nextMilestones=[...new Set([...record.unlockedMilestones,...unlocked])];
    if(nextMilestones.length!==record.unlockedMilestones.length){record.unlockedMilestones=nextMilestones;changed=true;}
    for(const milestone of newlyUnlocked){
      if(milestone===20){
        battleState.maxBombs=Math.min(50,(Number(battleState.maxBombs)||10)+5);
      }else if(milestone===25){
        battleState.maxArrows=Math.min(70,(Number(battleState.maxArrows)||30)+5);
      }else if(milestone===40){
        const charm=bonusEquipmentState.travelers_charm;
        if(!charm||Number(charm.tier||0)<=0){
          window.ZeldaEquipment?.registerUpgrade("travelers_charm",{name:"Traveler's Charm",tier:1,durability:100,wearPercentPerInactiveDay:5,lastGoalDate:date,lastProcessedDate:date});
        }else if(Number(charm.durability||0)<100){
          window.ZeldaEquipment?.registerUpgrade("travelers_charm",{name:"Traveler's Charm",tier:Math.max(1,Number(charm.tier)||1),durability:100,wearPercentPerInactiveDay:5,lastGoalDate:date,lastProcessedDate:date});
        }else if(Number(charm.tier||1)<3){
          window.ZeldaEquipment?.registerUpgrade("travelers_charm",{name:"Traveler's Charm",tier:Math.min(3,Number(charm.tier||1)+1),durability:100,wearPercentPerInactiveDay:5,lastGoalDate:date,lastProcessedDate:date});
        }else if(Number(battleState.bottles||0)>Number(battleState.fairies||0)+Number(battleState.bees||0)+Number(battleState.goldenBees||0)+Object.values(battleState.potions||{}).reduce((sum,n)=>sum+(Number(n)||0),0)&&Number(battleState.goldenBees||0)<1){
          battleState.goldenBees=1;
          unlockedItemNames.add("Golden Bee");
          localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));
        }else battleState.rupees=Math.max(0,Number(battleState.rupees||0))+20;
      }
      changed=true;
    }
    if(newlyUnlocked.length&&typeof saveBattleState==="function")saveBattleState();
    if(record.bonusPercent>=15&&record.darkPathStatus==="locked"){record.darkPathStatus="available";changed=true;}
    if(changed)save();
    render(date,record);
  }
  function enterDarkPath(){
    const date=typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
    const record=dailyAdventureState[date];
    if(!record||record.darkPathStatus!=="available")return;
    const restored=window.ZeldaEquipment&&typeof window.ZeldaEquipment.restoreLowestDurability==="function"
      ?window.ZeldaEquipment.restoreLowestDurability():false;
    if(restored){
      const equipment=window.ZeldaEquipment.getState();
      const item=equipment[restored];
      record.darkPathResult="Στο σκοτεινό μονοπάτι ο Link βρήκε μια αρχαία πηγή. Η αντοχή του «"+String(item?.name||restored)+"» αποκαταστάθηκε στο 100%.";
    }else{
      const roll=Math.random();
      if(roll<0.20){
        battleState.rupees=Math.max(0,Number(battleState.rupees||0))+20;
        record.darkPathResult="Ο Link βρήκε ένα κόκκινο Rupee και κέρδισε 20 Rupees. Τα βήματα της ημέρας διατηρούνται.";
        if(typeof saveBattleState==="function")saveBattleState();
      }else if(roll<0.40){
        const filled=Number(battleState.fairies||0)+Number(battleState.bees||0)+Number(battleState.goldenBees||0)+Object.values(battleState.potions||{}).reduce((sum,n)=>sum+(Number(n)||0),0);
        if(Number(battleState.bottles||0)>filled&&Number(battleState.goldenBees||0)<1){
          battleState.goldenBees=1;
          unlockedItemNames.add("Golden Bee");
          localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));
          record.darkPathResult="Ο Link βρήκε τη σπάνια Golden Bee και την αποθήκευσε σε άδειο μπουκάλι.";
        }else if(Number(battleState.bottles||0)<4){
          battleState.bottles=Math.min(4,(Number(battleState.bottles)||0)+1);
          record.darkPathResult="Σε ένα κρυφό σεντούκι ο Link βρήκε ένα άδειο μαγικό μπουκάλι. Τα βήματα της ημέρας διατηρούνται.";
        }else{
          battleState.rupees=Math.max(0,Number(battleState.rupees||0))+20;
          record.darkPathResult="Το σεντούκι δεν είχε διαθέσιμο μπουκάλι. Ο Link βρήκε 20 Rupees.";
        }
        if(typeof saveBattleState==="function")saveBattleState();
      }else if(roll<0.60){
        if(!worldTravelState.npcSideQuest||worldTravelState.npcSideQuest.status==="completed"){
          worldTravelState.npcSideQuest={status:"offered",destination:"Kakariko Village",reward:20,required:2000};
          record.darkPathResult="Ο Link συνάντησε έναν ταξιδιώτη που ζητά βοήθεια. Μια προαιρετική αποστολή εμφανίστηκε. Μπορεί να την αποδεχτεί τώρα ή να επιστρέψει αργότερα.";
          localStorage.setItem("zeldaTravelerWorldTravelV1",JSON.stringify(worldTravelState));
        }else{
          battleState.rupees=Math.max(0,Number(battleState.rupees||0))+20;
          record.darkPathResult="Ο Link βρήκε 20 Rupees. Ο ταξιδιώτης εξακολουθεί να περιμένει την προηγούμενη βοήθεια.";
          if(typeof saveBattleState==="function")saveBattleState();
        }
      }else if(roll<0.80){
        const spawned=window.ZeldaWorldTravel&&typeof window.ZeldaWorldTravel.spawnDarkPathEncounter==="function"&&window.ZeldaWorldTravel.spawnDarkPathEncounter();
        record.darkPathResult=spawned?"Το μονοπάτι έκρυβε έναν εχθρό! Ο Link πρέπει να αποφασίσει πώς θα τον αντιμετωπίσει στον χάρτη.":"Το μονοπάτι ήταν ήσυχο. Δεν εμφανίστηκε εχθρός και ο Link δεν έχασε βήματα.";
      }else{
        record.darkPathResult="Ήταν παγίδα! Ο Link δεν κέρδισε αντικείμενο ή Rupees, αλλά δεν έχασε βήματα, καρδιές ή πρόοδο.";
      }
    }
    record.darkPathStatus="resolved";
    save();
    render(date,record);
  }
  function acceptNpcQuest(){
    if(!worldTravelState.npcSideQuest||worldTravelState.npcSideQuest.status!=="offered")return;
    worldTravelState.npcSideQuest.status="accepted";
    const current=worldTravelState.isFreeRoam&&worldTravelState.location?worldTravelState.location:(currentAdventureLocation||getCurrentAdventureLocation());
    if(current==="Kakariko Village"){
      worldTravelState.npcSideQuest.status="completed";
      battleState.rupees=Math.max(0,Number(battleState.rupees||0))+Number(worldTravelState.npcSideQuest.reward||20);
      if(typeof saveBattleState==="function")saveBattleState();
    }
    localStorage.setItem("zeldaTravelerWorldTravelV1",JSON.stringify(worldTravelState));
    if(typeof queueGameStateSave==="function")queueGameStateSave();
    const destination=document.getElementById("worldTravelDestination");
    if(destination)destination.value="Kakariko Village";
    const mapButton=document.querySelector('.nav-btn[data-tab="map"]');
    mapButton?.click();
    if(window.ZeldaWorldTravel)window.ZeldaWorldTravel.render();
    const date=typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
    render(date,dailyAdventureState[date]||dayRecord(date));
  }
  if(npcAcceptButton)npcAcceptButton.addEventListener("click",acceptNpcQuest);
  if(enterButton)enterButton.addEventListener("click",enterDarkPath);
  window.ZeldaDailyBonus={update,getState:()=>JSON.parse(JSON.stringify(dailyAdventureState||{}))};
})();