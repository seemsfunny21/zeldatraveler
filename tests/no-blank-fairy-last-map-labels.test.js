const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('no black/empty opening, fairy last after Chronicle words',()=>{
 const index=read('index.html'),css=read('css/components/animations-all.css'),js=read('js/interface/style-preview.js');
 assert.match(index,/theme-color" content="#24180e"/);
 assert.doesNotMatch(index,/<style\b/i,'CI: no embedded <style> in index.html');
 assert.match(css,/zt-critical-first-paint/);
 assert.match(css,/html\{background:#24180e\}body\{margin:0;background:linear-gradient\(180deg,#e8d5a8,#d9bd82\)/);
 assert.match(index,/zt-chronicle-boot-pending zt-fairy-pending/);
 assert.match(css,/Fairy last/);
 assert.match(css,/zt-chronicle-boot-pending \.story-reader-toggle img/);
 const start=js.indexOf('function startMagicTimer()');
 const release=js.indexOf('magicReleaseFairy();',start);
 assert.ok(start>=0&&release>start,'fairy releases only when magic timer starts');
 assert.ok(!js.slice(js.indexOf('magicReleaseBoot();\n    magicSetCachedPending(true);'),start).includes('magicReleaseFairy'),'fairy not released with boot cover');
});
test('map labels decluttered',()=>{
 const travelers=read('js/account/travelers.js'),nodes=read('js/world/world-map-nodes.js'),css=read('css/components/interactive-day.css');
 assert.match(travelers,/const slots=/);assert.match(travelers,/is-flip/);assert.match(travelers,/traveler-map-name/);
 assert.match(travelers,/zelda:travelers-map-updated/);
 assert.match(nodes,/is-label-quiet/);assert.match(nodes,/below\?66:-66/);
 assert.match(css,/world-map-anchor-label\.is-label-quiet\{display:none/);
 assert.match(css,/traveler-map-name\{[^}]*text-overflow:ellipsis/);
 assert.match(travelers,/const slots=\[\[0,-34\]/,'first player slot clears the region anchor tap target');
 assert.match(css,/world-map-anchors\{z-index:20!important\}/,'region anchor wins its own tap over player/enemy markers');
 assert.match(css,/traveler-map-marker img,#mapViewport \.world-map-enemy-avatar img\{pointer-events:none\}/,'marker images never intercept a tap');
});
test('marker swept',()=>{
 for(const p of ['index.html','sw.js','supabase/functions/zelda-account/index.ts'])assert.match(read(p),/20270101-no-blank-map-labels/);
});
