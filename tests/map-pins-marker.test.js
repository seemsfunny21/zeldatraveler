const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('Link marker is large, ringed and above fog/anchors on mobile and desktop', () => {
  const css = read('css/core/style.css');
  assert.match(css, /#mapViewport \.link-marker:not\(\[hidden\]\)\{[^}]*z-index:60!important/);
  assert.match(css, /\.link-marker-sprite\{[^}]*width:60px!important;height:60px!important/);
  const desktop = read('desktop/style.css');
  assert.match(desktop, /\.map-marker\{z-index:60!important/);
  assert.match(desktop, /\.map-marker img\{width:64px;height:64px/);
});

test('side quests appear as direct map pins and completed quests disappear', () => {
  const state = read('js/core/game-state.js');
  assert.match(state, /mapPins: \(typeof readStoredArray/);
  assert.match(state, /zeldaTravelerMapPinsV1/);
  const nodes = read('js/world/world-map-nodes.js');
  assert.match(nodes, /function renderSideQuestPins\(/);
  assert.match(nodes, /data-sidequest-pin/);
  assert.match(nodes, /find\(item=>!item\.completed&&item\.status!=="completed"\)/);
  assert.match(nodes, /openSideQuestDetail\(item,destination\)/);
  assert.match(nodes, /function bestSideQuestForRegion\(/);
  assert.doesNotMatch(nodes, /sideQuestRewardScore/);
  assert.match(nodes, /visited\.has\(destination\)/);
  assert.match(nodes, /worldMapSideQuestToggle/);
  assert.match(nodes, /zeldaTravelerShowSideQuestPins/);
  assert.match(nodes, /removeMapFog\(\)/);
  assert.doesNotMatch(nodes, /renderFog\(fogNodes/);
  const css = read('css/core/style.css');
  assert.match(css, /world-map-sidequest-pins/);
  assert.match(css, /world-map-sidequest-pin\.is-active/);
  const preview = read('css/previews/style-preview.css');
  assert.match(preview, /transform:none!important/);
  assert.match(preview, /world-map-fog\{display:none!important\}/);
});

test('map pins cache version bumped', () => {
  assert.match(read('sw.js'), /CACHE_VERSION = '20261228-missions-magic-paragraph'/);
});
