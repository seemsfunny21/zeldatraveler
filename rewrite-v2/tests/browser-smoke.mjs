import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {extname,resolve,sep} from "node:path";
import {chromium} from "playwright";

const root=resolve(process.cwd(),"..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".gif":"image/gif"};
const server=createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
  let file=resolve(root,"."+pathname);
  if(!file.startsWith(root+sep)&&file!==root){res.writeHead(403);res.end("Forbidden");return;}
  if(pathname.endsWith("/"))file=resolve(file,"index.html");
  const body=await readFile(file);res.writeHead(200,{"content-type":mime[extname(file)]||"application/octet-stream"});res.end(body);
 }catch{res.writeHead(404);res.end("Not found");}
});
await new Promise(resolveListen=>server.listen(4173,"127.0.0.1",resolveListen));
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:390,height:844}});
 const page=await context.newPage();
 const pageErrors=[];page.on("pageerror",e=>pageErrors.push(e.message));
 await page.goto("http://127.0.0.1:4173/rewrite-v2/",{waitUntil:"networkidle"});
 await page.locator("#intro-splash.hidden").waitFor();
 await page.locator("#view .panel").first().waitFor();
 assert.match(await page.locator("#view").innerText(),/ΕΝΟΤΗΤΑ 1\.1/i);
 await page.locator("[data-intro-close]").click();
 for(const tab of ["map","items","missions","settings"]){
  await page.locator('[data-tab="'+tab+'"]').click();
  if(await page.locator("[data-intro-close]").count())await page.locator("[data-intro-close]").click();
  await page.locator("#view .panel").first().waitFor();
  assert.ok((await page.locator("#view").innerText()).length>20,tab+" view should render");
 }
 await page.locator('[data-tab="settings"]').click();
 if(await page.locator("[data-intro-close]").count())await page.locator("[data-intro-close]").click();
 await page.locator("#test-steps").fill("5000");
 await page.locator("[data-add-test-steps]").click();
 await page.locator('[data-tab="chronicle"]').click();
 if(await page.locator("[data-intro-close]").count())await page.locator("[data-intro-close]").click();
 await page.locator('[data-choice="1"]').click();
 const next=page.locator("[data-complete-section]");
 assert.equal(await next.isEnabled(),true,"first section should unlock after required steps and choice");
 await next.click();
 assert.match(await page.locator("#view").innerText(),/ΕΝΟΤΗΤΑ 1\.2/i);
 const keys=await page.evaluate(()=>Object.keys(localStorage));
 assert.ok(keys.includes("zeldaTravelerRewriteV2:guest"));
 assert.ok(!keys.some(k=>k.startsWith("zeldaTraveler")&&!k.startsWith("zeldaTravelerRewriteV2:")),"V2 must not touch legacy save keys");
 const tokenIsolation=await page.evaluate(async()=>{
 const legacyToken="a".repeat(64);localStorage.setItem("zeldaTravelerPlayerTokenV1",legacyToken);
 const service=await import("/rewrite-v2/src/services/account-service.js");
 const discovered=service.getPlayerToken();await service.cacheCurrentPlayerToken();service.clearPlayerToken();
 const legacyRemains=localStorage.getItem("zeldaTravelerPlayerTokenV1"),v2Token=localStorage.getItem("zeldaTravelerRewriteV2PlayerToken"),logoutMarker=localStorage.getItem("zeldaTravelerRewriteV2LoggedOut"),afterLogout=service.getPlayerToken();
 localStorage.removeItem("zeldaTravelerPlayerTokenV1");localStorage.removeItem("zeldaTravelerRewriteV2LoggedOut");
 return {discovered,legacyRemains,v2Token,logoutMarker,afterLogout};
});
assert.equal(tokenIsolation.discovered,"a".repeat(64));
assert.equal(tokenIsolation.legacyRemains,"a".repeat(64),"V2 logout must preserve the production game token");
assert.equal(tokenIsolation.v2Token,null);
assert.equal(tokenIsolation.logoutMarker,"1");
assert.equal(tokenIsolation.afterLogout,"");
assert.deepEqual(pageErrors,[]);
 await context.close();
}finally{
 await browser.close();
 await new Promise(resolveClose=>server.close(resolveClose));
}
console.log("V2 browser smoke passed: app boot, five tabs, step progression, story choice, local-save isolation.");
