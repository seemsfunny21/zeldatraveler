const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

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
  const chapterCases = [
    ['Palace of Darkness', 7], ['Great Swamp', 8], ['Misery Mire', 12], ['Turtle Rock', 13]
  ];
  for (const [location, chapter] of chapterCases) {
    const index = quests.main_quests.findIndex(q => Number(q.chapter) === chapter);
    const unlocked = new Set();
    const context = vm.createContext({
      config, QUESTS: quests.main_quests, completedChapters: new Set(Array.from({length:14},(_,i)=>i+1)),
      currentChapter: () => 14, hasZeldaStoryEvent: () => true, isZeldaChapterUnlocked: i => unlocked.has(i)
    });
    vm.runInContext(gate + ';globalThis.checkDestination=destinationUnlocked;', context);
    assert.equal(context.checkDestination(location), false, location + ' must stay locked while its chapter event gate is unmet');
    unlocked.add(index);
    assert.equal(context.checkDestination(location), true, location + ' unlocks when its chapter gate is met');
  }
  const darkWorldUnlocked = new Set([5]);
  const events = new Set();
  const darkContext = vm.createContext({
    config, QUESTS: quests.main_quests, completedChapters: new Set(Array.from({length:14},(_,i)=>i+1)),
    currentChapter: () => 14, hasZeldaStoryEvent: event => events.has(event), isZeldaChapterUnlocked: i => darkWorldUnlocked.has(i)
  });
  vm.runInContext(gate + ';globalThis.checkDestination=destinationUnlocked;', darkContext);
  assert.equal(darkContext.checkDestination('Dark World'), false, 'Dark World keeps its Agahnim event requirement');
  events.add('agahnim_first_defeated');
  assert.equal(darkContext.checkDestination('Dark World'), true);
  assert.equal(darkContext.checkDestination('Unknown Place'), false);
});
