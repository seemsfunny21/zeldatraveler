'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('desktop folder is an interactive shell matching the approved layout', () => {
  const html = fs.readFileSync('desktop/index.html', 'utf8');
  const css = fs.readFileSync('desktop/style.css', 'utf8');
  const js = fs.readFileSync('desktop/app.js', 'utf8');
  for (const label of ['Χρονικό', 'Χάρτης', 'Αντικείμενα', 'Αποστολές', 'Ρυθμίσεις', 'ΠΛΗΡΗΣ ΛΕΙΤΟΥΡΓΙΑ', 'ΠΡΟΣΦΑΤΗ ΔΡΑΣΤΗΡΙΟΤΗΤΑ']) {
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
  assert.match(html, /id="desktopGameFrame"[^>]*src="\.\.\/\?desktop=1"/, 'centre embeds the same game engine');
  assert.match(js, /zeldaGetGameState/);
  assert.match(js, /zeldaPlayerSteps/);
  assert.doesNotMatch(js, /zeldaSaveGameState|zeldaDeviceSync|registerZeldaPlayer/);
  assert.doesNotMatch(html + js, /start\.jpg/, 'no old SNES image anywhere in the desktop view');
  assert.match(html, /<div class="login-overlay" id="loginOverlay" hidden>/, 'embedded game owns login, no duplicate desktop login');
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
  for (const path of ['./desktop.html', './desktop/index.html', './desktop/style.css?v=20270101-battle-options-chronicle', './desktop/app.js?v=20270101-battle-options-chronicle']) {
    assert.ok(sw.includes("'" + path + "'"), 'missing precache entry ' + path);
  }
  assert.ok(sw.includes("'./desktop/route.js' + V"), 'missing versioned route precache entry');
  assert.doesNotMatch(sw, /desktop\/styles\/|desktop\/desktop\.|desktop\/interface\//);
});

test('desktop shell keeps approved rails and delegates actions to same engine', () => {
  const html = fs.readFileSync('desktop/index.html', 'utf8');
  const js = fs.readFileSync('desktop/app.js', 'utf8');
  const route = fs.readFileSync('desktop/route.js', 'utf8');
  const css = fs.readFileSync('css/components/animations-all.css', 'utf8');
  for (const label of ['Χρονικό','Χάρτης','Αντικείμενα','Αποστολές','Ταξιδιώτες','Ρυθμίσεις','ΠΡΟΣΦΑΤΗ ΔΡΑΣΤΗΡΙΟΤΗΤΑ']) assert.ok(html.includes(label), label);
  assert.match(js, /openDesktopView/);
  assert.match(js, /\.nav-btn\[data-tab=/);
  assert.ok(js.includes('data-settings-open=\"travelers\"'));
  assert.match(js, /setInterval\(refreshRail, 20000\)/);
  assert.doesNotMatch(js, /zeldaSaveGameState|zeldaDeviceSync|registerZeldaPlayer/, 'shell never duplicates save or steps');
  assert.match(route, /embeddedDesktop/);
  assert.match(route, /zt-desktop-embedded/);
  assert.match(css, /body\.zt-desktop-embedded \.bottom-nav-wrap/);
});
