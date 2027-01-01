const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('all discussed: hidden startup, 2-3 map enemies, bottle contents, previous days',()=>{
 assert.match(read('sw.js'),/20270101-battle-options-chronicle/);
 assert.doesNotMatch(read('js/account/account-sync.js'),/Έλεγχος λογαριασμού Zelda/);
 assert.match(read('js/account/account-sync.js'),/τα βήματα έγιναν/);
 assert.match(read('js/account/account-sync.js'),/οι ενέργειες στην εφαρμογή Zelda δεν ολοκληρώθηκαν/);
 assert.match(read('js/world/world-travel.js'),/avatars\.slice\(0,3\)/);
 assert.match(read('js/world/world-map-nodes.js'),/\.slice\(0,3\)/);
 assert.match(read('js/inventory/quests-inventory.js'),/content\?content\.label:"Άδειο μπουκάλι"/);
 for(const f of ['js/core/story-engine.js','js/world/world-map-nodes.js','js/account/account-sync.js'])assert.doesNotMatch(read(f),/behavior:"smooth"/,f);
 assert.match(read('docs/HOW_TO.md'),/το πολύ 3 εχθροί/);
 assert.match(read('supabase/functions/zelda-account/index.ts'),/lte\("activity_date", today\)/);
});
