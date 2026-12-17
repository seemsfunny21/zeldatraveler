const ITEM_EVENTS = {
 "Lamp":["lamp_obtained"],"Fighter's Sword":["fighter_sword_obtained"],"Fighter's Shield":["fighter_shield_obtained"],
 "Boomerang":["boomerang_obtained"],"Bow":["bow_obtained"],"Big Key":["big_key_obtained"],"Pendant of Courage":["pendant_of_courage_obtained"],
 "Book of Mudora":["book_of_mudora_used"],"Power Glove":["power_glove_obtained"],"Pendant of Power":["pendant_of_power_obtained"],
 "Moon Pearl":["moon_pearl_obtained"],"Pendant of Wisdom":["pendant_of_wisdom_obtained"],"Master Sword":["master_sword_obtained"],
 "Magic Hammer":["magic_hammer_obtained"],"Hookshot":["hookshot_obtained"],"Fire Rod":["fire_rod_obtained"],
 "Titan's Mitt":["titans_mitt_obtained"],"Blue Mail":["blue_mail_obtained"],"Cane of Somaria":["cane_of_somaria_obtained"],
 "Mirror Shield":["mirror_shield_obtained"],"Ice Palace Big Key":["ice_palace_big_key_obtained"],
 "Turtle Rock Big Key":["turtle_rock_big_key_obtained"],"Ganon's Tower Big Key":["ganons_tower_big_key_obtained"]
};
export function grantStoryRewards(state,section) {
 let next={...state,unlockedItems:[...state.unlockedItems],completedStoryEvents:[...state.completedStoryEvents]};
 for(const reward of section.rewards||[]){
  const value=String(reward||"").trim();
  const money=value.match(/^Rupees\s+(\d+)$/i);
  if(money){next.rupees+=Number(money[1]);continue;}
  if(value==="Heart Container"){next.maxHearts+=1;next.hearts=Math.min(next.maxHearts,next.hearts+1);continue;}
  if(value==="Zelda rescued"){next.completedStoryEvents=[...new Set([...next.completedStoryEvents,"zelda_rescued","zelda_delivered_to_sanctuary"])];continue;}
  if(value==="Seventh Maiden rescued"){next.completedStoryEvents=[...new Set([...next.completedStoryEvents,"seventh_maiden_rescued","maiden_7_rescued"])];continue;}
  if(value==="Dark World unlocked"){next.world="dark";next.completedStoryEvents=[...new Set([...next.completedStoryEvents,"dark_world_unlocked"])];continue;}
  if(value==="The End"){next.completedStoryEvents=[...new Set([...next.completedStoryEvents,"triforce_reached"])];continue;}
  const crystal=value.match(/^Crystal (\d+)$/);
  if(crystal){next.unlockedItems=[...new Set([...next.unlockedItems,value])];next.completedStoryEvents=[...new Set([...next.completedStoryEvents,"crystal_"+crystal[1]+"_obtained"])];continue;}
  next.unlockedItems=[...new Set([...next.unlockedItems,value])];
  next.completedStoryEvents=[...new Set([...next.completedStoryEvents,...(ITEM_EVENTS[value]||[])])];
 }
 next.completedStoryEvents=[...new Set([...next.completedStoryEvents,...(section.events||[]),"section_"+section.id.replace(".","_")+"_completed"])];
 return next;
}
export function completeStoryChapter(state,chapterQuest) {
 const required=Array.isArray(chapterQuest?.required_events)?chapterQuest.required_events:[];
 const missing=required.filter(event=>!(state.completedStoryEvents||[]).includes(event));
 if(missing.length)throw new Error("Εκκρεμούν γεγονότα κεφαλαίου: "+missing.join(", "));
 const events=Array.isArray(chapterQuest?.completion_events)?chapterQuest.completion_events:[];
 return {...state,completedChapters:[...new Set([...state.completedChapters,Number(chapterQuest.chapter)])],completedStoryEvents:[...new Set([...state.completedStoryEvents,...events])]};
}
