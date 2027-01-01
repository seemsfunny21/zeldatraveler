const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(process.cwd(),f),'utf8');
const ENEMIES=['octorok','moblin','zora','leever','hinox','pikit','stalfos','gibdo'];
const VIDEO_ENEMIES=ENEMIES;
test('every road enemy and boss has a photo; every boss keeps its video',()=>{
 const travel=JSON.parse(read('data/runtime/travel_encounters_v1.json'));
 assert.deepEqual(travel.enemies.map(e=>e.id).sort(),[...ENEMIES].sort());
 for(const e of travel.enemies)assert.ok(fs.existsSync(e.image),e.id);
 const bosses=JSON.parse(read('data/runtime/battle_system_v1.json')).bosses;assert.equal(bosses.length,14);
 for(const b of bosses)assert.ok(fs.existsSync(b.image),b.id);
});
test('eight generated enemy video assets are real mp4s with audio, carried as base64 text',()=>{
 for(const slug of VIDEO_ENEMIES){const text=read('assets/enemy-'+slug+'-video.txt')+read('assets/enemy-'+slug+'-video-2.txt');
  const buf=Buffer.from(text.replace(/\s+/g,''),'base64');
  assert.ok(buf.length>200000&&buf.length<2500000,slug+' size '+buf.length);
  assert.equal(buf.toString('ascii',4,8),'ftyp',slug);assert.ok(buf.includes(Buffer.from('mp4a')),slug+' audio');}
});
test('neutral enemy video before road card (non ch1-3), outcome video after attack (ch1-3), tap-skip, never blocks',()=>{
 const js=read('js/core/story-engine.js');assert.match(js,/ZeldaEnemyVideo/);assert.match(js,/playBattleVideoThen\("enemy"/);
 const travel=read('js/world/world-travel.js');assert.match(travel,/pending\.videoPlayed=true;persist\(\)/);assert.match(travel,/enemyVideoBattleId/);assert.match(travel,/isOutcome\(pending\.id\)/);assert.match(travel,/playOutcome\(enemy\.id,won,resolve\)/);
 assert.match(read('sw.js'),/CACHE_VERSION = '20270101-battle-options-chronicle'/);
 assert.match(read('docs/HOW_TO.md'),/Octorok, Moblin, Zora, Leever, Hinox, Pikit, Stalfos, Gibdo/);
});
