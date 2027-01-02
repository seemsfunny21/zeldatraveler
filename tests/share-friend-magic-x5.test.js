const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('share to friend under APK download, magic words x5',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const apk=html.indexOf('ΛΗΨΗ .APK (zelda.apk)');
 const share=html.indexOf('id="zeldaShareFriendBtn"');
 assert.ok(apk>0&&share>apk,'share button directly under APK download');
 assert.match(html,/ΑΠΟΣΤΟΛΗ ΣΕ ΦΙΛΟ/);
 const js=fs.readFileSync('js/account/account-sync.js','utf8');
 assert.match(js,/navigator\.share/); // phone share sheet: Messenger/Instagram/Facebook/email
 assert.match(js,/navigator\.clipboard\.writeText/); // desktop fallback copy
 assert.match(js,/AbortError/); // cancelling share sheet is not an error
 assert.match(js,/seemsfunny21\.github\.io\/zeldatraveler\//);
 const magic=fs.readFileSync('js/interface/style-preview.js','utf8');
 assert.match(magic,/perTick=5,tickMs=39/);assert.match(magic,/x5 speed/);
 assert.doesNotMatch(magic,/perTick=3/);
});
