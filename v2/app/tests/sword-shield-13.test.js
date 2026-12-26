const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = path.resolve(__dirname, "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
const readJson = (relative) => JSON.parse(read(relative));

function clientNormalizer() {
  const source = read("js/core/game-state.js");
  const start = source.indexOf("function zeldaReachedSwordShieldSection");
  const end = source.indexOf("function ensureZeldaSwordShieldForCurrentProgress", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  return new Function(source.slice(start, end) + "; return normalizeZeldaSwordShieldState;")();
}

const count = (values, wanted) => values.filter((value) => value === wanted).length;

test("before section 1.3 neither sword nor shield is owned or visible", () => {
  const normalize = clientNormalizer();
  for (const storySceneIndex of [0, 1]) {
    const state = normalize({
      schemaVersion: 12,
      chapter: 1,
      activeQuestIndex: 0,
      storySceneIndex,
      unlockedItems: ["Green Tunic", "Lamp", "Fighter's Shield", "Fighter's Sword", "Red Shield"],
      completedMissionSteps: storySceneIndex ? ["book_ch01_sec_01"] : [],
      completedChapters: [],
      completedStoryEvents: ["fighter_sword_obtained", "fighter_shield_obtained", "red_shield_obtained"],
    });
    assert.deepEqual(state.unlockedItems, ["Green Tunic", "Lamp"]);
    assert.deepEqual(state.completedStoryEvents, []);
  }
});

test("existing seemsfunny-style save at 1.3 with only shield gains sword exactly once", () => {
  const normalize = clientNormalizer();
  const existing = {
    schemaVersion: 12,
    chapter: 1,
    activeQuestIndex: 0,
    storySceneIndex: 2,
    unlockedItems: ["Green Tunic", "Lamp", "Fighter's Shield", "fighter_shield", "Fighter’s Shield"],
    completedMissionSteps: ["book_ch01_sec_01", "book_ch01_sec_02"],
    completedChapters: [],
    completedStoryEvents: ["fighter_shield_obtained"],
    battleState: { hearts: 1, maxHearts: 3, rupees: 87 },
  };
  const migrated = normalize(existing);
  assert.equal(count(migrated.unlockedItems, "Fighter's Sword"), 1);
  assert.equal(count(migrated.unlockedItems, "Fighter's Shield"), 1);
  assert.equal(count(migrated.completedStoryEvents, "fighter_sword_obtained"), 1);
  assert.equal(count(migrated.completedStoryEvents, "fighter_shield_obtained"), 1);
  assert.deepEqual(migrated.battleState, existing.battleState, "migration preserves the rest of the save");
  assert.deepEqual(normalize(migrated), migrated, "reload/cloud normalization is idempotent");
});

test("completed 1.2, later chapters, and upgrades keep both opening items", () => {
  const normalize = clientNormalizer();
  const afterChoice = normalize({
    chapter: 1, activeQuestIndex: 0, storySceneIndex: 1,
    completedMissionSteps: ["book_ch01_sec_02"], completedChapters: [],
    unlockedItems: ["Green Tunic"], completedStoryEvents: [],
  });
  assert.ok(afterChoice.unlockedItems.includes("Fighter's Sword"));
  assert.ok(afterChoice.unlockedItems.includes("Fighter's Shield"));

  const later = normalize({
    chapter: 5, activeQuestIndex: 4, storySceneIndex: 0,
    completedMissionSteps: [], completedChapters: [1, 2, 3, 4],
    unlockedItems: ["Green Tunic", "Master Sword", "Red Shield"],
    completedStoryEvents: ["master_sword_obtained", "red_shield_obtained"],
  });
  for (const item of ["Fighter's Sword", "Fighter's Shield", "Master Sword", "Red Shield"]) {
    assert.equal(count(later.unlockedItems, item), 1, item);
  }
});

test("client entry, inventory, battle, and shop all use the canonical guard", () => {
  const gameState = read("js/core/game-state.js");
  const story = read("js/core/story-engine.js");
  const inventory = read("js/inventory/quests-inventory.js");
  const shop = read("js/world/town-services.js");
  const travel = read("js/world/world-travel.js");
  assert.match(gameState, /if\(version>=12\)return normalizeZeldaSwordShieldState\(state\)/);
  assert.match(gameState, /return normalizeZeldaSwordShieldState\(next\)/);
  assert.match(story, /storySceneIndex=Math\.max\(0,Math\.min\(storySceneIndex,chapterScenes\.length-1\)\);\s*window\.ensureZeldaSwordShieldForCurrentProgress/);
  assert.match(story, /storySceneIndex\+\+;[\s\S]{0,220}window\.ensureZeldaSwordShieldForCurrentProgress/);
  assert.match(inventory, /function renderInventory\(\)\{\s*if\(!QUESTS\.length\)return;\s*window\.ensureZeldaSwordShieldForCurrentProgress/);
  assert.match(inventory, /fightersshield.*ensureZeldaSwordShieldForCurrentProgress/s);
  assert.match(shop, /function canBuy\(ware,shop\)\{\s*window\.ensureZeldaSwordShieldForCurrentProgress/);
  assert.match(travel, /function calculateEncounterChance\(pending,selectedItems\)\{\s*window\.ensureZeldaSwordShieldForCurrentProgress/);
});

test("link gets sword and shield on entering 1.3 and existing saves migrate", async () => {
  const autopilot = await import(pathToFileURL(path.join(root, "supabase/functions/zelda-account/link-autopilot.js")).href);
  const data = autopilot.parseLinkGameData({
    storyText: read("story/a_link_to_the_past.txt"),
    questData: readJson("data/runtime/quest_index_v2.json"),
    battleData: readJson("data/runtime/battle_system_v1.json"),
    shopData: readJson("data/runtime/shop_catalog_v1.json"),
    travelData: readJson("data/runtime/travel_encounters_v1.json"),
  });
  const random = () => 0.99;

  const day1 = autopilot.runLinkAutopilotDay({ state: null, data, today: "2026-12-18", random });
  assert.equal(day1.state.storySceneIndex, 1, "day 1 reaches 1.2");
  assert.equal(day1.state.unlockedItems.includes("Fighter's Sword"), false);
  assert.equal(day1.state.unlockedItems.includes("Fighter's Shield"), false);

  const day2 = autopilot.runLinkAutopilotDay({ state: day1.state, data, today: "2026-12-19", random });
  assert.equal(day2.state.storySceneIndex, 2, "day 2 reaches 1.3");
  assert.equal(count(day2.state.unlockedItems, "Fighter's Sword"), 1);
  assert.equal(count(day2.state.unlockedItems, "Fighter's Shield"), 1);
  assert.ok(day2.result.actions.some((action) => /θείος.*Fighter's Sword.*Fighter's Shield/.test(action)));

  const day3 = autopilot.runLinkAutopilotDay({ state: day2.state, data, today: "2026-12-20", random });
  assert.equal(count(day3.state.unlockedItems, "Fighter's Sword"), 1, "completing 1.3 does not duplicate sword");
  assert.equal(count(day3.state.unlockedItems, "Fighter's Shield"), 1, "completing 1.3 does not duplicate shield");

  const existing = JSON.parse(JSON.stringify(day2.state));
  existing.unlockedItems = existing.unlockedItems.filter((item) => item !== "Fighter's Sword");
  existing.completedStoryEvents = existing.completedStoryEvents.filter((eventId) => eventId !== "fighter_sword_obtained");
  existing.activityApplied.deathLostDays["2026-12-21"] = true;
  const migrated = autopilot.runLinkAutopilotDay({ state: existing, data, today: "2026-12-21", random });
  assert.equal(count(migrated.state.unlockedItems, "Fighter's Sword"), 1);
  assert.equal(count(migrated.state.unlockedItems, "Fighter's Shield"), 1);

  const early = JSON.parse(JSON.stringify(day1.state));
  early.unlockedItems.push("Fighter's Shield", "Fighter's Sword");
  early.completedStoryEvents.push("fighter_shield_obtained", "fighter_sword_obtained");
  early.activityApplied.deathLostDays["2026-12-19"] = true;
  const cleaned = autopilot.runLinkAutopilotDay({ state: early, data, today: "2026-12-19", random });
  assert.equal(cleaned.state.unlockedItems.includes("Fighter's Sword"), false);
  assert.equal(cleaned.state.unlockedItems.includes("Fighter's Shield"), false);
});
