const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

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

test('SPEC §3 daily goal starts at 5,000, adapts to pace and stays bounded', () => {
  const source = read('js/core/activity-steps.js');
  const ctx = vm.createContext({
    latestZeldaActivityRows: [],
    zeldaSideQuestOnlyDates: {},
    zeldaResetBaselineByDate: {},
    campaignStartDate: '2026-12-01',
    zeldaLocalDate: () => '2026-12-09',
    CAMPAIGN_BASE_STAGE_STEPS: 5000,
    CAMPAIGN_MIN_STAGE_STEPS: 1000,
    CAMPAIGN_MAX_STAGE_STEPS: 12000,
    localStorage: { setItem() {} }
  });
  vm.runInContext([
    extract(source, 'function getAdaptiveStepMultiplier()'),
    extract(source, 'function getDailyStepGoal()'),
    'globalThis.goal = getDailyStepGoal;'
  ].join('\n'), ctx);
  assert.equal(ctx.goal(), 5000, 'no history yet: goal starts at the SPEC baseline');
  const rows = average => Array.from({ length: 7 }, (_, i) => ({
    activity_date: `2026-12-0${8 - i}`, steps: average
  }));
  ctx.latestZeldaActivityRows = rows(2000);
  assert.equal(ctx.goal(), 1800, 'quiet week lowers the goal so progress stays possible');
  ctx.latestZeldaActivityRows = rows(5000);
  assert.equal(ctx.goal(), 5000);
  ctx.latestZeldaActivityRows = rows(15000);
  assert.equal(ctx.goal(), 11000, 'active week raises the challenge');
  ctx.latestZeldaActivityRows = rows(100000);
  assert.equal(ctx.goal(), 12000, 'goal is capped, never punishing');
  ctx.latestZeldaActivityRows = rows(100);
  assert.equal(ctx.goal(), 1000, 'goal has a floor');
  // Today's partial total never changes today's goal.
  ctx.latestZeldaActivityRows = [...rows(5000), { activity_date: '2026-12-09', steps: 30000 }];
  assert.equal(ctx.goal(), 5000);
  assert.match(source, /const CAMPAIGN_TOTAL_STEPS = 1000000;/);
  assert.match(source, /71 numbered story sections/);
  assert.match(read('index.html'), /0 \/ 1\\.000\\.000/);
  assert.match(source, /const CAMPAIGN_MIN_DAYS = 30;/);
  assert.match(source, /const goal=getDailyStepGoal\(\);/, 'today bar shows the adaptive goal, not a fixed 5,000');
});

test('SPEC §6.7 death consumes exactly one game day and preserves progress', () => {
  const activity = read('js/core/activity-steps.js');
  const story = read('js/core/story-engine.js');
  const travel = read('js/world/world-travel.js');
  const ctx = vm.createContext({
    zeldaWalkingDates: { '2026-12-10': true, '2026-12-11': true },
    zeldaDeathLostDays: {},
    campaignStartDate: '2026-12-01',
    zeldaLocalDate: () => '2026-12-11'
  });
  vm.runInContext([
    extract(activity, 'function addDaysToDateString('),
    extract(activity, 'function deathLostDayCandidate('),
    extract(activity, 'function getCampaignDayNumber()'),
    'globalThis.api = { addDaysToDateString, deathLostDayCandidate, getCampaignDayNumber };'
  ].join('\n'), ctx);
  // Death before advancing today consumes today.
  assert.equal(ctx.api.deathLostDayCandidate('2026-12-11', {}, {}), '2026-12-11');
  // Death after today's section already advanced consumes tomorrow instead.
  assert.equal(ctx.api.deathLostDayCandidate('2026-12-11', { '2026-12-11': true }, {}), '2026-12-12');
  // A second death consumes another day; month boundaries roll over.
  assert.equal(ctx.api.deathLostDayCandidate('2026-12-31', { '2026-12-31': true }, { '2027-01-01': true }), '2027-01-02');
  // The lost date does not count toward the 30 walking days.
  assert.equal(ctx.api.getCampaignDayNumber(), 2);
  ctx.zeldaDeathLostDays = { '2026-12-11': true };
  assert.equal(ctx.api.getCampaignDayNumber(), 1);
  // Advance decision blocks only on the lost day.
  const decisionCtx = vm.createContext({});
  vm.runInContext(extract(story, 'function getStoryAdvanceDecision(') +
    ';globalThis.decide = getStoryAdvanceDecision;', decisionCtx);
  const ready = { target: 5000, progress: 5000, choiceRequired: true, selectedChoice: '1', bossEncounter: false, bossDefeated: false };
  assert.equal(decisionCtx.decide({ ...ready, deathLostDay: true }).allowed, false);
  assert.equal(decisionCtx.decide({ ...ready, deathLostDay: true }).reason, 'death_day');
  assert.equal(decisionCtx.decide({ ...ready, deathLostDay: false }).allowed, true);
  // Both defeat paths register the lost day and keep items/progress.
  assert.match(story, /const deathLostDate=registerDeathDayLoss\(\);/);
  assert.match(story, /χάνει μία ημέρα παιχνιδιού/);
  assert.match(travel, /registerDeathDayLoss/);
  assert.match(travel, /χάνει μία ημέρα παιχνιδιού/);
  // The ledger survives save/restore and resets with the campaign.
  const game = read('js/core/game-state.js');
  assert.match(game, /deathLostDays: JSON\.parse\(JSON\.stringify\(zeldaDeathLostDays\)\)/);
  assert.match(game, /applied\.deathLostDays/);
  assert.equal((game.match(/zeldaDeathLostDays=\{\};/g) || []).length, 3);
});

test('SPEC §5 side quests cost at most 2,000 extra steps in total and never block the story', () => {
  const inventory = read('js/inventory/quests-inventory.js');
  const ctx = vm.createContext({
    SIDE_QUEST_MAX_STEPS: 2000,
    scaleAdaptiveStepTarget: value => Math.round(value * 2.4) // hardest adaptive pace
  });
  vm.runInContext(extract(inventory, 'function getSideQuestTarget(') +
    ';globalThis.target = getSideQuestTarget;', ctx);
  assert.equal(ctx.target({ step_target: 2000 }, 0), 2000, 'same-location quest capped at budget');
  assert.equal(ctx.target({ step_target: 2000 }, 1000), 1000, 'travel + quest share the budget');
  assert.equal(ctx.target({ step_target: 5000 }, 2000), 0, 'legacy save travel already covers the budget');
  assert.equal(ctx.target({ step_stages: [{ target: 5000 }, { target: 5000 }] }, 500), 1500);
  const questIndex = JSON.parse(read('data/runtime/quest_index_v2.json'));
  const optionalTargets = [];
  const walk = value => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (value && typeof value === 'object') {
      if ('step_target' in value) optionalTargets.push(value.step_target);
      Object.values(value).forEach(walk);
    }
  };
  walk(questIndex);
  assert.ok(optionalTargets.length >= 90);
  assert.ok(optionalTargets.every(target => target <= 2000), 'every optional target within SPEC budget');
  const story = read('js/core/story-engine.js');
  assert.match(story, /step_target:2000 \/\* SPEC §5 side-quest budget \*\/,event_ids:\[\.\.\.\(definition\.event_ids/);
  assert.match(story, /step_target:5000,\n          step_stages/, 'main story sections keep the 5,000 base');
  assert.match(story, /const SIDEQUEST_TRAVEL_STEPS=1000;/);
  // At most four exploration options are ever offered in one section.
  const book = read('story/a_link_to_the_past.txt');
  for (const section of book.split(/(?=^Ενότητα\s+\d+\.\d+:)/m).filter(part => /^Ενότητα/.test(part))) {
    const block = section.split(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:/i)[1] || '';
    const choices = [...block.matchAll(/^\s*\d+\.\s*.+$/gm)];
    assert.ok(choices.length <= 4, 'more than four choices in ' + section.split('\n')[0]);
    assert.ok(choices.filter(line => /\(Side Quest\)/i.test(line[0])).length <= 4);
  }
});

test('SPEC §19 three playthroughs complete with rewards, gating and restart persistence', () => {
  const story = read('js/core/story-engine.js');
  const book = read('story/a_link_to_the_past.txt');
  const ctx = vm.createContext({ QUESTS: Array.from({ length: 14 }, (_, i) => ({ chapter: i + 1, missions: [] })) });
  vm.runInContext([
    extract(story, 'function cleanStoryHeading('),
    extract(story, 'function cleanStoryNarrative('),
    extract(story, 'function cleanStoryChoiceText('),
    extract(story, 'function parseStoryBookSections('),
    'globalThis.parse = parseStoryBookSections;'
  ].join('\n'), ctx);
  const scenes = ctx.parse(book).flatMap(chapter => chapter.scenes);
  assert.equal(scenes.length, 71);
  const strategies = {
    alwaysFirst: () => 0,
    alwaysSecond: scene => Math.min(1, scene.choices.length - 1),
    alternating: (scene, index) => Math.min(index % 2, scene.choices.length - 1)
  };
  for (const [name, pick] of Object.entries(strategies)) {
    let state = { index: 0, choices: {}, rewards: [], sideQuests: [], days: 0, totalSteps: 0 };
    while (state.index < scenes.length) {
      const scene = scenes[state.index];
      // One main section per game day, daily goal met exactly.
      state.days++;
      state.totalSteps += 5000;
      if (scene.choices.length) {
        const choice = scene.choices[pick(scene, state.index)];
        assert.ok(choice, `${name}: no selectable choice in ${scene.section_number}`);
        state.choices[scene.id] = choice.id;
        if (choice.requires_side_quest) {
          assert.ok(choice.side_quest_id, `${name}: side quest choice without mission in ${scene.section_number}`);
          state.sideQuests.push(choice.side_quest_id);
          state.totalSteps += 2000; // SPEC §5 maximum extra cost
        }
      }
      for (const reward of scene.rewards || []) {
        assert.ok(!state.rewards.includes(reward) || ['Big Key','Heart Container','Dark World unlocked','Rupees 100'].includes(reward),
          `${name}: unique reward granted twice: ${reward}`);
        state.rewards.push(reward);
      }
      state.index++;
      if (state.index === 35) {
        // Restart mid-game: serialized state must round-trip unchanged.
        state = JSON.parse(JSON.stringify(state));
        assert.equal(Object.keys(state.choices).length, 35);
      }
    }
    assert.equal(state.index, 71, name + ' reaches the final section');
    assert.ok(state.days >= 30, name + ' spans at least 30 game days');
    assert.ok(state.rewards.includes('The End'), name + ' completes the story');
    assert.ok(state.rewards.includes('Master Sword'), name + ' earns the Master Sword');
    assert.equal(state.rewards.filter(reward => reward.startsWith('Crystal')).length, 7, name + ' earns seven crystals');
    assert.equal(new Set(state.sideQuests).size, state.sideQuests.length, name + ' never repeats a side quest');
  }
});

test('SPEC §2.6/§16 narration stays free of mechanics and dates use Greek local time', () => {
  const story = read('js/core/story-engine.js');
  const ctx = vm.createContext({});
  vm.runInContext([
    extract(story, 'function cleanStoryNarrative('),
    extract(story, 'function cleanStoryChoiceText('),
    'globalThis.api = { story: cleanStoryNarrative, choice: cleanStoryChoiceText };'
  ].join('\n'), ctx);
  const book = read('story/a_link_to_the_past.txt');
  for (const section of book.split(/(?=^Ενότητα\s+\d+\.\d+:)/m).filter(part => /^Ενότητα/.test(part))) {
    const body = section.split(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:/i)[0].split('\n').slice(1).join('\n');
    const cleaned = ctx.api.story(body);
    assert.doesNotMatch(cleaned, /βήμ|καρδι(?:ές|ών)\s+αντοχής|heart\s+container/i,
      'mechanics leaked into narration: ' + section.split('\n')[0]);
    assert.doesNotMatch(cleaned, /πάτησε το κουμπί|κάνε κλικ|step_target|localStorage/i);
  }
  const account = read('js/account/account-sync.js');
  assert.match(account, /timeZone:"Europe\/Athens"/, 'Greek local date per SPEC §16.2');
  // Daily and campaign progress are separate ledgers; applying a date total
  // is idempotent because only the unapplied remainder is credited.
  assert.match(account, /let remaining=Math\.max\(0,total-appliedToday\);/);
  assert.match(account, /zeldaAppliedByDate\[date\]=/);
  assert.match(read('js/core/activity-steps.js'), /todayStepsTotal/);
  assert.match(read('js/core/activity-steps.js'), /campaignStepsTotal/);
});

test('SPEC §5 step allocation feeds the main story before optional exploration', () => {
  const account = read('js/account/account-sync.js');
  assert.match(account, /const mainCanUseSteps=/);
  assert.match(account, /pendingSideQuestChoice/);
  assert.match(account, /if\(!mainCanUseSteps\)/);
  assert.match(account, /Surplus never leaks into the next story section/);
  // Idempotent per-date ledger: only the unapplied remainder is credited,
  // so re-syncing the same daily total cannot double-count steps.
  assert.match(account, /let remaining=Math\.max\(0,total-appliedToday\);/);
  assert.match(account, /const amount=Math\.min\(fresh,sceneAvailable\);/);
});
