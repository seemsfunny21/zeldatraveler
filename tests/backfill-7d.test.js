const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('Activity backfill is limited to seven recorded calendar days including today', () => {
  const account = read('js/account/account-sync.js');
  assert.match(account, /const backfillStart=addDaysToDateString\(today,-6\)/);
  assert.match(account, /const rows=allRows\.filter\(row=>String\(row\.activity_date\)>=backfillStart\)/);
  assert.match(account, /syncHistory\(allRows\.map/);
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
  assert.match(bonus, /queueNotice:queueRewardNotice/);
});

test('seven days of old bonus milestones are not capped at three rewards', () => {
  const bonus = read('js/features/daily-bonus.js');
  assert.match(bonus, /grantedToday>=21/);
  assert.doesNotMatch(bonus, /grantedToday>=3/);
});
