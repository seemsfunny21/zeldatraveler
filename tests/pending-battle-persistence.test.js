const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const travel=fs.readFileSync('js/world/world-travel.js','utf8');
const state=fs.readFileSync('js/core/game-state.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('pending travel battle cannot be dismissed before a player decision',()=>{
 assert.match(html,/id="travelEncounterCloseBtn"/);
 assert.match(travel,/travelEncounterCard\.addEventListener\("cancel",event=>\{event\.preventDefault\(\);\}\)/);
 assert.match(travel,/if\(pending&&!card\.open&&typeof card\.showModal==="function"\)/);
 assert.match(travel,/card\.dataset\.dismissed=pending\?"false":"true"/);\n assert.match(travel,/encounterCloseBtn\.addEventListener\("click",event=>\{event\.preventDefault\(\);/);\n assert.match(travel,/Η αναμέτρηση παραμένει ανοιχτή/);
});

test('pending battle and selected battle items survive save/restore',()=>{
 assert.match(travel,/pendingEncounter\?\.selectedItems/);
 assert.match(travel,/pendingEncounter\.selectedItems=\[\.\.\.selectedBattleItems\]/);
 assert.match(state,/selectedItems:Array\.isArray\(travel\.pendingEncounter\.selectedItems\)/);
 assert.match(state,/window\.ZeldaWorldTravel\?\.render\?\.\(\)/);
});

test('battle selection is cleared only after resolution',()=>{
 assert.match(travel,/enemy\.resolved=true;enemy\.selectedItems=\[\];selectedBattleItems\.clear\(\)/);
 assert.match(travel,/if\(worldTravelState\.pendingEncounter\?\.resolved\)\{worldTravelState\.pendingEncounter=null/);
});
