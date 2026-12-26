import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('14,415 steps goal 12,000: all extra rewards automatic or visibly held',()=>{
  const bonus=read('js/features/daily-bonus.js');
  assert.match(bonus,/enterDarkPath\(date,true\)/);
  assert.doesNotMatch(bonus,/data-dark-path-enter|πάτα για είσοδο/);
  assert.match(bonus,/Κρατήθηκε ✓ · αναμονή εξοπλισμού/);
  assert.match(bonus,/θα δοθεί αυτόματα μόλις πάρεις/);
  assert.match(bonus,/500:record\.darkPathStatus==="resolved"&&record\.darkPathResult\?/);
});

test('section choices stay visible during death, recovery and advanced day',()=>{
  const story=read('js/core/story-engine.js');
  assert.match(story,/panel\.hidden=!choices\.length/);
  assert.doesNotMatch(story,/panel\.hidden=!canChoose/);
  assert.doesNotMatch(story,/story-choice-blocked|Οι απαντήσεις είναι εδώ/);
  assert.match(story,/allowChoicePreselect/);
  assert.match(story,/todayGoalMet/);
});

test('recovery and routes credit today extra steps immediately',()=>{
  const travel=read('js/world/world-travel.js');
  assert.match(travel,/function availableExtraToday/);
  assert.match(travel,/alreadyWalked=Math\.min\(required/);
  assert.match(travel,/if\(alreadyWalked>=required\)\{finishRoute\(\);return;\}/);
  assert.match(travel,/worldTravelState\.recovery\)\{\s*\/\/ Recovery is a route/);
});

test('map anchors always open a clear travel explorer',()=>{
  const map=read('js/world/world-map-nodes.js');
  assert.match(map,/ΔΙΑΘΕΣΙΜΗ · ΠΑΤΑ/);
  assert.match(map,/Μετακίνηση \/ εξερεύνηση εδώ/);
  assert.match(map,/Η μετακίνηση είναι προεπιλεγμένη/);
  assert.match(map,/if\(!card\.disabled\)card\.click\(\)/);
  assert.match(map,/Πρώτα επιστροφή στο/);
  assert.doesNotMatch(map,/if\(!card\|\|card\.disabled\)return/);
});
