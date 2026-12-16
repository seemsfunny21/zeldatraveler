const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('cloud travel restore validates real calendar dates for routes and step ledgers', () => {
  const state = fs.readFileSync('js/core/game-state.js', 'utf8');
  assert.match(state, /const isValidTravelDate = value =>/);
  assert.match(state, /parsed\\.toISOString\\(\\)\\.slice\\(0,10\\)===date/);
  assert.match(state, /startedDate:isValidTravelDate\\(travel\\.route\\.startedDate\\)/);
  assert.match(state, /filter\\(\\(\\[date,value\\]\\)=>isValidTravelDate\\(date\\)/);
});
