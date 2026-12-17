import {resolveDarkPath} from "./daily-bonus.js";
import {DARK_LOCATIONS} from "./travel.js";
const MAX_OPTIONAL_STEPS=2000;
const SIDEQUEST_TRAVEL_STEPS=1000;
function owns(state,item){return (state.unlockedItems||[]).includes(item);}
export function normalizeQuestLocation(location){
 const value=String(location||"").toLocaleLowerCase("el-GR");
 if(/pyramid of power|pyramid shop|bomb shop/.test(value))return "Pyramid Shop";
 if(/ganon/.test(value))return "Ganon's Tower";
 if(/ice lake/.test(value))return "Ice Lake";
 if(/ice palace/.test(value))return "Ice Palace";
 if(/swamp of evil|misery mire/.test(value))return "Misery Mire";
 if(/dark world/.test(value))return "Dark World";
 if(/death mountain|tower of hera/.test(value))return "Death Mountain";
 if(/lost woods|lumberjack/.test(value))return "Lost Woods";
 if(/kakariko|blacksmith|well south/.test(value))return "Kakariko Village";
 if(/magic shop/.test(value))return "Magic Shop";
 if(/haunted grove|flute boy/.test(value))return "Haunted Grove";
 if(/waterfall of wishing|zora/.test(value))return "Zora's Domain";
 if(/cave east of lake hylia|lake hylia|pond of happiness/.test(value))return "Lake Hylia";
 if(/eastern palace|eastern/.test(value))return "Eastern Hyrule";
 if(/desert palace|desert/.test(value))return "Desert of Mystery";
 if(/hyrule castle|castle/.test(value))return "Hyrule Castle";
 if(/sanctuary/.test(value))return "Sanctuary";
 if(/link.?s house|opening|σπίτι/.test(value))return "Link's House";
 if(/great swamp|swamp palace|swamp/.test(value))return "Great Swamp";
 if(/village of outcasts|thieves/.test(value))return "Village of Outcasts";
 if(/skull woods/.test(value))return "Skull Woods";
 if(/turtle rock/.test(value))return "Turtle Rock";
 if(/graveyard/.test(value))return "Graveyard";
 return String(location||"").trim().split(/[→/—-]/)[0].trim();
}
export function getSideQuestTravelPlan(state,item){
 const from=normalizeQuestLocation(state.location),to=normalizeQuestLocation(item?.location||"");
 return {from,to,required:from&&to&&from!==to?SIDEQUEST_TRAVEL_STEPS:0};
}
export function sideQuestAvailability(state,item){
 if(!item?.id)return {available:false,reason:"Μη έγκυρη αποστολή."};
 if((state.completedSideQuests||[]).includes(item.id))return {available:false,reason:"Έχει ήδη ολοκληρωθεί."};
 if(state.activeSideQuest)return {available:false,reason:state.activeSideQuest.id===item.id?"Η αποστολή είναι ήδη ενεργή.":"Ολοκλήρωσε ή άφησε πρώτα την ενεργή αποστολή."};
 if(state.travelRoute||state.pendingEncounter)return {available:false,reason:"Ολοκλήρωσε πρώτα την ενεργή διαδρομή ή αναμέτρηση."};
 const missing=(item.requires_items||[]).filter(x=>!owns(state,x));
 const alreadyOwned=(item.requires_missing_items||[]).filter(x=>owns(state,x));
 if(alreadyOwned.length)return {available:false,reason:"Δεν είναι διαθέσιμη: έχεις ήδη "+alreadyOwned.join(", ")};
 if(missing.length)return {available:false,reason:"Απαιτούνται: "+missing.join(", ")};
 if(item.requires_any_items?.length&&!item.requires_any_items.some(x=>owns(state,x)))return {available:false,reason:"Απαιτείται ένα από: "+item.requires_any_items.join(", ")};
 if(item.requires_event&&!(state.completedStoryEvents||[]).includes(item.requires_event))return {available:false,reason:"Δεν έχει ολοκληρωθεί το απαιτούμενο γεγονός της ιστορίας."};
 return {available:true,reason:""};
}
export function startSideQuest(state,item,{source="",date=""}={}){
 const availability=sideQuestAvailability(state,item);if(!availability.available)throw new Error(availability.reason);
 const plan=getSideQuestTravelPlan(state,item),existing=state.sideQuestTravelProgressById?.[item.id];
 const alreadyArrived=existing&&existing.to===plan.to&&state.location===plan.to&&Number(existing.progress)>=Number(existing.required);
 const travel=alreadyArrived?{...existing}:existing&&existing.from===plan.from&&existing.to===plan.to?{...existing,required:plan.required}:{...plan,progress:0};
 const staged=Array.isArray(item.step_stages)&&item.step_stages.length?item.step_stages.reduce((sum,stage)=>sum+Math.max(0,Number(stage.target)||0),0):Math.max(1,Number(item.step_target)||MAX_OPTIONAL_STEPS);
 const taskRequired=Math.min(Math.max(0,MAX_OPTIONAL_STEPS-plan.required),Math.max(1,staged));
 const previous=state.sideQuestSourceById?.[item.id]||{},sourceValue=source||previous.source||"";
 const sourceDate=date||previous.date||new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Athens"}).format(new Date());
 return {...state,sideQuestTravelProgressById:{...(state.sideQuestTravelProgressById||{}),[item.id]:travel},sideQuestSourceById:{...(state.sideQuestSourceById||{}),[item.id]:{source:sourceValue,date:sourceDate}},activeSideQuest:{id:item.id,name:item.name||item.title||item.id,location:item.location||"",reward:item.reward||"",rewards:item.rewards||[],event_ids:item.event_ids||[],extra_events:item.extra_events||[],completes_event:item.completes_event||"",completes_checklist_ids:item.completes_checklist_ids||[],source:sourceValue,sourceDate,from:travel.from,to:travel.to,travelRequired:travel.required,travelProgress:Math.min(travel.required,Math.max(0,Number(travel.progress)||0)),required:taskRequired}};
}
export function addSideQuestBonus(state,bonusSteps){
 if(!state.activeSideQuest||bonusSteps<=0)return state;
 const active=state.activeSideQuest,id=active.id,remaining=Math.max(0,Math.floor(bonusSteps));
 const travelRequired=Math.max(0,Number(active.travelRequired)||0),travelCurrent=Math.min(travelRequired,Math.max(0,Number(active.travelProgress)||0));
 const travelAdded=Math.min(remaining,Math.max(0,travelRequired-travelCurrent)),travelProgress=travelCurrent+travelAdded;
 const taskAdded=remaining-travelAdded,required=Math.max(0,Number(active.required)||MAX_OPTIONAL_STEPS);
 const current=Math.max(0,Number(state.sideQuestProgress?.[id])||0);
 const progress={...(state.sideQuestProgress||{}),[id]:Math.min(required,current+taskAdded)};
 const travelMap={...(state.sideQuestTravelProgressById||{}),[id]:{from:active.from||"",to:active.to||"",required:travelRequired,progress:travelProgress}};
 const next={...state,sideQuestProgress:progress,sideQuestTravelProgressById:travelMap,activeSideQuest:{...active,travelProgress}};
 if(travelRequired>0&&travelProgress>=travelRequired){
  next.location=active.to;next.isFreeRoam=true;next.world=DARK_LOCATIONS.has(active.to)?"dark":"light";
 }
 return next;
}
export function leaveSideQuest(state){return {...state,activeSideQuest:null};}
export function completeSideQuest(state,item){
 const active=state.activeSideQuest;if(!active||active.id!==item.id)throw new Error("Δεν είναι ενεργή αυτή η αποστολή.");
 if((active.travelProgress||0)<(active.travelRequired||0))throw new Error("Ολοκλήρωσε πρώτα τη μετάβαση στην περιοχή της αποστολής.");
 const required=active.required||MAX_OPTIONAL_STEPS;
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
 if(active.source==="dark-path"){
  next=resolveDarkPath(next,active.sourceDate,item.name||"Η αποστολή ολοκληρώθηκε");
  next.sideQuestSourceById={...(next.sideQuestSourceById||{})};delete next.sideQuestSourceById[item.id];
 }
 return next;
}
export {MAX_OPTIONAL_STEPS,SIDEQUEST_TRAVEL_STEPS};
