const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('map renders exactly one walking Link marker',()=>{
 const nodes=read('js/world/world-map-nodes.js');
 assert.doesNotMatch(nodes,/linkrunningtransparent\.gif/);
 assert.match(nodes,/world-map-anchor-gem/);
 const html=read('index.html');
 assert.equal((html.match(/id="linkMarker"/g)||[]).length,1);
});
test('dark world marker registered to cropped artwork',()=>{
 assert.match(read('js/core/story-engine.js'),/toViewportPoint/);
});
test('battle result HD banner states',()=>{
 const css=read('css/core/style.css');
 assert.match(css,/data-result="win"/);assert.match(css,/data-result="loss"/);
 assert.match(read('js/world/world-travel.js'),/dataset\.result="win"/);
 assert.match(read('js/core/story-engine.js'),/dataset\.result="loss"/);
});
test('landscape battle: enemy info Link, hearts icons, rotate prompt',()=>{
 const html=read('index.html'),css=read('css/core/style.css');
 assert.doesNotMatch(html,/battle-rotate-prompt/);assert.match(html,/battle-link-side/);
 assert.match(css,/orientation:landscape/);assert.match(css,/orientation:portrait/);
 assert.match(css,/\.battle-rotate-prompt\{display:none!important\}/);
 assert.match(css,/\.heart-full\{color:#e33/);assert.match(css,/\.heart-empty\{color:#111/);
 assert.doesNotMatch(html,/♥♥♥♥♡/);
});
test('battle items attack immediately, fairy, no double consume guard',()=>{
 const js=read('js/world/world-travel.js');
 assert.match(js,/travelFairyBtn/);assert.match(js,/encounterBusy/);
 assert.doesNotMatch(js,/askZeldaConfirm\("Επίθεση με:/); assert.doesNotMatch(js,/[^.]confirm\(/);
 assert.match(js,/battle-item-used/);
});
test('interactive battle items: toggle glow, image name effect, unavailable hidden',()=>{
 const html=read('index.html'),js=read('js/world/world-travel.js'),css=read('css/core/style.css');
 assert.match(html,/travelBoomerangBtn/);assert.match(html,/battle-item-img/);
 assert.match(js,/toggleBattleItem/);assert.match(js,/selectedBattleItems/);
 assert.match(js,/btn\.hidden=btn\.disabled/);
 assert.match(css,/button\.is-selected/);
});
test('interactive Zelda shop selection glow confirm no double charge',()=>{
 const js=read('js/world/town-services.js'),css=read('css/core/style.css'),html=read('index.html');
 assert.match(js,/selectedWare/);assert.match(js,/wareImages/);
 assert.match(js,/askZeldaConfirm\("Αγορά:/);assert.doesNotMatch(js,/[^.]confirm\(/);assert.match(js,/if\(buying\)return/);
 assert.match(css,/shop-ware-card\.is-selected/);assert.match(js,/shop-ware-img/);assert.doesNotMatch(html,/data-admin-window="shop"/);
});
