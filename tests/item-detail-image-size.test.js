const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('item detail explanation image is card-sized, not huge',()=>{
 const css=read('css/core/style.css');
 assert.match(css,/\.item-detail-art\{height:112px;min-height:112px;max-height:112px;overflow:hidden/);
 assert.match(css,/\.item-detail-art img\{[^}]*max-width:min\(92px,100%\);max-height:92px;object-fit:contain/);
 assert.match(css,/\.item-detail-art img\{max-width:min\(74px,100%\);max-height:74px\}/);
});
test('admin item detail reuses the same bounded art frame',()=>{
 const html=read('index.html');
 assert.match(html,/item-detail-panel admin-item-detail[\s\S]*?<div class="item-detail-art"><img/);
});
