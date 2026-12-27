import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('account switch clears previous player local state', () => {
  const state = read('js/core/game-state.js');
  const account = read('js/account/account-sync.js');
  assert.match(state, /function clearZeldaLocalStateForAccountSwitch/);
  assert.match(state, /writeZeldaGameState\(freshZeldaGameState\(\),\{save:false\}\)/);
  assert.match(state, /encounterHistory:\[\]/);
  // login, remember-me reload, logout and expired session all clear
  assert.ok((account.match(/clearZeldaLocalStateForAccountSwitch/g) || []).length >= 4);
});

test('local snapshots and reward notices are per player', () => {
  const state = read('js/core/game-state.js');
  const bonus = read('js/features/daily-bonus.js');
  assert.match(state, /zeldaLocalPlayerSnapshotKey\(playerId\)/);
  assert.ok(bonus.includes("noticeKey"));
  assert.match(bonus, /isCloudStateReady/);
});

test('no cloud save before this player cloud state is ready', () => {
  const state = read('js/core/game-state.js');
  assert.match(state, /typeof zeldaCloudStateReady!=="undefined"&&!zeldaCloudStateReady\)return false/);
});

test('reward popup is body level and opaque style01', () => {
  const html = read('index.html');
  const css = read('css/theme/style-01-system.css');
  assert.ok(html.indexOf('id="dailyRewardDialog"') > html.indexOf('id="tab-settings"'));
  const firstGameScript = html.indexOf('<script defer src="./js/');
  assert.ok(firstGameScript > -1, 'main game scripts are present');
  assert.ok(html.indexOf('id="dailyRewardDialog"') < firstGameScript, 'dialog parsed before game scripts so its close button binds');
  assert.match(css, /#dailyRewardDialog\.real-map-reward-dialog\{[^}]*background:/s);
  assert.match(css, /#dailyRewardDialog #dailyRewardCloseBtn\{[^}]*min-height:48px/s);
});

test('resolved encounter hides attack/retreat and history retreats count', () => {
  const travel = read('js/world/world-travel.js');
  const css = read('css/theme/style-01-system.css');
  assert.match(travel, /card\.dataset\.resolved/);
  assert.match(travel, /retreats:0/);
  assert.match(css, /data-resolved="true"\] \.battle-main-actions/);
  assert.match(css, /\.enemy-popup-close\{min-width:44px;min-height:44px/);
});
