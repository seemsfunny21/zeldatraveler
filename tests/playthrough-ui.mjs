// Full UI playthrough, start to finish (user order 2026-12-13:
// «Πρέπει να παίξεις το παιχνίδι για να δούμε απ' την αρχή μέχρι το τέλος
// τι προβλήματα υπάρχουν»).
//
// Plays as a new player in a real browser: intro, first-visit pop-ups,
// story choices, map/items/missions/settings tabs, shops, boss fights,
// automatic dark-path reward, death/recovery/pending-choice replacement,
// mid-game reload. Real walking is
// simulated by granting the current section its step target and clearing
// the one-section-per-day gate (time travel), because 30 real days cannot
// pass in a test. Route: ROUTE=first|second|alternate (default first).
// The other two routes are covered as logic simulations in
// tests/spec-phase1.test.js; run this script with ROUTE set to replay any
// of them through the UI.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const route = process.env.ROUTE || 'first';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const screenshotRoot = path.resolve(root, process.env.CAMPAIGN_SCREENSHOT_DIR || 'artifacts/campaign-screenshots', route);
fs.mkdirSync(screenshotRoot, { recursive: true });
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
async function mockPlayerCloud(page){
 let state=null,version=0;
 await page.addInitScript(()=>{
  localStorage.setItem("zeldaTravelerFreshStartAppliedV1","2026-12-14-account-system-v1");
  localStorage.setItem("zeldaTravelerWelcomeDismissed","1");
  localStorage.setItem("zeldaTravelerPlayerTokenV1","a".repeat(64));
 });
 await page.route("**/functions/v1/zelda-account",async route=>{
  const request=route.request();let body={};
  try{body=request.postDataJSON()||{};}catch(_){}
  if(body.action==="zeldaPlayerMe"){
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,player:{id:"test-player",name:"Test Player"}})});return;
  }
  if(body.action==="zeldaGetGameState"){
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,state,version,updatedAt:null})});return;
  }
  if(body.action==="zeldaSaveGameState"){
   const expected=Math.max(0,Number(body.expectedVersion)||0);
   if(expected!==version){await route.fulfill({status:409,contentType:"application/json",body:JSON.stringify({error:"version conflict",state,version})});return;}
   state=body.state;version++;
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,version})});return;
  }
  if(body.action==="zeldaPlayerSteps"){
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,days:[]})});return;
  }
  await route.continue();
 });
}

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  const target = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (!target.startsWith(root + path.sep) && target !== path.join(root, 'index.html')) { res.writeHead(403).end(); return; }
  fs.createReadStream(target).on('error', () => res.writeHead(404).end()).pipe(res.writeHead(200, { 'content-type': mime[path.extname(target)] || 'application/octet-stream' }));
});

const problems = [];
let browser;
try {
  await new Promise(resolve => server.listen(Number(process.env.PORT || 4174), '127.0.0.1', resolve));
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mockPlayerCloud(page);
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:' + (process.env.PORT || 4174) + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.ZeldaWorldTravel, { timeout: 15000 });
  await page.waitForFunction(() => !document.body.classList.contains('zt-loading'), { timeout: 15000 });
  await page.waitForFunction(() => document.getElementById('ztSettingsAccountDialog')?.open === false && localStorage.getItem('zeldaTravelerCloudPlayerIdV1') === 'test-player', { timeout: 15000 });

  let screenshotSequence = 0;
  async function captureCampaignScreenshot(label, meta = {}) {
    const safe = String(label || 'step').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'step';
    const chapter = String(meta.chapter || 'start').padStart(2, '0');
    const scene = String(meta.scene || 'initial').replace(/[^a-z0-9-]+/gi, '-').slice(0, 32);
    const filename = `${String(++screenshotSequence).padStart(4, '0')}-ch${chapter}-${scene}-${safe}.png`;
    await page.screenshot({ path: path.join(screenshotRoot, filename), animations: 'disabled' });
  }
  await captureCampaignScreenshot('loaded');



  async function closeOverlays() {
    for (let i = 0; i < 80; i++) {
      const close = page.locator('.zt-first-visit-close');
      if (await close.isVisible().catch(() => false)) { await page.evaluate(() => document.querySelector('.zt-first-visit-close')?.click()); await page.waitForTimeout(120); continue; }
      const reminder = page.locator('#sideQuestReminderLater');
      const rewardClose = page.locator('#dailyRewardCloseBtn');
      if (await page.evaluate(() => document.getElementById('dailyRewardDialog')?.open === true).catch(() => false)) { await rewardClose.click({ timeout: 2000 }).catch(() => page.evaluate(() => document.getElementById('dailyRewardCloseBtn')?.click())); await page.waitForTimeout(120); continue; }
      // Heart recovery is a user-facing reward dialog. Dismiss it like a real
      // player before navigating; queued recoveries may open one after another.
      if (await page.evaluate(() => document.getElementById('heartRecoveryDialog')?.open === true).catch(() => false)) {
        await page.locator('#heartRecoveryCloseBtn').click({ timeout: 2000 }).catch(() => page.evaluate(() => document.getElementById('heartRecoveryCloseBtn')?.click()));
        await page.waitForTimeout(120);
        continue;
      }
      const videoScreen = page.locator('#bossVideoScreen:not([hidden])');
      if (await videoScreen.isVisible().catch(() => false)) { await videoScreen.click({ position: { x: 195, y: 400 } }).catch(() => {}); await page.waitForTimeout(300); continue; }
      const travelBattle = await page.evaluate(() => ({
        open: document.getElementById('travelEncounterCard')?.open === true,
        pending: !!worldTravelState?.pendingEncounter && !worldTravelState.pendingEncounter.resolved,
        resolved: !!worldTravelState?.pendingEncounter?.resolved
      })).catch(() => ({ open:false, pending:false, resolved:false }));
      if (travelBattle.open && travelBattle.pending) {
        await page.evaluate(() => { Math.random = () => 0; document.getElementById('travelFightBtn')?.click(); });
        await page.waitForTimeout(200);
        continue;
      }
      if (travelBattle.open && travelBattle.resolved) {
        await page.evaluate(() => document.getElementById('travelEncounterContinueBtn')?.click());
        await page.waitForTimeout(200);
        continue;
      }
      const closedPopup = await page.evaluate(() => { const d=document.getElementById('bossEncounterPopup'); if (d && d.open) { d.close(); return true; } return false; }).catch(() => false);
      if (closedPopup) { await page.waitForTimeout(60); continue; }
      if (await reminder.isVisible().catch(() => false)) { await reminder.click(); await page.waitForTimeout(60); continue; }
      break;
    }
  }
  async function clickTab(tab) { for (let attempt = 0; attempt < 3; attempt++) { await closeOverlays(); try { await page.locator(`.nav-btn[data-tab="${tab}"]`).click({ timeout: 5000 }); break; } catch (e) { if (attempt === 2) throw e; } } await page.waitForTimeout(60); await closeOverlays(); }
  async function clickSideQuestComplete(button) {
    let lastError;
    for (let attempt = 0; attempt < 12; attempt++) {
      await closeOverlays();
      try {
        await button.click({ timeout: 2000 });
        await closeOverlays();
        return;
      } catch (error) {
        lastError = error;
        await page.waitForTimeout(200);
      }
    }
    throw lastError;
  }

  // The first-visit guide is the topmost overlay, so dismiss it before
  // interacting with the lower welcome reminder.
  await closeOverlays();
  const welcome = page.locator('#welcomeDontShowAgain');
  if (await welcome.isVisible()) await welcome.check();
  for (const tab of ['chronicle', 'map', 'items', 'missions', 'settings']) await clickTab(tab);
  // Reading settings live preview toggle round-trip.
  const bold = page.locator('label[for="readerBold"]').first();
  if (await bold.count()) { await bold.click(); await bold.click(); }
  await clickTab('chronicle');

  // Automatic dark path (user rule 2026-12-18): +500 extra steps resolves
  // it immediately with a pop-up; no box press and no canonical Bottle.
  const darkPath = await page.evaluate(() => {
    const today = zeldaLocalDate();
    const bottlesBefore = battleState.bottles;
    window.ZeldaDailyBonus.update(today, 5500, 5000);
    const resolved = window.ZeldaDailyBonus.getState()[today];
    return { bottlesBefore, status: resolved.darkPathStatus, bottlesAfterSync: battleState.bottles,
      result: document.getElementById('dailyRewardText')?.textContent || resolved.darkPathResult || '' };
  });
  assert.equal(darkPath.status, 'resolved', 'dark path resolves automatically at +500 extra steps');
  assert.equal(darkPath.bottlesAfterSync, darkPath.bottlesBefore, 'dark path never grants a canonical Bottle');
  assert.ok(darkPath.result.length > 0, 'dark path result is visible');
  await closeOverlays();
  await clickTab('map');
  assert.equal(await page.locator('[data-dark-path-enter]').count(), 0, 'no manual dark-path entry button remains');
  await clickTab('chronicle');

  // Exact reported state, reproduced with a mock save (not the real save):
  // section 1.2, 20,615 steps, 5,000 story goal (within the 12,000-step
  // total daily allocation), hearts 1/3, death/recovery and
  // an old pending second answer. Opening/rendering must not execute that
  // pending answer before the player can replace it with the first answer.
  async function setupDeathRecoveryChoice(selection, earnedToday = 20615) {
    return page.evaluate(({ selection, earnedToday }) => {
      const today = zeldaLocalDate();
      const scenes = STORY_SCENES.filter(scene => Number(scene.chapter) === 1);
      const scene = scenes[1];
      activeQuestIndex = 0;
      storySceneIndex = 1;
      storySceneSteps = 0;
      storyChoiceSelections = {};
      if (selection === 'pending-second') storyChoiceSelections[scene.id] = scene.choices[1].id + ':pending:' + today;
      if (selection === 'first') storyChoiceSelections[scene.id] = scene.choices[0].id;
      if (selection === 'second') storyChoiceSelections[scene.id] = scene.choices[1].id;
      zeldaStoryAdvancedByDate = {};
      zeldaDeathLostDays = { [today]: true };
      worldTravelState.recovery = { destination: 'Hyrule Castle', progress: 0, required: 100 };
      worldTravelState.isFreeRoam = false;
      worldTravelState.location = '';
      worldTravelState.route = null;
      battleState.hearts = 1;
      battleState.maxHearts = 3;
      campaignStartDate = '2026-11-01';
      // Keep the daily-bonus ledger and Activity mock on the same step total.
      // flowToday() prefers dailyAdventureState over latestZeldaTodaySteps.
      if (typeof dailyAdventureState === 'object' && dailyAdventureState) {
        dailyAdventureState[today] = {
          ...(dailyAdventureState[today] || {}),
          earnedSteps: earnedToday,
          goalSteps: 5000
        };
      }
      latestZeldaTodaySteps = earnedToday;
      latestZeldaActivityRows = [
        { activity_date: today, steps: earnedToday },
        // Older than the seven-day Activity backfill window: this scenario
        // isolates today's death/recovery/pending choice at section 1.2.
        ...Array.from({ length: 7 }, (_, i) => ({ activity_date: addDaysToDateString(today, -(i + 7)), steps: 20000 }))
      ];
      zeldaResetBaselineByDate = {};
      zeldaSideQuestOnlyDates = {};
      activeSideQuestId = '';
      activeSideQuestType = '';
      sideQuestProgressById = {};
      sideQuestTravelProgressById = {};
      completedMissionSteps.delete(scene.id);
      completedMissionSteps.delete(scenes[2].id);
      localStorage.removeItem('zeldaTravelerCampaignCompletedV1');
      renderStoryScene();
      return {
        sceneId: scene.id,
        nextSceneId: scenes[2].id,
        sceneIndex: storySceneIndex,
        goal: getDailyStepGoal(),
        extraAfterStory: availableStoryExtraSteps(),
        allocation: (() => {
          const flow = window.ZeldaWorldTravel.flowToday();
          return { counted: flow.counted, bonus: flow.bonus, exploration: flow.exploration };
        })(),
        death: isDeathLostDay(today),
        recovery: !!worldTravelState.recovery,
        selection: storyChoiceSelections[scene.id] || '',
        activeSideQuestId,
        choices: document.querySelectorAll('#tab-chronicle #storyChoicesPanel .story-choice-btn:not(:disabled)').length
      };
    }, { selection, earnedToday });
  }
  async function chooseAnswerAndConfirm(index) {
    await clickTab('chronicle');
    await closeOverlays();
    const choices = page.locator('#tab-chronicle #storyChoicesPanel .story-choice-btn:not(:disabled)');
    assert.equal(await choices.count(), 2, 'both 1.2 answers stay visible and tappable');
    await choices.nth(index).scrollIntoViewIfNeeded();
    await choices.nth(index).dispatchEvent('click');
    await page.locator('#storyChoiceConfirmOverlay').waitFor({ state: 'visible', timeout: 5000 });
    const confirmYes = page.locator('#storyChoiceConfirmYes');
    let confirmed = false;
    for (let attempt = 0; attempt < 8 && !confirmed; attempt++) {
      // A daily reward can be queued asynchronously after the choice dialog
      // opens. Dismiss it before tapping the underlying confirmation button.
      await closeOverlays();
      await page.waitForFunction(() => document.getElementById('dailyRewardDialog')?.open !== true, { timeout: 3000 });
      try {
        await confirmYes.click({ timeout: 2000 });
        confirmed = true;
      } catch (error) {
        const rewardOpen = await page.evaluate(() => document.getElementById('dailyRewardDialog')?.open === true);
        if (!rewardOpen || attempt === 7) throw error;
      }
    }
    assert.equal(confirmed, true, 'story choice confirmation can be tapped after queued rewards are dismissed');
    await page.waitForFunction(() => document.getElementById('storyChoiceConfirmOverlay')?.hidden === true);
    await closeOverlays();
    return page.evaluate(() => ({
      sceneIndex: storySceneIndex,
      sceneId: STORY_SCENES.filter(scene => Number(scene.chapter) === 1)[storySceneIndex]?.id,
      death: isDeathLostDay(zeldaLocalDate()),
      recovery: !!worldTravelState.recovery,
      advanced: !!zeldaStoryAdvancedByDate[zeldaLocalDate()],
      selections: { ...storyChoiceSelections }
    }));
  }

  const pendingSetup = await setupDeathRecoveryChoice('pending-second');
  assert.equal(pendingSetup.goal, 5000, 'mock story goal matches the fixed 5,000-step story allocation');
  assert.equal(pendingSetup.extraAfterStory, 15615, 'raw extra steps are measured after the 5,000-step story goal');
  assert.deepEqual(pendingSetup.allocation, { counted: 12000, bonus: 2000, exploration: 5000 },
    'the daily game allocation counts only 12,000 steps: 5,000 story + 2,000 bonus + 5,000 exploration');
  assert.equal(pendingSetup.sceneIndex, 1, 'render does not auto-execute the old pending second answer');
  assert.match(pendingSetup.selection, /:pending:/, 'old second answer is still pending before the player chooses');
  const pendingSelectedStyle = await page.locator('#tab-chronicle #storyChoicesPanel .story-choice-btn.selected').evaluate(node => {
    const style = getComputedStyle(node);
    return { backgroundImage: style.backgroundImage, borderColor: style.borderTopColor, color: style.color };
  });
  assert.match(pendingSelectedStyle.backgroundImage, /rgb\(74, 44, 18\)/, 'selected answer uses style01 dark brown');
  assert.match(pendingSelectedStyle.borderColor, /rgb\(213, 173, 89\)/, 'selected answer uses style01 gold border');
  const replacedWithFirst = await chooseAnswerAndConfirm(0);
  assert.equal(replacedWithFirst.sceneIndex, 2, 'first answer + Ναι advances 1.2 -> 1.3 after death/recovery');
  assert.equal(replacedWithFirst.death, false, 'covered goal waives the death-lost day on explicit Ναι');
  assert.equal(replacedWithFirst.recovery, false, 'covered extra steps clear the 100-step recovery on explicit Ναι');
  assert.equal(replacedWithFirst.advanced, true, 'the covered advance is marked once for today');

  const secondSetup = await setupDeathRecoveryChoice('first');
  assert.equal(secondSetup.sceneIndex, 1, 'render does not auto-advance an old first answer before Ναι');
  const replacedWithSecond = await chooseAnswerAndConfirm(1);
  assert.equal(replacedWithSecond.sceneIndex, 2, 'second answer + Ναι advances 1.2 -> 1.3 after death/recovery');
  assert.equal(replacedWithSecond.death, false, 'second answer also waives covered death on explicit Ναι');
  assert.equal(replacedWithSecond.recovery, false, 'second answer also clears covered recovery on explicit Ναι');

  // Reset the mock scenario so the full campaign below starts cleanly.
  await page.evaluate(() => {
    activeQuestIndex = 0;
    storySceneIndex = 0;
    storySceneSteps = 0;
    storyChoiceSelections = {};
    zeldaStoryAdvancedByDate = {};
    zeldaDeathLostDays = {};
    worldTravelState.recovery = null;
    worldTravelState.isFreeRoam = false;
    worldTravelState.location = '';
    worldTravelState.route = null;
    battleState.hearts = battleState.maxHearts;
    latestZeldaTodaySteps = 0;
    latestZeldaActivityRows = [];
    campaignStartDate = '';
    activeSideQuestId = '';
    activeSideQuestType = '';
    sideQuestProgressById = {};
    sideQuestTravelProgressById = {};
    completedMissionSteps.clear();
    completedChapters.clear();
    localStorage.removeItem('zeldaTravelerCampaignCompletedV1');
    renderStoryScene();
  });

  let sections = 0, bosses = 0, deaths = 0, reloads = 0, lastKey = '', stuck = 0;
  const gateClickedKeys = new Set();
  let lastDetour = null;
  const visitedSections = new Set();
  const visitedChapters = new Set();
  const choiceCounts = {};
  for (let step = 0; step < 600; step++) {
    await page.evaluate(() => {
      // Time travel: a new walking day with the section target earned.
      zeldaStoryAdvancedByDate = {};
      zeldaDeathLostDays = {};
      if (worldTravelState) worldTravelState.recovery = null;
      storySceneSteps = 999999;
      battleState.hearts = battleState.maxHearts;
      // 35 walking days of campaign time (SPEC §3: >=30 days / 360k steps
      // gate the finale); each section above already earned its target.
      campaignStartDate = '2026-11-01';
      for (let d = 1; d <= 30; d++) zeldaWalkingDates['2026-11-' + String(d).padStart(2, '0')] = true;
      for (let d = 1; d <= 5; d++) zeldaWalkingDates['2026-12-0' + d] = true;
      renderStoryScene();
    });

    const state = await page.evaluate(() => {
      Math.random = () => 0; // deterministic boss wins; death tested separately below
      const quest = QUESTS[activeQuestIndex];
      const scenes = STORY_SCENES.filter(s => s.chapter === quest.chapter);
      const scene = scenes[storySceneIndex];
      return {
        chapter: quest.chapter, sceneIndex: storySceneIndex, sceneId: scene?.id,
        title: document.getElementById('storySceneTitle')?.textContent || '',
        completed: localStorage.getItem('zeldaTravelerCampaignCompletedV1') === 'true',
        choices: document.querySelectorAll('#tab-chronicle #storyChoicesPanel .story-choice-btn:not(:disabled)').length,
        fight: (() => { const b = document.getElementById('bossFightBtn'); return !!scene?.boss_encounter && !!b && !b.disabled && (scene.boss_ids||[scene.boss_id]).some(id=>!(battleState.defeatedBosses||[]).includes(id)); })(),
        pending: Object.values(storyChoiceSelections).some(v => String(v).includes(':pending')),
        chapterComplete: completedChapters.has(Number(quest.chapter)),
        items: [...unlockedItemNames].length,
        bottles: battleState.bottles,
        bossPanel: document.getElementById('bossPanel')?.hidden,
        bossBtn: document.getElementById('bossFightBtn')?.textContent + '/' + document.getElementById('bossFightBtn')?.disabled,
        bossMsg: document.getElementById('bossMessage')?.textContent,
        gate: document.getElementById('stepGateNote')?.textContent,
        recovery: worldTravelState?.recovery, pendingEncounter: worldTravelState?.pendingEncounter,
        hearts: battleState.hearts, maxHearts: battleState.maxHearts,
        bossChance: document.getElementById('bossProbability')?.textContent,
        deathLost: isDeathLostDay(zeldaLocalDate()),
        advanced: zeldaStoryAdvancedByDate, selection: storyChoiceSelections[scene?.id],
        scene: { boss: scene?.boss_encounter, bossId: scene?.boss_id, bossIds: scene?.boss_ids, chapterEnd: scene?.chapter_end, choices: scene?.choices?.length }
      };
    });
    await captureCampaignScreenshot('campaign-step', { chapter: state.chapter, scene: state.sceneId });
    if (state.sceneId) visitedSections.add(state.sceneId);
    if (state.chapter) visitedChapters.add(Number(state.chapter));
    if (state.completed) { console.log(`FINISHED chapter=${state.chapter} scene=${state.sceneId}`); break; }
    const key = state.chapter + ':' + state.sceneIndex + ':' + state.sceneId;
    if (key === lastKey) { if (++stuck > 12) { problems.push('STUCK at ' + key + ' ' + state.title + ' ' + JSON.stringify({ ...state, lastDetour })); break; } }
    else { stuck = 0; lastKey = key; sections++; }

    // Mid-game reload persistence check once per chapter.
    if (state.sceneIndex === 0 && state.chapter > 1 && reloads < state.chapter) {
      reloads++;
      const saved = await page.evaluate(() => ({
        playerId: localStorage.getItem('zeldaTravelerCloudPlayerIdV1'),
        localUpdatedAt: Number(localStorage.getItem('zeldaTravelerLocalUpdatedAtV1')) || 0,
        cloudSyncedAt: Number(localStorage.getItem('zeldaTravelerCloudSyncedAtV1')) || 0
      }));
      assert.equal(saved.playerId, 'test-player', 'the game state belongs to the authenticated player');
      assert.ok(saved.localUpdatedAt > 0 && saved.cloudSyncedAt > 0, 'progress has a confirmed cloud sync marker');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!window.ZeldaWorldTravel && !document.body.classList.contains('zt-loading'), { timeout: 20000 });
      await page.waitForFunction(() => document.getElementById('ztSettingsAccountDialog')?.open === false && localStorage.getItem('zeldaTravelerCloudPlayerIdV1') === 'test-player', { timeout: 20000 });
      await page.waitForTimeout(3000);
      const after = await page.evaluate(() => ({ chapter: QUESTS[activeQuestIndex]?.chapter, sceneIndex: storySceneIndex, quests: QUESTS.length, completed: [...completedChapters], playerId: localStorage.getItem('zeldaTravelerCloudPlayerIdV1'), cloudSyncedAt: localStorage.getItem('zeldaTravelerCloudSyncedAtV1') }));
      if (after.chapter !== state.chapter) problems.push(`RELOAD lost chapter: ${state.chapter} -> ${after.chapter}`);
      await clickTab('chronicle');
      await page.evaluate(() => { zeldaStoryAdvancedByDate = {}; zeldaDeathLostDays = {}; storySceneSteps = 999999; renderStoryScene(); });
    }

    const gateBtn = page.locator('#chapterGateContinueBtn');
    const gateMode = await gateBtn.evaluate(node => node.dataset.gateMode || '').catch(() => '');
    const gateKey = key + ':' + gateMode;
    if (!gateClickedKeys.has(gateKey) && await gateBtn.isVisible().catch(() => false)) {
      gateClickedKeys.add(gateKey);
      await closeOverlays();
      await gateBtn.click();
      continue;
    }
    if (state.pendingEncounter && !state.pendingEncounter.resolved) {
      const pill = page.locator('#ztBattleReopenPill');
      if (await pill.isVisible().catch(() => false)) await pill.click();
      else await page.evaluate(() => {
        const card = document.getElementById('travelEncounterCard');
        if (card && !card.open) { card.hidden = false; try { card.showModal(); } catch { card.setAttribute('open',''); } }
      });
      await closeOverlays();
      await page.evaluate(() => renderStoryScene());
      continue;
    }
    let detour = null;
    if ((!state.choices || state.chapterComplete || state.chapter >= 13) && !state.fight && !state.pending) {
      // Chapter-end gate may wait on a canonical unlock side quest
      // (Old Man/Magic Mirror, Flippers, Ether, Quake, Ice Rod).
      // Canonical prerequisite: Ice Rod cave needs Bombs, bought in a shop.
      const needsBombs = await page.evaluate(() => !unlockedItemNames.has('Bombs'));
      if (needsBombs) {
        // Open the Map tab first: its navigation/render hooks can refresh the
        // current location. Apply the deterministic shop fixture afterwards.
        await clickTab('map');
        await page.waitForFunction(() => window.ZeldaShops?.getForLocation('Kakariko Village', 'light')?.some(shop => shop.wares.some(ware => ware.id === 'bombs_10')), { timeout: 10000 });
        await page.evaluate(() => {
          battleState.rupees = Math.max(battleState.rupees, 500);
          battleState.bombs = 0;
          currentAdventureLocation = 'Kakariko Village';
          const img = document.getElementById('worldMapImage');
          if (img) img.dataset.world = 'light';
          window.ZeldaShops?.render();
          window.ZeldaShops?.openShop();
        });
        const bombsCard = page.locator('[data-select-ware="bombs_10"]:visible').first();
        await bombsCard.waitFor({state:'visible',timeout:5000});
        await bombsCard.click();
        const buyBombs = page.locator('[data-buy-ware="bombs_10"]:visible:not(:disabled)').first();
        await buyBombs.waitFor({state:'visible',timeout:5000});
        await buyBombs.click();
        // Shop purchases use the app's custom confirmation overlay, not a
        // native browser dialog. Accept it as a real player would.
        const confirmOverlay = page.locator('#zeldaActionConfirmOverlay');
        await confirmOverlay.waitFor({ state: 'visible', timeout: 5000 });
        await page.locator('#zeldaActionConfirmYes').click();
        await confirmOverlay.waitFor({ state: 'hidden', timeout: 5000 });
        await page.waitForFunction(() => unlockedItemNames.has('Bombs') && battleState.bombs >= 10, { timeout: 5000 });
        const bombsOwned = await page.evaluate(() => unlockedItemNames.has('Bombs') && battleState.bombs >= 10);
        assert.equal(bombsOwned,true,'buying bombs unlocks the Ice Rod side quest prerequisite');
        await page.evaluate(() => window.ZeldaShops?.closeShop());
        await clickTab('chronicle');
      }
      const needsSuperBomb = await page.evaluate(() => QUESTS[activeQuestIndex].chapter >= 13 && !unlockedItemNames.has('Super Bomb') && !completedStoryEvents.has('super_bomb_delivered'));
      if (needsSuperBomb) {
        // Navigate first, then apply the deterministic Bomb Shop fixture:
        // opening the Map tab can refresh the current location and world.
        await clickTab('map');
        await page.waitForFunction(() => window.ZeldaShops?.getForLocation('Bomb Shop', 'dark')?.some(shop => shop.wares.some(ware => ware.id === 'super_bomb')), { timeout: 10000 });
        await page.evaluate(() => {
          battleState.rupees = Math.max(Number(battleState.rupees) || 0, 500);
          currentAdventureLocation = 'Bomb Shop';
          const img = document.getElementById('worldMapImage');
          if (img) img.dataset.world = 'dark';
          window.ZeldaShops?.render();
          window.ZeldaShops?.openShop();
        });
        const superBombCard = page.locator('[data-select-ware="super_bomb"]:visible').first();
        await superBombCard.waitFor({state:'visible',timeout:5000});
        await superBombCard.click();
        const buySuper = page.locator('[data-buy-ware="super_bomb"]:visible:not(:disabled)').first();
        await buySuper.waitFor({state:'visible',timeout:5000});
        await buySuper.click();
        // Shop purchases use the app's custom confirmation overlay.
        const confirmOverlay = page.locator('#zeldaActionConfirmOverlay');
        await confirmOverlay.waitFor({ state: 'visible', timeout: 5000 });
        await page.locator('#zeldaActionConfirmYes').click();
        await confirmOverlay.waitFor({ state: 'hidden', timeout: 5000 });
        await page.waitForFunction(() => unlockedItemNames.has('Super Bomb'), { timeout: 5000 });
        const superBombOwned = await page.evaluate(() => unlockedItemNames.has('Super Bomb'));
        assert.equal(superBombOwned,true,'buying the Super Bomb unlocks the final optional quest');
        await page.evaluate(() => window.ZeldaShops?.closeShop());
        await clickTab('chronicle');
      }
      detour = await page.evaluate(() => {
        // Mock economy: canonical gate purchases (Flippers 500) must not
        // depend on random rupee drops in a UI playthrough.
        battleState.rupees = Math.max(Number(battleState.rupees) || 0, 1000);
        const ids = ['quest_old_man_route', 'item_flippers', 'medallion_ether', 'medallion_quake', 'item_ice_rod', 'quest_super_bomb', 'upgrade_silver_arrows'];
        const checklist = (QUEST_DATA.optional_checklist || []).flatMap(group => group.items || []);
        const eligible = ids.filter(id => {
          const item = checklist.find(entry => entry.id === id);
          return !!item && !completedOptionalSteps.has(id) &&
            sideQuestChapterAvailable('checklist', id) && sideQuestRequirementsMet(item);
        });
        if (!eligible.length) {
          return { skipped: true, reason: 'No optional checklist quest is unlocked at this chapter/location yet',
            chapter: Number(QUESTS[activeQuestIndex]?.chapter) || 1,
            candidates: ids.map(id => {
              const item = checklist.find(entry => entry.id === id);
              return { id, found: !!item, completed: completedOptionalSteps.has(id),
                locationUnlocked: !!item && sideQuestChapterAvailable('checklist', id),
                requirementsMet: !!item && sideQuestRequirementsMet(item) };
            }) };
        }
        for (const id of eligible) {
          if (window.ZeldaTraveler?.startSideQuest?.('checklist', id)) {
            sideQuestProgressById['checklist:' + id] = 999999;
            const travel = sideQuestTravelProgressById['checklist:' + id];
            if (travel) travel.progress = 999999;
            renderMissions();
            return id;
          }
        }
        return { failed: true, active: activeSideQuestType + ':' + activeSideQuestId,
          eligible, chapter: Number(QUESTS[activeQuestIndex]?.chapter) || 1,
          completed: [...completedOptionalSteps] };
      });
      lastDetour = detour;
      if (detour && !detour.failed && !detour.skipped) {
        await clickTab('missions');
        const completeBtn = page.locator('[data-sidequest-complete]');
        await closeOverlays();
        if (await completeBtn.count()) {
          await page.evaluate(() => { let el = document.querySelector('[data-sidequest-complete]'); while (el) { if (el.tagName === 'DETAILS') el.open = true; el = el.parentElement; } });
          await completeBtn.first().scrollIntoViewIfNeeded(); await clickSideQuestComplete(completeBtn.first()); }
        await clickTab('chronicle');
        await page.evaluate(() => renderStoryScene());
        continue;
      }
    }
    if (detour?.failed && stuck === 4) problems.push('DETOUR FAILED ' + JSON.stringify(detour));
    if (state.pending && !state.fight) {
      // Complete the detour side quest the choice sent Link on.
      await page.evaluate(() => {
        for (const key of Object.keys(sideQuestProgressById)) sideQuestProgressById[key] = 999999;
        if (activeSideQuestId) sideQuestProgressById[activeSideQuestType + ':' + activeSideQuestId] = 999999;
        for (const key of Object.keys(sideQuestTravelProgressById)) sideQuestTravelProgressById[key].progress = 999999;
        renderMissions();
      });
      await clickTab('missions');
      await page.evaluate(() => { let el = document.querySelector('[data-sidequest-complete]'); while (el) { if (el.tagName === 'DETAILS') el.open = true; el = el.parentElement; } });
      const pendingComplete = page.locator('[data-sidequest-complete]');
      if (await pendingComplete.count()) { await pendingComplete.first().scrollIntoViewIfNeeded(); await clickSideQuestComplete(pendingComplete.first()); }
      await clickTab('chronicle');
      await page.evaluate(() => renderStoryScene());
      continue;
    }
    if (state.fight) {
      bosses++;
      await clickTab('chronicle');
      await closeOverlays();
      await page.locator('#bossFightBtn').click({ timeout: 8000 });
      await page.waitForTimeout(300);
      await closeOverlays();
      if (await page.evaluate(() => document.getElementById('bossEncounterPopup')?.open).catch(() => false)) {
        await page.locator('#bossPopupFightBtn').click({ timeout: 8000 });
        await page.waitForTimeout(300);
      }
      await closeOverlays();
      let bossAfter = await page.evaluate(() => ({
        activeBoss: activeBoss?.id,
        bossHead: document.querySelector('#bossPanel .boss-panel-head')?.textContent,
        popupOpen: document.getElementById('bossEncounterPopup')?.open,
        videoHidden: document.getElementById('bossVideoScreen')?.hidden,
        defeated: [...(battleState.defeatedBosses || [])],
        panelClass: document.getElementById('bossPanel')?.className,
        panelHidden: document.getElementById('bossPanel')?.hidden,
        fightText: document.getElementById('bossFightBtn')?.textContent,
        fightDisabled: document.getElementById('bossFightBtn')?.disabled,
        prepareText: document.getElementById('bossPrepareBtn')?.textContent,
        message: document.getElementById('bossMessage')?.textContent,
        pendingEncounter: worldTravelState?.pendingEncounter,
        hearts: battleState.hearts,
        chance: document.getElementById('bossProbability')?.textContent
      }));
      const sceneBossIds = state.scene.bossIds || [state.scene.bossId];
      if (!sceneBossIds.every(id => bossAfter.defeated.includes(id))) {
        await page.locator('#bossFightBtn').click({ timeout: 8000 });
        await page.waitForTimeout(300);
        await closeOverlays();
        if (await page.evaluate(() => document.getElementById('bossEncounterPopup')?.open).catch(() => false)) {
          await page.locator('#bossPopupFightBtn').click({ timeout: 8000 });
          await page.waitForTimeout(300);
        }
        await closeOverlays();
        bossAfter = await page.evaluate(() => ({
          activeBoss: activeBoss?.id,
          bossHead: document.querySelector('#bossPanel .boss-panel-head')?.textContent,
          popupOpen: document.getElementById('bossEncounterPopup')?.open,
          videoHidden: document.getElementById('bossVideoScreen')?.hidden,
          defeated: [...(battleState.defeatedBosses || [])],
          panelClass: document.getElementById('bossPanel')?.className,
          panelHidden: document.getElementById('bossPanel')?.hidden,
          fightText: document.getElementById('bossFightBtn')?.textContent,
          fightDisabled: document.getElementById('bossFightBtn')?.disabled,
          prepareText: document.getElementById('bossPrepareBtn')?.textContent,
          message: document.getElementById('bossMessage')?.textContent,
          pendingEncounter: worldTravelState?.pendingEncounter,
          hearts: battleState.hearts,
          chance: document.getElementById('bossProbability')?.textContent
        }));
      }
      if (!sceneBossIds.every(id => bossAfter.defeated.includes(id))) {
        problems.push('BOSS NOT DEFEATED ' + key + ' ' + JSON.stringify(bossAfter));
        break;
      }
      const continueBtn = page.locator('#bossPrepareBtn');
      if (await continueBtn.isVisible().catch(() => false) && (await continueBtn.innerText()).trim() === 'ΣΥΝΕΧΕΙΑ') {
        await continueBtn.click({ timeout: 8000 });
      } else {
        await clickTab('chronicle');
      }
      continue;
    }
    if (state.choices > 0) {
      const idx = route === 'second' ? state.choices - 1 : route === 'alternate' ? sections % state.choices : 0;
      choiceCounts[idx] = (choiceCounts[idx] || 0) + 1;
      await closeOverlays();
      const choices = page.locator('#tab-chronicle #storyChoicesPanel .story-choice-btn:not(:disabled)');
      const selectedChoice = choices.nth(idx);
      await selectedChoice.scrollIntoViewIfNeeded();
      const expectedChoiceText = await selectedChoice.locator('span:nth-child(2)').evaluate(el => {
        const label = el.cloneNode(true);
        label.querySelectorAll('small').forEach(node => node.remove());
        return label.textContent.trim();
      });
      await selectedChoice.dispatchEvent('click');
      const confirmation = page.locator('#storyChoiceConfirmOverlay');
      await confirmation.waitFor({ state: 'visible', timeout: 5000 });
      const confirmationText = (await page.locator('#storyChoiceConfirmText').innerText()).trim();
      if (!confirmationText.startsWith(expectedChoiceText)) {
        problems.push('CHOICE CONFIRMATION TEXT MISMATCH ' + key + ' ' + JSON.stringify({ expectedChoiceText, confirmationText }));
        break;
      }
      // Exercise the negative path once: ΟΧΙ must leave story position and
      // persisted choice untouched, after which the player can retry.
      if (route === 'first' && sections === 1) {
        const beforeCancel = await page.evaluate(() => ({
          scene: storySceneIndex,
          selections: localStorage.getItem('zeldaTravelerStoryChoices') || '{}'
        }));
        await page.locator('#storyChoiceConfirmCancel').click();
        await page.waitForFunction(() => document.getElementById('storyChoiceConfirmOverlay')?.hidden === true);
        const afterCancel = await page.evaluate(() => ({
          scene: storySceneIndex,
          selections: localStorage.getItem('zeldaTravelerStoryChoices') || '{}'
        }));
        if (JSON.stringify(afterCancel) !== JSON.stringify(beforeCancel)) {
          problems.push('CHOICE CANCEL CHANGED PROGRESS ' + key + ' ' + JSON.stringify({ beforeCancel, afterCancel }));
          break;
        }
        await selectedChoice.dispatchEvent('click');
        await confirmation.waitFor({ state: 'visible', timeout: 5000 });
        const retryText = (await page.locator('#storyChoiceConfirmText').innerText()).trim();
        if (!retryText.startsWith(expectedChoiceText)) {
          problems.push('CHOICE RETRY TEXT MISMATCH ' + key + ' ' + JSON.stringify({ expectedChoiceText, retryText }));
          break;
        }
      }
      await closeOverlays(); await page.locator('#storyChoiceConfirmYes').click();
      await page.waitForFunction(() => document.getElementById('storyChoiceConfirmOverlay')?.hidden === true);
      continue;
    }
    // No choice/fight: exercise the same scene-image click used by a real player.
    // The old test called advanceStoryScene(false) directly and could miss a
    // broken/masked image click handler.
    const beforeScene = await page.evaluate(() => ({
      quest: activeQuestIndex,
      scene: storySceneIndex,
      canAdvance: (() => {
        const quest=QUESTS[activeQuestIndex];
        const scenes=STORY_SCENES.filter(s=>s.chapter===quest.chapter);
        const current=scenes[storySceneIndex];
        return !!current && !current.final_scene && storySceneIndex<scenes.length-1;
      })()
    }));
    let advanced = false;
    try {
      await closeOverlays();
      await page.locator('#storySceneImage').click({timeout:8000});
      const afterScene=await page.evaluate(()=>({quest:activeQuestIndex,scene:storySceneIndex}));
      advanced=afterScene.quest!==beforeScene.quest||afterScene.scene!==beforeScene.scene;
    } catch(error) {
      problems.push('SCENE IMAGE CLICK FAILED at '+key+' '+String(error.message||error));
    }
    if(beforeScene.canAdvance&&!advanced)problems.push('SCENE IMAGE DID NOT ADVANCE at '+key);
    if (!advanced) {
      const moved = await page.evaluate(() => {
        const next = QUESTS.findIndex((q, i) => i > activeQuestIndex && completedChapters.has(Number(QUESTS[activeQuestIndex].chapter)));
        if (next > 0) { activeQuestIndex = next; storySceneIndex = 0; storySceneSteps = 999999; renderQuest(); renderStoryScene(); return true; }
        return false;
      });
      if (!moved) { problems.push('NO WAY FORWARD at ' + key + ' ' + state.title + ' ' + JSON.stringify(state)); break; }
    }
  }

  const end = await page.evaluate(() => ({
    completed: localStorage.getItem('zeldaTravelerCampaignCompletedV1') === 'true',
    chapter: QUESTS[activeQuestIndex]?.chapter,
    chaptersDone: [...completedChapters].sort((a, b) => a - b),
    items: [...unlockedItemNames],
    bottles: battleState.bottles,
    defeatedBosses: battleState.defeatedBosses,
    rupees: battleState.rupees
  }));
  console.log(JSON.stringify({ route, sections, visitedSections: visitedSections.size,
    visitedChapters: [...visitedChapters].sort((a, b) => a - b), choiceCounts,
    bosses, reloads, end, problems, pageErrors }, null, 1));
  assert.deepEqual(pageErrors, [], 'page errors during playthrough');
  assert.deepEqual(problems, [], 'playthrough problems');
  assert.equal(end.completed, true, 'campaign completes start to finish through the UI');
  assert.equal(visitedSections.size, 71, 'playthrough visits all 71 story sections');
  assert.deepEqual([...visitedChapters].sort((a, b) => a - b),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    'playthrough visits all 14 chapters');
  assert.deepEqual(end.chaptersDone, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    'playthrough completes all 14 chapters');
  assert.equal(new Set(end.defeatedBosses).size, 14, 'playthrough defeats all 14 bosses');
  for (const item of ['Magic Mirror', "Zora's Flippers", 'Moon Pearl', 'Master Sword', 'Silver Arrows']) {
    assert.ok(end.items.includes(item), 'canonical gate item obtained: ' + item);
  }
  if (route === 'alternate') {
    assert.ok(choiceCounts[0] > 0 && choiceCounts[1] > 0,
      'alternate route really uses both answers: ' + JSON.stringify(choiceCounts));
  }
  console.log('PLAYTHROUGH OK', route);
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
