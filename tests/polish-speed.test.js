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
 assert.match(read('sw.js'),/20261227-chronicle-magic-one-reveal/);
 const html=read('index.html');
 assert.equal((html.match(/<script[^>]* defer src="\.\/js\//g)||[]).length,19); // scripts never block first paint
 assert.match(html,/rel="preload" as="fetch" href="\.\/data\/runtime\/quest_index_v2\.json"/);
 assert.match(html,/rel="preload" as="fetch" href="\.\/story\/a_link_to_the_past\.txt"/);
 assert.doesNotMatch(read('css/core/style.css'),/@import url\('https:\/\/fonts\.googleapis/); // no CSS import chain
 assert.match(html,/linkrunningtransparent\.gif"[^>]*loading="lazy" fetchpriority="low"/); // hidden map marker low
 assert.match(read('js/core/story-engine.js'),/loadBattleDataInBackground/); // battle data behind Chronicle
 assert.match(read('js/core/game-state.js'),/deferHiddenRenders/); // hidden categories render on open
 assert.match(read('sw.js'),/desktop\|pins\\\/|HOW_TO\|shop_catalog/); // non-Chronicle precache optional
});
