'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('every manifest item has its own distinct image file content', () => {
  const manifest = JSON.parse(read('images/items/manifest.json'));
  const byHash = new Map();
  for (const [name, file] of Object.entries(manifest)) {
    const full = path.join(root, file);
    assert.ok(fs.existsSync(full), `${name}: missing ${file}`);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    assert.ok(!byHash.has(hash), `${name} (${file}) duplicates ${byHash.get(hash)}`);
    byHash.set(hash, `${name} (${file})`);
  }
  assert.ok(byHash.size >= 80, 'item image coverage ' + byHash.size);
});

test('formerly duplicated pairs are distinct files', () => {
  const pairs = [
    ['bottle-1', 'red-potion'], ['bottle-2', 'green-potion'],
    ['bottle-3', 'blue-potion'], ['bottle-4', 'fairy-bottle'],
    ['crystal-1', 'crystal'], ['lamp', 'lantern'],
  ];
  for (const [a, b] of pairs) {
    assert.notEqual(
      read(`images/items/${a}.svg`), read(`images/items/${b}.svg`), `${a} vs ${b}`);
  }
});

test('inventory slots show their own bottle/crystal/pendant/lantern image', () => {
  const inv = read('js/inventory/quests-inventory.js');
  assert.match(inv, /item\.bottleIndex\|\|\/\^\(Crystal\|Pendant of\) \//);
  assert.match(inv, /item\.id==="Lantern"\)\?item\.id:inventoryDetailKey\(item\)/);
});
