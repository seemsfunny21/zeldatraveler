const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('full side quest auto-completes with rescue, reward once', () => {
  const inv = read('js/inventory/quests-inventory.js');
  assert.match(inv, /function rescueFullSideQuest\(\)/);
  assert.match(inv, /function sideQuestReadyToComplete\(type,id,item\)/);
  // rescue runs on missions render (load + step sync) and map listing
  assert.match(inv, /function renderMissions\(\) \{\s+if\(!QUESTS\.length\|\|!STORY_SCENES\.length\)return;\s+rescueFullSideQuest\(\);/);
  assert.match(inv, /listSideQuestsAt = function\(location\)\{\s+rescueFullSideQuest\(\);/);
  // completed sets guard reward-once inside completeActiveSideQuest
  assert.match(inv, /completedMissionSteps\.has\(id\)/);
  assert.match(inv, /if\(type==="mission"&&completedMissionSteps\.has\(String\(id\)\)\)return false;/);
  // full quest not blocked by moved location/chapter gate
  assert.match(inv, /alreadyFull/);
  assert.match(inv, /if\(!alreadyFull&&!sideQuestChapterAvailable\(type,id\)\)return false;/);
  // map enrich uses stored travel requirement, exposes ready flag
  assert.match(inv, /const questTarget=getSideQuestTarget\(item,travelRequired\);/);
  assert.match(inv, /ready:!base\.completed&&progress>=cost&&cost>0/);
});

test('map full side quest shows ΟΛΟΚΛΗΡΩΣΗ button', () => {
  const map = read('js/world/world-map-nodes.js');
  assert.match(map, /item\.ready\?"ΟΛΟΚΛΗΡΩΣΗ"/);
  assert.match(map, /quest\.ready[\s\S]{0,200}completeSideQuest/);
});

test('bottle contents derive from battleState for every kind', () => {
  const inv = read('js/inventory/quests-inventory.js');
  assert.match(inv, /function bottleContents\(\)/);
  for (const slug of ['red-potion','green-potion','blue-potion','bee','golden-bee','fairy-bottle'])
    assert.ok(inv.includes('"'+slug+'"'), slug);
  assert.match(inv, /battleState\.potions\?\.red/);
  assert.match(inv, /battleState\.potions\?\.green/);
  assert.match(inv, /battleState\.potions\?\.blue/);
  assert.match(inv, /battleState\.bees/);
  assert.match(inv, /battleState\.goldenBees/);
  assert.match(inv, /battleState\.fairies/);
  // asset + label + state + data attr follow content; empty stays empty
  assert.match(inv, /const content=bottleContentFor\(item\);\s+if\(content\)return "\.\/images\/items\/"\+content\.slug\+"\.svg";/);
  assert.match(inv, /data-bottle-content/);
  assert.match(inv, /label:"Μπουκάλι",quantity:"1 \/ 1"/);
  // capped to owned bottles, never invents a bottle
  assert.match(inv, /contents\.slice\(0,Math\.max\(0,Math\.min\(4,owned\)\)\)/);
  for (const slug of ['red-potion','green-potion','blue-potion','bee','golden-bee','fairy-bottle'])
    assert.ok(fs.existsSync(path.join(__dirname,'..','images','items',slug+'.svg')), slug+' image');
});

test('purchase/use re-render inventory so bottle image changes at once', () => {
  const shop = read('js/world/town-services.js');
  assert.match(shop, /function save\(\)\{[\s\S]{0,300}renderInventory/);
  assert.match(shop, /if\(ware\.potion\)battleState\.potions\[ware\.potion\]/);
  assert.match(shop, /battleState\.potions\[type\]=qty-1/);
});

test('cache/health version bumped', () => {
  assert.match(read('sw.js'), /20261227-chronicle-magic-3-paragraphs/);
  assert.match(read('supabase/functions/zelda-account/index.ts'), /20261227-chronicle-magic-3-paragraphs/);
});
