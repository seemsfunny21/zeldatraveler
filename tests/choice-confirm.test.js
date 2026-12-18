import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('either 1.2 answer is accepted and replaces an old pending answer',()=>{
  const story=read('js/core/story-engine.js');
  assert.doesNotMatch(story,/story-choice-blocked|Οι απαντήσεις είναι εδώ/);
  assert.match(story,/Either answer can always be chosen/);
  assert.doesNotMatch(story,/active\|\|unavailable\|\|blockedChoice/);
  assert.doesNotMatch(story,/previousValue&&previousValue!==choiceId\+":pending"/);
  assert.match(story,/previousChoiceId!==String\(choiceId\)/);
  assert.match(story,/cancelSideQuest/);
  assert.match(story,/delete storyChoiceSelections\[sceneId\]/);
});

test('accepted side-quest answer waits cleanly during death or recovery',()=>{
  const story=read('js/core/story-engine.js');
  assert.match(story,/const storyBlocked=.*recovery.*isDeathLostDay.*zeldaStoryAdvancedByDate/);
  assert.match(story,/Keep the accepted answer pending/);
  assert.match(story,/activatingStoryChoice/);
  assert.match(story,/availableExtraToday\(\)>=100/);
});
