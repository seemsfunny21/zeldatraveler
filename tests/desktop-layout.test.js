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
  assert.match(css, /\.layout\{grid-template-columns:clamp\(220px,15vw,292px\) minmax\(0,1fr\) clamp\(300px,21vw,410px\);width:100%\}/);
  assert.match(css, /scrollbar-color:#a87c28 #04101f/);
  assert.match(css, /::-webkit-scrollbar-thumb/);
  assert.match(css, /\.link-stage:before\{width:178px;height:178px;border:0;border-radius:14px/, 'no outer gold box around the Link portrait, only the inner frame');
  assert.match(css, /grid-auto-rows:172px/);
  assert.match(css, /\.item-card\{height:172px/);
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
  assert.match(html, /<body>\s*<script src="\.\/desktop\/route\.js\?v=[^"]+"><\/script>\s*<div class="app-shell">/); // early route + fixed-rows reader scale, before shell paint
  assert.match(route, /matchMedia\('\(min-width: 1100px\)'\)/);
  assert.match(route, /location\.replace\('\.\/desktop\/'\)/);
  assert.match(legacy, /url=\.\/desktop\//);
});

test('service worker precaches only the new desktop view assets', () => {
  const sw = fs.readFileSync('sw.js', 'utf8');
  for (const path of ['./desktop.html', './desktop/index.html', './desktop/style.css?v=20261220-traveler-profiles', './desktop/app.js?v=20261220-traveler-profiles']) {
    assert.ok(sw.includes("'" + path + "'"), 'missing precache entry ' + path);
  }
  assert.ok(sw.includes("'./desktop/route.js' + V"), 'missing versioned route precache entry');
  assert.doesNotMatch(sw, /desktop\/styles\/|desktop\/desktop\.|desktop\/interface\//);
});

test('desktop sections share one header size, map fog and central Link gear', () => {
  const html = fs.readFileSync('desktop/index.html', 'utf8');
  const css = fs.readFileSync('desktop/style.css', 'utf8');
  const js = fs.readFileSync('desktop/app.js', 'utf8');
  assert.equal((html.match(/class="panel-head"/g) || []).length, 6, 'all six desktop panels, including Travelers, have a horizontal header bar');
  assert.match(css, /\.panel-head\{[^}]*flex:0 0 74px;height:74px[^}]*font-size:20px/);
  assert.match(css, /#view-chronicle\.active\{display:grid;[^}]*grid-template-rows:74px minmax\(0,1fr\) auto/);
  assert.match(html, /id="mapFog"/);
  assert.match(html, /<div class="map-marker" id="mapMarker" hidden><img src="\.\.\/gifs\/linkrunningtransparent\.gif"/);
  assert.doesNotMatch(html, /class="map-marker"[^>]*>◆/);
  assert.match(js, /world_map_nodes_v1\.json\?v=7/);
  assert.match(js, /distance <= 13/);
  assert.match(js, /distance >= 19/);
  assert.match(js, /visitedLocations/);
  assert.match(html, /id="itemsHero"/);
  assert.match(js, /Red Mail','Blue Mail','Green Tunic/);
  assert.match(js, /armor-blue/);
  assert.match(js, /Silver Arrows/);
  assert.match(css, /\.link-stage\.armor-blue/);
});
