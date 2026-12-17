const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const read = path => fs.readFileSync(path, 'utf8');
const json = path => JSON.parse(read(path));

test('every runtime map node resolves to a real selectable travel destination', () => {
  const map = json('data/runtime/world_map_nodes_v1.json');
  const travel = json('data/runtime/travel_encounters_v1.json');
  const names = new Set(travel.world_locations);
  for (const node of map.nodes) {
    const destination = node.destination_name || node.name;
    assert.ok(names.has(destination),
      node.world + ' map node ' + node.name + ' must resolve to travel destination ' + destination);
  }
  const turtleRock = map.nodes.find(node =>
    node.world === 'dark' && node.name === 'Death Mountain' && node.game_area === 'Turtle Rock');
  assert.ok(turtleRock, 'canonical Dark World Death Mountain/Turtle Rock artwork anchor must exist');
  assert.equal(turtleRock.destination_name, 'Turtle Rock',
    'the Turtle Rock map pin must select the Turtle Rock destination, not Light World Death Mountain');
  assert.equal(turtleRock.label, 'Turtle Rock');
  assert.deepEqual(turtleRock.point, [78, 17],
    'the existing artwork-aligned position must not be changed by this alias fix');
  const shops = json('data/runtime/shop_catalog_v1.json');
  const darkMountainShop = shops.shops.find(shop => shop.id === 'death-mountain-dark');
  assert.ok(darkMountainShop, 'the Dark World Death Mountain shop must remain configured');
  assert.equal(darkMountainShop.world, 'dark');
  assert.deepEqual(darkMountainShop.locations, ['Turtle Rock'],
    'the Dark World shop must be reachable at the configured Dark World mountain destination');
});

test('map rendering, unlock checks and point lookups consistently use destination aliases', () => {
  const source = read('js/world/world-map-nodes.js');
  assert.match(source, /function destinationName|const destinationName\s*=\s*node\s*=>/);
  assert.match(source, /isLocationUnlocked\(destinationName\(node\)\)/);
  assert.match(source, /destinationCard\(destinationName\(node\)\)/);
  assert.match(source, /const card=destinationCard\(destinationName\(node\)\)/);
  assert.match(source, /const fogNodes=nodes\.filter\(node=>visited\.has\(destinationName\(node\)\)\|\|destinationName\(node\)===currentName\)/);
  assert.match(source, /data-map-anchor="[^"]*destinationName\(node\)/);
  assert.match(source, /getPoint\(name\)[\s\S]*?destinationName\(item\)===String\(name\|\|""\)/);
  assert.match(source, /getNode\(name\)[\s\S]*?destinationName\(item\)===String\(name\|\|""\)/);
  assert.match(source, /world_map_nodes_v1\.json\?v=5/);
});

test('all optional quest and checklist locations normalize to configured travel destinations', () => {
  const story = read('js/core/story-engine.js');
  const match = story.match(/function normalizeTravelLocation\(location\)\s*\{[\s\S]*?\n  \}/);
  assert.ok(match, 'the canonical side-quest location normalizer must exist');
  const context = {};
  vm.runInNewContext(match[0] + '\nthis.normalizeTravelLocation = normalizeTravelLocation;', context);
  const quests = json('data/runtime/quest_index_v2.json');
  const travel = json('data/runtime/travel_encounters_v1.json');
  const destinations = new Set(travel.world_locations);
  const optional = [
    ...(quests.optional_checklist || []).flatMap(group => group.items || []),
    ...(quests.main_quests || []).flatMap(quest =>
      (quest.missions || []).filter(mission => mission.kind === 'optional'))
  ];
  for (const item of optional) {
    if (!item.location) continue;
    const destination = context.normalizeTravelLocation(item.location);
    assert.ok(destinations.has(destination),
      item.id + ' location "' + item.location + '" normalized to missing destination "' + destination + '"');
  }
  assert.ok(destinations.has(context.normalizeTravelLocation('Graveyard')),
    'Magic Cape graveyard objective must retain a selectable, chapter-gated travel destination');
});
