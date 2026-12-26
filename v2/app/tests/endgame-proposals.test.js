const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const root = path.resolve(__dirname, "..");
const read = (r) => fs.readFileSync(path.join(root, r), "utf8");
const readJson = (r) => JSON.parse(read(r));
let autopilot, data;
test.before(async () => {
  autopilot = await import(pathToFileURL(path.join(root, "supabase/functions/zelda-account/link-autopilot.js")).href);
  data = autopilot.parseLinkGameData({
    storyText: read("story/a_link_to_the_past.txt"),
    questData: readJson("data/runtime/quest_index_v2.json"),
    battleData: readJson("data/runtime/battle_system_v1.json"),
    shopData: readJson("data/runtime/shop_catalog_v1.json"),
    travelData: readJson("data/runtime/travel_encounters_v1.json"),
  });
});
function completedState() {
  const first = autopilot.runLinkAutopilotDay({ state: null, data, today: "2026-12-18", random: () => 0.5 });
  const state = first.state;
  state.campaignCompleted = true;
  state.completedStoryEvents.push("triforce_reached");
  state.completedChapters = [1,2,3,4,5,6,7,8,9,10,11,12,13,14];
  state.chapter = 14; state.activeQuestIndex = 13;
  Object.assign(state.battleState, { hearts: 5, maxHearts: 20, rupees: 999, bombs: 45, maxBombs: 50, arrows: 65, maxArrows: 70, bottles: 4 });
  if (!state.unlockedItems.includes("Bow")) state.unlockedItems.push("Bow");
  if (!state.unlockedItems.includes("Red Mail")) state.unlockedItems.push("Red Mail");
  return state;
}
test("post-Triforce Link roams daily at max, expansion-ready, no story advance", () => {
  const state = completedState();
  const sceneBefore = state.storySceneIndex;
  const day1 = autopilot.runLinkAutopilotDay({ state, data, today: "2026-12-20", random: () => 0.5 });
  assert.equal(day1.state.endgameState.mode, "free_roam");
  assert.equal(day1.state.endgameState.expansionReady, true);
  assert.equal(day1.state.endgameState.expansionId, "post_triforce");
  assert.equal(day1.state.endgameState.roamDays, 1);
  assert.equal(day1.state.endgameState.lastRoamDate, "2026-12-20");
  assert.ok(day1.state.endgameState.lastRoute.length >= 1);
  assert.equal(day1.state.worldTravelState.isFreeRoam, true);
  assert.equal(day1.state.battleState.hearts, 20);
  assert.equal(day1.state.storySceneIndex, sceneBefore);
  assert.ok(day1.state.unlockedItems.includes("Red Mail"), "inventory preserved for expansion");
  assert.ok(day1.result.actions.some((a) => /Βόλτα μετά το Triforce/.test(a)));
  // Same-day rerun: no second roam.
  const again = autopilot.runLinkAutopilotDay({ state: day1.state, data, today: "2026-12-20", random: () => 0.5 });
  assert.equal(again.state.endgameState.roamDays, 1);
  // Next day roams again.
  const day2 = autopilot.runLinkAutopilotDay({ state: again.state, data, today: "2026-12-21", random: () => 0.5 });
  assert.equal(day2.state.endgameState.roamDays, 2);
  assert.equal(day2.result.endgame.expansionReady, true);
});
test("cap purchases charge only what fits (client and autopilot)", () => {
  const town = read("js/world/town-services.js");
  assert.match(town, /function warePrice\(ware\)/);
  assert.match(town, /Math\.ceil\(Number\(ware\.price\)\*fit\/pack\)/);
  const bot = read("supabase/functions/zelda-account/link-autopilot.js");
  assert.match(bot, /warePrice\(ware\)/);
  assert.match(bot, /Math\.ceil\(int\(ware\.price\) \* fit \/ pack\)/);
});
test("shop purchase confirmation is style01, never native confirm", () => {
  const town = read("js/world/town-services.js");
  assert.match(town, /window\.askZeldaConfirm/);
  assert.doesNotMatch(town, /[^.]confirm\(/);
});
test("Flippers stay canonical 500 Rupees with reserve protection", () => {
  assert.match(read("js/core/story-engine.js"), /rupee_cost:500/);
  assert.match(read("supabase/functions/zelda-account/link-autopilot.js"), /reserve = Math\.max\(reserve, 500\)/);
});
