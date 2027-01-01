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
let scenes;
let sceneIndex;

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
  scenes = [...data.scenesByChapter.entries()].sort((a, b) => a[0] - b[0])
    .flatMap(([chapter, chapterScenes]) => chapterScenes.map((scene) => ({ ...scene, chapter })));
  sceneIndex = new Map(scenes.map((scene, index) => [scene.id, index]));
});

test("linkfast step-by-step: 71 sections, choices, bosses, items, quests, battles", () => {
  assert.equal(scenes.length, 71);
  const bossOrder = ["ball_chain_trooper", "armos_knights", "lanmolas", "moldorm", "agahnim_1",
    "helmasaur_king", "arrghus", "mothula", "blind", "kholdstare", "vitreous", "trinexx", "agahnim_2", "ganon"];
  for (const seed of [1, 999, 20261227]) {
    let state = null;
    let result = null;
    const random = seedRandom(seed);
    let previousCompleted = new Set();
    let previousHistory = 0;
    let rerunChecked = false;
    for (let day = 0; day < autopilot.LINKFAST_MAX_SIMULATED_DAYS; day++) {
      const date = addDays("2027-01-01", day);
      const run = autopilot.runLinkfastAutopilotDay({ state, data, today: date, random });
      state = run.state;
      result = run.result;
      const battle = state.battleState;
      const completed = state.completedMissionSteps.filter((id) => sceneIndex.has(id));
      const newCompleted = completed.filter((id) => !previousCompleted.has(id));

      // Steps: exactly 5,000 story + 2,000 bonus + 5,000 exploration.
      assert.equal(result.steps, 12000, `seed ${seed} day ${day + 1}`);
      assert.equal(state.dailyAdventureState[date].earnedSteps, 12000);
      assert.equal(state.dailyAdventureState[date].goalSteps, 5000);
      assert.ok(state.dailyAdventureState[date].extraStepMilestones.includes(2000));
      assert.deepEqual(result.errors, [], `seed ${seed} day ${day + 1}`);

      // At most one new story section per day, always contiguous.
      assert.ok(newCompleted.length <= 1, `seed ${seed} day ${day + 1} completed ${newCompleted}`);
      completed.forEach((id, index) => assert.equal(sceneIndex.get(id), index, `contiguous ${id}`));
      previousCompleted = new Set(completed);

      // Choices only for reached sections; boss choices only after victory.
      for (const sceneId of Object.keys(state.storyChoiceSelections)) {
        const scene = scenes[sceneIndex.get(sceneId)];
        assert.ok(scene, `choice for known scene ${sceneId}`);
        assert.ok(sceneIndex.get(sceneId) <= completed.length, `choice not ahead ${sceneId}`);
        if (scene.boss_ids.length && completed.includes(sceneId)) {
          for (const bossId of scene.boss_ids) assert.ok(battle.defeatedBosses.includes(bossId), `${bossId} before ${sceneId} choice`);
        }
      }

      // Story detours never complete before their own section.
      const reachedIndex = Math.max(completed.length - 1,
        scenes.findIndex((scene) => scene.section === result.section));
      for (const id of state.completedMissionSteps) {
        const detour = /^story_sidequest_(\d+)_(\d+)_\d+$/.exec(id);
        if (!detour) continue;
        const detourScene = scenes.find((scene) => scene.section === `${Number(detour[1])}.${Number(detour[2])}`);
        assert.ok(detourScene && sceneIndex.get(detourScene.id) <= reachedIndex + 1,
          `detour ${id} not before ${detourScene?.section} (seed ${seed} day ${day + 1}, at ${result.section})`);
      }

      // Canonical holds: Boots not before Eastern Palace done / chapter 3,
      // Mirror not before 4.1 done.
      if (state.unlockedItems.includes("Pegasus Boots")) {
        assert.ok(completed.includes("book_ch02_sec_05") || state.chapter >= 3,
          `Boots early seed ${seed} day ${day + 1} at ${result.section}`);
      }
      if (state.unlockedItems.includes("Magic Mirror")) {
        assert.ok(completed.includes("book_ch04_sec_01") || state.chapter > 4 ||
          (state.chapter === 4 && state.storySceneIndex >= 1),
          `Mirror early seed ${seed} day ${day + 1} at ${result.section}`);
      }
      if (battle.goldenBees > 0) assert.ok(battle.bottles >= 1, "Golden Bee needs a canonical bottle");

      // No duplicate items/rewards; hearts, bottles, fairies, consumables sane.
      assert.equal(new Set(state.unlockedItems).size, state.unlockedItems.length, "duplicate items");
      assert.ok(battle.hearts >= 1 && battle.hearts <= battle.maxHearts && battle.maxHearts <= 20);
      assert.ok(battle.bottles >= 0 && battle.bottles <= 4);
      const filled = battle.fairies + battle.bees + battle.goldenBees +
        Object.values(battle.potions).reduce((sum, value) => sum + value, 0);
      assert.ok(filled <= battle.bottles, `filled bottles ${filled} > ${battle.bottles}`);
      assert.ok(battle.rupees >= 0 && battle.bombs >= 0 && battle.bombs <= battle.maxBombs);
      assert.ok(battle.arrows >= 0 && battle.arrows <= battle.maxArrows);
      assert.ok(battle.magicPower >= 0 && battle.magicPower <= battle.maxMagic);
      for (const purchase of result.purchases) assert.match(purchase, /\(\d+ Rupees\)/);

      // Regional side quests: unique completions, exploration ledger capped.
      const regional = state.completedOptionalSteps.filter((id) => id.startsWith("regional:"));
      assert.equal(new Set(regional).size, regional.length, "regional reward once");
      assert.ok((state.sideQuestProgressById["regionalcredit:" + date] || 0) <= 5000);

      // Road enemies owed at full exploration; battle hearts rule in history.
      assert.equal(state.gameModeActivity.target, 20);
      const history = state.worldTravelState.encounterHistory;
      for (const entry of history.slice(previousHistory)) {
        if (entry.action !== "fight") continue;
        if (entry.result === "loss") {
          assert.equal(entry.damage, 1, `exactly one heart lost ${JSON.stringify(entry)}`);
          assert.ok(entry.heartsAfter === entry.heartsBefore - 1 ||
            (entry.wentHome && entry.heartsAfter <= 1), `loss hearts ${JSON.stringify(entry)}`);
        } else {
          assert.ok(entry.heartsAfter >= entry.heartsBefore, `victory costs no permanent heart ${JSON.stringify(entry)}`);
        }
        const used = entry.usedQuantities || { arrow: 0, bomb: 0 };
        const selected = entry.selectedQuantities || used;
        assert.ok(used.arrow <= selected.arrow && used.bomb <= selected.bomb, "only thrown consumables consumed");
      }
      previousHistory = history.length;

      // Same-day rerun never advances another section or duplicates rewards.
      if (day === 9 && !rerunChecked) {
        rerunChecked = true;
        const beforeCompleted = [...state.completedMissionSteps];
        const beforeRegional = state.completedOptionalSteps.filter((id) => id.startsWith("regional:"));
        const rerun = autopilot.runLinkfastAutopilotDay({
          state: JSON.parse(JSON.stringify(state)), data, today: date, random: seedRandom(5),
        });
        assert.deepEqual(rerun.state.completedMissionSteps.filter((id) => sceneIndex.has(id)),
          beforeCompleted.filter((id) => sceneIndex.has(id)));
        assert.deepEqual(rerun.state.completedOptionalSteps.filter((id) => id.startsWith("regional:")), beforeRegional);
        assert.equal(new Set(rerun.state.unlockedItems).size, rerun.state.unlockedItems.length);
      }

      if (result.campaignCompleted) break;
    }
    assert.equal(result.campaignCompleted, true, `seed ${seed} completes`);
    assert.equal(result.section, "14.5");
    assert.equal(state.completedMissionSteps.filter((id) => sceneIndex.has(id)).length, 71);
    assert.equal(Object.keys(state.storyChoiceSelections).length, 70);
    assert.ok(!state.storyChoiceSelections.book_ch14_sec_05, "14.5 has no choices");
    assert.deepEqual(state.battleState.defeatedBosses, bossOrder);
    assert.deepEqual(state.completedChapters, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    assert.ok(state.completedOptionalSteps.some((id) => id.startsWith("regional:")), "regional quests completed");
    assert.equal(state.stateOwnerPlayerId, autopilot.LINKFAST_PLAYER_ID);
  }
});

test("autopilot battle rounds mirror client sequential consumption", () => {
  const weapons = ["boomerang", "arrow", "arrow", "bomb", "magic", "bee", "goldenbee"];
  const won = autopilot.planBattleRounds({
    won: true, chance: 95, hearts: 10, maxHearts: 10, enemyPower: 2, weapons,
    redPotions: 1, bluePotions: 1, greenPotions: 1, fairies: 1, magicPower: 100,
    random: seedRandom(42),
  });
  assert.deepEqual(won.thrown, weapons.slice(0, won.thrown.length), "thrown is a prefix of selected order");
  assert.ok(won.fairiesUsed <= 1 && won.potionsUsed.red <= 1 && won.potionsUsed.blue <= 1);
  const lost = autopilot.planBattleRounds({
    won: false, chance: 40, hearts: 3, maxHearts: 10, enemyPower: 3, weapons: ["arrow"],
    redPotions: 0, bluePotions: 0, greenPotions: 0, fairies: 0, magicPower: 100,
    random: seedRandom(7),
  });
  assert.equal(lost.endHearts, 0);
  assert.deepEqual(lost.thrown, ["arrow"]);
});

test("all 14 boss videos exist for the audited boss order", () => {
  const engine = read("js/core/story-engine.js");
  const slugs = ["ball-chain-trooper", "armos-knights", "lanmolas", "moldorm", "agahnim-1",
    "helmasaur-king", "arrghus", "mothula", "blind", "kholdstare", "vitreous", "trinexx", "agahnim-2", "ganon"];
  for (const slug of slugs) {
    assert.ok(engine.includes(`"${slug}"`), slug + " mapped");
    for (const part of ["", "-2"]) {
      const file = path.join(root, `assets/boss-${slug}-video${part}.txt`);
      assert.ok(fs.existsSync(file) && fs.statSync(file).size > 100000, file);
    }
  }
});

test("linkfast audit cache and guide stay in sync", () => {
  for (const file of ["index.html", "sw.js", "supabase/functions/zelda-account/index.ts"]) {
    assert.match(read(file), /20270101-battle-options-chronicle/, file);
  }
  const guide = read("docs/HOW_TO.md");
  assert.match(guide, /regional side quests/);
  assert.match(guide, /ακριβώς 1 καρδιά/);
  assert.doesNotMatch(guide, /Admin panel του seemsfunny/);
});
