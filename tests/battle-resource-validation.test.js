const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('restored battle selections are validated as a complete set before resource consumption', () => {
  const source = fs.readFileSync('js/world/world-travel.js', 'utf8');
  const match = source.match(/function encounterItemsAvailable\(usedItems\)\s*\{[\s\S]*?\n \}/);
  assert.ok(match, 'the pure battle resource validator must exist');

  const battleState = {
    fairies: 1, hearts: 2, maxHearts: 3, bombs: 0, arrows: 2, bees: 1, goldenBees: 1, magicPower: 4
  };
  const before = { ...battleState };
  const context = {
    battleState,
    unlockedItemNames: new Set(['Bow', 'Fire Rod']),
    magicCost: () => 2
  };
  vm.runInNewContext(match[0] + '\nthis.validateItems = encounterItemsAvailable;', context);

  assert.equal(context.validateItems(['fairy', 'bomb']), false,
    'an unavailable bomb must invalidate the entire restored selection');
  assert.equal(context.validateItems(['fairy', 'arrow', 'bee']), true);
  assert.equal(context.validateItems(['magic', 'goldenbee']), true);
  assert.equal(context.validateItems(['arrow']), true);
  assert.equal(context.validateItems(['boomerang']), false,
    'an unowned Boomerang must not grant an attack bonus');
  context.unlockedItemNames.add('Boomerang');
  assert.equal(context.validateItems(['boomerang']), true);
  battleState.hearts = battleState.maxHearts;
  assert.equal(context.validateItems(['fairy']), false,
    'a Fairy cannot be selected when Link already has full hearts');
  battleState.hearts = 2;
  assert.equal(context.validateItems(['unknown-item']), false);
  assert.equal(context.validateItems('fairy'), false);
  assert.deepEqual(battleState, before,
    'validation must not consume or mutate any resource');
});

test('travel battle probability preview applies the same game-mode penalty as resolution', () => {
  const source = fs.readFileSync('js/world/world-travel.js', 'utf8');
  const previewStart = source.indexOf('let demoChance=Number(config.combat.base_win_percent)');
  const previewEnd = source.indexOf('const heartsEl=', previewStart);
  const preview = source.slice(previewStart, previewEnd);
  const resolutionStart = source.indexOf('function resolveEncounterInner(action,enemy)');
  const resolutionEnd = source.indexOf('if(destinationList)', resolutionStart);
  const resolution = source.slice(resolutionStart, resolutionEnd);
  assert.match(preview, /battlePenalty=Number\(window\.ZeldaGameModes\?\.getProfile\?\.\(\)\?\.battleWinPenalty\|\|0\)/);
  assert.match(preview, /Math\.round\(demoChance-battlePenalty\)/);
  assert.match(resolution, /chance-=Number\(window\.ZeldaGameModes\?\.getProfile\?\.\(\)\?\.battleWinPenalty\|\|0\)/);
});

test('battle resolution validates every selected resource before the first deduction', () => {
  const source = fs.readFileSync('js/world/world-travel.js', 'utf8');
  const start = source.indexOf('function resolveEncounterInner(action,enemy)');
  const end = source.indexOf('if(destinationList)', start);
  assert.ok(start >= 0 && end > start, 'battle resolution function must be present');
  const body = source.slice(start, end);
  const validation = body.indexOf('if(!encounterItemsAvailable(usedItems))return false;');
  const firstDeduction = body.indexOf('battleState.fairies=Math.max');
  assert.ok(validation >= 0 && firstDeduction > validation,
    'the full selection must be validated before the Fairy or any other item is consumed');
});
