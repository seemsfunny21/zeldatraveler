const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(process.cwd(),f),'utf8');
test('every road enemy and boss has a photo; only bosses have videos',()=>{
 const travel=JSON.parse(read('data/runtime/travel_encounters_v1.json'));
 assert.deepEqual(travel.enemies.map(e=>e.id).sort(),['gibdo','hinox','leever','moblin','octorok','pikit','stalfos','zora']);
 for(const e of travel.enemies)assert.ok(fs.existsSync(e.image),e.id+' photo');
 const bosses=JSON.parse(read('data/runtime/battle_system_v1.json')).bosses;assert.equal(bosses.length,14);
 for(const b of bosses)assert.ok(fs.existsSync(b.image),b.id+' photo');
 const assets=fs.readdirSync('assets');
 assert.equal(assets.filter(f=>f.startsWith('enemy-')&&f.includes('-video')).length,0,'no road enemy videos');
 assert.equal(assets.filter(f=>f.startsWith('boss-')&&f.includes('-video')).length,28,'14 boss videos in two parts');
});
test('road battles open the card directly, boss video wiring untouched',()=>{
 assert.doesNotMatch(read('js/core/story-engine.js'),/ZeldaEnemyVideo|ENEMY_VIDEO_FILES/);
 assert.doesNotMatch(read('js/world/world-travel.js'),/ZeldaEnemyVideo|enemyVideoBattleId/);
 assert.match(read('js/core/story-engine.js'),/playBossVideoThen/);
 assert.match(read('sw.js'),/CACHE_VERSION = '20261231-lapis-daily-check'/);
 assert.match(read('docs/HOW_TO.md'),/Οι εχθροί δρόμου έχουν φωτογραφία· βίντεο έχουν μόνο οι αρχηγοί/);
});
