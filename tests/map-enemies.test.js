const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('owed enemies are map pins with count near Link, tap opens one',()=>{
 const map=read('js/world/world-map-nodes.js'),css=read('css/core/style.css');
 assert.match(map,/world-map-enemy-pin/);assert.match(map,/owedEnemyCount/);
 assert.match(map,/openNextQueuedEncounter/);assert.match(css,/world-map-enemy-count/);
});
test('no timed popup: spawn only on explicit open, yesterday owed remain',()=>{
 const travel=read('js/world/world-travel.js'),guide=read('docs/HOW_TO.md');
 assert.match(travel,/explicitOpen===true\?spawnQueuedEncounter/);
 assert.doesNotMatch(travel,/5\*60\*1000/);
 assert.match(travel,/processEncounterQueue\(null,true\)/);
 assert.match(guide,/πινέζα εχθρών/);assert.match(guide,/χθεσινές/);
});
