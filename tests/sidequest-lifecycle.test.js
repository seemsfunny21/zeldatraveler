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
