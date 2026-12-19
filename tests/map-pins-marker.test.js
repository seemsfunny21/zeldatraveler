const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('Link marker is large, ringed and above fog/anchors on mobile and desktop', () => {
  const css = read('css/core/style.css');
  assert.match(css, /#mapViewport \.link-marker:not\(\[hidden\]\)\{z-index:30!important/);
  assert.match(css, /\.link-marker-sprite\{width:44px!important;height:44px!important/);
  const desktop = read('desktop/style.css');
  assert.match(desktop, /\.map-marker\{[^}]*z-index:10\}/);
  assert.match(desktop, /\.map-marker img\{width:48px;height:48px/);
});

test('map pins are per-player state, toggleable, fog-respecting, shown desktop+mobile', () => {
  const state = read('js/core/game-state.js');
  assert.match(state, /mapPins: \(typeof readStoredArray/);
  assert.match(state, /zeldaTravelerMapPinsV1/);
  assert.match(state, /mapPins:\[\]/);
  const nodes = read('js/world/world-map-nodes.js');
  assert.match(nodes, /function togglePin\(name\)/);
  assert.match(nodes, /data-map-pin-toggle/);
  // Pin badge only on seen regions; pinning unvisited is refused (fog).
  assert.match(nodes, /seen&&pins\.has\(destinationName\(node\)\)/);
  assert.match(nodes, /Η πινέζα μπαίνει όταν επισκεφθείς την περιοχή/);
  const desktop = read('desktop/app.js');
  assert.match(desktop, /state\?\.mapPins/);
  assert.match(desktop, /pins\.has\(destination\(node\)\) \? '📌 ' : ''/);
});

test('map pins cache version bumped', () => {
  assert.match(read('sw.js'), /CACHE_VERSION = '20261219-map-pins-marker'/);
});
