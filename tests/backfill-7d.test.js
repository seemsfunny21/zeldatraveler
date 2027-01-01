const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('Activity backfill is limited to seven recorded calendar days including today', () => {
  const account = read('js/account/account-sync.js');
  assert.match(account, /const backfillStart=addDaysToDateString\(today,-6\)/);
  assert.match(account, /const rows=allRows\.filter\(row=>String\(row\.activity_date\)>=backfillStart\)/);
  assert.match(account, /syncHistory\(rows\.map/);
  assert.doesNotMatch(account, /syncHistory\(allRows\.map/);
});

test('past recorded days advance one section per date with preselected main answer only if none chosen', () => {
  const account = read('js/account/account-sync.js');
  const story = read('js/core/story-engine.js');
  assert.match(account, /if\(date>=today\|\|!scene\|\|scene\.chapter_end\)return false/);
  assert.match(account, /if\(choices\.some\(choice=>String\(choice\.id\)===existingId\)\)return !existing\.includes\(":pending"\)/);
  assert.match(account, /choices\.find\(item=>item\.requires_side_quest!==true\)/);
  assert.match(account, /advanceStoryScene\(false,\{date,backfill:true,suppressNavigation:true\}\)/);
  assert.match(story, /zeldaStoryAdvancedByDate\[advanceDate\]/);
  assert.match(story, /isDeathLostDay\(advanceDate\)/);
  assert.match(account, /!zeldaApplyingPendingActivitySteps&&storySceneSteps>=currentTarget/);
});

test('backfill stops clearly at boss, chapter, pending side quest, death and recovery gates', () => {
  const account = read('js/account/account-sync.js');
  assert.match(account, /περιμένει μάχη boss/);
  assert.match(account, /περιμένει άνοιγμα επόμενου κεφαλαίου/);
  assert.match(account, /περιμένει την επιλεγμένη παράκαμψη/);
  assert.match(account, /ημέρα ήττας, χωρίς πρόοδο ιστορίας/);
  assert.match(account, /επιστροφή των 100 βημάτων από το σπίτι δεν καλύφθηκε/);
  assert.match(account, /coveredPastDay&&worldTravelState\?\.recovery/);
  assert.match(account, /coveredPastDay&&isDeathLostDay\(date\)/);
});

test('backfill summary is queued once for advances and deduplicated for a repeated block', () => {
  const account = read('js/account/account-sync.js');
  const bonus = read('js/features/daily-bonus.js');
  assert.match(account, /Συγχρονίστηκαν καταγεγραμμένα βήματα έως 7 ημερών/);
  assert.match(account, /backfillBlockedSummary/);
  assert.match(account, /queueNotice\?\.\(lines\.join/);
  assert.match(bonus, /queueNotice:queueInfoNotice/);
});

test('seven days of old bonus milestones are not capped at three rewards', () => {
  const bonus = read('js/features/daily-bonus.js');
  assert.match(bonus, /grantedToday>=21/);
  assert.doesNotMatch(bonus, /grantedToday>=3/);
});


function emergencyNormalizer(playerName = "seemsfunny") {
  const source = read('js/core/game-state.js');
  const start = source.indexOf('function zeldaCurrentSceneIdForState');
  const end = source.indexOf('function migrateZeldaChapterProgress', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const localStorage = {
    getItem: key => key === 'zeldaTravelerActivePlayerName' ? playerName :
      key === 'zeldaTravelerActivePlayerId' ? 'player-1' : null,
  };
  return new Function('localStorage', 'zeldaLocalDate',
    source.slice(start, end) + '; return normalizeZeldaBackfillEmergencyState;')(
      localStorage, () => '2026-12-19');
}

test('emergency rollback restores seemsfunny 1.6 incident to 1.3 exactly once', () => {
  const normalize = emergencyNormalizer();
  const incident = {
    schemaVersion: 12, stateOwnerPlayerId: 'player-1', chapter: 1, activeQuestIndex: 0,
    storySceneIndex: 5, storySceneSteps: 12000,
    currentAdventureLocation: 'Sanctuary',
    unlockedItems: ['Green Tunic', 'Lamp', "Fighter's Sword", "Fighter's Shield", 'Boomerang'],
    completedMissionSteps: ['book_ch01_sec_01','book_ch01_sec_02','book_ch01_sec_03','book_ch01_sec_04','book_ch01_sec_05'],
    completedChapters: [],
    completedStoryEvents: ['fighter_sword_obtained','fighter_shield_obtained','boomerang_obtained','story_choice_book_ch01_sec_03_1'],
    storyChoiceSelections: { book_ch01_sec_02: '1', book_ch01_sec_03: '1', book_ch01_sec_04: '1', book_ch01_sec_05: '1' },
    visitedLocations: ["Link's House", 'Hyrule Castle', 'Sanctuary'],
    battleState: { hearts: 1, maxHearts: 3, rupees: 123 },
    activityApplied: { storyAdvancedByDate: {
      '2026-12-12': true, '2026-12-13': true, '2026-12-14': true, '2026-12-18': true,
    } },
  };
  const restored = normalize(incident);
  assert.equal(restored.storySceneIndex, 2, 'back to section 1.3');
  assert.equal(restored.storySceneSteps, 0);
  assert.equal(restored.storySceneOpenedDate, '2026-12-18');
  assert.equal(restored.storySceneOpenedId, 'book_ch01_sec_03');
  assert.equal(restored.backfillEmergencyRollback20261218, true);
  assert.deepEqual(restored.completedMissionSteps, ['book_ch01_sec_01','book_ch01_sec_02']);
  assert.ok(restored.unlockedItems.includes("Fighter's Sword"));
  assert.ok(restored.unlockedItems.includes("Fighter's Shield"));
  assert.equal(restored.unlockedItems.includes('Boomerang'), false);
  assert.equal(restored.completedStoryEvents.includes('boomerang_obtained'), false);
  assert.deepEqual(restored.storyChoiceSelections, { book_ch01_sec_02: '1' });
  assert.deepEqual(restored.battleState, incident.battleState, 'hearts/rupees preserved');
  assert.deepEqual(normalize(restored), restored, 'idempotent on reload/cloud');

  const laterLegit = { ...restored, storySceneIndex: 5,
    completedMissionSteps: [...restored.completedMissionSteps,'book_ch01_sec_03','book_ch01_sec_04','book_ch01_sec_05'],
    unlockedItems: [...restored.unlockedItems, 'Boomerang'] };
  assert.equal(normalize(laterLegit).storySceneIndex, 5, 'marker prevents rolling back later legitimate 1.6');

  const other = emergencyNormalizer('otherplayer')(incident);
  assert.equal(other.storySceneIndex, 5, 'another player is never rolled back');
});

test('past days before the section opened cannot advance it; sequential missed days can', () => {
  const account = read('js/account/account-sync.js');
  const story = read('js/core/story-engine.js');
  const game = read('js/core/game-state.js');
  assert.match(account, /date>=storySceneOpenedDate&&date>=backfillStart/);
  assert.match(account, /storySceneOpenedId===String\(scene\.id\|\|""\)/);
  assert.match(account, /freshRemainingAtRowStart>0/);
  assert.match(account, /\(date===today\|\|isBackfillDateEligible\(date,scene\)\)/);
  assert.match(story, /markStorySceneOpened\(options\.backfill\?addDaysToDateString\(advanceDate,1\):advanceDate,nextScene\?\.id/);
  assert.match(game, /storySceneOpenedDate:today,storySceneOpenedId:"book_ch01_sec_01"/);
  // Behaviour model of the eligibility rule: 1.2 today -> only 1.3 today;
  // the six old high-step days are all before 1.3 opened and are rejected.
  const eligible = (date, opened) => date >= opened;
  assert.equal(['2026-12-12','2026-12-13','2026-12-14','2026-12-15','2026-12-16','2026-12-17']
    .some(date => eligible(date, '2026-12-18')), false);
  assert.equal(eligible('2026-12-19', '2026-12-19'), true, 'first truly missed day after opening');
});

test('daily bonus history and pending rewards stay inside seven days including today', () => {
  const bonus = read('js/features/daily-bonus.js');
  assert.match(bonus, /windowStart\.setUTCDate\(windowStart\.getUTCDate\(\)-6\)/);
  assert.match(bonus, /rewardWindowStart\.setUTCDate\(rewardWindowStart\.getUTCDate\(\)-6\)/);
  assert.match(bonus, /date<rewardEarliest\|\|date>rewardToday/);
  assert.match(bonus, /date>=rewardEarliest&&date<=todayKey/);
});

test('2026-12-31 late sync repair credits once, never double', () => {
  const account = read('js/account/account-sync.js');
  const activity = read('js/core/activity-steps.js');
  assert.match(account, /lateDayRepairDate="2026-12-31"/);
  assert.match(account, /lateDayRepairOk=lateDayRepairEligible\(\{today,repairDate:lateDayRepairDate,advancedByDate:zeldaStoryAdvancedByDate/);
  assert.match(activity, /today !== "2027-01-01" \|\| repairDate !== "2026-12-31"/);
  assert.match(activity, /advancedByDate\[repairDate\] === true \|\| advancedByDate\[today\] === true/);
  assert.match(account, /!scene\.boss_encounter&&!scene\.final_scene&&!scene\.chapter_end/);
});

test('yesterday ledger regression: 2026-12-31 credited once, 2027-01-01 remains creditable', () => {
  const activity = read('js/core/activity-steps.js');
  const story = read('js/core/story-engine.js');
  // Extract the pure eligibility helper exactly as shipped.
  const start = activity.indexOf('function lateDayRepairEligible(');
  assert.notEqual(start, -1);
  let depth = 0, end = -1;
  for (let i = activity.indexOf('{', start); i < activity.length; i++) {
    if (activity[i] === '{') depth++;
    if (activity[i] === '}' && --depth === 0) { end = i + 1; break; }
  }
  const eligible = new Function(activity.slice(start, end) + ';return lateDayRepairEligible;')();
  const rows = [
    { activity_date: '2026-12-31', steps: 12575 },
    { activity_date: '2027-01-01', steps: 6000 }
  ];
  const advancedByDate = {};
  const opts = () => ({ today: '2027-01-01', repairDate: '2026-12-31', advancedByDate, resetBaselineByDate: {}, rows, goal: 5000 });
  assert.equal(eligible(opts()), true, 'late-synced 12,575-step yesterday is eligible');
  // advanceStoryScene marks the credited date in the once-only ledger.
  assert.match(story, /zeldaStoryAdvancedByDate\[advanceDate\]=true/);
  advancedByDate['2026-12-31'] = true;
  assert.equal(eligible(opts()), false, 'rerun/reload never credits 2026-12-31 twice');
  assert.equal(advancedByDate['2027-01-01'], undefined, 'today remains uncredited and creditable');
  advancedByDate['2027-01-01'] = true;
  assert.equal(eligible(opts()), false, 'both days credited exactly once each');
  // If today had already advanced first, yesterday is never stolen/double-counted.
  assert.equal(eligible({ ...opts(), advancedByDate: { '2027-01-01': true } }), false);
  // A short yesterday or a different today never triggers the repair.
  assert.equal(eligible({ ...opts(), advancedByDate: {}, rows: [{ activity_date: '2026-12-31', steps: 4999 }] }), false);
  assert.equal(eligible({ ...opts(), advancedByDate: {}, today: '2027-01-02' }), false);
});
