const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const root=__dirname+"/..";
const read=path=>fs.readFileSync(root+"/"+path,"utf8");
test("travelers directory is authenticated and only returns players with actual adventure progress",()=>{
 const fn=read("supabase/functions/zelda-account/index.ts");
 assert.ok(fn.includes('body.action === "zeldaListTravelers"'));
 assert.ok(fn.includes("const player = await authenticate(req)"));
 assert.ok(fn.includes("Number(state.storySceneSteps) > 0"));
 assert.ok(fn.includes("state.campaignCompleted === true"));
 assert.ok(fn.includes('.select("id,display_name,zelda_player_game_state(state,updated_at)")'));
 assert.ok(!fn.includes("pin_hash, pin_salt, pin_iterations"));
});
test("travelers UI displays a vertical list and a read-only equipment showcase",()=>{
 const html=read("index.html"),js=read("js/account/travelers.js"),sync=read("js/account/account-sync.js");
 assert.ok(html.includes('data-settings-open="travelers"'));
 assert.ok(html.includes('id="ztSettingsTravelersDialog"'));
 assert.ok(js.includes("traveler-showcase"));
 assert.ok(js.includes("ΚΑΛΥΤΕΡΗ ΞΕΚΛΕΙΔΩΜΕΝΗ ΒΑΘΜΙΔΑ"));
 assert.ok(sync.includes('"zeldaListTravelers"'));
});
