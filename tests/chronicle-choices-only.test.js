const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('Chronicle shows only the two story choices, no white boss info box', () => {
  const html = read('index.html');
  const story = read('js/core/story-engine.js');
  const css = read('css/core/style.css');
  assert.match(html, /id="storyChoicesPanel"/);
  assert.doesNotMatch(html, /bossGateCta|ΜΑΧΗ ΣΤΙΣ ΑΠΟΣΤΟΛΕΣ/);
  assert.doesNotMatch(story, /bossGateCta|Η αναμέτρηση ξεκλειδώνει μετά τα βήματα προσέγγισης/);
  assert.doesNotMatch(css, /#bossGateCta/);
  assert.match(story, /Chronicle shows only the two story choices/);
});

test('boss prep is short in Chronicle below story, battle opens horizontal card, not Missions', () => {
  const css = read('css/core/style.css');
  assert.match(css, /#tab-chronicle #bossPanel:not\(\[hidden\]\)\{[\s\S]*position:relative!important[\s\S]*transform:none!important/);
  assert.match(css, /#tab-chronicle #bossPanel \.boss-art img/);
  assert.match(css, /#tab-chronicle #bossPanel \.boss-prep-card\{[\s\S]*grid-template-areas:"photo info" "actions actions"/);
});
