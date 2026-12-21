const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

function bootModes(seed) {
  const values = new Map(Object.entries(seed || {}));
  const localStorage = {
    getItem: key => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
  const readStoredObject = key => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch (_) { return {}; }
  };
  const document = { getElementById: () => null, querySelectorAll: () => [], readyState: "complete", visibilityState: "visible" };
  const window = { dispatchEvent: () => {}, addEventListener: () => {}, setInterval: () => 0 };
  const context = { window, document, localStorage, readStoredObject, Intl, Date, Math, console,
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    setInterval: () => 0 };
  window.window = window;
  vm.runInNewContext(read("js/features/game-modes.js"), context, { filename: "game-modes.js" });
  return { api: window.ZeldaGameModes, values };
}
const at = iso => new Date(iso);

test("locked day math: 5,000 story + 2,000 bonus + 5,000 exploration, counted capped at 12,000", () => {
  const { api } = bootModes();
  const table = [
    // total, counted, story, bonus, exploration
    [0, 0, 0, 0, 0],
    [4999, 4999, 4999, 0, 0],
    [5000, 5000, 5000, 0, 0],
    [5500, 5500, 5000, 500, 0],
    [7000, 7000, 5000, 2000, 0],
    [9500, 9500, 5000, 2000, 2500],
    [12000, 12000, 5000, 2000, 5000],
    [20000, 12000, 5000, 2000, 5000],
    [93599, 12000, 5000, 2000, 5000]
  ];
  for (const [total, counted, story, bonus, exploration] of table) {
    const flow = api.flowAllocation(total);
    assert.deepEqual(
      [flow.counted, flow.story, flow.bonus, flow.exploration],
      [counted, story, bonus, exploration], `total ${total}`);
    assert.equal(flow.story + flow.bonus + flow.exploration, flow.counted,
      "no step counted twice, none lost below the cap");
    assert.equal(flow.goal, 5000, "story goal fixed, never adaptive");
  }
  assert.equal(api.DAILY_COUNTED_CAP, 12000);
  assert.equal(71 * api.DAILY_COUNTED_CAP, 852000, "adventure is 71 sections x 12,000");
});

test("owed battles come from exploration steps only, caps 2/4/9/20 at 5,000 exploration", () => {
  const { api } = bootModes();
  assert.equal(api.battleTarget("story", 5000), 2);
  assert.equal(api.battleTarget("adventure", 5000), 4);
  assert.equal(api.battleTarget("excitement", 5000), 9);
  assert.equal(api.battleTarget("hardcore", 5000), 20);
  assert.equal(api.battleTarget("hardcore", 99999), 20, "exploration above the cap owes nothing extra");
  assert.equal(api.battleTarget("hardcore", 0), 0);
  assert.equal(api.battleTarget("story", 2499), 0);
  assert.equal(api.battleTarget("story", 2500), 1);
  assert.equal(api.battleTarget("adventure", 1250), 1);
  assert.equal(api.battleTarget("excitement", 555), 0);
  assert.equal(api.battleTarget("excitement", 556), 1);
  assert.equal(api.battleTarget("hardcore", 250), 1);
  assert.equal(api.battleTarget("hardcore", 4999), 19);
  // A huge day that never reaches exploration owes no battle.
  assert.equal(api.battleTarget("hardcore", api.flowAllocation(7000).exploration), 0);
});

function adventureApi(completedIds, sceneCount = 71) {
  const source = read("js/core/activity-steps.js");
  const start = source.indexOf("function adventureProgressSteps(");
  assert.notEqual(start, -1);
  const open = source.indexOf("{", start);
  let depth = 0, end = -1;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}" && --depth === 0) { end = i + 1; break; }
  }
  const scenes = Array.from({ length: sceneCount }, (_, i) => ({ id: `scene_${i + 1}` }));
  const ctx = vm.createContext({
    STORY_SCENES: scenes,
    completedMissionSteps: new Set(completedIds),
    DAILY_COUNTED_CAP_STEPS: 12000,
    STORY_SECTION_COUNT: 71,
    CAMPAIGN_TOTAL_STEPS: 852000
  });
  vm.runInContext(source.slice(start, end) + ";globalThis.progress = adventureProgressSteps;", ctx);
  return ctx.progress;
}

test("adventure progress: reached section counts as its day, 1.3 shows 36,000 / 852,000", () => {
  // Άγγελος at section 1.3: 1.1 and 1.2 completed, 1.3 current.
  // 3 sections x 12,000 = 36,000, whatever today or raw history say.
  const progress = adventureApi(["scene_1", "scene_2"]);
  assert.equal(progress(0, false), 36000, "1.3 with no steps today yet");
  assert.equal(progress(7000, false), 36000, "not 24,000 + today");
  assert.equal(progress(12000, false), 36000);
  assert.equal(progress(93599, false), 36000, "raw history 93,599 never inflates it");
  assert.equal(progress(7000, true), 36000, "advanced into 1.3 today: same 36,000");
  assert.equal(progress(0, true), 36000);
  assert.equal(progress(7000, false), progress(7000, false), "idempotent");
  // Non-scene ids never inflate: 1 completed scene + current = 2 days.
  assert.equal(adventureApi(["scene_1", "side_quest_x", "junk"])(0, false), 24000);
  // Edges: 0 before start, 852,000 at end, never 72 x 12,000.
  assert.equal(adventureApi([])(0, false), 0, "start edge");
  assert.equal(adventureApi([])(5000, false), 12000, "first section reached with steps = day 1");
  assert.equal(adventureApi(Array.from({ length: 70 }, (_, i) => `scene_${i + 1}`))(0, false), 852000,
    "on the 71st section the bar is already 71 x 12,000");
  assert.equal(adventureApi(Array.from({ length: 71 }, (_, i) => `scene_${i + 1}`))(12000, false), 852000, "end edge");
  assert.equal(adventureApi(Array.from({ length: 71 }, (_, i) => `scene_${i + 1}`))(12000, true), 852000);
  assert.equal(adventureApi(Array.from({ length: 71 }, (_, i) => `scene_${i + 1}`))(93599, false), 852000);
  // Scenes not loaded yet: no wrong total.
  assert.equal(adventureApi(["scene_1"], 0)(7000, false), null);
  // Desktop uses the same rule and counts only story sections.
  const desktop = read("desktop/app.js");
  assert.match(desktop, /completedScenes \+ 1/, "desktop current section counts as its day");
  assert.match(desktop, /Math\.min\(earned, 12000\) \/ 12000/, "desktop day progress is /12,000");
  assert.doesNotMatch(desktop, /completed\.size \/ scenes\.length/);
  assert.doesNotMatch(desktop, /\$\{completed\.size\}/);
});

test("hardcore battles start at every 250 exploration steps as soon as synced, one popup at a time", () => {
  const { api, values } = bootModes();
  api.setMode("hardcore", at("2026-12-20T00:05:00+02:00"));
  let rows = [{ activity_date: "2026-12-20", steps: 7250 }]; // 5,000 story + 2,000 bonus + 250 exploration
  let pending = false;
  const spawned = [];
  const run = () => api.processActivityRows(rows, r => r.steps, {
    now: at("2026-12-20T10:00:00+02:00"),
    spawnEncounter: meta => { spawned.push(meta); pending = true; return true; },
    hasPendingEncounter: () => pending
  });

  assert.equal(run(), true, "the first battle starts as soon as 250 exploration steps are synced");
  assert.deepEqual([spawned[0].index, spawned[0].total], [1, 1]);
  let ledger = JSON.parse(values.get("zeldaTravelerGameModeActivityV1"));
  assert.equal(ledger.days["2026-12-20"].explorationChosen, true);
  assert.equal(ledger.days["2026-12-20"].autoStarted, true);

  rows = [{ activity_date: "2026-12-20", steps: 7500 }]; // second 250-step block
  assert.equal(run(), false, "new steps are recorded, but the open battle blocks another popup");
  assert.equal(api.recordQueueResolved("2026-12-20"), true);
  pending = false;
  assert.equal(run(), true, "the second battle opens immediately after the first is completed");
  assert.deepEqual([spawned[1].index, spawned[1].total], [2, 2]);

  rows = [{ activity_date: "2026-12-20", steps: 7750 }];
  assert.equal(run(), false, "the third battle waits while the second popup is open");
  assert.equal(api.recordQueueResolved("2026-12-20"), true);
  pending = false;
  assert.equal(run(), true);
  assert.deepEqual([spawned[2].index, spawned[2].total], [3, 3]);
  ledger = JSON.parse(values.get("zeldaTravelerGameModeActivityV1"));
  assert.equal(ledger.days["2026-12-20"].target, 3);
  assert.equal(ledger.days["2026-12-20"].spawned, 3);
});

test("chosen exploration queues battles during the day, one popup at a time", () => {
  const { api } = bootModes();
  api.setMode("hardcore", at("2026-12-20T00:05:00+02:00"));
  const rows = [{ activity_date: "2026-12-20", steps: 12000 }];
  let pending = false;
  const metas = [];
  const run = () => api.processActivityRows(rows, r => r.steps, {
    now: at("2026-12-20T10:00:00+02:00"), explorationChosen: true,
    spawnEncounter: meta => { metas.push(meta); pending = true; return true; },
    hasPendingEncounter: () => pending
  });
  assert.equal(run(), true);
  assert.equal(run(), false, "pending popup blocks the next battle");
  pending = false;
  assert.equal(api.recordQueueResolved("2026-12-20"), true);
  assert.equal(run(), true);
  assert.deepEqual(metas.map(m => m.index), [1, 2]);
  assert.equal(api.owedBattles(at("2026-12-20T10:00:00+02:00"))[0].remaining, 19);
});

test("next day: yesterday's owed battles carry over dated, before today's, none lost or doubled", () => {
  const { api, values } = bootModes();
  api.setMode("story", at("2026-12-20T00:05:00+02:00"));
  // Yesterday: full day, exploration chosen, one of two battles resolved,
  // then the app closed.
  const day1 = [{ activity_date: "2026-12-20", steps: 12000 }];
  let pending = false;
  const run = (rows, now, chosen) => api.processActivityRows(rows, r => r.steps, {
    now, explorationChosen: chosen,
    spawnEncounter: meta => { run.metas.push(meta); pending = true; return true; },
    hasPendingEncounter: () => pending
  });
  run.metas = [];
  assert.equal(run(day1, at("2026-12-20T18:00:00+02:00"), true), true);
  pending = false;
  assert.equal(api.recordQueueResolved("2026-12-20"), true);
  // Next morning (offline reopen): rows for both days sync at once.
  const day2 = [
    { activity_date: "2026-12-20", steps: 12000 },
    { activity_date: "2026-12-21", steps: 12000 }
  ];
  assert.equal(run(day2, at("2026-12-21T08:00:00+02:00"), true), true);
  const carry = run.metas[run.metas.length - 1];
  assert.deepEqual([carry.date, carry.index, carry.total, carry.carry, carry.label],
    ["2026-12-20", 2, 2, true, "Χθεσινές μάχες 2/2"],
    "yesterday's remaining battle opens first, labelled with its date count");
  pending = false;
  assert.equal(api.recordQueueResolved("2026-12-20"), true);
  // Only now do today's battles start.
  assert.equal(run(day2, at("2026-12-21T08:05:00+02:00"), true), true);
  const todayMeta = run.metas[run.metas.length - 1];
  assert.deepEqual([todayMeta.date, todayMeta.index, todayMeta.carry], ["2026-12-21", 1, false]);
  // Re-syncing everything changes nothing already presented.
  pending = false;
  assert.equal(api.recordQueueResolved("2026-12-21"), true);
  assert.equal(run(day2, at("2026-12-21T08:10:00+02:00"), true), true);
  assert.equal(run.metas[run.metas.length - 1].index, 2);
  const ledger = JSON.parse(values.get("zeldaTravelerGameModeActivityV1"));
  assert.equal(ledger.days["2026-12-20"].resolved, 2);
  assert.equal(ledger.days["2026-12-20"].spawned, 2);
});

test("offline all day: first sync next morning still owes yesterday's battles (00:00 boundary)", () => {
  const { api } = bootModes();
  api.setMode("adventure", at("2026-12-20T00:05:00+02:00"));
  // App never opened on the 20th; opened just after midnight on the 21st.
  const rows = [
    { activity_date: "2026-12-20", steps: 12000 },
    { activity_date: "2026-12-21", steps: 0 }
  ];
  const metas = [];
  let pending = false;
  const run = () => api.processActivityRows(rows, r => r.steps, {
    now: at("2026-12-21T00:00:00+02:00"), explorationChosen: false,
    spawnEncounter: meta => { metas.push(meta); pending = true; return true; },
    hasPendingEncounter: () => pending
  });
  assert.equal(run(), true, "yesterday's owed battles start on the first sync after an offline day");
  assert.deepEqual([metas[0].date, metas[0].index, metas[0].total, metas[0].label],
    ["2026-12-20", 1, 4, "Χθεσινές μάχες 1/4"]);
  for (let i = 2; i <= 4; i++) {
    pending = false;
    assert.equal(api.recordQueueResolved("2026-12-20"), true);
    assert.equal(run(), true);
    assert.equal(metas[metas.length - 1].index, i);
  }
  pending = false;
  assert.equal(api.recordQueueResolved("2026-12-20"), true);
  assert.equal(run(), false, "all four carry battles done, none doubled");
  assert.equal(api.owedBattles(at("2026-12-21T00:05:00+02:00")).length, 0);
});

test("legacy single-day ledger migrates without losing or doubling battles", () => {
  const legacy = JSON.stringify({
    date: "2026-12-20", processedSteps: 12000, encounters: 1, target: 2,
    explorationChosen: true, flow: null
  });
  const { api } = bootModes({ zeldaTravelerGameModeActivityV1: legacy });
  api.setMode("story", at("2026-12-21T00:05:00+02:00"));
  const metas = [];
  const spawned = api.processActivityRows(
    [{ activity_date: "2026-12-20", steps: 12000 }, { activity_date: "2026-12-21", steps: 0 }],
    r => r.steps,
    { now: at("2026-12-21T09:00:00+02:00"), explorationChosen: false,
      spawnEncounter: meta => { metas.push(meta); return true; },
      hasPendingEncounter: () => false });
  assert.equal(spawned, true);
  assert.deepEqual([metas[0].date, metas[0].index, metas[0].total], ["2026-12-20", 2, 2],
    "the one remaining legacy battle carries over, the presented one does not repeat");
});

test("Health Connect activity polling feeds the automatic road-battle queue", () => {
  const account = read("js/account/account-sync.js");
  const activity = read("js/core/activity-steps.js");
  const travel = read("js/world/world-travel.js");
  assert.match(account, /window\\.ZeldaWorldTravel\\?\\.updateFromRows\\?\\.\\(activityRows\\)/,
    "each validated account activity sync passes authoritative rows to world travel");
  assert.match(activity, /window\\.ZeldaWorldTravel && typeof window\\.ZeldaWorldTravel\\.updateFromRows === "function"[\\s\\S]*?updateFromRows\\(campaignRows\\)/,
    "the step-flow refresh also forwards the campaign rows used by the daily ledger");
  assert.match(travel, /if\\(Array\\.isArray\\(latestZeldaActivityRows\\)\\)updateFromRows\\(latestZeldaActivityRows\\)/,
    "if travel configuration loads after the first sync, the latest rows are replayed");
});

test("«Ροή ημέρας» panel is removed entirely, not moved", () => {
  const modes = read("js/features/game-modes.js");
  assert.doesNotMatch(modes, /ΡΟΗ ΗΜΕΡΑΣ/);
  assert.doesNotMatch(modes, /panel\.id="interactiveDayPanel"/);
  assert.match(modes, /getElementById\("interactiveDayPanel"\)\?\.remove\(\)/,
    "a panel left by an older cached build is removed from the DOM");
  const travel = read("js/world/world-travel.js");
  assert.match(travel, /queueLabel/, "carry battles are labelled in the popup");
  assert.match(travel, /recordQueueResolved/, "resolving credits the battle's own date");
});
