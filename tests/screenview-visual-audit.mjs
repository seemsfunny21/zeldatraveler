// Visual inventory of the Zelda Traveler interface.
// Runs against a mocked player account; never connects to or mutates a real account.
// Screenshots are written under screenview/<device>/...
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = path.join(root, 'screenview');
const port = Number(process.env.PORT || 4175);
const mime = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.gif':'image/gif','.txt':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json' };
const server = http.createServer((req,res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname); }
  catch { res.writeHead(400).end(); return; }
  const requestPath = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
  const target = path.resolve(root, `.${requestPath === '/' ? '/index.html' : requestPath}`);
  if (!target.startsWith(root + path.sep) && target !== path.join(root,'index.html')) { res.writeHead(403).end(); return; }
  const stream = fs.createReadStream(target);
  stream.once('open',() => {
    if (res.destroyed) { stream.destroy(); return; }
    res.writeHead(200,{'content-type':mime[path.extname(target)] || 'application/octet-stream'});
    stream.pipe(res);
  });
  stream.once('error',() => {
    if (res.headersSent) { res.destroy(); return; }
    res.writeHead(404).end();
  });
  res.once('close',() => { if (!res.writableEnded) stream.destroy(); });
});

async function mockPlayerCloud(page) {
  let state = null, version = 0;
  await page.addInitScript(() => {
    localStorage.setItem('zeldaTravelerFreshStartAppliedV1','2026-12-14-account-system-v1');
    localStorage.setItem('zeldaTravelerWelcomeDismissed','1');
    localStorage.setItem('zeldaTravelerPlayerTokenV1','a'.repeat(64));
    // Screenview uses an isolated fixture account with the complete item
    // catalog unlocked so every one of the 44 inventory detail cards can be
    // opened and photographed. This data never reaches a real player account.
    localStorage.setItem('zeldaTravelerUnlockedItems',JSON.stringify([
      "Bow","Silver Arrows","Boomerang","Magical Boomerang","Hookshot","Bombs",
      "Magic Powder","Bottle","Bottle ×2","Fire Rod","Ice Rod","Bombos Medallion",
      "Ether Medallion","Quake Medallion","Bottle 2","Lantern","Lamp","Magic Hammer",
      "Flute","Bug-Catching Net","Book of Mudora","Bottle 3","Shovel","Cane of Somaria",
      "Cane of Byrna","Magic Cape","Magic Mirror","Bottle 4","Pegasus Boots","Power Glove",
      "Titan's Mitt","Zora's Flippers","Moon Pearl","Pendant of Courage","Pendant of Power",
      "Pendant of Wisdom","Crystal 1","Crystal 2","Crystal 3","Crystal 4","Crystal 5",
      "Crystal 6","Crystal 7","Fighter's Sword","Master Sword","Tempered Sword",
      "Golden Sword","Fighter's Shield","Red Shield","Mirror Shield","Green Tunic",
      "Blue Mail","Red Mail","Mushroom","Golden Bee","Good Bee","Bee","Bird's Cage","Super Bomb"
    ]));
    localStorage.setItem('zeldaTravelerBattleState',JSON.stringify({
      hearts:10,maxHearts:10,rupees:999,bombs:10,arrows:30,magicPower:100,
      bottles:4,fairies:2,bees:1,goldenBees:1,heartPieces:3
    }));
  });
  await page.route('**/functions/v1/zelda-account', async route => {
    const request=route.request(); let body={};
    try { body=request.postDataJSON() || {}; } catch {}
    if (body.action === 'zeldaPlayerMe') return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,player:{id:'screenview-player',name:'Screenview Test'}})});
    if (body.action === 'zeldaGetGameState') return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,state,version,updatedAt:null})});
    if (body.action === 'zeldaSaveGameState') {
      const expected=Math.max(0,Number(body.expectedVersion)||0);
      if (expected !== version) return route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({error:'version conflict',state,version})});
      state=body.state; version++;
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,version})});
    }
    if (body.action === 'zeldaPlayerSteps') return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,days:[]})});
    return route.continue();
  });
}

const manifest = [];
const slug = value => String(value || 'screen').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60) || 'screen';
async function runDevice(browser, device, viewport) {
  console.log(`SCREENVIEW START ${device} ${viewport.width}x${viewport.height}`);
  const deviceRoot = path.join(outputRoot,device);
  // Every run starts clean: no stale screenshots or misleading file numbering.
  fs.rmSync(deviceRoot,{recursive:true,force:true});
  fs.mkdirSync(deviceRoot,{recursive:true});
  const context = await browser.newContext({viewport,deviceScaleFactor:1,isMobile:device==='mobile',hasTouch:device==='mobile'});
  const page = await context.newPage();
  const errors=[], consoleErrors=[], failedRequests=[];
  page.on('pageerror',error=>errors.push(error.stack || error.message));
  page.on('console',message=>{if(message.type()==='error') consoleErrors.push(message.text());});
  page.on('requestfailed',request=>failedRequests.push({url:request.url(),error:request.failure()?.errorText || 'request failed'}));
  await mockPlayerCloud(page);
  await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:'domcontentloaded',timeout:30000});
  console.log(`SCREENVIEW ${device}: page loaded`);
  try {
    await page.waitForFunction(()=>!!window.ZeldaWorldTravel && !document.body.classList.contains('zt-loading'),{timeout:20000});
    await page.waitForFunction(()=>localStorage.getItem('zeldaTravelerCloudPlayerIdV1') === 'screenview-player',{timeout:15000});
  } catch(error) {
    const diagnostic=await page.evaluate(()=>({
      title:document.title,
      readyState:document.readyState,
      bodyClass:document.body?.className || '',
      worldTravelType:typeof window.ZeldaWorldTravel,
      loadingOverlay:!!document.querySelector('.zt-loading'),
      playerId:localStorage.getItem('zeldaTravelerCloudPlayerIdV1'),
      scripts:[...document.scripts].map(script=>({src:script.src,loaded:!!script.dataset.loaded})),
      bodyText:(document.body?.innerText || '').slice(0,1200)
    })).catch(e=>({evaluationError:e.message}));
    const debugPath=path.join(deviceRoot,'debug-readiness.png');
    await page.screenshot({path:debugPath,fullPage:false}).catch(()=>{});
    console.error(`SCREENVIEW ${device}: readiness diagnostics ${JSON.stringify({diagnostic,pageErrors:errors,consoleErrors,failedRequests})}`);
    throw new Error(`Screenview ${device} readiness failed: ${error.message}; diagnostic state logged above`);
  }

  const screenshotSequence=new Map();
  async function shot(category,label) {
    const folder=path.join(deviceRoot,slug(category));
    fs.mkdirSync(folder,{recursive:true});
    const sequence=(screenshotSequence.get(category)||0)+1;
    screenshotSequence.set(category,sequence);
    const filename=String(sequence).padStart(3,'0')+'-'+slug(label)+'.png';
    const relative=path.relative(root,path.join(folder,filename)).split(path.sep).join('/');
    await page.screenshot({path:path.join(root,relative),fullPage:false,animations:'disabled'});
    manifest.push({device,category,label,file:relative,viewport});
    console.log(`SCREENVIEW ${device}: ${category}/${label}`);
  }
  async function dismissKnownOverlays() {
    for(let i=0;i<12;i++){
      const close=page.locator('.zt-first-visit-close').first();
      if(await close.isVisible().catch(()=>false)){await close.click().catch(()=>{});continue;}
      const later=page.locator('#sideQuestReminderLater').first();
      if(await later.isVisible().catch(()=>false)){await later.click().catch(()=>{});continue;}
      const reward=page.locator('#dailyRewardCloseBtn').first();
      if(await reward.isVisible().catch(()=>false)){await reward.click().catch(()=>{});continue;}
      break;
    }
  }
  // Apply the fixture through the app's own inventory API only after
  // cloud restore has completed. The earlier localStorage seed is restored
  // over during startup, so it cannot reliably unlock the inventory by itself.
  const fixtureUnlocks=await page.evaluate(()=>{
    const names=[
      "Bow","Silver Arrows","Boomerang","Magical Boomerang","Hookshot","Bombs",
      "Magic Powder","Bottle","Bottle ×2","Fire Rod","Ice Rod","Bombos Medallion",
      "Ether Medallion","Quake Medallion","Bottle 2","Lantern","Lamp","Magic Hammer",
      "Flute","Bug-Catching Net","Book of Mudora","Bottle 3","Shovel","Cane of Somaria",
      "Cane of Byrna","Magic Cape","Magic Mirror","Bottle 4","Pegasus Boots","Power Glove",
      "Titan's Mitt","Zora's Flippers","Moon Pearl","Pendant of Courage","Pendant of Power",
      "Pendant of Wisdom","Crystal 1","Crystal 2","Crystal 3","Crystal 4","Crystal 5",
      "Crystal 6","Crystal 7","Fighter's Sword","Master Sword","Tempered Sword",
      "Golden Sword","Fighter's Shield","Red Shield","Mirror Shield","Green Tunic",
      "Blue Mail","Red Mail","Mushroom","Golden Bee","Good Bee","Bee","Bird's Cage","Super Bomb"
    ];
    return names.map(name=>({name,ok:window.ZeldaTraveler?.unlockItem?.(name)===true}));
  });
  const failedFixtureUnlocks=fixtureUnlocks.filter(item=>!item.ok);
  if(failedFixtureUnlocks.length) throw new Error('Screenview fixture could not unlock inventory tokens: '+JSON.stringify(failedFixtureUnlocks));
  await page.waitForTimeout(30);
  await dismissKnownOverlays();
  await shot('overview','initial-loaded');

  const tabs=['chronicle','map','items','missions','settings'];
  for(const tab of tabs){
    await dismissKnownOverlays();
    const nav=page.locator(`.nav-btn[data-tab="${tab}"]`).first();
    if(!(await nav.count())) continue;
    await nav.click({timeout:2500});
    await page.waitForTimeout(40);
    await shot(tab,'default-view');
    const scrollHeight=await page.evaluate(()=>document.documentElement.scrollHeight);
    const viewportHeight=viewport.height;
    for(let y=viewportHeight;y<scrollHeight;y+=Math.max(300,Math.floor(viewportHeight*0.75))){
      await page.evaluate(top=>window.scrollTo(0,top),y);
      await page.waitForTimeout(30);
      await shot(tab,`scroll-${y}`);
    }
    await page.evaluate(()=>window.scrollTo(0,0));
  }

  // Catalogue every real Chronicle scene from the loaded story book.
  // The test account is advanced only in this isolated browser fixture.
  await page.locator('.nav-btn[data-tab="chronicle"]').click();
  await page.waitForFunction(()=>Array.isArray(STORY_SCENES)&&STORY_SCENES.length>0,{timeout:15000});
  const storyCatalog=await page.evaluate(()=>STORY_SCENES.map(scene=>({
    id:scene.id,chapter:Number(scene.chapter)||0,section:scene.section_number||scene.section_label||scene.id,
    title:scene.title||scene.id,choices:Array.isArray(scene.choices)?scene.choices.length:0,
    boss:!!scene.boss_encounter,chapterEnd:!!scene.chapter_end
  })));
  if(!storyCatalog.length) throw new Error('Screenview could not find any loaded Chronicle scenes.');
  await page.evaluate(()=>{
    for(let chapter=1;chapter<=14;chapter++)completedChapters.add(chapter);
    for(const quest of QUESTS)for(const eventId of quest.unlock_events||[])completedStoryEvents.add(eventId);
    campaignStartDate='2026-11-01';
    for(let day=1;day<=30;day++)zeldaWalkingDates['2026-11-'+String(day).padStart(2,'0')]=true;
    worldTravelState.recovery=null;
    worldTravelState.pendingEncounter=null;
    battleState.defeatedBosses=[];
    battleState.hearts=battleState.maxHearts;
    storyChoiceSelections={};
    zeldaStoryAdvancedByDate={};
    zeldaDeathLostDays={};
  });
  const storyAudit={found:storyCatalog.length,captured:0,choices:0,bossScenes:0,failed:[]};
  for(const scene of storyCatalog){
    try{
      const state=await page.evaluate(({chapter,id})=>{
        const questIndex=QUESTS.findIndex(quest=>Number(quest.chapter)===Number(chapter));
        if(questIndex<0)return null;
        const scenes=STORY_SCENES.filter(item=>Number(item.chapter)===Number(chapter));
        const sceneIndex=scenes.findIndex(item=>item.id===id);
        if(sceneIndex<0)return null;
        activeQuestIndex=questIndex;
        storySceneIndex=sceneIndex;
        storyChoiceSelections={};
        zeldaStoryAdvancedByDate={};
        zeldaDeathLostDays={};
        worldTravelState.recovery=null;
        worldTravelState.pendingEncounter=null;
        const current=scenes[sceneIndex];
        const target=Math.max(0,Number(current.step_target)||5000);
        // Keep chapter-end scenes behind their final gate; show other scenes
        // in the ready-to-choose state so both real choice controls render.
        storySceneSteps=current.chapter_end&&!current.boss_encounter?0:target;
        renderStoryScene();
        return {
          id:current.id,chapter:Number(current.chapter),section:current.section_number||current.section_label||current.id,
          title:current.title||current.id,choices:document.querySelectorAll('#storyChoicesPanel .story-choice-btn').length,
          boss:!!current.boss_encounter,chapterEnd:!!current.chapter_end
        };
      },scene);
      if(!state)throw new Error('Scene data could not be activated');
      await page.waitForTimeout(40);
      await shot('chronicle-scenes','chapter-'+state.chapter+'-'+state.section+'-'+state.title);
      storyAudit.captured++;
      // Boss preparation is short in Chronicle below the story; ΜΑΧΗ opens
      // the horizontal battle card.
      // with the enemy photo. Capture that panel as its own state.
      const bossPreparation=page.locator('#tab-chronicle #bossPanel');
      if(state.boss && await bossPreparation.isVisible().catch(()=>false)){
        await bossPreparation.scrollIntoViewIfNeeded();
        await page.waitForTimeout(25);
        await shot('battle-boss-preparation','chapter-'+state.chapter+'-'+state.section+'-boss-preparation');
        await page.locator('#bossFightBtn').click({timeout:3000}).catch(()=>{});
        await page.waitForTimeout(120);
        const bossCard=page.locator('#bossEncounterPopup');
        if(await bossCard.isVisible().catch(()=>false)){
          await shot('battle-boss-card','chapter-'+state.chapter+'-'+state.section+'-boss-card');
          await page.locator('#bossPopupCloseBtn').click({timeout:3000}).catch(()=>page.keyboard.press('Escape').catch(()=>{}));
          await page.waitForTimeout(40);
        }
      }
      if(state.choices){
        storyAudit.choices++;
        const choiceButtons=page.locator('#storyChoicesPanel .story-choice-btn:visible');
        const choiceCount=Math.min(await choiceButtons.count(),4);
        for(let choiceIndex=0;choiceIndex<choiceCount;choiceIndex++){
          const choice=choiceButtons.nth(choiceIndex);
          const choiceLabel=(await choice.innerText().catch(()=>''))||('choice-'+(choiceIndex+1));
          await choice.click({timeout:1800}).catch(()=>{});
          await page.waitForTimeout(30);
          const confirm=page.locator('#storyChoiceConfirmOverlay');
          if(await confirm.isVisible().catch(()=>false)){
            await shot('story-choice-confirmations','chapter-'+state.chapter+'-'+state.section+'-choice-'+(choiceIndex+1)+'-'+choiceLabel);
            await page.locator('#storyChoiceConfirmCancel').click({timeout:1800}).catch(()=>page.keyboard.press('Escape').catch(()=>{}));
            await page.waitForTimeout(25);
          }
        }
      }
      if(state.boss)storyAudit.bossScenes++;
    }catch(error){storyAudit.failed.push({id:scene.id,error:error.message});}
  }
  manifest.push({device,category:'audit',label:'chronicle-scene-coverage',...storyAudit});
  if(storyAudit.captured!==storyAudit.found||storyAudit.failed.length){
    throw new Error('Screenview Chronicle coverage incomplete: '+JSON.stringify(storyAudit));
  }

  // Capture actual map region explorers and side-quest detail dialogs.
  await page.locator('.nav-btn[data-tab="map"]').click();
  await page.waitForTimeout(40);
  await page.evaluate(()=>window.ZeldaTraveler?.refreshWorldMap?.());
  const worldToggle=page.locator('#worldMapToggle');
  if(await worldToggle.isVisible().catch(()=>false)){
    await worldToggle.click();
    await page.waitForTimeout(40);
    await shot('map-worlds','dark-world');
    await worldToggle.click();
    await page.waitForTimeout(40);
    await shot('map-worlds','light-world');
  }
  const mapAnchors=page.locator('#tab-map [data-map-anchor]:visible');
  const mapAnchorCount=Math.min(await mapAnchors.count(),80);
  const mapAudit={found:mapAnchorCount,captured:0,sideQuests:0,failed:[]};
  for(let i=0;i<mapAnchorCount;i++){
    const anchor=page.locator('#tab-map [data-map-anchor]:visible').nth(i);
    const location=(await anchor.getAttribute('data-map-anchor'))||('location-'+(i+1));
    try{
      await anchor.evaluate(node=>node.click());
      await page.waitForTimeout(30);
      const explorer=page.locator('#mapTravelConfirmation');
      if(await explorer.isVisible().catch(()=>false)){
        await shot('map-locations','location-'+location);
        mapAudit.captured++;
        const sideQuestOptions=explorer.locator('[data-map-location-choice][data-type="sidequest"]');
        const sideCount=Math.min(await sideQuestOptions.count(),12);
        for(let j=0;j<sideCount;j++){
          const option=explorer.locator('[data-map-location-choice][data-type="sidequest"]').nth(j);
          const label=(await option.innerText().catch(()=>''))||('sidequest-'+(j+1));
          await option.click({timeout:1600}).catch(()=>{});
          await page.waitForTimeout(25);
          const detail=page.locator('#mapSideQuestDetail');
          if(await detail.isVisible().catch(()=>false)){
            await shot('map-side-quests',location+'-'+label);
            mapAudit.sideQuests++;
            await detail.locator('[data-sidequest-detail-close]').click({timeout:1600}).catch(()=>{});
            await page.waitForTimeout(20);
          }
        }
        await explorer.locator('[data-map-travel-cancel]').click({timeout:1600}).catch(()=>{});
        await page.waitForTimeout(25);
      }else mapAudit.failed.push({location,reason:'location explorer did not open'});
    }catch(error){mapAudit.failed.push({location,error:error.message});}
  }
  manifest.push({device,category:'audit',label:'map-location-coverage',...mapAudit});

  // Capture every expandable mission group independently.
  await page.locator('.nav-btn[data-tab="missions"]').click();
  await page.waitForTimeout(40);
  const missionDetails=page.locator('#tab-missions details');
  const missionDetailCount=Math.min(await missionDetails.count(),100);
  const missionAudit={found:missionDetailCount,captured:0};
  for(let i=0;i<missionDetailCount;i++){
    const detail=missionDetails.nth(i);
    const label=(await detail.locator('summary').innerText().catch(()=>''))||('mission-group-'+(i+1));
    await detail.evaluate(node=>{
      document.querySelectorAll('#tab-missions details').forEach(item=>{item.open=false;});
      node.open=true;
    });
    await detail.scrollIntoViewIfNeeded().catch(()=>{});
    await page.waitForTimeout(25);
    await shot('missions-expanded','group-'+(i+1)+'-'+label);
    missionAudit.captured++;
  }
  manifest.push({device,category:'audit',label:'mission-expansion-coverage',...missionAudit});

  // Exercise the real road-encounter UI in the isolated mock account:
  // default equipment, quantity adjustment, confirmation, victory and defeat.
  await page.evaluate(()=>{
    battleState.bombs=10; battleState.arrows=30; battleState.magicPower=100;
    battleState.bees=Math.max(1,Number(battleState.bees)||0);
    battleState.goldenBees=Math.max(1,Number(battleState.goldenBees)||0);
    battleState.hearts=battleState.maxHearts;
    for(const item of ['Bombs','Bow','Boomerang','Magic Hammer','Fire Rod','Ice Rod','Golden Bee','Bee'])unlockedItemNames.add(item);
    worldTravelState.pendingEncounter=null;
    Math.random=()=>0;
  });
  const battleAudit={spawned:0,captured:[],failed:[]};
  const captureRoadBattle=async(label,forceLoss=false)=>{
    try{
      await page.evaluate(lose=>{
        battleState.hearts=lose?1:battleState.maxHearts;
        worldTravelState.pendingEncounter=null;
        Math.random=lose?()=>0.999999:()=>0;
      },forceLoss);
      const spawned=await page.evaluate(()=>window.ZeldaWorldTravel?.spawnDarkPathEncounter?.()===true);
      if(!spawned)throw new Error('Could not spawn isolated road encounter');
      // Enemy video plays first; tap-skip it exactly like a player.
      await page.locator('#bossVideoScreen').waitFor({state:'visible',timeout:3000}).then(()=>page.locator('#bossVideoScreen').click()).catch(()=>{});
      await page.locator('#travelEncounterCard').waitFor({state:'visible',timeout:5000});
      await page.waitForTimeout(35);
      await shot('battles',label+'-equipment-default');
      battleAudit.captured.push(label+'-equipment-default');
      const qtyMinus=page.locator('[data-battle-qty][data-delta="-1"]:visible:not([disabled])').first();
      if(await qtyMinus.count() && await qtyMinus.isEnabled()){
        await qtyMinus.click();
        await page.waitForTimeout(25);
        await shot('battles',label+'-quantity-adjusted');
        battleAudit.captured.push(label+'-quantity-adjusted');
      }
      await page.locator('#travelFightBtn').click({timeout:3000});
      await page.locator('.zt-battle-anim-overlay').click({timeout:3000}).catch(()=>{});
      await page.waitForTimeout(30);
      if(await page.locator('#zeldaActionConfirmOverlay').isVisible().catch(()=>false)){
        await shot('battles',label+'-attack-confirmation');
        battleAudit.captured.push(label+'-attack-confirmation');
        await page.locator('#zeldaActionConfirmYes').evaluate(button=>button.click());
      }
      await page.waitForFunction(()=>window.ZeldaWorldTravel?.getState?.().pendingEncounter?.resolved===true,{timeout:6000});
      await page.waitForTimeout(30);
      await shot('battles',label+(forceLoss?'-defeat':'-victory'));
      battleAudit.captured.push(label+(forceLoss?'-defeat':'-victory'));
      await page.waitForFunction(()=>window.ZeldaWorldTravel?.getState?.().pendingEncounter===null,{timeout:20000});
      battleAudit.spawned++;
    }catch(error){
      battleAudit.failed.push({label,error:error.message});
      await page.evaluate(()=>{
        const card=document.getElementById('travelEncounterCard');
        if(card?.open)card.close();
        worldTravelState.pendingEncounter=null;
        window.ZeldaWorldTravel?.render?.();
      }).catch(()=>{});
    }
  };
  await captureRoadBattle('road-battle-win',false);
  await captureRoadBattle('road-battle-loss',true);
  manifest.push({device,category:'audit',label:'road-battle-coverage',...battleAudit});
  if(battleAudit.spawned!==2||battleAudit.failed.length){
    throw new Error('Screenview battle coverage incomplete: '+JSON.stringify(battleAudit));
  }

  // Capture every settings category and its dialog without activating any
  // account, purchase, reset, import/export, Health Connect or gameplay action.
  await page.locator('.nav-btn[data-tab="settings"]').click();
  await page.waitForTimeout(30);
  const tiles=page.locator('#tab-settings [data-settings-open]:visible');
  const tileCount=await tiles.count();
  for(let i=0;i<tileCount;i++){
    const tile=tiles.nth(i);
    const key=await tile.getAttribute('data-settings-open');
    const title=(await tile.innerText().catch(()=>key)) || key;
    await tile.click({timeout:2500});
    await page.waitForTimeout(20);
    const dialog=page.locator('dialog[open]').last();
    const dialogId=await dialog.getAttribute('id').catch(()=>null);
    if(await dialog.count()) await shot('settings',`submenu-${key}-${title}`);
    // Guide categories are navigation-only filters; capture each category
    // without changing persistent game settings.
    if(key==='guide'){
      const categories=page.locator('#ztGuideCategories button:visible');
      const count=Math.min(await categories.count(),30);
      for(let j=0;j<count;j++){
        const button=categories.nth(j);
        const label=(await button.innerText().catch(()=>'')) || `category-${j+1}`;
        await button.click().catch(()=>{});
        await page.waitForTimeout(30);
        await shot('settings',`guide-${label}`);
      }
    }
    if(dialogId){
      await page.locator(`#${dialogId} [data-settings-close]`).first().click({timeout:2500}).catch(async()=>{
        await page.keyboard.press('Escape').catch(()=>{});
      });
      await page.waitForTimeout(30);
    } else {
      await page.keyboard.press('Escape').catch(()=>{});
      await page.waitForTimeout(30);
    }
  }

  // Capture the item detail overlay for each inventory entry where the UI
  // exposes an explicit item-detail trigger. No inventory/equipment is changed.
  await page.locator('.nav-btn[data-tab="items"]').click();
  await page.waitForTimeout(40);
  // The canonical inventory has 44 slots. Some remain locked in a fresh
  // account even after token seeding; the visual audit fixture opens each
  // slot's detail template without changing application source or real saves.
  const itemTriggers=page.locator('#tab-items .inventory-item-card[data-item-key]');
  const itemCount=Math.min(await itemTriggers.count(),150);
  const itemAudit={found:itemCount,captured:[],skipped:[]};
  console.log(`SCREENVIEW ${device}: inspecting all ${itemCount} item detail triggers`);
  for(let i=0;i<itemCount;i++){
    const trigger=itemTriggers.nth(i);
    const label=(await trigger.getAttribute('data-item-key')) || (await trigger.getAttribute('data-item-id')) || (await trigger.getAttribute('data-item-detail')) || (await trigger.innerText().catch(()=>'')) || `item-${i+1}`;
    await trigger.evaluate(node=>{
      node.disabled=false;
      node.classList.add('unlocked');
      node.setAttribute('data-item-id',node.getAttribute('data-item-key')||'');
      node.setAttribute('data-item-description-key',node.getAttribute('data-item-key')||'');
    });
    // Close the previous detail with its actual close control. Escape alone
    // does not dismiss this custom (non-native) overlay.
    const closeDetail=async()=>{
      const close=page.locator('#itemDetailClose');
      if(await close.isVisible().catch(()=>false)) await close.click({force:true}).catch(()=>{});
      await page.locator('#itemDetailOverlay').evaluate(node=>{node.hidden=true;node.setAttribute('aria-hidden','true');}).catch(()=>{});
      await page.waitForTimeout(20);
    };
    await closeDetail();
    await trigger.scrollIntoViewIfNeeded().catch(()=>{});
    await trigger.click({timeout:2500,force:true}).catch(async()=>{
      await trigger.evaluate(node=>node.click()).catch(()=>{});
    });
    await page.waitForTimeout(40);
    const overlay=page.locator('#itemDetailOverlay');
    if(await overlay.isVisible().catch(()=>false)){
      await shot('item-details',`item-detail-${label}`);
      itemAudit.captured.push(String(label));
      await closeDetail();
    } else {
      itemAudit.skipped.push({label:String(label),reason:'detail overlay did not open'});
    }
  }
  manifest.push({device,category:'audit',label:'item-detail-coverage',...itemAudit});
  console.log(`SCREENVIEW ${device}: item details captured ${itemAudit.captured.length}/${itemAudit.found}; skipped ${itemAudit.skipped.length}`);
  if(itemAudit.found!==44 || itemAudit.captured.length!==44){
    throw new Error(`Screenview inventory coverage incomplete: expected all 44 item details, found ${itemAudit.found} triggers and captured ${itemAudit.captured.length}; skipped: ${JSON.stringify(itemAudit.skipped)}`);
  }


  // Inventory every native dialog declared by the application, including
  // battle, boss, account, reward, recovery, traveler and settings dialogs.
  // Opening the dialog shell is read-only: no action button is activated.
  const dialogIds = [
    'travelEncounterCard','ztSettingsStepsDialog','ztSettingsStepFormulaDialog',
    'ztSettingsTravelersDialog','ztSettingsAdminDialog','ztSettingsGuideDialog',
    'ztTravelerProfileDialog','ztSettingsBattleHistoryDialog','ztSettingsAccountDialog',
    'zeldaRegisterWizard','ztSettingsDifficultyDialog','ztSettingsSaveDialog',
    'ztSettingsReadingDialog','zeldaActionConfirmOverlay','dailyRewardDialog',
    'heartRecoveryDialog','bossEncounterPopup'
  ];
  for (const id of dialogIds) {
    const dialog = page.locator('#' + id).first();
    if (!(await dialog.count())) continue;
    const wasOpen = await dialog.evaluate(node => node.open).catch(() => false);
    if (wasOpen) await dialog.evaluate(node => node.close()).catch(() => {});
    await dialog.evaluate(node => {
      if (node.parentElement !== document.body) document.body.appendChild(node);
      if (typeof node.showModal === 'function') node.showModal();
      else node.setAttribute('open','');
    }).catch(() => {});
    await page.waitForTimeout(30);
    if (await dialog.isVisible().catch(() => false)) await shot('dialogs', 'dialog-' + id);
    await dialog.evaluate(node => {
      if (node.open && typeof node.close === 'function') node.close();
      else node.removeAttribute('open');
    }).catch(() => {});
  }

  // Discover every non-native dialog/overlay template in the live DOM,
  // not just a manually maintained list of IDs. Restore exact visibility
  // attributes after each capture; never activate its action buttons.
  const overlayNodes=page.locator('[role="dialog"][id]:not(dialog), [aria-modal="true"][id]:not(dialog), .modal[id], .overlay[id]');
  const overlayCount=Math.min(await overlayNodes.count(),100);
  const overlayAudit={found:overlayCount,captured:[]};
  for(let i=0;i<overlayCount;i++){
    const overlay=overlayNodes.nth(i);
    const id=await overlay.getAttribute('id') || `overlay-${i+1}`;
    const previous=await overlay.evaluate(node=>({
      hidden:node.hidden,display:node.style.display,visibility:node.style.visibility,
      opacity:node.style.opacity,pointerEvents:node.style.pointerEvents,
      ariaHidden:node.getAttribute('aria-hidden'),className:node.className
    }));
    await overlay.evaluate(node=>{
      node.hidden=false;node.style.display='block';node.style.visibility='visible';
      node.style.opacity='1';node.style.pointerEvents='auto';node.setAttribute('aria-hidden','false');
    }).catch(()=>{});
    await page.waitForTimeout(30);
    if(await overlay.isVisible().catch(()=>false)){
      await shot('overlays','overlay-'+id);
      overlayAudit.captured.push(id);
    }
    await overlay.evaluate((node,old)=>{
      node.hidden=old.hidden;node.style.display=old.display;node.style.visibility=old.visibility;
      node.style.opacity=old.opacity;node.style.pointerEvents=old.pointerEvents;
      if(old.ariaHidden===null)node.removeAttribute('aria-hidden');else node.setAttribute('aria-hidden',old.ariaHidden);
    },previous).catch(()=>{});
  }
  manifest.push({device,category:'audit',label:'overlay-template-coverage',...overlayAudit});

  // Expand read-only accordions and disclosure controls throughout the
  // mobile UI (e.g. quest/guide sections), capturing each expanded state.
  const disclosure=page.locator('button[aria-expanded="false"]:visible, [role="button"][aria-expanded="false"]:visible');
  const disclosureCount=Math.min(await disclosure.count(),80);
  const disclosureAudit={found:disclosureCount,captured:[]};
  for(let i=0;i<disclosureCount;i++){
    const control=disclosure.nth(i);
    const label=(await control.getAttribute('aria-controls')) || (await control.innerText().catch(()=>'')) || `disclosure-${i+1}`;
    const disabled=await control.isDisabled().catch(()=>true);
    if(disabled) continue;
    await control.scrollIntoViewIfNeeded().catch(()=>{});
    await control.click({timeout:1200}).catch(()=>{});
    await page.waitForTimeout(30);
    const expanded=await control.getAttribute('aria-expanded').catch(()=>null);
    if(expanded==='true'){
      await shot('expanded-sections',`expanded-${label}`);
      disclosureAudit.captured.push(String(label));
    }
  }
  manifest.push({device,category:'audit',label:'disclosure-coverage',...disclosureAudit});

  // Record page-level errors as an audit note; errors do not get hidden.
  if(errors.length) manifest.push({device,category:'audit',label:'page-errors',errors});
  await context.close();
}

try {
  console.log('SCREENVIEW: starting local server');
  await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try {
    await runDevice(browser,'mobile',{width:390,height:844});
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(outputRoot,'manifest.json'),JSON.stringify({generatedAt:new Date().toISOString(),device:'mobile',viewport:{width:390,height:844},coverage:{device:'mobile-only',tabs:['chronicle','map','items','missions','settings'],settingsSubmenus:true,guideCategories:true,chronicleScenes:'all loaded story-book scenes and available choice confirmations',mapLocations:'all discovered location explorers and side-quest details',missionGroups:'all expandable mission groups',roadBattles:'real isolated encounter victory and defeat flows',itemDetails:'all 44 canonical inventory slots',nativeDialogs:'all declared dialog IDs',overlayTemplates:'all discovered role=dialog/modal/overlay nodes',expandedSections:'all discovered aria-expanded controls',scrollStates:true,auditRecords:true},screenshots:manifest},null,2)+'\n');
  console.log(`SCREENVIEW COMPLETE: ${manifest.filter(item=>item.file).length} mobile screenshots; ${manifest.filter(item=>item.errors).length} page-error reports.`);
} finally { await new Promise(resolve=>server.close(resolve)); }
