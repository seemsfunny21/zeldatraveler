const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.join(__dirname,'..');const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('side quest rupees deducted only after travel completion check',()=>{
  const js=read('js/inventory/quests-inventory.js');
  const travel=js.indexOf('if(Number(travelState.progress||0)<Number(travelState.required');
  const deduct=js.indexOf('if(rupeeCost)battleState.rupees=Math.max(0,(Number(battleState.rupees)||0)-rupeeCost);');
  assert.ok(travel>0&&deduct>travel);
});
test('boss cannot be refought on death-lost day',()=>{
  assert.match(read('js/core/story-engine.js'),/isDeathLostDay\(zeldaLocalDate\(\)\)/);
});
test('account step sync discards late response after account switch and dedups dates',()=>{
  const js=read('js/account/account-sync.js');
  assert.match(js,/syncPlayerId/);assert.match(js,/getZeldaPlayerToken\(\)!==playerToken/);
  assert.match(js,/const byDate=new Map\(\)/);assert.match(js,/zeldaAccountSubmitBusy/);
});
test('storage failure warns instead of silent loss; widget dedup ignores timestamp',()=>{
  const js=read('js/core/activity-steps.js');
  assert.match(js,/__zeldaStorageWriteFailed/);assert.match(js,/dedupKey=JSON\.stringify\(\{\.\.\.payload,updatedAt:""\}\)/);
});
test('service worker core precache must succeed before skipWaiting',()=>{
  const sw=read('sw.js');assert.match(sw,/Promise\.all\(CORE\.map/);assert.match(sw,/allSettled\(OPTIONAL/);
});
test('health action is read-only and exposes no player data',()=>{
  const ts=read('supabase/functions/zelda-account/index.ts');
  assert.match(ts,/zeldaHealth/);assert.match(ts,/run_date,status,attempt_count,error_code,finished_at/);
  assert.doesNotMatch(ts,/zeldaHealth[\s\S]{0,600}display_name/);
});
test('story/missions/items/map data integrity',()=>{
  const story=read('story/a_link_to_the_past.txt');
  const sections=[...story.matchAll(/^#{1,3}\s+(\d+)\.(\d+)\b/gm)].map(m=>m[1]+'.'+m[2]);
  if(sections.length)assert.equal(new Set(sections).size,sections.length,'duplicate story sections');
  for(const f of ['data/runtime/quest_index_v2.json','data/runtime/battle_system_v1.json','data/runtime/shop_catalog_v1.json','data/runtime/world_map_nodes_v1.json','data/runtime/travel_encounters_v1.json']){
    const data=JSON.parse(read(f));assert.ok(data&&typeof data==='object',f);
  }
  const nodes=JSON.parse(read('data/runtime/world_map_nodes_v1.json'));
  const list=Array.isArray(nodes)?nodes:(nodes.nodes||nodes.regions||[]);
  if(list.length){const names=list.map(n=>(n.world||'')+':'+(n.name||n.id)).filter(Boolean);assert.equal(new Set(names).size,names.length,'duplicate map nodes');}
});
