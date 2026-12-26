const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('startup shows Link alone in the old intro for at least two seconds and until page load', () => {
  const html = read('index.html');
  assert.match(html, /id="ztBootScreen" class="zt-boot-screen"/);
  assert.match(html, /Η Hyrule ετοιμάζεται για την περιπέτεια\.\.\./);
  assert.match(html, /Φόρτωση ιστορίας - αποστολών - λογαριασμού/);
  assert.doesNotMatch(html, /ztBootVideo|logo-intro-video/);
  assert.equal((html.match(/zt-boot-runner/g) || []).length, 1);
  assert.doesNotMatch(html, /zt-boot-ganon|gannon\.gif/);
  const js = read('js/core/activity-steps.js');
  assert.match(js, /const minimumMs = 2000/);
  assert.match(js, /const fallbackMs = 12000/);
  assert.match(js, /window\.addEventListener\("load", resolve, \{ once: true \}\)/);
  assert.match(js, /Promise\.all\(\[minimumVisible, loadedOrFallback\]\)/);
  assert.doesNotMatch(js, /video\.play\(|swallowIntroTap|assets\/logo-intro-video/);
  const sw = read('sw.js');
  assert.doesNotMatch(sw, /logo-intro-video|logo-intro-poster/);
  assert.match(sw, /CACHE_VERSION = '20261226-restore-v1-form'/);
});

test('intro media assets are retained for a possible future reactivation', () => {
  for (const file of [
    'assets/logo-intro-video.txt',
    'assets/logo-intro-video-2.txt',
    'assets/logo-intro-video-3.txt',
    'assets/logo-intro-video-4.txt'
  ]) assert.ok(fs.existsSync(path.join(process.cwd(), file)), file + ' retained');
});
