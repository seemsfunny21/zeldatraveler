const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('SPEC §11 five sections keep their fixed order', () => {
  const html = read('index.html');
  const tabs = [...html.matchAll(/class="nav-btn[^"]*" data-tab="([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual(tabs, ['chronicle', 'map', 'items', 'missions', 'settings']);
  const navHtml = html.slice(html.indexOf('bottom-nav-wrap'));
  const labels = [...navHtml.matchAll(/<span>(ΧΡΟΝΙΚΟ|ΧΑΡΤΗΣ|ΑΝΤΙΚΕΙΜΕΝΑ|ΑΠΟΣΤΟΛΕΣ|ΡΥΘΜΙΣΕΙΣ)<\/span>/g)].map(m => m[1]);
  assert.deepEqual(labels, ['ΧΡΟΝΙΚΟ', 'ΧΑΡΤΗΣ', 'ΑΝΤΙΚΕΙΜΕΝΑ', 'ΑΠΟΣΤΟΛΕΣ', 'ΡΥΘΜΙΣΕΙΣ']);
});

test('SPEC §13 reading defaults: bold, small, simple, parchment, normal spacing', () => {
  const account = read('js/account/account-sync.js');
  const defaults = account.match(/const DEFAULTS = \{([\s\S]*?)\};/)[1];
  assert.match(defaults, /bold: true/);
  assert.match(defaults, /size: "small"/);
  assert.match(defaults, /font: "sans"/);
  assert.match(defaults, /theme: "parchment"/);
  assert.match(defaults, /spacing: "normal"/);
  const html = read('index.html');
  assert.match(html, /id="readerBold" type="checkbox" checked/);
  assert.match(html, /<option value="small" selected>/);
  assert.match(html, /<option value="sans" selected>/);
  assert.match(html, /<option value="parchment" selected>/);
  assert.match(html, /<option value="normal" selected>Κανονική/);
});

test('SPEC §13 reading choices persist, apply immediately and preview live', () => {
  const account = read('js/account/account-sync.js');
  assert.match(account, /localStorage\.setItem\(STORAGE_KEY, JSON\.stringify\(prefs\)\)/);
  assert.match(account, /applyPreferences\(prefs\)/);
  assert.match(account, /syncButtons\(\)/);
  const css = read('css/core/style.css');
  // The settings preview reacts to every reader class without a reload.
  for (const cls of ['reader-bold', 'reader-italic', 'reader-underline',
    'reader-size-small', 'reader-font-sans', 'reader-spacing-normal', 'reader-theme-night']) {
    assert.ok(css.includes(cls + ' #tab-settings .reader-preview') ||
      css.includes(cls + ' #tab-settings .reader-preview-page'),
      'live preview rule missing for ' + cls);
  }
  assert.match(read('index.html'), /class="reader-preview-content"/);
});

test('SPEC §14 no Previous/Next buttons anywhere in the story flow', () => {
  const html = read('index.html');
  for (const id of ['storyPrevBtn', 'storyNextBtn', 'prevQuestBtn', 'nextQuestBtn']) {
    assert.ok(!html.includes('id="' + id + '"'), id + ' must not exist');
  }
  assert.doesNotMatch(html, /← Προηγούμενη|Επόμενη →|ΠΡΟΗΓΟΥΜΕΝΟ|ΕΠΟΜΕΝΟ ΚΕΦΑΛΑΙΟ/);
  for (const file of ['js/core/story-engine.js', 'js/inventory/quests-inventory.js', 'js/core/activity-steps.js']) {
    assert.doesNotMatch(read(file), /storyPrevBtn|storyNextBtn|prevQuestBtn|nextQuestBtn/, file);
  }
  // The section counter stays, and the scene itself remains the advance control.
  assert.match(html, /id="storySceneCounter"/);
  assert.match(read('js/core/story-engine.js'), /storySceneImage\.addEventListener\("click",advanceStoryScene\)/);
});

test('SPEC §14 confirmations use ΝΑΙ / ΑΚΥΡΩΣΗ', () => {
  const html = read('index.html');
  assert.match(html, /id="storyChoiceConfirmYes">ΝΑΙ</);
  assert.match(html, /id="storyChoiceConfirmCancel">ΑΚΥΡΩΣΗ</);
  assert.match(html, /id="zeldaActionConfirmYes" class="primary">ΝΑΙ</);
  assert.match(html, /id="zeldaActionConfirmCancel">ΑΚΥΡΩΣΗ</);
  assert.doesNotMatch(html, /id="zeldaActionConfirmYes"[^>]*>ΣΥΝΕΧΕΙΑ</);
});

test('SPEC §14 first-visit pop-ups cover all five sections in style01', () => {
  const js = read('js/interface/style-preview.js');
  for (const tab of ['chronicle', 'map', 'items', 'missions', 'settings']) {
    assert.match(js, new RegExp(tab + ': \\{\\s*title:'), 'guide missing for ' + tab);
  }
  assert.match(js, /zt-first-visit-card style-01/);
  assert.match(js, /zt-first-visit-close style-01/);
  assert.match(js, /zeldaTravelerFirstVisitGuide:/);
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-first-visit-card\.style-01 p \{\s*font-size:clamp\(16px/);
});

test('SPEC §15 intro: fullscreen portrait logo video only, no old boot card', () => {
  const html = read('index.html');
  const boot = html.slice(html.indexOf('id="ztBootScreen"'), html.indexOf('class="app-shell"'));
  assert.match(boot, /<video id="ztBootVideo"[^>]*autoplay muted playsinline/);
  assert.doesNotMatch(boot, /poster=/, 'no poster image before the video: zero title flash');
  assert.doesNotMatch(boot, /zt-boot-card|zt-boot-title|ztBootMessage|zt-boot-track|zt-boot-runner|zt-boot-ganon|Πάτα για παράλειψη/);
  assert.match(read('js/core/activity-steps.js'), /__ztLogoIntroDone/);
  assert.match(read('js/inventory/quests-inventory.js'), /__ztLogoIntroDone/);
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-boot-screen \.zt-boot-video\{position:absolute;inset:0;width:100%;height:100%;object-fit:cover/);
});

test('SPEC §12 style01 is the single base system, loaded last', () => {
  const html = read('index.html');
  const sheets = [...html.matchAll(/rel="stylesheet" href="\.\/(css\/[^"?]+)/g)].map(m => m[1]);
  assert.equal(sheets[sheets.length - 1], 'css/theme/style-01-system.css');
  const system = read('css/theme/style-01-system.css');
  assert.match(system, /--style-01-background:/);
  assert.match(system, /\.item-detail-panel/);
  assert.match(system, /\.story-choice-confirm-panel/);
  // No duplicate base .style-01 definition competing in design-styles.css.
  const design = read('css/theme/design-styles.css');
  assert.doesNotMatch(design, /^\.style-01 \{/m);
});

test('Phase 3 cache-busting is unified for WebView delivery', () => {
  const html = read('index.html');
  const versions = [...html.matchAll(/\?v=([0-9a-z-]+)/g)].map(m => m[1]);
  assert.ok(versions.length >= 21);
  assert.equal(new Set(versions).size, 1);
  assert.match(versions[0], /^20261215-login-required[0-9]+$/);
});
