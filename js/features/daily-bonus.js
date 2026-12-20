(function(){
  "use strict";
  const KEY="zeldaTravelerDailyAdventureV1";
  const EXTRA_STEP_THRESHOLDS=[500,1000,1500,2000];
  const panel=document.getElementById("dailyBonusPanel");
  const milestones=document.getElementById("dailyBonusMilestones");
  const summary=document.getElementById("dailyBonusSummary");
  // User 2026-12-14: only the 4 extra-step boxes remain. No bottom panels
  // under them: the 500 box itself is the dark-path entry press, results
  // and rewards arrive as pop-ups, and the traveler NPC quest lives on the
  // map (Kakariko Village side quests).
  const validDate=value=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||""));if(!m)return false;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3];};
  // SPEC §9: temporary consistency incentives +15/+20/+30%. User decision
  // (2026-12-13): the streak counts goal days in the last week of step
  // history, not only days the app was opened. 3 goal days in the last
  // seven calendar days -> +15%, 5 -> +20%, 7 -> +30%. Inactivity decays
  // the incentive as goal days fall out of the seven-day window; today
  // never decays before it ends (while today is not met yet, the window
  // is the last seven completed days). The bonus only adds exploration
  // credit (side quests / travel routes); real steps, the main story and
  // the 852,000-step campaign total are never inflated.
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
    const end=new Date(today+"T12:00:00Z");
    if(!met(today))end.setUTCDate(end.getUTCDate()-1);
    let streak=0;
    for(let offset=0;offset<7;offset++){
      const cursor=new Date(end);
      cursor.setUTCDate(cursor.getUTCDate()-offset);
      if(met(cursor.toISOString().slice(0,10)))streak++;
    }
    return streak;
  }
  function incentivePercent(records,today){
    return incentivePercentForStreak(incentiveStreak(records,today));
  }
  // Backfill the daily ledger from synced step history (account rows), so
  // days the player walked without opening the app still count toward the
  // last-week streak once they sync. Idempotent: re-syncing the same day
  // keeps the maximum earned total and never re-credits anything. A goal
  // recorded on the day itself is preserved; days first seen through
  // history use the current adaptive goal as the approximation.
  function syncHistory(rows,today,goalSteps){
    if(!validDate(today)||!Array.isArray(rows))return false;
    // Locked math: the story goal is a fixed 5,000. Records written
    // under the old adaptive goal are normalized to 5,000 below, so
    // their bonus milestones recompute from the same fixed goal;
    // already-applied rewards stay applied (idempotent migration).
    const goal=5000;
    const windowStart=new Date(today+"T12:00:00Z");
    windowStart.setUTCDate(windowStart.getUTCDate()-6);
    const earliest=windowStart.toISOString().slice(0,10);
    let changed=false;
    for(const row of rows){
      const date=String(row&&(row.date||row.activity_date)||"");
      if(!validDate(date)||date<earliest||date>today)continue;
      const earned=Math.max(0,Math.floor(Number(row.earnedSteps??row.steps)||0));
      const record=dayRecord(date);
      if(record.goalSteps!==goal){record.goalSteps=goal;changed=true;}
      if(earned>record.earnedSteps){record.earnedSteps=earned;changed=true;}
      // Daily bonus milestones (extra steps up to 2,000) also count days
      // the app was not opened; rewards stay idempotent through
      // extraStepRewardsApplied.
      const extra=Math.max(0,record.earnedSteps-record.goalSteps);
      const milestones=[...new Set([...record.extraStepMilestones,...EXTRA_STEP_THRESHOLDS.filter(value=>extra>=value)])];
      if(milestones.length!==record.extraStepMilestones.length){record.extraStepMilestones=milestones;changed=true;}
    }
    if(changed)save();
    if(typeof applyReachedRewards==="function")applyReachedRewards();
    return changed;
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
    if(summary)summary.textContent="Κάθε 500 επιπλέον βήματα ξεκλειδώνουν μία πρόσθετη αναζήτηση ή αναβάθμιση. Όλες οι ανταμοιβές δίνονται αυτόματα με παράθυρο μόλις συμπληρωθούν τα βήματα· όσες θέλουν εξοπλισμό κρατιούνται και δίνονται αυτόματα μόλις τον αποκτήσεις. Τα επιπλέον βήματα δεν αφαιρούνται από την πρόοδο της κύριας ιστορίας και μετρούν στα μπόνους 500/1.000/1.500/2.000 όποια επιλογή ιστορίας κι αν πάτησες."+(Number(record.bonusPercent)>0?" Κίνητρο συνέπειας (τελευταία εβδομάδα): +"+Number(record.bonusPercent)+"% πρόοδος εξερεύνησης σε παράπλευρες αποστολές και διαδρομές.":"");
    const owned=ownedEquipmentItems();
    const rewards={
      500:"Σκοτεινό μονοπάτι · αυτόματη ανταμοιβή",
      1000:owned.has("Bombs")?"Χωρητικότητα βομβών +5 · κίνητρο βημάτων (canonical: Pond of Happiness)":"Κρατήθηκε · θα δοθεί αυτόματα μόλις πάρεις Βόμβες",
      1500:owned.has("Bow")?"Χωρητικότητα βελών +5 · κίνητρο βημάτων (canonical: Pond of Happiness)":"Κρατήθηκε · θα δοθεί αυτόματα μόλις πάρεις Τόξο",
      2000:"Traveler's Charm · κίνητρο βημάτων (μη canonical)"
    };
    // User correction 2026-12-18: all four extra-step rewards resolve
    // automatically when the steps are reached, including the 500 dark
    // path. No box press is required; the result always arrives as a pop-up.
    const availableDates=Object.entries(dailyAdventureState||{})
      .filter(([day,item])=>validDate(day)&&day<=date&&item&&item.darkPathStatus==="available")
      .map(([day])=>day).sort();
    const availableDate=availableDates[0]||"";
    milestones.innerHTML=EXTRA_STEP_THRESHOLDS.map(value=>{
      const claimableDate=Object.entries(dailyAdventureState||{}).filter(([day,item])=>validDate(day)&&day<=date&&item&&Array.isArray(item.extraStepMilestones)&&item.extraStepMilestones.includes(value)&&!(item.extraStepRewardsApplied||[]).includes(value)).map(([day])=>day).sort()[0]||"";
      const reached=record.extraStepMilestones.includes(value)||!!claimableDate;
      const applied=(record.extraStepRewardsApplied||[]).includes(value)&&!claimableDate;
      const waiting=reached&&!applied&&((value===1000&&!owned.has("Bombs"))||(value===1500&&!owned.has("Bow")));
      const completed=value===500?record.darkPathStatus==="resolved"&&!claimableDate:applied;
      const status=value===500&&availableDate?"Δίνεται αυτόματα…":completed?(value===500?"Ολοκληρώθηκε αυτόματα ✓":"Δόθηκε αυτόματα ✓"):waiting?"Κρατήθηκε ✓ · αναμονή εξοπλισμού":reached?"Δίνεται αυτόματα":"Κλειδωμένο";
      const current=Math.min(value,extra);
      const percent=Math.max(0,Math.min(100,Math.round(current/value*100)));
      const inner='<strong>'+value.toLocaleString("el-GR")+' βήματα</strong><span>'+status+'</span><small>'+rewards[value]+'</small><div class="daily-bonus-step-progress"><div class="daily-bonus-step-numbers"><b>'+current.toLocaleString("el-GR")+' / '+value.toLocaleString("el-GR")+'</b><em>'+percent+'%</em></div><div class="daily-bonus-step-track" role="progressbar" aria-label="Πρόοδος προς '+value.toLocaleString("el-GR")+' έξτρα βήματα" aria-valuemin="0" aria-valuemax="'+value+'" aria-valuenow="'+current+'"><i style="width:'+percent+'%"></i></div></div>';
      return '<div class="daily-bonus-milestone style-01'+(completed||reached?' unlocked':'')+(waiting?' waiting-equipment':'')+'">'+inner+'</div>';
    }).join("");
  }
  function ownedEquipmentItems(){
    const values=readStoredArray("zeldaTravelerUnlockedItems");
    return new Set(Array.isArray(values)?values.map(value=>String(value)) : []);
  }

  const NOTICE_KEY="zeldaTravelerRewardNoticesV1";
  // Reward notices belong to one player only: the queue is keyed by the
  // active player id, so a notice earned by link can never pop up for
  // seemsfunny (or a guest) on the same device.
  function noticeKey(){
    const playerId=localStorage.getItem("zeldaTravelerActivePlayerId")||"";
    return playerId?NOTICE_KEY+":"+playerId:null;
  }
  function readNoticeQueue(){
    const key=noticeKey();
    if(!key)return [];
    let queue=(typeof readStoredArray==="function")?readStoredArray(key):[];
    if(!Array.isArray(queue)||!queue.length){
      // One-time migration of the legacy shared queue, only when the local
      // state provably belongs to this same player.
      const owner=localStorage.getItem("zeldaTravelerStateOwnerIdV1")||
        localStorage.getItem("zeldaTravelerCloudPlayerIdV1")||"";
      if(owner&&owner===(localStorage.getItem("zeldaTravelerActivePlayerId")||"")){
        const legacy=(typeof readStoredArray==="function")?readStoredArray(NOTICE_KEY):[];
        if(Array.isArray(legacy)&&legacy.length){
          queue=legacy;
          try{localStorage.setItem(key,JSON.stringify(queue));localStorage.removeItem(NOTICE_KEY);}catch(e){}
        }
      }
    }
    return Array.isArray(queue)?queue:[];
  }
  function writeNoticeQueue(queue){
    const key=noticeKey();
    if(!key)return;
    try{localStorage.setItem(key,JSON.stringify(queue.slice(-100)));}catch(e){}
  }
  function queueRewardNotice(text){
    if(!noticeKey())return;
    const queue=readNoticeQueue();
    queue.push(String(text));
    writeNoticeQueue(queue);
    showRewardNotices();
  }
  function showRewardNotices(){
    // Do not open a native modal while the startup shell is hidden: its ::backdrop
    // occupies the top layer and intercepts taps/scroll even when the dialog has no box.
    if(document.body.classList.contains("zt-loading"))return;
    const dialog=document.getElementById("dailyRewardDialog");
    const textEl=document.getElementById("dailyRewardText");
    if(!dialog||!textEl||dialog.open)return;
    if(dialog.parentElement!==document.body)document.body.appendChild(dialog);
    // Never stack a reward window over a battle/video: defer and retry.
    if(document.querySelector("dialog[open]")||!document.getElementById("bossVideoScreen")?.hidden||["storyChoiceConfirmOverlay","itemDetailOverlay","zeldaLoginWizard","zeldaRememberDialog"].some(id=>{const n=document.getElementById(id);return n&&!n.hidden;})){setTimeout(showRewardNotices,1000);return;}
    // Only the signed-in player's own notices, and only after their cloud
    // state has loaded, may pop up.
    if(window.ZeldaAccountSyncState?.isCloudStateReady?.()!==true)return;
    const queue=readNoticeQueue();
    if(!queue.length)return;
    textEl.textContent=String(queue[0]);
    if(typeof dialog.showModal==="function"){try{dialog.showModal();return;}catch(e){setTimeout(showRewardNotices,1000);return;}}
    dialog.setAttribute("open","");
  }
  function dismissRewardNotice(){
    const dialogEl=document.getElementById("dailyRewardDialog");
    if(!dialogEl||!dialogEl.open)return;
    const queue=readNoticeQueue();
    queue.shift();
    writeNoticeQueue(queue);
    const dialog=document.getElementById("dailyRewardDialog");
    if(dialog&&dialog.open)dialog.close();else if(dialog)dialog.removeAttribute("open");
    showRewardNotices();
  }
  function applyReachedRewards(){
    if(window.ZeldaAccountSyncState?.isCloudStateReady?.()!==true)return;
    // User decision 2026-12-13 (map screen): the 4 extra-step rewards are
    // given automatically, but a window always opens saying what was won
    // («για τα σημερινά χχχ έξτρα βήματα κέρδισες αυτό»), so nothing is
    // granted silently. Each reward applies once per day through
    // extraStepRewardsApplied (reload/sync/backfill cannot double-grant),
    // no canonical ALttP item is a reward, and the Golden Bee is never
    // auto-granted. The 500 dark path also resolves automatically; if a
    // battle is open it is deferred until that battle is resolved.
    let changed=false;
    for(const [date,record] of Object.entries(dailyAdventureState||{})){
      if(!validDate(date)||!record||!Array.isArray(record.extraStepMilestones))continue;
      if(!Array.isArray(record.extraStepRewardsApplied))record.extraStepRewardsApplied=[];
      if(record.extraStepMilestones.includes(500)&&record.darkPathStatus==="locked"){record.darkPathStatus="available";changed=true;}
      if(record.darkPathStatus==="resolved"&&!record.extraStepRewardsApplied.includes(500)){record.extraStepRewardsApplied.push(500);changed=true;}
      record.extraStepRewardsApplied.sort((a,b)=>a-b);
    }
    if(changed)save();
    const owned=ownedEquipmentItems();
    const rewardToday=typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
    const rewardWindowStart=new Date(rewardToday+"T12:00:00Z");
    rewardWindowStart.setUTCDate(rewardWindowStart.getUTCDate()-6);
    const rewardEarliest=rewardWindowStart.toISOString().slice(0,10);
    const pending=[];
    for(const [date,record] of Object.entries(dailyAdventureState||{})){
      if(!validDate(date)||date<rewardEarliest||date>rewardToday||!record||!Array.isArray(record.extraStepMilestones))continue;
      for(const value of [1000,1500,2000]){
        if(!record.extraStepMilestones.includes(value))continue;
        if((record.extraStepRewardsApplied||[]).includes(value))continue;
        if(value===1000&&!owned.has("Bombs"))continue;
        if(value===1500&&!owned.has("Bow"))continue;
        pending.push([date,value]);
      }
    }
    pending.sort((a,b)=>a[0].localeCompare(b[0])||a[1]-b[1]);
    // Equipment-gated milestones are not lost and are not silent: tell the
    // player once that the reward is held, then claimMilestone grants it
    // automatically as soon as Bombs/Bow are owned.
    for(const [date,record] of Object.entries(dailyAdventureState||{})){
      if(!validDate(date)||date<rewardEarliest||date>rewardToday||!record||!Array.isArray(record.extraStepMilestones))continue;
      if(!Array.isArray(record.extraStepRewardHeldNotices))record.extraStepRewardHeldNotices=[];
      for(const [value,item] of [[1000,"Βόμβες"],[1500,"Τόξο"]]){
        if(record.extraStepMilestones.includes(value)&&!(record.extraStepRewardsApplied||[]).includes(value)&&!owned.has(value===1000?"Bombs":"Bow")&&!record.extraStepRewardHeldNotices.includes(value)){
          record.extraStepRewardHeldNotices.push(value);changed=true;
          queueRewardNotice("Για τα "+value.toLocaleString("el-GR")+" έξτρα βήματα η ανταμοιβή κρατήθηκε ✓. Θα δοθεί αυτόματα μόλις αποκτήσεις "+item+".");
        }
      }
    }
    if(changed)save();
    const todayKey=typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
    const todayRecord=dayRecord(todayKey);
    let grantedToday=Math.max(0,Number(todayRecord.pendingRewardsGranted)||0);
    let grantedNow=0;
    for(const [date,value] of pending){
      if(date<todayKey&&grantedToday>=21)break; // 7 recorded days x 3 equipment/charm milestones; dark paths resolve separately.
      if(claimMilestone(date,value)){grantedNow++;if(date<todayKey){grantedToday++;todayRecord.pendingRewardsGranted=grantedToday;save();}}
    }
    // 500: resolve every available dark path automatically, oldest first.
    // Stop if one spawns a battle or a battle is already open; the next
    // refresh after that battle resolves the rest, with no press needed.
    let darkGranted=0;
    const darkDates=Object.entries(dailyAdventureState||{})
      .filter(([date,record])=>validDate(date)&&date>=rewardEarliest&&date<=todayKey&&record&&record.darkPathStatus==="available")
      .map(([date])=>date).sort();
    for(const date of darkDates){
      if(worldTravelState?.pendingEncounter&&!worldTravelState.pendingEncounter.resolved)break;
      if(enterDarkPath(date,true)){darkGranted++;if(worldTravelState?.pendingEncounter&&!worldTravelState.pendingEncounter.resolved)break;}
    }
    return changed||grantedNow>0||darkGranted>0;
  }
  function claimMilestone(date,value){
    const record=dailyAdventureState[date];
    const threshold=Number(value);
    if(!validDate(date)||date>(typeof zeldaLocalDate==="function"?zeldaLocalDate():date)||!record||![1000,1500,2000].includes(threshold))return false;
    if(!Array.isArray(record.extraStepMilestones)||!record.extraStepMilestones.includes(threshold))return false;
    if(!Array.isArray(record.extraStepRewardsApplied))record.extraStepRewardsApplied=[];
    if(record.extraStepRewardsApplied.includes(threshold))return false;
    const owned=ownedEquipmentItems();
    let result="";
    if(threshold===1000){
      if(!owned.has("Bombs"))return false;
      if((Number(battleState.maxBombs)||10)>=50){battleState.rupees=Math.max(0,Number(battleState.rupees||0))+20;result="20 Rupees (χωρητικότητα βομβών ήδη στο μέγιστο)";}
      else{battleState.maxBombs=Math.min(50,(Number(battleState.maxBombs)||10)+5);result="χωρητικότητα βομβών +5";}
    }else if(threshold===1500){
      if(!owned.has("Bow"))return false;
      if((Number(battleState.maxArrows)||30)>=70){battleState.rupees=Math.max(0,Number(battleState.rupees||0))+20;result="20 Rupees (χωρητικότητα βελών ήδη στο μέγιστο)";}
      else{battleState.maxArrows=Math.min(70,(Number(battleState.maxArrows)||30)+5);result="χωρητικότητα βελών +5";}
    }else{
      const charm=bonusEquipmentState.travelers_charm;
      if(!charm||Number(charm.tier||0)<=0){
        window.ZeldaEquipment?.registerUpgrade("travelers_charm",{name:"Traveler's Charm",tier:1,durability:100,wearPercentPerInactiveDay:5,lastGoalDate:date,lastProcessedDate:date});
        result="το Traveler's Charm";
      }else if(Number(charm.durability||0)<100){
        window.ZeldaEquipment?.registerUpgrade("travelers_charm",{name:"Traveler's Charm",tier:Math.max(1,Number(charm.tier)||1),durability:100,wearPercentPerInactiveDay:5,lastGoalDate:date,lastProcessedDate:date});
        result="αποκατάσταση αντοχής του Traveler's Charm";
      }else if(Number(charm.tier||1)<3){
        window.ZeldaEquipment?.registerUpgrade("travelers_charm",{name:"Traveler's Charm",tier:Math.min(3,Number(charm.tier||1)+1),durability:100,wearPercentPerInactiveDay:5,lastGoalDate:date,lastProcessedDate:date});
        result="αναβάθμιση του Traveler's Charm";
      }else{
        battleState.rupees=Math.max(0,Number(battleState.rupees||0))+20;
        result="20 Rupees";
      }
    }
    record.extraStepRewardsApplied.push(threshold);
    record.extraStepRewardsApplied.sort((a,b)=>a-b);
    record.darkPathResult="Κέρδισες: "+result+".";
    if(typeof saveBattleState==="function")saveBattleState();
    save();
    const todayForNotice=typeof zeldaLocalDate==="function"?zeldaLocalDate():date;
    queueRewardNotice(date===todayForNotice
      ?"Για τα σημερινά "+threshold.toLocaleString("el-GR")+" έξτρα βήματα κέρδισες: "+result+"!"
      :"Για τα "+threshold.toLocaleString("el-GR")+" έξτρα βήματα της "+date+" κέρδισες: "+result+"!");
    const today=typeof zeldaLocalDate==="function"?zeldaLocalDate():date;
    render(today,dayRecord(today));
    return true;
  }
  function update(date,earnedSteps,goalSteps){
    const todayLimit=typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
    if(!validDate(date)||date>todayLimit)return;
    const earned=Math.max(0,Math.floor(Number(earnedSteps)||0));
    const goal=5000; // fixed story goal, never adaptive (locked math)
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
  function enterDarkPath(dateOverride,automatic=false){
    if(dateOverride&&!validDate(dateOverride))return false;
    let date=validDate(dateOverride)?dateOverride:"";
    if(date&&dailyAdventureState[date]?.darkPathStatus!=="available")return false;
    if(!date){
      date=Object.entries(dailyAdventureState||{})
        .filter(([day,item])=>validDate(day)&&item&&item.darkPathStatus==="available")
        .map(([day])=>day).sort()[0]||"";
    }
    const record=dailyAdventureState[date];
    if(!record||record.darkPathStatus!=="available")return false;
    if(date>(typeof zeldaLocalDate==="function"?zeldaLocalDate():date))return false;
    if(worldTravelState?.pendingEncounter&&!worldTravelState.pendingEncounter.resolved){
      if(!automatic)queueRewardNotice("Σκοτεινό μονοπάτι: ολοκλήρωσε πρώτα την ανοιχτή μάχη. Η ανταμοιβή κρατιέται και θα δοθεί αυτόματα μετά.");
      return false;
    }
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
        }else{
          // ALttP fidelity (user principle 2026-12-13): the four Bottles
          // have canonical acquisitions only (Kakariko merchant, tavern
          // chest, man under the bridge, purple chest). A random daily
          // bonus must never grant a Bottle; Golden Bee above requires an
          // already-owned empty canonical bottle.
          battleState.rupees=Math.max(0,Number(battleState.rupees||0))+20;
          record.darkPathResult="Σε ένα κρυφό σεντούκι ο Link βρήκε 20 Rupees. Τα βήματα της ημέρας διατηρούνται.";
        }
        if(typeof saveBattleState==="function")saveBattleState();
      }else if(roll<0.60){
        if(!worldTravelState.npcSideQuest||worldTravelState.npcSideQuest.status==="completed"){
          worldTravelState.npcSideQuest={status:"offered",destination:"Kakariko Village",reward:20,required:2000};
          record.darkPathResult="Ο Link συνάντησε έναν ταξιδιώτη που ζητά βοήθεια. Η αποστολή «Αποστολή από έναν ταξιδιώτη» σε περιμένει στον χάρτη, στο Kakariko Village: πάτα την περιοχή και διάλεξέ την όποτε θέλεις.";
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
    if(!Array.isArray(record.extraStepRewardsApplied))record.extraStepRewardsApplied=[];
    if(!record.extraStepRewardsApplied.includes(500))record.extraStepRewardsApplied.push(500);
    record.extraStepRewardsApplied.sort((a,b)=>a-b);
    save();
    // Result as pop-up (no bottom panel): what the path gave is always told.
    queueRewardNotice("Για τα 500 έξτρα βήματα: Σκοτεινό μονοπάτι · "+record.darkPathResult);
    const today=typeof zeldaLocalDate==="function"?zeldaLocalDate():date;
    render(today,dayRecord(today));
    return true;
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
  document.addEventListener("ztStartupReady",showRewardNotices,{once:true});
  document.getElementById("dailyRewardCloseBtn")?.addEventListener("click",dismissRewardNotice);
  const initialDate=typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
  applyReachedRewards();
  render(initialDate,dayRecord(initialDate));
  showRewardNotices();
  window.ZeldaDailyBonus={update,syncHistory,enterDarkPath,acceptNpcQuest,claimMilestone,queueNotice:queueRewardNotice,incentivePercent,incentiveStreak,getIncentivePercent:(date)=>incentivePercent(dailyAdventureState,validDate(date)?date:(typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10))),refreshPendingRewards:()=>{applyReachedRewards();const date=typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);render(date,dayRecord(date));},getState:()=>JSON.parse(JSON.stringify(dailyAdventureState||{}))};
})();