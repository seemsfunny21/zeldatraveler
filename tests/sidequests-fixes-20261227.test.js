const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = f => fs.readFileSync(f, 'utf8');

test('A: one regional mini-story per region, 3 stages, exploration-only, no canonical reward', () => {
  const inv = read('js/inventory/quests-inventory.js');
  const map = read('js/world/world-map-nodes.js');
  const sync = read('js/account/account-sync.js');
  assert.match(inv, /regionalOfferForLocation/);
  assert.match(inv, /step_stages:\[/);
  assert.match(inv, /Στάδιο 1/); assert.match(inv, /Στάδιο 2/); assert.match(inv, /Στάδιο 3/);
  // rewards are consumables/info only, gated by owned equipment
  assert.match(inv, /hasUnlockedItem\("Bow"\)/);
  assert.match(inv, /hasUnlockedItem\("Bombs"\)/);
  assert.doesNotMatch(inv.slice(inv.indexOf('function regionalRewardOptions'), inv.indexOf('function regionalDefinitionFromId')),
    /Bottle|Heart Container|Piece of Heart|Master Sword|Magic Mirror|Pegasus|Hookshot|Flippers/);
  // exploration ledger: shared per-date credit, idempotent, capped 5000
  assert.match(inv, /regionalcredit:/);
  assert.match(inv, /Math\.min\(5000/);
  assert.match(sync, /syncRegionalExploration\(date,exploration\)/);
  assert.match(sync, /activeSideQuestType!=="regional"/);
  // map: single quest, fog filter on pins
  assert.match(map, /const item=sidequests\[0\]/);
  assert.doesNotMatch(map, /sidequests\.forEach/);
  assert.match(map, /nodeUnlocked\(node\)/);
  assert.match(map, /visited\.has\(destination\)/);
  assert.doesNotMatch(map, /καλύτερη αμοιβή/);
  // completion once + next in same region
  assert.match(inv, /completedStoryEvents\.has\(item\.id\)/);
  assert.match(inv, /επόμενη ιστορία της ίδιας περιοχής/);
  assert.match(inv, /completedToday>=3/);
});

test('B1 shop: name/price/description only, hours first, some night-only', () => {
  const town = read('js/world/town-services.js');
  const map = read('js/world/world-map-nodes.js');
  assert.match(town, /NIGHT_ONLY_SHOPS/);
  assert.match(town, /μόνο βράδυ/);
  assert.match(town, /Ανοιχτό τώρα/);
  assert.match(town, /shop-hours/);
  assert.doesNotMatch(town, /town-services-wallet/);
  assert.doesNotMatch(town, /Πάτα για επιλογή/);
  assert.match(map, /shop\.hoursLabel/);
  assert.doesNotMatch(map, /map-location-ware-description/);
});

test('B2 fairy leaves map after accepting offer', () => {
  const gm = read('js/features/game-modes.js');
  assert.match(gm, /fairy\.hidden=status\.healUsed/);
});

test('B3 permission tick persists from real evidence', () => {
  const d = read('js/account/account-dialogs.js');
  assert.match(d, /zeldaTravelerHealthPermissionV1/);
  assert.match(d, /checkHealthPermission/);
  assert.match(d, /Συγχρονισμός βημάτων τώρα/);
  assert.match(d, /syncedStepsToday/);
});

test('B4 guide/admin inside mobile screen with scroll and sticky close', () => {
  const css = read('css/theme/style-01-system.css');
  const d = read('js/account/account-dialogs.js');
  assert.match(css, /#ztSettingsGuideDialog,#ztSettingsAdminDialog\{position:fixed!important;inset:8px!important;margin:auto!important;transform:none!important;width:min\(calc\(100vw - 16px\)/);
  assert.match(css, /max-height:calc\(100dvh - 16px\)!important;overflow-y:auto!important/);
  assert.match(css, /position:sticky!important/);
  assert.match(d, /dialog\.scrollTop = 0/);
});

test('B5 battle history icons for every entry incl old name-only rows', () => {
  const travel = read('js/world/world-travel.js');
  assert.match(travel, /enemyIconImg\(entry\)/);
  assert.match(travel, /ENEMY_ICON_BY_NAME/);
  assert.match(travel, /onerror="this\.onerror=null;this\.src=/);
  assert.doesNotMatch(travel, /normalized\.slice\(0,20\)/);
  assert.doesNotMatch(travel, /onerror="this\.hidden=true"><div class="battle-history-enemy-info"/);
});

test('B6 synced steps never say waiting for Activity', () => {
  const html = read('index.html');
  const sync = read('js/account/account-sync.js');
  assert.doesNotMatch(html, /Αναμονή σύνδεσης Activity/);
  assert.match(sync, /Βήματα συγχρονισμένα ✓/);
});

test('cache bump sidequests-fixes everywhere', () => {
  assert.match(read('sw.js'), /20270101-battle-options-chronicle/);
  assert.match(read('index.html'), /20270101-battle-options-chronicle/);
  assert.match(read('supabase/functions/zelda-account/index.ts'), /20270101-battle-options-chronicle/);
  assert.doesNotMatch(read('index.html'), /20261227-chronicle-magic-one-reveal/);
});
