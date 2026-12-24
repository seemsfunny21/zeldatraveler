const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('cloud version conflicts preserve a newer local travel snapshot and its story location', () => {
  const source = fs.readFileSync('js/core/game-state.js', 'utf8');
  assert.match(source, /const localTravelIsNewer=localBelongsToPlayer&&localTravelVersionNow>cloudTravelVersionNow/);
  assert.match(source, /const preserveLocalTravel=!remoteAlreadyResolved&&\(localTravelIsNewer\|\|!!localTravel\.pendingEncounter\|\|!!remoteTravel\.pendingEncounter\|\|zeldaLocalResolvedBattleNeedsMerge/);
  assert.match(source, /if\(localTravelIsNewer\)mergedState\.currentAdventureLocation=localConflictState\.currentAdventureLocation/);
  assert.match(source, /writeZeldaGameState\(mergedState\)/);
  assert.match(source, /Η νεότερη θέση και πρόοδος ταξιδιού διατηρήθηκαν και συγχρονίζονται ξανά/);
});

test('an in-flight cloud conflict observes a local travel update made before the 409 response', async () => {
  const source = fs.readFileSync('js/core/game-state.js', 'utf8');
  const match = source.match(/function getZeldaConflictLocalVersionState\(localBelongsToPlayer\) \{[\s\S]*?\n  \}/);
  assert.ok(match, 'the production conflict-version helper must exist');
  const values = new Map([
    ['zeldaTravelerLocalUpdatedAtV1', '50'],
    ['zeldaTravelerWorldTravelLocalUpdatedAt', '100'],
    ['zeldaTravelerCloudSyncedAtV1', '100']
  ]);
  const context = {
    localStorage: { getItem: key => values.has(key) ? values.get(key) : null }
  };
  vm.runInNewContext(match[0] + '\nthis.readConflictVersion = getZeldaConflictLocalVersionState;', context);

  let rejectRequest;
  const inFlightSave = new Promise((resolve, reject) => { rejectRequest = reject; });
  const recovery = inFlightSave.catch(() => context.readConflictVersion(true));

  // The route arrival is saved locally while the HTTP request is still pending.
  values.set('zeldaTravelerWorldTravelLocalUpdatedAt', '250');
  rejectRequest({ status: 409 });
  const result = await recovery;

  assert.equal(result.localTravelVersionNow, 250);
  assert.equal(result.localIsUnsynced, true,
    'newer local progress must not be discarded using the stale request-start version');
  assert.equal(context.readConflictVersion(false).localIsUnsynced, false,
    'a different player must never inherit this local progress');
});
test('first cloud conflict recognizes the matching account-scoped local snapshot before synced-player marker exists', () => {
  const source = fs.readFileSync('js/core/game-state.js', 'utf8');
  const save = source.slice(source.indexOf('async function saveZeldaCloudStateNow'), source.indexOf('async function restoreZeldaConflictSnapshot'));
  assert.ok(save.includes('const localPlayerSnapshot=readZeldaLocalPlayerSnapshot(activePlayerId)'));
  assert.ok(save.includes('localStorage.getItem("zeldaTravelerCloudPlayerIdV1")===activePlayerId||'));
  assert.ok(save.includes('localPlayerSnapshot?.playerId===activePlayerId'));
  assert.ok(save.includes('const localTravelIsNewer=localBelongsToPlayer&&localTravelVersionNow>cloudTravelVersionNow'));
});

test('Light World route arrival is persisted locally before the asynchronous cloud save', () => {
  const source = fs.readFileSync('js/world/world-travel.js', 'utf8');
  const persistMatch = source.match(/function persist\(\)\s*\{[\s\S]*?\n \}/);
  const finishMatch = source.match(/function finishRoute\(\)\s*\{[\s\S]*?\n\s*\}\s*function updateFromRows/);
  assert.ok(persistMatch, 'world travel must expose its synchronous local persistence path');
  assert.ok(finishMatch, 'route completion must have a dedicated finishRoute path');

  const persist = persistMatch[0];
  const finish = finishMatch[0];
  const localSnapshotWrite = persist.indexOf('localStorage.setItem("zeldaTravelerWorldTravelV1"');
  const currentLocationWrite = persist.indexOf('localStorage.setItem("zeldaTravelerCurrentLocation"');
  const timestampWrite = persist.indexOf('localStorage.setItem("zeldaTravelerWorldTravelLocalUpdatedAt"');
  const cloudQueue = persist.indexOf('queueGameStateSave(true)');
  assert.ok(localSnapshotWrite >= 0 && currentLocationWrite > localSnapshotWrite && timestampWrite > currentLocationWrite,
    'the route snapshot, current location and local version must be written synchronously in order');
  assert.ok(cloudQueue < 0 || timestampWrite < cloudQueue,
    'the cloud save must never start before the local travel version is recorded');

  const locationWrite = finish.indexOf('worldTravelState.location=route.to');
  const storyLocationWrite = finish.indexOf('currentAdventureLocation=route.to');
  const routeClear = finish.indexOf('worldTravelState.route=null');
  const persistCall = finish.indexOf('persist();');
  assert.ok(locationWrite >= 0 && storyLocationWrite > locationWrite && routeClear > storyLocationWrite && persistCall > routeClear,
    'arrival, story location and route completion must be committed together before persistence');
});
