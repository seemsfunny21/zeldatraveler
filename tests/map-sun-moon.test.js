const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = f => fs.readFileSync(f, 'utf8');

// Map compass sun/moon (2026-12-30): top-right circle shows sun by day
// and moon 21:00-06:00 Athens, same size/position/style01 as before.
test('compass has sun and moon symbols in the same circle', () => {
  const html = read('index.html');
  assert.match(html, /<svg class="compass-rose" id="mapCompass" viewBox="0 0 64 64" aria-hidden="true" data-daypart="sun">/);
  assert.match(html, /<g class="compass-sun">/);
  assert.match(html, /<g class="compass-moon">/);
  assert.doesNotMatch(html, /points="32,6 37,27 32,32 27,27"/, 'old compass star removed');
  const css = read('css/components/animations-all.css');
  assert.match(css, /\.compass-rose \.compass-moon\{display:none\}/);
  assert.match(css, /\.compass-rose\[data-daypart="moon"\] \.compass-sun\{display:none\}/);
  assert.match(css, /\.compass-rose\[data-daypart="moon"\] \.compass-moon\{display:block\}/);
  const core = read('css/core/style.css');
  assert.match(core, /\.compass-rose \{\s*position: absolute;\s*top: 6px;\s*right: 6px;\s*width: 46px;\s*height: 46px;/,
    'compass size and corner unchanged');
});

test('compass follows Athens night 21:00-06:00 like the map veil', () => {
  const preview = read('js/interface/style-preview.js');
  assert.match(preview, /Compass sun\/moon \(2026-12-30\)/);
  assert.match(preview, /var daypart=hour>=21\|\|hour<6\?"moon":"sun";/);
  assert.match(preview, /compass\.dataset\.daypart!==daypart/);
  const guide = read('docs/HOW_TO.md');
  assert.match(guide, /κύκλος δείχνει ήλιο την ημέρα και φεγγάρι τη νύχτα \(21:00–06:00/);
  for (const f of ['sw.js', 'index.html', 'supabase/functions/zelda-account/index.ts']) {
    assert.match(read(f), /20270101-battle-options-chronicle/, f);
    assert.doesNotMatch(read(f), /20261230-chapter-sequence/, f);
  }
});
