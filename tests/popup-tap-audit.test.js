import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

// Regression: σύνδεση -> Χρονικό, popup ΚΑΤΑΛΑΒΑ δεν πατιόταν στο Activity
// APK. A native <dialog> opened inside a hidden tab renders 0x0 while its
// ::backdrop still intercepts every tap. Every opener must move its dialog
// to <body> before showModal, tab navigation must rescue open dialogs, and
// the first-visit guide must never appear under a blocking layer.
test('settings, traveler and shop dialogs move to body before showModal', () => {
  const accountDialogs = read('js/account/account-dialogs.js');
  assert.match(accountDialogs, /dialog\.parentElement !== document\.body\) document\.body\.appendChild\(dialog\)/);
  const travelers = read('js/account/travelers.js');
  assert.match(travelers, /profileDialog\.parentElement!==document\.body\)document\.body\.appendChild\(profileDialog\)/);
  const town = read('js/world/town-services.js');
  assert.match(town, /dialog\.parentElement!==document\.body\)document\.body\.appendChild\(dialog\)/);
});

test('tab navigation rescues open dialogs from hidden tabs', () => {
  const nav = read('js/inventory/quests-inventory.js');
  assert.match(nav, /querySelectorAll\("dialog\[open\]"\)/);
  assert.match(nav, /document\.body\.appendChild\(dialog\)/);
});

test('first-visit guide defers under modal/login layers and stays tappable', () => {
  const guide = read('js/interface/style-preview.js');
  assert.match(guide, /querySelector\("dialog\[open\]"\)/);
  assert.match(guide, /zeldaLoginWizard/);
  assert.match(guide, /setTimeout\(\(\) => this\.show\(tab\), 500\)/);
  const css = read('css/core/style.css');
  assert.match(css, /\.zt-first-visit-overlay\{[^}]*z-index:15000/);
  assert.match(css, /\.zt-first-visit-close\{pointer-events:auto;touch-action:manipulation/);
});

test('reward and side-quest popups defer while the guide is visible', () => {
  assert.match(read('js/features/daily-bonus.js'), /zt-first-visit-overlay:not\(\[hidden\]\)/);
  assert.match(read('js/features/sidequest-reminders.js'), /zt-first-visit-overlay:not\(\[hidden\]\)/);
});
