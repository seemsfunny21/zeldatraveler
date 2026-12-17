const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('Settings shows six compact categories and no admin/demo clutter', () => {
  const html = read('index.html');
  const start = html.indexOf('id="tab-settings"');
  const end = html.indexOf('</main>', start);
  const settings = html.slice(start, end);
  assert.ok(start > -1 && end > start);
  assert.equal((settings.match(/data-settings-open=/g) || []).length, 6);
  for (const id of ['account','difficulty','save','battles','travelers','reading']) {
    assert.match(settings, new RegExp(`data-settings-open="${id}"`));
  }
  for (const old of ['adminDemoToggle','adminDemoPanel','ΑΔΜΙΝ','personalUseNote','ztStyleLab']) {
    assert.doesNotMatch(settings, new RegExp(old));
  }
  assert.match(settings, /<h2>ΡΥΘΜΙΣΕΙΣ<\/h2>/);
});

test('each settings category opens in its own accessible modal', () => {
  const html = read('index.html');
  for (const id of ['Account','Difficulty','Save','BattleHistory','Travelers','Reading']) {
    assert.match(html, new RegExp(`<dialog class="zt-settings-dialog style-01" id="ztSettings${id}Dialog"`));
  }
  assert.equal((html.match(/data-settings-close/g) || []).length, 6);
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

test('real battle cards show name, chance, hearts, fairies, rupees, supplies', () => {
  const html = read('index.html');
  for (const id of ['travelEncounterName','travelEncounterChance','travelEncounterHearts','travelEncounterFairies','travelEncounterRupees','travelEncounterSupplies','bossPopupRupees','bossPopupItems']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  const travel = read('js/world/world-travel.js');
  assert.match(travel, /travelEncounterChance/);
  assert.match(travel, /♥/);
  const story = read('js/core/story-engine.js');
  assert.match(story, /bossPopupRupees/);
  assert.match(story, /bossPopupItems/);
});

test('real battles keep the faithful horizontal three-column layout', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /admin-faithful-battle/);
  const css = read('css/core/style.css');
  assert.match(css, /Πραγματική μάχη παντού: πιστό design/);
  assert.match(css, /#travelEncounterCard,#bossEncounterPopup,#bossPanel\{/);
  assert.match(css, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css, /#travelFightBtn,#bossPopupFightBtn,#bossFightBtn\{/);
  assert.match(css, /@media \(orientation:portrait\)\{[\s\S]*?\.enemy-popup#travelEncounterCard\[open\],\.enemy-popup#bossEncounterPopup\[open\]\{[\s\S]*?width:calc\(100dvh - 16px\);height:calc\(100dvw - 16px\);[\s\S]*?transform:translate\(-50%,-50%\) rotate\(90deg\)/);
});

test('real battle Link uses battle-stance image everywhere', () => {
  const html = read('index.html');
  assert.equal((html.match(/images\/link-battle\.svg/g) || []).length, 3);
});

test('settings controls use equal two-column geometry for symmetry', () => {
  const html = read('index.html');
  const css = read('css/theme/settings-popups.css');
  const start = html.indexOf('id="tab-settings"');
  const end = html.indexOf('</main>', start);
  const settings = html.slice(start, end);
  assert.equal((settings.match(/class="zt-settings-tile"/g) || []).length, 6);
  assert.match(settings, /reader-choice-buttons two/);
  assert.match(css, /#tab-settings section\.zt-settings-grid\{display:flex!important;flex-direction:column!important/);
  assert.match(css, /\.zt-difficulty-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2/s);
  assert.match(css, /\.reader-choice-buttons\s*\{[^}]*grid-template-columns:\s*repeat\(2/s);
  assert.match(css, /\.zelda-account-actions-active\s*\{[^}]*grid-template-columns:\s*repeat\(2/s);
});


test('global daily reward dialog is detached from hidden tabs and boss CTA stays a horizontal control', async () => {
  const js = read('js/features/daily-bonus.js');
  const css = read('css/core/style.css');
  assert.match(js, /rewardDialog&&rewardDialog\.parentElement!==document\.body\)document\.body\.appendChild\(rewardDialog\)/);
  assert.match(css, /#dailyRewardDialog\.real-map-reward-dialog\[open\][\s\S]*?width:min\(92vw,380px\)[\s\S]*?min-height:140px/);
  assert.match(css, /#bossPanel \.boss-action-row\{[\s\S]*?display:flex!important/);
  assert.match(css, /#bossPanel \.boss-action-btn\{[\s\S]*?height:auto!important[\s\S]*?writing-mode:horizontal-tb!important/);
});


test('autonomous runner prioritizes the real boss modal over reward notices behind it', () => {
  const runner = read('tests/autonomous-link.mjs');
  const clickHelper = runner.slice(runner.indexOf('async function click'), runner.indexOf('async function closeNonGameplayOverlays'));
  assert.match(clickHelper, /kind!==\'dismiss-day-reward-after-virtual-day\'\)\s*\{[\s\S]*?if\(kind!==\'open-boss-fight-from-popup-after-sync\'&&kind!==\'close-boss-intro-after-sync\'&&kind!==\'dismiss-day-reward-after-virtual-day\'\)/, 'Dismissing a reward above a boss popup must not recursively re-enter boss priority.');

  const choose = runner.slice(runner.indexOf('async function chooseNextAction'), runner.indexOf('let outcome='));
  assert.match(choose, /const bossPopup=page\.locator\('#bossEncounterPopup\[open\]'\)/);
  assert.ok(choose.indexOf("click(page,bossPopupClose,'close-boss-intro-popup')") < choose.indexOf('closeNonGameplayOverlays(page)'));
  assert.match(runner, /does not skip the boss: the actual fight remains available in Missions/);
  const syncHelper = runner.slice(runner.indexOf('async function syncQaSteps'), runner.indexOf('async function chooseNextAction'));
  assert.match(syncHelper, /const bossPopup=page\.locator\('#bossEncounterPopup\[open\]'\)/);
  assert.ok(syncHelper.indexOf("click(page,attack,'open-boss-fight-from-popup-after-sync')") < syncHelper.indexOf('return true;'), 'A boss popup created by synthetic sync must be handled before the helper returns.');
  const overlayCandidates = runner.slice(runner.indexOf('async function closeNonGameplayOverlays'), runner.indexOf('async function chooseNextAction'));
  assert.ok(overlayCandidates.indexOf("'#dailyRewardCloseBtn'") < overlayCandidates.indexOf("'.zt-first-visit-close'"), 'Top-layer daily reward must close before the first-visit guide underneath it.');
  assert.match(overlayCandidates, /for\(let i=0;i<50;i\+\+\)/, 'The runner must drain chained reward notices rather than stop after eight overlays.');
  assert.match(overlayCandidates, /rewardStillOpen[\s\S]*?return false/, 'A still-open reward dialog must be reported as a blocker, never ignored before gameplay.');
  const returnToChronicle = choose.indexOf("// Once no side quest is active or startable, return to the Chronicle.");
  const finalSync = choose.indexOf("const synced=await syncQaSteps(page)", returnToChronicle);
  const preCampaignMissionSweep = choose.slice(choose.indexOf("const starts=page.locator"), returnToChronicle);
  assert.doesNotMatch(preCampaignMissionSweep, /details:not\(\[open\]\)/, 'Do not expand locked future-chapter checklist categories before returning to the story.');
  assert.ok(returnToChronicle > -1 && choose.indexOf("const activeTab=await", returnToChronicle) > returnToChronicle, 'Return to the Chronicle after no currently actionable side quest remains.');
  assert.ok(finalSync > returnToChronicle, 'When no side quest is actionable, the runner must return to the Chronicle before requesting another synthetic sync.');
  const chapterGate = choose.indexOf("const chapterContinue=page.locator('#chapterGateContinueBtn')");
  const pendingChoice = choose.indexOf("const pending=page.locator('#storyChoiceConfirmYes')");
  assert.ok(chapterGate > -1 && chapterGate < pendingChoice, 'Continue through a completed chapter gate before revisiting the previous chapter choices.');
  assert.match(choose.slice(chapterGate, pendingChoice), /continue-to-next-chapter/);
  assert.ok(choose.indexOf("return syncQaSteps(page)") < returnToChronicle, 'An active side quest must receive synthetic steps so it can progress.');
  assert.match(choose, /activeQuestForResume\.id&&\(activeQuestForResume\.type==='mission'\|\|activeQuestForResume\.type==='checklist'\)&&activeTabForQuest!=='missions'/, 'A restored active mission or checklist quest must be resumed in the Missions tab after reload.');
  assert.ok(choose.indexOf("click(page,missionsTab,'resume-active-sidequest-open-missions')") < choose.indexOf("const pending=page.locator('#storyChoiceConfirmYes')"), 'Resume the active mission before selecting further story actions.');
  assert.match(runner, /let outcome='BLOCKED',reason='',lastFingerprint='',unchangedGameActions=0;/, 'The reason must start empty so draining a normal reward queue does not look like a failure.');
  assert.ok(runner.indexOf("if(!reason)reason='action-limit-or-no-legal-ui-action';") > runner.indexOf('for(let i=0;i<maxActions;i++)') && runner.indexOf("if(!reason)reason='action-limit-or-no-legal-ui-action';") < runner.indexOf('const responsiveLayout=[]'), 'Only assign the fallback blocker after the gameplay loop has ended and before final diagnostics.');
});
