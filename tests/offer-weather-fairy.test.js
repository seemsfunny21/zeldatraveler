const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const vm = require("node:vm");

function load(extra = {}) {
  const code = fs.readFileSync("js/features/game-modes.js", "utf8");
  const sandbox = {
    window: {}, document: { getElementById: () => null, querySelectorAll: () => [], readyState: "complete" },
    localStorage: { getItem: () => null, setItem: () => {} },
    console, setInterval: () => 0, Intl, Date, Math, CustomEvent: class {},
    dailyAdventureState: {}, battleState: { hearts: 2, maxHearts: 3 },
    zeldaLocalDate: () => "2026-12-25",
    ...extra,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return sandbox;
}
const read = (p) => fs.readFileSync(p, "utf8");

test("daily offer: consumables only, never unlock/canonical, deterministic", () => {
  const { ZeldaInteractiveDay: api } = load();
  const wares = [
    { id: "red_shield", name: "Red Shield", unlock: "Red Shield" },
    { id: "super_bomb", name: "Super Bomb", unlock: "Super Bomb" },
    { id: "bee", name: "Μέλισσα" }, { id: "arrows_10", name: "10 Βέλη" },
  ];
  for (let d = 1; d <= 28; d++) {
    const date = "2026-12-" + String(d).padStart(2, "0");
    const offer = api.shopOffer(date, wares, "pyramid");
    assert.ok(["bee", "arrows_10"].includes(offer.wareId), date + " " + offer.wareId);
    assert.ok([10, 15, 20].includes(offer.discount));
    assert.deepEqual({ ...api.shopOffer(date, wares, "pyramid") }, { ...offer }, "same date+shop, same offer (no reroll)");
  }
  assert.equal(api.offerEligible({ id: "fighter_shield", unlock: "Fighter's Shield" }), false);
  assert.equal(api.offerEligible({ id: "heart" }), true);
  assert.equal(api.shopOffer("2026-12-25", [{ id: "red_shield", unlock: "Red Shield" }], "x").wareId, "");
});

test("offer price: really reduced, cap-fit base first, never below 1 or above base-1", () => {
  const { ZeldaInteractiveDay: api } = load();
  assert.equal(api.offerPrice(10, 20), 8);          // heart 10 -> 8
  assert.equal(api.offerPrice(150, 10), 135);       // red potion
  assert.equal(api.offerPrice(5, 20), 4);           // cap-fit: 1 bomb of 10-pack = 5, then -20%
  assert.equal(api.offerPrice(25, 15), 21);         // cap-fit half pack 25 -> 21
  assert.equal(api.offerPrice(1, 20), 1);
  for (const base of [2, 3, 10, 30, 50, 100, 160])
    for (const d of [10, 15, 20]) assert.ok(api.offerPrice(base, d) < base && api.offerPrice(base, d) >= 1);
});

test("weather/night conditions: shops closed at night, balanced deltas, deterministic weather", () => {
  const { ZeldaInteractiveDay: api } = load();
  const night = api.conditions({ date: "2026-12-25", hour: 23 });
  assert.equal(night.shopsOpen, false);
  assert.equal(night.part.id, "night");
  assert.ok(night.chanceDelta <= -2 && night.chanceDelta >= -8, "night penalty bounded: " + night.chanceDelta);
  assert.equal(night.rewardBonusPercent >= 25, true);
  assert.ok(night.weights.stalfos >= 3 && night.weights.gibdo >= 2, "night favours stalfos/gibdo");
  const morning = api.conditions({ date: "2026-12-25", hour: 9 });
  assert.equal(morning.shopsOpen, true);
  assert.equal(morning.weather.id, night.weather.id, "weather fixed for the date");
  assert.equal(api.weatherFor("2026-12-25"), api.weatherFor("2026-12-25"));
  const evening = api.conditions({ date: "2026-12-25", hour: 19 });
  assert.equal(evening.shopsOpen, true, "evening shops still open");
  // Weighted pick respects weights deterministically.
  const cands = [{ id: "octorok" }, { id: "zora" }];
  const rain = { weights: { zora: 4, octorok: 1 } };
  assert.equal(api.pickWeightedEnemy(cands, rain, 0.99).id, "zora");
  assert.equal(api.pickWeightedEnemy(cands, rain, 0.01).id, "octorok");
});

test("companion fairy: +1 heart once/day, full hearts not spent, battle help once/day", () => {
  const box = load();
  const api = box.ZeldaInteractiveDay;
  // Exact messy state: seemsfunny at 1.3, missing a heart, old choice kept.
  box.dailyAdventureState["2026-12-25"] = { earnedSteps: 36000, extraStepMilestones: [500], partyReceivedSteps: 0 };
  const first = api.useFairyHeal("2026-12-25");
  assert.equal(first.ok, true); assert.equal(box.battleState.hearts, 3);
  assert.equal(api.useFairyHeal("2026-12-25").ok, false, "no double heal same day");
  assert.equal(box.battleState.hearts, 3);
  // Next day: full hearts -> not spent; after damage it works again.
  assert.equal(api.useFairyHeal("2026-12-26").reason, "full");
  assert.equal(api.fairyStatus("2026-12-26").healUsed, false);
  box.battleState.hearts = 1;
  assert.equal(api.useFairyHeal("2026-12-26").ok, true);
  assert.equal(box.battleState.hearts, 2, "exactly +1, capped by maxHearts");
  // Battle help: +5 until consumed once; retreat path never calls consume.
  assert.equal(api.fairyBattleBonus("2026-12-25"), 5);
  assert.equal(api.consumeFairyBattleHelp("2026-12-25", "battle-1"), true);
  assert.equal(api.fairyBattleBonus("2026-12-25"), 0);
  assert.equal(api.consumeFairyBattleHelp("2026-12-25", "battle-2"), false, "no double battle help");
  assert.equal(api.fairyBattleBonus("2026-12-26"), 5, "renews next day");
  // Ledger lives in synced daily state alongside existing fields.
  assert.equal(box.dailyAdventureState["2026-12-25"].earnedSteps, 36000);
  assert.equal(box.dailyAdventureState["2026-12-25"].companionFairy.healUsed, true);
});

test("shop/world/state wiring: night block is shop-only, offer ledger synced+merge-preserved", () => {
  const town = read("js/world/town-services.js");
  assert.match(town, /μόνο βράδυ/); assert.match(town, /Ωράριο 06:00–21:00/);
  assert.match(town, /Η ιστορία και τα βήματά σου συνεχίζονται/);
  assert.match(town, /shopOffer=\{used:true/);
  assert.match(town, /Προσφορά ημέρας/);
  assert.match(town, /wareFinalPrice/);
  const world = read("js/world/world-travel.js");
  assert.match(world, /pickWeightedEnemy/);
  assert.match(world, /conditionsChanceDelta/);
  assert.match(world, /consumeFairyBattleHelp\(today\(\)/);
  assert.doesNotMatch(world, /consumeFairyBattleHelp\(enemy\.queueDate/, "carry-over battle must not spend yesterday's help");
  const state = read("js/core/game-state.js");
  assert.match(state, /day\.shopOffer&&day\.shopOffer\.used===true/);
  assert.match(state, /companionFairy:\{healUsed:/);
  assert.equal((state.match(/shopOffer:\(remote\.shopOffer/g) || []).length, 2, "both merge unions preserve spent offer");
  assert.match(state, /conditionsChanceDelta:Math\.max\(-10/);
  const autopilot = read("supabase/functions/zelda-account/link-autopilot.js");
  assert.match(autopilot, /offerFor\(ware, shop\)/);
  assert.match(autopilot, /weatherToday\(\)/);
  assert.match(autopilot, /companionFairy/);
});

test("HOW_TO and cache describe the real mechanics, style01 only", () => {
  const how = read("docs/HOW_TO.md");
  assert.match(how, /Προσφορά ημέρας/);
  assert.match(how, /μία μόνο μειωμένη αγορά την ημέρα/);
  assert.match(how, /21:00–06:00/);
  assert.match(how, /Δεν προσθέτει μάχες/);
  assert.match(how, /\+1 καρδιά, μία φορά την ημέρα/);
  assert.doesNotMatch(how, /δεν έχουν ξεχωριστά κουμπιά ή μηχανική σήμερα/);
  assert.match(read("sw.js"), /20270101-battle-options-chronicle/);
  assert.match(read("supabase/functions/zelda-account/index.ts"), /20270101-battle-options-chronicle/);
  const css = read("css/components/interactive-day.css");
  assert.match(css, /shop-offer-badge/);
  assert.doesNotMatch(css, /#0f0|lightgreen|white/i);
});
