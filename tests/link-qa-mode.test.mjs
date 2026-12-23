import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Link is bound to the dedicated authenticated player id', () => {
  const source = read('js/core/activity-steps.js');
  assert.match(source, /LINK_QA_PLAYER_ID\s*=\s*"3aaf79d3-8097-48a9-9a6b-0785855ca696"/);
  assert.match(source, /LINK_DAILY_STEPS = 20000/);
  assert.match(source, /linkDailyActivityRows/);
});

test('Link plays normally: no step, calendar, item or travel bypasses', () => {
  for (const path of ['js/core/story-engine.js','js/inventory/quests-inventory.js','js/world/world-travel.js','js/features/daily-bonus.js']) {
    assert.doesNotMatch(read(path), /isLinkQaPlayer/, path);
  }
  assert.doesNotMatch(read('js/core/activity-steps.js'), /ΧΩΡΙΣ ΑΠΑΙΤΗΣΗ ΒΗΜΑΤΩΝ|ΧΩΡΙΣ ΟΡΙΟ/);
});

test('Link daily steps reset and auto-fill; other players keep real rows', () => {
  const account = read('js/account/account-sync.js');
  assert.match(account, /linkDailyActivityRows\?\.\(today\)\|\|data\.days/);
  const modes = read('js/features/game-modes.js');
  assert.match(modes, /isLink\(\)\?"hardcore"/);
  assert.match(modes, /Σίγουρη ήττα/);
});
