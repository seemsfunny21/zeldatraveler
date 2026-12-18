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

test('boss battle remains the built horizontal window on a vertical phone', () => {
  const css = read('css/core/style.css');
  assert.match(css, /@media \(orientation:portrait\)\{[\s\S]*#bossPanel:not\(\[hidden\]\):not\(\.is-complete\)\{[\s\S]*transform:translate\(-50%,-50%\) rotate\(90deg\)/);
  assert.match(css, /#bossPanel \.boss-battle-landscape\{[\s\S]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});
