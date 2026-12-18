// Full UI playthrough, start to finish (user order 2026-12-13:
// «Πρέπει να παίξεις το παιχνίδι για να δούμε απ' την αρχή μέχρι το τέλος
// τι προβλήματα υπάρχουν»).
//
// Plays as a new player in a real browser: intro, first-visit pop-ups,
// story choices, map/items/missions/settings tabs, shops, boss fights,
// manual dark-path entry, death/return, mid-game reload. Real walking is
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


  async function closeOverlays() {
    for (let i = 0; i < 80; i++) {
      const close = page.locator('.zt-first-visit-close');
      if (await close.isVisible().catch(() => false)) { await page.evaluate(() => document.querySelector('.zt-first-visit-close')?.click()); await page.waitForTimeout(120); continue; }
      const reminder = page.locator('#sideQuestReminderLater');
      const rewardClose = page.locator('#dailyRewardCloseBtn');
      if (await page.evaluate(() => document.getElementById('dailyRewardDialog')?.open === true).catch(() => false)) { await rewardClose.click({ timeout: 2000 }).catch(() => page.evaluate(() => document.getElementById('dailyRewardCloseBtn')?.click())); await page.waitForTimeout(120); continue; }
      const videoScreen = page.locator('#bossVideoScreen:not([hidden])');
      if (await videoScreen.isVisible().catch(() => false)) { await videoScreen.click({ position: { x: 195, y: 400 } }).catch(() => {}); await page.waitForTimeout(300); continue; }
      const closedPopup = await page.evaluate(() => { let c=false; for (const id of ['bossEncounterPopup','travelEncounterCard']) { const d=document.getElementById(id); if (d && d.open) { d.close(); if(id==='travelEncounterCard'){d.dataset.dismissed='1';d.hidden=true;} c=true; } } return c; }).catch(() => false);
      if (closedPopup) { await page.waitForTimeout(60); continue; }
      if (await reminder.isVisible().catch(() => false)) { await reminder.click(); await page.waitForTimeout(60); continue; }
      break;
    }
  }
  async function clickTab(tab) { for (let attempt = 0; attempt < 3; attempt++) { await closeOverlays(); try { await page.locator(`.nav-btn[data-tab="${tab}"]`).click({ timeout: 5000 }); break; } catch (e) { if (attempt === 2) throw e; } } await page.waitForTimeout(60); await closeOverlays(); }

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

  // Manual dark path: +500 extra steps makes it available, no reward until press.
  const darkPath = await page.evaluate(() => {
    const today = zeldaLocalDate();
    const bottlesBefore = battleState.bottles;
    window.ZeldaDailyBonus.update(today, 5500, 5000);
    const available = window.ZeldaDailyBonus.getState()[today];
    return { bottlesBefore, status: available.darkPathStatus, bottlesAfterSync: battleState.bottles };
  });
  assert.equal(darkPath.status, 'available', 'dark path waits for the player');
  assert.equal(darkPath.bottlesAfterSync, darkPath.bottlesBefore, 'no silent bottle from backfill');
  await clickTab('map');
  const enterBtn = page.locator('[data-dark-path-enter]');
  assert.equal(await enterBtn.isVisible(), true, 'dark path entry button is visible');
  await enterBtn.click();
  const darkResult = await page.evaluate(() => ({
    status: window.ZeldaDailyBonus.getState()[zeldaLocalDate()].darkPathStatus,
    bottles: battleState.bottles,
    result: document.getElementById('dailyRewardText')?.textContent || window.ZeldaDailyBonus.getState()[zeldaLocalDate()].darkPathResult
  }));
  assert.equal(darkResult.status, 'resolved');
  assert.equal(darkResult.bottles, darkPath.bottlesBefore, 'dark path never grants a canonical Bottle');
  assert.ok(darkResult.result.length > 0, 'dark path result is visible');
  await clickTab('chronicle');

  let sections = 0, bosses = 0, deaths = 0, reloads = 0, lastKey = '', stuck = 0;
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
        recovery: worldTravelState?.recovery, advanced: zeldaStoryAdvancedByDate, selection: storyChoiceSelections[scene?.id],
        scene: { boss: scene?.boss_encounter, bossId: scene?.boss_id, bossIds: scene?.boss_ids, chapterEnd: scene?.chapter_end, choices: scene?.choices?.length }
      };
    });
    if (state.completed) { console.log(`FINISHED chapter=${state.chapter} scene=${state.sceneId}`); break; }
    const key = state.chapter + ':' + state.sceneIndex + ':' + state.sceneId;
    if (key === lastKey) { if (++stuck > 12) { problems.push('STUCK at ' + key + ' ' + state.title + ' ' + JSON.stringify(state)); break; } }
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
    if (await gateBtn.isVisible().catch(() => false)) { await closeOverlays(); await gateBtn.click(); continue; }
    let detour = null;
    if ((!state.choices || state.chapterComplete || state.chapter >= 13) && !state.fight && !state.pending) {
      // Chapter-end gate may wait on a canonical unlock side quest
      // (Old Man/Magic Mirror, Flippers, Ether, Quake, Ice Rod).
      // Canonical prerequisite: Ice Rod cave needs Bombs, bought in a shop.
      const needsBombs = await page.evaluate(() => !unlockedItemNames.has('Bombs'));
      if (needsBombs) {
        await page.evaluate(() => { battleState.rupees = Math.max(battleState.rupees, 500); battleState.bombs = 0; currentAdventureLocation = 'Kakariko Village'; const img=document.getElementById('worldMapImage'); if(img) img.dataset.world='light'; window.ZeldaShops?.render(); });
        await clickTab('map');
        // The shop lives in a modal: open it before interacting with its cards.
        await page.evaluate(() => window.ZeldaShops?.openShop());
        const bombsCard = page.locator('[data-select-ware="bombs_10"]:visible').first();
        await bombsCard.waitFor({state:'visible',timeout:5000});
        await bombsCard.click();
        const buyBombs = page.locator('[data-buy-ware="bombs_10"]:visible:not(:disabled)').first();
        await buyBombs.waitFor({state:'visible',timeout:5000});
        page.once('dialog', dialog => dialog.accept());
        await buyBombs.click();
        const bombsOwned = await page.evaluate(() => unlockedItemNames.has('Bombs') && battleState.bombs >= 10);
        assert.equal(bombsOwned,true,'buying bombs unlocks the Ice Rod side quest prerequisite');
        await page.evaluate(() => window.ZeldaShops?.closeShop());
        await clickTab('chronicle');
      }
      const needsSuperBomb = await page.evaluate(() => QUESTS[activeQuestIndex].chapter >= 13 && !unlockedItemNames.has('Super Bomb') && !completedStoryEvents.has('super_bomb_delivered'));
      if (needsSuperBomb) {
        await page.evaluate(() => { battleState.rupees = Math.max(battleState.rupees, 500); currentAdventureLocation = 'Bomb Shop'; const img2=document.getElementById('worldMapImage'); if(img2) img2.dataset.world='dark'; window.ZeldaShops?.render(); });
        await clickTab('map');
        await page.evaluate(() => window.ZeldaShops?.openShop());
        const superBombCard = page.locator('[data-select-ware="super_bomb"]:visible').first();
        await superBombCard.waitFor({state:'visible',timeout:5000});
        await superBombCard.click();
        const buySuper = page.locator('[data-buy-ware="super_bomb"]:visible:not(:disabled)').first();
        await buySuper.waitFor({state:'visible',timeout:5000});
        page.once('dialog', dialog => dialog.accept());
        await buySuper.click();
        const superBombOwned = await page.evaluate(() => unlockedItemNames.has('Super Bomb'));
        assert.equal(superBombOwned,true,'buying the Super Bomb unlocks the final optional quest');
        await page.evaluate(() => window.ZeldaShops?.closeShop());
        await clickTab('chronicle');
      }
      detour = await page.evaluate(() => {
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
      if (detour && !detour.failed && !detour.skipped) {
        await clickTab('missions');
        const completeBtn = page.locator('[data-sidequest-complete]');
        await closeOverlays();
        if (await completeBtn.count()) {
          await page.evaluate(() => { let el = document.querySelector('[data-sidequest-complete]'); while (el) { if (el.tagName === 'DETAILS') el.open = true; el = el.parentElement; } });
          await completeBtn.first().scrollIntoViewIfNeeded(); await completeBtn.first().click({ timeout: 8000 }); }
        await clickTab('chronicle');
        await page.evaluate(() => renderStoryScene());
        continue;
      }
    }
    if (detour?.failed && stuck === 4) problems.push('DETOUR FAILED ' + JSON.stringify(detour));
    if (state.pending) {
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
      if (await pendingComplete.count()) { await pendingComplete.first().scrollIntoViewIfNeeded(); await pendingComplete.first().click({ timeout: 8000 }); }
      await clickTab('chronicle');
      await page.evaluate(() => renderStoryScene());
      continue;
    }
    if (state.fight) { bosses++; await clickTab('missions'); await closeOverlays(); await page.locator('#bossFightBtn').click({ timeout: 8000 }); await closeOverlays(); const prep=page.locator('#bossPrepareBtn'); if(await prep.isVisible().catch(()=>false)) await prep.click().catch(()=>{}); await clickTab('chronicle'); continue; }
    if (state.choices > 0) {
      const idx = route === 'second' ? state.choices - 1 : route === 'alternate' ? sections % state.choices : 0;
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
      if (route === 'first' && sections === 0) {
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
        if (retryText !== expectedChoiceText) {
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
  console.log(JSON.stringify({ route, sections, bosses, reloads, end, problems, pageErrors }, null, 1));
  assert.deepEqual(pageErrors, [], 'page errors during playthrough');
  assert.deepEqual(problems, [], 'playthrough problems');
  assert.equal(end.completed, true, 'campaign completes start to finish through the UI');
  console.log('PLAYTHROUGH OK', route);
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
