
  const ACTIVITY_SYNC_URL = "https://zrbmsziipzabnniqcpav.supabase.co/functions/v1/activity-sync";
  const ZELDA_ACCOUNT_URL = "https://zrbmsziipzabnniqcpav.supabase.co/functions/v1/zelda-account";
  const ZELDA_PLAYER_TOKEN_KEY = "zeldaTravelerPlayerTokenV1";
  const ZELDA_SESSION_TOKEN_KEY = "zeldaTravelerSessionTokenV1";
  let zeldaNativeDeviceToken="";
  let zeldaNativePlayerToken="";
  let zeldaNativeBootstrapResolve=null;
  let zeldaNativeBootstrapDone=false;
  let zeldaNativePlayerTokenSaveResolve=null;
  let zeldaNativePlayerTokenSaveTimer=null;
  let zeldaNativePairResolve=null;
  let zeldaNativePairTimer=null;
  function handleZeldaNativeMessage(event){
    const raw=String(event?.data||"");
    if(raw==="playerTokenSaved"||raw==="playerTokenSaveFailed"){
      if(zeldaNativePlayerTokenSaveTimer)window.clearTimeout(zeldaNativePlayerTokenSaveTimer);
      zeldaNativePlayerTokenSaveTimer=null;
      const resolve=zeldaNativePlayerTokenSaveResolve;
      zeldaNativePlayerTokenSaveResolve=null;
      resolve?.(raw==="playerTokenSaved");
      return;
    }
    if(raw==="playerTokenCleared")return;
    if(raw.startsWith("devicePaired:")||raw==="devicePairFailed"){
      if(zeldaNativePairTimer)window.clearTimeout(zeldaNativePairTimer);
      zeldaNativePairTimer=null;
      const resolve=zeldaNativePairResolve;
      zeldaNativePairResolve=null;
      const token=raw.startsWith("devicePaired:")?raw.slice("devicePaired:".length):"";
      resolve?.(/^[0-9a-f]{64}$/.test(token)?{ok:true,token}:{ok:false,token:""});
      return;
    }
    if(zeldaNativeBootstrapDone)return;
    try{
      const data=JSON.parse(raw);
      zeldaNativeDeviceToken=/^[0-9a-f]{64}$/.test(data?.deviceToken||"")?data.deviceToken:"";
      zeldaNativePlayerToken=/^[0-9a-f]{64}$/.test(data?.playerToken||"")?data.playerToken:"";
    }catch(_){
      // Compatibility with APK versions that only return the paired-device token.
      zeldaNativeDeviceToken=/^[0-9a-f]{64}$/.test(raw)?raw:"";
    }
    zeldaNativeBootstrapDone=true;
    zeldaNativeBootstrapResolve?.(zeldaNativeDeviceToken);
    zeldaNativeBootstrapResolve=null;
  }
  const zeldaNativeDeviceTokenReady=new Promise(resolve=>{
    const bridge=window.ZeldaNative;
    if(!bridge||typeof bridge.postMessage!=="function"){resolve("");return;}
    zeldaNativeBootstrapResolve=resolve;
    bridge.onmessage=handleZeldaNativeMessage;
    bridge.postMessage("getSessionTokens");
    // Older installed APK builds know only getDeviceToken. Fall back without
    // blocking the startup gate indefinitely while the APK is updated.
    window.setTimeout(()=>{
      if(zeldaNativeBootstrapDone)return;
      bridge.postMessage("getDeviceToken");
      window.setTimeout(()=>{
        if(!zeldaNativeBootstrapDone){
          zeldaNativeBootstrapDone=true;
          zeldaNativeBootstrapResolve?.("");
          zeldaNativeBootstrapResolve=null;
        }
      },1500);
    },1000);
  });
  function getZeldaDeviceCloudToken(){return zeldaNativeDeviceToken;}
  window.getZeldaDeviceCloudToken=getZeldaDeviceCloudToken;
  const ZELDA_AUTO_DEVICE_PLAYER_KEY="zeldaTravelerAutoDevicePlayerV1";
  let zeldaAutoDevicePairBusy=false;
  let zeldaAutoDevicePairAttempted=false;
  let zeldaAutoDevicePairDeferred=false;
  // Prompt priority: while an external decision owns the screen (update
  // allow-from-this-source, installer, Health permission) this page is
  // hidden. Auto-pairing must not fire its deep-link intent then, or it
  // raises the Chronicle over that screen before the player can tap.
  // Defer and retry once the game is visible again.
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden||!zeldaAutoDevicePairDeferred)return;
    zeldaAutoDevicePairDeferred=false;
    void ensureZeldaDevicePairing(true);
  });
  function pairZeldaDeviceViaBridge(code){
    const bridge=window.ZeldaNative;
    if(!bridge||typeof bridge.postMessage!=="function")return Promise.resolve(null);
    return new Promise(resolve=>{
      if(zeldaNativePairTimer)window.clearTimeout(zeldaNativePairTimer);
      zeldaNativePairResolve=resolve;
      // Older APKs ignore the unknown message: timeout means fall back
      // to the established deep link. New APKs answer explicitly, so a
      // real failure never opens a separate pairing screen.
      zeldaNativePairTimer=window.setTimeout(()=>{
        zeldaNativePairTimer=null;
        zeldaNativePairResolve=null;
        resolve(null);
      },8000);
      try{bridge.postMessage("pairDevice:"+code);}catch(_){
        if(zeldaNativePairTimer)window.clearTimeout(zeldaNativePairTimer);
        zeldaNativePairTimer=null;
        zeldaNativePairResolve=null;
        resolve(null);
      }
    });
  }
  async function ensureZeldaDevicePairing(force=false){
    const bridge=window.ZeldaNative;
    if(!bridge||typeof bridge.postMessage!=="function"||zeldaAutoDevicePairBusy||(!force&&zeldaAutoDevicePairAttempted))return false;
    if(document.hidden){zeldaAutoDevicePairDeferred=true;return false;}
    await zeldaNativeDeviceTokenReady;
    const playerToken=getZeldaPlayerToken();
    const playerId=String(activeZeldaPlayerId||"");
    if(!playerToken||!playerId||playerId==="legacy")return false;
    if(getZeldaDeviceCloudToken()){
      try{
        const verified=await window.zeldaActivityRequest("verifyZeldaDevicePairing",{deviceToken:getZeldaDeviceCloudToken()},playerToken);
        if(verified.paired){
          // Promote the pending owner recorded before the native exchange.
          // Without this every opening looked unpaired and reopened the
          // separate pairing screen over the Chronicle (black flash).
          localStorage.setItem(ZELDA_AUTO_DEVICE_PLAYER_KEY,playerId);
          localStorage.removeItem(ZELDA_AUTO_DEVICE_PLAYER_KEY+"Pending");
          return true;
        }
      }catch(_){}
      localStorage.removeItem(ZELDA_AUTO_DEVICE_PLAYER_KEY);zeldaNativeDeviceToken="";
    }
    zeldaAutoDevicePairBusy=true;
    zeldaAutoDevicePairAttempted=true;
    try{
      const data=await window.zeldaActivityRequest("createZeldaDevicePairCode",{},playerToken);
      if(!/^[0-9a-f]{64}$/.test(data.pairCode||""))throw new Error("Δεν δημιουργήθηκε έγκυρος κωδικός σύνδεσης Zelda.");
      // Remember which account owns this device pairing. A later account
      // switch must create a fresh device token for the newly authenticated player.
      localStorage.setItem(ZELDA_AUTO_DEVICE_PLAYER_KEY+"Pending",playerId);
      const paired=await pairZeldaDeviceViaBridge(data.pairCode);
      if(paired?.ok){
        zeldaNativeDeviceToken=paired.token;
        localStorage.setItem(ZELDA_AUTO_DEVICE_PLAYER_KEY,playerId);
        localStorage.removeItem(ZELDA_AUTO_DEVICE_PLAYER_KEY+"Pending");
        requestNativeStepsSync(true);
        return true;
      }
      if(paired&&!paired.ok)throw new Error("Δεν ολοκληρώθηκε η σύνδεση της συσκευής.");
      // Old APK only: it does not know pairDevice, so use the deep link.
      window.location.href="seemsfunnyactivity://zelda-connect?code="+encodeURIComponent(data.pairCode);
      return true;
    }catch(error){
      const status=document.getElementById("activitySyncStatus");
      if(status)status.textContent="Ο λογαριασμός συνδέθηκε, αλλά δεν ολοκληρώθηκε αυτόματα η σύνδεση της συσκευής. Μπορείς να επιλέξεις «Σύνδεση εφαρμογής Ζelda».";
      console.warn("Automatic Zelda device pairing:",error);
      return false;
    }finally{
      zeldaAutoDevicePairBusy=false;
    }
  }
  function getZeldaPlayerToken(){
    // In the Activity APK, the Keystore-backed session is authoritative.
    // Browser storage remains the fallback for Chrome and older APK builds.
    return zeldaNativePlayerToken||localStorage.getItem(ZELDA_PLAYER_TOKEN_KEY)||
      sessionStorage.getItem(ZELDA_SESSION_TOKEN_KEY)||"";
  }
  function persistZeldaPlayerTokenInNative(token){
    const bridge=window.ZeldaNative;
    if(!bridge||typeof bridge.postMessage!=="function")return Promise.resolve(false);
    return new Promise(resolve=>{
      if(zeldaNativePlayerTokenSaveTimer)window.clearTimeout(zeldaNativePlayerTokenSaveTimer);
      zeldaNativePlayerTokenSaveResolve=resolve;
      zeldaNativePlayerTokenSaveTimer=window.setTimeout(()=>{
        zeldaNativePlayerTokenSaveTimer=null;
        zeldaNativePlayerTokenSaveResolve=null;
        resolve(false);
      },2500);
      bridge.postMessage("savePlayerToken:"+token);
    });
  }
  function clearZeldaPlayerTokenInNative(){
    const bridge=window.ZeldaNative;
    if(bridge&&typeof bridge.postMessage==="function")bridge.postMessage("clearPlayerToken");
    zeldaNativePlayerToken="";
  }
  async function setZeldaPlayerToken(token,rememberDevice){
    localStorage.removeItem(ZELDA_PLAYER_TOKEN_KEY);
    sessionStorage.removeItem(ZELDA_SESSION_TOKEN_KEY);
    (rememberDevice?localStorage:sessionStorage).setItem(rememberDevice?ZELDA_PLAYER_TOKEN_KEY:ZELDA_SESSION_TOKEN_KEY,token);
    if(rememberDevice){
      const saved=await persistZeldaPlayerTokenInNative(token);
      if(saved)zeldaNativePlayerToken=token;
      else{
        // A failed native save must not leave an older Keystore token ahead
        // of this freshly issued session. Clear the stale native credential;
        // the new token remains available in localStorage as the fallback.
        clearZeldaPlayerTokenInNative();
      }
      return saved;
    }
    clearZeldaPlayerTokenInNative();
    return true;
  }
  function clearZeldaPlayerToken(){
    zeldaPlayerValidatedThisLoad=false;
    localStorage.removeItem(ZELDA_PLAYER_TOKEN_KEY);
    sessionStorage.removeItem(ZELDA_SESSION_TOKEN_KEY);
    clearZeldaPlayerTokenInNative();
  }
  // Zelda uses its own player token; the Supabase publishable key belongs in
  // the apikey header, never in Authorization (which carries the player token).
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_yh7HLMlh_EtnTOxLjqE8ZA_h7n6xSpQ";
  async function zeldaActivityRequest(action,payload={},token=""){
    const headers={"Content-Type":"application/json","apikey":SUPABASE_PUBLISHABLE_KEY};
    if(token) headers.Authorization="Bearer "+token;
    const controller=new AbortController();
    const timeoutId=window.setTimeout(()=>controller.abort(),15000);
    try{
      const accountActions=new Set([
        "registerZeldaPlayer","loginZeldaPlayer","zeldaPlayerMe",
        "logoutZeldaPlayer","zeldaGetGameState","zeldaSaveGameState",
        "createZeldaDevicePairCode","zeldaPlayerSteps","zeldaListTravelers","zeldaPartyInvite","zeldaPartyRespond","zeldaPartyTransfer","zeldaPartyState","zeldaPartyHiddenSpot","zeldaAdminLinkLog"
      ]);
      const endpoint=accountActions.has(action)?ZELDA_ACCOUNT_URL:ACTIVITY_SYNC_URL;
      const response=await fetch(endpoint,{
        method:"POST",headers,cache:"no-store",signal:controller.signal,
        body:JSON.stringify({action,...payload})
      });
      let data={};
      try{data=await response.json();}catch(_){}
      if(!response.ok||data.error){
        const error=new Error(data.error||"Δεν ήταν δυνατή η επικοινωνία με τον λογαριασμό Zelda.");
        error.status=response.status;error.payload=data;throw error;
      }
      return data;
    }catch(error){
      if(error&&error.name==="AbortError") throw new Error("Η επικοινωνία με τον λογαριασμό καθυστέρησε. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.");
      throw error;
    }finally{
      window.clearTimeout(timeoutId);
    }
  }
  // Expose the request helper explicitly for all account and sync handlers.
  window.zeldaActivityRequest = zeldaActivityRequest;
  window.zeldaListTravelers = function(){ return zeldaActivityRequest("zeldaListTravelers",{},getZeldaPlayerToken()); };
  window.zeldaParty = function(action,payload){ return zeldaActivityRequest(action,payload||{},getZeldaPlayerToken()); };
  window.zeldaAdminLinkLog = function(){ return zeldaActivityRequest("zeldaAdminLinkLog",{},getZeldaPlayerToken()); };

  // Authentication is the entry gate for every browser and Activity WebView.
  // A paired device token alone is not a player login.
  let zeldaAuthGateRequested=false;
  // Distinguish an authenticated player whose cloud restore failed from a
  // genuinely signed-out player. The cloud gate must not erase the account UI.
  let zeldaPlayerValidatedThisLoad=false;
  // Activity rows may be fetched in parallel with account startup. Never
  // allocate them until the player's authoritative cloud state has restored.
  let zeldaCloudStateReady=false;
  // Read-only readiness hook for deterministic browser diagnostics/tests.
  window.ZeldaAccountSyncState=window.ZeldaAccountSyncState||{};
  window.ZeldaAccountSyncState.isCloudStateReady=()=>zeldaCloudStateReady;
  // Fast boot (2026-12-27): a remembered player may see their own cached
  // Chronicle and its magic words immediately, while account/cloud checks
  // continue hidden in the background. This is only trusted when every
  // ownership marker agrees: active player, shared-state owner, cloud owner
  // and the per-player snapshot all name the same player. Any mismatch keeps
  // the neutral parchment cover, so another player's progress never leaks.
  function hasVerifiedZeldaCachedState(){
    try{
      const playerId=localStorage.getItem("zeldaTravelerActivePlayerId")||"";
      if(!playerId||playerId==="legacy")return false;
      if(localStorage.getItem("zeldaTravelerStateOwnerIdV1")!==playerId)return false;
      if(localStorage.getItem("zeldaTravelerCloudPlayerIdV1")!==playerId)return false;
      const snapshot=typeof readZeldaLocalPlayerSnapshot==="function"
        ?readZeldaLocalPlayerSnapshot(playerId):null;
      return !!(snapshot&&snapshot.playerId===playerId&&snapshot.state&&
        (!snapshot.state.stateOwnerPlayerId||snapshot.state.stateOwnerPlayerId===playerId));
    }catch(_){return false;}
  }
  window.ZeldaAccountSyncState.hasVerifiedCachedState=hasVerifiedZeldaCachedState;
  let zeldaAuthGateMessage="Για να ξεκινήσεις ή να συνεχίσεις την περιπέτεια, συνδέσου στον λογαριασμό σου.";
  let zeldaAuthGateIntroReleased=false;
  let zeldaAuthGateOpenAccount=false;
  let zeldaAuthGateAccountPresented=false;
  function presentZeldaAuthGate(){
    if(!zeldaAuthGateRequested)return;
    // Wait until all tab handlers are attached before routing a signed-out player.
    if(window.__ztNavigationReady!==true){
      if(!window.__ztAuthGateNavigationWait){
        window.__ztAuthGateNavigationWait=true;
        document.addEventListener("ztNavigationReady",()=>{
          window.__ztAuthGateNavigationWait=false;
          presentZeldaAuthGate();
        },{once:true});
      }
      return;
    }
    const status=document.getElementById("zeldaAccountStatus");
    if(status)status.textContent=zeldaAuthGateMessage;
    const form=document.getElementById("zeldaAccountForm");
    const active=document.getElementById("zeldaAccountActive");
    if(zeldaPlayerValidatedThisLoad){
      if(form)form.hidden=true;
      if(active)active.hidden=false;
    }else{
      if(form)form.hidden=false;
      if(active)active.hidden=true;
    }
    // Keep the player in the Chronicle. The account dialog is shown above
    // the current story instead of redirecting the player to the Settings tab.
    // It remains dismissible; closing it never starts guest progress.
    document.querySelector('.nav-btn[data-tab="chronicle"]')?.click();
    if(zeldaAuthGateOpenAccount&&!zeldaAuthGateAccountPresented){
      zeldaAuthGateAccountPresented=true;
      const dialog=document.getElementById("ztSettingsAccountDialog");
      if(dialog&&dialog.parentElement!==document.body)document.body.appendChild(dialog);
      if(dialog&&!dialog.open&&typeof dialog.showModal==="function")dialog.showModal();
    }
  }
  function showZeldaAuthGate(message="Για να ξεκινήσεις ή να συνεχίσεις την περιπέτεια, συνδέσου στον λογαριασμό σου.",openAccount=false) {
    zeldaAuthGateRequested=true;
    if(openAccount)zeldaAuthGateOpenAccount=true;
    zeldaAuthGateMessage=message||zeldaAuthGateMessage;
    // No intro (2026-12-27): present immediately, no waiting screen.
    presentZeldaAuthGate();
  }
  function hideZeldaAuthGate(){
    zeldaAuthGateRequested=false;
    zeldaAuthGateOpenAccount=false;
    zeldaAuthGateAccountPresented=false;
    const dialog=document.getElementById("ztSettingsAccountDialog");
    if(dialog?.open)dialog.close();
  }
  window.showZeldaAuthGate=showZeldaAuthGate;
  window.hideZeldaAuthGate=hideZeldaAuthGate;
  // Returning players see cached Zelda immediately; validation is hidden.
  // Only a first/signed-out opening needs the account decision screen.
  if(!getZeldaPlayerToken()&&!localStorage.getItem("zeldaTravelerActivePlayerId"))showZeldaAuthGate("Για να ξεκινήσεις ή να συνεχίσεις την περιπέτεια, συνδέσου στον λογαριασμό σου.",true);

  window.askZeldaConfirm=function(message){
    return new Promise(resolve=>{
      const overlay=document.getElementById("zeldaActionConfirmOverlay");
      const copy=document.getElementById("zeldaActionConfirmText");
      const yes=document.getElementById("zeldaActionConfirmYes");
      const cancel=document.getElementById("zeldaActionConfirmCancel");
      if(!overlay||!copy||!yes||!cancel){resolve(false);return;}
      let settled=false;
      const finish=value=>{
        if(settled)return;
        settled=true;
        if(typeof overlay.close==="function"&&overlay.open)overlay.close();
        overlay.hidden=true;
        yes.onclick=null;
        cancel.onclick=null;
        overlay.onclick=null;
        document.removeEventListener("keydown",onKey);
        resolve(value);
      };
      const onKey=event=>{
        if(event.key==="Escape"){event.preventDefault();finish(false);}
      };
      copy.textContent=String(message||"");
      yes.onclick=()=>finish(true);
      cancel.onclick=()=>finish(false);
      overlay.onclick=event=>{if(event.target===overlay)finish(false);};
      document.addEventListener("keydown",onKey);
      overlay.hidden=false;
      // Native modal: stacks above an already-open Settings dialog, so the
      // reset confirmation is never trapped behind the window that opened it.
      if(typeof overlay.showModal==="function"&&!overlay.open)overlay.showModal();
      yes.focus();
    });
  };

  function zeldaLocalDate(){
    const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Athens",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
    const part=name=>parts.find(item=>item.type===name)?.value||"00";
    return part("year")+"-"+part("month")+"-"+part("day");
  }
  let zeldaApplyingPendingActivitySteps=false;
  function persistZeldaActivityLedgers(){
    localStorage.setItem(zeldaAppliedKey("byDate"),JSON.stringify(zeldaAppliedByDate));
    localStorage.setItem(zeldaAppliedKey("storyAdvancedByDate"),JSON.stringify(zeldaStoryAdvancedByDate));
    localStorage.setItem(zeldaAppliedKey("sideQuestOnlyDates"),JSON.stringify(zeldaSideQuestOnlyDates));
    localStorage.setItem(zeldaAppliedKey("deathLostDays"),JSON.stringify(zeldaDeathLostDays));
    localStorage.setItem(zeldaAppliedKey("bonusPoolByDate"),JSON.stringify(zeldaBonusPoolByDate));
    localStorage.setItem(zeldaAppliedKey("sideQuestStepsByDate"),JSON.stringify(zeldaSideQuestStepsByDate));
    localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsByDate"),JSON.stringify(zeldaSideQuestExtraStepsByDate));
    localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsLegacyUsedByDate"),JSON.stringify(zeldaSideQuestExtraStepsLegacyUsedByDate));
    localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsTotal"),String(zeldaSideQuestExtraStepsTotal));
    localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsConsumed"),String(zeldaSideQuestExtraStepsConsumed));
    localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsStartDate"),zeldaSideQuestExtraStepsStartDate);
  }
  // Today's choice is manual for every player, Link included. For a past
  // recorded day the player never opened, backfill uses the preselected
  // main answer only when they had not already chosen an answer.
  function applyPendingZeldaActivitySteps(){
    if(zeldaApplyingPendingActivitySteps||!QUESTS.length||!STORY_SCENES.length)return;
    zeldaApplyingPendingActivitySteps=true;
    try{
      if(!campaignStartDate){campaignStartDate=zeldaLocalDate();localStorage.setItem("zeldaTravelerCampaignStartDate",campaignStartDate);}
      const today=zeldaLocalDate();
      const activeQuest=QUESTS[activeQuestIndex];
      const activeScene=activeQuest?STORY_SCENES.filter(scene=>scene.chapter===activeQuest.chapter)[storySceneIndex]:null;
      // No auto-selected story choices; every choice is a real tap.
      const allRows=[...(latestZeldaActivityRows||[])]
        .filter(row=>row&&/^\d{4}-\d{2}-\d{2}$/.test(String(row.activity_date))&&row.activity_date>=campaignStartDate&&row.activity_date<=today)
        .sort((a,b)=>String(a.activity_date).localeCompare(String(b.activity_date)));
      // Activity keeps seven calendar days including today. Older server
      // rows must not suddenly advance more than that recorded window.
      const backfillStart=addDaysToDateString(today,-6);
      const rows=allRows.filter(row=>String(row.activity_date)>=backfillStart);
      const backfillSummary={advances:[],autoChoices:[],notes:[],blocked:"",blockedSceneId:""};
      const rewardSnapshot=()=>new Set(Object.entries(dailyAdventureState||{}).flatMap(([date,record])=>
        (record?.extraStepRewardsApplied||[]).map(value=>date+":"+value)));
      const rewardsBefore=rewardSnapshot();
      // Backfill the last week of step history before allocating, so the
      // consistency incentive also counts days the app was not opened.
      if(window.ZeldaDailyBonus&&typeof window.ZeldaDailyBonus.syncHistory==="function"){
        window.ZeldaDailyBonus.syncHistory(rows.map(row=>({
          date:String(row.activity_date),
          earnedSteps:Math.max(0,Math.floor(Number(row.steps)||0)-Math.max(0,Math.floor(Number(zeldaResetBaselineByDate[String(row.activity_date)])||0)))
        })),today,getDailyStepGoal());
      }
      // SPEC §5: an optional side quest never blocks the main story and an
      // unfinished one never costs a day. Steps therefore feed the current
      // story section first and only the surplus explores the side quest,
      // unless the player explicitly bound this section's pending choice to
      // that side quest (then the detour is the chosen route forward).
      const allocateToSideQuest=(sideQuest,remaining,date,dailyRemaining=DAILY_COUNTED_CAP_STEPS)=>{
        const key=sideQuestProgressKey(activeSideQuestType,activeSideQuestId);
        const plan=getSideQuestTravelPlan(sideQuest);
        const travel=sideQuestTravelProgressById[key]||{from:plan.from,to:plan.to,required:plan.required,progress:0};
        const travelTarget=Math.max(0,Number(travel.required)||0);
        // SPEC §9 consistency incentive: exploration credit only. Real steps
        // are consumed once (ceil of credit used); the bonus never inflates
        // the main story or the 852,000 counted-step campaign total.
        const percent=Math.max(0,Math.min(30,Number(window.ZeldaDailyBonus?.getIncentivePercent?.(date))||0));
        const sourceRemaining=Math.max(0,Math.floor(Number(remaining)||0));
        const realRemaining=Math.min(sourceRemaining,sideQuestBudgetRemaining(date));
        const incentiveTotal=realRemaining*percent+(Number(travel.incentiveRemainder)||0);
        let pool=realRemaining+Math.floor(incentiveTotal/100);
        travel.incentiveRemainder=incentiveTotal%100;
        let creditUsed=0;
        if(Number(travel.progress||0)<travelTarget&&pool>0){
          const travelAmount=Math.min(pool,travelTarget-Number(travel.progress||0));
          travel.progress=Number(travel.progress||0)+travelAmount;
          sideQuestTravelProgressById[key]=travel;
          pool-=travelAmount;creditUsed+=travelAmount;
          localStorage.setItem("zeldaTravelerSideQuestTravelProgress",JSON.stringify(sideQuestTravelProgressById));
        }
        const target=getSideQuestTarget(sideQuest,travelTarget);
        const progress=Math.max(0,Number(sideQuestProgressById[key])||0);
        const available=Math.max(0,target-progress);
        if(pool>0&&available>0){
          const amount=Math.min(pool,available);
          sideQuestProgressById[key]=progress+amount;
          creditUsed+=amount;pool-=amount;
          localStorage.setItem("zeldaTravelerSideQuestProgress",JSON.stringify(sideQuestProgressById));
        }
        const consumed=Math.min(realRemaining,Math.ceil(creditUsed/(1+percent/100)));
        if(consumed>0)zeldaSideQuestStepsByDate[date]=sideQuestBudgetUsed(date)+consumed;
        const extraConsumed=Math.max(0,consumed-Math.max(0,Math.floor(Number(dailyRemaining)||0)));
        if(extraConsumed>0)zeldaSideQuestExtraStepsLegacyUsedByDate[date]=Math.max(0,Math.floor(Number(zeldaSideQuestExtraStepsLegacyUsedByDate[date])||0))+extraConsumed;
        const complete=(Number(sideQuestProgressById[key])||0)>=target &&
          Number(sideQuestTravelProgressById[key]?.progress||0)>=travelTarget;
        return {consumed,remaining:sourceRemaining-consumed,complete};
      };
      // The legacy 2,000-step bonus pool is reserved only from the first
      // 12,000 counted steps. Steps above that daily cap use the separate,
      // cumulative subquest bank below and never re-enter this daily pool.
      const reserveBonusPool=(date,total,leftover,dailyRemaining=DAILY_COUNTED_CAP_STEPS)=>{
        const pool=Math.min(bonusPoolAmount(leftover),sideQuestBudgetRemaining(date),Math.max(0,Math.floor(Number(dailyRemaining)||0)));
        if(pool>0)zeldaBonusPoolByDate[date]=pool;
        else delete zeldaBonusPoolByDate[date];
        zeldaAppliedByDate[date]=Math.max(0,total-pool);
      };

      // Only new activity from the feature's activation date onward is
      // eligible. This prevents old synced history from creating a windfall.
      const legacySideQuestStepsBeforeSync=Object.assign({},zeldaSideQuestStepsByDate);
      const recordSideQuestExtraSteps=()=>{
        if(!/^\d{4}-\d{2}-\d{2}$/.test(String(zeldaSideQuestExtraStepsStartDate||""))){
          zeldaSideQuestExtraStepsStartDate=today;
          localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsStartDate"),today);
          queueGameStateSave();
        }
        let changed=false;
        for(const activityRow of rows){
          const date=String(activityRow.activity_date);
          if(date<zeldaSideQuestExtraStepsStartDate)continue;
          const sourceTotal=Math.max(0,Math.floor(Number(activityRow.steps)||0));
          const baseline=Math.max(0,Math.floor(Number(zeldaResetBaselineByDate[date])||0));
          const total=Math.max(0,sourceTotal-baseline);
          const trackedOverlap=Math.max(0,Math.floor(Number(zeldaSideQuestExtraStepsLegacyUsedByDate[date])||0));
          const legacyUsed=date===zeldaSideQuestExtraStepsStartDate?Math.max(trackedOverlap,Math.min(SIDE_QUEST_MAX_STEPS,Math.max(0,Math.floor(Number(legacySideQuestStepsBeforeSync[date])||0)))):trackedOverlap;
          const previous=Math.max(0,Math.floor(Number(zeldaSideQuestExtraStepsByDate[date])||0));
          const delta=calculateSideQuestExtraStepCredit(total,legacyUsed,previous);
          if(delta>0){
            zeldaSideQuestExtraStepsByDate[date]=previous+delta;
            zeldaSideQuestExtraStepsTotal+=delta;
            changed=true;
          }
        }
        if(changed){persistZeldaActivityLedgers();queueGameStateSave();}
        return changed;
      };
      const allocateSideQuestExtraSteps=()=>{
        const available=sideQuestExtraStepsAvailable();
        if(!available||!activeSideQuestId||!activeSideQuestType)return 0;
        const item=findSideQuest(activeSideQuestType,activeSideQuestId);
        if(!item)return 0;
        const key=sideQuestProgressKey(activeSideQuestType,activeSideQuestId);
        if(activeSideQuestType==="regional"){
          // Regional target is one pool (stages are slices of it), so bank
          // steps credit progress once and mirror travel progress, never
          // travel + quest as two separate charges.
          const target=Math.max(0,Math.floor(Number(item.step_target)||0));
          const progress=Math.min(target,Math.max(0,Math.floor(Number(sideQuestProgressById[key])||0)));
          const used=Math.min(available,Math.max(0,target-progress));
          if(!used)return 0;
          sideQuestProgressById[key]=progress+used;
          const travel=sideQuestTravelProgressById[key]||{from:today,to:item.location,required:target,progress};
          travel.required=target;travel.to=item.location;travel.progress=progress+used;
          sideQuestTravelProgressById[key]=travel;
          zeldaSideQuestExtraStepsConsumed=Math.min(zeldaSideQuestExtraStepsTotal,zeldaSideQuestExtraStepsConsumed+used);
          localStorage.setItem("zeldaTravelerSideQuestProgress",JSON.stringify(sideQuestProgressById));
          localStorage.setItem("zeldaTravelerSideQuestTravelProgress",JSON.stringify(sideQuestTravelProgressById));
          persistZeldaActivityLedgers();
          queueGameStateSave();
          renderMissions(); // rescue completes a full regional quest once
          window.dispatchEvent(new Event("zelda:sidequest-context-updated"));
          return used;
        }
        const plan=getSideQuestTravelPlan(item);
        const travel=sideQuestTravelProgressById[key]||{from:plan.from,to:plan.to,required:plan.required,progress:0};
        const travelTarget=Math.max(0,Number(travel.required)||0);
        const travelProgress=Math.max(0,Number(travel.progress)||0);
        const questTarget=getSideQuestTarget(item,travelTarget);
        const questProgress=Math.max(0,Number(sideQuestProgressById[key])||0);
        let pool=available,used=0;
        if(travelProgress<travelTarget){
          const amount=Math.min(pool,travelTarget-travelProgress);
          travel.progress=travelProgress+amount;
          pool-=amount;used+=amount;
          sideQuestTravelProgressById[key]=travel;
          localStorage.setItem("zeldaTravelerSideQuestTravelProgress",JSON.stringify(sideQuestTravelProgressById));
        }
        if(pool>0&&questProgress<questTarget){
          const amount=Math.min(pool,questTarget-questProgress);
          sideQuestProgressById[key]=questProgress+amount;
          used+=amount;
          localStorage.setItem("zeldaTravelerSideQuestProgress",JSON.stringify(sideQuestProgressById));
        }
        if(used>0){
          zeldaSideQuestExtraStepsConsumed=Math.min(zeldaSideQuestExtraStepsTotal,zeldaSideQuestExtraStepsConsumed+used);
          persistZeldaActivityLedgers();
          renderMissions();
          queueGameStateSave();
        }
        return used;
      };

      const currentBackfillScene=()=>{
        const quest=QUESTS[activeQuestIndex];
        if(!quest)return {quest:null,scenes:[],scene:null,index:storySceneIndex};
        const scenes=STORY_SCENES.filter(scene=>scene.chapter===quest.chapter);
        return {quest,scenes,scene:scenes[storySceneIndex]||null,index:storySceneIndex};
      };
      const sceneLabel=(quest,index)=>"Κεφάλαιο "+Number(quest?.chapter||1)+" · ενότητα "+(index+1);
      // A past recorded day may advance only the section that was already
      // current on that date. Days before storySceneOpenedDate were already
      // credited to earlier sections (or before this section existed) and
      // must never be replayed, however large their step total was.
      // One-time repair for the 2026-12-31 Health Connect range error:
      // the day's 12,575 steps synced late, after the restored save had
      // already re-stamped the current section as opened "today", so the
      // normal opened-date guard rejected yesterday forever. Credit that
      // single date once, only while neither it nor today has a recorded
      // story advance (storyAdvancedByDate is the once-only ledger, and
      // advanceStoryScene marks it), so it can never double progress.
      const lateDayRepairDate="2026-12-31";
      const lateDayRepairOk=lateDayRepairEligible({today,repairDate:lateDayRepairDate,advancedByDate:zeldaStoryAdvancedByDate,resetBaselineByDate:zeldaResetBaselineByDate,rows,goal:getDailyStepGoal()});
      const isBackfillDateEligible=(date,scene)=>{
        if(date>=today)return date===today;
        if(date===lateDayRepairDate&&lateDayRepairOk&&scene&&!scene.boss_encounter&&!scene.final_scene&&!scene.chapter_end)return true;
        return !!scene&&storySceneOpenedId===String(scene.id||"")&&
          /^\d{4}-\d{2}-\d{2}$/.test(String(storySceneOpenedDate||""))&&
          date>=storySceneOpenedDate&&date>=backfillStart;
      };
      const noteBackfillBlocked=(scene,text)=>{
        if(!backfillSummary.blocked){backfillSummary.blocked=text;backfillSummary.blockedSceneId=String(scene?.id||"");}
      };
      const ensureBackfillDefaultChoice=(scene,date)=>{
        if(date>=today||!scene||scene.chapter_end)return false;
        const choices=Array.isArray(scene.choices)?scene.choices:[];
        if(!choices.length)return true;
        const existing=String(storyChoiceSelections[scene.id]||"");
        const existingId=existing.split(":")[0];
        if(choices.some(choice=>String(choice.id)===existingId))return !existing.includes(":pending");
        const choice=choices.find(item=>item.requires_side_quest!==true)||choices[0];
        if(!choice||choice.requires_side_quest===true)return false;
        storyChoiceSelections[scene.id]=String(choice.id);
        const eventId=String(choice.event_id||("story_choice_"+scene.id+"_"+choice.id)).trim();
        if(eventId&&eventId.length<=180)completedStoryEvents.add(eventId);
        localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));
        localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
        backfillSummary.autoChoices.push(date+" · "+sceneLabel(QUESTS[activeQuestIndex],storySceneIndex));
        queueGameStateSave();
        return true;
      };
      const tryBackfillAdvance=(date)=>{
        if(date>=today||zeldaStoryAdvancedByDate[date]===true)return false;
        const {quest,scenes,scene,index}=currentBackfillScene();
        if(!quest||!scene||!isBackfillDateEligible(date,scene))return false;
        if(worldTravelState?.recovery){
          noteBackfillBlocked(scene,"η επιστροφή των 100 βημάτων από το σπίτι δεν καλύφθηκε ακόμη");
          return false;
        }
        if(isDeathLostDay(date)){
          backfillSummary.notes.push(date+" · ημέρα ήττας, χωρίς πρόοδο ιστορίας");
          return false;
        }
        const target=scene.final_scene?0:getSceneStepTarget(scene);
        if(target>0&&storySceneSteps<target)return false;
        const encounterIds=Array.isArray(scene.boss_ids)&&scene.boss_ids.length?scene.boss_ids:(scene.boss_id?[scene.boss_id]:[]);
        const bossDefeated=encounterIds.length>0&&encounterIds.every(id=>(battleState.defeatedBosses||[]).includes(id));
        if(scene.boss_encounter&&!bossDefeated){
          noteBackfillBlocked(scene,"περιμένει μάχη boss στην "+sceneLabel(quest,index));
          return false;
        }
        if(scene.final_scene||scene.chapter_end||index>=scenes.length-1){
          noteBackfillBlocked(scene,"περιμένει άνοιγμα επόμενου κεφαλαίου μετά την "+sceneLabel(quest,index));
          return false;
        }
        const existing=String(storyChoiceSelections[scene.id]||"");
        if(existing.includes(":pending")){
          noteBackfillBlocked(scene,"περιμένει την επιλεγμένη παράκαμψη στην "+sceneLabel(quest,index));
          return false;
        }
        if(!ensureBackfillDefaultChoice(scene,date)){
          noteBackfillBlocked(scene,"περιμένει επιλογή στην "+sceneLabel(quest,index));
          return false;
        }
        const from=sceneLabel(quest,index);
        const advanced=advanceStoryScene(false,{date,backfill:true,suppressNavigation:true});
        if(advanced){
          const next=currentBackfillScene();
          backfillSummary.advances.push(date+" · "+from+" → "+sceneLabel(next.quest,next.index));
        }
        return advanced;
      };
      for(const row of rows){
        const date=String(row.activity_date);
        const sourceTotal=Math.max(0,Math.floor(Number(row.steps)||0));
        const baseline=Math.max(0,Math.floor(Number(zeldaResetBaselineByDate[date])||0));
        const total=Math.max(0,sourceTotal-baseline);
        let appliedToday=Math.min(total,Math.max(0,Math.floor(Number(zeldaAppliedByDate[date])||0)));
        let remaining=Math.max(0,total-appliedToday);
        let sideQuest=null;
        if(activeSideQuestId&&activeSideQuestType&&activeSideQuestType!=="regional"){
          sideQuest=findSideQuest(activeSideQuestType,activeSideQuestId);
          if(!sideQuest){
            activeSideQuestId="";activeSideQuestType="";
            localStorage.setItem("zeldaTravelerActiveSideQuestId","");
            localStorage.setItem("zeldaTravelerActiveSideQuestType","");
          }
        }
        const isPastDay=date<today;
        const recordedGoal=Math.max(1,Math.floor(Number(dailyAdventureState?.[date]?.goalSteps)||getDailyStepGoal()));
        const rowScene=currentBackfillScene().scene;
        const backfillEligible=isBackfillDateEligible(date,rowScene);
        const reservedPoolAtRowStart=Math.min(remaining,bonusPoolAmount(zeldaBonusPoolByDate[date]));
        const freshRemainingAtRowStart=Math.max(0,remaining-reservedPoolAtRowStart);
        const coveredPastDay=isPastDay&&backfillEligible&&freshRemainingAtRowStart>0&&total>=recordedGoal&&(!worldTravelState?.recovery||total-recordedGoal>=100);
        if(coveredPastDay&&worldTravelState?.recovery){
          const destination=worldTravelState.recovery.destination;
          worldTravelState.recovery=null;
          worldTravelState.isFreeRoam=true;
          worldTravelState.location=destination;
          currentAdventureLocation=destination;
          localStorage.setItem("zeldaTravelerWorldTravelV1",JSON.stringify(worldTravelState));
          localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);
          backfillSummary.notes.push(date+" · επιστροφή 100 βημάτων καλύφθηκε");
        }
        if(coveredPastDay&&isDeathLostDay(date)){
          delete zeldaDeathLostDays[date];
          backfillSummary.notes.push(date+" · στόχος και επιστροφή κάλυψαν την ημέρα ήττας");
        }
        if(!remaining){
          tryBackfillAdvance(date);
          persistZeldaActivityLedgers();queueGameStateSave();
          continue;
        }
        // A section filled on an earlier recorded day advances on this
        // recorded day, before this day's surplus is reserved as bonus.
        if(tryBackfillAdvance(date)){
          const reservedPool=Math.min(remaining,bonusPoolAmount(zeldaBonusPoolByDate[date]));
          const dailyRemaining=Math.min(remaining,Math.max(0,DAILY_COUNTED_CAP_STEPS-Math.min(DAILY_COUNTED_CAP_STEPS,appliedToday))+reservedPool);
          if(sideQuest){
            const result=allocateToSideQuest(sideQuest,Math.min(remaining,dailyRemaining),date,dailyRemaining);
            reserveBonusPool(date,total,result.remaining,dailyRemaining);
            renderMissions();
          }else reserveBonusPool(date,total,remaining,dailyRemaining);
          persistZeldaActivityLedgers();queueGameStateSave();
          continue;
        }

        const quest=QUESTS[activeQuestIndex];
        if(!quest)break;
        const scenes=STORY_SCENES.filter(scene=>scene.chapter===quest.chapter);
        const scene=scenes[storySceneIndex];
        const selectedChoice=scene?String(storyChoiceSelections[scene.id]||""):"";
        const pendingSideQuestChoice=!!sideQuest&&selectedChoice.includes(":pending")&&
          (scene.choices||[]).some(choice=>choice.requires_side_quest===true&&
            String(choice.side_quest_id)===String(activeSideQuestId)&&
            selectedChoice.startsWith(String(choice.id)+":pending"));
        const sceneTarget=scene&&!scene.final_scene?getSceneStepTarget(scene):0;
        const sceneAvailable=Math.max(0,sceneTarget-storySceneSteps);
        const mainCanUseSteps=!!scene&&!scene.final_scene&&sceneTarget>0&&sceneAvailable>0&&
          (date===today||isBackfillDateEligible(date,scene))&&
          zeldaStoryAdvancedByDate[date]!==true&&!isDeathLostDay(date)&&!pendingSideQuestChoice&&!worldTravelState?.recovery;
        // Reserved bonus-pool steps from an earlier sync may only explore a
        // bonus quest; fresh steps feed the main story first.
        const bonusPool=Math.min(remaining,bonusPoolAmount(zeldaBonusPoolByDate[date]));
        let fresh=remaining-bonusPool;

        if(!mainCanUseSteps){
          tryBackfillAdvance(date);
          // The main story cannot use these steps (section already advanced
          // that day, death-lost day, waiting at a gate, final scene, or the
          // chosen detour): they help the bonus quest up to its 2,000-step
          // budget instead of being discarded.
          const dailyRemaining=Math.min(remaining,Math.max(0,DAILY_COUNTED_CAP_STEPS-Math.min(DAILY_COUNTED_CAP_STEPS,appliedToday))+bonusPool);
          if(sideQuest){
            if(appliedToday===0&&zeldaStoryAdvancedByDate[date]!==true)zeldaSideQuestOnlyDates[date]=true;
            const result=allocateToSideQuest(sideQuest,Math.min(remaining,dailyRemaining),date,dailyRemaining);
            reserveBonusPool(date,total,result.remaining,dailyRemaining);
            renderMissions();
          }else{
            reserveBonusPool(date,total,remaining,dailyRemaining);
          }
          persistZeldaActivityLedgers();queueGameStateSave();
          continue;
        }
        const amount=Math.min(fresh,sceneAvailable);
        if(amount>0&&!window.ZeldaTraveler.addSteps(amount,{recordActivity:false}))continue;
        appliedToday+=amount;fresh-=amount;
        // A completed recorded day covers its section even when the
        // fixed section target is above that day's recorded goal.
        if(coveredPastDay&&sceneTarget>0&&storySceneSteps<sceneTarget){
          storySceneSteps=sceneTarget;
          localStorage.setItem("zeldaTravelerStorySceneSteps",String(storySceneSteps));
        }
        tryBackfillAdvance(date);
        if(zeldaSideQuestOnlyDates[date]===true)delete zeldaSideQuestOnlyDates[date];
        // Surplus never leaks into the next story section; it explores the
        // active bonus quest or stays reserved (up to 2,000) for one.
        let leftover=bonusPool+fresh;
        const dailyRemaining=Math.min(leftover,Math.max(0,DAILY_COUNTED_CAP_STEPS-Math.min(DAILY_COUNTED_CAP_STEPS,appliedToday))+bonusPool);
        if(sideQuest&&leftover>0){
          const result=allocateToSideQuest(sideQuest,Math.min(leftover,dailyRemaining),date,dailyRemaining);
          leftover=result.remaining;
          renderMissions();
        }
        reserveBonusPool(date,total,leftover,dailyRemaining);
        persistZeldaActivityLedgers();
        queueGameStateSave();
      }
      localStorage.setItem(zeldaAppliedKey("sideQuestOnlyDates"),JSON.stringify(zeldaSideQuestOnlyDates));
      window.ZeldaDailyBonus?.refreshPendingRewards?.();
      const rewardsAfter=rewardSnapshot();
      const newRewards=[...rewardsAfter].filter(key=>!rewardsBefore.has(key)&&key.slice(0,10)<today);
      const blockedSignature=backfillSummary.blockedSceneId+"|"+backfillSummary.blocked;
      const blockedKey=zeldaAppliedKey("backfillBlockedSummary");
      const showBlocked=!!backfillSummary.blocked&&localStorage.getItem(blockedKey)!==blockedSignature;
      const pendingPastDays=rows.filter(row=>{const date=String(row.activity_date);const total=Math.max(0,Math.floor(Number(row.steps)||0)-Math.floor(Number(zeldaResetBaselineByDate[date])||0));return date<today&&date>=backfillStart&&total>0&&zeldaStoryAdvancedByDate[date]!==true;}).map(row=>String(row.activity_date)+" · "+Math.max(0,Math.floor(Number(row.steps)||0)-Math.floor(Number(zeldaResetBaselineByDate[String(row.activity_date)])||0)).toLocaleString("el-GR")+" βήματα");
      const pendingKey=zeldaAppliedKey("previousDaysPendingSummary");
      const pendingSignature=pendingPastDays.join("|")+"|"+backfillSummary.blocked;
      const showPending=pendingPastDays.length>0&&localStorage.getItem(pendingKey)!==pendingSignature;
      if(backfillSummary.advances.length||showBlocked||showPending){
        const lines=["Συγχρονίστηκαν καταγεγραμμένα βήματα έως 7 ημερών."];
        if(backfillSummary.advances.length)lines.push("Πρόοδος: "+backfillSummary.advances.join(" · ")+".");
        if(backfillSummary.autoChoices.length)lines.push("Χρησιμοποιήθηκε η προεπιλεγμένη κύρια απάντηση: "+backfillSummary.autoChoices.join(" · ")+".");
        if(newRewards.length)lines.push("Ανταμοιβές έξτρα βημάτων που δόθηκαν: "+newRewards.length+".");
        if(backfillSummary.notes.length)lines.push([...new Set(backfillSummary.notes)].join(" · ")+".");
        if(pendingPastDays.length)lines.push("Προηγούμενες ημέρες: τα βήματα έγιναν ("+pendingPastDays.join(" · ")+"), αλλά οι ενέργειες στην εφαρμογή Zelda δεν ολοκληρώθηκαν ακόμη.");
        if(backfillSummary.blocked)lines.push("Σταμάτησε γιατί "+backfillSummary.blocked+".");
        window.ZeldaDailyBonus?.queueNotice?.(lines.join("\n"));
        if(backfillSummary.blocked)localStorage.setItem(blockedKey,blockedSignature);
        else localStorage.removeItem(blockedKey);
        if(pendingPastDays.length)localStorage.setItem(pendingKey,pendingSignature);else localStorage.removeItem(pendingKey);
      }
      recordSideQuestExtraSteps();
      // Today's exploration is spent first; the cumulative extra bank
      // (steps above the 12,000 daily cap) only fills what remains.
      if(activeSideQuestType==="regional"&&window.ZeldaTraveler?.syncRegionalExploration){
        for(const row of rows){
          const date=String(row.activity_date);
          const total=Math.max(0,Math.floor(Number(row.steps)||0)-Math.max(0,Math.floor(Number(zeldaResetBaselineByDate[date])||0)));
          const received=Math.max(0,Math.floor(Number(dailyAdventureState?.[date]?.partyReceivedSteps)||0));
          const exploration=Math.min(5000,Math.max(0,Math.min(7000,Math.max(0,total-5000)+received)-2000));
          window.ZeldaTraveler.syncRegionalExploration(date,exploration);
          if(activeSideQuestType!=="regional")break;
        }
      }
      allocateSideQuestExtraSteps();
      renderCampaignProgress(latestZeldaActivityRows);
    }finally{
      zeldaApplyingPendingActivitySteps=false;
    }
  }

  function renderZeldaAccount(player){
    const form=document.getElementById("zeldaAccountForm"),active=document.getElementById("zeldaAccountActive"),status=document.getElementById("zeldaAccountStatus");
    if(player){activeZeldaPlayerId=String(player.id);localStorage.setItem("zeldaTravelerActivePlayerId",activeZeldaPlayerId);localStorage.setItem("zeldaTravelerActivePlayerName",String(player.name||"Παίκτης"));form.hidden=true;active.hidden=false;document.getElementById("zeldaPlayerWelcome").textContent="Συνδεδεμένος παίκτης: "+(player.name||"Παίκτης");status.textContent="Ο λογαριασμός σου είναι ενεργός. Η πρόοδος και τα βήματά σου συνδέονται με αυτόν τον λογαριασμό.";}
    else{activeZeldaPlayerId="legacy";localStorage.removeItem("zeldaTravelerActivePlayerId");localStorage.removeItem("zeldaTravelerActivePlayerName");form.hidden=false;active.hidden=true;if(!status.dataset.error)status.textContent="Για να ξεκινήσεις ή να συνεχίσεις, συνδέσου ή δημιούργησε λογαριασμό. Η πρόοδός σου αποθηκεύεται στον λογαριασμό cloud.";}
    const recoveryButton=document.getElementById("zeldaRestoreConflictBtn");
    if(recoveryButton){
      let backup=null;
      backup=readStoredJson("zeldaTravelerConflictBackupV1",null);
      recoveryButton.hidden=!player||!backup||!backup.state||backup.playerId!==String(player.id);
    }
    if(goalDisplay)goalDisplay.textContent=getZeldaDisplayName();
    if(typeof syncLinkMarkerName==="function")syncLinkMarkerName();
    renderMissions();
    renderChapterAccessGate(STORY_SCENES.filter(scene=>scene.chapter===Number(QUESTS[activeQuestIndex]?.chapter || 1))[storySceneIndex]);
  }


  function updateZeldaCredentialField(){
    const mode=document.getElementById("zeldaCredentialType").value,input=document.getElementById("zeldaPlayerPin"),label=document.getElementById("zeldaCredentialLabel");
    if(mode==="pin"){label.textContent="PIN (4–8 ψηφία)";input.inputMode="numeric";input.pattern="[0-9]*";input.maxLength=8;input.minLength=4;input.placeholder="4–8 ψηφία";}
    else{label.textContent="Κωδικός πρόσβασης (6–20 χαρακτήρες)";input.removeAttribute("inputmode");input.removeAttribute("pattern");input.maxLength=20;input.minLength=6;input.placeholder="6–20 χαρακτήρες";}
  }
  document.getElementById("zeldaCredentialType").addEventListener("change",updateZeldaCredentialField);
  const ZELDA_SAVED_PLAYERS_KEY = "zeldaTravelerSavedPlayersV1";
  function getSavedZeldaPlayers(){
    try{
      const names=readStoredArray(ZELDA_SAVED_PLAYERS_KEY);
      return Array.isArray(names)?names.filter(name=>typeof name==="string").slice(0,12):[];
    }catch(_){return [];}
  }
  function rememberZeldaPlayer(name){
    const normalized=String(name||"").trim().normalize("NFC");
    if(!normalized)return;
    const names=getSavedZeldaPlayers().filter(item=>item.toLocaleLowerCase("el-GR")!==normalized.toLocaleLowerCase("el-GR"));
    names.unshift(normalized);
    localStorage.setItem(ZELDA_SAVED_PLAYERS_KEY,JSON.stringify(names.slice(0,12)));
    renderSavedZeldaPlayers();
  }
  function renderSavedZeldaPlayers(){
    const list=document.getElementById("zeldaSavedPlayers");
    if(!list)return;
    list.replaceChildren(...getSavedZeldaPlayers().map(name=>{
      const option=document.createElement("option");option.value=name;return option;
    }));
  }
  renderSavedZeldaPlayers();

  let zeldaAccountSubmitBusy=false;
  async function zeldaAccountSubmit(action){
    if(zeldaAccountSubmitBusy)return;
    zeldaAccountSubmitBusy=true;
    try{return await zeldaAccountSubmitInner(action);}finally{zeldaAccountSubmitBusy=false;}
  }
  async function zeldaAccountSubmitInner(action){
    const nameInput=document.getElementById("zeldaPlayerName");
    const name=nameInput.value.trim().normalize("NFC");
    const credential=document.getElementById("zeldaPlayerPin").value;
    const credentialType=document.getElementById("zeldaCredentialType").value;
    const status=document.getElementById("zeldaAccountStatus");
    document.getElementById("zeldaPlayerPin").autocomplete=action==="registerZeldaPlayer"?"new-password":"current-password";
    status.dataset.error="";
    if(!/^[\p{L}\p{N}_-]{1,24}$/u.test(name)){
      status.dataset.error="1";
      status.textContent="Το όνομα παίκτη πρέπει να είναι μία λέξη, χωρίς κενά ή σύμβολα.";
      return;
    }
    if(credentialType==="pin"?!/^\d{4,8}$/.test(credential):!/^[\p{L}\p{N}]{6,20}$/u.test(credential)){
      status.dataset.error="1";
      status.textContent=credentialType==="pin"
        ?"Το PIN πρέπει να έχει 4 έως 8 ψηφία."
        :"Ο κωδικός πρέπει να έχει 6 έως 20 γράμματα ή αριθμούς, χωρίς κενά.";
      return;
    }
    nameInput.value=name;
    status.textContent=action==="registerZeldaPlayer"?"Δημιουργία λογαριασμού...":"Έλεγχος στοιχείων...";
    window.dispatchEvent(new Event("zelda:account-boot-pending"));window.__ztAccountBootSignedOut=false;
    try{
      const data=await window.zeldaActivityRequest(action,{name,credential,credentialType},"");
      if(!/^[0-9a-f]{64}$/.test(data.playerToken||""))throw new Error("Δεν επιστράφηκε έγκυρο κλειδί λογαριασμού.");
      const rememberDevice=await window.askZeldaRememberDevice();
      const nativeTokenSaved=await setZeldaPlayerToken(data.playerToken,rememberDevice);
      if(rememberDevice&&window.ZeldaNative&&!nativeTokenSaved){
        status.textContent="Η σύνδεση ολοκληρώθηκε. Τοπική αποθήκευση ενεργή· η ασφαλής αποθήκευση Android δεν επιβεβαιώθηκε.";
      }
      if(rememberDevice)rememberZeldaPlayer(data.player?.name||name);
      // The login/register response itself issued a valid player session.
      // Keep that authenticated identity visible even if cloud-state restore fails.
      zeldaPlayerValidatedThisLoad=true;
      zeldaCloudStateReady=false;
      document.getElementById("zeldaPlayerPin").value="";
      // Account isolation: wipe any previous player's on-screen/local state
      // before this account becomes active, so their history/items/fog can
      // never appear (or be saved) under the new player.
      window.clearZeldaLocalStateForAccountSwitch?.(data.player?.id);
      // Set the authenticated player ID before cloud initialization; the
      // save layer deliberately refuses to run while the account is legacy.
      renderZeldaAccount(data.player);
      // A valid player session must survive a temporary cloud-state outage.
      // Keep the account active and the token intact; never turn a cloud-load
      // failure into a false signed-out state.
      try{
        await initializeZeldaCloudState(action==="registerZeldaPlayer");
        zeldaCloudStateReady=true;
        window.dispatchEvent(new Event("zelda:cloud-state-ready"));window.__ztAccountBootSignedOut=false;
      }catch(cloudError){
        zeldaCloudStateReady=false;
        status.dataset.error="1";
        status.textContent="Ο λογαριασμός συνδέθηκε, αλλά δεν φορτώθηκε ακόμη η πρόοδος cloud. Η σύνδεση διατηρήθηκε· δοκίμασε ξανά σε λίγο.";
        console.warn("Zelda cloud initialization after login:",cloudError);
        return;
      }
      window.hideZeldaAuthGate?.();
      renderQuest();renderInventory();renderMissions();renderStoryScene();renderBossPanel();
      // Navigate immediately after the cloud campaign is ready; step refresh
      // is ancillary and must never delay the player's return to the Chronicle.
      document.querySelector('.nav-btn[data-tab="chronicle"]')?.click();
      // Step-history refresh is ancillary: an Activity API outage must not
      // undo a valid player login or hide an already restored cloud campaign.
      try{await syncZeldaActivitySteps();}
      catch(stepError){
        const activityStatus=document.getElementById("activitySyncStatus");
        if(activityStatus)activityStatus.textContent="Ο λογαριασμός και η πρόοδος φορτώθηκαν. Ο συγχρονισμός βημάτων θα επαναληφθεί.";
        console.warn("Zelda step refresh after login:",stepError);
      }
      // If this is the native Zelda APK, pair its Health Connect device automatically
      // after account authentication; browsers keep the existing manual/native-free flow.
      void ensureZeldaDevicePairing();
      // Chronicle navigation already happened before the optional step refresh.
    }
    catch(error){renderZeldaAccount(null);status.dataset.error="1";status.textContent=error.message||"Δεν ολοκληρώθηκε η σύνδεση.";}
  }
  window.zeldaAccountSubmit=zeldaAccountSubmit;
  const zeldaLoginButton=document.getElementById("zeldaLoginBtn");
  if(zeldaLoginButton&&!zeldaLoginButton.dataset.loginHandlerBound){
    zeldaLoginButton.dataset.loginHandlerBound="1";
    zeldaLoginButton.addEventListener("click",()=>window.openZeldaLoginDialog?.());
  }
  async function initializeZeldaPlayer(){
    zeldaCloudStateReady=false;
    window.dispatchEvent(new Event("zelda:account-boot-pending"));window.__ztAccountBootSignedOut=false;
    // Cached Chronicle stays visible; account/cloud checks run hidden.
    await zeldaNativeDeviceTokenReady;
    const token=getZeldaPlayerToken();
    if(!token){
      renderZeldaAccount(null);
      // Keep a one-time copy of legacy, unclaimed local progress for migration
      // when the player first signs in. Never create or update guest progress.
      if(!localStorage.getItem("zeldaTravelerCloudPlayerIdV1")){
        try{storeZeldaGuestProgress();}catch(error){console.warn("Legacy progress migration snapshot:",error);}
      }
      showZeldaAuthGate("Για να παίξεις, χρειάζεται να συνδεθείς ή να δημιουργήσεις λογαριασμό. Χωρίς σύνδεση δεν ξεκινά νέα πρόοδος.",true);
      window.dispatchEvent(new Event("zelda:account-boot-signed-out"));window.__ztAccountBootSignedOut=true;
      return false;
    }
    let validatedPlayer=null;
    try{
      const data=await window.zeldaActivityRequest("zeldaPlayerMe",{},token);
      validatedPlayer=data.player;
      zeldaPlayerValidatedThisLoad=true;
      window.clearZeldaLocalStateForAccountSwitch?.(validatedPlayer?.id);
      renderZeldaAccount(validatedPlayer);
      // Retry the one-time legacy migration after a reload if the first
      // account initialization was interrupted before the cloud save finished.
      await initializeZeldaCloudState(false);
      window.hideZeldaAuthGate?.();
      // Authenticated players start directly in the Chronicle (no intro).
      document.querySelector('.nav-btn[data-tab="chronicle"]')?.click();
      zeldaCloudStateReady=true;
      window.dispatchEvent(new Event("zelda:cloud-state-ready"));window.__ztAccountBootSignedOut=false;
      // The first Activity fetch may have raced the cloud restore; fetch again
      // now that this account's authoritative state is ready.
      await syncZeldaActivitySteps();
      // Existing APK users who signed in before automatic pairing was added are
      // paired on their next authenticated launch, without another settings tap.
      void ensureZeldaDevicePairing();
      return true;
    }catch(error){
      if(error.status===401){
        clearZeldaPlayerToken();
        window.clearZeldaLocalStateForAccountSwitch?.("");
        zeldaCloudStateReady=false;
        renderZeldaAccount(null);
        showZeldaAuthGate("Η σύνδεσή σου έληξε. Συνδέσου ξανά για να συνεχίσεις την αποθηκευμένη πρόοδό σου.",true);
        window.dispatchEvent(new Event("zelda:account-boot-signed-out"));window.__ztAccountBootSignedOut=true;
      }else{
        // A network/cloud outage is not proof that the stored token is invalid.
        // Preserve the token and cached account identity while keeping gameplay gated.
        const cachedId=localStorage.getItem("zeldaTravelerActivePlayerId")||"";
        const cachedName=localStorage.getItem("zeldaTravelerActivePlayerName")||"Παίκτης";
        if(validatedPlayer)renderZeldaAccount(validatedPlayer);
        else if(cachedId&&cachedId!=="legacy")renderZeldaAccount({id:cachedId,name:cachedName,active:true});
        showZeldaAuthGate("Ο λογαριασμός επιβεβαιώθηκε, αλλά δεν ολοκληρώθηκε η φόρτωση της προόδου cloud. Η σύνδεση παραμένει ενεργή. Λεπτομέρεια: "+String(error?.message||"άγνωστο σφάλμα").slice(0,180),true);
      }
      return false;
    }
  }
  updateZeldaCredentialField();
  document.getElementById("chapterGateRegisterBtn").addEventListener("click",()=>openZeldaAccountSettings("register"));
  document.getElementById("chapterGateLoginBtn").addEventListener("click",()=>openZeldaAccountSettings("login"));
  document.getElementById("chapterGateReplayBtn").addEventListener("click",()=>replayZeldaFirstChapter());
  document.getElementById("chapterGateContinueBtn").addEventListener("click",(event)=>{
    // Blocked-next gate: send the player to the side quests that unlock
    // the next chapter instead of a silent failed chapter jump.
    if(event.currentTarget.dataset.gateMode==="missions"){
      document.querySelector('.nav-btn[data-tab="missions"]')?.click();
      document.getElementById("sideMissionList")?.scrollIntoView({behavior:"auto",block:"start"});
      return;
    }
    goToZeldaQuest(activeQuestIndex + 1);
  });
  document.getElementById("zeldaRegisterBtn").addEventListener("click",()=>window.openZeldaRegisterWizard?.());
  document.getElementById("zeldaRestoreConflictBtn").addEventListener("click",()=>window.restoreZeldaConflictSnapshot?.());
  document.getElementById("zeldaResetProgressBtn").addEventListener("click",()=>resetZeldaGameProgress());
  const zeldaLogoutButton=document.getElementById("zeldaLogoutBtn");
  zeldaLogoutButton.addEventListener("click",async()=>{
    if(zeldaLogoutButton.disabled)return;
    const token=getZeldaPlayerToken();
    const accountStatus=document.getElementById("zeldaAccountStatus");
    zeldaLogoutButton.disabled=true;
    zeldaLogoutButton.textContent="Αποσύνδεση...";
    if(accountStatus){accountStatus.dataset.error="";accountStatus.textContent="Αποθήκευση προόδου και αποσύνδεση...";}
    try{
      // Do not sign out until the authoritative player-cloud snapshot is confirmed.
      if(token){
        const saved=await saveZeldaCloudStateNow();
        if(saved!==true)throw new Error("Δεν επιβεβαιώθηκε η αποθήκευση στο cloud. Παραμένεις συνδεδεμένος ώστε να μη χαθεί η πρόοδός σου.");
        try{await window.zeldaActivityRequest("logoutZeldaPlayer",{},token);}catch(_){}
      }
      localStorage.removeItem("zeldaTravelerGuestProgressV1");
      localStorage.removeItem("zeldaTravelerGuestProgressV1CorruptBackupV1");
      // The signed-out device must not keep showing this player's battle
      // history, items or fog to whoever opens the game next.
      window.clearZeldaLocalStateForAccountSwitch?.("");
      zeldaCloudStateReady=false;
      clearZeldaPlayerToken();
      zeldaCloudVersion=0;
      renderZeldaAccount(null);
      window.showZeldaAuthGate?.("Έγινε αποσύνδεση. Για να συνεχίσεις την περιπέτεια, συνδέσου ξανά στον λογαριασμό σου.",true);
      window.dispatchEvent(new Event("zelda:account-boot-signed-out"));window.__ztAccountBootSignedOut=true;
      latestZeldaTodaySteps=0;
      stepsDisplay.textContent="—";
      renderTodayStepProgress();
      const activityStatus=document.getElementById("activitySyncStatus");
      if(activityStatus)activityStatus.textContent="";
      if(accountStatus){accountStatus.dataset.error="";accountStatus.textContent="Η πρόοδός σου παραμένει αποθηκευμένη στον λογαριασμό cloud. Συνδέσου για να συνεχίσεις."; }
    }catch(error){
      // Keep the authenticated session active if the final cloud save failed.
      if(accountStatus){accountStatus.dataset.error="1";accountStatus.textContent=error.message||"Δεν ολοκληρώθηκε η αποσύνδεση. Η σύνδεση παραμένει ενεργή.";}
    }finally{
      zeldaLogoutButton.disabled=false;
      zeldaLogoutButton.textContent="Αποσύνδεση λογαριασμού";
    }
  });

  const zeldaShareFriendButton=document.getElementById("zeldaShareFriendBtn");
  if(zeldaShareFriendButton)zeldaShareFriendButton.addEventListener("click",async()=>{
    const status=document.getElementById("zeldaShareFriendStatus");
    const shareUrl="https://seemsfunny21.github.io/zeldatraveler/";
    const shareText="Zelda Traveler — περπάτα και ζήσε την περιπέτεια: "+shareUrl+" (Android εφαρμογή: https://github.com/seemsfunny21/zeldatraveler/releases/download/latest/zelda.apk)";
    if(status)status.textContent="";
    if(navigator.share){
      try{await navigator.share({title:"Zelda Traveler",text:shareText,url:shareUrl});return;}
      catch(error){if(error&&error.name==="AbortError")return;}
    }
    try{
      await navigator.clipboard.writeText(shareText);
      if(status)status.textContent="Ο σύνδεσμος αντιγράφηκε — επικόλλησέ τον σε Messenger, Instagram, Facebook ή email.";
    }catch(error){
      if(status)status.textContent=shareText;
    }
  });
  document.getElementById("zeldaConnectActivityBtn").addEventListener("click",async()=>{
    const token=getZeldaPlayerToken();if(!token){const status=document.getElementById("zeldaAccountStatus");if(status)status.textContent="Συνδέσου πρώτα στον λογαριασμό Zelda για να συνδέσεις την εφαρμογή Ζelda.";return;}
    const button=document.getElementById("zeldaConnectActivityBtn");button.disabled=true;button.textContent="Δημιουργία ασφαλούς σύνδεσης...";
    try{const data=await window.zeldaActivityRequest("createZeldaDevicePairCode",{},token);if(!/^[0-9a-f]{64}$/.test(data.pairCode||""))throw new Error("Δεν δημιουργήθηκε έγκυρος κωδικός.");const paired=await pairZeldaDeviceViaBridge(data.pairCode);if(paired?.ok){zeldaNativeDeviceToken=paired.token;if(activeZeldaPlayerId)localStorage.setItem(ZELDA_AUTO_DEVICE_PLAYER_KEY,String(activeZeldaPlayerId));localStorage.removeItem(ZELDA_AUTO_DEVICE_PLAYER_KEY+"Pending");requestNativeStepsSync(true);button.textContent="Η εφαρμογή Ζelda συνδέθηκε";setTimeout(()=>{button.textContent="Σύνδεση εφαρμογής Ζelda";button.disabled=false;},2500);return;}if(paired&&!paired.ok)throw new Error("Δεν ολοκληρώθηκε η σύνδεση της συσκευής.");button.textContent="Άνοιγμα Ζelda…";const activityUrl="seemsfunnyactivity://zelda-connect?code="+encodeURIComponent(data.pairCode);window.location.href=activityUrl;setTimeout(()=>{if(!document.hidden){button.textContent="Δεν άνοιξε η Ζelda — λήψη zelda.apk…";window.location.href="https://github.com/seemsfunny21/zeldatraveler/releases/download/latest/zelda.apk";}},1800);}
    catch(error){button.textContent=error.message||"Αποτυχία σύνδεσης";setTimeout(()=>{button.textContent="Σύνδεση εφαρμογής Ζelda";button.disabled=false;},2500);}
  });

  let zeldaActivitySyncQueued=false;
  // The native APK uploads Health Connect totals; the web game only reads
  // them back. Ask native to upload now (boot/resume/visibility) instead of
  // waiting for a cold start or the 6-hour background worker. Older APKs
  // ignore the unknown bridge message harmlessly.
  let zeldaNativeSyncRequestedAt=0;
  function requestNativeStepsSync(force=false){
    const bridge=window.ZeldaNative;
    if(!bridge||typeof bridge.postMessage!=="function")return false;
    const now=Date.now();
    if(!force&&now-zeldaNativeSyncRequestedAt<20000)return false;
    zeldaNativeSyncRequestedAt=now;
    try{bridge.postMessage("syncStepsNow");return true;}catch(_){return false;}
  }
  window.requestNativeStepsSync=requestNativeStepsSync;
  // Native calls this after a successful upload so fresh totals are read
  // immediately instead of at the next 30s poll.
  window.__ztNativeStepsSynced=()=>{syncZeldaActivitySteps().catch(()=>{});};
  window.__ztNativeStepsSyncResult=(result)=>{
    const status=document.getElementById("activitySyncStatus");
    if(result?.ok){syncZeldaActivitySteps().catch(()=>{});return;}
    const reason=String(result?.reason||"error");
    if(status)status.textContent=reason==="permission"?"Δεν δόθηκε άδεια βημάτων Health Connect — Ρυθμίσεις → Βήματα.":reason==="unpaired"||reason==="pairing_expired"?"Η εφαρμογή Ζelda δεν είναι συνδεδεμένη με τον λογαριασμό — γίνεται αυτόματη επανασύνδεση…":"Ο συγχρονισμός βημάτων απέτυχε — πάτα Ρυθμίσεις → Βήματα για νέα προσπάθεια.";
    if(reason==="unpaired"||reason==="pairing_expired"){
      zeldaNativeDeviceToken="";localStorage.removeItem(ZELDA_AUTO_DEVICE_PLAYER_KEY);
      void ensureZeldaDevicePairing(true);
    }
    window.refreshZeldaStepsPermission?.();
  };
  window.repairZeldaStepsSync=async()=>{
    const paired=await ensureZeldaDevicePairing(true);
    if(!paired)requestNativeStepsSync(true);
    await syncZeldaActivitySteps();
  };
  async function syncZeldaActivitySteps(){
    if(zeldaActivitySyncBusy){zeldaActivitySyncQueued=true;return;}
    const playerToken=getZeldaPlayerToken();
    if(!playerToken)return;
    const syncPlayerId=activeZeldaPlayerId;
    zeldaActivitySyncBusy=true;
    try{
      const data=await window.zeldaActivityRequest("zeldaPlayerSteps",{},playerToken);
      // Account race guard: a late response for the previous player must
      // never apply steps to whoever signed in meanwhile.
      if(getZeldaPlayerToken()!==playerToken||activeZeldaPlayerId!==syncPlayerId)return;
      const today=zeldaLocalDate();
      // Link only: yesterday's steps are deleted; today auto-fills to a
      // best-player total and then flows through every normal rule.
      const rawRows=window.linkDailyActivityRows?.(today)||data.days||[];
      const byDate=new Map();
      for(const row of rawRows){const d=String(row?.activity_date||"");if(!d)continue;const prev=byDate.get(d);if(!prev||Number(row.steps)>Number(prev.steps))byDate.set(d,row);}
      const activityRows=[...byDate.values()];
      latestZeldaActivityRows=activityRows;
      // The Activity poll is the authoritative input for both the daily goals
      // and the story ledger. Apply it only after this player's cloud snapshot
      // has been restored; this is idempotent by per-date applied ledgers.
      if(zeldaCloudStateReady&&zeldaPlayerValidatedThisLoad&&activeZeldaPlayerId!=="legacy"){
        applyPendingZeldaActivitySteps();
      }
      const row=activityRows.find(item=>item.activity_date===today);
      latestZeldaTodaySteps=Math.max(0,Math.floor(Number(row&&row.steps)||0));
      // The step counter is refreshed after the idempotent progress allocator.
      // Story transitions use the existing controlled scene-advance path.
      renderTodayStepProgress();
      stepsDisplay.textContent=latestZeldaTodaySteps.toLocaleString("el-GR");
      const syncStatus=document.getElementById("activitySyncStatus");
      if(syncStatus){
        const syncedAt=row&&row.synced_at?Date.parse(row.synced_at):NaN;
        const stale=!row||!Number.isFinite(syncedAt)||Date.now()-syncedAt>2*60*60*1000;
        syncStatus.textContent=stale?"Τα βήματα δεν έχουν συγχρονιστεί ακόμη σήμερα — γίνεται έλεγχος σύνδεσης και συγχρονισμός…":"Βήματα συγχρονισμένα ✓";
        if(stale){requestNativeStepsSync(true);void ensureZeldaDevicePairing();}
      }
      window.refreshZeldaStepsPermission?.();
      // Queue road battles from the same authoritative Health Connect rows
      // used by story progress, but only after this player's cloud state is restored.
      if(zeldaCloudStateReady&&zeldaPlayerValidatedThisLoad&&activeZeldaPlayerId!=="legacy"){
        window.ZeldaWorldTravel?.updateFromRows?.(activityRows);
      }
    }catch(error){
      const status=document.getElementById("activitySyncStatus");
      if(status) status.textContent=error.message||"Αποτυχία λήψης βημάτων από Activity";
      if(error.status===401){
        // Activity pairing has a separate session from the Zelda player account.
        // An expired/unpaired Activity session must never sign the player out.
        const status=document.getElementById("activitySyncStatus");
        if(status)status.textContent="Δεν υπάρχει ενεργή σύνδεση Activity. Ο λογαριασμός Zelda παραμένει συνδεδεμένος.";
        if(window.ZeldaNative&&localStorage.getItem(ZELDA_AUTO_DEVICE_PLAYER_KEY)===String(syncPlayerId||""))localStorage.removeItem(ZELDA_AUTO_DEVICE_PLAYER_KEY);
      }
    }finally{
      zeldaActivitySyncBusy=false;
      if(zeldaActivitySyncQueued){
        zeldaActivitySyncQueued=false;
        Promise.resolve().then(()=>syncZeldaActivitySteps()).catch(error=>console.warn("Queued Zelda activity refresh:",error));
      }
    }
  }
  async function initializeZeldaActivity(){
    if(getZeldaPlayerToken()) await syncZeldaActivitySteps();
    else {
      const status=document.getElementById("activitySyncStatus");
      if(status) status.textContent="";
    }
  }

  window.ZeldaTraveler.addSteps=(delta,options={})=>{
    const amount=Math.max(0,Math.floor(Number(delta)||0));
    if(!amount||!STORY_SCENES.length)return false;
    const currentChapter=QUESTS[activeQuestIndex]?QUESTS[activeQuestIndex].chapter:1;
    const scenes=STORY_SCENES.filter(scene=>scene.chapter===currentChapter);
    if(!scenes.length)return false;
    const currentScene=scenes[storySceneIndex];
    if(!currentScene||currentScene.final_scene)return false;
    const currentTarget=getSceneStepTarget(currentScene);
    if(!currentTarget)return false;
    const beforeSteps=storySceneSteps;
    const appliedAmount=Math.min(amount,Math.max(0,currentTarget-beforeSteps));
    if(!appliedAmount)return false;
    storySceneSteps=Math.min(currentTarget,beforeSteps+appliedAmount);
    localStorage.setItem("zeldaTravelerStorySceneIndex",String(storySceneIndex));
    localStorage.setItem("zeldaTravelerStorySceneSteps",String(storySceneSteps));
    queueGameStateSave();
    renderStoryScene();
    const choiceReady=!Array.isArray(currentScene.choices)||!currentScene.choices.length||
      (!!storyChoiceSelections[currentScene.id]&&!String(storyChoiceSelections[currentScene.id]).includes(":pending"));
    if(!zeldaApplyingPendingActivitySteps&&storySceneSteps>=currentTarget&&choiceReady&&!currentScene.boss_encounter&&!currentScene.boss_id&&
      !(Array.isArray(currentScene.boss_ids)&&currentScene.boss_ids.length)){
      const previousQuestIndex=activeQuestIndex,previousSceneIndex=storySceneIndex;
      const wasApplyingPending=zeldaApplyingPendingActivitySteps;
      if(!wasApplyingPending)zeldaApplyingPendingActivitySteps=true;
      try{advanceStoryScene(false);}finally{if(!wasApplyingPending)zeldaApplyingPendingActivitySteps=false;}
      if(activeQuestIndex!==previousQuestIndex||storySceneIndex!==previousSceneIndex){
        const date=zeldaLocalDate();
        zeldaStoryAdvancedByDate[date]=true;
        localStorage.setItem(zeldaAppliedKey("storyAdvancedByDate"),JSON.stringify(zeldaStoryAdvancedByDate));
      }
    }
    if(options.recordActivity!==false){
      const date=zeldaLocalDate();
      const previous=Math.max(0,Math.floor(Number(zeldaAppliedByDate[date])||0));
      const row=(latestZeldaActivityRows||[]).find(item=>String(item.activity_date)===date);
      const sourceTotal=row?Math.max(0,Math.floor(Number(row.steps)||0)-Math.max(0,Math.floor(Number(zeldaResetBaselineByDate[date])||0))):previous+appliedAmount;
      zeldaAppliedByDate[date]=Math.min(sourceTotal,previous+appliedAmount);
      localStorage.setItem(zeldaAppliedKey("byDate"),JSON.stringify(zeldaAppliedByDate));
      queueGameStateSave();
    }
    return true;
  };
  window.ZeldaTraveler.setHearts=value=>{battleState.hearts=Math.max(1,Math.min(20,Number(value)||1));saveBattleState();renderBossPanel();};
  window.ZeldaTraveler.addFairy=()=>{battleState.fairies=Math.min(4,battleState.fairies+1);saveBattleState();renderInventory();renderBossPanel();};
  window.ZeldaTraveler.unlockBossItem=id=>{unlockedItemNames.add(id);localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));queueGameStateSave();window.ZeldaDailyBonus?.refreshPendingRewards?.();renderInventory();renderBossPanel();};


(function(){
  "use strict";

  const STORAGE_KEY = "zeldaTravelerReaderPreferencesV1";
  const BOLD_DEFAULT_MIGRATION_KEY = "zeldaTravelerReaderBoldDefaultV1";
  const SIZE_DEFAULT_MIGRATION_KEY = "zeldaTravelerReaderSizeXlargeDefaultV1";
  const DEFAULTS = {
    bold: true,
    italic: false,
    underline: false,
    size: "xlarge",
    font: "sans",
    theme: "parchment",
    spacing: "normal"
  };
  const root = document.getElementById("tab-settings");
  if (!root) return;

  const controls = {
    bold: document.getElementById("readerBold"),
    italic: document.getElementById("readerItalic"),
    underline: document.getElementById("readerUnderline"),
    size: document.getElementById("readerTextSize"),
    font: document.getElementById("readerFont"),
    theme: document.getElementById("readerTheme"),
    spacing: document.getElementById("readerSpacing")
  };
  if (Object.values(controls).some(control => !control)) {
    console.error("Zelda reader settings: required controls are missing.");
    return;
  }

  function readPreferences() {
    try {
      const stored = readStoredJson(STORAGE_KEY, null);
      if (!stored) {
        if (localStorage.getItem(BOLD_DEFAULT_MIGRATION_KEY) !== "1") {
          localStorage.setItem(BOLD_DEFAULT_MIGRATION_KEY, "1");
        }
        if (localStorage.getItem(SIZE_DEFAULT_MIGRATION_KEY) !== "1") {
          localStorage.setItem(SIZE_DEFAULT_MIGRATION_KEY, "1");
        }
        return { ...DEFAULTS };
      }
      const legacyDefault = stored.size === "normal" &&
        stored.font === "serif" &&
        stored.theme === "parchment" &&
        stored.spacing === "relaxed" &&
        stored.bold === true && !stored.italic && !stored.underline;
      const prefs = { ...DEFAULTS, ...(legacyDefault ? {} : stored) };
      // Existing installations may have stored the former default (bold=false).
      // Migrate that preference once, then preserve any later user choice.
      let migrated = false;
      if (localStorage.getItem(BOLD_DEFAULT_MIGRATION_KEY) !== "1") {
        prefs.bold = true;
        localStorage.setItem(BOLD_DEFAULT_MIGRATION_KEY, "1");
        migrated = true;
      }
      // New default is the largest existing size. Apply it once to existing
      // installations, then preserve any later user choice.
      if (localStorage.getItem(SIZE_DEFAULT_MIGRATION_KEY) !== "1") {
        prefs.size = "xlarge";
        localStorage.setItem(SIZE_DEFAULT_MIGRATION_KEY, "1");
        migrated = true;
      }
      if (migrated) localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      if (!["small", "normal", "large", "xlarge"].includes(prefs.size)) prefs.size = DEFAULTS.size;
      if (!["sans", "serif"].includes(prefs.font)) prefs.font = DEFAULTS.font;
      if (!["parchment", "night"].includes(prefs.theme)) prefs.theme = DEFAULTS.theme;
      if (!["normal", "relaxed", "wide", "airy"].includes(prefs.spacing)) prefs.spacing = DEFAULTS.spacing;
      return prefs;
    } catch (_) {
      return { ...DEFAULTS };
    }
  }

  function applyPreferences(prefs) {
    const body = document.body;
    body.classList.toggle("reader-bold", !!prefs.bold);
    body.classList.toggle("reader-italic", !!prefs.italic);
    body.classList.toggle("reader-underline", !!prefs.underline);
    ["small", "normal", "large", "xlarge"].forEach(value =>
      body.classList.toggle("reader-size-" + value, prefs.size === value));
    body.classList.toggle("reader-font-sans", prefs.font === "sans");
    ["parchment", "night"].forEach(value =>
      body.classList.toggle("reader-theme-" + value, prefs.theme === value));
    ["normal", "relaxed", "wide", "airy"].forEach(value =>
      body.classList.toggle("reader-spacing-" + value, prefs.spacing === value));
  }

  function readControls() {
    return {
      bold: controls.bold.checked,
      italic: controls.italic.checked,
      underline: controls.underline.checked,
      size: controls.size.value,
      font: controls.font.value,
      theme: controls.theme.value,
      spacing: controls.spacing.value
    };
  }

  function syncButtons() {
    const groups = {
      readerTextSize: "size",
      readerFont: "font",
      readerTheme: "theme",
      readerSpacing: "spacing"
    };
    document.querySelectorAll("[data-reader-target]").forEach(button => {
      const active = controls[groups[button.dataset.readerTarget]]?.value === button.dataset.value;
      button.classList.toggle("selected", !!active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    document.querySelectorAll("[data-reader-toggle]").forEach(button => {
      const active = !!controls[button.dataset.readerToggle]?.checked;
      button.classList.toggle("selected", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function save() {
    const prefs = readControls();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (error) {
      console.error("Zelda reader settings could not be saved.", error);
    }
    applyPreferences(prefs);
    syncButtons();
  }

  function reset() {
    Object.keys(controls).forEach(key => {
      if (["bold", "italic", "underline"].includes(key)) {
        controls[key].checked = DEFAULTS[key];
      } else {
        controls[key].value = DEFAULTS[key];
      }
    });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error("Zelda reader settings could not be reset.", error);
    }
    applyPreferences(DEFAULTS);
    syncButtons();
  }

  // The reading dialog is moved to <body> so it stays tappable on any tab;
  // delegate at document level or every preview button is silently ignored.
  document.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest("button[data-reader-target], button[data-reader-toggle], #readerReset");
    if (!button || !button.closest("#ztSettingsReadingDialog")) return;

    if (button.id === "readerReset") {
      reset();
      return;
    }

    if (button.dataset.readerTarget) {
      const map = {
        readerTextSize: "size",
        readerFont: "font",
        readerTheme: "theme",
        readerSpacing: "spacing"
      };
      const control = controls[map[button.dataset.readerTarget]];
      if (!control) return;
      control.value = button.dataset.value;
    } else if (button.dataset.readerToggle) {
      const toggleMap = {
        readerBold: "bold",
        readerItalic: "italic",
        readerUnderline: "underline"
      };
      const control = controls[toggleMap[button.dataset.readerToggle]];
      if (!control) return;
      control.checked = !control.checked;
    }
    save();
  });

  Object.values(controls).forEach(control => {
    control.addEventListener("change", save);
  });

  const initial = readPreferences();
  Object.keys(controls).forEach(key => {
    if (["bold", "italic", "underline"].includes(key)) {
      controls[key].checked = !!initial[key];
    } else {
      controls[key].value = initial[key];
    }
  });
  applyPreferences(initial);
  syncButtons();
})();