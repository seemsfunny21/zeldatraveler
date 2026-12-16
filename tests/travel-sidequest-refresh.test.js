const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('completed world travel refreshes location-gated optional missions', () => {
  const inventory = fs.readFileSync('js/inventory/quests-inventory.js', 'utf8');
  const travel = fs.readFileSync('js/world/world-travel.js', 'utf8');
  const story = fs.readFileSync('js/core/story-engine.js', 'utf8');
  assert.match(inventory, /window\.ZeldaTraveler\.refreshSideQuests\s*=\s*\(\)\s*=>\s*renderMissions\(\)/);
  const start = travel.indexOf('function finishRoute()');
  const end = travel.indexOf('function updateFromRows', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const finishRoute = travel.slice(start, end);
  assert.ok(finishRoute.indexOf('worldTravelState.location=route.to') < finishRoute.indexOf('refreshSideQuests'), 'refresh must run after the new location is stored');
  assert.match(finishRoute, /ZeldaTraveler\?\.refreshSideQuests\?\.\(\)/);
  const storyTravelStart = travel.indexOf('onStoryTravel(from,to)');
  const storyTravelEnd = travel.indexOf('startRouteTo(destination)', storyTravelStart);
  assert.notEqual(storyTravelStart, -1);
  assert.match(travel.slice(storyTravelStart, storyTravelEnd), /ZeldaTraveler\?\.refreshSideQuests\?\.\(\)/);
  assert.ok(story.indexOf('currentAdventureLocation=getChapterTravelLocation') < story.indexOf('ZeldaWorldTravel.onStoryTravel'), 'story location must update before side quests refresh');
});
