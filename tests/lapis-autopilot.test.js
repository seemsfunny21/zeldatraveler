const test=require("node:test");const assert=require("node:assert/strict");const fs=require("node:fs");const path=require("node:path");const {pathToFileURL}=require("node:url");
const root=process.cwd();const read=f=>fs.readFileSync(path.join(root,f),"utf8");
let autopilot,data;
test.before(async()=>{autopilot=await import(pathToFileURL(path.join(root,"supabase/functions/zelda-account/link-autopilot.js")).href);
 data=autopilot.parseLinkGameData({storyText:read("story/a_link_to_the_past.txt"),questData:JSON.parse(read("data/runtime/quest_index_v2.json")),battleData:JSON.parse(read("data/runtime/battle_system_v1.json")),shopData:JSON.parse(read("data/runtime/shop_catalog_v1.json")),travelData:JSON.parse(read("data/runtime/travel_encounters_v1.json"))});});
test("Lapis is a visible 12,000-step autopilot, one section per day",()=>{
 assert.equal(autopilot.LAPIS_DAILY_STEPS,12000);assert.notEqual(autopilot.LAPIS_PLAYER_ID,autopilot.LINK_PLAYER_ID);
 assert.throws(()=>autopilot.runLapisAutopilotDay({state:null,data,today:"2026-12-31",playerId:autopilot.LINK_PLAYER_ID,random:()=>0.5}),/restricted to Lapis/);
 const day1=autopilot.runLapisAutopilotDay({state:null,data,today:"2026-12-31",random:()=>0.5});
 assert.match(day1.result.summary,/^Lapis 2026-12-31: 12\.000 βήματα/);
 assert.equal(day1.state.stateOwnerPlayerId,autopilot.LAPIS_PLAYER_ID);
 const again=autopilot.runLapisAutopilotDay({state:day1.state,data,today:"2026-12-31",random:()=>0.5});
 assert.equal(again.result.section,day1.result.section);
 const day2=autopilot.runLapisAutopilotDay({state:again.state,data,today:"2027-01-01",random:()=>0.5});
 assert.notEqual(day2.result.section,day1.result.section);
});
test("Lapis server: visible account, PIN only from server secret, hourly cron",()=>{
 const edge=read("supabase/functions/zelda-account/index.ts");const mig=read("supabase/migrations/20261231000100_lapis_autopilot.sql");
 assert.match(edge,/zeldaCronLapisDaily/);assert.match(edge,/Deno\.env\.get\("LAPIS_PIN"\)/);assert.match(edge,/deriveCredential\(pin, salt, iterations\)/);
 assert.doesNotMatch(edge,/LAPIS_PIN[^\n]*reply|reply\([^)]*pin/);
 assert.match(mig,/'Lapis', 'lapis'/);assert.match(mig,/active[\s\S]*true/);assert.match(mig,/12000, 'lapis_autopilot'/);
 assert.match(mig,/zelda-lapis-autopilot-hourly/);assert.match(mig,/'17 \* \* \* \*'/);
 assert.match(read("docs/HOW_TO.md"),/\*\*Lapis\*\*/);
});
