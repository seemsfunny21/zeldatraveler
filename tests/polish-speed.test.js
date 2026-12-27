const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('polish: hidden page does no periodic sync, desktop renders active view only',()=>{
 assert.match(read('js/inventory/quests-inventory.js'),/setInterval\(\(\)=>\{\s*if\(document\.visibilityState==="hidden"\)return;/);
 const desktop=read('desktop/app.js');
 assert.match(desktop,/function renderActiveView/);
 assert.doesNotMatch(desktop,/renderChronicle\(\); renderMap\(\); renderItems/);
 assert.match(desktop,/dataset\.bound/);
 assert.match(read('index.html'),/rel="preconnect" href="https:\/\/zrbmsziipzabnniqcpav\.supabase\.co"/);
 assert.match(read('index.html'),/id="bossVideo"[^>]*preload="none"/);
 assert.match(read('sw.js'),/20261227-chronicle-magic-3-paragraphs/);
});
