const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('magic words x5 speed, same paragraph random reveal',()=>{
 const s=fs.readFileSync('js/interface/style-preview.js','utf8');
 assert.match(s,/perTick=5,tickMs=39/);assert.match(s,/x5 speed/);
 assert.doesNotMatch(s,/tickMs=58/);
});
