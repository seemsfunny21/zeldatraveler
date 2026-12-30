  let QUESTS = [];
  let QUEST_DATA = { optional_checklist: [] };
  let activeQuestIndex = 0;

  const stepsDisplay = document.getElementById("stepsDisplay");
  const goalDisplay = document.getElementById("goalDisplay");
  const stageDisplay = document.getElementById("stageDisplay");
  const linkMarker = document.getElementById("linkMarker");
  const routeLine = document.getElementById("routeLine");
  const questBannerText = document.getElementById("questBannerText");
  const storyLine1 = document.getElementById("storyLine1");
  const storyLine2 = document.getElementById("storyLine2");
  const unlockedItemsStrip = document.getElementById("unlockedItemsStrip");
  const inventoryArt = document.getElementById("inventoryArt");
  const mainMissionList = document.getElementById("mainMissionList");
  const sideMissionList = document.getElementById("sideMissionList");
  const mapPositionStatus = document.getElementById("mapPositionStatus");
  function readStoredStringSet(key) {
    return new Set(readStoredArray(key).filter(value => typeof value === "string" && value.trim() && value.length <= 180).map(value => value.trim()));
  }
  const unlockedItemNames = readStoredStringSet("zeldaTravelerUnlockedItems");
  const completedMissionSteps = readStoredStringSet("zeldaTravelerCompletedMissionSteps");
  const completedOptionalSteps = readStoredStringSet("zeldaTravelerCompletedOptionalSteps");
  const completedChapters = new Set(readStoredArray("zeldaTravelerCompletedChapters").map(Number).filter(value => Number.isFinite(value) && value > 0));
  const completedStoryEvents = readStoredStringSet("zeldaTravelerCompletedStoryEvents");
  // Application-only equipment upgrades are separate from permanent SNES story items.
  let bonusEquipmentState = {};
  try {
    const savedEquipment = readStoredObject("zeldaTravelerBonusEquipmentV1");
    if (savedEquipment && typeof savedEquipment === "object" && !Array.isArray(savedEquipment)) bonusEquipmentState = savedEquipment;
  } catch (_) { bonusEquipmentState = {}; }
  // Per-day bonus milestones and optional Dark Path results.
  let dailyAdventureState = {};
  try {
    const savedDailyAdventure = readStoredObject("zeldaTravelerDailyAdventureV1");
    if (savedDailyAdventure && typeof savedDailyAdventure === "object" && !Array.isArray(savedDailyAdventure)) dailyAdventureState = savedDailyAdventure;
  } catch (_) { dailyAdventureState = {}; }
  let worldTravelState = {isFreeRoam:false,location:"",route:null,lastProcessedByDate:{},pendingEncounter:null,encounterHistory:[],recovery:null,npcSideQuest:null,heartRecoveryByDate:{}};
  try {
    const savedWorldTravel = readStoredObject("zeldaTravelerWorldTravelV1");
    if (savedWorldTravel && typeof savedWorldTravel === "object" && !Array.isArray(savedWorldTravel)) worldTravelState = Object.assign(worldTravelState,savedWorldTravel);
  } catch (_) { worldTravelState = {isFreeRoam:false,location:"",route:null,lastProcessedByDate:{},pendingEncounter:null,encounterHistory:[],recovery:null,npcSideQuest:null,heartRecoveryByDate:{}}; }

  const ZELDA_GUEST_STATE_KEY = "zeldaTravelerGuestProgressV1";
  let zeldaCloudVersion = 0;
  let zeldaCloudSaveTimer = null;
  let zeldaCloudSaveBusy = false;
  let zeldaCloudSaveQueued = false;
  let applyingZeldaCloudState = false;
  // Playthrough finding (Phase 4): boot renders (loadQuestIndex ->
  // renderQuest -> applyPending...) can queue a guest save before the
  // saved progress is restored, overwriting activeQuestIndex with the
  // initial 0 and sending the player back to chapter 1 on reload.
  // Never store guest progress until the initial restore has run.
  function isZeldaLoggedIn() {
    return !!getZeldaPlayerToken() && activeZeldaPlayerId !== "legacy";
  }
  function getZeldaDisplayName(){return isZeldaLoggedIn()?(localStorage.getItem("zeldaTravelerActivePlayerName")||"Link"):(localStorage.getItem("zeldaTravelerGuestName")||"Link");}
  // Running Link gif on the map with the player's name on its right, so
  // everyone can see who is where. Near the right edge the name flips to
  // the left of the gif instead of being cut off.
  function syncLinkMarkerName(){
    const marker=document.getElementById("linkMarker");
    const label=document.getElementById("linkMarkerName");
    if(!marker||!label)return;
    label.textContent=getZeldaDisplayName();
    const left=parseFloat(marker.style.left);
    marker.classList.toggle("link-marker-flip",Number.isFinite(left)&&left>72);
  }
  function isZeldaChapterUnlocked(index) {
    if (index <= 0) return true;
    if (index >= QUESTS.length) return false;
    const chapter = Number(QUESTS[index]?.chapter) || index + 1;
    // The final chapter is deliberately held until the 30th calendar day.
    if (chapter >= 14 && getCampaignDayNumber() < 30) return false;
    const unlockEvents=Array.isArray(QUESTS[index]?.unlock_events)?QUESTS[index].unlock_events:[];
    if(!unlockEvents.every(eventId=>hasZeldaStoryEvent(eventId)))return false;
    for (let required = 1; required < chapter; required++) {
      if (!completedChapters.has(required)) return false;
    }
    return true;
  }
  const storyEventMissionMap = {
    zelda_delivered_to_sanctuary: "book_ch01_sec_06",
    desert_palace_first_section: "book_ch03_sec_01",
    master_sword_claimed: "book_ch05_sec_03",
    turtle_rock_region_reached: "book_ch13_sec_01",
    turtle_rock_outer_ledge_reached: "book_ch13_sec_02",
  };
  function isDerivedZeldaStoryEvent(eventId) {
    return Object.prototype.hasOwnProperty.call(storyEventMissionMap, eventId) || /^boss_.+_defeated$/.test(eventId);
  }
  function hasZeldaStoryEvent(eventId) {
    if (!eventId || completedStoryEvents.has(eventId)) return true;
    if (eventId === "agahnim_first_defeated" && (battleState.defeatedBosses || []).includes("agahnim_1")) return true;
    if (eventId === "zelda_delivered_to_sanctuary" && completedChapters.has(1)) return true;
    const missionId = storyEventMissionMap[eventId];
    if (missionId && completedMissionSteps.has(missionId)) return true;
    const bossMatch = /^boss_(.+)_defeated$/.exec(eventId);
    return !!(bossMatch && (battleState.defeatedBosses || []).includes(bossMatch[1]));
  }
  function captureZeldaGameState(guestOnly = false) {
    ensureZeldaSwordShieldForCurrentProgress();
    const chapter = Math.max(1, Number(QUESTS[activeQuestIndex]?.chapter) || activeQuestIndex + 1);
    const firstChapterScenes = STORY_SCENES.filter(scene => scene.chapter === 1);
    const sceneIndex = storySceneIndex;
    const worldTravelSnapshot=JSON.parse(JSON.stringify(worldTravelState));
    if(Array.isArray(worldTravelSnapshot.encounterHistory))worldTravelSnapshot.encounterHistory=worldTravelSnapshot.encounterHistory.slice(-200);
    const pruneDates=(obj,keep)=>Object.fromEntries(Object.entries(obj||{}).sort((a,b)=>a[0].localeCompare(b[0])).slice(-keep));
    if(worldTravelSnapshot.pendingEncounter)delete worldTravelSnapshot.pendingEncounter.cloudSyncPending;
    const capturedState=normalizeZeldaSwordShieldState({
      schemaVersion: 12,
      stateOwnerPlayerId: localStorage.getItem("zeldaTravelerStateOwnerIdV1")||"",
      sideQuestReminderState: null,
      chapter,
      activeQuestIndex,
      storySceneIndex: Math.max(0, Number(sceneIndex) || 0),
      storySceneSteps: Math.max(0, Number(storySceneSteps) || 0),
      storySceneOpenedDate: /^\d{4}-\d{2}-\d{2}$/.test(String(storySceneOpenedDate||"")) ? storySceneOpenedDate : zeldaLocalDate(),
      storySceneOpenedId: String(storySceneOpenedId||"").slice(0,180),
      backfillEmergencyRollback20261218: backfillEmergencyRollback20261218===true,
      storySceneStepMultiplier: Number.isFinite(Number(storySceneStepMultiplier)) && Number(storySceneStepMultiplier) > 0
        ? Math.max(0.2, Math.min(2.4, Number(storySceneStepMultiplier))) : null,
      campaignStartDate: campaignStartDate || zeldaLocalDate(),
      walkingDates: JSON.parse(JSON.stringify(zeldaWalkingDates)),
      activeSideQuestId,
      activeSideQuestType,
      sideQuestProgressById: JSON.parse(JSON.stringify(sideQuestProgressById)),
      sideQuestTravelProgressById: JSON.parse(JSON.stringify(sideQuestTravelProgressById)),
      currentAdventureLocation,
      storyChoiceSelections: JSON.parse(JSON.stringify(storyChoiceSelections)),
      battleState: JSON.parse(JSON.stringify(battleState)),
      bonusEquipmentState: JSON.parse(JSON.stringify(bonusEquipmentState)),
      dailyAdventureState: pruneDates(JSON.parse(JSON.stringify(dailyAdventureState)),120),
      worldTravelState: worldTravelSnapshot,
      unlockedItems: [...unlockedItemNames],
      completedMissionSteps: [...completedMissionSteps],
      completedOptionalSteps: [...completedOptionalSteps],
      completedChapters: [...completedChapters],
      completedStoryEvents: [...completedStoryEvents],
      campaignCompleted: localStorage.getItem("zeldaTravelerCampaignCompletedV1") === "true" || completedStoryEvents.has("triforce_reached"),
      visitedLocations: (typeof readStoredArray==="function"?readStoredArray("zeldaTravelerVisitedLocationsV1"):[]).filter(x=>typeof x==="string").slice(-80),
      mapPins: (typeof readStoredArray==="function"?readStoredArray("zeldaTravelerMapPinsV1"):[]).filter(x=>typeof x==="string"&&x.length<=80).slice(-40),
      gameModeState: (typeof readStoredObject==="function"?readStoredObject("zeldaTravelerGameModeV1"):null)||null,
      gameModeActivity: (typeof readStoredObject==="function"?readStoredObject("zeldaTravelerGameModeActivityV1"):null)||null,
      activityApplied: {
        byDate: pruneDates(JSON.parse(JSON.stringify(zeldaAppliedByDate)),180),
        resetBaselineByDate: pruneDates(JSON.parse(JSON.stringify(zeldaResetBaselineByDate)),180),
        storyAdvancedByDate: JSON.parse(JSON.stringify(zeldaStoryAdvancedByDate)),
        sideQuestOnlyDates: JSON.parse(JSON.stringify(zeldaSideQuestOnlyDates)),
        deathLostDays: JSON.parse(JSON.stringify(zeldaDeathLostDays)),
        bonusPoolByDate: pruneDates(JSON.parse(JSON.stringify(zeldaBonusPoolByDate)),180),
        sideQuestStepsByDate: pruneDates(JSON.parse(JSON.stringify(zeldaSideQuestStepsByDate)),180),
        sideQuestExtraStepsByDate: pruneDates(JSON.parse(JSON.stringify(zeldaSideQuestExtraStepsByDate)),180),
        sideQuestExtraStepsLegacyUsedByDate: pruneDates(JSON.parse(JSON.stringify(zeldaSideQuestExtraStepsLegacyUsedByDate)),180),
        sideQuestExtraStepsTotal: Math.max(0,Math.floor(Number(zeldaSideQuestExtraStepsTotal)||0)),
        sideQuestExtraStepsConsumed: Math.max(0,Math.floor(Number(zeldaSideQuestExtraStepsConsumed)||0)),
        sideQuestExtraStepsStartDate: /^\d{4}-\d{2}-\d{2}$/.test(String(zeldaSideQuestExtraStepsStartDate||""))?zeldaSideQuestExtraStepsStartDate:zeldaLocalDate()
      }
    });
    // The server rejects saves over 120,000 bytes. A permanently oversized
    // desktop snapshot would otherwise retry forever and resurrect the same
    // battle after reload. Compact only when near that limit: deduplicate
    // battle history, drop long result text from older entries, then prune
    // oldest dated ledgers. Current progress/reward/history ids stay intact.
    const stateBytes=()=>new TextEncoder().encode(JSON.stringify(capturedState)).length;
    if(stateBytes()>115000){
      const travel=capturedState.worldTravelState||{};
      if(Array.isArray(travel.encounterHistory)){
        const seen=new Set();
        travel.encounterHistory=travel.encounterHistory.filter(entry=>{
          const id=entry&&typeof entry==="object"?String(entry.battleId||""):"";
          if(!id)return true;
          if(seen.has(id))return false;
          seen.add(id);return true;
        }).map((entry,index,entries)=>entry&&typeof entry==="object"&&index<entries.length-20?{...entry,resultText:""}:entry);
      }
      capturedState.walkingDates=pruneDates(capturedState.walkingDates,90);
      capturedState.dailyAdventureState=pruneDates(capturedState.dailyAdventureState,60);
      if(capturedState.activityApplied){
        for(const key of ["byDate","resetBaselineByDate","bonusPoolByDate","sideQuestStepsByDate","sideQuestExtraStepsByDate","sideQuestExtraStepsLegacyUsedByDate"]){
          capturedState.activityApplied[key]=pruneDates(capturedState.activityApplied[key],90);
        }
      }
      while(stateBytes()>115000&&Array.isArray(travel.encounterHistory)&&travel.encounterHistory.length>20){
        travel.encounterHistory=travel.encounterHistory.slice(Math.ceil(travel.encounterHistory.length/2));
      }
    }
    return capturedState;
  }
  const ZELDA_LOCAL_PLAYER_STATE_KEY = "zeldaTravelerLocalPlayerGameStateV1";
  // Snapshots are stored per player: switching accounts on one device must
  // never overwrite or expose the previous player's local progress.
  function zeldaLocalPlayerSnapshotKey(playerId){return ZELDA_LOCAL_PLAYER_STATE_KEY+":"+String(playerId||"");}
  function persistZeldaLocalPlayerSnapshot(state, version) {
    const playerId=localStorage.getItem("zeldaTravelerActivePlayerId")||"";
    if(!playerId||!isZeldaLoggedIn()||!state||typeof state!=="object"||
       localStorage.getItem("zeldaTravelerStateOwnerIdV1")!==playerId||
       (state.stateOwnerPlayerId&&state.stateOwnerPlayerId!==playerId))return false;
    try{
      localStorage.setItem(zeldaLocalPlayerSnapshotKey(playerId),JSON.stringify({
        schemaVersion:1,playerId,updatedAt:Math.max(0,Number(version)||Date.now()),
        baseCloudVersion:Math.max(0,Number(zeldaCloudVersion)||0),state
      }));
      localStorage.setItem("zeldaTravelerStateOwnerIdV1",playerId);
      return true;
    }catch(error){
      console.warn("Zelda local player snapshot could not be stored:",error);
      return false;
    }
  }
  function readZeldaLocalPlayerSnapshot(playerId) {
    if(!playerId)return null;
    try{
      let saved=readStoredJson(zeldaLocalPlayerSnapshotKey(playerId),null);
      if(!saved||saved.playerId!==playerId){
        // One-time migration of the legacy single-slot snapshot, only when
        // it provably belongs to this same player.
        const legacy=readStoredJson(ZELDA_LOCAL_PLAYER_STATE_KEY,null);
        if(legacy&&legacy.schemaVersion===1&&legacy.playerId===playerId&&legacy.state){
          saved=legacy;
          try{localStorage.setItem(zeldaLocalPlayerSnapshotKey(playerId),JSON.stringify(legacy));}catch(_){}
        }
      }
      if(!saved||saved.schemaVersion!==1||saved.playerId!==playerId||
         !saved.state||typeof saved.state!=="object"||Array.isArray(saved.state))return null;
      return saved;
    }catch(_){return null;}
  }
  // Fast boot: apply the verified per-player cached snapshot before static
  // story data renders, so the first visible Chronicle is already the
  // player's correct chapter/section. Cloud restore still runs afterwards
  // and remains authoritative; a same-section re-render resumes the magic
  // reveal instead of restarting it.
  function restoreVerifiedZeldaCachedState(){
    try{
      if(!(window.ZeldaAccountSyncState?.hasVerifiedCachedState?.()))return false;
      const playerId=localStorage.getItem("zeldaTravelerActivePlayerId")||"";
      const snapshot=readZeldaLocalPlayerSnapshot(playerId);
      if(!snapshot?.state)return false;
      activeZeldaPlayerId=playerId;
      writeZeldaGameState(snapshot.state,{save:false,deferHiddenRenders:true});
      return true;
    }catch(error){
      console.warn("Zelda cached Chronicle restore:",error);
      return false;
    }
  }
  window.restoreVerifiedZeldaCachedState=restoreVerifiedZeldaCachedState;
  function freshZeldaGameState(){
    const today=zeldaLocalDate();
    return {
      schemaVersion:12,sideQuestReminderState:null,chapter:1,activeQuestIndex:0,
      storySceneIndex:0,storySceneSteps:0,storySceneOpenedDate:today,storySceneOpenedId:"book_ch01_sec_01",backfillEmergencyRollback20261218:false,storySceneStepMultiplier:null,
      campaignStartDate:today,walkingDates:{},activeSideQuestId:"",activeSideQuestType:"",
      sideQuestProgressById:{},sideQuestTravelProgressById:{},
      currentAdventureLocation:typeof getChapterTravelLocation==="function"?getChapterTravelLocation(1,0):"Link's House",
      storyChoiceSelections:{},
      battleState:{hearts:3,maxHearts:3,fairies:0,usedFairies:0,heartPieces:0,bottles:0,rupees:0,magicPower:100,maxMagic:100,potions:{red:0,green:0,blue:0},bombs:0,maxBombs:10,arrows:0,maxArrows:30,bees:0,goldenBees:0,defeatedBosses:[],retryFromHome:false,deferred:false},
      bonusEquipmentState:{},dailyAdventureState:{},
      worldTravelState:{isFreeRoam:false,location:"",route:null,lastProcessedByDate:{},pendingEncounter:null,encounterHistory:[],recovery:null,npcSideQuest:null,heartRecoveryByDate:{}},
      unlockedItems:["Green Tunic"],completedMissionSteps:[],completedOptionalSteps:[],
      completedChapters:[],completedStoryEvents:[],campaignCompleted:false,
      visitedLocations:["Link's House"],mapPins:[],gameModeState:null,gameModeActivity:null,
      activityApplied:{byDate:{},resetBaselineByDate:{},storyAdvancedByDate:{},sideQuestOnlyDates:{},deathLostDays:{},bonusPoolByDate:{},sideQuestStepsByDate:{},sideQuestExtraStepsByDate:{},sideQuestExtraStepsLegacyUsedByDate:{},sideQuestExtraStepsTotal:0,sideQuestExtraStepsConsumed:0,sideQuestExtraStepsStartDate:today}
    };
  }
  // Account isolation: the shared in-memory/local game keys always belong to
  // exactly one player. On logout or account switch they are reset to a
  // fresh state so the next player never sees the previous player's battle
  // history, items, fog or notices. Cloud + per-player snapshots keep every
  // player's real progress intact.
  function clearZeldaLocalStateForAccountSwitch(nextPlayerId){
    window.clearZeldaWidgetState?.();
    // ActivePlayerId is not ownership proof: renderZeldaAccount may already
    // have switched it before this runs. Unknown owner must clear shared keys.
    const owner=localStorage.getItem("zeldaTravelerStateOwnerIdV1")||
      localStorage.getItem("zeldaTravelerCloudPlayerIdV1")||"";
    if(nextPlayerId&&owner&&owner===String(nextPlayerId))return false;
    if(zeldaCloudSaveTimer){clearTimeout(zeldaCloudSaveTimer);zeldaCloudSaveTimer=null;}
    zeldaCloudSaveQueued=false;
    zeldaCloudVersion=0;
    try{latestZeldaActivityRows=[];latestZeldaTodaySteps=0;}catch(_){}
    writeZeldaGameState(freshZeldaGameState(),{save:false});
    for(const key of ["zeldaTravelerLocalUpdatedAtV1","zeldaTravelerCloudSyncedAtV1",
      "zeldaTravelerWorldTravelLocalUpdatedAt","zeldaTravelerWorldTravelCloudSyncedAt",
      "zeldaTravelerCloudPlayerIdV1","zeldaTravelerCampaignCompletedV1"]){
      localStorage.removeItem(key);
    }
    if(nextPlayerId)localStorage.setItem("zeldaTravelerStateOwnerIdV1",String(nextPlayerId));
    else localStorage.removeItem("zeldaTravelerStateOwnerIdV1");
    window.ZeldaWorldTravel?.renderBattleHistory?.();
    return true;
  }
  window.clearZeldaLocalStateForAccountSwitch=clearZeldaLocalStateForAccountSwitch;
  // Canonical opening equipment: Uncle gives Fighter's Sword and Fighter's
  // Shield when section 1.3 begins, not at the start and not only after 1.3
  // is completed. Existing saves can contain just the shield from an older
  // reward path, so normalize from story progress on every restore/capture.
  function zeldaReachedSwordShieldSection(state){
    if(!state||typeof state!=="object")return false;
    const completedChapters=new Set((Array.isArray(state.completedChapters)?state.completedChapters:[]).map(Number));
    const completedScenes=new Set((Array.isArray(state.completedMissionSteps)?state.completedMissionSteps:[]).map(String));
    if(completedChapters.has(1)||completedScenes.has("book_ch01_sec_02")||completedScenes.has("book_ch01_sec_03"))return true;
    const chapter=Math.max(Number(state.chapter)||1,(Math.max(0,Math.floor(Number(state.activeQuestIndex)||0)))+1);
    if(chapter>1)return true;
    return chapter===1&&Math.max(0,Math.floor(Number(state.storySceneIndex)||0))>=2;
  }
  function normalizeZeldaSwordShieldState(state){
    if(!state||typeof state!=="object")return state;
    const reached=zeldaReachedSwordShieldSection(state);
    const swordShieldKeys=new Set(["fighterssword","mastersword","temperedsword","goldensword","swordupgrade","fightersshield","redshield","mirrorshield"]);
    const swordShieldEvents=new Set(["fighter_sword_obtained","fighter_shield_obtained","master_sword_claimed","master_sword_obtained","tempered_sword_obtained","golden_sword_obtained","red_shield_obtained","mirror_shield_obtained"]);
    const itemKey=value=>String(value||"").toLowerCase().replace(/[^a-z0-9]/g,"");
    const unlocked=[];
    const seen=new Set();
    for(const item of (Array.isArray(state.unlockedItems)?state.unlockedItems:[])){
      if(typeof item!=="string"||!item.trim())continue;
      const key=itemKey(item);
      if(!reached&&swordShieldKeys.has(key))continue;
      // Canonicalize the two opening items so spelling variants cannot
      // create duplicates or leave one slot invisible.
      const canonical=key==="fighterssword"?"Fighter's Sword":key==="fightersshield"?"Fighter's Shield":item.trim();
      const canonicalKey=itemKey(canonical);
      if(seen.has(canonicalKey))continue;
      seen.add(canonicalKey);
      unlocked.push(canonical);
    }
    const events=[];
    const seenEvents=new Set();
    for(const eventId of (Array.isArray(state.completedStoryEvents)?state.completedStoryEvents:[])){
      if(typeof eventId!=="string"||!eventId.trim())continue;
      const clean=eventId.trim();
      if(!reached&&swordShieldEvents.has(clean))continue;
      if(seenEvents.has(clean))continue;
      seenEvents.add(clean);
      events.push(clean);
    }
    if(reached){
      for(const item of ["Fighter's Sword","Fighter's Shield"]){
        if(!seen.has(itemKey(item)))unlocked.push(item);
      }
      for(const eventId of ["fighter_sword_obtained","fighter_shield_obtained"]){
        if(!seenEvents.has(eventId))events.push(eventId);
      }
    }
    const sameItems=Array.isArray(state.unlockedItems)&&state.unlockedItems.length===unlocked.length&&state.unlockedItems.every((item,index)=>item===unlocked[index]);
    const sameEvents=Array.isArray(state.completedStoryEvents)&&state.completedStoryEvents.length===events.length&&state.completedStoryEvents.every((eventId,index)=>eventId===events[index]);
    if(sameItems&&sameEvents)return normalizeZeldaCanonGateState(state);
    return normalizeZeldaCanonGateState({...state,unlockedItems:unlocked,completedStoryEvents:events});
  }

  // Canonical convergence for mandatory items that used to sit only on a
  // detour choice. Pegasus Boots are received at the start of 3.1 (needed
  // for the Book of Mudora in that same section); Magic Mirror is received
  // when 4.1 completes, whichever choice was confirmed. Existing saves are
  // rescued only from progress evidence, never from possession alone, and
  // neither item can be granted before its canonical point.
  function normalizeZeldaCanonGateState(state){
    if(!state||typeof state!=="object")return state;
    const completedChapters=new Set((Array.isArray(state.completedChapters)?state.completedChapters:[]).map(Number));
    const completedScenes=new Set((Array.isArray(state.completedMissionSteps)?state.completedMissionSteps:[]).map(String));
    const chapter=Math.max(Number(state.chapter)||1,(Math.max(0,Math.floor(Number(state.activeQuestIndex)||0)))+1);
    const sceneIndex=Math.max(0,Math.floor(Number(state.storySceneIndex)||0));
    const completedOptionalEvidence=new Set((Array.isArray(state.completedOptionalSteps)?state.completedOptionalSteps:[]).map(String));
    const reachedBoots=completedChapters.has(2)||completedScenes.has("book_ch02_sec_05")||completedScenes.has("book_ch03_sec_01")||chapter>=3;
    const reachedMirror=completedChapters.has(4)||completedScenes.has("book_ch04_sec_01")||chapter>4||(chapter===4&&sceneIndex>=1);
    const itemKey=value=>String(value||"").toLowerCase().replace(/[^a-z0-9]/g,"");
    const unlocked=[];const seen=new Set();
    for(const item of (Array.isArray(state.unlockedItems)?state.unlockedItems:[])){
      if(typeof item!=="string"||!item.trim())continue;
      const key=itemKey(item);
      if(!reachedBoots&&key==="pegasusboots")continue;
      if(!reachedMirror&&key==="magicmirror")continue;
      const canonical=key==="pegasusboots"?"Pegasus Boots":key==="magicmirror"?"Magic Mirror":item.trim();
      if(seen.has(itemKey(canonical)))continue;
      seen.add(itemKey(canonical));unlocked.push(canonical);
    }
    const events=[];const seenEvents=new Set();
    for(const eventId of (Array.isArray(state.completedStoryEvents)?state.completedStoryEvents:[])){
      if(typeof eventId!=="string"||!eventId.trim())continue;
      const clean=eventId.trim();
      if(!reachedBoots&&clean==="pegasus_boots_obtained")continue;
      if(!reachedMirror&&clean==="magic_mirror_obtained")continue;
      if(seenEvents.has(clean))continue;
      seenEvents.add(clean);events.push(clean);
    }
    const optional=[...new Set((Array.isArray(state.completedOptionalSteps)?state.completedOptionalSteps:[]).filter(x=>typeof x==="string"&&x.trim()).map(x=>x.trim()))];
    if(reachedBoots){
      if(!seen.has("pegasusboots"))unlocked.push("Pegasus Boots");
      if(!seenEvents.has("pegasus_boots_obtained"))events.push("pegasus_boots_obtained");
      if(!optional.includes("item_pegasus_boots"))optional.push("item_pegasus_boots");
    }
    if(reachedMirror){
      if(!seen.has("magicmirror"))unlocked.push("Magic Mirror");
      for(const eventId of ["magic_mirror_obtained","old_man_route_completed"])if(!seenEvents.has(eventId))events.push(eventId);
      if(!optional.includes("quest_old_man_route"))optional.push("quest_old_man_route");
    }
    // Route completion evidence survives even while the Mirror itself is
    // held until 4.1 completes; it never grants the item early.
    if((completedOptionalEvidence.has("quest_old_man_route")||completedScenes.has("story_sidequest_4_1_2"))&&!seenEvents.has("old_man_route_completed"))events.push("old_man_route_completed");
    const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
    if(same(state.unlockedItems,unlocked)&&same(state.completedStoryEvents,events)&&same(state.completedOptionalSteps,optional))return state;
    return {...state,unlockedItems:unlocked,completedStoryEvents:events,completedOptionalSteps:optional};
  }
  function ensureZeldaSwordShieldForCurrentProgress(){
    const chapter=Number(QUESTS[activeQuestIndex]?.chapter)||activeQuestIndex+1;
    const normalized=normalizeZeldaSwordShieldState({
      chapter,activeQuestIndex,storySceneIndex,
      completedMissionSteps:[...completedMissionSteps],
      completedChapters:[...completedChapters],
      unlockedItems:[...unlockedItemNames],
      completedStoryEvents:[...completedStoryEvents],
      completedOptionalSteps:[...completedOptionalSteps]
    });
    const beforeItems=[...unlockedItemNames].join("\u0000");
    const beforeEvents=[...completedStoryEvents].join("\u0000");
    const afterItems=normalized.unlockedItems.join("\u0000");
    const afterEvents=normalized.completedStoryEvents.join("\u0000");
    const beforeOptional=[...completedOptionalSteps].join("\u0000");
    const afterOptional=(normalized.completedOptionalSteps||[]).join("\u0000");
    if(beforeItems===afterItems&&beforeEvents===afterEvents&&beforeOptional===afterOptional)return false;
    unlockedItemNames.clear();
    normalized.unlockedItems.forEach(item=>unlockedItemNames.add(item));
    completedStoryEvents.clear();
    normalized.completedStoryEvents.forEach(eventId=>completedStoryEvents.add(eventId));
    completedOptionalSteps.clear();
    (normalized.completedOptionalSteps||[]).forEach(id=>completedOptionalSteps.add(id));
    localStorage.setItem("zeldaTravelerCompletedOptionalSteps",JSON.stringify([...completedOptionalSteps]));
    localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));
    localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
    if(!applyingZeldaCloudState)queueGameStateSave();
    return true;
  }
  window.ensureZeldaSwordShieldForCurrentProgress=ensureZeldaSwordShieldForCurrentProgress;

  function zeldaCurrentSceneIdForState(state){
    const chapter=Math.max(1,Number(state?.chapter)||((Math.max(0,Math.floor(Number(state?.activeQuestIndex)||0)))+1));
    const index=Math.max(0,Math.floor(Number(state?.storySceneIndex)||0));
    if(typeof STORY_SCENES!=="undefined"&&Array.isArray(STORY_SCENES)){
      const scene=STORY_SCENES.filter(item=>Number(item.chapter)===chapter)[index];
      if(scene?.id)return String(scene.id);
    }
    return "book_ch"+String(chapter).padStart(2,"0")+"_sec_"+String(index+1).padStart(2,"0");
  }
  // Emergency repair for the 2026-12-18 backfill incident. The first
  // backfill release reused already-credited days from the previous week
  // and moved seemsfunny 1.3 -> 1.6 in one sync. Restore exactly the
  // section he had legitimately reached that day (1.3, sword+shield from
  // his uncle), remove only the illegal 1.4 Boomerang/completions/choices,
  // and stamp the section-opened date so old days can never be reused.
  // The marker makes this one-time: later legitimate progress to 1.6 is
  // never rolled back again.
  function normalizeZeldaBackfillEmergencyState(state){
    if(!state||typeof state!=="object")return state;
    let next=state;
    const today=typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
    const activeName=typeof localStorage!=="undefined"?String(localStorage.getItem("zeldaTravelerActivePlayerName")||""):"";
    const activeId=typeof localStorage!=="undefined"?String(localStorage.getItem("zeldaTravelerActivePlayerId")||""):"";
    const ownerMatches=!next.stateOwnerPlayerId||!activeId||String(next.stateOwnerPlayerId)===activeId;
    const advanced=next.activityApplied?.storyAdvancedByDate||{};
    const illegalPastAdvances=["2026-12-12","2026-12-13","2026-12-14","2026-12-15","2026-12-16","2026-12-17"]
      .filter(date=>advanced[date]===true);
    const completed=new Set((Array.isArray(next.completedMissionSteps)?next.completedMissionSteps:[]).map(String));
    const chapter=Math.max(Number(next.chapter)||1,(Math.max(0,Math.floor(Number(next.activeQuestIndex)||0)))+1);
    const sceneIndex=Math.max(0,Math.floor(Number(next.storySceneIndex)||0));
    if(activeName.toLocaleLowerCase("el-GR")==="seemsfunny"&&ownerMatches&&
       next.backfillEmergencyRollback20261218!==true&&chapter===1&&sceneIndex>=3&&
       completed.has("book_ch01_sec_03")&&completed.has("book_ch01_sec_04")&&completed.has("book_ch01_sec_05")&&
       advanced["2026-12-18"]===true&&illegalPastAdvances.length>=2&&
       !(Array.isArray(next.completedChapters)&&next.completedChapters.map(Number).includes(1))){
      const illegalScenes=new Set(["book_ch01_sec_03","book_ch01_sec_04","book_ch01_sec_05"]);
      const choices={...(next.storyChoiceSelections&&typeof next.storyChoiceSelections==="object"&&!Array.isArray(next.storyChoiceSelections)?next.storyChoiceSelections:{})};
      illegalScenes.forEach(id=>delete choices[id]);
      const events=(Array.isArray(next.completedStoryEvents)?next.completedStoryEvents:[])
        .filter(eventId=>eventId!=="boomerang_obtained"&&
          ![...illegalScenes].some(id=>String(eventId).startsWith("story_choice_"+id+"_")));
      const visited=(Array.isArray(next.visitedLocations)?next.visitedLocations:[])
        .filter(location=>location!=="Sanctuary");
      next={...next,
        chapter:1,activeQuestIndex:0,storySceneIndex:2,storySceneSteps:0,
        storySceneOpenedDate:"2026-12-18",storySceneOpenedId:"book_ch01_sec_03",
        backfillEmergencyRollback20261218:true,
        currentAdventureLocation:"Hyrule Castle",
        storyChoiceSelections:choices,
        completedMissionSteps:[...completed].filter(id=>!illegalScenes.has(id)),
        completedStoryEvents:events,
        unlockedItems:(Array.isArray(next.unlockedItems)?next.unlockedItems:[])
          .filter(item=>String(item||"").toLowerCase().replace(/[^a-z0-9]/g,"")!=="boomerang"),
        visitedLocations:visited
      };
      if(next.worldTravelState&&typeof next.worldTravelState==="object"){
        next.worldTravelState={...next.worldTravelState,isFreeRoam:false,location:"",route:null};
      }
    }
    const currentSceneId=zeldaCurrentSceneIdForState(next);
    const openedDate=/^\d{4}-\d{2}-\d{2}$/.test(String(next.storySceneOpenedDate||""))?String(next.storySceneOpenedDate):"";
    const openedId=String(next.storySceneOpenedId||"");
    // Existing saves have no proof when the current section opened. The
    // safe migration is today: future missed days backfill normally, but
    // already-credited old days are never replayed into this section.
    if(!openedDate||openedId!==currentSceneId){
      next={...next,storySceneOpenedDate:today,storySceneOpenedId:currentSceneId};
    }
    if(typeof next.backfillEmergencyRollback20261218!=="boolean"){
      next={...next,backfillEmergencyRollback20261218:false};
    }
    return next;
  }
  function migrateZeldaChapterProgress(state){
    if(!state||typeof state!=="object")return state;
    if(typeof normalizeZeldaBackfillEmergencyState==="function")state=normalizeZeldaBackfillEmergencyState(state);
    const version=Number(state.schemaVersion)||0;
    // Schema-12 rescue: a save that already owns the Magic Mirror AND has
    // already passed Agahnim/chapter 6 must have done the Old Man route
    // before its unlock event existed. Without this, chapter 7 can never
    // unlock, because the side quest refuses to start while the Mirror is
    // owned (requires_missing_items). Possession alone never infers it.
    if(version>=12){
      const events=new Set(Array.isArray(state.completedStoryEvents)?state.completedStoryEvents:[]);
      const ownsMirror=(Array.isArray(state.unlockedItems)?state.unlockedItems:[])
        .some(item=>String(item||"").toLowerCase().replace(/[^a-z0-9]/g,"")==="magicmirror");
      const pastAgahnim=(Array.isArray(state.completedChapters)?state.completedChapters:[]).map(Number).includes(6)
        ||(Array.isArray(state.battleState?.defeatedBosses)?state.battleState.defeatedBosses:[]).map(String).includes("agahnim_1")
        ||(Array.isArray(state.completedMissionSteps)?state.completedMissionSteps:[]).map(String).includes("book_ch06_sec_05");
      if(ownsMirror&&pastAgahnim&&!events.has("old_man_route_completed")){
        return normalizeZeldaSwordShieldState({...state,completedStoryEvents:[...events,"old_man_route_completed"]});
      }
    }
    if(version>=12)return normalizeZeldaSwordShieldState(state);
    const next={...state};
    if(version<8){
      const shiftChapter=value=>{
        const number=Number(value);
        return Number.isFinite(number)&&number>=10?number+1:value;
      };
      if(Number.isFinite(Number(next.chapter)))next.chapter=shiftChapter(next.chapter);
      const oldIndex=Math.max(0,Math.floor(Number(next.activeQuestIndex)||0));
      if(oldIndex>=9)next.activeQuestIndex=oldIndex+1;
      if(Array.isArray(next.completedChapters)){
        next.completedChapters=[...new Set(next.completedChapters.map(value=>Number(shiftChapter(value))).filter(Number.isFinite))];
      }
      const shiftSceneId=value=>String(value).replace(/^book_ch(1[0-3])_/,(match,chapter)=>"book_ch"+String(Number(chapter)+1).padStart(2,"0")+"_");
      if(Array.isArray(next.completedMissionSteps))next.completedMissionSteps=next.completedMissionSteps.map(shiftSceneId);
      if(next.storyChoiceSelections&&typeof next.storyChoiceSelections==="object"&&!Array.isArray(next.storyChoiceSelections)){
        next.storyChoiceSelections=Object.fromEntries(Object.entries(next.storyChoiceSelections).map(([id,value])=>[shiftSceneId(id),value]));
      }
      if(next.battleState&&typeof next.battleState==="object"&&Number(next.battleState.retryChapter)>=10){
        next.battleState={...next.battleState,retryChapter:Number(next.battleState.retryChapter)+1};
      }
    }
    const unlocked=Array.isArray(next.unlockedItems)?next.unlockedItems:[];
    const unlockedKeys=new Set(unlocked.map(item=>String(item||"").toLowerCase().replace(/[^a-z0-9]/g,"")));
    const completedOptional=new Set(Array.isArray(next.completedOptionalSteps)?next.completedOptionalSteps.map(String):[]);
    const events=new Set(Array.isArray(next.completedStoryEvents)?next.completedStoryEvents:[]);
    const eventBackfills=[
      ["lamp_obtained",["Lamp","Lantern"],["item_lantern"]],
      ["half_magic_obtained",["Half Magic"],["mad_batter"]],
      ["fighter_sword_obtained",["Fighter's Sword"],[]],
      ["fighter_shield_obtained",["Fighter's Shield"],[]],
      ["boomerang_obtained",["Boomerang"],[]],
      ["bow_obtained",["Bow"],[]],
      ["master_sword_claimed",["Master Sword"],[]],
      ["master_sword_obtained",["Master Sword"],[]],
      ["power_glove_obtained",["Power Glove"],["item_power_glove"]],
      ["moon_pearl_obtained",["Moon Pearl"],["item_moon_pearl"]],
      ["magic_hammer_obtained",["Magic Hammer"],["item_magic_hammer"]],
      ["titans_mitt_obtained",["Titan's Mitt"],["item_titans_mitt"]],
      ["hookshot_obtained",["Hookshot"],["item_hookshot"]],
      ["pegasus_boots_obtained",["Pegasus Boots"],["item_pegasus_boots"]],
      ["fire_rod_obtained",["Fire Rod"],[]],
      ["cane_of_somaria_obtained",["Cane of Somaria"],[]],
      ["tempered_sword_obtained",["Tempered Sword"],[]],
      ["golden_sword_obtained",["Golden Sword"],["upgrade_sword_golden"]],
      ["red_shield_obtained",["Red Shield"],[]],
      ["mirror_shield_obtained",["Mirror Shield"],[]],
      ["blue_mail_obtained",["Blue Mail"],[]],
      ["red_mail_obtained",["Red Mail"],[]],
      ["magical_boomerang_obtained",["Magical Boomerang"],[]],
      ["silver_arrows_obtained",["Silver Arrows"],["upgrade_silver_arrows"]],
      ["big_key_obtained",["Big Key"],[]],
      ["ice_palace_big_key_obtained",["Ice Palace Big Key"],[]],
      ["turtle_rock_big_key_obtained",["Turtle Rock Big Key"],[]],
      ["ganons_tower_big_key_obtained",["Ganon's Tower Big Key"],[]],
      ["magic_mirror_obtained",["Magic Mirror"],["quest_old_man_route"]],
      ["zora_flippers_obtained",["Zora's Flippers","Zora Flippers"],["item_flippers"]],
      ["ether_medallion_obtained",["Ether Medallion"],["medallion_ether"]],
      ["quake_medallion_obtained",["Quake Medallion"],["medallion_quake"]],
      ["bombos_medallion_obtained",["Bombos Medallion"],["medallion_bombos"]],
      ["ice_rod_obtained",["Ice Rod"],["item_ice_rod"]],
      ["shovel_obtained",["Shovel"],["item_shovel"]],
      ["flute_obtained",["Flute"],["quest_flute_boy"]],
      ["super_bomb_delivered",[],["quest_super_bomb"]],
      ["dark_blacksmith_freed",[],["quest_blacksmith_reunion"]]
    ];
    const completedScenes=new Set(Array.isArray(next.completedMissionSteps)?next.completedMissionSteps.map(String):[]);
    for(const [eventId,itemNames,checklistIds] of eventBackfills){
      if(itemNames.some(name=>unlockedKeys.has(String(name).toLowerCase().replace(/[^a-z0-9]/g,"")))||checklistIds.some(id=>completedOptional.has(id)))events.add(eventId);
    }
    // Quest-completion events require completion evidence, never item ownership alone.
    if(completedOptional.has("quest_old_man_route")||completedScenes.has("story_sidequest_4_1_2"))events.add("old_man_route_completed");
    // Legacy rescue, not possession inference: a save that already owns the
    // Magic Mirror AND has already passed Agahnim/chapter 6 must have done
    // the Old Man route before the event existed. Without this, chapter 7
    // can never unlock, because the side quest refuses to start while the
    // Mirror is owned (requires_missing_items).
    const defeatedBossIds=new Set(Array.isArray(next.battleState?.defeatedBosses)?next.battleState.defeatedBosses.map(String):[]);
    const completedChapterNumbers=new Set((Array.isArray(next.completedChapters)?next.completedChapters:[]).map(Number));
    if(unlockedKeys.has("magicmirror")&&(completedChapterNumbers.has(6)||defeatedBossIds.has("agahnim_1")||completedScenes.has("book_ch06_sec_05")))events.add("old_man_route_completed");
    if(completedOptional.has("item_shovel")||completedScenes.has("story_sidequest_5_1_2"))events.add("flute_boy_shovel_given");
    if(completedOptional.has("quest_flute_boy")||completedScenes.has("story_sidequest_5_1_2"))events.add("flute_boy_event_completed");
    const completedChapters=new Set(Array.isArray(next.completedChapters)?next.completedChapters.map(Number):[]);
    if(completedScenes.has("book_ch03_sec_01")||[...completedChapters].some(chapter=>chapter>=3))events.add("book_of_mudora_used");
    next.completedStoryEvents=[...events];
    next.schemaVersion=12;
    return normalizeZeldaSwordShieldState(next);
  }

  function writeZeldaGameState(state, options = {}) {
    if (!state || typeof state !== "object") return;
    state=migrateZeldaChapterProgress(state);
    applyingZeldaCloudState = true;
    try {
      const firstChapterScenes = STORY_SCENES.filter(scene => scene.chapter === 1);
      const requestedIndex = Math.max(0, Math.floor(Number(state.activeQuestIndex) || 0));
      activeQuestIndex = QUESTS.length ? Math.min(QUESTS.length - 1, requestedIndex) : Math.min(13, requestedIndex);
      storySceneIndex = Math.max(0, Math.floor(Number(state.storySceneIndex) || 0));
      storySceneSteps = Math.max(0, Math.floor(Number(state.storySceneSteps) || 0));
      storySceneStepMultiplier = Number.isFinite(Number(state.storySceneStepMultiplier)) && Number(state.storySceneStepMultiplier) > 0
        ? Math.max(0.2, Math.min(2.4, Number(state.storySceneStepMultiplier))) : null;
      if (storySceneStepMultiplier === null) localStorage.removeItem("zeldaTravelerStorySceneStepMultiplier");
      else localStorage.setItem("zeldaTravelerStorySceneStepMultiplier", String(storySceneStepMultiplier));
      campaignStartDate = /^\d{4}-\d{2}-\d{2}$/.test(String(state.campaignStartDate || "")) ? String(state.campaignStartDate) : (campaignStartDate || zeldaLocalDate());
      localStorage.setItem("zeldaTravelerCampaignStartDate", campaignStartDate);
      zeldaWalkingDates = state.walkingDates && typeof state.walkingDates === "object" && !Array.isArray(state.walkingDates)
        ? Object.fromEntries(Object.entries(state.walkingDates).filter(([date,value]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && value === true))
        : {};
      localStorage.setItem(zeldaAppliedKey("walkingDays"), JSON.stringify(zeldaWalkingDates));
      activeSideQuestId = typeof state.activeSideQuestId === "string" ? state.activeSideQuestId.trim().slice(0,120) : "";
      activeSideQuestType = ["mission","checklist","event","regional"].includes(state.activeSideQuestType) ? state.activeSideQuestType : "";
      if(!activeSideQuestId||!activeSideQuestType){activeSideQuestId="";activeSideQuestType="";}
      sideQuestProgressById = state.sideQuestProgressById && typeof state.sideQuestProgressById === "object" && !Array.isArray(state.sideQuestProgressById)
        ? Object.fromEntries(Object.entries(state.sideQuestProgressById).filter(([key,value]) => typeof key === "string" && Number.isFinite(Number(value))).map(([key,value]) => [key,Math.max(0,Math.min(100000,Math.floor(Number(value))))]))
        : {};
      localStorage.setItem("zeldaTravelerActiveSideQuestId", activeSideQuestId);
      localStorage.setItem("zeldaTravelerActiveSideQuestType", activeSideQuestType);
      localStorage.setItem("zeldaTravelerSideQuestProgress", JSON.stringify(sideQuestProgressById));
      sideQuestTravelProgressById = state.sideQuestTravelProgressById && typeof state.sideQuestTravelProgressById === "object" && !Array.isArray(state.sideQuestTravelProgressById)
        ? Object.fromEntries(Object.entries(state.sideQuestTravelProgressById).filter(([key,value])=>typeof key==="string"&&value&&typeof value==="object"&&!Array.isArray(value)&&Number.isFinite(Number(value.progress))&&Number.isFinite(Number(value.required))).map(([key,value])=>[key,{from:String(value.from||"").slice(0,80),to:String(value.to||"").slice(0,80),required:Math.max(0,Math.min(100000,Math.floor(Number(value.required)))),progress:Math.max(0,Math.min(100000,Math.floor(Number(value.progress))))}]))
        : {};
      localStorage.setItem("zeldaTravelerSideQuestTravelProgress", JSON.stringify(sideQuestTravelProgressById));
      currentAdventureLocation = typeof state.currentAdventureLocation === "string" ? state.currentAdventureLocation : "";
      localStorage.setItem("zeldaTravelerCurrentLocation", currentAdventureLocation);
      storyChoiceSelections = state.storyChoiceSelections && typeof state.storyChoiceSelections === "object" && !Array.isArray(state.storyChoiceSelections)
        ? Object.fromEntries(Object.entries(state.storyChoiceSelections).filter(([id,value])=>typeof id==="string"&&id.length<=180&&typeof value==="string"&&value.length<=240))
        : {};
      localStorage.setItem("zeldaTravelerStoryChoices", JSON.stringify(storyChoiceSelections));
      if (state.battleState && typeof state.battleState === "object") {
        battleState = {
          hearts: Math.max(1, Math.min(Math.max(3, Math.min(20, Number(state.battleState.maxHearts) || Number(state.battleState.hearts) || 3)), Number(state.battleState.hearts) || 3)),
          maxHearts: Math.max(3, Math.min(20, Number(state.battleState.maxHearts) || Number(state.battleState.hearts) || 3)),
          fairies: Math.max(0, Math.min(4, Number(state.battleState.fairies) || 0)),
          usedFairies: Math.max(0, Math.min(1000, Number(state.battleState.usedFairies) || 0)),
          heartPieces: Math.max(0, Math.min(3, Number(state.battleState.heartPieces) || 0)),
          bottles: Math.max(0, Math.min(4, Number(state.battleState.bottles) || 0)),
          rupees: Math.max(0, Math.min(1000000, Number(state.battleState.rupees) || 0)),
          magicPower: Math.max(0, Math.min(100, Number(state.battleState.magicPower ?? 100))),
          maxMagic: Math.max(1, Math.min(100, Number(state.battleState.maxMagic) || 100)),
          potions: Object.fromEntries(["red","green","blue"].map(key=>[key,Math.max(0,Math.min(4,Number(state.battleState.potions?.[key])||0))])),
          maxBombs: Math.max(10,Math.min(50,Number(state.battleState.maxBombs)||10)),
          bombs: Math.max(0,Math.min(Math.max(10,Math.min(50,Number(state.battleState.maxBombs)||10)),Number(state.battleState.bombs)||0)),
          maxArrows: Math.max(30,Math.min(70,Number(state.battleState.maxArrows)||30)),
          arrows: Math.max(0,Math.min(Math.max(30,Math.min(70,Number(state.battleState.maxArrows)||30)),Number(state.battleState.arrows)||0)),
          bees: Math.max(0,Math.min(4,Number(state.battleState.bees)||0)),
          goldenBees: Math.max(0,Math.min(1,Number(state.battleState.goldenBees)||0)),
          defeatedBosses: Array.isArray(state.battleState.defeatedBosses) ? [...new Set(state.battleState.defeatedBosses.filter(x => typeof x === "string" && x.trim() && x.length <= 120).map(x => x.trim()))] : [],
          retryFromHome: !!state.battleState.retryFromHome,
          deferred: !!state.battleState.deferred,
          ...(state.battleState.retryBossId ? {retryBossId:String(state.battleState.retryBossId)} : {}),
          ...(state.battleState.retryChapter ? {retryChapter:Number(state.battleState.retryChapter)} : {})
        };
      }
      const replaceSet = (target, values) => {
        target.clear();
        if (Array.isArray(values)) values.filter(x => typeof x === "string"&&x.trim()&&x.length<=180).forEach(x => target.add(x.trim()));
      };
      bonusEquipmentState = state.bonusEquipmentState && typeof state.bonusEquipmentState === "object" && !Array.isArray(state.bonusEquipmentState)
        ? Object.fromEntries(Object.entries(state.bonusEquipmentState).filter(([id,item]) =>
            typeof id === "string" && item && typeof item === "object" &&
            Number.isFinite(Number(item.tier)) && Number(item.tier) >= 0 &&
            Number.isFinite(Number(item.durability)) && Number(item.durability) >= 0 && Number(item.durability) <= 100
          ).map(([id,item]) => [id, {
            name: String(item.name || id).slice(0, 80),
            tier: Math.max(0, Math.floor(Number(item.tier))),
            durability: Math.max(0, Math.min(100, Number(item.durability))),
            wearPercentPerInactiveDay: Number.isFinite(Number(item.wearPercentPerInactiveDay)) && Number(item.wearPercentPerInactiveDay) > 0 ? Number(item.wearPercentPerInactiveDay) : null,
            lastGoalDate: /^\d{4}-\d{2}-\d{2}$/.test(String(item.lastGoalDate || "")) ? String(item.lastGoalDate) : "",
            lastProcessedDate: /^\d{4}-\d{2}-\d{2}$/.test(String(item.lastProcessedDate || "")) ? String(item.lastProcessedDate) : ""
          }]))
        : {};
      localStorage.setItem("zeldaTravelerBonusEquipmentV1", JSON.stringify(bonusEquipmentState));
      dailyAdventureState = state.dailyAdventureState && typeof state.dailyAdventureState === "object" && !Array.isArray(state.dailyAdventureState)
        ? Object.fromEntries(Object.entries(state.dailyAdventureState).filter(([date,day]) =>
            /^\d{4}-\d{2}-\d{2}$/.test(date) && day && typeof day === "object" && !Array.isArray(day)
          ).map(([date,day]) => [date, {
            earnedSteps: Math.max(0, Math.min(100000, Math.floor(Number(day.earnedSteps) || 0))),
            goalSteps: Math.max(1, Math.min(50000, Math.floor(Number(day.goalSteps) || 5000))),
            bonusPercent: Math.max(0, Math.min(1000, Number(day.bonusPercent) || 0)),
            unlockedMilestones: Array.isArray(day.unlockedMilestones) ? day.unlockedMilestones.filter(x => [15,20,25,40].includes(Number(x))).map(Number) : [],
            extraStepMilestones: Array.isArray(day.extraStepMilestones) ? [...new Set(day.extraStepMilestones.filter(x => [500,1000,1500,2000].includes(Number(x))).map(Number))] : [],
            extraStepRewardsApplied: Array.isArray(day.extraStepRewardsApplied) ? [...new Set(day.extraStepRewardsApplied.filter(x => [500,1000,1500,2000].includes(Number(x))).map(Number))] : [],
            darkPathStatus: ["locked","available","resolved"].includes(day.darkPathStatus) ? day.darkPathStatus : "locked",
            darkPathResult: typeof day.darkPathResult === "string" ? day.darkPathResult.slice(0,240) : "",
            pendingRewardsGranted: Math.max(0,Math.min(3,Math.floor(Number(day.pendingRewardsGranted)||0))),
            extraStepRewardHeldNotices: Array.isArray(day.extraStepRewardHeldNotices) ? [...new Set(day.extraStepRewardHeldNotices.filter(x => [1000,1500].includes(Number(x))).map(Number))] : [],
            partyReceivedSteps: Math.max(0,Math.min(7000,Math.floor(Number(day.partyReceivedSteps)||0))),
            partyAppliedTransferIds: Array.isArray(day.partyAppliedTransferIds) ? [...new Set(day.partyAppliedTransferIds.filter(x=>typeof x==="string"&&x.trim()&&x.length<=80).map(x=>x.trim()))].slice(-100) : [],
            // Daily offer + companion fairy ledgers: used-flags only, so a
            // cloud restore can never resurrect a spent offer/heal/help.
            ...(day.shopOffer&&day.shopOffer.used===true?{shopOffer:{used:true,shopId:String(day.shopOffer.shopId||"").slice(0,60),wareId:String(day.shopOffer.wareId||"").slice(0,60),discount:Math.max(0,Math.min(50,Math.floor(Number(day.shopOffer.discount)||0))),basePrice:Math.max(0,Math.floor(Number(day.shopOffer.basePrice)||0)),paid:Math.max(0,Math.floor(Number(day.shopOffer.paid)||0))}}:{}),
            ...(day.companionFairy&&(day.companionFairy.healUsed===true||day.companionFairy.battleHelpUsed===true)?{companionFairy:{healUsed:day.companionFairy.healUsed===true,battleHelpUsed:day.companionFairy.battleHelpUsed===true,battleId:String(day.companionFairy.battleId||"").slice(0,120)}}:{})
          }]))
        : {};
      localStorage.setItem("zeldaTravelerDailyAdventureV1", JSON.stringify(dailyAdventureState));
      const visited=Array.isArray(state.visitedLocations)?[...new Set(state.visitedLocations.filter(x=>typeof x==="string"&&x.length<=80))].slice(-80):[];
      localStorage.setItem("zeldaTravelerVisitedLocationsV1",JSON.stringify(visited));
      const mapPins=Array.isArray(state.mapPins)?[...new Set(state.mapPins.filter(x=>typeof x==="string"&&x.trim()&&x.length<=80).map(x=>x.trim()))].slice(-40):[];
      localStorage.setItem("zeldaTravelerMapPinsV1",JSON.stringify(mapPins));
      const modeState=state.gameModeState&&typeof state.gameModeState==="object"&&!Array.isArray(state.gameModeState)?state.gameModeState:null;
      if(modeState&&["story","adventure","excitement","hardcore"].includes(modeState.mode))localStorage.setItem("zeldaTravelerGameModeV1",JSON.stringify({mode:modeState.mode,lastChangedDate:/^\d{4}-\d{2}-\d{2}$/.test(modeState.lastChangedDate||"")?modeState.lastChangedDate:"",lastDeathDate:/^\d{4}-\d{2}-\d{2}$/.test(modeState.lastDeathDate||"")?modeState.lastDeathDate:""}));
      else localStorage.removeItem("zeldaTravelerGameModeV1");
      const modeActivity=state.gameModeActivity&&typeof state.gameModeActivity==="object"&&!Array.isArray(state.gameModeActivity)?state.gameModeActivity:null;
      if(modeActivity&&/^\d{4}-\d{2}-\d{2}$/.test(modeActivity.date||""))localStorage.setItem("zeldaTravelerGameModeActivityV1",JSON.stringify(modeActivity));
      else localStorage.removeItem("zeldaTravelerGameModeActivityV1");
      const travel = state.worldTravelState && typeof state.worldTravelState === "object" && !Array.isArray(state.worldTravelState) ? state.worldTravelState : {};
      const allowedTravelLocations = ["Link's House","Hyrule Castle","Sanctuary","Kakariko Village","Eastern Hyrule","Desert of Mystery","Death Mountain","Lost Woods","Dark World","Palace of Darkness","Great Swamp","Skull Woods","Village of Outcasts","Pyramid Shop","Ice Palace","Misery Mire","Ganon's Tower","Lake Hylia","Skeleton Forest","Lake of Ill Omen","Ice Lake","Magic Shop","Zora's Domain","Haunted Grove","Graveyard","Turtle Rock","Bomb Shop"];
      const isValidTravelDate = value => { const date=String(value||""); if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false; const parsed=new Date(date+"T00:00:00Z"); return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===date; };
      worldTravelState = {
        isFreeRoam: travel.isFreeRoam === true,
        location: allowedTravelLocations.includes(travel.location) ? travel.location : "",
        route: (travel.route && typeof travel.route === "object" && !Array.isArray(travel.route) && travel.route.from !== travel.route.to && allowedTravelLocations.includes(travel.route.to) && allowedTravelLocations.includes(travel.route.from))
          ? {from:travel.route.from,to:travel.route.to,required:Math.max(1,Math.min(20000,Math.floor(Number(travel.route.required)||2000))),progress:Math.max(0,Math.min(20000,Math.floor(Number(travel.route.progress)||0))),startedDate:isValidTravelDate(travel.route.startedDate)?String(travel.route.startedDate):""}
          : null,
        lastProcessedByDate: travel.lastProcessedByDate && typeof travel.lastProcessedByDate === "object" && !Array.isArray(travel.lastProcessedByDate) ? Object.fromEntries(Object.entries(travel.lastProcessedByDate).filter(([date,value])=>isValidTravelDate(date)&&Number.isFinite(Number(value))&&Number(value)>=0).map(([date,value])=>[date,Math.min(1000000,Math.floor(Number(value)))])) : {},
        pendingEncounter: travel.pendingEncounter && typeof travel.pendingEncounter === "object" && !Array.isArray(travel.pendingEncounter) && ["octorok","moblin","zora","leever","hinox","pikit","stalfos","gibdo"].includes(travel.pendingEncounter.id) && allowedTravelLocations.includes(travel.pendingEncounter.origin) && allowedTravelLocations.includes(travel.pendingEncounter.destination) ? {battleId:typeof travel.pendingEncounter.battleId==="string"?travel.pendingEncounter.battleId.slice(0,120):"",id:travel.pendingEncounter.id,name:String(travel.pendingEncounter.name||"").slice(0,80),difficulty:Math.max(1,Math.min(5,Math.floor(Number.isFinite(Number(travel.pendingEncounter.difficulty))?Number(travel.pendingEncounter.difficulty):1))),damage:Math.max(1,Math.min(5,Math.floor(Number(travel.pendingEncounter.damage)||1))),world:travel.pendingEncounter.world==="dark"?"dark":"light",origin:travel.pendingEncounter.origin,destination:travel.pendingEncounter.destination,resolved:travel.pendingEncounter.resolved===true,result:typeof travel.pendingEncounter.result==="string"?travel.pendingEncounter.result.slice(0,240):"",rewardRupees:Math.max(0,Math.min(1000,Math.floor(Number(travel.pendingEncounter.rewardRupees)||0))),resultAcknowledged:travel.pendingEncounter.resultAcknowledged===true,queueBattle:travel.pendingEncounter.queueBattle===true,queueCounted:travel.pendingEncounter.queueCounted===true,queueDate:isValidTravelDate(travel.pendingEncounter.queueDate)?String(travel.pendingEncounter.queueDate):"",queueIndex:Math.max(0,Math.min(100,Math.floor(Number(travel.pendingEncounter.queueIndex)||0))),queueTotal:Math.max(0,Math.min(100,Math.floor(Number(travel.pendingEncounter.queueTotal)||0))),queueLabel:typeof travel.pendingEncounter.queueLabel==="string"?travel.pendingEncounter.queueLabel.slice(0,80):"",conditionsLabel:typeof travel.pendingEncounter.conditionsLabel==="string"?travel.pendingEncounter.conditionsLabel.slice(0,80):"",conditionsChanceDelta:Math.max(-10,Math.min(10,Math.floor(Number(travel.pendingEncounter.conditionsChanceDelta)||0))),rewardBonusPercent:Math.max(0,Math.min(50,Math.floor(Number(travel.pendingEncounter.rewardBonusPercent)||0))),usedItems:Array.isArray(travel.pendingEncounter.usedItems)?[...new Set(travel.pendingEncounter.usedItems.filter(item=>["boomerang","bomb","arrow","bee","goldenbee","magic","fairy"].includes(item)))]:[],selectedItems:Array.isArray(travel.pendingEncounter.selectedItems)?[...new Set(travel.pendingEncounter.selectedItems.filter(item=>["boomerang","bomb","arrow","bee","goldenbee","magic","fairy"].includes(item)))]:[],...(travel.pendingEncounter.selectedQuantities&&typeof travel.pendingEncounter.selectedQuantities==="object"?{selectedQuantities:{arrow:Math.max(0,Math.min(4,Math.floor(Number(travel.pendingEncounter.selectedQuantities.arrow)||0))),bomb:Math.max(0,Math.min(3,Math.floor(Number(travel.pendingEncounter.selectedQuantities.bomb)||0)))}}:{}),...(travel.pendingEncounter.usedQuantities&&typeof travel.pendingEncounter.usedQuantities==="object"?{usedQuantities:{arrow:Math.max(0,Math.min(4,Math.floor(Number(travel.pendingEncounter.usedQuantities.arrow)||0))),bomb:Math.max(0,Math.min(3,Math.floor(Number(travel.pendingEncounter.usedQuantities.bomb)||0)))}}:{})} : null,
        encounterHistory: Array.isArray(travel.encounterHistory) ? travel.encounterHistory.map(entry=>{
          if(typeof entry==="string"&&entry.trim())return entry.trim().slice(0,120);
          if(!entry||typeof entry!=="object"||Array.isArray(entry))return null;
          const date=String(entry.date||"");
          const parsedDate=new Date(date+"T00:00:00Z");
          const enemyId=typeof entry.enemyId==="string"?entry.enemyId.trim():"";
          const result=["win","loss","retreat"].includes(entry.result)?entry.result:"";
          const type=entry.type===undefined||entry.type==="travel"?"travel":entry.type==="boss"?"boss":"";
          const action=["fight","retreat"].includes(entry.action)?entry.action:"";
          if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(parsedDate.getTime())||parsedDate.toISOString().slice(0,10)!==date||!enemyId||!result||!type||!action)return null;
          // Missing detail must stay unknown. Number(null) and Number("")
          // are both 0, which used to turn old entries into fake
          // "#1 · 0% · damage 0 · hearts 0 -> 0/0" rows on every restore.
          const finiteInt=(value,min,max)=>{
            if(value===null||value===undefined||typeof value==="boolean")return null;
            if(typeof value==="string"&&!value.trim())return null;
            const number=Number(value);
            if(!Number.isFinite(number))return null;
            const integer=Math.floor(number);
            return integer<min||integer>max?null:integer;
          };
          const recordedAt=typeof entry.recordedAt==="string"&&Number.isFinite(Date.parse(entry.recordedAt))?new Date(entry.recordedAt).toISOString():"";
          const chance=finiteInt(entry.chance,1,100);
          const damage=finiteInt(entry.damage,0,20);
          const heartsBefore=finiteInt(entry.heartsBefore,1,20);
          const heartsAfter=finiteInt(entry.heartsAfter,0,20);
          const maxHearts=finiteInt(entry.maxHearts,1,20);
          const impossibleZeroBundle=chance===null&&damage===0&&heartsBefore===null&&heartsAfter===0&&maxHearts===null;
          return {
            battleId:typeof entry.battleId==="string"?entry.battleId.slice(0,120):"",
            sequence:finiteInt(entry.sequence,1,1000000),
            recordedAt,
            date,
            type,
            enemyId:enemyId.slice(0,120),
            name:String(entry.name||"Άγνωστος εχθρός").slice(0,120),
            action,
            result,
            chance,
            damage:impossibleZeroBundle?null:damage,
            heartsBefore,
            heartsAfter:impossibleZeroBundle?null:heartsAfter,
            maxHearts,
            wentHome:typeof entry.wentHome==="boolean"?entry.wentHome:null,
            origin:String(entry.origin||"").slice(0,120),
            destination:String(entry.destination||"").slice(0,120),
            usedItems:Array.isArray(entry.usedItems)?entry.usedItems.slice(0,20).map(item=>String(item).slice(0,60)) : [],
            usedQuantities:{arrow:Math.max(0,Math.min(4,Math.floor(Number(entry.usedQuantities?.arrow)||0))),bomb:Math.max(0,Math.min(3,Math.floor(Number(entry.usedQuantities?.bomb)||0)))},
            rewardRupees:Math.max(0,Math.min(1000,Math.floor(Number(entry.rewardRupees)||0))),
            resultText:String(entry.resultText||"").slice(0,500)
          };
        }).filter(Boolean).filter((entry,index,entries)=>!entry.battleId||entries.findIndex(other=>other&&other.battleId===entry.battleId)===index)
          .map((entry,index,entries)=>{
            if(typeof entry!=="object"||entry.sequence===null||entry.sequence===undefined)return entry;
            // The old null-to-zero bug stamped many old battles as #1.
            // Keep the first real sequence and mark later duplicates unknown.
            return entries.findIndex(other=>other&&typeof other==="object"&&other.sequence===entry.sequence)===index?entry:{...entry,sequence:null};
          }) : [],
        recovery: travel.recovery && typeof travel.recovery === "object" && !Array.isArray(travel.recovery) && allowedTravelLocations.includes(travel.recovery.destination) ? {destination:travel.recovery.destination,required:[100,500,1000].includes(Number(travel.recovery.required))?Number(travel.recovery.required):100,progress:Math.max(0,Math.min(1000,Math.floor(Number.isFinite(Number(travel.recovery.progress))?Number(travel.recovery.progress):0)))} : null,
        encounterQueue: travel.encounterQueue && typeof travel.encounterQueue === "object" && !Array.isArray(travel.encounterQueue) && isValidTravelDate(travel.encounterQueue.date) ? {date:travel.encounterQueue.date,resolved:Math.max(0,Math.min(20,Math.floor(Number(travel.encounterQueue.resolved)||0))),explorationChosen:travel.encounterQueue.explorationChosen===true,returnDebt:Math.max(0,Math.min(1000,Math.floor(Number(travel.encounterQueue.returnDebt)||0))),returnDestination:allowedTravelLocations.includes(travel.encounterQueue.returnDestination)?travel.encounterQueue.returnDestination:""} : null,
        npcSideQuest: travel.npcSideQuest && typeof travel.npcSideQuest === "object" && !Array.isArray(travel.npcSideQuest) && ["offered","accepted","completed"].includes(travel.npcSideQuest.status) ? {status:travel.npcSideQuest.status,destination:"Kakariko Village",reward:20,required:2000} : null,
        heartRecoveryByDate: travel.heartRecoveryByDate && typeof travel.heartRecoveryByDate === "object" && !Array.isArray(travel.heartRecoveryByDate) ? Object.fromEntries(Object.entries(travel.heartRecoveryByDate).filter(([date,value])=>isValidTravelDate(date)&&Number.isFinite(Number(value))&&Number(value)>=0).slice(-30).map(([date,value])=>[date,Math.min(200,Math.floor(Number(value)))])) : {}
      };
      localStorage.setItem("zeldaTravelerWorldTravelV1",JSON.stringify(worldTravelState));
      replaceSet(unlockedItemNames, state.unlockedItems);
      replaceSet(completedMissionSteps, state.completedMissionSteps);
      replaceSet(completedOptionalSteps, state.completedOptionalSteps);
      completedChapters.clear();
      if (Array.isArray(state.completedChapters)) state.completedChapters.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 14).forEach(n => completedChapters.add(n));
      replaceSet(completedStoryEvents, state.completedStoryEvents);
      if(state.campaignCompleted===true||completedStoryEvents.has("triforce_reached")) localStorage.setItem("zeldaTravelerCampaignCompletedV1","true");
      else localStorage.removeItem("zeldaTravelerCampaignCompletedV1");
      if (!Array.isArray(state.completedChapters)) {
        for (let i = 0; i < requestedIndex; i++) completedChapters.add(Number(QUESTS[i]?.chapter) || i + 1);
      }
      while (QUESTS.length && activeQuestIndex > 0 && !isZeldaChapterUnlocked(activeQuestIndex)) activeQuestIndex--;
      if (firstChapterScenes.length && activeQuestIndex === 0) storySceneIndex = Math.min(storySceneIndex, firstChapterScenes.length - 1);
      const currentScenes = STORY_SCENES.filter(scene => scene.chapter === Number(QUESTS[activeQuestIndex]?.chapter || 1));
      if (currentScenes.length) storySceneIndex = Math.min(storySceneIndex, currentScenes.length - 1);
      const restoredScene=currentScenes[storySceneIndex]||null;
      if(/^\d{4}-\d{2}-\d{2}$/.test(String(state.storySceneOpenedDate||""))&&
         String(state.storySceneOpenedId||"")===String(restoredScene?.id||"")){
        storySceneOpenedDate=String(state.storySceneOpenedDate);
        storySceneOpenedId=String(state.storySceneOpenedId);
      }else{
        storySceneOpenedDate=zeldaLocalDate();
        storySceneOpenedId=String(restoredScene?.id||"");
      }
      localStorage.setItem("zeldaTravelerStorySceneOpenedDate",storySceneOpenedDate);
      localStorage.setItem("zeldaTravelerStorySceneOpenedId",storySceneOpenedId);
      backfillEmergencyRollback20261218=state.backfillEmergencyRollback20261218===true;
      localStorage.setItem("zeldaTravelerBackfillEmergencyRollback20261218",String(backfillEmergencyRollback20261218));
      localStorage.setItem("zeldaTravelerBattleState", JSON.stringify(battleState));
      localStorage.setItem("zeldaTravelerStorySceneIndex", String(storySceneIndex));
      localStorage.setItem("zeldaTravelerStorySceneSteps", String(storySceneSteps));
      localStorage.setItem("zeldaTravelerUnlockedItems", JSON.stringify([...unlockedItemNames]));
      localStorage.setItem("zeldaTravelerCompletedMissionSteps", JSON.stringify([...completedMissionSteps]));
      localStorage.setItem("zeldaTravelerCompletedOptionalSteps", JSON.stringify([...completedOptionalSteps]));
      localStorage.setItem("zeldaTravelerCompletedChapters", JSON.stringify([...completedChapters]));
      localStorage.setItem("zeldaTravelerCompletedStoryEvents", JSON.stringify([...completedStoryEvents]));
      const applied = state.activityApplied || {};
      if(applied.byDate&&typeof applied.byDate==="object"&&!Array.isArray(applied.byDate)){
        zeldaAppliedByDate=Object.fromEntries(Object.entries(applied.byDate).filter(([date,value])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Number(value))).map(([date,value])=>[date,Math.max(0,Math.floor(Number(value)))]));
      }else{
        zeldaAppliedByDate={};
        if(applied.day&&Number(applied.steps)>0) zeldaAppliedByDate[String(applied.day)]=Math.max(0,Math.floor(Number(applied.steps)));
      }
      localStorage.setItem(zeldaAppliedKey("byDate"),JSON.stringify(zeldaAppliedByDate));
      zeldaResetBaselineByDate = applied.resetBaselineByDate && typeof applied.resetBaselineByDate === "object" && !Array.isArray(applied.resetBaselineByDate)
        ? Object.fromEntries(Object.entries(applied.resetBaselineByDate).filter(([date,value])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Number(value))).map(([date,value])=>[date,Math.max(0,Math.floor(Number(value)))]))
        : {};
      localStorage.setItem(zeldaAppliedKey("resetBaselineByDate"),JSON.stringify(zeldaResetBaselineByDate));
      zeldaStoryAdvancedByDate = applied.storyAdvancedByDate && typeof applied.storyAdvancedByDate === "object" && !Array.isArray(applied.storyAdvancedByDate)
        ? Object.fromEntries(Object.entries(applied.storyAdvancedByDate).filter(([date,value])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&value===true))
        : {};
      localStorage.setItem(zeldaAppliedKey("storyAdvancedByDate"),JSON.stringify(zeldaStoryAdvancedByDate));
      zeldaSideQuestOnlyDates = applied.sideQuestOnlyDates && typeof applied.sideQuestOnlyDates === "object" && !Array.isArray(applied.sideQuestOnlyDates)
        ? Object.fromEntries(Object.entries(applied.sideQuestOnlyDates).filter(([date,value])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&value===true))
        : {};
      localStorage.setItem(zeldaAppliedKey("sideQuestOnlyDates"),JSON.stringify(zeldaSideQuestOnlyDates));
      zeldaDeathLostDays = applied.deathLostDays && typeof applied.deathLostDays === "object" && !Array.isArray(applied.deathLostDays)
        ? Object.fromEntries(Object.entries(applied.deathLostDays).filter(([date,value])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&value===true))
        : {};
      localStorage.setItem(zeldaAppliedKey("deathLostDays"),JSON.stringify(zeldaDeathLostDays));
      zeldaBonusPoolByDate = applied.bonusPoolByDate && typeof applied.bonusPoolByDate === "object" && !Array.isArray(applied.bonusPoolByDate)
        ? Object.fromEntries(Object.entries(applied.bonusPoolByDate).filter(([date,value])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Number(value))).map(([date,value])=>[date,Math.max(0,Math.min(2000,Math.floor(Number(value))))]))
        : {};
      localStorage.setItem(zeldaAppliedKey("bonusPoolByDate"),JSON.stringify(zeldaBonusPoolByDate));
      zeldaSideQuestStepsByDate = applied.sideQuestStepsByDate && typeof applied.sideQuestStepsByDate === "object" && !Array.isArray(applied.sideQuestStepsByDate)
        ? Object.fromEntries(Object.entries(applied.sideQuestStepsByDate).filter(([date,value])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Number(value))).map(([date,value])=>[date,Math.max(0,Math.min(2000,Math.floor(Number(value))))]))
        : {};
      localStorage.setItem(zeldaAppliedKey("sideQuestStepsByDate"),JSON.stringify(zeldaSideQuestStepsByDate));
      zeldaSideQuestExtraStepsByDate = applied.sideQuestExtraStepsByDate && typeof applied.sideQuestExtraStepsByDate === "object" && !Array.isArray(applied.sideQuestExtraStepsByDate)
        ? Object.fromEntries(Object.entries(applied.sideQuestExtraStepsByDate).filter(([date,value])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Number(value))).map(([date,value])=>[date,Math.max(0,Math.floor(Number(value)))]))
        : {};
      zeldaSideQuestExtraStepsLegacyUsedByDate = applied.sideQuestExtraStepsLegacyUsedByDate && typeof applied.sideQuestExtraStepsLegacyUsedByDate === "object" && !Array.isArray(applied.sideQuestExtraStepsLegacyUsedByDate)
        ? Object.fromEntries(Object.entries(applied.sideQuestExtraStepsLegacyUsedByDate).filter(([date,value])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Number(value))).map(([date,value])=>[date,Math.max(0,Math.floor(Number(value)))]))
        : {};
      localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsLegacyUsedByDate"),JSON.stringify(zeldaSideQuestExtraStepsLegacyUsedByDate));
      zeldaSideQuestExtraStepsTotal = Math.max(0,Math.floor(Number(applied.sideQuestExtraStepsTotal)||0));
      zeldaSideQuestExtraStepsConsumed = Math.min(zeldaSideQuestExtraStepsTotal,Math.max(0,Math.floor(Number(applied.sideQuestExtraStepsConsumed)||0)));
      zeldaSideQuestExtraStepsStartDate = /^\d{4}-\d{2}-\d{2}$/.test(String(applied.sideQuestExtraStepsStartDate||"")) ? String(applied.sideQuestExtraStepsStartDate) : zeldaLocalDate();
      localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsByDate"),JSON.stringify(zeldaSideQuestExtraStepsByDate));
      localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsTotal"),String(zeldaSideQuestExtraStepsTotal));
      localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsConsumed"),String(zeldaSideQuestExtraStepsConsumed));
      localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsStartDate"),zeldaSideQuestExtraStepsStartDate);
    } finally {
      applyingZeldaCloudState = false;
    }
    renderQuest();
    renderStoryScene();
    renderBossPanel();
    if(!options.deferHiddenRenders){
      renderInventory();
      renderMissions();
      window.ZeldaWorldTravel?.render?.();
      window.ZeldaGameModes?.render?.();
      window.ZeldaWorldMapNodes?.render?.();
    }
  }
  window.addEventListener("zelda:reminder-state-changed", () => { if (!applyingZeldaCloudState) queueGameStateSave(); });

  // Capture an existing, unclaimed local campaign once so its owner can
  // migrate it on first login. This is not a playable guest session and is
  // never updated after the initial snapshot.
  function storeZeldaGuestProgress() {
    if(isZeldaLoggedIn()||applyingZeldaCloudState||
       localStorage.getItem("zeldaTravelerCloudPlayerIdV1"))return false;
    if(localStorage.getItem(ZELDA_GUEST_STATE_KEY)!==null)return true;
    try{
      localStorage.setItem(ZELDA_GUEST_STATE_KEY,JSON.stringify(captureZeldaGameState(true)));
      return true;
    }catch(error){
      console.warn("Legacy Zelda progress could not be staged for account migration:",error);
      return false;
    }
  }
  function getZeldaConflictLocalVersionState(localBelongsToPlayer) {
    // Re-read both local timestamps at conflict-response time, not request start.
    const localTravelVersionNow=Number(localStorage.getItem("zeldaTravelerWorldTravelLocalUpdatedAt"))||0;
    const localStateVersionNow=Math.max(
      Number(localStorage.getItem("zeldaTravelerLocalUpdatedAtV1"))||0,
      localTravelVersionNow
    );
    const cloudSyncedStateVersion=Number(localStorage.getItem("zeldaTravelerCloudSyncedAtV1"))||0;
    return {
      localTravelVersionNow,
      localIsUnsynced:localBelongsToPlayer&&localStateVersionNow>cloudSyncedStateVersion
    };
  }
  function zeldaBattleHistoryIds(state){
    const history=state?.worldTravelState?.encounterHistory;
    return new Set((Array.isArray(history)?history:[]).map(entry=>entry&&typeof entry==="object"?String(entry.battleId||""):"").filter(Boolean));
  }
  function zeldaLocalResolvedBattleNeedsMerge(localState,remoteState){
    const pending=localState?.worldTravelState?.pendingEncounter;
    if(!pending?.resolved||!pending.battleId)return false;
    if(!zeldaBattleHistoryIds(localState).has(pending.battleId))return false;
    return !zeldaBattleHistoryIds(remoteState).has(pending.battleId);
  }
  function zeldaRemoteAlreadyResolvedLocalBattle(localState,remoteState){
    const pending=localState?.worldTravelState?.pendingEncounter;
    return !!pending?.battleId&&zeldaBattleHistoryIds(remoteState).has(pending.battleId);
  }
  function mergeZeldaLocalBattleState(remoteState,localState){
    const localTravel=localState?.worldTravelState&&typeof localState.worldTravelState==="object"?localState.worldTravelState:{};
    const mergedState={...remoteState,worldTravelState:localTravel,battleState:localState.battleState,currentAdventureLocation:localState.currentAdventureLocation};
    const unionDaily={...(remoteState.dailyAdventureState||{})};
    for(const [date,day] of Object.entries(localState.dailyAdventureState||{})){
      const remote=unionDaily[date]||{};
      unionDaily[date]={...remote,...day,
        extraStepMilestones:[...new Set([...(remote.extraStepMilestones||[]),...(day.extraStepMilestones||[])])],
        extraStepRewardsApplied:[...new Set([...(remote.extraStepRewardsApplied||[]),...(day.extraStepRewardsApplied||[])])],
        extraStepRewardHeldNotices:[...new Set([...(remote.extraStepRewardHeldNotices||[]),...(day.extraStepRewardHeldNotices||[])])],
        partyReceivedSteps:Math.max(Number(remote.partyReceivedSteps)||0,Number(day.partyReceivedSteps)||0),
        partyAppliedTransferIds:[...new Set([...(remote.partyAppliedTransferIds||[]),...(day.partyAppliedTransferIds||[])])],
        darkPathStatus:(remote.darkPathStatus==="resolved"||day.darkPathStatus==="resolved")?"resolved":(day.darkPathStatus||remote.darkPathStatus||"locked"),
        shopOffer:(remote.shopOffer?.used===true?remote.shopOffer:day.shopOffer),
        companionFairy:{healUsed:remote.companionFairy?.healUsed===true||day.companionFairy?.healUsed===true,battleHelpUsed:remote.companionFairy?.battleHelpUsed===true||day.companionFairy?.battleHelpUsed===true,battleId:day.companionFairy?.battleId||remote.companionFairy?.battleId||""}};
    }
    mergedState.dailyAdventureState=unionDaily;
    return mergedState;
  }
  async function saveZeldaCloudStateNow() {
    // All game-state writes belong to a verified player account. A native
    // pairing token or a guest credential can never authorize a game save.
    const token=getZeldaPlayerToken();
    const activePlayerId=localStorage.getItem("zeldaTravelerActivePlayerId")||"";
    if(!token||!isZeldaLoggedIn()||applyingZeldaCloudState||
       !activePlayerId||localStorage.getItem("zeldaTravelerStateOwnerIdV1")!==activePlayerId)return false;
    // Serialize immediate callers instead of reporting a false save failure
    // when an earlier cloud write is already in flight.
    if(zeldaCloudSaveBusy){
      zeldaCloudSaveQueued=true;
      while(zeldaCloudSaveBusy)await new Promise(resolve=>setTimeout(resolve,50));
      if(zeldaCloudSaveTimer){clearTimeout(zeldaCloudSaveTimer);zeldaCloudSaveTimer=null;}
      zeldaCloudSaveQueued=false;
      return saveZeldaCloudStateNow();
    }
    zeldaCloudSaveBusy=true;
    const localStateVersion=Number(localStorage.getItem("zeldaTravelerLocalUpdatedAtV1"))||Number(localStorage.getItem("zeldaTravelerWorldTravelLocalUpdatedAt"))||0;
    const localTravelVersion=Number(localStorage.getItem("zeldaTravelerWorldTravelLocalUpdatedAt"))||0;
    try{
      const saveState=captureZeldaGameState(false);
      persistZeldaLocalPlayerSnapshot(saveState,localStateVersion);
      const result=await window.zeldaActivityRequest("zeldaSaveGameState",{
        state:saveState,expectedVersion:zeldaCloudVersion
      },token);
      zeldaCloudVersion=Number(result.version)||zeldaCloudVersion;
      localStorage.setItem("zeldaTravelerCloudPlayerIdV1",localStorage.getItem("zeldaTravelerActivePlayerId")||"");
      localStorage.setItem("zeldaTravelerCloudSyncedAtV1",String(localStateVersion));
      localStorage.setItem("zeldaTravelerWorldTravelCloudSyncedAt",String(localTravelVersion));
      const status=document.getElementById("zeldaAccountStatus");
      if(status){delete status.dataset.error;status.textContent="Η πρόοδός σου αποθηκεύτηκε στο cloud και συγχρονίζεται σε όλες τις συσκευές.";}
      return true;
    }catch(error){
      if(error.status===409){
        const latest=error.payload&&typeof error.payload==="object"?error.payload:null;
        const localConflictState=captureZeldaGameState(false);
        try{
          localStorage.setItem("zeldaTravelerConflictBackupV1",JSON.stringify({
            capturedAt:new Date().toISOString(),
            playerId:localStorage.getItem("zeldaTravelerActivePlayerId")||"",
            remoteVersion:Number(latest&&latest.version)||zeldaCloudVersion,
            state:localConflictState
          }));
        }catch(_){}
        const recoveryButton=document.getElementById("zeldaRestoreConflictBtn");
        if(recoveryButton)recoveryButton.hidden=false;
        if(latest&&latest.state){
          zeldaCloudVersion=Number(latest.version)||0;
          const remoteTravel=latest.state.worldTravelState&&typeof latest.state.worldTravelState==="object"?latest.state.worldTravelState:{};
          const localTravel=localConflictState.worldTravelState&&typeof localConflictState.worldTravelState==="object"?localConflictState.worldTravelState:{};
          const activePlayerId=localStorage.getItem("zeldaTravelerActivePlayerId")||"";
          // During the first successful cloud save, the synced-player marker may
          // not exist yet. The account-scoped local snapshot is also authoritative
          // proof of ownership and was written synchronously before the request.
          const localPlayerSnapshot=readZeldaLocalPlayerSnapshot(activePlayerId);
          const localBelongsToPlayer=!!activePlayerId&&
            localStorage.getItem("zeldaTravelerStateOwnerIdV1")===activePlayerId&&(
            localStorage.getItem("zeldaTravelerCloudPlayerIdV1")===activePlayerId||
            localPlayerSnapshot?.playerId===activePlayerId
          );
          // Read the versions now, after the awaited cloud request has returned.
          const {localTravelVersionNow,localIsUnsynced}=getZeldaConflictLocalVersionState(localBelongsToPlayer);
          const cloudTravelVersionNow=Number(localStorage.getItem("zeldaTravelerWorldTravelCloudSyncedAt"))||0;
          const localTravelIsNewer=localBelongsToPlayer&&localTravelVersionNow>cloudTravelVersionNow;
          const remoteAlreadyResolved=zeldaRemoteAlreadyResolvedLocalBattle(localConflictState,latest.state);
          const preserveLocalTravel=!remoteAlreadyResolved&&(localTravelIsNewer||!!localTravel.pendingEncounter||!!remoteTravel.pendingEncounter||zeldaLocalResolvedBattleNeedsMerge(localConflictState,latest.state));
          if(localIsUnsynced&&preserveLocalTravel){
            const mergedState={...latest.state,worldTravelState:localTravel};
            const unionDaily={...(latest.state.dailyAdventureState||{})};
            for(const [date,day] of Object.entries(localConflictState.dailyAdventureState||{})){
              const remote=unionDaily[date]||{};
              unionDaily[date]={...remote,...day,
                extraStepMilestones:[...new Set([...(remote.extraStepMilestones||[]),...(day.extraStepMilestones||[])])],
                extraStepRewardsApplied:[...new Set([...(remote.extraStepRewardsApplied||[]),...(day.extraStepRewardsApplied||[])])],
                extraStepRewardHeldNotices:[...new Set([...(remote.extraStepRewardHeldNotices||[]),...(day.extraStepRewardHeldNotices||[])])],
        partyReceivedSteps:Math.max(Number(remote.partyReceivedSteps)||0,Number(day.partyReceivedSteps)||0),
        partyAppliedTransferIds:[...new Set([...(remote.partyAppliedTransferIds||[]),...(day.partyAppliedTransferIds||[])])],
                darkPathStatus:(remote.darkPathStatus==="resolved"||day.darkPathStatus==="resolved")?"resolved":(day.darkPathStatus||remote.darkPathStatus||"locked"),
        shopOffer:(remote.shopOffer?.used===true?remote.shopOffer:day.shopOffer),
        companionFairy:{healUsed:remote.companionFairy?.healUsed===true||day.companionFairy?.healUsed===true,battleHelpUsed:remote.companionFairy?.battleHelpUsed===true||day.companionFairy?.battleHelpUsed===true,battleId:day.companionFairy?.battleId||remote.companionFairy?.battleId||""}};
            }
            mergedState.dailyAdventureState=unionDaily;
            // Travel arrival updates both fields. Keep them paired so a stale
            // cloud conflict cannot restore the old story location.
            if(localTravelIsNewer)mergedState.currentAdventureLocation=localConflictState.currentAdventureLocation;
            if(localTravel.pendingEncounter||remoteTravel.pendingEncounter)mergedState.battleState=localConflictState.battleState;
            writeZeldaGameState(mergedState);
            const status=document.getElementById("zeldaAccountStatus");
            if(status)status.textContent=localTravel.pendingEncounter||remoteTravel.pendingEncounter
              ?"Η νεότερη μάχη αυτής της συσκευής διατηρήθηκε και συγχρονίζεται ξανά."
              :"Η νεότερη θέση και πρόοδος ταξιδιού διατηρήθηκαν και συγχρονίζονται ξανά.";
            // Retry the merged state immediately with the fresh cloud
            // version. Returning false + a debounced save left desktop
            // battles stuck on "Αποθήκευση…" when another device had
            // advanced the version, even though the merge was safe.
            try{
              const mergedSaveState=captureZeldaGameState(false);
              persistZeldaLocalPlayerSnapshot(mergedSaveState,localStateVersion);
              const mergedResult=await window.zeldaActivityRequest("zeldaSaveGameState",{
                state:mergedSaveState,expectedVersion:zeldaCloudVersion
              },token);
              zeldaCloudVersion=Number(mergedResult.version)||zeldaCloudVersion;
              localStorage.setItem("zeldaTravelerCloudPlayerIdV1",activePlayerId);
              localStorage.setItem("zeldaTravelerCloudSyncedAtV1",String(localStateVersion));
              localStorage.setItem("zeldaTravelerWorldTravelCloudSyncedAt",String(localTravelVersionNow));
              if(status){delete status.dataset.error;status.textContent="Η πρόοδός σου αποθηκεύτηκε στο cloud και συγχρονίζεται σε όλες τις συσκευές.";}
              return true;
            }catch(mergedError){
              zeldaCloudSaveQueued=true;
              console.warn("Merged Zelda cloud save will retry:",mergedError);
            }
          }else{
            writeZeldaGameState(latest.state);
            const status=document.getElementById("zeldaAccountStatus");
            if(status)status.textContent="Υπήρξε αλλαγή προόδου σε άλλη συσκευή. Η τοπική κατάσταση κρατήθηκε ως αντίγραφο ανάκτησης.";
          }
        }
        return false;
      }
      const status=document.getElementById("zeldaAccountStatus");
      if(status){status.dataset.error="1";status.textContent="Δεν επιβεβαιώθηκε η αποθήκευση στο cloud: "+(error.message||"Έλεγξε τη σύνδεσή σου. Η τοπική κατάσταση διατηρήθηκε.");}
      return false;
    }finally{
      zeldaCloudSaveBusy=false;
      if(zeldaCloudSaveQueued){zeldaCloudSaveQueued=false;scheduleZeldaCloudSave();}
    }
  }
  async function restoreZeldaConflictSnapshot() {
    const status = document.getElementById("zeldaAccountStatus");
    let backup = null;
    backup = readStoredJson("zeldaTravelerConflictBackupV1",null);
    const activePlayerId = localStorage.getItem("zeldaTravelerActivePlayerId") || "";
    if (!backup || !backup.state || !isZeldaLoggedIn() || !backup.playerId || backup.playerId !== activePlayerId) {
      if (status) status.textContent = "Δεν υπάρχει διαθέσιμο αντίγραφο ανάκτησης για αυτόν τον λογαριασμό. Τα αντίγραφα άλλων λογαριασμών δεν μπορούν να επαναφερθούν εδώ.";
      return;
    }
    const accepted = await window.askZeldaConfirm(
      "Να επαναφερθεί η πρόοδος που είχε αυτή η συσκευή πριν από τη σύγκρουση;\\n\\n" +
      "Η τρέχουσα πρόοδος cloud θα αντικατασταθεί, αλλά θα κρατηθεί ξεχωριστά ως αντίγραφο ασφαλείας. Η ενέργεια δεν συγχωνεύει αυτόματα τις δύο εκδοχές."
    );
    if (!accepted) return;
    try {
      while (zeldaCloudSaveBusy) await new Promise(resolve => setTimeout(resolve, 50));
      if (zeldaCloudSaveTimer) { clearTimeout(zeldaCloudSaveTimer); zeldaCloudSaveTimer = null; }
      zeldaCloudSaveQueued = false;
      localStorage.setItem("zeldaTravelerCloudBeforeConflictRestoreV1", JSON.stringify({
        capturedAt: new Date().toISOString(),
        playerId: activePlayerId,
        state: captureZeldaGameState(false)
      }));
      writeZeldaGameState(backup.state);
      const saved = await saveZeldaCloudStateNow();
      if (!saved) {
        if (status) status.textContent = "Η ανάκτηση δεν αποθηκεύτηκε ακόμη στο cloud. Το αντίγραφο τοπικής προόδου παραμένει διαθέσιμο· έλεγξε τη σύνδεση και δοκίμασε ξανά.";
        return;
      }
      localStorage.removeItem("zeldaTravelerConflictBackupV1");
      const recoveryButton = document.getElementById("zeldaRestoreConflictBtn");
      if (recoveryButton) recoveryButton.hidden = true;
      if (status) status.textContent = "Η τοπική πρόοδος ανάκτησης αποθηκεύτηκε στο cloud. Η προηγούμενη cloud εκδοχή διατηρήθηκε σε ξεχωριστό αντίγραφο.";
    } catch (error) {
      if (status) { status.dataset.error = "1"; status.textContent = "Δεν ολοκληρώθηκε η ανάκτηση: " + (error.message || "Δοκίμασε ξανά."); }
    }
  }
  window.restoreZeldaConflictSnapshot = restoreZeldaConflictSnapshot;

  async function resetZeldaGameProgress() {
    const token = getZeldaPlayerToken();
    if (!token || !isZeldaLoggedIn()) {
      const status=document.getElementById("zeldaAccountStatus");
      if(status)status.textContent="Για επαναφορά προόδου πρέπει πρώτα να συνδεθείς στον λογαριασμό Zelda.";
      return;
    }
    const confirmed = await window.askZeldaConfirm(
      "Να γίνει πλήρης επαναφορά της προόδου Zelda;\n\n" +
      "Θα μηδενιστούν κεφάλαια, σκηνές, αποστολές, αντικείμενα, αρχηγοί και βήματα που έχουν ήδη πιστωθεί στο παιχνίδι.\n\n" +
      "Ο λογαριασμός, η σύνδεση Activity APK και το ιστορικό βημάτων θα διατηρηθούν. Η ενέργεια δεν αναιρείται."
    );
    if (!confirmed) return;
    // Keep a complete in-memory snapshot so a failed cloud commit can roll
    // the local game back instead of leaving a reset that was never saved.
    const preResetState = captureZeldaGameState(false);

    const button = document.getElementById("zeldaResetProgressBtn");
    const status = document.getElementById("zeldaAccountStatus");
    button.disabled = true;
    button.textContent = "Επαναφορά...";
    try {
      // Refresh today's source total first. It remains in the activity history,
      // but the already-recorded total will not be credited a second time.
      const activityData = await window.zeldaActivityRequest("zeldaPlayerSteps", {}, token);
      const today = zeldaLocalDate();
      const activityRows = window.linkDailyActivityRows?.(today) || activityData.days || [];
      latestZeldaActivityRows = activityRows;
      const todayRow = activityRows.find(item => item.activity_date === today);
      latestZeldaTodaySteps = Math.max(0, Math.floor(Number(todayRow && todayRow.steps) || 0));
      renderTodayStepProgress();
      stepsDisplay.textContent = latestZeldaTodaySteps.toLocaleString("el-GR");
      renderCampaignProgress(activityRows);
      if (zeldaCloudSaveTimer) {
        clearTimeout(zeldaCloudSaveTimer);
        zeldaCloudSaveTimer = null;
      }
      while (zeldaCloudSaveBusy) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      zeldaCloudSaveQueued = false;

      activeQuestIndex = 0;
      storySceneIndex = 0;
      storySceneSteps = 0;
      markStorySceneOpened(zeldaLocalDate(),"book_ch01_sec_01");
      backfillEmergencyRollback20261218=false;
      localStorage.setItem("zeldaTravelerBackfillEmergencyRollback20261218","false");
      storySceneStepMultiplier = null;
      localStorage.removeItem("zeldaTravelerStorySceneStepMultiplier");
      // A full reset must also return Link and the story choices to the opening scene.
      currentAdventureLocation = getChapterTravelLocation(1, 0);
      storyChoiceSelections = {};
      sideQuestTravelProgressById = {};
      localStorage.setItem("zeldaTravelerCurrentLocation", currentAdventureLocation);
      localStorage.setItem("zeldaTravelerStoryChoices", "{}");
      localStorage.setItem("zeldaTravelerSideQuestTravelProgress", "{}");
      battleState = {
        hearts: 3, maxHearts: 3, fairies: 0, usedFairies: 0, heartPieces: 0, bottles: 0, rupees: 0,
        magicPower: 100, maxMagic: 100, potions: {red:0,green:0,blue:0}, bombs: 0, maxBombs: 10, arrows: 0, maxArrows: 30, bees: 0, goldenBees: 0,
        defeatedBosses: [], retryFromHome: false, deferred: false
      };
      bonusEquipmentState = {};
      localStorage.setItem("zeldaTravelerBonusEquipmentV1", "{}");
      dailyAdventureState = {};
      localStorage.setItem("zeldaTravelerDailyAdventureV1", "{}");
      worldTravelState = {isFreeRoam:false,location:"",route:null,lastProcessedByDate:{},pendingEncounter:null,encounterHistory:[],recovery:null,npcSideQuest:null,heartRecoveryByDate:{}};
      localStorage.setItem("zeldaTravelerWorldTravelV1",JSON.stringify(worldTravelState));
      unlockedItemNames.clear();
      completedMissionSteps.clear();
      completedOptionalSteps.clear();
      completedChapters.clear();
      completedStoryEvents.clear();
      localStorage.removeItem("zeldaTravelerCampaignCompletedV1");
      activeSideQuestId="";
      activeSideQuestType="";
      sideQuestProgressById={};
      campaignStartDate=today;
      zeldaWalkingDates={};
      localStorage.setItem(zeldaAppliedKey("walkingDays"),"{}");
      localStorage.setItem("zeldaTravelerActiveSideQuestId","");
      localStorage.setItem("zeldaTravelerActiveSideQuestType","");
      localStorage.setItem("zeldaTravelerSideQuestProgress","{}");
      localStorage.setItem("zeldaTravelerCampaignStartDate",campaignStartDate);

      localStorage.setItem("zeldaTravelerBattleState", JSON.stringify(battleState));
      localStorage.setItem("zeldaTravelerStorySceneIndex", "0");
      localStorage.setItem("zeldaTravelerStorySceneSteps", "0");
      localStorage.setItem("zeldaTravelerUnlockedItems", "[]");
      localStorage.setItem("zeldaTravelerCompletedMissionSteps", "[]");
      localStorage.setItem("zeldaTravelerCompletedOptionalSteps", "[]");
      localStorage.setItem("zeldaTravelerCompletedChapters", "[]");
      localStorage.setItem("zeldaTravelerCompletedStoryEvents", "[]");

      // Keep Health Connect / Activity history intact and mark every already-synced
      // date as seen, so reset cannot replay old steps into the new game.
      zeldaAppliedByDate=Object.fromEntries(activityRows.map(row=>[String(row.activity_date),Math.max(0,Math.floor(Number(row.steps)||0))]));
      zeldaResetBaselineByDate={...zeldaResetBaselineByDate,[today]:latestZeldaTodaySteps};
      zeldaAppliedByDate[today]=0; // earned-after-baseline space: new steps today still count
      if(window.isLinkQaPlayer?.()){
        // Link's daily total refills after a reset, like a new day.
        zeldaAppliedByDate[today]=0;
        zeldaResetBaselineByDate[today]=0;
      }
      zeldaStoryAdvancedByDate={};
      zeldaSideQuestOnlyDates={};
    zeldaDeathLostDays={};
    zeldaBonusPoolByDate={};
    zeldaSideQuestStepsByDate={};
    zeldaSideQuestExtraStepsByDate={};zeldaSideQuestExtraStepsLegacyUsedByDate={};zeldaSideQuestExtraStepsTotal=0;zeldaSideQuestExtraStepsConsumed=0;zeldaSideQuestExtraStepsStartDate=zeldaLocalDate();
      localStorage.setItem(zeldaAppliedKey("byDate"),JSON.stringify(zeldaAppliedByDate));
      localStorage.setItem(zeldaAppliedKey("resetBaselineByDate"),JSON.stringify(zeldaResetBaselineByDate));
      localStorage.setItem(zeldaAppliedKey("storyAdvancedByDate"),"{}");
      localStorage.setItem(zeldaAppliedKey("sideQuestOnlyDates"),"{}");
      localStorage.setItem(zeldaAppliedKey("deathLostDays"),"{}");
    localStorage.setItem(zeldaAppliedKey("bonusPoolByDate"),"{}");
    localStorage.setItem(zeldaAppliedKey("sideQuestStepsByDate"),"{}");
      localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsByDate"),"{}");
      localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsLegacyUsedByDate"),"{}");
      localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsTotal"),"0");
      localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsConsumed"),"0");
      localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsStartDate"),zeldaSideQuestExtraStepsStartDate);
      renderCampaignProgress(activityRows);

      renderQuest();
      renderInventory();
      renderMissions();
      renderStoryScene();
      renderBossPanel();
      // Move the viewport back to the beginning as well as resetting game state.
      window.scrollTo({ top: 0, behavior: "smooth" });

      const saved = await saveZeldaCloudStateNow();
      if (!saved) throw new Error("Η αποθήκευση της επαναφοράς δεν επιβεβαιώθηκε. Η προηγούμενη πρόοδος θα επανέλθει τοπικά.");
      status.dataset.error = "";
      status.textContent = "Η πρόοδος μηδενίστηκε και αποθηκεύτηκε στο cloud. Ο λογαριασμός και το ιστορικό βημάτων παραμένουν ανέπαφα.";
    } catch (error) {
      // Restore the pre-reset snapshot on ordinary failures. On a version
      // conflict, the authoritative remote snapshot is fetched below instead.
      if (error.status !== 409) {
        writeZeldaGameState(preResetState);
        renderQuest();renderInventory();renderMissions();renderStoryScene();renderBossPanel();
      }
      status.dataset.error = "1";
      status.textContent = "Δεν επιβεβαιώθηκε η αποθήκευση της επαναφοράς: " + (error.message || "Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.");
      if (error.status === 409) {
        try {
          const latest = await window.zeldaActivityRequest("zeldaGetGameState", {}, token);
          if (latest.state) {
            zeldaCloudVersion = Number(latest.version) || 0;
            writeZeldaGameState(latest.state);
            status.textContent = "Υπήρξε αλλαγή προόδου από άλλη συσκευή. Φορτώθηκε η νεότερη αποθήκευση· δοκίμασε ξανά την επαναφορά.";
          }
        } catch (_) {}
      }
    } finally {
      button.disabled = false;
      button.textContent = "Επαναφορά προόδου";
    }
  }

  function scheduleZeldaCloudSave() {
    if(applyingZeldaCloudState||!isZeldaLoggedIn())return;
    if(zeldaCloudSaveTimer)clearTimeout(zeldaCloudSaveTimer);
    zeldaCloudSaveTimer=setTimeout(()=>{
      zeldaCloudSaveTimer=null;
      saveZeldaCloudStateNow();
    },2500);
  }
  function queueGameStateSave(immediate=false) {
    // No guest or device-only game writes: a verified player login is mandatory.
    if(applyingZeldaCloudState||!isZeldaLoggedIn())return false;
    // Never persist the on-screen state under a freshly signed-in account
    // before that account's own cloud state has loaded: the screen may still
    // hold the previous player's progress.
    if(typeof zeldaCloudStateReady!=="undefined"&&!zeldaCloudStateReady)return false;
    const localVersion=Date.now();
    localStorage.setItem("zeldaTravelerLocalUpdatedAtV1",String(localVersion));
    // Persist the complete player state synchronously before any debounced
    // network request, so closing/reloading cannot leave only a timestamp.
    persistZeldaLocalPlayerSnapshot(captureZeldaGameState(false),localVersion);
    window.sendZeldaWidgetState?.();
    if(immediate){
      if(zeldaCloudSaveTimer)clearTimeout(zeldaCloudSaveTimer);
      zeldaCloudSaveTimer=null;
      return saveZeldaCloudStateNow();
    }
    scheduleZeldaCloudSave();
    return true;
  }
  async function initializeZeldaCloudState(preserveGuestProgress = false) {
    const token = getZeldaPlayerToken();
    if (!token || !isZeldaLoggedIn()) return;
    // Keep the device's last locally persisted travel encounter before the
    // cloud snapshot is applied. Cloud writes are debounced, so an app closed
    // immediately after an encounter can have a newer local battle than cloud.
    const activePlayerId = localStorage.getItem("zeldaTravelerActivePlayerId") || "";
    clearZeldaLocalStateForAccountSwitch(activePlayerId);
    const storedLocalSnapshot = readZeldaLocalPlayerSnapshot(activePlayerId);
    // The in-memory state starts at chapter 1 on every page load. Prefer the
    // account-scoped snapshot written synchronously before each cloud save.
    const localGameSnapshot = storedLocalSnapshot?.state || captureZeldaGameState(false);
    const localTravelSnapshot = localGameSnapshot.worldTravelState && typeof localGameSnapshot.worldTravelState==="object"
      ? JSON.parse(JSON.stringify(localGameSnapshot.worldTravelState))
      : JSON.parse(JSON.stringify(worldTravelState));
    const localTravelVersion = Number(localStorage.getItem("zeldaTravelerWorldTravelLocalUpdatedAt")) || 0;
    const cloudSyncedTravelVersion = Number(localStorage.getItem("zeldaTravelerWorldTravelCloudSyncedAt")) || 0;
    const localStateVersion = Math.max(Number(localStorage.getItem("zeldaTravelerLocalUpdatedAtV1"))||0,Number(storedLocalSnapshot?.updatedAt)||0,localTravelVersion);
    const cloudSyncedStateVersion = Number(localStorage.getItem("zeldaTravelerCloudSyncedAtV1")) || 0;
    const localBelongsToPlayer = !!activePlayerId &&
      localStorage.getItem("zeldaTravelerStateOwnerIdV1")===activePlayerId && (
      storedLocalSnapshot?.playerId===activePlayerId ||
      localStorage.getItem("zeldaTravelerCloudPlayerIdV1") === activePlayerId
    );
    const localHasUnsyncedState = localBelongsToPlayer && localStateVersion > cloudSyncedStateVersion;
    const remote = await window.zeldaActivityRequest("zeldaGetGameState", {}, token);
    zeldaCloudVersion = Number(remote.version) || 0;
    if (remote.state) {
      localStorage.setItem("zeldaTravelerCloudPlayerIdV1",activePlayerId);
      const remoteTravel = remote.state.worldTravelState && typeof remote.state.worldTravelState === "object"
        ? remote.state.worldTravelState : {};
      const localHasUnsentEncounter = localBelongsToPlayer && !!localTravelSnapshot.pendingEncounter && !remoteTravel.pendingEncounter;
      const localTravelIsNewer = localBelongsToPlayer && localTravelVersion > cloudSyncedTravelVersion;
      if(localHasUnsyncedState){
        // Reopening this same account must never replace a newer offline local
        // snapshot with an older cloud copy. Keep both versions recoverable.
        try{
          localStorage.setItem("zeldaTravelerConflictBackupV1",JSON.stringify({
            capturedAt:new Date().toISOString(),playerId:activePlayerId,
            remoteVersion:zeldaCloudVersion,state:localGameSnapshot
          }));
          localStorage.setItem("zeldaTravelerRemoteConflictBackupV1",JSON.stringify({
            capturedAt:new Date().toISOString(),playerId:activePlayerId,
            version:zeldaCloudVersion,state:remote.state
          }));
        }catch(_){}
        const recoveryButton=document.getElementById("zeldaRestoreConflictBtn");
        if(recoveryButton)recoveryButton.hidden=false;
        // Keep the cloud version as the active baseline, but retain the
        // exact unsynced local snapshot for the player's explicit recovery.
        // Without this restore, a fresh page load leaves activeQuestIndex at 0.
        writeZeldaGameState(remote.state,{save:false,deferHiddenRenders:true});
        const localBaseVersion=Number(storedLocalSnapshot?.baseCloudVersion);
        if(zeldaLocalResolvedBattleNeedsMerge(localGameSnapshot,remote.state)){
          // A resolved battle is idempotent by battleId: its reward/history
          // are already in the local snapshot and absent remotely. Merge it
          // onto the newer cloud state instead of resurrecting the same
          // unresolved battle on every desktop reload.
          writeZeldaGameState(mergeZeldaLocalBattleState(remote.state,localGameSnapshot),{save:false,deferHiddenRenders:true});
          const recovered=await saveZeldaCloudStateNow();
          if(!recovered&&worldTravelState.pendingEncounter?.resolved)worldTravelState.pendingEncounter.cloudSyncPending=true;
          const status=document.getElementById("zeldaAccountStatus");
          if(status)status.textContent=recovered
            ?"Η ολοκληρωμένη μάχη συγχρονίστηκε στο cloud."
            :"Η ολοκληρωμένη μάχη διατηρήθηκε σε αυτή τη συσκευή και ο συγχρονισμός θα επαναληφθεί.";
        }else if(storedLocalSnapshot&&Number.isFinite(localBaseVersion)&&localBaseVersion===zeldaCloudVersion){
          // The cloud has not changed since this device captured its local
          // snapshot. Restore the newer local campaign and immediately retry
          // the cloud save instead of showing the older chapter after reload.
          writeZeldaGameState(localGameSnapshot,{save:false,deferHiddenRenders:true});
          const recovered=await saveZeldaCloudStateNow();
          const status=document.getElementById("zeldaAccountStatus");
          if(status)status.textContent=recovered
            ?"Η νεότερη τοπική πρόοδος επαναφέρθηκε και συγχρονίστηκε στο cloud."
            :"Η νεότερη τοπική πρόοδος επαναφέρθηκε σε αυτή τη συσκευή. Ο συγχρονισμός cloud θα επαναληφθεί.";
        }else{
          // A different cloud version means another device may have advanced
          // independently. Keep both snapshots and avoid an unsafe overwrite.
          writeZeldaGameState(remote.state,{save:false,deferHiddenRenders:true});
          const status=document.getElementById("zeldaAccountStatus");
          if(status)status.textContent="Υπάρχουν αλλαγές προόδου σε αυτή τη συσκευή και στο cloud. Διατηρήθηκαν και οι δύο εκδοχές· επίλεξε ανάκτηση από τις ρυθμίσεις λογαριασμού.";
        }
      } else if (localHasUnsentEncounter || localTravelIsNewer) {
        const mergedState={...remote.state,worldTravelState:localTravelSnapshot};
        if(localTravelSnapshot.pendingEncounter||remoteTravel.pendingEncounter)mergedState.battleState=localGameSnapshot.battleState;
        writeZeldaGameState(mergedState);
        const recovered=await saveZeldaCloudStateNow();
        if(!recovered){
          // Keep the recovered battle locally and let cloud-ready/online
          // retry finish it. Throwing here left cloudStateReady=false and
          // trapped every later battle save on this device.
          if(worldTravelState.pendingEncounter?.resolved)worldTravelState.pendingEncounter.cloudSyncPending=true;
          const status=document.getElementById("zeldaAccountStatus");
          if(status)status.textContent="Η ανακτημένη μάχη διατηρήθηκε σε αυτή τη συσκευή και ο συγχρονισμός θα επαναληφθεί.";
        }
      } else {
        writeZeldaGameState(remote.state);
        const syncedNow = Date.now();
        localStorage.setItem("zeldaTravelerWorldTravelLocalUpdatedAt", String(syncedNow));
        localStorage.setItem("zeldaTravelerWorldTravelCloudSyncedAt", String(syncedNow));
        const localVersion = Number(localStorage.getItem("zeldaTravelerLocalUpdatedAtV1")) || syncedNow;
        localStorage.setItem("zeldaTravelerLocalUpdatedAtV1", String(localVersion));
        localStorage.setItem("zeldaTravelerCloudSyncedAtV1", String(localVersion));
      }
      const status = document.getElementById("zeldaAccountStatus");
      if (status && !localHasUnsyncedState) status.textContent = "Η πρόοδός σου φορτώθηκε από το cloud και είναι διαθέσιμη σε όλες τις συσκευές.";
    } else {
      let guest = null;
      guest = readStoredJson(ZELDA_GUEST_STATE_KEY,null);
      let initial;
      if(localBelongsToPlayer&&localStateVersion>0){
        // A missing cloud row must not erase this account's persisted local
        // snapshot. The in-memory globals are only defaults after a reload.
        initial=localGameSnapshot;
      } else if(preserveGuestProgress&&guest&&guest.stateOwnerPlayerId===activePlayerId&&!localStorage.getItem("zeldaTravelerCloudPlayerIdV1")){
        initial=guest;
      }else{
        latestZeldaActivityRows=[];
        latestZeldaTodaySteps=0;
        zeldaAppliedByDate={};
        zeldaResetBaselineByDate={};
        zeldaWalkingDates={};
        zeldaStoryAdvancedByDate={};
        zeldaSideQuestOnlyDates={};
        zeldaDeathLostDays={};
    zeldaBonusPoolByDate={};
        initial=captureZeldaGameState(false);
        const today=zeldaLocalDate();
        initial.chapter=1;
        initial.activeQuestIndex=0;
        initial.storySceneIndex=0;
        initial.storySceneSteps=0;
        initial.storySceneOpenedDate=today;
        initial.storySceneOpenedId="book_ch01_sec_01";
        initial.backfillEmergencyRollback20261218=false;
        initial.storySceneStepMultiplier=null;
        initial.campaignStartDate=today;
        initial.walkingDates={};
        initial.activeSideQuestId="";
        initial.activeSideQuestType="";
        initial.sideQuestProgressById={};
        initial.sideQuestTravelProgressById={};
        initial.currentAdventureLocation=getChapterTravelLocation(1,0);
        initial.storyChoiceSelections={};
        initial.battleState={hearts:3,maxHearts:3,fairies:0,usedFairies:0,heartPieces:0,bottles:0,rupees:0,magicPower:100,maxMagic:100,potions:{red:0,green:0,blue:0},bombs:0,maxBombs:10,arrows:0,maxArrows:30,bees:0,goldenBees:0,defeatedBosses:[],retryFromHome:false,deferred:false};
        initial.bonusEquipmentState={};
        initial.dailyAdventureState={};
        initial.worldTravelState={isFreeRoam:false,location:"",route:null,lastProcessedByDate:{},pendingEncounter:null,encounterHistory:[],recovery:null,npcSideQuest:null,heartRecoveryByDate:{}};
        initial.unlockedItems=["Green Tunic"];
        initial.completedMissionSteps=[];
        initial.completedOptionalSteps=[];
        initial.completedChapters=[];
        initial.completedStoryEvents=[];
        initial.activityApplied={
          byDate:{},
          resetBaselineByDate:{},
          storyAdvancedByDate:{},
          sideQuestOnlyDates:{},
          deathLostDays:{},
          bonusPoolByDate:{}
        };
        initial.visitedLocations=["Link's House"];
        initial.gameModeState=null;
        initial.gameModeActivity=null;
        initial.sideQuestReminderState=null;
        initial.campaignCompleted=false;
      }
      // Keep remote.version even when the state row is empty; it is still the
      // optimistic-lock version expected by the player save endpoint.
      writeZeldaGameState(initial);
      const saved=await saveZeldaCloudStateNow();
      if(saved!==true)throw new Error("Δεν επιβεβαιώθηκε η αρχική αποθήκευση στον λογαριασμό.");
    }
    localStorage.removeItem(ZELDA_GUEST_STATE_KEY);
    localStorage.removeItem(ZELDA_GUEST_STATE_KEY+"CorruptBackupV1");
  }
  async function syncZeldaCloudStateIfNewer() {
    const token = getZeldaPlayerToken();
    if (!token || !isZeldaLoggedIn() || document.visibilityState !== "visible" ||
        zeldaCloudSaveBusy || zeldaCloudSaveTimer) return;
    try {
      const remote = await window.zeldaActivityRequest("zeldaGetGameState", {}, token);
      const version = Number(remote.version) || 0;
      if (remote.state && version > zeldaCloudVersion) {
        const playerId = localStorage.getItem("zeldaTravelerActivePlayerId") || "";
        const localBelongsToPlayer = !!playerId &&
          localStorage.getItem("zeldaTravelerStateOwnerIdV1") === playerId &&
          localStorage.getItem("zeldaTravelerCloudPlayerIdV1") === playerId;
        const localVersion = Number(localStorage.getItem("zeldaTravelerLocalUpdatedAtV1")) ||
          Number(localStorage.getItem("zeldaTravelerWorldTravelLocalUpdatedAt")) || 0;
        const syncedVersion = Number(localStorage.getItem("zeldaTravelerCloudSyncedAtV1")) || 0;
        if (localBelongsToPlayer && localVersion > syncedVersion) {
          const localState = captureZeldaGameState(false);
          if(zeldaLocalResolvedBattleNeedsMerge(localState,remote.state)){
            zeldaCloudVersion=version;
            writeZeldaGameState(mergeZeldaLocalBattleState(remote.state,localState),{save:false,deferHiddenRenders:true});
            const recovered=await saveZeldaCloudStateNow();
            if(!recovered&&worldTravelState.pendingEncounter?.resolved)worldTravelState.pendingEncounter.cloudSyncPending=true;
            window.ZeldaWorldTravel?.render?.();
            return;
          }
          if(localState.worldTravelState?.pendingEncounter?.resultAcknowledged&&zeldaRemoteAlreadyResolvedLocalBattle(localState,remote.state)){
            zeldaCloudVersion=version;
            writeZeldaGameState(remote.state,{save:false,deferHiddenRenders:true});
            window.ZeldaWorldTravel?.render?.();
            return;
          }
          try {
            localStorage.setItem("zeldaTravelerConflictBackupV1", JSON.stringify({
              capturedAt: new Date().toISOString(),
              playerId,
              remoteVersion: version,
              state: localState
            }));
            localStorage.setItem("zeldaTravelerRemoteConflictBackupV1", JSON.stringify({
              capturedAt: new Date().toISOString(),
              playerId,
              version,
              state: remote.state
            }));
          } catch (_) {}
          const recoveryButton = document.getElementById("zeldaRestoreConflictBtn");
          if (recoveryButton) recoveryButton.hidden = false;
          const status = document.getElementById("zeldaAccountStatus");
          if (status) status.textContent = "Υπάρχουν μη συγχρονισμένες αλλαγές σε αυτή τη συσκευή και νεότερη πρόοδος στο cloud. Δεν αντικαταστάθηκε καμία από τις δύο εκδοχές. Έλεγξε το αντίγραφο ανάκτησης πριν συνεχίσεις.";
          return;
        }
        zeldaCloudVersion = version;
        writeZeldaGameState(remote.state);
        const syncedNow = Number(localStorage.getItem("zeldaTravelerLocalUpdatedAtV1")) ||
          Number(localStorage.getItem("zeldaTravelerWorldTravelLocalUpdatedAt")) || Date.now();
        localStorage.setItem("zeldaTravelerCloudSyncedAtV1", String(syncedNow));
        localStorage.setItem("zeldaTravelerWorldTravelLocalUpdatedAt", String(Date.now()));
        localStorage.setItem("zeldaTravelerWorldTravelCloudSyncedAt", localStorage.getItem("zeldaTravelerWorldTravelLocalUpdatedAt"));
        const status = document.getElementById("zeldaAccountStatus");
        if (status) status.textContent = "Η νεότερη πρόοδος από άλλη συσκευή συγχρονίστηκε.";
      }
    } catch (_) {}
  }
  function replayZeldaFirstChapter(options={}) {
    if (isZeldaLoggedIn()) return false;
    activeQuestIndex = 0;
    storySceneIndex = 0;
    storySceneSteps = 0;
    markStorySceneOpened(zeldaLocalDate(),"book_ch01_sec_01");
    storySceneStepMultiplier = null;
    localStorage.removeItem("zeldaTravelerStorySceneStepMultiplier");
    battleState = {hearts:3,maxHearts:3,fairies:0,usedFairies:0,heartPieces:0,bottles:0,rupees:0,magicPower:100,maxMagic:100,potions:{red:0,green:0,blue:0},bombs:0,maxBombs:10,arrows:0,maxArrows:30,bees:0,goldenBees:0,defeatedBosses:[],retryFromHome:false,deferred:false};
    worldTravelState = {isFreeRoam:false,location:"",route:null,lastProcessedByDate:{},pendingEncounter:null,encounterHistory:[],recovery:null,npcSideQuest:null,heartRecoveryByDate:{}};
    localStorage.setItem("zeldaTravelerWorldTravelV1",JSON.stringify(worldTravelState));
    unlockedItemNames.clear();
    completedMissionSteps.clear();
    completedOptionalSteps.clear();
    completedChapters.clear();
    completedStoryEvents.clear();
    activeSideQuestId="";
    activeSideQuestType="";
    sideQuestProgressById={};
    campaignStartDate=zeldaLocalDate();
    zeldaWalkingDates={};
    const replayToday=zeldaLocalDate();
    const replayTodaySteps=Math.max(0,Math.floor(Number(latestZeldaTodaySteps)||0));
    zeldaAppliedByDate={[replayToday]:0};
    zeldaResetBaselineByDate={[replayToday]:replayTodaySteps};
    zeldaStoryAdvancedByDate={};
    zeldaSideQuestOnlyDates={};
    zeldaDeathLostDays={};
    zeldaBonusPoolByDate={};
    zeldaSideQuestExtraStepsByDate={};zeldaSideQuestExtraStepsLegacyUsedByDate={};zeldaSideQuestExtraStepsTotal=0;zeldaSideQuestExtraStepsConsumed=0;zeldaSideQuestExtraStepsStartDate=replayToday;
    sideQuestTravelProgressById={};
    currentAdventureLocation=getChapterTravelLocation(1,0);
    storyChoiceSelections={};
    localStorage.setItem(zeldaAppliedKey("byDate"),JSON.stringify(zeldaAppliedByDate));
    localStorage.setItem(zeldaAppliedKey("resetBaselineByDate"),JSON.stringify(zeldaResetBaselineByDate));
    localStorage.setItem(zeldaAppliedKey("storyAdvancedByDate"),"{}");
    localStorage.setItem(zeldaAppliedKey("sideQuestOnlyDates"),"{}");
      localStorage.setItem(zeldaAppliedKey("deathLostDays"),"{}");
    localStorage.setItem(zeldaAppliedKey("bonusPoolByDate"),"{}");
    localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsByDate"),"{}");
    localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsLegacyUsedByDate"),"{}");
    localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsTotal"),"0");
    localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsConsumed"),"0");
    localStorage.setItem(zeldaAppliedKey("sideQuestExtraStepsStartDate"),replayToday);
    localStorage.setItem(zeldaAppliedKey("walkingDays"),"{}");
    localStorage.setItem("zeldaTravelerSideQuestTravelProgress","{}");
    localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);
    localStorage.setItem("zeldaTravelerStoryChoices","{}");
    localStorage.setItem("zeldaTravelerActiveSideQuestId","");
    localStorage.setItem("zeldaTravelerActiveSideQuestType","");
    localStorage.setItem("zeldaTravelerSideQuestProgress","{}");
    localStorage.setItem("zeldaTravelerCampaignStartDate",campaignStartDate);
    localStorage.setItem("zeldaTravelerBattleState", JSON.stringify(battleState));
    localStorage.setItem("zeldaTravelerStorySceneIndex", "0");
    localStorage.setItem("zeldaTravelerStorySceneSteps", "0");
    localStorage.setItem("zeldaTravelerUnlockedItems", "[]");
    localStorage.setItem("zeldaTravelerCompletedMissionSteps", "[]");
    localStorage.setItem("zeldaTravelerCompletedOptionalSteps", "[]");
    localStorage.setItem("zeldaTravelerCompletedChapters", "[]");
    localStorage.setItem("zeldaTravelerCompletedStoryEvents", "[]");
    if(options.save!==false)queueGameStateSave();
    renderQuest();renderInventory();renderMissions();renderStoryScene();renderBossPanel();
    return true;
  }
  function renderChapterAccessGate(scene){
    const gate=document.getElementById("chapterAccessGate");
    if(!gate)return;
    const chapter=Number(QUESTS[activeQuestIndex]?.chapter)||1;
    const scenes=STORY_SCENES.filter(item=>item.chapter===chapter);
    const isEnd=!!scene&&(!!scene.chapter_end||!!scene.final_scene||storySceneIndex>=scenes.length-1);
    const complete=completedChapters.has(chapter);
    const nextIndex=activeQuestIndex+1;
    const hasNext=nextIndex<QUESTS.length;
    const nextUnlocked=hasNext&&isZeldaChapterUnlocked(nextIndex);
    const showNext=isEnd&&complete&&hasNext&&nextUnlocked;
    // A completed chapter whose next chapter waits on a side-quest unlock
    // event must say so: hiding the gate left players stuck with no
    // continue button and no explanation (chapter 7 / Old Man report).
    const missingUnlockEvents=hasNext&&!nextUnlocked
      ?(Array.isArray(QUESTS[nextIndex]?.unlock_events)?QUESTS[nextIndex].unlock_events:[]).filter(eventId=>!hasZeldaStoryEvent(eventId))
      :[];
    const showBlocked=isEnd&&complete&&hasNext&&!nextUnlocked&&missingUnlockEvents.length>0;
    const showFinalWait=isEnd&&complete&&chapter===13&&hasNext&&!nextUnlocked&&!showBlocked&&getCampaignDayNumber()<30;
    // Move straight into the next unlocked chapter. The completion gate
    // added no meaningful choice and visually covered the Chronicle.
    if(showNext&&!worldTravelState?.recovery&&typeof goToZeldaQuest==="function"){
      gate.hidden=true;
      void goToZeldaQuest(nextIndex);
      return;
    }
    gate.hidden=!showNext&&!showFinalWait&&!showBlocked;
    if(gate.hidden)return;
    const unlockGuidance={
      old_man_route_completed:"Πριν ανοίξει ο Σκοτεινός Κόσμος, ολοκλήρωσε την αποστολή του Γέροντα στο Death Mountain και απόκτησε το Magic Mirror.",
      zora_flippers_obtained:"Πριν συνεχίσεις, απόκτησε τα Zora's Flippers από τον King Zora στο Zora's Domain.",
      ether_medallion_obtained:"Πριν συνεχίσεις, απόκτησε το Ether Medallion στο Death Mountain με το Book of Mudora και το Master Sword.",
      quake_medallion_obtained:"Πριν συνεχίσεις, απόκτησε το Quake Medallion στον Σκοτεινό Κόσμο.",
      ice_rod_obtained:"Πριν συνεχίσεις, απόκτησε το Ice Rod στη σπηλιά ανατολικά της Λίμνης Χαϊρούλ."
    };
    document.getElementById("chapterAccessTitle").textContent=showFinalWait?"Η ΠΥΛΗ ΤΟΥ GANON ΠΕΡΙΜΕΝΕΙ":"ΟΛΟΚΛΗΡΩΣΕΣ ΤΟ ΚΕΦΑΛΑΙΟ "+String(chapter).padStart(2,"0");
    document.getElementById("chapterAccessText").textContent=showFinalWait
      ?"Η τελική περιπέτεια θα ανοίξει όταν συμπληρωθούν 30 ενεργές ημέρες με τουλάχιστον 2.000 βήματα. Έχεις "+getCampaignDayNumber()+" / 30 ημέρες."
      :showBlocked
        ?missingUnlockEvents.map(eventId=>unlockGuidance[eventId]||"Ολοκλήρωσε πρώτα την απαιτούμενη προαιρετική αποστολή.").join(" ")+" Θα τη βρεις στις Αποστολές, στις προαιρετικές αποστολές. Μετά θα ανοίξει το Κεφάλαιο "+String(Number(QUESTS[nextIndex]?.chapter)||chapter+1).padStart(2,"0")+"."
        :"Η αποστολή ολοκληρώθηκε. Μπορείς να συνεχίσεις στο επόμενο κεφάλαιο όποτε είσαι έτοιμος.";
    document.getElementById("chapterAccessGuestActions").hidden=true;
    document.getElementById("chapterAccessMemberActions").hidden=!showNext&&!showBlocked;
    const continueBtn=document.getElementById("chapterGateContinueBtn");
    if(continueBtn){
      continueBtn.dataset.gateMode=showBlocked?"missions":"next";
      continueBtn.textContent=showBlocked?"ΑΝΟΙΞΕ ΤΙΣ ΑΠΟΣΤΟΛΕΣ":"ΣΥΝΕΧΕΙΑ ΣΤΟ ΚΕΦΑΛΑΙΟ "+String(Number(QUESTS[nextIndex]?.chapter)||chapter+1).padStart(2,"0");
    }
  }
  function openZeldaAccountSettings(mode) {
    // Account actions launched from the Chronicle must not switch tabs.
    if (mode === "register") {
      window.openZeldaRegisterWizard?.();
      return;
    }
    if (mode === "login" || mode === "pin" || mode === "password") {
      if (mode === "pin" || mode === "password") {
        document.getElementById("zeldaCredentialType").value = mode;
        updateZeldaCredentialField();
      }
      window.openZeldaLoginDialog?.();
      return;
    }
    const status = document.getElementById("zeldaAccountStatus");
    if (status) status.textContent = "Σύνδεση και εγγραφή λογαριασμού Zelda.";
  }