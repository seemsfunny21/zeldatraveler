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

  async function shot(category,label) {
    const folder=path.join(deviceRoot,slug(category));
    fs.mkdirSync(folder,{recursive:true});
    const filename=`${String(fs.readdirSync(folder).length+1).padStart(3,'0')}-${slug(label)}.png`;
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
  await dismissKnownOverlays();
  await shot('overview','initial-loaded');

  const tabs=['chronicle','map','items','missions','settings'];
  for(const tab of tabs){
    await dismissKnownOverlays();
    const nav=page.locator(`.nav-btn[data-tab="${tab}"]`).first();
    if(!(await nav.count())) continue;
    await nav.click({timeout:2500});
    await page.waitForTimeout(180);
    await shot(tab,'default-view');
    const scrollHeight=await page.evaluate(()=>document.documentElement.scrollHeight);
    const viewportHeight=viewport.height;
    for(let y=viewportHeight;y<scrollHeight;y+=Math.max(300,Math.floor(viewportHeight*0.75))){
      await page.evaluate(top=>window.scrollTo(0,top),y);
      await page.waitForTimeout(100);
      await shot(tab,`scroll-${y}`);
    }
    await page.evaluate(()=>window.scrollTo(0,0));
  }

  // Capture every settings category and its dialog without activating any
  // account, purchase, reset, import/export, Health Connect or gameplay action.
  await page.locator('.nav-btn[data-tab="settings"]').click();
  await page.waitForTimeout(100);
  const tiles=page.locator('#tab-settings [data-settings-open]:visible');
  const tileCount=await tiles.count();
  for(let i=0;i<tileCount;i++){
    const tile=tiles.nth(i);
    const key=await tile.getAttribute('data-settings-open');
    const title=(await tile.innerText().catch(()=>key)) || key;
    await tile.click({timeout:2500});
    await page.waitForTimeout(220);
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
        await page.waitForTimeout(100);
        await shot('settings',`guide-${label}`);
      }
    }
    if(dialogId){
      await page.locator(`#${dialogId} [data-settings-close]`).first().click({timeout:2500}).catch(async()=>{
        await page.keyboard.press('Escape').catch(()=>{});
      });
      await page.waitForTimeout(100);
    } else {
      await page.keyboard.press('Escape').catch(()=>{});
      await page.waitForTimeout(100);
    }
  }

  // Capture the item detail overlay for each inventory entry where the UI
  // exposes an explicit item-detail trigger. No inventory/equipment is changed.
  await page.locator('.nav-btn[data-tab="items"]').click();
  await page.waitForTimeout(150);
  const itemTriggers=page.locator('#tab-items [data-item-id], #tab-items [data-item-detail], #tab-items .inventory-item-card');
  const itemCount=Math.min(await itemTriggers.count(),100);
  console.log(`SCREENVIEW ${device}: inspecting ${itemCount} item detail triggers`);
  for(let i=0;i<itemCount;i++){
    const trigger=itemTriggers.nth(i);
    const label=(await trigger.getAttribute('data-item-id')) || (await trigger.innerText().catch(()=>'')) || `item-${i+1}`;
    await trigger.click({timeout:1500}).catch(()=>{});
    await page.waitForTimeout(100);
    const overlay=page.locator('#itemDetailOverlay:visible');
    if(await overlay.count()){
      await shot('popups',`item-detail-${label}`);
      await page.keyboard.press('Escape').catch(()=>{});
      await page.waitForTimeout(80);
    }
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
    await page.waitForTimeout(100);
    if (await dialog.isVisible().catch(() => false)) await shot('dialogs', 'dialog-' + id);
    await dialog.evaluate(node => {
      if (node.open && typeof node.close === 'function') node.close();
      else node.removeAttribute('open');
    }).catch(() => {});
  }

  // Capture non-native overlay templates as separate states, then restore
  // their original visibility without changing game state.
  for (const id of ['storyChoiceConfirmOverlay','zeldaActionConfirmOverlay','itemDetailOverlay']) {
    const overlay = page.locator('#' + id).first();
    if (!(await overlay.count())) continue;
    const previous = await overlay.evaluate(node => ({
      hidden: node.hidden, display: node.style.display,
      visibility: node.style.visibility, ariaHidden: node.getAttribute('aria-hidden')
    }));
    await overlay.evaluate(node => {
      node.hidden = false; node.style.display = 'block';
      node.style.visibility = 'visible'; node.setAttribute('aria-hidden','false');
    });
    await page.waitForTimeout(80);
    if (await overlay.isVisible().catch(() => false)) await shot('overlays', 'overlay-' + id);
    await overlay.evaluate((node, old) => {
      node.hidden = old.hidden; node.style.display = old.display;
      node.style.visibility = old.visibility;
      if (old.ariaHidden === null) node.removeAttribute('aria-hidden');
      else node.setAttribute('aria-hidden',old.ariaHidden);
    }, previous).catch(() => {});
  }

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
  fs.writeFileSync(path.join(outputRoot,'manifest.json'),JSON.stringify({generatedAt:new Date().toISOString(),device:'mobile',viewport:{width:390,height:844},coverage:{tabs:['chronicle','map','items','missions','settings'],settingsSubmenus:true,itemDetails:true,nativeDialogs:true,overlayTemplates:true,scrollStates:true},screenshots:manifest},null,2)+'\\n');
  console.log(`SCREENVIEW COMPLETE: ${manifest.filter(item=>item.file).length} mobile screenshots; ${manifest.filter(item=>item.errors).length} page-error reports.`);
} finally { await new Promise(resolve=>server.close(resolve)); }
