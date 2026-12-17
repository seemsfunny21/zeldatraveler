const json = async (path) => { const r=await fetch(path,{cache:"no-cache"}); if(!r.ok) throw new Error("Αποτυχία φόρτωσης "+path+" ("+r.status+")"); return r.json(); };
export async function loadGameData() {
  const [story,quests,map,shops,battles,items] = await Promise.all([
    json("./data/story-sections.json"),
    json("../data/runtime/quest_index_v2.json"),
    json("../data/runtime/world_map_nodes_v1.json"),
    json("../data/runtime/shop_catalog_v1.json"),
    json("../data/runtime/battle_system_v1.json"),
    json("../images/items/manifest.json")
  ]);
  if(story.chapters.length!==14 || story.sections.length!==71) throw new Error("Το story catalog δεν έχει 14 κεφάλαια και 71 ενότητες.");
  return {story,quests,map,shops,battles,items};
}
