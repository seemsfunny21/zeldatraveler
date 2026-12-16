const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('direct pickups emit every item event required to unlock later chapters', () => {
  const source = fs.readFileSync('js/inventory/quests-inventory.js', 'utf8');
  const start = source.indexOf('const permanentItemProgressEvents=Object.freeze({');
  const end = source.indexOf('});', start);
  assert.notEqual(start, -1);
  const mappings = source.slice(start, end);
  assert.match(mappings, /zorasflippers:\["zora_flippers_obtained"\]/);
  assert.match(mappings, /ethermedallion:\["ether_medallion_obtained"\]/);
  assert.match(mappings, /quakemedallion:\["quake_medallion_obtained"\]/);
  assert.match(mappings, /bombosmedallion:\["bombos_medallion_obtained"\]/);
  assert.match(mappings, /lantern:\["lamp_obtained"\]/);
  assert.match(mappings, /mushroom:\["mushroom_obtained"\]/);
  assert.match(mappings, /magicpowder:\["magic_powder_obtained"\]/);
  assert.match(mappings, /icerod:\["ice_rod_obtained"\]/);
  const unlock = source.slice(source.indexOf('function unlockItem(itemName)'), source.indexOf('window.ZeldaTraveler.unlockItem'));
  assert.match(unlock, /getZeldaItemProgressEvents\(canonical\)/);
  assert.match(unlock, /completedStoryEvents\.add\(eventId\)/);
});
