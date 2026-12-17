const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
const json = file => JSON.parse(read(file));

test('every shop can be reached from a configured travel destination', () => {
  const travel = json('data/runtime/travel_encounters_v1.json');
  const shops = json('data/runtime/shop_catalog_v1.json');
  for (const shop of shops.shops) {
    assert.ok(
      shop.locations.some(location => travel.world_locations.includes(location)),
      `Shop "${shop.id}" has no reachable destination`
    );
  }
});

test('travel destinations are rendered as cards and gated by story progression', () => {
  const travel = json('data/runtime/travel_encounters_v1.json');
  const html = read('index.html');
  const source = read('js/world/world-travel.js');
  assert.match(html, /id="worldTravelDestinations"/);
  assert.match(html, /id="worldTravelDestination"[^>]*hidden/);
  for (const location of travel.world_locations) {
    assert.ok(Object.hasOwn(travel.world_location_unlocks, location), `Missing progression rule: ${location}`);
  }
  assert.match(source, /function destinationUnlocked\(destination\)/);
  assert.match(source, /data-world-destination/);
  assert.match(source, /if\(!destinationUnlocked\(destination\)\)/);
  assert.equal(travel.world_location_unlocks['Death Mountain'].chapter, 4, 'Death Mountain is not available at the start of the adventure');
});

test('unverified legacy map percentages are not presented as canonical coordinates', () => {
  const map = json('data/runtime/world_map_nodes_v1.json');
  const story = read('js/core/story-engine.js');
  assert.equal(map.status, 'LEGACY_MAP_POSITIONS_NOT_INDEPENDENTLY_VERIFIED');
  assert.match(story, /roamingLocation\?null/);
  assert.match(story, /Δεν υπάρχει επαληθευμένη θέση στον χάρτη/);
});

test('new gameplay systems are included in versioned local and cloud state', () => {
  const game = read('js/core/game-state.js');
  assert.match(game, /schemaVersion:\s*12/);
  for (const key of ['bonusEquipmentState', 'dailyAdventureState', 'worldTravelState', 'battleState', 'sideQuestReminderState']) {
    assert.ok(game.includes(key), `Missing persisted game-state key: ${key}`);
  }
});

test('travel and recovery rules are wired to the configured step costs', () => {
  const travel = json('data/runtime/travel_encounters_v1.json');
  const source = read('js/world/world-travel.js');
  assert.equal(travel.travel_step_cost, 2000);
  assert.equal(travel.death_return_steps, 100);
  for (const fn of ['startRoute', 'finishRoute', 'updateFromRows', 'resolveEncounter']) {
    assert.match(source, new RegExp(`function ${fn}\\s*\\(`), `Missing travel flow: ${fn}`);
  }
});

test('all encounter actions have a visible control and event handler', () => {
  const html = read('index.html');
  const source = read('js/world/world-travel.js');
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
    assert.ok(source.includes(`resolveEncounter("${action}")`) || source.includes(`toggleBattleItem("${action}")`), `Missing encounter handler: ${action}`);
  }
});

test('cloud sync conflicts preserve this device state and expose explicit recovery', () => {
  const game = read('js/core/game-state.js');
  const account = read('js/account/account-sync.js');
  const html = read('index.html');
  assert.match(game, /zeldaTravelerConflictBackupV1/);
  assert.match(game, /const localConflictState\s*=\s*captureZeldaGameState\(false\)/);
  assert.match(game, /writeZeldaGameState\(latest\.state\)/);
  assert.match(game, /async function restoreZeldaConflictSnapshot\(\)/);
  assert.match(game, /zeldaTravelerCloudBeforeConflictRestoreV1/);
  assert.match(game, /backup\.playerId\s*!==\s*activePlayerId/);
  assert.match(game, /playerId:\s*localStorage\.getItem\("zeldaTravelerActivePlayerId"\)/);
  assert.match(account, /backup\.playerId!==String\(player\.id\)/);
  assert.match(account, /zeldaRestoreConflictBtn/);
  assert.match(html, /id="zeldaRestoreConflictBtn" hidden/);
});

test('a sync conflict backup is retained until an explicit cloud recovery succeeds', () => {
  const game = read('js/core/game-state.js');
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
  const account = read('js/account/account-sync.js');
  const game = read('js/core/game-state.js');
  assert.match(account, /recoveryButton\.hidden=!player\|\|!backup\|\|!backup\.state\|\|backup\.playerId!==String\(player\.id\)/);
  assert.match(game, /backup\.playerId !== activePlayerId/);
});

test('adaptive step target is frozen for the active story section and saved across devices', () => {
  const activity = read('js/core/activity-steps.js');
  const story = read('js/core/story-engine.js');
  const game = read('js/core/game-state.js');
  const chapters = read('js/inventory/quests-inventory.js');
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
  const source = read('js/core/activity-steps.js');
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
    zeldaSideQuestOnlyDates: {},
    zeldaResetBaselineByDate: {},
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
  const source = read('js/core/story-engine.js');
  const extract = signature => {
    const start = source.indexOf(signature);
    assert.notEqual(start, -1, 'Missing function: ' + signature);
    const open = source.indexOf('{', start);
    let depth = 0;
    for (let i = open; i < source.length; i++) {
      if (source[i] === '{') depth++;
      if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
    }
    throw new Error('Unclosed function: ' + signature);
  };
  const ctx = vm.createContext({});
  const helpers = [
    extract('function cleanStoryHeading('),
    extract('function cleanStoryNarrative('),
    extract('function cleanStoryChoiceText('),
    'globalThis.api = { heading: cleanStoryHeading, story: cleanStoryNarrative, choice: cleanStoryChoiceText };'
  ].join('\n');
  vm.runInContext(helpers, ctx);

  const book = read('story/a_link_to_the_past.txt');
  const sections = book.split(/(?=^Ενότητα\s+\d+\.\d+:)/m).filter(part => /^Ενότητα\s+\d+\.\d+:/m.test(part));
  assert.ok(sections.length >= 60, 'All story sections are available');
  for (const section of sections) {
    const parts = section.split(/\r?\n/);
    const heading = parts.shift();
    const cleanedHeading = ctx.api.heading(heading);
    assert.doesNotMatch(cleanedHeading, /βήμ/i, 'Step counter leaked into title: ' + heading);
    const body = parts.join('\n').split(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:/i)[0];
    const cleaned = ctx.api.story(body);
    assert.doesNotMatch(cleaned, /βήμ|καρδιά\s+αντοχής|καρδι(?:ές|ών)\s+αντοχής|heart\s+container/i, 'Game counters leaked into: ' + heading);
    assert.doesNotMatch(cleaned, /(?:πάτησε|ενεργοποίησε|τοποθέτησε|σπρώξε|τράβηξε|άναψε|ρύθμισε)[^.!?]{0,80}(?:διακόπτη|μοχλ|γρίφ|πλάκ(?:α|ες)\s+πίεσης)/i, 'Puzzle solution leaked into: ' + heading);
    const choiceBlock = section.split(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:/i)[1] || '';
    for (const line of choiceBlock.split(/\r?\n/).filter(line => /^\s*\d+\./.test(line))) {
      const choice = ctx.api.choice(line.replace(/^\s*\d+\.\s*/, ''));
      assert.doesNotMatch(choice, /βήμ|καρδι(?:ές|ών)\s+αντοχής|Side Quest/i, 'Game mechanics leaked into choice: ' + line);
    }
  }

  const battle = ctx.api.story('Ο αρχηγός όρμησε πάνω στον Link και εκείνος απέκρουσε το χτύπημα με την ασπίδα του.');
  assert.match(battle, /απέκρουσε το χτύπημα/i, 'Real battle narration remains visible');
  const choice = ctx.api.choice('Πήγαινε στο κάστρο και ξεκίνα την πορεία των 100 βημάτων. (Side Quest)');
  assert.doesNotMatch(choice, /βήμ|Side Quest/i);
});
test('the Chronicle is the guided story reader and the Map owns daily exploration rewards', () => {
  const html = read('index.html');
  const chronicle = html.slice(html.indexOf('id="tab-chronicle"'), html.indexOf('id="tab-items"'));
  const map = html.slice(html.indexOf('id="tab-map"'), html.indexOf('id="tab-chronicle"'));
  const missions = html.slice(html.indexOf('id="tab-missions"'), html.indexOf('id="tab-settings"'));
  assert.match(chronicle, /class="story-scene-controls"/);
  assert.match(chronicle, /id="storyChoicesPanel"/);
  assert.doesNotMatch(chronicle, /id="bossPanel"|id="stepGate"|id="dailyBonusPanel"|class="mission-box"/);
  for (const id of ['bossPanel', 'stepGate', 'mainMissionList']) {
    assert.ok(missions.includes('id="' + id + '"'), 'Gameplay panel missing from Missions: ' + id);
  }
  assert.match(map, /id="dailyBonusPanel"/);
  assert.match(map, /id="dailyBonusExtraProgress"/);
  assert.doesNotMatch(missions, /id="dailyBonusPanel"/);
  assert.doesNotMatch(missions, /class="mission-box"|id="missionTitle"|id="missionDesc"/);
});

test('the 14-chapter book, quest index and boss sequence are aligned', () => {
  const book=read('story/a_link_to_the_past.txt');
  const quests=json('data/runtime/quest_index_v2.json');
  const battle=json('data/runtime/battle_system_v1.json');
  const chapters=[...book.matchAll(/^ΚΕΦΑΛΑΙΟ\s+(\d+):/gm)].map(m=>Number(m[1]));
  assert.deepEqual(chapters,Array.from({length:14},(_,i)=>i+1));
  assert.equal(quests.main_quests.length,14);
  assert.deepEqual(quests.main_quests.map(q=>q.chapter),Array.from({length:14},(_,i)=>i+1));
  assert.match(book,/ΚΕΦΑΛΑΙΟ 10:.*THIEVES' TOWN/i);
  assert.match(book,/Ενότητα 10\.5:.*Blind/i);
  assert.ok(quests.main_quests.find(q=>q.chapter===10).major_items.includes("Titan's Mitt"));
  assert.equal(battle.bosses.find(b=>b.id==='blind').chapter,10);
  assert.deepEqual(quests.main_quests.slice(6,13).map(q=>q.boss_sequence?.[0]),['helmasaur_king','arrghus','mothula','blind','kholdstare','vitreous','trinexx']);
  assert.ok(book.includes('έβδομος κρύσταλλος'));
});

test('story item rewards follow their correct dungeon chapters', () => {
  const book=read('story/a_link_to_the_past.txt');
  const engine=read('js/core/story-engine.js');
  assert.match(book,/Ενότητα 7\.3: Το Κλειδωμένο Μεγάλο Σεντούκι/);
  assert.match(book,/Ενότητα 4\.3: Το Κλειδωμένο Μεγάλο Σεντούκι/);
  assert.match(book,/Ενότητα 8\.3: Το Κλειδωμένο Μεγάλο Σεντούκι/);
  assert.match(book,/Ενότητα 10\.3: Το Κλειδωμένο Μεγάλο Σεντούκι/);
  assert.match(book,/Ενότητα 11\.3: Το Κλειδωμένο Μεγάλο Σεντούκι/);
  assert.match(book,/Ενότητα 12\.3: Το Κλειδωμένο Μεγάλο Σεντούκι/);
  assert.match(engine,/"13\.5":\["Crystal 7"/);
  assert.match(engine,/"14\.5":\["Rupees 100","The End"/);
});

test('story advancement cannot bypass steps, pending choices, bosses or recovery', () => {
  const vm=require('node:vm'),source=read('js/core/story-engine.js');
  const start=source.indexOf('function getStoryAdvanceDecision('),open=source.indexOf('{',start);
  assert.notEqual(start,-1);
  let depth=0,end=-1;
  for(let i=open;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0){end=i+1;break;}}
  const ctx=vm.createContext({});
  vm.runInContext(source.slice(start,end)+';globalThis.decide=getStoryAdvanceDecision;',ctx);
  for(const target of [0,5000]) for(const progress of [0,4999,5000])
  for(const choiceRequired of [false,true]) for(const selectedChoice of ['', '1', '1:pending', '1:pending:checklist:heart_05'])
  for(const bossEncounter of [false,true]) for(const bossDefeated of [false,true])
  for(const recovery of [false,true]) for(const isLastScene of [false,true]){
    const result=ctx.decide({target,progress,choiceRequired,selectedChoice,bossEncounter,bossDefeated,recovery,isLastScene});
    const expected=!recovery&&!isLastScene&&(!choiceRequired||!!selectedChoice&&!selectedChoice.includes(':pending'))&&(!bossEncounter||bossDefeated)&&progress>=target;
    assert.equal(result.allowed,expected);
  }
});

test('story advancement is limited to one main section per local date, including direct choice and side-quest returns', () => {
  const vm=require('node:vm'),source=read('js/core/story-engine.js');
  const start=source.indexOf('function getStoryAdvanceDecision('),open=source.indexOf('{',start);
  assert.notEqual(start,-1);
  let depth=0,end=-1;
  for(let i=open;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0){end=i+1;break;}}
  const ctx=vm.createContext({});
  vm.runInContext(source.slice(start,end)+';globalThis.decide=getStoryAdvanceDecision;',ctx);
  const base={target:5000,progress:5000,choiceRequired:true,selectedChoice:'1',bossEncounter:false,bossDefeated:false,recovery:false,isLastScene:false};
  assert.equal(ctx.decide({...base,alreadyAdvancedToday:false}).allowed,true);
  const locked=ctx.decide({...base,alreadyAdvancedToday:true});
  assert.equal(locked.allowed,false);
  assert.equal(locked.reason,'daily_limit');
  assert.equal(locked.consume,0);
});

test('all 141 book choices obey the same step and Side Quest gates', () => {
  const book=read('story/a_link_to_the_past.txt'),source=read('js/core/story-engine.js');
  const vm=require('node:vm'),start=source.indexOf('function getStoryAdvanceDecision('),open=source.indexOf('{',start);
  let depth=0,end=-1;
  for(let i=open;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0){end=i+1;break;}}
  const ctx=vm.createContext({});
  vm.runInContext(source.slice(start,end)+';globalThis.decide=getStoryAdvanceDecision;',ctx);
  const choices=[...book.matchAll(/^\s*\d+\.\s*(.+?)\s*$/gm)];
  assert.equal(choices.length,141);
  // 18 markers: Phase B restored the 1.6 Kakariko detour from PR #151 and
  // 14.3 carries both optional upgrades plus a main-route continuation.
  assert.equal(choices.filter(m=>/\(Side Quest\)/i.test(m[1])).length,18);
  for(const [index,match] of choices.entries()){
    const pending=/\(Side Quest\)/i.test(match[1]);
    const selected=pending?'2:pending:checklist:heart_05':'1';
    assert.equal(ctx.decide({target:5000,progress:4999,choiceRequired:true,selectedChoice:selected,bossEncounter:false,bossDefeated:false}).allowed,false,'choice '+(index+1)+' bypassed steps');
    assert.equal(ctx.decide({target:5000,progress:5000,choiceRequired:true,selectedChoice:selected,bossEncounter:false,bossDefeated:false}).allowed,!pending,'pending choice '+(index+1)+' should wait');
    assert.equal(ctx.decide({target:5000,progress:5000,choiceRequired:true,selectedChoice:'2',bossEncounter:false,bossDefeated:false}).allowed,true);
  }
});

test('story parser preserves the printed choice number when source choices are out of order',()=>{
  const source=read('js/core/story-engine.js');
  const book=['ΚΕΦΑΛΑΙΟ 1: T','Ενότητα 1.2: T','Κείμενο.','ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:','2. Παράκαμψη (Side Quest).','1. Κύρια διαδρομή.',...Array.from({length:13},(_,i)=>`ΚΕΦΑΛΑΙΟ ${i+2}: T\nΕνότητα ${i+2}.1: T\nΚείμενο.`)].join('\n');
  const vm=require('node:vm'),start=source.indexOf('function parseStoryBookSections('),open=source.indexOf('{',start);
  let depth=0,end=-1;
  for(let i=open;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0){end=i+1;break;}}
  assert.notEqual(end,-1);
  const quests=Array.from({length:14},(_,i)=>({chapter:i+1,missions:[],completion_events:[]}));
  const ctx=vm.createContext({QUESTS:quests,cleanStoryChoiceText:value=>value,cleanStoryHeading:value=>value,cleanStoryNarrative:value=>value});
  vm.runInContext(source.slice(start,end)+';globalThis.parse=parseStoryBookSections;',ctx);
  const scenes=ctx.parse(book).flatMap(chapter=>chapter.scenes);
  const scene=scenes.find(item=>item.section_number==="1.2");
  const sideQuestChoice=scene.choices.find(choice=>choice.requires_side_quest);
  assert.equal(sideQuestChoice.id,"1","keep legacy stored choice IDs stable");
  assert.equal(sideQuestChoice.source_number,"2","retain the number printed in the book");
  assert.ok(sideQuestChoice.event_id.endsWith("_1"),"keep existing event IDs stable");
});

test('a pending Side Quest resolves only after its exact selected mission completes', () => {
  const source=read('js/inventory/quests-inventory.js');
  const extract=signature=>{
    const start=source.indexOf(signature);assert.notEqual(start,-1);
    const open=source.indexOf('{',start);let depth=0;
    for(let i=open;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0)return source.slice(start,i+1);}
    throw new Error('Unclosed '+signature);
  };
  const vm=require('node:vm'),ctx=vm.createContext({});
  vm.runInContext(extract('function bindPendingStoryChoiceToSideQuest(')+'\n'+extract('function isMatchingPendingSideQuest(')+';globalThis.api={bind:bindPendingStoryChoiceToSideQuest,match:isMatchingPendingSideQuest};',ctx);
  const bound=ctx.api.bind('2:pending','checklist','heart_05');
  assert.equal(bound,'2:pending:checklist:heart_05');
  assert.equal(ctx.api.match(bound,'checklist','heart_05'),true);
  assert.equal(ctx.api.match(bound,'mission','ch01_step_10'),false);
  assert.equal(ctx.api.match(bound,'checklist','heart_06'),false);
});

test('the campaign progress scale and 30-day final unlock remain unchanged', () => {
  const steps=read('js/core/activity-steps.js'),game=read('js/core/game-state.js'),quest=read('js/inventory/quests-inventory.js');
  assert.match(steps,/const CAMPAIGN_TOTAL_STEPS = 1000000;/);
  assert.match(steps,/Math\.min\(CAMPAIGN_TOTAL_STEPS/);
  assert.match(game,/chapter >= 14 && getCampaignDayNumber\(\) < 30/);
  assert.match(quest,/chapter>=14/);
});

test('schema 7 player saves migrate chapter indices and completed story scenes without losing progress', () => {
  const source=read('js/core/game-state.js');
  const start=source.indexOf('function migrateZeldaChapterProgress('),open=source.indexOf('{',start);
  assert.notEqual(start,-1);
  let depth=0,end=-1;
  for(let i=open;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0){end=i+1;break;}}
  const vm=require('node:vm'),ctx=vm.createContext({});
  vm.runInContext(source.slice(start,end)+';globalThis.migrate=migrateZeldaChapterProgress;',ctx);
  const old={schemaVersion:7,chapter:13,activeQuestIndex:12,completedChapters:[1,9,10,11,12,13],completedMissionSteps:['book_ch10_sec_02','book_ch13_sec_05','ch01_step_17'],storyChoiceSelections:{book_ch10_sec_02:'2:pending',book_ch13_sec_05:'1'},battleState:{retryChapter:13},unlockedItems:['Lamp','Book of Mudora','Power Glove','Moon Pearl','Magic Hammer',"Titan's Mitt",'Hookshot','Pegasus Boots','Magic Mirror',"Zora's Flippers",'Ether Medallion','Quake Medallion','Ice Rod','Fire Rod','Cane of Somaria','Silver Arrows','Ice Palace Big Key','Turtle Rock Big Key',"Ganon's Tower Big Key",'Shovel','Flute',"Fighter's Sword","Fighter's Shield",'Boomerang','Bow','Master Sword','Tempered Sword','Golden Sword','Red Shield','Mirror Shield','Blue Mail','Red Mail','Magical Boomerang','Half Magic','Big Key'],completedOptionalSteps:['quest_super_bomb','quest_blacksmith_reunion'],completedStoryEvents:[]};
  const next=ctx.migrate(old);
  assert.equal(next.schemaVersion,12);
  assert.equal(next.chapter,14);
  assert.equal(next.activeQuestIndex,13);
  assert.deepEqual(Array.from(next.completedChapters),[1,9,11,12,13,14]);
  assert.deepEqual(Array.from(next.completedMissionSteps),['book_ch11_sec_02','book_ch14_sec_05','ch01_step_17']);
  assert.equal(next.storyChoiceSelections.book_ch11_sec_02,'2:pending');
  assert.equal(next.storyChoiceSelections.book_ch14_sec_05,'1');
  assert.equal(next.battleState.retryChapter,14);
  for(const eventId of ['lamp_obtained','book_of_mudora_used','power_glove_obtained','moon_pearl_obtained','magic_hammer_obtained','titans_mitt_obtained','hookshot_obtained','pegasus_boots_obtained','magic_mirror_obtained','zora_flippers_obtained','ether_medallion_obtained','quake_medallion_obtained','ice_rod_obtained','fire_rod_obtained','cane_of_somaria_obtained','master_sword_obtained','silver_arrows_obtained','ice_palace_big_key_obtained','turtle_rock_big_key_obtained','ganons_tower_big_key_obtained','half_magic_obtained','shovel_obtained','flute_obtained','super_bomb_delivered','dark_blacksmith_freed','bow_obtained','master_sword_claimed']) {
    assert.ok(Array.from(next.completedStoryEvents).includes(eventId),'legacy item should backfill '+eventId);
  }
  assert.equal(ctx.migrate(next),next,'schema 12 saves are not shifted twice');
});

test('all 71 story sections are strictly ordered and every section has exactly two choices', () => {
  const book=read('story/a_link_to_the_past.txt');
  const sections=[...book.matchAll(/^Ενότητα\s+(\d+)\.(\d+):/gm)].map(m=>[Number(m[1]),Number(m[2])]);
  const expected=[];
  for(let chapter=1;chapter<=14;chapter++)for(let section=1;section<=(chapter===1?6:5);section++)expected.push([chapter,section]);
  assert.deepEqual(sections,expected);
  const lines=book.split(/\r?\n/),blocks=[];
  for(let i=0;i<lines.length;i++){
    if(!/^Ενότητα\s+\d+\.\d+:/.test(lines[i].trim()))continue;
    let end=i+1;
    while(end<lines.length&&!/^Ενότητα\s+\d+\.\d+:/.test(lines[end].trim())&&!/^ΚΕΦΑΛΑΙΟ\s+\d+:/.test(lines[end].trim()))end++;
    blocks.push(lines.slice(i,end).join('\n'));
  }
  assert.equal(blocks.length,71);
  for(const [index,block] of blocks.entries()){
    const count=[...block.matchAll(/^\s*\d+\.\s+.+$/gm)].length;
    const sectionNumber=sections[index].join('.');
    const expectedCount=index===blocks.length-1?0:(sectionNumber==='14.3'?3:2);
    assert.equal(count,expectedCount,'choice count in section '+sectionNumber);
  }
  const chapter6=book.slice(book.indexOf('ΚΕΦΑΛΑΙΟ 6:'),book.indexOf('ΚΕΦΑΛΑΙΟ 7:'));
  assert.doesNotMatch(chapter6,/Μαγικό Σφυρί/);
});

test('the seventh crystal frees Princess Zelda, the seventh maiden, and the final epilogue restores Hyrule', () => {
  const book=read('story/a_link_to_the_past.txt');
  const chapter13=book.slice(book.indexOf('ΚΕΦΑΛΑΙΟ 13:'),book.indexOf('ΚΕΦΑΛΑΙΟ 14:'));
  const chapter14=book.slice(book.indexOf('ΚΕΦΑΛΑΙΟ 14:'));
  assert.doesNotMatch(chapter13,/πριγκίπισσα Zelda|πριγκίπισσα Ζέλντα/,'Zelda remains captive until the final tower');
  assert.match(chapter13,/έβδομη απόγονος των σοφών/);
  assert.match(chapter13,/έβδομος κρύσταλλος έσπασε/);
  assert.match(chapter14,/πριγκίπισσα Zelda/);
  assert.match(chapter14,/επτά γυναίκες/);
  const quests=json('data/runtime/quest_index_v2.json');
  assert.ok(quests.main_quests.find(q=>q.chapter===13).required_events.includes('maiden_7_rescued'));
  assert.ok(quests.main_quests.find(q=>q.chapter===14).major_items.includes('Red Mail'));
  assert.ok(quests.main_quests.find(q=>q.chapter===14).major_items.includes('Golden Sword'));
  const engine=read('js/core/story-engine.js');
  assert.ok(engine.includes('"13.5":["Crystal 7","Heart Container","Seventh Maiden rescued","Rupees 100"]'));
  assert.ok(engine.includes('event_ids:last&&Array.isArray(chapterQuest?.completion_events)'));
});

test('equipment does not appear before its story acquisition scene', () => {
  const book=read('story/a_link_to_the_past.txt');
  const chapter6=book.slice(book.indexOf('ΚΕΦΑΛΑΙΟ 6:'),book.indexOf('ΚΕΦΑΛΑΙΟ 7:'));
  const chapter7=book.slice(book.indexOf('ΚΕΦΑΛΑΙΟ 7:'),book.indexOf('ΚΕΦΑΛΑΙΟ 8:'));
  const chapter8=book.slice(book.indexOf('ΚΕΦΑΛΑΙΟ 8:'),book.indexOf('ΚΕΦΑΛΑΙΟ 9:'));
  assert.doesNotMatch(book.slice(book.indexOf('ΚΕΦΑΛΑΙΟ 4:'),book.indexOf('ΚΕΦΑΛΑΙΟ 8:')),/Hookshot|Γάντζο/);
  assert.ok(book.includes('Ενότητα 4.3: Το Κλειδωμένο Μεγάλο Σεντούκι'));
  assert.doesNotMatch(chapter6,/Γάντζο|Μαγικό Σφυρί/);
  assert.doesNotMatch(chapter7.slice(0,chapter7.indexOf('Ενότητα 7.3:')),/Μαγικό Σφυρί/);
  assert.doesNotMatch(chapter7,/Γάντζο/);
  assert.doesNotMatch(chapter8.slice(0,chapter8.indexOf('Ενότητα 8.3:')),/Γάντζο|Hookshot/);
});

test('crystal and maiden milestones advance in the canonical order', () => {
  const book=read('story/a_link_to_the_past.txt');
  const chapter11=book.slice(book.indexOf('ΚΕΦΑΛΑΙΟ 11:'),book.indexOf('ΚΕΦΑΛΑΙΟ 12:'));
  const chapter12=book.slice(book.indexOf('ΚΕΦΑΛΑΙΟ 12:'),book.indexOf('ΚΕΦΑΛΑΙΟ 13:'));
  const chapter13=book.slice(book.indexOf('ΚΕΦΑΛΑΙΟ 13:'),book.indexOf('ΚΕΦΑΛΑΙΟ 14:'));
  assert.match(chapter11,/πέμπτος κρύσταλλος έσπασε/);
  assert.match(chapter11,/η πέμπτη απόγονος των σοφών ελευθερώθηκε/);
  assert.match(chapter12,/6ο ΚΡΥΣΤΑΛΛΙΝΟ ΠΑΛΑΤΙ/);
  assert.match(chapter12,/Η έκτη απόγονος των σοφών ελευθερώθηκε/);
  assert.match(chapter13,/7ο ΚΡΥΣΤΑΛΛΙΝΟ ΠΑΛΑΤΙ/);
  assert.match(chapter13,/Ο έβδομος κρύσταλλος έσπασε/);
  assert.match(chapter13,/τελευταία απόγονο των σοφών/);
  assert.match(chapter13,/Ζέλντα/);
  assert.match(chapter13,/έβδομη απόγονος των σοφών/);
  assert.match(chapter13,/Μπλε Χιτώνα/);
  assert.match(chapter11,/Μπλε Χιτώνα/);
});

test('main-story completion records the chapter quest events even when mission metadata also has event arrays', () => {
  const source=read('js/inventory/quests-inventory.js');
  assert.match(source,/Array\.isArray\(mission\.event_ids\)/);
  assert.match(source,/Array\.isArray\(mission\.events\)/);
  assert.match(source,/Array\.isArray\(scene\.event_ids\)/);
  const engine=read('js/core/story-engine.js');
  assert.match(engine,/event_ids:last&&Array\.isArray\(chapterQuest\?\.completion_events\)/);
});

test('all dungeon Big Chest items are awarded only after the matching Big Key',()=>{
 const engine=read('js/core/story-engine.js');
 const book=read('story/a_link_to_the_past.txt');
 const pairs=[
  ['2.3','2.4','Bow','Big Key'],
  ['3.3','3.4','Power Glove','Big Key'],
  ['4.3','4.4','Moon Pearl','Big Key'],
  ['7.3','7.4','Magic Hammer','Big Key'],
  ['8.3','8.4','Hookshot','Big Key'],
  ['9.3','9.4','Fire Rod','Big Key'],
  ['10.3','10.4',"Titan's Mitt",'Big Key'],
  ['11.3','11.4','Blue Mail','Ice Palace Big Key'],
  ['12.3','12.4','Cane of Somaria','Big Key'],
  ['13.3','13.4','Mirror Shield','Turtle Rock Big Key'],
  ['14.3','14.4','Red Mail',"Ganon's Tower Big Key"]
 ];
 const start=engine.indexOf('const rewardsBySection='),open=engine.indexOf('{',start);
 let depth=0,end=-1;
 for(let i=open;i<engine.length;i++){if(engine[i]==='{')depth++;else if(engine[i]==='}'&&--depth===0){end=i+1;break;}}
 const rewards=Function('return ('+engine.slice(open,end)+')')();
 const storyTerms={
  Bow:'Τόξο','Power Glove':'Γάντια της Δύναμης','Moon Pearl':'Μαγική Πέρλα',
  'Magic Hammer':'Μαγικό Σφυρί',Hookshot:'Γάντζο','Fire Rod':'Πύρινο Ράβδο',
  "Titan's Mitt":"Γάντια του Τιτάνα",'Blue Mail':'Μπλε Χιτώνα',
  'Cane of Somaria':'Μαγικό Μπαστούνι της Σομάρια',
  'Mirror Shield':'Ασπίδα του Καθρέφτη','Red Mail':'Κόκκινος Χιτώνας'
 };
 for(const [early,key,item,bigKey] of pairs){
  assert.ok(!(rewards[early]||[]).includes(item),early+' must not grant '+item+' before the Big Key');
  assert.ok((rewards[key]||[]).includes(item),key+' must grant '+item+' after unlocking the Big Chest');
  assert.ok((rewards[key]||[]).includes(bigKey),key+' must grant the corresponding Big Key');
  assert.match(bookSection(book,early),/κλειδωμένο|κλειδωμένη|δεν άνοιγε|δεν μπορούσε[^.]*να το ανοίξει/i,early+' describes the locked Big Chest');
  assert.ok(new RegExp(storyTerms[item],'i').test(bookSection(book,key)),key+' narrates the item acquisition after the key');
 }
});

test('checklist side quests persist every declared story event, including the Old Man route unlock', () => {
  const source=read('js/inventory/quests-inventory.js');
  const start=source.indexOf('function recordChecklistStoryEvents('),open=source.indexOf('{',start);
  assert.notEqual(start,-1);
  let depth=0,end=-1;
  for(let i=open;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0){end=i+1;break;}}
  const vm=require('node:vm'),ctx=vm.createContext({completedStoryEvents:new Set()});
  vm.runInContext(source.slice(start,end)+';globalThis.record=recordChecklistStoryEvents;',ctx);
  ctx.record({event_ids:['old_man_route_completed'],completes_event:'second_event',events:['third_event']});
  assert.deepEqual(Array.from(ctx.completedStoryEvents).sort(),['old_man_route_completed','second_event','third_event']);
});

test('the Old Man side quest grants Magic Mirror and unlocks the Dark World without blocking later return', () => {
  const quests=json('data/runtime/quest_index_v2.json'),game=read('js/core/game-state.js'),inventory=read('js/inventory/quests-inventory.js');
  const group=quests.optional_checklist.find(g=>g.id==='named_side_quests');
  const oldMan=group.items.find(x=>x.id==='quest_old_man_route');
  assert.ok(oldMan);
  assert.equal(oldMan.reward,'Magic Mirror');
  assert.ok(oldMan.event_ids.includes('old_man_route_completed'));
  assert.ok(quests.main_quests.find(q=>q.chapter===7).unlock_events.includes('old_man_route_completed'));
  assert.ok(!quests.main_quests.find(q=>q.chapter===4).completion_events.includes('old_man_route_completed'));
  assert.match(game,/unlockEvents\.every\(eventId=>hasZeldaStoryEvent\(eventId\)\)/);
  assert.match(inventory,/Πριν ανοίξει ο Σκοτεινός Κόσμος/);
});

test('active checklist side quest keeps its category expanded after mission rerender',()=>{
 const inventory=read('js/inventory/quests-inventory.js');
 assert.match(inventory,/items\.some\(item=>activeSideQuestType===\"checklist\"&&activeSideQuestId===item\.id\)\?' open':''/);
 assert.match(inventory,/renderSideQuestAction\(\"checklist\",item,complete/);
});

test('Dark World entry requires the Old Man event, and campaign chapters have no calendar-day gate', () => {
  const source=read('js/core/game-state.js'),start=source.indexOf('function isZeldaChapterUnlocked('),open=source.indexOf('{',start);
  assert.notEqual(start,-1);
  let depth=0,end=-1;
  for(let i=open;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0){end=i+1;break;}}
  const vm=require('node:vm'),ctx=vm.createContext({
    QUESTS:Array.from({length:14},(_,i)=>({chapter:i+1,unlock_events:i===6?['old_man_route_completed']:[]})),
    completedChapters:new Set(Array.from({length:13},(_,i)=>i+1)),
    completedStoryEvents:new Set(),
    getCampaignDayNumber:()=>0,
    hasZeldaStoryEvent:id=>ctx.completedStoryEvents.has(id)
  });
  vm.runInContext(source.slice(start,end)+';globalThis.canUnlock=isZeldaChapterUnlocked;',ctx);
  assert.equal(ctx.canUnlock(6),false,'Dark World must stay locked without the Magic Mirror side quest');
  ctx.completedStoryEvents.add('old_man_route_completed');
  assert.equal(ctx.canUnlock(6),true,'Old Man side quest unlocks Dark World entry');
  assert.equal(ctx.canUnlock(13),true,'Ganon Tower unlocks after prior chapters regardless of elapsed days');
});


test('activity credit subtracts reset baselines and never advances two story sections from one date', () => {
  const account=read('js/account/account-sync.js');
  const activity=read('js/core/activity-steps.js');
  const start=account.indexOf('function applyPendingZeldaActivitySteps');
  const end=account.indexOf('function renderZeldaAccount',start);
  const processor=account.slice(start,end);
  assert.match(processor,/sourceTotal-baseline/);
  assert.match(processor,/zeldaApplyingPendingActivitySteps/);
  assert.match(processor,/zeldaStoryAdvancedByDate\[date\]!==true/);
  const loopStart=processor.indexOf('for(const row of rows)');
  const loopEnd=processor.indexOf('\n      localStorage.setItem(zeldaAppliedKey("sideQuestOnlyDates")',loopStart);
  assert.ok(loopStart>=0&&loopEnd>loopStart);
  assert.doesNotMatch(processor.slice(loopStart,loopEnd),/\breturn\b/);
  assert.match(activity,/storyAdvancedByDate/);
  assert.match(activity,/zeldaSideQuestOnlyDates/);
  assert.match(account,/addSteps\(amount,\{recordActivity:false\}\)/);
});

test('chapter transition consumes a completed boss-scene step day before resetting scene progress', () => {
  const inventory=read('js/inventory/quests-inventory.js');
  const start=inventory.indexOf('async function goToZeldaQuest');
  const end=inventory.indexOf('function renderQuest',start);
  const transition=inventory.slice(start,end);
  assert.match(transition,/if\(index>activeQuestIndex\)/);
  assert.match(transition,/const previousScene=previousScenes\[storySceneIndex\]/);
  assert.match(transition,/const bossWon=encounterIds\.length>0&&encounterIds\.every/);
  assert.match(transition,/const chapterComplete=chapterEnding&&stepsReady&&\(encounterIds\.length\?bossWon:true\)/);
  assert.match(transition,/appliedToday>0&&!isDeathLostDay\(date\)&&zeldaSideQuestOnlyDates\[date\]!==true/);
  assert.match(transition,/zeldaStoryAdvancedByDate\[date\]=true/);
  assert.ok(transition.indexOf('zeldaStoryAdvancedByDate[date]=true')<transition.indexOf('storySceneSteps = 0'),
    'the completed chapter day must be marked before the next scene resets its step progress');
});

test('direct step additions are recorded and scene advances are guarded against re-entry', () => {
  const account=read('js/account/account-sync.js');
  assert.match(account,/window\.ZeldaTraveler\.addSteps=\(delta,options=\{\}\)/);
  assert.match(account,/options\.recordActivity!==false/);
  assert.match(account,/zeldaAppliedKey\("byDate"\)/);
  assert.match(account,/wasApplyingPending/);
});

test('account activity ledgers are persisted and replay resets the location and choices', () => {
  const game=read('js/core/game-state.js');
  assert.match(game,/storyAdvancedByDate: JSON\.parse/);
  assert.match(game,/sideQuestOnlyDates: JSON\.parse/);
  assert.match(game,/zeldaAppliedKey\("storyAdvancedByDate"\)/);
  const replay=game.slice(game.indexOf('function replayZeldaFirstChapter'),game.indexOf('function renderChapterAccessGate'));
  assert.match(replay,/zeldaResetBaselineByDate=\{\[replayToday\]:replayTodaySteps\}/);
  assert.match(replay,/currentAdventureLocation=getChapterTravelLocation\(1,0\)/);
  assert.match(replay,/storyChoiceSelections=\{\}/);
});

test('boss win and loss resolve into distinct persisted outcomes with a real retry path',()=>{
 const story=read('js/core/story-engine.js');
 const start=story.indexOf('document.getElementById("bossFightBtn").addEventListener("click",()=>{');
 const end=story.indexOf('\n  });',start)+5;
 assert.ok(start>=0&&end>start,'boss fight handler must be found using its current event-listener signature');
 const handler=story.slice(start,end);
 const winStart=handler.indexOf('if(won){');
 const lossStart=handler.indexOf('}else{',winStart);
 const win=handler.slice(winStart,lossStart);
 const loss=handler.slice(lossStart);
 assert.match(win,/battleState\.defeatedBosses\.push\(foughtBoss\.id\)/);
 assert.match(win,/completedStoryEvents\.add\(bossEventId\)/);
 assert.match(win,/saveBattleState\(\)/);
 assert.match(loss,/battleState\.retryFromHome=true/);
 assert.match(loss,/registerDeathDayLoss\(\)/);
 assert.match(loss,/battleState\.retryBossId=foughtBoss\.id/);
 assert.match(loss,/battleState\.retryChapter=foughtBoss\.chapter/);
 assert.match(loss,/storySceneSteps=0/);
 assert.match(loss,/worldTravelState\.location="Link's House"/);
 assert.match(loss,/worldTravelState\.isFreeRoam=false/);
 assert.match(handler,/worldTravelState\.encounterHistory\.push/);
 assert.doesNotMatch(loss,/battleState\.defeatedBosses\.push\(foughtBoss\.id\)/);
});

test('boss defeat returns the map marker home and all defeated bosses leave a visible victory state', () => {
  const engine=read('js/core/story-engine.js');
  assert.match(engine,/retryAtHome=!!battleState\.retryFromHome/);
  assert.match(engine,/currentAdventureLocation="Link's House"/);
  const bossFight=engine.slice(engine.indexOf('document.getElementById("bossFightBtn").addEventListener("click"'),engine.indexOf('document.getElementById("bossFightBtn").addEventListener("click"')+9000);
  assert.match(bossFight,/worldTravelState\.isFreeRoam=false/);
  assert.match(bossFight,/worldTravelState\.location="Link's House"/);
  assert.match(bossFight,/worldTravelState\.route=null/);
  assert.match(bossFight,/window\.ZeldaWorldTravel\?\.render\?\.\(\)/);
  assert.match(engine,/Όλες οι αναμετρήσεις αυτού του κεφαλαίου ολοκληρώθηκαν/);
  assert.match(engine,/art\.hidden=false/);
  assert.match(engine,/storySceneImg\.removeAttribute\("src"\)/);
  assert.match(engine,/chapter_summary:String\(chapterQuest\?\.chapter_summary/);
});

test('future chapter side quests stay hidden and an active side quest cannot be silently replaced', () => {
  const inventory=read('js/inventory/quests-inventory.js');
  assert.match(inventory,/if\(!isZeldaChapterUnlocked\(questIndex\)\)return ""/);
  assert.match(inventory,/Έχεις ήδη ενεργή προαιρετική αποστολή/);
  assert.match(inventory,/10:"heart_container_boss_7"/);
  assert.match(inventory,/13:"heart_container_boss_10"/);
  assert.match(inventory,/silver_arrows:"Silver Arrows"/);
  assert.match(inventory,/unlockedItemNames\.add\("Silver Arrows"\)/);
});

test('registration wizard is loaded from one dedicated module only', () => {
  const html=read('index.html');
  const wizard=read('js/account/register-wizard.js');
  const dialogs=read('js/account/account-dialogs.js');
  assert.match(html,/src="\.\/js\/account\/register-wizard\.js(\?v=[^"]*)?"/);
  assert.match(html,/src="\.\/js\/account\/account-dialogs\.js(\?v=[^"]*)?"/);
  assert.match(wizard,/window\.openZeldaRegisterWizard/);
  assert.doesNotMatch(dialogs,/window\.openZeldaRegisterWizard/);
});

test('item detail lookup resolves numbered crystals and named pendants to canonical descriptions', () => {
  const source=read('js/inventory/item-details.js');
  assert.ok(source.includes('/^Crystal\\s+\\d+$/i.test(name)'));
  assert.ok(source.includes('/^Pendant\\s+of\\s+/i.test(name)'));
  assert.match(source,/"Golden Sword"/);
  assert.match(source,/"Tempered Sword"/);
  assert.match(source,/"Bombs"/);
});


test('a committed story choice can be cleared without deleting side-quest progress', () => {
  const engine=read('js/core/story-engine.js');
  assert.match(engine,/data-clear-story-choice/);
  assert.match(engine,/delete storyChoiceSelections\[sceneId\]/);
  const inventory=read("js/inventory/quests-inventory.js");
  assert.match(inventory,/sideQuestProgressById\[key\]/);
  assert.doesNotMatch(engine,/sideQuestProgressById\s*=\s*\{\}/);
  assert.match(engine,/zeldaTravelerActiveSideQuestId/);
});


test('Magic Mirror, medallions and Flute are acquired before their canonical uses without circular side-quest locks', () => {
  const book=read('story/a_link_to_the_past.txt');
  const section=(number) => {
    const start=book.indexOf('Ενότητα '+number+':');
    assert.notEqual(start,-1,'missing story section '+number);
    const candidates=[
      book.indexOf(String.fromCharCode(10)+'Ενότητα ',start+1),
      book.indexOf(String.fromCharCode(10)+'ΚΕΦΑΛΑΙΟ ',start+1)
    ].filter(index=>index>=0);
    return book.slice(start,candidates.length?Math.min(...candidates):book.length);
  };
  assert.match(section('4.1'),/Μαγικό Κάτοπτρο/);
  assert.match(section('7.1'),/φλογέρα/);
  assert.match(section('7.1'),/Quake Fish/);
  assert.match(section('12.1'),/Μενταγιόν του Αιθέρα/);
  assert.match(section('12.1'),/Βιβλίο του Μούντορ/);
  assert.match(section('13.1'),/Μενταγιόν του Σεισμού/);
  assert.match(section('13.1'),/Quake Fish/);
  assert.match(section('14.5'),/Αν τον είχε βοηθήσει να βρει τη χαμένη φλογέρα/);
  assert.match(section('14.5'),/Η φλογέρα θα έκανε το ταξίδι ευκολότερο, αλλά δεν ήταν απαραίτητη/);

  const quests=json('data/runtime/quest_index_v2.json');
  const group=id=>quests.optional_checklist.find(x=>x.id===id);
  const item=(groupId,id)=>group(groupId).items.find(x=>x.id===id);
  const shovel=item('permanent_items','item_shovel');
  assert.equal(shovel.reward,'Shovel');
  assert.equal(shovel.requires_event,undefined);
  assert.equal(shovel.completes_event,'flute_boy_shovel_given');
  const flute=item('named_side_quests','quest_flute_boy');
  assert.equal(flute.requires_event,undefined);
  assert.equal(flute.completes_event,'flute_boy_event_completed');
  assert.equal(flute.reward,'Flute');
  assert.equal(item('permanent_items','item_flute').requires_event,'flute_boy_event_completed');
  assert.equal(item('magic_medallions','medallion_quake').requires_event,'agahnim_first_defeated');
  assert.deepEqual(item('magic_medallions','medallion_ether').requires_items,['Book of Mudora','Master Sword']);
});

test('named optional quest prerequisites are acyclic and linked bottle completion is awarded once', () => {
  const quests=json('data/runtime/quest_index_v2.json');
  const group=id=>quests.optional_checklist.find(x=>x.id===id);
  const item=(groupId,id)=>group(groupId).items.find(x=>x.id===id);
  assert.equal(item('permanent_items','item_mushroom').reward,'Mushroom');
  const mushroom=item('named_side_quests','quest_mushroom_trade');
  assert.deepEqual(mushroom.requires_items,['Mushroom']);
  assert.equal(mushroom.requires_event,undefined);
  assert.equal(mushroom.completes_event,'mushroom_delivered');
  const blacksmith=item('named_side_quests','quest_blacksmith_reunion');
  assert.deepEqual(blacksmith.requires_items,["Titan's Mitt"]);
  assert.equal(blacksmith.requires_event,undefined);
  assert.equal(blacksmith.completes_event,'dark_blacksmith_freed');
  assert.equal(item('equipment_upgrades','upgrade_sword_tempered').requires_event,'dark_blacksmith_freed');
  const purple=item('named_side_quests','quest_purple_chest');
  assert.deepEqual(purple.requires_items,["Titan's Mitt",'Magic Mirror']);
  assert.equal(purple.requires_event,'dark_blacksmith_freed');
  assert.equal(purple.completes_event,'purple_chest_acquired');
  assert.deepEqual(purple.completes_checklist_ids,['bottle_04']);
  assert.equal(item('bottles','bottle_04').reward,'Bottle');
  assert.equal(item('bottles','bottle_04').requires_event,'purple_chest_acquired');
  assert.equal(item('bottles','bottle_04').requires_items.includes('Flute'),false);
  const superBomb=item('named_side_quests','quest_super_bomb');
  assert.deepEqual(superBomb.requires_items,['Super Bomb']);
  assert.equal(superBomb.requires_event,undefined);
  assert.equal(superBomb.completes_event,'super_bomb_delivered');
  const game=read('js/core/game-state.js');
  assert.equal(game.includes('mushroom_delivered: "ch01_step_17"'),false);
  const inventory=read('js/inventory/quests-inventory.js');
  assert.match(inventory,/completes_checklist_ids/);
  assert.ok(inventory.includes('sideQuestRequirementsMet(linked)'));
});

test('Pyramid of Power upgrades require the delivered Super Bomb and shop chapter gates match Ice Palace and Misery Mire', () => {
  const quests=json('data/runtime/quest_index_v2.json');
  const group=id=>quests.optional_checklist.find(x=>x.id===id);
  const item=(groupId,id)=>group(groupId).items.find(x=>x.id===id);
  assert.equal(item('equipment_upgrades','upgrade_sword_golden').requires_event,'super_bomb_delivered');
  assert.equal(item('equipment_upgrades','upgrade_silver_arrows').requires_event,'super_bomb_delivered');
  const shop=json('data/runtime/shop_catalog_v1.json');
  const superBomb=shop.shops.flatMap(x=>x.wares||[]).find(x=>x.id==='super_bomb');
  assert.deepEqual(superBomb.requiresChapters,[11,12]);
});


test('Silver Arrows remain optional until Ganon while Red Mail is gated by Ganon Tower Big Key',()=>{
 const engine=read('js/core/story-engine.js');
 assert.ok(engine.includes('"14.4":["Ganon\'s Tower Big Key","Red Mail"]'));
 assert.equal(engine.includes('"14.3":["Red Mail"]'),false);
 assert.equal(engine.includes('"14.3":["Red Mail","Silver Arrows","Golden Sword"]'),false);
 const book=read('story/a_link_to_the_past.txt');
 const section=bookSection(book,'14.3');
 assert.match(section,/Τα Ασημένια Βέλη ήταν απαραίτητα για να καταφέρει το τελικό χτύπημα/i);
 assert.match(section,/προαιρετική αναβάθμιση/);
 assert.match(section,/Κόκκινο Χιτώνα/);
 assert.match(section,/Ο χάρτης επιβεβαίωνε ότι απαιτούσε το Μεγάλο Κλειδί του πύργου/i);
 assert.match(bookSection(book,'14.4'),/Μεγάλο Κλειδί[\s\S]*Κόκκινος Χιτώνας/);
 assert.match(bookSection(book,'14.4'),/Αν είχε αποκτήσει το Χρυσό Σπαθί, θα το χρησιμοποιούσε αντί του Master Sword/);
 const battle=json('data/runtime/battle_system_v1.json');
 const ganon=battle.bosses.find(x=>x.id==='ganon');
 assert.ok(ganon.helpful_items.some(x=>x.id==='silver_arrows'&&x.required===true));
 assert.ok(ganon.helpful_items.some(x=>x.id==='sword_upgrade'&&x.required!==true));
});


test('main dungeons cannot unlock before their canonical required items are acquired', () => {
  const quests=json('data/runtime/quest_index_v2.json');
  const group=id=>quests.optional_checklist.find(x=>x.id===id);
  const item=(groupId,id)=>group(groupId).items.find(x=>x.id===id);
  const chapter=number=>quests.main_quests.find(x=>x.chapter===number);
  assert.ok(chapter(8).unlock_events.includes('zora_flippers_obtained'));
  assert.equal(item('permanent_items','item_flippers').reward,"Zora's Flippers");
  assert.equal(item('permanent_items','item_flippers').completes_event,'zora_flippers_obtained');
  assert.ok(chapter(12).unlock_events.includes('ether_medallion_obtained'));
  assert.equal(item('magic_medallions','medallion_ether').completes_event,'ether_medallion_obtained');
  assert.ok(chapter(13).unlock_events.includes('quake_medallion_obtained'));
  assert.ok(chapter(13).unlock_events.includes('ice_rod_obtained'));
  assert.equal(item('magic_medallions','medallion_quake').completes_event,'quake_medallion_obtained');
  assert.equal(item('permanent_items','item_ice_rod').reward,'Ice Rod');
  assert.equal(item('permanent_items','item_ice_rod').completes_event,'ice_rod_obtained');
  const battle=json('data/runtime/battle_system_v1.json');
  const trinexx=battle.bosses.find(x=>x.id==='trinexx');
  assert.ok(trinexx.helpful_items.some(x=>x.id==='fire_rod'&&x.required));
  assert.ok(trinexx.helpful_items.some(x=>x.id==='ice_rod'&&x.required));
  assert.match(bookSection(read('story/a_link_to_the_past.txt'),'8.1'),/Πτερύγια των Zora/);
  assert.match(bookSection(read('story/a_link_to_the_past.txt'),'11.1'),/Ράβδος του Πάγου/);
});

function bookSection(book,number) {
  const start=book.indexOf('Ενότητα '+number+':');
  assert.notEqual(start,-1);
  const candidates=[
    book.indexOf(String.fromCharCode(10)+'Ενότητα ',start+1),
    book.indexOf(String.fromCharCode(10)+'ΚΕΦΑΛΑΙΟ ',start+1)
  ].filter(index=>index>=0);
  return book.slice(start,candidates.length?Math.min(...candidates):book.length);
}


test('book narrative removes visible step counters, heart HUD and combat odds', () => {
  const book=read('story/a_link_to_the_past.txt');
  // Narrative footsteps ("ένα βήμα πίσω") are story prose; only numeric
  // step counters / HUD wording are banned.
  assert.doesNotMatch(book,/\d+\s*βήματα|βήματα που (?:απομένουν|μένουν)|υπόλοιπα βήματα|Καρδιά Αντοχής|καρδιές αντοχής|πιθανότητες του Λινκ/iu);
  const headings=book.split(String.fromCharCode(10)).filter(line=>/^Ενότητα \d+\.\d+:/.test(line));
  assert.equal(headings.length,71);
  for(let i=0;i<headings.length;i++) {
    const start=book.indexOf(headings[i]);
    const next=i+1<headings.length?book.indexOf(headings[i+1],start+1):book.length;
    const words=book.slice(start,next).replace(/^Ενότητα[^\n]*\n/,'').split(/\s+/).filter(Boolean);
    assert.ok(words.length>=50,headings[i]+' should remain a substantial story section');
  }
});

test('Flute Boy and bird side quest follows the Light World sequence', () => {
  const quests=json('data/runtime/quest_index_v2.json');
  const group=id=>quests.optional_checklist.find(x=>x.id===id);
  const item=(groupId,id)=>group(groupId).items.find(x=>x.id===id);
  const shovel=item('permanent_items','item_shovel');
  const flute=item('permanent_items','item_flute');
  const sideQuest=item('named_side_quests','quest_flute_boy');
  assert.equal(shovel.completes_event,'flute_boy_shovel_given');
  assert.equal(shovel.requires_event,undefined);
  assert.equal(flute.requires_event,'flute_boy_event_completed');
  assert.deepEqual(sideQuest.requires_items,['Shovel']);
  assert.match(sideQuest.location,/Light World/);
  assert.match(sideQuest.details,/ανεμοδείκτη της Κακαρίκο/);
  const book=read('story/a_link_to_the_past.txt');
  assert.match(book,/φλογέρα.*ανεμοδείκτη της Κακαρίκο/s);
  assert.match(book,/ανεμοδείκτη της Κακαρίκο/);
});

test('Ether, Quake and Trinexx prerequisites remain in canonical order', () => {
  const quests=json('data/runtime/quest_index_v2.json');
  const chapter=n=>quests.main_quests.find(x=>x.chapter===n);
  assert.ok(chapter(12).unlock_events.includes('ether_medallion_obtained'));
  assert.ok(chapter(13).unlock_events.includes('quake_medallion_obtained'));
  assert.ok(chapter(13).unlock_events.includes('ice_rod_obtained'));
  const book=read('story/a_link_to_the_past.txt');
  assert.match(book,/γεφύρι δυτικά του Πύργου της Χέρας/);
  assert.match(book,/πέτρινο κύκλο στα βορειοανατολικά/);
  assert.match(bookSection(book,'11.1'),/Ράβδος του Πάγου[\s\S]*σπηλιά ανατολικά της Λίμνης Hylia/);
});


test('story has no generic next-step filler and no duplicated prerequisite passages', () => {
  const book=read('story/a_link_to_the_past.txt');
  assert.doesNotMatch(book,/προχώρησε προς τον επόμενο στόχο|τα τη διαδρομή|Μια νέα Φυλαχτό|πεντηκοστό βήμα/iu);
  assert.match(bookSection(book,'12.1'),/Μενταγιόν του Αιθέρα/,'Ether prerequisite is explained at the Mire entrance');
  assert.match(bookSection(book,'13.1'),/Ράβδος του Πάγου[\s\S]{0,120}Τράινεξ/,'Ice Rod prerequisite is explained before Turtle Rock');
  assert.match(bookSection(book,'8.1'),/Πτερύγια των Zora/,'Flippers are established before the Swamp Palace');
  const paragraphs=book.split(/\r?\n\s*\r?\n/).map(p=>p.trim()).filter(p=>p.split(/\s+/).length>20);
  const seen=new Set();
  for(const paragraph of paragraphs){assert.ok(!seen.has(paragraph),'duplicated narrative paragraph: '+paragraph.slice(0,100));seen.add(paragraph);}
});


test('story decisions appear directly in the Chronicle and extra-step rewards appear on the Map', () => {
  const html=read('index.html');
  const chronology=html.slice(html.indexOf('id="tab-chronicle"'),html.indexOf('id="tab-items"'));
  const map=html.slice(html.indexOf('id="tab-map"'),html.indexOf('id="tab-chronicle"'));
  const missions=html.slice(html.indexOf('id="tab-missions"'),html.indexOf('id="tab-settings"'));
  assert.match(chronology,/id="storyChoicesPanel"/);
  assert.doesNotMatch(chronology,/id="storyChoicesOpenMissions"/);
  assert.doesNotMatch(missions,/id="storyChoicesPanel"/);
  assert.match(map,/id="dailyBonusExtraProgress"/);
  assert.match(map,/id="dailyBonusExtraFill"/);
  assert.doesNotMatch(missions,/id="dailyBonusExtraProgress"/);
  assert.match(html,/id="storySceneSectionLabel"/);
  assert.match(html,/id="storySceneSectionCount"/);
  const engine=read('js/core/story-engine.js');
  assert.match(engine,/story-choice-prompt/);
  assert.match(engine,/sectionLabel\.textContent="Ενότητα "\+String\(quest\.chapter\)/);
});

test('extra daily exploration rewards unlock in four 500-step increments, dark path manual', () => {
  const bonus=read('js/features/daily-bonus.js');
  assert.match(bonus,/EXTRA_STEP_THRESHOLDS=\[500,1000,1500,2000\]/);
  assert.match(bonus,/record\.extraStepMilestones/);
  assert.doesNotMatch(bonus,/if\(value===500\)[\s\S]{0,400}?enterDarkPath\(date\)/);
  assert.match(bonus,/darkPathStatus="available"/);
  assert.match(bonus,/πάτα για είσοδο/);
  assert.doesNotMatch(bonus,/const THRESHOLDS=\[15,20,25,40\]/);
});


test('extra-step capacity upgrades require the matching item in Link inventory', () => {
  const bonus=read('js/features/daily-bonus.js');
  const shops=read('js/world/town-services.js');
  const inventory=read('js/inventory/quests-inventory.js');
  const account=read('js/account/account-sync.js');
  assert.match(bonus,/owned\.has\("Bombs"\)/);
  assert.match(bonus,/owned\.has\("Bow"\)/);
  assert.match(bonus,/Αναμονή εξοπλισμού/);
  assert.match(shops,/unlockedItemNames\.add\("Bombs"\)/);
  assert.match(inventory,/ZeldaDailyBonus\?\.refreshPendingRewards/);
  assert.match(account,/unlockBossItem=id=>[\s\S]*?refreshPendingRewards/);
});


test('extra-step reward cards use Style 01 copied from the wooden map stats ribbon', () => {
  const html=read('index.html');
  const centralTheme=read('css/theme/style-01-system.css');
  const bonus=read('js/features/daily-bonus.js');
  assert.match(html, /design-styles\.css\?v=\d+/);
  assert.match(centralTheme,/--style-01-background: linear-gradient\(180deg,#4b311b 0%,#2b1a0e 100%\)/);
  assert.match(centralTheme,/--style-01-border: #c8963e/);
  assert.match(centralTheme,/--style-01-text: #fff6df/);
  assert.match(centralTheme,/--style-01-shadow: 0 5px 13px rgba\(0,0,0,\.42\), inset 0 1px 0 rgba\(255,245,205,\.2\)/);
  assert.doesNotMatch(centralTheme,/#41663b|#24482c|#15341f/);
  assert.match(bonus,/daily-bonus-milestone style-01/);
  assert.match(html,/daily-bonus-extra-progress style-01/);
});

test('regional shop rendering supports every shop at the current location', () => {
  const source = read('js/world/town-services.js');
  assert.match(source, /function shopsForLocation\(\)/);
  assert.match(source, /filter\(shop=>shop\.locations\.includes\(location\)\)/);
  assert.match(source, /shops\.map\(shop=>/);
  assert.match(source, /data-buy-shop=/);
  assert.match(source, /buy\(button\.dataset\.buyShop,button\.dataset\.buyWare\)/);
});

test('the Hyrule travel and equipment headings use Style 01', () => {
  const html = read('index.html');
  const equipment = read('js/inventory/equipment-system.js');
  const css = read('css/core/style.css');
  assert.match(html, /class="world-travel-heading style-01"/);
  assert.match(html, /id="bonusEquipmentPanel" class="bonus-equipment-panel style-01"/);
  assert.match(equipment, /class="equipment-panel-title"/);
  assert.doesNotMatch(equipment, /equipment-panel-title style-01/);
  assert.match(css, /world-travel-heading\.style-01/);
  assert.match(read('css/previews/style-preview.css'), /\.bonus-equipment-panel\.style-01/);
});


test('all Missions progress and quest cards use the Style 01 palette', () => {
  const styles=read('css/theme/design-styles.css');
  for (const selector of [
    '.step-gate','.mission-chapter','.mission-section',
    '.mission-progress','.daily-bonus-extra-progress','.daily-bonus-milestone',
    '.sidequest-group','.sidequest-card','.dark-path-npc-offer','.boss-panel'
  ]) {
    assert.ok(styles.includes(selector), 'Missing Style 01 mission panel selector: '+selector);
  }
  assert.match(styles, /#tab-missions[\s\S]*?background:var\(--style-01-background\) !important/);
});


test('every visible Missions title and content panel receives complete Style 01 treatment', () => {
  const html = read('index.html');
  const styles = read('css/theme/design-styles.css');
  const quests = read('js/inventory/quests-inventory.js');
  const bonus = read('js/features/daily-bonus.js');
  for (const selector of [
    '#tab-missions #dailyBonusPanel .daily-bonus-extra-progress.style-01',
    '#tab-missions .daily-bonus-extra-head',
    '#tab-missions .daily-bonus-milestone',
    '#tab-missions .mission-chapter > summary',
    '#tab-missions .mission-section > summary',
    '#tab-missions .mission-section-content',
    '#tab-missions .mission-section-locked'
  ]) {
    assert.ok(styles.includes(selector), 'Missing complete Style 01 selector: '+selector);
  }
  assert.match(quests, /class="mission-chapter/);
  assert.match(quests, /class="mission-section/);
  assert.match(quests, /mission-section-heading/);
  assert.match(bonus, /daily-bonus-milestone style-01/);
  assert.match(html, /daily-bonus-extra-progress style-01/);
  assert.doesNotMatch(html, /class="mission-box"|id="missionTitle"/);
  assert.match(styles, /DAILY EXTRA STEPS — exact shared Style 01 palette/);
  assert.match(styles, /#tab-missions #dailyBonusPanel \.daily-bonus-extra-progress\.style-01[\s\S]*?background:var\(--style-01-background\) !important/);
  assert.match(styles, /#tab-missions \.mission-chapter > summary[\s\S]*?background:var\(--style-01-background\) !important/);
  assert.match(styles, /#tab-missions \.mission-section > summary[\s\S]*?background:var\(--style-01-background\) !important/);
  assert.match(styles, /FINAL OVERRIDE — Style 01 for every numbered section/);
  assert.match(styles, /#tab-missions \.mission-chapter \.mission-section > summary[\s\S]*?background:var\(--style-01-background\) !important/);
  assert.match(styles, /EXACT STYLE 01 MATCH — numbered mission sections use the identical wood gradient/);
  assert.match(styles, /#tab-missions \.mission-chapter \.mission-section \.mission-section-content[\s\S]*?background:var\(--style-01-background\) !important/);
  assert.match(styles, /border:2\.5px solid var\(--style-01-border\) !important/);

});


test('remaining Missions parent backgrounds use the shared Style 01 wood palette', () => {
  const html=read('index.html');
  const styles=read('css/theme/design-styles.css');
  assert.match(html, /design-styles\.css\?v=\d+/);
  assert.match(styles, /#tab-missions #dailyBonusPanel,[\s\S]*?#tab-missions \.side-quest-section[\s\S]*?background:var\(--style-01-background\) !important/);
  assert.match(styles, /#tab-missions \.mission-chapter \.mission-chapter-body/);
  assert.match(styles, /#tab-missions \.side-quest-section[\s\S]*?border:2px solid var\(--style-01-border\) !important/);
});


test('inventory item list cards use the shared Style 01 palette without changing the pixel artwork', () => {
  const html=read('index.html');
  const styles=read('css/theme/design-styles.css');
  const inventory=read('js/inventory/quests-inventory.js');
  assert.match(html, /design-styles\.css\?v=\d+/);
  assert.ok(html.includes('id="tab-items"'));
  assert.ok(inventory.includes('class="inventory-item-card '));
  assert.ok(styles.includes('#tab-items .inventory-item-card,'));
  assert.ok(styles.includes('#tab-items .inventory-item-card.unlocked'));
  assert.ok(styles.includes('background:var(--style-01-background) !important;'));
  assert.ok(styles.includes('#tab-items .inventory-item-card .inventory-item-name'));
  assert.ok(styles.includes('#tab-items .inventory-item-card .inventory-item-state'));
  assert.ok(styles.includes('INVENTORY ITEM LIST — apply the shared Style 01 walnut-and-gold card treatment'));
  assert.ok(!styles.includes('#tab-items #inventoryArtBoard'), 'the pixel-reveal artwork must remain untouched by the inventory card styling');
});


test('Chronicle panels use the established Style 01 system without changing story structure', () => {
  const html = read('index.html');
  const styles = read('css/theme/design-styles.css');
  assert.match(html, /design-styles\.css\?v=\d+/);
  for (const id of ['tab-chronicle', 'storySceneImage', 'storyLine1', 'storyObjectivePanel', 'chapterAccessGate', 'storySceneCounter']) {
    assert.ok(html.includes(`id="${id}"`), `Missing Chronicle element: ${id}`);
  }
  for (const selector of ['#tab-chronicle .story-scene-card', '#tab-chronicle .story-copy', '#tab-chronicle .story-chapter-summary', '#tab-chronicle .story-objective-panel', '#tab-chronicle .chapter-access-gate', '#tab-chronicle .story-scene-controls']) {
    assert.ok(styles.includes(selector), `Missing Chronicle Style 01 selector: ${selector}`);
  }
  assert.ok(styles.includes('#tab-chronicle') && styles.includes('var(--style-01-background)'));
});

test('reader formatting buttons map their data attributes to the correct preference controls', () => {
  const account=read('js/account/account-sync.js');
  const html=read('index.html');
  const css=read('css/core/style.css');
  assert.match(html,/data-reader-toggle="readerBold"/);
  assert.match(html,/data-reader-toggle="readerItalic"/);
  assert.match(html,/data-reader-toggle="readerUnderline"/);
  assert.match(account,/readerBold:\s*"bold"/);
  assert.match(account,/readerItalic:\s*"italic"/);
  assert.match(account,/readerUnderline:\s*"underline"/);
  assert.match(account,/controls\[toggleMap\[button\.dataset\.readerToggle\]\]/);
  assert.match(css,/\.reader-underline #tab-chronicle/);
  assert.match(css,/\.reader-bold #tab-settings \.reader-preview-page/);
});


test('reader bold formatting is enabled by default and reset', () => {
  const account=read('js/account/account-sync.js');
  assert.match(account,/const DEFAULTS = \{[\s\S]*?bold: true,/);
  assert.match(account,/controls\[key\]\.checked = DEFAULTS\[key\]/);
  assert.match(account,/applyPreferences\(DEFAULTS\)/);
});


test('existing reader preferences migrate once to bold enabled and later user choice is preserved', () => {
  const account=read('js/account/account-sync.js');
  assert.match(account,/BOLD_DEFAULT_MIGRATION_KEY\s*=\s*"zeldaTravelerReaderBoldDefaultV1"/);
  assert.match(account,/if \(localStorage\.getItem\(BOLD_DEFAULT_MIGRATION_KEY\) !== "1"\)[\s\S]*?prefs\.bold = true;[\s\S]*?localStorage\.setItem\(STORAGE_KEY, JSON\.stringify\(prefs\)\);[\s\S]*?localStorage\.setItem\(BOLD_DEFAULT_MIGRATION_KEY, "1"\)/);
});


test('chapter one grants its Big Key only after the Ball and Chain Trooper victory scene', () => {
  const story = read('js/core/story-engine.js');
  const book = read('story/a_link_to_the_past.txt');
  assert.match(story, /"1\.6":\["Big Key","Zelda rescued"\]/);
  assert.doesNotMatch(story, /"1\.5":\["Big Key"\]/);
  const chapterOneEnd = book.indexOf('Ενότητα 1.6:');
  const bossDefeated = book.indexOf('Ο Ball and Chain Trooper σωριάστηκε',chapterOneEnd);
  const keyCollected = book.indexOf('πήρε το Μεγάλο Κλειδί από τη ζώνη του',chapterOneEnd);
  assert.ok(bossDefeated>chapterOneEnd,'the Ball and Chain Trooper victory is narrated');
  assert.ok(keyCollected>bossDefeated,'the key pickup follows the boss defeat');
});

test('the three late-game Big Keys and four missing permanent items have acquisition rewards', () => {
  const story = read('js/core/story-engine.js');
  const quests = read('js/inventory/quests-inventory.js');
  for (const reward of ['Pegasus Boots', "Zora's Flippers", 'Shovel', 'Flute', 'Ice Palace Big Key', 'Turtle Rock Big Key', "Ganon's Tower Big Key", 'Silver Arrows']) {
    assert.ok(story.includes(reward) || quests.includes(reward), 'Missing acquisition route for ' + reward);
  }
  assert.match(story, /"11\.4":\["Ice Palace Big Key","Blue Mail"\]/);
  assert.match(story, /"13\.4":\["Turtle Rock Big Key","Mirror Shield"\]/);
  assert.match(story, /"14\.4":\["Ganon's Tower Big Key","Red Mail"\]/);
  assert.match(quests, /"zora's flippers":\["zora_flippers_obtained"\]/);
  assert.match(quests, /"flute":\["flute_obtained"\]/);
});

test('story parser keeps chapter mission context available for chapter-level rewards',()=>{
  const story=read('js/core/story-engine.js');
  assert.match(story,/const chapterQuest=QUESTS\.find\(item=>Number\(item\.chapter\)===chapter\);\s*const scenes=group\.map/);
  assert.doesNotMatch(story,/const scenes=group\.map\([\s\S]*?const chapterQuest=QUESTS\.find/);
  assert.match(story,/if\(chapter===8&&chapterQuest\)/);
});

test('side-quest story choices create linked optional missions and wait for their completion', () => {
  const story = read('js/core/story-engine.js');
  const quests = read('js/inventory/quests-inventory.js');
  assert.match(story, /choice\.side_quest_id="story_sidequest_"/);
  assert.match(story, /liveChoice\.requires_side_quest===true/);
  assert.match(story, /startSideQuest\("mission",sideQuestId\)/);
  assert.match(quests, /const pendingStoryScene=STORY_SCENES\.find\(scene=>\{\s*const value=String\(storyChoiceSelections\[scene\.id\]\|\|""\);/);
  assert.match(quests, /activeQuestIndex=returnQuestIndex/);
  assert.match(quests, /if\(resolvedStoryChoice\)\{[\s\S]*?advanceStoryScene\(false/);
  assert.match(story, /event_id:"story_choice_"\+sectionNumber\.replace\("\.","_"\)/);
  assert.match(story, /const choiceEventId=String\(liveChoice\.event_id\|\|/);
  assert.match(story, /completedStoryEvents\.add\(choiceEventId\)/);
  assert.match(story, /const previousEventId=String\(previousOption\?\.event_id\|\|/);
  assert.match(story, /completedStoryEvents\.delete\(previousEventId\)/);
  assert.match(quests, /const resolvedEventId=String\(selectedOption\?\.event_id\|\|/);
  assert.match(quests, /completedStoryEvents\.add\(resolvedEventId\)/);
});

test('optional missions respect their destination unlock rules', () => {
  const quests = read('js/inventory/quests-inventory.js');
  const travel = read('js/world/world-travel.js');
  const config = json('data/runtime/travel_encounters_v1.json');
  assert.match(quests, /sideQuestRequirementsMet\(item\)&&sideQuestChapterAvailable\(type,id\)/);
  assert.match(quests, /isLocationUnlocked\(canonical\)/);
  assert.match(travel, /isLocationUnlocked\(location\)/);
  assert.equal(config.world_location_unlocks['Lost Woods'].completedChapter, 1, 'Lost Woods accessible after Sanctuary rescue');
  assert.equal(config.world_location_unlocks["Zora's Domain"].chapter, 2);
});

test('Dark World and Kakariko unlock at the story points required by their optional branches',()=>{
  const config=json('data/runtime/travel_encounters_v1.json');
  const game=read('js/core/game-state.js');
  const travel=read('js/world/world-travel.js');
  assert.equal(config.world_location_unlocks["Kakariko Village"].chapter,1);
  assert.equal(config.world_location_unlocks["Dark World"].chapter,6);
  assert.equal(config.world_location_unlocks["Dark World"].requiresEvent,"agahnim_first_defeated");
  assert.match(game,/eventId === "agahnim_first_defeated" && \(battleState\.defeatedBosses \|\| \[\]\)\.includes\("agahnim_1"\)/);
  assert.match(travel,/rule\.requiresEvent&&\(typeof hasZeldaStoryEvent!=="function"\|\|!hasZeldaStoryEvent\(rule\.requiresEvent\)\)/);
});

test('chapter-end scenes can complete without an impossible final story choice', () => {
  const story = read('js/core/story-engine.js');
  // Chapter-end choices stay selectable (Side Quest detours at 1.6/2.5/3.5/6.5),
  // while scenes without printed choices get no invented default choices, so
  // the final section completes without an impossible choice.
  assert.match(story, /const choiceMade=!choiceRequired\|\|\(validChoice&&!choiceValue\.includes\(":pending"\)\)/);
  assert.match(story, /const canChoose=!advancedToday&&!deathLostToday&&\(scene\.boss_encounter\?bossWon:stepsReady\)&&!worldTravelState\?\.recovery;/);
  assert.match(story, /if\(!scene\.chapter_end&&\(!Array\.isArray\(scene\.choices\)/);
  assert.match(story, /const isLastScene=!!current\.final_scene\|\|storySceneIndex>=scenes\.length-1/);
});

test('the final Triforce completion is persisted as a story event and campaign flag', () => {
  const story = read('js/core/story-engine.js');
  const game = read('js/core/game-state.js');
  assert.match(story, /completedStoryEvents\.add\("triforce_reached"\)/);
  assert.match(story, /zeldaTravelerCampaignCompletedV1/);
  assert.match(story, /localStorage\.setItem\("zeldaTravelerCampaignCompletedV1","true"\);\s*queueGameStateSave\(\);/);
  assert.match(game, /completedStoryEvents:\s*\[\.\.\.completedStoryEvents\]/);
  assert.match(game, /campaignCompleted: localStorage\.getItem\("zeldaTravelerCampaignCompletedV1"\) === "true" \|\| completedStoryEvents\.has\("triforce_reached"\)/);
  assert.match(game, /state\.campaignCompleted===true\|\|completedStoryEvents\.has\("triforce_reached"\)/);
  assert.match(game, /localStorage\.removeItem\("zeldaTravelerCampaignCompletedV1"\)/);
});


test('all story side-quest choices use explicit locations, rewards and item prerequisites',()=>{
  const story=read('js/core/story-engine.js');
  const expected=[
    '"1.2:2":{location:"Hyrule Castle"',
    '"1.6:2":{location:"Kakariko Village",rewards:["Fairy"]}',
    '"2.1:2":{location:"Eastern Hyrule",requires_items:["Bottle"],rewards:["Fairy"]}',
    '"2.5:2":{location:"Kakariko Village",requires_missing_items:["Pegasus Boots"],rewards:["Pegasus Boots"]}',
    '"3.5:2":{location:"Kakariko Village",requires_items:["Bottle"],rewards:["Fairy"]}',
    '"4.1:2":{location:"Death Mountain",requires_missing_items:["Magic Mirror"],event_ids:["old_man_route_completed"],completes_checklist_ids:["quest_old_man_route"],rewards:["Magic Mirror"]}',
    '"7.1:2":{location:"Haunted Grove",requires_missing_items:["Shovel","Flute"],event_ids:["flute_boy_shovel_given","flute_boy_event_completed"],completes_checklist_ids:["item_shovel","quest_flute_boy"],rewards:["Shovel","Flute"]}',
    '"6.5:2":{location:"Dark World",requires_items:["Magic Mirror"],requires_event:"agahnim_first_defeated",rewards:["Rupees 50"]}',
    '"10.1:2":{location:"Village of Outcasts",rewards:["Rupees 50"]}',
    '"12.1:2":{location:"Death Mountain",requires_items:["Book of Mudora","Master Sword"]',
    '"13.1:2":{location:"Dark World",requires_event:"agahnim_first_defeated",requires_missing_items:["Quake Medallion"]',
    '"14.3:1":{location:"Dark World",requires_items:["Bow","Super Bomb"]',
    '"14.3:2":{location:"Pyramid Shop",requires_items:["Tempered Sword"]'
  ];
  for(const entry of expected)assert.ok(story.includes(entry),`Missing explicit side-quest rule: ${entry}`);
  assert.ok(story.includes('sideQuestDefinitions[sectionNumber+":"+choice.source_number]'));
  assert.doesNotMatch(story,/choiceText\.includes\("μπότες του πήγασου"\)/);
});

test('story choices commit only after explicit confirmation and reject stale pending options',()=>{
  const story=read('js/core/story-engine.js');
  const start=story.indexOf('function handleStoryChoiceClick(');
  const open=story.indexOf('{',start);
  assert.notEqual(start,-1);
  let depth=0,end=-1;
  for(let i=open;i<story.length;i++){if(story[i]==='{')depth++;if(story[i]==='}'&&--depth===0){end=i+1;break;}}
  assert.notEqual(end,-1);
  const handler=story.slice(start,end);
  assert.match(handler,/pendingStoryChoice=\{sceneId,choiceId,selectedScene,selectedOption\}/);
  assert.match(handler,/confirmationText\.textContent=selectedOption\.text/);
  assert.match(handler,/storyChoiceDialog\.hidden=false/);
  assert.doesNotMatch(handler,/commitStoryChoice\(\)/,'a choice tap must only open confirmation');
  assert.match(story,/if\(!liveScene\|\|!liveChoice\|\|Number\(liveScene\.chapter\)!==activeChapter\|\|currentScene\?\.id!==sceneId\)\{closeStoryChoiceDialog\(\);return;\}/);
  assert.match(story,/storyChoiceConfirmYes.*commitStoryChoice/s);
  assert.match(story,/storyChoiceConfirmCancel.*closeStoryChoiceDialog/s);
});


test('side-quest prerequisites support bottles, missing items and region-locked checklist targets',()=>{
  const quests=read('js/inventory/quests-inventory.js');
  assert.match(quests,/key==="bottle"&&Number\(battleState\.bottles\|\|0\)>0/);
  assert.match(quests,/requires_missing_items/);
  assert.match(quests,/type==="checklist"/);
  assert.match(quests,/normalizeTravelLocation\(location\)/);
  assert.match(quests,/isLocationUnlocked\(canonical\)/);
  assert.match(quests,/zelda:travel-config-ready/);
});

test('travel aliases map named regions to their actual unlocked destinations',()=>{
  const story=read('js/core/story-engine.js');
  for(const pattern of [
    /pyramid of power\|pyramid shop\|bomb shop/,
    /ice lake/,
    /swamp of evil\|misery mire/,
    /dark world\[\^,\]\*death mountain/,
    /lumberjack/,
    /waterfall of wishing\|zora/,
    /cave east of lake hylia\|lake hylia\|pond of happiness/,
    /eastern palace/,
    /desert palace/,
    /turtle rock/,
    /haunted grove\|flute boy/
  ])assert.match(story,pattern);
});

test('permanent late-game rewards write their story event flags',()=>{
  const quests=read('js/inventory/quests-inventory.js');
  assert.match(quests,/"silver arrows":\["silver_arrows_obtained"\]/);
  assert.match(quests,/"golden sword":\["golden_sword_obtained"\]/);
  assert.match(quests,/"magic mirror":\["magic_mirror_obtained"\]/);
  assert.doesNotMatch(quests,/magicmirror:\[[^\]]*old_man_route_completed/);
  assert.doesNotMatch(quests,/shovel:\[[^\]]*flute_boy_shovel_given/);
  assert.doesNotMatch(quests,/flute:\[[^\]]*flute_boy_event_completed/);
  assert.match(quests,/"flute":\["flute_obtained"\]/);
});


test('gameplay progression guards normalize regions, checklist gates, rewards and side-quest returns',()=>{
  const travel=read('js/world/world-travel.js');
  const quests=read('js/inventory/quests-inventory.js');
  assert.ok(travel.includes('replace(/[^\\\\p{L}\\\\p{N}]+/gu,"")')===false);
  assert.ok(travel.includes('rule.requiresEvent?"Απαιτείται γεγονός ιστορίας"'));
  assert.ok(quests.includes('sideQuestChapterAvailable("checklist",String(item.id))'));
  assert.ok(quests.includes('normalizeReward=value=>'));
  assert.ok(quests.includes('if(!sideQuestRequirementsMet(item)||!sideQuestChapterAvailable(type,id))return false;'));
  assert.ok(quests.includes('choice.requires_side_quest===true&&String(choice.side_quest_id)===String(id)'));
  assert.ok(quests.includes('const returnSceneIndex=STORY_SCENES'));
  assert.ok(quests.includes('sideQuestChapterAvailable("mission",String(item.id))'));
  assert.ok(quests.includes('Array.isArray(mission.rewards)&&mission.rewards.length?mission.rewards'));
});

test('Pond of Happiness maps to its canonical unlocked world region',()=>{
 const travel=read('js/world/world-travel.js');
 assert.match(travel,/"pond of happiness":"Lake Hylia"/);
 assert.match(travel,/"mysterious pond — pyramid of power":"Pyramid Shop"/);
});
test('linked checklist rewards cannot bypass location or chapter gates',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.match(quests,/sideQuestRequirementsMet\(linked\)\|\|!sideQuestChapterAvailable\("checklist",String\(linkedId\)\)/);
});
test('mission event flags ignore malformed non-array event data',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.match(quests,/Array\.isArray\(item\.event_ids\)\?item\.event_ids:\[\]/);
 assert.match(quests,/missionEvents\.filter\(eventId=>typeof eventId==="string"\)\.map\(eventId=>eventId\.trim\(\)\)\.filter\(eventId=>eventId&&eventId\.length<=180\)/);
});
test('cloud side-quest travel progress is validated before restore',()=>{
 const state=read('js/core/game-state.js');
 assert.match(state,/!Array\.isArray\(state\.sideQuestTravelProgressById\)/);
 assert.match(state,/Number\.isFinite\(Number\(value\.progress\)\)/);
 assert.match(state,/Math\.min\(100000,Math\.floor\(Number\(value\.required\)\)\)/);
});

test('cloud restore clears incomplete or unsupported active side quest references',()=>{
 const state=read('js/core/game-state.js');
 assert.match(state,/\["mission","checklist","event"\]\.includes\(state\.activeSideQuestType\)/);
 assert.match(state,/if\(!activeSideQuestId\|\|!activeSideQuestType\)\{activeSideQuestId="";activeSideQuestType="";\}/);
});

test('chapter one story rewards record every required progression event',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 for(const [reward,eventId] of [["fightersword","fighter_sword_obtained"],["fightersshield","fighter_shield_obtained"],["boomerang","boomerang_obtained"],["bigkey","big_key_obtained"]]){
  assert.ok(quests.includes(reward+':["'+eventId+'"]'),reward+" event mapping missing");
 }
 for(const [reward,eventId] of [["zelda rescued","zelda_rescued"],["sanctuary reached","sanctuary_reached"]]){
  assert.ok(quests.includes('"'+reward+'":["'+eventId+'"]'),reward+" event mapping missing");
 }
});
test('boss victories record canonical story completion events and sync them',()=>{
 const story=read('js/core/story-engine.js');
 assert.match(story,/foughtBoss\.id==="agahnim_1"\?"agahnim_first_defeated"/);
 assert.match(story,/completedStoryEvents\.add\(bossEventId\)/);
 assert.match(story,/localStorage\.setItem\("zeldaTravelerCompletedStoryEvents"/);
 assert.match(story,/queueGameStateSave\(\);\s*message\.dataset\.result="win";message\.textContent="ΝΙΚΗ!/);
});
test('Big Key rewards are granted only by explicit named story rewards',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.doesNotMatch(quests,/scene\.step_stages\|\|\[\]\)\.some\(stage=>String\(stage\.title\|\|""\)\.toLowerCase\(\)\.includes\("big key"\)\)\) grantZeldaRewards/);
 assert.match(quests,/bigkey:\["big_key_obtained"\]/);
});
test('mission completion ignores malformed story event identifiers',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.match(quests,/completionEvents=\[/);
 assert.match(quests,/filter\(id=>typeof id==="string"&&id\.trim\(\)\)\.forEach\(id=>completedStoryEvents\.add\(id\.trim\(\)\)\)/);
});

test('revisiting a completed story scene cannot grant its rewards twice',()=>{
 const story=read('js/core/story-engine.js');
 assert.match(story,/const firstCompletion=!completedMissionSteps\.has\(current\.id\);[\s\S]*?if\(firstCompletion\)awardMissionRewards\(current\);/);
});
test('boss defeat events use the canonical derived-event namespace',()=>{
 const story=read('js/core/story-engine.js');
 const state=read('js/core/game-state.js');
 assert.match(story,/"boss_"\+String\(foughtBoss\.id\)\.replace\(\/\^boss_\//);
 assert.match(state,/\^boss_\(\.\+\)_defeated\$/);
});
test('cloud restore preserves every canonical travel destination',()=>{
 const state=read('js/core/game-state.js');
 const travel=json('data/runtime/travel_encounters_v1.json');
 const match=state.match(/const allowedTravelLocations = (\[[^\]]+\])/);
 assert.ok(match,'cloud restore travel allowlist exists');
 const allowed=JSON.parse(match[1]);
 for(const location of travel.world_locations)assert.ok(allowed.includes(location),location+' missing from cloud travel allowlist');
});

test('cloud restore accepts free-roam mode only as an explicit boolean',()=>{
 const state=read('js/core/game-state.js');
 assert.match(state,/isFreeRoam: travel\.isFreeRoam === true/);
 assert.doesNotMatch(state,/isFreeRoam: !!travel\.isFreeRoam/);
});
test('cloud restore clears a stale local campaign-completed flag',()=>{
 const state=read('js/core/game-state.js');
 assert.match(state,/if\(state\.campaignCompleted===true\|\|completedStoryEvents\.has\("triforce_reached"\)\)[\s\S]*?else localStorage\.removeItem\("zeldaTravelerCampaignCompletedV1"\)/);
});
test('cloud story choices accept only bounded string mappings',()=>{
 const state=read('js/core/game-state.js');
 assert.match(state,/!Array\.isArray\(state\.storyChoiceSelections\)/);
 assert.match(state,/typeof value==="string"&&value\.length<=240/);
});
test('side-quest prerequisite fields are safe when cloud or data values are malformed',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.match(quests,/Array\.isArray\(item\?\.requires_items\)\?item\.requires_items:\[\]/);
 assert.match(quests,/Array\.isArray\(item\?\.requires_any_items\)\?item\.requires_any_items:\[\]/);
 assert.match(quests,/Array\.isArray\(item\?\.requires_missing_items\)\?item\.requires_missing_items:\[\]/);
});
test('mission reward completion records both scene events and explicit completion events',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.match(quests,/Array\.isArray\(scene\.events\)\?scene\.events:\[\]/);
 assert.match(quests,/mission\.completes_event,scene\.completes_event/);
});
test('optional mission completion records its explicit completes_event flag',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.match(quests,/if\(typeof item\.completes_event==="string"\)missionEvents\.push\(item\.completes_event\)/);
});
test('checklist completion ignores malformed completes_event values',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.match(quests,/if\(typeof item\.completes_event==="string"\)eventIds\.push\(item\.completes_event\)/);
 assert.match(quests,/eventIds\.filter\(eventId=>typeof eventId==="string"\)\.map\(eventId=>eventId\.trim\(\)\)\.filter\(eventId=>eventId&&eventId\.length<=180\)/);
});
test('restored progression identifiers are trimmed and bounded',()=>{
 const state=read('js/core/game-state.js');
 assert.match(state,/x\.trim\(\)&&x\.length<=180/);
});


test('corrupt local progression arrays cannot prevent the game from initializing', () => {
  const game = read('js/core/game-state.js');
  const activity = read('js/core/activity-steps.js');
  assert.match(activity, /function readStoredArray\(key\)\{return readStoredJson\(key,\[\]\);\}/);
  assert.match(activity, /if\(Array\.isArray\(fallback\)\)return Array\.isArray\(value\)\?value:fallback;/);
  assert.match(activity, /catch\(_\)\{return fallback;\}/);
  assert.match(game, /const unlockedItemNames = readStoredStringSet\("zeldaTravelerUnlockedItems"\)/);
  assert.match(game, /const completedMissionSteps = readStoredStringSet\("zeldaTravelerCompletedMissionSteps"\)/);
  assert.match(game, /const completedOptionalSteps = readStoredStringSet\("zeldaTravelerCompletedOptionalSteps"\)/);
  assert.match(game, /const completedChapters = new Set\(readStoredArray\("zeldaTravelerCompletedChapters"\)/);
  assert.match(game, /const completedStoryEvents = readStoredStringSet\("zeldaTravelerCompletedStoryEvents"\)/);
});


test('activity startup sanitizes malformed local game state before gameplay uses it',()=>{
 const activity=read('js/core/activity-steps.js');
 assert.match(activity,/function readStoredObject\(key\)/);
 assert.match(activity,/function readStoredNumber\(key,min=0,max=100000\)/);
 assert.match(activity,/function readStoredDateMap\(key,booleanValues=false\)/);
 assert.match(activity,/let battleState=Object\.assign\(\{\},defaultBattleState,readStoredObject\("zeldaTravelerBattleState"\)\)/);
 assert.match(activity,/battleState\.defeatedBosses=Array\.isArray\(battleState\.defeatedBosses\)/);
 assert.match(activity,/battleState\.potions=Object\.fromEntries\(/);
 assert.match(activity,/let storySceneIndex = readStoredNumber\("zeldaTravelerStorySceneIndex",0,10000\)/);
 assert.match(activity,/let storySceneSteps = readStoredNumber\("zeldaTravelerStorySceneSteps",0,1000000\)/);
 assert.match(activity,/activeSideQuestType = \["mission","checklist","event"\]\.includes/);
 assert.match(activity,/storyChoiceSelections = Object\.fromEntries\(Object\.entries\(readStoredObject\("zeldaTravelerStoryChoices"\)\)/);
 assert.match(activity,/sideQuestProgressById = Object\.fromEntries\(Object\.entries\(readStoredObject\("zeldaTravelerSideQuestProgress"\)\)/);
 assert.match(activity,/zeldaWalkingDates = readStoredDateMap\(/);
 assert.match(activity,/zeldaResetBaselineByDate = readStoredDateMap\(/);
 assert.match(activity,/zeldaAppliedByDate = readStoredDateMap\(/);
});


test('cloud travel restore preserves resolved encounters without reopening combat',()=>{
 const state=read('js/core/game-state.js');
 assert.match(state,/pendingEncounter: travel\.pendingEncounter[\s\S]*?allowedTravelLocations\.includes\(travel\.pendingEncounter\.origin\)[\s\S]*?allowedTravelLocations\.includes\(travel\.pendingEncounter\.destination\)/);
 assert.match(state,/resolved:travel\.pendingEncounter\.resolved===true/);
 assert.match(state,/result:typeof travel\.pendingEncounter\.result==="string"\?travel\.pendingEncounter\.result\.slice\(0,240\):""/);
 assert.match(state,/lastProcessedByDate: travel\.lastProcessedByDate[\s\S]*?!Array\.isArray\(travel\.lastProcessedByDate\)/);
 assert.match(state,/Math\.min\(1000000,Math\.floor\(Number\(value\)\)\)/);
});


test('cloud travel restore rejects malformed route, encounter, history and recovery records',()=>{
 const state=read('js/core/game-state.js');
 assert.match(state,/route: \(travel\.route && typeof travel\.route === "object" && !Array\.isArray\(travel\.route\)/);
 assert.match(state,/travel\.route\.from !== travel\.route\.to/);
 assert.match(state,/\["octorok","moblin","zora","leever","hinox","pikit","stalfos","gibdo"\]\.includes\(travel\.pendingEncounter\.id\)/);
   assert.match(state,/encounterHistory: Array\.isArray\(travel\.encounterHistory\) \? travel\.encounterHistory\.map\(entry=>/);
  assert.match(state,/if\(typeof entry==="string"&&entry\.trim\(\)\)return entry\.trim\(\)\.slice\(0,120\)/);
  assert.match(state,/if\(!entry\|\|typeof entry!=="object"\|\|Array\.isArray\(entry\)\)return null/);
  assert.match(state,/const result=\["win","loss","retreat"\]\.includes\(entry\.result\)\?entry\.result:""/);
 assert.match(state,/!Array\.isArray\(travel\.recovery\)/);
 assert.match(state,/!Array\.isArray\(travel\.npcSideQuest\)/);
});


test("cloud restore rejects malformed structured encounter history records",()=>{
 const state=read("js/core/game-state.js");
 assert.match(state,/const parsedDate=new Date\(date\+"T00:00:00Z"\)/);
 assert.match(state,/const enemyId=typeof entry\.enemyId==="string"\?entry\.enemyId\.trim\(\):""/);
 assert.ok(state.includes('if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)||!Number.isFinite(parsedDate.getTime())||parsedDate.toISOString().slice(0,10)!==date||!enemyId||!result||!type||!action)return null;'), "malformed structured history is rejected");
 assert.match(state,/\.filter\(Boolean\) : \[\]/);
 assert.match(state,/if\(typeof entry==="string"&&entry\.trim\(\)\)return entry\.trim\(\)\.slice\(0,120\)/);
});

test('permanent weapons and three dungeon Big Keys have distinct acquisition events', () => {
  const story = read('js/core/story-engine.js');
  const inventory = read('js/inventory/quests-inventory.js');
  const quests = json('data/runtime/quest_index_v2.json');
  const chapter = number => quests.main_quests.find(item => item.chapter === number);
  const eventStart=inventory.indexOf('const permanentItemProgressEvents='),eventOpen=inventory.indexOf('{',eventStart);
  let eventDepth=0,eventEnd=-1;
  for(let i=eventOpen;i<inventory.length;i++){if(inventory[i]==='{')eventDepth++;else if(inventory[i]==='}'&&--eventDepth===0){eventEnd=i+1;break;}}
  const eventMap=Function('return ('+inventory.slice(eventOpen,eventEnd)+')')();
  const rewardStart=story.indexOf('const rewardsBySection='),rewardOpen=story.indexOf('{',rewardStart);
  let rewardDepth=0,rewardEnd=-1;
  for(let i=rewardOpen;i<story.length;i++){if(story[i]==='{')rewardDepth++;else if(story[i]==='}'&&--rewardDepth===0){rewardEnd=i+1;break;}}
  const rewards=Function('return ('+story.slice(rewardOpen,rewardEnd)+')')();

  for (const [section, reward] of [
    ['1.3', "Fighter's Sword"],
    ['1.3', "Fighter's Shield"],
    ['1.4', 'Boomerang'],
    ['2.4', 'Bow']
  ]) {
    assert.ok((rewards[section]||[]).includes(reward), `${reward} must be granted by its story pickup section`);
  }

  for (const [item, event] of [
    ['fightersword', 'fighter_sword_obtained'],
    ['fightersshield', 'fighter_shield_obtained'],
    ['boomerang', 'boomerang_obtained'],
    ['bow', 'bow_obtained'],
    ['lamp', 'lamp_obtained'],
    ['mastersword', 'master_sword_obtained'],
    ['powerglove', 'power_glove_obtained'],
    ['moonpearl', 'moon_pearl_obtained'],
    ['magichammer', 'magic_hammer_obtained'],
    ['titansmitt', 'titans_mitt_obtained'],
    ['hookshot', 'hookshot_obtained'],
    ['pegasusboots', 'pegasus_boots_obtained'],
    ['magicmirror', 'magic_mirror_obtained'],
    ['shovel', 'shovel_obtained'],
    ['flute', 'flute_obtained'],
    ['firerod', 'fire_rod_obtained'],
    ['caneofsomaria', 'cane_of_somaria_obtained']
  ]) {
    assert.ok(eventMap[item]?.includes(event), `${item} must record ${event}`);
  }
  assert.equal(eventMap.bookofmudora,undefined,'Book of Mudora acquisition must not record book_of_mudora_used');
  assert.ok(chapter(1).required_events.includes('fighter_sword_obtained'));
  assert.ok(chapter(1).required_events.includes('fighter_shield_obtained'));
  assert.ok(chapter(1).required_events.includes('boomerang_obtained'));
  assert.ok(chapter(2).required_events.includes('bow_obtained'));

  for (const [chapterNumber, section, item, event, eventKey] of [
    [11, '11.4', 'Ice Palace Big Key', 'ice_palace_big_key_obtained','icepalacebigkey'],
    [13, '13.4', 'Turtle Rock Big Key', 'turtle_rock_big_key_obtained','turtlerockbigkey'],
    [14, '14.4', "Ganon's Tower Big Key", 'ganons_tower_big_key_obtained','ganonstowerbigkey']
  ]) {
    assert.ok((rewards[section]||[]).includes(item), `${item} must be granted at its own dungeon section`);
    assert.ok(eventMap[eventKey]?.includes(event), `${item} must use a dedicated event`);
    assert.ok(chapter(chapterNumber).required_events.includes(event), `${item} must be declared in chapter ${chapterNumber}`);
  }
});

test('story choice commit uses the live option and rejects stale or cross-chapter clicks',()=>{
 const story=read('js/core/story-engine.js');
 assert.match(story,/const liveChoice=\(liveScene\?\.choices\|\|\[\]\)\.find/);
 assert.match(story,/Number\(liveScene\.chapter\)!==activeChapter\|\|currentScene\?\.id!==sceneId/);
 assert.match(story,/if\(liveChoice\.requires_side_quest===true\)/);
 assert.match(story,/String\(liveChoice\.side_quest_id\|\|""\)\.trim\(\)/);
 assert.match(story,/String\(liveChoice\.event_id\|\|\("story_choice_"\+sceneId\+"_"\+choiceId\)\)/);
});

test('story choice rollback and clearing remove only the matching choice event',()=>{
 const story=read('js/core/story-engine.js');
 assert.match(story,/if\(String\(storyChoiceSelections\[sceneId\]\|\|""\)\.startsWith\(choiceId\+":pending"\)\)delete storyChoiceSelections\[sceneId\]/);
 assert.match(story,/previousOption\?\.event_id\|\|\("story_choice_"\+sceneId\+"_"\+previousChoiceId\)/);
});

test('pending side-quest bindings validate type, identifier and exact choice association',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.match(quests,/\["mission","checklist","event"\]\.includes\(type\)\?type:""/);
 assert.match(quests,/safeId\.length>180/);
 assert.match(quests,/choice\.requires_side_quest===true&&String\(choice\.side_quest_id\)===String\(id\)/);
 assert.match(quests,/resolvedEventId&&resolvedEventId\.length<=180/);
});


test('story progression rejects unknown, stale and pending choices before advancing',()=>{
 const story=read('js/core/story-engine.js');
 assert.match(story,/const selectedChoiceOption=requiredChoices\.find\(choice=>String\(choice\.id\)===selectedChoiceId\)/);
 assert.match(story,/const selectedChoice=selectedChoiceOption\?selectedChoiceValue:""/);
 assert.match(story,/choiceRequired:requiredChoices\.length>0/);
});

test('chapter completion requires a real non-pending choice when options exist',()=>{
 const story=read('js/core/story-engine.js');
 assert.match(story,/const validChoice=choiceRequired&&\(scene\.choices\|\|\[\]\)\.some\(choice=>String\(choice\.id\)===choiceId\)/);
 assert.match(story,/const choiceMade=!choiceRequired\|\|\(validChoice&&!choiceValue\.includes\(":pending"\)\)/);
});

test('starting a side quest only binds the exact pending choice that references it',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.match(quests,/const pendingChoiceId=previousChoice\.split\(":"\)\[0\]/);
 assert.match(quests,/const exactPendingChoice=previousChoice===pendingChoiceId\+":pending"\|\|previousChoice\.startsWith\(pendingChoiceId\+":pending:"\)/);
 assert.match(quests,/pendingChoice\?\.requires_side_quest===true&&String\(pendingChoice\.side_quest_id\|\|""\)===String\(id\)/);
 assert.match(quests,/if\(exactPendingChoice&&exactSideQuest\)/);
});

test('mission and checklist completion events are trimmed, deduplicated and bounded',()=>{
 const quests=read('js/inventory/quests-inventory.js');
 assert.equal((quests.match(/eventId\.length<=180/g)||[]).length,2);
 assert.match(quests,/new Set\(missionEvents\.filter\(eventId=>typeof eventId==="string"\)/);
 assert.match(quests,/new Set\(eventIds\.filter\(eventId=>typeof eventId==="string"\)/);
});


test('Ice Palace, Turtle Rock and Ganon Tower boss rooms require their own Big Keys',()=>{
 const battle=json('data/runtime/battle_system_v1.json');
 const required=(id,key)=>battle.bosses.find(boss=>boss.id===id)?.helpful_items?.some(item=>item.id===key&&item.required===true);
 assert.equal(required('kholdstare','Ice Palace Big Key'),true);
 assert.equal(required('trinexx','Turtle Rock Big Key'),true);
 assert.equal(required('agahnim_2',"Ganon's Tower Big Key"),true);
});

test('boss completion closes the pre-fight dialog and clears stale touch state',()=>{
 const story=read('js/core/story-engine.js');
 const close=story.slice(story.indexOf('function closeBossEncounterPopup'),story.indexOf('function renderBossPanel'));
 assert.match(close,/bossEncounterPopup/);
 assert.match(close,/popup\.close\(\)/);
 assert.match(close,/bossPopupFightBtn/);
 assert.match(close,/dataset\.touchHandled="0"/);
 const render=story.slice(story.indexOf('function renderBossPanel'),story.indexOf('function refreshBossChance'));
 assert.match(render,/if\(!boss\)\{[\s\S]{0,160}closeBossEncounterPopup\(\)/);
 const start=story.indexOf('document.getElementById("bossFightBtn").addEventListener("click"');
 const handler=story.slice(start,story.indexOf('});',start)+3);
 assert.ok(handler.indexOf('closeBossEncounterPopup()')>handler.indexOf('if(storySceneSteps<target'),
   'close the popup only after all live fight preconditions pass');
});

test('boss intro retries after another modal blocks it and closes when leaving a boss scene',()=>{
 const story=read('js/core/story-engine.js');
 const render=story.slice(story.indexOf('function renderBossPanel'),story.indexOf('function refreshBossChance'));
 assert.match(render,/if\(!currentScene \|\| !currentScene\.boss_encounter\)\{closeBossEncounterPopup\(\);panel\.hidden=true;return;\}/);
 const popup=render.slice(render.indexOf('const popup=document.getElementById("bossEncounterPopup")'),render.indexOf('document.getElementById("bossFairyMinus")'));
 assert.ok(popup.indexOf('popup.showModal()')<popup.indexOf('popup.dataset.shownFor=boss.id'),
   'the popup must be marked shown only after showModal succeeds');
 assert.match(popup,/catch\(e\)\{\s*delete popup\.dataset\.shownFor;/);
});

test('boss fight click revalidates the live chapter, scene, boss, defeat and recovery state',()=>{
 const story=read('js/core/story-engine.js');
 const handler=story.slice(story.indexOf('document.getElementById("bossFightBtn").addEventListener("click"'),story.indexOf('document.getElementById("bossFightBtn").addEventListener("click"')+2200);
 assert.match(handler,/if\(!quest\)\{renderBossPanel\(\);return;\}/);
 assert.match(handler,/Number\(currentScene\.chapter\)!==Number\(foughtBoss\.chapter\)/);
 assert.match(handler,/currentScene\.boss_encounter!==true/);
 assert.match(handler,/if\(!sceneBossIds\.includes\(foughtBoss\.id\)/);
 assert.match(handler,/battleState\.defeatedBosses\.includes\(foughtBoss\.id\)/);
 assert.match(handler,/\|\|worldTravelState\?\.recovery/);
});


test('permanent item identifiers normalize punctuation and whitespace consistently',()=>{
 const inventory=read('js/inventory/quests-inventory.js');
 assert.match(inventory,/replace\(\/\[\^a-z0-9\]\/g,""\)/);
 assert.match(inventory,/fightersword:\["fighter_sword_obtained"\]/);
 assert.match(inventory,/fightersshield:\["fighter_shield_obtained"\]/);
 assert.match(inventory,/boomerang:\["boomerang_obtained"\]/);
 assert.match(inventory,/bow:\["bow_obtained"\]/);
});

test('direct confirmed item pickups persist their progression events',()=>{
 const inventory=read('js/inventory/quests-inventory.js');
 const unlock=inventory.slice(inventory.indexOf('function unlockItem(itemName)'),inventory.indexOf('window.ZeldaTraveler.unlockItem'));
 assert.match(unlock,/getZeldaItemProgressEvents\(canonical\)/);
 assert.match(unlock,/completedStoryEvents\.add\(eventId\)/);
 assert.match(unlock,/zeldaTravelerCompletedStoryEvents/);
 assert.match(unlock,/queueGameStateSave\(\)/);
});

test('all three dungeon Big Key pickups map to independent progression events',()=>{
 const inventory=read('js/inventory/quests-inventory.js');
 assert.match(inventory,/icepalacebigkey:\["ice_palace_big_key_obtained"\]/);
 assert.match(inventory,/turtlerockbigkey:\["turtle_rock_big_key_obtained"\]/);
 assert.match(inventory,/ganonstowerbigkey:\["ganons_tower_big_key_obtained"\]/);
});


test('permanent and upgraded sword, shield and boomerang variants are catalogued as equipment',()=>{
 const quests=json('data/runtime/quest_index_v2.json');
 const item=name=>quests.inventory_catalog.find(entry=>entry.id===name);
 assert.equal(item("Fighter's Sword")?.category,"permanent");
 assert.equal(item("Fighter's Shield")?.category,"permanent");
 assert.equal(item("Master Sword")?.category,"progression_item");
 assert.equal(item("Golden Sword")?.category,"progression_item");
 assert.equal(item("Red Shield")?.category,"progression_item");
 assert.equal(item("Mirror Shield")?.category,"progression_item");
 assert.equal(item("Magical Boomerang")?.category,"progression_item");
});

test('inventory presents the highest acquired boomerang and shield upgrade',()=>{
 const inventory=read('js/inventory/quests-inventory.js');
 assert.match(inventory,/tokens:\["Boomerang","Magical Boomerang"\]/);
 assert.match(inventory,/tokens:\["Fighter's Shield","Red Shield","Mirror Shield"\]/);
 assert.match(inventory,/if\(item\.id==="Boomerang"&&unlockedItemNames\.has\("Magical Boomerang"\)\)return "Magical Boomerang"/);
 assert.match(inventory,/for\(const key of \["Mirror Shield","Red Shield"\]\)/);
});

test('direct Master Sword pickup records the canonical master sword progression event',()=>{
 const inventory=read('js/inventory/quests-inventory.js');
 assert.match(inventory,/mastersword:\["master_sword_claimed","master_sword_obtained"\]/);
});


test('all eight equipment upgrade checklist rewards resolve to catalog items and progression events',()=>{
 const quests=json('data/runtime/quest_index_v2.json');
 const inventory=read('js/inventory/quests-inventory.js');
 const catalog=new Set(quests.inventory_catalog.map(item=>item.id));
 const mapping=inventory.slice(inventory.indexOf('const permanentItemProgressEvents='),inventory.indexOf('function getZeldaItemProgressEvents'));
 const upgrades=quests.optional_checklist.find(group=>group.id==='equipment_upgrades').items;
 assert.equal(upgrades.length,8);
 for(const item of upgrades){
  assert.ok(catalog.has(item.reward),item.id+' reward missing from inventory catalog: '+item.reward);
  const key=item.reward.toLocaleLowerCase('en').replace(/[^a-z0-9]/g,'');
  assert.match(mapping,new RegExp(key+':\["[a-z0-9_]+"\]'),item.reward+' progression event missing');
 }
});

test('armor inventory slot upgrades from Blue Mail to Red Mail after checklist reward',()=>{
 const inventory=read('js/inventory/quests-inventory.js');
 const quests=json('data/runtime/quest_index_v2.json');
 assert.ok(quests.inventory_catalog.some(item=>item.id==='Blue Mail'&&item.category==='progression_item'));
 assert.ok(quests.inventory_catalog.some(item=>item.id==='Red Mail'&&item.category==='progression_item'));
 assert.match(inventory,/tokens:\["Green Tunic","Blue Mail","Red Mail"\]/);
 assert.match(inventory,/if\(item\.id==="Green Tunic"&&unlockedItemNames\.has\("Red Mail"\)\)return "Red Mail"/);
});

test('checklist equipment rewards are granted only after prerequisites and travel progress are satisfied',()=>{
 const inventory=read('js/inventory/quests-inventory.js');
 const complete=inventory.slice(inventory.indexOf('function completeActiveSideQuest()'),inventory.indexOf('function handleSideQuestActionClick'));
 assert.match(complete,/if\(!sideQuestRequirementsMet\(item\)\|\|!sideQuestChapterAvailable\(type,id\)\)return false/);
 assert.match(complete,/if\(Number\(travelState\.progress\|\|0\)<Number\(travelState\.required\?\?plan\.required\?\?0\)\)return false/);
 assert.match(complete,/if\(item\.reward&&!grantedByMission\) grantZeldaRewards\(\[item\.reward\]\)/);
});


test('Silver Arrows upgrade is visible in the Bow inventory slot',()=>{
 const inventory=read('js/inventory/quests-inventory.js');
 assert.match(inventory,/tokens:\["Bow","Silver Arrows"\]/);
 assert.match(inventory,/if\(item\.id==="Bow"&&unlockedItemNames\.has\("Silver Arrows"\)\)return "Silver Arrows"/);
});


test('Pyramid story detours require the Super Bomb delivery event before granting either upgrade',()=>{
 const engine=read('js/core/story-engine.js');
 assert.ok(engine.includes('"14.3:1":{location:"Dark World",requires_items:["Bow","Super Bomb"],requires_event:"super_bomb_delivered",requires_missing_items:["Silver Arrows"],completes_checklist_ids:["upgrade_silver_arrows"],rewards:["Silver Arrows"]}'));
 assert.ok(engine.includes('"14.3:2":{location:"Pyramid Shop",requires_items:["Tempered Sword"],requires_event:"super_bomb_delivered",requires_missing_items:["Golden Sword"],completes_checklist_ids:["upgrade_sword_golden"],rewards:["Golden Sword"]}'));
});

test('every story choice marked Side Quest has an explicit progression definition',()=>{
 const engine=read('js/core/story-engine.js');
 const book=read('story/a_link_to_the_past.txt');
 const start=engine.indexOf('const sideQuestDefinitions=');
 const open=engine.indexOf('{',start);
 let depth=0,end=-1;
 for(let i=open;i<engine.length;i++){if(engine[i]==='{')depth++;if(engine[i]==='}'&&--depth===0){end=i+1;break;}}
 assert.notEqual(end,-1);
 const definitions=Function('return ('+engine.slice(open,end)+')')();
 const sections=book.split(/(?=^Ενότητα\s+\d+\.\d+:)/m).filter(part=>/^Ενότητα\s+\d+\.\d+:/m.test(part));
 const required=[];
 for(const section of sections){
  const heading=section.match(/^Ενότητα\s+(\d+\.\d+):/);
  const choices=section.match(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:\s*([\s\S]*)$/i);
  if(!heading||!choices)continue;
  for(const choice of choices[1].matchAll(/^\s*(\d+)\.\s*(.+?)\s*$/gm)){
   if(/\(Side Quest\)/i.test(choice[2]))required.push(heading[1]+':'+choice[1]);
  }
 }
 assert.equal(required.length,18);
 for(const key of required)assert.ok(definitions[key]&&definitions[key].location,key+' has no explicit side quest definition');
 assert.ok(engine.includes('if(!definition||!String(definition.location||"").trim())throw new Error'));
});


test('ordinary story choices produce distinct follow-up narrative in the next scene',()=>{
 const story=read('js/core/story-engine.js');
 const followups=story.slice(story.indexOf('const choiceFollowupsBySection='),story.indexOf('const chapterOneImages='));
 assert.match(followups,/"1\.2":\{source_section:"1\.1"/);
 assert.match(followups,/"1":"Ο Link άφησε αμέσως το σπίτι πίσω του/);
 assert.match(followups,/"2":"Ο Link ολοκλήρωσε πρώτα την έρευνα στο σπίτι/);
 assert.match(followups,/"1\.5":\{source_section:"1\.4"/);
 assert.match(followups,/"1":"Ο Link δοκίμασε το Μπούμερανγκ στα αντικείμενα πίσω από τα κάγκελα/);
 assert.match(followups,/"1\.6":\{source_section:"1\.5"/);
 assert.match(followups,/"1":"Ο Link έλεγξε πρώτα τα πιθάρια για προμήθειες/);
 assert.match(followups,/"2\.3":\{source_section:"2\.2"/);
 assert.match(followups,/"2\.4":\{source_section:"2\.3"/);
 assert.match(followups,/"3\.3":\{source_section:"3\.2"/);
 assert.match(followups,/"4\.3":\{source_section:"4\.2"/);
 assert.match(followups,/"4\.4":\{source_section:"4\.3"/);
 assert.match(followups,/"5\.3":\{source_section:"5\.2"/);
 assert.match(followups,/"5\.4":\{source_section:"5\.3"/);
 for(const key of ["6.2","6.3","6.4","6.5","7.3","7.4","7.5","8.3","8.4","8.5","9.3","9.4","9.5","10.2","10.3","10.4","10.5"]){
  const [chapter,section]=key.split(".");
  assert.ok(followups.includes('"'+key+'":{source_section:"'+chapter+"."+(Number(section)-1)+'"'),key+" follow-up maps to its immediately previous section");
 }
 assert.ok(followups.includes('"11.2":{source_section:"11.1"'),"11.2 follows its preceding story section");
 assert.ok(followups.includes('"11.3":{source_section:"11.2"'),"11.3 follows its preceding story section");
 assert.ok(followups.includes('"11.4":{source_section:"11.3"'),"11.4 follows its preceding story section");
 assert.ok(followups.includes('"11.5":{source_section:"11.4"'),"11.5 follows its preceding story section");
 assert.ok(followups.includes('"12.2":{source_section:"12.1"'),"12.2 follows its preceding story section");
 assert.ok(followups.includes('"12.3":{source_section:"12.2"'),"12.3 follows its preceding story section");
 assert.ok(followups.includes('"12.4":{source_section:"12.3"'),"12.4 follows its preceding story section");
 assert.ok(followups.includes('"12.5":{source_section:"12.4"'),"12.5 follows its preceding story section");
 assert.ok(followups.includes('"13.2":{source_section:"13.1"'),"13.2 follows its preceding story section");
 assert.ok(followups.includes('"13.3":{source_section:"13.2"'),"13.3 follows its preceding story section");
 assert.ok(followups.includes('"13.4":{source_section:"13.3"'),"13.4 follows its preceding story section");
 assert.ok(followups.includes('"13.5":{source_section:"13.4"'),"13.5 follows its preceding story section");
 assert.ok(followups.includes('"14.3":{source_section:"14.2"'),"14.3 follows its preceding story section");
 assert.ok(!followups.includes('"11.2":{source_section:"11.1",outcomes:{"1"'),"11.1 Side Quest choice is excluded");
 assert.ok(!followups.includes('"12.2":{source_section:"12.1",outcomes:{"2"'),"12.1 Side Quest choice is excluded");
 assert.ok(!followups.includes('"13.2":{source_section:"13.1",outcomes:{"2"'),"13.1 Side Quest choice is excluded");
 assert.match(story,/previousScene&&previousScene\.id===scene\.choice_followup_source_id/);
 assert.match(story,/scene\.choice_followups\?\.\[previousChoiceId\]/);
 assert.match(story,/storyLine2\.hidden=!choiceFollowup/);
});

test('chapter 11 correctly identifies the fifth crystal palace and transitions to chapter 12',()=>{
 const book=read('story/a_link_to_the_past.txt');
 assert.ok(book.includes('ΚΕΦΑΛΑΙΟ 11: ΤΟ ΠΑΛΑΤΙ ΤΟΥ ΠΑΓΟΥ (5ο ΚΡΥΣΤΑΛΛΙΝΟ ΠΑΛΑΤΙ)'));
 assert.match(bookSection(book,'11.5'),/συνέχισε προς τον Βάλτο της Δυστυχίας/i);
 assert.ok(book.includes('ΚΕΦΑΛΑΙΟ 12: Ο ΒΑΛΤΟΣ ΤΗΣ ΔΥΣΤΥΧΙΑΣ (6ο ΚΡΥΣΤΑΛΛΙΝΟ ΠΑΛΑΤΙ)'));
});

test('late-game mandatory boss equipment is obtainable before each corresponding encounter',()=>{
 const engine=read('js/core/story-engine.js');
 const extractObject=(source,name)=>{
  const start=source.indexOf('const '+name+'=');
  assert.notEqual(start,-1,name+' exists');
  const open=source.indexOf('{',start);
  let depth=0;
  for(let i=open;i<source.length;i++){
   if(source[i]==='{')depth++;
   else if(source[i]==='}'&&--depth===0)return Function('return ('+source.slice(open,i+1)+')')();
  }
  assert.fail(name+' object is not closed');
 };
 const rewards=extractObject(engine,'rewardsBySection');
 assert.ok(rewards['9.4'].includes('Fire Rod'),'Fire Rod is awarded after the Skull Woods Big Key and before Kholdstare and Trinexx');
 assert.ok(rewards['11.4'].includes('Ice Palace Big Key'),'Ice Palace Big Key is awarded before Kholdstare');
 assert.ok(rewards['13.4'].includes('Turtle Rock Big Key'),'Turtle Rock Big Key is awarded before Trinexx');
 assert.ok(rewards['14.4'].includes("Ganon's Tower Big Key"),"Ganon's Tower Big Key is awarded before Agahnim's second fight");
 const quests=json('data/runtime/quest_index_v2.json');
 const group=id=>quests.optional_checklist.find(x=>x.id===id);
 const iceRod=group('permanent_items').items.find(x=>x.id==='item_ice_rod');
 assert.equal(iceRod.reward,'Ice Rod');
 assert.equal(iceRod.completes_event,'ice_rod_obtained');
 assert.ok(quests.main_quests.find(x=>x.chapter===13).unlock_events.includes('ice_rod_obtained'));
 const battle=json('data/runtime/battle_system_v1.json');
 const boss=id=>battle.bosses.find(x=>x.id===id);
 assert.ok(boss('kholdstare').helpful_items.some(x=>x.id==='fire_rod'&&x.required));
 assert.ok(boss('kholdstare').helpful_items.some(x=>x.id==='Ice Palace Big Key'&&x.required));
 assert.ok(boss('trinexx').helpful_items.some(x=>x.id==='ice_rod'&&x.required));
 assert.ok(boss('trinexx').helpful_items.some(x=>x.id==='Turtle Rock Big Key'&&x.required));
 assert.ok(boss('agahnim_2').helpful_items.some(x=>x.id==="Ganon's Tower Big Key"&&x.required));
 assert.ok(boss('ganon').helpful_items.some(x=>x.id==='silver_arrows'&&x.required));
});

test('optional chapter 14.3 upgrades never block the main story route',()=>{
 const book=read('story/a_link_to_the_past.txt');
 const section=bookSection(book,'14.3');
 const choices=[...section.matchAll(/^\s*(\d+)\.\s*(.+?)\s*$/gm)].map(match=>({number:match[1],text:match[2]}));
 assert.equal(choices.length,3,'chapter 14.3 offers both optional upgrades and a normal continuation');
 assert.ok(choices.some(choice=>choice.number==='1'&&/Side Quest/i.test(choice.text)),'Silver Arrows side quest remains available');
 assert.ok(choices.some(choice=>choice.number==='2'&&/Side Quest/i.test(choice.text)),'Golden Sword side quest remains available');
 assert.ok(choices.some(choice=>choice.number==='3'&&!/Side Quest/i.test(choice.text)&&/Συνέχισε προς το Μεγάλο Κλειδί/.test(choice.text)),'player can continue without either optional upgrade');
 const engine=read('js/core/story-engine.js');
 assert.ok(engine.includes('"14.3:1":{location:"Dark World",requires_items:["Bow","Super Bomb"],requires_event:"super_bomb_delivered",requires_missing_items:["Silver Arrows"],completes_checklist_ids:["upgrade_silver_arrows"],rewards:["Silver Arrows"]}'));
 assert.ok(engine.includes('"14.3:2":{location:"Pyramid Shop",requires_items:["Tempered Sword"],requires_event:"super_bomb_delivered",requires_missing_items:["Golden Sword"],completes_checklist_ids:["upgrade_sword_golden"],rewards:["Golden Sword"]}'));
});

test('every story section containing only optional Side Quest choices has a normal route forward',()=>{
 const book=read('story/a_link_to_the_past.txt');
 const sections=book.split(/(?=^Ενότητα\s+\d+\.\d+:)/m).filter(part=>/^Ενότητα\s+\d+\.\d+:/m.test(part));
 for(const section of sections){
  const heading=section.match(/^Ενότητα\s+(\d+\.\d+):/);
  const choiceBlock=section.split(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:/i)[1]||'';
  const choices=[...choiceBlock.matchAll(/^\s*\d+\.\s*(.+?)\s*$/gm)].map(match=>match[1]);
  if(choices.length){
   assert.ok(choices.some(choice=>!/\(Side Quest\)/i.test(choice)),heading[1]+' must offer at least one main-story choice');
  }
 }
});

test('Zora Flippers can be acquired before chapter 8 requires them',()=>{
 const quests=json('data/runtime/quest_index_v2.json');
 const travel=json('data/runtime/travel_encounters_v1.json');
 const chapter8=quests.main_quests.find(quest=>quest.chapter===8);
 const flippers=quests.optional_checklist.find(group=>group.id==='permanent_items').items.find(item=>item.id==='item_flippers');
 assert.ok(chapter8.unlock_events.includes('zora_flippers_obtained'),'chapter 8 remains gated by the Flippers event');
 assert.equal(flippers.reward,"Zora's Flippers");
 assert.equal(flippers.completes_event,'zora_flippers_obtained');
 assert.equal(flippers.location,"Zora's Domain");
 assert.ok(travel.world_location_unlocks["Zora's Domain"].chapter<8,'Zora\'s Domain must be reachable before chapter 8');
});

test('the opening Lamp is granted when Link takes it from the house chest',()=>{
 const engine=read('js/core/story-engine.js');
 const start=engine.indexOf('const rewardsBySection=');
 assert.ok(start>=0);
 const map=engine.slice(start,engine.indexOf('const sideQuestDefinitions=',start));
 assert.match(map,/"1\.1":\["Lamp"\]/);
 const book=read('story/a_link_to_the_past.txt');
 assert.match(bookSection(book,'1.1'),/Πήρε ένα μικρό φανάρι και το άναψε/);
 const quests=json('data/runtime/quest_index_v2.json');
 assert.ok(quests.main_quests.find(quest=>quest.chapter===1).major_items.includes('Lamp'));
});

test('main-story Big Chest rewards cannot be collected again through optional equipment upgrades',()=>{
 const quests=json('data/runtime/quest_index_v2.json');
 const group=quests.optional_checklist.find(x=>x.id==='equipment_upgrades');
 const byId=id=>group.items.find(x=>x.id===id);
 assert.ok(byId('upgrade_mail_blue').requires_missing_items.includes('Blue Mail'));
 assert.ok(byId('upgrade_shield_mirror').requires_missing_items.includes('Mirror Shield'));
 assert.ok(byId('upgrade_mail_red').requires_missing_items.includes('Red Mail'));
 assert.ok(byId('upgrade_sword_golden').requires_missing_items.includes('Golden Sword'));
 assert.ok(byId('upgrade_silver_arrows').requires_missing_items.includes('Silver Arrows'));
 const source=read('js/inventory/quests-inventory.js');
 assert.match(source,/const excluded=Array\.isArray\(item\?\.requires_missing_items\)/);
 assert.match(source,/const hasExcluded=excluded\.some\(req=>hasUnlockedItem\(req\)\)/);
});

test('already-owned main-story equipment upgrades are not presented as unfinished side quests',()=>{
 const source=read('js/inventory/quests-inventory.js');
 assert.match(source,/const rewardAlreadyOwned=type==="checklist"&&!!item\.reward&&\(item\.requires_missing_items\|\|\[\]\)\.some\(required=>hasUnlockedItem\(required\)\)/);
 assert.match(source,/if\(rewardAlreadyOwned\)return '<span class="side-quest-state">✓ Η ΑΝΑΒΑΘΜΙΣΗ ΕΧΕΙ ΗΔΗ ΑΠΟΚΤΗΘΕΙ<\/span>'/);
});

test('story side quests and checklist routes cannot grant duplicate unique progression items',()=>{
 const engine=read('js/core/story-engine.js');
 const start=engine.indexOf('const sideQuestDefinitions='),open=engine.indexOf('{',start);
 let depth=0,end=-1;
 for(let i=open;i<engine.length;i++){if(engine[i]==='{')depth++;else if(engine[i]==='}'&&--depth===0){end=i+1;break;}}
 const definitions=Function('return ('+engine.slice(open,end)+')')();
 assert.deepEqual(definitions['1.6:2'].rewards,['Fairy'],'Kakariko detour must not create an extra bottle');
 assert.ok(definitions['4.1:2'].requires_missing_items.includes('Magic Mirror'));
 assert.ok(definitions['4.1:2'].event_ids.includes('old_man_route_completed'));
 assert.ok(definitions['7.1:2'].requires_missing_items.includes('Flute'));
 assert.ok(definitions['7.1:2'].requires_missing_items.includes('Shovel'));
 assert.ok(definitions['7.1:2'].event_ids.includes('flute_boy_shovel_given'));
 assert.ok(definitions['7.1:2'].event_ids.includes('flute_boy_event_completed'));
 
 assert.ok(definitions['12.1:2'].event_ids.includes('ether_medallion_obtained'));
 assert.ok(definitions['13.1:2'].event_ids.includes('quake_medallion_obtained'));
 assert.deepEqual(definitions['7.1:2'].completes_checklist_ids,['item_shovel','quest_flute_boy']);
 assert.deepEqual(definitions['12.1:2'].completes_checklist_ids,['medallion_ether']);
 assert.deepEqual(definitions['13.1:2'].completes_checklist_ids,['medallion_quake']);
 assert.deepEqual(definitions['14.3:1'].completes_checklist_ids,['upgrade_silver_arrows']);
 assert.deepEqual(definitions['14.3:2'].completes_checklist_ids,['upgrade_sword_golden']);
 assert.ok(engine.includes('completes_checklist_ids:["item_flippers"]'));
 const quests=json('data/runtime/quest_index_v2.json');
 const item=(group,id)=>quests.optional_checklist.find(x=>x.id===group).items.find(x=>x.id===id);
 assert.ok(item('named_side_quests','quest_old_man_route').requires_missing_items.includes('Magic Mirror'));
 assert.ok(item('permanent_items','item_shovel').requires_missing_items.includes('Shovel'));
 assert.ok(item('named_side_quests','quest_flute_boy').requires_missing_items.includes('Flute'));
 assert.ok(item('magic_medallions','medallion_quake').requires_missing_items.includes('Quake Medallion'));
 assert.ok(item('magic_medallions','medallion_ether').requires_missing_items.includes('Ether Medallion'));
});

test('the chapter 8 fallback Flippers mission is hidden as already acquired after the early checklist route',()=>{
 const engine=read('js/core/story-engine.js');
 assert.match(engine,/story_sidequest_zora_flippers[\s\S]{0,800}requires_missing_items:\["Zora's Flippers"\]/);
 const inventory=read('js/inventory/quests-inventory.js');
 assert.match(inventory,/if\(rewardAlreadyOwned\)return '<span class="side-quest-state">✓ Η ΑΝΑΒΑΘΜΙΣΗ ΕΧΕΙ ΗΔΗ ΑΠΟΚΤΗΘΕΙ<\/span>'/);
});

test('capacity upgrade rewards update the persisted maximum bomb and arrow counts',()=>{
 const vm=require('node:vm');
 const source=read('js/inventory/quests-inventory.js');
 const extract=signature=>{
  const start=source.indexOf(signature);
  assert.notEqual(start,-1,'Missing function: '+signature);
  const open=source.indexOf('{',start);
  let depth=0;
  for(let i=open;i<source.length;i++){
   if(source[i]==='{')depth++;
   if(source[i]==='}'&&--depth===0)return source.slice(start,i+1);
  }
  throw new Error('Unclosed function: '+signature);
 };
 const ctx=vm.createContext({
  battleState:{hearts:3,maxHearts:3,heartPieces:0,bottles:0,fairies:0,rupees:0,maxBombs:10,bombs:7,maxArrows:30,arrows:18},
  QUEST_DATA:{inventory_catalog:[]},QUESTS:[],unlockedItemNames:new Set(),completedStoryEvents:new Set(),
  getZeldaItemProgressEvents:()=>[],localStorage:{setItem(){}},window:{ZeldaDailyBonus:{refreshPendingRewards(){}}},queueGameStateSave(){}
 });
 vm.runInContext(extract('function grantZeldaRewards(')+';globalThis.award=grantZeldaRewards;',ctx);
 ctx.award(['Maximum 50 Bombs','Maximum 70 Arrows']);
 assert.equal(ctx.battleState.maxBombs,50);
 assert.equal(ctx.battleState.maxArrows,70);
 assert.equal(ctx.battleState.bombs,7,'capacity upgrade must not refill the bomb inventory');
 assert.equal(ctx.battleState.arrows,18,'capacity upgrade must not refill the arrow inventory');
});

test('one-time checklist rewards cannot be collected again through alternate routes',()=>{
 const quests=json('data/runtime/quest_index_v2.json');
 const item=(group,id)=>quests.optional_checklist.find(x=>x.id===group).items.find(x=>x.id===id);
 for(const [group,id,reward] of [
  ['permanent_items','item_flippers',"Zora's Flippers"],
  ['permanent_items','item_ice_rod','Ice Rod'],
  ['equipment_upgrades','upgrade_sword_tempered','Tempered Sword'],
  ['equipment_upgrades','upgrade_shield_red','Red Shield'],
  ['equipment_upgrades','upgrade_boomerang_magic','Magical Boomerang'],
  ['magic_medallions','medallion_bombos','Bombos Medallion'],
  ['named_side_quests','quest_mushroom_trade','Magic Powder'],
  ['magic_medallions','mad_batter','Half Magic']
 ])assert.ok(item(group,id).requires_missing_items?.includes(reward),id+' must not duplicate '+reward);
 const halfMagic=quests.inventory_catalog.find(x=>x.id==='Half Magic');
 assert.equal(halfMagic?.category,'progression_item');
 const inventory=read('js/inventory/quests-inventory.js');
 assert.match(inventory,/halfmagic:\["half_magic_obtained"\]/);
});

test('story choice selections and their events survive local/cloud save capture and restore',()=>{
  const game=read('js/core/game-state.js');
  const capture=game.slice(game.indexOf('function captureZeldaGameState'),game.indexOf('function migrateZeldaChapterProgress'));
  const restore=game.slice(game.indexOf('function writeZeldaGameState'),game.indexOf('function resetZeldaGameProgress'));
  assert.match(capture,/storyChoiceSelections:\s*JSON\.parse\(JSON\.stringify\(storyChoiceSelections\)\)/);
  assert.match(capture,/completedStoryEvents:\s*\[\.\.\.completedStoryEvents\]/);
  assert.match(restore,/storyChoiceSelections\s*=\s*state\.storyChoiceSelections[\s\S]*?localStorage\.setItem\("zeldaTravelerStoryChoices",\s*JSON\.stringify\(storyChoiceSelections\)\)/);
  assert.match(restore,/replaceSet\(completedStoryEvents,\s*state\.completedStoryEvents\)/);
  assert.match(restore,/localStorage\.setItem\("zeldaTravelerCompletedStoryEvents",\s*JSON\.stringify\(\[\.\.\.completedStoryEvents\]\)\)/);
});

test('a pending Side Quest choice remains pending across save restore and is not promoted to a committed choice',()=>{
  const story=read('js/core/story-engine.js');
  const game=read('js/core/game-state.js');
  assert.match(story,/storyChoiceSelections\[sceneId\]=choiceId\+":pending:"/);
  assert.match(story,/if\(String\(storyChoiceSelections\[sceneId\]\|\|""\)\.startsWith\(choiceId\+":pending"\)\)delete storyChoiceSelections\[sceneId\]/);
  assert.match(story,/const choiceMade=!choiceRequired\|\|\(validChoice&&!choiceValue\.includes\(":pending"\)\)/);
  assert.match(game,/typeof value==="string"&&value\.length<=240/);
  assert.match(game,/storyChoiceSelections\s*=\s*state\.storyChoiceSelections[\s\S]*?localStorage\.setItem\("zeldaTravelerStoryChoices",\s*JSON\.stringify\(storyChoiceSelections\)\)/);
});

test('Ether, Quake and Silver Arrows story choices match their canonical checklist prerequisites',()=>{
  const story=read('js/core/story-engine.js');
  const data=json('data/runtime/quest_index_v2.json');
  function findById(node,id){
    if(!node||typeof node!=='object')return null;
    if(Array.isArray(node)){for(const value of node){const found=findById(value,id);if(found)return found;}return null;}
    if(node.id===id)return node;
    for(const value of Object.values(node)){const found=findById(value,id);if(found)return found;}
    return null;
  }
  const ether=findById(data,'medallion_ether');
  const quake=findById(data,'medallion_quake');
  const silver=findById(data,'upgrade_silver_arrows');
  assert.deepEqual(ether.requires_items,['Book of Mudora','Master Sword']);
  assert.match(story,/"12\.1:2":\{location:"Death Mountain",requires_items:\["Book of Mudora","Master Sword"\]/);
  assert.equal(quake.requires_event,'agahnim_first_defeated');
  assert.match(story,/"13\.1:2":\{location:"Dark World",requires_event:"agahnim_first_defeated"/);
  assert.doesNotMatch(story,/"13\.1:2":\{[^}]*requires_items:\["Magic Mirror"\]/);
  assert.deepEqual(silver.requires_items,['Bow','Super Bomb']);
  assert.equal(silver.requires_event,'super_bomb_delivered');
  assert.match(story,/"14\.3:1":\{location:"Dark World",requires_items:\["Bow","Super Bomb"\],requires_event:"super_bomb_delivered"/);
});

test('Ice Lake Side Quest does not promise an unconfigured reward and keeps the existing heart collectible separate',()=>{
  const story=read('story/a_link_to_the_past.txt');
  const engine=read('js/core/story-engine.js');
  const data=json('data/runtime/quest_index_v2.json');
  function findById(node,id){
    if(!node||typeof node!=='object')return null;
    if(Array.isArray(node)){for(const value of node){const found=findById(value,id);if(found)return found;}return null;}
    if(node.id===id)return node;
    for(const value of Object.values(node)){const found=findById(value,id);if(found)return found;}
    return null;
  }
  const heart=findById(data,'heart_13');
  assert.match(story,/Ερεύνησε τις παγωμένες όχθες του νησιού πριν από την είσοδο στο παλάτι \(Side Quest\)/);
  assert.doesNotMatch(story,/Ερεύνησε τις παγωμένες όχθες του νησιού για κρυμμένες ρουπίες ή αντικείμενα/);
  assert.match(engine,/"11\.1:1":\{location:"Ice Lake",rewards:\["Rupees 50"\]\}/);
  assert.equal(heart.reward,'Piece of Heart');
  assert.deepEqual(heart.requires_items,['Magic Mirror']);
});

test('the final Pyramid and Ganon route does not require optional Flute or Magic Mirror',()=>{
  const quests=json('data/runtime/quest_index_v2.json');
  const travel=json('data/runtime/travel_encounters_v1.json');
  const world=read('js/world/world-travel.js');
  const finalQuest=quests.main_quests.find(item=>Number(item.chapter)===14);
  assert.ok(finalQuest);
  assert.deepEqual(finalQuest.prerequisites,[
    'crystal_1_obtained','crystal_2_obtained','crystal_3_obtained',
    'crystal_4_obtained','crystal_5_obtained','crystal_6_obtained','crystal_7_obtained'
  ]);
  assert.equal(finalQuest.required_events.includes('flute_obtained'),false);
  assert.equal(finalQuest.required_events.includes('magic_mirror_obtained'),false);
  assert.equal(travel.world_location_unlocks["Ganon's Tower"].chapter,14);
  assert.equal(travel.world_location_unlocks["Ganon's Tower"].requiresEvent,undefined);
  assert.equal(travel.world_location_unlocks["Pyramid Shop"].chapter,7);
  assert.equal(travel.world_location_unlocks["Pyramid Shop"].requiresEvent,undefined);
  assert.match(world,/"mysterious pond — pyramid of power":"Pyramid Shop"/);
  assert.match(world,/"mysterious pond - pyramid of power":"Pyramid Shop"/);
});

test('all 18 Side Quest choices generate one exact mission with matching location, requirements, events and rewards',()=>{
  const vm=require('node:vm');
  const engine=read('js/core/story-engine.js');
  const book=read('story/a_link_to_the_past.txt');
  const start=engine.indexOf('function parseStoryBookSections(');
  const open=engine.indexOf('{',start);
  assert.notEqual(start,-1);
  let depth=0,end=-1;
  for(let i=open;i<engine.length;i++){if(engine[i]==='{')depth++;if(engine[i]==='}'&&--depth===0){end=i+1;break;}}
  assert.notEqual(end,-1);
  const quests=Array.from({length:14},(_,index)=>({chapter:index+1,missions:[],completion_events:[]}));
  const context=vm.createContext({
    QUESTS:quests,
    cleanStoryChoiceText:value=>String(value||'').replace(/\s+/g,' ').trim(),
    cleanStoryHeading:value=>String(value||'').trim(),
    cleanStoryNarrative:value=>String(value||'').trim()
  });
  vm.runInContext(engine.slice(start,end)+';globalThis.parse=parseStoryBookSections;',context);
  const chapters=context.parse(book);
  const sideChoices=chapters.flatMap(chapter=>chapter.scenes.flatMap(scene=>
    scene.choices.filter(choice=>choice.requires_side_quest).map(choice=>({chapter:chapter.chapter,scene,choice}))
  ));
  assert.equal(sideChoices.length,18);
  const ids=new Set();
  for(const entry of sideChoices){
    const {chapter,scene,choice}=entry;
    assert.ok(choice.side_quest_id,scene.section_number+' must link a mission ID');
    assert.ok(!ids.has(choice.side_quest_id),'Duplicate Side Quest ID: '+choice.side_quest_id);
    ids.add(choice.side_quest_id);
    const quest=quests.find(item=>item.chapter===chapter);
    const matches=quest.missions.filter(mission=>mission.id===choice.side_quest_id);
    assert.equal(matches.length,1,scene.section_number+' must generate exactly one linked mission');
    const mission=matches[0];
    assert.equal(mission.kind,'optional');
    assert.ok(mission.location,scene.section_number+' must have a destination');
    assert.equal(mission.step_target,2000);
    assert.equal(mission.title,choice.text);
    assert.ok(Array.isArray(mission.rewards));
    assert.ok(Array.isArray(mission.requires_items));
    assert.ok(Array.isArray(mission.requires_missing_items));
    assert.ok(Array.isArray(mission.event_ids));
    assert.equal(typeof mission.requires_event,'string');
  }
});

test('cancelling the story-choice confirmation clears only the uncommitted dialog selection',()=>{
  const engine=read('js/core/story-engine.js');
  const start=engine.indexOf('function closeStoryChoiceDialog()');
  const open=engine.indexOf('{',start);
  assert.notEqual(start,-1);
  let depth=0,end=-1;
  for(let i=open;i<engine.length;i++){if(engine[i]==='{')depth++;if(engine[i]==='}'&&--depth===0){end=i+1;break;}}
  assert.notEqual(end,-1);
  const vm=require('node:vm');
  const context=vm.createContext({
    storyChoiceDialog:{hidden:false},
    document:{body:{style:{overflow:'hidden'}}}
  });
  vm.runInContext('let pendingStoryChoice={sceneId:"book_ch01_sec_02",choiceId:"2"};'+engine.slice(start,end)+
    ';globalThis.close=closeStoryChoiceDialog;globalThis.pending=()=>pendingStoryChoice;',context);
  context.close();
  assert.equal(context.storyChoiceDialog.hidden,true);
  assert.equal(context.document.body.style.overflow,'');
  assert.equal(context.pending(),null);
});

test('story choices require explicit Yes/No confirmation before committing',()=>{
  const engine=read('js/core/story-engine.js');
  const handlerStart=engine.indexOf('function handleStoryChoiceClick(');
  const handlerOpen=engine.indexOf('{',handlerStart);
  assert.notEqual(handlerStart,-1);
  let depth=0,handlerEnd=-1;
  for(let i=handlerOpen;i<engine.length;i++){if(engine[i]==='{')depth++;if(engine[i]==='}'&&--depth===0){handlerEnd=i+1;break;}}
  assert.notEqual(handlerEnd,-1);
  const handler=engine.slice(handlerStart,handlerEnd);
  assert.match(handler,/storyChoiceConfirmText/);
  assert.match(handler,/storyChoiceDialog\.hidden=false/);
  assert.doesNotMatch(handler,/commitStoryChoice\(\)/,'clicking a choice must not commit before confirmation');
  assert.match(engine,/storyChoiceConfirmYes.*commitStoryChoice/s);
  assert.match(engine,/storyChoiceConfirmCancel.*closeStoryChoiceDialog/s);
  const html=read('index.html');
  assert.match(html,/id="storyChoiceConfirmYes">ΝΑΙ<\/button>/);
  assert.match(html,/id="storyChoiceConfirmCancel">ΟΧΙ<\/button>/);
});

test('all 18 Side Quest mission IDs bind and resolve only their own pending story branch',()=>{
  const vm=require('node:vm');
  const engine=read('js/core/story-engine.js');
  const book=read('story/a_link_to_the_past.txt');
  const start=engine.indexOf('function parseStoryBookSections('),open=engine.indexOf('{',start);
  let depth=0,end=-1;
  for(let i=open;i<engine.length;i++){if(engine[i]==='{')depth++;if(engine[i]==='}'&&--depth===0){end=i+1;break;}}
  const quests=Array.from({length:14},(_,index)=>({chapter:index+1,missions:[],completion_events:[]}));
  const parseContext=vm.createContext({QUESTS:quests,cleanStoryChoiceText:value=>String(value||'').trim(),cleanStoryHeading:value=>String(value||'').trim(),cleanStoryNarrative:value=>String(value||'').trim()});
  vm.runInContext(engine.slice(start,end)+';globalThis.parse=parseStoryBookSections;',parseContext);
  const choices=parseContext.parse(book).flatMap(chapter=>chapter.scenes.flatMap(scene=>scene.choices.filter(choice=>choice.requires_side_quest).map(choice=>({scene,choice}))));
  const inventory=read('js/inventory/quests-inventory.js');
  const extract=signature=>{
    const from=inventory.indexOf(signature),brace=inventory.indexOf('{',from);
    assert.notEqual(from,-1);
    let level=0;
    for(let i=brace;i<inventory.length;i++){if(inventory[i]==='{')level++;if(inventory[i]==='}'&&--level===0)return inventory.slice(from,i+1);}
    throw new Error('Unclosed '+signature);
  };
  const bind=extract('function bindPendingStoryChoiceToSideQuest(');
  const match=extract('function isMatchingPendingSideQuest(');
  const context=vm.createContext({});
  vm.runInContext(bind+';'+match+';globalThis.api={bind:bindPendingStoryChoiceToSideQuest,match:isMatchingPendingSideQuest};',context);
  assert.equal(choices.length,18);
  for(const {scene,choice} of choices){
    const pending=choice.id+':pending';
    const bound=context.api.bind(pending,'mission',choice.side_quest_id);
    assert.equal(bound,pending+':mission:'+choice.side_quest_id);
    assert.equal(context.api.match(bound,'mission',choice.side_quest_id),true,scene.section_number+' exact mission must resolve');
    assert.equal(context.api.match(bound,'mission',choice.side_quest_id+'_wrong'),false,scene.section_number+' must reject another mission');
    assert.equal(context.api.match(bound,'checklist',choice.side_quest_id),false,scene.section_number+' must reject another mission type');
  }
  const complete=inventory.slice(inventory.indexOf('function completeActiveSideQuest()'),inventory.indexOf('function renderMissions()'));
  assert.match(complete,/isMatchingPendingSideQuest\(value,type,id\)/);
  assert.match(complete,/activeQuestIndex=returnQuestIndex/);
  assert.match(complete,/storySceneIndex=returnSceneIndex/);
  assert.match(complete,/storyChoiceSelections\[pendingStoryScene\.id\]=selectedChoiceId/);
  assert.match(complete,/advanceStoryScene\(false/);
});

test('active Side Quest, travel progress and pending story branch are all included in save/restore',()=>{
  const game=read('js/core/game-state.js');
  const capture=game.slice(game.indexOf('function captureZeldaGameState'),game.indexOf('function migrateZeldaChapterProgress'));
  const restore=game.slice(game.indexOf('function writeZeldaGameState'),game.indexOf('function resetZeldaGameProgress'));
  for(const field of ['activeQuestIndex','storySceneIndex','activeSideQuestId','activeSideQuestType','sideQuestProgressById','sideQuestTravelProgressById','storyChoiceSelections']){
    assert.match(capture,new RegExp('\\b'+field+'\\b\\s*[:,]'));
  }
  assert.match(restore,/activeSideQuestId\s*=\s*typeof state\.activeSideQuestId/);
  assert.match(restore,/activeSideQuestType\s*=\s*\[\"mission\",\"checklist\",\"event\"\]/);
  assert.match(restore,/sideQuestProgressById\s*=\s*state\.sideQuestProgressById/);
  assert.match(restore,/sideQuestTravelProgressById\s*=\s*state\.sideQuestTravelProgressById/);
  assert.match(restore,/storyChoiceSelections\s*=\s*state\.storyChoiceSelections/);
});


test('newly captured game states use the current schema 12 and skip legacy migration',()=>{
  const game=read('js/core/game-state.js');
  const capture=game.slice(game.indexOf('function captureZeldaGameState'),game.indexOf('function migrateZeldaChapterProgress'));
  assert.match(capture,/schemaVersion:\s*12/);
  const migration=game.slice(game.indexOf('function migrateZeldaChapterProgress'),game.indexOf('function writeZeldaGameState'));
  assert.match(migration,/if\(version>=12\)return state/);
});


test('Book of Mudora acquisition does not count as using it; section 3.1 records the use event',()=>{
  const inventory=read('js/inventory/quests-inventory.js');
  const mapping=inventory.slice(inventory.indexOf('const permanentItemProgressEvents'),inventory.indexOf('function getZeldaItemProgressEvents'));
  assert.doesNotMatch(mapping,/bookofmudora/);
  const engine=read('js/core/story-engine.js');
  const parser=engine.slice(engine.indexOf('const scene={'),engine.indexOf('const choiceFollowup=choiceFollowupsBySection'));
  assert.ok(engine.includes('if(sectionNumber==="3.1")scene.event_ids=[...new Set([...(scene.event_ids||[]),"book_of_mudora_used"])];'));
  const game=read('js/core/game-state.js');
  const migration=game.slice(game.indexOf('function migrateZeldaChapterProgress'),game.indexOf('function writeZeldaGameState'));
  assert.doesNotMatch(migration,/\["book_of_mudora_used",\["Book of Mudora"\]/);
  assert.match(migration,/completedScenes\.has\("book_ch03_sec_01"\).*book_of_mudora_used/s);
});


test('Pegasus Boots Side Quest is unavailable once the permanent item is already owned',()=>{
  const story=read('js/core/story-engine.js');
  const definition=story.slice(story.indexOf('"2.5:2":{'),story.indexOf('"3.1:2":{'));
  assert.match(definition,/requires_missing_items:\["Pegasus Boots"\]/);
  assert.match(definition,/rewards:\["Pegasus Boots"\]/);
  const inventory=read('js/inventory/quests-inventory.js');
  assert.match(inventory,/pegasusboots:\["pegasus_boots_obtained"\]/);
});


test('Old Man and Flute Boy completion events require completed quest evidence, not item possession',()=>{
  const game=read('js/core/game-state.js');
  const start=game.indexOf('function migrateZeldaChapterProgress('),open=game.indexOf('{',start);
  let depth=0,end=-1;
  for(let i=open;i<game.length;i++){if(game[i]==='{')depth++;if(game[i]==='}'&&--depth===0){end=i+1;break;}}
  const vm=require('node:vm'),ctx=vm.createContext({});
  vm.runInContext(game.slice(start,end)+';globalThis.migrate=migrateZeldaChapterProgress;',ctx);
  const possessed={schemaVersion:7,unlockedItems:['Magic Mirror','Shovel','Flute'],completedOptionalSteps:[],completedMissionSteps:[],completedStoryEvents:[]};
  const possessionOnly=ctx.migrate(possessed);
  for(const id of ['old_man_route_completed','flute_boy_shovel_given','flute_boy_event_completed']) assert.equal(Array.from(possessionOnly.completedStoryEvents).includes(id),false,id+' must not be inferred from inventory');
  const completed={schemaVersion:7,unlockedItems:['Magic Mirror','Shovel','Flute'],completedOptionalSteps:['quest_old_man_route','item_shovel','quest_flute_boy'],completedMissionSteps:[],completedStoryEvents:[]};
  const questCompletion=ctx.migrate(completed);
  for(const id of ['old_man_route_completed','flute_boy_shovel_given','flute_boy_event_completed']) assert.ok(Array.from(questCompletion.completedStoryEvents).includes(id),id+' must backfill from completed quest evidence');
  const storyCompletion={schemaVersion:7,unlockedItems:[],completedOptionalSteps:[],completedMissionSteps:['story_sidequest_4_1_2','story_sidequest_5_1_2'],completedStoryEvents:[]};
  const storyEvents=ctx.migrate(storyCompletion).completedStoryEvents;
  for(const id of ['old_man_route_completed','flute_boy_shovel_given','flute_boy_event_completed']) assert.ok(Array.from(storyEvents).includes(id),id+' must backfill from completed story Side Quest');
});


test('story Old Man and Flute Boy detours complete their matching checklist entries without duplicate rewards',()=>{
  const engine=read('js/core/story-engine.js');
  assert.match(engine, /completes_checklist_ids:\[\.\.\.\(definition\.completes_checklist_ids\|\|\[\]\)\]/);
  const inventory=read('js/inventory/quests-inventory.js');
  const start=inventory.indexOf('function completeActiveSideQuest()');
  const end=inventory.indexOf('function handleSideQuestActionClick',start);
  const completion=inventory.slice(start,end);
  const missionBranch=completion.slice(0,completion.indexOf('} else if(type==="checklist")'));
  assert.match(missionBranch,/for\(const linkedId of \(item\.completes_checklist_ids\|\|\[\]\)\)/);
  assert.match(missionBranch,/completedOptionalSteps\.add\(String\(linkedId\)\)/);
  assert.match(missionBranch,/recordChecklistStoryEvents\(linked\)/);
  assert.doesNotMatch(missionBranch,/grantZeldaRewards\(\[linked\.reward\]\)/);
});


test('every story Side Quest reward shared with a canonical checklist reward links that checklist entry',()=>{
  const engine=read('js/core/story-engine.js');
  const data=json('data/runtime/quest_index_v2.json');
  const checklistRewards=new Map();
  for(const group of data.optional_checklist||[]) for(const item of group.items||[]){
    if(!item.reward)continue;
    const key=String(item.reward).toLocaleLowerCase('en');
    if(!checklistRewards.has(key))checklistRewards.set(key,[]);
    checklistRewards.get(key).push(item.id);
  }
  const definitions=engine.slice(engine.indexOf('const sideQuestDefinitions='),engine.indexOf('const definition=sideQuestDefinitions'));
  const entries=[...definitions.matchAll(/"([^"]+)":\{([^{}]*)\}/g)];
  const audited=[];
  for(const [,choiceId,body] of entries){
    const rewardBlock=/rewards:\[([^\]]*)\]/.exec(body);
    if(!rewardBlock)continue;
    const rewards=[...rewardBlock[1].matchAll(/"([^"]+)"/g)].map(match=>match[1]);
    const linksBlock=/completes_checklist_ids:\[([^\]]*)\]/.exec(body);
    const links=linksBlock?[...linksBlock[1].matchAll(/"([^"]+)"/g)].map(match=>match[1]):[];
    for(const reward of rewards) for(const checklistId of checklistRewards.get(reward.toLocaleLowerCase('en'))||[]){
      assert.ok(links.includes(checklistId),choiceId+' reward '+reward+' must link canonical checklist '+checklistId);
      audited.push(choiceId+':'+checklistId);
    }
  }
  const zoraIndex=engine.indexOf('id:"story_sidequest_zora_flippers"');
  assert.notEqual(zoraIndex,-1);
  const zora=engine.slice(zoraIndex,zoraIndex+900);
  assert.match(zora,/completes_checklist_ids:\["item_flippers"\]/);
  assert.ok(audited.length>=7,'expected all configured story/checklist reward overlaps to be covered');
});

test('canonical ALttP reachability gates cannot be skipped (Phase B audit)',()=>{
 const quests=json('data/runtime/quest_index_v2.json');
 const item=id=>quests.optional_checklist.flatMap(group=>group.items).find(entry=>entry.id===id);
 const requires=(id,needed)=>assert.ok((item(id).requires_items||[]).includes(needed),id+' must require '+needed);
 // Waterfall of Wishing and Pond of Happiness are reached by swimming.
 for(const id of ['upgrade_shield_red','upgrade_boomerang_magic','capacity_bombs_50','capacity_arrows_70'])requires(id,"Zora's Flippers");
 // Mad Batter well stakes need the Magic Hammer; the Ice Rod cave needs Bombs.
 requires('mad_batter','Magic Hammer');
 requires('item_ice_rod','Bombs');
 // The 15-second race cannot be beaten without Pegasus Boots.
 requires('heart_04','Pegasus Boots');
 requires('minigame_race','Pegasus Boots');
 // Magic Cape and Cane of Byrna are actually obtainable, with canonical gates,
 // so heart_18 (which requires the Cape) is not a dead end.
 assert.equal(item('item_magic_cape').reward,'Magic Cape');
 requires('item_magic_cape','Pegasus Boots');
 assert.equal(item('item_cane_byrna').reward,'Cane of Byrna');
 requires('item_cane_byrna','Magic Hammer');
 requires('item_cane_byrna','Magic Cape');
 // Minigames are alternate entry points for the same Piece of Heart, never a
 // second copy: no direct reward, linked canonical checklist completion.
 for(const [minigame,heart] of [['minigame_race','heart_04'],['minigame_digging','heart_16'],['minigame_chest','heart_19']]){
  assert.equal(item(minigame).reward,undefined,minigame+' must not grant a duplicate Piece of Heart');
  assert.deepEqual(item(minigame).completes_checklist_ids,[heart]);
  assert.equal(item(heart).reward,'Piece of Heart');
 }
});

test('alternate entry points grant each canonical collectible only once',()=>{
 const quests=json('data/runtime/quest_index_v2.json');
 const inventory=read('js/inventory/quests-inventory.js');
 const chapterOne=quests.main_quests[0].missions;
 const links={ch01_step_10:['heart_01'],ch01_step_11:['item_mushroom'],ch01_step_12:['heart_02'],ch01_step_13:['heart_03'],ch01_step_14:['bottle_01','bottle_02'],ch01_step_16:['heart_04'],ch01_step_17:['quest_mushroom_trade']};
 for(const [missionId,checklistIds] of Object.entries(links)){
  assert.deepEqual(chapterOne.find(mission=>mission.id===missionId).completes_checklist_ids,checklistIds,missionId+' must link its canonical checklist collectible');
 }
 assert.match(inventory,/alreadyRewarded/);
 assert.match(inventory,/grantedByMission/);
 // Boss Heart Containers are granted by the story section; the checklist
 // entries only track them, so they cannot be collected a second time.
 const containers=quests.optional_checklist.find(group=>group.id==='heart_containers').items;
 for(const entry of containers.filter(entry=>entry.id!=='heart_container_sanctuary')){
  assert.equal(entry.reward,undefined,entry.id+' must not grant a duplicate Heart Container');
 }
});

test('story choice aria-pressed reflects the actual selected choice, not the default styling', () => {
  const source = read('js/core/story-engine.js');
  assert.ok(source.includes("aria-pressed=\"'+(active?'true':'false')+'\""));
  assert.equal(source.includes("aria-pressed=\"'+(isDefault?'true':'false')+'\""), false);
});

test('verified Activity polling automatically applies daily steps and campaign goals after cloud restore', () => {
  const account = read('js/account/account-sync.js');
  assert.match(account, /let zeldaCloudStateReady=false/);
  assert.match(account, /await initializeZeldaCloudState\(true\);\s*zeldaCloudStateReady=true/);
  const sync = account.slice(account.indexOf('async function syncZeldaActivitySteps'), account.indexOf('async function initializeZeldaActivity'));
  assert.match(sync, /latestZeldaActivityRows=activityRows/);
  assert.match(sync, /if\(zeldaCloudStateReady&&zeldaPlayerValidatedThisLoad&&activeZeldaPlayerId!=="legacy"\)\{\s*applyPendingZeldaActivitySteps\(\);\s*\}/);
  const processor = account.slice(account.indexOf('function applyPendingZeldaActivitySteps'), account.indexOf('function renderZeldaAccount'));
  assert.match(processor, /window\.ZeldaDailyBonus\.syncHistory/);
  assert.match(processor, /window\.ZeldaWorldTravel|renderCampaignProgress\(latestZeldaActivityRows\)/);
  assert.match(processor, /zeldaStoryAdvancedByDate\[date\]!==true/);
});

test('Link auto-progress selects only the preselected main route and preserves player choices', () => {
  const account = read('js/account/account-sync.js');
  const helper = account.slice(account.indexOf('function selectLinkDefaultStoryRoute'), account.indexOf('function applyPendingZeldaActivitySteps'));
  assert.match(helper, /activeZeldaPlayerId!==LINK_AUTO_PROGRESS_PLAYER_ID/);
  assert.match(helper, /if\(String\(storyChoiceSelections\[scene.id\]\|\|""\)\)return false/);
  assert.match(helper, /choices\.find\(item=>item&&item\.requires_side_quest!==true\)/);
  assert.match(helper, /storyChoiceSelections\[scene.id\]=choiceId/);
  assert.match(helper, /completedStoryEvents\.add\(eventId\)/);
  assert.match(helper, /queueGameStateSave\(\)/);
  assert.match(account, /if\(activeScene\)selectLinkDefaultStoryRoute\(activeScene\)/);
  assert.match(account, /if\(zeldaActivitySyncBusy\)\{zeldaActivitySyncQueued=true;return;\}/);
  assert.match(account, /if\(zeldaActivitySyncQueued\)\{/);
});

test('daily reward notices never cover an already open gameplay or settings dialog', () => {
  const source = read('js/features/daily-bonus.js');
  const show = source.slice(source.indexOf('function showRewardNotices'), source.indexOf('document.addEventListener("zelda:first-visit-guide-closed"'));
  assert.match(show, /querySelectorAll\(['"]dialog\[open\]['"]\)/);
  assert.match(show, /openDialog!==dialog/);
  assert.match(source, /addEventListener\(['"]close['"],event=>/);
  assert.match(source, /event\.target\.id!==['"]dailyRewardDialog['"]/);
});


test('autonomous Link follows the boss-gate CTA before tapping the story image', () => {
  const runner = read('tests/autonomous-link.mjs');
  const decision = runner.slice(runner.indexOf('async function chooseNextAction'), runner.indexOf("let outcome='BLOCKED'"));
  const bossGate = decision.indexOf("const bossGate=page.locator('#bossGateCtaBtn:not(:disabled)')");
  const storyImage = decision.indexOf("const image=page.locator('#storySceneImage')");
  assert.ok(bossGate >= 0, 'runner must recognize the real boss-gate CTA');
  assert.ok(storyImage > bossGate, 'boss-gate CTA must be handled before the decorative story image');
  assert.match(decision, /click\(page,bossGate,'open-boss-gate-missions'\)/);
});


test('autonomous Link syncs approach steps from Missions while a boss fight remains disabled', () => {
  const runner=read('tests/autonomous-link.mjs');
  const decision=runner.slice(runner.indexOf('async function chooseNextAction'),runner.indexOf("let outcome='BLOCKED'"));
  const blockedBoss=decision.indexOf("const bossApproach=page.locator('#bossFightBtn:disabled')");
  const missionsReturn=decision.indexOf("const activeTab=await page.locator('.nav-btn.active').getAttribute('data-tab')",blockedBoss);
  assert.ok(blockedBoss>=0,'runner must detect the real disabled boss approach control');
  assert.ok(missionsReturn>blockedBoss,'boss approach sync must run before navigating away from Missions');
  assert.match(decision.slice(blockedBoss,missionsReturn),/syncQaSteps\(page\)/);
});

test('autonomous Link does not treat the completed boss button as an approach-step gate', () => {
  const runner=read('tests/autonomous-link.mjs');
  const decision=runner.slice(runner.indexOf('async function chooseNextAction'),runner.indexOf("let outcome='BLOCKED'"));
  const bossApproach=decision.indexOf("const bossApproach=page.locator('#bossFightBtn:disabled')");
  const missionsReturn=decision.indexOf("const activeTab=await page.locator('.nav-btn.active')",bossApproach);
  const branch=decision.slice(bossApproach,missionsReturn);
  assert.ok(bossApproach>=0&&missionsReturn>bossApproach,'completed boss detection must be evaluated before the post-boss tab fallback');
  assert.match(branch,/ΟΛΟΚΛΗΡΩΘΗΚΕ\|COMPLETED/);
  assert.match(branch,/Απομένουν\\s\+\[\\d\.,\]\+\\s\+βήματα προσέγγισης/);
  assert.match(branch,/if\(!completed&&waitingForSteps\)/);
  assert.match(branch,/syncQaSteps\(page\)/);
});

test('autonomous Link stall detection recognizes boss victories as gameplay progress', () => {
  const runner = read('tests/autonomous-link.mjs');
  assert.match(runner, /defeatedBosses:Array\.isArray\(battleState\?\.defeatedBosses\)/);
  assert.match(runner, /defeatedBosses:after\.defeatedBosses/);
});
