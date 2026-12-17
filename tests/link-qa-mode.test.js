import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Link QA mode is tied to the dedicated authenticated player id', () => {
  const source = read('js/core/activity-steps.js');
  assert.match(source, /LINK_QA_PLAYER_ID\s*=\s*"3aaf79d3-8097-48a9-9a6b-0785855ca696"/);
  assert.match(source, /localStorage\.getItem\("zeldaTravelerActivePlayerId"\)\s*===\s*LINK_QA_PLAYER_ID/);
});

test('Link bypasses walking and calendar gates without faking walking records', () => {
  const steps = read('js/core/activity-steps.js');
  const story = read('js/core/story-engine.js');
  const state = read('js/core/game-state.js');
  assert.match(steps, /if \(!scene \|\| isLinkQaPlayer\(\)\) return 0/);
  assert.match(story, /!state\?\.linkQaMode&&state\?\.alreadyAdvancedToday/);
  assert.match(story, /!state\?\.linkQaMode&&state\?\.deathLostDay/);
  assert.match(state, /chapter >= 14 && !isLinkQaPlayer\(\) && getCampaignDayNumber\(\) < 30/);
  assert.match(steps, /LINK QA · ΧΩΡΙΣ ΟΡΙΟ ΗΜΕΡΩΝ/);
});

test('Link must tap story choices; account sync does not preselect them', () => {
  const account = read('js/account/account-sync.js');
  const story = read('js/core/story-engine.js');
  assert.doesNotMatch(account, /selectLinkDefaultStoryRoute/);
  assert.match(story, /state\?\.choiceRequired&&\(!state\?\.selectedChoice\|\|String\(state\.selectedChoice\)\.includes\(":pending"\)\)/);
});

test('Link side quests complete without steps but retain item and event requirements', () => {
  const quests = read('js/inventory/quests-inventory.js');
  assert.match(quests, /if\(isLinkQaPlayer\(\)\)return 0;/);
  assert.match(quests, /return !missing&&!missingAny&&!hasExcluded&&\(!item\?\.requires_event\|\|hasZeldaStoryEvent\(item\.requires_event\)\)/);
  assert.match(quests, /isLinkQaPlayer\(\)\?\{from:plan\.from,to:plan\.to,required:0,progress:0\}/);
});

test('Link map travel resolves on tap; other players retain step-based routes', () => {
  const travel = read('js/world/world-travel.js');
  assert.match(travel, /required:isLinkQaPlayer\(\)\?0:/);
  assert.match(travel, /if\(isLinkQaPlayer\(\)\)\{finishRoute\(\);return;\}/);
});
