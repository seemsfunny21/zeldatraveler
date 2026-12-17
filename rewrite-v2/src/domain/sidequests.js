const MAX_OPTIONAL_STEPS = 2000;
function owns(state,item){return (state.unlockedItems||[]).includes(item);}
export function sideQuestAvailability(state,item){
 if(!item?.id)return {available:false,reason:"Μη έγκυρη αποστολή."};
 if((state.completedSideQuests||[]).includes(item.id))return {available:false,reason:"Έχει ήδη ολοκληρωθεί."};
 if(state.activeSideQuest)return {available:false,reason:state.activeSideQuest.id===item.id?"Η αποστολή είναι ήδη ενεργή.":"Ολοκλήρωσε ή άφησε πρώτα την ενεργή αποστολή."};
 const missing=(item.requires_items||[]).filter(x=>!owns(state,x));
 const alreadyOwned=(item.requires_missing_items||[]).filter(x=>owns(state,x));
 if(alreadyOwned.length)return {available:false,reason:"Δεν είναι διαθέσιμη: έχεις ήδη "+alreadyOwned.join(", ")};
 if(missing.length)return {available:false,reason:"Απαιτούνται: "+missing.join(", ")};
 if(item.requires_any_items?.length && !item.requires_any_items.some(x=>owns(state,x)))return {available:false,reason:"Απαιτείται ένα από: "+item.requires_any_items.join(", ")};
 if(item.requires_event && !(state.completedStoryEvents||[]).includes(item.requires_event))return {available:false,reason:"Δεν έχει ολοκληρωθεί το απαιτούμενο γεγονός της ιστορίας."};
 return {available:true,reason:""};
}
export function startSideQuest(state,item,{source="",date=""}={}){
 const availability=sideQuestAvailability(state,item);
 if(!availability.available)throw new Error(availability.reason);
 const previous=state.sideQuestSourceById?.[item.id]||{},sourceValue=source||previous.source||"",sourceDate=date||previous.date||new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Athens"}).format(new Date());
 const sourceMap={...(state.sideQuestSourceById||{}),[item.id]:{source:sourceValue,date:sourceDate}};
 return {...state,sideQuestSourceById:sourceMap,activeSideQuest:{id:item.id,name:item.name,location:item.location||"",reward:item.reward||"",rewards:item.rewards||[],event_ids:item.event_ids||[],extra_events:item.extra_events||[],completes_event:item.completes_event||"",completes_checklist_ids:item.completes_checklist_ids||[],source:sourceValue,sourceDate,required:Math.min(MAX_OPTIONAL_STEPS,Math.max(1,Number(item.step_target)||MAX_OPTIONAL_STEPS))}};
}
export function addSideQuestBonus(state,bonusSteps){
 if(!state.activeSideQuest||bonusSteps<=0)return state;
 const id=state.activeSideQuest.id,required=state.activeSideQuest.required||MAX_OPTIONAL_STEPS;
 const current=Math.max(0,Number(state.sideQuestProgress?.[id])||0);
 const progress={...state.sideQuestProgress,[id]:Math.min(required,current+Math.floor(bonusSteps))};
 return {...state,sideQuestProgress:progress};
}
export function leaveSideQuest(state){
 return {...state,activeSideQuest:null};
}
export function completeSideQuest(state,item){
 if(!state.activeSideQuest||state.activeSideQuest.id!==item.id)throw new Error("Δεν είναι ενεργή αυτή η αποστολή.");
 const required=state.activeSideQuest.required||MAX_OPTIONAL_STEPS;
 if((state.sideQuestProgress?.[item.id]||0)<required)throw new Error("Δεν έχουν συγκεντρωθεί τα απαιτούμενα επιπλέον βήματα.");
 if((state.completedSideQuests||[]).includes(item.id))throw new Error("Η ανταμοιβή έχει ήδη δοθεί.");
 const rewards=Array.isArray(item.rewards)?item.rewards:(item.reward?[item.reward]:[]);
 let next={...state,activeSideQuest:null,completedSideQuests:[...state.completedSideQuests,item.id],collectedRewards:[...(state.collectedRewards||[]),...rewards]};
 for(const value of rewards){
  const reward=String(value||"").trim(),rupees=reward.match(/(\d+)\s*(?:Rupees|Rupee|ρουπ(?:ίες|ια))/i);
  if(rupees){next.rupees+=Number(rupees[1]);continue;}
  if(reward==="Fairy"){next.fairies=(next.fairies||0)+1;continue;}
  if(reward==="Bombs"){next.bombCount=Math.min(next.maxBombs||30,(next.bombCount||0)+10);next.unlockedItems=[...new Set([...next.unlockedItems,"Bombs"])];continue;}
  if(reward==="Arrows"){next.arrowCount=Math.min(next.maxArrows||30,(next.arrowCount||0)+30);next.unlockedItems=[...new Set([...next.unlockedItems,"Arrows"])];continue;}
  if(/^Bottle(?: [1-4]\/4)?$/.test(reward)){next.bottleCount=(next.bottleCount||0)+1;next.unlockedItems=[...new Set([...next.unlockedItems,reward])];continue;}
  if(reward==="Bee"){next.bees=(next.bees||0)+1;continue;}
  if(reward==="Golden Bee"){next.goldenBees=(next.goldenBees||0)+1;continue;}
  if(reward==="Heart Container"){next.maxHearts+=1;next.hearts=Math.min(next.maxHearts,next.hearts+1);continue;}
  if(/Piece of Heart/i.test(reward)){next.heartPieces=(next.heartPieces||0)+1;if(next.heartPieces>=4){next.heartPieces-=4;next.maxHearts+=1;next.hearts=Math.min(next.maxHearts,next.hearts+1);}continue;}
  next.unlockedItems=[...new Set([...next.unlockedItems,reward])];
 }
 next.completedStoryEvents=[...new Set([...(next.completedStoryEvents||[]),...(item.event_ids||[]),...(item.extra_events||[]),...(item.completes_event?[item.completes_event]:[]),...(item.completes_checklist_ids||[])])];
 if(state.activeSideQuest.source==="dark-path"){
  const {resolveDarkPath}=await import("./daily-bonus.js");
  next=resolveDarkPath(next,state.activeSideQuest.sourceDate,item.name||"Η αποστολή ολοκληρώθηκε");
  next.sideQuestSourceById={...(next.sideQuestSourceById||{})};delete next.sideQuestSourceById[item.id];
 }
 return next;
}
export {MAX_OPTIONAL_STEPS};
