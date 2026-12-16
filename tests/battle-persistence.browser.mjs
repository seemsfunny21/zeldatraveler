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
let playerCloudState=null,playerCloudVersion=0;
async function mockPlayerCloud(page){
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
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,state:playerCloudState,version:playerCloudVersion,updatedAt:null})});return;
  }
  if(body.action==="zeldaPlayerSteps"){
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,days:[]})});return;
  }
  if(body.action==="zeldaSaveGameState"){
   const expected=Math.max(0,Number(body.expectedVersion)||0);
   if(expected!==playerCloudVersion){await route.fulfill({status:409,contentType:"application/json",body:JSON.stringify({error:"version conflict",state:playerCloudState,version:playerCloudVersion})});return;}
   playerCloudState=body.state;playerCloudVersion++;
   await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,version:playerCloudVersion})});return;
  }
  await route.continue();
 });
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
  async function clickGuideWithDiagnostics(locator,label){
    if(!await locator.isVisible().catch(()=>false))return;
    const hit=await page.evaluate(()=>{
      const button=document.querySelector('.zt-first-visit-close');
      const overlay=document.querySelector('.zt-first-visit-overlay');
      const card=document.querySelector('.zt-first-visit-card');
      const rect=button?.getBoundingClientRect();
      const x=rect?rect.left+rect.width/2:0,y=rect?rect.top+rect.height/2:0;
      const style=el=>el?{tag:el.tagName,id:el.id,className:typeof el.className==='string'?el.className:'',pointerEvents:getComputedStyle(el).pointerEvents,zIndex:getComputedStyle(el).zIndex,position:getComputedStyle(el).position,display:getComputedStyle(el).display,visibility:getComputedStyle(el).visibility,rect:(()=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}})()}:null;
      return {viewport:{width:innerWidth,height:innerHeight},scroll:{x:scrollX,y:scrollY},bodyClass:document.body.className,button:style(button),overlay:style(overlay),card:style(card),top:style(document.elementFromPoint(x,y)),stack:document.elementsFromPoint(x,y).slice(0,8).map(style),dialogs:[...document.querySelectorAll("dialog[open]")].map(style)};
    });
    console.log('FIRST_VISIT_GUIDE_HIT_TEST '+label+' '+JSON.stringify(hit));
    await locator.click();
  }
 page.on('pageerror',e=>pageErrors.push(e.message));
 page.on('dialog',dialog=>dialog.accept());
 await page.goto('http://127.0.0.1:4175/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.ZeldaWorldTravel?.isReady?.()&&!document.body.classList.contains('zt-loading'),{timeout:20000});
 await page.waitForFunction(()=>document.getElementById('ztSettingsAccountDialog')?.open===false&&localStorage.getItem('zeldaTravelerCloudPlayerIdV1')==='test-player',{timeout:20000});
 const welcome=page.locator('#welcomeDontShowAgain');
 if(await welcome.isVisible().catch(()=>false))await welcome.check();
 const guide=page.locator('.zt-first-visit-close');
 await clickGuideWithDiagnostics(guide,'initial');
 await waitForCloud(state=>!!state,'initial player cloud restore completed');
 const spawned=await page.evaluate(()=>window.ZeldaWorldTravel.spawnDarkPathEncounter());
 assert.equal(spawned,true,'a deterministic light-world travel encounter can be spawned');
 await page.waitForFunction(()=>document.querySelector('#travelEncounterCard')?.open===true,{timeout:5000});
 await page.evaluate(()=>{battleState.bombs=3;unlockedItemNames.add('Bombs');window.ZeldaWorldTravel.render();});
 const bomb=page.locator('#travelBombBtn');
 await bomb.waitFor({state:'visible',timeout:5000});
 await bomb.click();
 assert.deepEqual(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter.selectedItems),['bomb'],'selected bomb is stored in pending encounter');
 await waitForCloud(state=>state?.worldTravelState?.pendingEncounter?.selectedItems?.includes('bomb'),'pending battle and selected item uploaded');
 await page.locator('#travelEncounterCloseBtn').click();
 assert.equal(await page.locator('#travelEncounterCard').evaluate(el=>el.open),true,'close control cannot dismiss a pending battle');
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('#travelEncounterCard').evaluate(el=>el.open),true,'Escape cannot dismiss a pending battle');
 const playerToken=await page.evaluate(()=>localStorage.getItem('zeldaTravelerPlayerTokenV1'));
 assert.ok(playerToken,'authenticated player token is persisted for this installation');
 await page.evaluate(token=>{localStorage.clear();sessionStorage.clear();localStorage.setItem('zeldaTravelerPlayerTokenV1',token);localStorage.setItem('zeldaTravelerWelcomeDismissed','1');},playerToken);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.ZeldaWorldTravel?.isReady?.()&&!document.body.classList.contains('zt-loading'),{timeout:20000});
 await page.waitForFunction(()=>document.getElementById('ztSettingsAccountDialog')?.open===false&&localStorage.getItem('zeldaTravelerCloudPlayerIdV1')==='test-player',{timeout:20000});
 const welcomeAfterReload=page.locator('#welcomeDontShowAgain');
 if(await welcomeAfterReload.isVisible().catch(()=>false))await welcomeAfterReload.check();
 const guideAfterReload=page.locator('.zt-first-visit-close');
 await clickGuideWithDiagnostics(guideAfterReload,'after-reload');
 await page.waitForFunction(()=>!!window.ZeldaWorldTravel.getState().pendingEncounter&&document.querySelector('#travelEncounterCard')?.open===true,{timeout:10000});
 assert.deepEqual(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter.selectedItems),['bomb'],'selected item is restored from cloud after local storage is cleared');
 assert.ok(playerCloudState?.worldTravelState?.pendingEncounter?.selectedItems?.includes('bomb'),'cloud snapshot retains the selected battle item');
 assert.equal(await page.locator('#travelBombBtn').getAttribute('aria-pressed'),'true','selected item button state is restored');
 assert.equal(await page.evaluate(()=>battleState.bombs),3,'pending encounter does not consume an item before resolution');
 await page.evaluate(()=>{Math.random=()=>0;});
 await page.locator('#travelFightBtn').click();
 assert.equal(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter.resolved),true,'attack resolves the encounter');
 assert.equal(await page.evaluate(()=>battleState.bombs),2,'the selected bomb is consumed exactly once on attack');
 await waitForCloud(state=>state?.worldTravelState?.pendingEncounter?.resolved===true&&state?.battleState?.bombs===2,'attack result and consumed item uploaded to cloud');
 await page.waitForFunction(()=>document.querySelector('#travelEncounterContinueBtn')?.disabled===false,{timeout:5000});
 await page.locator('#travelEncounterContinueBtn').click();
 await page.waitForFunction(()=>window.ZeldaWorldTravel.getState().pendingEncounter===null&&!document.querySelector('#travelEncounterCard')?.open,{timeout:5000});
 await waitForCloud(state=>state?.worldTravelState?.pendingEncounter===null,'battle completion uploaded before leaving the encounter');
 assert.deepEqual(pageErrors,[],'no uncaught browser errors during encounter lifecycle');
 console.log('BATTLE PERSISTENCE BROWSER TEST OK: spawn, item selection, close, Escape, player cloud restore, attack, continue');
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
