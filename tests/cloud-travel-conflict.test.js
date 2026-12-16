const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('cloud version conflicts preserve a newer local travel snapshot and its story location', () => {
  const source = fs.readFileSync('js/core/game-state.js', 'utf8');
  assert.match(source, /const localTravelIsNewer=localBelongsToPlayer&&localTravelVersionNow>cloudTravelVersionNow/);
  assert.match(source, /const preserveLocalTravel=localTravelIsNewer\|\|!!localTravel\.pendingEncounter\|\|!!remoteTravel\.pendingEncounter/);
  assert.match(source, /if\(localTravelIsNewer\)mergedState\.currentAdventureLocation=localConflictState\.currentAdventureLocation/);
  assert.match(source, /writeZeldaGameState\(mergedState\)/);
  assert.match(source, /Η νεότερη θέση και πρόοδος ταξιδιού διατηρήθηκαν και συγχρονίζονται ξανά/);
});
