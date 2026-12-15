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
 const target=path.resolve(root,`. ${pathname==='/'?'/index.html':pathname}`.replace(/^\. /,''));
 if(!target.startsWith(root+path.sep)&&target!==path.join(root,'index.html')){res.writeHead(403).end();return;}
 fs.createReadStream(target).on('error',()=>res.writeHead(404).end('Not found')).pipe(res.writeHead(200,{'content-type':mime[path.extname(target)]||'application/octet-stream'}));
});
let browser;
try{
 await new Promise(resolve=>server.listen(4175,'127.0.0.1',resolve));
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const pageErrors=[];
 page.on('pageerror',e=>pageErrors.push(e.message));
 await page.goto('http://127.0.0.1:4175/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.ZeldaWorldTravel?.isReady?.()&&!document.body.classList.contains('zt-loading'),{timeout:20000});
 const welcome=page.locator('#welcomeDontShowAgain');
 if(await welcome.isVisible().catch(()=>false))await welcome.check();
 const guide=page.locator('.zt-first-visit-close');
 if(await guide.isVisible().catch(()=>false))await guide.click();
 const spawned=await page.evaluate(()=>window.ZeldaWorldTravel.spawnDarkPathEncounter());
 assert.equal(spawned,true,'a deterministic light-world travel encounter can be spawned');
 await page.waitForFunction(()=>document.querySelector('#travelEncounterCard')?.open===true,{timeout:5000});
 await page.evaluate(()=>{battleState.bombs=3;unlockedItemNames.add('Bombs');window.ZeldaWorldTravel.render();});
 const bomb=page.locator('#travelBombBtn');
 await bomb.waitFor({state:'visible',timeout:5000});
 await bomb.click();
 assert.deepEqual(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter.selectedItems),['bomb'],'selected bomb is stored in pending encounter');
 await page.locator('#travelEncounterCloseBtn').click();
 assert.equal(await page.locator('#travelEncounterCard').evaluate(el=>el.open),true,'close control cannot dismiss a pending battle');
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('#travelEncounterCard').evaluate(el=>el.open),true,'Escape cannot dismiss a pending battle');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.ZeldaWorldTravel?.isReady?.()&&!document.body.classList.contains('zt-loading'),{timeout:20000});
 await page.waitForFunction(()=>!!window.ZeldaWorldTravel.getState().pendingEncounter&&document.querySelector('#travelEncounterCard')?.open===true,{timeout:10000});
 assert.deepEqual(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter.selectedItems),['bomb'],'selected item survives a full reload');
 assert.equal(await page.locator('#travelBombBtn').getAttribute('aria-pressed'),'true','selected item button state is restored');
 assert.equal(await page.evaluate(()=>battleState.bombs),3,'pending encounter does not consume an item before resolution');
 await page.locator('#travelRetreatBtn').click();
 assert.equal(await page.evaluate(()=>window.ZeldaWorldTravel.getState().pendingEncounter.resolved),true,'retreat resolves the encounter');
 assert.equal(await page.evaluate(()=>battleState.bombs),3,'retreat does not consume selected consumables');
 await page.locator('#travelEncounterContinueBtn').click();
 await page.waitForFunction(()=>window.ZeldaWorldTravel.getState().pendingEncounter===null&&!document.querySelector('#travelEncounterCard')?.open,{timeout:5000});
 assert.deepEqual(pageErrors,[],'no uncaught browser errors during encounter lifecycle');
 console.log('BATTLE PERSISTENCE BROWSER TEST OK: spawn, item selection, close, Escape, reload, restore, retreat, continue');
}finally{
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
