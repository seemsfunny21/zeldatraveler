import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=Number(process.env.PORT||4176);
const maxActions=Math.max(20,Math.min(5000,Number(process.env.LINK_MAX_ACTIONS)||1200));
// QA-only accelerated calendar: every runner decision advances one synthetic day.
// Short UI settle windows let the isolated campaign run in minutes without
// changing production daily limits, rewards, or real player data.
const settleMs=Math.max(0,Math.min(250,Number(process.env.LINK_SETTLE_MS??100)));
const settle=page=>page.waitForTimeout(settleMs);
const out=path.resolve(process.env.LINK_ARTIFACT_DIR||'artifacts/autonomous-link');
fs.mkdirSync(path.join(out,'screenshots'),{recursive:true});
const runId='link-'+new Date().toISOString().replace(/[:.]/g,'-');
const logPath=path.join(out,runId+'.jsonl');
const summaryPath=path.join(out,runId+'-summary.json');
let seq=0,cloudState=null,cloudVersion=0,browser,pageRef=null;
const syntheticByDate=new Map();
const syntheticAuditByDate=new Map();
const events=[];
const write=(type,data={})=>{
 const event={runId,seq:++seq,at:new Date().toISOString(),type,...data};
 events.push(event);fs.appendFileSync(logPath,JSON.stringify(event)+'\n');
};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.gif':'image/gif','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 const target=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!target.startsWith(root+path.sep)&&target!==path.join(root,'index.html')){res.writeHead(403).end();return;}
 fs.createReadStream(target).on('error',()=>res.writeHead(404).end('Not found')).pipe(res.writeHead(200,{'content-type':mime[path.extname(target)]||'application/octet-stream'}));
});
const pageErrors=[],consoleErrors=[],failedRequests=[];
let lastActionKind='';
const dateOffset=(days)=>{const d=new Date();d.setDate(d.getDate()-days);return d.toISOString().slice(0,10);};
const qaCampaignStartDate=dateOffset(0);
// Synthetic activity history exists only inside this intercepted QA browser context.
// It never reaches Health Connect, Activity APK, or the real Supabase project.
// One synthetic row per virtual day: current adaptive goal plus the 2,000-step bonus ceiling.
async function exposeQaDayAdvance(page){
 return page.evaluate(()=>{
  window.__linkQaAdvanceDay=()=>{
   const current=zeldaLocalDate();
   const consumedByStory=zeldaStoryAdvancedByDate&&zeldaStoryAdvancedByDate[current]===true;
   const consumedByDeath=zeldaDeathLostDays&&zeldaDeathLostDays[current]===true;
   const consumedBySideQuest=zeldaSideQuestOnlyDates&&zeldaSideQuestOnlyDates[current]===true;
   const consumed=!!(consumedByStory||consumedByDeath||consumedBySideQuest);
   if(!consumed)return{advanced:false,date:current,offset:Number(localStorage.getItem('__linkQaDayOffset')||0),reason:'current-day-not-consumed'};
   const next=Math.max(0,Number(localStorage.getItem('__linkQaDayOffset'))||0)+1;
   localStorage.setItem('__linkQaDayOffset',String(next));
   return{advanced:true,date:zeldaLocalDate(),previousDate:current,offset:next,reason:consumedByStory?'story-advanced':consumedByDeath?'death-day-lost':'sidequest-only-day'};
  };
  return{currentDate:zeldaLocalDate(),campaignStartDate:localStorage.getItem('zeldaTravelerCampaignStartDate'),offset:Number(localStorage.getItem('__linkQaDayOffset')||0),hasAdvanceHook:typeof window.__linkQaAdvanceDay==='function'};
 });
}
async function instrument(page){
 page.on('pageerror',e=>{pageErrors.push(e.message);write('pageerror',{message:e.message});});
 page.on('console',m=>{if(m.type()==='error'){consoleErrors.push(m.text());write('console-error',{message:m.text()});}});
 page.on('requestfailed',r=>{failedRequests.push({url:r.url(),error:r.failure()?.errorText});write('request-failed',{url:r.url(),error:r.failure()?.errorText});});
 
 await page.addInitScript(startDate=>{
  localStorage.setItem('zeldaTravelerFreshStartAppliedV1','2026-12-14-account-system-v1');
  localStorage.setItem('zeldaTravelerPlayerTokenV1','a'.repeat(64));
  // The isolated QA player starts today. The calendar advances only when normal
   // gameplay consumes a date; there is no minimum-day campaign gate.
  localStorage.setItem('zeldaTravelerCampaignStartDate',startDate);
  if(localStorage.getItem('__linkQaDayOffset')===null)localStorage.setItem('__linkQaDayOffset','0');
 },qaCampaignStartDate);
 await page.route('**/functions/v1/zelda-account',async route=>{
  const req=route.request();let body={};try{body=req.postDataJSON()||{};}catch(_){}
  if(body.action==='zeldaPlayerMe')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,player:{id:'link-autonomous-qa',name:'Link QA'}})});
  if(body.action==='zeldaGetGameState')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,state:cloudState,version:cloudVersion,updatedAt:null})});
  if(body.action==='zeldaSaveGameState'){
   const expected=Math.max(0,Number(body.expectedVersion)||0);
   if(expected!==cloudVersion)return route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({error:'version conflict',state:cloudState,version:cloudVersion})});
   cloudState=body.state;cloudVersion++;
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,version:cloudVersion})});
  }
  if(body.action==='zeldaPlayerSteps'){
   let current={activity_date:dateOffset(0),goal:5000,steps:7000};
   try{if(pageRef)current=await pageRef.evaluate(()=>{const goal=getDailyStepGoal();return{activity_date:zeldaLocalDate(),goal,steps:goal+2000};});}catch(_){}
   syntheticByDate.set(current.activity_date,{activity_date:current.activity_date,steps:current.steps});
   syntheticAuditByDate.set(current.activity_date,{date:current.activity_date,goal:current.goal,steps:current.steps,extra:current.steps-current.goal,valid:current.steps===current.goal+2000});
   write('synthetic-day',{...syntheticAuditByDate.get(current.activity_date)});
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,days:[...syntheticByDate.values()]})});
  }
  return route.continue();
 });
}
async function snap(page,reason){
 const name=String(seq).padStart(5,'0')+'-'+reason.replace(/[^a-z0-9-]/gi,'-')+'.png';
 await page.screenshot({path:path.join(out,'screenshots',name),fullPage:true,animations:'disabled'}).catch(()=>{});
 return name;
}
async function inspect(page,reason){
 const data=await page.evaluate(()=>{
  const rect=e=>{const r=e.getBoundingClientRect();return{x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height),right:Math.round(r.right),bottom:Math.round(r.bottom)};};
  const visible=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)!==0&&r.width>0&&r.height>0;};
  const dialogs=[...document.querySelectorAll('dialog,[role=dialog],[aria-modal=true],.modal,.overlay,[class*=overlay]')].map(e=>({tag:e.tagName,id:e.id,classes:String(e.className||''),visible:visible(e),rect:rect(e),z:getComputedStyle(e).zIndex,hidden:e.hidden,ariaHidden:e.getAttribute('aria-hidden'),text:(e.innerText||'').slice(0,180)}));
  const controls=[...document.querySelectorAll('button,a,[role=button],input,select,textarea,[tabindex]')].filter(visible).map(e=>{const r=e.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2),hit=document.elementFromPoint(x,y);return{tag:e.tagName,id:e.id,classes:String(e.className||''),text:(e.innerText||e.getAttribute('aria-label')||e.value||'').trim().slice(0,100),disabled:!!e.disabled,rect:rect(e),z:getComputedStyle(e).zIndex,center:{x,y},offViewport:r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight,hitTarget:hit?{tag:hit.tagName,id:hit.id,classes:String(hit.className||'')}:null,centerHit:!!hit&&(hit===e||e.contains(hit))};});
  const shell=document.querySelector('.app-shell > main.parchment-panel');
  const pointerSelectors=['html','body','.app-shell','.app-shell > main.parchment-panel','.zt-first-visit-overlay','.zt-first-visit-card','.zt-first-visit-close'];
  const pointerAudit=pointerSelectors.map(selector=>{const e=document.querySelector(selector);if(!e)return{selector,missing:true};const s=getComputedStyle(e),r=e.getBoundingClientRect();return{selector,pointerEvents:s.pointerEvents,position:s.position,zIndex:s.zIndex,display:s.display,visibility:s.visibility,opacity:s.opacity,transform:s.transform,inert:!!e.inert,hidden:!!e.hidden,rect:rect(e)};});
  const hitStack=document.elementsFromPoint(Math.round(innerWidth/2),Math.round(innerHeight*.69)).slice(0,8).map(e=>({tag:e.tagName,id:e.id,classes:String(e.className||''),pointerEvents:getComputedStyle(e).pointerEvents}));
  const openDialogs=[...document.querySelectorAll('dialog[open]')].map(e=>({id:e.id,classes:String(e.className||''),display:getComputedStyle(e).display,visibility:getComputedStyle(e).visibility,pointerEvents:getComputedStyle(e).pointerEvents,rect:rect(e)}));
  const hiddenOpenDialogs=openDialogs.filter(d=>d.rect.width<=0||d.rect.height<=0);
  const activeElement=document.activeElement?{tag:document.activeElement.tagName,id:document.activeElement.id,classes:String(document.activeElement.className||'')}:null;
  const layout={documentWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth,horizontalOverflow:document.documentElement.scrollWidth>innerWidth+1,mainPanel:shell?{clientWidth:shell.clientWidth,scrollWidth:shell.scrollWidth,clientHeight:shell.clientHeight,scrollHeight:shell.scrollHeight,scrollTop:shell.scrollTop}:null,offViewportControls:controls.filter(c=>c.offViewport).map(c=>({id:c.id,text:c.text,rect:c.rect})),interceptedCenters:controls.filter(c=>!c.centerHit).map(c=>({id:c.id,text:c.text,center:c.center,hitTarget:c.hitTarget})),pointerAudit,hitStack,openDialogs,hiddenOpenDialogs,activeElement};
  return{url:location.href,title:document.title,viewport:{width:innerWidth,height:innerHeight},scroll:{x:scrollX,y:scrollY,documentHeight:document.documentElement.scrollHeight},layout,activeTab:document.querySelector('.nav-btn.active')?.dataset.tab||null,dialogs,controls,chapter:typeof activeQuestIndex==='number'?QUESTS?.[activeQuestIndex]?.chapter:null,sceneIndex:typeof storySceneIndex==='number'?storySceneIndex:null,sceneTitle:document.getElementById('storySceneTitle')?.innerText||'',activeSideQuest:typeof activeSideQuestId==='string'?activeSideQuestId:null,sideQuestType:typeof activeSideQuestType==='string'?activeSideQuestType:null,stepLabel:document.getElementById('todayStepsTotal')?.innerText||'',campaignProgress:document.getElementById('campaignStepsTotal')?.innerText||''};
 });
 write('inspection',{reason,...data});return data;
}
async function click(page,locator,kind){
 lastActionKind=kind;
 const count=await locator.count().catch(()=>0);
 if(!count){const screenshot=await snap(page,'missing-'+kind);write('blocked-action',{kind,reason:'locator-not-found',screenshot});return false;}
 const el=locator.first();
 // Native dialog top-layer order can change after a synthetic step sync:
 // a daily reward may be opened AFTER the boss intro and therefore sit above
 // it, even though the boss remains the gameplay priority. Resolve whichever
 // real dialog currently owns the reward-close hit target before the boss CTA.
 if(kind!=='dismiss-day-reward-after-virtual-day'){
  const rewardClose=page.locator('#dailyRewardDialog[open] #dailyRewardCloseBtn');
  if(await rewardClose.isVisible().catch(()=>false)){
   const rewardOwnsHit=await rewardClose.evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(Math.round(r.left+r.width/2),Math.round(r.top+r.height/2));return !!h&&(h===e||e.contains(h));}).catch(()=>false);
   if(rewardOwnsHit){
    const dismissed=await click(page,rewardClose,'dismiss-day-reward-after-virtual-day');
    if(!dismissed)return false;
    await settle(page);
    return true;
   }
  }
 }
 // Native dialogs are stacked: the boss intro is modal/topmost and must be
 // resolved before touching a daily reward queued underneath it.
 if(kind!=='open-boss-fight-from-popup-after-sync'&&kind!=='close-boss-intro-after-sync'&&kind!=='dismiss-day-reward-after-virtual-day'){
  const bossDialog=page.locator('#bossEncounterPopup[open]');
  if(await bossDialog.isVisible().catch(()=>false)){
   const bossFight=page.locator('#bossPopupFightBtn');
   if(await bossFight.isVisible().catch(()=>false)){
    write('overlay-priority',{topmost:'bossEncounterPopup',queued:'dailyRewardDialog',action:'open-boss-fight'});
    const opened=await click(page,bossFight,'open-boss-fight-from-popup-after-sync');
    if(!opened)return false;
    return true;
   }
   const bossClose=page.locator('#bossPopupCloseBtn');
   if(await bossClose.isVisible().catch(()=>false)){
    write('overlay-priority',{topmost:'bossEncounterPopup',queued:'dailyRewardDialog',action:'close-boss-intro'});
    const closed=await click(page,bossClose,'close-boss-intro-after-sync');
    if(!closed)return false;
    return true;
   }
   write('boss-popup-blocked',{reason:'topmost-boss-dialog-has-no-visible-action'});
   return false;
  }
 }
 // A queued daily reward may arrive between the loop's overlay sweep and this
 // gameplay tap. Acknowledge that real notice first, then retry the intended UI action.
 if(kind!=='dismiss-overlay'&&kind!=='dismiss-day-reward-after-virtual-day'&&kind!=='open-boss-fight-from-popup-after-sync'&&kind!=='close-boss-intro-after-sync'){
  const queuedReward=page.locator('#dailyRewardDialog[open]');
  if(await queuedReward.isVisible().catch(()=>false)){
   const rewardClose=page.locator('#dailyRewardCloseBtn');
   if(await rewardClose.isVisible().catch(()=>false)){
    const dismissed=await click(page,rewardClose,'dismiss-overlay');
    if(!dismissed)return false;
    await page.waitForFunction(()=>document.getElementById('dailyRewardDialog')?.open===false,{timeout:5000});
   }
  }
 }
 const info=await el.evaluate(e=>{const r=e.getBoundingClientRect();return{tag:e.tagName,id:e.id,classes:String(e.className||''),text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,120),rect:{x:r.x,y:r.y,width:r.width,height:r.height},disabled:!!e.disabled};}).catch(e=>({error:e.message}));
 if(info.disabled){const screenshot=await snap(page,'disabled-'+kind);write('blocked-action',{kind,reason:'disabled',target:info,screenshot});return false;}
 const preClick=await inspect(page,'before-'+kind);
 if(preClick.layout?.hiddenOpenDialogs?.length){
  const screenshot=await snap(page,'zero-box-open-dialog-'+kind);
  write('blocked-action',{kind,reason:'zero-box-open-native-dialog',dialogs:preClick.layout.hiddenOpenDialogs,screenshot});
  return false;
 }
 try{
  await el.scrollIntoViewIfNeeded({timeout:3000});
  const tap=await el.evaluate(e=>{const r=e.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2),h=document.elementFromPoint(x,y);return{point:{x,y},rect:{x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)},hitTarget:h?{tag:h.tagName,id:h.id,classes:String(h.className||'')}:null,centerHit:!!h&&(h===e||e.contains(h))};}).catch(error=>({error:error.message}));
  const actionBefore=await captureDecisionState(page);
  const actionTraceId=seq+1;
  write('action-attempt',{traceId:actionTraceId,kind,target:info,tapPoint:tap.point,tapRect:tap.rect,hitTarget:tap.hitTarget,centerHitBeforeClick:tap.centerHit,stateBefore:{url:actionBefore.url,activeTab:actionBefore.activeTab,chapter:actionBefore.chapter,sceneIndex:actionBefore.sceneIndex,sceneTitle:actionBefore.sceneTitle,activeSideQuest:actionBefore.activeSideQuest,storyGateDiagnostics:actionBefore.storyGateDiagnostics}});
  await el.tap({timeout:5000});
  write('action',{kind,target:info,tapPoint:tap.point,centerHitBeforeClick:tap.centerHit,result:'tapped'});
  await settle(page);
  const post=await inspect(page,'after-'+kind);
  const next=await captureDecisionState(page);
  const screenshot=await snap(page,'after-'+kind);
  write('action-result',{kind,screenshot,chapter:post.chapter,sceneIndex:post.sceneIndex,sceneTitle:post.sceneTitle,activeTab:post.activeTab,activeSideQuest:post.activeSideQuest,dialogs:post.dialogs,expectedNextAction:next.storyGateDiagnostics?.expectedNextAction||null,nextActionCandidates:next.storyGateDiagnostics?.nextActionCandidates||[],storyGateDiagnostics:next.storyGateDiagnostics||null});
  return true;
 }catch(error){
  const screenshot=await snap(page,'failed-'+kind);
  write('action-failed',{kind,target:info,error:String(error.message||error),screenshot});
  return false;
 }
}
async function closeNonGameplayOverlays(page){
 // Reward notices are queued one at a time: closing one can synchronously
 // reveal the next. Drain the actual visible queue, not just the first notice.
 // A larger bounded sweep also handles first-visit/settings notices without
 // allowing an endless modal loop to consume the campaign runner.
 for(let i=0;i<50;i++){
  const candidates=['#dailyRewardCloseBtn','#dailyRewardDismiss','.zt-first-visit-close','#welcomeContinueBtn','#sideQuestReminderLater','[data-settings-close]'];
  let acted=false;
  for(const selector of candidates){
   const el=page.locator(selector).first();
   if(await el.isVisible().catch(()=>false)){
    const ok=await click(page,el,'dismiss-overlay');
    if(!ok){write('overlay-dismiss-blocked',{selector,iteration:i});return false;}
    acted=true;break;
   }
  }
  if(!acted){
   const rewardStillOpen=await page.locator('#dailyRewardDialog[open]').isVisible().catch(()=>false);
   if(rewardStillOpen){
    write('overlay-dismiss-blocked',{selector:'#dailyRewardDialog[open]',reason:'reward-queue-visible-without-action',iteration:i});
    await snap(page,'reward-queue-visible-without-action');
    return false;
   }
   return true;
  }
 }
 const remaining=await page.locator('#dailyRewardDialog[open],.zt-first-visit-overlay:not([hidden]),#welcomeOverlay:not([hidden])').count().catch(()=>0);
 if(remaining){
  write('overlay-dismiss-blocked',{reason:'overlay-sweep-limit-reached',remaining});
  await snap(page,'overlay-sweep-limit-reached');
  return false;
 }
 return true;
}
async function syncQaSteps(page){
 const syncFn=await page.evaluate(()=>typeof window.__linkQaSyncSteps==='function');
 if(!syncFn){write('qa-step-sync-failed',{reason:'sync-hook-missing'});return false;}
 const readStepState=()=>page.evaluate(()=>{
  const date=zeldaLocalDate();
  const scene=STORY_SCENES.filter(x=>x.chapter===QUESTS?.[activeQuestIndex]?.chapter)[storySceneIndex];
  const rows=Array.isArray(latestZeldaActivityRows)?latestZeldaActivityRows:[];
  return{
   date,chapter:QUESTS?.[activeQuestIndex]?.chapter,sceneIndex:storySceneIndex,
   sceneId:scene?.id||null,sceneSteps:typeof storySceneSteps==='number'?storySceneSteps:null,
   sceneTarget:scene&&typeof getSceneStepTarget==='function'?getSceneStepTarget(scene):null,
   todaySteps:typeof latestZeldaTodaySteps==='number'?latestZeldaTodaySteps:null,
   appliedSteps:Number(zeldaAppliedByDate?.[date]||0),
   activityRows:rows.filter(row=>String(row?.activity_date||'')===date).map(row=>({date:row.activity_date,steps:Number(row.steps)||0})),
   campaignStartDate,storyDayConsumed:zeldaStoryAdvancedByDate?.[date]===true,
   deathDayConsumed:zeldaDeathLostDays?.[date]===true,
   sideQuestDayConsumed:zeldaSideQuestOnlyDates?.[date]===true
  };
 });
 try{
  const before=await readStepState();
  const result=await page.evaluate(()=>window.__linkQaSyncSteps());
  await settle(page);
  const after=await readStepState();
  write('qa-step-sync',{result:'completed',syntheticDays:syntheticByDate.size,steps:'adaptive goal + 2,000',before,after,hookResult:result??null});
 }catch(error){write('qa-step-sync-failed',{error:String(error.message||error)});return false;}
 // Step sync can create the real boss intro above the reward notice.
 const bossPopup=page.locator('#bossEncounterPopup[open]');
 if(await bossPopup.isVisible().catch(()=>false)){
  const attack=page.locator('#bossPopupFightBtn');
  if(await attack.isVisible().catch(()=>false))return click(page,attack,'open-boss-fight-from-popup-after-sync');
  const close=page.locator('#bossPopupCloseBtn');
  if(await close.isVisible().catch(()=>false))return click(page,close,'close-boss-intro-after-sync');
  write('boss-popup-blocked-after-sync',{reason:'open-boss-popup-without-visible-action'});
  return false;
 }
 return true;
}
const decisionSelectors=[
 '#bossEncounterPopup[open]','#bossPopupFightBtn','#bossPopupCloseBtn','#bossPopupPrepBtn',
 '#dailyRewardDialog[open]','#dailyRewardCloseBtn','.zt-first-visit-overlay:not([hidden])','.zt-first-visit-close',
 '#chapterGateContinueBtn','#zeldaActionConfirmYes','#worldTravelStart','#travelEncounterContinueBtn',
 '#travelFightBtn','#travelGoldenBeeBtn','#travelMagicBtn','#travelBombBtn','#travelArrowBtn','#travelBoomerangBtn',
 '#bossFightBtn','#storyChoiceConfirmYes','#storyChoicesPanel .story-choice-btn',
 '#sideMissionList [data-sidequest-complete]','#sideMissionList [data-sidequest-cancel]',
 '#sideMissionList [data-sidequest-start]','.nav-btn[data-tab="chronicle"]','.nav-btn[data-tab="missions"]',
 '#storySceneImage'
];
async function captureDecisionState(page){
 return page.evaluate(selectors=>({
  url:location.href,
  activeTab:document.querySelector('.nav-btn.active')?.dataset.tab||null,
  chapter:typeof activeQuestIndex==='number'?QUESTS?.[activeQuestIndex]?.chapter:null,
  sceneIndex:typeof storySceneIndex==='number'?storySceneIndex:null,
  sceneTitle:document.getElementById('storySceneTitle')?.innerText||'',
  storyGateDiagnostics:(()=>{
   const quest=QUESTS?.[activeQuestIndex];
   const scenes=STORY_SCENES.filter(scene=>Number(scene.chapter)===Number(quest?.chapter));
   const scene=scenes[storySceneIndex];
   if(!scene)return null;
   const choiceValue=String(storyChoiceSelections?.[scene.id]||'');
   const choiceId=choiceValue.split(':')[0];
   const choices=Array.isArray(scene.choices)?scene.choices:[];
   const choiceMade=!choices.length||(choices.some(choice=>String(choice.id)===choiceId)&&!choiceValue.includes(':pending'));
   const bossIds=Array.isArray(scene.boss_ids)&&scene.boss_ids.length?scene.boss_ids:(scene.boss_id?[scene.boss_id]:[]);
   const defeated=battleState.defeatedBosses||[];
   const bossWon=bossIds.length>0&&bossIds.every(id=>defeated.includes(id));
   const isEnd=!!scene.chapter_end||!!scene.final_scene||storySceneIndex>=scenes.length-1;
   const stepsReady=getSceneStepTarget(scene)===0||storySceneSteps>=getSceneStepTarget(scene);
   const chapterComplete=isEnd&&(bossIds.length?bossWon:stepsReady)&&choiceMade;
   const nextQuest=QUESTS?.[activeQuestIndex+1]||null;
   const requiredUnlockEvents=Array.isArray(nextQuest?.unlock_events)?nextQuest.unlock_events:[];
   const unlockEventStatus=requiredUnlockEvents.map(eventId=>({eventId,satisfied:typeof hasZeldaStoryEvent==='function'?hasZeldaStoryEvent(eventId):null}));
   const gateButton=document.getElementById('chapterGateContinueBtn');
   const visible=e=>!!e&&(()=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(),panel=document.querySelector('.app-shell > main.parchment-panel'),pr=panel?.getBoundingClientRect();let inClosedDetails=false;for(let p=e.parentElement;p;p=p.parentElement){if(p.tagName==='DETAILS'&&!p.open){inClosedDetails=true;break;}}const check=typeof e.checkVisibility==='function'?e.checkVisibility({checkVisibilityCSS:true,contentVisibilityAuto:true}):true;const intersectsViewport=r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;const intersectsPanel=!pr||r.bottom>pr.top&&r.top<pr.bottom&&r.right>pr.left&&r.left<pr.right;return s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)!==0&&r.width>0&&r.height>0&&!inClosedDetails&&check&&intersectsViewport&&intersectsPanel;})();
   const actionPriority=[
    ['boss-intro-close','#bossPopupCloseBtn'],['boss-intro-fight','#bossPopupFightBtn'],
    ['chapter-continue','#chapterGateContinueBtn'],['boss-gate-open','#bossGateCtaBtn'],
    ['action-confirm','#zeldaActionConfirmYes'],['recovery-travel','#worldTravelStart'],
    ['travel-continue','#travelEncounterContinueBtn'],['travel-fight','#travelFightBtn'],
    ['boss-fight','#bossFightBtn'],['story-choice-confirm','#storyChoiceConfirmYes'],
    ['story-choice-select','#storyChoicesPanel .story-choice-btn:not(:disabled)'],
    ['sidequest-complete','#sideMissionList [data-sidequest-complete]'],
    ['sidequest-active','#sideMissionList [data-sidequest-cancel]'],
    ['sidequest-start','#sideMissionList [data-sidequest-start]:not(:disabled)'],
    ['chronicle-tab','.nav-btn[data-tab="chronicle"]'],['missions-tab','.nav-btn[data-tab="missions"]'],
    ['story-scene-image','#storySceneImage']
   ];
   const nextActionCandidates=actionPriority.map(([action,selector],priority)=>{
    const elements=[...document.querySelectorAll(selector)];
    const candidates=elements.map(e=>({visible:visible(e),enabled:!('disabled'in e)||!e.disabled,text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,90),rect:(()=>{const r=e.getBoundingClientRect();return{x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)}})()}));
    return{action,selector,priority,candidates:candidates.filter(x=>x.visible),present:elements.length};
   }).filter(x=>x.candidates.length);
   const expectedNextAction=nextActionCandidates.find(x=>x.candidates.some(item=>item.enabled))||null;
   return{
    sceneId:scene.id,isEnd,choiceIds:choices.map(choice=>({id:String(choice.id),requiresSideQuest:choice.requires_side_quest===true})),
    choiceValue,choiceMade,bossIds,bossWon,stepsReady,chapterComplete,
    completedChapter:completedChapters.has(Number(quest?.chapter)),
    previousChaptersComplete:Array.from({length:Math.max(0,Number(quest?.chapter)-1)},(_,i)=>completedChapters.has(i+1)),
    nextChapter:nextQuest?Number(nextQuest.chapter)||activeQuestIndex+2:null,
    requiredUnlockEvents,unlockEventStatus,
    nextChapterUnlocked:typeof isZeldaChapterUnlocked==='function'?isZeldaChapterUnlocked(activeQuestIndex+1):null,
    chapterGateHidden:!!document.getElementById('chapterAccessGate')?.hidden,
    continueButtonHidden:!!gateButton?.hidden,continueButtonVisible:visible(gateButton),
    expectedNextAction,nextActionCandidates
   };
  })(),
  activeSideQuest:typeof activeSideQuestId==='string'?activeSideQuestId:null,
  activeSideQuestType:typeof activeSideQuestType==='string'?activeSideQuestType:null,
  campaignCompleted:localStorage.getItem('zeldaTravelerCampaignCompletedV1')==='true',
  openDialogs:[...document.querySelectorAll('dialog[open]')].map(e=>({id:e.id,text:(e.innerText||'').trim().slice(0,120),rect:(()=>{const r=e.getBoundingClientRect();return{x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)}})()})),
  candidates:selectors.map(selector=>{
   const all=[...document.querySelectorAll(selector)];
   const visible=all.filter(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)!==0&&r.width>0&&r.height>0});
   return{selector,count:all.length,visible:visible.length,items:visible.slice(0,4).map(e=>({id:e.id||null,text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,100),disabled:!!e.disabled,ariaDisabled:e.getAttribute('aria-disabled'),rect:(()=>{const r=e.getBoundingClientRect();return{x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)}})(),pointerEvents:getComputedStyle(e).pointerEvents}))};
  })
 }),decisionSelectors);
}
async function chooseNextAction(page){
 const decision=await captureDecisionState(page);
 write('decision-snapshot',{decision});
 // A boss encounter is a real gameplay modal, not a dismissible notice. Its
 // close control must be handled before queued reward buttons underneath it;
 // otherwise Playwright sees the reward close button as visible but the native
 // boss dialog owns the top layer and intercepts the tap. Closing this intro
 // does not skip the boss: the actual fight remains available in Missions.
 const bossPopup=page.locator('#bossEncounterPopup[open]');
 if(await bossPopup.isVisible().catch(()=>false)){
  const bossPopupClose=page.locator('#bossPopupCloseBtn');
  if(await bossPopupClose.isVisible().catch(()=>false))return click(page,bossPopupClose,'close-boss-intro-popup');
  const bossPopupPrep=page.locator('#bossPopupPrepBtn');
  if(await bossPopupPrep.isVisible().catch(()=>false))return click(page,bossPopupPrep,'open-boss-preparation');
  write('boss-popup-blocked',{reason:'open-boss-popup-without-visible-action'});
  return false;
 }
 if(!await closeNonGameplayOverlays(page))return false;
 // A completed chapter exposes a dedicated gate CTA below the final scene.
 // Resolve it before inspecting story choices: the previous chapter's choices
 // remain rendered for review and must not be re-selected after completion.
 const chapterContinue=page.locator('#chapterGateContinueBtn');
 if(await chapterContinue.isVisible().catch(()=>false)&&await chapterContinue.isEnabled().catch(()=>false)){
  return click(page,chapterContinue,'continue-to-next-chapter');
 }
 // A completed chapter may be intentionally held by a story-event prerequisite
 // (for example Chapter 7 requires the Old Man route). Inspect the real Missions
 // UI before retrying the final story image or burning another virtual day.
 const prerequisiteState=await page.evaluate(()=>{
  const quest=QUESTS?.[activeQuestIndex],next=QUESTS?.[activeQuestIndex+1];
  const scenes=STORY_SCENES.filter(scene=>Number(scene.chapter)===Number(quest?.chapter));
  const scene=scenes[storySceneIndex];
  const ids=Array.isArray(next?.unlock_events)?next.unlock_events:[];
  return{
   isChapterEnd:!!scene&&(!!scene.chapter_end||!!scene.final_scene||storySceneIndex>=scenes.length-1),
   chapterComplete:!!scene&&completedChapters.has(Number(quest?.chapter)),
   activeSideQuestId:typeof activeSideQuestId==='string'?activeSideQuestId:'',
   missingUnlockEvents:ids.filter(id=>!hasZeldaStoryEvent(id))
  };
 });
 // Resume an already-active checklist quest before evaluating the chapter gate.
 // Checklist cards live in collapsed <details> groups; after startSideQuest()
 // the UI re-renders and collapses the group, so the active progress/cancel
 // controls are present in the DOM but cannot be acted on until it is reopened.
 if(prerequisiteState.activeSideQuestId==='quest_old_man_route'){
  const activeTab=await page.locator('.nav-btn.active').getAttribute('data-tab').catch(()=>null);
  if(activeTab!=='missions'){
   const missions=page.locator('.nav-btn[data-tab="missions"]');
   if(await missions.isVisible().catch(()=>false))return click(page,missions,'resume-old-man-checklist-open-missions');
  }
  const activeControl=page.locator('#sideMissionList .side-quest-active-actions [data-sidequest-complete], #sideMissionList .side-quest-active-actions [data-sidequest-cancel]').first();
  if(await activeControl.count().catch(()=>0)){
   const group=activeControl.locator('xpath=ancestor::details[1]');
   if(await group.count().catch(()=>0)&&!await group.evaluate(e=>e.open).catch(()=>false)){
    const summary=group.locator(':scope > summary');
    if(await summary.count())return click(page,summary,'resume-old-man-checklist-expand');
   }
   const panel=page.locator('.app-shell > main.parchment-panel');
   await panel.evaluate(e=>e.scrollTo({top:0,behavior:'instant'})).catch(()=>{});
   await activeControl.scrollIntoViewIfNeeded({timeout:5000}).catch(()=>{});
   const complete=page.locator('#sideMissionList .side-quest-active-actions [data-sidequest-complete]').first();
   if(await complete.isVisible().catch(()=>false)&&await complete.isEnabled().catch(()=>false))return click(page,complete,'complete-old-man-checklist');
   const cancel=page.locator('#sideMissionList .side-quest-active-actions [data-sidequest-cancel]').first();
   if(await cancel.isVisible().catch(()=>false)){
    write('active-old-man-checklist-resume',{action:'sync-real-checklist-progress',control:'cancel-visible',next:'advance synthetic day only through normal step sync'});
    return syncQaSteps(page);
   }
  }
  write('active-old-man-checklist-ui-missing',{reason:'active quest has no visible progress/cancel control after expanding its group'});
 }
 if(prerequisiteState.isChapterEnd&&prerequisiteState.chapterComplete&&prerequisiteState.missingUnlockEvents.length&&prerequisiteState.activeSideQuestId!=='quest_old_man_route'){
  const activeTab=await page.locator('.nav-btn.active').getAttribute('data-tab').catch(()=>null);
  if(activeTab!=='missions'){
   const missions=page.locator('.nav-btn[data-tab="missions"]');
   if(await missions.isVisible().catch(()=>false))return click(page,missions,'inspect-missing-chapter-prerequisite');
  }
  write('chapter-prerequisite-blocker',{chapter:decision.chapter,missingUnlockEvents:prerequisiteState.missingUnlockEvents,nextExpected:'find and complete the corresponding optional side quest through Missions UI'});
  // The Old Man route is a checklist item inside a collapsed <details> group.
  // Generic :visible selectors can see descendants in the DOM but cannot tap
  // controls hidden by a closed disclosure. Expand the exact required group,
  // bring it into the mobile scroll viewport, then use its real start button.
  if(activeTab==='missions'&&prerequisiteState.missingUnlockEvents.includes('old_man_route_completed')){
   const oldManStart=page.locator('#sideMissionList [data-sidequest-id="quest_old_man_route"][data-sidequest-start]');
   if(await oldManStart.count().catch(()=>0)){
    const group=oldManStart.locator('xpath=ancestor::details[1]');
    const groupOpen=await group.evaluate(e=>e.open).catch(()=>false);
    if(!groupOpen){
     const summary=group.locator(':scope > summary');
     if(await summary.count())return click(page,summary,'expand-old-man-route-checklist');
    }
    const panel=page.locator('.app-shell > main.parchment-panel');
    await panel.evaluate(e=>e.scrollTo({top:0,behavior:'instant'})).catch(()=>{});
    await oldManStart.scrollIntoViewIfNeeded({timeout:5000}).catch(()=>{});
    const state=await oldManStart.evaluate(e=>({disabled:e.disabled,type:e.dataset.sidequestStart,id:e.dataset.sidequestId,detailsOpen:e.closest('details')?.open??null,rect:(()=>{const r=e.getBoundingClientRect();return{x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)}})(),text:e.textContent.trim()})).catch(error=>({error:error.message}));
    write('required-sidequest-target',{...state,expected:'start checklist quest_old_man_route'});
    if(!state.disabled&&state.detailsOpen)return click(page,oldManStart,'start-required-old-man-route');
    if(state.disabled){
     const blocker=await page.evaluate(()=>{const item=(QUEST_DATA.optional_checklist||[]).flatMap(g=>g.items||[]).find(x=>x.id==='quest_old_man_route');return{requirementsMet:sideQuestRequirementsMet(item),locationUnlocked:window.ZeldaWorldTravel?.isLocationUnlocked?.('Death Mountain')??null,hasMagicMirror:hasUnlockedItem('Magic Mirror'),activeSideQuestId,activeSideQuestType};});
     write('required-sidequest-disabled',{...blocker});
    }
   }else{
    write('required-sidequest-missing-from-ui',{id:'quest_old_man_route',reason:'no rendered checklist action'});
   }
  }
 }
 // A boss-gate CTA is the only supported route from a completed story scene
 // into the real boss mission. Prioritize it over the decorative scene image;
 // tapping that image repeatedly does not advance this gate.
 const bossGate=page.locator('#bossGateCtaBtn:not(:disabled)');
 if(await bossGate.isVisible().catch(()=>false)&&await bossGate.isEnabled().catch(()=>false)){
  return click(page,bossGate,'open-boss-gate-missions');
 }
 // A reload restores the active side-quest state but the app intentionally
 // returns to the Chronicle tab. Resume the active mission through its real
 // Missions UI before looking for story actions; otherwise its completion
 // control is hidden and the runner can stall with a valid active quest.
 const activeTabForQuest=await page.locator('.nav-btn.active').getAttribute('data-tab').catch(()=>null);
 const activeQuestForResume=await page.evaluate(()=>({
  id:typeof activeSideQuestId==='string'?activeSideQuestId:'',
  type:typeof activeSideQuestType==='string'?activeSideQuestType:''
 }));
 if(activeQuestForResume.id&&['mission','checklist'].includes(activeQuestForResume.type)&&activeTabForQuest!=='missions'){
  const missionsTab=page.locator('.nav-btn[data-tab="missions"]');
  if(await missionsTab.isVisible().catch(()=>false))return click(page,missionsTab,'resume-active-sidequest-open-missions');
 }
 const actionConfirm=page.locator('#zeldaActionConfirmYes');
 if(await actionConfirm.isVisible().catch(()=>false))return click(page,actionConfirm,'confirm-game-action');
 const recoveryTravel=page.locator('#worldTravelStart:not(:disabled)');
 if(await recoveryTravel.isVisible().catch(()=>false))return click(page,recoveryTravel,'start-recovery-travel');
 const travelContinue=page.locator('#travelEncounterContinueBtn');
 if(await travelContinue.isVisible().catch(()=>false))return click(page,travelContinue,'continue-after-travel-encounter');
 const travelFight=page.locator('#travelFightBtn');
 if(await travelFight.isVisible().catch(()=>false)){
  const bestTravelItems=['#travelGoldenBeeBtn','#travelMagicBtn','#travelBombBtn','#travelArrowBtn','#travelBoomerangBtn'];
  for(const selector of bestTravelItems){
   const item=page.locator(selector);
   if(await item.isVisible().catch(()=>false)&&await item.isEnabled().catch(()=>false)&&await item.getAttribute('aria-pressed')!=='true')return click(page,item,'select-travel-battle-item');
  }
  return click(page,travelFight,'fight-travel-encounter');
 }
 // The popup CTA is handled before non-gameplay overlays above. Once it is
 // closed, the underlying fight button can be activated normally.
 const bossFight=page.locator('#bossFightBtn');
 if(await bossFight.isVisible().catch(()=>false)&&await bossFight.isEnabled().catch(()=>false))return click(page,bossFight,'fight-boss');
 const pending=page.locator('#storyChoiceConfirmYes');
 if(await pending.isVisible().catch(()=>false))return click(page,pending,'confirm-story-choice');
 const choice=page.locator('#storyChoicesPanel .story-choice-btn:not(:disabled)').first();
 if(await choice.isVisible().catch(()=>false))return click(page,choice,'select-story-choice');
 const fight=page.locator('#bossFightBtn:not(:disabled)');
 if(await fight.isVisible().catch(()=>false))return click(page,fight,'fight-boss');
 const complete=page.locator('#sideMissionList [data-sidequest-complete]').first();
 if(await complete.isVisible().catch(()=>false))return click(page,complete,'complete-sidequest');
 const active=page.locator('#sideMissionList [data-sidequest-cancel]').first();
 if(await active.isVisible().catch(()=>false)){
  // An active quest advances only through its real synthetic step sync.
  return syncQaSteps(page);
 }
 const starts=page.locator('#sideMissionList [data-sidequest-start]:not(:disabled):visible');
 if(await starts.count().catch(()=>0)){
  const target=starts.first();
  const detailsOpen=await target.evaluate(e=>{const d=e.closest('details');return !d||d.open;}).catch(()=>false);
  if(detailsOpen){
   const ok=await click(page,target,'start-sidequest');
   if(ok)return true;
  }
 }
 // Do not recursively expand every future-chapter checklist while the
 // campaign is still in progress. Most entries are correctly locked by
 // chapter/item prerequisites; opening their containers cannot make them
 // actionable and can starve the story of its next scene. The post-campaign
 // acceptance branch separately expands and audits every visible category.
 // Once no side quest is active or startable, return to the Chronicle.
 // The generic sync button remains visible in Missions and used to be tapped
 // forever, starving the story tab of the next legal action.
 // A boss gate can be opened from the Chronicle before its approach-step
 // target is met. In Missions the real boss control remains disabled until
 // the approach is complete; sync the next synthetic day here instead of
 // navigating back to Chronicle and repeatedly reopening the same gate.
 const bossApproach=page.locator('#bossFightBtn:disabled');
 if(await bossApproach.isVisible().catch(()=>false)){
  const bossStatus=await page.evaluate(()=>{
   const button=document.getElementById('bossFightBtn');
   return{
    label:String(button?.textContent||'').trim(),
    message:String(document.getElementById('bossMessage')?.textContent||'').trim()
   };
  });
  const completed=/ΟΛΟΚΛΗΡΩΘΗΚΕ|COMPLETED/i.test(bossStatus.label);
  const waitingForSteps=/Απομένουν\s+[\d.,]+\s+βήματα προσέγγισης/i.test(bossStatus.message);
  // A disabled boss control can mean either "earn approach steps" or
  // "this chapter's boss is already defeated". Only the former needs sync.
  // Treating every disabled button as an approach gate caused an infinite
  // sync loop after a valid boss victory, starving the Chronicle transition.
  if(!completed&&waitingForSteps){
   const synced=await syncQaSteps(page);
   if(!synced)return false;
   await settle(page);
   if(!await closeNonGameplayOverlays(page))return false;
   return true;
  }
 }
 const activeTab=await page.locator('.nav-btn.active').getAttribute('data-tab').catch(()=>null);
 if(activeTab==='missions'){
  const chronicle=page.locator('.nav-btn[data-tab="chronicle"]');
  if(await chronicle.isVisible().catch(()=>false))return click(page,chronicle,'navigate-chronicle');
 }
 const synced=await syncQaSteps(page);
 if(!synced)return false;
 // A daily reward can be enqueued asynchronously by the production step allocator
 // after the sync hook resolves. Drain that real UI queue before tapping the story;
 // otherwise the native reward dialog intercepts the scene image and every tab.
 await settle(page);
 if(!await closeNonGameplayOverlays(page))return false;
 const image=page.locator('#storySceneImage');
 if(await image.isVisible().catch(()=>false))return click(page,image,'story-scene-image');
 const nextTab=activeTab==='missions'?'chronicle':'missions';
 const tabs=page.locator('.nav-btn[data-tab="'+nextTab+'"]');
 if(await tabs.isVisible().catch(()=>false))return click(page,tabs,'navigate-'+nextTab);
 const noAction=await captureDecisionState(page);
 write('no-action-decision',{reason:'no-legal-visible-action',lastActionKind,decision:noAction});
 await inspect(page,'no-legal-visible-action');
 await snap(page,'no-legal-visible-action');
 return false;
}
let outcome='BLOCKED',reason='',lastFingerprint='',unchangedGameActions=0;
try{
 await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const page=await context.newPage();pageRef=page;await instrument(page);
 await page.goto('http://127.0.0.1:'+port+'/?autonomousQA=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.ZeldaWorldTravel?.isReady?.()&&!document.body.classList.contains('zt-loading'),{timeout:30000});
 await page.waitForFunction(()=>document.getElementById('ztSettingsAccountDialog')?.open===false&&localStorage.getItem('zeldaTravelerCloudPlayerIdV1')==='link-autonomous-qa',{timeout:30000});
 await page.waitForFunction(()=>window.ZeldaAccountSyncState?.isCloudStateReady?.()===true,{timeout:30000});
 await page.locator('#ztBootScreen').waitFor({state:'hidden',timeout:30000}).catch(()=>{});
 // Verify first-load pointer taps before virtual time is installed.
 if(await page.locator('#welcomeContinueBtn').isVisible().catch(()=>false)){
  const ok=await click(page,page.locator('#welcomeContinueBtn'),'initial-welcome-dismiss');
  assert.equal(ok,true,'Welcome overlay must accept a real pointer tap before the virtual date override is installed.');
 }
 if(await page.locator('#dailyRewardCloseBtn').isVisible().catch(()=>false)){
  const ok=await click(page,page.locator('#dailyRewardCloseBtn'),'initial-daily-reward-dismiss');
  assert.equal(ok,true,'Visible daily reward modal must be dismissible before gameplay.');
 }
 if(await page.locator('.zt-first-visit-close').isVisible().catch(()=>false)){
  const ok=await click(page,page.locator('.zt-first-visit-close').first(),'initial-first-visit-dismiss');
  assert.equal(ok,true,'First-visit guide must accept a real pointer tap before the virtual clock is installed.');
 }
 const qaDateState=await exposeQaDayAdvance(page);
 assert.equal(qaDateState.currentDate,qaCampaignStartDate,'Production zeldaLocalDate() must start on the QA campaign date.');
 assert.equal(qaDateState.campaignStartDate,qaCampaignStartDate,'QA campaign start date must match synthetic step history.');
 assert.equal(qaDateState.offset,0,'QA date offset starts at zero.');
 assert.equal(qaDateState.hasAdvanceHook,true,'Synthetic day-advance hook must be available.');
 syntheticByDate.clear();syntheticAuditByDate.clear();
 write('run-start',{url:page.url(),qaIdentity:'link-autonomous-qa',syntheticDays:syntheticByDate.size,dailySyntheticSteps:'adaptive goal + 2,000',calendarPolicy:'starts today; advances only with normal gameplay; no campaign day minimum',viewport:{width:390,height:844},dateOverride:'zeldaLocalDate-only; browser timers and pointer events remain real',acceleratedQa:true,settleMs});
 await inspect(page,'initial');
 for(let i=0;i<maxActions;i++){
  if(i>0){
   const dayAdvance=await page.evaluate(()=>window.__linkQaAdvanceDay());
   if(!dayAdvance.advanced){
    write('virtual-day-held',{...dayAdvance,actionIndex:i+1});
   }else{
    write('virtual-day-advanced',{...dayAdvance,actionIndex:i+1});
   // The step allocator and daily-reward queue run asynchronously only after
   // a real gameplay day has been consumed. Navigation, inspection and repeated
   // sync attempts must not silently burn a virtual day.
   await settle(page);
   const bossAfterDay=page.locator('#bossEncounterPopup[open]');
   if(!await bossAfterDay.isVisible().catch(()=>false)){
    const rewardAfterDay=page.locator('#dailyRewardDialog[open]');
    if(await rewardAfterDay.isVisible().catch(()=>false)){
     const closeReward=page.locator('#dailyRewardCloseBtn');
     if(await closeReward.isVisible().catch(()=>false)){
      // Closing one notice can synchronously display the next queued notice.
      // Do not wait for the native dialog to become closed after a single click:
      // drain the real visible queue until it stays closed across a short settle.
      let drained=0;
      while(drained<25){
       const visible=await page.locator('#dailyRewardDialog[open]').isVisible().catch(()=>false);
       if(!visible){
        await settle(page);
        if(!await page.locator('#dailyRewardDialog[open]').isVisible().catch(()=>false))break;
        continue;
       }
       const close=page.locator('#dailyRewardCloseBtn');
       if(!await close.isVisible().catch(()=>false)){reason='daily-reward-close-control-missing';await snap(page,'daily-reward-close-missing');break;}
       const dismissed=await click(page,close,'dismiss-day-reward-after-virtual-day');
       if(!dismissed){reason='daily-reward-blocked-after-virtual-day';await snap(page,'daily-reward-blocked');break;}
       drained++;
       await settle(page);
      }
      if(reason)break;
      if(await page.locator('#dailyRewardDialog[open]').isVisible().catch(()=>false)){
       reason='daily-reward-queue-did-not-drain-after-25-notices';
       await snap(page,'daily-reward-queue-stuck');
       break;
      }
     }
    }
   }
   }
  }
  const before=await page.evaluate(()=>({chapter:QUESTS?.[activeQuestIndex]?.chapter,scene:storySceneIndex,title:document.getElementById('storySceneTitle')?.innerText||'',tab:document.querySelector('.nav-btn.active')?.dataset.tab,quest:activeSideQuestId,completed:localStorage.getItem('zeldaTravelerCampaignCompletedV1')==='true',todaySteps:document.getElementById('todayStepsTotal')?.innerText||'',campaignSteps:document.getElementById('campaignStepsTotal')?.innerText||'',travelProgress:worldTravelState?.route?.progress??worldTravelState?.recovery?.progress??null,sceneSteps:typeof storySceneSteps==='number'?storySceneSteps:null,sideQuestProgress:worldTravelState?.npcSideQuest?.progress??null,activeSideQuestProgress:activeSideQuestId?Number(sideQuestProgressById?.[sideQuestProgressKey(activeSideQuestType,activeSideQuestId)]||0):null,activeSideQuestTravelProgress:activeSideQuestId?Number(sideQuestTravelProgressById?.[sideQuestProgressKey(activeSideQuestType,activeSideQuestId)]?.progress||0):null,defeatedBosses:Array.isArray(battleState?.defeatedBosses)?[...battleState.defeatedBosses]:[]}));
  if(before.completed){
   if(before.tab!=='missions'){
    const missions=page.locator('.nav-btn[data-tab="missions"]');
    if(await missions.isVisible().catch(()=>false)){await click(page,missions,'post-campaign-open-missions');continue;}
   }
   const collapsed=page.locator('#sideMissionList details:not([open]) > summary').first();
   if(await collapsed.isVisible().catch(()=>false)){await click(page,collapsed,'post-campaign-expand-sidequests');continue;}
   const sideQuestStatus=await page.evaluate(()=>[...document.querySelectorAll('#sideMissionList .sidequest-card')].map(card=>{
    const start=card.querySelector('[data-sidequest-start]'),active=card.querySelector('[data-sidequest-cancel]'),complete=card.querySelector('[data-sidequest-complete]');
    const state=card.querySelector('.side-quest-state')?.textContent?.trim()||'';
    const title=card.querySelector('.sidequest-card-head strong')?.textContent?.trim()||'unknown';
    return{title,state,active:!!active,readyToComplete:!!complete,startable:!!start&&!start.disabled,disabled:!!start&&start.disabled,completed:/ΟΛΟΚΛΗΡΩΘΗΚΕ|Η ΑΝΑΒΑΘΜΙΣΗ ΕΧΕΙ ΗΔΗ ΑΠΟΚΤΗΘΕΙ/.test(state)};
   }));
   const pending=sideQuestStatus.filter(q=>!q.completed);
   const activeOrReady=pending.some(q=>q.active||q.readyToComplete||q.startable);
   if(activeOrReady){
    const acted=await chooseNextAction(page);
    if(!acted){reason='sidequest-ui-action-blocked-after-campaign';write('sidequest-blocker',{sideQuestStatus});await snap(page,'sidequest-blocked');break;}
    continue;
   }
   if(pending.length){
    outcome='BLOCKED';reason='campaign-complete-sidequests-have-unmet-prerequisites';
    write('sidequest-prerequisite-blockers',{pending,sideQuestStatus});
    await snap(page,'sidequest-prerequisite-blockers');
    break;
   }
   outcome='PASS';reason='campaign-and-all-visible-sidequests-completed';
   write('sidequest-acceptance',{total:sideQuestStatus.length,completed:sideQuestStatus.filter(q=>q.completed).length,sideQuestStatus});
   break;
  }
  const acted=await chooseNextAction(page);
  const after=await page.evaluate(()=>({chapter:QUESTS?.[activeQuestIndex]?.chapter,scene:storySceneIndex,title:document.getElementById('storySceneTitle')?.innerText||'',tab:document.querySelector('.nav-btn.active')?.dataset.tab,quest:activeSideQuestId,completed:localStorage.getItem('zeldaTravelerCampaignCompletedV1')==='true',todaySteps:document.getElementById('todayStepsTotal')?.innerText||'',campaignSteps:document.getElementById('campaignStepsTotal')?.innerText||'',sceneSteps:typeof storySceneSteps==='number'?storySceneSteps:null,sceneTarget:(()=>{const q=QUESTS?.[activeQuestIndex];const s=q?STORY_SCENES.filter(x=>x.chapter===q.chapter)[storySceneIndex]:null;return s&&typeof getSceneStepTarget==='function'?getSceneStepTarget(s):null;})(),bossMessage:document.getElementById('bossMessage')?.innerText||'',bossButton:{text:document.getElementById('bossFightBtn')?.innerText||'',disabled:!!document.getElementById('bossFightBtn')?.disabled},bossId:activeBoss?.id||null,recovery:worldTravelState?.recovery??null,travelProgress:worldTravelState?.route?.progress??worldTravelState?.recovery?.progress??null,defeatedBosses:Array.isArray(battleState?.defeatedBosses)?[...battleState.defeatedBosses]:[]}));
  if(i===20&&cloudState!==null){
   const checkpoint={chapter:after.chapter,scene:after.scene,title:after.title,quest:after.quest,completed:after.completed};
   const dateBeforeReload=await page.evaluate(()=>zeldaLocalDate());
   write('reload-checkpoint-before',{...checkpoint,date:dateBeforeReload});
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!window.ZeldaWorldTravel?.isReady?.()&&!document.body.classList.contains('zt-loading'),{timeout:30000});
   await page.waitForFunction(()=>document.getElementById('ztSettingsAccountDialog')?.open===false&&localStorage.getItem('zeldaTravelerCloudPlayerIdV1')==='link-autonomous-qa',{timeout:30000});
   await page.waitForFunction(()=>window.ZeldaAccountSyncState?.isCloudStateReady?.()===true,{timeout:30000});
   const qaDateAfterReload=await exposeQaDayAdvance(page);
   assert.equal(qaDateAfterReload.currentDate,dateBeforeReload,'Synthetic calendar offset must survive reload.');
   const restored=await page.evaluate(()=>({chapter:QUESTS?.[activeQuestIndex]?.chapter,scene:storySceneIndex,title:document.getElementById('storySceneTitle')?.innerText||'',quest:activeSideQuestId,completed:localStorage.getItem('zeldaTravelerCampaignCompletedV1')==='true'}));
   const matched=checkpoint.chapter===restored.chapter&&checkpoint.scene===restored.scene&&checkpoint.quest===restored.quest&&checkpoint.completed===restored.completed;
   write('reload-checkpoint-after',{...restored,matched});
   await inspect(page,'after-reload-resume');
   if(!matched){outcome='BLOCKED';reason='cloud-reload-resume-state-mismatch';await snap(page,'reload-resume-mismatch');break;}
  }
  if(!acted){reason='no-legal-visible-action';write('stalled',{before,after});await snap(page,'stalled');break;}
  const fingerprint=JSON.stringify({chapter:after.chapter,scene:after.scene,quest:after.quest,completed:after.completed,sceneSteps:after.sceneSteps,travelProgress:after.travelProgress,sideQuestProgress:after.sideQuestProgress,activeSideQuestProgress:after.activeSideQuestProgress,activeSideQuestTravelProgress:after.activeSideQuestTravelProgress,defeatedBosses:after.defeatedBosses});
  const nonProgressUiActions=new Set(['dismiss-overlay','initial-welcome-dismiss','initial-daily-reward-dismiss','initial-first-visit-dismiss','post-campaign-open-missions','post-campaign-expand-sidequests','select-travel-battle-item']);
  if(!nonProgressUiActions.has(lastActionKind)){
   if(fingerprint===lastFingerprint)unchangedGameActions++;else unchangedGameActions=0;
   if(unchangedGameActions>0)write('no-state-change',{actionIndex:i+1,unchangedGameActions,lastActionKind,state:after});
  }
  lastFingerprint=fingerprint;
  if(unchangedGameActions>=10){
   outcome='BLOCKED';reason='no-game-progress-after-10-actions';
   write('stalled-no-game-progress',{actionIndex:i+1,lastActionKind,state:after});
   await snap(page,'no-game-progress');
   break;
  }
  if(i===maxActions-1)reason='action-limit-reached';
 }
 if(!reason)reason='action-limit-or-no-legal-ui-action';
 const menuVisualAudit=[];
 await page.setViewportSize({width:390,height:844});
 for(const tab of ['chronicle','map','items','missions','settings']){
  const rewardClose=page.locator('#dailyRewardDialog[open] #dailyRewardCloseBtn');
  if(await rewardClose.isVisible().catch(()=>false))await rewardClose.click().catch(()=>{});
  const firstVisitClose=page.locator('.zt-first-visit-overlay:visible .zt-first-visit-close').first();
  if(await firstVisitClose.isVisible().catch(()=>false))await firstVisitClose.click().catch(()=>{});
  const nav=page.locator('.nav-btn[data-tab="'+tab+'"]');
  if(await nav.count()){
   await nav.click({timeout:5000}).catch(()=>{});
   await settle(page);
   const guide=page.locator('.zt-first-visit-overlay:visible .zt-first-visit-close').first();
   if(await guide.isVisible().catch(()=>false)){await guide.click().catch(()=>{});await settle(page);}
   await page.evaluate(()=>{const panel=document.querySelector('.app-shell > main.parchment-panel');if(panel)panel.scrollTop=0;window.scrollTo(0,0);});
   const report=await inspect(page,'visual-menu-'+tab);
   const screenshot=String(seq).padStart(5,'0')+'-visual-menu-'+tab+'.png';
   await page.screenshot({path:path.join(out,'screenshots',screenshot),fullPage:false,animations:'disabled'}).catch(()=>{});
   write('visual-menu-capture',{tab,screenshot,viewport:{width:390,height:844},horizontalOverflow:report.layout?.horizontalOverflow||false,offViewportControlCount:report.layout?.offViewportControls?.length||0,interceptedCenterCount:report.layout?.interceptedCenters?.length||0});
   menuVisualAudit.push({tab,screenshot,horizontalOverflow:report.layout?.horizontalOverflow||false,offViewportControlCount:report.layout?.offViewportControls?.length||0,interceptedCenterCount:report.layout?.interceptedCenters?.length||0});
  }
 }
 const responsiveLayout=[];
 for(const viewport of [{width:390,height:844},{width:768,height:1024},{width:1280,height:800}]){
  await page.setViewportSize(viewport);
  await settle(page);
  const report=await inspect(page,'responsive-'+viewport.width+'x'+viewport.height);
  const screenshot=await snap(page,'responsive-'+viewport.width+'x'+viewport.height);
  responsiveLayout.push({viewport,horizontalOverflow:report.layout?.horizontalOverflow||false,offViewportControlCount:report.layout?.offViewportControls?.length||0,interceptedCenterCount:report.layout?.interceptedCenters?.length||0,screenshot});
 }
 const finalState=await inspect(page,'final');
 const dailyAudit=[...syntheticAuditByDate.values()];
 const summary={runId,outcome,reason,actions:seq,chapter:finalState.chapter,sceneIndex:finalState.sceneIndex,sceneTitle:finalState.sceneTitle,activeSideQuest:finalState.activeSideQuest,menuVisualAudit,completed:await page.evaluate(()=>localStorage.getItem('zeldaTravelerCampaignCompletedV1')==='true'),syntheticDays:dailyAudit.length,dailyStepAudit:dailyAudit,allDaysGoalPlus2000:dailyAudit.length>0&&dailyAudit.every(day=>day.valid&&day.extra===2000),responsiveLayout,pageErrors,consoleErrors,failedRequests,log:logPath,screenshots:path.join(out,'screenshots')};
 fs.writeFileSync(summaryPath,JSON.stringify(summary,null,2));
 write('run-end',summary);
 console.log(JSON.stringify(summary,null,2));
 assert.equal(outcome,'PASS','Autonomous Link did not reach campaign completion and all visible side quests; see diagnostic artifacts.');
 assert.equal(summary.completed,true,'Campaign completion flag was not persisted.');
 assert.equal(summary.allDaysGoalPlus2000,true,'At least one synthetic day did not equal the adaptive goal plus exactly 2,000 steps.');
} catch(error){
 write('fatal',{error:String(error.stack||error)});
 const summary={runId,outcome:'ERROR',reason:String(error.message||error),pageErrors,consoleErrors,failedRequests,log:logPath};
 fs.writeFileSync(summaryPath,JSON.stringify(summary,null,2));console.error(JSON.stringify(summary,null,2));process.exitCode=1;
} finally {
 if(browser)await browser.close().catch(()=>{});
 await new Promise(resolve=>server.close(resolve));
}
