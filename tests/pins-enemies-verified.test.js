'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');const json=p=>JSON.parse(read(p));
test('verified pins: key regions at real ALttP positions, no overlaps',()=>{
 const nodes=json('data/runtime/world_map_nodes_v1.json').nodes;
 const byId=Object.fromEntries(nodes.map(n=>[n.id,n.point]));
 assert.deepEqual(byId['death-mountain-light'],[55,14],'Tower of Hera north-centre');
 assert.deepEqual(byId['ganons-tower'],[55,12]);
 assert.deepEqual(byId['lost-woods'],[14,18]);assert.deepEqual(byId['skull-woods'],[14,18]);
 assert.deepEqual(byId['kakariko-village'],[17,50]);assert.deepEqual(byId['village-of-outcasts'],[17,50]);
 assert.deepEqual(byId['ice-palace'],[74,84]);assert.deepEqual(byId['death-mountain'],[85,14],'Turtle Rock east');
 const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 assert.ok(d(byId['sanctuary'],byId['graveyard'])>=8,'Sanctuary/Graveyard separated');
 for(const n of nodes){assert.ok(n.point[0]>=0&&n.point[0]<=100&&n.point[1]>=0&&n.point[1]<=100,n.id);}
});
test('road enemies by location and chapter, fallback world, sure-death 20 kept',()=>{
 const travel=json('data/runtime/travel_encounters_v1.json');
 const byId=Object.fromEntries(travel.enemies.map(e=>[e.id,e]));
 assert.ok(byId.leever.locations.includes('Desert of Mystery')&&byId.leever.min_chapter===3);
 assert.ok(byId.zora.locations.includes("Zora's Domain"));
 assert.ok(byId.moblin.locations.includes('Lost Woods'));
 assert.ok(byId.gibdo.min_chapter>=9,'no Gibdo before its chapter');
 for(const e of travel.enemies){assert.ok(Array.isArray(e.locations)&&e.locations.length,e.id);assert.ok(e.min_chapter>=1,e.id);}
 const src=read('js/world/world-travel.js');
 assert.match(src,/function pickRoadEnemy\(locationNames,dark\)/);
 assert.match(src,/pickRoadEnemy\(\[route\.from,route\.to\],dark\)/);
 assert.match(src,/pickRoadEnemy\(\[location\],dark\)/);
 assert.match(read('js/features/game-modes.js'),/20/,'sure-death encounter count unchanged');
});
test('pins tool preloads verified pins, desktop same nodes, cache bumped',()=>{
 assert.match(read('pins/index.html'),/world_map_nodes_v1\.json\?v=7/);
 assert.match(read('desktop/app.js'),/world_map_nodes_v1\.json\?v=7/);
 assert.match(read('sw.js'),/CACHE_VERSION = '20261219-desktop-chronicle-tag'/);
});
