'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = p => fs.readFileSync(p, 'utf8');

test('phase A: desktop embeds same game engine, portrait without outer gold box', () => {
  const html = read('desktop/index.html');
  const css = read('desktop/style.css');
  const js = read('desktop/app.js');
  assert.match(html, /<iframe id="desktopGameFrame"[^>]*src="\.\.\/\?desktop=1"/,
    'desktop centre is the same game engine: battles, Chronicle and side quests');
  assert.match(css, /\.link-stage:before\{width:178px;height:178px;border:0;/, 'no outer gold box');
  assert.doesNotMatch(js, /zeldaSaveGameState|zeldaDeviceSync|registerZeldaPlayer/,
    'shell itself never saves; the embedded engine owns the one cloud save');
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
  assert.match(read('sw.js'), /CACHE_VERSION = '20270101-battle-options-chronicle'/);
});
