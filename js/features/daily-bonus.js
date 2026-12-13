(function(){
  "use strict";
  const KEY="zeldaTravelerDailyAdventureV1";
  const EXTRA_STEP_THRESHOLDS=[500,1000,1500,2000];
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
  // SPEC §9: temporary consistency incentives +15/+20/+30%. Meeting the
  // daily goal builds a streak (3 days -> +15%, 5 -> +20%, 7 -> +30%);
  // each inactive day decays the streak by one instead of wiping it, and
  // today never decays before it ends. The bonus only adds exploration
  // credit (side quests / travel routes); real steps, the main story and
  // the 360,000-step campaign total are never inflated.
  function incentivePercentForStreak(streak){
    const days=Math.max(0,Math.floor(Number(streak)||0));
    if(days>=7)return 30;
    if(days>=5)return 20;
    if(days>=3)return 15;
    return 0;
  }
  function incentiveStreak(records,today){
    if(!validDate(today))return 0;
    const met=date=>{const record=(records||{})[date];return !!record&&Number(record.goalSteps)>0&&Number(record.earnedSteps)>=Number(record.goalSteps);};
    const dates=Object.keys(records||{}).filter(validDate).sort();
    if(!dates.length)return 0;
    let streak=0;
    const cursor=new Date(dates[0]+"T12:00:00Z");
    const end=new Date(today+"T12:00:00Z");
    while(cursor<=end){
      const date=cursor.toISOString().slice(0,10);
      if(met(date))streak++;
      else if(date<today)streak=Math.max(0,streak-1);
      cursor.setUTCDate(cursor.getUTCDate()+1);
    }
    return streak;
  }
  function incentivePercent(records,today){
    return incentivePercentForStreak(incentiveStreak(records,today));
  }
  function save(){
    localStorage.setItem(KEY,JSON.stringify(dailyAdventureState||{}));
    if(typeof queueGameStateSave==="function")queueGameStateSave();
  }
  function dayRecord(date){
    if(!dailyAdventureState[date])dailyAdventureState[date]={earnedSteps:0,goalSteps:5000,bonusPercent:0,unlockedMilestones:[],extraStepMilestones:[],darkPathStatus:"locked",darkPathResult:""};
    const record=dailyAdventureState[date];
    if(!Array.isArray(record.extraStepMilestones))record.extraStepMilestones=[];
    if(!Array.isArray(record.extraStepRewardsApplied))record.extraStepRewardsApplied=[];
    return record;
  }
  function render(date,record){
    if(!panel||!milestones)return;
    panel.hidden=false;
    const extra=Math.max(0,record.earnedSteps-record.goalSteps);
    const shown=Math.min(2000,extra);
    const progressLabel=document.getElementById("dailyBonusExtraProgress");
    const progressFill=document.getElementById("dailyBonusExtraFill");
    if(progressLabel)progressLabel.textContent=shown.toLocaleString("el-GR")+" / 2.000";
    if(progressFill)progressFill.style.width=(shown/2000*100)+"%";
    if(summary)summary.textContent="Κάθε 500 επιπλέον βήματα ξεκλειδώνουν αυτόματα μία πρόσθετη αναζήτηση ή αναβάθμιση. Τα επιπλέον βήματα δεν αφαιρούνται από την πρόοδο της κύριας ιστορίας."+(Number(record.bonusPercent)>0?" Κίνητρο συνέπειας: +"+Number(record.bonusPercent)+"% πρόοδος εξερεύνησης σε παράπλευρες αποστολές και διαδρομές.":"");
    const owned=ownedEquipmentItems();
    const rewards={
      500:"Αυτόματη εξερεύνηση · κρυφό εύρημα",
      1000:owned.has("Bombs")?"Χωρητικότητα βομβών +5":"Απόκτησε πρώτα Βόμβες στον εξοπλισμό",
      1500:owned.has("Bow")?"Χωρητικότητα βελών +5":"Απόκτησε πρώτα το Τόξο στον εξοπλισμό",
      2000:"Traveler's Charm · αναβάθμιση"
    };
    milestones.innerHTML=EXTRA_STEP_THRESHOLDS.map(value=>{
      const reached=record.extraStepMilestones.includes(value);
      const applied=(record.extraStepRewardsApplied||[]).includes(value);
      const waiting=reached&&!applied&&((value===1000&&!owned.has("Bombs"))||(value===1500&&!owned.has("Bow")));
      const completed=value===500?record.darkPathStatus==="resolved":applied;
      const status=completed?"Ολοκληρώθηκε":waiting?"Αναμονή εξοπλισμού":reached?"Διαθέσιμο":"Κλειδωμένο";
      return '<div class="daily-bonus-milestone style-01'+(completed?' unlocked':'')+(waiting?' waiting-equipment':'')+'"><strong>'+value.toLocaleString("el-GR")+' βήματα</strong><span>'+status+'</span><small>'+rewards[value]+'</small></div>';
    }).join("");
    if(offer)offer.hidden=true;
    if(record.darkPathStatus==="resolved"){
      resultLine.hidden=false;
      resultLine.textContent=record.darkPathResult;
    }else{
      resultLine.hidden=true;
      resultLine.textContent="";
    }
    if(enterButton)enterButton.disabled=true;
    const npcQuest=worldTravelState?.npcSideQuest;
    if(npcOffer){
      npcOffer.hidden=!(npcQuest&&["offered","accepted"].includes(npcQuest.status));
      if(npcText)npcText.textContent=npcQuest?.status==="accepted"?"Ο ταξιδιώτης περιμένει βοήθεια στο Kakariko Village. Η διαδρομή κοστίζει 2.000 βήματα και δεν αφαιρεί πρόοδο από την κύρια ιστορία.":"Ένας ταξιδιώτης στο μονοπάτι ζητά να μεταφέρεις ένα μήνυμα στο Kakariko Village. Αν το αποδεχτείς, μπορείς να ολοκληρώσεις την αποστολή όποτε θέλεις.";
      if(npcAcceptButton){npcAcceptButton.disabled=npcQuest?.status!=="offered";npcAcceptButton.textContent=npcQuest?.status==="accepted"?"ΑΠΟΣΤΟΛΗ ΣΕ ΕΞΕΛΙΞΗ":"ΑΠΟΔΟΧΗ ΑΠΟΣΤΟΛΗΣ";}
    }
  }
  function ownedEquipmentItems(){
    const values=readStoredArray("zeldaTravelerUnlockedItems");
    return new Set(Array.isArray(values)?values.map(value=>String(value)) : []);
  }
  function applyReachedRewards(){
    let changed=false,battleChanged=false;
    const owned=ownedEquipmentItems();
    for(const [date,record] of Object.entries(dailyAdventureState||{})){
      if(!validDate(date)||!record||!Array.isArray(record.extraStepMilestones))continue;
      if(!Array.isArray(record.extraStepRewardsApplied))record.extraStepRewardsApplied=[];
      for(const value of record.extraStepMilestones){
        if(record.extraStepRewardsApplied.includes(value))continue;
        if(value===500){
          if(record.darkPathStatus==="locked")record.darkPathStatus="available";
          if(record.darkPathStatus==="available")enterDarkPath(date);
          if(record.darkPathStatus==="resolved"){record.extraStepRewardsApplied.push(value);changed=true;}
          continue;
        }
        if(value===1000){
          if(!owned.has("Bombs"))continue;
          battleState.maxBombs=Math.min(50,(Number(battleState.maxBombs)||10)+5);
          record.extraStepRewardsApplied.push(value);changed=true;battleChanged=true;
        }else if(value===1500){
          if(!owned.has("Bow"))continue;
          battleState.maxArrows=Math.min(70,(Number(battleState.maxArrows)||30)+5);
          record.extraStepRewardsApplied.push(value);changed=true;battleChanged=true;
        }else if(value===2000){
          const charm=bonusEquipmentState.travelers_charm;
          if(!charm||Number(charm.tier||0)<=0){
            window.ZeldaEquipment?.registerUpgrade("travelers_charm",{name:"Traveler's Charm",tier:1,durability:100,wearPercentPerInactiveDay:5,lastGoalDate:date,lastProcessedDate:date});
          }else if(Number(charm.durability||0)<100){
            window.ZeldaEquipment?.registerUpgrade("travelers_charm",{name:"Traveler's Charm",tier:Math.max(1,Number(charm.tier)||1),durability:100,wearPercentPerInactiveDay:5,lastGoalDate:date,lastProcessedDate:date});
          }else if(Number(charm.tier||1)<3){
            window.ZeldaEquipment?.registerUpgrade("travelers_charm",{name:"Traveler's Charm",tier:Math.min(3,Number(charm.tier||1)+1),durability:100,wearPercentPerInactiveDay:5,lastGoalDate:date,lastProcessedDate:date});
          }else if(Number(battleState.bottles||0)>Number(battleState.fairies||0)+Number(battleState.bees||0)+Number(battleState.goldenBees||0)+Object.values(battleState.potions||{}).reduce((sum,n)=>sum+(Number(n)||0),0)&&Number(battleState.goldenBees||0)<1){
            battleState.goldenBees=1;unlockedItemNames.add("Golden Bee");localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));
          }else battleState.rupees=Math.max(0,Number(battleState.rupees||0))+20;
          record.extraStepRewardsApplied.push(value);changed=true;battleChanged=true;
        }
      }
      record.extraStepRewardsApplied.sort((a,b)=>a-b);
    }
    if(battleChanged&&typeof saveBattleState==="function")saveBattleState();
    if(changed)save();
    return changed;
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
    const extraSteps=Math.max(0,record.earnedSteps-record.goalSteps);
    const newlyUnlocked=EXTRA_STEP_THRESHOLDS.filter(value=>extraSteps>=value&&!record.extraStepMilestones.includes(value));
    const nextMilestones=[...new Set([...record.extraStepMilestones,...EXTRA_STEP_THRESHOLDS.filter(value=>extraSteps>=value)])];
    if(nextMilestones.length!==record.extraStepMilestones.length){record.extraStepMilestones=nextMilestones;changed=true;}
    if(newlyUnlocked.length)changed=true;
    const percent=incentivePercent(dailyAdventureState,date);
    if(record.bonusPercent!==percent){record.bonusPercent=percent;changed=true;}
    if(changed)save();
    applyReachedRewards();
    render(date,record);
  }
  function enterDarkPath(dateOverride){
    const date=validDate(dateOverride)?dateOverride:(typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10));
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
  const initialDate=typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
  render(initialDate,dayRecord(initialDate));
  window.ZeldaDailyBonus={update,incentivePercent,incentiveStreak,getIncentivePercent:(date)=>incentivePercent(dailyAdventureState,validDate(date)?date:(typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10))),refreshPendingRewards:()=>{applyReachedRewards();const date=typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);render(date,dayRecord(date));},getState:()=>JSON.parse(JSON.stringify(dailyAdventureState||{}))};
})();