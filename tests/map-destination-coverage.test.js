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

test('all six formerly unpinned destinations now have region anchors', () => {
  const map = json('data/runtime/world_map_nodes_v1.json');
  const coverage = json('data/reference/map_destination_coverage_v1.json');
  const byName = new Map(coverage.destinations.map(item => [item.destination, item]));
  const nodes = new Map(map.nodes.map(node => [node.id, node]));
  const expected = {
    'Dark World':['dark-world',[51,49]], 'Pyramid Shop':['pyramid-shop',[36,44]],
    'Magic Shop':['magic-shop',[75,34]], "Zora's Domain":['zoras-domain',[88,20]],
    'Haunted Grove':['haunted-grove-light',[34,70]], 'Graveyard':['graveyard',[57,33]]
  };
  for (const [name,[id,point]] of Object.entries(expected)) {
    assert.equal(byName.get(name).pin_status, 'region_anchor');
    assert.deepEqual(nodes.get(id).point, point);
  }
  assert.deepEqual(nodes.get('haunted-grove-dark').point, [34,70]);
  assert.deepEqual(nodes.get('sanctuary').point, [46,30]);
  for (const world of ['light','dark']) {
    const points=map.nodes.filter(n=>n.world===world);
    for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
      const dx=points[i].point[0]-points[j].point[0],dy=points[i].point[1]-points[j].point[1];
      assert.ok(Math.hypot(dx,dy)>=8, points[i].id+'/'+points[j].id+' anchors overlap');
    }
  }
});
