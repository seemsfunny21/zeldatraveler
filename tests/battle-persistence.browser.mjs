import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.gif':'image/gif','.webp':'image/webp','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 const target=path.resolve(root,`.${pathname==='/'?'/index.html':pathname}`);
 if(!target.startsWith(root+path.sep)&&target!==path.join(root,'index.html')){res.writeHead(403).end();return;}
 fs.createReadStream(target).on('error',()=>res.writeHead(404).end('Not found')).pipe(res.writeHead(200,{'content-type':mime[path.extname(target)]||'application/octet-stream'}));
});
let playerCloudState=null,playerCloudVersion=0,failNextCloudSave=false,failAllCloudSaves=false;
async function mockPlayerCloud(page){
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
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,state:playerCloudState,version:playerCloudVersion,updatedAt:null})});return;
  }
  if(body.action==="zeldaPlayerSteps"){
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,days:[]})});return;
  }
  if(body.action==="zeldaSaveGameState"){
   if(failAllCloudSaves||failNextCloudSave){failNextCloudSave=false;await route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"temporary cloud outage"})});return;}
   const expected=Math.max(0,Number(body.expectedVersion)||0);
   if(expected!==playerCloudVersion){await route.fulfill({status:409,contentType:"application/json",body:JSON.stringify({error:"version conflict",state:playerCloudState,version:playerCloudVersion})});return;}
   playerCloudState=body.state;playerCloudVersion++;
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,version:playerCloudVersion})});return;
  }
  await route.continue();
 });
}
async function dismissWelcomeAndGuides(page){
 await page.waitForFunction(()=>window.__ztWelcomeReady===true,{timeout:15000});
 const welcome=page.locator('#welcomeOverlay');
 if(await welcome.isVisible().catch(()=>false)){
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.getElementById('welcomeOverlay')?.hidden===true,{timeout:5000});
 }
 for(let i=0;i<10;i++){
  const guide=page.locator('.zt-first-visit-close').first();
  if(!await guide.isVisible().catch(()=>false))break;
  await guide.press('Enter');
  await page.waitForTimeout(100);
 }
}
async function waitForCloud(predicate,label){
 const deadline=Date.now()+10000;
 while(Date.now()<deadline){
  if(predicate(playerCloudState,playerCloudVersion))return;
  await new Promise(resolve=>setTimeout(resolve,50));
 }
 throw new Error("Timed out waiting for player cloud state: "+label);
}

let browser;
try{
 await new Promise(resolve=>server.listen(4175,'127.0.0.1',resolve));
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await mockPlayerCloud(page);
 const pageErrors=[];
 page.on('pageerror',e=>pageErrors.push(e.message));
 page.on('dialog',dialog=>dialog.accept());
 await page.goto('http://127.0.0.1:4175/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.ZeldaWorldTravel?.isReady?.()&&!document.body.classList.contains('zt-loading'),{timeout:20000});
 await page.waitForFunction(()=>document.getElementById('ztSettingsAccountDialog')?.open===false&&localStorage.getItem('zeldaTravelerCloudPlayerIdV1')==='test-player',{timeout:20000});
 // Preserve first-visit dismissal preferences while clearing game data for the cloud-restore scenario.
 const firstVisitPrefsBefore=await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(key=>[key,localStorage.getItem(key)])));
 await dismissWelcomeAndGuides(page);
 const firstVisitPrefsAfter=await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(key=>[key,localStorage.getItem(key)])));
 const firstVisitPreferenceDelta=Object.fromEntries(Object.entries(firstVisitPrefsAfter).filter(([key,value])=>firstVisitPrefsBefore[key]!==value));
 await waitForCloud(state=>!!state,'initial player cloud restore completed');
 await page.evaluate(()=>{battleState.bombs=3;battleState.hearts=1;unlockedItemNames.add('Bombs');unlockedItemNames.add('Boomerang');});
 const spawned=await page.evaluate(()=>window.ZeldaWorldTravel.spawnDarkPathEncounter());
 assert.equal(spawned,true,'a deterministic light-world travel encounter can be spawned');
 await page.waitForFunction(()=>document.querySelector('#travelEncounterCard')?.open===true,{timeout:5000});
 const bomb=page.locator('#travelBombBtn');
 await bomb.waitFor({state:'visible',timeout:5000});
 assert.deepEqual(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter.selectedItems),['boomerang','bomb'],'unlocked boomerang and available bomb are automatically selected');
 assert.equal(await page.locator('#travelBoomerangBtn').getAttribute('aria-pressed'),'true','boomerang is visibly selected by default');
 assert.ok(await page.locator('#travelBoomerangBtn').evaluate(el=>el.classList.contains('is-selected')),'boomerang selected styling is applied');
 assert.equal(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter.selectedQuantities.bomb),1,'default bomb quantity is the maximum required for this enemy');
 await page.locator('[data-battle-qty="bomb"][data-delta="-1"]').click();
 assert.equal(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter.selectedQuantities.bomb),0,'minus control reserves the bomb for a later encounter');
 await page.locator('[data-battle-qty="bomb"][data-delta="1"]').click();
 assert.equal(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter.selectedQuantities.bomb),1,'plus control restores the selected quantity');
 await waitForCloud(state=>state?.worldTravelState?.pendingEncounter?.selectedItems?.includes('bomb')&&state?.worldTravelState?.pendingEncounter?.selectedItems?.includes('boomerang'),'pending battle and default boomerang uploaded');
 await page.locator('#travelEncounterCloseBtn').click();
 assert.equal(await page.locator('#travelEncounterCard').evaluate(el=>el.open),true,'close control cannot dismiss a pending battle');
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('#travelEncounterCard').evaluate(el=>el.open),true,'Escape cannot dismiss a pending battle');
 const playerToken=await page.evaluate(()=>localStorage.getItem('zeldaTravelerPlayerTokenV1'));
 assert.ok(playerToken,'authenticated player token is persisted for this installation');
 await page.evaluate(({token,preferences})=>{
  localStorage.clear();sessionStorage.clear();
  localStorage.setItem('zeldaTravelerPlayerTokenV1',token);
  Object.entries(preferences).forEach(([key,value])=>localStorage.setItem(key,value));
 },{token:playerToken,preferences:firstVisitPreferenceDelta});
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.ZeldaWorldTravel?.isReady?.()&&!document.body.classList.contains('zt-loading'),{timeout:20000});
 await page.waitForFunction(()=>document.getElementById('ztSettingsAccountDialog')?.open===false&&localStorage.getItem('zeldaTravelerCloudPlayerIdV1')==='test-player',{timeout:20000});
 await dismissWelcomeAndGuides(page);
 await page.waitForFunction(()=>!!window.ZeldaWorldTravel.getState().pendingEncounter&&document.querySelector('#travelEncounterCard')?.open===true,{timeout:10000});
 const restoredBattleLayout=await page.evaluate(()=>{
  const dialog=document.getElementById('travelEncounterCard');
  const rect=dialog?.getBoundingClientRect();
  return {
   parentIsBody:dialog?.parentElement===document.body,
   width:rect?.width||0,
   height:rect?.height||0,
   attackButtonWidth:document.getElementById('travelFightBtn')?.getBoundingClientRect().width||0
  };
 });
 assert.equal(restoredBattleLayout.parentIsBody,true,'pending battle dialog is hosted outside the hidden Map tab');
 assert.ok(restoredBattleLayout.width>0&&restoredBattleLayout.height>0,'restored pending battle dialog has visible geometry');
 assert.ok(restoredBattleLayout.attackButtonWidth>0,'restored attack button has clickable geometry');
 assert.deepEqual(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter.selectedItems),['boomerang','bomb'],'boomerang and selected item are restored from cloud after local storage is cleared');
 assert.ok(playerCloudState?.worldTravelState?.pendingEncounter?.selectedItems?.includes('bomb'),'cloud snapshot retains the selected consumable');
 assert.ok(playerCloudState?.worldTravelState?.pendingEncounter?.selectedItems?.includes('boomerang'),'cloud snapshot retains the default boomerang selection');
 assert.equal(await page.locator('#travelBoomerangBtn').getAttribute('aria-pressed'),'true','boomerang selection survives cloud restore');
 assert.equal(await page.locator('#travelBombBtn').getAttribute('aria-pressed'),'true','selected item button state is restored');
 // Reproduce account-restore timing where another native dialog blocks showModal().
 const blocked=await page.evaluate(()=>{
  const card=document.getElementById('travelEncounterCard');
  card.close();card.hidden=true;
  const blocker=document.createElement('dialog');blocker.id='testRestoreBlockingDialog';
  document.body.appendChild(blocker);blocker.showModal();
  window.ZeldaWorldTravel.render();
  return {visible:!card.hidden,open:card.open};
 });
 assert.equal(blocked.visible,true,'pending battle is unhidden while another native modal is open');
 assert.equal(blocked.open,false,'battle waits rather than competing with the active native modal');
 await page.evaluate(()=>document.getElementById('testRestoreBlockingDialog').close());
 await page.waitForFunction(()=>document.getElementById('travelEncounterCard')?.open===true,{timeout:5000});
 await page.evaluate(()=>document.getElementById('testRestoreBlockingDialog')?.remove());
 assert.equal(await page.evaluate(()=>battleState.bombs),3,'pending encounter does not consume an item before resolution');
 failNextCloudSave=true; // first result save fails; background retry must recover silently
 await page.evaluate(()=>{Math.random=()=>0;});
 await page.locator('#travelFightBtn').click();
 await page.locator('.zt-battle-anim-overlay').click({timeout:750}).catch(()=>{});
 // Attack resolves immediately; the consumable confirmation was removed.
 await page.waitForFunction(()=>window.ZeldaWorldTravel.getState().pendingEncounter?.resolved===true,{timeout:5000});
 assert.equal(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter?.resolved),true,'attack resolves the encounter');
 assert.equal(await page.evaluate(()=>battleState.bombs),2,'selected bomb is thrown before sword in alternating rounds and consumed once');
 await waitForCloud(state=>state?.worldTravelState?.pendingEncounter?.resolved===true&&state?.battleState?.bombs===2,'attack result and thrown bomb uploaded to cloud');
 assert.equal(await page.locator('#travelEncounterContinueBtn').isHidden(),true,'no manual continue control is shown after the result');
 await page.waitForFunction(()=>/^Νίκη - κέρδισες \d+ ρουπίες\. Κλείσιμο σε [123]$/.test(document.querySelector('#travelEncounterResult')?.textContent||''),{timeout:20000});
 await page.waitForFunction(()=>window.ZeldaWorldTravel.getState().pendingEncounter===null&&!document.querySelector('#travelEncounterCard')?.open,{timeout:20000});
 await waitForCloud(state=>state?.worldTravelState?.pendingEncounter===null,'battle completion uploaded before leaving the encounter');
 // Desktop-width main game + persistent cloud failure: the exact reported
 // loop. Countdown must still run 3,2,1, close once, stay closed on reload,
 // and clear in cloud exactly once when saving recovers.
 await page.setViewportSize({width:1000,height:800});
 const rupeesBeforeDesktop=await page.evaluate(()=>battleState.rupees);
 const historyBeforeDesktop=await page.evaluate(()=>worldTravelState.encounterHistory.length);
 assert.equal(await page.evaluate(()=>window.ZeldaWorldTravel.spawnDarkPathEncounter()),true,'desktop-width encounter spawned');
 await page.waitForFunction(()=>document.querySelector('#travelEncounterCard')?.open===true,{timeout:5000});
 await waitForCloud(state=>!!state?.worldTravelState?.pendingEncounter&&state.worldTravelState.pendingEncounter.resolved!==true,'desktop pending battle uploaded');
 // Another device advances the cloud version, then every save fails.
 playerCloudVersion++;
 failAllCloudSaves=true;
 await page.evaluate(()=>{Math.random=()=>0;});
 await page.locator('#travelFightBtn').click();
 await page.locator('.zt-battle-anim-overlay').click({timeout:750}).catch(()=>{});
 await page.waitForFunction(()=>/^Νίκη - κέρδισες \d+ ρουπίες\. Κλείσιμο σε 3$/.test(document.querySelector('#travelEncounterResult')?.textContent||''),{timeout:20000});
 await page.waitForFunction(()=>/^Νίκη - κέρδισες \d+ ρουπίες\. Κλείσιμο σε 2$/.test(document.querySelector('#travelEncounterResult')?.textContent||''),{timeout:5000});
 await page.waitForFunction(()=>!document.querySelector('#travelEncounterCard')?.open,{timeout:20000});
 const desktopAfterClose=await page.evaluate(()=>({rupees:battleState.rupees,history:worldTravelState.encounterHistory.length,pending:window.ZeldaWorldTravel.getState().pendingEncounter&&{resolved:window.ZeldaWorldTravel.getState().pendingEncounter.resolved,acknowledged:window.ZeldaWorldTravel.getState().pendingEncounter.resultAcknowledged,reward:window.ZeldaWorldTravel.getState().pendingEncounter.rewardRupees}}));
 assert.equal(desktopAfterClose.history,historyBeforeDesktop+1,'desktop battle recorded exactly once during save failure');
 assert.ok(desktopAfterClose.rupees>rupeesBeforeDesktop,'desktop reward granted once before cloud recovery');
 assert.equal(desktopAfterClose.pending.acknowledged,true,'desktop result acknowledged after countdown despite cloud failure');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.ZeldaWorldTravel?.isReady?.()&&!document.body.classList.contains('zt-loading'),{timeout:20000});
 await page.waitForFunction(()=>document.getElementById('ztSettingsAccountDialog')?.open===false&&localStorage.getItem('zeldaTravelerCloudPlayerIdV1')==='test-player',{timeout:20000});
 await dismissWelcomeAndGuides(page);
 await page.waitForTimeout(1000);
 assert.equal(await page.locator('#travelEncounterCard').evaluate(el=>el.open),false,'acknowledged desktop battle does not reopen after reload');
 assert.equal(await page.evaluate(()=>battleState.rupees),desktopAfterClose.rupees,'reload does not grant the desktop reward twice');
 assert.equal(await page.evaluate(()=>worldTravelState.encounterHistory.length),desktopAfterClose.history,'reload does not record the desktop battle twice');
 failAllCloudSaves=false;
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await waitForCloud(state=>state?.worldTravelState?.pendingEncounter===null&&state?.battleState?.rupees===desktopAfterClose.rupees,'acknowledged desktop battle clears once after cloud recovery');
 await page.waitForFunction(()=>window.ZeldaWorldTravel.getState().pendingEncounter===null,{timeout:10000});
 const recovery=await page.evaluate(()=>{
  const date=zeldaLocalDate(),rows=[{activity_date:date,steps:9000}];
  worldTravelState.heartRecoveryByDate[date]=0;
  battleState.hearts=3;
  window.ZeldaWorldTravel.processHeartRecovery(rows);
  const whileFull=Number(worldTravelState.heartRecoveryByDate[date]||0);
  battleState.hearts=1;
  window.ZeldaWorldTravel.processHeartRecovery(rows);
  const afterTwo={hearts:battleState.hearts,processed:Number(worldTravelState.heartRecoveryByDate[date]||0)};
  battleState.hearts=2;
  window.ZeldaWorldTravel.processHeartRecovery(rows);
  return {whileFull,afterTwo,afterThree:{hearts:battleState.hearts,processed:Number(worldTravelState.heartRecoveryByDate[date]||0)},dialogOpen:document.getElementById('heartRecoveryDialog')?.open===true};
 });
 assert.equal(recovery.whileFull,0,'heart recovery credits are not consumed while Link has full hearts');
 assert.deepEqual(recovery.afterTwo,{hearts:3,processed:2},'two pending credits restore two missing hearts');
 assert.deepEqual(recovery.afterThree,{hearts:3,processed:3},'another missing heart consumes exactly one more credit');
 // The reminder scheduler is initialized on every viewport. The startup
 // page-error assertion below catches the missing-function regression without
 // resizing this mobile-only game shell into the separate desktop read-only view.
 assert.equal(await page.evaluate(()=>typeof window.ZeldaWorldTravel?.isReady), 'function',
  'travel module remains initialized after the browser reminder scheduler starts');
 for(let i=0;i<4;i++){
  const dialog=page.locator('#heartRecoveryDialog');
  if(await dialog.evaluate(el=>el.open).catch(()=>false)){
   await page.locator('#heartRecoveryCloseBtn').click();
   await page.waitForTimeout(30);
  }
 }
 assert.deepEqual(pageErrors,[],'no uncaught browser errors during encounter lifecycle');
 console.log('BATTLE PERSISTENCE BROWSER TEST OK: boomerang default, consumable selection, cloud restore, heart recovery, attack, continue');
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
