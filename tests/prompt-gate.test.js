const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('auto pairing never raises Chronicle over an external prompt', () => {
  const sync = read('js/account/account-sync.js');
  // While the allow-from-this-source / installer / Health screen owns
  // the phone, this page is hidden: pairing defers instead of firing
  // its deep-link intent over that screen.
  assert.match(sync, /zeldaAutoDevicePairDeferred/);
  assert.match(sync, /if\(document\.hidden\)\{zeldaAutoDevicePairDeferred=true;return false;\}/);
  assert.match(sync, /visibilitychange/);
  const ensure = sync.split('async function ensureZeldaDevicePairing')[1].split('function getZeldaPlayerToken')[0];
  assert.ok(ensure.indexOf('document.hidden') < ensure.indexOf('seemsfunnyactivity://zelda-connect'));
});

test('guide documents prompt priority before Chronicle', () => {
  const how = read('docs/HOW_TO.md');
  assert.match(how, /μία-μία με σειρά προτεραιότητας/);
  assert.match(how, /Allow from this source/);
  assert.match(how, /μόνο μετά ανοίγει το Χρονικό/);
});

test('prompt gate cache and health marker', () => {
  assert.match(read('sw.js'), /CACHE_VERSION = '20270101-battle-options-chronicle'/);
  assert.match(read('supabase/functions/zelda-account/index.ts'), /20270101-battle-options-chronicle/);
  assert.match(read('index.html'), /account-sync\.js\?v=20270101-battle-options-chronicle/);
});
