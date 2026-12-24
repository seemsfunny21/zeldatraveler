import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('desktop menu has no decorative gold diamonds', () => {
  const html = read('desktop/index.html');
  assert.doesNotMatch(html, /<button type="button" data-view="[^"]+"[^>]*>.*<i>◆<\/i>/);
  assert.doesNotMatch(read('desktop/style.css'), /\.side-nav button i\{/);
});
test('desktop Link marker is always shown for a signed-in state above fog', () => {
  const js = read('desktop/app.js'), css = read('desktop/style.css');
  assert.match(js, /normalizeMapLocation/);
  assert.match(js, /chapterMapLocation\(\)/);
  assert.match(js, /FALLBACK_MAP_POINTS/);
  assert.match(js, /if \(state\) \{[\s\S]*marker\.hidden = false;/);
  assert.match(css, /\.map-marker\{z-index:999!important;opacity:1!important;visibility:visible!important\}/);
  assert.match(css, /\.map-marker img\{width:72px;height:72px/);
});
test('desktop choices are compact and story column is wider/calmer', () => {
  const css = read('desktop/style.css');
  assert.match(css, /#view-chronicle\.active\{grid-template-columns:minmax\(260px,34%\) 1fr\}/);
  assert.match(css, /\.choices\{gap:14px;padding:12px 28px 16px\}/);
  assert.match(css, /\.choice\{min-height:0;padding:13px 18px 12px\}/);
  assert.match(css, /\.scene-text\{font-size:19px;line-height:1\.58\}/);
});
test('desktop marker menu cache version is current', () => {
  assert.match(read('sw.js'), /CACHE_VERSION = '20261224-map-sidequest-toggle-best-reward'/);
  assert.match(read('desktop/index.html'), /style\.css\?v=20261220-traveler-profiles/);
});
test('desktop chronicle has single header bar, no duplicate photo tag', () => {
  const html = read('desktop/index.html');
  assert.doesNotMatch(html, /ΧΡΟΝΙΚΟ · ΚΑΤΑΓΡΑΦΗ/);
  assert.doesNotMatch(html, /scene-tag left/);
  assert.match(html, /<div class="panel-head"><span>▤ ΧΡΟΝΙΚΟ<\/span><strong id="chronicleHead">/);
  assert.match(read('desktop/app.js'), /chronicleHead'\)\.textContent = scene \? `ΕΝΟΤΗΤΑ \$\{scene\.section\} · \$\{String\(location\)\.toUpperCase\(\)\}`/);
});
