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

test("linkfast is a separate 12,000-step autopilot player, link stays 20,000", () => {
  assert.equal(autopilot.LINK_DAILY_STEPS, 20000);
  assert.equal(autopilot.LINKFAST_DAILY_STEPS, 12000);
  assert.equal(autopilot.LINKFAST_MAX_SIMULATED_DAYS, 180);
  assert.notEqual(autopilot.LINKFAST_PLAYER_ID, autopilot.LINK_PLAYER_ID);
  assert.throws(() => autopilot.runLinkfastAutopilotDay({
    state: null, data, today: "2026-12-27", playerId: autopilot.LINK_PLAYER_ID, random: () => 0,
  }), /restricted to linkfast/);
  const { state, result } = autopilot.runLinkfastAutopilotDay({
    state: null, data, today: "2026-12-27", random: seedRandom(7),
  });
  assert.equal(result.steps, 12000);
  assert.equal(result.difficulty, "Σίγουρη ήττα");
  assert.match(result.summary, /^linkfast 2026-12-27: 12\.000 βήματα/);
  assert.equal(state.stateOwnerPlayerId, autopilot.LINKFAST_PLAYER_ID);
  assert.equal(state.dailyAdventureState["2026-12-27"].earnedSteps, 12000);
  assert.equal(state.dailyAdventureState["2026-12-27"].goalSteps, 5000);
  assert.ok(state.dailyAdventureState["2026-12-27"].extraStepMilestones.includes(2000));
  assert.equal(state.activityApplied.storyAdvancedByDate["2026-12-27"], true);
  // Full exploration (5,000) owes the hardcore road-battle cap, not 12.
  assert.equal(state.gameModeActivity.target, 20);
  assert.equal(state.gameModeActivity.processedSteps, 12000);
});

test("linkfast completes the whole campaign in accelerated simulated days", () => {
  let state = null;
  let result = null;
  const random = seedRandom(20261227);
  let sameSectionRuns = 0;
  let previousSection = "";
  let maxSameSectionRuns = 0;
  for (let day = 0; day < autopilot.LINKFAST_MAX_SIMULATED_DAYS; day++) {
    const run = autopilot.runLinkfastAutopilotDay({
      state, data, today: addDays("2026-12-27", day), random,
    });
    state = run.state;
    result = run.result;
    assert.equal(result.steps, 12000);
    assert.deepEqual(result.errors, []);
    sameSectionRuns = result.section === previousSection ? sameSectionRuns + 1 : 1;
    previousSection = result.section;
    maxSameSectionRuns = Math.max(maxSameSectionRuns, sameSectionRuns);
    if (result.campaignCompleted) {
      assert.ok(day + 1 >= 71 && day + 1 <= 90, "campaign should finish in about 71-90 simulated days");
      break;
    }
  }
  assert.equal(result.campaignCompleted, true);
  assert.equal(result.chapter, 14);
  assert.equal(result.section, "14.5");
  assert.ok(maxSameSectionRuns < 7, "stall stop must not false-trigger on a normal run");
  assert.ok(JSON.stringify(state).length < 120000);
});

test("linkfast server is hidden, cron-only, logged in Admin and self-stopping", () => {
  const edge = read("supabase/functions/zelda-account/index.ts");
  const migration = read("supabase/migrations/20261227000100_linkfast.sql");
  const html = read("index.html");
  const travelers = read("js/account/travelers.js");
  const guide = read("docs/HOW_TO.md");

  assert.match(edge, /zeldaCronLinkfast/);
  assert.match(edge, /runLinkfastAutopilotDay/);
  assert.match(edge, /zelda_linkfast_claim/);
  assert.match(edge, /zelda_linkfast_commit/);
  assert.match(edge, /zelda_linkfast_fail/);
  assert.match(edge, /player\.active \|\| player\.normalized_name !== "linkfast"/);
  assert.match(edge, /stallCount >= 7/);
  assert.match(edge, /stalled_same_section/);
  assert.match(edge, /simulated_day_limit/);
  assert.match(edge, /linkfastRuns/);
  assert.match(edge, /version: "20261227-chronicle-magic-3-paragraphs"/);
  // Hidden from every player-facing surface.
  assert.match(edge, /\.eq\("active", true\)\.neq\("normalized_name", "linkfast"\)/);
  assert.match(edge, /target\.normalized_name === "linkfast"/);
  assert.match(edge, /\.neq\("player_id", LINKFAST_PLAYER_ID\)/);

  assert.match(migration, /'linkfast', 'linkfast'/);
  assert.match(migration, /'pin', false/);
  assert.match(migration, /delete from public\.zelda_party_members/);
  assert.match(migration, /'linkfast_2min'/);
  assert.match(migration, /'\*\/2 \* \* \* \*'/);
  assert.match(migration, /"action":"zeldaCronLinkfast"/);
  assert.match(migration, /zelda_linkfast_unschedule/);
  assert.match(migration, /campaignCompleted/);
  assert.match(migration, /stoppedReason/);
  assert.match(migration, /v_completed >= 180/);
  assert.match(migration, /linkfast_stale_running/);
  assert.doesNotMatch(migration, /insert into public\.zelda_player_daily_steps/);
  assert.doesNotMatch(migration, /service_role_key|sb_publishable_|ZELDA_CRON_SECRET\s*=/i);
  assert.match(migration, /revoke all on function public\.zelda_linkfast_claim\(\) from public, anon, authenticated/);
  assert.match(migration, /grant execute on function public\.zelda_linkfast_claim\(\) to service_role/);

  assert.match(html, /id="linkfastAutopilotLog"/);
  assert.match(travelers, /LINKFAST · ΚΡΥΦΗ ΔΟΚΙΜΗ ΚΑΘΕ 2 ΛΕΠΤΑ/);
  assert.match(travelers, /12\.000 βήματα/);
  assert.match(travelers, /adminRefreshTimer/);
  assert.match(travelers, /30000/);
  assert.doesNotMatch(travelers, /setInterval/);
  assert.match(guide, /κρυφός δοκιμαστικός \*\*linkfast\*\*/);
  assert.match(read("sw.js"), /CACHE_VERSION = '20261227-chronicle-magic-3-paragraphs'/);
});
