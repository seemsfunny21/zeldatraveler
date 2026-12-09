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
      const reward=({15:"Σκοτεινό μονοπάτι",20:"Χωρητικότητα βομβών +5",25:"Χωρητικότητα βελών +5",40:"Μπουκάλι ή 20 Rupees"})[value];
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
        if(Number(battleState.bottles||0)<4)battleState.bottles=Math.min(4,(Number(battleState.bottles)||0)+1);
        else battleState.rupees=Math.max(0,Number(battleState.rupees||0))+20;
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
    // First implemented Dark Path discovery: restore the least durable eligible
    // application upgrade. No random odds or untested reward quantities are invented.
    const restored=window.ZeldaEquipment&&typeof window.ZeldaEquipment.restoreLowestDurability==="function"
      ?window.ZeldaEquipment.restoreLowestDurability():false;
    if(restored){
      const equipment=window.ZeldaEquipment.getState();
      const item=equipment[restored];
      record.darkPathResult="Στο σκοτεινό μονοπάτι ο Link βρήκε μια αρχαία πηγή. Η αντοχή του «"+String(item?.name||restored)+"» αποκαταστάθηκε στο 100%.";
    }else{
      record.darkPathResult="Ο Link ακολούθησε το σκοτεινό μονοπάτι, αλλά δεν βρήκε ακόμη αναβάθμιση που να χρειάζεται αποκατάσταση. Τα βήματα της ημέρας παραμένουν κανονικά καταχωρισμένα.";
    }
    record.darkPathStatus="resolved";
    save();
    render(date,record);
  }
  if(enterButton)enterButton.addEventListener("click",enterDarkPath);
  window.ZeldaDailyBonus={update,getState:()=>JSON.parse(JSON.stringify(dailyAdventureState||{}))};
})();