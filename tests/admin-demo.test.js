const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('Settings shows compact categories plus management-only Admin and no demo clutter', () => {
  const html = read('index.html');
  const start = html.indexOf('id="tab-settings"');
  const end = html.indexOf('</main>', start);
  const settings = html.slice(start, end);
  assert.ok(start > -1 && end > start);
  assert.equal((settings.match(/data-settings-open=/g) || []).length, 10);
  for (const id of ['account','difficulty','steps','save','battles','travelers','reading','estimate','admin','guide']) {
    assert.match(settings, new RegExp(`data-settings-open="${id}"`));
  }
  for (const old of ['adminDemoToggle','adminDemoPanel','personalUseNote','ztStyleLab']) {
    assert.doesNotMatch(settings, new RegExp(old));
  }
  assert.match(settings, /<h2>ΡΥΘΜΙΣΕΙΣ<\/h2>/);
});

test('each settings category opens in its own accessible modal', () => {
  const html = read('index.html');
  for (const id of ['Account','Difficulty','Steps','Save','BattleHistory','Travelers','Reading','StepFormula','Admin','Guide']) {
    assert.match(html, new RegExp(`<dialog class="zt-settings-dialog style-01[^"]*" id="ztSettings${id}Dialog"`));
  }
  assert.equal((html.match(/data-settings-close/g) || []).length, 10);
  const handlers = read('js/account/account-dialogs.js');
  assert.match(handlers, /showModal\(\)/);
  assert.match(handlers, /closest\("dialog"\)\?\.close\(\)/);
});

test('settings dialogs preserve account, difficulty, save and reading controls', () => {
  const html = read('index.html');
  for (const id of [
    'zeldaRegisterBtn','zeldaLoginBtn','zeldaConnectActivityBtn',
    'ztDifficultyTitle','ztDifficultyLock','ztDifficultyCurrent',
    'zeldaExportSaveBtn','zeldaImportSaveBtn','zeldaImportSaveFile','zeldaSaveTransferText',
    'readerTextSize','readerFont','readerTheme','readerSpacing',
    'readerBold','readerItalic','readerUnderline','readerReset'
  ]) assert.ok(html.includes(`id="${id}"`), id);
});

test('settings popup styles are compact, responsive and use Style 01 colors', () => {
  const html = read('index.html');
  const css = read('css/theme/settings-popups.css');
  assert.match(html, /css\/theme\/settings-popups\.css/);
  assert.match(css, /\.zt-settings-grid/);
  assert.match(css, /#tab-settings section\.zt-settings-grid\{display:flex!important;flex-direction:column!important/);
  assert.match(css, /\.zt-settings-dialog::backdrop/);
  assert.match(css, /max-height: min\(88dvh/);
  assert.match(css, /@media \(max-width: 390px\)/);
});

test('real battle cards show the requested compact enemy and supplies information', () => {
  const html = read('index.html');
  for (const id of ['travelEncounterChance','travelEncounterArrows','travelEncounterBombs','travelEncounterMagic','travelEncounterDifficulty','bossPopupRupees','bossPopupItems']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  for (const id of ['travelEncounterFairies','travelEncounterRupees','travelEncounterSupplies','travelEncounterText']) {
    assert.ok(!html.includes(`id="${id}"`), id + ' removed from travel battle card');
  }
  const travel = read('js/world/world-travel.js');
  assert.match(travel, /travelEncounterChance/);
  assert.match(travel, /travelEncounterArrows/);
  assert.match(travel, /travelEncounterBombs/);
  assert.match(travel, /travelEncounterMagic/);
  assert.match(travel, /travelEncounterDifficulty/);
  const story = read('js/core/story-engine.js');
  assert.match(story, /bossImg\.alt=boss\.name/);
  assert.match(story, /Boss battle\/preparation lives only in Chronicle/);
});

test('real battles keep the faithful horizontal three-column layout', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /admin-faithful-battle/);
  const css = read('css/core/style.css');
  assert.match(css, /Πραγματική μάχη παντού: πιστό design/);
  assert.match(css, /#travelEncounterCard,#bossEncounterPopup,#bossPanel\{/);
  assert.match(css, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css, /#travelFightBtn,#bossPopupFightBtn,#bossFightBtn\{/);
  assert.match(css, /@media \(orientation:portrait\)\{[\s\S]*?\.enemy-popup#travelEncounterCard\[open\],\.enemy-popup#bossEncounterPopup\[open\]\{[\s\S]*?width:calc\(100dvh - 196px\);height:calc\(100dvw - 16px\);[\s\S]*?transform:translate\(-50%,-50%\) rotate\(90deg\)/);
});

test('Ball and Chain boss popup is forced into the horizontal three-column layout in portrait',()=>{
 const css=read('css/core/style.css');
 assert.match(css,/dialog\.enemy-popup\.boss-popup\[open\][\s\S]*?transform:translate\(-50%,-50%\) rotate\(90deg\)!important/);
 assert.match(css,/dialog\.enemy-popup\.boss-popup\[open\] \.battle-card-body[\s\S]*?grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important/);
});
test('real battle Link uses battle-stance image everywhere', () => {
  const html = read('index.html');
  assert.equal((html.match(/images\/link-battle\.svg/g) || []).length, 3); // travel + boss popup + admin demo battle stage
});

test('settings controls use equal two-column geometry for symmetry', () => {
  const html = read('index.html');
  const css = read('css/theme/settings-popups.css');
  const start = html.indexOf('id="tab-settings"');
  const end = html.indexOf('</main>', start);
  const settings = html.slice(start, end);
  assert.equal((settings.match(/class="zt-settings-tile"/g) || []).length, 8);
  assert.match(settings, /reader-choice-buttons two/);
  assert.match(css, /#tab-settings section\.zt-settings-grid\{display:flex!important;flex-direction:column!important/);
  assert.match(css, /\.zt-difficulty-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2/s);
  assert.match(css, /\.reader-choice-buttons\s*\{[^}]*grid-template-columns:\s*repeat\(2/s);
  assert.match(css, /\.zelda-account-actions-active\s*\{[^}]*grid-template-columns:\s*repeat\(2/s);
});
