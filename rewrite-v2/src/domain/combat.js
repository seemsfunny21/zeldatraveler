const ITEM_BY_BOSS_REQUIREMENT = {
 bow:["Bow"],magic_hammer:["Magic Hammer"],hookshot:["Hookshot"],fire_rod:["Fire Rod"],ice_rod:["Ice Rod"],
 ice_palace_big_key:["Ice Palace Big Key"],turtle_rock_big_key:["Turtle Rock Big Key"],
 ganons_tower_big_key:["Ganon's Tower Big Key"],silver_arrows:["Silver Arrows"],
 sword_upgrade:["Master Sword","Tempered Sword","Golden Sword"]
};
export function requiredBossItems(boss) {
 return [...new Set((boss?.helpful_items||[]).filter(x=>x.required).flatMap(x=>ITEM_BY_BOSS_REQUIREMENT[x.id]||[x.name]))];
}
function hasRequirement(state,id) {
 const names=ITEM_BY_BOSS_REQUIREMENT[id]||[];
 return names.some(name=>(state.unlockedItems||[]).includes(name));
}
function equipmentBonus(state) {
 let bonus=0;
 if(state.unlockedItems.includes("Golden Sword"))bonus+=6;
 else if(state.unlockedItems.includes("Tempered Sword"))bonus+=4;
 else if(state.unlockedItems.includes("Master Sword"))bonus+=2;
 if(state.unlockedItems.includes("Red Mail"))bonus+=4;
 else if(state.unlockedItems.includes("Blue Mail"))bonus+=2;
 if(state.unlockedItems.includes("Mirror Shield"))bonus+=2;
 else if(state.unlockedItems.includes("Red Shield"))bonus+=1;
 if(state.unlockedItems.includes("Magic Cape"))bonus+=2;
 return bonus;
}
export function bossSuccessChance({hearts=3,target=3,fairies=0,firstTwo=false,missingPenalty=0,equipment=0,rules={}}={}) {
 const base=firstTwo?Number(rules.intro_boss_base_probability||85):Number(rules.fully_prepared_base_probability||90);
 const heartPenalty=firstTwo?0:Math.max(0,target-hearts)*Number(rules.missing_heart_penalty_points||3);
 const fairyBonus=Math.max(0,fairies)*Number(rules.fairy_bonus_points_each||5);
 return Math.max(Number(rules.minimum_probability||10),Math.min(Number(rules.maximum_probability||95),Math.round(base-heartPenalty-Math.max(0,missingPenalty)+fairyBonus+Math.max(0,equipment))));
}
export function resolveBossBattle(state,boss,{useFairy=false,requiredItems=[],rules={},roll=Math.random()}={}) {
 if(!boss?.id)throw new Error("Άγνωστος αρχηγός.");
 const required=[...new Set([...requiredBossItems(boss),...requiredItems])];
 const missing=required.filter(item=>!(state.unlockedItems||[]).includes(item));
 if(missing.length)throw new Error("Λείπουν απαραίτητα αντικείμενα: "+missing.join(", "));
 const fairies=useFairy?Math.min(1,Number(state.fairies)||0):0;
 if(useFairy&&!fairies)throw new Error("Δεν υπάρχει διαθέσιμη Νεράιδα.");
 const missingPenalty=(boss.helpful_items||[]).filter(x=>!x.required&&!hasRequirement(state,x.id)).reduce((sum,x)=>sum+Math.max(0,Number(x.penalty)||0),0);
 const chance=bossSuccessChance({hearts:state.hearts,target:boss.heart_target||3,fairies,firstTwo:(state.defeatedBosses||[]).length<Number(rules.intro_bosses_count||2),missingPenalty,equipment:equipmentBonus(state),rules});
 const win=Math.max(0,Math.min(0.999999,Number(roll)||0))<chance/100;
 const events=win?[...(state.completedStoryEvents||[]),"boss_"+boss.id+"_defeated",...(boss.progressionEvents||[])]:state.completedStoryEvents||[];
 if(win&&boss.id==="agahnim_1")events.push("agahnim_first_defeated");
 if(win&&boss.id==="ganon")events.push("silver_arrows_final_hit");
 const next={...state,hearts:state.hearts,fairies:useFairy?Math.max(0,(state.fairies||0)-1):(state.fairies||0),completedStoryEvents:[...new Set(events)]};
 next.battleLog=[...(state.battleLog||[]),{bossId:boss.id,win,chance,at:new Date().toISOString()}].slice(-200);
 if(win){next.defeatedBosses=[...new Set([...(state.defeatedBosses||[]),boss.id])];next.recovery=null;next.retryFromHome=false;delete next.retryBossId;delete next.retryChapter;}
 else {const destination=state.location||boss.location||"Hyrule Castle";next.location="Link's House";next.world="light";next.isFreeRoam=true;next.sectionProgress=0;next.lostDays=(state.lostDays||0)+1;next.recovery={type:"boss-death",fromBoss:boss.id,destination,progress:0,at:new Date().toISOString()};next.retryFromHome=true;next.retryBossId=boss.id;next.retryChapter=boss.chapter;}
 return next;
}
