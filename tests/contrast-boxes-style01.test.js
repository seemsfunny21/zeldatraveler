const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('interactive day boxes are readable Style01 in every state', () => {
  const css = read('css/components/interactive-day.css');
  const system = read('css/theme/style-01-system.css');
  // Cream/gold text on walnut, symmetric grid, tappable height.
  assert.match(css, /color:#fff6df!important/);
  assert.match(css, /grid-template-columns:1fr 1fr/);
  assert.match(css, /min-height:52px/);
  // Disabled boxes must not be faded into unreadability.
  assert.match(css, /\.interactive-activities button:disabled\{opacity:1;color:#e6cfa3!important/);
  assert.doesNotMatch(css, /opacity:\.55/);
  // Style01 system (loaded last) keeps disabled contrast for day + party panels.
  assert.match(system, /\.style-01\.interactive-day-panel :is\(button,\.button\):disabled/);
  assert.match(system, /opacity: 1 !important/);
  assert.match(system, /color: var\(--style-01-muted-text\) !important/);
  // No green/white remnants in the panel stylesheet.
  assert.doesNotMatch(css, /#fff(?![0-9a-f])|green|#2e7d32|#4caf50/i);
});

test('contrast boxes cache version is live-bumped', () => {
  assert.match(read('sw.js'), /CACHE_VERSION = '20261224-map-sidequest-toggle-best-reward'/);
  assert.match(read('index.html'), /interactive-day\.css\?v=20261224-map-sidequest-toggle-best-reward/);
  assert.match(read('index.html'), /style-01-system\.css\?v=20261224-map-sidequest-toggle-best-reward/);
});
