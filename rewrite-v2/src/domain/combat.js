export function bossSuccessChance({hearts=3,target=3,fairies=0,prepared=true,firstTwo=false}={}) {
  if (firstTwo) return 85;
  const base = prepared ? 90 : 70;
  return Math.max(10,Math.min(95,base-Math.max(0,target-hearts)*3+Math.max(0,fairies)*5));
}
export function resolveBossBattle(state, boss, {useFairy=false,requiredItems=[],roll=Math.random()}={}) {
  if (!boss?.id) throw new Error("Άγνωστος αρχηγός.");
  const required = [...new Set([...requiredItems,...(boss.helpful_items||[]).filter(x=>x.required).map(x=>x.name)])];
  const missing = required.filter(item=>!state.unlockedItems.includes(item));
  if (missing.length) throw new Error("Λείπουν απαραίτητα αντικείμενα: "+missing.join(", "));
  const fairies = useFairy ? Math.min(1,state.unlockedItems.filter(x=>x==="Fairy").length) : 0;
  if (useFairy && !fairies) throw new Error("Δεν υπάρχει διαθέσιμη Νεράιδα.");
  const chance = bossSuccessChance({hearts:state.hearts,target:boss.heart_target||3,fairies,prepared:true,firstTwo:Number(boss.chapter)<=2});
  const win = Math.max(0,Math.min(0.999999,Number(roll)||0)) < chance/100;
  const next = {...state,hearts:win?state.hearts:Math.max(0,state.hearts-1),unlockedItems:useFairy?state.unlockedItems.filter(x=>x!=="Fairy"):state.unlockedItems};
  next.battleLog=[...(state.battleLog||[]),{bossId:boss.id,win,chance,at:new Date().toISOString()}];
  if(win) next.defeatedBosses=[...new Set([...state.defeatedBosses,boss.id])];
  else if(next.hearts===0) { next.hearts=3; next.location="Link's House"; }
  return next;
}
