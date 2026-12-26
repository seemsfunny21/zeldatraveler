'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
// Values returned from the vm realm have foreign prototypes; normalize first.
const plain = value => JSON.parse(JSON.stringify(value));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

// Extract the shared storage readers from the first-loaded classic script and
// run them against a stub localStorage.
function loadReaders(store) {
  const source = read('js/core/activity-steps.js');
  const extract = signature => {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, 'Missing function: ' + signature);
    const open = source.indexOf('{', start);
    let depth = 0;
    for (let i = open; i < source.length; i++) {
      if (source[i] === '{') depth++;
      if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
    }
    throw new Error('Unclosed function: ' + signature);
  };
  const localStorage = {
    getItem: key => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null),
    setItem: (key, value) => { store[key] = String(value); },
    removeItem: key => { delete store[key]; }
  };
  const ctx = vm.createContext({ localStorage });
  vm.runInContext([
    extract('function readStoredJson('),
    extract('function readStoredObject('),
    extract('function readStoredArray('),
    'globalThis.api = { readStoredJson, readStoredObject, readStoredArray };'
  ].join('\n'), ctx);
  return ctx.api;
}

test('corrupt stored JSON falls back instead of crashing and is not deleted', () => {
  const store = { items: '{not json', state: '###', guest: '{"broken"' };
  const api = loadReaders(store);
  assert.deepEqual(plain(api.readStoredArray('items')), []);
  assert.deepEqual(plain(api.readStoredObject('state')), {});
  assert.equal(api.readStoredJson('guest', null), null);
  // The original values stay untouched so no save data is wiped on parse failure.
  assert.deepEqual(store, { items: '{not json', state: '###', guest: '{"broken"' });
});

test('wrong-type stored JSON falls back to the expected shape', () => {
  const store = {
    items: '{"a":1}',
    state: '["array"]',
    scalar: '"text"',
    number: '42',
    nul: 'null'
  };
  const api = loadReaders(store);
  assert.deepEqual(plain(api.readStoredArray('items')), []);
  assert.deepEqual(plain(api.readStoredObject('state')), {});
  assert.deepEqual(plain(api.readStoredObject('scalar')), {});
  assert.deepEqual(plain(api.readStoredArray('number')), []);
  assert.equal(api.readStoredJson('nul', null), null);
});

test('missing keys return the fallback and valid saves round-trip unchanged', () => {
  const store = {
    items: '["Bow","Hookshot"]',
    state: '{"hearts":5,"defeatedBosses":["armos_knights"]}',
    guest: '{"schemaVersion":10,"chapter":3}'
  };
  const api = loadReaders(store);
  assert.deepEqual(plain(api.readStoredArray('missing')), []);
  assert.deepEqual(plain(api.readStoredObject('missing')), {});
  assert.equal(api.readStoredJson('missing', null), null);
  assert.deepEqual(plain(api.readStoredArray('items')), ['Bow', 'Hookshot']);
  assert.deepEqual(plain(api.readStoredObject('state')), { hearts: 5, defeatedBosses: ['armos_knights'] });
  assert.deepEqual(plain(api.readStoredJson('guest'), null), { schemaVersion: 10, chapter: 3 });
});

test('no script parses localStorage JSON directly anymore', () => {
  const jsFiles = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(rel);
      else if (entry.name.endsWith('.js')) jsFiles.push(rel);
    }
  };
  walk('js');
  assert.ok(jsFiles.length >= 15);
  for (const file of jsFiles) {
    assert.doesNotMatch(read(file), /JSON\.parse\(localStorage/, file + ' parses localStorage directly');
  }
});

test('index.html uses one cache-busting version and keeps the 19 legacy scripts plus the isolated v2 adapter', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  const cacheVersion = sw.match(/CACHE_VERSION = '([^']+)'/);
  assert.ok(cacheVersion);
  const refs = [...html.matchAll(/(?:src|href)="(\.\/(?:css|js)\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(refs.length >= 21, 'all local css/js references found');
  const versions = new Set(refs.map(ref => (ref.split('?v=')[1] || '')));
  assert.deepEqual([...versions], [cacheVersion[1]]);
  assert.match(cacheVersion[1], /^\d{8}-[a-z0-9-]+$/);
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1].split('?')[0]);
  assert.deepEqual(scripts, [
    './desktop/route.js',
    './js/account/fresh-start.js',
    './js/core/activity-steps.js',
    './js/core/story-engine.js',
    './js/account/account-sync.js',
    './js/core/game-state.js',
    './js/inventory/quests-inventory.js',
    './js/inventory/equipment-system.js',
    './js/features/daily-bonus.js',
    './js/world/town-services.js',
    './js/world/world-travel.js',
    './js/features/game-modes.js',
    './js/world/map-geometry.js',
    './js/world/world-map-nodes.js',
    './js/account/register-wizard.js',
    './js/account/account-dialogs.js',
    './js/account/travelers.js',
    './js/inventory/item-details.js',
    './js/features/sidequest-reminders.js',
    './js/interface/style-preview.js',
    './js/interface/v2-layout.js'
  ]);
});
