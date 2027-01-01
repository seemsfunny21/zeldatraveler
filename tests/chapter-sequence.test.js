const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = f => fs.readFileSync(f, 'utf8');

// Clean chapter sequence (2026-12-30), from the seemsfunny report:
// 2.5 boss won 2026-12-29 11:40 Athens, choice committed, chapter 3
// opened and 3.1 also completed the same day (12,950 steps), landing
// on 3.2. Story victory text showed before the fight, choices were
// tappable before the boss, and two boss victory displays stacked.

const BOSS_SECTIONS = ['1.6','2.5','3.5','4.5','6.5','7.5','8.5','9.5','10.5','11.5','12.5','13.5','14.5'];

function bookSections() {
  const book = read('story/a_link_to_the_past.txt');
  const parts = book.split(/^Ενότητα (\d+\.\d+):/m).slice(1);
  const sections = {};
  for (let i = 0; i < parts.length; i += 2) sections[parts[i]] = parts[i + 1];
  return sections;
}

test('every boss section splits story before boss from victory story', () => {
  const sections = bookSections();
  for (const id of BOSS_SECTIONS) {
    const body = sections[id];
    assert.ok(body, 'section ' + id + ' exists');
    const markers = body.match(/^ΜΕΤΑ ΤΗ ΝΙΚΗ:$/gm) || [];
    assert.equal(markers.length, 1, id + ' has exactly one victory split');
    const [rawBefore, after] = body.split(/^ΜΕΤΑ ΤΗ ΝΙΚΗ:$/m);
    const before = rawBefore.split('\n').slice(1).join('\n'); // drop section title remainder
    assert.ok(before.trim().length > 100, id + ' story before boss is readable');
    assert.ok(after.trim().length > 100, id + ' victory story exists after the split');
    const choicesAt = body.indexOf('ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:');
    if (choicesAt !== -1) {
      assert.ok(body.indexOf('ΜΕΤΑ ΤΗ ΝΙΚΗ:') < choicesAt, id + ' victory story comes before choices');
    }
    // The pendant/crystal reward narration must not leak before the fight.
    assert.doesNotMatch(before, /Μενταγιόν του Θάρρους|κρύσταλλος έσπασε|Triforce/,
      id + ' reward narration stays after victory');
  }
  assert.doesNotMatch(sections['5.5'], /ΜΕΤΑ ΤΗ ΝΙΚΗ:/, '5.5 has no boss, no split');
});

test('choices stay locked until every boss of the scene is won', () => {
  const story = read('js/core/story-engine.js');
  const start = story.indexOf('function bossGateBlocksChoices');
  assert.notEqual(start, -1, 'boss choice gate helper exists');
  const end = story.indexOf('\n  let pendingStoryChoice', start);
  const fn = story.slice(start, end);
  const gate = new Function('battleState', fn + '; return bossGateBlocksChoices;');
  const scene25 = { boss_encounter: true, boss_ids: ['armos_knights'], boss_id: 'armos_knights' };
  assert.equal(gate({ defeatedBosses: ['ball_chain_trooper'] })(scene25), true,
    '2.5 choices blocked before Armos Knights fall');
  assert.equal(gate({ defeatedBosses: ['ball_chain_trooper', 'armos_knights'] })(scene25), false,
    '2.5 choices open after victory');
  const scene145 = { boss_encounter: true, boss_ids: ['agahnim_2', 'ganon'], boss_id: 'agahnim_2' };
  assert.equal(gate({ defeatedBosses: ['agahnim_2'] })(scene145), true,
    '14.5 choices stay locked between Agahnim and Ganon');
  assert.equal(gate({ defeatedBosses: ['agahnim_2', 'ganon'] })(scene145), false);
  assert.equal(gate({ defeatedBosses: [] })({ boss_encounter: false }), false,
    'non-boss sections keep their choices');
  // Render hides the panel, click and commit both refuse pre-boss.
  assert.match(story, /if\(bossGateBlocksChoices\(scene\)\)\{\s*const choicesPanel=document\.getElementById\("storyChoicesPanel"\);\s*if\(choicesPanel\)\{choicesPanel\.hidden=true;choicesPanel\.innerHTML="";\}/);
  assert.match(story, /if\(bossGateBlocksChoices\(selectedScene\)\)return;/);
  assert.match(story, /if\(bossGateBlocksChoices\(liveScene\)\)\{closeStoryChoiceDialog\(\);renderStoryScene\(\);return;\}/);
});

test('exact seemsfunny 2.5 to 3.1: transition marks today, 3.1 cannot complete same day', () => {
  const story = read('js/core/story-engine.js');
  // Chapter completion consumes today's story advance.
  assert.match(story, /chapterComplete&&!completedChapters\.has\(Number\(quest\.chapter\)\)\)\{\s*\/\/ The chapter transition is today's story advance[\s\S]*?zeldaStoryAdvancedByDate\[zeldaLocalDate\(\)\]=true;/);
  // Exact numbers: 2026-12-29, 12,950 steps, 12,000 goal.
  const coveredStart = story.indexOf('function getCoveredStoryDayDecision');
  const coveredEnd = story.indexOf('\n  function coveredStoryDayDecision', coveredStart);
  const decideCovered = new Function(story.slice(coveredStart, coveredEnd) + '; return getCoveredStoryDayDecision;')();
  const exactDay = { earnedToday: 12950, dailyGoal: 12000, extraToday: 950, recovery: false, deathLostDay: false };
  assert.equal(decideCovered({ ...exactDay, alreadyAdvancedToday: false }).covered, true,
    'before the fix the same steps credited 3.1 in full');
  assert.equal(decideCovered({ ...exactDay, alreadyAdvancedToday: true }).covered, false,
    'after the transition mark, covered-day credit is blocked');
  const advStart = story.indexOf('function getStoryAdvanceDecision');
  const advEnd = story.indexOf('\n  function advanceStoryScene', advStart);
  const decideAdvance = new Function(story.slice(advStart, advEnd) + '; return getStoryAdvanceDecision;')();
  const section31 = { target: 5000, progress: 5000, choiceRequired: true, selectedChoice: '2', bossEncounter: false, bossDefeated: false, recovery: false, isLastScene: false, deathLostDay: false };
  assert.deepEqual(decideAdvance({ ...section31, alreadyAdvancedToday: true }),
    { allowed: false, consume: 0, reason: 'daily_limit' },
    '3.1 choice cannot advance to 3.2 on transition day');
  assert.equal(decideAdvance({ ...section31, alreadyAdvancedToday: false }).allowed, true,
    '3.1 completes normally the next day');
});

test('one victory display: complete boss panel stays hidden behind popup', () => {
  const story = read('js/core/story-engine.js');
  assert.match(story, /One victory display only \(2026-12-30\)[\s\S]*?panel\.hidden=true;/);
  assert.doesNotMatch(story, /panel\.classList\.add\("is-complete"\);\s*panel\.hidden=!document\.getElementById\("tab-chronicle"\)/);
});

test('guide and version marker chapter sequence', () => {
  const guide = read('docs/HOW_TO.md');
  assert.match(guide, /Πριν νικηθεί ο αρχηγός οι επιλογές δεν φαίνονται και δεν πατιούνται/);
  assert.match(guide, /μετάβαση κεφαλαίου μετράει ως η πρόοδος ιστορίας της ημέρας/);
  for (const f of ['sw.js', 'index.html', 'supabase/functions/zelda-account/index.ts']) {
    assert.match(read(f), /20270101-battle-options-chronicle/, f);
    assert.doesNotMatch(read(f), /20261229-map-flicker/, f);
  }
});
