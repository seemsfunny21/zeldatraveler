const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('logo video intro plays on open until data is ready, skippable', () => {
  const html = read('index.html');
  const boot = html.slice(html.indexOf('id="ztBootScreen"'), html.indexOf('class="app-shell"'));
  assert.match(boot, /<video id="ztBootVideo"[^>]*autoplay muted playsinline preload="auto" poster="\.\/images\/start\.jpg"/);
  assert.match(boot, /Πάτα για παράλειψη/);
  assert.match(html, /<script src="\.\/js\/interface\/logo-intro\.js\?v=20261214-logo-intro"><\/script>/);
  const js = read('js/interface/logo-intro.js');
  assert.match(js, /__ztLogoIntroDone/);
  assert.match(js, /prefers-reduced-motion: reduce/);
  assert.match(js, /saveData/);
  assert.match(js, /pointerdown/);
  assert.match(js, /'ended'/);
  assert.match(js, /video\.play\(\)/);
  assert.match(js, /assets\/logo-intro-video\.txt/);
  const quests = read('js/inventory/quests-inventory.js');
  assert.match(quests, /await Promise\.race\(\[\s*logoDone,/);
  const sw = read('sw.js');
  assert.match(sw, /logo-intro\.js/);
  assert.match(sw, /logo-intro-video\.txt/);
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-boot-video\{/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.zt-boot-video\{display:none\}\}/);
});

test('logo video asset is a real mp4 carried as base64 text', () => {
  const text = read('assets/logo-intro-video.txt');
  const buf = Buffer.from(text.replace(/\s+/g, ''), 'base64');
  assert.ok(buf.length > 200000 && buf.length < 2000000, 'video size sane: ' + buf.length);
  assert.equal(buf.toString('ascii', 4, 8), 'ftyp');
});

test('no intro/logo window remains in ADMIN', () => {
  const html = read('index.html');
  const panel = html.slice(html.indexOf('id="adminDemoPanel"'), html.indexOf('</main>'));
  assert.doesNotMatch(panel, /data-admin-window="(intro|logo)"/);
  assert.doesNotMatch(panel, /ΕΙΣΑΓΩΓΗ|ΛΟΓΟΤΥΠΟ/);
});
