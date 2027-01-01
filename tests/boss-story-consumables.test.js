const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = f => fs.readFileSync(f, 'utf8');

test('boss Chronicle always shows section story, victory text appended after win', () => {
  const story = read('js/core/story-engine.js');
  assert.match(story, /Boss sections always show their story in the Chronicle/);
  assert.match(story, /const sceneNarrative=bossWon\s*\? \[scene\.story,scene\.boss_victory_story\][\s\S]*?: scene\.story\|\|scene\.title\|\|""/);
  assert.doesNotMatch(story, /scene\.boss_encounter\s*\?\s*\(bossWon\?\[scene\.story,scene\.boss_victory_story\][\s\S]*?:""\)/);
});

test('road battle consumables only when they raise displayed chance, quantity only to cap', () => {
  const travel = read('js/world/world-travel.js');
  assert.match(travel, /Never spend consumables that do not raise the displayed chance/);
  assert.match(travel, /at the 95% cap quantities fall to 0 and only the boomerang remains/);
  assert.match(travel, /for\(const action of \["bomb","arrow"\]\)/);
  assert.match(travel, /chanceFor\(trial,trialQuantities\)<chanceFor\(chosen,pending\.selectedQuantities\)/);
  assert.match(travel, /\["goldenbee","magic","bee"\]\.forEach/);
  // Fight path re-prunes before anything is consumed.
  assert.match(travel, /ensureBattleId\(enemy\);\s*ensureBattleLoadout\(enemy\);/);
});

test('boss consumables deselected when they do not raise displayed chance', () => {
  const story = read('js/core/story-engine.js');
  assert.match(story, /Never spend a consumable that does not raise the displayed chance/);
  assert.match(story, /\["goldenbee","magic","bee","bomb","arrow","fairy"\]\.forEach/);
  assert.match(story, /calculateBossProbability\(activeBoss,trial\.has\("fairy"\)/);
});

test('version marker boss story consumables everywhere', () => {
  for (const f of ['sw.js','index.html','supabase/functions/zelda-account/index.ts']) {
    assert.match(read(f), /20270101-battle-options-chronicle/, f);
    assert.doesNotMatch(read(f), /20261228-missions-magic-paragraph/, f);
  }
  const guide = read('docs/HOW_TO.md');
  assert.match(guide, /αν είσαι ήδη στο 95% μόνο με το μπούμερανγκ, βόμβες και βέλη μένουν εκτός/);
  assert.match(guide, /η ιστορία της ενότητας φαίνεται πάντα, ακόμη κι όταν περιμένει αρχηγός/);
});
