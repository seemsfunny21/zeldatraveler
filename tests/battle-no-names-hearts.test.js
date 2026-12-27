const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const helperSource = read('js/core/activity-steps.js')
  .split('// BATTLE-HISTORY-HELPER-START')[1]
  .split('// BATTLE-HISTORY-HELPER-END')[0];
const helperModule = { exports: {} };
new Function('module', 'exports', helperSource)(helperModule, helperModule.exports);
const { heartsHtml, battleHeartsHtml } = helperModule.exports;
const count = (html, cls) => (html.match(new RegExp('class="' + cls + '"', 'g')) || []).length;

test('battle hearts: only real hearts visible, final space reserved', () => {
  const start = battleHeartsHtml(3, 3);
  assert.equal(count(start, 'heart-full'), 3, 'only current red hearts');
  assert.equal(count(start, 'heart-empty'), 0);
  assert.equal(count(start, 'heart-undiscovered'), 0, 'no cracked hearts in battle');
  assert.equal(count(start, 'heart-slot'), 17, 'invisible reserved places');
  const hurt = battleHeartsHtml(2, 5);
  assert.equal(count(hurt, 'heart-full'), 2);
  assert.equal(count(hurt, 'heart-empty'), 3, 'unlocked but lost are black');
  assert.equal(count(hurt, 'heart-slot'), 15);
  const full = battleHeartsHtml(20, 20);
  assert.equal(count(full, 'heart-full'), 20);
  assert.equal(count(full, 'heart-slot'), 0);
  for (const html of [start, hurt, full]) {
    assert.equal((html.match(/zt-hearts-row/g) || []).length, 2, 'always two rows');
    for (const row of html.split('zt-hearts-row').slice(1)) {
      assert.equal((row.match(/♥/g) || []).length, 10, 'each row reserves ten places');
    }
  }
  // Items keep all 20 visible.
  assert.equal(count(heartsHtml(3, 3), 'heart-undiscovered'), 0, 'items: no cracked hearts');
  assert.equal(count(heartsHtml(3, 3), 'heart-slot'), 17, 'items: reserved space kept');
});

test('battle: no enemy or Link names on any battle surface', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /battle-link-name/);
  assert.doesNotMatch(html, /battle-card-name/);
  assert.doesNotMatch(html, /travelEncounterName|bossPopupName/);
  assert.doesNotMatch(html, />LINK</);
  const travel = read('js/world/world-travel.js');
  assert.doesNotMatch(travel, /ΕΠΙΘΕΣΗ ΣΤΟ ΜΟΝΟΠΑΤΙ · "\+pending\.name/);
  assert.doesNotMatch(travel, /enemyName/);
  const story = read('js/core/story-engine.js');
  assert.doesNotMatch(story, /ΠΡΙΝ ΑΠΟ ΤΗΝ ΑΝΑΜΕΤΡΗΣΗ · "\+boss\.name/);
  assert.doesNotMatch(story, /bossPopupName|enemyName/);
  const hud = read('js/features/game-modes.js');
  assert.doesNotMatch(hud, /zt-battle-hud-name|zt-battle-hud-hearts|enemyName/);
  const admin = read('js/account/travelers.js');
  assert.doesNotMatch(admin, /enemyName:"Moblin"/);
});

test('battle: Link hearts appear once, above Link on the card', () => {
  const html = read('index.html');
  for (const id of ['travelEncounterHearts', 'bossHearts', 'bossPopupHearts', 'adminTestBattleHearts']) {
    assert.equal((html.match(new RegExp('id="' + id + '"', 'g')) || []).length, 1, id + ' once');
  }
  const story = read('js/core/story-engine.js');
  assert.doesNotMatch(story, /bossHeartSummary"\)\.innerHTML/, 'no duplicate hearts in boss summary');
  assert.match(story, /bossHeartSummary"\)\.textContent=battleState\.hearts/);
  const css = read('css/core/style.css');
  assert.match(css, /\.battle-hearts\{display:flex;flex-direction:column;align-items:center\}/);
  assert.match(css, /\.zt-hearts-row \.heart-slot\{[^}]*background:transparent/);
});

test('battle no-names cache, health and guide updated', () => {
  assert.match(read('sw.js'), /CACHE_VERSION = '20261227-remove-reading-large-default'/);
  assert.match(read('supabase/functions/zelda-account/index.ts'), /20261227-remove-reading-large-default/);
  assert.doesNotMatch(read('index.html'), /20261227-items-symmetric-sides/);
  const guide = read('docs/HOW_TO.md');
  assert.match(guide, /Στη μάχη οι καρδιές φαίνονται μία φορά/);
  assert.match(guide, /μόνο όσες έχεις πραγματικά/);
  assert.match(guide, /δεν εμφανίζονται ονόματα εχθρού ή ήρωα/);
});
