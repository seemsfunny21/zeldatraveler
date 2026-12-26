const test=require("node:test");const assert=require("node:assert");const fs=require("node:fs");
test("party server actions, caps, expiry, no realtime",()=>{
 const edge=fs.readFileSync("supabase/functions/zelda-account/index.ts","utf8");
 for(const action of ["zeldaPartyInvite","zeldaPartyRespond","zeldaPartyTransfer","zeldaPartyState","zeldaPartyHiddenSpot"])
  assert.match(edge,new RegExp(action));
 assert.match(edge,/already \+ steps > 2000/);
 assert.match(edge,/expires_at/);
 assert.doesNotMatch(edge,/realtime|websocket/i);
 const migration=fs.readFileSync("supabase/migrations/20261219000100_party.sql","utf8");
 assert.match(migration,/enable row level security/);
 assert.match(migration,/steps <= 2000/);
});
test("party client: map name tap, invite popup accept/decline, leaderboard",()=>{
 const ui=fs.readFileSync("js/account/travelers.js","utf8");
 assert.match(ui,/Πρόσκληση στην ομάδα/);
 assert.match(ui,/σε κάλεσε στην ομάδα του/);
 assert.match(ui,/Αποδοχή/);assert.match(ui,/linkrunningtransparent\.gif/);
 assert.match(ui,/Κατάταξη εβδομάδας/);
 assert.doesNotMatch(ui,/setInterval/);
});

test("settings travelers tap opens same party profile as map, no double pending invite",()=>{
 const ui=fs.readFileSync("js/account/travelers.js","utf8");
 // Settings list: player id kept, shared cache fed, same openProfile popup.
 assert.match(ui,/dataset\.travelerId/);
 assert.match(ui,/setTravelers\?\.\(travelers\)/);
 assert.match(ui,/party\?\.openProfile\)party\.openProfile\(player\)/);
 assert.match(ui,/setTravelers\(list\)/);
 // Invite button: double-tap guard + pending message keeps it closed.
 assert.match(ui,/if\(button\.disabled\)return/);
 assert.match(ui,/Εκκρεμεί πρόσκληση/);
 assert.match(ui,/Πρόσκληση στην ομάδα/);
 assert.match(ui,/Στείλε 500 βήματα/);
});

test("party invite and accept paths check database errors and preserve retry on failure",()=>{
 const edge=fs.readFileSync("supabase/functions/zelda-account/index.ts","utf8");
 assert.match(edge,/targetError/);
 assert.match(edge,/alreadyPending/);
 assert.match(edge,/membersError/);
 assert.match(edge,/acceptedInvite/);
 assert.match(edge,/διαφορετική ομάδα/);
 const ui=fs.readFileSync("js/account/travelers.js","utf8");
 assert.match(ui,/partyLoadError/);
 assert.match(ui,/Η πρόσκληση παραμένει διαθέσιμη/);
 assert.match(ui,/Δοκίμασε ξανά/);
 assert.match(ui,/await loadParty\(true\)/);
});
