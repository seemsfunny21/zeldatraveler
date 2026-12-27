const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = path.resolve(__dirname, "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
const readJson = (relative) => JSON.parse(read(relative));
let autopilot;
let data;
let seeded;

function seedRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
function addDays(date, days) {
  const value = new Date(date + "T12:00:00Z");
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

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

test("autopilot is restricted to the link player and mirrors link daily rules", () => {
  assert.equal([...data.scenesByChapter.values()].flat().length, 71);
  assert.equal(data.quests.length, 14);
  assert.equal(autopilot.LINK_DAILY_STEPS, 20000);
  assert.throws(() => autopilot.runLinkAutopilotDay({
    state: null, data, today: "2026-12-18", playerId: "someone-else", random: () => 0,
  }), /restricted to link/);
  const { state, result } = autopilot.runLinkAutopilotDay({
    state: null, data, today: "2026-12-18", random: seedRandom(7),
  });
  assert.equal(result.steps, 20000);
  assert.equal(result.difficulty, "Σίγουρη ήττα");
  assert.equal(state.gameModeState.mode, "hardcore");
  assert.equal(state.activityApplied.storyAdvancedByDate["2026-12-18"], true);
  assert.equal(state.chapter, 1);
  assert.equal(state.storySceneIndex, 1);
  assert.ok(state.unlockedItems.includes("Lamp"));
  assert.ok(result.actions.length >= 5);
  assert.ok(state.dailyAdventureState["2026-12-18"].extraStepMilestones.includes(2000));
  assert.equal(state.dailyAdventureState["2026-12-18"].darkPathStatus, "resolved");
});

test("Link recovery credits are spent only after a battle when a heart is missing", () => {
  const source = read("supabase/functions/zelda-account/link-autopilot.js");
  const prepareStart = source.indexOf("  prepareDailyBonus() {");
  const schedulerStart = source.indexOf("  recoverLinkHeartBetweenBattles() {");
  const recoveryStart = source.indexOf("  recoverLinkHeartBetweenBattles() {");
  const schedulerEnd = source.indexOf("  bossItemDefs() {", schedulerStart);
  assert.ok(prepareStart >= 0 && schedulerStart > prepareStart && schedulerEnd > schedulerStart);
  const preparation = source.slice(prepareStart, schedulerStart);
  const recovery = source.slice(recoveryStart, schedulerEnd);
  assert.doesNotMatch(preparation, /processedHearts|heartRecoveryByDate\[this\.today\]\s*=/);
  assert.match(recovery, /if \(battle\.hearts >= battle\.maxHearts\) return false/);
  assert.match(recovery, /Math\.min\(4, available\)/);
  assert.match(recovery, /battle\.hearts = Math\.min\(battle\.maxHearts, battle\.hearts \+ 1\)/);
  assert.match(recovery, /heartRecoveryByDate\[this\.today\] = used \+ 1/);
  assert.match(recovery, /this\.recoverLinkHeartBetweenBattles\(\)/);
  assert.equal(autopilot.LINK_DAILY_STEPS, 20000);
});

test("same-day rerun does not advance a second section or duplicate rewards", () => {
  const first = autopilot.runLinkAutopilotDay({
    state: null, data, today: "2026-12-18", random: seedRandom(11),
  });
  const before = JSON.stringify(first.state);
  const second = autopilot.runLinkAutopilotDay({
    state: JSON.parse(before), data, today: "2026-12-18", random: seedRandom(12),
  });
  assert.equal(second.state.storySceneIndex, first.state.storySceneIndex);
  assert.equal(second.state.activityApplied.storyAdvancedByDate["2026-12-18"], true);
  assert.equal(second.state.unlockedItems.filter((item) => item === "Lamp").length, 1);
  assert.equal(second.state.dailyAdventureState["2026-12-18"].darkPathStatus, "resolved");
});

test("seeded long simulation keeps one section per day and canonical state valid", () => {
  let state = null;
  let date = "2026-12-18";
  const random = seedRandom(20261218);
  let previousSections = new Set();
  for (let day = 0; day < 110; day++) {
    const run = autopilot.runLinkAutopilotDay({ state, data, today: date, random });
    state = run.state;
    const advanced = Object.entries(state.activityApplied.storyAdvancedByDate)
      .filter(([, value]) => value === true).map(([entryDate]) => entryDate);
    assert.equal(new Set(advanced).size, advanced.length);
    assert.ok(state.storySceneIndex >= 0 && state.storySceneIndex <= 10);
    assert.ok(state.battleState.hearts >= 1 && state.battleState.hearts <= state.battleState.maxHearts);
    assert.ok(state.battleState.rupees >= 0);
    assert.ok(state.battleState.bottles <= 4);
    assert.ok(state.battleState.fairies <= state.battleState.bottles);
    if (state.campaignCompleted) break;
    date = addDays(date, 1);
    previousSections = new Set(state.completedMissionSteps);
  }
  assert.ok(previousSections.size > 20, "bot should make substantial canonical progress");
  assert.ok(JSON.stringify(state).length < 120000, "state must remain under server save limit");
});

test("athens date helper returns an ISO calendar date", () => {
  assert.match(autopilot.athensDate(new Date("2026-12-18T22:30:00Z")), /^\d{4}-\d{2}-\d{2}$/);
});

test("server cron is link-only, idempotent, and visibly logged", () => {
  const edge = read("supabase/functions/zelda-account/index.ts");
  const migration = read("supabase/migrations/20261218000100_link_autopilot.sql");
  const config = read("supabase/config.toml");
  const html = read("index.html");
  const travelers = read("js/account/travelers.js");
  const css = read("css/theme/style-01-system.css");
  assert.match(edge, /zeldaCronLinkDaily/);
  assert.match(edge, /Object\.keys\(body\)\.some\(\(key\) => key !== "action"\)/);
  assert.match(edge, /ZELDA_CRON_SECRET/);
  assert.match(edge, /normalized_name !== "link"/);
  assert.match(edge, /zelda_link_autopilot_claim/);
  assert.match(edge, /zelda_link_autopilot_commit/);
  assert.match(edge, /linkAutopilot/);
  assert.match(migration, /unique \(job_name, run_date, player_id\)/);
  assert.match(migration, /normalized_name = 'link'/);
  assert.match(migration, /already_done/);
  assert.match(migration, /version_conflict/);
  assert.match(migration, /20000, 'link_autopilot'/);
  assert.match(migration, /vault\.decrypted_secrets where name = 'zelda_cron_secret'/);
  assert.match(migration, /'7 \* \* \* \*'/);
  assert.doesNotMatch(migration, /service_role_key|sb_publishable_|ZELDA_CRON_SECRET\s*=/i);
  assert.match(config, /verify_jwt = false/);
  assert.match(html, /id="linkAutopilotLog"/);
  assert.doesNotMatch(travelers, /renderAutopilot\(data\.linkAutopilot/); assert.match(travelers, /zeldaAdminLinkLog/); assert.match(edge, /zeldaAdminLinkLog/); assert.match(edge, /normalizedName.*seemsfunny/);
  assert.match(css, /\.link-autopilot-log\{/);
});

test("canonical purple chest and chapter 1 gates are reachable without sequence breaks", () => {
  const questData = readJson("data/runtime/quest_index_v2.json");
  const chapterOne = questData.main_quests.find((quest) => quest.chapter === 1).missions;
  const byId = (id) => chapterOne.find((mission) => mission.id === id);
  assert.deepEqual(byId("ch01_step_12").requires_items, ["Bombs"]);
  assert.deepEqual(byId("ch01_step_13").requires_items, ["Bombs"]);
  assert.equal(byId("ch01_step_14").rupee_cost, 100);
  assert.deepEqual(byId("ch01_step_15").requires_items, ["Bottle"]);
  assert.deepEqual(byId("ch01_step_16").requires_items, ["Bombs", "Pegasus Boots"]);
  assert.deepEqual(byId("ch01_step_17").requires_items, ["Mushroom"]);
  const inventory = read("js/inventory/quests-inventory.js");
  assert.match(inventory, /!item\.reward&&!\(Array\.isArray\(item\.completes_checklist_ids\)&&item\.completes_checklist_ids\.length\)/);
});

test("two-bottle mission grants the missing bottle once when the other was already found", () => {
  const inventory = read("js/inventory/quests-inventory.js");
  assert.match(inventory, /alreadyRewarded=new Map\(\)/);
  assert.match(inventory, /alreadyRewarded\.set\(base,count-1\)/);
});

test("daily movement log is structured, visible, exportable, and secret-free", () => {
  const { result } = autopilot.runLinkAutopilotDay({
    state: null, data, today: "2026-12-18", random: seedRandom(7),
  });
  assert.ok(Array.isArray(result.logEntries));
  assert.ok(result.logEntries.length >= result.actions.length - 1);
  assert.ok(result.logEntries.every((entry, index) => entry.seq === index + 1 && entry.date === "2026-12-18" && entry.message));
  assert.ok(result.logEntries.some((entry) => ["choice", "story"].includes(entry.category)));
  assert.ok(result.logEntries.some((entry) => ["bonus", "side_quest", "item", "battle"].includes(entry.category)));
  assert.ok(Array.isArray(result.errors));
  const serialized = JSON.stringify(result);
  assert.doesNotMatch(serialized, /cron.?secret|service.?role|publishable|playerToken|pin_hash|token_hash/i);
  const edge = read("supabase/functions/zelda-account/index.ts");
  const travelers = read("js/account/travelers.js");
  assert.match(edge, /errorCode:/);
  assert.match(edge, /logEntries:/);
  assert.match(travelers, /ΛΗΨΗ LOG/);
  assert.match(travelers, /ΑΝΤΙΓΡΑΦΗ LOG/);
  assert.match(travelers, /link-autopilot-/);
  assert.doesNotMatch(travelers, /cron.?secret|service.?role|publishable|playerToken/i);
});

test("checklist duplicates cannot bypass canonical chapter gates", () => {
  const questData = readJson("data/runtime/quest_index_v2.json");
  const checklist = questData.optional_checklist.flatMap((group) => group.items);
  const byId = (id) => checklist.find((item) => item.id === id);
  assert.equal(byId("item_flippers").min_chapter, 7);
  assert.equal(byId("item_ice_rod").min_chapter, 11);
  assert.equal(byId("item_shovel").min_chapter, 7);
  assert.equal(byId("quest_flute_boy").min_chapter, 7);
  assert.equal(byId("medallion_ether").min_chapter, 11);
  assert.equal(byId("medallion_quake").min_chapter, 12);
  assert.deepEqual(byId("item_bug_net").requires_items, ["Bottle"]);
  assert.match(read("js/inventory/quests-inventory.js"), /item\.min_chapter/);
  assert.match(read("supabase/functions/zelda-account/link-autopilot.js"), /int\(item\.min_chapter\) > this\.currentChapter\(\)/);
});

test("stuck pending detour at 2.5 rescues itself and Link advances (no manual run)", () => {
  // Reach 2.5 through normal daily play, then reproduce the stuck save:
  // Armos defeated, detour choice pending, Boots already owned and the
  // detour side quest already completed, so it can never run again.
  let state = null;
  const random = seedRandom(7);
  for (let day = 0; day < 30; day++) {
    const out = autopilot.runLinkAutopilotDay({ state, data, today: addDays("2026-12-18", day), random });
    state = out.state;
    if (out.result.section === "2.5") { state.__stuckDay = day; break; }
  }
  assert.equal(state.chapter, 2);
  const sceneId = "book_ch02_sec_05";
  state.battleState.defeatedBosses = [...new Set([...(state.battleState.defeatedBosses || []), "armos_knights"])];
  if (!state.unlockedItems.includes("Pegasus Boots")) state.unlockedItems.push("Pegasus Boots");
  if (!state.unlockedItems.includes("Bow")) state.unlockedItems.push("Bow");
  state.completedMissionSteps = [...new Set([...state.completedMissionSteps, "story_sidequest_2_5_2"])];
  state.storyChoiceSelections[sceneId] = "2:pending:2026-12-20";
  state.storySceneSteps = 5000;
  delete state.activityApplied.storyAdvancedByDate[addDays("2026-12-18", state.__stuckDay + 1)];
  delete state.activityApplied.deathLostDays[addDays("2026-12-18", state.__stuckDay + 1)];
  const stuckDay = state.__stuckDay; delete state.__stuckDay;
  const out = autopilot.runLinkAutopilotDay({
    state, data, today: addDays("2026-12-18", stuckDay + 1), random: seedRandom(99),
  });
  assert.equal(out.result.chapter, 3, "Link leaves chapter 2 instead of staying stuck at 2.5");
  assert.equal(out.result.section, "3.1");
  assert.ok(!String(out.state.storyChoiceSelections[sceneId]).includes(":pending"));
});

test("missing Bow after completed 2.4 is restored so Armos cannot block Link forever", () => {
  let state = null;
  const random = seedRandom(7);
  for (let day = 0; day < 30; day++) {
    const out = autopilot.runLinkAutopilotDay({ state, data, today: addDays("2026-12-18", day), random });
    state = out.state;
    if (out.result.section === "2.5") break;
  }
  state.unlockedItems = state.unlockedItems.filter((item) => item !== "Bow");
  state.storySceneSteps = 5000;
  const out = autopilot.runLinkAutopilotDay({ state, data, today: "2027-01-20", random: () => 0 });
  assert.ok(out.state.unlockedItems.includes("Bow"), "canonical Bow restored from completed 2.4");
  assert.ok(out.result.battles.some((entry) => entry.startsWith("Armos Knights")), "boss fight actually starts");
});
