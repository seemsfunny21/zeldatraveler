const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');

test('battle card is horizontal three columns, never stacked in portrait',()=>{
 const css=read('css/core/style.css');
 const block=css.slice(css.indexOf('Horizontal battle card'));
 assert.match(block,/\.battle-card-body\.battle-landscape,\.boss-battle-landscape\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1\.15fr\) minmax\(0,\.85fr\)/);
 // final portrait override keeps three columns and removes the rotate prompt
 assert.match(css,/Final compact horizontal battle layout/);
 assert.match(css,/\.battle-rotate-prompt\{display:none!important\}/);
 assert.match(css,/grid-template-columns:minmax\(0,\.82fr\) minmax\(0,1\.12fr\) minmax\(0,\.96fr\)/);
 assert.doesNotMatch(block,/grid-template-columns:1fr[;}]|grid-template-columns:1fr\)/);
});

test('enemy left, info center, Link right with hearts above and items below',()=>{
 const html=read('index.html');
 const card=html.slice(html.indexOf('id="travelEncounterCard"'),html.indexOf('id="travelEncounterContinueBtn"'));
 const enemy=card.indexOf('battle-enemy-img'),info=card.indexOf('battle-card-info'),link=card.indexOf('battle-link-side');
 assert.ok(enemy>-1&&enemy<info&&info<link,'enemy < info < Link');
 const hearts=card.indexOf('id="travelEncounterHearts"'),img=card.indexOf('battle-link-img'),tray=card.indexOf('battle-item-tray');
 assert.ok(hearts>-1&&hearts<img&&img<tray,'hearts above Link image, items below');
 for(const id of ['travelBoomerangBtn','travelBombBtn','travelArrowBtn','travelBeeBtn','travelGoldenBeeBtn','travelMagicBtn','travelFairyBtn']){
  assert.ok(card.indexOf('id="'+id+'"')>tray,id+' in tray under Link');
 }
 // attack/retreat stay in the center info column
 assert.ok(card.indexOf('id="travelFightBtn"')>info&&card.indexOf('id="travelFightBtn"')<link);
 assert.ok(card.indexOf('id="travelRetreatBtn"')>info&&card.indexOf('id="travelRetreatBtn"')<link);
});

test('usable items start dimmed and light up when selected',()=>{
 const css=read('css/core/style.css');
 const block=css.slice(css.indexOf('Horizontal battle card'));
 assert.match(block,/\.battle-item-tray \.battle-item-btn\{[^}]*opacity:\.45;filter:saturate\(\.35\) brightness\(\.75\)/);
 assert.match(block,/\.battle-item-tray \.battle-item-btn\.is-selected\{opacity:1;filter:brightness\(1\.35\)[^}]*box-shadow:0 0 18px/);
 const js=read('js/world/world-travel.js');
 assert.match(js,/classList\.toggle\("is-selected",selectedBattleItems\.has\(action\)\)/);
 assert.match(js,/aria-pressed/);
});

test('displayed win chance follows selected items immediately',()=>{
 const js=read('js/world/world-travel.js');
 for(const item of ['boomerang','bomb','arrow','bee','magic','goldenbee','fairy']){
  assert.match(js,new RegExp('selectedBattleItems\\.has\\("'+item+'"\\)'),item);
 }
 assert.match(js,/demoChance=selectedBattleItems\.has\("goldenbee"\)\?100:/);
 assert.match(js,/setText\("travelEncounterChance",demoChance\+"%"\)/);
 // toggle re-renders, so the center probability updates on tap
 assert.match(js,/function toggleBattleItem\(action\)\{[\s\S]*?render\(\);\n \}/);
});

test('boss battle panel and popup use the same horizontal layout',()=>{
 const html=read('index.html');
 const panel=html.slice(html.indexOf('id="bossPanel"'),html.indexOf('id="stepGate"'));
 assert.match(panel,/boss-battle-landscape battle-landscape/);
 const art=panel.indexOf('id="bossArt"'),info=panel.indexOf('boss-battle-info'),link=panel.indexOf('battle-link-side');
 assert.ok(art>-1&&art<info&&info<link,'boss < info < Link');
 assert.ok(panel.indexOf('id="bossHearts"')<panel.indexOf('battle-link-img'));
 assert.ok(panel.indexOf('id="bossFairyItemBtn"')>panel.indexOf('battle-link-img'));
 const popup=html.slice(html.indexOf('id="bossEncounterPopup"'));
 assert.ok(popup.indexOf('id="bossPopupHearts"')<popup.indexOf('battle-link-img'));
 assert.ok(popup.indexOf('id="bossPopupFairyBtn"')>popup.indexOf('battle-link-img'));
 const js=read('js/core/story-engine.js');
 assert.match(js,/bossFairyItemBtn","bossPopupFairyBtn/);
 assert.match(js,/classList\.toggle\("is-selected",useFairy\)/);
 assert.doesNotMatch(js,/bossHeartSummary"\)\.textContent=battleState\.hearts\+" \/ "/);
});

test('battle removed from admin, faithful design in real battles',()=>{
 const html=read('index.html');
 const panel=html.slice(html.indexOf('id="adminDemoPanel"'),html.indexOf('</main>'));
 assert.doesNotMatch(panel,/data-admin-window="(enemy-battle|boss-battle|missions-boss)"/);
 assert.doesNotMatch(read('js/interface/admin-demo.js'),/data-admin-battle-chance/);
 const css=read('css/core/style.css');
 assert.match(css,/Πραγματική μάχη παντού/);
 assert.equal((html.match(/images\/link-battle\.svg/g)||[]).length,3);
});
