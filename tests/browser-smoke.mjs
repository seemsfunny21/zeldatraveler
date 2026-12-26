import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.gif': 'image/gif'
};

async function mockPlayerCloud(page){
 let state=null,version=0;
 await page.addInitScript(()=>{
  localStorage.setItem("zeldaTravelerFreshStartAppliedV1","2026-12-14-account-system-v1");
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

async function dismissFirstVisitGuide(page){
 const overlay=page.locator('.zt-first-visit-overlay').first();
 try{await overlay.waitFor({state:'visible',timeout:2000});}catch(_){}
 if(await overlay.isVisible().catch(()=>false)){
  const close=overlay.locator('.zt-first-visit-close');
  await close.waitFor({state:'visible',timeout:3000});
  await close.click();
  await overlay.waitFor({state:'hidden',timeout:5000});
 }
}

async function verifySideQuestLifecycle(browser){
 const page=await browser.newPage({viewport:{width:390,height:844}});
 try{
  await mockPlayerCloud(page);
  await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.ZeldaWorldTravel?.isReady?.(),{timeout:15000});
  await page.waitForFunction(()=>!document.body.classList.contains('zt-loading')&&
   document.getElementById('ztSettingsAccountDialog')?.open===false&&
   localStorage.getItem('zeldaTravelerCloudPlayerIdV1')==='test-player',{timeout:20000});
  await page.waitForFunction(()=>window.ZeldaAccountSyncState?.isCloudStateReady?.()===true,{timeout:20000});
  await page.locator('#ztBootScreen').waitFor({state:'hidden',timeout:30000});
  const welcome=page.locator('#welcomeOverlay');
  if(await welcome.isVisible().catch(()=>false)){
   await page.keyboard.press('Escape');
   await page.waitForFunction(()=>document.getElementById('welcomeOverlay')?.hidden===true,{timeout:5000});
  }
  await dismissFirstVisitGuide(page);
  await page.evaluate(async()=>{
   completedChapters.add(1);
   activeQuestIndex=1;
   storySceneIndex=0;
   currentAdventureLocation='Eastern Hyrule';
   worldTravelState.isFreeRoam=true;
   worldTravelState.location='Eastern Hyrule';
   battleState.bottles=0;
   localStorage.setItem('zeldaTravelerCompletedChapters',JSON.stringify([...completedChapters]));
   localStorage.setItem('zeldaTravelerCurrentLocation','Eastern Hyrule');
   renderMissions();
   window.ZeldaWorldTravel.render();
   await queueGameStateSave(true);
  });
  await page.waitForFunction(()=>window.ZeldaWorldTravel.isLocationUnlocked('Kakariko Village')&&
   window.ZeldaTraveler.listSideQuestsAt('Kakariko Village').some(item=>item.id==='bottle_01'&&item.type==='checklist'&&!item.locked),
   {timeout:10000});
  const reminderLater=page.locator('#sideQuestReminderLater');
  if(await reminderLater.isVisible().catch(()=>false))await reminderLater.click();
  await page.evaluate(()=>window.ZeldaSideQuestReminders?.setState({nextEligibleAt:new Date(Date.now()+86400000).toISOString()}));
  await page.locator('.nav-btn[data-tab="map"]').click();
  // Opening Map can display its own first-visit guide even after the initial
  // guide was dismissed on the previous tab. Close that guide before tapping pins.
  await dismissFirstVisitGuide(page);
  await page.locator('[data-map-anchor="Kakariko Village"]').waitFor({state:'visible',timeout:10000});
  // This smoke test targets the side-quest lifecycle, not map-camera gestures.
  // Focus the destination explicitly so its pin is inside the clipped viewport.
  await page.evaluate(() => {
    const map = window.ZeldaWorldMapNodes;
    if (!map?.setFocus) throw new Error('World map focus API is unavailable');
    map.setFocus('Kakariko Village');
  });
  await page.waitForTimeout(250);
  // Trigger the pin's registered click handler directly: Playwright pointer clicks
  // cannot target an element clipped by the map's overflow viewport.
  await page.locator('[data-map-anchor="Kakariko Village"]').evaluate(el => el.click());
  const bottleOption=page.locator('#mapTravelConfirmation [data-map-location-choice][data-type="sidequest"][data-id="bottle_01"][data-sidequest-type="checklist"]');
  await bottleOption.waitFor({state:'visible',timeout:10000});
  await bottleOption.click();
  await page.locator('#mapSideQuestDetail').waitFor({state:'visible',timeout:5000});
  await page.locator('#mapSideQuestDetail [data-sidequest-detail-close]').click();
  // Closing the quest detail leaves the parent location explorer open.
  // Dismiss that preview too before navigating to the Missions tab.
  await page.locator('#mapTravelConfirmation [data-map-travel-cancel]').click();
  await page.waitForFunction(()=>document.getElementById('mapTravelConfirmation')?.open===false,{timeout:5000});
  const canceledBeforeStart=await page.evaluate(()=>({
   activeId:activeSideQuestId,
   activeType:activeSideQuestType,
   route:worldTravelState.route,
   progress:sideQuestProgressById['checklist:bottle_01']||0
  }));
  assert.deepEqual(canceledBeforeStart,{activeId:'',activeType:'',route:null,progress:0},
   'closing the side-quest detail returns to the map without starting the quest');

  await page.locator('.nav-btn[data-tab="missions"]').click();
  // Missions has its own first-visit guide; dismiss it before clicking actions.
  await dismissFirstVisitGuide(page);
  await page.evaluate(()=>document.querySelectorAll('#sideMissionList details').forEach(node=>{node.open=true;}));
  const start=page.locator('#sideMissionList [data-sidequest-start="checklist"][data-sidequest-id="bottle_01"]');
  await start.waitFor({state:'visible',timeout:10000});
  await start.click();
  await page.waitForFunction(()=>activeSideQuestId==='bottle_01'&&activeSideQuestType==='checklist',{timeout:5000});
  const progressState=await page.evaluate(()=>{
   const key='checklist:bottle_01',item=findSideQuest('checklist','bottle_01');
   const plan=getSideQuestTravelPlan(item),target=getSideQuestTarget(item,plan.required);
   const travel=sideQuestTravelProgressById[key]||{from:plan.from,to:plan.to,required:plan.required,progress:0};
   travel.progress=Math.min(travel.required,Math.floor(travel.required/2));
   sideQuestTravelProgressById[key]=travel;
   sideQuestProgressById[key]=Math.max(1,Math.floor(target/2));
   localStorage.setItem('zeldaTravelerSideQuestTravelProgress',JSON.stringify(sideQuestTravelProgressById));
   localStorage.setItem('zeldaTravelerSideQuestProgress',JSON.stringify(sideQuestProgressById));
   renderMissions();
   return {target,progress:sideQuestProgressById[key],travelRequired:travel.required,travelProgress:travel.progress};
  });
  await page.evaluate(()=>document.querySelectorAll('#sideMissionList details').forEach(node=>{node.open=true;}));
  const cancel=page.locator('#sideMissionList [data-sidequest-cancel]');
  await cancel.waitFor({state:'visible',timeout:5000});
  await cancel.click();
  const afterCancel=await page.evaluate(()=>({
   activeId:activeSideQuestId,activeType:activeSideQuestType,
   progress:sideQuestProgressById['checklist:bottle_01']||0,
   travelProgress:sideQuestTravelProgressById['checklist:bottle_01']?.progress||0,
   completed:completedOptionalSteps.has('bottle_01')
  }));
  assert.deepEqual(afterCancel,{activeId:'',activeType:'',progress:progressState.progress,
   travelProgress:progressState.travelProgress,completed:false},
   'cancel returns to the story while preserving partial quest and travel progress');

  const resumed=await page.evaluate(()=>window.ZeldaTraveler.startSideQuest('checklist','bottle_01'));
  assert.equal(resumed,true,'the same side quest can be resumed');
  const completionReady=await page.evaluate(target=>{
   const key='checklist:bottle_01',travel=sideQuestTravelProgressById[key];
   sideQuestProgressById[key]=target;
   if(travel)travel.progress=travel.required;
   battleState.rupees=100;
   localStorage.setItem('zeldaTravelerSideQuestProgress',JSON.stringify(sideQuestProgressById));
   localStorage.setItem('zeldaTravelerSideQuestTravelProgress',JSON.stringify(sideQuestTravelProgressById));
   renderMissions();
   return {target,travelRequired:travel?.required||0};
  },progressState.target);
  await page.evaluate(()=>document.querySelectorAll('#sideMissionList details').forEach(node=>{node.open=true;}));
  const complete=page.locator('#sideMissionList [data-sidequest-complete]');
  await complete.waitFor({state:'visible',timeout:5000});
  await complete.click();
  const completed=await page.evaluate(()=>({
   activeId:activeSideQuestId,
   done:completedOptionalSteps.has('bottle_01'),
   bottles:battleState.bottles,rupees:battleState.rupees
  }));
  assert.deepEqual(completed,{activeId:'',done:true,bottles:1,rupees:0},
   'completion grants the Bottle reward exactly once');
  const duplicateStart=await page.evaluate(()=>window.ZeldaTraveler.startSideQuest('checklist','bottle_01'));
  assert.equal(duplicateStart,false,'a completed side quest cannot be started a second time');
  assert.equal(await page.evaluate(()=>battleState.bottles),1,'duplicate start does not duplicate the reward');
  await page.evaluate(()=>queueGameStateSave(true));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.ZeldaWorldTravel?.isReady?.()&&
   document.getElementById('ztSettingsAccountDialog')?.open===false&&
   localStorage.getItem('zeldaTravelerCloudPlayerIdV1')==='test-player',{timeout:20000});
  await page.waitForFunction(()=>window.ZeldaAccountSyncState?.isCloudStateReady?.()===true,{timeout:20000});
  const restored=await page.evaluate(()=>({
   bottles:battleState.bottles,
   completed:completedOptionalSteps.has('bottle_01'),
   activeId:activeSideQuestId
  }));
  assert.deepEqual(restored,{bottles:1,completed:true,activeId:''},
   'completed reward and side-quest state survive a cloud-backed reload');
  console.log('SIDE QUEST LIFECYCLE',JSON.stringify({progressState,afterCancel,completed,restored}));
 }finally{
  await page.close();
 }
}


const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  const target = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname.endsWith('/') ? pathname + 'index.html' : pathname}`);
  if (!target.startsWith(root + path.sep) && target !== path.join(root, 'index.html')) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  fs.createReadStream(target)
    .on('error', () => res.writeHead(404).end('Not found'))
    .pipe(res.writeHead(200, { 'content-type': mime[path.extname(target)] || 'application/octet-stream' }));
});

let browser;
try {
  await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const lockedPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await lockedPage.addInitScript(() => {
    window.__ztIntroRemovedAt = null;
    window.__ztPageLoadedAt = null;
    window.__ztIntroSeenLoading = false;
    window.__ztIntroRunCompletedAt = null;
    window.__ztIntroRunGeometry = null;
    document.addEventListener('ztLogoIntroRunComplete', () => {
      const runner = document.querySelector('.zt-boot-runner');
      const track = document.querySelector('.zt-boot-track');
      const runnerRect = runner?.getBoundingClientRect();
      const trackRect = track?.getBoundingClientRect();
      window.__ztIntroRunCompletedAt = performance.now();
      window.__ztIntroRunGeometry = {
        loading: document.body.classList.contains('zt-loading'),
        progress: runner?.dataset.ztBootProgress || null,
        runnerLeft: runnerRect?.left ?? null,
        trackRight: trackRect?.right ?? null
      };
    }, { once: true });
    window.addEventListener('load', () => { window.__ztPageLoadedAt = performance.now(); }, { once: true });
    const recordIntroRemoval = () => {
      if (!document.body) return;
      if (document.body.classList.contains('zt-loading')) {
        window.__ztIntroSeenLoading = true;
        return;
      }
      if (window.__ztIntroSeenLoading && window.__ztIntroRemovedAt === null) {
        window.__ztIntroRemovedAt = performance.now();
        if (window.__ztIntroRemovalObserver) window.__ztIntroRemovalObserver.disconnect();
        if (window.__ztIntroRemovalPoll) window.clearInterval(window.__ztIntroRemovalPoll);
      }
    };
    window.__ztIntroRemovalPoll = window.setInterval(recordIntroRemoval, 16);
    try {
      window.__ztIntroRemovalObserver = new MutationObserver(recordIntroRemoval);
      const root = document.documentElement || document;
      window.__ztIntroRemovalObserver.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    } catch (_) {
      window.__ztIntroRemovalObserver = null;
    }
    recordIntroRemoval();
  });
  await lockedPage.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
  assert.equal(await lockedPage.locator('.zt-boot-runner').count(), 1, 'old intro shows Link running');
  assert.equal(await lockedPage.locator('.zt-boot-ganon').count(), 0, 'old intro no longer shows Ganon');
  await lockedPage.waitForFunction(() => window.__ztWelcomeReady === true, { timeout: 20000 });
  await lockedPage.waitForFunction(() =>
    !document.body.classList.contains('zt-loading') &&
    document.querySelector('.nav-btn[data-tab="chronicle"]')?.classList.contains('active'),
    { timeout: 30000 }
  );
  const introTiming = await lockedPage.evaluate(() => ({
    removedAt: window.__ztIntroRemovedAt,
    pageLoadedAt: window.__ztPageLoadedAt,
    runCompletedAt: window.__ztIntroRunCompletedAt,
    runGeometry: window.__ztIntroRunGeometry
  }));
  assert.ok(introTiming.removedAt >= 2600, 'old intro lasts the full Link run: ' + JSON.stringify(introTiming));
  assert.ok(introTiming.runCompletedAt !== null, 'Link run completes before intro closes: ' + JSON.stringify(introTiming));
  assert.ok(introTiming.removedAt + 50 >= introTiming.runCompletedAt, 'intro does not cut Link run: ' + JSON.stringify(introTiming));
  assert.ok(introTiming.removedAt - introTiming.runCompletedAt <= 500, 'intro closes as Link reaches the end: ' + JSON.stringify(introTiming));
  assert.equal(introTiming.runGeometry?.loading, true, 'Link reaches end while intro still visible');
  assert.equal(introTiming.runGeometry?.progress, '1.0000', 'Link progress reaches exactly the end');
  assert.ok(Math.abs((introTiming.runGeometry.runnerLeft + 62) - introTiming.runGeometry.trackRight) <= 2, 'Link visible edge reaches frame right end: ' + JSON.stringify(introTiming));
  assert.ok(
    introTiming.pageLoadedAt === null || introTiming.removedAt + 50 >= introTiming.pageLoadedAt || introTiming.removedAt >= 11950,
    'old intro stays until full page load or the no-stuck fallback: ' + JSON.stringify(introTiming)
  );
  console.log('OLD INTRO TIMING', JSON.stringify(introTiming));
  assert.equal(await lockedPage.evaluate(() => localStorage.getItem('zeldaTravelerPlayerTokenV1')), null, 'a fresh visitor has no player token');
  const welcome = lockedPage.locator('#welcomeOverlay');
  if (await welcome.isVisible()) {
    await lockedPage.keyboard.press('Escape');
    await lockedPage.waitForFunction(() => document.getElementById('welcomeOverlay')?.hidden === true, { timeout: 5000 });
  }
  const firstVisitGuide = lockedPage.locator('.zt-first-visit-close');
  if (await firstVisitGuide.isVisible().catch(() => false)) await firstVisitGuide.press('Enter');
  await lockedPage.waitForFunction(() => document.getElementById('ztSettingsAccountDialog')?.open === true, { timeout: 10000 });
  assert.equal(await lockedPage.locator('#tab-chronicle').evaluate(el => el.classList.contains('active')), true, 'the signed-out visitor stays on the Chronicle behind the account modal');
  await lockedPage.locator('#ztSettingsAccountDialog [data-settings-close]').click();
  await lockedPage.waitForFunction(() => document.getElementById('ztSettingsAccountDialog')?.open === false, { timeout: 10000 });
  assert.equal(await lockedPage.locator('.nav-btn[data-tab="chronicle"]').evaluate(el => el.classList.contains('active')), true, 'closing the account modal does not redirect to Settings');
  await lockedPage.locator('.nav-btn[data-tab="settings"]').click();
  const accountTile = lockedPage.locator('#tab-settings [data-settings-open="account"]');
  await accountTile.waitFor({ state: 'visible', timeout: 10000 });
  await accountTile.click();
  await lockedPage.waitForFunction(() => document.getElementById('ztSettingsAccountDialog')?.open === true, { timeout: 10000 });
  await lockedPage.waitForFunction(() => document.getElementById('zeldaRegisterBtn') && !document.getElementById('zeldaAccountForm')?.hidden, { timeout: 10000 });
  assert.equal(await lockedPage.locator('#zeldaRegisterBtn').isVisible(), true, 'the Account tile offers registration to a fresh visitor');
  assert.equal(await lockedPage.locator('#zeldaLoginBtn').isVisible(), true, 'the Account tile offers login to a fresh visitor');
  assert.equal(await lockedPage.locator('#ztSettingsAccountDialog [data-settings-close]').isVisible(), true, 'the account settings dialog is dismissible; authentication is not a blocking modal');
  // Body-level modal: a native dialog inside a hidden tab renders 0x0 while
  // its backdrop blocks every tap (guide ΚΑΤΑΛΑΒΑ after login).
  assert.equal(await lockedPage.locator('#ztSettingsAccountDialog').evaluate(node => node.parentElement === document.body), true, 'the account dialog is mounted at body level so it stays tappable on any tab');
  await lockedPage.close();

  await verifySideQuestLifecycle(browser);

  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mockPlayerCloud(page);
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });

  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.ZeldaWorldTravel?.isReady?.(), { timeout: 15000 });
  const shopCatalog = await page.evaluate(async () => {
    const response = await fetch('./data/runtime/shop_catalog_v1.json?v=2');
    return response.json();
  });
  assert.equal(shopCatalog.shops.length, 11, 'the SNES shop catalog contains all 11 fixed shops');
  assert.equal(shopCatalog.shops.filter(shop => shop.world === 'light').length, 4, 'four shops belong to the Light World');
  assert.equal(shopCatalog.shops.filter(shop => shop.world === 'dark').length, 7, 'seven shops belong to the Dark World');
  assert.equal(new Set(shopCatalog.shops.map(shop => shop.id)).size, 11, 'shop identifiers are unique');

  await page.waitForFunction(() => !document.body.classList.contains('zt-loading'), { timeout: 15000 });
  await page.waitForFunction(() => document.getElementById('ztSettingsAccountDialog')?.open === false && localStorage.getItem('zeldaTravelerCloudPlayerIdV1') === 'test-player', { timeout: 15000 });
  await page.waitForFunction(() => window.ZeldaAccountSyncState?.isCloudStateReady?.() === true, { timeout: 20000 });
  assert.equal(await page.locator('#tab-settings #ztSettingsAccountDialog').count(), 1, 'after login the account dialog returns to Settings');
  const welcomeChoice = page.locator('#welcomeDontShowAgain');
  if (await welcomeChoice.isVisible()) await welcomeChoice.check();
  const firstVisitGuideClose = page.locator('.zt-first-visit-close');
  if (await firstVisitGuideClose.isVisible()) await firstVisitGuideClose.click();

  // Audit all 44 inventory artwork files and the item details reported as reversed.
  const inventoryAuditPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mockPlayerCloud(inventoryAuditPage);
  await inventoryAuditPage.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
  await inventoryAuditPage.waitForFunction(() => !!window.ZeldaTraveler?.unlockItem && document.querySelectorAll('.inventory-item-card').length === 44, { timeout: 15000 });
  await inventoryAuditPage.waitForFunction(() => document.getElementById('ztSettingsAccountDialog')?.open === false && localStorage.getItem('zeldaTravelerCloudPlayerIdV1') === 'test-player', { timeout: 15000 });
  // This is a fresh browser page: independently clear the boot screen and
  // first-visit overlays before interacting with inventory detail controls.
  await inventoryAuditPage.locator('#ztBootScreen').waitFor({ state: 'hidden', timeout: 30000 });
  const inventoryWelcome = inventoryAuditPage.locator('#welcomeOverlay');
  if (await inventoryWelcome.isVisible().catch(() => false)) {
    await inventoryAuditPage.keyboard.press('Escape');
    await inventoryAuditPage.waitForFunction(() => document.getElementById('welcomeOverlay')?.hidden === true, { timeout: 5000 });
  }
  const inventoryFirstVisitClose = inventoryAuditPage.locator('.zt-first-visit-close');
  if (await inventoryFirstVisitClose.isVisible().catch(() => false)) {
    await inventoryFirstVisitClose.click();
    await inventoryAuditPage.locator('.zt-first-visit-overlay').waitFor({ state: 'hidden', timeout: 5000 });
  }
  const inventoryAssets = await inventoryAuditPage.locator('.inventory-item-card').evaluateAll(cards => cards.map(card => card.dataset.itemAsset));
  assert.equal(inventoryAssets.length, 44, 'all 44 inventory slots have an artwork mapping');
  const loadedInventoryAssets = await inventoryAuditPage.evaluate(async assets => Promise.all(assets.map(src => new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve({ src, loaded: true });
    img.onerror = () => resolve({ src, loaded: false });
    img.src = './assets/items/' + src;
  }))), inventoryAssets);
  assert.ok(loadedInventoryAssets.every(item => item.loaded), 'all 44 inventory image assets load successfully');
  // Uncle gives the opening sword/shield when section 1.3 begins. A fresh
  // save before 1.3 must show neither; an existing 1.3 save that somehow has
  // only the shield must immediately gain the sword without duplicates.
  const openingBefore13 = await inventoryAuditPage.evaluate(() => {
    activeQuestIndex = 0;
    storySceneIndex = 1;
    unlockedItemNames.add("Fighter's Sword");
    unlockedItemNames.add("Fighter's Shield");
    renderInventory();
    return ["Fighter's Sword", "Fighter's Shield"].map(key => {
      const card = document.querySelector(`.inventory-item-card[data-item-key="${key}"]`);
      return { key, unlocked: card?.classList.contains('unlocked'), hasImage: !!card?.querySelector('img'), owned: unlockedItemNames.has(key) };
    });
  });
  assert.deepEqual(openingBefore13, [
    { key: "Fighter's Sword", unlocked: false, hasImage: false, owned: false },
    { key: "Fighter's Shield", unlocked: false, hasImage: false, owned: false }
  ], 'before section 1.3 neither opening sword nor shield is visible');
  const openingAt13 = await inventoryAuditPage.evaluate(() => {
    storySceneIndex = 2;
    completedMissionSteps.add('book_ch01_sec_02');
    unlockedItemNames.add("Fighter's Shield");
    renderInventory();
    renderInventory();
    return {
      items: [...unlockedItemNames].filter(item => item === "Fighter's Sword" || item === "Fighter's Shield"),
      cards: ["Fighter's Sword", "Fighter's Shield"].map(key => {
        const card = document.querySelector(`.inventory-item-card[data-item-key="${key}"]`);
        return { key, unlocked: card?.classList.contains('unlocked'), state: card?.querySelector('.inventory-item-state')?.textContent.trim(), src: card?.querySelector('img')?.getAttribute('src') };
      })
    };
  });
  assert.deepEqual([...openingAt13.items].sort(), ["Fighter's Shield", "Fighter's Sword"], 'existing shield-only save gains the sword exactly once at 1.3');
  assert.deepEqual(openingAt13.cards, [
    { key: "Fighter's Sword", unlocked: true, state: 'ΑΠΟΚΤΗΘΗΚΕ', src: './images/items/fighters-sword.svg' },
    { key: "Fighter's Shield", unlocked: true, state: 'ΑΠΟΚΤΗΘΗΚΕ', src: './images/items/fighters-shield.svg' }
  ], 'from section 1.3 both opening items are visible as acquired');
  for (const key of ["Fighter's Sword", "Fighter's Shield", "Blue Mail", "Golden Bee", "Super Bomb"]) {
    assert.equal(await inventoryAuditPage.evaluate(itemKey => window.ZeldaTraveler.unlockItem(itemKey), key), true, key + ' can be unlocked for its detail audit');
  }
  const swordCard = inventoryAuditPage.locator('.inventory-item-card').filter({ hasText: /^Sword/ });
  const shieldCard = inventoryAuditPage.locator('.inventory-item-card').filter({ hasText: /^Shield/ });
  assert.equal(await swordCard.locator('img').getAttribute('src'), './images/items/fighters-sword.svg', 'the sword slot uses the sword artwork');
  assert.equal(await shieldCard.locator('img').getAttribute('src'), './images/items/fighters-shield.svg', 'the shield slot uses the shield artwork');
  const tunicCard = inventoryAuditPage.locator('.inventory-item-card').filter({ hasText: /^Tunic/ });
  assert.equal(await tunicCard.locator('img').getAttribute('src'), './images/items/blue-mail.svg', 'the green tunic slot uses the green tunic artwork');
  for (const [key, expectedTitle, expectedText] of [
    ["Fighter's Sword", 'Σπαθί του Μαχητή', 'πρώτο σπαθί'],
    ["Fighter's Shield", 'Ασπίδα του Μαχητή', 'βασική ασπίδα'],
    ['Golden Bee', 'Χρυσή Μέλισσα', 'σπάνια μέλισσα'],
    ['Super Bomb', 'Υπερβόμβα', 'ισχυρή βόμβα']
  ]) {
    await inventoryAuditPage.locator('.inventory-item-card').evaluateAll((cards, itemKey) => cards.find(card => card.dataset.itemKey === itemKey)?.click(), key);
    assert.equal((await inventoryAuditPage.locator('#itemDetailTitle').textContent()).trim(), expectedTitle, key + ' opens its own item title');
    assert.ok((await inventoryAuditPage.locator('#itemDetailDescription').textContent()).includes(expectedText), key + ' opens its own description');
    await inventoryAuditPage.locator('#itemDetailClose').click();
  }
  // Simulate chapter 1 completion so Lake Hylia is region-unlocked; this audit isolates item prerequisites.
  await inventoryAuditPage.evaluate(() => {
    completedChapters.add(1);
    localStorage.setItem('zeldaTravelerCompletedChapters', JSON.stringify([...completedChapters]));
  });
  // Pond of Happiness is reached by swimming: Flippers are a prerequisite too.
  assert.equal(await inventoryAuditPage.evaluate(() => window.ZeldaTraveler.unlockItem("Zora's Flippers")), true, 'Flippers can be unlocked for the prerequisite audit');
  // Capacity upgrades must not appear before the matching base equipment is owned.
  const bombUpgradeBeforeBombs = await inventoryAuditPage.evaluate(() =>
    window.ZeldaTraveler.listSideQuestsAt('Pond of Happiness').find(item => item.id === 'capacity_bombs_50')
  );
  assert.equal(bombUpgradeBeforeBombs?.locked, true, 'bomb-capacity upgrade is locked until Bombs are acquired');
  assert.equal(await inventoryAuditPage.evaluate(() => window.ZeldaTraveler.unlockItem('Bombs')), true, 'Bombs can be unlocked for the prerequisite audit');
  const bombUpgradeAfterBombs = await inventoryAuditPage.evaluate(() =>
    window.ZeldaTraveler.listSideQuestsAt('Pond of Happiness').find(item => item.id === 'capacity_bombs_50')
  );
  assert.equal(bombUpgradeAfterBombs?.locked, false, 'bomb-capacity upgrade becomes available after Bombs are acquired');
  // A capacity upgrade that consumes arrows must stay unavailable until Bow is owned.
  const arrowUpgradeBeforeBow = await inventoryAuditPage.evaluate(() =>
    window.ZeldaTraveler.listSideQuestsAt('Pond of Happiness').find(item => item.id === 'capacity_arrows_70')
  );
  assert.equal(arrowUpgradeBeforeBow?.locked, true, 'arrow-capacity upgrade is locked until Bow is acquired');
  assert.equal(await inventoryAuditPage.evaluate(() => window.ZeldaTraveler.unlockItem('Bow')), true, 'Bow can be unlocked for the prerequisite audit');
  const arrowUpgradeAfterBow = await inventoryAuditPage.evaluate(() =>
    window.ZeldaTraveler.listSideQuestsAt('Pond of Happiness').find(item => item.id === 'capacity_arrows_70')
  );
  assert.equal(arrowUpgradeAfterBow?.locked, false, 'arrow-capacity upgrade becomes available after Bow is acquired');
  await inventoryAuditPage.close();

  // Exercise the first real story-reader interaction in a clean browser profile.
  try {
    await page.waitForFunction(() => !!document.getElementById('storySceneTitle')?.textContent.trim(), { timeout: 30000 });
  } catch (error) {
    const runtime = await page.evaluate(() => ({
      questCount: typeof QUESTS === 'undefined' ? 'undefined' : QUESTS.length,
      sceneCount: typeof STORY_SCENES === 'undefined' ? 'undefined' : STORY_SCENES.length,
      activeQuestIndex: typeof activeQuestIndex === 'undefined' ? 'undefined' : activeQuestIndex,
      title: document.getElementById('storySceneTitle')?.textContent || '',
      battleUrl: typeof BATTLE_DATA_URL === 'undefined' ? 'undefined' : BATTLE_DATA_URL,
      storyUrl: typeof STORY_BOOK_URL === 'undefined' ? 'undefined' : STORY_BOOK_URL,
      questUrl: typeof QUEST_INDEX_URL === 'undefined' ? 'undefined' : QUEST_INDEX_URL
    }));
    throw new Error('First story section did not render. Runtime: ' + JSON.stringify(runtime) +
      '; pageErrors: ' + JSON.stringify(pageErrors) + '; consoleErrors: ' + JSON.stringify(consoleErrors) +
      '; original: ' + error.message);
  }
  const firstStoryTitle = await page.locator('#storySceneTitle').textContent();
  assert.ok(firstStoryTitle.trim(), 'the first story section renders a title');
  await page.waitForFunction(() => document.querySelectorAll('#dailyBonusMilestones .daily-bonus-milestone').length === 4, { timeout: 10000 });
  assert.equal(await page.locator('#dailyBonusExtraProgress').textContent(), '0 / 2.000', 'the extra-step counter starts at zero');
  assert.equal(await page.locator('#tab-map #dailyBonusPanel').count(), 1, 'the daily extra-step rewards are shown on the Map');
  const dailyBonusStyle = await page.locator('#dailyBonusPanel').evaluate(node => ({
    classApplied: node.classList.contains('style-01'),
    background: getComputedStyle(node).backgroundImage
  }));
  assert.equal(dailyBonusStyle.classApplied, true, 'the Map daily rewards wrapper carries the Style 01 class');
  assert.match(dailyBonusStyle.background, /linear-gradient/, 'the Map daily rewards wrapper uses the Style 01 wood background');
  await page.evaluate(() => {
    storySceneSteps = 5000;
    renderStoryScene();
  });
  const firstChoices = page.locator('#tab-chronicle #storyChoicesPanel .story-choice-btn');
  await firstChoices.first().waitFor({ state: 'visible' });
  const chronicleChoiceStyle = await firstChoices.first().evaluate(node => getComputedStyle(node).backgroundImage);
  assert.match(chronicleChoiceStyle, /linear-gradient/, 'Chronicle action buttons use the Style 01 wood background');
  assert.equal(await firstChoices.count(), 2, 'the Chronicle exposes exactly two story directions when the section is ready');
  assert.equal(await page.locator('#storyNextBtn, #storyPrevBtn').count(), 0, 'SPEC §14: no Previous/Next buttons bypass the two story choices');
  const firstStoryIndex = await page.evaluate(() => storySceneIndex);
  const expectedChoiceText = await firstChoices.first().locator('span:nth-child(2)').evaluate(el => {
    const label = el.cloneNode(true);
    label.querySelectorAll('small').forEach(node => node.remove());
    return label.textContent.trim();
  });
  await firstChoices.first().dispatchEvent('click');
  const choiceDialog = page.locator('#storyChoiceConfirmOverlay');
  await choiceDialog.waitFor({ state: 'visible' });
  assert.equal((await page.locator('#storyChoiceConfirmText').textContent()).trim(), expectedChoiceText+'\nΧωρίς επιπλέον βήματα.',
    'confirmation displays the exact selected story direction');
  assert.equal(await page.evaluate(() => storySceneIndex), firstStoryIndex,
    'opening confirmation does not advance the story');
  assert.equal(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('zeldaTravelerStoryChoices') || '{}')).length), 0,
    'opening confirmation does not save the choice');

  await page.locator('#storyChoiceConfirmCancel').click();
  await choiceDialog.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => storySceneIndex), firstStoryIndex,
    'ΟΧΙ leaves the story section unchanged');
  assert.equal(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('zeldaTravelerStoryChoices') || '{}')).length), 0,
    'ΟΧΙ leaves saved choices unchanged');

  await firstChoices.first().dispatchEvent('click');
  await choiceDialog.waitFor({ state: 'visible' });
  assert.equal((await page.locator('#storyChoiceConfirmText').textContent()).trim(), expectedChoiceText+'\nΧωρίς επιπλέον βήματα.',
    'the same choice can be selected again after cancellation');
  await page.locator('#storyChoiceConfirmYes').click();
  await choiceDialog.waitFor({ state: 'hidden' });
  await page.waitForFunction(index => storySceneIndex === index + 1, firstStoryIndex);
  const savedChoiceCount = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('zeldaTravelerStoryChoices') || '{}')).length);
  assert.equal(savedChoiceCount, 1, 'ΝΑΙ records the selected story direction');
  assert.notEqual((await page.locator('#storySceneTitle').textContent()).trim(), firstStoryTitle.trim(),
    'confirming an action automatically opens the next story section');
  await page.evaluate(() => {
    storySceneIndex = 0;
    storySceneSteps = 0;
    storyChoiceSelections = {};
    currentAdventureLocation = "Link's House";
    worldTravelState.isFreeRoam = false;
    worldTravelState.location = "";
    worldTravelState.route = null;
    localStorage.setItem('zeldaTravelerStorySceneIndex', '0');
    localStorage.setItem('zeldaTravelerStorySceneSteps', '0');
    localStorage.setItem('zeldaTravelerStoryChoices', '{}');
    localStorage.setItem('zeldaTravelerCurrentLocation', "Link's House");
    localStorage.setItem('zeldaTravelerWorldTravelV1', JSON.stringify(worldTravelState));
    renderStoryScene();
  });

  await page.locator('.nav-btn[data-tab="map"]').click();
  const mapFirstVisitClose = page.locator('.zt-first-visit-close');
  if (await mapFirstVisitClose.isVisible()) await mapFirstVisitClose.click();
  await page.waitForFunction(() => !!document.querySelector('[data-map-anchor="Hyrule Castle"]'));
  assert.equal(await page.locator('#worldTravelDestinations').isVisible(), false, 'the destination catalogue stays hidden above the map');
  assert.equal(await page.locator('.world-travel-controls').isVisible(), false, 'the manual route controls stay hidden');
  assert.equal(await page.locator('[data-world-destination="Death Mountain"]').isDisabled(), true, 'Death Mountain remains locked in the opening chapter');
  assert.equal(await page.locator('[data-world-destination="Pyramid Shop"]').isDisabled(), true, 'Dark World shops remain locked in the opening chapter');
  assert.equal((await page.locator('#worldMapToggle').textContent()).trim(), 'Φωτεινός χάρτης 🔒', 'the Dark World map stays locked in the opening chapter (SPEC §4 fog of war)');
  assert.equal(await page.locator('#worldMapToggle').isDisabled(), true, 'the locked Dark World map cannot be opened early');
  assert.equal(await page.locator('#worldMapFog').count(), 0, 'the full Hyrule map is visible without fog of war');
  assert.ok(await page.locator('#worldMapImage').evaluate(img => getComputedStyle(img).transform === 'none'), 'the map remains at its original scale without zoom');
  assert.equal(await page.locator('#tab-map .map-explorer-hint').count(), 0, 'real map matches clean ADMIN presentation, no hint line');
  assert.equal(await page.locator('#mapHearts20').count(), 0, 'no hearts HUD on top of the real map');
  assert.equal(await page.locator('#mapCollectibles').count(), 0, 'no collectibles HUD on top of the real map');
  assert.equal(await page.locator('#townServicesPanel').isVisible(), true, 'shops frame sits below the map');
  assert.equal(await page.locator('#mapDarkBtn').count(), 0, 'no separate dark path button; the 500 extra-step card covers it');
  assert.match(await page.locator('#townServicesContent').textContent(), /Στην περιοχή δεν υπάρχει κάποιο κατάστημα|ΚΑΤΑΣΤΗΜΑΤΑ/, 'shops frame shows shop or no-shop message');
  await page.waitForFunction(() => {
    const image = document.getElementById('worldMapImage');
    return !!image && image.complete && image.naturalWidth > 0;
  });
  const lightMapFrame = await page.locator('#mapViewport').evaluate(node => {
    const rect = node.getBoundingClientRect();
    return { width: Math.round(rect.width), height: Math.round(rect.height) };
  });
  const lightMapFit = await page.locator('#worldMapImage').evaluate(node => getComputedStyle(node).objectFit);
  assert.equal(lightMapFit, 'contain', 'Light World artwork uses contained full-map geometry');
  assert.equal(await page.locator('#worldMapImage').evaluate(img => getComputedStyle(img).transform), 'none', 'mobile map remains at full scale without zoom');
  // Simulate late-game progression so a Dark World destination unlocks and
  // the Dark World map toggle becomes available for the frame comparison.
  await page.evaluate(() => {
    for (let chapter = 1; chapter <= 14; chapter++) completedChapters.add(chapter);
    localStorage.setItem('zeldaTravelerCompletedChapters', JSON.stringify([...completedChapters]));
    window.ZeldaWorldTravel.render();
    const image = document.getElementById('worldMapImage');
    image.dataset.world = 'light';
  });
  await page.waitForFunction(() => !document.getElementById('worldMapToggle').disabled, { timeout: 10000 });
  // The toggle may be visually clipped by the map layout in the headless
  // mobile viewport. Exercise its real DOM click handler without hit-testing.
  await page.locator('#worldMapToggle').evaluate(button => button.click());
  await page.waitForFunction(() => document.getElementById('worldMapImage')?.dataset.world === 'dark');
  await page.waitForFunction(() => {
    const image = document.getElementById('worldMapImage');
    return !!image && image.complete && image.naturalWidth > 0;
  });
  const darkMapFrame = await page.locator('#mapViewport').evaluate(node => {
    const rect = node.getBoundingClientRect();
    return { width: Math.round(rect.width), height: Math.round(rect.height) };
  });
  const darkMapStyle = await page.locator('#worldMapImage').evaluate(node => ({
    objectFit: getComputedStyle(node).objectFit,
    transform: getComputedStyle(node).transform
  }));
  assert.deepEqual(darkMapFrame, lightMapFrame, 'Light and Dark World artwork shares the exact same viewport');
  assert.equal(darkMapStyle.objectFit, 'contain', 'Dark World artwork uses contained full-map geometry');
  assert.equal(darkMapStyle.transform, 'none', 'Dark World remains at full scale without zoom');
  assert.equal((await page.locator('#worldMapToggle').textContent()).trim(), 'Σκοτεινός χάρτης', 'the map toggle switches to the Dark World map');
  await page.evaluate(() => window.ZeldaEquipment.registerUpgrade('style-smoke', { name: "Traveler's Chart", tier: 1 }));
  const equipmentStyle = await page.locator('#bonusEquipmentPanel').evaluate(node => ({
    hasStyle01: node.classList.contains('style-01'),
    background: getComputedStyle(node).backgroundImage,
    titleHasNestedFrame: node.querySelector('.equipment-panel-title')?.classList.contains('style-01'),
    contentBackground: getComputedStyle(node.querySelector('.equipment-durability-card')).backgroundColor,
    titleBottomBorder: getComputedStyle(node.querySelector('.equipment-panel-title')).borderBottomWidth,
    cardTopBorder: getComputedStyle(node.querySelector('.equipment-durability-card')).borderTopWidth
  }));
  assert.equal(equipmentStyle.hasStyle01, true, 'the full equipment-upgrade panel uses Style 01');
  assert.match(equipmentStyle.background, /linear-gradient/, 'the full equipment-upgrade panel uses the Style 01 wood background');
  assert.equal(equipmentStyle.titleHasNestedFrame, false, 'the equipment title does not create a second nested frame');
  assert.equal(equipmentStyle.contentBackground, 'rgba(0, 0, 0, 0)', 'equipment details inherit the unified Style 01 panel background');
  assert.equal(equipmentStyle.titleBottomBorder, '0px', 'the equipment heading has no extra gold separator');
  assert.equal(equipmentStyle.cardTopBorder, '0px', 'the equipment durability card has no second separator');
  // The map toggle may be clipped by the mobile map viewport; invoke its real DOM handler.
  await page.locator('#worldMapToggle').evaluate(button => button.click());
  await page.waitForFunction(() => document.getElementById('worldMapImage')?.dataset.world === 'light');

  await page.evaluate(() => {
    completedChapters.add(1);
    localStorage.setItem('zeldaTravelerCompletedChapters', JSON.stringify([...completedChapters]));
    window.ZeldaWorldTravel.render();
  });
  // Wait for the asynchronous travel configuration before starting the
  // prerequisite Light World route, otherwise the Dark World diagnostic is never reached.
  await page.waitForFunction(() => !!window.ZeldaWorldTravel?.isReady?.(), { timeout: 15000 });
  await page.locator('[data-map-anchor="Kakariko Village"]').waitFor({ state: 'visible' });
  const villageMapBox = await page.locator('#mapViewport').boundingBox();
  await page.mouse.move(villageMapBox.x + villageMapBox.width * .35, villageMapBox.y + villageMapBox.height * .55);
  await page.mouse.down();
  await page.mouse.move(villageMapBox.x + villageMapBox.width * .95, villageMapBox.y + villageMapBox.height * .55, {steps:12});
  await page.mouse.up();
  await page.waitForTimeout(450);
  await page.locator('[data-map-anchor="Kakariko Village"]').evaluate(el => el.click());
  const villageExplorerText = await page.locator('#mapTravelConfirmation').textContent();
  assert.match(villageExplorerText, /Κατάστημα/, 'the location explorer lists shops at Kakariko');
  assert.match(villageExplorerText, /ΠΡΟΑΙΡΕΤΙΚΕΣ ΑΠΟΣΤΟΛΕΣ/, 'the location explorer groups optional side quests at Kakariko');
  const mapDialogBox = await page.locator('#mapTravelConfirmation').boundingBox();
  assert.ok(Math.abs((mapDialogBox.y + mapDialogBox.height / 2) - 422) < 18, 'the map location dialog is centered in the mobile viewport');
  await page.locator('#mapTravelConfirmation [data-map-travel-cancel]').click();

  await page.locator('[data-map-anchor="Hyrule Castle"]').click();
  assert.equal(await page.locator('#mapTravelConfirmation').isVisible(), true, 'tapping a map region opens the guided location explorer');
  assert.match(await page.locator('#mapTravelConfirmation').textContent(), /Hyrule Castle/);
  await page.locator('#mapTravelConfirmation [data-map-travel-cancel]').click();
  assert.equal((await page.evaluate(() => JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}'))).route ?? null, null, 'NO cancels the route');
  await page.locator('[data-map-anchor="Hyrule Castle"]').click();
  await page.locator('#mapTravelConfirmation [data-map-location-choice][data-type="explore"], #mapTravelConfirmation [data-map-location-choice][data-type="shop"]').first().click();
  assert.equal(await page.locator('#mapTravelConfirmation [data-map-travel-confirm]').isDisabled(), false, 'a location action must be selected before moving');
  await page.locator('#mapTravelConfirmation [data-map-travel-confirm]').click();
  try {
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}').route?.to === 'Hyrule Castle', { timeout: 10000 });
  } catch (error) {
    const diagnostic = await page.evaluate(() => ({
      currentAdventureLocation: typeof currentAdventureLocation === 'undefined' ? 'undefined' : currentAdventureLocation,
      storedCurrentLocation: localStorage.getItem('zeldaTravelerCurrentLocation'),
      worldTravelState: JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}'),
      selectedDestination: document.getElementById('worldTravelDestination')?.value || '',
      destinationUnlocked: window.ZeldaWorldTravel?.isLocationUnlocked?.('Hyrule Castle'),
      dialog: (() => { const node=document.getElementById('mapTravelConfirmation'); return node ? {open:node.open,destination:node.dataset.destination,selectionType:node.dataset.selectionType,selectionId:node.dataset.selectionId} : null; })(),
      description: document.getElementById('worldTravelDescription')?.textContent || ''
    }));
    throw new Error('Hyrule Castle route did not start. Runtime: ' + JSON.stringify(diagnostic) + '; pageErrors: ' + JSON.stringify(pageErrors) + '; consoleErrors: ' + JSON.stringify(consoleErrors) + '; original: ' + error.message);
  }

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.ZeldaWorldTravel?.isReady?.(), { timeout: 15000 });
  // isReady covers config loading; also wait until the runtime state has
  // actually hydrated the persisted route before injecting synthetic activity.
  await page.waitForFunction(() => window.ZeldaAccountSyncState?.isCloudStateReady?.() === true, { timeout: 20000 });
  await page.waitForFunction(() => {
    const stored = JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}');
    const runtime = window.ZeldaWorldTravel?.getState?.();
    if (!runtime) return false;
    return stored.route
      ? runtime.route?.to === stored.route.to
      : runtime.location === stored.location && !runtime.route;
  }, { timeout: 15000 });
  const restored = await page.evaluate(() => JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}'));
  assert.ok(
    restored.route?.to === 'Hyrule Castle' || (restored.location === 'Hyrule Castle' && !restored.route),
    'the selected map route or its completed arrival survives page reload'
  );
  // Keep the browser smoke deterministic and retry while an activity-sync
  // update is busy; a transient concurrent update must not strand the route.
  try {
    await page.waitForFunction(() => {
      const state = JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}');
      Math.random = () => 0.99;
      if (state.route) {
        const date = state.route.startedDate;
        const baseline = Number(state.lastProcessedByDate?.[date] || 0);
        const resetBaseline = Number(zeldaResetBaselineByDate?.[date] || 0);
        const required = Math.max(1, Number(state.route.required) || 1);
        window.ZeldaWorldTravel.updateFromRows([{ activity_date: date, steps: resetBaseline + baseline + required }]);
      }
      const after = JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}');
      const runtime = window.ZeldaWorldTravel?.getState?.();
      return after.location === 'Hyrule Castle' && !after.route && runtime?.location === 'Hyrule Castle' && !runtime.route;
    }, { timeout: 10000 });
  } catch (error) {
    const diagnostic = await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}');
      const date = state.route?.startedDate || '';
      const baseline = Number(state.lastProcessedByDate?.[date] || 0);
      const resetBaseline = Number(zeldaResetBaselineByDate?.[date] || 0);
      let baselineType = "unavailable";
      try { baselineType = typeof zeldaResetBaselineByDate; } catch (error) { baselineType = error.name + ": " + error.message; }
      return { state, apiState: window.ZeldaWorldTravel?.getState?.(), ready: window.ZeldaWorldTravel?.isReady?.(),
        updateFromRows: typeof window.ZeldaWorldTravel?.updateFromRows,
        gameMode: window.ZeldaGameModes?.getMode?.(),
        baselineType, resetBaseline, baseline, required: state.route?.required ?? null,
        validDate: /^\\d{4}-\\d{2}-\\d{2}$/.test(date),
        earnedForSyntheticRow: Math.max(0, resetBaseline + baseline + (Number(state.route?.required) || 0) - resetBaseline) };
    });
    throw new Error('Light World route did not complete after activity-row retries: ' + JSON.stringify(diagnostic) + '; pageErrors=' + JSON.stringify(pageErrors) + '; consoleErrors=' + JSON.stringify(consoleErrors) + '; ' + error.message);
  }
  const lightArrival = await page.evaluate(() => ({ stored: JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}'), runtime: window.ZeldaWorldTravel?.getState?.() }));
  assert.equal(lightArrival.stored.location, 'Hyrule Castle', 'the Light World map route reaches Hyrule Castle: ' + JSON.stringify(lightArrival));
  assert.equal(lightArrival.stored.route ?? null, null, 'the completed Light World route is cleared');
  assert.equal(lightArrival.runtime?.location, 'Hyrule Castle', 'the live travel state agrees with persisted Light World arrival: ' + JSON.stringify(lightArrival));

  await page.evaluate(() => {
    for (const chapter of Array.from({ length: 12 }, (_, index) => index + 1)) completedChapters.add(chapter);
    localStorage.setItem('zeldaTravelerCompletedChapters', JSON.stringify([...completedChapters]));
    // Reaching the Dark World requires the canonical Agahnim story event,
    // not merely a manually advanced chapter counter.
    completedStoryEvents.add('agahnim_first_defeated');
    // Chapter 13's own canonical unlock events are also required before the Turtle Rock pin appears.
    completedStoryEvents.add('quake_medallion_obtained');
    completedStoryEvents.add('ice_rod_obtained');
    localStorage.setItem('zeldaTravelerCompletedStoryEvents', JSON.stringify([...completedStoryEvents]));
    const chapterThirteenIndex = QUESTS.findIndex(quest => Number(quest.chapter) === 13);
    if (chapterThirteenIndex < 0) throw new Error('Chapter 13 is missing from the quest data');
    activeQuestIndex = chapterThirteenIndex;
    Math.random = () => 0.99;
    window.ZeldaWorldTravel.render();
    window.ZeldaTraveler.refreshWorldMap();
  });
  const progressionReminderLater = page.locator('#sideQuestReminderLater');
  if (await progressionReminderLater.isVisible()) await progressionReminderLater.click();
  await page.evaluate(() => window.ZeldaSideQuestReminders?.setState({ nextEligibleAt: new Date(Date.now() + 86400000).toISOString() }));
  await page.locator('.nav-btn[data-tab="map"]').click();
  if (await page.locator('#worldMapImage').getAttribute('data-world') !== 'dark') {
    await page.locator('#worldMapToggle').evaluate(el => el.click());
  }
  await page.waitForFunction(() => document.getElementById('worldMapImage')?.dataset.world === 'dark');
  await page.waitForFunction(() => !!document.querySelector('[data-map-anchor="Turtle Rock"]'));
  assert.equal(await page.locator('[data-map-anchor="Pyramid Shop"]').count(), 1, 'the verified Pyramid Shop anchor appears once its chapter is canonically unlocked');
  const turtleRockPinState = await page.evaluate(() => {
    const anchor = document.querySelector('[data-map-anchor="Turtle Rock"]');
    const card = [...document.querySelectorAll('#worldTravelDestinations [data-world-destination]')]
      .find(node => node.dataset.worldDestination === 'Turtle Rock');
    const rect = anchor?.getBoundingClientRect();
    return {
      anchorFound: !!anchor,
      anchorDisabled: anchor?.disabled ?? null,
      anchorRect: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
      cardFound: !!card,
      cardDisabled: card?.disabled ?? null,
      cardClasses: card?.className ?? null,
      mapWorld: document.getElementById('worldMapImage')?.dataset.world ?? null,
      currentLocation: localStorage.getItem('zeldaTravelerCurrentLocation'),
      travelState: JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}')
    };
  });
  console.log('DARK WORLD TURTLE ROCK PIN STATE', JSON.stringify(turtleRockPinState));
  assert.equal(turtleRockPinState.anchorFound, true, 'the Dark World Turtle Rock pin exists');
  assert.equal(turtleRockPinState.cardFound, true, 'the canonical Turtle Rock destination card exists');
  assert.equal(turtleRockPinState.cardDisabled, false, 'the chapter-13 Turtle Rock destination card is enabled before pin selection');
  const turtleMapBox = await page.locator('#mapViewport').boundingBox();
  await page.mouse.move(turtleMapBox.x + turtleMapBox.width * .8, turtleMapBox.y + turtleMapBox.height * .3);
  await page.mouse.down();
  await page.mouse.move(turtleMapBox.x + turtleMapBox.width * .2, turtleMapBox.y + turtleMapBox.height * .8, {steps:12});
  await page.mouse.up();
  await page.waitForTimeout(450);
  await page.locator('[data-map-anchor="Turtle Rock"]').evaluate(el => el.click());
  await page.waitForFunction(() => document.getElementById('mapTravelConfirmation')?.open === true, { timeout: 1500 }).catch(() => {});
  const turtleRockDialogState = await page.evaluate(() => {
    const dialog = document.getElementById('mapTravelConfirmation');
    return {
      exists: !!dialog,
      open: dialog?.open ?? false,
      display: dialog ? getComputedStyle(dialog).display : null,
      visibility: dialog ? getComputedStyle(dialog).visibility : null,
      rect: dialog ? (() => { const r = dialog.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })() : null
    };
  });
  console.log('DARK WORLD TURTLE ROCK DIALOG STATE', JSON.stringify(turtleRockDialogState));
  assert.equal(turtleRockDialogState.open, true, 'the Dark World map pin opens the location explorer');
  await page.locator('#mapTravelConfirmation [data-map-location-choice][data-type="explore"], #mapTravelConfirmation [data-map-location-choice][data-type="shop"]').first().click();
  await page.locator('#mapTravelConfirmation [data-map-travel-confirm]').click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}').route?.to === 'Turtle Rock');
  try {
    await page.waitForFunction(() => {
      const state = JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}');
      if (state.route) {
        const date = state.route.startedDate;
        const baseline = Number(state.lastProcessedByDate?.[date] || 0);
        const resetBaseline = Number(zeldaResetBaselineByDate?.[date] || 0);
        const required = Math.max(1, Number(state.route.required) || 1);
        window.ZeldaWorldTravel.updateFromRows([{ activity_date: date, steps: resetBaseline + baseline + required }]);
      }
      const after = JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}');
      const runtime = window.ZeldaWorldTravel?.getState?.();
      return after.location === 'Turtle Rock' && !after.route && runtime?.location === 'Turtle Rock' && !runtime.route;
    }, { timeout: 10000 });
  } catch (error) {
    const diagnostic = await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}');
      const date = state.route?.startedDate || '';
      const baseline = Number(state.lastProcessedByDate?.[date] || 0);
      const resetBaseline = Number(zeldaResetBaselineByDate?.[date] || 0);
      return { state, apiState: window.ZeldaWorldTravel?.getState?.(), ready: window.ZeldaWorldTravel?.isReady?.(),
        resetBaseline, baseline, required: state.route?.required ?? null,
        earnedForSyntheticRow: Math.max(0, 2000000 - resetBaseline) };
    });
    throw new Error('Turtle Rock route did not complete after activity-row retries: ' + JSON.stringify(diagnostic) + '; pageErrors=' + JSON.stringify(pageErrors) + '; consoleErrors=' + JSON.stringify(consoleErrors) + '; ' + error.message);
  }
  const darkArrival = await page.evaluate(() => ({ stored: JSON.parse(localStorage.getItem('zeldaTravelerWorldTravelV1') || '{}'), runtime: window.ZeldaWorldTravel?.getState?.() }));
  assert.equal(darkArrival.stored.location, 'Turtle Rock', 'the Dark World map route reaches Turtle Rock: ' + JSON.stringify(darkArrival));
  assert.equal(darkArrival.stored.route ?? null, null, 'the completed Dark World route is cleared');
  assert.equal(darkArrival.runtime?.location, 'Turtle Rock', 'the live travel state agrees with persisted Turtle Rock arrival: ' + JSON.stringify(darkArrival));
  await page.locator('.nav-btn[data-tab="items"]').click();
  const itemsFirstVisitClose = page.locator('.zt-first-visit-close');
  if (await itemsFirstVisitClose.isVisible()) await itemsFirstVisitClose.click();
  await page.waitForFunction(() => document.getElementById('townServicesPanel')?.textContent.includes('Κατάστημα Death Mountain (Dark World)'));
  await page.locator('.nav-btn[data-tab="map"]').click();
  const mapStatus = await page.locator('#mapPositionStatus').textContent();
  const markerHidden = await page.locator('#linkMarker').evaluate(node => node.hidden);
  assert.match(mapStatus, /Turtle Rock/);
  assert.equal(markerHidden, false, 'the map marker follows the selected region anchor');

  // Extra-day rewards that upgrade equipment stay pending until Link owns that item.
  const extraMilestones = await page.evaluate(() => {
    // Emergency backfill rule: rewards may only be granted for the latest
    // seven calendar days. Use yesterday (Europe/Athens), not an old date
    // whose bonuses must now stay ungranted.
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const part = name => parts.find(item => item.type === name)?.value || '00';
    const cursor = new Date(`${part('year')}-${part('month')}-${part('day')}T12:00:00Z`);
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    const date = cursor.toISOString().slice(0, 10);
    const owned = JSON.parse(localStorage.getItem('zeldaTravelerUnlockedItems') || '[]')
      .filter(item => item !== 'Bombs' && item !== 'Bow');
    localStorage.setItem('zeldaTravelerUnlockedItems', JSON.stringify(owned));
    const battle = JSON.parse(localStorage.getItem('zeldaTravelerBattleState') || '{}');
    battle.maxBombs = 10;
    battle.maxArrows = 30;
    localStorage.setItem('zeldaTravelerBattleState', JSON.stringify(battle));
    const counts = [];
    for (const steps of [5500, 6000, 6500, 7000]) {
      window.ZeldaDailyBonus.update(date, steps, 5000);
      counts.push(window.ZeldaDailyBonus.getState()[date].extraStepMilestones.length);
    }
    const pending = JSON.parse(JSON.stringify(window.ZeldaDailyBonus.getState()[date]));
    const battlePending = JSON.parse(localStorage.getItem('zeldaTravelerBattleState') || '{}');
    const waitingCards = document.querySelectorAll('#dailyBonusMilestones .waiting-equipment').length;
    window.ZeldaTraveler.unlockBossItem('Bombs');
    const beforeClaimBombs = JSON.parse(localStorage.getItem('zeldaTravelerBattleState') || '{}').maxBombs;
    window.ZeldaDailyBonus.claimMilestone(date, 1000);
    window.ZeldaDailyBonus.claimMilestone(date, 1000);
    const afterBombs = JSON.parse(localStorage.getItem('zeldaTravelerBattleState') || '{}');
    window.ZeldaTraveler.unlockBossItem('Bow');
    window.ZeldaDailyBonus.claimMilestone(date, 1500);
    window.ZeldaDailyBonus.claimMilestone(date, 2000);
    const afterBow = JSON.parse(localStorage.getItem('zeldaTravelerBattleState') || '{}');
    window.ZeldaDailyBonus.update(date, 7000, 5000);
    return {
      date, counts, pending, battlePending, waitingCards,
      beforeClaimBombs, afterBombs: afterBombs.maxBombs,
      afterBow: afterBow.maxArrows,
      final: JSON.parse(JSON.stringify(window.ZeldaDailyBonus.getState()[date])),
      progress: document.getElementById('dailyBonusExtraProgress')?.textContent,
      cards: document.querySelectorAll('#dailyBonusMilestones .unlocked').length
    };
  });
  assert.deepEqual(extraMilestones.counts, [1, 2, 3, 4], 'each additional 500 steps reaches one milestone');
  assert.deepEqual(extraMilestones.pending.extraStepMilestones, [500, 1000, 1500, 2000]);
  assert.equal(extraMilestones.pending.darkPathStatus, 'resolved', 'the dark path resolves automatically at 500, no press');
  const darkPathPress = await page.evaluate(date => {
    const before = JSON.parse(localStorage.getItem('zeldaTravelerBattleState') || '{}');
    window.ZeldaDailyBonus.enterDarkPath(date);
    const afterFirst = JSON.parse(localStorage.getItem('zeldaTravelerBattleState') || '{}');
    const stateAfterFirst = window.ZeldaDailyBonus.getState()[date];
    window.ZeldaDailyBonus.enterDarkPath(date);
    const afterSecond = JSON.parse(localStorage.getItem('zeldaTravelerBattleState') || '{}');
    return { before, afterFirst, afterSecond, stateAfterFirst,
      resultVisible: !!document.getElementById('dailyRewardDialog')?.open,
      resultText: document.getElementById('dailyRewardText')?.textContent || '',
      cardsAfterPress: document.querySelectorAll('#dailyBonusMilestones .unlocked').length };
  }, extraMilestones.date);
  assert.equal(darkPathPress.stateAfterFirst.darkPathStatus, 'resolved', 'automatic dark path resolves once');
  assert.ok(darkPathPress.stateAfterFirst.darkPathResult, 'the dark path result is recorded');
  assert.deepEqual(darkPathPress.afterSecond, darkPathPress.afterFirst, 're-entering grants no double reward');
  assert.equal(extraMilestones.battlePending.maxBombs, 10, 'bomb capacity does not upgrade before Bombs are in inventory');
  assert.equal(extraMilestones.battlePending.maxArrows, 30, 'arrow capacity does not upgrade before Bow is in inventory');
  assert.equal(extraMilestones.waitingCards, 2, 'bomb and arrow upgrades visibly wait for the required equipment');
  assert.equal(extraMilestones.beforeClaimBombs, 15, 'obtaining Bombs auto-grants the pending +5 capacity');
  assert.equal(extraMilestones.afterBombs, 15, 'auto grant applies +5 bomb capacity exactly once, repeat claim is a no-op');
  assert.equal(extraMilestones.afterBow, 35, 'obtaining Bow applies the pending +5 arrow capacity exactly once');
  assert.deepEqual([...extraMilestones.final.extraStepRewardsApplied].sort((a,b)=>a-b), [500, 1000, 1500, 2000], 'all auto rewards apply once');
  assert.ok(darkPathPress.stateAfterFirst.extraStepRewardsApplied.includes(500), 'automatic entry applies the 500 milestone exactly once');
  assert.equal(extraMilestones.progress, '2.000 / 2.000', 'the extra-step counter caps at 2,000');
  assert.equal(extraMilestones.cards, 4, 'only the 4 boxes, all automatic');
  assert.equal(darkPathPress.resultVisible, false, 'the dark path never interrupts gameplay with a reward popup');
  assert.equal(darkPathPress.resultText, '', 'the result is kept in the Map milestone card instead');

  for (let i = 0; i < 30; i++) { const open = await page.evaluate(() => document.getElementById('dailyRewardDialog')?.open === true); if (!open) break; await page.evaluate(() => document.getElementById('dailyRewardCloseBtn')?.click()); await page.waitForTimeout(150); }
  // Explanatory pop-ups removed: no Navi reminder, no first-visit tour.
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  await page.waitForTimeout(1300);
  assert.equal(await page.locator('#sideQuestReminderOverlay').count(), 0, 'Navi reminder popup removed; guide replaces it');
  assert.equal(await page.locator('.zt-first-visit-overlay').count(), 0, 'first-visit tour removed');
  assert.equal(await page.evaluate(() => typeof window.ZeldaSideQuestReminders), 'undefined', 'reminder controller removed');

  // SPEC §16.4 offline: after the service worker controls the page, a
  // reload with the network off must still open the game from cache.
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, { timeout: 15000 });
  await page.context().setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.ZeldaWorldTravel, { timeout: 15000 });
  await page.waitForFunction(() => !!document.getElementById('storySceneTitle')?.textContent.trim(), { timeout: 15000 });
  const offlineTitle = await page.locator('#storySceneTitle').textContent();
  assert.ok(offlineTitle.trim(), 'the game opens offline from the service-worker cache');
  await page.context().setOffline(false);

  // Desktop viewport: standalone read-only view, five sections in order.
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await mockPlayerCloud(desktop);
  await desktop.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
  await desktop.waitForFunction(() => location.pathname.endsWith('/desktop/'), { timeout: 15000 });
  await desktop.waitForFunction(() => document.getElementById('playerName')?.textContent === 'Test Player', { timeout: 15000 });
  const desktopTabs = await desktop.locator('.side-nav button[data-view]').evaluateAll(nodes => nodes.map(node => node.dataset.view));
  assert.deepEqual(desktopTabs, ['chronicle', 'map', 'items', 'missions', 'travelers', 'settings'], 'desktop keeps all six sections in order');
  assert.equal(await desktop.evaluate(() => !!window.ZeldaWorldTravel), false, 'desktop view does not load playable game modules');
  await desktop.close();

  assert.deepEqual(pageErrors, [], `browser runtime errors: ${pageErrors.join('; ')}`);
  console.log('Browser smoke test: route creation, persistence, completion, shop access and honest map marker all passed.');
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
