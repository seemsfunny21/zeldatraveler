const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(process.cwd(),f),'utf8');
test('symmetric battle frame: equal margins, three equal columns, big attack',()=>{
 const css=read('css/core/style.css');
 assert.match(css,/width:calc\(100dvh - 16px\);height:calc\(100dvw - 16px\)/);
 assert.match(css,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/#travelFightBtn,#bossPopupFightBtn,#bossFightBtn/);
 assert.match(css,/min-height:52px/);
});
test('reset confirmation is one native modal above Settings, equal buttons',()=>{
 const html=read('index.html');const js=read('js/account/account-sync.js');const css=read('css/theme/style-01-system.css');
 assert.match(html,/<dialog id="zeldaActionConfirmOverlay"/);
 assert.match(js,/overlay\.showModal\(\)/);
 assert.match(css,/zt-action-confirm-actions\{display:grid;grid-template-columns:1fr 1fr/);
});
test('boss video before horizontal battle card only, no stacked reward modal',()=>{
 const js=read('js/core/story-engine.js');
 assert.doesNotMatch(js,/chronicleVideoFor/);
 assert.match(js,/playBossVideoThen\(activeBoss,\(\)=>\{renderBossPanel\(\);show\(\);\}\)/);
 const bonus=read('js/features/daily-bonus.js');
 assert.ok(bonus.includes("function queueRewardNotice(_text){return false;}"));
 assert.match(bonus,/dialog\.parentElement!==document\.body/);
 assert.match(read('sw.js'),/20270101-battle-options-chronicle/);
});
