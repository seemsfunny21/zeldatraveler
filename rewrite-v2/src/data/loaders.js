const json = async (path) => { const r=await fetch(path,{cache:"no-cache"}); if(!r.ok) throw new Error("Αποτυχία φόρτωσης "+path+" ("+r.status+")"); return r.json(); };
export async function loadGameData() {
  const [story,metadata,followups,quests,map,shops,battles,travel,items] = await Promise.all([
    json("./data/story-sections.json"),
    json("./data/story-metadata.json"),
    json("./data/choice-followups.json"),
    json("../data/runtime/quest_index_v2.json"),
    json("../data/runtime/world_map_nodes_v1.json"),
    json("../data/runtime/shop_catalog_v1.json"),
    json("../data/runtime/battle_system_v1.json"),
    json("../data/runtime/travel_encounters_v1.json"),
    json("../images/items/manifest.json")
  ]);
  if(story.chapters.length!==14 || story.sections.length!==71) throw new Error("Το story catalog δεν έχει 14 κεφάλαια και 71 ενότητες.");
  for (const section of story.sections) {
    section.rewards = metadata.rewardsBySection[section.id] || [];
    section.events = metadata.eventsBySection[section.id] || [];
    const chapterSections = story.sections.filter(x=>x.chapter===section.chapter);
    if (chapterSections.at(-1)?.id===section.id) section.bossIds = metadata.bossesByChapter[String(section.chapter)] || [];
    section.choices = section.choices.map(choice=>{
      const sideQuest=metadata.sideQuestChoices[section.id+":"+choice.number];
      return sideQuest ? {...choice,sideQuest:{...sideQuest,id:"story_sidequest_"+section.id.replace(".","_")+"_"+choice.number,name:choice.text,step_target:2000,rewards:sideQuest.rewards||[],...sideQuest}} : choice;
    });
  }
  for(const boss of battles.bosses) boss.progressionEvents=metadata.eventsByBoss[boss.id]||[];
  return {story,metadata,followups,quests,map,shops,battles,travel,items};
}
