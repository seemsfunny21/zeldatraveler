const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('fullscreen portrait logo video only, skippable, no old boot card', () => {
  const html = read('index.html');
  const boot = html.slice(html.indexOf('id="ztBootScreen"'), html.indexOf('class="app-shell"'));
  assert.match(boot, /<video id="ztBootVideo"[^>]*autoplay muted playsinline preload="auto"/);
  assert.doesNotMatch(boot, /zt-boot-card|zt-boot-title|ztBootMessage|zt-boot-track|Πάτα για παράλειψη/);
  assert.doesNotMatch(html, /logo-intro\.js/);
  assert.doesNotMatch(boot, /poster=/, 'no poster before video');
  assert.match(html, /rel="preload" href="\.\/assets\/logo-intro-video\.txt\?v=20261215-settings-symmetry2"/);
  const js = read('js/core/activity-steps.js');
  assert.match(js, /__ztLogoIntroDone/);
  assert.match(js, /prefers-reduced-motion: reduce/);
  assert.match(js, /saveData/);
  assert.match(js, /canPlayType/);
  assert.match(js, /pointerdown/);
  assert.match(js, /'ended'/);
  assert.match(js, /video\.play\(\)/);
  assert.match(js, /tryPlay\(true\)/, 'sound autoplay attempted first');
  assert.match(js, /video\.muted = !withSound/, 'muted fallback without blocking');
  assert.match(boot, /id="ztBootSound"[^>]*>🔊 Ήχος</, 'sound button present');
  assert.match(js, /zt-logo-muted/, 'sound button shown only when muted fallback');
  assert.match(js, /soundBtn\.addEventListener\('click'/, 'tap unmutes');
  assert.match(js, /video\.muted = false/, 'unmute on tap');
  assert.match(js, /stopPropagation/, 'sound tap does not skip intro');
  const cssAll = read('css/core/style.css');
  assert.match(cssAll, /\.zt-boot-sound\{display:none/, 'sound button hidden by default');
  assert.match(cssAll, /\.zt-logo-muted \.zt-boot-sound\{display:block\}/, 'sound button visible when muted');
  assert.match(js, /window\.setTimeout\(finish, 10500\)/);
  assert.match(js, /assets\/logo-intro-video\.txt\?v=20261215-settings-symmetry2/);
  const quests = read('js/inventory/quests-inventory.js');
  assert.match(quests, /await Promise\.race\(\[\s*logoDone,/);
  const sw = read('sw.js');
  assert.match(sw, /CACHE_VERSION = '20261215-settings-symmetry2'/);
  assert.match(sw, /logo-intro-video\.txt/);
  assert.match(sw, /logo-intro-poster\.svg/);
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-boot-screen \.zt-boot-video\{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.zt-boot-video\{display:none\}\}/);
  assert.match(css, /\.zt-boot-screen \.zt-boot-video\{[^}]*opacity:0\}/, 'video hidden (black) until playing: no Android broken-file placeholder');
  assert.match(css, /\.zt-logo-playing \.zt-boot-video\{opacity:1\}/);
});

test('poster shown before the video plays has no ZELDA TRAVELER title', () => {
  const poster = read('images/logo-intro-poster.svg');
  assert.match(poster, /aria-label="Link επιτίθεται στον Ganon"/);
  assert.doesNotMatch(poster, /ZELDA TRAVELER|aria-label="Zelda Traveler"/);
  assert.match(poster, /data:image\/webp;base64,/);
});

test('logo video asset is a real mp4 carried as base64 text', () => {
  const text = read('assets/logo-intro-video.txt') + read('assets/logo-intro-video-2.txt')
    + read('assets/logo-intro-video-3.txt') + read('assets/logo-intro-video-4.txt');
  const buf = Buffer.from(text.replace(/\s+/g, ''), 'base64');
  assert.equal(buf.length, 4753428, 'exact user-supplied 5s video bytes');
  assert.equal(require('node:crypto').createHash('sha256').update(buf).digest('hex'),
    'c8ecea7c62f74878fd19bc104b7b8f167af6ce5abc1d237005000a1af64531a7', 'exact user video file');
  assert.equal(buf.toString('ascii', 4, 8), 'ftyp');
  assert.ok(buf.includes(Buffer.from('mp4a')), 'sword/shield audio track present');
});

test('no intro/logo window remains in ADMIN', () => {
  const html = read('index.html');
  const panel = html.slice(html.indexOf('id="adminDemoPanel"'), html.indexOf('</main>'));
  assert.doesNotMatch(panel, /data-admin-window="(intro|logo)"/);
  assert.doesNotMatch(panel, /admin-window-label">[^<]*(ΕΙΣΑΓΩΓΗ|ΛΟΓΟΤΥΠΟ)/);
});
