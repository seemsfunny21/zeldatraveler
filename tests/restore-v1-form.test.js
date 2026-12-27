const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const root=path.join(__dirname,'..');const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('pre-v2 form restored, gameplay shell intact, no intro',()=>{
 const index=read('index.html'),sw=read('sw.js'),css=read('css/theme/style-01-system.css');
 assert.match(index,/20261227-chronicle-magic-one-reveal/);
 assert.equal((index.match(/zt-boot-runner/g)||[]).length,0);
 assert.doesNotMatch(index,/zt-boot-ganon|gannon\.gif/);
 assert.doesNotMatch(index,/v2-2027|v2-layout/);
 assert.match(sw,/filter\(key => key !== CACHE_NAME && key !== FONT_CACHE\)/); // old shell caches cleared, exact-font cache kept
 assert.match(css,/#tab-missions :is\(summary,strong,b,/);
 assert.match(css,/font-size:var\(--zt-ui-size\)!important/);
 assert.match(read('v2/index.html'),/url=\.\.\//);
 assert.match(read('v2/app/index.html'),/url=\.\.\/\.\.\//);
});
