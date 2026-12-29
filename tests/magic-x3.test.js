const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('magic words x3 speed, same paragraph random reveal',()=>{
 const s=fs.readFileSync('js/interface/style-preview.js','utf8');
 assert.match(s,/perTick=3,tickMs=39/);assert.match(s,/x3 speed/);
 assert.doesNotMatch(s,/tickMs=58/);
});
