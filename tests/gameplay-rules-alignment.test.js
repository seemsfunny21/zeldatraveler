const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
const json = file => JSON.parse(read(file));

test('canonical daily goal and 12,000-step allocation match runtime locked math', () => {
  const rules = json('data/reference/gameplay_rules_v1.json');
  const modes = read('js/features/game-modes.js');
  const activity = read('js/core/activity-steps.js');
  const bonus = read('js/features/daily-bonus.js');
  assert.equal(rules.campaign.daily_goal_source, 'fixed_5000_story_goal');
  assert.equal(rules.campaign.daily_goal_steps, 5000);
  assert.deepEqual(rules.campaign.daily_step_allocation, { story: 5000, bonus: 2000, exploration: 5000, total_counted_cap: 12000 });
  assert.match(modes, /const STORY_GOAL_STEPS=5000,BONUS_STEPS=2000,EXPLORATION_STEPS=5000/);
  assert.match(activity, /const DAILY_STORY_GOAL_STEPS = 5000/);
  assert.match(bonus, /const goal=5000; \/\/ fixed story goal, never adaptive/);
});

test('road battles are step-queued from exploration only and use the agreed daily caps', () => {
  const rules = json('data/reference/gameplay_rules_v1.json');
  const modes = read('js/features/game-modes.js');
  assert.deepEqual(rules.encounters.mode_daily_battle_caps, { story: 2, adventure: 4, excitement: 9, hardcore: 20 });
  assert.equal(rules.encounters.exploration_steps_only, true);
  assert.match(modes, /story:\{label:"Ιστορία",interval:2500,battleSteps:2500,chance:100,dailyCap:2/);
  assert.match(modes, /adventure:\{label:"Περιπέτεια",interval:1250,battleSteps:1250,chance:100,dailyCap:4/);
  assert.match(modes, /excitement:\{label:"Ενθουσιασμός",interval:556,battleSteps:556,chance:100,dailyCap:9/);
  assert.match(modes, /hardcore:\{label:"Σίγουρη ήττα",interval:250,battleSteps:250,chance:100,dailyCap:20/);
});

test('road battle supplies, probability bounds, and capacity limits agree', () => {
  const rules = json('data/reference/gameplay_rules_v1.json');
  const travel = json('data/runtime/travel_encounters_v1.json');
  const source = read('js/world/world-travel.js');
  const state = read('js/core/game-state.js');
  assert.deepEqual(rules.encounters.consumable_requirements_by_enemy_difficulty, {
    '1': { arrows: 1, bombs: 1 }, '2': { arrows: 2, bombs: 1 },
    '3': { arrows: 3, bombs: 2 }, '4': { arrows: 4, bombs: 3 }
  });
  assert.equal(rules.economy.consumable_capacity.bombs_initial, 10);
  assert.equal(rules.economy.consumable_capacity.arrows_initial, 30);
  assert.equal(rules.economy.consumable_capacity.bombs_max, 50);
  assert.equal(rules.economy.consumable_capacity.arrows_max, 70);
  assert.equal(travel.combat.min_percent, 10);
  assert.equal(travel.combat.max_percent, 95);
  assert.match(source, /const supplyRequirements=\{1:\{arrow:1,bomb:1\},2:\{arrow:2,bomb:1\},3:\{arrow:3,bomb:2\},4:\{arrow:4,bomb:3\}\}/);
  assert.match(source, /Math\.max\(Number\(config\.combat\.min_percent\)\|\|10,Math\.min\(95/);
  assert.match(state, /maxBombs: Math\.max\(10,Math\.min\(50/);
  assert.match(state, /maxArrows: Math\.max\(30,Math\.min\(70/);
});

test('death, recovery, and location-based return costs match the canonical rules', () => {
  const rules = json('data/reference/gameplay_rules_v1.json');
  const travel = json('data/runtime/travel_encounters_v1.json');
  const world = read('js/world/world-travel.js');
  const modes = read('js/features/game-modes.js');
  assert.deepEqual(rules.combat.death_return_cost_steps, { near: 100, medium: 500, far: 1000 });
  assert.deepEqual(travel.death_return_cost_steps, { near: 100, medium: 500, far: 1000 });
  assert.match(world, /function returnCost\(destination\)\{if\(\["Link's House","Hyrule Castle","Sanctuary"\]\.includes\(destination\)\)return 100/);
  assert.match(modes, /if\(getMode\(\)!=="hardcore"\)return ""/);
  assert.match(modes, /Math\.floor\(before\/2\)/);
  assert.deepEqual(rules.combat.heart_recovery, {
    source: 'extra_steps', steps_per_heart: 500, daily_extra_step_cap: 2000,
    max_hearts_recovered_per_day: 4, automatic_heal_on_home_return: false
  });
  assert.match(world, /Math\.floor\(Math\.min\(2000,extra\)\/500\)/);
});

test('equipment wear remains disabled until playtesting, without erasing charm data', () => {
  const rules = json('data/reference/gameplay_rules_v1.json');
  const equipment = json('data/reference/equipment_v1.json');
  const source = read('js/inventory/equipment-system.js');
  assert.equal(rules.equipment_wear.enabled, false);
  assert.equal(equipment.wear_enabled, false);
  assert.match(source, /const EQUIPMENT_WEAR_ENABLED=false/);
  assert.match(source, /if\(!EQUIPMENT_WEAR_ENABLED\|\|inactiveDays<=WEAR_START_DAYS/);
  assert.match(source, /Φθορά ανενεργή μέχρι δοκιμές/);
});

test('legacy 20 percent random encounter setting is explicitly disabled', () => {
  const rules = json('data/reference/gameplay_rules_v1.json');
  const travel = json('data/runtime/travel_encounters_v1.json');
  const source = read('js/world/world-travel.js');
  assert.equal(rules.encounters.chance_enabled, false);
  assert.equal(rules.encounters.legacy_chance_percent, 20);
  assert.equal(travel.encounter_chance_enabled, false);
  assert.equal(travel.encounter_chance_percent, 20);
  assert.equal(travel.encounter_generation, 'step_based_exploration_queue');
  assert.doesNotMatch(source, /encounter_chance_percent/);
});

test('boss combat remains a separate system with its own 10–95 percent bounds', () => {
  const bosses = json('data/runtime/battle_system_v1.json');
  const rules = json('data/reference/gameplay_rules_v1.json');
  assert.equal(bosses.rules.minimum_probability, 10);
  assert.equal(bosses.rules.maximum_probability, 95);
  assert.equal(rules.encounters.generation, 'step_based_exploration_queue');
  assert.match(read('js/core/story-engine.js'), /type:"boss"/);
});
