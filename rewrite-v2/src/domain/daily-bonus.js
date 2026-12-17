const THRESHOLDS=[500,1000,1500,2000];
const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||""));
function shiftDate(date,days){const d=new Date(date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function incentiveStreak(records,today){
 if(!validDate(today))return 0;
 const todayRecord=records?.[today],todayMet=!!todayRecord&&Number(todayRecord.goalSteps)>0&&Number(todayRecord.earnedSteps)>=Number(todayRecord.goalSteps);
 const end=shiftDate(today,todayMet?0:-1);let count=0;
 for(let offset=0;offset<7;offset++){const date=shiftDate(end,-offset),record=records?.[date];if(record&&Number(record.goalSteps)>0&&Number(record.earnedSteps)>=Number(record.goalSteps))count++;}
 return count;
}
export function incentivePercent(records,today){const days=incentiveStreak(records,today);return days>=7?30:days>=5?20:days>=3?15:0;}
export function updateDailyBonusRecord(state,date,goalSteps){
 if(!validDate(date))return state;
 const records={...(state.dailyAdventureByDate||{})};
 const record=records[date]?{...records[date]}:{earnedSteps:0,goalSteps:Math.max(1,Math.floor(Number(goalSteps)||5000)),bonusPercent:0,extraStepMilestones:[],extraStepRewardsApplied:[],darkPathStatus:"locked",darkPathResult:""};
 record.goalSteps=Math.max(1,Math.floor(Number(record.goalSteps)||Number(goalSteps)||5000));
 record.earnedSteps=Math.max(0,Math.floor(Number(state.dailyStepsByDate?.[date])||0));
 const extra=Math.min(2000,Math.max(0,record.earnedSteps-record.goalSteps));
 record.extraStepMilestones=[...new Set([...(record.extraStepMilestones||[]),...THRESHOLDS.filter(value=>extra>=value)])].sort((a,b)=>a-b);
 if(record.extraStepMilestones.includes(500)&&record.darkPathStatus==="locked")record.darkPathStatus="available";
 records[date]=record;
 record.bonusPercent=incentivePercent(records,date);
 return {...state,dailyAdventureByDate:records};
}
export function applyDailyBonusRewards(state,date){
 const records={...(state.dailyAdventureByDate||{})},record=records[date];
 if(!record)return {state,notices:[]};
 const applied=[...(record.extraStepRewardsApplied||[])],notices=[];
 let next={...state,unlockedItems:[...state.unlockedItems]};
 for(const value of [1000,1500,2000]){
  if(!(record.extraStepMilestones||[]).includes(value)||applied.includes(value))continue;
  if(value===1000){
   if(!next.unlockedItems.includes("Bombs"))continue;
   next.maxBombs=Math.min(50,(Number(next.maxBombs)||10)+5);notices.push("Χωρητικότητα βομβών +5.");
  }else if(value===1500){
   if(!next.unlockedItems.includes("Bow"))continue;
   next.maxArrows=Math.min(70,(Number(next.maxArrows)||30)+5);notices.push("Χωρητικότητα βελών +5.");
  }else{
   const charm=next.travelersCharm;
   if(!charm||Number(charm.tier||0)<=0){next.travelersCharm={name:"Traveler's Charm",tier:1,durability:100,wearPercentPerInactiveDay:5,lastGoalDate:date,lastProcessedDate:date};notices.push("Απέκτησες το Traveler's Charm.");}
   else if(Number(charm.durability||0)<100){next.travelersCharm={...charm,durability:100,lastGoalDate:date,lastProcessedDate:date};notices.push("Αποκαταστάθηκε η αντοχή του Traveler's Charm.");}
   else if(Number(charm.tier||1)<3){next.travelersCharm={...charm,tier:Math.min(3,Number(charm.tier||1)+1),durability:100,lastGoalDate:date,lastProcessedDate:date};notices.push("Αναβαθμίστηκε το Traveler's Charm.");}
   else{next.rupees=(next.rupees||0)+20;notices.push("Κέρδισες 20 Rupees.");}
  }
  applied.push(value);
 }
 record.extraStepRewardsApplied=applied.sort((a,b)=>a-b);
 records[date]=record;
 next.dailyAdventureByDate=records;
 next.dailyBonusNotices=[...(next.dailyBonusNotices||[]),...notices].slice(-20);
 return {state:next,notices};
}
export function enterDarkPath(state,date){
 const record=state.dailyAdventureByDate?.[date];
 if(!record||record.darkPathStatus!=="available")throw new Error("Το σκοτεινό μονοπάτι ξεκλειδώνει στα 500 επιπλέον βήματα.");
 const records={...state.dailyAdventureByDate,[date]:{...record,darkPathStatus:"entered"}};
 return {...state,dailyAdventureByDate:records};
}
export function resolveDarkPath(state,date,result="Ολοκληρώθηκε"){
 const record=state.dailyAdventureByDate?.[date];
 if(!record||record.darkPathStatus!=="entered")return state;
 const records={...state.dailyAdventureByDate,[date]:{...record,darkPathStatus:"resolved",darkPathResult:String(result)}};
 return {...state,dailyAdventureByDate:records};
}
export function dailyBonusView(state,date){
 const record=state.dailyAdventureByDate?.[date]||{earnedSteps:state.dailyStepsByDate?.[date]||0,goalSteps:5000,bonusPercent:0,extraStepMilestones:[],extraStepRewardsApplied:[],darkPathStatus:"locked"};
 const extra=Math.min(2000,Math.max(0,Number(record.earnedSteps)-Number(record.goalSteps)));
 return {record,extra,streak:incentiveStreak(state.dailyAdventureByDate,date),percent:incentivePercent(state.dailyAdventureByDate,date),thresholds:THRESHOLDS};
}
