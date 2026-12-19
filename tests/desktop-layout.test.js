'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('desktop folder is a standalone read-only view matching the approved layout', () => {
  const html = fs.readFileSync('desktop/index.html', 'utf8');
  const css = fs.readFileSync('desktop/style.css', 'utf8');
  const js = fs.readFileSync('desktop/app.js', 'utf8');
  for (const label of ['Χρονικό', 'Χάρτης', 'Αντικείμενα', 'Αποστολές', 'Ρυθμίσεις', 'ΠΡΟΒΟΛΗ ΜΟΝΟ', 'ΠΡΟΣΦΑΤΗ ΔΡΑΣΤΗΡΙΟΤΗΤΑ']) {
    assert.ok(html.includes(label), 'missing desktop label ' + label);
  }
  assert.match(html, /\.\/style\.css/);
  assert.match(html, /\.\/app\.js/);
  assert.match(css, /grid-template-columns:292px minmax\(760px,1fr\) 410px/);
  assert.match(css, /#view-chronicle\.active\{display:grid;grid-template-columns:minmax\(300px,40%\) 1fr/);
  assert.ok(html.indexOf('class="choices"') > html.indexOf('class="story-copy"'), 'choices sit below the compact scene and story row');
  assert.match(js, /zeldaGetGameState/);
  assert.match(js, /zeldaPlayerSteps/);
  assert.doesNotMatch(js, /zeldaSaveGameState|zeldaDeviceSync|registerZeldaPlayer/);
  assert.doesNotMatch(html + js, /start\.jpg/, 'no old SNES image anywhere in the desktop view');
  assert.match(html, /<div class="login-overlay" id="loginOverlay">/, 'clean login screen is visible from first paint, no flash of old content');
});

test('mobile entry routes wide screens to the desktop view', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const route = fs.readFileSync('desktop/route.js', 'utf8');
  const legacy = fs.readFileSync('desktop.html', 'utf8');
  assert.match(html, /<script src="\.\/desktop\/route\.js"><\/script>/);
  assert.match(route, /matchMedia\('\(min-width: 1100px\)'\)/);
  assert.match(route, /location\.replace\('\.\/desktop\/'\)/);
  assert.match(legacy, /url=\.\/desktop\//);
});

test('service worker precaches only the new desktop view assets', () => {
  const sw = fs.readFileSync('sw.js', 'utf8');
  for (const path of ['./desktop.html', './desktop/index.html', './desktop/style.css?v=20261219-desktop-compact', './desktop/app.js?v=20261219-desktop-compact', './desktop/route.js']) {
    assert.ok(sw.includes("'" + path + "'"), 'missing precache entry ' + path);
  }
  assert.doesNotMatch(sw, /desktop\/styles\/|desktop\/desktop\.|desktop\/interface\//);
});
