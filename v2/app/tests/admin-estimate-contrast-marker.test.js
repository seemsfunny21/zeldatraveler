const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(process.cwd(),f),'utf8');
test('Link daily log is hidden from travelers and only in server-backed Admin panel',()=>{
 const html=read('index.html'),travelers=read('js/account/travelers.js'),edge=read('supabase/functions/zelda-account/index.ts');
 const travelersDialog=html.slice(html.indexOf('id="ztSettingsTravelersDialog"'),html.indexOf('id="ztSettingsAdminDialog"'));
 assert.doesNotMatch(travelersDialog,/linkAutopilotLog|ΑΥΤΟΝΟΜΗ ΗΜΕΡΗΣΙΑ/);
 assert.match(html,/id="ztSettingsAdminTile"[^>]*hidden/);
 assert.match(html,/id="ztSettingsAdminDialog"[\s\S]*id="linkAutopilotLog"/);
 assert.doesNotMatch(travelers,/renderAutopilot\(data\.linkAutopilot/);
 assert.match(travelers,/zeldaAdminLinkLog/);assert.match(travelers,/name!=="seemsfunny"/);
 assert.match(edge,/zeldaAdminLinkLog/);assert.match(edge,/normalizedName[\s\S]*seemsfunny/);
 assert.match(edge,/return reply\(\{ ok: true, travelers \}\);/);
 assert.doesNotMatch(edge,/return reply\(\{ ok: true, travelers, linkAutopilot \}\);/);
 assert.match(edge,/zelda_link_autopilot_runs[\s\S]*limit\(7\)/);
});
test('step estimate explains scenarios in plain Greek without a math formula',()=>{
 const html=read('index.html'),js=read('js/inventory/quests-inventory.js');
 assert.match(html,/Τι σημαίνουν αυτά με απλά λόγια/);
 assert.match(html,/Δεν είναι υποχρέωση/);assert.match(html,/δεν σου ζητείται να περπατήσεις το ίδιο πράγμα δύο φορές/i);
 assert.doesNotMatch(html,/Απομένουν =|side quests \+ 100/);
 assert.doesNotMatch(js,/Απομένουν =|bonus που δεν καλύπτονται/);
 assert.match(js,/αν συνεχίσεις με τον ρυθμό που έχεις τώρα/);
 assert.match(js,/όλες τις προαιρετικές αποστολές και να πάρεις όλα τα καθημερινά bonus/);
});
test('interactive day and party text stays cream on style01 in reader themes',()=>{
 const css=read('css/theme/style-01-system.css');
 assert.match(css,/\.interactive-day-panel\.style-01 :is\(p,li,small,span,strong,b,label,div\),[\s\S]*?color:#fff6df!important/);
 assert.match(css,/\.interactive-day-panel\.style-01 button:disabled\{[^}]*color:#e6cfa3!important[^}]*opacity:1!important/);
 assert.match(css,/\.interactive-day-panel\.style-01 :is\(h3,h4,h5\)\{color:#ffd966!important\}/);
});
test('battle history unknown details never become fake zeroes or duplicate #1',()=>{
 const state=read('js/core/game-state.js'),travel=read('js/world/world-travel.js');
 assert.match(state,/value===null\|\|value===undefined/);
 assert.match(state,/typeof value==="string"&&!value\.trim\(\)/);
 assert.match(state,/chance=finiteInt\(entry\.chance,1,100\)/);
 assert.match(state,/maxHearts=finiteInt\(entry\.maxHearts,1,20\)/);
 assert.match(state,/impossibleZeroBundle/);assert.match(state,/later duplicates unknown/);
 assert.match(travel,/Παλαιότερη εγγραφή χωρίς αναλυτικά στοιχεία/);
 assert.match(travel,/sequenceValue>0/);
});
test('Link marker is a large bright medallion above fog anchors travelers and fairy',()=>{
 const css=read('css/core/style.css'),nodes=read('js/world/world-map-nodes.js'),desktop=read('desktop/style.css'),app=read('desktop/app.js');
 assert.match(css,/#mapViewport \.world-map-fog\{z-index:7!important\}/);
 assert.match(css,/#mapViewport \.world-map-anchors\{z-index:8!important\}/);
 assert.match(css,/#mapViewport #travelerMarkers\{[^}]*z-index:9/);
 assert.match(css,/#mapViewport \.interactive-fairy\{z-index:10!important\}/);
 assert.match(css,/#mapViewport \.link-marker:not\(\[hidden\]\)\{[^}]*z-index:60!important/);
 assert.match(css,/\.link-marker-sprite\{[^}]*width:60px!important;height:60px!important[^}]*border:3px solid #ffe066!important/);
 assert.match(nodes,/root\.appendChild\(marker\)/);
 assert.match(desktop,/\.map-marker\{z-index:60!important/);
 assert.match(desktop,/\.map-marker img\{width:64px;height:64px[^}]*border:3px solid #ffe066/);
 assert.match(app,/marker\.parentElement\.appendChild\(marker\)/);
});
