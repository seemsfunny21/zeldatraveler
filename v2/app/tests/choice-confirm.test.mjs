import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('either 1.2 answer is accepted and replaces an old pending answer',()=>{
  const story=read('js/core/story-engine.js');
  assert.doesNotMatch(story,/story-choice-blocked|Οι απαντήσεις είναι εδώ/);
  assert.match(story,/Either answer can always be chosen/);
  assert.doesNotMatch(story,/active\|\|unavailable\|\|blockedChoice/);
  assert.doesNotMatch(story,/previousValue&&previousValue!==choiceId\+":pending"/);
  assert.match(story,/previousChoiceId!==String\(choiceId\)/);
  assert.match(story,/cancelSideQuest/);
  assert.match(story,/delete storyChoiceSelections\[sceneId\]/);
});

test('accepted side-quest answer waits only when goal or recovery is not covered',()=>{
  const story=read('js/core/story-engine.js');
  assert.match(story,/const coveredDay=applyCoveredStoryDay\(liveScene\);/);
  assert.match(story,/const storyBlocked=!coveredDay&&\(\!\!worldTravelState\?\.recovery\|\|isDeathLostDay\(zeldaLocalDate\(\)\)\|\|\!\!zeldaStoryAdvancedByDate\[zeldaLocalDate\(\)\]\);/);
  assert.match(story,/Keep the accepted answer pending/);
  assert.match(story,/activatingStoryChoice/);
  assert.match(story,/recoveryRequired/);
});

test('covered daily goal and recovery advance either 1.2 answer once',()=>{
  const story=read('js/core/story-engine.js');
  const start=story.indexOf('function getCoveredStoryDayDecision');
  assert.notEqual(start,-1,'covered-day decision helper exists');
  const end=story.indexOf('\n  function ',start+10);
  const fn=story.slice(start,end);
  const decide=new Function(fn+'; return getCoveredStoryDayDecision;')();
  const exact={earnedToday:20615,dailyGoal:12000,extraToday:8615,recovery:true,deathLostDay:true,alreadyAdvancedToday:false,bossBlocked:false,chapterEnd:false};
  assert.deepEqual(decide(exact),{covered:true,waiveDeath:true,clearRecovery:true,creditScene:true});
  assert.equal(decide({...exact,alreadyAdvancedToday:true}).covered,false,'same steps cannot advance a second section');
  assert.equal(decide({...exact,extraToday:99}).covered,false,'recovery still needs its 100 steps');
  assert.equal(decide({...exact,earnedToday:11999}).covered,false,'daily goal still gates the section');
  assert.equal(decide({...exact,bossBlocked:true,chapterEnd:true}).covered,true,
    'boss/chapter-end gates do not block covered death/recovery waiver on explicit action');
  assert.match(story,/Rendering\/opening the game must never execute an old pending answer/);
  assert.match(story,/if\(!worldTravelState\?\.recovery&&!isDeathLostDay\(zeldaLocalDate\(\)\)\)applyCoveredStoryDay\(scene\);/);
  assert.match(story,/!selectedChoiceValue\.includes\(":pending"\)\)applyCoveredStoryDay\(current\);/);
  assert.match(story,/ΕΠΙΘΕΣΗ is the explicit action/);
  assert.match(story,/applyCoveredStoryDay\(liveScene\)/);
  assert.match(story,/tryCompleteCoveredSideQuest/);
  assert.match(story,/Κόστος καλύπτεται/);
  assert.match(story,/const pendingTravelBattle=.*pendingEncounter/);
  assert.match(story,/Υπάρχει ανοιχτή μάχη διαδρομής/);
  assert.match(story,/!pendingTravelBattle/);
  assert.match(story,/prepareButton\.textContent="ΣΥΝΕΧΕΙΑ"/);
  assert.match(story,/panel\?\.classList\.contains\("is-complete"\)/);
  const core=read('css/core/style.css');
  assert.match(core,/#bossPanel\.is-complete:not\(\[hidden\]\)\{[^}]*transform:none/);
});

test('selected story answer is style01 dark brown and gold, never light green',()=>{
  const core=read('css/core/style.css');
  const design=read('css/theme/design-styles.css');
  assert.match(design,/story-choice-btn\.selected\s*\{[^}]*linear-gradient\(180deg,#4a2c12[^}]*#2a1808[^}]*border:2px solid #d5ad59/s);
  assert.doesNotMatch(design,/story-choice-btn\.selected\s*\{[^}]*#3b7048/s);
  assert.doesNotMatch(core,/\.story-choice-btn\.(?:selected|is-default)\{[^}]*188,220,157/s);
});
