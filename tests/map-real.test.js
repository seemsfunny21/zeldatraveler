const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const html=read('index.html');
const map=html.slice(html.indexOf('id="tab-map"'),html.indexOf('id="tab-chronicle"'));

test('map restored to pre-hearts layout, in order',()=>{
  const order=['worldMapToggle','worldMapImage','stats-ribbon','ΠΡΟΟΔΟΣ ΠΕΡΙΠΕΤΕΙΑΣ','ΠΡΟΟΔΟΣ ΗΜΕΡΑΣ','dailyBonusPanel','darkPathOffer','mapShopsBtn','townServicesPanel','bonusEquipmentPanel'];
  let last=-1;
  for(const marker of order){const i=map.indexOf(marker);assert.ok(i>last,marker+' out of order');last=i;}
  assert.match(map,/>Φωτεινός χάρτης<\/button>/);
  assert.match(map,/🏪 Καταστήματα/);
  assert.doesNotMatch(map,/id="mapDarkBtn"/);
  assert.match(map,/<dialog id="townServicesPanel"[^>]*style-01/);
  assert.doesNotMatch(map,/real-map-hud/);
  assert.match(map,/combined-stats-ribbon/); assert.doesNotMatch(map,/real-map-progress-frame|real-map-hearts20|real-map-collectibles/);
  assert.match(map,/ΕΞΤΡΑ ΒΗΜΑΤΑ/);
  assert.doesNotMatch(map,/map-explorer-hint/); assert.match(map,/quest-banner map-position-status/);
});

test('no hearts/collectibles HUD on top of real map; shop popup remains',()=>{
  const town=read('js/world/town-services.js');
  assert.doesNotMatch(map,/mapHearts20|mapCollectibles|real-map-head/);
  assert.doesNotMatch(town,/renderMapStatus/);
  const beforeMap=map.slice(0,map.indexOf('id="worldTravelPanel"'));assert.doesNotMatch(beforeMap,/♥|hearts|collectibles/i);
  assert.match(town,/Στην περιοχή δεν υπάρχει κάποιο κατάστημα/);
  assert.match(town,/function openShop/);
  assert.match(town,/showModal/);
});

test('dark path stays manual via the 500 extra-step card, no separate button',()=>{
  assert.doesNotMatch(map,/id="mapDarkBtn"|id="mapDarkPanel"/);
  assert.match(map,/μπαίνεις μόνο όταν πατήσεις εσύ/);
  assert.match(map,/id="darkPathEnterBtn"/);
  const bonus=read('js/features/daily-bonus.js');
  assert.match(bonus,/darkPathStatus="available"/);
  assert.match(bonus,/function enterDarkPath/);
});

test('extra-step rewards auto-grant once with a window, no canonical item',()=>{
  const bonus=read('js/features/daily-bonus.js');
  assert.match(bonus,/queueRewardNotice/);
  assert.match(bonus,/Για τα σημερινά/);
  assert.match(bonus,/extraStepRewardsApplied\.includes\(threshold\)\)return false/);
  const claim=bonus.slice(bonus.indexOf('function claimMilestone'),bonus.indexOf('function update('));
  assert.doesNotMatch(claim,/goldenBees=1|bottles.*\+1|unlockedItemNames\.add/);
  assert.match(html,/id="dailyRewardDialog"/);
});

test('only map changed: other sections and ADMIN sample remain',()=>{
  assert.match(html,/7 · ΔΕΙΓΜΑ ΝΕΟΥ ΜΕΝΟΥ/);
  assert.match(html,/id="tab-chronicle"/);
  assert.match(html,/id="tab-items"/);
  assert.match(html,/id="tab-missions"/);
  assert.match(html,/id="tab-settings"/);
  assert.match(html,/20261214-map-admin-fix/);
  assert.doesNotMatch(html,/20261213-menu-sample/);
});

test('updates reach the phone: no HTTP-cache stale shell',()=>{
  const sw=read('sw.js');
  assert.match(sw,/CACHE_VERSION = '20261214-map-admin-fix'/);
  assert.match(sw,/fetch\(request, \{ cache: 'no-store' \}\)/);
  assert.match(sw,/skipWaiting/);
  assert.match(sw,/clients\.claim/);
  const boot=read('js/core/activity-steps.js');
  assert.match(boot,/updateViaCache: "none"/);
  assert.match(boot,/reg\.update\(\)/);
});


test('real map matches ADMIN presentation; map window removed from ADMIN',()=>{
  const css=read('css/core/style.css');
  assert.match(css,/Πραγματικός χάρτης όπως το σωστό παράθυρο ΑΔΜΙΝ/);
  assert.match(css,/filter:blur\(7px\)/);
  assert.doesNotMatch(html,/data-admin-window="map"/);
  assert.doesNotMatch(html,/adminDemoMapImg/);
});
