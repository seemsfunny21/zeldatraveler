const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('travel destinations respect chapter unlock events and location allowlist', () => {
  const travel = fs.readFileSync('js/world/world-travel.js', 'utf8');
  const quests = JSON.parse(fs.readFileSync('data/runtime/quest_index_v2.json', 'utf8'));
  const config = JSON.parse(fs.readFileSync('data/runtime/travel_encounters_v1.json', 'utf8'));
  const start = travel.indexOf('function destinationUnlocked(destination)');
  const end = travel.indexOf('const escapeText', start);
  assert.notEqual(start, -1);
  const gate = travel.slice(start, end);
  assert.match(gate, /config\.world_locations\.includes\(destination\)/);
  assert.match(gate, /hasZeldaStoryEvent\(rule\.requiresEvent\)/);
  assert.match(gate, /isZeldaChapterUnlocked\(questIndex\)/);
  for (const [location, rule] of Object.entries(config.world_location_unlocks)) {
    if (!rule.chapter) continue;
    const quest = quests.main_quests.find(q => Number(q.chapter) === Number(rule.chapter));
    if (quest?.unlock_events?.length) assert.ok(gate.includes('isZeldaChapterUnlocked(questIndex)'), location + ' must use chapter unlock events');
  }
});
