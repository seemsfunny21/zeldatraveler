import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('unknown shared-state owner clears before account render',()=>{
 const state=read('js/core/game-state.js'),account=read('js/account/account-sync.js');
 assert.match(state,/Unknown owner must clear shared keys/);
 assert.doesNotMatch(state,/const owner=localStorage\.getItem\("zeldaTravelerStateOwnerIdV1"\)\|\|\s*localStorage\.getItem\("zeldaTravelerCloudPlayerIdV1"\)\|\|\s*localStorage\.getItem\("zeldaTravelerActivePlayerId"\)/);
 assert.ok(account.indexOf('clearZeldaLocalStateForAccountSwitch?.(validatedPlayer?.id)')<account.indexOf('renderZeldaAccount(validatedPlayer)'));
});

test('cloud save and snapshot require state owner match',()=>{
 const state=read('js/core/game-state.js');
 assert.match(state,/stateOwnerPlayerId: localStorage\.getItem\("zeldaTravelerStateOwnerIdV1"\)/);
 assert.match(state,/localStorage\.getItem\("zeldaTravelerStateOwnerIdV1"\)!==activePlayerId\)return false/);
 assert.match(state,/guest\.stateOwnerPlayerId===activePlayerId/);
});

test('guest progress never migrates on remember-me login',()=>{
 const account=read('js/account/account-sync.js');
 assert.match(account,/initializeZeldaCloudState\(action==="registerZeldaPlayer"\)/);
 assert.match(account,/initializeZeldaCloudState\(false\)/);
});

test('server game state is keyed by session player',()=>{
 const server=read('supabase/functions/zelda-account/index.ts');
 assert.match(server,/from\("zelda_player_game_state"\)\.select\("state,version,updated_at"\)\s*\.eq\("player_id", player\.id\)/);
 assert.match(server,/\.eq\("player_id", player\.id\)\.eq\("version", expected\)/);
});

test('widget payload is per-player with map bonus battle chronicle',()=>{
 const js=read('js/core/activity-steps.js');
 for(const field of ['visited','mapWorld','mapX','mapY','bonusClaimed','battleActive','battleEnemy','battleChance','battleTarget','chronicleTitle','chronicleExcerpt'])assert.ok(js.includes(field),field);
 assert.match(js,/zeldaTravelerStateOwnerIdV1"\)!==playerId/);
 assert.match(js,/isCloudStateReady/);
});

test('link daily best player rules remain',()=>{
 const js=read('js/core/activity-steps.js'),modes=read('js/features/game-modes.js');
 assert.match(js,/LINK_DAILY_STEPS = 20000/);
 assert.match(modes,/isLink\(\)\?"hardcore"/);
 assert.match(modes,/Σίγουρη ήττα/);
});
