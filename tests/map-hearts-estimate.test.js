const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

test('fog reveals real terrain around visited/current, solid far away',()=>{
  const src=read('js/world/world-map-nodes.js');
  const fn=src.match(/function fogCellOpacity\(distance,zoom=1\)\{[\s\S]*?\n \}/)[0];
  const box={};new Function(fn+'\nthis.f=fogCellOpacity;').call(box);
  assert.equal(box.f(0),0);assert.equal(box.f(8),0);assert.equal(box.f(13),0);
  assert.ok(box.f(16)>0&&box.f(16)<1);assert.equal(box.f(19),1);assert.equal(box.f(40),1);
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
