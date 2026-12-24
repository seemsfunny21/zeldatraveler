import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const css = read('css/theme/style-01-system.css');

test('body-level settings dialogs keep Style01 without #tab-settings scope', () => {
  // Dialogs move to <body> for tap safety; their panel colours must not
  // depend on living inside #tab-settings (green panel regression).
  assert.match(css, /\.zt-settings-dialog>\.reader-settings-panel/);
  assert.match(css, /\.zt-settings-dialog>\.zelda-account-panel/);
  assert.match(css, /background:var\(--style-01-background-deep\)!important/);
  assert.doesNotMatch(css, /rgba\(35,47,37/);
});

test('reading live preview is dark Style01 with readable cream text', () => {
  assert.match(css, /\.zt-settings-dialog \.reader-preview-page\{[^}]*#21160d/);
  assert.match(css, /\.zt-settings-dialog \.reader-preview-page :is\(\.reader-preview-content,\.reader-preview-choice\)\{\s*color:#fff3d6!important/);
  assert.match(css, /\.zt-settings-dialog \.reader-live-indicator\{[^}]*#ffe49a!important/);
});

test('save textarea is full width below its label, no overlap', () => {
  assert.match(css, /#ztSettingsSaveDialog label\[for="zeldaSaveTransferText"\]\{\s*display:block/);
  assert.match(css, /#ztSettingsSaveDialog #zeldaSaveTransferText\{\s*display:block;width:100%!important/);
});

test('map extra-step boxes are 4 full-width horizontal rows', () => {
  assert.match(css, /#dailyBonusPanel \.daily-bonus-milestones\{\s*display:grid!important;grid-template-columns:minmax\(0,1fr\)!important/);
  assert.match(css, /#dailyBonusPanel \.daily-bonus-milestone\{[^}]*min-height:56px/);
  assert.match(css, /#dailyBonusPanel button\.daily-bonus-milestone\{cursor:pointer/);
});

test('cache version bumped for the visual fix', () => {
  assert.match(read('sw.js'), /20261224-map-sidequest-toggle-best-reward/);
  assert.match(read('index.html'), /style-01-system\.css\?v=20261224-map-sidequest-toggle-best-reward/);
});
