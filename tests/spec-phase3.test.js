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

test('SPEC §15 intro: logo video, exact captions, framed Link and Ganon, no golden line, 5s', () => {
  const html = read('index.html');
  assert.ok(html.includes('Η Hyrule ετοιμάζεται για την περιπέτεια...'));
  assert.ok(html.includes('Φόρτωση ιστορίας - αποστολών - λογαριασμού'));
  const boot = html.slice(html.indexOf('id="ztBootScreen"'), html.indexOf('class="app-shell"'));
  assert.match(boot, /zt-boot-track"><img class="zt-boot-runner" src="\.\/gifs\/linkrunningtransparent\.gif"/);
  assert.match(boot, /zt-boot-ganon" src="\.\/gifs\/gannon\.gif"/);
  assert.doesNotMatch(boot, /zt-boot-track"><span>/, 'no moving golden line element');
  assert.match(boot, /<video id="ztBootLogoVideo"[^>]*autoplay muted playsinline/);
  assert.ok(html.includes('./js/interface/logo-intro.js?v=20261214-logo-intro'));
  const logoIntro = read('js/interface/logo-intro.js');
  assert.ok(logoIntro.includes('data:video/mp4;base64,'));
  assert.ok(logoIntro.includes('zt-logo-failed'), 'poster/triforce fallback if the video cannot play');
  const quests = read('js/inventory/quests-inventory.js');
  assert.match(quests, /const minimumVisibleMs=5000;/);
  const css = read('css/core/style.css');
  assert.match(css, /animation:ztBootRunnerInsideFrame 2\.7s linear forwards!important/);
  assert.match(css, /100%\{left:calc\(100% - 126px\)/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\s*\.zt-boot-card \.zt-boot-track \.zt-boot-runner\{\s*animation:none!important;\s*left:calc\(100% - 126px\)!important;/);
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
  assert.deepEqual([...new Set(versions)], ['20261214-logo-intro']);
});
