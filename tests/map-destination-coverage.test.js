const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const json = path => JSON.parse(fs.readFileSync(path, 'utf8'));

test('every configured travel destination has an explicit map-pin coverage status', () => {
  const travel = json('data/runtime/travel_encounters_v1.json');
  const map = json('data/runtime/world_map_nodes_v1.json');
  const coverage = json('data/reference/map_destination_coverage_v1.json');
  const manifest = json('data/reference/world_map_manifest_v1.json');

  assert.equal(coverage.destinations.length, travel.world_locations.length,
    'coverage ledger must account for every configured travel destination');
  assert.deepEqual(
    coverage.destinations.map(item => item.destination).sort(),
    [...travel.world_locations].sort(),
    'coverage ledger destinations must exactly match runtime world_locations'
  );
  assert.equal(coverage.summary.configured_destinations, travel.world_locations.length);
  assert.equal(coverage.summary.existing_region_anchors, map.nodes.length);
  assert.equal(coverage.summary.explicitly_unpinned,
    coverage.destinations.filter(item => item.map_node_id === null).length);

  const nodes = new Map(map.nodes.map(node => [node.id, node]));
  for (const item of coverage.destinations) {
    if (item.map_node_id) {
      const node = nodes.get(item.map_node_id);
      assert.ok(node, item.destination + ' references a missing map node');
      assert.equal(node.destination_name || node.name, item.destination,
        item.destination + ' must resolve to the exact runtime destination');
      assert.equal(item.pin_status, 'region_anchor');
    } else {
      assert.ok(item.reason, item.destination + ' needs an explicit no-pin reason');
      assert.ok(['world_selector', 'subarea_unverified', 'off_map_area'].includes(item.pin_status),
        item.destination + ' must have an explicit supported no-pin status');
      assert.equal(Object.hasOwn(item, 'point'), false,
        item.destination + ' must not contain guessed coordinates');
    }
  }

  assert.equal(manifest.grid.columns, 8);
  assert.equal(manifest.grid.rows, 8);
  assert.equal(manifest.totals.features_verified, 0,
    'regional anchors must not be presented as verified door-level feature coordinates');
  assert.equal(coverage.summary.verified_door_level_coordinates, 0);
});

test('the six non-pinned destinations remain documented rather than silently disappearing', () => {
  const coverage = json('data/reference/map_destination_coverage_v1.json');
  const byName = new Map(coverage.destinations.map(item => [item.destination, item]));
  assert.equal(byName.get('Dark World').pin_status, 'world_selector');
  assert.equal(byName.get('Pyramid Shop').pin_status, 'subarea_unverified');
  assert.equal(byName.get('Magic Shop').pin_status, 'subarea_unverified');
  assert.equal(byName.get("Zora's Domain").pin_status, 'off_map_area');
  assert.equal(byName.get('Haunted Grove').pin_status, 'subarea_unverified');
  assert.equal(byName.get('Graveyard').pin_status, 'subarea_unverified');
});
