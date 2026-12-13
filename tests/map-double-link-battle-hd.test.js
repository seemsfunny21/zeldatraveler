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
 assert.match(read('js/core/story-engine.js'),/rawPoint\[0\]\*1\.1-5,rawPoint\[1\]\*1\.21-10\.5/);
});
test('battle result HD banner states',()=>{
 const css=read('css/core/style.css');
 assert.match(css,/data-result="win"/);assert.match(css,/data-result="loss"/);
 assert.match(read('js/world/world-travel.js'),/dataset\.result="win"/);
 assert.match(read('js/core/story-engine.js'),/dataset\.result="loss"/);
});
