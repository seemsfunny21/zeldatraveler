const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const readJson = file => JSON.parse(read(file));

function extract(source, signature) {
  const start = source.indexOf(signature);
  assert.notEqual(start, -1, 'Missing: ' + signature);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error('Unclosed: ' + signature);
}

test('SPEC §4 full map has no fog of war overlay', () => {
  const source = read('js/world/world-map-nodes.js');
  assert.match(source, /removeMapFog\(\)/);
  assert.doesNotMatch(source, /function fogCellOpacity|renderFog\(/);
  assert.match(read('css/core/style.css'), /\.world-map-fog\{display:none!important\}/);
});

test('SPEC §4 Dark World map stays locked until a Dark World destination unlocks', () => {
  const source = read('js/world/world-map-nodes.js');
  assert.match(source, /function darkWorldUnlocked\(\)/);
  assert.match(source, /DARK_DESTINATIONS\.some\(name=>window\.ZeldaWorldTravel\?\.isLocationUnlocked\?\.\(name\)\)/);
  assert.match(source, /if\(activeWorld\(\)!=="dark"&&!darkWorldUnlocked\(\)\)return;/,
    'toggle cannot preview the Dark World early');
  assert.match(source, /button\.disabled=darkLocked&&world!=="dark";/);
});

test('SPEC §9 consistency incentives are +15/+20/+30% and decay with inactivity', () => {
  const source = read('js/features/daily-bonus.js');
  const ctx = vm.createContext({});
  vm.runInContext([
    'const validDate=value=>/^\\d{4}-\\d{2}-\\d{2}$/.test(String(value||""));',
    extract(source, 'function incentivePercentForStreak('),
    extract(source, 'function incentiveStreak('),
    extract(source, 'function incentivePercent('),
    'globalThis.api = { incentivePercentForStreak, incentiveStreak, incentivePercent };'
  ].join('\n'), ctx);
  const met = days => Object.fromEntries(days.map(d => [d, { earnedSteps: 6000, goalSteps: 5000 }]));
  const week = ['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07'];
  assert.equal(ctx.api.incentivePercent(met(week.slice(0, 2)), '2026-12-02'), 0);
  assert.equal(ctx.api.incentivePercent(met(week.slice(0, 3)), '2026-12-03'), 15);
  assert.equal(ctx.api.incentivePercent(met(week.slice(0, 5)), '2026-12-05'), 20);
  assert.equal(ctx.api.incentivePercent(met(week), '2026-12-07'), 30);
  // Last-week window: goal days older than seven calendar days no longer
  // count, so inactivity decays the incentive as days fall out of the week.
  assert.equal(ctx.api.incentiveStreak(met(week), '2026-12-09'), 6);
  assert.equal(ctx.api.incentiveStreak(met(week), '2026-12-10'), 5);
  assert.equal(ctx.api.incentivePercent(met(week), '2026-12-10'), 20);
  assert.equal(ctx.api.incentivePercent(met(week), '2026-12-12'), 15);
  assert.equal(ctx.api.incentivePercent(met(week), '2026-12-15'), 0);
  // Today not met yet does not decay the streak before the day ends: the
  // window is the last seven completed days.
  assert.equal(ctx.api.incentivePercent(met(week), '2026-12-08'), 30);
  // The eighth day back never counts.
  const old = met(['2026-11-30', '2026-12-01', '2026-12-02']);
  assert.equal(ctx.api.incentiveStreak(old, '2026-12-08'), 2);
  assert.equal(ctx.api.incentivePercent(old, '2026-12-08'), 0);
  // A missed goal day inside the week simply does not add to the streak.
  const missed = { ...met(week.slice(0, 3)), '2026-12-04': { earnedSteps: 100, goalSteps: 5000 } };
  assert.equal(ctx.api.incentiveStreak(missed, '2026-12-05'), 3);
});

test('SPEC §9 streak counts last-week step history without app-open days', () => {
  const source = read('js/features/daily-bonus.js');
  const ctx = vm.createContext({});
  vm.runInContext([
    'let dailyAdventureState = {};',
    'const validDate=value=>/^\\d{4}-\\d{2}-\\d{2}$/.test(String(value||""));',
    'const save=()=>{};',
    'const EXTRA_STEP_THRESHOLDS=[500,1000,1500,2000];',
    extract(source, 'function incentivePercentForStreak('),
    extract(source, 'function incentiveStreak('),
    extract(source, 'function incentivePercent('),
    extract(source, 'function dayRecord('),
    extract(source, 'function syncHistory('),
    'globalThis.api = { syncHistory, incentivePercent, state: () => dailyAdventureState };'
  ].join('\n'), ctx);
  // Seven goal days walked but the app was never opened: history sync alone
  // must build the full +30% streak.
  const rows = ['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07']
    .map(date => ({ date, earnedSteps: 6000 }));
  assert.equal(ctx.api.syncHistory(rows, '2026-12-07', 5000), true);
  assert.equal(ctx.api.incentivePercent(ctx.api.state(), '2026-12-07'), 30);
  // Re-syncing the same history is idempotent: no change, same streak.
  assert.equal(ctx.api.syncHistory(rows, '2026-12-07', 5000), false);
  assert.equal(ctx.api.incentivePercent(ctx.api.state(), '2026-12-07'), 30);
  // A lower re-sync never lowers a recorded day; a higher total updates it.
  assert.equal(ctx.api.syncHistory([{ date: '2026-12-07', earnedSteps: 100 }], '2026-12-07', 5000), false);
  assert.equal(ctx.api.state()['2026-12-07'].earnedSteps, 6000);
  // Rows older than the last week are ignored entirely.
  assert.equal(ctx.api.syncHistory([{ date: '2026-11-20', earnedSteps: 9000 }], '2026-12-07', 5000), false);
  assert.equal(ctx.api.state()['2026-11-20'], undefined);
  // Locked math: a goal recorded under the old adaptive system is
  // normalized to the fixed 5,000 story goal on sync.
  ctx.api.state()['2026-12-06'].goalSteps = 8000;
  ctx.api.syncHistory([{ date: '2026-12-06', earnedSteps: 6500 }], '2026-12-07', 5000);
  assert.equal(ctx.api.state()['2026-12-06'].goalSteps, 5000);
  assert.equal(ctx.api.incentivePercent(ctx.api.state(), '2026-12-07'), 30,
    'all seven days meet the fixed 5,000 goal');
  // Daily bonus milestones backfill too: 6,000 earned vs 5,000 goal is
  // 1,000 extra steps, so the 500 and 1,000 milestones unlock retroactively.
  assert.deepEqual([...ctx.api.state()['2026-12-07'].extraStepMilestones], [500, 1000]);
  // Both allocation paths backfill history before reading the percent.
  assert.match(read('js/core/activity-steps.js'), /ZeldaDailyBonus\.syncHistory\(/);
  assert.match(read('js/account/account-sync.js'), /ZeldaDailyBonus\.syncHistory\(/);
});

test('SPEC §9 incentive credit never inflates real steps or the main story', () => {
  const sync = read('js/account/account-sync.js');
  assert.match(sync, /incentiveRemainder/);
  assert.match(sync, /const consumed=Math\.min\(realRemaining,Math\.ceil\(creditUsed\/\(1\+percent\/100\)\)\);/,
    'real steps consumed once; bonus is exploration credit only');
  const travel = read('js/world/world-travel.js');
  assert.match(travel, /route\.incentiveCredit/);
  assert.match(travel, /worldTravelState\.lastProcessedByDate\[date\]=Math\.max\(previous,earned\);/,
    'route ledger still tracks real steps, so reloads cannot double-count');
  const activity = read('js/core/activity-steps.js');
  assert.match(activity, /const CAMPAIGN_TOTAL_STEPS = STORY_SECTION_COUNT \* DAILY_COUNTED_CAP_STEPS; \/\/ 852,000/, 'campaign total is 71 sections x 12,000 counted steps');
});

test('SPEC §7/§8 shop purchases check balance and item prerequisites', () => {
  const catalog = readJson('data/runtime/shop_catalog_v1.json');
  const wares = catalog.shops.flatMap(shop => shop.wares.map(ware => ({ shop: shop.id, ...ware })));
  for (const ware of wares) assert.ok(Number.isInteger(ware.price) && ware.price > 0, ware.id + ' has a positive price');
  const redShield = wares.find(w => w.id === 'red_shield');
  assert.deepEqual(redShield.requiresItems, ["Fighter's Shield"], 'Red Shield upgrade requires Fighter\'s Shield');
  const superBomb = wares.find(w => w.id === 'super_bomb');
  assert.deepEqual(superBomb.requiresItems, ['Bombs']);
  assert.deepEqual(superBomb.requiresChapters, [11, 12]);
  for (const shield of wares.filter(w => w.id === 'fighter_shield')) {
    assert.deepEqual(shield.requiresNot, ["Fighter's Shield", 'Red Shield', 'Mirror Shield'],
      'cannot buy a lower shield tier after a higher one');
  }
  const town = read('js/world/town-services.js');
  assert.match(town, /if\(ware\.arrows&&!unlockedItemNames\.has\("Bow"\)\)return "Χρειάζεσαι πρώτα το Τόξο\.";/,
    'arrows cannot be bought before the Bow');
  assert.match(town, /ware\.requiresItems\?\.some\(item=>!unlockedItemNames\.has\(item\)\)/);
  assert.match(town, /if\(Math\.floor\(Number\(battleState\.rupees\|\|0\)\)<price\)return "Δεν έχεις αρκετά Rupees\.";/);
  assert.match(town, /battleState\.rupees=Math\.max\(0,Math\.floor\(Number\(battleState\.rupees\|\|0\)\)-price\);/,
    'balance never goes negative');
});

test('SPEC §8 unique shop purchases are idempotent and persist across reload', () => {
  const town = read('js/world/town-services.js');
  assert.match(town, /if\(ware\.unlock&&unlockedItemNames\.has\(ware\.unlock\)\)return "Το αντικείμενο βρίσκεται ήδη στο Inventory\.";/,
    'second purchase of a unique item is blocked, so no double charge/item');
  assert.match(town, /let buying=false;/);
  assert.match(town, /if\(buying\)return;/, 're-entrant double click cannot buy twice');
  assert.match(town, /if\(ware\.unlock\)\{unlockedItemNames\.add\(ware\.unlock\);localStorage\.setItem\("zeldaTravelerUnlockedItems"/,
    'purchased unlock is written to local storage immediately');
});

test('SPEC §6 boss hearts/fairies are earned, not freely editable', () => {
  const index = read('index.html');
  assert.match(index, /id="bossCurrentHearts"[^>]*readonly/);
  assert.match(index, /id="bossFairyPlus" type="button" disabled/);
  assert.match(index, /id="bossFairyMinus" type="button" disabled/);
  const story = read('js/core/story-engine.js');
  assert.doesNotMatch(story, /battleState\.fairies=Math\.min\(4,battleState\.fairies\+1\)/,
    'no free fairy increment remains');
  assert.doesNotMatch(story, /bossCurrentHearts"\)\.addEventListener\("change"/,
    'hearts cannot be typed in before a boss fight');
  // Death consequences from Phase 1 still apply to bosses and travel.
  assert.match(story, /const deathLostDate=registerDeathDayLoss\(\);/);
  assert.match(read('js/world/world-travel.js'), /registerDeathDayLoss/);
});

test('Half Magic halves travel magic cost only after it is earned', () => {
  const travel = read('js/world/world-travel.js');
  const ctx = vm.createContext({ config: { combat: { magic_cost: 20 } }, unlockedItemNames: new Set() });
  vm.runInContext(extract(travel, 'function magicCost()') + '\nglobalThis.cost = magicCost;', ctx);
  assert.equal(ctx.cost(), 20);
  ctx.unlockedItemNames.add('Half Magic');
  assert.equal(ctx.cost(), 10);
});

test('Phase 2 cache-busting is unified for WebView delivery', () => {
  const index = read('index.html');
  const versions = [...index.matchAll(/\?v=([0-9a-z-]+)/g)].map(m => m[1]);
  assert.ok(versions.length >= 21);
  assert.equal(new Set(versions).size, 1);
  assert.match(versions[0], /^\d{8}-[a-z0-9-]+$/);
});

test('all side quests share one persistent 2,000-real-step daily budget', () => {
  const activity = read('js/core/activity-steps.js');
  const ctx = vm.createContext({
    zeldaSideQuestStepsByDate: {},
    zeldaBonusPoolByDate: {},
    zeldaAppliedByDate: {},
  });
  vm.runInContext([
    'const SIDE_QUEST_MAX_STEPS = 2000;',
    'function bonusPoolAmount(value){return Math.min(SIDE_QUEST_MAX_STEPS,Math.max(0,Math.floor(Number(value)||0)));}',
    extract(activity, 'function sideQuestBudgetUsed('),
    extract(activity, 'function sideQuestBudgetRemaining('),
    'globalThis.api={used:sideQuestBudgetUsed,remaining:sideQuestBudgetRemaining};'
  ].join('\n'), ctx);
  assert.equal(ctx.api.remaining('2026-12-23'), 2000, 'a new date starts with one shared allowance');
  ctx.zeldaSideQuestStepsByDate['2026-12-23'] = 1000;
  assert.equal(ctx.api.remaining('2026-12-23'), 1000, 'the second quest sees only the unused half');
  ctx.zeldaSideQuestStepsByDate['2026-12-23'] = 2000;
  assert.equal(ctx.api.remaining('2026-12-23'), 0, 'completing the daily budget cannot reopen it');
  // Existing cloud saves migrate from their old remaining-pool ledger.
  delete ctx.zeldaSideQuestStepsByDate['2026-12-23'];
  ctx.zeldaBonusPoolByDate['2026-12-23'] = 1450;
  assert.equal(ctx.api.used('2026-12-23'), 550);
  assert.equal(ctx.api.remaining('2026-12-23'), 1450);
  // A processed day with no remaining pool fails closed rather than granting
  // a fresh allowance when another side quest is started later.
  delete ctx.zeldaBonusPoolByDate['2026-12-23'];
  ctx.zeldaAppliedByDate['2026-12-23'] = 15324;
  assert.equal(ctx.api.remaining('2026-12-23'), 0);
  const sync = read('js/account/account-sync.js');
  assert.match(sync, /Math\.min\(sourceRemaining,sideQuestBudgetRemaining\(date\)\)/);
  assert.match(sync, /zeldaSideQuestStepsByDate\[date\]=sideQuestBudgetUsed\(date\)\+consumed/);
  assert.match(sync, /Math\.min\(bonusPoolAmount\(leftover\),sideQuestBudgetRemaining\(date\),Math\.max\(0,Math\.floor\(Number\(dailyRemaining\)\|\|0\)\)\)/);
  const game = read('js/core/game-state.js');
  assert.match(game, /sideQuestStepsByDate: pruneDates/);
  assert.match(game, /applied\.sideQuestStepsByDate/);
});

test('steps above the 12,000 daily cap accumulate for subquests without double credit', () => {
  const activity = read('js/core/activity-steps.js');
  const ctx = vm.createContext({});
  vm.runInContext([
    'const DAILY_COUNTED_CAP_STEPS = 12000;',
    'const SIDE_QUEST_MAX_STEPS = 2000;',
    extract(activity, 'function calculateSideQuestExtraStepCredit('),
    'globalThis.credit = calculateSideQuestExtraStepCredit;'
  ].join('\n'), ctx);
  assert.equal(ctx.credit(12000), 0, 'the first 12,000 steps stay in the daily allocation');
  assert.equal(ctx.credit(14500), 2500, 'all steps above the daily cap are credited');
  assert.equal(ctx.credit(14500, 500), 2000, 'legacy side-quest consumption is not counted twice');
  assert.equal(ctx.credit(17000, 0, 4000), 1000, 'a repeated sync credits only the new increase');
  assert.equal(ctx.credit(10000), 0);
  const sync = read('js/account/account-sync.js');
  assert.match(sync, /date<zeldaSideQuestExtraStepsStartDate\)continue/);
  assert.match(sync, /zeldaSideQuestExtraStepsTotal\+=delta/);
  assert.match(sync, /allocateSideQuestExtraSteps\(\)/);
  assert.match(sync, /const reserveBonusPool=\(date,total,leftover,dailyRemaining=DAILY_COUNTED_CAP_STEPS\)=>/);
  assert.match(sync, /allocateToSideQuest\(sideQuest,Math\.min\(leftover,dailyRemaining\),date,dailyRemaining\)/);
  assert.match(sync, /allocateToSideQuest\(sideQuest,Math\.min\(remaining,dailyRemaining\),date,dailyRemaining\)/);
  const game = read('js/core/game-state.js');
  assert.match(game, /sideQuestExtraStepsByDate: pruneDates/);
  assert.match(game, /applied\.sideQuestExtraStepsConsumed/);
  const ui = read('index.html');
  assert.match(ui, /ΠΡΟΟΔΟΣ ΥΠΟ-ΑΠΟΣΤΟΛΩΝ/);
  assert.match(ui, /sideQuestExtraStepsAvailable/);
});

test('recent days that did not pass the main mission help the bonus quest up to 2,000', () => {
  const activity = read('js/core/activity-steps.js');
  const ctx = vm.createContext({});
  vm.runInContext([
    'const SIDE_QUEST_MAX_STEPS = 2000;',
    extract(activity, 'function bonusPoolAmount('),
    'globalThis.pool = bonusPoolAmount;'
  ].join('\n'), ctx);
  assert.equal(ctx.pool(1500), 1500, 'uncredited steps stay reserved for the bonus quest');
  assert.equal(ctx.pool(9000), 2000, 'reservation caps at the 2,000-step daily bonus budget');
  assert.equal(ctx.pool(0), 0);
  assert.equal(ctx.pool(-50), 0);
  const sync = read('js/account/account-sync.js');
  // Main story is fed first from fresh steps; reserved pool steps can only
  // explore a bonus quest, and a death-lost day never feeds the main story.
  assert.match(sync, /const bonusPool=Math\.min\(remaining,bonusPoolAmount\(zeldaBonusPoolByDate\[date\]\)\);/);
  assert.match(sync, /let fresh=remaining-bonusPool;/);
  assert.match(sync, /const amount=Math\.min\(fresh,sceneAvailable\);/);
  assert.match(sync, /!isDeathLostDay\(date\)/);
  // Leftover is reserved, not discarded, and the applied ledger stays short
  // by exactly the pool so re-syncing the same week cannot double-count.
  assert.match(sync, /const reserveBonusPool=\(date,total,leftover,dailyRemaining=DAILY_COUNTED_CAP_STEPS\)=>\{/);
  assert.match(sync, /zeldaAppliedByDate\[date\]=Math\.max\(0,total-pool\);/);
  assert.doesNotMatch(sync, /zeldaAppliedByDate\[date\]=total;persistZeldaActivityLedgers\(\);continue;/,
    'no path discards a whole day of steps anymore');
  // Pool ledger persists locally and in the cloud game state.
  assert.match(sync, /zeldaAppliedKey\("bonusPoolByDate"\)/);
  const game = read('js/core/game-state.js');
  assert.match(game, /bonusPoolByDate: pruneDates\(JSON\.parse\(JSON\.stringify\(zeldaBonusPoolByDate\)\),180\)/);
  assert.match(game, /applied\.bonusPoolByDate/);
});
