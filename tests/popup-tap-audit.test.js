import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

// Regression: σύνδεση -> Χρονικό, settings popup δεν πατιόταν στο Activity
// APK. A native <dialog> opened inside a hidden tab renders 0x0 while its
// ::backdrop still intercepts every tap. Every opener must move its dialog
// to <body> before showModal, tab navigation must rescue open dialogs, and
// explanatory tour/reminder pop-ups are removed; guide opens from Settings.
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

test('explanatory tour and Navi reminder pop-ups are removed', () => {
  const html = read('index.html');
  const js = read('js/interface/style-preview.js');
  assert.doesNotMatch(html, /sideQuestReminderOverlay|ΚΑΤΑΛΑΒΑ/);
  assert.doesNotMatch(js, /zt-first-visit|ΚΑΤΑΛΑΒΑ|sideQuestReminderOverlay/);
  assert.doesNotMatch(read('js/features/daily-bonus.js'), /zt-first-visit|welcomeOverlay/);
  assert.match(html, /ΟΔΗΓΟΣ ΠΑΙΧΝΙΔΙΟΥ/);
});
