const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const html=read('index.html');
const map=html.slice(html.indexOf('id="tab-map"'),html.indexOf('id="tab-chronicle"'));

test('map order: progress, light/dark, map, extra steps, shops frame, upgrades, party',()=>{
  const order=['campaignStepsTotal','0 / 852.000','todayStepsTotal','0 / 12.000','worldMapToggle','worldMapImage','dailyBonusPanel','dailyBonusExtraProgress','townServicesPanel','bonusEquipmentPanel','partyPanel'];
  let last=-1;
  for(const marker of order){const i=map.indexOf(marker);assert.ok(i>last,marker+' out of order');last=i;}
  assert.match(map,/>Φωτεινός χάρτης<\/button>/);
  assert.doesNotMatch(map,/id="mapDarkBtn"|id="mapShopsBtn"/);
  // Shops are an inline frame on the map, not a dialog behind a button.
  assert.match(map,/<section id="townServicesPanel" class="town-services-panel town-services-frame style-01"/);
  assert.doesNotMatch(map,/<dialog id="townServicesPanel"/);
  assert.match(map,/Στην περιοχή δεν υπάρχει κάποιο κατάστημα\./);
  assert.doesNotMatch(map,/real-map-hud/);
  assert.match(map,/combined-stats-ribbon/); assert.doesNotMatch(map,/real-map-progress-frame|real-map-hearts20|real-map-collectibles/);
  // Position banner + "choose an unlocked area" line removed (hidden nodes only).
  assert.doesNotMatch(map,/Ο Link ξεκινά|Πάτα μια φωτεινή περιοχή|Επίλεξε μια ξεκλειδωμένη/);
  assert.match(map,/id="mapPositionStatus" hidden/);
  assert.match(map,/id="worldTravelDescription" hidden/);
  const css=read('css/theme/design-styles.css');
  assert.match(css,/#tab-map #mapPositionStatus\.visible,[\s\S]*?display:none !important/);
  assert.doesNotMatch(map,/Ροή ημέρας|ΡΟΗ ΗΜΕΡΑΣ/);
});

test('no hearts/collectibles HUD on top of real map; shops frame inline',()=>{
  const town=read('js/world/town-services.js');
  assert.doesNotMatch(map,/mapHearts20|mapCollectibles|real-map-head/);
  assert.doesNotMatch(town,/renderMapStatus/);
  const beforeMap=map.slice(0,map.indexOf('id="worldTravelPanel"'));assert.doesNotMatch(beforeMap,/♥|hearts|collectibles/i);
  assert.match(town,/Στην περιοχή δεν υπάρχει κάποιο κατάστημα/);
  assert.match(town,/function openShop/);
  assert.match(town,/scrollIntoView/);
  assert.doesNotMatch(town,/showModal/);
  // Clean empty state and full shop cards with prices inside the frame.
  assert.match(town,/if\(!shops\.length\)/);
  assert.match(town,/shop-ware-price/);
  // Frame refreshes on map open / world toggle / location change, no polling.
  assert.match(town,/data-tab="map"/);
  assert.match(town,/MutationObserver/);
  assert.doesNotMatch(town,/setInterval/);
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

test('extra-step rewards auto-grant once and remain visible on the Map without popups',()=>{
  const bonus=read('js/features/daily-bonus.js');
  assert.match(bonus,/function queueRewardNotice\(_text\)\{clearRewardNotices\(\);\}/);
  assert.match(bonus,/500:record\.darkPathStatus===\"resolved\"&&record\.darkPathResult\?/);
  assert.doesNotMatch(bonus,/dialog\.showModal\(\)/);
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
  assert.match(css,/filter:blur\(3px\)/);
  assert.doesNotMatch(html,/data-admin-window="map"/);
  assert.doesNotMatch(html,/adminDemoMapImg/);
});

test('full map without fog; region popup shops/side quests; side quest detail',()=>{
  const nodes=read('js/world/world-map-nodes.js');
  assert.match(nodes,/removeMapFog\(\)/);
  assert.doesNotMatch(nodes,/renderFog\(/);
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

test('party + weekly ranking compact on map, not in missions; missions keep locked sections',()=>{
  const missions=html.slice(html.indexOf('id="tab-missions"'),html.indexOf('id="tab-settings"'));
  assert.doesNotMatch(missions,/partyPanel|Ροή ημέρας|ΡΟΗ ΗΜΕΡΑΣ/);
  assert.match(missions,/id="mainMissionList"/);
  assert.match(missions,/id="sideMissionList"/);
  const travelers=read('js/account/travelers.js');
  assert.match(travelers,/getElementById\("tab-map"\)/);
  assert.doesNotMatch(travelers,/getElementById\("tab-missions"\)/);
  assert.match(travelers,/party-panel-compact/);
  assert.match(travelers,/Κατάταξη εβδομάδας/);
});
