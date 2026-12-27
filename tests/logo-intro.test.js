const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('no intro at all: game opens immediately without delay (2026-12-27)', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /ztBootScreen|zt-boot-|zt-loading|Η Hyrule ετοιμάζεται/);
  // Only the tiny fixed-rows reader-scale script may sit before the shell;
  // it applies saved typography before first paint and is not an intro.
  assert.match(html, /<body>\s*<script>[\s\S]*?Fixed Chronicle rows from the first paint[\s\S]*?<\/script>\s*<div class="app-shell">/);
  const js = read('js/core/activity-steps.js');
  assert.doesNotMatch(js, /__ztLogoIntroDone|__ztFinishLogoIntro|minimumMs|traversalMs/);
  const quests = read('js/inventory/quests-inventory.js');
  assert.doesNotMatch(quests, /__ztFinishLogoIntro|__ztLogoIntroDone/);
  assert.match(quests, /No intro \(2026-12-27\)/);
  const account = read('js/account/account-sync.js');
  assert.doesNotMatch(account, /__ztLogoIntroDone/);
  const sw = read('sw.js');
  assert.doesNotMatch(sw, /logo-intro-video|logo-intro-poster/);
  assert.match(sw, /CACHE_VERSION = '20261227-chronicle-fixed-rows'/);
});

test('intro media assets are retained in repo but never play', () => {
  for (const file of [
    'assets/logo-intro-video.txt',
    'assets/logo-intro-video-2.txt',
    'assets/logo-intro-video-3.txt',
    'assets/logo-intro-video-4.txt'
  ]) assert.ok(fs.existsSync(path.join(process.cwd(), file)), file + ' retained');
});
