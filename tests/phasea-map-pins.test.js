'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = p => fs.readFileSync(p, 'utf8');

test('phase A: small running Link with username right of it on the mobile map', () => {
  const html = read('index.html');
  const css = read('css/core/style.css');
  assert.match(html, /link-marker-row">\s*<img class="world-map-link-marker link-marker-sprite" src="\.\/gifs\/linkrunningtransparent\.gif"[^>]*>\s*<span class="link-marker-name" id="linkMarkerName">Link<\/span>/);
  assert.match(css, /\.link-marker-name\{[^}]*background:rgba\(18,11,6,\.88\)[^}]*color:#f7e4b4/);
  assert.match(css, /\.link-marker\.marker-name-left \.link-marker-row\{flex-direction:row-reverse\}/);
  for (const src of ['js/core/story-engine.js', 'js/inventory/quests-inventory.js', 'js/account/account-sync.js']) {
    assert.match(read(src), /linkMarkerName/, src + ' keeps the marker name in sync');
  }
  assert.match(read('js/core/story-engine.js'), /marker-name-left",point\[0\]>72/);
});

test('phase A: desktop map small running Link + name, portrait without outer gold box', () => {
  const html = read('desktop/index.html');
  const css = read('desktop/style.css');
  const js = read('desktop/app.js');
  assert.match(html, /<div class="map-marker" id="mapMarker" hidden><img src="\.\.\/gifs\/linkrunningtransparent\.gif"/);
  assert.match(html, /id="mapMarkerName"/);
  assert.match(js, /mapMarkerName'\)\.textContent = player\?\.name/);
  assert.match(css, /\.map-marker img\{width:34px;height:34px/);
  assert.match(css, /\.link-stage img\{width:168px;height:168px;border:none;border-radius:0;background:transparent;padding:0\}/);
  assert.doesNotMatch(css, /\.link-stage img\{[^}]*border:1px solid rgba\(244,217,138/);
  assert.doesNotMatch(css, /\.link-stage:before\{width:178px[^}]*border-radius:14px/);
  assert.doesNotMatch(js, /zeldaSaveGameState|zeldaDeviceSync|registerZeldaPlayer/, 'desktop stays read-only');
});

test('phase A: numbered pins tool with both real maps, drag, delete, export', () => {
  const pins = read('pins/index.html');
  assert.match(pins, /noindex,nofollow/, 'tool page is not pushed at players');
  assert.match(pins, /\.\.\/assets\/maps\/zelda_map_hd\.svg/, 'real light map');
  assert.match(pins, /\.\.\/images\/darkmap_hd\.svg/, 'real dark map');
  assert.match(pins, /state = \{ light: \[\], dark: \[\] \}/, 'separate pins per map');
  assert.match(pins, /zeldaTravelerPinsToolV1/, 'pins persist on the device');
  assert.match(pins, /startDrag/, 'pins are draggable for accuracy');
  assert.match(pins, /splice\(i, 1\)/, 'delete renumbers by array order');
  assert.match(pins, /Αντιγραφή λίστας/);
  assert.match(pins, /navigator\.clipboard\.writeText/);
  assert.match(pins, /x=' \+ fmt\(pin\.x\) \+ '% y='/, 'export carries coordinates');
  assert.doesNotMatch(pins, /#fff\b|#ffffff|:\s*white\b|:\s*green\b/i, 'style01 only, no white/green');
  assert.match(read('sw.js'), /'\.\/pins\/index\.html'/, 'pins tool precached');
  assert.match(read('sw.js'), /CACHE_VERSION = '20261219-phasea-map-pins'/);
});
