const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const read=f=>fs.readFileSync(path.join(process.cwd(),f),'utf8');
test('party invite dismissal declines once and hidden spot is shared',()=>{const t=read('js/account/travelers.js');assert.match(t,/addEventListener\("cancel"/);assert.match(t,/event\.target===dialog\)respondOnce\(false\)/);assert.match(read('js/features/game-modes.js'),/zeldaPartyHiddenSpot/);});
test('Boots and Mirror detours never grant the canonical item early',()=>{for(const f of ['js/core/story-engine.js','supabase/functions/zelda-account/link-autopilot.js']){const s=read(f);assert.doesNotMatch(s,/2\.5:2[^}]*rewards:\s*\["Pegasus Boots"\]/);assert.doesNotMatch(s,/4\.1:2[^}]*rewards:\s*\["Magic Mirror"\]/);}assert.match(read('docs/HOW_TO.md'),/Μπότες του Πήγασου αποκτώνται στην αρχή της ενότητας 3\.1/);});
test('boss video replays on each fight tap and guide/desktop/APK text is current',()=>{assert.doesNotMatch(read('js/core/story-engine.js'),/chronicleVideoFor/);assert.match(read('desktop.html'),/πλήρης λειτουργία/);const g=read('docs/HOW_TO.md');assert.doesNotMatch(g,/Desktop \| Μόνο προβολή/);assert.match(g,/zelda\.apk/);assert.match(g,/αν την αρνηθείς, το παιχνίδι ανοίγει κανονικά/);assert.doesNotMatch(read('js/account/account-sync.js'),/applications\/releases\/download\/latest\/activity\.apk/);});
test('planRounds never shows a damaging miss or zero-damage hit',()=>{
 const src=read('js/features/game-modes.js');const start=src.indexOf('function planRounds');const end=src.indexOf('\n  }',start)+4;
 const DAMAGE={sword:18,boomerang:12,arrow:16,bomb:26,magic:24,bee:20,goldenbee:30};
 const plan=new Function('DAMAGE',src.slice(start,end)+';return planRounds;')(DAMAGE);
 let seed=42;const rand=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
 for(const won of [true,false])for(let i=0;i<2000;i++){const r=plan({won,hearts:3,maxHearts:20,enemyPower:3,weapons:['bomb','arrow'],potions:{red:1,blue:1,green:1},fairies:1,magicPower:100,random:rand});
  for(const e of r.events){if(e.actor==='link'||e.actor==='enemy'){assert.equal(e.miss,e.damage<=0,JSON.stringify(e));}}
  assert.equal(r.enemyHpEnd<=0,won);if(!won)assert.equal(r.linkHeartsEnd,0);}
 const t=read('js/core/story-engine.js');assert.match(t,/deferredBossStoryRender/);assert.match(t,/fairies:\(useFairy\|\|/);
 assert.match(read('js/world/world-travel.js'),/preferredSlot/);
});
