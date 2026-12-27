const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('battle: previous horizontal symmetric card, animated only addition',()=>{
 const css=read('css/core/style.css');
 const block=css.slice(css.indexOf('προηγούμενη οριζόντια συμμετρική κάρτα'));
 assert.match(block,/width:calc\(100dvh - 16px\)!important;height:calc\(100dvw - 16px\)!important/);
 assert.match(block,/transform:translate\(-50%,-50%\) rotate\(90deg\)!important/);
 assert.match(block,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important/);
 // equal icon boxes, 4 per row, last row centered
 assert.match(block,/\.battle-item-tray[^{]*\{[^}]*display:flex!important;flex-wrap:wrap;justify-content:center/);
 assert.match(block,/\.battle-item-tray>\*[^{]*\{[^}]*flex:0 0 calc\(25% - 4px\)!important;[^}]*height:48px/);
 assert.match(block,/\.battle-item-img[^{]*\{[^}]*width:34px!important;height:34px!important/);
 // quantity controls live inside the same box, never overlap neighbours
 assert.match(block,/\.battle-quantity-control\{[^}]*position:absolute!important;left:2px;right:2px;bottom:2px/);
 // hearts once, real only, reserved final space, centered fixed size
 assert.match(block,/\.battle-hearts \.zt-hearts-row\{width:auto!important;justify-content:center!important/);
 assert.match(block,/\.battle-hearts \.zt-hearts-row>\*\{flex:0 0 auto!important;width:13px!important;height:12px!important\}/);
 // animated layer still present, presentation only
 assert.match(css,/\.zt-battle-overlay\{position:absolute;inset:0/);
 assert.match(read('js/features/game-modes.js'),/ZeldaBattleAnimation/);
});
test('battle symmetric horizontal cache and health',()=>{
 assert.match(read('sw.js'),/CACHE_VERSION = '20261227-chronicle-magic-3-paragraphs'/);
 assert.match(read('supabase/functions/zelda-account/index.ts'),/20261227-chronicle-magic-3-paragraphs/);
 assert.doesNotMatch(read('index.html'),/20261227-battle-no-names-hearts/);
 assert.match(read('docs/HOW_TO.md'),/συμμετρικά εικονίδια αντικειμένων/);
});
