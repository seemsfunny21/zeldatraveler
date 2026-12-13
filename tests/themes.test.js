'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

test('three theme choices in settings, classic default', () => {
  const html = read('index.html');
  for (const theme of ['classic', 'green', 'parchment']) {
    assert.match(html, new RegExp('data-theme-choice="' + theme + '"'));
  }
  assert.match(html, /data-theme-choice="classic" aria-pressed="true"/);
  assert.match(html, /ΕΜΦΑΝΙΣΗ ΠΑΙΧΝΙΔΙΟΥ/);
  assert.match(html, /Κλασική/); assert.match(html, /Πράσινη/); assert.match(html, /Περγαμηνή/);
});

test('theme css loaded last, classic has no overrides', () => {
  const html = read('index.html');
  const links = [...html.matchAll(/<link rel="stylesheet" href="\.\/([^"?]+)/g)].map(m => m[1]);
  assert.equal(links[links.length - 1], 'css/theme/three-themes.css');
  const css = read('css/theme/three-themes.css');
  assert.doesNotMatch(css, /body\.theme-classic\s*\{[^}]*background/);
  assert.match(css, /body\.theme-green/);
  assert.match(css, /body\.theme-parchment/);
  assert.match(css, /body\.theme-parchment \.quest-split\{display:grid/);
  assert.match(css, /body\.theme-green \.bottom-nav/);
  assert.match(css, /body\.theme-parchment \.nav-btn\.active/);
});

test('theme switcher persists choice and never touches saves', () => {
  const js = read('js/interface/theme-switcher.js');
  assert.match(js, /zeldaTravelerThemeV1/);
  assert.match(js, /localStorage\.setItem\(STORAGE_KEY/);
  assert.doesNotMatch(js, /zeldaTraveler(Guest|Campaign|Unlocked|Battle|Daily)/);
  assert.match(js, /'classic', 'green', 'parchment'/);
  // invalid stored value falls back to classic
  assert.match(js, /THEMES\.indexOf\(value\) >= 0 \? value : 'classic'/);
});

test('five sections order preserved in every theme', () => {
  const html = read('index.html');
  const tabs = [...html.matchAll(/class="nav-btn[^"]*" data-tab="(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(tabs, ['chronicle', 'map', 'items', 'missions', 'settings']);
});

test('cache busting and service worker include theme assets', () => {
  const html = read('index.html');
  // old cache version must be gone
  assert.equal(html.includes('spec-phase4'), false);
  assert.match(html, /three-themes\.css\?v=20261213-three-themes/);
  assert.match(html, /theme-switcher\.js\?v=20261213-three-themes/);
  const sw = read('sw.js');
  assert.match(sw, /CACHE_VERSION = '20261213-three-themes'/);
  assert.match(sw, /three-themes\.css/);
  assert.match(sw, /theme-switcher\.js/);
});
