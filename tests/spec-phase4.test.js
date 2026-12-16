'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const exists = file => fs.existsSync(path.join(root, file));

test('SPEC §16.4 offline: service worker precaches the full shell under the unified version', () => {
  const sw = read('sw.js');
  const html = read('index.html');
  const cacheVersion = sw.match(/CACHE_VERSION = '([^']+)'/);
  assert.ok(cacheVersion);
  assert.match(cacheVersion[1], /^\d{8}-[a-z0-9-]+$/);
  assert.match(sw, /zelda-traveler-/);
  // Every css/js asset referenced by index.html is in the precache list.
  const refs = [...html.matchAll(/(?:src|href)="(\.\/(?:css|js)\/[^"?]+)/g)].map(m => m[1]);
  const htmlVersions = [...html.matchAll(/\?v=([^"']+)/g)].map(m => m[1]);
  assert.ok(htmlVersions.length >= refs.length);
  assert.ok(htmlVersions.every(version => version === cacheVersion[1]));
  assert.ok(refs.length >= 21);
  for (const ref of refs) {
    const versionedWithShell = sw.includes("'" + ref + "' + V");
    const versionedExplicitly = sw.includes("'" + ref + "?v=");
    assert.ok(versionedWithShell || versionedExplicitly, 'precached: ' + ref);
  }
  for (const asset of [
    './index.html', './manifest.webmanifest',
    './data/runtime/battle_system_v1.json', './data/runtime/quest_index_v2.json',
    './data/runtime/shop_catalog_v1.json', './data/runtime/travel_encounters_v1.json',
    './data/runtime/world_map_nodes_v1.json', './story/a_link_to_the_past.txt',
    './images/start.jpg', './assets/maps/zelda_map_hd.svg', './images/darkmap_hd.svg',
    './gifs/linkrunningtransparent.gif', './gifs/gannon.gif'
  ]) {
    assert.ok(sw.includes("'" + asset + "'"), 'precached: ' + asset);
    assert.ok(exists(asset.replace('./', '')), 'exists: ' + asset);
  }
  // Old versioned caches are deleted on activate: no mixed old/new scripts.
  assert.match(sw, /key\.startsWith\('zelda-traveler-'\) && key !== CACHE_NAME/);
  assert.match(sw, /caches\.delete\(key\)/);
  // Writes and cross-origin (Supabase) traffic are never intercepted.
  assert.match(sw, /request\.method !== 'GET'/);
  assert.match(sw, /url\.origin !== self\.location\.origin/);
  // Navigation is network-first with the cached shell as offline fallback.
  assert.match(sw, /request\.mode === 'navigate'/);
  assert.match(sw, /caches\.match\('\.\/index\.html'/);
});

test('offline registration is guarded for WebView and manifest is valid', () => {
  const html = read('index.html');
  const firstScript = read('js/core/activity-steps.js');
  assert.match(firstScript, /"serviceWorker" in navigator && window\.isSecureContext/);
  assert.match(firstScript, /navigator\.serviceWorker\.register\("\.\/sw\.js", \{ updateViaCache: "none" \}\)/);
  assert.doesNotMatch(html, /<script(?!\b[^>]*\bsrc=)/, 'CI forbids inline scripts');
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest" \/>/);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.name, 'Zelda Traveler');
  assert.equal(manifest.display, 'standalone');
  assert.ok(exists(manifest.icons[0].src));
});

test('heavy below-the-fold artwork lazy-loads, boot intro stays eager', () => {
  const html = read('index.html');
  for (const id of ['worldMapImage', 'storySceneImg', 'bossImage']) {
    const tag = html.match(new RegExp('<img[^>]*id="' + id + '"[^>]*>'))[0];
    assert.match(tag, /loading="lazy"/, id + ' lazy');
    assert.match(tag, /decoding="async"/, id + ' async decoding');
  }
  assert.match(html, /<video id="ztBootVideo"[^>]*preload="auto"/);
});

test('legacy local progress is captured once for account migration, never as guest gameplay', () => {
  const state = read('js/core/game-state.js');
  assert.match(state, /function storeZeldaGuestProgress\(\) \{[\s\S]*?captureZeldaGameState\(true\)/);
  assert.match(state, /localStorage\.getItem\("zeldaTravelerCloudPlayerIdV1"\)\)return false/);
  assert.doesNotMatch(state, /function restoreZeldaGuestProgress|initializeZeldaGuestCloudState|zeldaGuestSaveGameState/);
  assert.match(state, /if\(preserveGuestProgress&&guest&&!localStorage\.getItem\("zeldaTravelerCloudPlayerIdV1"\)\)/);
  assert.match(state, /localStorage\.removeItem\(ZELDA_GUEST_STATE_KEY\)/);
});

test('migration/restore keeps numeric completed chapters and clamps battle state', () => {
  const state = read('js/core/game-state.js');
  // completedChapters holds numbers; the string-only replaceSet wiped it.
  assert.doesNotMatch(state, /replaceSet\(completedChapters/);
  assert.match(state, /completedChapters\.clear\(\);[\s\S]*?map\(Number\)[\s\S]*?n >= 1 && n <= 14/);
  assert.match(state, /hearts: Math\.max\(1, Math\.min\(Math\.max\(3/);
  assert.match(state, /rupees: Math\.max\(0, Math\.min\(1000000/);
  assert.match(state, /defeatedBosses:[\s\S]*?new Set\(/);
  // Ledgers survive restore: daily, bonus pool, death days, incentive state.
  for (const key of ['byDate', 'bonusPoolByDate', 'deathLostDays', 'storyAdvancedByDate', 'walkingDays']) {
    assert.ok(state.includes('"' + key + '"') || state.includes(key), 'ledger restored: ' + key);
  }
  assert.match(state, /schemaVersion: 12/);
  assert.match(state, /function migrateZeldaChapterProgress/);
});

test('daily reward modal waits until startup overlay is gone', () => {
  const bonus = read('js/features/daily-bonus.js');
  const startup = read('js/inventory/quests-inventory.js');
  assert.match(bonus, /function showRewardNotices\\(\\)\\s*\\{[\\s\\S]*?if\\(document\\.body\\.classList\\.contains\\(\\"zt-loading\\"\\)\\)return;/);
  assert.match(bonus, /document\\.addEventListener\\(\\"ztStartupReady\\",showRewardNotices,\\{once:true\\}\\)/);
  assert.match(startup, /document\\.body\\.classList\\.remove\\(\\"zt-loading\\"\\);\\s*document\\.dispatchEvent\\(new Event\\(\\"ztStartupReady\\"\\)\\)/);
});

test('storage writes are quota-safe and never crash gameplay', () => {
  const steps = read('js/core/activity-steps.js');
  assert.match(steps, /originalSetItem = localStorage\.setItem\.bind\(localStorage\)/);
  assert.match(steps, /localStorage\.setItem = \(key, value\) => \{[\s\S]*?catch \(_\)/);
});

test('dark path is manual: +500 available without reward, press resolves once', () => {
  const bonus = read('js/features/daily-bonus.js');
  const html = read('index.html');
  // applyReachedRewards/backfill never auto-enters.
  const apply = bonus.slice(bonus.indexOf('function applyReachedRewards'), bonus.indexOf('function update('));
  assert.doesNotMatch(apply, /enterDarkPath\(/);
  assert.match(apply, /darkPathStatus="available"/);
  // Button exists, starts hidden, press handler guards double press.
  assert.doesNotMatch(html, /id="darkPathOffer"|id="darkPathResult"|id="darkPathNpcOffer"/);
  assert.match(bonus, /data-dark-path-enter/);
  assert.match(bonus, /enter\.disabled=true;\s*enterDarkPath\(enter\.dataset\.date\)/);
  // Resolved only inside enterDarkPath, applied milestone recorded once.
  assert.match(bonus, /record\.darkPathStatus="resolved";[\s\S]*?extraStepRewardsApplied\.push\(500\)/);
  assert.match(bonus, /Σκοτεινό μονοπάτι · πάτα για είσοδο/);
  assert.doesNotMatch(bonus, /Αυτόματη εξερεύνηση/);
  // Backfilled past-day availability stays on the 500 box (with its date);
  // the result arrives as a pop-up, no bottom panel.
  assert.match(bonus, /availableDate===date\?"":" \("\+availableDate\+"\)"/);
  assert.match(bonus, /queueRewardNotice\("Σκοτεινό μονοπάτι: "\+record\.darkPathResult\)/);
});

test('acceptance score is recorded honestly in FINDINGS, not 22/22', () => {
  const findings = read('docs/FINDINGS.md');
  assert.match(findings, /20\/22/);
  assert.doesNotMatch(findings, /22\/22 ολοκληρ/);
});

test('ALttP fidelity: dark path never grants a canonical Bottle', () => {
  const bonus = read('js/features/daily-bonus.js');
  assert.doesNotMatch(bonus, /battleState\.bottles\s*=/);
  assert.doesNotMatch(bonus, /άδειο μαγικό μπουκάλι/);
  // Golden Bee only into an already-owned empty canonical bottle.
  assert.match(bonus, /Number\(battleState\.bottles\|\|0\)>filled/);
  // Canonical bottle acquisitions remain the quest-index sources.
  const quests = read('data/runtime/quest_index_v2.json');
  for (const source of ['Bottle Merchant', 'Man Under the Bridge', 'Purple Locked Chest']) {
    assert.ok(quests.includes(source), 'canonical bottle source: ' + source);
  }
});

test('playthrough: no game progress is saved or restored without player login', () => {
  const source = read('js/core/game-state.js');
  const account = read('js/account/account-sync.js');
  assert.match(account, /showZeldaAuthGate\("Έλεγχος λογαριασμού Zelda/);
  assert.match(account, /showZeldaAuthGate\("Για να παίξεις/);
  assert.match(source, /if\(!token\|\|!isZeldaLoggedIn\(\)\|\|applyingZeldaCloudState\)return false/);
  assert.match(source, /if\(applyingZeldaCloudState\|\|!isZeldaLoggedIn\(\)\)return/);
  assert.doesNotMatch(source, /zeldaGuestSaveGameState|initializeZeldaGuestCloudState/);
});

test('playthrough: canonical sub-locations resolve to parent regions', () => {
  const source = read('js/world/world-travel.js');
  for (const alias of [
    '"cave east of lake hylia":"Lake Hylia"',
    '"broken bridge west of tower of hera":"Death Mountain"',
    '"northeast dark world — circle of stones":"Dark World"',
    '"desert palace":"Desert of Mystery"',
    '"swamp palace":"Great Swamp"',
    '"eastern palace":"Eastern Hyrule"'
  ]) assert.ok(source.includes(alias), alias);
  // Every checklist location with a canonical parent must be startable:
  // no location may be a dead end for isLocationUnlocked.
  const quest = JSON.parse(read('data/runtime/quest_index_v2.json'));
  const world = JSON.parse(read('data/runtime/travel_encounters_v1.json')).world_locations;
  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const keys = world.map(norm);
  const aliasKeys = [...source.matchAll(/"([^"]+)":"([^"]+)"/g)].map(m => norm(m[1]));
  const locations = new Set();
  (function walk(o) {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') {
      if (o.id && o.location && o.step_target) locations.add(String(o.location));
      Object.values(o).forEach(walk);
    }
  })(quest.optional_checklist);
  const dead = [...locations].filter(loc => {
    const n = norm(loc);
    return !keys.some(k => n === k || n.startsWith(k)) && !aliasKeys.includes(n);
  });
  assert.deepEqual(dead, [], 'checklist locations that can never start: ' + dead.join(', '));
});
