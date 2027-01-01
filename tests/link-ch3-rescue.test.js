const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const root = path.resolve(__dirname, "..");
const read = (r) => fs.readFileSync(path.join(root, r), "utf8");
let autopilot, data;
function seedRandom(seed){let v=seed>>>0;return()=>{v=(v*1664525+1013904223)>>>0;return v/4294967296;};}
function addDays(d,n){const v=new Date(d+"T12:00:00Z");v.setUTCDate(v.getUTCDate()+n);return v.toISOString().slice(0,10);}
test.before(async()=>{
  autopilot=await import(pathToFileURL(path.join(root,"supabase/functions/zelda-account/link-autopilot.js")).href);
  data=autopilot.parseLinkGameData({storyText:read("story/a_link_to_the_past.txt"),
    questData:JSON.parse(read("data/runtime/quest_index_v2.json")),
    battleData:JSON.parse(read("data/runtime/battle_system_v1.json")),
    shopData:JSON.parse(read("data/runtime/shop_catalog_v1.json")),
    travelData:JSON.parse(read("data/runtime/travel_encounters_v1.json"))});
});
test("Link hurt at Lanmolas heals before boss instead of spiralling in chapter 3",()=>{
  // Reach chapter 3 legitimately, then reproduce the reported hurt state.
  let state=null; const random=seedRandom(555);
  for(let i=0;i<20;i++){const out=autopilot.runLinkAutopilotDay({state,data,today:addDays("2026-12-18",i),random});state=out.state;
    if(out.result.chapter===3&&out.result.section==="3.5")break;}
  assert.equal(state.chapter,3);
  state.battleState.hearts=2; state.battleState.maxHearts=Math.max(6,state.battleState.maxHearts);
  state.battleState.rupees=Math.max(500,state.battleState.rupees);
  delete state.activityApplied.storyAdvancedByDate["2027-01-02"];
  delete state.activityApplied.deathLostDays["2027-01-02"];
  const out=autopilot.runLinkAutopilotDay({state,data,today:"2027-01-02",random:seedRandom(7)});
  const prep=out.result.actions.join("\n");
  assert.match(prep,/Προετοιμασία για Lanmolas: καρδιές [5-9]\d*\//);
});
test("health exposes Link chapter/section without save contents",()=>{
  const edge=read("supabase/functions/zelda-account/index.ts");
  assert.match(edge,/20270101-battle-options-chronicle/);
  assert.match(edge,/story_advanced: linkResult\.storyAdvanced/);
  assert.match(edge,/death_lost_day: linkResult\.deathLostDay/);
  assert.match(read("sw.js"),/20270101-battle-options-chronicle/);
});
