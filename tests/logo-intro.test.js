const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('startup opens directly without the temporary intro video', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /ztBootScreen|ztBootVideo|logo-intro-video/);
  const js = read('js/core/activity-steps.js');
  assert.match(js, /window\.__ztLogoIntroDone = Promise\.resolve\(\)/);
  assert.doesNotMatch(js, /video\.play\(|swallowIntroTap|assets\/logo-intro-video/);
  const sw = read('sw.js');
  assert.doesNotMatch(sw, /logo-intro-video|logo-intro-poster/);
  assert.match(sw, /CACHE_VERSION = '20261224-map-sidequest-toggle-best-reward'/);
});

test('intro media assets are retained for a possible future reactivation', () => {
  for (const file of [
    'assets/logo-intro-video.txt',
    'assets/logo-intro-video-2.txt',
    'assets/logo-intro-video-3.txt',
    'assets/logo-intro-video-4.txt'
  ]) assert.ok(fs.existsSync(path.join(process.cwd(), file)), file + ' retained');
});
