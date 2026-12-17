const DARK_LOCATIONS=new Set(["Dark World","Palace of Darkness","Great Swamp","Skull Woods","Village of Outcasts","Pyramid Shop","Pyramid of Power","Ice Palace","Ice Lake","Lake of Ill Omen","Skeleton Forest","Misery Mire","Turtle Rock","Ganon's Tower"]);
export function isDestinationUnlocked(state,config,destination,chapter=1){
 if(!config?.world_locations?.includes(destination))return false;
 const rule=config.world_location_unlocks?.[destination]||{chapter:1};
 if(rule.requiresEvent&&!(state.completedStoryEvents||[]).includes(rule.requiresEvent))return false;
 if(rule.completedChapter)return (state.completedChapters||[]).includes(Number(rule.completedChapter))||chapter>Number(rule.completedChapter);
 const required=Number(rule.chapter)||1;
 return chapter>=required||(required>1&&(state.completedChapters||[]).includes(required-1));
}
export function startTravelRoute(state,config,destination,chapter=1){
 if(state.travelRoute||state.pendingEncounter||state.activeSideQuest)throw new Error("Ολοκλήρωσε πρώτα την ενεργή αποστολή, διαδρομή ή αναμέτρηση.");
 if(state.recovery?.destination&&state.recovery.destination!==destination)throw new Error("Πρέπει πρώτα να επιστρέψεις στον προορισμό της αποτυχημένης διαδρομής.");
 const recovery=state.recovery?.destination===destination?state.recovery:null;
 if(!recovery&&!isDestinationUnlocked(state,config,destination,chapter))throw new Error("Η περιοχή δεν έχει ξεκλειδώσει ακόμη.");
 if(destination===state.location)throw new Error("Ο Link βρίσκεται ήδη σε αυτή την περιοχή.");
 const route={from:state.location,to:destination,required:recovery?Number(config.death_return_steps)||100:Number(config.travel_step_cost)||2000,progress:recovery?Math.max(0,Number(recovery.progress)||0):0,startedDate:new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Athens"}).format(new Date()),recovery:!!recovery};
 return {...state,travelRoute:route,recovery:recovery?null:state.recovery};
}
export function addTravelSteps(state,steps,config,{roll=Math.random(),enemyIndex=0}={}){
 if(!state.travelRoute||steps<=0)return state;
 const route={...state.travelRoute,progress:Math.min(state.travelRoute.required,state.travelRoute.progress+Math.floor(steps))};
 if(route.progress<route.required)return {...state,travelRoute:route};
 const next={...state,location:route.to,isFreeRoam:true,travelRoute:null,recovery:null,world:DARK_LOCATIONS.has(route.to)?"dark":"light"};
 if(route.recovery)return next;
 const encounterRoll=Math.max(0,Math.min(.999999,Number(roll)||0))*100;
 if(encounterRoll>=Number(config.encounter_chance_percent||0))return next;
 const dark=DARK_LOCATIONS.has(route.to);
 const candidates=(config.enemies||[]).filter(enemy=>enemy.world===(dark?"dark":"light"));
 if(!candidates.length)return next;
 const enemy=candidates[Math.abs(Math.floor(enemyIndex))%candidates.length];
 next.pendingEncounter={id:enemy.id,name:enemy.name,difficulty:enemy.difficulty,world:enemy.world,origin:route.from,destination:route.to,usedItems:[]};
 return next;
}
export function resolveTravelEncounter(state,action,config,{roll=Math.random()}={}){
 const encounter=state.pendingEncounter;if(!encounter)throw new Error("Δεν υπάρχει ενεργή αναμέτρηση.");
 const items=[...(state.unlockedItems||[])],history=[...(state.encounterHistory||[])];
 const log=(result,used=[])=>history.push({date:new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Athens"}).format(new Date()),type:"travel",enemyId:encounter.id,name:encounter.name,action,result,origin:encounter.origin,destination:encounter.destination,usedItems:used});if(history.length>200)history.splice(0,history.length-200);
 if(action==="retreat"){log("retreat");return {...state,location:encounter.origin,isFreeRoam:true,world:DARK_LOCATIONS.has(encounter.origin)?"dark":"light",pendingEncounter:null,encounterHistory:history};}
 if(action==="fairy"){
  if((state.fairies||0)<1)throw new Error("Δεν υπάρχει διαθέσιμη Νεράιδα.");
  if(state.hearts>=state.maxHearts)throw new Error("Οι καρδιές είναι ήδη πλήρεις.");
  return {...state,fairies:state.fairies-1,hearts:state.maxHearts,pendingEncounter:{...encounter,usedItems:[...(encounter.usedItems||[]),"fairy"]}};
 }
 const combat=config.combat||{},used=[...(encounter.usedItems||[])];
 let chance=Number(combat.base_win_percent)||65;
 chance+=(Number(state.hearts||0)-Number(encounter.difficulty||1))*Number(combat.heart_advantage_points||5);
 if(items.includes("Master Sword")||items.includes("Tempered Sword")||items.includes("Golden Sword"))chance+=Number(combat.sword_bonus)||10;
 if(items.includes("Fighter's Shield")||items.includes("Red Shield")||items.includes("Mirror Shield"))chance+=Number(combat.shield_bonus)||5;
 if(items.includes("Bow"))chance+=Number(combat.bow_bonus)||5;
 if(action==="boomerang"){if(!items.includes("Boomerang")&&!items.includes("Magical Boomerang"))throw new Error("Δεν έχεις Μπούμερανγκ.");chance+=items.includes("Magical Boomerang")?15:10;}
 else if(action==="bomb"){if((state.bombCount||0)<1)throw new Error("Δεν υπάρχουν βόμβες.");chance+=Number(combat.bomb_bonus)||20;}
 else if(action==="arrow"){if(!items.includes("Bow")||(state.arrowCount||0)<1)throw new Error("Δεν υπάρχουν διαθέσιμα βέλη.");chance+=Number(combat.arrow_bonus)||15;}
 else if(action==="bee"){if((state.bees||0)<1)throw new Error("Δεν υπάρχει Μελισσάκι.");chance+=Number(combat.bee_bonus)||20;}
 else if(action==="goldenbee"){if((state.goldenBees||0)<1)throw new Error("Δεν υπάρχει Golden Bee.");chance=100;}
 else if(action==="magic"){const weapons=["Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna"];if(!weapons.some(x=>items.includes(x))||(state.magicPower||0)<(Number(combat.magic_cost)||20))throw new Error("Δεν υπάρχει αρκετή μαγεία.");chance+=Number(combat.magic_bonus)||25;}
 else if(action!=="fight")throw new Error("Άγνωστη ενέργεια μάχης.");
 chance=Math.max(Number(combat.min_percent)||10,Math.min(Number(combat.max_percent)||95,Math.round(chance)));
 const won=Math.max(0,Math.min(.999999,Number(roll)||0))*100<chance;
 if(action==="bomb")state={...state,bombCount:state.bombCount-1};
 if(action==="arrow")state={...state,arrowCount:state.arrowCount-1};
 if(action==="bee")state={...state,bees:state.bees-1};
 if(action==="goldenbee")state={...state,goldenBees:state.goldenBees-1};
 if(action==="magic")state={...state,magicPower:state.magicPower-(Number(combat.magic_cost)||20)};
 used.push(action);log(won?"win":"loss",used);
 if(won){
  const rewards=Array.isArray(config.reward_rupees)?config.reward_rupees:[Number(config.reward_rupees)||20];
  const reward=Number(rewards[Math.min(Math.max(0,Number(encounter.difficulty||1)-1),rewards.length-1)])||20;
  return {...state,rupees:(state.rupees||0)+reward,pendingEncounter:null,encounterHistory:history};
 }
 return {...state,location:"Link's House",world:"light",isFreeRoam:true,pendingEncounter:null,travelRoute:null,recovery:{destination:encounter.destination,progress:0},lostDays:(state.lostDays||0)+1,encounterHistory:history};
}
export {DARK_LOCATIONS};
