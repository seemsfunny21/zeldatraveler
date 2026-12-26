const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const inventory=fs.readFileSync('js/inventory/quests-inventory.js','utf8');

function extractFunction(source,name){
  const start=source.indexOf('function '+name+'(');
  assert.notEqual(start,-1,'missing function '+name);
  const open=source.indexOf('{',start);
  let depth=0;
  for(let i=open;i<source.length;i++){
    if(source[i]==='{')depth++;
    else if(source[i]==='}'){
      depth--;
      if(depth===0)return source.slice(start,i+1);
    }
  }
  throw new Error('Unclosed function '+name);
}

test('canceling an active optional quest releases its pending story detour but preserves earned progress',()=>{
  const sideQuestProgressById={'mission:detour-1':725,'checklist:bottle_01':200};
  const sideQuestTravelProgressById={'mission:detour-1':{from:'Hyrule Castle',to:'Kakariko Village',required:100,progress:40}};
  const storyChoiceSelections={
    'scene-detour':'choice-2:pending:mission:detour-1:2026-12-17',
    'scene-other':'choice-1:pending:mission:other-quest:2026-12-17'
  };
  const writes=new Map(),calls={save:0,missions:0,story:0,events:[]};
  const context=vm.createContext({
    activeSideQuestId:'detour-1',
    activeSideQuestType:'mission',
    sideQuestProgressById,
    sideQuestTravelProgressById,
    storyChoiceSelections,
    isMatchingPendingSideQuest(value,type,id){
      return String(value).includes(':pending:'+type+':'+id+':')||String(value).endsWith(':pending:'+type+':'+id);
    },
    localStorage:{setItem:(key,value)=>writes.set(key,String(value))},
    queueGameStateSave:()=>{calls.save++;},
    renderMissions:()=>{calls.missions++;},
    renderStoryScene:()=>{calls.story++;},
    window:{dispatchEvent:event=>calls.events.push(event.type)},
    Event:class{constructor(type){this.type=type;}}
  });
  vm.runInContext(extractFunction(inventory,'cancelActiveSideQuest')+';globalThis.runCancel=cancelActiveSideQuest;',context);
  assert.equal(context.runCancel(),true);
  assert.equal(context.activeSideQuestId,'');
  assert.equal(context.activeSideQuestType,'');
  assert.equal(Object.hasOwn(storyChoiceSelections,'scene-detour'),false,'the matching pending choice is released');
  assert.equal(storyChoiceSelections['scene-other'],'choice-1:pending:mission:other-quest:2026-12-17','unrelated pending choices are untouched');
  assert.deepEqual(sideQuestProgressById,{'mission:detour-1':725,'checklist:bottle_01':200});
  assert.deepEqual(sideQuestTravelProgressById,{'mission:detour-1':{from:'Hyrule Castle',to:'Kakariko Village',required:100,progress:40}});
  assert.equal(writes.get('zeldaTravelerActiveSideQuestId'),'');
  assert.equal(writes.get('zeldaTravelerActiveSideQuestType'),'');
  assert.deepEqual(JSON.parse(writes.get('zeldaTravelerStoryChoices')),storyChoiceSelections);
  assert.deepEqual(calls,{save:1,missions:1,story:1,events:['zelda:sidequest-context-updated']});
});

test('cancel with no active side quest is a no-op',()=>{
  const calls={save:0,missions:0};
  const context=vm.createContext({
    activeSideQuestId:'',
    activeSideQuestType:'',
    queueGameStateSave:()=>{calls.save++;},
    renderMissions:()=>{calls.missions++;}
  });
  vm.runInContext(extractFunction(inventory,'cancelActiveSideQuest')+';globalThis.runCancel=cancelActiveSideQuest;',context);
  assert.equal(context.runCancel(),false);
  assert.deepEqual(calls,{save:0,missions:0});
});

test('active side-quest UI exposes cancel and the click handler routes it to the safe cancellation function',()=>{
  assert.match(inventory,/data-sidequest-cancel="1"/);
  assert.match(inventory,/const cancel=event\.target\.closest\("\[data-sidequest-cancel\]"\)/);
  assert.match(inventory,/cancelActiveSideQuest\(\)/);
  assert.match(inventory,/window\.ZeldaTraveler\.cancelSideQuest = cancelActiveSideQuest/);
});


test('starting a story mission binds only its matching pending choice and cancel releases that detour',()=>{
  const id='story_sidequest_1_2_2';
  const mission={id,location:'Hyrule Castle',step_target:2000,rewards:['Rupees 50']};
  const storyChoiceSelections={
    'scene-1-2':'2:pending:2026-12-17',
    'scene-unrelated':'1:pending:2026-12-17'
  };
  const sideQuestProgressById={['mission:'+id]:375};
  const sideQuestTravelProgressById={['mission:'+id]:{from:'Hyrule Castle',to:'Hyrule Castle',required:0,progress:0}};
  const writes=new Map(),calls={save:0,missions:0,story:0,activity:0,events:[]};
  const context=vm.createContext({
    QUESTS:[{chapter:1,missions:[mission]}],
    STORY_SCENES:[{chapter:1,id:'scene-1-2',choices:[{id:'2',requires_side_quest:true,side_quest_id:id}]}],
    activeQuestIndex:0,storySceneIndex:0,
    isLinkQaPlayer:()=>false,
    activeSideQuestId:'',activeSideQuestType:'',
    sideQuestProgressById,sideQuestTravelProgressById,storyChoiceSelections,
    completedMissionSteps:new Set(),completedOptionalSteps:new Set(),completedStoryEvents:new Set(),
    findSideQuest:(type,lookup)=>type==='mission'&&lookup===id?mission:null,
    sideQuestChapterAvailable:()=>true,
    sideQuestRequirementsMet:()=>true,
    sideQuestProgressKey:(type,lookup)=>type+':'+lookup,
    getSideQuestTravelPlan:()=>({from:'Hyrule Castle',to:'Hyrule Castle',required:0}),
    localStorage:{setItem:(key,value)=>writes.set(key,String(value))},
    queueGameStateSave:()=>{calls.save++;},
    renderMissions:()=>{calls.missions++;},
    renderStoryScene:()=>{calls.story++;},
    applyPendingZeldaActivitySteps:()=>{calls.activity++;},
    window:{dispatchEvent:event=>calls.events.push(event.type)},
    document:{getElementById:()=>null},
    Event:class{constructor(type){this.type=type;}}
  });
  vm.runInContext(extractFunction(inventory,'bindPendingStoryChoiceToSideQuest')+';'+
    extractFunction(inventory,'isMatchingPendingSideQuest')+';'+
    extractFunction(inventory,'startSideQuest')+';'+
    extractFunction(inventory,'cancelActiveSideQuest')+
    ';globalThis.runStart=startSideQuest;globalThis.runCancel=cancelActiveSideQuest;',context);
  assert.equal(context.runStart('mission',id),true);
  assert.equal(context.activeSideQuestId,id);
  assert.equal(context.activeSideQuestType,'mission');
  assert.equal(storyChoiceSelections['scene-1-2'],'2:pending:mission:'+id+':2026-12-17');
  assert.equal(storyChoiceSelections['scene-unrelated'],'1:pending:2026-12-17');
  assert.equal(context.runCancel(),true);
  assert.equal(context.activeSideQuestId,'');
  assert.equal(context.activeSideQuestType,'');
  assert.equal(Object.hasOwn(storyChoiceSelections,'scene-1-2'),false);
  assert.equal(storyChoiceSelections['scene-unrelated'],'1:pending:2026-12-17');
  assert.equal(sideQuestProgressById['mission:'+id],375,'partial mission progress survives cancellation');
  assert.deepEqual(sideQuestTravelProgressById['mission:'+id],{from:'Hyrule Castle',to:'Hyrule Castle',required:0,progress:0});
  assert.equal(writes.get('zeldaTravelerActiveSideQuestId'),'');
  assert.deepEqual(JSON.parse(writes.get('zeldaTravelerStoryChoices')),{'scene-unrelated':'1:pending:2026-12-17'});
  assert.equal(calls.save,2);
  assert.equal(calls.missions,2);
  assert.equal(calls.story,1);
  assert.equal(calls.activity,1);
  assert.deepEqual(calls.events,['zelda:sidequest-context-updated']);
});

test('completing a story mission resolves its exact story detour without granting an already-owned linked checklist reward twice',()=>{
  const id='story_sidequest_4_1_2',linkedId='quest_old_man_route';
  const mission={id,rewards:['Magic Mirror'],completes_checklist_ids:[linkedId],event_ids:['old_man_route_completed']};
  const checklist={id:linkedId,reward:'Magic Mirror'};
  const storyChoiceSelections={'scene-old-man':'2:pending:mission:'+id+':2026-12-17'};
  const completedOptionalSteps=new Set([linkedId]);
  const completedMissionSteps=new Set(),completedStoryEvents=new Set();
  const writes=new Map(),rewards=[],calls={save:0,inventory:0,missions:0,boss:0,activity:0,advance:[],chronicle:0,scroll:0,story:0};
  const scene={chapter:4,id:'scene-old-man',choices:[{id:'2',requires_side_quest:true,side_quest_id:id,event_id:'old_man_choice_completed'}]};
  const context=vm.createContext({
    activeSideQuestId:id,activeSideQuestType:'mission',
    activeQuestIndex:0,storySceneIndex:0,
    QUESTS:[{chapter:4,missions:[mission]}],STORY_SCENES:[scene],
    storyChoiceSelections,completedMissionSteps,completedOptionalSteps,completedStoryEvents,
    sideQuestProgressById:{['mission:'+id]:2000},
    sideQuestTravelProgressById:{['mission:'+id]:{from:'Death Mountain',to:'Death Mountain',required:0,progress:0}},
    sideQuestProgressKey:(type,lookup)=>type+':'+lookup,
    findSideQuest:(type,lookup)=>type==='mission'&&lookup===id?mission:type==='checklist'&&lookup===linkedId?checklist:null,
    sideQuestRequirementsMet:()=>true,sideQuestChapterAvailable:()=>true,
    getSideQuestTarget:()=>2000,getSideQuestTravelPlan:()=>({from:'Death Mountain',to:'Death Mountain',required:0}),
    grantZeldaRewards:items=>rewards.push(...items),
    recordChecklistStoryEvents:()=>{},
    localStorage:{setItem:(key,value)=>writes.set(key,String(value))},
    queueGameStateSave:()=>{calls.save++;},
    renderInventory:()=>{calls.inventory++;},renderMissions:()=>{calls.missions++;},renderBossPanel:()=>{calls.boss++;},
    applyPendingZeldaActivitySteps:()=>{calls.activity++;},
    advanceStoryScene:(...args)=>calls.advance.push(args),
    renderStoryScene:()=>{calls.story++;},
    zeldaLocalDate:()=> '2026-12-17',
    window:{__zeldaDetourSkipDailyMark:false,scrollTo:()=>{calls.scroll++;}},
    document:{querySelector:selector=>selector.includes('chronicle')?{click:()=>{calls.chronicle++;}}:null}
  });
  vm.runInContext(extractFunction(inventory,'isMatchingPendingSideQuest')+';'+
    extractFunction(inventory,'completeActiveSideQuest')+
    ';globalThis.runComplete=completeActiveSideQuest;',context);
  assert.equal(context.runComplete(),true);
  assert.equal(rewards.length,0,'mission reward is skipped because the linked checklist already granted it');
  assert.equal(completedMissionSteps.has(id),true);
  assert.equal(completedOptionalSteps.has(linkedId),true);
  assert.equal(completedStoryEvents.has('old_man_route_completed'),true);
  assert.equal(completedStoryEvents.has('old_man_choice_completed'),true);
  assert.equal(storyChoiceSelections['scene-old-man'],'2','pending choice becomes a resolved choice');
  assert.equal(context.activeSideQuestId,'');
  assert.equal(context.activeSideQuestType,'');
  assert.equal(context.window.__zeldaDetourSkipDailyMark,false,'same-day detour does not skip or consume a day');
  assert.equal(calls.advance.length,1);
  assert.equal(calls.advance[0][0],false);
  assert.equal(calls.advance[0][1].skipDailyMark,false);
  assert.equal(calls.chronicle,1);
  assert.equal(calls.scroll,1);
  assert.equal(calls.save,1);
  assert.equal(calls.inventory,1);
  assert.equal(calls.missions,1);
  assert.equal(calls.boss,1);
  assert.equal(calls.activity,1);
  assert.equal(calls.story,1);
  assert.equal(writes.get('zeldaTravelerStoryChoices'),JSON.stringify(storyChoiceSelections));
});

test('completing an event side quest records the event and clears only its active context',()=>{
  const id='flute_boy_event_completed';
  const completedStoryEvents=new Set();
  const writes=new Map(),calls={save:0,inventory:0,missions:0,boss:0,activity:0};
  const context=vm.createContext({
    activeSideQuestId:id,activeSideQuestType:'event',
    activeQuestIndex:3,storySceneIndex:2,
    QUESTS:[],STORY_SCENES:[],storyChoiceSelections:{},
    completedMissionSteps:new Set(),completedOptionalSteps:new Set(),completedStoryEvents,
    sideQuestProgressById:{['event:'+id]:2000},
    sideQuestTravelProgressById:{['event:'+id]:{from:'Haunted Grove',to:'Haunted Grove',required:0,progress:0}},
    sideQuestProgressKey:(type,lookup)=>type+':'+lookup,
    findSideQuest:(type,lookup)=>type==='event'&&lookup===id?{id,step_target:2000}:null,
    sideQuestRequirementsMet:()=>true,sideQuestChapterAvailable:()=>true,
    getSideQuestTarget:()=>2000,getSideQuestTravelPlan:()=>({from:'Haunted Grove',to:'Haunted Grove',required:0}),
    isMatchingPendingSideQuest:()=>false,
    grantZeldaRewards:()=>{throw new Error('event confirmation must not fabricate rewards');},
    recordChecklistStoryEvents:()=>{},
    localStorage:{setItem:(key,value)=>writes.set(key,String(value))},
    queueGameStateSave:()=>{calls.save++;},
    renderInventory:()=>{calls.inventory++;},renderMissions:()=>{calls.missions++;},renderBossPanel:()=>{calls.boss++;},
    applyPendingZeldaActivitySteps:()=>{calls.activity++;},
    window:{scrollTo:()=>{}},
    document:{querySelector:()=>null}
  });
  vm.runInContext(extractFunction(inventory,'completeActiveSideQuest')+
    ';globalThis.runComplete=completeActiveSideQuest;',context);
  assert.equal(context.runComplete(),true);
  assert.equal(completedStoryEvents.has(id),true);
  assert.equal(context.activeSideQuestId,'');
  assert.equal(context.activeSideQuestType,'');
  assert.equal(context.activeQuestIndex,3,'event completion does not move the main-story marker');
  assert.equal(context.storySceneIndex,2);
  assert.equal(calls.save,1);
  assert.equal(calls.inventory,1);
  assert.equal(calls.missions,1);
  assert.equal(calls.boss,1);
  assert.equal(calls.activity,1);
  assert.deepEqual(JSON.parse(writes.get('zeldaTravelerCompletedStoryEvents')),[id]);
});
