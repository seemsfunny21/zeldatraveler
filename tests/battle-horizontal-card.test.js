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
 // attack/retreat are in a separate full-width row after the three panels
 const actions=card.indexOf('class="battle-main-actions"');
 assert.ok(actions>link,'action row follows enemy, info and Link columns');
 assert.ok(card.indexOf('id="travelFightBtn"')>actions);
 assert.ok(card.indexOf('id="travelRetreatBtn"')>actions);
});

test('usable items start dimmed and light up when selected',()=>{
 const css=read('css/core/style.css');
 const block=css.slice(css.indexOf('Horizontal battle card'));
 assert.match(block,/\.battle-item-tray \.battle-item-btn\{[^}]*opacity:\.45;filter:saturate\(\.35\) brightness\(\.75\)/);
 assert.match(block,/\.battle-item-tray \.battle-item-btn\.is-selected\{opacity:1;filter:brightness\(1\.35\)[^}]*box-shadow:0 0 18px/);
 const js=read('js/world/world-travel.js');
 assert.match(js,/classList\.toggle\("is-selected",selected\)/);
 assert.match(js,/aria-pressed/);
});

test('displayed win chance follows selected items immediately',()=>{
 const js=read('js/world/world-travel.js');
 for(const item of ['boomerang','bomb','arrow','bee','magic','goldenbee','fairy']){
  assert.match(js,new RegExp(`selected\\.has\\("${item}"\\)|selectedBattleItems\\.has\\("${item}"\\)`),item);
 }
 assert.match(js,/if\(selected\.has\("goldenbee"\)\)chance\+=Number\(config\.combat\.goldenbee_bonus\)\|\|30/);
 assert.match(js,/Math\.min\(95,/);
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
 assert.match(js,/bossHeartSummary"\)\.textContent=battleState\.hearts\+" \/ "/,'heart summary is text only, hearts show once above Link');
});

test('battle removed from admin, faithful design in real battles',()=>{
 const html=read('index.html');
 const panel=html.slice(html.indexOf('id="adminDemoPanel"'),html.indexOf('</main>'));
 assert.doesNotMatch(panel,/data-admin-window="(enemy-battle|boss-battle|missions-boss)"/);
 assert.doesNotMatch(read('js/interface/admin-demo.js'),/data-admin-battle-chance/);
 const css=read('css/core/style.css');
 assert.match(css,/Πραγματική μάχη παντού/);
 assert.equal((html.match(/images\/link-battle\.svg/g)||[]).length,4); // travel + boss popup + boss panel + admin demo battle
});

test('real battles show current hearts and only owned items with live quantities',()=>{
 const travel=read('js/world/world-travel.js');
 // hearts: current full + unlocked-but-lost empty, from live battleState
 assert.match(travel,/travelEncounterHearts[\s\S]*battleState\.hearts[\s\S]*battleState\.maxHearts/);
 // enemy item buttons hidden unless owned/usable, labels carry live quantities
 assert.match(travel,/btn\.hidden=btn\.disabled/);
 for(const q of ['battleState.bombs','battleState.arrows','battleState.bees','battleState.goldenBees','battleState.fairies','battleState.magicPower']){
  assert.ok(travel.includes('"×"+Number('+q+'||0)')||travel.includes('Number('+q+'||0)'),q+' quantity');
 }
 assert.match(travel,/Βέλη ×/);
 const story=read('js/core/story-engine.js');
 // boss hearts current/max live in panel and popup
 assert.match(story,/bossHearts[\s\S]*battleState\.hearts/);
 assert.match(story,/bossPopupHearts[\s\S]*battleState\.maxHearts/);
 // owned-only chips with quantities, refreshed every render (not first open only)
 assert.match(story,/function ownedBattleItemChips/);
 assert.match(story,/Βόμβες ×/);assert.match(story,/Golden Bee ×/);assert.match(story,/Fairy ×/);
 assert.match(story,/Refresh hearts\/items\/quantities on every render/);
 assert.doesNotMatch(story,/canFight&&popup\.dataset\.shownFor!==boss\.id&&!popup\.open\)\{\s*\n\s*popup\.dataset\.shownFor/);
 const html=read('index.html');
 assert.ok(html.includes('id="bossBattleItemChips"'));
});
test('battle information text is readable and the center column scrolls on portrait',()=>{
 const css=read('css/core/style.css');
 assert.match(css,/#travelEncounterCard \.battle-card-info p,[\s\S]*?color:#f4ecd8!important/);
 assert.match(css,/#travelEncounterCard \.battle-card-info \.battle-card-role,[\s\S]*?color:#ffe9b0!important/);
 assert.match(css,/\.enemy-popup#travelEncounterCard \.battle-card-info[\s\S]*?overflow-y:auto!important/);
 assert.match(css,/\.enemy-popup#bossEncounterPopup \.battle-card-info[\s\S]*?overflow-y:auto!important/);
 const theme=read('css/theme/style-01-system.css');
 assert.match(theme,/#travelEncounterCard \.battle-card-info :is\(p,strong,span,small,li\)[\s\S]*?color:#f4ecd8!important/);
 assert.match(theme,/grid-template-rows:minmax\(0,1fr\)!important/);
 assert.match(theme,/height:100%!important;[\s\S]*?overflow-y:auto!important/);
 assert.match(theme,/\.battle-main-actions\s*\{[\s\S]*?position:sticky/);
});


test('boss panel and every boss popup use landscape rotation on portrait phones',()=>{
 const css=read('css/core/style.css');
 assert.match(css,/dialog\.enemy-popup\.boss-popup\[open\][\s\S]*?transform:translate\(-50%,-50%\) rotate\(90deg\)!important/);
 assert.match(css,/dialog\.enemy-popup\.boss-popup\[open\] \.battle-card-body[\s\S]*?grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important/);
 assert.match(css,/#bossPanel:not\(\[hidden\]\):not\(\.is-complete\)[\s\S]*?transform:translate\(-50%,-50%\) rotate\(90deg\)!important/);
 assert.match(css,/#bossPanel:not\(\[hidden\]\):not\(\.is-complete\) \.boss-battle-landscape[\s\S]*?grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important/);
 assert.doesNotMatch(css,/dialog#bossEncounterPopup\.enemy-popup\.boss-popup\[open\]/);
});


test('action confirmation stays centered and upright on portrait phones',()=>{
 const css=read('css/core/style.css');
 const confirmStart=css.lastIndexOf('/* Action confirmations remain upright');const confirm=css.slice(confirmStart,css.indexOf('/* Full map',confirmStart));
 assert.match(confirm,/left:0!important;top:0!important;right:0!important;bottom:0!important/);
 assert.match(confirm,/width:100dvw!important;height:100dvh!important/);
 assert.match(confirm,/transform:none!important/);
 assert.match(confirm,/place-items:center!important/);
 assert.ok(!confirm.includes('rotate(90deg)'));
});

test('travel battle loadout uses icon-only expandable weapon grid',()=>{
 const js=read('js/world/world-travel.js');
 assert.match(js,/#travelEncounterActions \.battle-item-btn span,#travelEncounterActions \.battle-item-btn small\{display:none!important\}/);
 assert.match(js,/#travelEncounterActions\{max-height:210px;overflow-y:auto/);
 assert.match(js,/#travelEncounterActions \.battle-item-img\{width:34px!important;height:34px!important/);
 assert.match(js,/btn\.setAttribute\("aria-label",name\)/);
 assert.match(js,/btn\.title=name/);
});
 
test('battle plus/minus controls sit below equipment cards with readable tap targets',()=>{
 const js=read('js/world/world-travel.js');
 assert.match(js,/\.battle-item-group\{[^"]*display:flex;flex-direction:column/);
 assert.match(js,/\.battle-quantity-control\{position:static/);
 assert.match(js,/min-height:30px/);
 assert.match(js,/min-width:22px;min-height:30px/);
 assert.match(js,/min-width:34px;text-align:center/);
 assert.doesNotMatch(js,/\.battle-quantity-control\{position:absolute/);
});

test('travel battle uses three equal upper columns and 50/50 action row on portrait',()=>{
 const css=read('css/theme/style-01-system.css');
 assert.match(css,/#travelEncounterCard \.battle-card-body\.battle-landscape\s*\{[\s\S]*?grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important/);
 assert.match(css,/#travelEncounterCard \.battle-main-actions\s*\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
 const html=read('index.html');
 const card=html.slice(html.indexOf('id="travelEncounterCard"'),html.indexOf('id="travelEncounterContinueBtn"'));
 assert.ok(card.indexOf('battle-link-side')<card.indexOf('battle-main-actions'));
});


test('travel encounter center shows only win chance, three supply quantities and difficulty, no names',()=>{
 const html=read('index.html');
 const card=html.slice(html.indexOf('id="travelEncounterCard"'),html.indexOf('id="travelEncounterContinueBtn"'));
 for(const id of ['travelEncounterChance','travelEncounterArrows','travelEncounterBombs','travelEncounterMagic','travelEncounterDifficulty']) assert.ok(card.includes('id="'+id+'"'),id);
 for(const id of ['travelEncounterFairies','travelEncounterRupees','travelEncounterSupplies','travelEncounterText']) assert.ok(!card.includes('id="'+id+'"'),id+' removed');
 const js=read('js/world/world-travel.js');
 assert.match(js,/setText\("travelEncounterArrows",String\(Number\(battleState\.arrows\|\|0\)\)\)/);
 assert.match(js,/setText\("travelEncounterBombs",String\(Number\(battleState\.bombs\|\|0\)\)\)/);
 assert.match(js,/setText\("travelEncounterMagic",Number\(battleState\.magicPower\|\|0\)\+"\/"\+Number\(battleState\.maxMagic\|\|100\)\)/);
 assert.match(js,/setText\("travelEncounterDifficulty",String\(Number\(pending\.difficulty\)\|\|0\)\+"\/5"\)/);
});


test('travel battle centre column is centred and item icons have no extra image frame',()=>{
 const theme=read('css/theme/style-01-system.css');
 assert.match(theme,/#travelEncounterCard \.battle-card-info,\s*#travelEncounterCard \.battle-card-info > p[\s\S]*?text-align:center!important/);
 assert.match(theme,/#travelEncounterCard \.battle-link-side \.battle-item-img[\s\S]*?border:0!important/);
 assert.match(theme,/#travelEncounterCard \.battle-link-side \.battle-item-img[\s\S]*?box-shadow:none!important/);
});


test('selected travel weapon uses a gold highlight without a white halo',()=>{
 const theme=read('css/theme/style-01-system.css');
 const block=theme.slice(theme.lastIndexOf('/* Selected battle equipment'));
 assert.match(block,/\.travel-encounter-actions button\.is-selected\s*\{[\s\S]*?outline:0!important/);
 assert.match(block,/\.travel-encounter-actions button\.is-selected\s*\{[\s\S]*?border-color:#d5ad59!important/);
 assert.match(block,/\.travel-encounter-actions button\.is-selected \.battle-item-img\s*\{[\s\S]*?box-shadow:none!important/);
});
