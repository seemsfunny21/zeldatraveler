const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('heart recovery dialog is fixed centered',()=>{
 const css=read('css/theme/style-01-system.css');
 assert.match(css,/#heartRecoveryDialog\.real-map-reward-dialog\{[^}]*position:fixed!important;inset:0!important;margin:auto!important;/s);
});
test('extra step boxes show current target percent and progress bar',()=>{
 const js=read('js/features/daily-bonus.js');
 const css=read('css/theme/style-01-system.css');
 assert.match(js,/daily-bonus-step-numbers/);
 assert.match(js,/current\.toLocaleString\("el-GR"\)\+' \/ '\+value\.toLocaleString\("el-GR"\)/);
 assert.match(js,/role="progressbar"/);
 assert.match(css,/#dailyBonusPanel \.daily-bonus-milestone\{[^}]*min-height:86px/s);
 assert.match(css,/\.daily-bonus-step-track i\{/);
});
test('cache version updated',()=>{
 assert.match(read('sw.js'),/20261224-map-sidequest-toggle-best-reward/);
});
