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
export function bossSuccessChance({hearts=3,target=3,fairies=0,firstTwo=false,missingPenalty=0}={}) {
 if(firstTwo)return 85;
 const base=90;
 return Math.max(10,Math.min(95,base-Math.max(0,target-hearts)*3-Math.max(0,missingPenalty)+Math.max(0,fairies)*5));
}
export function resolveBossBattle(state,boss,{useFairy=false,requiredItems=[],roll=Math.random()}={}) {
 if(!boss?.id)throw new Error("Άγνωστος αρχηγός.");
 const required=[...new Set([...requiredBossItems(boss),...requiredItems])];
 const missing=required.filter(item=>!(state.unlockedItems||[]).includes(item));
 if(missing.length)throw new Error("Λείπουν απαραίτητα αντικείμενα: "+missing.join(", "));
 const fairies=useFairy&&state.unlockedItems.includes("Fairy")?1:0;
 if(useFairy&&!fairies)throw new Error("Δεν υπάρχει διαθέσιμη Νεράιδα.");
 const missingPenalty=(boss.helpful_items||[]).filter(x=>!x.required&&!hasRequirement(state,x.id)).reduce((sum,x)=>sum+Math.max(0,Number(x.penalty)||0),0);
 const chance=bossSuccessChance({hearts:state.hearts,target:boss.heart_target||3,fairies,firstTwo:Number(boss.chapter)<=2,missingPenalty});
 const win=Math.max(0,Math.min(0.999999,Number(roll)||0))<chance/100;
 const events=win?[...(state.completedStoryEvents||[]),"boss_"+boss.id+"_defeated"]:state.completedStoryEvents||[];
 if(win&&boss.id==="agahnim_1")events.push("agahnim_first_defeated");
 const next={...state,hearts:win?state.hearts:Math.max(0,state.hearts-1),unlockedItems:useFairy?state.unlockedItems.filter(x=>x!=="Fairy"):state.unlockedItems,completedStoryEvents:[...new Set(events)]};
 next.battleLog=[...(state.battleLog||[]),{bossId:boss.id,win,chance,at:new Date().toISOString()}];
 if(win)next.defeatedBosses=[...new Set([...state.defeatedBosses,boss.id])];
 else if(next.hearts===0){next.hearts=3;next.location="Link's House";next.recovery={type:"death",fromBoss:boss.id,at:new Date().toISOString()};}
 return next;
}
