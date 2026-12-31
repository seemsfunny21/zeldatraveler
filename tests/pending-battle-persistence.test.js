const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const travel=fs.readFileSync('js/world/world-travel.js','utf8');
const state=fs.readFileSync('js/core/game-state.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('pending travel battle cannot be dismissed before a player decision',()=>{
 assert.match(html,/id="travelEncounterCloseBtn"/);
 assert.match(travel,/travelEncounterCard\.addEventListener\("cancel",event=>\{event\.preventDefault\(\);\}\)/);
 assert.match(travel,/card\.hidden=false;[\s\S]*?if\(!card\.open\)[\s\S]*?card\.showModal\(\)/);
 assert.match(travel,/querySelectorAll\("dialog\[open\]"\)/);
 assert.match(travel,/card\.setAttribute\("open",""\)/);
 assert.match(travel,/addEventListener\("close",event=>\{[\s\S]*?worldTravelState\?\.pendingEncounter[\s\S]*?render\(\)/);
 assert.match(travel,/card\.dataset\.dismissed=pending\?"false":"true"/);
 assert.match(travel,/encounterCloseBtn\.addEventListener\("click",event=>\{event\.preventDefault\(\);/);
 assert.match(travel,/Η αναμέτρηση παραμένει ανοιχτή/);
});

test('pending battle and selected battle items survive save/restore',()=>{
 assert.match(travel,/pendingEncounter\?\.selectedItems/);
 assert.match(travel,/pending\.selectedItems=\[\.\.\.selectedBattleItems\]/);
 assert.match(state,/selectedItems:Array\.isArray\(travel\.pendingEncounter\.selectedItems\)/);
 assert.match(state,/selectedQuantities:\{arrow:Math\.max/);
 assert.match(state,/usedQuantities:\{arrow:Math\.max/);
 assert.match(state,/usedQuantities:\{arrow:Math\.max\(0,Math\.min\(4,Math\.floor\(Number\(entry\.usedQuantities/);
 assert.match(state,/window\.ZeldaWorldTravel\?\.render\?\.\(\)/);
});

test('battle selection is cleared only after resolution',()=>{
 assert.match(travel,/enemy\.resolved=true;enemy\.selectedItems=\[\];selectedBattleItems\.clear\(\)/);
 assert.match(travel,/if\(!completed\?\.resolved\|\|completed\.resultAcknowledged\|\|encounterBusy\)return/);
 assert.match(travel,/worldTravelState\.pendingEncounter=null/);
});

test('Android/cloud restore preserves a locally saved encounter not yet synced',()=>{
 assert.match(travel,/zeldaTravelerWorldTravelLocalUpdatedAt/);
 assert.match(state,/localHasUnsentEncounter/);
 assert.match(state,/localTravelSnapshot\.pendingEncounter/);
 assert.match(state,/zeldaTravelerWorldTravelCloudSyncedAt/);
 assert.match(state,/const recovered=await saveZeldaCloudStateNow\(\)/);
});

test('cloud sync marker advances only to the local snapshot included in the save',()=>{
 assert.match(state,/const localStateVersion=Number\(localStorage\.getItem\("zeldaTravelerLocalUpdatedAtV1"\)\)/);
 assert.match(state,/zeldaTravelerCloudSyncedAtV1",String\(localStateVersion\)/);
 assert.match(state,/const localTravelVersion=Number\(localStorage\.getItem\("zeldaTravelerWorldTravelLocalUpdatedAt"\)\)\|\|0/);
 assert.match(state,/zeldaTravelerWorldTravelCloudSyncedAt",String\(localTravelVersion\)/);
});

test('server rejects guest and device game-state access while preserving paired activity sync',()=>{
 const backend=fs.readFileSync('supabase/functions/zelda-account/index.ts','utf8');
 assert.match(backend,/\["zeldaDeviceGetGameState","zeldaDeviceSaveGameState","zeldaGuestGetGameState","zeldaGuestSaveGameState"\]\.includes\(body\.action\)/);
 assert.doesNotMatch(backend,/zelda_guest_game_state/);
 assert.doesNotMatch(backend,/if \(body\.action === "zeldaDeviceGetGameState"\)/);
 assert.doesNotMatch(backend,/if \(body\.action === "zeldaDeviceSaveGameState"\)/);
 assert.match(backend,/\["zeldaDeviceSync","zeldaDeviceLogout"\]\.includes\(body\.action\)/);
 assert.match(backend,/const player = await authenticate\(req\)/);
 assert.match(backend,/if \(body\.action === "zeldaGetGameState"\)/);
 assert.match(backend,/if \(body\.action === "zeldaSaveGameState"\)/);
});
test('gameplay requires an authenticated player and guest cloud sessions are disabled',()=>{
 const account=fs.readFileSync('js/account/account-sync.js','utf8');
 assert.match(account,/showZeldaAuthGate\("Για να παίξεις/);
 assert.match(account,/if\(!token\)\{[\s\S]*?showZeldaAuthGate/);
  assert.match(account,/function presentZeldaAuthGate\(\)/);
  assert.match(account,/document\.querySelector\([^)]*data-tab="chronicle"[^)]*\)\?\.click\(\)/);
  assert.doesNotMatch(account,/document\.querySelector\([^)]*data-tab="settings"[^)]*\)\?\.click\(\)/);
  assert.match(account,/window\.__ztNavigationReady!==true/);
  assert.match(account,/ztSettingsAccountDialog[\s\S]*?dialog\.showModal\(\)/);
 assert.match(state,/function storeZeldaGuestProgress\(\) \{[\s\S]*?captureZeldaGameState\(true\)/);
 assert.doesNotMatch(state,/initializeZeldaGuestCloudState|zeldaGuestSaveGameState/);
 assert.match(state,/async function saveZeldaCloudStateNow\(\) \{[\s\S]*?localStorage\.getItem\("zeldaTravelerStateOwnerIdV1"\)!==activePlayerId\)return false/);
 assert.match(state,/localStorage\.getItem\("zeldaTravelerStateOwnerIdV1"\)!==activePlayerId\)return false/);
});

test('world travel battle changes request an immediate cloud save',()=>{
 assert.match(travel,/queueGameStateSave\(true\)/);
 assert.match(state,/function queueGameStateSave\(immediate=false\)/);
 assert.match(state,/if\(immediate\)[\s\S]{0,240}return saveZeldaCloudStateNow\(\)/);
});

test('autosave and game-state changes are ignored until player login',()=>{
 assert.match(state,/function scheduleZeldaCloudSave\(\) \{\s*if\(applyingZeldaCloudState\|\|!isZeldaLoggedIn\(\)\)return/);
 assert.match(state,/function queueGameStateSave\(immediate=false\) \{[\s\S]*?if\(applyingZeldaCloudState\|\|!isZeldaLoggedIn\(\)\)return false/);
});

test('Activity APK device pairing does not bypass the required player login',()=>{
 const account=fs.readFileSync('js/account/account-sync.js','utf8');
 assert.match(account,/await zeldaNativeDeviceTokenReady/);
 assert.match(account,/const token=getZeldaPlayerToken\(\);\s*if\(!token\)\{/);
 assert.match(state,/localStorage\.getItem\("zeldaTravelerStateOwnerIdV1"\)!==activePlayerId\)return false/);
 assert.match(state,/window\.zeldaActivityRequest\("zeldaSaveGameState"/);
 assert.doesNotMatch(state,/zeldaDeviceSaveGameState/);
});

test('resolved battle waits for automatic silent background cloud save',()=>{
 assert.match(travel,/enemy\.cloudSyncPending=true/);
 assert.match(travel,/const saved=await resolveEncounterInner\(action,enemy\)/);
 assert.match(travel,/const cleared=await persist\(\)/);
 assert.match(travel,/scheduleBattleCloudRetry\(enemy\)/);
 assert.match(travel,/completed\.resultAcknowledged=true;[\s\S]*?scheduleBattleCloudRetry\(completed\)/);
 assert.match(travel,/travelEncounterContinueBtn\.hidden=true/);
 assert.match(travel,/resultWord=resultKind==="win"\?"ΝΙΚΗ"/);
 assert.match(travel,/Κλείσιμο σε/);
 assert.doesNotMatch(travel,/Αποθήκευση…/);
 assert.match(travel,/battleResultCountdownDeadline=Date\.now\(\)\+1000/);
 assert.match(travel,/travelEncounterContinueBtn\)el\.travelEncounterContinueBtn\.click\(\)/);
 assert.doesNotMatch(travel,/ΕΠΑΝΑΛΗΨΗ ΑΠΟΘΗΚΕΥΣΗΣ/);
});

test('player cloud recovery restores battle hearts and inventory with the pending encounter',()=>{
 assert.match(state,/const localGameSnapshot = storedLocalSnapshot\?\.state \|\| captureZeldaGameState\(false\)/);
 assert.match(state,/mergedState\.battleState=localGameSnapshot\.battleState/);
  assert.match(state,/const mergedState=\{\.\.\.latest\.state,worldTravelState:localTravel\}/);
  assert.match(state,/if\(localTravel\.pendingEncounter\|\|remoteTravel\.pendingEncounter\)mergedState\.battleState=localConflictState\.battleState/);
  assert.match(state,/writeZeldaGameState\(mergedState\)/);
});

test('cloud conflict recovery never imports a different player local battle',()=>{
 assert.match(state,/localStorage\.getItem\("zeldaTravelerCloudPlayerIdV1"\)===activePlayerId/);
 assert.match(state,/function getZeldaConflictLocalVersionState\(localBelongsToPlayer\)/);
 assert.match(state,/localIsUnsynced:localBelongsToPlayer&&localStateVersionNow>cloudSyncedStateVersion/);
});

test('cloud retry UI flag is never persisted as part of the battle outcome',()=>{
 assert.match(state,/delete worldTravelSnapshot\.pendingEncounter\.cloudSyncPending/);
 assert.match(travel,/delete localTravelSnapshot\.pendingEncounter\.cloudSyncPending/);
});

test('successful cloud retry clears the previous sync error indicator',()=>{
 assert.match(state,/delete status\.dataset\.error/);
});

test('registration migrates only provably owned guest progress into empty cloud',()=>{
 const account=fs.readFileSync('js/account/account-sync.js','utf8');
 const game=fs.readFileSync('js/core/game-state.js','utf8');
 assert.match(account,/await initializeZeldaCloudState\(action==="registerZeldaPlayer"\)/);
 assert.match(game,/if\(preserveGuestProgress&&guest&&guest\.stateOwnerPlayerId===activePlayerId&&!localStorage\.getItem\("zeldaTravelerCloudPlayerIdV1"\)\)\{\s*initial=guest/);
 assert.match(game,/if \(remote\.state\)\s*\{/);
});
test('login establishes player identity before loading the account cloud state',()=>{
 const account=fs.readFileSync('js/account/account-sync.js','utf8');
 const activity=fs.readFileSync('js/core/activity-steps.js','utf8');
 const submit=account.slice(account.indexOf('async function zeldaAccountSubmit'),account.indexOf('window.zeldaAccountSubmit='));
 assert.match(activity,/let activeZeldaPlayerId = "legacy"/);
 assert.doesNotMatch(account,/let activeZeldaPlayerId/);
 assert.ok(submit.indexOf('renderZeldaAccount(data.player)')<submit.indexOf('await initializeZeldaCloudState(action==="registerZeldaPlayer")'));
});
test('verified startup never migrates unowned guest progress',()=>{
 const account=fs.readFileSync('js/account/account-sync.js','utf8');
 const init=account.slice(account.indexOf('async function initializeZeldaPlayer'),account.indexOf('window.initializeZeldaPlayer='));
 assert.match(init,/await initializeZeldaCloudState\(false\)/);
});
test('legacy guest progress requires owner proof',()=>{
 assert.match(fs.readFileSync('js/account/account-sync.js','utf8'),/await initializeZeldaCloudState\(action==="registerZeldaPlayer"\)/);
 assert.match(state,/if\(preserveGuestProgress&&guest&&guest\.stateOwnerPlayerId===activePlayerId&&!localStorage\.getItem\("zeldaTravelerCloudPlayerIdV1"\)\)/);
 assert.match(state,/localStorage\.removeItem\(ZELDA_GUEST_STATE_KEY\)/);
});
test('login restore preserves unsynced local state for the same player',()=>{
 assert.match(state,/const localHasUnsyncedState = localBelongsToPlayer && localStateVersion > cloudSyncedStateVersion/);
 assert.match(state,/if\(localHasUnsyncedState\)\{/);
 assert.match(state,/zeldaTravelerRemoteConflictBackupV1/);
 assert.match(state,/initial=localGameSnapshot/);
});
test('remote cloud refresh never silently overwrites unsynced local player progress',()=>{
 const game=fs.readFileSync('js/core/game-state.js','utf8');
 const sync=game.slice(game.indexOf('async function syncZeldaCloudStateIfNewer'),game.indexOf('function replayZeldaFirstChapter'));
 assert.match(sync,/localBelongsToPlayer/);
 assert.match(sync,/localVersion > syncedVersion/);
 assert.match(sync,/zeldaTravelerRemoteConflictBackupV1/);
 assert.match(sync,/zeldaTravelerConflictBackupV1/);
 assert.match(sync,/return;[\s\S]*writeZeldaGameState\(remote\.state\)/);
});

test('player progress snapshot is persisted synchronously before debounced cloud save',()=>{
 assert.match(state,/const ZELDA_LOCAL_PLAYER_STATE_KEY = "zeldaTravelerLocalPlayerGameStateV1"/);
 assert.match(state,/function persistZeldaLocalPlayerSnapshot\(state, version\)/);
 const queue=state.slice(state.indexOf('function queueGameStateSave'),state.indexOf('async function initializeZeldaCloudState'));
 assert.ok(queue.indexOf('persistZeldaLocalPlayerSnapshot(captureZeldaGameState(false),localVersion)')<queue.indexOf('scheduleZeldaCloudSave()'));
});
test('reload restores only a local snapshot belonging to the authenticated player',()=>{
 assert.match(state,/function readZeldaLocalPlayerSnapshot\(playerId\)/);
 assert.match(state,/storedLocalSnapshot\?\.playerId===activePlayerId/);
 assert.match(state,/const localGameSnapshot = storedLocalSnapshot\?\.state \|\| captureZeldaGameState\(false\)/);
 assert.match(state,/baseCloudVersion:Math\.max\(0,Number\(zeldaCloudVersion\)\|\|0\),state/);
 assert.match(state,/localBaseVersion===zeldaCloudVersion/);
 assert.match(state,/writeZeldaGameState\(localGameSnapshot,\{save:false,deferHiddenRenders:true\}\)/);
 assert.match(state,/const recovered=await saveZeldaCloudStateNow\(\)/);
 assert.match(state,/initial=localGameSnapshot/);
});
test('unsynced local progress remains recoverable while the authoritative cloud chapter is rendered',()=>{
 const init=state.slice(state.indexOf('async function initializeZeldaCloudState'),state.indexOf('async function syncZeldaCloudStateIfNewer'));
 assert.match(init,/state:localGameSnapshot/);
 assert.match(init,/localBaseVersion===zeldaCloudVersion/);
 assert.match(init,/writeZeldaGameState\(remote\.state,\{save:false,deferHiddenRenders:true\}\)/);
 assert.match(init,/writeZeldaGameState\(localGameSnapshot,\{save:false,deferHiddenRenders:true\}\)/);
});


test('unavailable battle item icons are actually hidden despite tray display styling',()=>{
 assert.match(travel,/\.battle-item-btn\[hidden\][^}]*display:none!important/);
 assert.match(travel,/\.battle-item-group\[hidden\][^}]*display:none!important/);
 assert.match(travel,/btn\)btn\.hidden=btn\.disabled/);
});


test('battle cloud retry is released as soon as the authenticated cloud snapshot becomes ready',()=>{
 const account=fs.readFileSync('js/account/account-sync.js','utf8');
 const travel=fs.readFileSync('js/world/world-travel.js','utf8');
 assert.match(account,/zeldaCloudStateReady=true;\s*window\.dispatchEvent\(new Event\("zelda:cloud-state-ready"\)\)/);
 assert.match(travel,/addEventListener\("zelda:cloud-state-ready"/);
 assert.match(travel,/scheduleBattleCloudRetry\(pending,250\)/);
});

test('desktop battle result countdown is independent of cloud confirmation',()=>{
 assert.match(travel,/pending\.resolved&&!pending\.resultAcknowledged/);
 assert.match(travel,/battleResultCountdownBattleId/);
 assert.match(travel,/travelEncounterContinueBtn\.disabled=!!pending\.resultAcknowledged/);
 assert.match(travel,/enemy\.rewardRupees=reward/);
 assert.match(state,/rewardRupees:Math\.max\(0,Math\.min\(1000/);
 assert.match(state,/resultAcknowledged:travel\.pendingEncounter\.resultAcknowledged===true/);
});
test('resolved local battle merges onto newer cloud instead of resurrecting',()=>{
 assert.match(state,/function zeldaLocalResolvedBattleNeedsMerge/);
 assert.match(state,/function mergeZeldaLocalBattleState/);
 assert.match(state,/zeldaLocalResolvedBattleNeedsMerge\(localGameSnapshot,remote\.state\)/);
 assert.match(state,/zeldaLocalResolvedBattleNeedsMerge\(localState,remote\.state\)/);
 assert.match(state,/Retry the merged state immediately/);
 assert.doesNotMatch(state,/Δεν επιβεβαιώθηκε η αποθήκευση της ανακτημένης μάχης/);
});
test('oversized save compacts before permanent server rejection',()=>{
 assert.match(state,/stateBytes\(\)>115000/);
 assert.match(state,/resultText:""/);
 assert.match(state,/pruneDates\(capturedState\.dailyAdventureState,60\)/);
});
