const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
const json = file => JSON.parse(read(file));

test('every shop can be reached from a configured travel destination', () => {
  const travel = json('data/travel_encounters_v1.json');
  const shops = json('data/shop_catalog_v1.json');
  for (const shop of shops.shops) {
    assert.ok(
      shop.locations.some(location => travel.world_locations.includes(location)),
      `Shop "${shop.id}" has no reachable destination`
    );
  }
});

test('every configured travel destination is selectable in the map UI', () => {
  const travel = json('data/travel_encounters_v1.json');
  const html = read('index.html');
  const selector = html.match(/<select id="worldTravelDestination"[\s\S]*?<\/select>/);
  assert.ok(selector, 'Travel destination selector exists');
  for (const location of travel.world_locations) {
    assert.ok(selector[0].includes(`value="${location}"`), `Missing destination option: ${location}`);
  }
});

test('unverified legacy map percentages are not presented as canonical coordinates', () => {
  const map = json('data/world_map_nodes_v1.json');
  const story = read('js/story-engine.js');
  assert.equal(map.status, 'LEGACY_MAP_POSITIONS_NOT_INDEPENDENTLY_VERIFIED');
  assert.match(story, /roamingLocation\?null/);
  assert.match(story, /Δεν υπάρχει επαληθευμένη θέση στον χάρτη/);
});

test('new gameplay systems are included in versioned local and cloud state', () => {
  const game = read('js/game-state.js');
  assert.match(game, /schemaVersion:\s*7/);
  for (const key of ['bonusEquipmentState', 'dailyAdventureState', 'worldTravelState', 'battleState']) {
    assert.ok(game.includes(key), `Missing persisted game-state key: ${key}`);
  }
});

test('travel and recovery rules are wired to the configured step costs', () => {
  const travel = json('data/travel_encounters_v1.json');
  const source = read('js/world-travel.js');
  assert.equal(travel.travel_step_cost, 2000);
  assert.equal(travel.death_return_steps, 100);
  for (const fn of ['startRoute', 'finishRoute', 'updateFromRows', 'resolveEncounter']) {
    assert.match(source, new RegExp(`function ${fn}\\s*\\(`), `Missing travel flow: ${fn}`);
  }
});

test('all encounter actions have a visible control and event handler', () => {
  const html = read('index.html');
  const source = read('js/world-travel.js');
  const controls = {
    travelFightBtn: 'fight',
    travelBombBtn: 'bomb',
    travelArrowBtn: 'arrow',
    travelBeeBtn: 'bee',
    travelGoldenBeeBtn: 'goldenbee',
    travelMagicBtn: 'magic',
    travelRetreatBtn: 'retreat'
  };
  for (const [id, action] of Object.entries(controls)) {
    assert.ok(html.includes(`id="${id}"`), `Missing encounter control: ${id}`);
    assert.ok(source.includes(`resolveEncounter("${action}")`), `Missing encounter handler: ${action}`);
  }
});

test('cloud sync conflicts preserve this device state and expose explicit recovery', () => {
  const game = read('js/game-state.js');
  const account = read('js/account-sync.js');
  const html = read('index.html');
  assert.match(game, /zeldaTravelerConflictBackupV1/);
  assert.match(game, /const localConflictState = captureZeldaGameState\(false\)/);
  assert.match(game, /writeZeldaGameState\(latest\.state\)/);
  assert.match(game, /async function restoreZeldaConflictSnapshot\(\)/);
  assert.match(game, /zeldaTravelerCloudBeforeConflictRestoreV1/);
  assert.match(game, /backup\.playerId !== activePlayerId/);
  assert.match(game, /playerId: localStorage\.getItem\("zeldaTravelerActivePlayerId"\)/);
  assert.match(account, /backup\.playerId!==String\(player\.id\)/);
  assert.match(account, /zeldaRestoreConflictBtn/);
  assert.match(html, /id="zeldaRestoreConflictBtn" hidden/);
});

test('a sync conflict backup is retained until an explicit cloud recovery succeeds', () => {
  const game = read('js/game-state.js');
  const save = game.slice(game.indexOf('async function saveZeldaCloudStateNow'), game.indexOf('async function restoreZeldaConflictSnapshot'));
  const restore = game.slice(game.indexOf('async function restoreZeldaConflictSnapshot'), game.indexOf('async function resetZeldaGameProgress'));
  assert.match(save, /return true/);
  assert.match(save, /return false/);
  assert.doesNotMatch(save, /removeItem\(["']zeldaTravelerConflictBackupV1["']\)/);
  assert.match(restore, /const saved = await saveZeldaCloudStateNow\(\)/);
  assert.match(restore, /if \(!saved\)/);
  assert.match(restore, /removeItem\(["']zeldaTravelerConflictBackupV1["']\)/);
  assert.match(restore, /while \(zeldaCloudSaveBusy\)/);
});

test('conflict recovery cannot be exposed across different player accounts', () => {
  const account = read('js/account-sync.js');
  const game = read('js/game-state.js');
  assert.match(account, /recoveryButton\.hidden=!player\|\|!backup\|\|!backup\.state\|\|backup\.playerId!==String\(player\.id\)/);
  assert.match(game, /backup\.playerId !== activePlayerId/);
});

test('adaptive step target is frozen for the active story section and saved across devices', () => {
  const activity = read('js/activity-steps.js');
  const story = read('js/story-engine.js');
  const game = read('js/game-state.js');
  const chapters = read('js/quests-inventory.js');
  assert.match(activity, /function getCurrentStorySceneStepMultiplier\(\)/);
  assert.match(activity, /scaleAdaptiveStepTarget\(stage\.target, multiplier\)/);
  assert.match(game, /storySceneStepMultiplier:/);
  assert.match(game, /state\.storySceneStepMultiplier/);
  assert.match(story, /storySceneStepMultiplier = getAdaptiveStepMultiplier\(\)/);
  assert.match(story, /zeldaTravelerStorySceneStepMultiplier/);
  assert.match(chapters, /storySceneStepMultiplier = getAdaptiveStepMultiplier\(\)/);
});

test('adaptive target uses seven completed days and stays fixed until the next section', () => {
  const vm = require('node:vm');
  const source = read('js/activity-steps.js');
  const extract = signature => {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, `Missing function: ${signature}`);
    const open = source.indexOf('{', start);
    let depth = 0;
    for (let i = open; i < source.length; i++) {
      if (source[i] === '{') depth++;
      if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
    }
    throw new Error(`Unclosed function: ${signature}`);
  };
  const ctx = vm.createContext({
    latestZeldaActivityRows: [],
    campaignStartDate: '2026-12-01',
    zeldaLocalDate: () => '2026-12-09',
    CAMPAIGN_BASE_STAGE_STEPS: 5000,
    CAMPAIGN_MIN_STAGE_STEPS: 1000,
    CAMPAIGN_MAX_STAGE_STEPS: 12000,
    localStorage: { values: {}, setItem(k,v) { this.values[k] = v; } }
  });
  vm.runInContext(`
    let storySceneStepMultiplier = null;
    ${extract('function getAdaptiveStepMultiplier()')}
    ${extract('function getCurrentStorySceneStepMultiplier()')}
    ${extract('function scaleAdaptiveStepTarget(')}
    globalThis.api = {
      current: () => getCurrentStorySceneStepMultiplier(),
      target: value => scaleAdaptiveStepTarget(value),
      nextSection: () => { storySceneStepMultiplier = getAdaptiveStepMultiplier(); },
      historyTarget: () => getAdaptiveStepMultiplier()
    };
  `, ctx);
  const rows = average => Array.from({ length: 8 }, (_, i) => ({
    activity_date: `2026-12-${String(8-i).padStart(2,'0')}`,
    steps: average
  }));
  ctx.latestZeldaActivityRows = rows(2000);
  assert.equal(ctx.api.historyTarget(), 0.36);
  assert.equal(ctx.api.current(), 0.36);
  assert.equal(ctx.api.target(5000), 1800);
  ctx.latestZeldaActivityRows = rows(5000);
  assert.equal(ctx.api.historyTarget(), 1);
  assert.equal(ctx.api.current(), 0.36, 'active section must retain its original multiplier');
  ctx.api.nextSection();
  assert.equal(ctx.api.current(), 1, 'next section adopts the updated activity average');
  assert.equal(ctx.api.target(5000), 5000);
});


test('Chronicle removes gameplay counters and puzzle walkthroughs across the complete story', () => {
  const vm = require('node:vm');
  const source = read('js/story-engine.js');
  const extract = signature => {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, \`Missing function: \${signature}\`);
    const open = source.indexOf('{', start);
    let depth = 0;
    for (let i = open; i < source.length; i++) {
      if (source[i] === '{') depth++;
      if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
    }
    throw new Error(\`Unclosed function: \${signature}\`);
  };
  const ctx = vm.createContext({});
  vm.runInContext(\`
    \${extract('function cleanStoryHeading(')}
    \${extract('function cleanStoryNarrative(')}
    \${extract('function cleanStoryChoiceText(')}
    globalThis.api = { heading: cleanStoryHeading, story: cleanStoryNarrative, choice: cleanStoryChoiceText };
  \`, ctx);

  const book = read('story/a_link_to_the_past.txt');
  const sections = book.split(/(?=^Ενότητα\\s+\\d+\\.\\d+:)/m).filter(part => /^Ενότητα\\s+\\d+\\.\\d+:/m.test(part));
  assert.ok(sections.length >= 60, 'All story sections are available');
  for (const section of sections) {
    const [heading, ...bodyLines] = section.split(/\\r?\\n/);
    const cleanedHeading = ctx.api.heading(heading);
    assert.doesNotMatch(cleanedHeading, /βήμ/i, \`Step counter leaked into title: \${heading}\`);
    const body = bodyLines.join('\\n').split(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:/i)[0];
    const cleaned = ctx.api.story(body);
    assert.doesNotMatch(cleaned, /βήμ|καρδιά\\s+αντοχής|καρδι(?:ές|ών)\\s+αντοχής|heart\\s+container/i, \`Game counters leaked into: \${heading}\`);
    assert.doesNotMatch(cleaned, /(?:πάτησε|ενεργοποίησε|τοποθέτησε|σπρώξε|τράβηξε|άναψε|ρύθμισε).{0,80}(?:διακόπτη|μοχλ|γρίφ|πλάκ(?:α|ες)\\s+πίεσης)/i, \`Puzzle solution leaked into: \${heading}\`);
    const choiceBlock = section.split(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:/i)[1] || '';
    for (const line of choiceBlock.split(/\\r?\\n/).filter(line => /^\\s*\\d+\\./.test(line))) {
      const choice = ctx.api.choice(line.replace(/^\\s*\\d+\\.\\s*/, ''));
      assert.doesNotMatch(choice, /βήμ|καρδι(?:ές|ών)\\s+αντοχής|Side Quest/i, \`Game mechanics leaked into choice: \${line}\`);
    }
  }

  const battle = ctx.api.story('Ο αρχηγός όρμησε πάνω στον Link και εκείνος απέκρουσε το χτύπημα με την ασπίδα του.');
  assert.match(battle, /απέκρουσε το χτύπημα/i, 'Real battle narration remains visible');
  const choice = ctx.api.choice('Πήγαινε στο κάστρο και ξεκίνα την πορεία των 100 βημάτων. (Side Quest)');
  assert.doesNotMatch(choice, /βήμ|Side Quest/i);
});
test('the Chronicle contains only book controls; gameplay panels live in Missions', () => {
  const html = read('index.html');
  const chronicle = html.slice(html.indexOf('id="tab-chronicle"'), html.indexOf('id="tab-items"'));
  const missions = html.slice(html.indexOf('id="tab-missions"'), html.indexOf('id="tab-settings"'));
  assert.match(chronicle, /id="storySceneControls"|class="story-scene-controls"/);
  assert.doesNotMatch(chronicle, /id="bossPanel"|id="stepGate"|id="dailyBonusPanel"|class="mission-box"/);
  for (const id of ['bossPanel', 'stepGate', 'dailyBonusPanel', 'missionTitle']) {
    assert.ok(missions.includes(\`id="\${id}"\`), \`Gameplay panel missing from Missions: \${id}\`);
  }
});
