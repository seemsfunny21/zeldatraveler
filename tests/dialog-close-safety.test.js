const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('dialog close safety module is loaded with fresh cache', () => {
  assert.match(read('index.html'), /style-preview\.js\?v=20261224-map-sidequest-toggle-best-reward/);
  assert.match(read('sw.js'), /20261224-map-sidequest-toggle-best-reward/);
});

test('outside tap and logo tap close windows safely', () => {
  const js = read('js/interface/style-preview.js');
  // Backdrop tap outside the dialog frame.
  assert.match(js, /getBoundingClientRect/);
  assert.match(js, /HTMLDialogElement/);
  // Logo plaque closes topmost, including logo-area taps under a backdrop.
  assert.match(js, /emblem-plaque/);
  assert.match(js, /closeTopmost/);
  // Critical confirmation cancels, never confirms.
  assert.match(js, /zeldaActionConfirmCancel/);
  assert.doesNotMatch(js, /zeldaActionConfirmYes/);
  assert.match(js, /storyChoiceConfirmCancel/);
  assert.doesNotMatch(js, /storyChoiceConfirmYes/);
  // Pending battle closes without deciding and can reopen.
  assert.match(js, /travelEncounterCard/);
  assert.match(js, /ztBattleReopenPill/);
  assert.doesNotMatch(js, /travelRetreatBtn|travelFightBtn/);
});
