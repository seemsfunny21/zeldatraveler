import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {adaptiveDailyTarget,sectionTarget,campaignProgress,activeWalkingDays,canEnterFinalChapter,addDailySteps,applyActivityBatch,applyActivityDailyRows,targetFromMultiplier,localDateAthens} from "../src/domain/progression.js";
import {createInitialState,validateState,saveState,loadState,SAVE_KEY} from "../src/domain/state.js";
import {bossSuccessChance,resolveBossBattle,requiredBossItems} from "../src/domain/combat.js";
import {grantStoryRewards,completeStoryChapter} from "../src/domain/story-rewards.js";
import {sideQuestAvailability,startSideQuest,addSideQuestBonus,leaveSideQuest,completeSideQuest} from "../src/domain/sidequests.js";
import {canPurchase,purchaseWare,useBottledPotion} from "../src/domain/shop.js";
import {isDestinationUnlocked,startTravelRoute,addTravelSteps,resolveTravelEncounter} from "../src/domain/travel.js";
import {incentiveStreak,incentivePercent,updateDailyBonusRecord,applyDailyBonusRewards,enterDarkPath,resolveDarkPath} from "../src/domain/daily-bonus.js";
const story=JSON.parse(readFileSync(new URL("../data/story-sections.json",import.meta.url)));
const metadata=JSON.parse(readFileSync(new URL("../data/story-metadata.json",import.meta.url)));
const followups=JSON.parse(readFileSync(new URL("../data/choice-followups.json",import.meta.url)));
const quest=JSON.parse(readFileSync(new URL("../../data/runtime/quest_index_v2.json",import.meta.url)));
const map=JSON.parse(readFileSync(new URL("../../data/runtime/world_map_nodes_v1.json",import.meta.url)));
const shops=JSON.parse(readFileSync(new URL("../../data/runtime/shop_catalog_v1.json",import.meta.url)));
const battle=JSON.parse(readFileSync(new URL("../../data/runtime/battle_system_v1.json",import.meta.url)));
const travel=JSON.parse(readFileSync(new URL("../../data/runtime/travel_encounters_v1.json",import.meta.url)));
const items=JSON.parse(readFileSync(new URL("../../images/items/manifest.json",import.meta.url)));

test("canonical story catalog contains all 14 chapters and 71 illustrated sections",()=>{
 assert.equal(story.chapters.length,14);assert.equal(story.sections.length,71);
 assert.equal(new Set(story.sections.map(x=>x.id)).size,71);
 assert.ok(story.sections.every(x=>x.image&&x.narrative.length>100));
 assert.equal(story.sections.filter(x=>x.choices.length).length,70);
 assert.equal(story.sections.reduce((n,x)=>n+x.choices.length,0),141);
});
test("story sections are in strict chapter/section order",()=>{
 for(let i=0;i<story.sections.length;i++){const s=story.sections[i];assert.equal(s.chapter,Number(s.id.split(".")[0]));if(i)assert.ok(story.sections[i-1].chapter<s.chapter||story.sections[i-1].section<s.section);}
});
test("reference catalogs needed by V2 exist and are non-empty",()=>{
 assert.equal(quest.main_quests.length,14);assert.ok(quest.optional_checklist.length>0);
 assert.ok(map.nodes.length>=15);assert.ok(shops.shops.length>0);assert.ok(battle.bosses.length>=10);
 assert.ok(Object.keys(items).length>=40);
 assert.equal(Object.keys(metadata.rewardsBySection).length,30);assert.equal(Object.keys(metadata.bossesByChapter).length,13);assert.equal(Object.keys(metadata.sideQuestChoices).length,18);assert.equal(Object.keys(followups).length,40);
});
test("adaptive daily goal starts at 5,000 and stays bounded",()=>{
 assert.equal(adaptiveDailyTarget([]),5000);assert.equal(adaptiveDailyTarget([2000]),1800);assert.equal(adaptiveDailyTarget([15000]),11000);assert.ok(adaptiveDailyTarget([100000])<=12000);
});
test("section target follows and freezes its adaptive multiplier",()=>{assert.equal(targetFromMultiplier(1),5000);assert.equal(targetFromMultiplier(0.36),1800);assert.equal(targetFromMultiplier(9),12000);});
test("campaign progress clamps at 360,000",()=>{assert.deepEqual(campaignProgress(500000),{total:360000,percent:100,remaining:0});});
test("30 active days require at least 2,000 steps each",()=>{
 const days=Object.fromEntries(Array.from({length:29},(_,i)=>[`2026-01-${String(i+1).padStart(2,"0")}`,2500]));
 assert.equal(canEnterFinalChapter(days),false);days["2026-01-30"]=2000;assert.equal(canEnterFinalChapter(days),true);days["2026-01-30"]=1999;assert.equal(activeWalkingDays(days),29);
});
test("daily steps reject invalid input and count once per action",()=>{
 const state=createInitialState();const date=localDateAthens();const next=addDailySteps(state,date,1250);assert.equal(next.totalSteps,1250);assert.equal(next.dailyStepsByDate[date],1250);assert.throws(()=>addDailySteps(state,"17/12/2026",1));assert.throws(()=>addDailySteps(state,date,-1));assert.throws(()=>addDailySteps(state,"9999-12-31",1));
});
test("save validation bounds untrusted state",()=>{
 const state=validateState({schemaVersion:1,totalSteps:999999,sectionIndex:999,rupees:-2,unlockedItems:"bad"});assert.equal(state.totalSteps,360000);assert.equal(state.sectionIndex,71);assert.equal(state.rupees,0);assert.deepEqual(state.unlockedItems,[]);
});
test("boss battle checks required items before resource deduction",()=>{
 const state={hearts:5,unlockedItems:[],battleLog:[],defeatedBosses:[]};
 assert.throws(()=>resolveBossBattle(state,{id:"armos",chapter:2,heart_target:5,helpful_items:[{name:"Bow",required:true}]}));
 assert.equal(state.hearts,5);
});
test("first two bosses use fixed baseline and later boss chance is bounded",()=>{
 assert.equal(bossSuccessChance({hearts:1,target:8,firstTwo:true}),85);
 assert.equal(bossSuccessChance({hearts:0,target:20}),30);
 assert.equal(bossSuccessChance({hearts:20,target:1,fairies:1}),95);
});
test("boss battle records one deterministic outcome without mutating source state",()=>{
 const state={hearts:5,unlockedItems:["Bow"],battleLog:[],defeatedBosses:[]};
 const result=resolveBossBattle(state,{id:"armos",chapter:2,heart_target:5,helpful_items:[{name:"Bow",required:true}]},{roll:0.1});
 assert.deepEqual(result.defeatedBosses,["armos"]);assert.equal(state.defeatedBosses.length,0);assert.equal(result.battleLog.length,1);
});

test("optional quest lifecycle preserves progress on pause and grants rewards once",()=>{
 const state={...createInitialState(),unlockedItems:[],completedSideQuests:[],sideQuestProgress:{},rupees:0,heartPieces:0,maxHearts:3,hearts:3};
 const quest={id:"test-quest",name:"Test",step_target:2000,reward:"20 Rupees"};
 assert.equal(sideQuestAvailability(state,quest).available,true);
 let next=startSideQuest(state,quest);next=addSideQuestBonus(next,900);next=leaveSideQuest(next);
 assert.equal(next.sideQuestProgress["test-quest"],900);
 next=startSideQuest(next,quest);next=addSideQuestBonus(next,1100);
 next=completeSideQuest(next,quest);
 assert.equal(next.rupees,20);assert.equal(next.completedSideQuests.includes("test-quest"),true);
 assert.throws(()=>completeSideQuest(next,quest));
});
test("optional quest prerequisites are enforced",()=>{
 const state={...createInitialState(),unlockedItems:[],completedStoryEvents:[]};
 const quest={id:"locked",requires_items:["Bow"],requires_event:"bow_found"};
 assert.equal(sideQuestAvailability(state,quest).available,false);
 assert.throws(()=>startSideQuest(state,quest));
});

test("Activity batch ingestion is idempotent and rejects malformed rows",()=>{
 const state=createInitialState();
 const date=localDateAthens();const rows=[{id:"sample-1",date,steps:1200},{id:"sample-1",date,steps:1200},{id:"bad",date:"17-12-2026",steps:500},{id:"sample-2",date,steps:800}];
 const first=applyActivityBatch(state,rows);
 assert.equal(first.appliedSteps,2000);assert.equal(first.state.totalSteps,2000);assert.equal(first.state.dailyStepsByDate[date],2000);
 const second=applyActivityBatch(first.state,rows);
 assert.equal(second.appliedSteps,0);assert.equal(second.state.totalSteps,2000);
});

test("shop purchases are atomic and enforce rupees, ownership and bottle capacity",()=>{
 const state={...createInitialState(),rupees:100,unlockedItems:["Bottle 1"],bottledGoods:[]};
 const potion={id:"red",name:"Red Potion",price:60,bottle:true,potion:"red"};
 const bought=purchaseWare(state,potion);
 assert.equal(bought.rupees,40);assert.equal(bought.bottledGoods.length,1);assert.equal(state.rupees,100);
 assert.equal(canPurchase(bought,potion).ok,false);
 assert.throws(()=>purchaseWare({...bought,rupees:10},{id:"bombs",price:50,bombs:10}));
});
test("shop upgrade rejects an already owned tier",()=>{
 const state={...createInitialState(),rupees:500,unlockedItems:["Fighter's Shield"]};
 const ware={id:"shield",price:50,unlock:"Fighter's Shield"};
 assert.equal(canPurchase(state,ware).ok,false);
});

test("story rewards unlock exact items, rupees, hearts and story events",()=>{
 const base={...createInitialState(),unlockedItems:[],completedStoryEvents:[],rupees:0,hearts:3,maxHearts:3};
 const lamp=grantStoryRewards(base,{id:"1.1",rewards:["Lamp"]});
 assert.ok(lamp.unlockedItems.includes("Lamp"));
 const pendant=grantStoryRewards(base,{id:"2.5",rewards:["Pendant of Courage","Heart Container","Rupees 100"]});
 assert.ok(pendant.unlockedItems.includes("Pendant of Courage"));assert.equal(pendant.rupees,100);assert.equal(pendant.maxHearts,4);assert.equal(pendant.hearts,4);
 const world=grantStoryRewards(base,{id:"5.5",rewards:["Dark World unlocked"]});
 assert.equal(world.world,"dark");assert.ok(world.completedStoryEvents.includes("dark_world_unlocked"));
});
test("chapter completion records its canonical completion events once",()=>{
 const state={...createInitialState(),completedChapters:[],completedStoryEvents:[]};
 const chapter={chapter:1,completion_events:["lamp_obtained","zelda_rescued"]};
 const done=completeStoryChapter(state,chapter);
 assert.deepEqual(done.completedChapters,[1]);assert.deepEqual(done.completedStoryEvents,["lamp_obtained","zelda_rescued"]);
});
test("boss required item IDs map to actual inventory names",()=>{
 const boss=battle.bosses.find(x=>x.id==="armos_knights");
 assert.deepEqual(requiredBossItems(boss),["Bow"]);
});
test("boss defeat sends Link home, resets approach steps and records one lost day",()=>{
 const state={...createInitialState(),hearts:4,sectionProgress:4200,unlockedItems:["Bow"],defeatedBosses:["ball_chain_trooper","lanmolas"],battleLog:[],completedStoryEvents:[],lostDays:0};
 const boss={id:"blind",chapter:10,heart_target:9,helpful_items:[]};
 const result=resolveBossBattle(state,boss,{roll:0.99});
 assert.equal(result.location,"Link's House");assert.equal(result.sectionProgress,0);assert.equal(result.lostDays,1);assert.equal(result.hearts,4);assert.equal(state.sectionProgress,4200);
});

test("every canonical chapter requirement has a source reward, story event, side quest or boss event",()=>{
 let state={...createInitialState(),unlockedItems:[],completedStoryEvents:[],rupees:0,hearts:3,maxHearts:3};
 for(const [sectionId,rewards] of Object.entries(metadata.rewardsBySection))state=grantStoryRewards(state,{id:sectionId,rewards,events:metadata.eventsBySection[sectionId]||[]});
 for(const events of Object.values(metadata.eventsByBoss))state.completedStoryEvents.push(...events);
 for(const quest of Object.values(metadata.sideQuestChoices))state.completedStoryEvents.push(...(quest.event_ids||[]),...(quest.extra_events||[]),...(quest.completes_checklist_ids||[]));
 const available=new Set(state.completedStoryEvents);
 const missing=quest.main_quests.flatMap(chapter=>(chapter.required_events||[]).filter(event=>!available.has(event)).map(event=>chapter.chapter+":"+event));
 assert.deepEqual(missing,[]);
});
test("chapter completion refuses to skip missing mandatory story events",()=>{
 const state={...createInitialState(),completedChapters:[],completedStoryEvents:[]};
 assert.throws(()=>completeStoryChapter(state,{chapter:4,required_events:["old_man_route_completed"],completion_events:[]}),/old_man_route_completed/);
});

test("world travel enforces unlocks, 2,000-step routes and route completion",()=>{
 const state=createInitialState();
 assert.equal(isDestinationUnlocked(state,travel,"Kakariko Village",1),true);
 assert.equal(isDestinationUnlocked(state,travel,"Eastern Hyrule",1),false);
 assert.equal(isDestinationUnlocked(state,travel,"Dark World",6),false);
 const route=startTravelRoute(state,travel,"Kakariko Village",1);
 assert.equal(route.travelRoute.required,2000);
 const half=addTravelSteps(route,1000,travel,{roll:0.99});
 assert.equal(half.location,"Link's House");assert.equal(half.travelRoute.progress,1000);
 const done=addTravelSteps(half,1000,travel,{roll:0.99});
 assert.equal(done.location,"Kakariko Village");assert.equal(done.travelRoute,null);assert.equal(done.isFreeRoam,true);
});
test("travel encounter can be won, rewarded, or lost with a 100-step return route",()=>{
 const base={...createInitialState(),location:"Link's House"};
 const route=startTravelRoute(base,travel,"Kakariko Village",1);
 const arrival=addTravelSteps(route,2000,travel,{roll:0,enemyIndex:0});
 assert.ok(arrival.pendingEncounter);
 const won=resolveTravelEncounter(arrival,"fight",travel,{roll:0});
 assert.equal(won.pendingEncounter,null);assert.equal(won.rupees,1);
 const lost=resolveTravelEncounter(arrival,"fight",travel,{roll:0.99});
 assert.equal(lost.location,"Link's House");assert.equal(lost.lostDays,1);assert.equal(lost.recovery.destination,"Kakariko Village");
 const returnRoute=startTravelRoute(lost,travel,"Kakariko Village",1);
 assert.equal(returnRoute.travelRoute.required,100);
 const returned=addTravelSteps(returnRoute,100,travel,{roll:0});
 assert.equal(returned.location,"Kakariko Village");assert.equal(returned.recovery,null);assert.equal(returned.pendingEncounter,null);
});
test("travel combat consumes only the selected consumable and fairy heals",()=>{
 const base={...createInitialState(),pendingEncounter:{id:"moblin",name:"Moblin",difficulty:2,origin:"Link's House",destination:"Kakariko Village"},bombCount:1,fairies:1,hearts:1};
 const healed=resolveTravelEncounter(base,"fairy",travel);
 assert.equal(healed.hearts,healed.maxHearts);assert.equal(healed.fairies,0);assert.ok(healed.pendingEncounter);
 const won=resolveTravelEncounter(healed,"bomb",travel,{roll:0});
 assert.equal(won.bombCount,0);assert.equal(won.pendingEncounter,null);
});
test("bottled potions restore resources and are consumed",()=>{
 const state={...createInitialState(),hearts:1,magicPower:10,bottledGoods:[{name:"Blue Potion",potion:"blue"}]};
 const next=useBottledPotion(state,0);
 assert.equal(next.hearts,next.maxHearts);assert.equal(next.magicPower,next.maxMagic);assert.equal(next.bottledGoods.length,0);
});

test("daily Activity totals apply only new cumulative deltas",()=>{
 const date=localDateAthens(),base=createInitialState();
 const first=applyActivityDailyRows(base,[{activity_date:date,steps:1000}]);
 assert.equal(first.appliedSteps,1000);assert.equal(first.state.dailyStepsByDate[date],1000);
 const duplicate=applyActivityDailyRows(first.state,[{activity_date:date,steps:1000}]);
 assert.equal(duplicate.appliedSteps,0);
 const updated=applyActivityDailyRows(duplicate.state,[{activity_date:date,steps:1500}]);
 assert.equal(updated.appliedSteps,500);assert.equal(updated.state.dailyStepsByDate[date],1500);assert.equal(updated.state.totalSteps,1500);
});
test("V2 saves can be isolated by player key without touching the default key",()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
 const playerKey=SAVE_KEY+":player-123",state={...createInitialState(),totalSteps:4321};
 saveState(state,storage,playerKey);
 assert.equal(loadState(storage,playerKey).totalSteps,4321);
 assert.equal(values.has(SAVE_KEY),false);
});

test("daily consistency incentive rises at 3, 5 and 7 goal days and decays outside the window",()=>{
 const records={};for(let i=1;i<=7;i++){const day="2026-12-"+String(i).padStart(2,"0");records[day]={goalSteps:5000,earnedSteps:5000};}
 assert.equal(incentiveStreak(records,"2026-12-03"),3);
 assert.equal(incentivePercent(records,"2026-12-03"),15);
 assert.equal(incentivePercent(records,"2026-12-05"),20);
 assert.equal(incentivePercent(records,"2026-12-07"),30);
 assert.equal(incentivePercent(records,"2026-12-15"),0);
});
test("daily extra-step milestones unlock the Dark Path and grant rewards once",()=>{
 const date="2026-12-17",base={...createInitialState(),dailyStepsByDate:{[date]:5500}};
 const opened=updateDailyBonusRecord(base,date,5000);
 assert.equal(opened.dailyAdventureByDate[date].darkPathStatus,"available");
 const entered=enterDarkPath(opened,date);
 assert.equal(entered.dailyAdventureByDate[date].darkPathStatus,"entered");
 const resolved=resolveDarkPath(entered,date,"Forest path");
 assert.equal(resolved.dailyAdventureByDate[date].darkPathStatus,"resolved");
 const rewardState={...createInitialState(),unlockedItems:["Bombs","Bow"],maxBombs:30,maxArrows:30,rupees:0,dailyAdventureByDate:{[date]:{goalSteps:5000,earnedSteps:7000,extraStepMilestones:[1000,1500,2000],extraStepRewardsApplied:[],darkPathStatus:"resolved"}}};
 const first=applyDailyBonusRewards(rewardState,date);
 assert.equal(first.state.maxBombs,35);assert.equal(first.state.maxArrows,35);assert.equal(first.state.travelersCharm.tier,1);
 const second=applyDailyBonusRewards(first.state,date);
 assert.equal(second.state.maxBombs,35);assert.equal(second.state.maxArrows,35);assert.equal(second.notices.length,0);
});

test("completing a Dark Path side quest closes only that day's portal",()=>{
 const date="2026-12-17",item={id:"dark-path-test",name:"Forest Path",step_target:500,reward:"20 Rupees"};
 const state={...createInitialState(),dailyAdventureByDate:{[date]:{goalSteps:5000,earnedSteps:5500,extraStepMilestones:[500],extraStepRewardsApplied:[],darkPathStatus:"entered"}}};
 let next=startSideQuest(state,item,{source:"dark-path",date});
 next=addSideQuestBonus(next,500);
 next=completeSideQuest(next,item);
 assert.equal(next.dailyAdventureByDate[date].darkPathStatus,"resolved");
 assert.equal(next.rupees,20);
 assert.equal(next.activeSideQuest,null);
});

test("side quests split the 2,000-step budget between travel and the task and resume safely",()=>{
 const state={...createInitialState(),location:"Link's House",unlockedItems:[],rupees:0};
 const item={id:"travel-quest",name:"Kakariko Errand",location:"Kakariko Village",step_target:2000,reward:"20 Rupees"};
 let next=startSideQuest(state,item);
 assert.equal(next.activeSideQuest.travelRequired,1000);assert.equal(next.activeSideQuest.required,1000);
 next=addSideQuestBonus(next,500);assert.equal(next.activeSideQuest.travelProgress,500);assert.equal(next.sideQuestProgress[item.id]||0,0);
 next=leaveSideQuest(next);next=startSideQuest(next,item);
 assert.equal(next.activeSideQuest.travelProgress,500);
 next=addSideQuestBonus(next,500);assert.equal(next.location,"Kakariko Village");assert.equal(next.activeSideQuest.travelProgress,1000);
 next=addSideQuestBonus(next,500);assert.equal(next.sideQuestProgress[item.id],500);
 next=leaveSideQuest(next);next=startSideQuest(next,item);assert.equal(next.activeSideQuest.travelRequired,1000);assert.equal(next.activeSideQuest.travelProgress,1000);assert.equal(next.activeSideQuest.required,1000);
 assert.throws(()=>completeSideQuest(next,item),/επιπλέον βήματα/);
 next=addSideQuestBonus(next,500);next=completeSideQuest(next,item);
 assert.equal(next.rupees,20);assert.equal(next.location,"Kakariko Village");assert.equal(next.lostDays,0);
});

test("boss defeat sends Link home and requires the protected 100-step return route",()=>{
 const boss={id:"test-warden",chapter:1,heart_target:3,helpful_items:[]};
 const config={world_locations:["Link's House"],death_return_steps:100,travel_step_cost:2000,encounter_chance_percent:100,enemies:[]};
 const dead=resolveBossBattle({...createInitialState(),location:"Hyrule Castle" },boss,{roll:0.999999,rules:{intro_boss_base_probability:85}});
 assert.equal(dead.location,"Link's House");assert.equal(dead.recovery.destination,"Hyrule Castle");assert.equal(dead.lostDays,1);
 const route=startTravelRoute(dead,config,"Hyrule Castle",1);
 assert.equal(route.travelRoute.required,100);assert.equal(route.travelRoute.recovery,true);
 const returned=addTravelSteps(route,100,config,{roll:0});
 assert.equal(returned.location,"Hyrule Castle");assert.equal(returned.recovery,null);assert.equal(returned.pendingEncounter,null);
});
