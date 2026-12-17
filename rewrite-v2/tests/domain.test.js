import test from "node:test";
import assert from "node:assert/strict";
import {adaptiveDailyTarget,sectionTarget,campaignProgress,activeWalkingDays,canEnterFinalChapter,addDailySteps} from "../src/domain/progression.js";
import {createInitialState,validateState} from "../src/domain/state.js";
import {bossSuccessChance,resolveBossBattle} from "../src/domain/combat.js";

test("adaptive daily goal starts at 5,000 and stays bounded",()=>{
 assert.equal(adaptiveDailyTarget([]),5000);
 assert.equal(adaptiveDailyTarget([2000]),1800);
 assert.equal(adaptiveDailyTarget([15000]),11000);
 assert.ok(adaptiveDailyTarget([100000])<=12000);
});
test("section target follows adaptive daily target",()=>{assert.equal(sectionTarget([]),5000);assert.equal(sectionTarget([2000]),1800);});
test("campaign progress clamps at 360,000",()=>{assert.deepEqual(campaignProgress(500000),{total:360000,percent:100,remaining:0});});
test("30 active days require at least 2,000 steps each",()=>{
 const days=Object.fromEntries(Array.from({length:29},(_,i)=>[`2026-01-${String(i+1).padStart(2,"0")}`,2500]));
 assert.equal(canEnterFinalChapter(days),false);days["2026-01-30"]=2000;assert.equal(canEnterFinalChapter(days),true);days["2026-01-30"]=1999;assert.equal(activeWalkingDays(days),29);
});
test("daily steps reject invalid input and count once per action",()=>{
 const state=createInitialState();const next=addDailySteps(state,"2026-12-17",1250);assert.equal(next.totalSteps,1250);assert.equal(next.dailyStepsByDate["2026-12-17"],1250);assert.throws(()=>addDailySteps(state,"17/12/2026",1));assert.throws(()=>addDailySteps(state,"2026-12-17",-1));
});
test("save validation bounds untrusted state",()=>{
 const state=validateState({schemaVersion:1,totalSteps:999999,sectionIndex:999,rupees:-2,unlockedItems:"bad"});assert.equal(state.totalSteps,360000);assert.equal(state.sectionIndex,70);assert.equal(state.rupees,0);assert.deepEqual(state.unlockedItems,[]);
});
test("boss battle checks required items before resource deduction",()=>{
 const state={hearts:5,unlockedItems:[],battleLog:[],defeatedBosses:[]};
 assert.throws(()=>resolveBossBattle(state,{id:"armos",chapter:2,heart_target:5},{requiredItems:["Bow"]}));
 assert.equal(state.hearts,5);
});
test("boss chance respects bounds",()=>{assert.equal(bossSuccessChance({hearts:0,target:20}),30);assert.equal(bossSuccessChance({hearts:20,target:1}),95);});
