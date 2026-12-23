const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

test('full map has no fog overlay or fog opacity calculation',()=>{
  const src=read('js/world/world-map-nodes.js');
  assert.match(src,/removeMapFog\(\)/);
  assert.doesNotMatch(src,/function fogCellOpacity|renderFog\(/);
  const css=read('css/core/style.css');
  assert.match(css,/\.world-map-fog\{display:none!important\}/);
});

test('heart recovery: 500 extra steps per heart, ledger, full silent, bonus allocation',()=>{
  const travel=read('js/world/world-travel.js');
  assert.match(travel,/Math\.min\(2000,extra\)\/500/);
  assert.match(travel,/heartRecoveryByDate\[date\]=processed/);
  assert.match(travel,/if\(current>=max\)return false/);
  assert.match(travel,/κρυμμένο μονοπάτι και μια καρδιά αναπληρώθηκε/);
  assert.doesNotMatch(travel,/grantHeartRecovery\("encounter"\)/);
  assert.match(travel,/processHeartRecovery\(rows\);\s*processEncounterQueue\(rows\);/);
  const html=read('index.html');
  assert.match(html,/id="heartRecoveryDialog"/);
  assert.match(read('js/core/game-state.js'),/heartRecoveryByDate/);
  const link=read('supabase/functions/zelda-account/link-autopilot.js');
  assert.match(link,/recoverLinkHeartBetweenBattles\(\)/);
  assert.match(link,/Math\.min\(4, available\)/);
  assert.match(link,/heartRecoveryByDate\[this\.today\] = used \+ 1/);
  assert.doesNotMatch(link,/dueHearts/);
  assert.doesNotMatch(link,/Αντί για μάχη στη διαδρομή/);
});
