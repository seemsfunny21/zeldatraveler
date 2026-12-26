const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const geometry = require('../js/world/map-geometry.js');

const read = path => fs.readFileSync(path, 'utf8');
const closeTo = (actual, expected, tolerance = 0.0001) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' is not within ' + tolerance + ' of ' + expected);

test('square Dark World image points map into the centered contain rectangle', () => {
  const rect = geometry.getContainedMapRect(2280, 2280, 1.1);
  closeTo(rect.leftPct, 4.5454545454);
  closeTo(rect.topPct, 0);
  closeTo(rect.widthPct, 90.9090909091);
  closeTo(rect.heightPct, 100);

  const topLeft = geometry.mapPointToViewport(0, 0, 2280, 2280, 1.1);
  const center = geometry.mapPointToViewport(50, 50, 2280, 2280, 1.1);
  const bottomRight = geometry.mapPointToViewport(100, 100, 2280, 2280, 1.1);
  closeTo(topLeft[0], 4.5454545454);
  closeTo(topLeft[1], 0);
  closeTo(center[0], 50);
  closeTo(center[1], 50);
  closeTo(bottomRight[0], 95.4545454545);
  closeTo(bottomRight[1], 100);
});

test('Light World image remains effectively full-frame in the 1.1:1 viewport', () => {
  const point = geometry.mapPointToViewport(50, 50, 1920, 1744, 1.1);
  closeTo(point[0], 50);
  closeTo(point[1], 50);
  const rect = geometry.getContainedMapRect(1920, 1744, 1.1);
  closeTo(rect.widthPct, 100);
  assert.ok(rect.heightPct > 99.9);
});

test('invalid map points and image dimensions are rejected safely', () => {
  assert.equal(geometry.mapPointToViewport(-1, 50, 2280, 2280, 1.1), null);
  assert.equal(geometry.mapPointToViewport(50, 101, 2280, 2280, 1.1), null);
  assert.throws(() => geometry.getContainedMapRect(0, 2280, 1.1), /positive finite/);
});

test('map anchors, Link marker and side-quest pins use the same full-map contain transform', () => {
  const nodes = read('js/world/world-map-nodes.js');
  const inventory = read('js/inventory/quests-inventory.js');
  const html = read('index.html');
  const sw = read('sw.js');
  assert.match(nodes, /function mapPointToViewport\(/);
  assert.match(nodes, /removeMapFog\(\)/);
  assert.match(nodes, /renderSideQuestPins\(data\.nodes\|\|\[\],world\)/);
  assert.doesNotMatch(nodes, /renderFog\(fogNodes/);
  assert.match(nodes, /mapPointToViewport\(rawX,rawY,world\)/);
  assert.doesNotMatch(nodes, /rawX\s*\*\s*1\.1\s*-\s*5/);
  assert.doesNotMatch(nodes, /rawY\s*\*\s*1\.21\s*-\s*10\.5/);
  assert.match(inventory, /ZeldaWorldMapNodes\?\.toViewportPoint/);
  assert.ok(html.indexOf('js/world/map-geometry.js') < html.indexOf('js/world/world-map-nodes.js'),
    'geometry helper must load before map anchors');
  assert.match(sw, /js\/world\/map-geometry\.js/);
});

test('map node metadata describes source-image percentages and keeps door-level coordinates unverified', () => {
  const map = JSON.parse(read('data/runtime/world_map_nodes_v1.json'));
  assert.match(map.coordinate_system, /source map image content/);
  assert.equal(map.image_fit, 'contain');
  assert.equal(map.status, 'VERIFIED_AGAINST_VGMAPS_AND_MAPGENIE_20261219');
  assert.equal(map.anchor_status, 'MAP_ART_ALIGNED_REGION_ANCHORS_VERIFIED');
});

test('zoom camera centres Link and clamps pan so real map covers frame', () => {
  const centre = geometry.getMapZoomTransform([50, 48], 1.8);
  closeTo(centre.offsetX, -40); closeTo(centre.offsetY, -36.4);
  assert.deepEqual(geometry.applyMapZoom([50, 48], centre), [50, 50]);
  const edge = geometry.getMapZoomTransform([14, 18], 1.8);
  assert.equal(edge.offsetX, 0); assert.equal(edge.offsetY, 0);
  const far = geometry.getMapZoomTransform([85, 84], 1.8);
  assert.equal(far.offsetX, -80); assert.equal(far.offsetY, -80);
  assert.throws(() => geometry.getMapZoomTransform([50,50], .5), /at least 1/);
});

test('mobile map stays at full scale without zoom or fog and maps side-quest pins', () => {
  const nodes = read('js/world/world-map-nodes.js');
  const css = read('css/previews/style-preview.css');
  const travelers = read('js/account/travelers.js');
  assert.match(nodes, /const MAP_ZOOM=1/);
  assert.match(nodes, /return containedMapPoint\(x,y,world\)/);
  assert.match(nodes, /function renderSideQuestPins\(/);
  assert.match(nodes, /data-sidequest-pin/);
  assert.doesNotMatch(nodes, /renderFog\(fogNodes/);
  assert.match(css, /transform:none!important/);
  assert.match(css, /world-map-fog\{display:none!important\}/);
  assert.match(travelers, /toViewportPoint\?\.\(rawPoint\[0\],rawPoint\[1\]\)/);
});
