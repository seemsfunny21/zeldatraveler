const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const html=read('index.html');
const map=html.slice(html.indexOf('id="tab-map"'),html.indexOf('id="tab-chronicle"'));

test('map restored to pre-hearts layout, in order',()=>{
  const order=['worldMapToggle','worldMapImage','stats-ribbon','ΠΡΟΟΔΟΣ ΠΕΡΙΠΕΤΕΙΑΣ','ΠΡΟΟΔΟΣ ΗΜΕΡΑΣ','dailyBonusPanel','dailyBonusMilestones','mapShopsBtn','townServicesPanel','bonusEquipmentPanel'];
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

test('dark path resolves automatically via the 500 extra-step card, no bottom panels',()=>{
  assert.doesNotMatch(map,/id="mapDarkBtn"|id="mapDarkPanel"|id="darkPathOffer"|id="darkPathResult"|id="darkPathNpcOffer"|Αποστολή από έναν ταξιδιώτη/);
  const bonusSrc=read('js/features/daily-bonus.js');
  assert.doesNotMatch(bonusSrc,/data-dark-path-enter|πάτα για είσοδο/);
  assert.match(bonusSrc,/enterDarkPath\(date,true\)/);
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

test('map polish preserves all other production sections without ADMIN sample UI',()=>{
  for (const id of ['tab-chronicle','tab-items','tab-missions','tab-settings']) assert.match(html,new RegExp('id="' + id + '"'));
  const cacheVersion=read('sw.js').match(/CACHE_VERSION = '([^']+)'/);
  assert.ok(cacheVersion&&html.includes(cacheVersion[1]));
  assert.doesNotMatch(html,/data-admin-window="menu-sample"|ΔΕΙΓΜΑ ΝΕΟΥ ΜΕΝΟΥ/);
});

test('updates reach the phone: no HTTP-cache stale shell',()=>{
  const sw=read('sw.js');
  const cacheVersion=sw.match(/CACHE_VERSION = '([^']+)'/);
  assert.ok(cacheVersion);
  assert.match(cacheVersion[1],/^\d{8}-[a-z0-9-]+$/);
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

test('fog solid black unvisited; region popup shops/side quests; side quest detail',()=>{
  const nodes=read('js/world/world-map-nodes.js');
  assert.match(nodes,/background:#000/);
  assert.match(nodes,/is-unvisited/);
  assert.match(nodes,/Στην περιοχή δεν υπάρχει κάποιο κατάστημα/);
  assert.match(nodes,/SIDE QUESTS · ΠΡΟΑΙΡΕΤΙΚΕΣ ΑΠΟΣΤΟΛΕΣ ΠΕΡΙΟΧΗΣ/);
  assert.match(nodes,/mapSideQuestDetail/);
  assert.match(nodes,/Εξέλιξη/); assert.match(nodes,/Αν κερδίσεις \/ ανταμοιβή/);
  assert.match(nodes,/ΕΝΑΡΞΗ SIDE QUEST/);
  const quests=read('js/inventory/quests-inventory.js');
  assert.match(quests,/cost:Math\.min\(2000/);
  assert.match(quests,/dark_path_traveler/);
  const bonus=read('js/features/daily-bonus.js');
  assert.doesNotMatch(bonus,/darkPathOffer|darkPathNpcOffer|getElementById\("darkPathResult"\)/);
  assert.match(bonus,/Δόθηκε αυτόματα/);
});
