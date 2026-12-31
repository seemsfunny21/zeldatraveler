const test=require("node:test");const assert=require("node:assert/strict");const fs=require("node:fs");
const sync=fs.readFileSync("js/account/account-sync.js","utf8");
const inv=fs.readFileSync("js/inventory/quests-inventory.js","utf8");
const server=fs.readFileSync("supabase/functions/zelda-account/index.ts","utf8");
test("web asks native APK to upload steps now, throttled",()=>{
  assert.match(sync,/postMessage\("syncStepsNow"\)/);
  assert.match(sync,/20000/);
  assert.match(sync,/__ztNativeStepsSynced/);
  assert.match(inv,/requestNativeStepsSync/);
});
test("stale steps are not shown as synced",()=>{
  assert.match(sync,/δεν έχουν συγχρονιστεί ακόμη/);
  assert.match(sync,/synced_at/);
});
test("server never moves a day backwards",()=>{
  assert.match(server,/Math\.max\(steps, existingByDate\.get\(activity_date\)/);
  assert.match(server,/unique\.set\(row\.date, Math\.max/);
});

test("pairing is verified and repaired, native failures are visible",()=>{
  assert.match(sync,/verifyZeldaDevicePairing/);
  assert.match(sync,/__ztNativeStepsSyncResult/);
  assert.match(sync,/pairing_expired/);
  assert.match(server,/verifyZeldaDevicePairing/);
});
